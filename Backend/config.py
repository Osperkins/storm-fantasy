"""
config.py — tournament-wide constants shared across routers.

Keep lock dates in sync with Frontend/src/config/tournament.ts.
"""

import os
from datetime import datetime, timezone

# Roster and event-roll lock deadlines per day (ISO 8601 with UTC offset).
LOCK_DATES: dict[int, str] = {
    1: "2026-05-30T09:00:00+03:00",  # Day 1: 30 May, 10:00 MSK
    2: "2026-05-31T10:00:00+03:00",  # Day 2: 31 May, 11:00 MSK
}


def is_day_time_locked(day: int) -> bool:
    """Return True if the roster/roll deadline for *day* has passed."""
    iso = LOCK_DATES.get(day)
    if not iso:
        return False
    lock_dt = datetime.fromisoformat(iso)
    return datetime.now(timezone.utc) >= lock_dt.astimezone(timezone.utc)


# ── Auto-sync configuration ───────────────────────────────────────────────────

# STRATZ league ID for auto-discovering tournament matches.
# Set LEAGUE_ID env var in Vercel (or your external cron env).
_league_id_raw = os.environ.get("LEAGUE_ID", "")
LEAGUE_ID: int | None = int(_league_id_raw) if _league_id_raw.strip().isdigit() else None

# Secret token for cron-triggered /api/match/auto-sync requests.
# Vercel GitHub Actions cron sends: Authorization: Bearer <CRON_SECRET>
CRON_SECRET: str = os.environ.get("CRON_SECRET", "")


def _day_for_timestamp(unix_ts: int) -> int:
    """
    Determine which tournament day a match belongs to based on its end Unix timestamp.
    Matches ending before the Day-2 lock deadline are Day 1; on/after = Day 2.
    Falls back to Day 1 if LOCK_DATES[2] is not defined.
    """
    day2_iso = LOCK_DATES.get(2)
    if not day2_iso:
        return 1
    end_dt   = datetime.fromtimestamp(unix_ts, tz=timezone.utc)
    day2_dt  = datetime.fromisoformat(day2_iso).astimezone(timezone.utc)
    return 1 if end_dt < day2_dt else 2
