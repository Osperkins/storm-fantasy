import type { Player } from '../../types/player'

export const ROLE_LIMITS: Record<string, number> = {
  Carry: 1,
  Mid: 1,
  Offlane: 1,
  Support: 2,
}

export const MAX_TEAM_SIZE = 5
export const MAX_TEAM_MMR = 30000

export const validateAddPlayer = (
  roster: Player[],
  player: Player
): { valid: boolean; message?: string } => {
  if (roster.some((p) => p.id === player.id)) {
    return { valid: false, message: 'Player already in roster' }
  }
  if (roster.length >= MAX_TEAM_SIZE) {
    return { valid: false, message: 'Roster is full (5/5)' }
  }
  const roleCount = roster.filter((p) => p.role === player.role).length
  if (roleCount >= (ROLE_LIMITS[player.role] ?? 0)) {
    return { valid: false, message: `${player.role} slot is full` }
  }
  const currentMMR = calculateTotalMMR(roster)
  if (currentMMR + player.mmr > MAX_TEAM_MMR) {
    return {
      valid: false,
      message: `MMR cap exceeded (${currentMMR + player.mmr} > 30,000)`,
    }
  }
  return { valid: true }
}

export const calculateTotalMMR = (roster: Player[]): number =>
  roster.reduce((acc, p) => acc + p.mmr, 0)

// Captain gets 2× their personal fantasy points
export const calculateFantasyPoints = (
  roster: Player[],
  captainId: number | null
): number =>
  roster.reduce((acc, player) => {
    const pts = player.fantasyPoints ?? 0
    return acc + (captainId === player.id ? pts * 2 : pts)
  }, 0)

export const isTournamentLocked = (startDate: string): boolean =>
  new Date() >= new Date(startDate)