"""
auth.py — Password-based auth + session management via Redis.

Endpoints:
  POST /api/auth/check      — check if nickname exists / has password
  POST /api/auth/register   — create account, start session
  POST /api/auth/login      — verify password, start session
  GET  /api/auth/me         — return current user from session
  POST /api/auth/logout     — destroy session

Sessions are stored in Redis as  session:<uuid>  →  JSON{nickname, role}
The session_id lives in an HttpOnly cookie named "session_id".
Passwords are hashed with PBKDF2-HMAC-SHA256 (stdlib, no extra deps).
"""

import os
import uuid
import json
import hashlib
import hmac

from fastapi import APIRouter, HTTPException, Cookie, Response, Depends, Request
from Schemas import (
    NicknameCheckRequest, NicknameCheckResponse,
    AuthRegisterRequest, AuthLoginRequest, AuthResponse,
)
from database import get_pool
from services.redis_cache import get_redis
from rate_limit import limiter

DEV_MODE = os.environ.get("DEV_MODE", "false").lower() == "true"

router = APIRouter()

# ── Config ────────────────────────────────────────────────────────
SESSION_TTL   = 60 * 60 * 24 * 7   # 7 days in seconds
COOKIE_NAME   = "session_id"
ADMIN_NICKS   = {n.lower() for n in os.environ.get("ADMIN_NICKNAMES", "0speryll").split(",")}

# ── Password helpers ──────────────────────────────────────────────

def _hash_password(password: str) -> str:
    """Derive a stored hash: 'salt$iterations$hash' (all hex)."""
    salt       = os.urandom(16)
    iterations = 260_000
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, iterations)
    return f"{salt.hex()}${iterations}${dk.hex()}"


def _verify_password(password: str, stored: str) -> bool:
    """Constant-time comparison against stored hash."""
    try:
        salt_hex, iter_str, dk_hex = stored.split("$")
        salt       = bytes.fromhex(salt_hex)
        iterations = int(iter_str)
        dk         = bytes.fromhex(dk_hex)
        new_dk     = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, iterations)
        return hmac.compare_digest(dk, new_dk)
    except Exception:
        return False


# ── Session helpers ───────────────────────────────────────────────

async def _create_session(nickname: str, role: str) -> str:
    """Store session in Redis, return session_id."""
    session_id = str(uuid.uuid4())
    r = get_redis()
    await r.setex(
        f"session:{session_id}",
        SESSION_TTL,
        json.dumps({"nickname": nickname, "role": role}),
    )
    return session_id


async def _get_session(session_id: str | None) -> dict | None:
    """Return session payload dict or None."""
    if not session_id:
        return None
    r = get_redis()
    val = await r.get(f"session:{session_id}")
    return json.loads(val) if val else None


def _set_cookie(response: Response, session_id: str) -> None:
    response.set_cookie(
        key=COOKIE_NAME,
        value=session_id,
        httponly=True,
        samesite="lax",
        secure=not DEV_MODE,   # True in prod (HTTPS), False in local dev
        max_age=SESSION_TTL,
        path="/",
    )


# ── Dependency: require authenticated session ─────────────────────

async def require_session(
    session_id: str | None = Cookie(default=None, alias=COOKIE_NAME),
) -> dict:
    data = await _get_session(session_id)
    if not data:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return data


async def require_admin(session: dict = Depends(require_session)) -> dict:
    if session.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    return session


# ── Endpoints ─────────────────────────────────────────────────────

