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

class RosterSubmitRequest(BaseModel):
    user_id: str
    day: int = Field(ge=1, le=2)
    player_ids: list[int] = Field(min_length=5, max_length=5)
    captain_id: int

# Used by POST /api/leaderboard/roster (user submitting their roster).
# total_pts is optional: server always recalculates from players.fantasy_pts_day*.
# If the DB has no match data yet (pre-tournament), the client-computed value is
# used as a fallback so rosters aren't stuck at 0 during testing.
class RosterSubmitBody(BaseModel):
    day: int = Field(ge=1, le=2)
    player_ids: list[int] = Field(min_length=5, max_length=5)
    captain_id: Optional[int] = None
    total_pts: Optional[float] = None  # client hint; ignored when server can compute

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
    reg_code: Optional[str] = None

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

class LeaderboardEntry(BaseModel):
    id: str
    rank: int
    twitchLogin: str
    twitchAvatar: str
    day1Points: float
    day2Points: float
    totalPoints: float
    captainNickname: Optional[str]