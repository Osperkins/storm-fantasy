// Unified roster service — single source of truth for roster logic
import type { Player } from '../../types/player'
import { validateAddPlayer, calculateFantasyPoints, calculateTotalMMR } from './engine'

export interface RosterState {
  roster: Player[]
  captainId: number | null
  totalMMR: number
  totalPoints: number
}

export const EMPTY_ROSTER: RosterState = {
  roster: [],
  captainId: null,
  totalMMR: 0,
  totalPoints: 0,
}

export function rosterAdd(state: RosterState, player: Player): { next: RosterState; error?: string } {
  const validation = validateAddPlayer(state.roster, player)
  if (!validation.valid) {
    return { next: state, error: validation.message }
  }

  const roster = [...state.roster, player]
  return {
    next: {
      ...state,
      roster,
      totalMMR: calculateTotalMMR(roster),
      totalPoints: calculateFantasyPoints(roster, state.captainId),
    },
  }
}

export function rosterRemove(state: RosterState, playerId: number): RosterState {
  const roster = state.roster.filter((p) => p.id !== playerId)
  const captainId = state.captainId === playerId ? null : state.captainId
  return {
    ...state,
    roster,
    captainId,
    totalMMR: calculateTotalMMR(roster),
    totalPoints: calculateFantasyPoints(roster, captainId),
  }
}

export function rosterSetCaptain(state: RosterState, playerId: number): RosterState {
  return {
    ...state,
    captainId: playerId,
    totalPoints: calculateFantasyPoints(state.roster, playerId),
  }
}

export function rosterClear(): RosterState {
  return { ...EMPTY_ROSTER }
}

export function isCaptain(state: RosterState, playerId: number): boolean {
  return state.captainId === playerId
}

export function isInRoster(state: RosterState, playerId: number): boolean {
  return state.roster.some((p) => p.id === playerId)
}