"""
events.py — Two separate systems share this router:

A) Admin-managed player_events (visible on /events page):
   GET    /api/events                — public: list all active events with player info
   POST   /api/events                — admin: create a new event for a player
   POST   /api/events/assign         — admin: reassign an event to a different player
   POST   /api/events/random-assign  — admin: randomly distribute events among players
   DELETE /api/events/{event_id}     — admin: delete an event

B) Pre-defined 100-event roll system (used on /fantasy page):
   GET    /api/events/pool           — public: return 100 predefined events (grouped by role)
   POST   /api/events/roll           — session: roll events for a day (locked once done)
   GET    /api/events/my-rolls       — session: return current user's rolled events
"""

import json
import random
from fastapi import APIRouter, Depends, HTTPException, Request, Query
from pydantic import BaseModel, Field
from typing import Optional
from routers.auth import require_admin, require_session
from database import get_pool
from rate_limit import limiter
from services.redis_cache import get_redis
from data.events_pool import EVENTS_POOL, get_role_pool, get_event_by_id, ROLES
from config import is_day_time_locked

_POOL_CUSTOM_KEY = "events:pool:custom"   # Redis: {str(event_id): {name?, desc?}}

router = APIRouter()


# ── Pydantic models ───────────────────────────────────────────────────────────

class CreateEventBody(BaseModel):
    player_id:   int
    icon:        str = Field(default="⚡", max_length=10)
    title:       str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=1000)
    effect_type: str = Field(default="neutral", pattern=r"^(buff|debuff|neutral)$")


class AssignEventBody(BaseModel):
    event_id:  int
    player_id: int


class RandomAssignBody(BaseModel):
    event_ids:  list[int]
    player_ids: list[int]


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("")
@limiter.limit("60/minute")
async def list_events(request: Request):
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
@limiter.limit("20/minute")
async def create_event(request: Request, body: CreateEventBody, _: dict = Depends(require_admin)):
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
@limiter.limit("20/minute")
async def assign_event(request: Request, body: AssignEventBody, _: dict = Depends(require_admin)):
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
@limiter.limit("10/minute")
async def random_assign(request: Request, body: RandomAssignBody, _: dict = Depends(require_admin)):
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
@limiter.limit("20/minute")
async def delete_event(request: Request, event_id: int, _: dict = Depends(require_admin)):
    """Admin-only: permanently delete an event."""
    pool = await get_pool()
    await pool.execute("DELETE FROM player_events WHERE id = $1", event_id)
    return {"ok": True}


# ════════════════════════════════════════════════════════════════════════════
# B) Pre-defined 100-event roll system
# ════════════════════════════════════════════════════════════════════════════

async def _load_customs() -> dict:
    """Return the Redis overrides dict {str(event_id): {name?, desc?}}."""
    r = get_redis()
    raw = await r.get(_POOL_CUSTOM_KEY)
    if not raw:
        return {}
    try:
        return json.loads(raw)
    except Exception:
        return {}


def _apply_customs(events: list[dict], customs: dict) -> list[dict]:
    """Merge Redis overrides into a list of pool events."""
    return [{**ev, **customs.get(str(ev["id"]), {})} for ev in events]


@router.get("/pool")
@limiter.limit("60/minute")
async def get_event_pool(
    request: Request,
    role: Optional[str] = Query(default=None, description="Carry | Mid | Offlane | Support"),
):
    """
    Public: return the pre-defined event pool merged with any admin text overrides.
    If ?role= is given, return only that role's 25 events.
    Otherwise return all 100 events grouped by role.
    """
    customs = await _load_customs()
    if role:
        pool = get_role_pool(role)
        if not pool:
            raise HTTPException(400, f"Unknown role '{role}'. Valid: {', '.join(ROLES)}")
        return {role: _apply_customs(pool, customs)}
    return {k: _apply_customs(v, customs) for k, v in EVENTS_POOL.items()}


class PoolEventPatch(BaseModel):
    name: Optional[str] = None
    desc: Optional[str] = None


