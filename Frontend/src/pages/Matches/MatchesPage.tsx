import { useEffect, useState } from 'react'
import { Swords, Clock, RefreshCw, ExternalLink, Loader2, Inbox, ChevronDown } from 'lucide-react'

// ── Types ────────────────────────────────────────────────────────────────────

interface MatchRow {
  match_id:    number
  duration:    number | null
  radiant_win: boolean | null
  synced_at:   string | null
  day:         number | null
  players:     string[]
}

interface PlayerStat {
  name:        string
  tournament:  string | null   // official nickname if this is a tournament player
  is_radiant:  boolean
  kills:       number
  deaths:      number
  assists:     number
  last_hits:   number
  denies:      number
  gpm:         number
  xpm:         number
  fantasy_pts: number
}

interface MatchDetail {
  match_id:    number
  duration:    number | null
  radiant_win: boolean | null
  players:     PlayerStat[]
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtDuration(sec: number | null): string {
  if (!sec) return '—'
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

function fmtTime(iso: string | null): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('ru-RU', {
      month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit',
    })
  } catch {
    return iso
  }
}

// ── Per-team scoreboard ───────────────────────────────────────────────────────

function TeamBoard({
  title, win, players,
}: { title: string; win: boolean | null; players: PlayerStat[] }) {
  const accent = title === 'Radiant' ? 'text-green-400' : 'text-red-400'
  const sorted = [...players].sort((a, b) => b.fantasy_pts - a.fantasy_pts)

  return (
    <div>
      <div className="flex items-center gap-2 mb-1.5 px-2">
        <span className={`text-xs font-black ${accent}`}>{title}</span>
        {win === true  && <span className="text-[10px] font-bold text-green-300/80">победа</span>}
        {win === false && <span className="text-[10px] font-bold text-white/25">поражение</span>}
      </div>

      {/* Column header */}
      <div className="grid grid-cols-[1fr_56px_40px_44px_44px_48px] gap-1 px-2 pb-1
                      text-[9px] font-semibold text-white/25 uppercase tracking-wider">
        <span>Игрок</span>
        <span className="text-center">K/D/A</span>
        <span className="text-right">LH</span>
        <span className="text-right">GPM</span>
        <span className="text-right">XPM</span>
        <span className="text-right">FP</span>
      </div>

      <div className="space-y-0.5">
        {sorted.map((p, i) => {
          const isTourney = !!p.tournament
          return (
            <div
              key={`${p.name}-${i}`}
              className={`grid grid-cols-[1fr_56px_40px_44px_44px_48px] gap-1 items-center
                          px-2 py-1 rounded-md text-[11px] ${
                isTourney ? 'bg-cyan/[0.06]' : 'bg-white/[0.015]'
              }`}
            >
              <span className={`truncate ${isTourney ? 'text-cyan font-semibold' : 'text-white/45'}`}>
                {p.tournament ?? p.name}
              </span>
              <span className="text-center text-white/70 tabular-nums">
                {p.kills}/{p.deaths}/{p.assists}
              </span>
              <span className="text-right text-white/45 tabular-nums">{p.last_hits}</span>
              <span className="text-right text-white/45 tabular-nums">{p.gpm}</span>
              <span className="text-right text-white/45 tabular-nums">{p.xpm}</span>
              <span className={`text-right tabular-nums font-bold ${
                p.fantasy_pts >= 0 ? 'text-amber-300/90' : 'text-red-400/80'
              }`}>
                {p.fantasy_pts.toFixed(1)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function MatchesPage() {
  const [matches,  setMatches]  = useState<MatchRow[]>([])
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState<string | null>(null)
  const [refreshed, setRefreshed] = useState(false)

  // Expand / detail state
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [details,    setDetails]    = useState<Record<number, MatchDetail | null>>({})

  const fetchMatches = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/match', { credentials: 'include' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setMatches(await res.json() as MatchRow[])
    } catch (e) {
      setError('Не удалось загрузить матчи')
    } finally {
      setLoading(false)
    }
  }

  const fetchDetail = async (id: number) => {
    setDetails(prev => ({ ...prev, [id]: null }))   // null = loading
    try {
      const res = await fetch(`/api/match/${id}/stats`, { credentials: 'include' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json() as MatchDetail
      setDetails(prev => ({ ...prev, [id]: data }))
    } catch {
      setDetails(prev => { const next = { ...prev }; delete next[id]; return next })
    }
  }

  const toggle = (id: number) => {
    if (expandedId === id) { setExpandedId(null); return }
    setExpandedId(id)
    if (!(id in details)) fetchDetail(id)
  }

  const handleRefresh = async () => {
    await fetchMatches()
    setRefreshed(true)
    setTimeout(() => setRefreshed(false), 1500)
  }

  useEffect(() => { fetchMatches() }, [])

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-black flex items-center gap-2.5">
            <Swords size={22} className="text-cyan" />
            Матчи
          </h1>
          <p className="mt-1 text-sm text-white/40">
            Результаты загруженных матчей турнира — нажми на матч для статистики
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-xl
                     bg-white/5 border border-white/10 text-white/60 text-sm font-semibold
                     hover:bg-white/10 hover:text-white transition-all disabled:opacity-40"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          {refreshed ? 'Обновлено ✓' : 'Обновить'}
        </button>
      </div>

      {/* States */}
      {loading && (
        <div className="flex items-center justify-center py-20 text-white/30">
          <Loader2 size={28} className="animate-spin" />
        </div>
      )}

      {!loading && error && (
        <div className="flex items-center justify-center py-16 text-red-400/70 text-sm">
          {error}
        </div>
      )}

      {!loading && !error && matches.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-white/30">
          <Inbox size={36} />
          <p className="text-sm">Матчей пока нет — они появятся после синка</p>
        </div>
      )}

      {/* Match list */}
      {!loading && !error && matches.length > 0 && (
        <div className="space-y-2">
          {/* Desktop header */}
          <div className="hidden md:grid grid-cols-[auto_72px_120px_80px_1fr_115px_auto] gap-4
                          px-4 py-1.5 text-[11px] font-semibold text-white/25 uppercase tracking-wider">
            <span>Match ID</span>
            <span>День</span>
            <span>Результат</span>
            <span>Длит.</span>
            <span>Игроки турнира</span>
            <span>Загружен</span>
            <span></span>
          </div>

          {matches.map((m) => {
            const isOpen = expandedId === m.match_id
            // undefined = not loaded / failed, null = loading, object = loaded
            const detail: MatchDetail | null | undefined = details[m.match_id]
            return (
              <div
                key={m.match_id}
                className={`rounded-2xl border transition-colors ${
                  isOpen
                    ? 'border-cyan/20 bg-white/[0.04]'
                    : 'border-white/[0.06] bg-white/[0.025] hover:bg-white/[0.04]'
                }`}
              >
                {/* Desktop row */}
                <div
                  onClick={() => toggle(m.match_id)}
                  className="hidden md:grid grid-cols-[auto_72px_120px_80px_1fr_115px_auto] gap-4
                             items-center px-4 py-3 cursor-pointer"
                >
                  {/* Match ID + external link */}
                  <a
                    href={`https://www.opendota.com/matches/${m.match_id}`}
                    target="_blank" rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-1.5 font-mono text-sm text-white/70
                               hover:text-cyan transition-colors"
                  >
                    #{m.match_id}
                    <ExternalLink size={11} className="opacity-50" />
                  </a>

                  {/* Day badge */}
                  <div>
                    {m.day ? (
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-lg border ${
                        m.day === 1
                          ? 'border-yellow-400/20 bg-yellow-400/10 text-yellow-300'
                          : 'border-cyan/20 bg-cyan/10 text-cyan'
                      }`}>
                        День {m.day}
                      </span>
                    ) : (
                      <span className="text-white/20 text-xs">—</span>
                    )}
                  </div>

                  {/* Result */}
                  <div>
                    {m.radiant_win === null ? (
                      <span className="text-white/20 text-xs">—</span>
                    ) : (
                      <span className={`text-xs font-semibold ${
                        m.radiant_win ? 'text-green-400' : 'text-red-400'
                      }`}>
                        {m.radiant_win ? '🟢 Radiant' : '🔴 Dire'}
                      </span>
                    )}
                  </div>

                  {/* Duration */}
                  <div className="flex items-center gap-1 text-sm text-white/50">
                    <Clock size={12} />
                    {fmtDuration(m.duration)}
                  </div>

                  {/* Players */}
                  <div className="flex flex-wrap gap-1.5">
                    {m.players.length === 0 ? (
                      <span className="text-white/20 text-xs italic">нет совпадений</span>
                    ) : (
                      m.players.map((nick) => (
                        <span
                          key={nick}
                          className="text-[11px] px-2 py-0.5 rounded-md
                                     bg-white/[0.06] border border-white/10 text-white/60"
                        >
                          {nick}
                        </span>
                      ))
                    )}
                  </div>

                  {/* Synced-at date */}
                  <div className="text-[11px] text-white/35 tabular-nums whitespace-nowrap">
                    {fmtTime(m.synced_at)}
                  </div>

                  {/* Expand chevron */}
                  <ChevronDown
                    size={16}
                    className={`text-white/30 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </div>

                {/* Mobile card */}
                <div
                  onClick={() => toggle(m.match_id)}
                  className="md:hidden px-4 py-3 space-y-2.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <a
                      href={`https://www.opendota.com/matches/${m.match_id}`}
                      target="_blank" rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1.5 font-mono text-sm text-white/70
                                 hover:text-cyan transition-colors"
                    >
                      #{m.match_id}
                      <ExternalLink size={11} className="opacity-50" />
                    </a>
                    <div className="flex items-center gap-2">
                      {m.day && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                          m.day === 1
                            ? 'border-yellow-400/20 bg-yellow-400/10 text-yellow-300'
                            : 'border-cyan/20 bg-cyan/10 text-cyan'
                        }`}>
                          Д{m.day}
                        </span>
                      )}
                      <span className={`text-xs font-semibold ${
                        m.radiant_win ? 'text-green-400' : 'text-red-400'
                      }`}>
                        {m.radiant_win ? 'Radiant' : 'Dire'}
                      </span>
                      <span className="text-xs text-white/40 flex items-center gap-1">
                        <Clock size={11} />
                        {fmtDuration(m.duration)}
                      </span>
                      <ChevronDown
                        size={15}
                        className={`text-white/30 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </div>
                  </div>

                  {m.players.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.players.map((nick) => (
                        <span
                          key={nick}
                          className="text-[11px] px-2 py-0.5 rounded-md
                                     bg-white/[0.06] border border-white/10 text-white/60"
                        >
                          {nick}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="text-[10px] text-white/20">
                    Загружен: {fmtTime(m.synced_at)}
                  </div>
                </div>

                {/* Expanded scoreboard */}
                {isOpen && (
                  <div className="border-t border-white/[0.06] px-4 py-4">
                    {detail === undefined ? (
                      <div className="flex items-center justify-center py-6 text-red-400/60 text-xs">
                        Не удалось загрузить статистику
                      </div>
                    ) : detail === null ? (
                      <div className="flex items-center justify-center py-6 text-white/30">
                        <Loader2 size={20} className="animate-spin" />
                      </div>
                    ) : detail.players.length === 0 ? (
                      <div className="flex items-center justify-center py-6 text-white/30 text-xs">
                        Нет данных по игрокам
                      </div>
                    ) : (
                      <div className="grid md:grid-cols-2 gap-x-6 gap-y-4">
                        <TeamBoard
                          title="Radiant"
                          win={detail.radiant_win}
                          players={detail.players.filter(p => p.is_radiant)}
                        />
                        <TeamBoard
                          title="Dire"
                          win={detail.radiant_win === null ? null : !detail.radiant_win}
                          players={detail.players.filter(p => !p.is_radiant)}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}

          <p className="text-[11px] text-white/20 text-right pt-1">
            {matches.length} {matches.length === 1 ? 'матч' : matches.length < 5 ? 'матча' : 'матчей'}
          </p>
        </div>
      )}
    </div>
  )
}
