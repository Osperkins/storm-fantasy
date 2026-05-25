/**
 * playersApi.ts
 *
 * Fetches the player list from the backend API (/api/players),
 * which is the single source of truth for player IDs.
 *
 * WHY: the backend stores players with stable IDs (djb2 hash of "nick:team")
 * that are validated when a roster is submitted. Going to Google Sheets
 * directly and recomputing IDs client-side causes ID mismatches if the DB
 * doesn't have an up-to-date copy of every player row.
 *
 * Admin workflow: run POST /api/players/sync-from-sheet after updating Sheets
 * to refresh the DB (and optionally push new fantasy points for a given day).
 */

import type { Player } from '../types/player'

export async function fetchPlayers(day: 1 | 2 = 1): Promise<Player[]> {
  const res = await fetch(`/api/players?day=${day}`, { credentials: 'include' })
  if (!res.ok) throw new Error(`Failed to load players: HTTP ${res.status}`)

  const data: unknown = await res.json()
  if (!Array.isArray(data)) throw new Error('Unexpected response from /api/players')

  // The API already returns the shape that matches our Player interface.
  // fantasyPoints → already correct field name from the backend serializer.
  return (data as Record<string, unknown>[]).map((row) => ({
    id:            Number(row['id']),
    nickname:      String(row['nickname'] ?? ''),
    team:          String(row['team'] ?? 'Free Agent'),
    role:          (row['role'] as Player['role']) ?? 'Support',
    country:       String(row['country'] ?? 'Unknown'),
    mmr:           Number(row['mmr'] ?? 0),
    fantasyPoints: Number(row['fantasyPoints'] ?? 0),
    avatar:        row['avatar'] ? String(row['avatar']) : `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(String(row['nickname'] ?? ''))}`,
    twitch:        row['twitch'] ? String(row['twitch']) : '',
  }))
}
