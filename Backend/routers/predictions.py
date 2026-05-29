"""
predictions.py

POST /api/predictions                    — upsert current user's picks (requires session)
GET  /api/predictions/my                 — return current user's picks (requires session)
GET  /api/predictions/actual-results     — actual tournament results (public)
GET  /api/predictions/admin/all          — all users' picks (admin only)
POST /api/predictions/admin/set-results  — save actual tournament results (admin only)
POST /api/predictions/admin/calculate-scores — recalculate all prediction scores (admin only)
POST /api/predictions/admin/set-user-score   — manually set one user's prediction pts (admin only)
"""

import json
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from typing import Optional
from database import get_pool
from routers.auth import require_session, require_admin
from rate_limit import limiter

router = APIRouter()

# ── Scoring constants (must match Frontend/src/services/predictions/predictionScoring.ts) ──

_SCORE_GROUP = 2    # per correctly predicted top-2 team in group
_SCORE_QF    = 3    # correct QF winner
_SCORE_SF    = 5    # correct SF winner
_SCORE_FINAL = 10   # correct Grand Final winner
_QF_KEYS = ("qf1", "qf2", "qf3", "qf4")
_SF_KEYS = ("sf1", "sf2")


def _calc_score(
    user_group:     dict,
    user_bracket:   dict,
    actual_group:   dict,
    actual_bracket: dict,
) -> float:
    """Calculate prediction score for one user. Pure function."""
    total = 0.0
    # Group stage: 1 pt per correctly predicted team advancing (place 1 or 2)
    for team_id, user_place in user_group.items():
        if int(user_place) in (1, 2):
            # JSONB keys are strings; actual_group may also use str keys
            actual_place = actual_group.get(str(team_id))
            if actual_place and int(actual_place) in (1, 2):
                total += _SCORE_GROUP
    # QF picks
    for key in _QF_KEYS:
        u = user_bracket.get(key)
        a = actual_bracket.get(key)
        if u and a and str(u) == str(a):
            total += _SCORE_QF
    # SF picks
    for key in _SF_KEYS:
        u = user_bracket.get(key)
        a = actual_bracket.get(key)
        if u and a and str(u) == str(a):
            total += _SCORE_SF
    # Grand Final
    u = user_bracket.get("gf1")
    a = actual_bracket.get("gf1")
    if u and a and str(u) == str(a):
        total += _SCORE_FINAL
    return total


class PredictionsBody(BaseModel):
    group_placements: dict  # {teamId (str key in JSON): place (int)}
    bracket_picks: dict     # {matchId: teamId}


@router.post("")
@limiter.limit("20/minute")
async def save_predictions(
    request: Request,
    body: PredictionsBody,
    session: dict = Depends(require_session),
):
    """Upsert predictions for the authenticated user."""
    # Block writes once the tournament is locked (mirrors submit_roster in
    # leaderboard.py). Predictions — group stage + playoff bracket + the
    # grand-final/champion pick (gf1) — all lock together with Day 1, exactly
    # like the frontend (PredictionsPage gates on isFantasyLockedForDay(1)).
    # Client validation alone is bypassable via a direct API call.
    from services.redis_cache import get_redis
    from config import is_day_time_locked
    r = get_redis()
    manual_lock = await r.get("tournament:manual_lock")
    if manual_lock in (b"1", "1"):
        raise HTTPException(status_code=423, detail="predictions_locked_admin")
    if is_day_time_locked(1):
        raise HTTPException(status_code=423, detail="predictions_locked")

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
    # Bust the leaderboard cache so champion_pick_id updates are visible immediately.
    from services.redis_cache import cache_del
    await cache_del("leaderboard")
    return {"ok": True}


@router.get("/my")
@limiter.limit("60/minute")
async def get_my_predictions(request: Request, session: dict = Depends(require_session)):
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
@limiter.limit("5/minute")
async def clear_all_predictions(request: Request, _: dict = Depends(require_admin)):
    """Admin-only: delete every user's predictions from the DB."""
    pool = await get_pool()
    result = await pool.execute("DELETE FROM predictions")
    deleted = int(result.split()[-1])  # "DELETE N"
    return {"ok": True, "deleted_rows": deleted}


@router.get("/admin/all")
@limiter.limit("20/minute")
async def get_all_predictions(request: Request, _: dict = Depends(require_admin)):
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


