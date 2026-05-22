import type { Player, PlayerRole } from '../types/player'

// Hardcoded fallback — works even if .env is not read by Vite
const SHEET_ID    = import.meta.env.VITE_SHEET_ID || '1pp6a3a0Ka6xYgUZQRjAuapbpPTgztExwviMB9U-X4q4'
const PLAYERS_URL = `https://opensheet.elk.sh/${SHEET_ID}/FantasyPlayers`
const POINTS_URL  = `https://opensheet.elk.sh/${SHEET_ID}/FantasyPoints`

const VALID_ROLES: PlayerRole[] = ['Carry', 'Mid', 'Offlane', 'Support']

function stableId(str: string): number {
  let hash = 5381
  for (let i = 0; i < str.length; i++) hash = (hash * 33) ^ str.charCodeAt(i)
  return Math.abs(hash >>> 0)
}

function parseRole(raw?: string): PlayerRole {
  if (!raw) return 'Support'
  const r = raw.trim().charAt(0).toUpperCase() + raw.trim().slice(1).toLowerCase()
  return VALID_ROLES.includes(r as PlayerRole) ? (r as PlayerRole) : 'Support'
}

async function fetchPoints(day: 1 | 2): Promise<Record<string, number>> {
  try {
    const res = await fetch(POINTS_URL)
    if (!res.ok) return {}
    const rows: Record<string, string>[] = await res.json()
    const result: Record<string, number> = {}
    for (const row of rows) {
      const nick = row['Nickname']?.trim()
      if (nick) result[nick] = parseFloat(row[`Day${day}`] ?? '0') || 0
    }
    return result
  } catch {
    return {}
  }
}

export async function fetchPlayers(day: 1 | 2 = 1): Promise<Player[]> {
  // FIX #7: Promise.allSettled so a failed FantasyPoints sheet never prevents
  // the player list from loading — we just show 0 pts as a graceful fallback.
  const [playersResult, pointsResult] = await Promise.allSettled([
    fetch(PLAYERS_URL),
    fetchPoints(day),
  ])

  if (playersResult.status === 'rejected')
    throw new Error(`Failed to load players: ${String(playersResult.reason)}`)

  const playersRes = playersResult.value
  const points     = pointsResult.status === 'fulfilled' ? pointsResult.value : {}

  if (!playersRes.ok) throw new Error(`Failed to load players: HTTP ${playersRes.status}`)

  const data: unknown = await playersRes.json()
  if (!Array.isArray(data)) throw new Error('Unexpected response from Google Sheets')

  return (data as Record<string, unknown>[])
    .filter((row) =>
      typeof row['Nickname'] === 'string' &&
      (row['Nickname'] as string).trim().length > 0
    )
    .map((row): Player => {
      const nickname = String(row['Nickname']).trim()
      const team     = row['Team'] ? String(row['Team']).trim() : 'Free Agent'
      const pts      = points[nickname] ?? 0

      return {
        id:            stableId(`${nickname}:${team}`),
        nickname,
        team,
        role:          parseRole(row['Position'] as string | undefined),
        country:       row['Country'] ? String(row['Country']).trim() : 'Unknown',
        mmr:           Number(row['MMR']) || 0,
        fantasyPoints: pts,
        avatar:        `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(nickname)}`,
        twitch:        '',
      }
    })
}