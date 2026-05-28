"""
ai_eval.py — Claude-powered event condition evaluation.

Sends full match data (all 10 players' stats) + a batch of conditions
to Claude and returns True/False for each.

This handles complex conditions like "best GPM in lobby" that require
comparing across all players — something simple lambdas cannot do.

Usage:
    results = await evaluate_conditions_for_match(match_players, evaluations)
    # evaluations = [{"player_nickname": "X", "event_desc": "GPM > 600", "key": (pid, eid)}, ...]
    # returns {key: bool, ...}
"""

import asyncio
import os
import json
import logging
from typing import Any

logger = logging.getLogger(__name__)


def _player_line(p: dict) -> str:
    return (
        f"  {p.get('nickname', p.get('name', '?'))} "
        f"({p.get('role', '?')}): "
        f"K:{p.get('kills', 0)} D:{p.get('deaths', 0)} A:{p.get('assists', 0)} "
        f"LH:{p.get('last_hits', 0)} GPM:{p.get('gpm', 0)} XPM:{p.get('xpm', 0)} "
        f"HeroDMG:{p.get('hero_damage', 0)} TowerDMG:{p.get('tower_damage', 0)} "
        f"Heal:{p.get('healing', 0)}"
    )


async def evaluate_conditions_for_match(
    match_players: list[dict],
    evaluations:   list[dict],   # [{"player_nickname": str, "event_desc": str, "key": Any}]
) -> dict[Any, bool]:
    """
    Batch-evaluate multiple event conditions for one match using Claude.

    match_players — all players in the match (up to 10), each with keys:
        nickname, role, kills, deaths, assists, last_hits, gpm, xpm,
        hero_damage, tower_damage, healing

    evaluations — list of dicts, each with:
        player_nickname — the player whose condition to check
        event_desc      — condition text in Russian (from event_rolls.chosen.desc)
        key             — opaque key returned in the result dict

    Returns {key: bool} mapping.  Raises on API error.
    """
    if not evaluations:
        return {}

    api_key = os.environ.get("ANTHROPIC_API_KEY", "")
    if not api_key:
        raise EnvironmentError("ANTHROPIC_API_KEY is not set")

    import anthropic  # lazy import — not installed in all environments

    client = anthropic.AsyncAnthropic(api_key=api_key)

    players_text = "\n".join(_player_line(p) for p in match_players)

    eval_lines = "\n".join(
        f"{i + 1}. Игрок \"{e['player_nickname']}\": \"{e['event_desc']}\""
        for i, e in enumerate(evaluations)
    )

    prompt = (
        "Ты — система оценки условий фэнтези-игры по Dota 2.\n\n"
        f"Все игроки в матче:\n{players_text}\n\n"
        "Оцени следующие условия. Для каждого пункта определи, выполнил ли УКАЗАННЫЙ игрок "
        "это условие в данном матче.\n"
        "Ответь ТОЛЬКО JSON-массивом булевых значений в том же порядке (без пояснений).\n\n"
        f"Условия:\n{eval_lines}\n\n"
        "Ответ (только JSON-массив, например [true, false, true]):"
    )

    # max_tokens: each boolean + separator ≈ 8 chars ≈ 2-3 tokens; ×20 gives
    # comfortable headroom for surrounding brackets and any leading whitespace.
    # 20-second timeout leaves 10 s of Vercel's 30 s budget for roster recalc.
    msg = await asyncio.wait_for(
        client.messages.create(
            model="claude-3-5-haiku-20241022",
            max_tokens=max(64, len(evaluations) * 20),
            messages=[{"role": "user", "content": prompt}],
        ),
        timeout=20.0,
    )

    text = msg.content[0].text.strip()
    # Robust JSON parse: find the [...] part
    start = text.find("[")
    end   = text.rfind("]") + 1
    if start == -1 or end == 0:
        raise ValueError(f"AI returned unexpected format: {text!r}")

    results: list[bool] = json.loads(text[start:end])
    if len(results) != len(evaluations):
        raise ValueError(
            f"AI returned {len(results)} results for {len(evaluations)} evaluations"
        )

    # Guard against Claude returning strings ("true"/"false") instead of JSON booleans.
    # bool("false") == True in Python — every condition would be marked as met.
    if not all(isinstance(r, bool) for r in results):
        raise ValueError(
            f"AI returned non-boolean items in array: {results!r}"
        )

    return {e["key"]: results[i] for i, e in enumerate(evaluations)}
