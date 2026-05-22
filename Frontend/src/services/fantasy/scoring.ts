import type { Player } from '../../types/player'

export const calculateFantasyPoints = (
  player: Player,
  isCaptain: boolean
) => {
  let points = player.fantasyPoints

  if (isCaptain) {
    points *= 2
  }

  return points
}