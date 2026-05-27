"""
backup.py

GET /api/admin/backup  — download full DB snapshot as JSON (admin only)

Returns a single JSON object with keys: users, players, rosters, matches.
Password hashes are included so the snapshot is fully restorable.
Keep the downloaded file safe — it contains sensitive data.
"""

import json
from datetime import datetime, timezone
from itertools import combinations as _combinations
from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import Response
from database import get_pool
from routers.auth import require_admin
from services.redis_cache import get_redis
from rate_limit import limiter

router = APIRouter()


def _default(obj):
    """JSON serialiser for types asyncpg returns that stdlib can't handle."""
    if isinstance(obj, datetime):
        return obj.isoformat()
    if hasattr(obj, '__iter__'):          # asyncpg Record, list, etc.
        return list(obj)
    return str(obj)


@router.get("/backup")
@limiter.limit("3/minute")
async def download_backup(request: Request, _: dict = Depends(require_admin)):
    """
    Export every critical table as a single JSON blob.
    Attach as a file download so it doesn't linger in browser history.
    """
    pool = await get_pool()

    async with pool.acquire() as conn:
        users   = [dict(r) for r in await conn.fetch("SELECT * FROM users   ORDER BY created_at")]
        players = [dict(r) for r in await conn.fetch("SELECT * FROM players ORDER BY id")]
        rosters = [dict(r) for r in await conn.fetch("SELECT * FROM rosters ORDER BY submitted_at")]
        matches = [dict(r) for r in await conn.fetch("SELECT * FROM matches ORDER BY synced_at")]
        stats   = [dict(r) for r in await conn.fetch(
            "SELECT * FROM player_match_stats ORDER BY id"
        )]

        # Prediction tables — may not exist on older deployments; guard gracefully.
        async def fetch_if_exists(query: str) -> list:
            try:
                return [dict(r) for r in await conn.fetch(query)]
            except Exception:
                return []

        predictions         = await fetch_if_exists("SELECT * FROM predictions         ORDER BY user_id")
        tournament_results  = await fetch_if_exists("SELECT * FROM tournament_results  ORDER BY id")
        prediction_scores   = await fetch_if_exists("SELECT * FROM prediction_scores   ORDER BY user_id")

    payload = {
        "backup_at":  datetime.now(timezone.utc).isoformat(),
        "tables": {
            "users":               len(users),
            "players":             len(players),
            "rosters":             len(rosters),
            "matches":             len(matches),
            "player_match_stats":  len(stats),
            "predictions":         len(predictions),
            "tournament_results":  len(tournament_results),
            "prediction_scores":   len(prediction_scores),
        },
        "data": {
            "users":              users,
            "players":            players,
            "rosters":            rosters,
            "matches":            matches,
            "player_match_stats": stats,
            "predictions":        predictions,
            "tournament_results": tournament_results,
            "prediction_scores":  prediction_scores,
        },
    }

    body      = json.dumps(payload, default=_default, ensure_ascii=False, indent=2)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    filename  = f"storm-fantasy-backup-{timestamp}.json"

    return Response(
        content=body,
        media_type="application/json",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control":       "no-store",
        },
    )


_VALID_ROLES  = {"Carry", "Mid", "Offlane", "Support"}
_MMR_CAP      = 30_000
_ROLE_SLOTS   = {"Carry": 1, "Mid": 1, "Offlane": 1, "Support": 2}


@router.get("/best-rosters")
@limiter.limit("5/minute")
async def best_rosters(
    request: Request,
    day: int = Query(default=1, ge=1, le=2),
    top: int = Query(default=10, ge=1, le=20),
    _: dict = Depends(require_admin),
):
    """
    Enumerate every valid 5-player roster (1 Carry / 1 Mid / 1 Offlane / 2 Support,
    total MMR ≤ 30 000) and return the top-N by fantasy points for the given day.
    The optimal captain (highest pts player) is always chosen automatically.
    """
    pool = await get_pool()
    col  = "fantasy_pts_day1" if day == 1 else "fantasy_pts_day2"
    rows = await pool.fetch(
        f"SELECT id, nickname, team, role, mmr, avatar, {col} AS pts FROM players"
    )

    by_role: dict[str, list] = {r: [] for r in _VALID_ROLES}
    for row in rows:
        role = row["role"]
        if role in by_role:
            by_role[role].append(dict(row))

    best: list[dict] = []

    for carry in by_role["Carry"]:
        for mid in by_role["Mid"]:
            for offlane in by_role["Offlane"]:
                for s1, s2 in _combinations(by_role["Support"], 2):
                    roster = [carry, mid, offlane, s1, s2]
                    if sum(p["mmr"] for p in roster) > _MMR_CAP:
                        continue

                    pts_list    = [float(p["pts"] or 0) for p in roster]
                    max_pts     = max(pts_list)
                    captain_idx = pts_list.index(max_pts)
                    # Captain's points are doubled = base sum + extra max
                    total_pts   = sum(pts_list) + max_pts

                    best.append({
                        "total_pts": round(total_pts, 2),
                        "total_mmr": sum(p["mmr"] for p in roster),
                        "players": [
                            {
                                "id":         p["id"],
                                "nickname":   p["nickname"],
                                "team":       p["team"],
                                "role":       p["role"],
                                "mmr":        p["mmr"],
                                "avatar":     p["avatar"],
                                "pts":        round(float(p["pts"] or 0), 2),
                                "is_captain": i == captain_idx,
                            }
                            for i, p in enumerate(roster)
                        ],
                    })

    best.sort(key=lambda x: x["total_pts"], reverse=True)
    return best[:top]


