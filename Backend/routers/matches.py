"""
matches.py

POST /api/match/sync   — fetch from OpenDota, persist, update fantasy pts (admin only)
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
import asyncio

from services.opendota import fetch_and_score_match, fetch_player_recent_match_ids
from services.redis_cache import cache_del
from Schemas import MatchSyncRequest, MatchSyncResponse
from routers.auth import require_admin
from rate_limit import limiter
from config import CRON_SECRET, AUTO_SYNC_ENABLED, _day_for_timestamp

logger = logging.getLogger(__name__)

router = APIRouter()


async def _fetch_and_store_match(
    pool,
    match_id: int,
    day: int,
    source: str = "manual",
) -> tuple[dict, dict[str, int], list[int], int, list[str]]:
    """
    Fetch one match from OpenDota and persist stats to the DB in a transaction.

    Returns (scored, name_to_id, matched_ids, players_updated, players_not_found).
    players_not_found: OpenDota display names that had no matching row in players table.
    Raises ValueError on fetch errors; writes a sync_log row on success/error.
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
            # Pass 1 — match by official nickname OR steam_name alias.
            id_rows = await conn.fetch(
                "SELECT id, nickname, steam_name FROM players "
                "WHERE nickname = ANY($1) OR steam_name = ANY($1)",
                player_names,
            )
            name_to_id: dict[str, int] = {}
            for r in id_rows:
                name_to_id[r["nickname"]] = r["id"]
                if r["steam_name"]:
                    name_to_id[r["steam_name"]] = r["id"]

            # Pass 2 — for players still unmatched, fall back to steam_id
            # (permanent Steam32 account ID, immune to display-name changes).
            # Only runs when at least one player wasn't matched above.
            unmatched_players = [p for p in scored["players"] if p["name"] not in name_to_id]
            if unmatched_players:
                account_ids = [int(p["steam_id"]) for p in unmatched_players if p.get("steam_id")]
                if account_ids:
                    sid_rows = await conn.fetch(
                        "SELECT id, steam_id FROM players WHERE steam_id = ANY($1)",
                        account_ids,
                    )
                    sid_to_pid = {int(r["steam_id"]): r["id"] for r in sid_rows}
                    for p in unmatched_players:
                        sid = p.get("steam_id")
                        if sid and int(sid) in sid_to_pid:
                            name_to_id[p["name"]] = sid_to_pid[int(sid)]

            # Dedupe by player_id: if two match slots resolve to the SAME
            # tournament player (e.g. one slot matches the nickname, another the
            # steam_name alias, or a steam_id collision), a batch with two rows
            # sharing (player_id, match_id) makes ON CONFLICT raise
            # "cannot affect row a second time" → 500. Keep the first slot.
            stats_rows = []
            _seen_pids: set[int] = set()
            for p in scored["players"]:
                if p["name"] not in name_to_id:
                    continue
                pid = name_to_id[p["name"]]
                if pid in _seen_pids:
                    continue
                _seen_pids.add(pid)
                stats_rows.append((
                    pid,
                    scored["match_id"], day,
                    p["kills"], p["deaths"], p["assists"],
                    p["last_hits"], p["denies"], p["gpm"], p["xpm"],
                    p["hero_damage"], p["tower_damage"], p["healing"],
                    p["fantasy_pts"],
                ))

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

            matched_ids = list(set(name_to_id.values()))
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

    players_not_found = [p["name"] for p in scored["players"] if p["name"] not in name_to_id]
    return scored, name_to_id, matched_ids, len(stats_rows), players_not_found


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
        scored, name_to_id, matched_ids, players_updated, players_not_found = await _fetch_and_store_match(
            pool, body.match_id, body.day, source="manual"
        )
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        # Surface the real cause instead of a blind 500 (admin-only endpoint).
        logger.exception("sync_match failed for match %s day %s", body.match_id, body.day)
        try:
            await pool.execute(
                "INSERT INTO sync_log (source, match_id, day, status, detail) VALUES ('manual',$1,$2,'error',$3)",
                body.match_id, body.day, f"{type(e).__name__}: {e}",
            )
        except Exception:
            pass
        raise HTTPException(status_code=500, detail=f"{type(e).__name__}: {e}")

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
        players_not_found=players_not_found,
    )


