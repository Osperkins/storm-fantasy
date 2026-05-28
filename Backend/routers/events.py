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

C) Event condition checking (admin):
   GET    /api/events/condition-status?day=N  — admin: condition status per user/role
   POST   /api/events/condition-result        — admin: set met/not-met for a role
   POST   /api/events/auto-check?day=N        — admin: run automatic condition checkers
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
from data.event_conditions import check_condition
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


# ════════════════════════════════════════════════════════════════════════════
# C) Event condition checking (admin)
# ════════════════════════════════════════════════════════════════════════════

class ConditionResultBody(BaseModel):
    user_id:   str
    day:       int
    role:      str
    player_id: Optional[int] = None   # None / 0 = legacy role-level; real pid = per-player
    met:       Optional[bool]          # None = reset to auto


@router.get("/condition-status")
@limiter.limit("30/minute")
async def get_condition_status(
    request: Request,
    day: int = Query(..., description="1 or 2"),
    _:   dict = Depends(require_admin),
):
    """
    Admin-only: return condition-check status for every user who rolled events
    on the given day.

    For each user → each role:
      • player_id / player_nickname / player_stats  from roster + match stats
      • event      from event_rolls.rolls[role].chosen
      • auto_result  computed by event_conditions.py (None if manual-only)
      • manual_result  from event_results table (None if not overridden)
      • final_result  = manual_result ?? auto_result ?? null
    """
    if day not in (1, 2):
        raise HTTPException(400, "day must be 1 or 2")
    pool = await get_pool()

    # ── 1. Load all event rolls for the day ──────────────────────────────────
    roll_rows = await pool.fetch(
        "SELECT user_id, rolls FROM event_rolls WHERE day = $1", day,
    )
    if not roll_rows:
        return []

    # ── 2. Load all rosters for the day ─────────────────────────────────────
    roster_rows = await pool.fetch(
        "SELECT user_id, player_ids, captain_id FROM rosters WHERE day = $1", day,
    )
    roster_map: dict[str, list[int]] = {r["user_id"]: list(r["player_ids"] or []) for r in roster_rows}

    # ── 3. Collect all player_ids, then load roles + nicknames ───────────────
    all_player_ids: set[int] = set()
    for ids in roster_map.values():
        all_player_ids.update(ids)

    player_info: dict[int, dict] = {}
    if all_player_ids:
        p_rows = await pool.fetch(
            "SELECT id, nickname, role FROM players WHERE id = ANY($1)",
            list(all_player_ids),
        )
        player_info = {r["id"]: {"nickname": r["nickname"], "role": r["role"]} for r in p_rows}

    # ── 4. Load aggregated match stats for the day ───────────────────────────
    stats_rows = await pool.fetch(
        """
        SELECT
            player_id,
            SUM(kills)::int        AS kills,
            SUM(deaths)::int       AS deaths,
            SUM(assists)::int      AS assists,
            SUM(last_hits)::int    AS last_hits,
            ROUND(AVG(gpm))::int   AS gpm,
            ROUND(AVG(xpm))::int   AS xpm,
            SUM(hero_damage)::bigint  AS hero_damage,
            SUM(tower_damage)::bigint AS tower_damage,
            SUM(healing)::bigint   AS healing
        FROM player_match_stats
        WHERE day = $1
        GROUP BY player_id
        """,
        day,
    )
    stats_map: dict[int, dict] = {
        r["player_id"]: {
            "kills":        r["kills"]        or 0,
            "deaths":       r["deaths"]       or 0,
            "assists":      r["assists"]      or 0,
            "last_hits":    r["last_hits"]    or 0,
            "gpm":          r["gpm"]          or 0,
            "xpm":          r["xpm"]          or 0,
            "hero_damage":  r["hero_damage"]  or 0,
            "tower_damage": r["tower_damage"] or 0,
            "healing":      r["healing"]      or 0,
        }
        for r in stats_rows
    }

    # ── 5. Load per-player (and legacy role-level) overrides ────────────────
    result_rows = await pool.fetch(
        "SELECT user_id, role, player_id, met, source FROM event_results WHERE day = $1", day,
    )
    # Key: (user_id, role, player_id)  — player_id=0 is the legacy role-level fallback
    result_map: dict[tuple[str, str, int], dict] = {
        (r["user_id"], r["role"], int(r["player_id"])): {"met": r["met"], "source": r["source"]}
        for r in result_rows
    }

    # ── 6. Assemble response ─────────────────────────────────────────────────
    response = []
    for rr in roll_rows:
        user_id = rr["user_id"]
        rolls: dict = json.loads(rr["rolls"])

        # Build role → list of player_ids (handles multiple players per role, e.g. two Supports)
        roster_pids = roster_map.get(user_id, [])
        role_to_players: dict[str, list[int]] = {}
        for pid in roster_pids:
            pinfo = player_info.get(pid)
            if pinfo:
                role_to_players.setdefault(pinfo["role"], []).append(pid)

        roles_out: dict[str, dict] = {}
        for role, roll_data in rolls.items():
            if not isinstance(roll_data, dict):
                continue
            chosen = roll_data.get("chosen")
            if not chosen:
                # Not picked yet — still show the pending state
                roles_out[role] = {
                    "player_id":       None,
                    "player_nickname": None,
                    "player_stats":    None,
                    "players":         [],
                    "event":           None,
                    "auto_result":     None,
                    "manual_result":   None,
                    "final_result":    None,
                    "source":          "pending",
                }
                continue

            # Build per-player entries — each player carries their own condition result
            pids = role_to_players.get(role, [])
            player_entries = []
            for pid in pids:
                pstats = stats_map.get(pid)
                pnick  = player_info[pid]["nickname"] if pid in player_info else None

                # Auto-check for this individual player
                indiv_auto: Optional[bool] = None
                if pstats is not None:
                    indiv_auto = check_condition(chosen["event_id"], pstats)

                # Per-player override (falls back to role-level override at player_id=0)
                override = (
                    result_map.get((user_id, role, pid)) or
                    result_map.get((user_id, role, 0))
                )
                indiv_manual: Optional[bool] = override["met"]     if override else None
                indiv_source: str            = override["source"]  if override else (
                    "auto" if indiv_auto is not None else "pending"
                )
                indiv_final:  Optional[bool] = indiv_manual if indiv_manual is not None else indiv_auto

                player_entries.append({
                    "player_id":              pid,
                    "player_nickname":        pnick,
                    "player_stats":           pstats,
                    "individual_auto_result": indiv_auto,
                    "manual_result":          indiv_manual,
                    "final_result":           indiv_final,
                    "source":                 indiv_source,
                })

            # Top-level auto/final (backward compat summary fields — OR of individual results)
            indiv_autos  = [e["individual_auto_result"] for e in player_entries]
            indiv_finals = [e["final_result"]           for e in player_entries]
            auto_result:  Optional[bool] = True if True in indiv_autos  else (False if False in indiv_autos  else None)
            final_result: Optional[bool] = True if True in indiv_finals else (False if False in indiv_finals else None)
            source: str = (
                "manual" if any(e["source"] == "manual" for e in player_entries) else
                "auto"   if any(e["source"] == "auto"   for e in player_entries) else
                "pending"
            )
            manual_result: Optional[bool] = None  # individual per-player, not role-level

            # Backwards-compat single fields (first player)
            first  = player_entries[0] if player_entries else None
            pid    = first["player_id"]       if first else None
            pstats = first["player_stats"]    if first else None
            pnick  = first["player_nickname"] if first else None

            roles_out[role] = {
                "player_id":       pid,
                "player_nickname": pnick,
                "player_stats":    pstats,
                "players":         player_entries,
                "event": {
                    "event_id": chosen["event_id"],
                    "icon":     chosen["icon"],
                    "name":     chosen["name"],
                    "desc":     chosen.get("desc", ""),
                    "type":     chosen["type"],
                    "pct":      chosen["pct"],
                },
                "auto_result":   auto_result,
                "manual_result": manual_result,
                "final_result":  final_result,
                "source":        source,
            }

        if roles_out:
            response.append({"user_id": user_id, "roles": roles_out})

    return response


