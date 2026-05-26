"""
tournament.py — Tournament-wide settings synced through the backend.

GET  /api/tournament/lock        — public: is manual lock active?
POST /api/tournament/lock        — admin: set/clear manual lock
"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from routers.auth import require_admin
from services.redis_cache import get_redis

router = APIRouter()

_REDIS_KEY = "tournament:manual_lock"


@router.get("/lock")
async def get_lock_state():
    """Public: return whether admin has manually locked fantasy picks."""
    r = get_redis()
    val = await r.get(_REDIS_KEY)
    return {"manual_lock": val == b"1"}


class LockBody(BaseModel):
    locked: bool


@router.post("/lock")
async def set_lock_state(body: LockBody, _: dict = Depends(require_admin)):
    """Admin-only: enable or disable the manual fantasy lock."""
    r = get_redis()
    if body.locked:
        await r.set(_REDIS_KEY, b"1")
    else:
        await r.delete(_REDIS_KEY)
    return {"ok": True, "manual_lock": body.locked}
