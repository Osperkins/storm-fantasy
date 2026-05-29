"""
config.py — tournament-wide constants shared across routers.

Keep lock dates in sync with Frontend/src/config/tournament.ts.
"""

import os
from datetime import datetime, timezone

# Roster and event-roll lock deadlines per day (ISO 8601 with UTC offset).
# Locks fire ONE HOUR BEFORE match start (+03:00 == Moscow time).
# Picks for a day are blocked once this moment passes. Keep in sync with
# Frontend/src/config/tournament.ts.
LOCK_DATES: dict[int, str] = {
    1: "2026-05-30T09:00:00+03:00",  # Day 1: locks 09:00 MSK (matches start 10:00 MSK)
    2: "2026-05-31T10:00:00+03:00",  # Day 2: locks 10:00 MSK (matches start 11:00 MSK)
}


def is_day_time_locked(day: int) -> bool:
    """Return True if the roster/roll deadline for *day* has passed."""
    iso = LOCK_DATES.get(day)
    if not iso:
        return False
    lock_dt = datetime.fromisoformat(iso)
    return datetime.now(timezone.utc) >= lock_dt.astimezone(timezone.utc)


# ── Auto-sync configuration ───────────────────────────────────────────────────

# Optional secret for cron-triggered /api/match/auto-sync requests.
# If set: GitHub Actions sends Authorization: Bearer <CRON_SECRET>.
# If not set: endpoint is open (rate-limited to 10/min, idempotent).
CRON_SECRET: str = os.environ.get("CRON_SECRET", "")

# Auto-sync match DISCOVERY queries STRATZ by players.id, treating it as a
# Steam32 account ID. That only works if players.id actually holds Steam32 IDs.
# In this project players.id is a djb2 hash of "nickname:team" (see players.py),
# so discovery returns nothing — match sync must be done manually by match_id.
# Set AUTO_SYNC_ENABLED=true ONLY after populating players.id with real Steam32
# account IDs; until then the /auto-sync endpoints report "disabled" instead of
# silently syncing zero matches.
AUTO_SYNC_ENABLED: bool = os.environ.get("AUTO_SYNC_ENABLED", "false").lower() == "true"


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
