from fastapi import APIRouter, HTTPException, Query
# FIX: database.py is in Backend/ root, not db/database
from database import get_pool
from services.redis_cache import cache_get, cache_set

router = APIRouter()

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