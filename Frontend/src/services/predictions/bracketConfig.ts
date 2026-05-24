/**
 * Топология турнирной сетки — единственный источник правды.
 *
 * Все компоненты и стор импортируют отсюда; нигде больше match ID,
 * соответствия групп→ЧФ и цепочки ЧФ→ПФ→ГФ не прописаны руками.
 */

import type { Team } from '../../types/prediction'

// ── Types ──────────────────────────────────────────────────────────────────────

export type GroupLetter = 'A' | 'B' | 'C' | 'D'
export type GroupPos    = `${GroupLetter}${'1' | '2'}`  // A1, A2, B1, …, D2
export type QFKey       = 'qf1' | 'qf2' | 'qf3' | 'qf4'
export type SFKey       = 'sf1' | 'sf2'
export type BracketKey  = QFKey | SFKey | 'gf1'

/** Mapping: позиция в группе → объект команды (или null если не выбрана) */
export type QualifiedMap = Partial<Record<GroupPos, Team | null>>

// ── Конфигурация ────────────────────────────────────────────────────────────────

/** Какие позиции из групп встречаются в каждом ЧФ */
export const QF_CONFIG: Record<QFKey, { posA: GroupPos; posB: GroupPos; label: string }> = {
  qf1: { posA: 'A1', posB: 'D2', label: 'ЧФ 1 · 1A vs 2D' },
  qf2: { posA: 'B1', posB: 'C2', label: 'ЧФ 2 · 1B vs 2C' },
  qf3: { posA: 'C1', posB: 'B2', label: 'ЧФ 3 · 1C vs 2B' },
  qf4: { posA: 'D1', posB: 'A2', label: 'ЧФ 4 · 1D vs 2A' },
}

/** Какие ЧФ-победители встречаются в каждом ПФ */
export const SF_CONFIG: Record<SFKey, { qfA: QFKey; qfB: QFKey; label: string }> = {
  sf1: { qfA: 'qf1', qfB: 'qf2', label: 'ПФ 1' },
  sf2: { qfA: 'qf3', qfB: 'qf4', label: 'ПФ 2' },
}

/** Финал: победители полуфиналов */
export const GF_CONFIG = { sfA: 'sf1' as SFKey, sfB: 'sf2' as SFKey, label: 'Финал' } as const

/** Упорядоченные ключи для итерации в нужном порядке */
export const QF_KEYS: QFKey[]      = ['qf1', 'qf2', 'qf3', 'qf4']
export const SF_KEYS: SFKey[]      = ['sf1', 'sf2']
export const ALL_BRACKET_KEYS      = new Set<string>(['qf1','qf2','qf3','qf4','sf1','sf2','gf1'])

// ── Производные данные ─────────────────────────────────────────────────────────

/** Возвращает id команды, стоящей на позиции pos в qualified-карте */
function qualTeamId(qualified: QualifiedMap, pos: GroupPos): number | undefined {
  return qualified[pos]?.id
}

/** Возвращает пару id команд для заданного ЧФ */
export function qfTeamIds(
  qualified: QualifiedMap,
  key: QFKey,
): { idA: number | undefined; idB: number | undefined } {
  const { posA, posB } = QF_CONFIG[key]
  return { idA: qualTeamId(qualified, posA), idB: qualTeamId(qualified, posB) }
}

// ── Валидация picks ────────────────────────────────────────────────────────────
//
// Вызывается после КАЖДОГО изменения (группового или bracket), чтобы
// удалить пики, ставшие несовместимыми с текущим состоянием.
// Возвращает очищенную КОПИЮ — исходный объект не мутируется.
//
// Инварианты (проверяются по порядку, чтобы каждый следующий слой
// мог опираться на уже проверенный предыдущий):
//   ЧФ-пик  ∈ {teamA, teamB} текущего матча (из qualified)
//   ПФ-пик  ∈ {победитель ЧФ-A, победитель ЧФ-B}
//   ГФ-пик  ∈ {победитель ПФ1, победитель ПФ2}

export function validateBracketPicks(
  picks:     Record<string, number>,
  qualified: QualifiedMap,
): Record<string, number> {
  const p = { ...picks }

  // 1. ЧФ
  for (const key of QF_KEYS) {
    const pick = p[key]
    if (!pick) continue
    const { idA, idB } = qfTeamIds(qualified, key)
    if (pick !== idA && pick !== idB) delete p[key]
  }

  // 2. ПФ
  for (const key of SF_KEYS) {
    const pick = p[key]
    if (!pick) continue
    const { qfA, qfB } = SF_CONFIG[key]
    if (pick !== p[qfA] && pick !== p[qfB]) delete p[key]
  }

  // 3. ГФ
  if (p['gf1'] && p['gf1'] !== p['sf1'] && p['gf1'] !== p['sf2']) delete p['gf1']

  return p
}
