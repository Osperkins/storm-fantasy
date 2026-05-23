// Frontend/src/services/leaderboard/leaderboardApi.ts
//
// HTTP helpers for leaderboard-related endpoints.

export interface UserRosterPlayer {
  id:         number
  nickname:   string
  is_captain: boolean
}

export interface UserRosterDay {
  day:              number
  players:          UserRosterPlayer[]
  captain_nickname: string | null
  total_pts:        number
}

/**
 * Fetch the Day-1 and Day-2 rosters for any leaderboard user.
 * Returns an empty array when the user has no submitted rosters.
 */
export async function getUserRoster(userId: string): Promise<UserRosterDay[]> {
  const res = await fetch(
    `/api/leaderboard/user-roster/${encodeURIComponent(userId)}`,
    { credentials: 'include' },
  )
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json() as Promise<UserRosterDay[]>
}
