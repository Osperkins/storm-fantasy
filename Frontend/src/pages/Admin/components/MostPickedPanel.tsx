import { useState, useEffect, useCallback, useMemo } from 'react'
import { Flame, RefreshCw, Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import toast from 'react-hot-toast'
import { fetchPlayers } from '../../../api/playersApi'
import type { Player, PlayerRole } from '../../../types/player'

type RosterRow = { user_id: string; day: number; player_nicknames: string[] }
type DayFilter = 'both' | 1 | 2

const TOP_N = 15

const ROLE_COLORS: Record<PlayerRole, string> = {
  Carry:   'text-amber-300 bg-amber-400/10 border-amber-400/20',
  Mid:     'text-cyan bg-cyan/10 border-cyan/20',
  Offlane: 'text-green-300 bg-green-400/10 border-green-400/20',
  Support: 'text-purple-300 bg-purple-400/10 border-purple-400/20',
}

function plural(n: number, one: string, few: string, many: string): string {
  const mod10  = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few
  return many
}

/**
 * Most-picked player cards across all submitted rosters.
 *
 * Counts how often each player appears in users' rosters, derived from
 * GET /api/leaderboard/admin/all-rosters (server-side aggregation across ALL
 * users — not the current browser's local snapshots). Player metadata
 * (avatar / team / role) is joined in from /api/players by nickname.
 *
 * A day filter (both / D1 / D2) lets the admin compare pick popularity per day.
 */
export function MostPickedPanel() {
  const [rosters,   setRosters]   = useState<RosterRow[] | null>(null)
  const [players,   setPlayers]   = useState<Player[]>([])
  const [loading,   setLoading]   = useState(false)
  const [dayFilter, setDayFilter] = useState<DayFilter>('both')
  const [expanded,  setExpanded]  = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [rRes, pl] = await Promise.all([
        fetch('/api/leaderboard/admin/all-rosters', { credentials: 'include' }),
        fetchPlayers(1).catch(() => [] as Player[]),
      ])
      if (!rRes.ok) { toast.error('Не удалось загрузить ростеры'); return }
      setRosters(await rRes.json() as RosterRow[])
      setPlayers(pl)
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const metaByNick = useMemo(() => {
    const m = new Map<string, Player>()
    for (const p of players) m.set(p.nickname, p)
    return m
  }, [players])

  const { rows, totalRosters, max } = useMemo(() => {
    if (!rosters) return { rows: [] as { nickname: string; count: number; meta: Player | null }[], totalRosters: 0, max: 0 }
    const filtered = dayFilter === 'both' ? rosters : rosters.filter((r) => r.day === dayFilter)
    const counts = new Map<string, number>()
    for (const r of filtered) {
      for (const nick of r.player_nicknames) {
        counts.set(nick, (counts.get(nick) ?? 0) + 1)
      }
    }
    const list = [...counts.entries()]
      .map(([nickname, count]) => ({ nickname, count, meta: metaByNick.get(nickname) ?? null }))
      .sort((a, b) => b.count - a.count || a.nickname.localeCompare(b.nickname))
    return { rows: list, totalRosters: filtered.length, max: list[0]?.count ?? 0 }
  }, [rosters, dayFilter, metaByNick])

  const visible = expanded ? rows : rows.slice(0, TOP_N)

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl font-black flex items-center gap-2">
          <Flame size={20} className="text-orange-400" />
          Кого чаще всего пикают
        </h2>
        <div className="flex items-center gap-3">
          <span className="text-xs text-white/40">
            {totalRosters} {plural(totalRosters, 'состав', 'состава', 'составов')}
          </span>
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white/60 transition-colors disabled:opacity-40"
          >
            {loading ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
            Обновить
          </button>
        </div>
      </div>

      {/* Day filter */}
      <div className="flex gap-1 rounded-2xl border border-white/5 bg-white/[0.02] p-1">
        {([
          { id: 'both' as DayFilter, label: 'Оба дня' },
          { id: 1      as DayFilter, label: 'День 1'  },
          { id: 2      as DayFilter, label: 'День 2'  },
        ]).map(({ id, label }) => (
          <button
            key={String(id)}
            onClick={() => { setDayFilter(id); setExpanded(false) }}
            className={`flex-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              dayFilter === id
                ? 'bg-cyan/15 text-cyan border border-cyan/20'
                : 'text-white/40 hover:text-white/70'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Body */}
      {loading && !rosters ? (
        <p className="text-sm text-white/30 py-4 text-center">Загрузка данных…</p>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-white/30 text-sm">
          Пока никто не собрал состав
        </div>
      ) : (
        <>
          <div className="space-y-2.5">
            {visible.map(({ nickname, count, meta }, i) => {
              const pct    = totalRosters > 0 ? (count / totalRosters) * 100 : 0
              const barPct = max > 0 ? (count / max) * 100 : 0
              const avatar = meta?.avatar ?? `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(nickname)}`
              const role   = meta?.role
              return (
                <div key={nickname} className="flex items-center gap-3">
                  <span className="w-5 text-center text-sm font-black text-white/30 flex-shrink-0">
                    {i + 1}
                  </span>
                  <img
                    src={avatar}
                    alt=""
                    className="w-8 h-8 rounded-lg object-contain flex-shrink-0 bg-white/5"
                    onError={(e) => { e.currentTarget.style.visibility = 'hidden' }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1 gap-2">
                      <span className="text-sm font-semibold text-white/80 truncate flex items-center gap-2 min-w-0">
                        <span className="truncate">{nickname}</span>
                        {meta?.team && <span className="text-white/30 text-xs truncate flex-shrink-0">{meta.team}</span>}
                        {role && (
                          <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md border flex-shrink-0 ${ROLE_COLORS[role]}`}>
                            {role}
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-white/40 flex-shrink-0 tabular-nums">
                        {count} · {pct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          i === 0
                            ? 'bg-gradient-to-r from-orange-400/70 to-amber-300'
                            : 'bg-gradient-to-r from-cyan/50 to-cyan/80'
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
              onClick={() => setExpanded((v) => !v)}
              className="w-full flex items-center justify-center gap-2 py-2 text-xs text-white/40 hover:text-white/70 transition-colors"
            >
              {expanded
                ? <><ChevronUp size={13} /> Свернуть</>
                : <><ChevronDown size={13} /> Показать ещё {rows.length - TOP_N}</>
              }
            </button>
          )}
        </>
      )}
    </div>
  )
}
