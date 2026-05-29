"""
stats.py

GET  /api/stats       — public: current online count + total participants
POST /api/stats/ping  — authenticated: record user as online, return same counts

Online = users who pinged within the last 5 minutes (Redis sorted set).
Total  = row count in the users table.
"""

import time
from fastapi import APIRouter, Depends, Request
from database import get_pool
from routers.auth import require_session
from services.redis_cache import get_redis
from rate_limit import limiter

router = APIRouter()

ONLINE_TTL = 5 * 60   # seconds — active window
ONLINE_KEY = "online:activity"  # Redis sorted set: member=nickname, score=unix ts


@router.get("")
@limiter.limit("60/minute")
async def get_live_stats(request: Request):
    """Public: returns {online, total} without modifying presence data."""
    r    = get_redis()
    pool = await get_pool()
    cutoff = time.time() - ONLINE_TTL
    online = await r.zcount(ONLINE_KEY, cutoff, "+inf")
    total  = await pool.fetchval("SELECT COUNT(*) FROM users")
    return {"online": int(online), "total": int(total)}


@router.post("/ping")
@limiter.limit("120/minute")
async def ping_online(request: Request, session: dict = Depends(require_session)):
    """
    Authenticated heartbeat — marks the user as online and returns live counts.
    Frontend calls this every 30 s so the sorted-set entry stays fresh.
    Stale entries (older than ONLINE_TTL) are pruned on each ping to keep
    the Redis key tidy.
    """
    r    = get_redis()
    pool = await get_pool()
    nick = session["nickname"]
    now  = time.time()

    await r.zadd(ONLINE_KEY, {nick: now})
    await r.zremrangebyscore(ONLINE_KEY, "-inf", now - ONLINE_TTL)

    online = await r.zcard(ONLINE_KEY)
    total  = await pool.fetchval("SELECT COUNT(*) FROM users")
    return {"online": int(online), "total": int(total)}
