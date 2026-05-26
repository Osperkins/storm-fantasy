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

const _groups = generateGroups()

/** teamId → [id других команд в той же группе] */
const _groupmates = new Map<number, number[]>()
_groups.forEach((group) => {
  const ids = group.standings.map((s) => s.team.id)
  ids.forEach((id) => _groupmates.set(id, ids.filter((x) => x !== id)))
})

// ── Типы ──────────────────────────────────────────────────────────────────────

interface UserPredictions {
  groupPlacements: Record<number, number>
  bracketPicks:    Record<string, number>
}

const EMPTY_PREDS: UserPredictions    = { groupPlacements: {}, bracketPicks: {} }
const EMPTY_ACTUAL: PredictionResults = { actualGroupPlacements: {}, actualBracketResults: {} }

function getU(byUser: Record<string, UserPredictions>, userId: string): UserPredictions {
  return byUser[userId] ?? EMPTY_PREDS
}

// ── Labels for bracket matches ─────────────────────────────────────────────────
const MATCH_LABEL: Record<string, string> = {
  qf1: 'ЧФ 1', qf2: 'ЧФ 2', qf3: 'ЧФ 3', qf4: 'ЧФ 4',
  sf1: 'ПФ 1', sf2: 'ПФ 2', gf1: 'Финал',
}

// ── Флаг ожидающего сохранения ─────────────────────────────────────────────────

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
        // Auto-retry once after 4 s
        _saveTimer = setTimeout(async () => {
          const { saveToBackend: retry } = get()
          const retryOk = await retry()
          if (!retryOk) {
            // Both attempts failed — show persistent actionable error
            toast.error(
              'Не удалось сохранить предсказания — нажми «Сохранить прогноз» вручную',
              { id: 'save-failed', duration: 10000 }
            )
          }
          _pendingSave = false
        }, 4000)
        return
      }
    }
    _pendingSave = false
  }, delay)
}

// ── Хелпер: qualified-карта из groupPlacements ────────────────────────────────

function getQualified(groupPlacements: Record<number, number>): QualifiedMap {
  return getQualifiedTeams(groupPlacements) as QualifiedMap
}

// ── Интерфейс стора ──────────────────────────────────────────────────────────

interface PredictionsStore {
  byUser:        Record<string, UserPredictions>
  currentUserId: string
  actualResults: PredictionResults
  lastSavedAt:   number
  savePending:   boolean

