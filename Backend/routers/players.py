import os
from fastapi import APIRouter, HTTPException, Query, Header
from pydantic import BaseModel
from typing import Optional
# FIX: database.py is in Backend/ root, not db/database
from database import get_pool
from services.redis_cache import cache_get, cache_set, cache_del

router = APIRouter()

SYNC_TOKEN = os.environ.get("PLAYERS_SYNC_TOKEN", "")

class PlayerSyncRequest(BaseModel):
    nickname: str
    team:     str = "TBD"
    role:     str = "Support"
    country:  str = "Unknown"
    mmr:      int = 0

CACHE_TTL = 60  # seconds

@router.get("")
async def get_players(day: int = Query(default=1, ge=1, le=2)):  # FIX #10
    """Return all players with fantasy points for the given day."""
    cache_key = f"players:day{day}"
    cached = await cache_get(cache_key)
    if cached:
        return cached

    pool = await get_pool()
    # FIX: use parameterised col selection to avoid SQL injection risk
    col = "fantasy_pts_day1" if day == 1 else "fantasy_pts_day2"

    rows = await pool.fetch(f"""
        SELECT id, nickname, team, role, country, mmr,
               {col} AS fantasy_pts, avatar, twitch
        FROM players
        ORDER BY {col} DESC
    """)

    result = [
        {
            "id":            r["id"],
            "nickname":      r["nickname"],
            "team":          r["team"],
            "role":          r["role"],
            "country":       r["country"],
            "mmr":           r["mmr"],
            "fantasyPoints": r["fantasy_pts"],
            "avatar":        r["avatar"],
            "twitch":        r["twitch"],
        }
        for r in rows
    ]

    await cache_set(cache_key, result, CACHE_TTL)
    return result

@router.post("/sync")
async def sync_player(
    body: PlayerSyncRequest,
    x_sync_token: Optional[str] = Header(default=None),
):
    """
    Called by Google Apps Script on form submit.
    Upserts a player into the DB so they can register on the site.
    Protected by PLAYERS_SYNC_TOKEN header.
    """
    if not SYNC_TOKEN or x_sync_token != SYNC_TOKEN:
        raise HTTPException(status_code=401, detail="Invalid sync token")

    nick = body.nickname.strip()
    if not nick:
        raise HTTPException(status_code=400, detail="Nickname is required")

    pool = await get_pool()

    # Use nickname hash as stable id if no explicit id
    import hashlib
    stable_id = int(hashlib.md5(nick.lower().encode()).hexdigest()[:8], 16)

    await pool.execute("""
        INSERT INTO players (id, nickname, team, role, country, mmr)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (id) DO UPDATE
          SET nickname = EXCLUDED.nickname,
              team     = EXCLUDED.team,
              role     = EXCLUDED.role,
              country  = EXCLUDED.country,
              mmr      = EXCLUDED.mmr
    """, stable_id, nick, body.team, body.role, body.country, body.mmr)

    # Bust players cache
    await cache_del("players:day1")
    await cache_del("players:day2")

    return {"ok": True, "nickname": nick}


@router.get("/{player_id}/stats")
async def get_player_stats(player_id: int, day: int = Query(default=1, ge=1, le=2)):  # FIX #10
    pool = await get_pool()
    rows = await pool.fetch("""
        SELECT pms.*, m.duration, m.radiant_win
        FROM player_match_stats pms
        JOIN matches m ON m.id = pms.match_id
        WHERE pms.player_id = $1 AND pms.day = $2
        ORDER BY m.synced_at DESC
    """, player_id, day)

    if not rows:
        raise HTTPException(status_code=404, detail="No stats found")

    return [dict(r) for r in rows]