# ── Analytics ─────────────────────────────────────────────────────────

@router.get("/analytics")
@limiter.limit("10/minute")
async def get_analytics(request: Request, _: dict = Depends(require_admin)):
    """
    Admin-only: return time-series data for users, rosters, and predictions.
    Groups by hour (UTC) so the frontend can plot activity over time.
    Falls back gracefully if any table is missing.
    """
    pool = await get_pool()

    async def _fetch_buckets(query: str) -> list[dict]:
        try:
            rows = await pool.fetch(query)
            return [
                {
                    "bucket": row["bucket"].isoformat() if row["bucket"] else None,
                    "count":  int(row["count"]),
                }
                for row in rows
            ]
        except Exception:
            return []

    users_by_hour = await _fetch_buckets("""
        SELECT DATE_TRUNC('hour', created_at AT TIME ZONE 'UTC') AS bucket,
               COUNT(*) AS count
        FROM users
        WHERE created_at IS NOT NULL
        GROUP BY bucket
        ORDER BY bucket
    """)

    rosters_by_hour = await _fetch_buckets("""
        SELECT DATE_TRUNC('hour', submitted_at AT TIME ZONE 'UTC') AS bucket,
               COUNT(*) AS count
        FROM rosters
        WHERE submitted_at IS NOT NULL
        GROUP BY bucket
        ORDER BY bucket
    """)

    predictions_by_hour = await _fetch_buckets("""
        SELECT DATE_TRUNC('hour', updated_at AT TIME ZONE 'UTC') AS bucket,
               COUNT(*) AS count
        FROM predictions
        WHERE updated_at IS NOT NULL
        GROUP BY bucket
        ORDER BY bucket
    """)

    # Also return daily aggregates for a higher-level view
    users_by_day = await _fetch_buckets("""
        SELECT DATE_TRUNC('day', created_at AT TIME ZONE 'UTC') AS bucket,
               COUNT(*) AS count
        FROM users
        WHERE created_at IS NOT NULL
        GROUP BY bucket
        ORDER BY bucket
    """)

    rosters_by_day = await _fetch_buckets("""
        SELECT DATE_TRUNC('day', submitted_at AT TIME ZONE 'UTC') AS bucket,
               COUNT(*) AS count
        FROM rosters
        WHERE submitted_at IS NOT NULL
        GROUP BY bucket
        ORDER BY bucket
    """)

    predictions_by_day = await _fetch_buckets("""
        SELECT DATE_TRUNC('day', updated_at AT TIME ZONE 'UTC') AS bucket,
               COUNT(*) AS count
        FROM predictions
        WHERE updated_at IS NOT NULL
        GROUP BY bucket
        ORDER BY bucket
    """)

    return {
        "hourly": {
            "users":       users_by_hour,
            "rosters":     rosters_by_hour,
            "predictions": predictions_by_hour,
        },
        "daily": {
            "users":       users_by_day,
            "rosters":     rosters_by_day,
            "predictions": predictions_by_day,
        },
    }


# ── Redis key dashboard ────────────────────────────────────────────────

def _categorize_key(key: str) -> str:
    k = key.lower()
    if k.startswith("sess:") or k.startswith("session:"):
        return "session"
    if k in ("leaderboard", "players_day1", "players_day2"):
        return "cache"
    if "limiter" in k or "limit" in k or "slowapi" in k or "rate" in k:
        return "ratelimit"
    if "LIMITS" in key or key.startswith("/"):
        return "ratelimit"
    return "other"


@router.get("/rate-limits")
@limiter.limit("20/minute")
async def get_redis_keys(request: Request, _: dict = Depends(require_admin)):
    """
    Admin-only: scan all Redis keys and return their values, TTLs and categories.
    Useful for monitoring rate-limit counters, session counts, cache state.
    """
    r = get_redis()

    # Full key scan (SCAN iterates safely without blocking)
    cursor = "0"
    all_keys: list[str] = []
    while True:
        cursor, batch = await r.scan(cursor, count=200)
        all_keys.extend(batch)
        if cursor == 0:
            break

    entries = []
    for key in all_keys[:200]:        # cap at 200 to avoid huge responses
        try:
            val = await r.get(key)
            ttl = await r.ttl(key)    # -1 = no expiry, -2 = key gone
            entries.append({
                "key":      key,
                "value":    val,
                "ttl":      ttl,
                "category": _categorize_key(key),
            })
        except Exception:
            pass

    # Sort: rate-limit keys first (shortest TTL = most recent hit), then rest
    entries.sort(key=lambda x: (
        x["category"] != "ratelimit",
        -(x["ttl"] if x["ttl"] and x["ttl"] > 0 else 0),
    ))

    total_by_cat: dict[str, int] = {}
    for e in entries:
        total_by_cat[e["category"]] = total_by_cat.get(e["category"], 0) + 1

    return {
        "total_keys": len(all_keys),
        "shown":      len(entries),
        "by_category": total_by_cat,
        "entries":    entries,
    }
