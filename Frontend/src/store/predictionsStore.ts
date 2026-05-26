import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import toast from 'react-hot-toast'

import { calcPredictionScore } from '../services/predictions/predictionScoring'
import type { PredictionResults, PredictionScore } from '../services/predictions/predictionScoring'

import { getQualifiedTeams } from '../services/predictions/getQualifiedTeams'
import { generateGroups }    from '../services/predictions/generateGroups'
import {
  ALL_BRACKET_KEYS,
  validateBracketPicks,
} from '../services/predictions/bracketConfig'
import type { QualifiedMap } from '../services/predictions/bracketConfig'

// ── Предвычисление групп (статично на всё время жизни приложения) ──────────────
//
// Нужно для swap-логики: зная teamId, сразу находим всех тиммейтов по группе.
// generateGroups() — чистая функция от статичных teams → вызываем один раз.

const _groups = generateGroups()

/** teamId → [id других команд в той же группе] */
const _groupmates = new Map<number, number[]>()
_groups.forEach((group) => {
  const ids = group.standings.map((s) => s.team.id)
  ids.forEach((id) => _groupmates.set(id, ids.filter((x) => x !== id)))
})

// ── Типы ──────────────────────────────────────────────────────────────────────

interface UserPredictions {
  /** teamId → место (только 1 или 2; ключ отсутствует если не выбрано) */
  groupPlacements: Record<number, number>
  /** matchId → teamId; только ключи из ALL_BRACKET_KEYS */
  bracketPicks:    Record<string, number>
}

const EMPTY_PREDS: UserPredictions  = { groupPlacements: {}, bracketPicks: {} }
const EMPTY_ACTUAL: PredictionResults = { actualGroupPlacements: {}, actualBracketResults: {} }

function getU(byUser: Record<string, UserPredictions>, userId: string): UserPredictions {
  return byUser[userId] ?? EMPTY_PREDS
}

// ── Флаг ожидающего сохранения ─────────────────────────────────────────────────
//
// Устанавливается в true при любом изменении пика (до дебаунсированного сейва).
// Сбрасывается после завершения saveToBackend (успех или ошибка).
//
// Используется в loadFromBackend: если _pendingSave = true, не перезаписываем
// локальное состояние данными бэкенда — у пользователя есть несохранённые
// изменения, актуальнее того что знает сервер.

let _saveTimer: ReturnType<typeof setTimeout> | null = null
let _pendingSave = false

function _scheduleSave(get: () => PredictionsStore, delay = 400) {
  _pendingSave = true
  if (_saveTimer) clearTimeout(_saveTimer)
  _saveTimer = setTimeout(async () => {
    const { currentUserId, saveToBackend } = get()
    if (currentUserId !== 'anonymous') {
      const ok = await saveToBackend()
      if (!ok) {
        // Auto-retry once after 4 s (silent — user sees badge, not toast)
        _saveTimer = setTimeout(async () => {
          const { saveToBackend: retry } = get()
          await retry()
          _pendingSave = false
        }, 4000)
        return
      }
    }
    _pendingSave = false
  }, delay)
}

// ── Хелпер: получить qualified-карту из groupPlacements ───────────────────────

function getQualified(groupPlacements: Record<number, number>): QualifiedMap {
  return getQualifiedTeams(groupPlacements) as QualifiedMap
}

// ── Интерфейс стора ──────────────────────────────────────────────────────────

interface PredictionsStore {
  byUser:        Record<string, UserPredictions>
  currentUserId: string
  actualResults: PredictionResults
  /** Время последнего успешного сохранения на сервер (ms). 0 = ещё не сохранялось. */
  lastSavedAt:   number
  /** true пока есть локальные изменения, которые ещё не подтверждены сервером */
  savePending:   boolean

  setCurrentUser:       (userId: string) => void
  /**
   * Выбрать место (1 или 2) для команды в группе.
   * - Повторный клик на ту же команду+место → снимает пик (toggle-off).
   * - Если в группе уже есть команда на этом месте → она вытесняется (swap).
   * - place = 0 → явный деселект (обратная совместимость).
   * - Каскадно сбрасывает bracket-пики, ставшие невалидными.
   */
  setGroupPlacement:    (teamId: number, place: number) => void
  /**
   * Выбрать победителя матча bracket.
   * - Повторный клик на ту же команду → снимает пик (toggle-off).
   * - Каскадно сбрасывает downstream пики, ставшие невалидными.
   */
  setBracketPick:       (matchId: string, teamId: number) => void
  resetPredictions:     () => void
  setActualResults:     (r: PredictionResults) => void
  getScore:             () => PredictionScore
  migrateFromAnonymous: (userId: string) => void
  saveToBackend:        () => Promise<boolean>
  loadFromBackend:      () => Promise<void>
  /** Fetch actual tournament results from backend and update store (for profile scoring). */
  loadActualResults:    () => Promise<void>
}

