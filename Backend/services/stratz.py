"""
STRATZ GraphQL service — async, no hardcoded keys.
"""
import os
import logging
import aiohttp
from functools import lru_cache

logger = logging.getLogger(__name__)

STRATZ_API = "https://api.stratz.com/graphql"

@lru_cache(maxsize=1)
def get_api_key() -> str:
    # Accept both the canonical name and the legacy name used on Vercel.
    key = (
        os.environ.get("STRATZ_API_KEY")
        or os.environ.get("PLAYERS_SYNS_TOKEN", "")
    )
    if not key:
        raise EnvironmentError(
            "STRATZ_API_KEY (or PLAYERS_SYNS_TOKEN) is not set in environment"
        )
    return key

FANTASY_WEIGHTS = {
    "kills": 3.0, "deaths": -1.0, "assists": 1.5,
    "numLastHits": 0.003, "numDenies": 0.3,
    "goldPerMinute": 0.002, "experiencePerMinute": 0.001,
    "heroDamage": 0.00005, "towerDamage": 0.0001, "heroHealing": 0.0001,
}

PLAYER_MATCHES_QUERY = """
query PlayerMatches($steamAccountId: Long!) {
  player(steamAccountId: $steamAccountId) {
    matches(request: { take: 15, isParsed: true }) {
      id
      endDateTime
    }
  }
}
"""

MATCH_QUERY = """
query GetMatch($matchId: Long!) {
  match(id: $matchId) {
    id durationSeconds didRadiantWin
    players {
      steamAccountId steamAccount { name }
      heroId isRadiant
      kills deaths assists numLastHits numDenies
      goldPerMinute experiencePerMinute
      heroDamage towerDamage heroHealing
    }
  }
}
"""

def calculate_fantasy_points(player: dict) -> float:
    return round(sum((player.get(s) or 0) * w for s, w in FANTASY_WEIGHTS.items()), 2)

async def fetch_player_recent_match_ids(steam_account_id: int, take: int = 15) -> list[dict]:
    """
    Return recent parsed match IDs for one player from STRATZ, newest first.
    Each entry: {"id": <match_id>, "end": <unix_timestamp>}

    steam_account_id — the player's Steam32 account ID (same as players.id in the DB).
    """
    try:
        api_key = get_api_key()
    except EnvironmentError as exc:
        logger.error("fetch_player_recent_match_ids(%s) aborted: %s", steam_account_id, exc)
        raise

    payload = {
        "query":     PLAYER_MATCHES_QUERY,
        "variables": {"steamAccountId": steam_account_id},
    }
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type":  "application/json",
        # STRATZ gates the GraphQL API on this exact User-Agent. A non-matching
        # UA makes their gateway return HTTP 500 "An unexpected error occurred".
        "User-Agent":    "STRATZ_API",
    }
    async with aiohttp.ClientSession() as session:
        async with session.post(
            STRATZ_API, json=payload, headers=headers,
            timeout=aiohttp.ClientTimeout(total=15),
        ) as resp:
            if resp.status != 200:
                raise ValueError(f"STRATZ HTTP {resp.status}: {await resp.text()}")
            data = await resp.json()

    if "errors" in data:
        raise ValueError("; ".join(e["message"] for e in data["errors"]))

    player = ((data.get("data") or {}).get("player")) or {}
    raw_matches = player.get("matches") or []

    result = []
    for m in raw_matches:
        mid = m.get("id")
        end = m.get("endDateTime")   # Unix timestamp (Long) from STRATZ
        if mid:
            result.append({"id": int(mid), "end": int(end or 0)})

    result.sort(key=lambda x: x["end"], reverse=True)
    return result


async def fetch_and_score_match(match_id: int) -> dict:
    # Fix #7: log clearly when STRATZ_API_KEY is missing (e.g. Vercel cold start
    # where env vars haven't propagated yet, or after a hot-reload that clears
    # the @lru_cache before the new process has the env var).
    try:
        api_key = get_api_key()
    except EnvironmentError as exc:
        logger.error(
            "fetch_and_score_match(%s) aborted: %s — "
            "set STRATZ_API_KEY (or PLAYERS_SYNS_TOKEN) in environment variables.",
            match_id, exc,
        )
        raise

    payload = {"query": MATCH_QUERY, "variables": {"matchId": match_id}}
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        # See note above: STRATZ requires this exact UA or returns HTTP 500.
        "User-Agent": "STRATZ_API",
    }
    async with aiohttp.ClientSession() as session:
        async with session.post(
            STRATZ_API, json=payload, headers=headers,
            timeout=aiohttp.ClientTimeout(total=15)
        ) as resp:
            if resp.status != 200:
                raise ValueError(f"STRATZ HTTP {resp.status}: {await resp.text()}")
            data = await resp.json()

    if "errors" in data:
        raise ValueError("; ".join(e["message"] for e in data["errors"]))

    # FIX #3: match can be None when match_id doesn't exist in STRATZ
    match = (data.get("data") or {}).get("match")
    if match is None:
        raise ValueError(f"Match {match_id} not found in STRATZ")

    players_scored = []
    for p in (match.get("players") or []):
        steam = p.get("steamAccount") or {}
        players_scored.append({
            "steam_id": p.get("steamAccountId"),
            "name": steam.get("name", "Unknown"),
            "hero_id": p.get("heroId"),
            "is_radiant": p.get("isRadiant"),
            "kills": p.get("kills", 0),
            "deaths": p.get("deaths", 0),
            "assists": p.get("assists", 0),
            "last_hits": p.get("numLastHits", 0),
            "denies": p.get("numDenies", 0),
            "gpm": p.get("goldPerMinute", 0),
            "xpm": p.get("experiencePerMinute", 0),
            "hero_damage": p.get("heroDamage", 0),
            "tower_damage": p.get("towerDamage", 0),
            "healing": p.get("heroHealing", 0),
            "fantasy_pts": calculate_fantasy_points(p),
        })

    return {
        "match_id": match["id"],
        "duration": match["durationSeconds"],
        "radiant_win": match["didRadiantWin"],
        "players": players_scored,
    }