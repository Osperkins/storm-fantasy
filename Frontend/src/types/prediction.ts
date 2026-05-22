export interface Team {
  id: number
  name: string
  logo: string
}

export interface GroupStanding {
  team: Team
  wins: number
  losses: number
  /** predicted placement within the group (1-4) */
  predictedPlace: number | null
}

export interface Group {
  name: string
  standings: GroupStanding[]
}

export interface BracketSlot {
  id: string
  teamId: number | null
}

export interface BracketMatch {
  id: string
  slotA: BracketSlot
  slotB: BracketSlot
  winnerId: number | null
}

export interface BracketRound {
  title: string
  matches: BracketMatch[]
}

/** Full prediction state persisted per user */
export interface PredictionState {
  /** teamId → predicted group placement (1 = 1st, 2 = 2nd …) */
  groupPlacements: Record<number, number>
  /** matchId → winning teamId */
  bracketPicks: Record<string, number>
}