// ── Стор ──────────────────────────────────────────────────────────────────────

export const usePredictionsStore = create<PredictionsStore>()(
  persist(
    (set, get) => ({
      byUser:        {},
      currentUserId: 'anonymous',
      actualResults: EMPTY_ACTUAL,
      lastSavedAt:   0,
      savePending:   false,

      setCurrentUser: (userId) => set({ currentUserId: userId }),

      // ── setGroupPlacement ──────────────────────────────────────────────────
      setGroupPlacement: (teamId, place) => {
        const { byUser, currentUserId } = get()
        const u = getU(byUser, currentUserId)

        let newGroup = { ...u.groupPlacements }

        if (place === 0 || newGroup[teamId] === place) {
          // Деселект: place=0 (явный) или toggle-off (повторный клик)
          delete newGroup[teamId]
        } else {
          // Swap: если в этой же группе уже занято это место — вытесняем
          const mates = _groupmates.get(teamId) ?? []
          const conflict = mates.find((id) => newGroup[id] === place)
          if (conflict !== undefined) delete newGroup[conflict]
          newGroup[teamId] = place
        }

        // Каскад: пересчитываем qualified и валидируем bracket
        const hadGf1 = !!u.bracketPicks['gf1']
        const newBracket = validateBracketPicks(u.bracketPicks, getQualified(newGroup))
        const lostGf1 = hadGf1 && !newBracket['gf1']

        set({
          savePending: true,
          byUser: {
            ...byUser,
            [currentUserId]: { groupPlacements: newGroup, bracketPicks: newBracket },
          },
        })
        _scheduleSave(get)

        if (lostGf1) {
          toast('⚠️ Пик на чемпиона сброшен — выбранная команда больше не попадает в финал. Заполни сетку заново.', {
            duration: 6000,
            style: { background: '#2a1f00', border: '1px solid rgba(234,179,8,0.3)', color: '#fde68a' },
          })
        }
      },

      // ── setBracketPick ─────────────────────────────────────────────────────
      setBracketPick: (matchId, teamId) => {
        const { byUser, currentUserId } = get()
        const u = getU(byUser, currentUserId)

        let newBracket = { ...u.bracketPicks }

        if (newBracket[matchId] === teamId) {
          // Toggle-off: повторный клик снимает пик
          delete newBracket[matchId]
        } else {
          newBracket[matchId] = teamId
          toast.success('Пик сохранён')
        }

        // Каскад: downstream пики, которые зависели от этого матча
        const hadGf1 = !!newBracket['gf1']   // до каскада
        newBracket = validateBracketPicks(newBracket, getQualified(u.groupPlacements))
        const lostGf1 = hadGf1 && !newBracket['gf1']

        set({
          savePending: true,
          byUser: {
            ...byUser,
            [currentUserId]: { ...u, bracketPicks: newBracket },
          },
        })
        _scheduleSave(get)

        if (lostGf1) {
          toast('⚠️ Пик на чемпиона сброшен — выбери победителя финала заново.', {
            duration: 5000,
            style: { background: '#2a1f00', border: '1px solid rgba(234,179,8,0.3)', color: '#fde68a' },
          })
        }
      },

      resetPredictions: () => {
        const { byUser, currentUserId } = get()
        set({ byUser: { ...byUser, [currentUserId]: EMPTY_PREDS } })
        toast.success('Предсказания сброшены')
        _scheduleSave(get, 0)
      },

      setActualResults: (r) => set({ actualResults: r }),

      getScore: (): PredictionScore => {
        const { byUser, currentUserId, actualResults } = get()
        const u = getU(byUser, currentUserId)
        return calcPredictionScore(u.groupPlacements, u.bracketPicks, actualResults)
      },

      migrateFromAnonymous: (userId) => {
        set((state) => {
          const anonData = state.byUser['anonymous']
          const userData = state.byUser[userId]
          if (!anonData) return {}

          const anonHasPicks =
            Object.keys(anonData.groupPlacements).length > 0 ||
            Object.keys(anonData.bracketPicks).length > 0
          const userHasPicks =
            userData &&
            (Object.keys(userData.groupPlacements).length > 0 ||
             Object.keys(userData.bracketPicks).length > 0)

          if (!anonHasPicks || userHasPicks) return {}

          return {
            byUser: {
              ...state.byUser,
              [userId]:  anonData,
              anonymous: EMPTY_PREDS,
            },
          }
        })
      },

      saveToBackend: async () => {
        const { byUser, currentUserId } = get()
        if (currentUserId === 'anonymous') return false
        const u = getU(byUser, currentUserId)
        try {
          const res = await fetch('/api/predictions', {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              group_placements: u.groupPlacements,
              bracket_picks:    u.bracketPicks,
            }),
          })
          if (!res.ok) {
            console.error(`[predictions] save failed: HTTP ${res.status}`)
            set({ savePending: true })
            return false
          }
          set({ lastSavedAt: Date.now(), savePending: false })
          return true
        } catch (e) {
          console.error('[predictions] save network error:', e)
          set({ savePending: true })
          return false
        }
      },

      loadFromBackend: async () => {
        const { currentUserId } = get()
        if (currentUserId === 'anonymous') return
        if (_pendingSave) return   // есть несохранённые локальные изменения

        try {
          const res = await fetch('/api/predictions/my', { credentials: 'include' })
          if (!res.ok) return

          const data = await res.json() as {
            group_placements: Record<string, number>
            bracket_picks:    Record<string, number>
          }

          // Санитизация groupPlacements: строковые ключи → числовые, только place 1|2
          const groupPlacements: Record<number, number> = {}
          for (const [k, v] of Object.entries(data.group_placements ?? {})) {
            const id    = Number(k)
            const place = Number(v)
            if (id > 0 && (place === 1 || place === 2)) groupPlacements[id] = place
          }

          // Санитизация bracketPicks: только known match ID с валидным teamId.
          // НЕ вызываем validateBracketPicks здесь — структурная валидация
          // происходит только при активном изменении пика пользователем.
          const bracketPicks: Record<string, number> = {}
          for (const [k, v] of Object.entries(data.bracket_picks ?? {})) {
            const teamId = Number(v)
            if (ALL_BRACKET_KEYS.has(k) && teamId > 0) bracketPicks[k] = teamId
          }

          // ── Защита от перезаписи ────────────────────────────────────────────
          // Если локальное состояние содержит БОЛЬШЕ пиков чем бэкенд — значит
          // либо бэкенд не получил последнее сохранение (рефреш во время дебаунса),
          // либо данные на бэкенде были сброшены.
          // В этом случае LOCAL WINS: оставляем localStorage и пушим его на сервер.
          const existing   = getU(get().byUser, currentUserId)
          const localTotal = Object.keys(existing.bracketPicks).length +
                             Object.keys(existing.groupPlacements).length
          const backendTotal = Object.keys(bracketPicks).length +
                               Object.keys(groupPlacements).length

          if (localTotal > backendTotal) {
            // Локальных пиков больше — сохраняем их на сервер вместо перезаписи
            _scheduleSave(get, 0)
            return
          }

          set((state) => ({
            byUser: {
              ...state.byUser,
              [currentUserId]: { groupPlacements, bracketPicks },
            },
          }))

          // Если бэкенд хранил грязные данные в groupPlacements — пушим очищенную версию обратно.
          const rawG = Object.keys(data.group_placements ?? {}).length
          if (rawG > Object.keys(groupPlacements).length) {
            fetch('/api/predictions', {
              method:  'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({ group_placements: groupPlacements, bracket_picks: bracketPicks }),
            }).catch(() => {})
          }
        } catch {
          // Silent
        }
      },

      loadActualResults: async () => {
        try {
          const res = await fetch('/api/predictions/actual-results')
          if (!res.ok) return
          const data = await res.json() as {
            group_placements: Record<string, number>
            bracket_results:  Record<string, number>
          }
          // Convert string keys → number for group placements (store uses Record<number,number>)
          const actualGroupPlacements: Record<number, number> = {}
          for (const [k, v] of Object.entries(data.group_placements ?? {})) {
            const id = Number(k); const place = Number(v)
            if (id > 0 && place > 0) actualGroupPlacements[id] = place
          }
          get().setActualResults({
            actualGroupPlacements,
            actualBracketResults: data.bracket_results ?? {},
          })
        } catch {
          // Silent — server may not have results yet
        }
      },
    }),
    { name: 'storm-predictions-v4', storage: createJSONStorage(() => localStorage) }
  )
)

// ── Экспортируемые константы и селекторы ──────────────────────────────────────

/** Все допустимые ключи bracket-матчей (переиспользуется в PredictionsPage) */
export { ALL_BRACKET_KEYS as VALID_BRACKET_KEYS }

export const selectGroupPlacements = (s: ReturnType<typeof usePredictionsStore.getState>) =>
  (s.byUser[s.currentUserId] ?? EMPTY_PREDS).groupPlacements

export const selectBracketPicks = (s: ReturnType<typeof usePredictionsStore.getState>) =>
  (s.byUser[s.currentUserId] ?? EMPTY_PREDS).bracketPicks
