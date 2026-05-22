import { generateGroups } from './generateGroups'

export function getQualifiedTeams(
  groupPlacements: Record<number, number>
) {
  const groups = generateGroups()

  const qualified = {
    A1: null,
    A2: null,
    B1: null,
    B2: null,
    C1: null,
    C2: null,
    D1: null,
    D2: null,
  } as Record<string, any>

  groups.forEach((group, index) => {
    const groupLetter = ['A', 'B', 'C', 'D'][index]

    group.standings.forEach((standing) => {
      const place = groupPlacements[standing.team.id]

      if (place === 1) {
        qualified[`${groupLetter}1`] = standing.team
      }

      if (place === 2) {
        qualified[`${groupLetter}2`] = standing.team
      }
    })
  })

  return qualified
}