"""
leaderboard.py

GET  /api/leaderboard              — public ranking (cached 300 s)
POST /api/leaderboard/roster       — save roster (requires active session)
POST /api/leaderboard/admin/scores — update fantasy points (admin only)
"""

import asyncio
import json
from fastapi import APIRouter, Depends, HTTPException, Request
from database import get_pool
from services.redis_cache import cache_get, cache_set
from routers.auth import require_session, require_admin
from Schemas import RosterSubmitBody, AdminScoreUpdate, AdminDeleteRosterRequest
from rate_limit import limiter
from config import is_day_time_locked
from data.event_conditions import check_condition

# Stat column names used when building per-match stats dicts
_STAT_COLS = (
    "kills", "deaths", "assists", "last_hits",
    "gpm", "xpm", "hero_damage", "tower_damage", "healing",
)

# Allowlist of permitted fantasy-point column names (SQL injection guard)
_VALID_FANTASY_COLS = frozenset({"fantasy_pts_day1", "fantasy_pts_day2"})

def _day_col(day: int) -> str:
    col = "fantasy_pts_day1" if day == 1 else "fantasy_pts_day2"
    if col not in _VALID_FANTASY_COLS:
        raise ValueError(f"Invalid fantasy column: {col!r}")
    return col

router = APIRouter()


@router.get("")
@limiter.limit("120/minute")
async def get_leaderboard(request: Request):
    cached = await cache_get("leaderboard")
    if cached:
        return cached

    pool = await get_pool()

    # Include users who have predictions but no roster yet (UNION ensures
    # all participants appear in the leaderboard with their champion pick,
    # even before the fantasy roster phase starts).
    rows = await pool.fetch("""
        WITH roster_agg AS (
            SELECT
                user_id,
                MAX(CASE WHEN day = 1 THEN total_pts ELSE 0 END)    AS day1_pts,
                MAX(CASE WHEN day = 2 THEN total_pts ELSE 0 END)    AS day2_pts,
                SUM(total_pts)                                       AS total_pts,
                MAX(CASE WHEN day = 1 THEN captain_id END)           AS day1_captain_id,
                MAX(CASE WHEN day = 2 THEN captain_id END)           AS day2_captain_id,
                BOOL_OR(day = 1)                                     AS has_day1,
                BOOL_OR(day = 2)                                     AS has_day2
            FROM rosters
            GROUP BY user_id
        ),
        all_participants AS (
            SELECT user_id FROM roster_agg
            UNION
            SELECT user_id FROM predictions
        )
        SELECT
            ap.user_id,
            COALESCE(r.day1_pts, 0)        AS day1_pts,
            COALESCE(r.day2_pts, 0)        AS day2_pts,
            COALESCE(r.total_pts, 0)       AS total_pts,
            COALESCE(r.has_day1, false)    AS has_day1,
            COALESCE(r.has_day2, false)    AS has_day2,
            p1.nickname                    AS day1_captain_nickname,
            p2.nickname                    AS day2_captain_nickname,
            COALESCE(ps.prediction_pts, 0) AS prediction_pts,
            pr.bracket_picks->>'gf1'       AS champion_pick_id
        FROM all_participants ap
        LEFT JOIN roster_agg r ON r.user_id = ap.user_id
        LEFT JOIN players p1   ON p1.id = r.day1_captain_id
        LEFT JOIN players p2   ON p2.id = r.day2_captain_id
        LEFT JOIN prediction_scores ps ON ps.user_id = ap.user_id
        LEFT JOIN predictions pr       ON pr.user_id = ap.user_id
        ORDER BY COALESCE(r.total_pts, 0) DESC, COALESCE(ps.prediction_pts, 0) DESC
        LIMIT 200
    """)

    result = [
        {
            "id":               row["user_id"],
            "rank":             rank,
            "twitchLogin":      row["user_id"],
            "twitchAvatar":     f"https://api.dicebear.com/7.x/bottts/svg?seed={row['user_id']}",
            "day1Points":       float(row["day1_pts"] or 0),
            "day2Points":       float(row["day2_pts"] or 0),
            "totalPoints":      float(row["total_pts"] or 0),
            "day1CaptainNickname": row["day1_captain_nickname"],
            "day2CaptainNickname": row["day2_captain_nickname"],
            "hasDay1":          bool(row["has_day1"]),
            "hasDay2":          bool(row["has_day2"]),
            "predictionPoints": float(row["prediction_pts"] or 0),
            "championPickId":   int(row["champion_pick_id"]) if row["champion_pick_id"] else None,
        }
        for rank, row in enumerate(rows, start=1)
    ]

    await cache_set("leaderboard", result, ttl=300)
    return result