async def _discover_recent_matches(pool) -> list[dict]:
    """
    Collect recent match IDs by querying STRATZ for each tournament player's
    match history (up to 15 matches each). Results are deduped and sorted newest-first.

    This approach works for custom-lobby tournaments that have no STRATZ league ID.
    players.id is assumed to be the Steam32 account ID (standard for Dota 2 systems).
    """
    player_rows = await pool.fetch("SELECT id FROM players")
    steam_ids   = [int(r["id"]) for r in player_rows]

    if not steam_ids:
        return []

    # Limit concurrency so we don't hammer STRATZ (5 parallel requests max)
    sem = asyncio.Semaphore(5)
    match_end: dict[int, int] = {}   # match_id → end timestamp (deduped)

    async def fetch_one(sid: int) -> None:
        async with sem:
            try:
                matches = await fetch_player_recent_match_ids(sid)
                for m in matches:
                    if m["id"] not in match_end:
                        match_end[m["id"]] = m.get("end", 0)
            except Exception as exc:
                logger.debug("STRATZ player history failed for %s: %s", sid, exc)

    await asyncio.gather(*[fetch_one(sid) for sid in steam_ids])

    result = [{"id": mid, "end": end} for mid, end in match_end.items()]
    result.sort(key=lambda x: x["end"], reverse=True)
    return result[:60]   # cap: safety valve against syncing hundreds of old matches