# ── Actual tournament results ──────────────────────────────────────────────────

class TournamentResultsBody(BaseModel):
    group_placements: dict  # {teamId: place}
    bracket_results:  dict  # {matchId: winnerId}


@router.post("/admin/set-results")
@limiter.limit("10/minute")
async def set_tournament_results(
    request: Request,
    body: TournamentResultsBody,
    _: dict = Depends(require_admin),
):
    """Admin-only: persist actual tournament results to DB (single-row upsert)."""
    pool = await get_pool()
    await pool.execute(
        """
        INSERT INTO tournament_results (id, group_placements, bracket_results, updated_at)
        VALUES (1, $1::jsonb, $2::jsonb, NOW())
        ON CONFLICT (id) DO UPDATE
          SET group_placements = EXCLUDED.group_placements,
              bracket_results  = EXCLUDED.bracket_results,
              updated_at       = NOW()
        """,
        json.dumps(body.group_placements),
        json.dumps(body.bracket_results),
    )
    return {"ok": True}


@router.get("/actual-results")
@limiter.limit("60/minute")
async def get_actual_results(request: Request):
    """Public: return actual tournament results so the profile page can show scores."""
    pool = await get_pool()
    row = await pool.fetchrow(
        "SELECT group_placements, bracket_results FROM tournament_results WHERE id = 1"
    )
    if not row:
        return {"group_placements": {}, "bracket_results": {}}
    return {
        "group_placements": row["group_placements"] or {},
        "bracket_results":  row["bracket_results"] or {},
    }


# ── Score calculation ──────────────────────────────────────────────────────────

@router.post("/admin/calculate-scores")
@limiter.limit("5/minute")
async def calculate_prediction_scores(request: Request, _: dict = Depends(require_admin)):
    """
    Admin-only: compute prediction_pts for ALL users from their saved picks
    + actual tournament results, then upsert into prediction_scores.
    Also busts the leaderboard cache so the new scores appear immediately.
    """
    pool = await get_pool()

    result_row = await pool.fetchrow(
        "SELECT group_placements, bracket_results FROM tournament_results WHERE id = 1"
    )
    if not result_row:
        raise HTTPException(
            status_code=400,
            detail="actual_results_not_set"
        )

    actual_group   = result_row["group_placements"] or {}
    actual_bracket = result_row["bracket_results"]  or {}

    if not actual_group and not actual_bracket:
        raise HTTPException(
            status_code=400,
            detail="actual_results_empty"
        )

    pred_rows = await pool.fetch(
        "SELECT user_id, group_placements, bracket_picks FROM predictions"
    )

    scores: dict[str, float] = {
        row["user_id"]: _calc_score(
            row["group_placements"] or {},
            row["bracket_picks"]   or {},
            actual_group,
            actual_bracket,
        )
        for row in pred_rows
    }

    if scores:
        await pool.executemany(
            """
            INSERT INTO prediction_scores (user_id, prediction_pts, updated_at)
            VALUES ($1, $2, NOW())
            ON CONFLICT (user_id) DO UPDATE
              SET prediction_pts = EXCLUDED.prediction_pts,
                  updated_at     = NOW()
            """,
            list(scores.items()),
        )
        from services.redis_cache import cache_del
        await cache_del("leaderboard")

    return {"ok": True, "calculated": len(scores), "scores": scores}


class UserScoreBody(BaseModel):
    user_id:        str = Field(min_length=1, max_length=100)
    prediction_pts: float = Field(ge=0)


@router.post("/admin/set-user-score")
@limiter.limit("20/minute")
async def set_user_prediction_score(
    request: Request,
    body: UserScoreBody,
    _: dict = Depends(require_admin),
):
    """Admin-only: manually set prediction_pts for a single user."""
    pool = await get_pool()
    await pool.execute(
        """
        INSERT INTO prediction_scores (user_id, prediction_pts, updated_at)
        VALUES ($1, $2, NOW())
        ON CONFLICT (user_id) DO UPDATE
          SET prediction_pts = EXCLUDED.prediction_pts,
              updated_at     = NOW()
        """,
        body.user_id,
        body.prediction_pts,
    )
    from services.redis_cache import cache_del
    await cache_del("leaderboard")
    return {"ok": True}