@router.post("/condition-result")
@limiter.limit("60/minute")
async def set_condition_result(
    request: Request,
    body: ConditionResultBody,
    admin: dict = Depends(require_admin),
):
    """
    Admin-only: set or reset whether an event condition was met for a user/day/role.
    Set met=null (omit or pass null) to remove the manual override and fall back to auto.
    """
    if body.day not in (1, 2):
        raise HTTPException(400, "day must be 1 or 2")
    if body.role not in ROLES:
        raise HTTPException(400, f"role must be one of {list(ROLES)}")

    pool = await get_pool()
    admin_nick = admin.get("nickname", "admin")
    eff_pid = body.player_id if body.player_id is not None else 0

    if body.met is None:
        # Reset: delete the specific (role, player_id) row so auto result prevails
        await pool.execute(
            "DELETE FROM event_results WHERE user_id = $1 AND day = $2 AND role = $3 AND player_id = $4",
            body.user_id, body.day, body.role, eff_pid,
        )
        return {"ok": True, "action": "reset", "user_id": body.user_id, "day": body.day, "role": body.role, "player_id": eff_pid}

    await pool.execute(
        """
        INSERT INTO event_results (user_id, day, role, player_id, met, source, marked_by, marked_at)
        VALUES ($1, $2, $3, $4, $5, 'manual', $6, NOW())
        ON CONFLICT (user_id, day, role, player_id) DO UPDATE
          SET met       = EXCLUDED.met,
              source    = 'manual',
              marked_by = EXCLUDED.marked_by,
              marked_at = NOW()
        """,
        body.user_id, body.day, body.role, eff_pid, body.met, admin_nick,
    )
    return {"ok": True, "action": "set", "met": body.met, "user_id": body.user_id, "day": body.day, "role": body.role, "player_id": eff_pid}


