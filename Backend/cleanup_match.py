#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
cleanup_match.py — remove a synced match and roll back ALL of its effects.

Synchronising a match writes to several places:
  • matches                (the match row)
  • player_match_stats     (per-player stats; FK ON DELETE CASCADE from matches)
  • players.fantasy_pts_dayN (running totals — NOT auto-reverted)
  • event_match_results    (AI condition results for the match — NO FK cascade)
  • rosters.total_pts      (recalculated scores — NOT auto-reverted)

This script deletes the match and recomputes player totals + roster scores so
the database looks like the match was never synced.

Usage (from the Backend folder, using the project venv):
    venv\\Scripts\\python.exe cleanup_match.py <match_id>

Reads DATABASE_URL (and REDIS_URL) from Backend/.env — the SAME database the
live site uses. Safe to re-run; deleting a non-existent match is a no-op.
"""
import asyncio
import os
import sys

from dotenv import load_dotenv

load_dotenv()

import asyncpg  # noqa: E402  (after load_dotenv)
from routers.leaderboard import _calc_roster_pts  # noqa: E402


async def main() -> None:
    if len(sys.argv) < 2 or not sys.argv[1].isdigit():
        print("Usage: python cleanup_match.py <match_id>")
        sys.exit(1)
    match_id = int(sys.argv[1])

    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        print("DATABASE_URL is not set — check Backend/.env")
        sys.exit(1)

    pool = await asyncpg.create_pool(db_url, min_size=1, max_size=4)
    try:
        # 1. Figure out who/what is affected BEFORE deleting anything.
        rows = await pool.fetch(
            "SELECT DISTINCT player_id, day FROM player_match_stats WHERE match_id = $1",
            match_id,
        )
        affected_players = sorted({int(r["player_id"]) for r in rows})
        affected_days    = sorted({int(r["day"]) for r in rows})

        match_exists = await pool.fetchval("SELECT 1 FROM matches WHERE id = $1", match_id)
        if not match_exists and not rows:
            print(f"Match {match_id} not found — nothing to delete.")
            return

        print(f"Match {match_id}: {len(affected_players)} player(s) affected, "
              f"day(s) {affected_days or '—'}")

        # 2. Delete AI eval rows for this match (no FK cascade).
        r1 = await pool.execute("DELETE FROM event_match_results WHERE match_id = $1", match_id)
        # 3. Delete the match — cascades to player_match_stats (ON DELETE CASCADE).
        r2 = await pool.execute("DELETE FROM matches WHERE id = $1", match_id)
        print(f"  match deleted: {r2} | event_match_results: {r1}")

        # 4. Recompute players.fantasy_pts_dayN from the REMAINING stats
        #    (becomes 0 automatically if this was the player's only match that day).
        for day in affected_days:
            col = "fantasy_pts_day1" if day == 1 else "fantasy_pts_day2"
            await pool.execute(
                f"""
                UPDATE players p
                SET {col} = COALESCE((
                    SELECT SUM(fantasy_pts) FROM player_match_stats
                    WHERE player_id = p.id AND day = $2
                ), 0)
                WHERE p.id = ANY($1)
                """,
                affected_players, day,
            )
            print(f"  recomputed players.{col} for {len(affected_players)} player(s)")

        # 5. Recompute roster totals for affected days using the site's own scorer.
        for day in affected_days:
            roster_rows = await pool.fetch(
                "SELECT user_id, player_ids, captain_id FROM rosters WHERE day = $1", day
            )
            for roster in roster_rows:
                total = await _calc_roster_pts(
                    pool,
                    list(roster["player_ids"] or []),
                    roster["captain_id"],
                    day,
                    roster["user_id"],
                )
                await pool.execute(
                    "UPDATE rosters SET total_pts = $1 WHERE user_id = $2 AND day = $3",
                    total, roster["user_id"], day,
                )
            print(f"  recomputed {len(roster_rows)} roster(s) for day {day}")

        # 6. Bust caches so the site reflects the rollback immediately.
        try:
            from services.redis_cache import cache_del
            await cache_del("leaderboard")
            await cache_del("players:day1")
            await cache_del("players:day2")
            print("  caches busted (leaderboard, players)")
        except Exception as exc:
            print(f"  cache bust skipped: {exc}")

        print("Done — match rolled back.")
    finally:
        await pool.close()


if __name__ == "__main__":
    asyncio.run(main())
