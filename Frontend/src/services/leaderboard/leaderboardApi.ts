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

// ── Roster Breakdown ──────────────────────────────────────────────────────────

export interface MatchBreakdown {
  match_id:     number
  base_pts:     number
  adjusted_pts: number
  event_met:    boolean | null
  event_source: 'manual' | 'ai' | 'lambda' | null
}

export interface PlayerBreakdown {
  player_id:        number
  player_nickname:  string
  is_captain:       boolean
  event: {
    type: string   // 'buff' | 'debuff' | 'neutral'
    pct:  number
    desc: string
    icon: string
  } | null
  matches:  MatchBreakdown[]
  subtotal: number           // sum of adjusted_pts, ×2 if captain
}

export interface RosterBreakdown {
  day:     number
  total:   number
  players: PlayerBreakdown[]
}

/**
 * Fetch a per-match, per-player breakdown for one day of a user's roster.
 * Returns null-equivalent shape when the user has no roster for that day.
 */
export async function getRosterBreakdown(
  userId: string,
  day: 1 | 2,
): Promise<RosterBreakdown> {
  const res = await fetch(
    `/api/leaderboard/roster-breakdown/${encodeURIComponent(userId)}/${day}`,
    { credentials: 'include' },
  )
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json() as Promise<RosterBreakdown>
}
