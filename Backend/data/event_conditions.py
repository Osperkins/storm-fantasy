"""
event_conditions.py

Auto-checkers for all 100 pool events.

Each checker is a lambda that takes a stats dict with keys:
    kills, deaths, assists, last_hits, denies,
    gpm, xpm, hero_damage, tower_damage, healing

Returns True / False, or None if the condition requires lobby / timeline data
that is not stored locally (e.g. "best GPM among all 10 players",
"2+ deaths in the first 5 minutes").

Admin can override any result manually via POST /api/events/condition-result.
"""

from typing import Callable, Optional

Stats = dict[str, int | float]
Checker = Optional[Callable[[Stats], bool]]

# ---------------------------------------------------------------------------
# Helper — safe division
# ---------------------------------------------------------------------------
def _kd(s: Stats) -> float:
    return s["kills"] / max(s["deaths"], 1)


# ---------------------------------------------------------------------------
# Main map: event_id → checker (None = manual required)
# ---------------------------------------------------------------------------
EVENT_CONDITIONS: dict[int, Checker] = {

    # ══════════════════════════════════════════════════════════════════
    # CARRY  (ids 1–25)
    # ══════════════════════════════════════════════════════════════════

    # Buffs
    1:  None,   # "Last Hits — лучший среди всех 10 игроков" — needs lobby
    2:  None,   # "GPM выше, чем у любого другого игрока в лобби" — needs lobby
    3:  lambda s: s["kills"] >= 3 and s["deaths"] == 0,
    4:  lambda s: s["deaths"] == 0,
    5:  None,   # "Hero damage выше, чем у каждого союзника" — needs team
    6:  lambda s: s["gpm"] >= 600,
    7:  None,   # "Наибольшее количество kills среди всех 10 игроков" — needs lobby
    8:  lambda s: s["last_hits"] >= 400,
    9:  lambda s: _kd(s) >= 3.0,
    10: None,   # "Наибольший суммарный fantasy-балл" — needs lobby
    11: lambda s: s["tower_damage"] > 5000,
    12: None,   # "Hero damage входит в топ-3 среди всех игроков" — needs lobby
    13: lambda s: s["kills"] >= 5 and s["deaths"] == 0 and s["last_hits"] >= 250,

    # Debuffs
    14: None,   # "3+ смертей в первые 15 минут" — needs match timeline
    15: lambda s: s["gpm"] < 350,
    16: None,   # "Last Hits ниже среднего по лобби" — needs lobby
    17: lambda s: s["last_hits"] < 100,
    18: lambda s: s["kills"] < 2 and s["deaths"] > 3,
    19: lambda s: s["deaths"] > 6,
    20: lambda s: s["hero_damage"] < 10000,
    21: lambda s: s["tower_damage"] == 0,
    22: lambda s: s["deaths"] > s["kills"],
    23: lambda s: s["kills"] == 0,
    24: None,   # "Last Hits — наименьший в команде" — needs team
    25: lambda s: s["gpm"] < 300 and s["deaths"] > 4,

    # ══════════════════════════════════════════════════════════════════
    # MID  (ids 26–50)
    # ══════════════════════════════════════════════════════════════════

    # Buffs
    26: lambda s: s["kills"] > 5 and s["assists"] < 3,
    27: lambda s: s["hero_damage"] > 25000,
    28: lambda s: s["kills"] > 5 and s["deaths"] < 2,
    29: None,   # "Наибольший XPM среди всех 10 игроков" — needs lobby
    30: None,   # "Топ-1 по GPM И топ-1 по hero damage среди своей команды" — needs team
    31: lambda s: s["assists"] > 10 and s["gpm"] > 400,
    32: lambda s: s["hero_damage"] > 30000,
    33: lambda s: s["kills"] + s["assists"] > 15,
    34: lambda s: s["kills"] > 7,
    35: lambda s: s["deaths"] < 2 and s["hero_damage"] > 20000,
    36: lambda s: s["hero_damage"] / max(s["deaths"], 1) > 6000,
    37: lambda s: s["deaths"] < 2 and s["kills"] + s["assists"] > 10,
    38: None,   # "Наибольший fantasy-балл среди обоих миддеров" — needs comparison

    # Debuffs
    39: lambda s: s["kills"] < 2 and s["assists"] < 3,
    40: lambda s: s["deaths"] > 5 and s["kills"] < 3,
    41: lambda s: s["hero_damage"] < 8000 and s["deaths"] > 4,
    42: lambda s: s["gpm"] < 450,
    43: lambda s: s["xpm"] < 400,
    44: lambda s: s["assists"] < 3 and s["kills"] < 3,
    45: lambda s: s["deaths"] > 7,
    46: lambda s: s["hero_damage"] < 5000,
    47: lambda s: s["deaths"] >= s["kills"] * 2,
    48: lambda s: s["kills"] == 0,
    49: lambda s: s["hero_damage"] < 6000 and s["deaths"] > 3,
    50: lambda s: s["gpm"] < 350 and s["hero_damage"] < 8000,

    # ══════════════════════════════════════════════════════════════════
    # OFFLANE  (ids 51–75)
    # ══════════════════════════════════════════════════════════════════

    # Buffs
    51: lambda s: s["deaths"] < 3 and s["kills"] + s["assists"] > 12,
    52: None,   # "Assists — лучший показатель в команде" — needs team
    53: lambda s: s["deaths"] == 0,
    54: lambda s: s["tower_damage"] > 8000,
    55: None,   # "Tower damage — наибольший в команде" — needs team
    56: lambda s: s["assists"] >= 15,
    57: lambda s: s["kills"] + s["assists"] > 15 and s["deaths"] < 4,
    58: lambda s: s["hero_damage"] > 15000 and s["deaths"] < 3,
    59: lambda s: s["kills"] > 5 and s["assists"] > 8,
    60: lambda s: s["deaths"] < 2 and s["kills"] > 4 and s["assists"] > 6,
    61: lambda s: s["assists"] > 12 and s["hero_damage"] > 12000,
    62: lambda s: s["kills"] > 8,
    63: None,   # "Наибольший fantasy-балл среди обоих офф-лейнеров" — needs comparison

    # Debuffs
    64: None,   # "2+ смертей в первые 5 минут" — needs match timeline
    65: lambda s: s["kills"] < 2 and s["assists"] < 5 and s["deaths"] > 4,
    66: lambda s: s["gpm"] < 250,
    67: lambda s: s["assists"] < 4,
    68: lambda s: s["gpm"] < 300 and s["assists"] < 4,
    69: lambda s: s["deaths"] > 8,
    70: lambda s: s["tower_damage"] == 0,
    71: lambda s: s["deaths"] > s["kills"] + s["assists"],
    72: lambda s: s["assists"] < 3 and s["deaths"] > 4,
    73: lambda s: s["kills"] == 0 and s["assists"] == 0,
    74: lambda s: s["deaths"] > 7 and s["assists"] < 4,
    75: lambda s: s["gpm"] < 200,

    # ══════════════════════════════════════════════════════════════════
    # SUPPORT  (ids 76–100)
    # ══════════════════════════════════════════════════════════════════

    # Buffs
    76: lambda s: s["assists"] >= 20,
    77: lambda s: s["assists"] > 15 and s["deaths"] < 4,
    78: lambda s: s["healing"] > 5000,
    79: lambda s: s["assists"] + s["kills"] > 20,
    80: None,   # "Assists — наибольший среди всех 10 игроков" — needs lobby
    81: lambda s: s["assists"] > 15 and s["deaths"] < 2,
    82: lambda s: s["assists"] >= 18,
    83: lambda s: s["healing"] > 8000,
    84: lambda s: s["deaths"] < 2,
    85: lambda s: s["assists"] > 12 and s["hero_damage"] > 6000,
    86: lambda s: s["kills"] > 2 and s["assists"] > 10 and s["healing"] > 3000,
    87: lambda s: s["assists"] > 10 and s["deaths"] < 3,
    88: None,   # "Наибольший fantasy-балл среди обоих саппортов" — needs comparison

    # Debuffs
    89:  lambda s: s["deaths"] > 8,
    90:  lambda s: s["assists"] < 5,
    91:  lambda s: s["healing"] == 0 and s["deaths"] > 4,
    92:  lambda s: s["assists"] < 4 and s["deaths"] > 5,
    93:  lambda s: s["assists"] < 3,
    94:  lambda s: s["deaths"] > 9,
    95:  lambda s: s["assists"] < 2,
    96:  lambda s: s["deaths"] > s["assists"],
    97:  lambda s: s["hero_damage"] < 3000 and s["assists"] < 5,
    98:  lambda s: s["healing"] < 1000 and s["deaths"] > 4,
    99:  lambda s: s["assists"] < 4 and s["deaths"] > 6,
    100: lambda s: s["assists"] < 3 and s["deaths"] > 5,
}


def check_condition(event_id: int, stats: Stats) -> Optional[bool]:
    """
    Run the auto-checker for event_id against player stats.
    Returns True/False if checkable, None if checker is None (needs manual).
    """
    checker = EVENT_CONDITIONS.get(event_id)
    if checker is None:
        return None
    try:
        return bool(checker(stats))
    except Exception:
        return None
