import type { Team } from '../../types/prediction'

export interface BracketMatch {
  id: string
  teamA: Team | null
  teamB: Team | null
}

export interface BracketRound {
  title: string
  matches: BracketMatch[]
}

// FIX: qualified is optional — if not passed, all slots are TBD
export const generateBracket = (
  qualified: Record<string, Team | null> = {}
): BracketRound[] => [
  {
    title: 'Quarterfinals',
    matches: [
      { id: 'qf1', teamA: qualified.A1 ?? null, teamB: qualified.D2 ?? null },
      { id: 'qf2', teamA: qualified.B1 ?? null, teamB: qualified.C2 ?? null },
      { id: 'qf3', teamA: qualified.C1 ?? null, teamB: qualified.B2 ?? null },
      { id: 'qf4', teamA: qualified.D1 ?? null, teamB: qualified.A2 ?? null },
    ],
  },
  {
    title: 'Semifinals',
    matches: [
      { id: 'sf1', teamA: null, teamB: null },
      { id: 'sf2', teamA: null, teamB: null },
    ],
  },
  {
    title: 'Grand Final',
    matches: [
      { id: 'gf1', teamA: null, teamB: null },
    ],
  },
]