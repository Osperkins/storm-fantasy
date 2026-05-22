// Frontend/src/store/userStore.ts
//
// Стор юзера, синхронизированный с серверной сессией.
//
// Главное архитектурное отличие от прежней версии:
//   - НЕТ persist middleware. Источник правды — серверная кука,
//     а не localStorage. Локальный кеш только дублировал бы куку
//     и создавал риски рассинхронизации.
//   - Роль определяется сервером (поле role в AuthResponse), а не
//     хардкодом ADMIN_LOGINS на фронте. Если админ сменится, правится
//     запись в БД, а не файл с константой.
//   - При старте приложения вызывается init(), который дёргает
//     /api/auth/me и восстанавливает состояние из живой сессии.

import { create } from 'zustand'
import * as authApi from '../services/auth/api'
// Imported lazily via getState() to avoid circular deps at module init time.
// These stores are created before userStore is ever used, so getState() is safe.
import { useFantasyStore }     from './fantasyStore'
import { usePredictionsStore } from './predictionsStore'

/** Switch every per-user store to the given userId. */
function syncUserId(id: string) {
  useFantasyStore.getState().setCurrentUser(id)
  usePredictionsStore.getState().setCurrentUser(id)
  // If logging in as a real user and they have no local data yet,
  // migrate any data built while anonymous (e.g., before registering).
  if (id !== 'anonymous') {
    useFantasyStore.getState().migrateFromAnonymous(id)
    usePredictionsStore.getState().migrateFromAnonymous(id)
  }
}

export type UserRole = 'player' | 'admin'

export interface User {
  // login сохраняем для отображения в UI с оригинальным регистром.
  // Внутреннего user_id на фронте нет вообще: сервер сам знает, кто ты.
  login: string
  avatar: string
  role: UserRole
}

interface UserStore {
  user: User | null
  // initializing=true означает, что мы ещё не успели спросить сервер
  // 'кто я сейчас?'. UI должен показать спиннер, а не редиректить на /auth.
  initializing: boolean

  // Загрузить состояние сессии с сервера. Вызывать один раз при старте app.
  init: () => Promise<void>

  // Хелперы, которыми пользуются страницы логина/регистрации.
  loginWithPassword: (nickname: string, password: string) => Promise<void>
  registerWithPassword: (nickname: string, password: string, regCode?: string) => Promise<void>

  logout: () => Promise<void>

  isAdmin: () => boolean
  isLoggedIn: () => boolean
}

// Аватар генерируется по никнейму через dicebear, как раньше.
function avatarFor(nickname: string): string {
  return `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(nickname)}`
}

export const useUserStore = create<UserStore>((set, get) => ({
  user: null,
  initializing: true,

  init: async () => {
    const current = await authApi.getCurrentUser()
    if (current) {
      syncUserId(current.nickname)          // ← switch all stores to this user
      set({
        user: {
          login: current.nickname,
          avatar: avatarFor(current.nickname),
          role: current.role,
        },
        initializing: false,
      })
    } else {
      // No active session. Only switch to 'anonymous' if the stores were already
      // anonymous. If the user was previously logged in (their username is still
      // the currentUserId in fantasyStore), keep their local data intact so the
      // roster doesn't disappear on a session expiry / backend restart.
      const prevUserId = useFantasyStore.getState().currentUserId
      if (prevUserId === 'anonymous') {
        syncUserId('anonymous')
      }
      set({ user: null, initializing: false })
    }
  },

  loginWithPassword: async (nickname, password) => {
    const res = await authApi.login(nickname, password)
    syncUserId(res.nickname)               // ← switch to logged-in user's data
    set({
      user: {
        login: res.nickname,
        avatar: avatarFor(res.nickname),
        role: res.role,
      },
    })
  },

  registerWithPassword: async (nickname, password, regCode) => {
    const res = await authApi.register(nickname, password, regCode)
    syncUserId(res.nickname)               // ← new user gets their own empty stores
    set({
      user: {
        login: res.nickname,
        avatar: avatarFor(res.nickname),
        role: res.role,
      },
    })
  },

  logout: async () => {
    try {
      await authApi.logout()
    } catch { /* network error — still clear local state */ }
    syncUserId('anonymous')                // ← back to anonymous, hide other user's data
    set({ user: null })
  },

  isAdmin:    () => get().user?.role === 'admin',
  isLoggedIn: () => get().user !== null,
}))