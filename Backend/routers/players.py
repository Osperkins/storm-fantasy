import os
from fastapi import APIRouter, HTTPException, Query, Header, Depends, Request
from pydantic import BaseModel
from typing import Optional
import aiohttp
# FIX: database.py is in Backend/ root, not db/database
from database import get_pool
from services.redis_cache import cache_get, cache_set, cache_del
from routers.auth import require_admin
from rate_limit import limiter
from Schemas import PlayerUpdateRequest

router = APIRouter()

SYNC_TOKEN  = os.environ.get("PLAYERS_SYNC_TOKEN", "")
SHEET_ID    = os.environ.get("VITE_SHEET_ID", "1pp6a3a0Ka6xYgUZQRjAuapbpPTgztExwviMB9U-X4q4")
PLAYERS_URL = f"https://opensheet.elk.sh/{SHEET_ID}/FantasyPlayers"
POINTS_URL  = f"https://opensheet.elk.sh/{SHEET_ID}/FantasyPoints"

_VALID_ROLES = {"Carry", "Mid", "Offlane", "Support"}

# Allowlist of permitted fantasy-point column names.
# Used as a belt-and-suspenders guard before any f-string interpolation
# so that a future refactor cannot accidentally introduce SQL injection.
_VALID_FANTASY_COLS = frozenset({"fantasy_pts_day1", "fantasy_pts_day2"})


def _day_col(day: int) -> str:
    """Return the validated column name for fantasy points of the given day."""
    col = "fantasy_pts_day1" if day == 1 else "fantasy_pts_day2"
    if col not in _VALID_FANTASY_COLS:
        raise ValueError(f"Invalid fantasy column: {col!r}")
    return col


def _stable_id(s: str) -> int:
    """djb2 hash — identical to frontend's stableId(nickname+':'+team)."""
    h = 5381
    for c in s:
        h = ((h * 33) ^ ord(c)) & 0xFFFFFFFF
    return h


def _parse_role(raw: Optional[str]) -> str:
    if not raw:
        return "Support"
    r = raw.strip().capitalize()
    return r if r in _VALID_ROLES else "Support"

class PlayerSyncRequest(BaseModel):
    nickname: str
    team:     str = "TBD"
    role:     str = "Support"
    country:  str = "Unknown"
    mmr:      int = 0

CACHE_TTL = 60  # seconds

@router.get("")
@limiter.limit("60/minute")
async def get_players(request: Request, day: int = Query(default=1, ge=1, le=2)):  # FIX #10
    """Return all players with fantasy points for the given day."""
    cache_key = f"players:day{day}"
    cached = await cache_get(cache_key)
    if cached:
        return cached

    pool = await get_pool()
    col  = _day_col(day)   # validated against allowlist

    rows = await pool.fetch(f"""
        SELECT id, nickname, team, role, country, mmr,
               {col} AS fantasy_pts, avatar, twitch
        FROM players
        ORDER BY {col} DESC
    """)

    result = [
        {
            "id":            r["id"],
            "nickname":      r["nickname"],
            "team":          r["team"],
            "role":          r["role"],
            "country":       r["country"],
            "mmr":           r["mmr"],
            "fantasyPoints": r["fantasy_pts"],
            "avatar":        r["avatar"],
            "twitch":        r["twitch"],
        }
        for r in rows
    ]

    await cache_set(cache_key, result, CACHE_TTL)
    return result

@router.post("/sync")
@limiter.limit("10/minute")
async def sync_player(
    request: Request,
    body: PlayerSyncRequest,
    x_sync_token: Optional[str] = Header(default=None),
):
    """
    Called by Google Apps Script on form submit.
    Upserts a player into the DB so they can register on the site.
    Protected by PLAYERS_SYNC_TOKEN header.
    """
    if not SYNC_TOKEN or x_sync_token != SYNC_TOKEN:
        raise HTTPException(status_code=401, detail="Invalid sync token")

    nick = body.nickname.strip()
    if not nick:
        raise HTTPException(status_code=400, detail="Nickname is required")

    pool = await get_pool()

    # Use nickname hash as stable id if no explicit id
    import hashlib
    stable_id = int(hashlib.md5(nick.lower().encode()).hexdigest()[:8], 16)

    await pool.execute("""
        INSERT INTO players (id, nickname, team, role, country, mmr)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (id) DO UPDATE
          SET nickname = EXCLUDED.nickname,
              team     = EXCLUDED.team,
              role     = EXCLUDED.role,
              country  = EXCLUDED.country,
              mmr      = EXCLUDED.mmr
    """, stable_id, nick, body.team, body.role, body.country, body.mmr)

    # Bust players cache
    await cache_del("players:day1")
    await cache_del("players:day2")

    return {"ok": True, "nickname": nick}


