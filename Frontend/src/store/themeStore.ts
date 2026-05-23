import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'dark' | 'light'

interface ThemeStore {
  theme: Theme
  toggle: () => void
}

function applyTheme(t: Theme) {
  const root = document.documentElement
  root.classList.toggle('light', t === 'light')
}

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set, get) => ({
      theme: 'dark',
      toggle: () => {
        const next: Theme = get().theme === 'dark' ? 'light' : 'dark'
        applyTheme(next)
        set({ theme: next })
      },
    }),
    { name: 'storm-theme' }
  )
)

/** Call once before React mounts to avoid flash-of-wrong-theme. */
export function initTheme() {
  try {
    const stored = JSON.parse(localStorage.getItem('storm-theme') || '{}')
    const t: Theme = stored?.state?.theme === 'light' ? 'light' : 'dark'
    applyTheme(t)
  } catch {
    /* ignore parse errors */
  }
}
