"""
matches.py

POST /api/match/sync   — fetch from STRATZ, persist, update fantasy pts (admin only)
GET  /api/match/{id}   — inspect raw match data

FIX #5:  replaced N+1 (3 DB calls per player × 10 players = 30 round-trips)
         with a single transaction:
         1. fetch all matching player ids in one SELECT ... = ANY($1)
         2. batch-insert stats with executemany
         3. single UPDATE … WHERE player_id = ANY(…) for fantasy totals

FIX #11: POST /sync now requires admin session.
"""

import json

from fastapi import APIRouter, HTTPException, BackgroundTasks, Depends, Request
from database import get_pool
from services.stratz import fetch_and_score_match
from services.redis_cache import cache_del
from Schemas import MatchSyncRequest, MatchSyncResponse
from routers.auth import require_admin
from rate_limit import limiter

router = APIRouter()


@router.post("/sync", response_model=MatchSyncResponse)
@limiter.limit("5/minute")
async def sync_match(
    request: Request,
    body: MatchSyncRequest,
    bg: BackgroundTasks,
    _session: dict = Depends(require_admin),   # FIX #11
):
    """
    Fetch a match from STRATZ, compute fantasy points,
    persist to DB, invalidate player cache.
    """
    try:
        scored = await fetch_and_score_match(body.match_id)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    pool = await get_pool()
    col  = "fantasy_pts_day1" if body.day == 1 else "fantasy_pts_day2"

    # ── All DB work inside one transaction ────────────────────────
    async with pool.acquire() as conn:
        async with conn.transaction():

            # 1. Upsert the match record
            await conn.execute(
                """
                INSERT INTO matches (id, duration, radiant_win, raw_data)
                VALUES ($1, $2, $3, $4)
                ON CONFLICT (id) DO UPDATE
                  SET duration    = EXCLUDED.duration,
                      radiant_win = EXCLUDED.radiant_win,
                      raw_data    = EXCLUDED.raw_data,
                      synced_at   = NOW()
                """,
                scored["match_id"], scored["duration"],
                scored["radiant_win"], json.dumps(scored["players"]),
            )

            # 2. Bulk-fetch player IDs by nickname (one query instead of N)
            player_names = [p["name"] for p in scored["players"]]
            id_rows = await conn.fetch(
                "SELECT id, nickname FROM players WHERE nickname = ANY($1)",
                player_names,
            )
            name_to_id = {r["nickname"]: r["id"] for r in id_rows}

            # 3. Batch-insert stats for found players
            stats_rows = [
                (
                    name_to_id[p["name"]],
                    scored["match_id"], body.day,
                    p["kills"], p["deaths"], p["assists"],
                    p["last_hits"], p["denies"], p["gpm"], p["xpm"],
                    p["hero_damage"], p["tower_damage"], p["healing"],
                    p["fantasy_pts"],
                )
                for p in scored["players"]
                if p["name"] in name_to_id
            ]

            await conn.executemany(
                """
                INSERT INTO player_match_stats
                    (player_id, match_id, day, kills, deaths, assists,
                     last_hits, denies, gpm, xpm, hero_damage, tower_damage,
                     healing, fantasy_pts)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
                ON CONFLICT (player_id, match_id) DO UPDATE
                  SET fantasy_pts  = EXCLUDED.fantasy_pts,
                      kills        = EXCLUDED.kills,
                      deaths       = EXCLUDED.deaths,
                      assists      = EXCLUDED.assists,
                      last_hits    = EXCLUDED.last_hits,
                      denies       = EXCLUDED.denies,
                      gpm          = EXCLUDED.gpm,
                      xpm          = EXCLUDED.xpm,
                      hero_damage  = EXCLUDED.hero_damage,
                      tower_damage = EXCLUDED.tower_damage,
                      healing      = EXCLUDED.healing
                """,
                stats_rows,
            )

            # 4. Single UPDATE for all matched players' fantasy totals
            matched_ids = list(name_to_id.values())
            if matched_ids:
                await conn.execute(
                    f"""
                    UPDATE players
                    SET {col} = sub.pts, updated_at = NOW()
                    FROM (
                        SELECT player_id,
                               COALESCE(SUM(fantasy_pts), 0) AS pts
                        FROM player_match_stats
                        WHERE player_id = ANY($1) AND day = $2
                        GROUP BY player_id
                    ) sub
                    WHERE players.id = sub.player_id
                    """,
                    matched_ids, body.day,
                )

            # 5. Recalculate total_pts for all submitted rosters of this day.
            #    After player points change, every roster that contains those
            #    players must be updated (captain still counts as ×2).
            await conn.execute(
                f"""
                UPDATE rosters r
                SET total_pts = sub.total
                FROM (
                    SELECT
                        r2.id AS roster_id,
                        COALESCE(SUM(
                            CASE WHEN r2.captain_id = p.id
                                 THEN p.{col} * 2
                                 ELSE p.{col}
                            END
                        ), 0) AS total
                    FROM rosters r2
                    JOIN players p ON p.id = ANY(r2.player_ids)
                    WHERE r2.day = $1
                    GROUP BY r2.id
                ) sub
                WHERE r.id = sub.roster_id AND r.day = $1
                """,
                body.day,
            )

    updated = len(stats_rows)

    bg.add_task(cache_del, f"players:day{body.day}")
    bg.add_task(cache_del, "leaderboard")

    return MatchSyncResponse(
        match_id=scored["match_id"],
        players_updated=updated,
        duration=scored["duration"],
        radiant_win=scored["radiant_win"],
    )


@router.get("/{match_id}")
@limiter.limit("30/minute")
async def get_match(request: Request, match_id: int):
    pool = await get_pool()
    row = await pool.fetchrow("SELECT * FROM matches WHERE id = $1", match_id)
    if not row:
        raise HTTPException(status_code=404, detail="Match not found")
    return dict(row)