def _apply_event_multiplier(pts: float, evt_type: str, pct: int, met: bool) -> float:
    """
    Apply a buff or debuff percentage to a player's fantasy points.
    Only applied when the event condition was met.
    Captain bonus is applied separately on top of the event-adjusted value.
    """
    if not met:
        return pts
    if evt_type == "buff":
        return pts * (1 + pct / 100)
    if evt_type == "debuff":
        return pts * max(0.0, 1 - pct / 100)
    return pts


async def _calc_roster_breakdown(
    pool,
    player_ids: list,
    captain_id: int | None,
    day: int,
    user_id: str | None = None,
) -> dict:
    """
    Full structured breakdown of fantasy points for a roster — same logic as
    _calc_roster_pts but returns per-player, per-match detail instead of a float.

    Used by GET /roster-breakdown/{user_id}/{day}. _calc_roster_pts delegates here
    so the two are guaranteed to stay in sync.
    """
    if not player_ids:
        return {"total": 0.0, "players": []}

    # 1. Roles for all roster players
    role_rows = await pool.fetch(
        "SELECT id, role FROM players WHERE id = ANY($1)", player_ids
    )
    player_role: dict[int, str] = {int(r["id"]): r["role"] for r in role_rows}

    # 2. Per-match stats for all players for this day
    match_rows = await pool.fetch(
        """
        SELECT player_id, match_id,
               kills, deaths, assists, last_hits,
               gpm, xpm, hero_damage, tower_damage, healing,
               fantasy_pts
        FROM player_match_stats
        WHERE player_id = ANY($1) AND day = $2
        """,
        player_ids, day,
    )
    matches_by_pid: dict[int, list[dict]] = {}
    for r in match_rows:
        matches_by_pid.setdefault(int(r["player_id"]), []).append(dict(r))

    # 3. Event rolls + manual day-level overrides (source='manual' only)
    rolls: dict = {}
    manual_met: dict[tuple[str, int], bool] = {}
    if user_id:
        roll_row = await pool.fetchrow(
            "SELECT rolls FROM event_rolls WHERE user_id = $1 AND day = $2",
            user_id, day,
        )
        if roll_row:
            rolls = json.loads(roll_row["rolls"])

        result_rows = await pool.fetch(
            "SELECT role, player_id, met FROM event_results "
            "WHERE user_id = $1 AND day = $2 AND met IS NOT NULL AND source = 'manual'",
            user_id, day,
        )
        manual_met = {
            (r["role"], int(r["player_id"])): bool(r["met"]) for r in result_rows
        }

    # 4. Pre-fetch AI results from event_match_results for efficiency
    all_match_ids = list({int(r["match_id"]) for r in match_rows})
    needed_event_ids: list[int] = []
    for rd in rolls.values():
        if isinstance(rd, dict):
            chosen = rd.get("chosen")
            if chosen and chosen.get("event_id"):
                needed_event_ids.append(int(chosen["event_id"]))

    ai_results: dict[tuple[int, int, int], bool] = {}
    if all_match_ids and needed_event_ids:
        ai_rows = await pool.fetch(
            """
            SELECT player_id, match_id, event_id, met
            FROM event_match_results
            WHERE player_id = ANY($1) AND match_id = ANY($2) AND event_id = ANY($3)
            """,
            player_ids, all_match_ids, needed_event_ids,
        )
        for r in ai_rows:
            ai_results[(int(r["player_id"]), int(r["match_id"]), int(r["event_id"]))] = bool(r["met"])

    # 5. Build per-player breakdown
    players_out = []
    total = 0.0

    for pid in player_ids:
        role    = player_role.get(pid)
        roll_rd = rolls.get(role) if role else None
        chosen  = roll_rd.get("chosen") if isinstance(roll_rd, dict) else None
        matches = matches_by_pid.get(pid, [])

        # Event metadata for this player (constant across matches)
        pct      = int(chosen.get("pct", 0))          if chosen else 0
        evt_type = chosen.get("type", "neutral")        if chosen else "neutral"
        event_id = int(chosen["event_id"]) if chosen and chosen.get("event_id") else None

        matches_out = []
        for m in matches:
            base     = float(m.get("fantasy_pts") or 0)
            match_id = int(m["match_id"])
            adjusted = base
            met:    bool | None = None
            source: str  | None = None

            if chosen and role:
                manual = manual_met.get((role, pid))
                if manual is None:
                    manual = manual_met.get((role, 0))  # legacy role-level fallback

                if manual is not None:
                    met    = manual
                    source = "manual"
                elif event_id and (pid, match_id, event_id) in ai_results:
                    met    = ai_results[(pid, match_id, event_id)]
                    source = "ai"
                elif event_id:
                    stats = {k: int(m.get(k) or 0) for k in _STAT_COLS}
                    met   = check_condition(event_id, stats)
                    source = "lambda" if met is not None else None
                # else: no event_id → met stays None

                if met is not None:
                    adjusted = _apply_event_multiplier(base, evt_type, pct, met)

            matches_out.append({
                "match_id":     match_id,
                "base_pts":     round(base, 2),
                "adjusted_pts": round(adjusted, 2),
                "event_met":    met,
                "event_source": source,
            })

        player_pts = sum(mo["adjusted_pts"] for mo in matches_out)
        is_cap = bool(captain_id and pid == captain_id)
        if is_cap:
            player_pts *= 2

        players_out.append({
            "player_id":  pid,
            "is_captain": is_cap,
            "event": {
                "type": evt_type,
                "pct":  pct,
                "desc": chosen.get("desc", "") if chosen else "",
                "icon": chosen.get("icon", "") if chosen else "",
            } if chosen else None,
            "matches":  matches_out,
            "subtotal": round(player_pts, 2),
        })
        total += player_pts

    return {"total": round(total, 2), "players": players_out}


