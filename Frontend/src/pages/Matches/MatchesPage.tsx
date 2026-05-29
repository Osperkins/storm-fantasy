import { useEffect, useState } from 'react'
import { Swords, Clock, RefreshCw, ExternalLink, Loader2, Inbox } from 'lucide-react'

// ── Types ────────────────────────────────────────────────────────────────────

interface MatchRow {
  match_id:    number
  duration:    number | null
  radiant_win: boolean | null
  synced_at:   string | null
  day:         number | null
  players:     string[]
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

// ── Main Component ────────────────────────────────────────────────────────────

export default function MatchesPage() {
  const [matches,  setMatches]  = useState<MatchRow[]>([])
  const [loading,  setLoading]  = useState(true)
  const [error,    setError]    = useState<string | null>(null)
  const [refreshed, setRefreshed] = useState(false)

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
            Результаты загруженных матчей турнира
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
          <div className="hidden md:grid grid-cols-[auto_80px_130px_90px_1fr] gap-4
                          px-4 py-1.5 text-[11px] font-semibold text-white/25 uppercase tracking-wider">
            <span>Match ID</span>
            <span>День</span>
            <span>Результат</span>
            <span>Длит.</span>
            <span>Игроки турнира</span>
          </div>

          {matches.map((m) => (
            <div
              key={m.match_id}
              className="rounded-2xl border border-white/[0.06] bg-white/[0.025]
                         hover:bg-white/[0.04] transition-colors"
            >
              {/* Desktop row */}
              <div className="hidden md:grid grid-cols-[auto_80px_130px_90px_1fr] gap-4
                              items-center px-4 py-3">

                {/* Match ID + link */}
                <a
                  href={`https://www.opendota.com/matches/${m.match_id}`}
                  target="_blank" rel="noopener noreferrer"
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
              </div>

              {/* Mobile card */}
              <div className="md:hidden px-4 py-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <a
                    href={`https://www.opendota.com/matches/${m.match_id}`}
                    target="_blank" rel="noopener noreferrer"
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
                  {fmtTime(m.synced_at)}
                </div>
              </div>
            </div>
          ))}

          <p className="text-[11px] text-white/20 text-right pt-1">
            {matches.length} {matches.length === 1 ? 'матч' : matches.length < 5 ? 'матча' : 'матчей'}
          </p>
        </div>
      )}
    </div>
  )
}