@router.post("/check", response_model=NicknameCheckResponse)
@limiter.limit("20/minute")
async def check_nickname(request: Request, body: NicknameCheckRequest):
    """
    Step 1 of auth flow: does this nickname belong to a tournament participant?

    Source of truth for "who is a participant" is the players table (imported
    from Google Sheets). We then cross-check users table to see if a password
    has already been set.

    Fallback: if players table is empty (local dev / before import), we allow
    any nickname that already exists in users so existing accounts still work.
    """
    pool = await get_pool()
    nick_lower = body.nickname.lower()

    # 1. Check players table (tournament roster)
    player_row = await pool.fetchrow(
        "SELECT nickname FROM players WHERE LOWER(nickname) = $1",
        nick_lower,
    )

    # 2. Check users table for existing account / password
    user_row = await pool.fetchrow(
        "SELECT nickname, password_hash FROM users WHERE nickname_lower = $1",
        nick_lower,
    )

    if player_row is not None:
        # Participant found in players table
        display = player_row["nickname"]
        has_pw  = user_row is not None and bool(user_row["password_hash"])
        return NicknameCheckResponse(
            exists=True,
            has_password=has_pw,
            display_nickname=display,
        )

    if user_row is not None:
        # Not in players, but has an existing account (admin, or pre-import)
        return NicknameCheckResponse(
            exists=True,
            has_password=bool(user_row["password_hash"]),
            display_nickname=user_row["nickname"],
        )

    # Dev-only fallback: if players table is empty, treat any nickname as valid
    # so local testing works before the player import.
    # DISABLED in production (DEV_MODE must be explicitly set to "true").
    if DEV_MODE:
        player_count = await pool.fetchval("SELECT COUNT(*) FROM players")
        if player_count == 0:
            return NicknameCheckResponse(
                exists=True,
                has_password=False,
                display_nickname=body.nickname,
            )

    return NicknameCheckResponse(exists=False, has_password=False)


@router.post("/register", response_model=AuthResponse)
@limiter.limit("3/minute")
async def register(request: Request, body: AuthRegisterRequest, response: Response):
    """Create a new account and start a session."""
    pool = await get_pool()
    nick_lower = body.nickname.lower()

    # Check duplicate
    existing = await pool.fetchval(
        "SELECT id FROM users WHERE nickname_lower = $1",
        nick_lower,
    )
    if existing:
        raise HTTPException(status_code=409, detail="Никнейм уже занят")

    # Use display nickname from players table if available (preserves original casing)
    player_row = await pool.fetchrow(
        "SELECT nickname FROM players WHERE LOWER(nickname) = $1", nick_lower
    )
    canonical_nick = player_row["nickname"] if player_row else body.nickname

    role = "admin" if nick_lower in ADMIN_NICKS else "player"
    pw_hash = _hash_password(body.password)

    await pool.execute(
        """
        INSERT INTO users (nickname, nickname_lower, password_hash, role)
        VALUES ($1, $2, $3, $4)
        """,
        canonical_nick, nick_lower, pw_hash, role,
    )

    session_id = await _create_session(canonical_nick, role)
    _set_cookie(response, session_id)
    return AuthResponse(nickname=canonical_nick, role=role)


@router.post("/login", response_model=AuthResponse)
@limiter.limit("5/minute")
async def login(request: Request, body: AuthLoginRequest, response: Response):
    """Verify password and start a session."""
    pool = await get_pool()
    row = await pool.fetchrow(
        "SELECT nickname, password_hash, role FROM users WHERE nickname_lower = $1",
        body.nickname.lower(),
    )
    if row is None or not _verify_password(body.password, row["password_hash"]):
        # Same error for both: don't leak which field was wrong
        raise HTTPException(status_code=401, detail="Неверный никнейм или пароль")

    session_id = await _create_session(row["nickname"], row["role"])
    _set_cookie(response, session_id)
    return AuthResponse(nickname=row["nickname"], role=row["role"])


@router.get("/me", response_model=AuthResponse)
async def me(session: dict = Depends(require_session)):
    """Return current session user (used on page load to restore auth state)."""
    return AuthResponse(nickname=session["nickname"], role=session["role"])


@router.post("/logout")
async def logout(
    response: Response,
    session_id: str | None = Cookie(default=None, alias=COOKIE_NAME),
):
    """Destroy session in Redis and clear cookie."""
    if session_id:
        r = get_redis()
        await r.delete(f"session:{session_id}")
    response.delete_cookie(key=COOKIE_NAME, path="/")
    return {"ok": True}

