/**
 * tournamentStore.ts
 *
 * Zustand store for runtime tournament settings.
 *
 * fantasyLocked is the ADMIN manual override.  It is:
 *   - persisted to localStorage so the last-known value is available instantly
 *     on refresh (avoids a UI flash while the fetch is in-flight)
 *   - synced from the backend via fetchLockState() on every app mount
 *
 * The actual lock check in isFantasyLockedForDay() (tournament.ts) combines
 * this flag with the time-based lockDates — whichever fires first wins.
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface TournamentStore {
  fantasyLocked: boolean
  setFantasyLocked: (locked: boolean) => void
  /** Fetch the current manual lock state from the backend and update the store. */
  fetchLockState: () => Promise<void>
  /** Admin: toggle lock on the backend then update local state. */
  setBackendLock: (locked: boolean) => Promise<boolean>
}

export const useTournamentStore = create<TournamentStore>()(
  persist(
    (set) => ({
      fantasyLocked: false,

      setFantasyLocked: (fantasyLocked) => set({ fantasyLocked }),

      fetchLockState: async () => {
        try {
          const res = await fetch('/api/tournament/lock')
          if (!res.ok) return
          const data: { manual_lock: boolean } = await res.json()
          set({ fantasyLocked: data.manual_lock })
        } catch {
          // Network error — keep stale localStorage value
        }
      },

      setBackendLock: async (locked: boolean) => {
        try {
          const res = await fetch('/api/tournament/lock', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ locked }),
          })
          if (!res.ok) return false
          set({ fantasyLocked: locked })
          return true
        } catch {
          return false
        }
      },
    }),
    { name: 'tournament-store' },
  ),
)
