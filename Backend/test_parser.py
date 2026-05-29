#!/usr/bin/env python3
"""
Standalone parser smoke-test — NO database, NO admin session, NO running server.

Calls services.stratz.fetch_and_score_match() against the real STRATZ API and
pretty-prints the parsed + scored result so you can eyeball that:
  • the match was found and parsed,
  • every player's stats came through,
  • fantasy points are computed.

Usage:
    python test_parser.py <match_id>
    python test_parser.py 8219344756

Requires STRATZ_API_KEY (or PLAYERS_SYNS_TOKEN) in Backend/.env or the shell env.
This does NOT write to the DB or update any player — safe to run on any public
parsed Dota 2 match, even one with no tournament players.
"""
import asyncio
import sys

from dotenv import load_dotenv

load_dotenv()

from services.stratz import fetch_and_score_match  # noqa: E402  (after load_dotenv)


async def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python test_parser.py <match_id>")
        sys.exit(1)

    try:
        match_id = int(sys.argv[1])
    except ValueError:
        print(f"match_id must be an integer, got: {sys.argv[1]!r}")
        sys.exit(1)

    print(f"Fetching match {match_id} from STRATZ ...\n")
    try:
        scored = await fetch_and_score_match(match_id)
    except Exception as exc:
        print(f"ERROR: {exc}")
        sys.exit(2)

    print(f"match_id    : {scored['match_id']}")
    print(f"duration    : {scored['duration']}s  ({scored['duration'] // 60}m{scored['duration'] % 60:02d}s)")
    print(f"radiant_win : {scored['radiant_win']}")
    print(f"players     : {len(scored['players'])}\n")

    header = f"{'NAME':<22}{'side':<5}{'K/D/A':<10}{'LH/DN':<10}{'GPM':>5}{'XPM':>6}{'FANTASY':>10}"
    print(header)
    print("-" * len(header))
    for p in sorted(scored["players"], key=lambda x: x["fantasy_pts"], reverse=True):
        side = "Rad" if p["is_radiant"] else "Dire"
        kda = f"{p['kills']}/{p['deaths']}/{p['assists']}"
        lhdn = f"{p['last_hits']}/{p['denies']}"
        print(
            f"{(p['name'] or 'Unknown')[:21]:<22}{side:<5}{kda:<10}{lhdn:<10}"
            f"{p['gpm']:>5}{p['xpm']:>6}{p['fantasy_pts']:>10.2f}"
        )

    total = sum(p["fantasy_pts"] for p in scored["players"])
    print("-" * len(header))
    print(f"{'TOTAL fantasy points':<52}{total:>10.2f}")


if __name__ == "__main__":
    asyncio.run(main())
