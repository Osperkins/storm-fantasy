/**
 * ЕДИНЫЙ ИСТОЧНИК ФЭНТЕЗИ-ОЧКОВ
 * 
 * Структура Google Sheets (лист "FantasyPoints"):
 * | Nickname | Day1 | Day2 |
 * |----------|------|------|
 * | Collapse  | 87.4 | 102.1 |
 * | Yatoro    | 120.3| 95.7  |
 * 
 * Ты правишь таблицу руками → сайт подхватывает автоматически.
 * Лист должен быть публичным (Файл → Поделиться → все у кого есть ссылка → Читатель)
 */

const SHEET_ID = import.meta.env.VITE_SHEET_ID
const SHEET_NAME = 'FantasyPoints'
const SHEET_URL = `https://opensheet.elk.sh/${SHEET_ID}/${SHEET_NAME}`

// Cache in memory to avoid hammering the API
let cache: { data: Record<string, { day1: number; day2: number }>; ts: number } | null = null
const CACHE_TTL = 60_000 // 1 минута

export async function fetchFantasyPoints(): Promise<Record<string, { day1: number; day2: number }>> {
  // Return cache if fresh
  if (cache && Date.now() - cache.ts < CACHE_TTL) {
    return cache.data
  }

  const res = await fetch(SHEET_URL)
  if (!res.ok) throw new Error(`Sheets fetch failed: ${res.status}`)

  const rows: Record<string, string>[] = await res.json()

  const data: Record<string, { day1: number; day2: number }> = {}

  for (const row of rows) {
    const nickname = row['Nickname']?.trim()
    if (!nickname) continue
    data[nickname] = {
      day1: parseFloat(row['Day1'] ?? '0') || 0,
      day2: parseFloat(row['Day2'] ?? '0') || 0,
    }
  }

  cache = { data, ts: Date.now() }
  return data
}

/**
 * Merge fantasy points into player list from playersApi.
 * Call this after fetchPlayers() to attach real points.
 */
export async function enrichPlayersWithPoints(
  players: { nickname: string; fantasyPoints: number }[],
  day: 1 | 2
) {
  try {
    const points = await fetchFantasyPoints()
    return players.map((p) => ({
      ...p,
      fantasyPoints: points[p.nickname]?.[`day${day}`] ?? 0,
    }))
  } catch {
    // Sheets unavailable — return players with 0 points, don't crash
    return players
  }
}