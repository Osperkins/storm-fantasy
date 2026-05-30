import { useState, useEffect, useCallback, useMemo } from 'react'
import { Star, RefreshCw, Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import { fetchPlayers } from '../../../api/playersApi'
import type { Player, PlayerRole } from '../../../types/player'

type DayTab = 1 | 2

const TOP_N = 15

const ROLE_COLORS: Record<PlayerRole, string> = {
  Carry:   'text-amber-300 bg-amber-400/10 border-amber-400/20',
  Mid:     'text-cyan bg-cyan/10 border-cyan/20',
  Offlane: 'text-green-300 bg-green-400/10 border-green-400/20',
  Support: 'text-purple-300 bg-purple-400/10 border-purple-400/20',
}

/**
 * Top fantasy players by points for a given tournament day.
 * Data comes from GET /api/players?day=N which returns all players
 * already sorted by fantasy_pts DESC — no extra backend needed.
 */
export function TopPlayersPanel() {
  const [players,  setPlayers]  = useState<Player[]>([])
  const [loading,  setLoading]  = useState(false)
  const [day,      setDay]      = useState<DayTab>(1)
  const [expanded, setExpanded] = useState(false)

  const load = useCallback(async (d: DayTab) => {
    setLoading(true)
    try {
      const data = await fetchPlayers(d)
      setPlayers(data)
    } catch {
      /* silent — API unavailable */
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(day) }, [day, load])

  const rows = useMemo(
    () => players.filter(p => (p.fantasyPoints ?? 0) > 0),
    [players],
  )

  const max     = rows[0]?.fantasyPoints ?? 0
  const visible = expanded ? rows : rows.slice(0, TOP_N)

  const handleDay = (d: DayTab) => {
    setDay(d)
    setExpanded(false)
  }

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl font-black flex items-center gap-2">
          <Star size={18} className="text-amber-300" />
          Топ игроков по очкам
        </h2>
        <button
          onClick={() => load(day)}
          disabled={loading}
          className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white/60
                     transition-colors disabled:opacity-40"
        >
          {loading
            ? <Loader2 size={12} className="animate-spin" />
            : <RefreshCw size={12} />}
          Обновить
        </button>
      </div>

      {/* Day toggle */}
      <div className="flex gap-1 rounded-2xl border border-white/5 bg-white/[0.02] p-1">
        {([1, 2] as DayTab[]).map(d => (
          <button
            key={d}
            onClick={() => handleDay(d)}
            className={`flex-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              day === d
                ? 'bg-cyan/15 text-cyan border border-cyan/20'
                : 'text-white/40 hover:text-white/70'
            }`}
          >
            День {d}
          </button>
        ))}
      </div>

      {/* Body */}
      {loading && rows.length === 0 ? (
        <p className="text-sm text-white/30 py-4 text-center">Загрузка…</p>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 p-8
                        text-center text-white/30 text-sm">
          Очки за День {day} ещё не начислены
        </div>
      ) : (
        <>
          <div className="space-y-2.5">
            {visible.map((p, i) => {
              const pts    = p.fantasyPoints ?? 0
              const barPct = max > 0 ? (pts / max) * 100 : 0
              const avatar = p.avatar ??
                `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(p.nickname)}`

              return (
                <div key={p.id} className="flex items-center gap-3">
                  {/* Rank */}
                  <span className="w-5 text-center text-sm font-black text-white/30 flex-shrink-0">
                    {i + 1}
                  </span>

                  {/* Avatar */}
                  <img
                    src={avatar}
                    alt=""
                    className="w-8 h-8 rounded-lg object-contain flex-shrink-0 bg-white/5"
                    onError={e => { e.currentTarget.style.visibility = 'hidden' }}
                  />

                  {/* Info + bar */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1 gap-2">
                      <span className="text-sm font-semibold text-white/80 truncate
                                       flex items-center gap-2 min-w-0">
                        <span className="truncate">{p.nickname}</span>
                        {p.team && (
                          <span className="text-white/30 text-xs truncate flex-shrink-0">
                            {p.team}
                          </span>
                        )}
                        {p.role && ROLE_COLORS[p.role as PlayerRole] && (
                          <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md
                                           border flex-shrink-0 ${ROLE_COLORS[p.role as PlayerRole]}`}>
                            {p.role}
                          </span>
                        )}
                      </span>
                      <span className="text-xs font-bold text-amber-300/90 flex-shrink-0 tabular-nums">
                        {pts.toFixed(1)} FP
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          i === 0
                            ? 'bg-gradient-to-r from-amber-400/70 to-yellow-300'
                            : 'bg-gradient-to-r from-amber-400/30 to-amber-300/60'
                        }`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {rows.length > TOP_N && (
            <button
              onClick={() => setExpanded(v => !v)}
              className="w-full flex items-center justify-center gap-2 py-2
                         text-xs text-white/40 hover:text-white/70 transition-colors"
            >
              {expanded
                ? <><ChevronUp size={13} /> Свернуть</>
                : <><ChevronDown size={13} /> Показать ещё {rows.length - TOP_N}</>}
            </button>
          )}
        </>
      )}
    </div>
  )
}
