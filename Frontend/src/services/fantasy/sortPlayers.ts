import type { Player }
from '../../types/player'

export type SortType =
  | 'highest-mmr'
  | 'lowest-mmr'
  | 'highest-points'
  | 'lowest-points'
  | 'nickname'
  | 'country'

export function sortPlayers(
  players: Player[],
  sort: SortType
) {
  switch (sort) {
    case 'highest-mmr':
      return [...players].sort(
        (a, b) => b.mmr - a.mmr
      )

    case 'lowest-mmr':
      return [...players].sort(
        (a, b) => a.mmr - b.mmr
      )

    case 'highest-points':
      return [...players].sort(
        (a, b) => (b.fantasyPoints ?? 0) - (a.fantasyPoints ?? 0)
      )

    case 'lowest-points':
      return [...players].sort(
        (a, b) => (a.fantasyPoints ?? 0) - (b.fantasyPoints ?? 0)
      )

    case 'nickname':
      return [...players].sort(
        (a, b) =>
          a.nickname.localeCompare(
            b.nickname
          )
      )

    case 'country':
      return [...players].sort(
        (a, b) =>
          a.country.localeCompare(
            b.country
          )
      )

    default:
      return players
  }
}