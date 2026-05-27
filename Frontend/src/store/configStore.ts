import { create } from 'zustand'
import axios from 'axios'

export type TabVisibility = 'all' | 'admin' | 'hidden'

/** Default tab visibility — used as fallback before config is fetched. */
export const DEFAULT_TAB_VISIBILITY: Record<string, TabVisibility> = {
  '/':             'all',
  '/fantasy':      'all',
  '/predictions':  'all',
  '/leaderboard':  'all',
  '/rules':        'all',
  '/votes':        'admin',
  '/events':       'hidden',
  '/admin':        'admin',
}

interface ConfigStore {
  sodaPlayer: string | null
  tabVisibility: Record<string, TabVisibility>
  /** Fetch config from backend (called once on app mount). */
  fetchConfig: () => Promise<void>
  /** Admin: set or clear the soda animation player. */
  setSodaPlayer: (nickname: string | null) => Promise<void>
  /** Admin: change the visibility of a single tab path. */
  setTabVisibility: (path: string, vis: TabVisibility) => Promise<void>
}

export const useConfigStore = create<ConfigStore>((set, get) => ({
  sodaPlayer:    null,
  tabVisibility: DEFAULT_TAB_VISIBILITY,

  fetchConfig: async () => {
    try {
      const { data } = await axios.get<{
        soda_player:    string | null
        tab_visibility: Record<string, string>
      }>('/api/tournament/config')
      set({
        sodaPlayer:    data.soda_player ?? null,
        tabVisibility: {
          ...DEFAULT_TAB_VISIBILITY,
          ...(data.tab_visibility as Record<string, TabVisibility> ?? {}),
        },
      })
    } catch {
      // Keep defaults on network error — silent fail is fine for config
    }
  },

  setSodaPlayer: async (nickname) => {
    await axios.post('/api/tournament/config', { soda_player: nickname ?? '' })
    set({ sodaPlayer: nickname })
  },

  setTabVisibility: async (path, vis) => {
    const updated = { ...get().tabVisibility, [path]: vis }
    await axios.post('/api/tournament/config', { tab_visibility: { [path]: vis } })
    set({ tabVisibility: updated })
  },
}))
