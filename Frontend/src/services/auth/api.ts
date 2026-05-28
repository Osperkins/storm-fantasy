// Frontend/src/services/auth/api.ts
//
// Клиент к бэкендным эндпоинтам /api/auth/*.
// Принципы:
//   1. credentials: 'include' в каждом запросе — иначе HttpOnly-кука
//      не уйдёт на сервер и каждый запрос будет анонимным.
//   2. Все ошибки конвертируем в Error с понятным сообщением — UI
//      может просто показать err.message пользователю.
//   3. Никаких хедеров с токенами в JS — токен живёт только в куке,
//      и эта кука недоступна нашему JavaScript'у (это и есть защита).

import { translateError } from '../errorMessages'

// Базовый URL пустой: в проде nginx проксирует /api/, в Vite-dev
// настройка прокси в vite.config.ts делает то же самое.
const API_BASE = ''

// ── Типы ответов ──────────────────────────────────────────────

export interface NicknameCheckResponse {
  exists: boolean
  has_password: boolean
  display_nickname?: string | null
}

export interface AuthResponse {
  nickname: string
  role: 'player' | 'admin'
}

// ── Внутренний хелпер ─────────────────────────────────────────

// Один общий fetch-хелпер для всех вызовов. Здесь же централизованно
// разбираем ошибки бэкенда (FastAPI кладёт текст ошибки в поле detail).
async function apiCall<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',  // важно: без этого куки не работают
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })

  if (!res.ok) {
    // FastAPI возвращает {"detail": "..."} для HTTPException.
    // Если детали нет — показываем код статуса.
    let message = `Request failed: ${res.status}`
    try {
      const body = await res.json()
      if (body && typeof body.detail === 'string') message = translateError(body.detail)
    } catch {
      // тело не JSON — оставляем дефолтное сообщение
    }
    throw new Error(message)
  }

  // 204 No Content или пустое тело — отдаём пустой объект.
  if (res.status === 204) return {} as T
  return res.json() as Promise<T>
}

// ── Публичный API ─────────────────────────────────────────────

/**
 * Шаг 1: проверка никнейма.
 * Возвращает три возможных состояния — описаны в NicknameCheckResponse.
 */
export async function checkNickname(nickname: string): Promise<NicknameCheckResponse> {
  return apiCall<NicknameCheckResponse>('/api/auth/check', {
    method: 'POST',
    body: JSON.stringify({ nickname }),
  })
}

/**
 * Шаг 2a: первая регистрация (создание пароля).
 * При успехе сервер сразу выдаёт сессию — куку проставит сам.
 * reg_code — код доступа (если сервер его требует).
 */
export async function register(nickname: string, password: string, reg_code?: string): Promise<AuthResponse> {
  return apiCall<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ nickname, password, reg_code }),
  })
}

/**
 * Шаг 2b: вход по уже существующему паролю.
 */
export async function login(nickname: string, password: string): Promise<AuthResponse> {
  return apiCall<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ nickname, password }),
  })
}

/**
 * Кто я сейчас? Зовётся при загрузке приложения, чтобы восстановить
 * сессию после перезагрузки страницы. Если сессии нет, вернёт null
 * вместо того, чтобы бросать ошибку — это норма, не повод паниковать.
 */
export async function getCurrentUser(): Promise<AuthResponse | null> {
  try {
    return await apiCall<AuthResponse>('/api/auth/me', { method: 'GET' })
  } catch {
    // 401 — это ожидаемая ветка для незалогиненных, не ошибка.
    return null
  }
}

/**
 * Логаут: бэкенд удалит сессию из Redis и попросит браузер забыть куку.
 */
export async function logout(): Promise<void> {
  await apiCall<void>('/api/auth/logout', { method: 'POST' })
}

/**
 * Сброс пароля по мастер-токену (REGISTRATION_CODE).
 * Не требует активной сессии — используется когда пользователь
 * забыл пароль и не может войти.
 */
export async function resetPassword(
  nickname: string,
  new_password: string,
  token: string,
): Promise<AuthResponse> {
  return apiCall<AuthResponse>('/api/auth/reset', {
    method: 'POST',
    body: JSON.stringify({ nickname, new_password, token }),
  })
}