@router.post("/auto-check")
@limiter.limit("10/minute")
async def auto_check_conditions(
    request: Request,
    day: int = Query(..., description="1 or 2"),
    _: dict = Depends(require_admin),
):
    """
    Admin-only: run automatic condition checkers for all users on the given day.
    Writes results to event_results with source='auto'.
    Skips roles that already have a manual override.
    """
    if day not in (1, 2):
        raise HTTPException(400, "day must be 1 or 2")
    pool = await get_pool()

    roll_rows = await pool.fetch(
        "SELECT user_id, rolls FROM event_rolls WHERE day = $1", day,
    )
    if not roll_rows:
        return {"ok": True, "checked": 0, "skipped_no_checker": 0, "skipped_manual_override": 0}

    # Load rosters → player roles
    roster_rows = await pool.fetch(
        "SELECT user_id, player_ids FROM rosters WHERE day = $1", day,
    )
    roster_map: dict[str, list[int]] = {r["user_id"]: list(r["player_ids"] or []) for r in roster_rows}

    all_pids: set[int] = set()
    for ids in roster_map.values():
        all_pids.update(ids)

    player_info: dict[int, str] = {}   # id → role
    if all_pids:
        p_rows = await pool.fetch("SELECT id, role FROM players WHERE id = ANY($1)", list(all_pids))
        player_info = {r["id"]: r["role"] for r in p_rows}

    # Aggregate stats
    stats_rows = await pool.fetch(
        """
        SELECT player_id,
               SUM(kills)::int AS kills, SUM(deaths)::int AS deaths,
               SUM(assists)::int AS assists, SUM(last_hits)::int AS last_hits,
               ROUND(AVG(gpm))::int AS gpm, ROUND(AVG(xpm))::int AS xpm,
               SUM(hero_damage)::bigint AS hero_damage,
               SUM(tower_damage)::bigint AS tower_damage,
               SUM(healing)::bigint AS healing
        FROM player_match_stats WHERE day = $1 GROUP BY player_id
        """,
        day,
    )
    stats_map: dict[int, dict] = {
        r["player_id"]: {k: (r[k] or 0) for k in
            ("kills","deaths","assists","last_hits","gpm","xpm","hero_damage","tower_damage","healing")}
        for r in stats_rows
    }

    # Load existing manual overrides per player — skip those during auto-check
    manual_rows = await pool.fetch(
        "SELECT user_id, role, player_id FROM event_results WHERE day = $1 AND source = 'manual'", day,
    )
    manual_set: set[tuple[str, str, int]] = {(r["user_id"], r["role"], int(r["player_id"])) for r in manual_rows}

    checked = 0
    skipped_no_checker = 0
    skipped_manual = 0

    for rr in roll_rows:
        user_id = rr["user_id"]
        rolls: dict = json.loads(rr["rolls"])

        # Build role → list of pids (handles two Supports sharing the same role string)
        roster_pids = roster_map.get(user_id, [])
        role_to_pids: dict[str, list[int]] = {}
        for pid in roster_pids:
            role_str = player_info.get(pid)
            if role_str:
                role_to_pids.setdefault(role_str, []).append(pid)

        for role, roll_data in rolls.items():
            if not isinstance(roll_data, dict):
                continue
            chosen = roll_data.get("chosen")
            if not chosen:
                continue

            # Check each player individually — write one event_results row per player
            pids = role_to_pids.get(role, [])
            for pid in pids:
                # Skip if this specific (role, player_id) already has a manual override
                if (user_id, role, pid) in manual_set or (user_id, role, 0) in manual_set:
                    skipped_manual += 1
                    continue

                stats = stats_map.get(pid)
                if stats is None:
                    skipped_no_checker += 1
                    continue

                result = check_condition(chosen["event_id"], stats)
                if result is None:
                    skipped_no_checker += 1
                    continue

                await pool.execute(
                    """
                    INSERT INTO event_results (user_id, day, role, player_id, met, source, marked_by, marked_at)
                    VALUES ($1, $2, $3, $4, $5, 'auto', 'system', NOW())
                    ON CONFLICT (user_id, day, role, player_id) DO UPDATE
                      SET met = EXCLUDED.met, source = 'auto',
                          marked_by = 'system', marked_at = NOW()
                    """,
                    user_id, day, role, pid, result,
                )
                checked += 1

    return {"ok": True, "checked": checked, "skipped_no_checker": skipped_no_checker, "skipped_manual_override": skipped_manual}