@router.patch("/pool/{event_id}")
@limiter.limit("20/minute")
async def update_pool_event(
    request: Request,
    event_id: int,
    body: PoolEventPatch,
    _: dict = Depends(require_admin),
):
    """
    Admin-only: override the name and/or description of a pool event.
    Changes are stored in Redis and merged on every GET /pool response.
    """
    base = get_event_by_id(event_id)
    if not base:
        raise HTTPException(404, f"Pool event {event_id} not found")

    r = get_redis()
    customs = await _load_customs()

    patch: dict = customs.get(str(event_id), {})
    fields = body.model_fields_set
    if "name" in fields and body.name is not None:
        patch["name"] = body.name.strip() or base["name"]
    if "desc" in fields and body.desc is not None:
        patch["desc"] = body.desc.strip() or base["desc"]

    if patch:
        customs[str(event_id)] = patch
        await r.set(_POOL_CUSTOM_KEY, json.dumps(customs))

    return {**base, **patch}


class RollBody(BaseModel):
    day:  int  # 1 or 2
    role: str  # "Carry" | "Mid" | "Offlane" | "Support"


@router.post("/roll")
@limiter.limit("20/minute")
async def roll_events(
    request: Request,
    body: RollBody,
    session: dict = Depends(require_session),
):
    """
    Session-required: roll 3 random event options for one role slot.
    Idempotent — returns existing options if already rolled for this role.

    Returns: { day, rolls: { <role>: { options: [...], chosen: null|{...} }, ... } }
    """
    if body.day not in (1, 2):
        raise HTTPException(400, "day must be 1 or 2")
    if body.role not in ROLES:
        raise HTTPException(400, f"role must be one of {list(ROLES)}")

    if is_day_time_locked(body.day):
        raise HTTPException(status_code=423, detail="event_roll_locked_day")

    user_id = session["nickname"]
    pool    = await get_pool()

    # Load existing row for this (user, day)
    existing = await pool.fetchrow(
        "SELECT rolls FROM event_rolls WHERE user_id = $1 AND day = $2",
        user_id, body.day,
    )
    rolls: dict = json.loads(existing["rolls"]) if existing else {}

    # Already rolled for this role → return existing (idempotent)
    if body.role in rolls and "options" in rolls[body.role]:
        return {"day": body.day, "rolls": rolls}

    # Draw 3 distinct events from the role pool
    role_pool = get_role_pool(body.role)
    sample    = random.sample(role_pool, min(3, len(role_pool)))
    rolls[body.role] = {
        "options": [
            {
                "event_id": ev["id"],
                "icon":     ev["icon"],
                "name":     ev["name"],
                "desc":     ev["desc"],
                "type":     ev["type"],
                "pct":      random.randint(5, 30),
            }
            for ev in sample
        ],
        "chosen": None,
    }

    if existing:
        await pool.execute(
            "UPDATE event_rolls SET rolls = $1::jsonb WHERE user_id = $2 AND day = $3",
            json.dumps(rolls), user_id, body.day,
        )
    else:
        await pool.execute(
            """
            INSERT INTO event_rolls (user_id, day, rolls)
            VALUES ($1, $2, $3::jsonb)
            ON CONFLICT (user_id, day) DO UPDATE
              SET rolls = EXCLUDED.rolls
            """,
            user_id, body.day, json.dumps(rolls),
        )

    return {"day": body.day, "rolls": rolls}


class PickBody(BaseModel):
    day:      int  # 1 or 2
    role:     str  # "Carry" | "Mid" | "Offlane" | "Support"
    event_id: int


