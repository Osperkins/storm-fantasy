import { useState, useEffect, useCallback, useRef } from 'react'
import { useUserStore } from '../store/userStore'

export type OnlineStats = { online: number; total: number }

const POLL_INTERVAL = 30_000   // ms between pings
const PING_URL   = '/api/stats/ping'
const STATS_URL  = '/api/stats'

/**
 * Tracks live site presence.
 *
 * - Authenticated users: POST /api/stats/ping every 30 s (heartbeat).
 *   The backend records them in a Redis sorted set and returns current counts.
 * - Unauthenticated visitors: GET /api/stats every 30 s (read-only).
 *
 * Returns null while the first request is in-flight.
 */
export function useOnlineStats(): OnlineStats | null {
  const [stats, setStats]   = useState<OnlineStats | null>(null)
  const user                = useUserStore(s => s.user)
  // Keep a ref so the interval callback always sees the latest user state
  // without re-creating the interval on every user-object change.
  const userRef             = useRef(user)
  userRef.current           = user

  const fetch_ = useCallback(async () => {
    try {
      const loggedIn = Boolean(userRef.current)
      const res = await fetch(loggedIn ? PING_URL : STATS_URL, {
        method:      loggedIn ? 'POST' : 'GET',
        credentials: 'include',
      })
      if (res.ok) setStats(await res.json() as OnlineStats)
    } catch { /* network blip — keep stale value */ }
  }, [])   // stable — never re-created

  useEffect(() => {
    fetch_()
    const id = setInterval(fetch_, POLL_INTERVAL)
    return () => clearInterval(id)
  }, [fetch_])

  return stats
}
