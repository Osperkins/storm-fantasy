import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import toast from 'react-hot-toast'
import type { Player } from '../types/player'
import {
  validateAddPlayer,
  calculateFantasyPoints,
  calculateTotalMMR,
} from '../services/fantasy/engine'
import { isFantasyLockedForDay } from '../config/tournament'
import { getMyRoster } from '../services/fantasy/rosterApi'

type Day = 1 | 2

interface DayState {
  roster: Player[]
  captainId: number | null
  totalMMR: number
  totalPoints: number
}

const emptyDay = (): DayState => ({
  roster: [], captainId: null, totalMMR: 0, totalPoints: 0,
})

interface UserFantasy {
  days: Record<Day, DayState>
}

const emptyUserFantasy = (): UserFantasy => ({
  days: { 1: emptyDay(), 2: emptyDay() },
})

// Stable constants for selectors — frozen so nothing can accidentally mutate them.
// FIX #13: Object.freeze() ensures reference identity never breaks Zustand's
// shallow comparison and prevents accidental property assignment bugs.
const EMPTY_DAY: DayState = Object.freeze({ roster: [] as Player[], captainId: null, totalMMR: 0, totalPoints: 0 })
const EMPTY_USER_FANTASY: UserFantasy = Object.freeze({ days: Object.freeze({ 1: EMPTY_DAY, 2: EMPTY_DAY }) as Record<Day, DayState> })

interface FantasyStore {
  byUser: Record<string, UserFantasy>
  currentUserId: string
  currentDay: Day

  // Actions
  setCurrentUser:      (userId: string) => void
  setCurrentDay:       (day: Day) => void
  addPlayer:           (player: Player) => void
  removePlayer:        (playerId: number) => void
  clearRoster:         () => void
  setCaptain:          (playerId: number) => void
  refreshPoints:       (players: Player[], day: Day) => void
  /**
   * If the user has no data yet but 'anonymous' does, copy anonymous → user,
   * then clear anonymous. Called right after setCurrentUser on login.
   */
  migrateFromAnonymous: (userId: string) => void
  /**
   * Restore roster from backend for the current day.
   * Used after login on a fresh device — localStorage is empty there but the
   * backend has the user's roster. NO-OP if local state already has players
   * for that day (local-wins to protect unsaved changes).
   */
  hydrateFromBackend:  (players: Player[], day: Day) => Promise<void>
}

function getDay(byUser: Record<string, UserFantasy>, userId: string, day: Day): DayState {
  return (byUser[userId] ?? EMPTY_USER_FANTASY).days[day]
}

