/**
 * Система очков за предсказания:
 * - Угаданный выход из группы (место 1 или 2): +2 очка за каждого
 * - Угаданный победитель 1/4 финала: +3 очка за матч
 * - Угаданный победитель 1/2 финала: +5 очков за матч
 * - Угаданный победитель финала: +10 очков
 */

export const PREDICTION_SCORES = {
  group:  2,   // per correct qualifier
  qf:     3,   // per correct QF winner
  sf:     5,   // per correct SF winner
  final: 10,   // correct champion
}

export interface PredictionResults {
  // Actual results — set by admin in AdminPage
  // teamId → actual final group placement
  actualGroupPlacements: Record<number, number>
  // matchId → actual winning teamId
  actualBracketResults: Record<string, number>
}

export interface PredictionScore {
  groupPoints:   number
  bracketPoints: number
  totalPoints:   number
  // breakdown
  correctGroups:   number
  correctQF:       number
  correctSF:       number
  correctFinal:    boolean
}

export function calcPredictionScore(
  userGroupPlacements: Record<number, number>,
  userBracketPicks:    Record<string, number>,
  actual:              PredictionResults
): PredictionScore {
  let groupPoints   = 0
  let bracketPoints = 0
  let correctGroups = 0
  let correctQF     = 0
  let correctSF     = 0
  let correctFinal  = false

  // Group stage — each correctly predicted qualifier (place 1 or 2) = +2
  for (const [teamIdStr, predictedPlace] of Object.entries(userGroupPlacements)) {
    const teamId      = parseInt(teamIdStr)
    const actualPlace = actual.actualGroupPlacements[teamId]
    // Only qualifiers count (place 1 or 2)
    if (predictedPlace <= 2 && actualPlace <= 2) {
      groupPoints += PREDICTION_SCORES.group
      correctGroups++
    }
  }

  // Bracket picks
  const QF_MATCHES = ['qf1', 'qf2', 'qf3', 'qf4']
  const SF_MATCHES = ['sf1', 'sf2']
  const GF_MATCH   = 'gf1'

  for (const matchId of QF_MATCHES) {
    if (
      userBracketPicks[matchId] &&
      actual.actualBracketResults[matchId] &&
      userBracketPicks[matchId] === actual.actualBracketResults[matchId]
    ) {
      bracketPoints += PREDICTION_SCORES.qf
      correctQF++
    }
  }

  for (const matchId of SF_MATCHES) {
    if (
      userBracketPicks[matchId] &&
      actual.actualBracketResults[matchId] &&
      userBracketPicks[matchId] === actual.actualBracketResults[matchId]
    ) {
      bracketPoints += PREDICTION_SCORES.sf
      correctSF++
    }
  }

  if (
    userBracketPicks[GF_MATCH] &&
    actual.actualBracketResults[GF_MATCH] &&
    userBracketPicks[GF_MATCH] === actual.actualBracketResults[GF_MATCH]
  ) {
    bracketPoints += PREDICTION_SCORES.final
    correctFinal = true
  }

  return {
    groupPoints,
    bracketPoints,
    totalPoints:   groupPoints + bracketPoints,
    correctGroups,
    correctQF,
    correctSF,
    correctFinal,
  }
}