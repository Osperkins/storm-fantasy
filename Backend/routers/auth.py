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
    PasswordResetRequest,
    AdminSetPasswordRequest, AdminDeleteUserRequest, AdminSetRoleRequest,
)
from database import get_pool
from services.redis_cache import get_redis
from rate_limit import limiter

DEV_MODE = os.environ.get("DEV_MODE", "false").lower() == "true"

router = APIRouter()

# ── Config ────────────────────────────────────────────────────────
SESSION_TTL        = 60 * 60 * 24 * 7   # 7 days in seconds
COOKIE_NAME        = "session_id"
_admin_env         = os.environ.get("ADMIN_NICKNAMES", "")
ADMIN_NICKS        = {n.lower().strip() for n in _admin_env.split(",") if n.strip()}
REGISTRATION_CODE  = os.environ.get("REGISTRATION_CODE", "")   # empty = code check disabled
# Separate secret for resetting ADMIN accounts. MUST NOT equal REGISTRATION_CODE
# (which is shared with all participants). If unset, admin password reset via the
# public /reset endpoint is disabled entirely.
ADMIN_RESET_TOKEN  = os.environ.get("ADMIN_RESET_TOKEN", "")

# Pre-computed dummy hash used in login to guarantee constant-time
# response regardless of whether the user account exists (timing attack guard).
# Format: salt_hex$iterations$dk_hex — always fails verification.
_TIMING_DUMMY_HASH = (
    "00112233445566778899aabbccddeeff"   # 16-byte salt (hex)
    "$260000$"
    "aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899"  # 32-byte dk (hex)
)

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
        samesite="strict",     # Prevents cross-site request forgery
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
    Step 1 of auth flow.
    Fantasy users are independent of the players table (Dota player cards).
    Registration is open to anyone — just check if this nickname already
    has an account so the frontend knows whether to show Register or Login.
    """
    pool = await get_pool()
    nick_lower = body.nickname.lower()

    user_row = await pool.fetchrow(
        "SELECT nickname, password_hash FROM users WHERE nickname_lower = $1",
        nick_lower,
    )

    if user_row is not None:
        # Existing account → show Login form
        return NicknameCheckResponse(
            exists=True,
            has_password=bool(user_row["password_hash"]),
            display_nickname=user_row["nickname"],
        )

    # New user → show Register form (open registration)
    return NicknameCheckResponse(
        exists=True,
        has_password=False,
        display_nickname=body.nickname,
    )


@router.post("/register", response_model=AuthResponse)
@limiter.limit("20/minute")
async def register(request: Request, body: AuthRegisterRequest, response: Response):
    """Create a new account and start a session."""
    pool = await get_pool()
    nick_lower = body.nickname.lower()

    # Validate registration code (if the server has one configured).
    # Admin nicknames always bypass this check so the first admin account
    # can be created without distributing the code to themselves.
    # Comparison is case-insensitive and strips surrounding whitespace so
    # "SC Fantasy" / "sc fantasy" / " SC FANTASY " all match "SC FANTASY".
    if REGISTRATION_CODE and nick_lower not in ADMIN_NICKS:
        provided = (body.reg_code or "").strip().lower()
        expected = REGISTRATION_CODE.strip().lower()
        if not hmac.compare_digest(provided, expected):
            raise HTTPException(status_code=403, detail="invalid_registration_code")

    # Check duplicate
    existing = await pool.fetchval(
        "SELECT id FROM users WHERE nickname_lower = $1",
        nick_lower,
    )
    if existing:
        raise HTTPException(status_code=409, detail="nickname_taken")

    # Fantasy users are independent of the players table.
    # Use the nickname as typed (preserve casing from the form).
    canonical_nick = body.nickname.strip()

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
@limiter.limit("30/minute")
async def login(request: Request, body: AuthLoginRequest, response: Response):
    """Verify password and start a session."""
    pool = await get_pool()
    row = await pool.fetchrow(
        "SELECT nickname, password_hash, role FROM users WHERE nickname_lower = $1",
        body.nickname.lower(),
    )
    # Always run _verify_password even when user doesn't exist so response
    # time is constant — prevents timing-based username enumeration.
    hash_to_check = row["password_hash"] if row is not None else _TIMING_DUMMY_HASH
    password_ok   = _verify_password(body.password, hash_to_check)

    if row is None or not password_ok:
        # Same error for both: don't leak which field was wrong
        raise HTTPException(status_code=401, detail="invalid_credentials")

    session_id = await _create_session(row["nickname"], row["role"])
    _set_cookie(response, session_id)
    return AuthResponse(nickname=row["nickname"], role=row["role"])


@router.get("/me", response_model=AuthResponse)
@limiter.limit("60/minute")
async def me(request: Request, session: dict = Depends(require_session)):
    """Return current session user (used on page load to restore auth state)."""
    return AuthResponse(nickname=session["nickname"], role=session["role"])


@router.post("/logout")
@limiter.limit("30/minute")
async def logout(
    request: Request,
    response: Response,
    session_id: str | None = Cookie(default=None, alias=COOKIE_NAME),
):
    """Destroy session in Redis and clear cookie."""
    if session_id:
        r = get_redis()
        await r.delete(f"session:{session_id}")
    response.delete_cookie(key=COOKIE_NAME, path="/")
    return {"ok": True}


@router.get("/admin/users")
@limiter.limit("30/minute")
async def list_users(request: Request, _: dict = Depends(require_admin)):
    """
    Admin-only: return all registered users (nickname, role, created_at).
    Useful for seeing who has signed up even without submitting a roster.
    """
    pool = await get_pool()
    rows = await pool.fetch(
        "SELECT nickname, role, created_at FROM users ORDER BY created_at DESC"
    )
    return [
        {
            "nickname":   row["nickname"],
            "role":       row["role"],
            "created_at": row["created_at"].isoformat() if row["created_at"] else None,
        }
        for row in rows
    ]


@router.post("/admin/set-password")
@limiter.limit("10/minute")
async def admin_set_password(request: Request, body: AdminSetPasswordRequest, _: dict = Depends(require_admin)):
    """
    Admin-only: set a new password for any user.
    Does NOT require REGISTRATION_CODE — uses admin session instead.
    """
    pool = await get_pool()
    nick_lower = body.nickname.strip().lower()
    row = await pool.fetchrow(
        "SELECT nickname FROM users WHERE nickname_lower = $1", nick_lower
    )
    if not row:
        raise HTTPException(status_code=404, detail="user_not_found")

    pw_hash = _hash_password(body.new_password)
    await pool.execute(
        "UPDATE users SET password_hash = $1 WHERE nickname_lower = $2",
        pw_hash, nick_lower,
    )
    return {"ok": True, "nickname": row["nickname"]}


@router.post("/admin/delete-user")
@limiter.limit("10/minute")
async def delete_user(request: Request, body: AdminDeleteUserRequest, _: dict = Depends(require_admin)):
    """
    Admin-only: permanently delete a user account and all their rosters.
    Body: { "nickname": "..." }
    Using POST (not DELETE) for reliable serverless routing.
    """
    nick_lower = body.nickname.strip().lower()

    pool = await get_pool()

    row = await pool.fetchrow(
        "SELECT nickname, role FROM users WHERE nickname_lower = $1",
        nick_lower,
    )
    if not row:
        raise HTTPException(status_code=404, detail="user_not_found")
    if row["role"] == "admin":
        raise HTTPException(status_code=403, detail="cannot_delete_admin")

    # Delete all user data atomically (no FK cascade assumed)
    async with pool.acquire() as conn:
        async with conn.transaction():
            await conn.execute("DELETE FROM rosters           WHERE user_id = $1", row["nickname"])
            await conn.execute("DELETE FROM predictions       WHERE user_id = $1", row["nickname"])
            await conn.execute("DELETE FROM prediction_scores WHERE user_id = $1", row["nickname"])
            await conn.execute("DELETE FROM users WHERE nickname_lower = $1", nick_lower)

    # Bust leaderboard cache
    from services.redis_cache import cache_del
    await cache_del("leaderboard")

    return {"ok": True, "deleted": row["nickname"]}


@router.post("/admin/set-role")
@limiter.limit("10/minute")
async def admin_set_role(request: Request, body: AdminSetRoleRequest, _: dict = Depends(require_admin)):
    """
    Admin-only: change a user's role in the database.
    Body: { "nickname": "...", "role": "admin" | "player" }
    Note: also update ADMIN_NICKNAMES env var for new sessions.
    """
    pool = await get_pool()
    nick_lower = body.nickname.strip().lower()

    row = await pool.fetchrow(
        "SELECT nickname FROM users WHERE nickname_lower = $1", nick_lower
    )
    if not row:
        raise HTTPException(status_code=404, detail="user_not_found")

    await pool.execute(
        "UPDATE users SET role = $1 WHERE nickname_lower = $2",
        body.role, nick_lower,
    )
    return {"ok": True, "nickname": row["nickname"], "role": body.role}


@router.post("/reset", response_model=AuthResponse)
@limiter.limit("5/minute")
async def reset_password(request: Request, body: PasswordResetRequest, response: Response):
    """
    Reset a user's password using a master token. No active session required —
    used when a user is locked out.

    Security: REGISTRATION_CODE is shared with all participants, so it MUST NOT
    be able to reset ADMIN accounts (that would be a trivial privilege escalation
    — any participant could hijack the admin account). Admin resets require the
    separate ADMIN_RESET_TOKEN secret, which is never distributed to participants.
    """
    pool = await get_pool()
    nick_lower = body.nickname.lower()

    row = await pool.fetchrow(
        "SELECT nickname, role FROM users WHERE nickname_lower = $1",
        nick_lower,
    )
    if not row:
        raise HTTPException(status_code=404, detail="user_not_found")

    # Pick the required token based on the TARGET account's role.
    provided = (body.token or "").strip()
    if row["role"] == "admin":
        # Admin reset: only the dedicated admin token works. If it isn't
        # configured, public admin reset is disabled outright.
        if not ADMIN_RESET_TOKEN or not hmac.compare_digest(provided, ADMIN_RESET_TOKEN.strip()):
            raise HTTPException(status_code=403, detail="invalid_token")
    else:
        # Regular user reset: the registration code acts as the master token.
        if not REGISTRATION_CODE or not hmac.compare_digest(provided, REGISTRATION_CODE.strip()):
            raise HTTPException(status_code=403, detail="invalid_token")

    pw_hash = _hash_password(body.new_password)
    await pool.execute(
        "UPDATE users SET password_hash = $1 WHERE nickname_lower = $2",
        pw_hash, nick_lower,
    )

    # Auto-login after reset
    session_id = await _create_session(row["nickname"], row["role"])
    _set_cookie(response, session_id)
    return AuthResponse(nickname=row["nickname"], role=row["role"])


@router.get("/stats")
@limiter.limit("60/minute")
async def get_stats(request: Request):
    """Public endpoint: returns registered user count for homepage display."""
    pool = await get_pool()
    count = await pool.fetchval("SELECT COUNT(*) FROM users")
    return {"user_count": int(count or 0)}