async def _run_auto_sync(pool, bg: BackgroundTasks, source: str) -> dict:
    """Shared auto-sync logic used by both the cron and admin-trigger endpoints."""
    # Discovery only works when players.id holds real Steam32 account IDs.
    # Here players.id is a djb2 hash, so discovery would silently find nothing.
    # Return an explicit "disabled" response instead of misleading zeros.
    if not AUTO_SYNC_ENABLED:
        return {
            "ok": True,
            "disabled": True,
            "reason": "auto-sync discovery disabled: players.id is not a Steam32 "
                      "account id. Sync matches manually by match_id, or set "
                      "AUTO_SYNC_ENABLED=true after populating real Steam32 ids.",
            "checked": 0, "synced": [], "skipped_existing": 0, "errors": [],
        }

    recent = await _discover_recent_matches(pool)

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
            scored, name_to_id, matched_ids, _, _nf = await _fetch_and_store_match(
                pool, match_id, day, source=source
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


@router.post("/auto-sync")
@limiter.limit("10/minute")
async def auto_sync_cron(request: Request, bg: BackgroundTasks):
    """
    Cron-triggered endpoint: discover and sync new tournament matches from STRATZ
    by querying each tournament player's recent match history.

    No STRATZ league ID needed — works for custom-lobby tournaments.
    Auth: Bearer CRON_SECRET if configured, otherwise open (rate-limited, idempotent).
    Trigger via GitHub Actions schedule every 10 minutes.
    """
    if CRON_SECRET:
        auth_header = request.headers.get("Authorization", "")
        if auth_header != f"Bearer {CRON_SECRET}":
            raise HTTPException(status_code=401, detail="Invalid CRON_SECRET")

    pool = await get_pool()
    try:
        return await _run_auto_sync(pool, bg, source="cron")
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Auto-sync error: {exc}")


@router.post("/admin/trigger-auto-sync")
@limiter.limit("5/minute")
async def admin_trigger_auto_sync(
    request: Request,
    bg: BackgroundTasks,
    _: dict = Depends(require_admin),
):
    """
    Admin-only: manually trigger auto-sync from the admin panel.
    Same discovery logic as the cron endpoint.
    """
    pool = await get_pool()
    try:
        return await _run_auto_sync(pool, bg, source="admin_trigger")
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Auto-sync error: {exc}")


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


# ── Match deletion + rollback (admin) ────────────────────────────────────────

async def _recompute_after_delete(pool, affected_players: list[int], affected_days: list[int]) -> dict:
    """
    After match rows are removed, recompute the running totals the delete does
    NOT auto-revert: players.fantasy_pts_dayN and rosters.total_pts. Then bust
    the leaderboard/players caches. Mirrors cleanup_match.py so the DB looks
    like the match was never synced.
    """
    from routers.leaderboard import _calc_roster_pts  # local import — avoid circular dep

    # 1. Recompute players.fantasy_pts_dayN from the REMAINING stats.
    for day in affected_days:
        col = "fantasy_pts_day1" if day == 1 else "fantasy_pts_day2"
        if affected_players:
            await pool.execute(
                f"""
                UPDATE players p
                SET {col} = COALESCE((
                    SELECT SUM(fantasy_pts) FROM player_match_stats
                    WHERE player_id = p.id AND day = $2
                ), 0)
                WHERE p.id = ANY($1)
                """,
                affected_players, day,
            )

    # 2. Recompute roster totals for affected days using the site's own scorer.
    rosters_recomputed = 0
    for day in affected_days:
        roster_rows = await pool.fetch(
            "SELECT user_id, player_ids, captain_id FROM rosters WHERE day = $1", day
        )
        async with pool.acquire() as conn:
            for roster in roster_rows:
                # Per-roster guard: one bad roster must not abort the rest and
                # leave the remaining rosters with stale (pre-delete) totals.
                try:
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
                    rosters_recomputed += 1
                except Exception as exc:
                    logger.error(
                        "recompute failed for roster user=%s day=%s: %s",
                        roster["user_id"], day, exc,
                    )

    # 3. Bust caches so the site reflects the rollback immediately.
    for day in affected_days:
        await cache_del(f"players:day{day}")
    await cache_del("players:day1")
    await cache_del("players:day2")
    await cache_del("leaderboard")

    return {"players_recomputed": len(affected_players), "rosters_recomputed": rosters_recomputed}


@router.delete("/admin/matches")
@limiter.limit("5/minute")
async def delete_all_matches(request: Request, _: dict = Depends(require_admin)):
    """
    Admin-only: delete EVERY match and roll back ALL of its effects.
    Removes event_match_results + matches (cascades player_match_stats), then
    zeroes player day totals and recomputes every roster's total_pts.
    """
    pool = await get_pool()

    match_count = await pool.fetchval("SELECT COUNT(*) FROM matches")
    if not match_count:
        return {"ok": True, "deleted": 0, "players_recomputed": 0, "rosters_recomputed": 0}

    # Delete derived rows first (no FK cascade on event_match_results), then matches.
    await pool.execute("DELETE FROM event_match_results")
    await pool.execute("DELETE FROM matches")  # cascades player_match_stats

    # With every match gone, all derived scores are zero by definition. Set them
    # DIRECTLY rather than looping the per-roster scorer: a direct UPDATE can't
    # leave a straggler row with stale points if the scorer throws mid-loop, and
    # it's far faster. Mirrors the "tournament fully rolled back" state.
    players_zeroed  = await pool.execute("UPDATE players SET fantasy_pts_day1 = 0, fantasy_pts_day2 = 0")
    rosters_zeroed  = await pool.execute("UPDATE rosters SET total_pts = 0")

    # Bust caches so the leaderboard reflects the wipe immediately.
    await cache_del("players:day1")
    await cache_del("players:day2")
    await cache_del("leaderboard")

    def _count(tag: str) -> int:
        # asyncpg returns e.g. "UPDATE 42"; pull the trailing integer.
        try:
            return int(tag.rsplit(" ", 1)[-1])
        except (ValueError, AttributeError):
            return 0

    try:
        await pool.execute(
            "INSERT INTO sync_log (source, match_id, day, status, detail) VALUES ($1,$2,$3,$4,$5)",
            "manual", None, None, "ok", f"deleted ALL matches ({match_count})",
        )
    except Exception:
        pass

    return {
        "ok": True,
        "deleted": int(match_count),
        "players_recomputed": _count(players_zeroed),
        "rosters_recomputed": _count(rosters_zeroed),
    }


@router.delete("/admin/matches/{match_id}")
@limiter.limit("10/minute")
async def delete_one_match(request: Request, match_id: int, _: dict = Depends(require_admin)):
    """
    Admin-only: delete one match by id and roll back its effects (mirrors
    cleanup_match.py). Recomputes only the affected players/days.
    """
    pool = await get_pool()

    # Figure out who/what is affected BEFORE deleting anything.
    rows = await pool.fetch(
        "SELECT DISTINCT player_id, day FROM player_match_stats WHERE match_id = $1",
        match_id,
    )
    affected_players = sorted({int(r["player_id"]) for r in rows})
    affected_days    = sorted({int(r["day"]) for r in rows})

    match_exists = await pool.fetchval("SELECT 1 FROM matches WHERE id = $1", match_id)
    if not match_exists and not rows:
        raise HTTPException(status_code=404, detail=f"Match {match_id} not found")

    await pool.execute("DELETE FROM event_match_results WHERE match_id = $1", match_id)
    await pool.execute("DELETE FROM matches WHERE id = $1", match_id)  # cascades stats

    recomputed = await _recompute_after_delete(pool, affected_players, affected_days)

    try:
        await pool.execute(
            "INSERT INTO sync_log (source, match_id, day, status, detail) VALUES ($1,$2,$3,$4,$5)",
            "manual", match_id, (affected_days[0] if affected_days else None), "ok", "match deleted (rollback)",
        )
    except Exception:
        pass

    return {"ok": True, "deleted": 1, "match_id": match_id, "days": affected_days, **recomputed}


@router.get("")
@limiter.limit("60/minute")
async def list_matches(request: Request):
    """
    Public: return all synced matches ordered newest-first.
    Includes per-match day (from player_match_stats) and the list of
    tournament players found in each match.
    """
    pool = await get_pool()
    rows = await pool.fetch("""
        SELECT
            m.id,
            m.duration,
            m.radiant_win,
            m.synced_at,
            MIN(pms.day)::int            AS day,
            ARRAY_REMOVE(
                ARRAY_AGG(p.nickname ORDER BY p.nickname),
                NULL
            )                            AS players
        FROM matches m
        LEFT JOIN player_match_stats pms ON pms.match_id = m.id
        LEFT JOIN players p              ON p.id = pms.player_id
        GROUP BY m.id, m.duration, m.radiant_win, m.synced_at
        ORDER BY m.synced_at DESC
    """)
    return [
        {
            "match_id":   int(r["id"]),
            "duration":   r["duration"],
            "radiant_win": r["radiant_win"],
            "synced_at":  r["synced_at"].isoformat() if r["synced_at"] else None,
            "day":        r["day"],
            "players":    list(r["players"] or []),
        }
        for r in rows
    ]


@router.get("/{match_id}/stats")
@limiter.limit("30/minute")
async def get_match_stats(request: Request, match_id: int):
    """
    Public: per-player basic stats for one match (from stored raw_data).
    Tournament players are resolved to their official nickname; everyone else
    keeps their Steam display name. Used by the public Matches page expand view.
    """
    pool = await get_pool()
    row = await pool.fetchrow(
        "SELECT id, duration, radiant_win, raw_data FROM matches WHERE id = $1",
        match_id,
    )
    if not row:
        raise HTTPException(status_code=404, detail="Match not found")

    raw = row["raw_data"]
    players_raw = json.loads(raw) if isinstance(raw, str) else (raw or [])

    # Resolve tournament nicknames by the same alias rule used at sync time
    # (official nickname OR steam_name).
    names = [p.get("name") for p in players_raw if p.get("name")]
    alias_to_nick: dict[str, str] = {}
    if names:
        prows = await pool.fetch(
            "SELECT nickname, steam_name FROM players "
            "WHERE nickname = ANY($1) OR steam_name = ANY($1)",
            names,
        )
        for r in prows:
            alias_to_nick[r["nickname"]] = r["nickname"]
            if r["steam_name"]:
                alias_to_nick[r["steam_name"]] = r["nickname"]

    players = [
        {
            "name":         p.get("name"),
            "tournament":   alias_to_nick.get(p.get("name")),  # None if not a tournament player
            "hero_id":      p.get("hero_id"),
            "is_radiant":   p.get("is_radiant"),
            "kills":        p.get("kills", 0),
            "deaths":       p.get("deaths", 0),
            "assists":      p.get("assists", 0),
            "last_hits":    p.get("last_hits", 0),
            "denies":       p.get("denies", 0),
            "gpm":          p.get("gpm", 0),
            "xpm":          p.get("xpm", 0),
            "hero_damage":  p.get("hero_damage", 0),
            "tower_damage": p.get("tower_damage", 0),
            "healing":      p.get("healing", 0),
            "fantasy_pts":  p.get("fantasy_pts", 0),
        }
        for p in players_raw
    ]

    return {
        "match_id":    int(row["id"]),
        "duration":    row["duration"],
        "radiant_win": row["radiant_win"],
        "players":     players,
    }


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
            try:
                async with pool.acquire() as conn:
                    await conn.execute(
                        "INSERT INTO sync_log (source, match_id, day, status, detail) "
                        "VALUES ($1,$2,$3,'error',$4)",
                        "ai_eval", match_id, day, f"AI eval failed: {exc}",
                    )
            except Exception:
                pass

    # 2. Roster recalculation — parallelised (6 at a time) so even 100+ rosters
    #    finish in ~3-5 s within Vercel's 30 s background-task window.
    try:
        from routers.leaderboard import _calc_roster_pts  # local import avoids circular dep

        roster_rows = await pool.fetch(
            "SELECT user_id, player_ids, captain_id FROM rosters WHERE day = $1", day,
        )
        sem = asyncio.Semaphore(6)

        async def _recalc_one(roster) -> bool:
            async with sem:
                try:
                    total = await _calc_roster_pts(
                        pool,
                        list(roster["player_ids"] or []),
                        roster["captain_id"],
                        day,
                        roster["user_id"],
                    )
                    await pool.execute(
                        "UPDATE rosters SET total_pts = $1 WHERE user_id = $2 AND day = $3",
                        total, roster["user_id"], day,
                    )
                    return True
                except Exception as roster_exc:
                    logger.warning(
                        "Roster recalc failed for user %s day %s: %s",
                        roster["user_id"], day, roster_exc,
                    )
                    return False

        results = await asyncio.gather(*[_recalc_one(r) for r in roster_rows])
        ok   = sum(1 for r in results if r is True)
        fail = sum(1 for r in results if r is not True)
        logger.info("Roster recalculation day %s: %d ok, %d failed", day, ok, fail)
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
    pid_list = list(set(name_to_id.values()))
    role_rows = await pool.fetch(
        "SELECT id, nickname, role FROM players WHERE id = ANY($1)", pid_list
    )
    pid_to_role: dict[int, str] = {r["id"]: r["role"]     for r in role_rows}
    pid_to_nick: dict[int, str] = {r["id"]: r["nickname"] for r in role_rows}

    # 2. Build full match player list for AI context (all 10, with role where known).
    # name_to_id maps either alias (tournament nickname OR steam_name) → player_id,
    # so resolve role/nickname through the player_id rather than the raw match name
    # (which may be the player's Steam display name, not their tournament nickname).
    match_players_for_ai: list[dict] = [
        {
            "nickname":     pid_to_nick.get(name_to_id.get(p["name"]), p["name"]),
            "role":         pid_to_role.get(name_to_id.get(p["name"]), "?"),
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