async def _calc_roster_pts(
    pool,
    player_ids: list,
    captain_id: int | None,
    day: int,
    user_id: str | None = None,
) -> float:
    """
    Calculate total fantasy points for a roster using per-match scoring.
    Delegates to _calc_roster_breakdown to guarantee the two stay in sync.
    """
    bd = await _calc_roster_breakdown(pool, player_ids, captain_id, day, user_id)
    return bd["total"]


@router.post("/roster")
@limiter.limit("20/minute")
async def submit_roster(request: Request, body: RosterSubmitBody, session: dict = Depends(require_session)):
    """
    Save a user's final roster.
    - user_id comes from the server session (prevents impersonation).
    - total_pts is calculated server-side from players.fantasy_pts_day* so
      clients cannot inject fake scores.
    - captain_id must be one of the submitted player_ids.
    - Blocked server-side when admin manual lock is active in Redis.
    """
    # Check server-side manual lock (admin override stored in Redis)
    from services.redis_cache import get_redis
    r = get_redis()
    manual_lock = await r.get("tournament:manual_lock")
    if manual_lock in (b"1", "1"):
        raise HTTPException(status_code=423, detail="roster_locked_admin")

    # Check time-based lock (roster deadline passed for this day)
    if is_day_time_locked(body.day):
        raise HTTPException(status_code=423, detail="roster_locked_day")

    # Validate captain is in the roster
    if body.captain_id is not None and body.captain_id not in body.player_ids:
        raise HTTPException(status_code=400, detail="captain_id must be one of player_ids")

    pool = await get_pool()
    user_id = session["nickname"]   # authoritative: from server session

    # Validate all submitted player_ids actually exist in the DB
    existing = await pool.fetch(
        "SELECT id FROM players WHERE id = ANY($1)",
        body.player_ids,
    )
    found_ids = {row["id"] for row in existing}
    invalid   = set(body.player_ids) - found_ids
    if invalid:
        raise HTTPException(status_code=400, detail=f"Unknown player id(s): {sorted(invalid)}")

    # Enforce 30k MMR cap server-side (client validation alone is bypassable)
    mmr_rows  = await pool.fetch(
        "SELECT id, mmr FROM players WHERE id = ANY($1)", body.player_ids
    )
    total_mmr = sum(r["mmr"] for r in mmr_rows if r["mmr"] is not None)
    if total_mmr > 30_000:
        raise HTTPException(
            status_code=400,
            detail=f"Суммарный MMR {total_mmr} превышает лимит 30 000",
        )

    # Calculate points server-side (captain × 2, others × 1).
    # Always uses server data; pre-tournament rosters are saved with 0 pts
    # and recalculated via /admin/recalculate once STRATZ sync runs.
    # user_id passed so event multipliers are applied if condition results exist.
    total_pts = await _calc_roster_pts(pool, body.player_ids, body.captain_id, body.day, user_id)

    await pool.execute(
        """
        INSERT INTO rosters (user_id, day, player_ids, captain_id, total_pts)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (user_id, day) DO UPDATE
          SET player_ids   = EXCLUDED.player_ids,
              captain_id   = EXCLUDED.captain_id,
              total_pts    = EXCLUDED.total_pts,
              submitted_at = NOW()
        """,
        user_id,
        body.day,
        body.player_ids,
        body.captain_id,
        total_pts,
    )

    # Bust the leaderboard cache so next GET reflects new roster
    from services.redis_cache import cache_del
    await cache_del("leaderboard")

    return {"ok": True, "total_pts": total_pts}


