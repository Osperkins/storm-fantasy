"""
backup.py

GET /api/admin/backup  — download full DB snapshot as JSON (admin only)

Returns a single JSON object with keys: users, players, rosters, matches.
Password hashes are included so the snapshot is fully restorable.
Keep the downloaded file safe — it contains sensitive data.
"""

import json
from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from fastapi.responses import Response
from database import get_pool
from routers.auth import require_admin

router = APIRouter()


def _default(obj):
    """JSON serialiser for types asyncpg returns that stdlib can't handle."""
    if isinstance(obj, datetime):
        return obj.isoformat()
    if hasattr(obj, '__iter__'):          # asyncpg Record, list, etc.
        return list(obj)
    return str(obj)


@router.get("/backup")
async def download_backup(_: dict = Depends(require_admin)):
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

        predictions         = await fetch_if_exists("SELECT * FROM predictions         ORDER BY user_id, slot")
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
