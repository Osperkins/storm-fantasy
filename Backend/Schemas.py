from pydantic import BaseModel, Field
from typing import Optional

class PlayerOut(BaseModel):
    id: int
    nickname: str
    team: str
    role: str
    country: str
    mmr: int
    fantasyPoints: float = Field(alias="fantasy_pts_day1")
    avatar: Optional[str]
    twitch: Optional[str]

    model_config = {"populate_by_name": True}

class MatchSyncRequest(BaseModel):
    match_id: int
    day: int = Field(ge=1, le=2)

class MatchSyncResponse(BaseModel):
    match_id: int
    players_updated: int
    duration: int
    radiant_win: bool
    players_not_found: list[str] = []   # STRATZ names with no DB match

class PlayerUpdateRequest(BaseModel):
    nickname:   Optional[str] = None
    steam_name: Optional[str] = None        # Steam display-name alias for match matching
    steam_id:   Optional[int] = Field(default=None, ge=1)  # Steam32 account ID (permanent fallback)

# Used by POST /api/leaderboard/roster (user submitting their roster).
# total_pts is always computed server-side from players.fantasy_pts_day*.
# Pre-tournament (no match data yet) rosters are saved with 0 pts and
# recalculated automatically once STRATZ sync runs.
class RosterSubmitBody(BaseModel):
    day: int = Field(ge=1, le=2)
    player_ids: list[int] = Field(min_length=5, max_length=5)
    captain_id: Optional[int] = None

# Used by POST /api/leaderboard/admin/scores (admin updating points after a day).
class AdminScoreUpdate(BaseModel):
    user_id: str
    day: int = Field(ge=1, le=2)
    total_pts: float = Field(ge=0)

# ── Password-based auth ───────────────────────────────────────────

class NicknameCheckRequest(BaseModel):
    nickname: str = Field(min_length=2, max_length=50)

class NicknameCheckResponse(BaseModel):
    exists: bool
    has_password: bool
    display_nickname: Optional[str] = None

class AuthRegisterRequest(BaseModel):
    nickname: str = Field(min_length=2, max_length=50)
    password: str = Field(min_length=8)
    reg_code: Optional[str] = Field(default=None, max_length=128)

class AuthLoginRequest(BaseModel):
    nickname: str
    password: str

class PasswordResetRequest(BaseModel):
    nickname:     str = Field(min_length=2, max_length=50)
    new_password: str = Field(min_length=8)
    token:        str

class AuthResponse(BaseModel):
    nickname: str
    role: str


# ── Admin request bodies ──────────────────────────────────────────

class AdminSetPasswordRequest(BaseModel):
    nickname:     str = Field(min_length=2, max_length=50)
    new_password: str = Field(min_length=8, max_length=128)

class AdminDeleteUserRequest(BaseModel):
    nickname: str = Field(min_length=2, max_length=50)

class AdminDeleteRosterRequest(BaseModel):
    user_id: str = Field(min_length=1, max_length=100)

class AdminSetRoleRequest(BaseModel):
    nickname: str = Field(min_length=2, max_length=50)
    role: str     = Field(pattern=r'^(admin|player)$')