export const useFantasyStore = create<FantasyStore>()(
  persist(
    (set, get) => ({
      byUser: {},
      currentUserId: 'anonymous',
      currentDay: 1,

      setCurrentUser: (userId) => set({ currentUserId: userId }),
      setCurrentDay:  (day)    => set({ currentDay: day }),

      addPlayer: (player) => {
        const { byUser, currentUserId, currentDay } = get()
        if (isFantasyLockedForDay(currentDay)) { toast.error('Ростер заблокирован'); return }
        const userData = byUser[currentUserId] ?? emptyUserFantasy()
        const day = userData.days[currentDay]
        const v   = validateAddPlayer(day.roster, player)
        if (!v.valid) { toast.error(v.message || 'Ошибка'); return }
        const roster = [...day.roster, player]
        set({
          byUser: {
            ...byUser,
            [currentUserId]: {
              ...userData,
              days: {
                ...userData.days,
                [currentDay]: {
                  ...day, roster,
                  totalMMR:    calculateTotalMMR(roster),
                  totalPoints: calculateFantasyPoints(roster, day.captainId),
                },
              },
            },
          },
        })
        toast.success(`${player.nickname} добавлен`)
      },

      removePlayer: (playerId) => {
        const { byUser, currentUserId, currentDay } = get()
        if (isFantasyLockedForDay(currentDay)) { toast.error('Ростер заблокирован'); return }
        const userData  = byUser[currentUserId] ?? emptyUserFantasy()
        const day       = userData.days[currentDay]
        const roster    = day.roster.filter((p) => p.id !== playerId)
        const removed   = day.roster.find((p) => p.id === playerId)
        const captainId = day.captainId === playerId ? null : day.captainId
        set({
          byUser: {
            ...byUser,
            [currentUserId]: {
              ...userData,
              days: {
                ...userData.days,
                [currentDay]: {
                  ...day, roster, captainId,
                  totalMMR:    calculateTotalMMR(roster),
                  totalPoints: calculateFantasyPoints(roster, captainId),
                },
              },
            },
          },
        })
        if (removed) toast.success(`${removed.nickname} удалён`)
      },

      clearRoster: () => {
        const { byUser, currentUserId, currentDay } = get()
        if (isFantasyLockedForDay(currentDay)) { toast.error('Ростер заблокирован'); return }
        const userData = byUser[currentUserId] ?? emptyUserFantasy()
        set({
          byUser: {
            ...byUser,
            [currentUserId]: {
              ...userData,
              days: { ...userData.days, [currentDay]: emptyDay() },
            },
          },
        })
        toast.success('Ростер очищен')
      },

      setCaptain: (playerId) => {
        const { byUser, currentUserId, currentDay } = get()
        if (isFantasyLockedForDay(currentDay)) { toast.error('Ростер заблокирован'); return }
        const userData = byUser[currentUserId] ?? emptyUserFantasy()
        const day      = userData.days[currentDay]
        set({
          byUser: {
            ...byUser,
            [currentUserId]: {
              ...userData,
              days: {
                ...userData.days,
                [currentDay]: {
                  ...day,
                  captainId:   playerId,
                  totalPoints: calculateFantasyPoints(day.roster, playerId),
                },
              },
            },
          },
        })
        toast.success('Капитан назначен')
      },

      migrateFromAnonymous: (userId) => {
        set((state) => {
          const anonData = state.byUser['anonymous']
          const userData = state.byUser[userId]
          if (!anonData) return {}
          const anonHasData = anonData.days[1].roster.length > 0 || anonData.days[2].roster.length > 0
          const userHasData = userData && (userData.days[1].roster.length > 0 || userData.days[2].roster.length > 0)
          if (!anonHasData || userHasData) return {}
          return {
            byUser: {
              ...state.byUser,
              [userId]:    anonData,
              anonymous:   emptyUserFantasy(),
            },
          }
        })
      },

      hydrateFromBackend: async (players, day) => {
        const { byUser, currentUserId } = get()
        if (currentUserId === 'anonymous') return
        // Local-wins: if user already has players for this day, don't overwrite.
        const existing = (byUser[currentUserId] ?? emptyUserFantasy()).days[day]
        if (existing.roster.length > 0) return

        try {
          const data = await getMyRoster(day)
          if (!data.player_ids.length) return  // backend has nothing → nothing to restore

          // Reconstruct Player objects from the just-loaded players list.
          // Skip ids that aren't found (e.g. roster references a player that was
          // removed from the sheet) — better to restore partial than nothing.
          const byId  = new Map(players.map((p) => [p.id, p]))
          const roster = data.player_ids
            .map((id) => byId.get(id))
            .filter((p): p is Player => p !== undefined)

          if (roster.length === 0) return

          const captainId = data.captain_id && roster.some((p) => p.id === data.captain_id)
            ? data.captain_id
            : null

          const { byUser: byUserNow } = get()
          const userData = byUserNow[currentUserId] ?? emptyUserFantasy()
          set({
            byUser: {
              ...byUserNow,
              [currentUserId]: {
                ...userData,
                days: {
                  ...userData.days,
                  [day]: {
                    roster,
                    captainId,
                    totalMMR:    calculateTotalMMR(roster),
                    totalPoints: calculateFantasyPoints(roster, captainId),
                  },
                },
              },
            },
          })
        } catch {
          // Silent — backend unreachable or 401; localStorage stays as-is
        }
      },

      refreshPoints: (players, day) => {
        const { byUser, currentUserId } = get()
        const userData = byUser[currentUserId] ?? emptyUserFantasy()
        const dayState = userData.days[day]
        if (dayState.roster.length === 0) return
        const map: Record<number, number> = {}
        for (const p of players) map[p.id] = p.fantasyPoints
        const roster = dayState.roster.map((p) => ({
          ...p, fantasyPoints: map[p.id] ?? p.fantasyPoints,
        }))
        set({
          byUser: {
            ...byUser,
            [currentUserId]: {
              ...userData,
              days: {
                ...userData.days,
                [day]: {
                  ...dayState, roster,
                  totalPoints: calculateFantasyPoints(roster, dayState.captainId),
                },
              },
            },
          },
        })
      },
    }),
    { name: 'storm-fantasy-v3', storage: createJSONStorage(() => localStorage) }
  )
)

// Convenience selectors — use these in components
export const selectRoster    = (s: ReturnType<typeof useFantasyStore.getState>) =>
  getDay(s.byUser, s.currentUserId, s.currentDay).roster
export const selectCaptainId = (s: ReturnType<typeof useFantasyStore.getState>) =>
  getDay(s.byUser, s.currentUserId, s.currentDay).captainId
export const selectTotalMMR  = (s: ReturnType<typeof useFantasyStore.getState>) =>
  getDay(s.byUser, s.currentUserId, s.currentDay).totalMMR
export const selectTotalPoints = (s: ReturnType<typeof useFantasyStore.getState>) =>
  getDay(s.byUser, s.currentUserId, s.currentDay).totalPoints
export const selectDays = (s: ReturnType<typeof useFantasyStore.getState>) =>
  (s.byUser[s.currentUserId] ?? EMPTY_USER_FANTASY).days