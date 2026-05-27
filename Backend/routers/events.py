"""
events.py — Special player events for the tournament.

GET    /api/events                — public: list all active events with player info
POST   /api/events                — admin: create a new event for a player
POST   /api/events/assign         — admin: reassign an event to a different player
POST   /api/events/random-assign  — admin: randomly distribute events among players
DELETE /api/events/{event_id}     — admin: delete an event
"""

import random
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
from routers.auth import require_admin
from database import get_pool

router = APIRouter()


# ── Pydantic models ───────────────────────────────────────────────────────────

class CreateEventBody(BaseModel):
    player_id:   int
    icon:        str = "⚡"
    title:       str
    description: str
    effect_type: str = "neutral"   # 'buff' | 'debuff' | 'neutral'


class AssignEventBody(BaseModel):
    event_id:  int
    player_id: int


class RandomAssignBody(BaseModel):
    event_ids:  list[int]
    player_ids: list[int]


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("")
async def list_events():
    """Public: return all player events joined with player info."""
    pool = await get_pool()
    rows = await pool.fetch("""
        SELECT
            e.id, e.player_id, e.icon, e.title, e.description,
            e.effect_type, e.is_active,
            e.created_at::text AS created_at,
            p.nickname, p.team, p.avatar, p.role
        FROM player_events e
        JOIN players p ON p.id = e.player_id
        WHERE e.is_active = TRUE
        ORDER BY e.created_at
    """)
    return [dict(r) for r in rows]


@router.post("")
async def create_event(body: CreateEventBody, _: dict = Depends(require_admin)):
    """Admin-only: create a new event attached to a player."""
    pool = await get_pool()
    row = await pool.fetchrow("""
        INSERT INTO player_events (player_id, icon, title, description, effect_type)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, player_id, icon, title, description, effect_type,
                  is_active, created_at::text AS created_at
    """, body.player_id, body.icon.strip() or "⚡",
         body.title.strip(), body.description.strip(), body.effect_type)
    return dict(row)


@router.post("/assign")
async def assign_event(body: AssignEventBody, _: dict = Depends(require_admin)):
    """Admin-only: reassign an existing event to a different player."""
    pool = await get_pool()
    result = await pool.execute(
        "UPDATE player_events SET player_id = $1 WHERE id = $2",
        body.player_id, body.event_id,
    )
    if result == "UPDATE 0":
        raise HTTPException(404, "Event not found")
    return {"ok": True}


@router.post("/random-assign")
async def random_assign(body: RandomAssignBody, _: dict = Depends(require_admin)):
    """
    Admin-only: shuffle the given events and assign them to players randomly.
    Each event_id gets one player_id (cycling if more events than players).
    """
    if not body.event_ids or not body.player_ids:
        raise HTTPException(400, "event_ids and player_ids must not be empty")

    pool = await get_pool()
    shuffled = list(body.player_ids)
    random.shuffle(shuffled)

    assignments = []
    for i, event_id in enumerate(body.event_ids):
        player_id = shuffled[i % len(shuffled)]
        await pool.execute(
            "UPDATE player_events SET player_id = $1 WHERE id = $2",
            player_id, event_id,
        )
        assignments.append({"event_id": event_id, "player_id": player_id})

    return {"ok": True, "assignments": assignments}


@router.delete("/{event_id}")
async def delete_event(event_id: int, _: dict = Depends(require_admin)):
    """Admin-only: permanently delete an event."""
    pool = await get_pool()
    await pool.execute("DELETE FROM player_events WHERE id = $1", event_id)
    return {"ok": True}
