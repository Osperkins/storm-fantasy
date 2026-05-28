// Frontend/src/services/fantasy/rosterApi.ts
import { translateError } from '../errorMessages'
//
// HTTP-клиент для отправки и получения ростера пользователя.
// user_id больше нигде не передаётся — он берётся из серверной
// сессии (HttpOnly-куки). На фронте мы вообще не знаем и не должны
// знать, кто залогинен — сервер это знает сам.

export interface RosterSubmitPayload {
  day: 1 | 2
  player_ids: number[]   // ровно 5 элементов
  captain_id: number     // должен быть из player_ids
}

export interface RosterSubmitResponse {
  ok: boolean
}

export interface MyRoster {
  day: number
  player_ids: number[]
  captain_id: number | null
  total_pts: number
}

async function apiCall<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })

  if (!res.ok) {
    let message = `Request failed: ${res.status}`
    try {
      const body = await res.json()
      if (body && typeof body.detail === 'string') message = translateError(body.detail)
    } catch { /* ignore */ }
    throw new Error(message)
  }

  return res.json() as Promise<T>
}

/**
 * Сохранить ростер на день. Сервер ответит 401, если пользователь
 * не залогинен, 403 — если день уже залочен, 422 — если ростер невалиден.
 * UI должен показать err.message — он уже на понятном языке.
 */
export async function submitRoster(payload: RosterSubmitPayload): Promise<RosterSubmitResponse> {
  return apiCall<RosterSubmitResponse>('/api/leaderboard/roster', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

/**
 * Получить мой собственный ростер на день.
 * Возвращает {player_ids: [], captain_id: null}, если ничего не сохранено.
 * Используется при логине на новом устройстве, чтобы восстановить ростер
 * из БД (localStorage там пустой).
 */
export async function getMyRoster(day: 1 | 2): Promise<MyRoster> {
  return apiCall<MyRoster>(`/api/leaderboard/roster/${day}`)
}