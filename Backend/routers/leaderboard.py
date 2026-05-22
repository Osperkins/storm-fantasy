"""
leaderboard.py

GET  /api/leaderboard              — public ranking (cached 60 s)
POST /api/leaderboard/roster       — save roster (requires active session)
POST /api/leaderboard/admin/scores — update fantasy points (admin only)
"""

from fastapi import APIRouter, Depends, HTTPException
from database import get_pool
from services.redis_cache import cache_get, cache_set
from routers.auth import require_session, require_admin
from Schemas import RosterSubmitBody, AdminScoreUpdate

router = APIRouter()


@router.get("")
async def get_leaderboard():
    cached = await cache_get("leaderboard")
    if cached:
        return cached

    pool = await get_pool()

    # FIX #2: was "LEFT JOIN players p ON p.id = MAX(r.captain_id)"
    # — aggregate in JOIN condition is invalid SQL.
    # Now using a CTE: aggregate first, then join.
    rows = await pool.fetch("""
        WITH agg AS (
            SELECT
                user_id,
                MAX(CASE WHEN day = 1 THEN total_pts ELSE 0 END) AS day1_pts,
                MAX(CASE WHEN day = 2 THEN total_pts ELSE 0 END) AS day2_pts,
                SUM(total_pts)                                    AS total_pts,
                MAX(captain_id)                                   AS captain_id
            FROM rosters
            GROUP BY user_id
        )
        SELECT
            a.user_id,
            a.day1_pts,
            a.day2_pts,
            a.total_pts,
            p.nickname AS captain_nickname
        FROM agg a
        LEFT JOIN players p ON p.id = a.captain_id
        ORDER BY a.total_pts DESC
        LIMIT 100
    """)

    result = [
        {
            "id":              row["user_id"],
            "rank":            rank,
            "twitchLogin":     row["user_id"],
            "twitchAvatar":    f"https://api.dicebear.com/7.x/bottts/svg?seed={row['user_id']}",
            "day1Points":      float(row["day1_pts"] or 0),
            "day2Points":      float(row["day2_pts"] or 0),
            "totalPoints":     float(row["total_pts"] or 0),
            "captainNickname": row["captain_nickname"],
        }
        for rank, row in enumerate(rows, start=1)
    ]

    await cache_set("leaderboard", result, ttl=60)
    return result


@router.post("/roster")
async def submit_roster(body: RosterSubmitBody, session: dict = Depends(require_session)):
    """
    Save a user's final roster.
    - user_id comes from the server session (prevents impersonation).
    - total_pts is always stored as 0; only admins can update scores via
      POST /admin/scores. This prevents clients from injecting fake points.
    - captain_id must be one of the submitted player_ids.
    """
    # Validate captain is in the roster
    if body.captain_id is not None and body.captain_id not in body.player_ids:
        raise HTTPException(status_code=400, detail="captain_id must be one of player_ids")

    pool = await get_pool()
    user_id = session["nickname"]   # authoritative: from server session

    await pool.execute(
        """
        INSERT INTO rosters (user_id, day, player_ids, captain_id, total_pts)
        VALUES ($1, $2, $3, $4, 0)
        ON CONFLICT (user_id, day) DO UPDATE
          SET player_ids   = EXCLUDED.player_ids,
              captain_id   = EXCLUDED.captain_id,
              submitted_at = NOW()
        """,
        user_id,
        body.day,
        body.player_ids,
        body.captain_id,
    )

    # Bust the leaderboard cache so next GET reflects new roster
    from services.redis_cache import cache_del
    await cache_del("leaderboard")

    return {"ok": True}


@router.post("/admin/scores")
async def update_scores(body: AdminScoreUpdate, _: dict = Depends(require_admin)):
    """
    Admin-only: set total_pts for a user's day roster after manual calculation.
    Called by the admin after entering results into the Google Sheet.
    """
    pool = await get_pool()
    result = await pool.execute(
        """
        UPDATE rosters
           SET total_pts    = $3,
               submitted_at = NOW()
         WHERE user_id = $1
           AND day     = $2
        """,
        body.user_id,
        body.day,
        body.total_pts,
    )

    if result == "UPDATE 0":
        raise HTTPException(status_code=404, detail="Roster not found for this user/day")

    # Bust leaderboard cache
    from services.redis_cache import cache_del
    await cache_del("leaderboard")

    return {"ok": True}
