"""
Backend unit tests — Storm Fantasy.
Run from Backend/ directory:
    pip install pytest pytest-asyncio httpx slowapi
    pytest tests/ -v

All tests mock DB and Redis so no running infrastructure is needed.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from fastapi import HTTPException
from starlette.requests import Request

from routers.leaderboard import submit_roster, update_scores, recalculate_all_rosters
from Schemas import RosterSubmitBody, AdminScoreUpdate


def _fake_request() -> Request:
    """
    Build a minimal Starlette Request that satisfies slowapi's
    isinstance(request, Request) guard and get_remote_address().
    No real socket or ASGI connection needed.
    """
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/",
        "query_string": b"",
        "headers": [],
        "client": ("127.0.0.1", 9999),
    }
    return Request(scope)


# ── Test 1: captain_id validation ─────────────────────────────────────────────
# The guard fires BEFORE any DB call, so only DB is mocked (pool not reached).

async def test_submit_roster_validates_captain():
    """
    submit_roster() with captain_id NOT in player_ids must raise HTTP 400
    before touching the database.
    """
    body = RosterSubmitBody(
        day=1,
        player_ids=[1, 2, 3, 4, 5],
        captain_id=99,      # ← not in player_ids
        total_pts=0.0,
    )

    with pytest.raises(HTTPException) as exc_info:
        await submit_roster(
            _fake_request(),
            body,
            session={"nickname": "testuser", "role": "player"},
        )

    assert exc_info.value.status_code == 400
    assert "captain" in exc_info.value.detail.lower()


# ── Test 2: admin scores upsert ───────────────────────────────────────────────

async def test_admin_scores_upsert():
    """
    update_scores() should call pool.execute exactly once with the correct
    args and return {"ok": True}.
    """
    mock_pool = MagicMock()
    mock_pool.execute = AsyncMock(return_value="INSERT 1")

    with patch("routers.leaderboard.get_pool", AsyncMock(return_value=mock_pool)), \
         patch("services.redis_cache.cache_del", AsyncMock()):

        body   = AdminScoreUpdate(user_id="shibala", day=1, total_pts=42.5)
        result = await update_scores(
            _fake_request(),
            body,
            _={"nickname": "admin", "role": "admin"},
        )

    assert result == {"ok": True}
    mock_pool.execute.assert_awaited_once()

    # execute(sql, user_id, day, total_pts) — verify positional args
    positional = mock_pool.execute.call_args[0]
    sql: str   = positional[0]
    assert "INSERT INTO rosters" in sql
    assert "ON CONFLICT" in sql
    assert positional[1] == "shibala"   # user_id
    assert positional[2] == 1           # day
    assert positional[3] == 42.5        # total_pts


# ── Test 3: recalculate skips zeroed days ─────────────────────────────────────

async def test_recalculate_skips_zeroed_days():
    """
    When MAX(fantasy_pts_dayN) = 0 for all days (pre-tournament),
    recalculate_all_rosters() must skip ALL days and never call execute().
    This ensures manually-set scores are not overwritten with zeros.
    """
    mock_pool = MagicMock()
    mock_pool.fetchval = AsyncMock(return_value=0)   # 0 pts on every fetchval
    mock_pool.execute  = AsyncMock()

    with patch("routers.leaderboard.get_pool", AsyncMock(return_value=mock_pool)), \
         patch("services.redis_cache.cache_del", AsyncMock()):

        result = await recalculate_all_rosters(
            _fake_request(),
            _={"nickname": "admin", "role": "admin"},
        )

    assert result["ok"] is True
    assert 1 in result["skipped_days"]
    assert 2 in result["skipped_days"]
    assert result["updated_days"] == []

    # No execute() calls — no rows should be rewritten
    mock_pool.execute.assert_not_awaited()
