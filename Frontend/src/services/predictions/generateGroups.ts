import type { Group } from '../../types/prediction'
import { teams } from '../../data/teams'

export const generateGroups = (): Group[] => [
  {
    name: 'Group A',
    standings: teams.slice(0, 4).map((team) => ({
      team,
      wins: 0,
      losses: 0,
      predictedPlace: null,
    })),
  },
  {
    name: 'Group B',
    standings: teams.slice(4, 8).map((team) => ({
      team,
      wins: 0,
      losses: 0,
      predictedPlace: null,
    })),
  },
  {
    name: 'Group C',
    standings: teams.slice(8, 12).map((team) => ({
      team,
      wins: 0,
      losses: 0,
      predictedPlace: null,
    })),
  },
  {
    name: 'Group D',
    standings: teams.slice(12, 16).map((team) => ({
      team,
      wins: 0,
      losses: 0,
      predictedPlace: null,
    })),
  },
]