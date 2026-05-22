/**
 * tournamentStore.ts
 *
 * Zustand store for runtime tournament settings that can be toggled
 * by the admin without a page reload. Persisted to localStorage so
 * the lock state survives refresh.
 *
 * FIX #6: replaces direct TOURNAMENT.fantasyLocked mutation in AdminPage.
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface TournamentStore {
  fantasyLocked: boolean
  setFantasyLocked: (locked: boolean) => void
}

export const useTournamentStore = create<TournamentStore>()(
  persist(
    (set) => ({
      fantasyLocked: false,
      setFantasyLocked: (fantasyLocked) => set({ fantasyLocked }),
    }),
    { name: 'tournament-store' },
  ),
)
