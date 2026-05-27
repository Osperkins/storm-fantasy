from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from database import get_pool
from routers.auth import require_session, require_admin
from rate_limit import limiter

router = APIRouter()

VALID_SLOTS = {"pos1", "pos2", "pos3", "pos4", "pos5"}


class MvpVoteBody(BaseModel):
    player_id: int


class ShowmatchVoteBody(BaseModel):
    picks: dict[str, int]  # slot key → player_id


@router.get("/my")
@limiter.limit("60/minute")
async def get_my_votes(request: Request, session: dict = Depends(require_session)):
    """Return the current user's MVP vote and showmatch picks."""
    user_id = session["nickname"]
    pool = await get_pool()

    mvp_row = await pool.fetchrow(
        "SELECT player_id FROM votes_mvp WHERE user_id = $1", user_id
    )
    show_rows = await pool.fetch(
        "SELECT slot, player_id FROM votes_showmatch WHERE user_id = $1", user_id
    )
    return {
        "mvp": int(mvp_row["player_id"]) if mvp_row else None,
        "showmatch": {r["slot"]: int(r["player_id"]) for r in show_rows},
    }


@router.post("/mvp")
@limiter.limit("10/minute")
async def vote_mvp(request: Request, body: MvpVoteBody, session: dict = Depends(require_session)):
    """Save (or update) the user's MVP vote. One vote per user."""
    user_id = session["nickname"]
    pool = await get_pool()

    exists = await pool.fetchval("SELECT 1 FROM players WHERE id = $1", body.player_id)
    if not exists:
        raise HTTPException(status_code=404, detail="Игрок не найден")

    await pool.execute(
        """
        INSERT INTO votes_mvp (user_id, player_id)
        VALUES ($1, $2)
        ON CONFLICT (user_id) DO UPDATE
          SET player_id = EXCLUDED.player_id,
              voted_at  = NOW()
        """,
        user_id, body.player_id,
    )
    return {"ok": True}


@router.post("/showmatch")
@limiter.limit("10/minute")
async def vote_showmatch(request: Request, body: ShowmatchVoteBody, session: dict = Depends(require_session)):
    """Save (or update) showmatch slot picks. Each user has 5 slots (pos1–pos5)."""
    user_id = session["nickname"]
    pool = await get_pool()

    invalid = set(body.picks.keys()) - VALID_SLOTS
    if invalid:
        raise HTTPException(status_code=400, detail=f"Неверные слоты: {sorted(invalid)}")

    # Validate all player IDs exist
    player_ids = list(set(body.picks.values()))
    if player_ids:
        rows = await pool.fetch("SELECT id FROM players WHERE id = ANY($1)", player_ids)
        found = {r["id"] for r in rows}
        missing = set(player_ids) - found
        if missing:
            raise HTTPException(status_code=404, detail="Некоторые игроки не найдены в БД")

    for slot, player_id in body.picks.items():
        await pool.execute(
            """
            INSERT INTO votes_showmatch (user_id, slot, player_id)
            VALUES ($1, $2, $3)
            ON CONFLICT (user_id, slot) DO UPDATE
              SET player_id = EXCLUDED.player_id,
                  voted_at  = NOW()
            """,
            user_id, slot, player_id,
        )
    return {"ok": True}


@router.get("/results")
@limiter.limit("30/minute")
async def get_vote_results(request: Request, _: dict = Depends(require_session)):
    """Aggregated vote results — admin only."""
    pool = await get_pool()

    total_mvp  = int(await pool.fetchval("SELECT COUNT(*) FROM votes_mvp")  or 0)
    total_show = int(await pool.fetchval("SELECT COUNT(DISTINCT user_id) FROM votes_showmatch") or 0)

    mvp_rows = await pool.fetch(
        """
        SELECT v.player_id, p.nickname, p.team, p.avatar,
               COUNT(*) AS votes
        FROM votes_mvp v
        JOIN players p ON p.id = v.player_id
        GROUP BY v.player_id, p.nickname, p.team, p.avatar
        ORDER BY votes DESC
        LIMIT 20
        """
    )

    show_rows = await pool.fetch(
        """
        SELECT v.slot, v.player_id, p.nickname, p.team, p.avatar,
               COUNT(*) AS votes
        FROM votes_showmatch v
        JOIN players p ON p.id = v.player_id
        GROUP BY v.slot, v.player_id, p.nickname, p.team, p.avatar
        ORDER BY v.slot, votes DESC
        """
    )

    showmatch: dict = {}
    for row in show_rows:
        slot = row["slot"]
        if slot not in showmatch:
            showmatch[slot] = []
        showmatch[slot].append({
            "player_id": int(row["player_id"]),
            "nickname":  row["nickname"],
            "team":      row["team"],
            "avatar":    row["avatar"],
            "votes":     int(row["votes"]),
            "pct":       round(int(row["votes"]) / total_show * 100, 1) if total_show else 0,
        })

    return {
        "total_mvp_votes":   total_mvp,
        "total_show_voters": total_show,
        "mvp": [
            {
                "player_id": int(r["player_id"]),
                "nickname":  r["nickname"],
                "team":      r["team"],
                "avatar":    r["avatar"],
                "votes":     int(r["votes"]),
                "pct":       round(int(r["votes"]) / total_mvp * 100, 1) if total_mvp else 0,
            }
            for r in mvp_rows
        ],
        "showmatch": showmatch,
    }
