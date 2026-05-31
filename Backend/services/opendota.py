"""
opendota.py — OpenDota REST API service.

Drop-in replacement for stratz.py.

Why the switch: STRATZ locks API tokens to a single IP address.
Vercel serverless spawns handlers on rotating IPs → every call returns 403.
OpenDota is free, requires no API key, and has no IP restrictions.
Rate limit: 60 req/min (unauthenticated) — well within manual-sync budget.

All basic match stats (KDA, GPM, XPM, hero_damage, tower_damage,
hero_healing, last_hits, denies) come from the Steam match API and are
available in OpenDota without replay parsing, so we don't need to wait
for parse completion before syncing a match.
"""

import asyncio
import aiohttp
import logging

logger = logging.getLogger(__name__)

OPENDOTA_API = "https://api.opendota.com/api"

# Fantasy point weights — identical values to the old STRATZ service,
# keyed by OpenDota field names.
FANTASY_WEIGHTS: dict[str, float] = {
    "kills":        3.0,
    "deaths":       -1.0,
    "assists":      1.5,
    "last_hits":    0.003,
    "denies":       0.3,
    "gold_per_min": 0.002,
    "xp_per_min":   0.001,
    "hero_damage":  0.00005,
    "tower_damage": 0.0001,
    "hero_healing": 0.0001,
}


def calculate_fantasy_points(player: dict) -> float:
    """Compute fantasy score from a raw OpenDota player dict."""
    return round(
        sum((player.get(k) or 0) * w for k, w in FANTASY_WEIGHTS.items()), 2
    )


async def fetch_player_recent_match_ids(account_id: int, take: int = 15) -> list[dict]:
    """
    Return recent match IDs for one player (used by auto-sync).
    account_id — Steam32 account ID (same as players.id if populated with real IDs).
    Each entry: {"id": <match_id>, "end": <unix_timestamp>}
    """
    url = f"{OPENDOTA_API}/players/{account_id}/matches"
    async with aiohttp.ClientSession() as session:
        async with session.get(
            url,
            params={"limit": take},
            timeout=aiohttp.ClientTimeout(total=15),
        ) as resp:
            if resp.status != 200:
                raise ValueError(f"OpenDota HTTP {resp.status}: {await resp.text()}")
            raw = await resp.json()

    result = [
        {"id": int(m["match_id"]), "end": int((m.get("start_time") or 0) + (m.get("duration") or 0))}
        for m in raw
        if m.get("match_id")
    ]
    result.sort(key=lambda x: x["end"], reverse=True)
    return result


async def fetch_and_score_match(match_id: int) -> dict:
    """
    Fetch full match data from OpenDota and return a scored player list.

    Return shape is identical to the old stratz.fetch_and_score_match so
    routers/matches.py needs no changes:
    {
        "match_id": int,
        "duration": int,
        "radiant_win": bool,
        "players": [
            {
                "steam_id", "name", "hero_id", "is_radiant",
                "kills", "deaths", "assists",
                "last_hits", "denies", "gpm", "xpm",
                "hero_damage", "tower_damage", "healing",
                "fantasy_pts",
            }, ...
        ]
    }
    """
    url = f"{OPENDOTA_API}/matches/{match_id}"
    # Single long attempt: OpenDota can be slow (~15-25 s) to serve a freshly
    # played match. Splitting the budget into short retries is counter-productive
    # — a match that needs 18 s would time out on every 12 s try. One 45 s wait
    # fits inside Vercel's 60 s function budget (maxDuration) and leaves room for
    # the DB write + background recalc.
    data = None
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(
                url,
                timeout=aiohttp.ClientTimeout(total=45),
            ) as resp:
                if resp.status == 429:
                    raise ValueError("OpenDota: превышен лимит запросов — подожди минуту и попробуй снова.")
                if resp.status != 200:
                    raise ValueError(f"OpenDota HTTP {resp.status}: {await resp.text()}")
                data = await resp.json()
    except asyncio.TimeoutError:
        raise ValueError(
            "OpenDota не ответил за 45 сек — матч ещё не прогрузился на их "
            "стороне. Открой opendota.com/matches/<id>, дождись полной "
            "загрузки страницы, затем синкни снова."
        )

    if not data or "match_id" not in data:
        raise ValueError(f"Match {match_id} not found in OpenDota")

    players_scored = []
    for p in (data.get("players") or []):
        slot = p.get("player_slot", 0)
        players_scored.append({
            "steam_id":     p.get("account_id"),
            "name":         p.get("personaname") or "Unknown",
            "hero_id":      p.get("hero_id"),
            "is_radiant":   slot < 128,
            # Stats stored in player_match_stats (internal field names)
            "kills":        p.get("kills", 0),
            "deaths":       p.get("deaths", 0),
            "assists":      p.get("assists", 0),
            "last_hits":    p.get("last_hits", 0),
            "denies":       p.get("denies", 0),
            "gpm":          p.get("gold_per_min", 0),
            "xpm":          p.get("xp_per_min", 0),
            "hero_damage":  p.get("hero_damage") or 0,
            "tower_damage": p.get("tower_damage") or 0,
            "healing":      p.get("hero_healing") or 0,
            # Fantasy score computed from raw OpenDota fields
            "fantasy_pts":  calculate_fantasy_points(p),
        })

    return {
        "match_id":    data["match_id"],
        "duration":    data.get("duration", 0),
        "radiant_win": data.get("radiant_win", False),
        "players":     players_scored,
    }