@router.get("/roster-breakdown/{user_id}/{day}")
@limiter.limit("60/minute")
async def get_roster_breakdown(request: Request, user_id: str, day: int):
    """
    Public: return a per-match, per-player breakdown of fantasy points for a roster.

    Each player entry shows:
      - base_pts per match (raw fantasy_pts from player_match_stats)
      - adjusted_pts (after event buff/debuff multiplier, if applicable)
      - event_met (True/False/None) and event_source ('manual'|'ai'|'lambda')
      - subtotal (sum of adjusted_pts across all matches, ×2 if captain)
    """
    if day not in (1, 2):
        raise HTTPException(status_code=400, detail="day must be 1 or 2")

    pool = await get_pool()

    roster_row = await pool.fetchrow(
        "SELECT player_ids, captain_id FROM rosters WHERE user_id = $1 AND day = $2",
        user_id, day,
    )
    if not roster_row:
        return {"day": day, "total": 0.0, "players": []}

    player_ids = list(roster_row["player_ids"] or [])
    captain_id = roster_row["captain_id"]

    bd = await _calc_roster_breakdown(pool, player_ids, captain_id, day, user_id)

    # Resolve nicknames (one extra DB round-trip, worth it for clean API)
    nick_rows = await pool.fetch(
        "SELECT id, nickname FROM players WHERE id = ANY($1)", player_ids
    )
    id_to_nick = {r["id"]: r["nickname"] for r in nick_rows}
    for p in bd["players"]:
        p["player_nickname"] = id_to_nick.get(p["player_id"], f"#{p['player_id']}")

    bd["day"] = day
    return bd


