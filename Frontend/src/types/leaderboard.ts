import type { Player } from './player'

export interface FantasyEntry {
  id: string

  username: string

  roster: Player[]

  captainId: number

  totalPoints: number

  rank: number

  day: 1 | 2
}