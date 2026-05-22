export type PlayerRole = 'Carry' | 'Mid' | 'Offlane' | 'Support'

export interface FantasyStats {
  kills: number
  deaths: number
  assists: number
  lastHits: number
  denies: number
  gpm: number
  xpm: number
  heroDamage: number
  towerDamage: number
  healing: number
  matchesPlayed: number
}

export interface Player {
  id: number
  nickname: string
  team: string
  role: PlayerRole
  country: string
  mmr: number
  fantasyPoints: number
  avatar: string
  twitch?: string
  stats?: FantasyStats
}