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

AI evaluation: after storing stats, Claude evaluates event conditions for all
roster players found in the match and stores results in event_match_results.
Roster total_pts are then recalculated using per-match scoring.
"""

import json
import logging
import os

from fastapi import APIRouter, HTTPException, BackgroundTasks, Depends, Request
from database import get_pool
from services.stratz import fetch_and_score_match, fetch_recent_league_match_ids
from services.redis_cache import cache_del
from Schemas import MatchSyncRequest, MatchSyncResponse
from routers.auth import require_admin
from rate_limit import limiter
from config import CRON_SECRET, LEAGUE_ID, _day_for_timestamp

logger = logging.getLogger(__name__)

router = APIRouter()


async def _fetch_and_store_match(
    pool,
    match_id: int,
    day: int,
    source: str = "manual",
) -> tuple[dict, dict[str, int], list[int], int]:
    """
    Fetch one match from STRATZ and persist stats to the DB in a transaction.

    Returns (scored, name_to_id, matched_ids, players_updated).
    Raises ValueError on STRATZ errors; writes a sync_log row on success/error.
    """
    col = "fantasy_pts_day1" if day == 1 else "fantasy_pts_day2"

    try:
        scored = await fetch_and_score_match(match_id)
    except ValueError as exc:
        # Log failure — best-effort (don't let logging error mask the original)
        try:
            async with pool.acquire() as conn:
                await conn.execute(
                    "INSERT INTO sync_log (source, match_id, day, status, detail) VALUES ($1,$2,$3,'error',$4)",
                    source, match_id, day, str(exc),
                )
        except Exception:
            pass
        raise

    async with pool.acquire() as conn:
        async with conn.transaction():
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

            player_names = [p["name"] for p in scored["players"]]
            id_rows = await conn.fetch(
                "SELECT id, nickname FROM players WHERE nickname = ANY($1)",
                player_names,
            )
            name_to_id = {r["nickname"]: r["id"] for r in id_rows}

            stats_rows = [
                (
                    name_to_id[p["name"]],
                    scored["match_id"], day,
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
                    matched_ids, day,
                )

    # Write success to sync_log
    try:
        async with pool.acquire() as conn:
            await conn.execute(
                "INSERT INTO sync_log (source, match_id, day, status, detail) VALUES ($1,$2,$3,'ok',$4)",
                source, match_id, day,
                f"{len(stats_rows)} players updated",
            )
    except Exception:
        pass

    return scored, name_to_id, matched_ids, len(stats_rows)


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
    pool = await get_pool()
    try:
        scored, name_to_id, matched_ids, players_updated = await _fetch_and_store_match(
            pool, body.match_id, body.day, source="manual"
        )
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    # ── AI eval + roster recalculation run in the background ────────────────
    # This keeps the sync endpoint fast (~3-4 s) regardless of roster count.
    # BackgroundTasks run after the response is sent but within Vercel's
    # maxDuration window (30 s), so they complete unless the function is killed.
    bg.add_task(
        _bg_eval_and_recalc,
        pool,
        scored["match_id"],
        body.day,
        scored["players"],
        name_to_id,
        matched_ids,
    )

    return MatchSyncResponse(
        match_id=scored["match_id"],
        players_updated=players_updated,
        duration=scored["duration"],
        radiant_win=scored["radiant_win"],
    )


@router.post("/auto-sync")
@limiter.limit("10/minute")
async def auto_sync_cron(request: Request, bg: BackgroundTasks):
    """
    Cron-triggered endpoint: fetch recent league matches from STRATZ,
    sync any that aren't already in the DB, queue AI eval + recalc.

    Authentication: Authorization: Bearer <CRON_SECRET> header.
    Called by GitHub Actions / cron-job.org on a schedule.
    """
    # Auth: if CRON_SECRET is configured — require matching Bearer token.
    # If CRON_SECRET is not set — endpoint is open (rate-limited, idempotent).
    if CRON_SECRET:
        auth_header = request.headers.get("Authorization", "")
        if auth_header != f"Bearer {CRON_SECRET}":
            raise HTTPException(status_code=401, detail="Invalid CRON_SECRET")

    if not LEAGUE_ID:
        return {"ok": False, "detail": "LEAGUE_ID not configured — set it in Vercel env vars"}

    pool = await get_pool()

    # 1. Fetch recent league matches from STRATZ
    try:
        recent = await fetch_recent_league_match_ids(LEAGUE_ID)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"STRATZ error: {exc}")

    if not recent:
        return {"ok": True, "checked": 0, "synced": [], "skipped_existing": 0, "errors": []}

    # 2. Filter already-synced matches
    all_ids = [m["id"] for m in recent]
    existing_rows = await pool.fetch("SELECT id FROM matches WHERE id = ANY($1)", all_ids)
    existing_ids  = {r["id"] for r in existing_rows}

    to_sync = [m for m in recent if m["id"] not in existing_ids]

    synced: list[int] = []
    errors: list[dict] = []

    # 3. Sync each new match and queue background tasks
    for match_info in to_sync:
        match_id = match_info["id"]
        day      = _day_for_timestamp(match_info["end"]) if match_info.get("end") else 1
        try:
            scored, name_to_id, matched_ids, _ = await _fetch_and_store_match(
                pool, match_id, day, source="cron"
            )
            bg.add_task(
                _bg_eval_and_recalc,
                pool, scored["match_id"], day,
                scored["players"], name_to_id, matched_ids,
            )
            synced.append(match_id)
        except Exception as exc:
            logger.error("auto-sync failed for match %s: %s", match_id, exc)
            errors.append({"match_id": match_id, "error": str(exc)})

    return {
        "ok":               True,
        "checked":          len(recent),
        "synced":           synced,
        "skipped_existing": len(existing_ids),
        "errors":           errors,
    }


@router.post("/admin/trigger-auto-sync")
@limiter.limit("5/minute")
async def admin_trigger_auto_sync(
    request: Request,
    bg: BackgroundTasks,
    _: dict = Depends(require_admin),
):
    """
    Admin-only: manually trigger auto-sync (same logic as the cron endpoint).
    Useful for testing or forcing a sync from the admin panel.
    """
    if not LEAGUE_ID:
        return {"ok": False, "detail": "LEAGUE_ID not configured"}

    pool = await get_pool()

    try:
        recent = await fetch_recent_league_match_ids(LEAGUE_ID)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"STRATZ error: {exc}")

    if not recent:
        return {"ok": True, "checked": 0, "synced": [], "skipped_existing": 0, "errors": []}

    all_ids      = [m["id"] for m in recent]
    existing_ids = {r["id"] for r in await pool.fetch("SELECT id FROM matches WHERE id = ANY($1)", all_ids)}
    to_sync      = [m for m in recent if m["id"] not in existing_ids]

    synced: list[int] = []
    errors: list[dict] = []

    for match_info in to_sync:
        match_id = match_info["id"]
        day      = _day_for_timestamp(match_info["end"]) if match_info.get("end") else 1
        try:
            scored, name_to_id, matched_ids, _ = await _fetch_and_store_match(
                pool, match_id, day, source="admin_trigger"
            )
            bg.add_task(
                _bg_eval_and_recalc,
                pool, scored["match_id"], day,
                scored["players"], name_to_id, matched_ids,
            )
            synced.append(match_id)
        except Exception as exc:
            errors.append({"match_id": match_id, "error": str(exc)})

    return {
        "ok":               True,
        "checked":          len(recent),
        "synced":           synced,
        "skipped_existing": len(existing_ids),
        "errors":           errors,
    }


@router.get("/sync-log")
@limiter.limit("30/minute")
async def get_sync_log(request: Request, _: dict = Depends(require_admin)):
    """Admin-only: last 50 sync_log entries for the MatchesPanel history view."""
    pool = await get_pool()
    rows = await pool.fetch(
        """
        SELECT id, source, match_id, day, status, detail, created_at
        FROM sync_log
        ORDER BY created_at DESC
        LIMIT 50
        """
    )
    return [
        {
            "id":         r["id"],
            "source":     r["source"],
            "match_id":   r["match_id"],
            "day":        r["day"],
            "status":     r["status"],
            "detail":     r["detail"],
            "created_at": r["created_at"].isoformat() if r["created_at"] else None,
        }
        for r in rows
    ]


@router.get("/{match_id}")
@limiter.limit("30/minute")
async def get_match(request: Request, match_id: int):
    pool = await get_pool()
    row = await pool.fetchrow("SELECT * FROM matches WHERE id = $1", match_id)
    if not row:
        raise HTTPException(status_code=404, detail="Match not found")
    return dict(row)


# ── Background task: AI eval + roster recalculation ──────────────────────────

async def _bg_eval_and_recalc(
    pool,
    match_id:          int,
    day:               int,
    match_players_raw: list[dict],
    name_to_id:        dict[str, int],
    matched_ids:       list[int],
) -> None:
    """
    Runs after the sync response is sent.
    1. AI condition evaluation (Claude API) — stores to event_match_results
    2. Recalculate total_pts for every roster of this day
    3. Bust leaderboard + players cache
    """
    # 1. AI eval
    if os.environ.get("ANTHROPIC_API_KEY") and matched_ids:
        try:
            n = await _evaluate_and_store_conditions(
                pool=pool,
                match_id=match_id,
                day=day,
                match_players_raw=match_players_raw,
                name_to_id=name_to_id,
            )
            logger.info("AI conditions evaluated for match %s: %d result(s)", match_id, n)
        except Exception as exc:
            logger.warning("AI condition evaluation skipped for match %s: %s", match_id, exc)

    # 2. Roster recalculation (O(n_rosters) DB queries — runs in background to avoid timeout)
    try:
        from routers.leaderboard import _calc_roster_pts  # local import — avoids circular dep at module load

        roster_rows = await pool.fetch(
            "SELECT user_id, player_ids, captain_id FROM rosters WHERE day = $1", day,
        )
        async with pool.acquire() as conn:
            for roster in roster_rows:
                total = await _calc_roster_pts(
                    pool,
                    list(roster["player_ids"] or []),
                    roster["captain_id"],
                    day,
                    roster["user_id"],
                )
                await conn.execute(
                    "UPDATE rosters SET total_pts = $1 WHERE user_id = $2 AND day = $3",
                    total, roster["user_id"], day,
                )
        logger.info(
            "Roster recalculation complete for day %s: %d roster(s)", day, len(roster_rows)
        )
    except Exception as exc:
        logger.error("Roster recalculation failed for day %s: %s", day, exc)

    # 3. Cache bust
    await cache_del(f"players:day{day}")
    await cache_del("leaderboard")


# ── AI evaluation helper ──────────────────────────────────────────────────────

async def _evaluate_and_store_conditions(
    pool,
    match_id:         int,
    day:              int,
    match_players_raw: list[dict],   # scored["players"] from STRATZ
    name_to_id:       dict[str, int],  # nickname → player_id (tournament players only)
) -> int:
    """
    For every roster player found in this match, evaluate their chosen event
    condition via Claude AI and store the result in event_match_results.

    Returns the number of unique (player_id, event_id) pairs evaluated.
    """
    from services.ai_eval import evaluate_conditions_for_match

    # 1. Get roles for tournament players present in this match
    pid_list = list(name_to_id.values())
    role_rows = await pool.fetch(
        "SELECT id, nickname, role FROM players WHERE id = ANY($1)", pid_list
    )
    pid_to_role:  dict[int, str] = {r["id"]: r["role"]     for r in role_rows}
    name_to_role: dict[str, str] = {r["nickname"]: r["role"] for r in role_rows}

    # 2. Build full match player list for AI context (all 10, with role where known)
    match_players_for_ai: list[dict] = [
        {
            "nickname":     p["name"],
            "role":         name_to_role.get(p["name"], "?"),
            "kills":        p.get("kills", 0),
            "deaths":       p.get("deaths", 0),
            "assists":      p.get("assists", 0),
            "last_hits":    p.get("last_hits", 0),
            "gpm":          p.get("gpm", 0),
            "xpm":          p.get("xpm", 0),
            "hero_damage":  p.get("hero_damage", 0),
            "tower_damage": p.get("tower_damage", 0),
            "healing":      p.get("healing", 0),
        }
        for p in match_players_raw
    ]

    # 3. Find rosters for this day that contain any match player
    roster_rows = await pool.fetch(
        "SELECT user_id, player_ids FROM rosters WHERE day = $1", day
    )
    # Build set of pid_list members for fast lookup
    match_pid_set = set(pid_list)
    affected: dict[str, list[int]] = {}
    for row in roster_rows:
        in_match = [pid for pid in (row["player_ids"] or []) if pid in match_pid_set]
        if in_match:
            affected[row["user_id"]] = in_match

    if not affected:
        return 0

    # 4. Get event rolls for affected users
    user_ids = list(affected.keys())
    roll_rows = await pool.fetch(
        "SELECT user_id, rolls FROM event_rolls WHERE user_id = ANY($1) AND day = $2",
        user_ids, day,
    )
    roll_map: dict[str, dict] = {
        r["user_id"]: json.loads(r["rolls"]) for r in roll_rows
    }

    # 5. Skip players that already have a manual override
    manual_rows = await pool.fetch(
        "SELECT user_id, role, player_id FROM event_results "
        "WHERE day = $1 AND source = 'manual'", day,
    )
    manual_set: set[tuple[str, str, int]] = {
        (r["user_id"], r["role"], int(r["player_id"])) for r in manual_rows
    }

    # 6. Collect unique (player_id, event_id) pairs — avoid duplicate AI calls
    # key = (player_id, event_id), value = {player_nickname, event_desc}
    unique_evals: dict[tuple[int, int], dict] = {}

    for user_id, pids in affected.items():
        rolls = roll_map.get(user_id, {})
        for pid in pids:
            role = pid_to_role.get(pid)
            if not role:
                continue
            chosen = rolls.get(role, {}).get("chosen") if isinstance(rolls.get(role), dict) else None
            if not chosen:
                continue
            event_id  = chosen.get("event_id")
            event_desc = chosen.get("desc", "")
            if not event_id or not event_desc:
                continue
            if (user_id, role, pid) in manual_set or (user_id, role, 0) in manual_set:
                continue  # manual override already set — respect it

            key = (pid, event_id)
            if key not in unique_evals:
                # Resolve nickname for this player_id
                nick = next(
                    (p["name"] for p in match_players_raw if name_to_id.get(p["name"]) == pid),
                    f"pid:{pid}",
                )
                unique_evals[key] = {
                    "player_nickname": nick,
                    "event_desc":      event_desc,
                    "key":             key,
                }

    if not unique_evals:
        return 0

    # 7. Call Claude to evaluate all conditions in one batch
    evals_list = list(unique_evals.values())
    results = await evaluate_conditions_for_match(match_players_for_ai, evals_list)

    # 8. Store results in event_match_results
    if results:
        rows_to_insert = [
            (player_id, match_id, event_id, bool(met))
            for (player_id, event_id), met in results.items()
        ]
        await pool.executemany(
            """
            INSERT INTO event_match_results (player_id, match_id, event_id, met, source)
            VALUES ($1, $2, $3, $4, 'ai')
            ON CONFLICT (player_id, match_id, event_id) DO UPDATE
              SET met = EXCLUDED.met, source = 'ai', created_at = NOW()
            """,
            rows_to_insert,
        )

    return len(results)
