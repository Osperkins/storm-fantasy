"""
config.py — tournament-wide constants shared across routers.

Keep lock dates in sync with Frontend/src/config/tournament.ts.
"""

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
