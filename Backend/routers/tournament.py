"""
tournament.py — Tournament-wide settings synced through the backend.

GET  /api/tournament/lock        — public: is manual lock active?
POST /api/tournament/lock        — admin: set/clear manual lock
GET  /api/tournament/config      — public: soda_player + tab_visibility
POST /api/tournament/config      — admin: patch config fields
"""

import json
from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel
from typing import Optional
from routers.auth import require_admin
from services.redis_cache import get_redis
from rate_limit import limiter

router = APIRouter()

_LOCK_KEY   = "tournament:manual_lock"
_CONFIG_KEY = "config:app"

_DEFAULT_CONFIG: dict = {
    "soda_player": None,
    "tab_visibility": {
        "/":             "all",
        "/fantasy":      "all",
        "/predictions":  "all",
        "/leaderboard":  "all",
        "/rules":        "all",
        "/votes":        "admin",
        "/events":       "hidden",
        "/admin":        "admin",
    },
}


async def _get_config(r) -> dict:
    raw = await r.get(_CONFIG_KEY)
    if raw is None:
        return {
            "soda_player":    _DEFAULT_CONFIG["soda_player"],
            "tab_visibility": dict(_DEFAULT_CONFIG["tab_visibility"]),
        }
    try:
        cfg = json.loads(raw)
        return {
            "soda_player":    cfg.get("soda_player"),
            "tab_visibility": {**_DEFAULT_CONFIG["tab_visibility"], **cfg.get("tab_visibility", {})},
        }
    except Exception:
        return {
            "soda_player":    None,
            "tab_visibility": dict(_DEFAULT_CONFIG["tab_visibility"]),
        }


# ── Lock endpoints ────────────────────────────────────────────────────────────

@router.get("/lock")
@limiter.limit("60/minute")
async def get_lock_state(request: Request):
    """Public: return whether admin has manually locked fantasy picks."""
    r = get_redis()
    val = await r.get(_LOCK_KEY)
    return {"manual_lock": val == b"1"}


class LockBody(BaseModel):
    locked: bool


@router.post("/lock")
@limiter.limit("20/minute")
async def set_lock_state(request: Request, body: LockBody, _: dict = Depends(require_admin)):
    """Admin-only: enable or disable the manual fantasy lock."""
    r = get_redis()
    if body.locked:
        await r.set(_LOCK_KEY, b"1")
    else:
        await r.delete(_LOCK_KEY)
    return {"ok": True, "manual_lock": body.locked}


# ── App config endpoints ──────────────────────────────────────────────────────

@router.get("/config")
@limiter.limit("60/minute")
async def get_app_config(request: Request):
    """Public: return soda_player nickname and tab visibility map."""
    r = get_redis()
    return await _get_config(r)


class ConfigBody(BaseModel):
    soda_player:    Optional[str] = None
    tab_visibility: Optional[dict] = None


@router.post("/config")
@limiter.limit("20/minute")
async def patch_app_config(request: Request, body: ConfigBody, _: dict = Depends(require_admin)):
    """Admin-only: patch one or more config fields (merged with current)."""
    r = get_redis()
    cfg = await _get_config(r)

    set_fields = body.model_fields_set
    if "soda_player" in set_fields:
        val = body.soda_player
        cfg["soda_player"] = val.strip() if val and val.strip() else None

    if "tab_visibility" in set_fields and body.tab_visibility is not None:
        cfg["tab_visibility"].update(body.tab_visibility)

    await r.set(_CONFIG_KEY, json.dumps(cfg))
    return cfg