  setCurrentUser:       (userId: string) => void
  setGroupPlacement:    (teamId: number, place: number) => void
  setBracketPick:       (matchId: string, teamId: number) => void
  resetPredictions:     () => void
  setActualResults:     (r: PredictionResults) => void
  getScore:             () => PredictionScore
  migrateFromAnonymous: (userId: string) => void
  saveToBackend:        () => Promise<boolean>
  loadFromBackend:      () => Promise<void>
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
          delete newGroup[teamId]
        } else {
          const mates = _groupmates.get(teamId) ?? []
          const conflict = mates.find((id) => newGroup[id] === place)
          if (conflict !== undefined) delete newGroup[conflict]
          newGroup[teamId] = place
        }

        // Группа изменилась — bracketPicks НЕ трогаем.
        // Каскад при смене группы уничтожал gf1 → автосейв → данные в БД терялись.
        // Валидация bracket — только при явном клике пользователя в сетке (setBracketPick).
        set({
          savePending: true,
          byUser: {
            ...byUser,
            [currentUserId]: { groupPlacements: newGroup, bracketPicks: u.bracketPicks },
          },
        })
        _scheduleSave(get)
      },

      // ── setBracketPick ─────────────────────────────────────────────────────
      setBracketPick: (matchId, teamId) => {
        const { byUser, currentUserId } = get()
        const u = getU(byUser, currentUserId)
        const qualified = getQualified(u.groupPlacements)

        // Был ли это toggle-off (повторный клик на ту же команду)?
        const isToggleOff = u.bracketPicks[matchId] === teamId
        let newBracket = { ...u.bracketPicks }

        if (isToggleOff) {
          delete newBracket[matchId]
        } else {
          newBracket[matchId] = teamId
          // Тост — только ПОСЛЕ того как validate не удалит пик (см. ниже)
        }

        // ── Каскадная валидация ──────────────────────────────────────────────
        // Снимок ОРИГИНАЛЬНЫХ пиков (до этого действия) для diff-анализа.
        const originalPicks = u.bracketPicks
        newBracket = validateBracketPicks(newBracket, qualified)

        // Что исчезло в результате каскада?
        // Важно: сравниваем с originalPicks, а не с beforeCascade —
        // так отделяем "был пик до этого клика" от "только что добавили и тут же удалили".
        const pickSurvived = isToggleOff || !!newBracket[matchId]

        // gf1, которое было до действия, но исчезло — кроме явного toggle-off самого gf1
        const lostGf1 = !!originalPicks['gf1'] && !newBracket['gf1'] &&
                        !(isToggleOff && matchId === 'gf1')

        // QF/SF пики, которые существовали ДО этого действия и теперь исчезли
        const cascadedOut = Object.keys(originalPicks).filter(
          (k) => k !== matchId && k !== 'gf1' && originalPicks[k] && !newBracket[k]
        )

        set({
          savePending: true,
          byUser: {
            ...byUser,
            [currentUserId]: { ...u, bracketPicks: newBracket },
          },
        })
        _scheduleSave(get)

        // ── Тосты ────────────────────────────────────────────────────────────

        if (!isToggleOff) {
          if (pickSurvived) {
            // Пик прошёл валидацию и сохранён
            toast.success('Пик сохранён', { id: 'pick-ok', duration: 1500 })
          } else {
            // Validate сразу удалил только что поставленный пик — upstream неполный
            toast.error(
              `Пик не принят — сначала заполни матчи до ${MATCH_LABEL[matchId] ?? matchId}`,
              { id: 'pick-rejected', duration: 4000 }
            )
          }
        }

        // Предупреждение о сброшенных ЧФ/ПФ пиках (не gf1)
        if (cascadedOut.length > 0) {
          const names = cascadedOut
            .map((k) => MATCH_LABEL[k] ?? k.toUpperCase())
            .join(', ')
          toast(`⚠️ Зависимые пики сброшены: ${names}`, {
            id: 'cascade-warn',
            duration: 5000,
            style: { background: '#1a0a0a', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5' },
          })
        }

        // Предупреждение о потере пика чемпиона
        if (lostGf1) {
          toast('⚠️ Пик на чемпиона сброшен — выбери победителя финала заново.', {
            id: 'lost-gf1',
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
        if (_pendingSave) return

        try {
          const res = await fetch('/api/predictions/my', { credentials: 'include' })
          if (!res.ok) {
            console.error(`[predictions] load failed: HTTP ${res.status}`)
            return
          }

          const data = await res.json() as {
            group_placements: Record<string, number>
            bracket_picks:    Record<string, number>
          }

          // Санитизация groupPlacements
          const groupPlacements: Record<number, number> = {}
          for (const [k, v] of Object.entries(data.group_placements ?? {})) {
            const id    = Number(k)
            const place = Number(v)
            if (id > 0 && (place === 1 || place === 2)) groupPlacements[id] = place
          }

          // Санитизация bracketPicks — НЕ вызываем validateBracketPicks здесь
          const bracketPicks: Record<string, number> = {}
          for (const [k, v] of Object.entries(data.bracket_picks ?? {})) {
            const teamId = Number(v)
            if (ALL_BRACKET_KEYS.has(k) && teamId > 0) bracketPicks[k] = teamId
          }

          // ── Защита от перезаписи ─────────────────────────────────────────
          // LOCAL WINS если bracket-пиков не меньше чем у бэкенда.
          // Это защищает от случая когда бэкенд хранит меньше пиков
          // (из-за старых багов или несинхронизированных данных).
          const existing       = getU(get().byUser, currentUserId)
          const localBracket   = Object.keys(existing.bracketPicks).length
          const backendBracket = Object.keys(bracketPicks).length
          const localGroup     = Object.keys(existing.groupPlacements).length
          const backendGroup   = Object.keys(groupPlacements).length

          if (localBracket > backendBracket ||
              (localBracket === backendBracket && localGroup > backendGroup)) {
            _scheduleSave(get, 0)
            return
          }

          set((state) => ({
            byUser: {
              ...state.byUser,
              [currentUserId]: { groupPlacements, bracketPicks },
            },
          }))

          // Если бэкенд хранил грязные groupPlacements — пушим очищенные обратно
          const rawG = Object.keys(data.group_placements ?? {}).length
          if (rawG > Object.keys(groupPlacements).length) {
            fetch('/api/predictions', {
              method:  'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({ group_placements: groupPlacements, bracket_picks: bracketPicks }),
            }).catch(() => {})
          }
        } catch (e) {
          console.error('[predictions] loadFromBackend error:', e)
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

export { ALL_BRACKET_KEYS as VALID_BRACKET_KEYS }

export const selectGroupPlacements = (s: ReturnType<typeof usePredictionsStore.getState>) =>
  (s.byUser[s.currentUserId] ?? EMPTY_PREDS).groupPlacements

export const selectBracketPicks = (s: ReturnType<typeof usePredictionsStore.getState>) =>
  (s.byUser[s.currentUserId] ?? EMPTY_PREDS).bracketPicks
