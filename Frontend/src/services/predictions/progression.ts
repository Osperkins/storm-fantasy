// Fixed: was progresiion.ts (typo) — now progression.ts
export type Stage = 'group' | 'quarterfinal' | 'semifinal' | 'final'

export function getNextStage(stage: Stage): Stage | null {
  const order: Stage[] = ['group', 'quarterfinal', 'semifinal', 'final']
  const idx = order.indexOf(stage)
  return idx < order.length - 1 ? order[idx + 1] : null
}

export function stageLabel(stage: Stage): string {
  return {
    group:        'Group Stage',
    quarterfinal: 'Quarterfinals',
    semifinal:    'Semifinals',
    final:        'Grand Final',
  }[stage]
}