@router.post("/admin/recalculate")
@limiter.limit("5/minute")
async def recalculate_all_rosters(request: Request, _: dict = Depends(require_admin)):
    """
    Admin-only: recalculate total_pts for ALL rosters in the DB
    using current player fantasy points.

    SAFETY: if no player has non-zero fantasy pts for a day (i.e. match
    data hasn't been synced yet), that day is SKIPPED so manually-set
    scores are not wiped with zeros.
    Run this AFTER syncing player pts from the sheet (?day=1 or ?day=2).
    """
    pool = await get_pool()
    skipped: list[int] = []
    updated: list[int] = []

    for day in (1, 2):
        col = _day_col(day)   # validated against allowlist

        # Guard: don't wipe manual scores when no match data exists yet.
        max_pts = await pool.fetchval(f"SELECT MAX({col}) FROM players")
        if not max_pts:
            skipped.append(day)
            continue

        # Parallel recalculation — runs up to 6 rosters at a time so the
        # whole batch finishes in ~3-5 s even with 100+ users.
        # Semaphore caps concurrency to avoid exhausting the asyncpg pool
        # (pool max_size=10; 6 tasks × ~2 connections each = 12 → fine).
        roster_rows = await pool.fetch(
            "SELECT user_id, player_ids, captain_id FROM rosters WHERE day = $1",
            day,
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
                except Exception as exc:
                    logger.warning(
                        "Roster recalc failed for user %s day %s: %s",
                        roster["user_id"], day, exc,
                    )
                    return False

        results = await asyncio.gather(*[_recalc_one(r) for r in roster_rows])
        ok   = sum(1 for r in results if r is True)
        fail = sum(1 for r in results if r is not True)
        if fail:
            logger.warning("Recalculate day %s: %d ok, %d failed", day, ok, fail)
        updated.append(day)

    from services.redis_cache import cache_del
    await cache_del("leaderboard")

    if skipped:
        msg = (
            f"Skipped day(s) {skipped} — no fantasy pts in players table yet. "
            "Sync players with ?day=N first, then recalculate."
        )
    else:
        msg = f"Recalculated day(s) {updated}."

    return {"ok": True, "updated_days": updated, "skipped_days": skipped, "message": msg}


@router.post("/admin/delete-roster")
@limiter.limit("10/minute")
async def delete_roster(request: Request, body: AdminDeleteRosterRequest, _: dict = Depends(require_admin)):
    """
    Admin-only: completely remove all roster rows for a user (e.g. accidental stub).
    Body: { "user_id": "..." }
    Using POST (not DELETE) for reliable serverless routing.
    """
    user_id = body.user_id.strip()
    if not user_id:
        raise HTTPException(status_code=400, detail="user_id is required")
    pool = await get_pool()
    result = await pool.execute("DELETE FROM rosters WHERE user_id = $1", user_id)
    from services.redis_cache import cache_del
    await cache_del("leaderboard")
    deleted = int(result.split()[-1])  # "DELETE N"
    if deleted == 0:
        raise HTTPException(status_code=404, detail=f"No rosters found for '{user_id}'")
    return {"ok": True, "deleted_rows": deleted}


@router.get("/admin/all-rosters")
@limiter.limit("20/minute")
async def get_all_rosters_admin(request: Request, _: dict = Depends(require_admin)):
    """
    Admin-only: return every submitted roster with resolved player nicknames.
    Used by the admin panel to compute accurate player-pick statistics
    across all users (not just the current browser's local snapshots).

    Returns a flat list of { user_id, day, player_nicknames }.
    """
    pool = await get_pool()

    rows = await pool.fetch(
        "SELECT user_id, day, player_ids FROM rosters ORDER BY user_id, day"
    )
    if not rows:
        return []

    # Collect every player id referenced in any roster (one DB round-trip)
    all_ids: set[int] = set()
    for row in rows:
        all_ids.update(row["player_ids"] or [])

    id_to_nick: dict[int, str] = {}
    if all_ids:
        player_rows = await pool.fetch(
            "SELECT id, nickname FROM players WHERE id = ANY($1)",
            list(all_ids),
        )
        id_to_nick = {r["id"]: r["nickname"] for r in player_rows}

    return [
        {
            "user_id":          row["user_id"],
            "day":              row["day"],
            "player_nicknames": [id_to_nick.get(pid, f"#{pid}") for pid in (row["player_ids"] or [])],
        }
        for row in rows
    ]


@router.post("/admin/refresh-cache")
@limiter.limit("10/minute")
async def refresh_leaderboard_cache(request: Request, _: dict = Depends(require_admin)):
    """Admin-only: bust the leaderboard Redis cache to force a fresh DB query on next GET."""
    from services.redis_cache import cache_del
    await cache_del("leaderboard")
    return {"ok": True, "message": "Leaderboard cache cleared — next fetch will re-query DB"}


@router.post("/admin/clear-all-rosters")
@limiter.limit("5/minute")
async def clear_all_rosters(request: Request, _: dict = Depends(require_admin)):
    """
    Admin-only: delete ALL roster rows (wipe test data before tournament).
    Irreversible — use only during testing.
    """
    pool = await get_pool()
    result = await pool.execute("DELETE FROM rosters")
    from services.redis_cache import cache_del
    await cache_del("leaderboard")
    deleted = int(result.split()[-1])
    return {"ok": True, "deleted_rows": deleted}


@router.post("/admin/scores")
@limiter.limit("30/minute")
async def update_scores(request: Request, body: AdminScoreUpdate, _: dict = Depends(require_admin)):
    """
    Admin-only: set total_pts for a user's day roster after manual calculation.
    If the user has no roster row yet (submission failed), creates a stub row
    with empty player_ids so the score still appears on the leaderboard.
    """
    pool = await get_pool()
    await pool.execute(
        """
        INSERT INTO rosters (user_id, day, player_ids, captain_id, total_pts)
        VALUES ($1, $2, ARRAY[]::BIGINT[], NULL, $3)
        ON CONFLICT (user_id, day) DO UPDATE
          SET total_pts    = EXCLUDED.total_pts,
              submitted_at = NOW()
        """,
        body.user_id,
        body.day,
        body.total_pts,
    )

    # Bust leaderboard cache
    from services.redis_cache import cache_del
    await cache_del("leaderboard")

    return {"ok": True}


@router.get("/roster/{day}")
@limiter.limit("30/minute")
async def get_my_roster(request: Request, day: int, session: dict = Depends(require_session)):
    """
    Return the current user's roster for the given day so the frontend can
    restore it after login on a fresh device (localStorage is empty there).
    Returns empty arrays if nothing is saved yet.
    """
    if day not in (1, 2):
        raise HTTPException(status_code=400, detail="day must be 1 or 2")
    pool    = await get_pool()
    user_id = session["nickname"]
    row     = await pool.fetchrow(
        """
        SELECT player_ids, captain_id, total_pts
        FROM rosters
        WHERE user_id = $1 AND day = $2
        """,
        user_id, day,
    )
    if not row:
        return {"day": day, "player_ids": [], "captain_id": None, "total_pts": 0.0}
    return {
        "day":        day,
        "player_ids": list(row["player_ids"] or []),
        "captain_id": row["captain_id"],
        "total_pts":  float(row["total_pts"] or 0),
    }


@router.get("/user-roster/{user_id}")
@limiter.limit("60/minute")
async def get_user_roster(request: Request, user_id: str):
    """
    Public: return a user's submitted rosters (Day 1 and/or Day 2) with
    player names and captain highlighted.  Used by the leaderboard expand panel.
    """
    pool = await get_pool()

    rows = await pool.fetch(
        """
        SELECT day, player_ids, captain_id, total_pts
        FROM rosters
        WHERE user_id = $1
        ORDER BY day
        """,
        user_id,
    )

    if not rows:
        return []

    result = []
    for row in rows:
        player_ids = list(row["player_ids"] or [])
        captain_id = row["captain_id"]

        players = []
        captain_nickname = None

        if player_ids:
            player_rows = await pool.fetch(
                "SELECT id, nickname FROM players WHERE id = ANY($1)",
                player_ids,
            )
            id_to_name = {r["id"]: r["nickname"] for r in player_rows}
            # preserve original order from player_ids
            players = [
                {
                    "id":         pid,
                    "nickname":   id_to_name.get(pid, f"#{pid}"),
                    "is_captain": pid == captain_id,
                }
                for pid in player_ids
            ]
            if captain_id:
                captain_nickname = id_to_name.get(captain_id)

        result.append({
            "day":              row["day"],
            "players":          players,
            "captain_nickname": captain_nickname,
            "total_pts":        float(row["total_pts"] or 0),
        })

    return result
