"""
predictions.py

POST /api/predictions          — upsert current user's picks (requires session)
GET  /api/predictions/my       — return current user's picks (requires session)
GET  /api/predictions/admin/all — all users' picks (admin only)
"""

import json
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from database import get_pool
from routers.auth import require_session, require_admin

router = APIRouter()


class PredictionsBody(BaseModel):
    group_placements: dict  # {teamId (str key in JSON): place (int)}
    bracket_picks: dict     # {matchId: teamId}


@router.post("")
async def save_predictions(
    body: PredictionsBody,
    session: dict = Depends(require_session),
):
    """Upsert predictions for the authenticated user."""
    pool = await get_pool()
    user_id = session["nickname"]

    await pool.execute(
        """
        INSERT INTO predictions (user_id, group_placements, bracket_picks, updated_at)
        VALUES ($1, $2::jsonb, $3::jsonb, NOW())
        ON CONFLICT (user_id) DO UPDATE
          SET group_placements = EXCLUDED.group_placements,
              bracket_picks    = EXCLUDED.bracket_picks,
              updated_at       = NOW()
        """,
        user_id,
        json.dumps(body.group_placements),
        json.dumps(body.bracket_picks),
    )
    return {"ok": True}


@router.get("/my")
async def get_my_predictions(session: dict = Depends(require_session)):
    """Return the current user's saved predictions."""
    pool = await get_pool()
    user_id = session["nickname"]

    row = await pool.fetchrow(
        "SELECT group_placements, bracket_picks FROM predictions WHERE user_id = $1",
        user_id,
    )
    if not row:
        return {"group_placements": {}, "bracket_picks": {}}

    return {
        "group_placements": row["group_placements"] or {},
        "bracket_picks":    row["bracket_picks"] or {},
    }


@router.post("/admin/clear-all")
async def clear_all_predictions(_: dict = Depends(require_admin)):
    """Admin-only: delete every user's predictions from the DB."""
    pool = await get_pool()
    result = await pool.execute("DELETE FROM predictions")
    deleted = int(result.split()[-1])  # "DELETE N"
    return {"ok": True, "deleted_rows": deleted}


@router.get("/admin/all")
async def get_all_predictions(_: dict = Depends(require_admin)):
    """
    Admin-only: return all users' predictions in the shape:
    { userId: { groupPlacements: {...}, bracketPicks: {...} } }
    """
    pool = await get_pool()
    rows = await pool.fetch(
        "SELECT user_id, group_placements, bracket_picks FROM predictions ORDER BY user_id"
    )
    return {
        row["user_id"]: {
            "groupPlacements": row["group_placements"] or {},
            "bracketPicks":    row["bracket_picks"] or {},
        }
        for row in rows
    }
