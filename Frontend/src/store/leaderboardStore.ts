import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface RosterSnapshot {
  playerNicknames: string[]
  captainNickname: string | null
  totalPoints: number
}

export interface LeaderboardEntry {
  id:               string
  rank:             number
  login:            string
  avatar:           string
  day1:             RosterSnapshot | null
  day2:             RosterSnapshot | null
  day1Points:       number
  day2Points:       number
  totalPoints:      number
  predictionPoints: number
  captainNickname:  string | null
  submittedAt:      string
  /** True when the backend has a roster row for this day (regardless of local snapshot). */
  hasDay1:          boolean
  hasDay2:          boolean
  /** Team id the user picked as tournament champion (bracket_picks.gf1). Null = not picked. */
  championPickId:   number | null
}

export type LeaderboardTab = 'total' | 'day1' | 'day2' | 'predictions'

interface LeaderboardStore {
  entries:          LeaderboardEntry[]
  activeTab:        LeaderboardTab
  loading:          boolean
  error:            string | null
  /** Timestamp (ms) of the last successful fetch. Used to debounce concurrent callers. */
  lastFetchedAt:    number

  setTab:               (tab: LeaderboardTab) => void
  fetchLeaderboard:     (force?: boolean) => Promise<void>
  submitRoster:         (entry: Omit<LeaderboardEntry, 'rank' | 'submittedAt' | 'predictionPoints'>) => void
  /** Save only the roster snapshot (player names) for one day, preserving other fields. */
  saveDaySnapshot:      (userId: string, day: 1 | 2, snapshot: RosterSnapshot) => void
  /** Admin: manually set prediction points for a user (stored locally). */
  setPredictionPoints:  (userId: string, pts: number) => void
}

export const useLeaderboardStore = create<LeaderboardStore>()(
  persist(
    (set, get) => ({
      entries:       [],
      activeTab:     'total',
      loading:       false,
      error:         null,
      lastFetchedAt: 0,

      setTab: (tab) => set({ activeTab: tab }),

      fetchLeaderboard: async (force = false) => {
        // Debounce: skip if fetched less than 30 seconds ago and not forced.
        // This prevents double-fetch when ProfilePage and Sidebar both mount.
        const { lastFetchedAt, loading } = useLeaderboardStore.getState()
        if (!force && (loading || Date.now() - lastFetchedAt < 30_000)) return

        set({ loading: true, error: null })
        try {
          const res = await fetch('/api/leaderboard')
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          const data: Array<{
            id: string
            rank: number
            twitchLogin: string
            twitchAvatar: string
            day1Points: number
            day2Points: number
            totalPoints: number
            captainNickname: string | null
            hasDay1: boolean
            hasDay2: boolean
            predictionPoints?: number
            championPickId?: number | null
          }> = await res.json()

          // Merge server data with any locally-saved roster snapshots.
          // If the server returns 0 pts (no STRATZ matches synced yet),
          // fall back to locally-calculated points from the snapshot.
          const existing = get().entries
          const merged: LeaderboardEntry[] = data.map((row) => {
            const local = existing.find((e) => e.id === row.id)
            const localDay1Pts = local?.day1?.totalPoints ?? 0
            const localDay2Pts = local?.day2?.totalPoints ?? 0
            const day1Points  = row.day1Points  > 0 ? row.day1Points  : localDay1Pts
            const day2Points  = row.day2Points  > 0 ? row.day2Points  : localDay2Pts
            const totalPoints = row.totalPoints > 0 ? row.totalPoints : (localDay1Pts + localDay2Pts)
            return {
              id:               row.id,
              rank:             row.rank,
              login:            row.twitchLogin,
              avatar:           row.twitchAvatar,
              day1:             local?.day1 ?? null,
              day2:             local?.day2 ?? null,
              day1Points,
              day2Points,
              totalPoints,
              // Backend value wins; fall back to locally-set value (manual admin override)
              predictionPoints: row.predictionPoints ?? local?.predictionPoints ?? 0,
              captainNickname:  row.captainNickname,
              submittedAt:      local?.submittedAt ?? new Date().toISOString(),
              hasDay1:          row.hasDay1 ?? false,
              hasDay2:          row.hasDay2 ?? false,
              championPickId:   row.championPickId ?? null,
            }
          })
          set({ entries: merged, loading: false, lastFetchedAt: Date.now() })
        } catch (e) {
          set({ loading: false, error: e instanceof Error ? e.message : 'Ошибка загрузки' })
        }
      },

      submitRoster: (entry) => {
        const now = new Date().toISOString()
        set((state) => {
          const idx = state.entries.findIndex((e) => e.id === entry.id)
          const maxRank = state.entries.reduce((m, e) => Math.max(m, e.rank), 0)
          const full: LeaderboardEntry = {
            ...entry,
            rank:             idx >= 0 ? state.entries[idx].rank : maxRank + 1,
            predictionPoints: idx >= 0 ? (state.entries[idx].predictionPoints ?? 0) : 0,
            submittedAt:      now,
            hasDay1:          entry.hasDay1 ?? false,
            hasDay2:          entry.hasDay2 ?? false,
          }
          if (idx >= 0) {
            const updated = [...state.entries]
            updated[idx] = full
            return { entries: updated }
          }
          return { entries: [...state.entries, full] }
        })
      },

      setPredictionPoints: (userId, pts) => {
        set((state) => {
          const idx = state.entries.findIndex((e) => e.id === userId)
          if (idx < 0) return {}
          const updated = [...state.entries]
          updated[idx] = { ...updated[idx], predictionPoints: pts }
          return { entries: updated }
        })
      },

      saveDaySnapshot: (userId, day, snapshot) => {
        set((state) => {
          const dayKey = day === 1 ? 'day1' : 'day2'
          const idx = state.entries.findIndex((e) => e.id === userId)
          if (idx >= 0) {
            // Update existing entry — only replace the day snapshot
            const updated = [...state.entries]
            updated[idx] = { ...updated[idx], [dayKey]: snapshot }
            return { entries: updated }
          }
          // Entry not yet in store (backend hasn't returned it yet).
          // Create a stub — it will be properly merged on next fetchLeaderboard().
          const stub: LeaderboardEntry = {
            id:               userId,
            rank:             0,
            login:            userId,
            avatar:           `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(userId)}`,
            day1:             day === 1 ? snapshot : null,
            day2:             day === 2 ? snapshot : null,
            day1Points:       day === 1 ? snapshot.totalPoints : 0,
            day2Points:       day === 2 ? snapshot.totalPoints : 0,
            totalPoints:      snapshot.totalPoints,
            predictionPoints: 0,
            captainNickname:  snapshot.captainNickname,
            submittedAt:      new Date().toISOString(),
            hasDay1:          day === 1,
            hasDay2:          day === 2,
            championPickId:   null,
          }
          return { entries: [...state.entries, stub] }
        })
      },

    }),
    { name: 'storm-leaderboard-v1' }
  )
)
