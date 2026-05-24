import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import toast from 'react-hot-toast'
import { calcPredictionScore } from '../services/predictions/predictionScoring'
import type { PredictionResults, PredictionScore } from '../services/predictions/predictionScoring'

interface UserPredictions {
  groupPlacements: Record<number, number>
  bracketPicks:    Record<string, number>
}

const EMPTY_USER_PREDS: UserPredictions = {
  groupPlacements: {},
  bracketPicks:    {},
}

const EMPTY_ACTUAL: PredictionResults = {
  actualGroupPlacements: {},
  actualBracketResults:  {},
}

function getU(byUser: Record<string, UserPredictions>, userId: string): UserPredictions {
  return byUser[userId] ?? EMPTY_USER_PREDS
}

// Module-level debounce timer for backend saves.
// Using a plain closure avoids React lifecycle issues — this fires only on
// explicit user actions (setBracketPick / setGroupPlacement / resetPredictions),
// never on mount or when loadFromBackend updates the store.
let _saveTimer: ReturnType<typeof setTimeout> | null = null
function _scheduleSave(
  get: () => PredictionsStore,
  delay = 400,
) {
  if (_saveTimer) clearTimeout(_saveTimer)
  _saveTimer = setTimeout(() => {
    const { currentUserId, saveToBackend } = get()
    if (currentUserId !== 'anonymous') saveToBackend()
  }, delay)
}

interface PredictionsStore {
  byUser:        Record<string, UserPredictions>
  currentUserId: string
  actualResults: PredictionResults

  setCurrentUser:       (userId: string) => void
  setGroupPlacement:    (teamId: number, place: number) => void
  setBracketPick:       (matchId: string, teamId: number) => void
  resetPredictions:     () => void
  setActualResults:     (r: PredictionResults) => void
  getScore:             () => PredictionScore
  migrateFromAnonymous: (userId: string) => void
  /** Save current user's picks to the backend (requires active session). */
  saveToBackend:        () => Promise<void>
  /** Load current user's picks from the backend and merge into store. */
  loadFromBackend:      () => Promise<void>
}

export const usePredictionsStore = create<PredictionsStore>()(
  persist(
    (set, get) => ({
      byUser:        {},
      currentUserId: 'anonymous',
      actualResults: EMPTY_ACTUAL,

      setCurrentUser: (userId) => set({ currentUserId: userId }),

      setGroupPlacement: (teamId, place) => {
        const { byUser, currentUserId } = get()
        const u = getU(byUser, currentUserId)
        set({
          byUser: {
            ...byUser,
            [currentUserId]: { ...u, groupPlacements: { ...u.groupPlacements, [teamId]: place } },
          },
        })
        // Auto-save after user changes a group pick (debounced via module-level timer)
        _scheduleSave(get)
      },

      setBracketPick: (matchId, teamId) => {
        const { byUser, currentUserId } = get()
        const u = getU(byUser, currentUserId)
        set({
          byUser: {
            ...byUser,
            [currentUserId]: { ...u, bracketPicks: { ...u.bracketPicks, [matchId]: teamId } },
          },
        })
        toast.success('Пик сохранён')
        // Auto-save immediately after user picks a bracket team
        _scheduleSave(get)
      },

      resetPredictions: () => {
        const { byUser, currentUserId } = get()
        set({ byUser: { ...byUser, [currentUserId]: { groupPlacements: {}, bracketPicks: {} } } })
        toast.success('Предсказания сброшены')
        // Clear backend data too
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
          const anonHasPicks = Object.keys(anonData.groupPlacements).length > 0 ||
                               Object.keys(anonData.bracketPicks).length > 0
          const userHasPicks = userData &&
                               (Object.keys(userData.groupPlacements).length > 0 ||
                                Object.keys(userData.bracketPicks).length > 0)
          if (!anonHasPicks || userHasPicks) return {}
          return {
            byUser: {
              ...state.byUser,
              [userId]:  anonData,
              anonymous: { groupPlacements: {}, bracketPicks: {} },
            },
          }
        })
      },

      saveToBackend: async () => {
        const { byUser, currentUserId } = get()
        if (currentUserId === 'anonymous') return
        const u = getU(byUser, currentUserId)
        try {
          await fetch('/api/predictions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              group_placements: u.groupPlacements,
              bracket_picks:    u.bracketPicks,
            }),
          })
        } catch {
          // silent: backend unavailable during local dev
        }
      },

      loadFromBackend: async () => {
        const { currentUserId } = get()
        if (currentUserId === 'anonymous') return
        try {
          const res = await fetch('/api/predictions/my', { credentials: 'include' })
          if (!res.ok) return
          const data = await res.json() as {
            group_placements: Record<string, number>
            bracket_picks:    Record<string, number>
          }
          // JSON object keys are always strings; convert back to numbers for groupPlacements
          const groupPlacements: Record<number, number> = {}
          for (const [k, v] of Object.entries(data.group_placements ?? {})) {
            groupPlacements[Number(k)] = Number(v)
          }
          const bracketPicks: Record<string, number> = {}
          for (const [k, v] of Object.entries(data.bracket_picks ?? {})) {
            bracketPicks[k] = Number(v)
          }
          // Prefer backend if it has equal or more picks than local state
          const localU = getU(get().byUser, currentUserId)
          const localTotal   = Object.keys(localU.groupPlacements).length +
                               Object.keys(localU.bracketPicks).length
          const backendTotal = Object.keys(groupPlacements).length +
                               Object.keys(bracketPicks).length
          if (backendTotal >= localTotal) {
            set((state) => ({
              byUser: {
                ...state.byUser,
                [currentUserId]: { groupPlacements, bracketPicks },
              },
            }))
          }
        } catch {
          // silent
        }
      },
    }),
    { name: 'storm-predictions-v3', storage: createJSONStorage(() => localStorage) }
  )
)

// Selectors for components
export const selectGroupPlacements = (s: ReturnType<typeof usePredictionsStore.getState>) =>
  getU(s.byUser, s.currentUserId).groupPlacements

export const selectBracketPicks = (s: ReturnType<typeof usePredictionsStore.getState>) =>
  getU(s.byUser, s.currentUserId).bracketPicks