@router.post("/pick")
@limiter.limit("20/minute")
async def pick_event(
    request: Request,
    body: PickBody,
    session: dict = Depends(require_session),
):
    """
    Session-required: lock in the user's chosen event for one role slot.
    The event_id must be one of the 3 previously rolled options for that role.
    Idempotent — returns existing choice silently if already picked.
    """
    if body.day not in (1, 2):
        raise HTTPException(400, "day must be 1 or 2")
    if body.role not in ROLES:
        raise HTTPException(400, f"role must be one of {list(ROLES)}")

    if is_day_time_locked(body.day):
        raise HTTPException(status_code=423, detail="event_roll_locked_day")

    user_id = session["nickname"]
    pool    = await get_pool()

    row = await pool.fetchrow(
        "SELECT rolls FROM event_rolls WHERE user_id = $1 AND day = $2",
        user_id, body.day,
    )
    if not row:
        raise HTTPException(400, "No rolls found for this day — roll options first")

    rolls     = json.loads(row["rolls"])
    role_data = rolls.get(body.role)

    if not role_data or "options" not in role_data:
        raise HTTPException(400, "No options rolled for this role yet")

    # Already chosen → idempotent
    if role_data.get("chosen"):
        return {"ok": True, "rolls": rolls}

    chosen = next(
        (o for o in role_data["options"] if o["event_id"] == body.event_id),
        None,
    )
    if not chosen:
        raise HTTPException(400, "event_id is not one of the rolled options for this role")

    rolls[body.role]["chosen"] = chosen
    await pool.execute(
        "UPDATE event_rolls SET rolls = $1::jsonb WHERE user_id = $2 AND day = $3",
        json.dumps(rolls), user_id, body.day,
    )
    return {"ok": True, "rolls": rolls}


@router.get("/my-rolls")
@limiter.limit("60/minute")
async def get_my_rolls(
    request: Request,
    session: dict = Depends(require_session),
):
    """
    Session-required: return the current user's event rolls for both days.
    Shape: { day1: { rolls, locked } | null, day2: ... }
    """
    user_id = session["nickname"]
    pool = await get_pool()

    rows = await pool.fetch(
        "SELECT day, rolls FROM event_rolls WHERE user_id = $1 ORDER BY day",
        user_id,
    )

    result: dict = {"day1": None, "day2": None}
    for row in rows:
        key  = f"day{row['day']}"
        rolls_data = json.loads(row["rolls"])
        result[key] = {"rolls": rolls_data}

    return result


# ════════════════════════════════════════════════════════════════════════════
# C) Admin roll management
# ════════════════════════════════════════════════════════════════════════════

@router.get("/rolls")
@limiter.limit("20/minute")
async def list_all_rolls(
    request: Request,
    _: dict = Depends(require_admin),
):
    """
    Admin-only: return all event rolls in the database.
    Shape: [{ user_id, day, rolls, rolled_at }]
    """
    pool = await get_pool()
    rows = await pool.fetch(
        """
        SELECT user_id, day, rolls, rolled_at::text AS rolled_at
        FROM event_rolls
        ORDER BY rolled_at DESC
        """,
    )
    return [
        {
            "user_id":   r["user_id"],
            "day":       r["day"],
            "rolls":     json.loads(r["rolls"]),
            "rolled_at": r["rolled_at"],
        }
        for r in rows
    ]


@router.delete("/rolls")
@limiter.limit("5/minute")
async def clear_all_rolls(
    request: Request,
    _: dict = Depends(require_admin),
):
    """Admin-only: delete ALL event rolls (full reset)."""
    pool = await get_pool()
    result = await pool.execute("DELETE FROM event_rolls")
    deleted = int(result.split()[-1]) if result else 0
    return {"ok": True, "deleted_rows": deleted}


@router.delete("/rolls/{user_id}")
@limiter.limit("10/minute")
async def clear_user_rolls(
    request: Request,
    user_id: str,
    day: Optional[int] = Query(default=None, description="1 or 2; omit to clear both days"),
    _: dict = Depends(require_admin),
):
    """
    Admin-only: delete event rolls for a specific user.
    Pass ?day=1 or ?day=2 to clear only one day; omit to clear both.
    """
    pool = await get_pool()
    if day is not None:
        if day not in (1, 2):
            raise HTTPException(400, "day must be 1 or 2")
        result = await pool.execute(
            "DELETE FROM event_rolls WHERE user_id = $1 AND day = $2",
            user_id, day,
        )
    else:
        result = await pool.execute(
            "DELETE FROM event_rolls WHERE user_id = $1",
            user_id,
        )
    deleted = int(result.split()[-1]) if result else 0
    return {"ok": True, "user_id": user_id, "deleted_rows": deleted}
