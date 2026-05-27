import { useEffect, useMemo, useRef, useState, memo } from 'react'
import type { Player } from '../../types/player'
import { fetchPlayers } from '../../api/playersApi'
import { useFantasyStore } from '../../store/fantasyStore'
import { isFantasyLockedForDay } from '../../config/tournament'
import { useTournamentStore } from '../../store/tournamentStore'
import PlayerCard from './PlayerCard'
import PlayerFilters from './PlayerFilters'
import Loader from '../ui/Loader'
import ErrorState from '../ui/ErrorState'
import { useT } from '../../i18n'

interface Props {
  onPlayersLoaded?: (count: number) => void
  /** Если передан — переопределяет внутренний фильтр роли (из клика по слоту ростера). */
  externalRole?: string | null
}

export default memo(function PlayerGrid({ onPlayersLoaded, externalRole }: Props) {
  const { t } = useT()
  const [players, setPlayers] = useState<Player[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)
  const [search, setSearch]   = useState('')
  const [role, setRole]       = useState('All')
  const [sort, setSort]       = useState('mmr')

  const currentDay         = useFantasyStore((s) => s.currentDay)
  const refreshPoints      = useFantasyStore((s) => s.refreshPoints)
  const hydrateFromBackend = useFantasyStore((s) => s.hydrateFromBackend)
  const adminLocked        = useTournamentStore((s) => s.fantasyLocked)
  const dayLocked          = adminLocked || isFantasyLockedForDay(currentDay as 1 | 2)

  // Track whether we've already fetched the roster from the backend for the
  // current day. Resets to false when currentDay changes (new useEffect call).
  const hydratedRef = useRef(false)

  useEffect(() => {
    hydratedRef.current = false   // reset for the new day
    let cancelled = false
    const load = async () => {
      try {
        setError(null)
        setLoading(true)
        const data = await fetchPlayers(currentDay)
        if (!cancelled) {
          setPlayers(data)
          onPlayersLoaded?.(data.length)
          refreshPoints(data, currentDay)
          // Restore roster from backend only once per day-session — avoids an
          // extra GET /roster/{day} on every 60s polling tick.
          if (!hydratedRef.current) {
            await hydrateFromBackend(data, currentDay)
            hydratedRef.current = true
          }
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    const interval = setInterval(load, 60_000)
    return () => { cancelled = true; clearInterval(interval) }
  }, [currentDay])

  const filtered = useMemo(() => {
    let result = [...players]

    if (search) {
      const q = search.toLowerCase()
      result = result.filter(
        (p) => p.nickname.toLowerCase().includes(q) || p.team.toLowerCase().includes(q)
      )
    }

    // externalRole (из клика по слоту) приоритетнее внутреннего фильтра
    const effectiveRole = externalRole != null ? externalRole : role
    if (effectiveRole !== 'All') result = result.filter((p) => p.role === effectiveRole)

    switch (sort) {
      case 'mmr':     result.sort((a, b) => b.mmr - a.mmr); break
      case 'mmr_asc': result.sort((a, b) => a.mmr - b.mmr); break
      case 'points':  result.sort((a, b) => b.fantasyPoints - a.fantasyPoints); break
      case 'name':    result.sort((a, b) => a.nickname.localeCompare(b.nickname)); break
      case 'team':    result.sort((a, b) => a.team.localeCompare(b.team) || a.nickname.localeCompare(b.nickname)); break
    }

    return result
  }, [players, search, role, sort, externalRole])

  if (loading) return <div className="p-10"><Loader /></div>
  if (error)   return <ErrorState title={t('loading')} description={error} />

  return (
    <div className="w-full overflow-hidden">
      <PlayerFilters
        search={search} setSearch={setSearch}
        role={role}     setRole={setRole}
        sort={sort}     setSort={setSort}
      />
      {filtered.length === 0 ? (
        <div className="p-10 text-center text-white/40 text-sm">{t('players_not_found')}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2 p-2">
          {filtered.map((player) => (
            <PlayerCard key={player.id} player={player} locked={dayLocked} />
          ))}
        </div>
      )}
    </div>
  )
})