@router.post("/sync-from-sheet")
@limiter.limit("5/minute")
async def sync_players_from_sheet(
    request: Request,
    day: Optional[int] = Query(default=None, ge=1, le=2),
    _: dict = Depends(require_admin),
):
    """
    Admin-only: pull players from Google Sheets and upsert into the DB
    using the SAME stable IDs as the frontend (djb2 hash of 'nickname:team').
    ?day=1 or ?day=2 also syncs fantasy points for that day from the
    FantasyPoints sheet tab.

    Run this once to populate the players table so that:
      • The leaderboard expand panel shows real player names
      • _calc_roster_pts() can find players and compute non-zero totals
    """
    async with aiohttp.ClientSession() as session:
        # Fetch player roster from sheet
        async with session.get(PLAYERS_URL, timeout=aiohttp.ClientTimeout(total=30)) as res:
            if res.status != 200:
                raise HTTPException(status_code=502, detail=f"Sheet fetch failed: {res.status}")
            rows: list[dict] = await res.json(content_type=None)

        # Optionally fetch fantasy points for a given day
        points: dict[str, float] = {}
        if day is not None:
            try:
                async with session.get(POINTS_URL, timeout=aiohttp.ClientTimeout(total=30)) as pres:
                    if pres.status == 200:
                        pt_rows: list[dict] = await pres.json(content_type=None)
                        col = f"Day{day}"
                        for r in pt_rows:
                            nick = str(r.get("Nickname") or "").strip()
                            if nick:
                                points[nick] = float(r.get(col) or 0) or 0.0
            except Exception:
                pass  # pts optional; proceed without them

    pool  = await get_pool()
    count = 0

    for row in rows:
        nick = str(row.get("Nickname") or "").strip()
        if not nick:
            continue

        team    = str(row.get("Team")    or "").strip() or "TBD"
        role    = _parse_role(row.get("Position") or row.get("Role"))
        country = str(row.get("Country") or "").strip() or "Unknown"
        mmr     = int(float(row.get("MMR") or 0) or 0)
        avatar  = f"https://api.dicebear.com/7.x/bottts/svg?seed={nick}"
        pid     = _stable_id(f"{nick}:{team}")
        pts     = points.get(nick, 0.0)

        if day == 1:
            await pool.execute(
                """
                INSERT INTO players (id, nickname, team, role, country, mmr, avatar, fantasy_pts_day1)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                ON CONFLICT (id) DO UPDATE
                  SET nickname         = EXCLUDED.nickname,
                      team             = EXCLUDED.team,
                      role             = EXCLUDED.role,
                      country          = EXCLUDED.country,
                      mmr              = EXCLUDED.mmr,
                      avatar           = EXCLUDED.avatar,
                      fantasy_pts_day1 = EXCLUDED.fantasy_pts_day1,
                      updated_at       = NOW()
                """,
                pid, nick, team, role, country, mmr, avatar, pts,
            )
        elif day == 2:
            await pool.execute(
                """
                INSERT INTO players (id, nickname, team, role, country, mmr, avatar, fantasy_pts_day2)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                ON CONFLICT (id) DO UPDATE
                  SET nickname         = EXCLUDED.nickname,
                      team             = EXCLUDED.team,
                      role             = EXCLUDED.role,
                      country          = EXCLUDED.country,
                      mmr              = EXCLUDED.mmr,
                      avatar           = EXCLUDED.avatar,
                      fantasy_pts_day2 = EXCLUDED.fantasy_pts_day2,
                      updated_at       = NOW()
                """,
                pid, nick, team, role, country, mmr, avatar, pts,
            )
        else:
            await pool.execute(
                """
                INSERT INTO players (id, nickname, team, role, country, mmr, avatar)
                VALUES ($1,$2,$3,$4,$5,$6,$7)
                ON CONFLICT (id) DO UPDATE
                  SET nickname   = EXCLUDED.nickname,
                      team       = EXCLUDED.team,
                      role       = EXCLUDED.role,
                      country    = EXCLUDED.country,
                      mmr        = EXCLUDED.mmr,
                      avatar     = EXCLUDED.avatar,
                      updated_at = NOW()
                """,
                pid, nick, team, role, country, mmr, avatar,
            )
        count += 1

    await cache_del("players:day1")
    await cache_del("players:day2")
    await cache_del("leaderboard")

    return {"ok": True, "synced": count, "points_day": day}


@router.patch("/{player_id}")
@limiter.limit("30/minute")
async def update_player(
    request: Request,
    player_id: int,
    body: PlayerUpdateRequest,
    _: dict = Depends(require_admin),
):
    """
    Admin-only: update player fields.
    Currently supports: nickname (so it matches the STRATZ display name for match sync).
    """
    if body.nickname is None:
        raise HTTPException(status_code=400, detail="Nothing to update")

    nick = body.nickname.strip()
    if not nick:
        raise HTTPException(status_code=400, detail="Nickname cannot be empty")

    pool = await get_pool()
    row  = await pool.fetchrow("SELECT id FROM players WHERE id = $1", player_id)
    if not row:
        raise HTTPException(status_code=404, detail="Player not found")

    await pool.execute(
        "UPDATE players SET nickname = $1, updated_at = NOW() WHERE id = $2",
        nick, player_id,
    )

    await cache_del("players:day1")
    await cache_del("players:day2")

    return {"ok": True, "player_id": player_id, "nickname": nick}


@router.get("/{player_id}/stats")
@limiter.limit("30/minute")
async def get_player_stats(request: Request, player_id: int, day: int = Query(default=1, ge=1, le=2)):  # FIX #10
    pool = await get_pool()
    rows = await pool.fetch("""
        SELECT pms.*, m.duration, m.radiant_win
        FROM player_match_stats pms
        JOIN matches m ON m.id = pms.match_id
        WHERE pms.player_id = $1 AND pms.day = $2
        ORDER BY m.synced_at DESC
    """, player_id, day)

    if not rows:
        raise HTTPException(status_code=404, detail="No stats found")

    return [dict(r) for r in rows]