import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Loader2, CheckCircle, XCircle, RotateCcw, Zap, ChevronDown, ChevronUp } from 'lucide-react'
import toast from 'react-hot-toast'

// ── Types ──────────────────────────────────────────────────────────────────────

interface PlayerStats {
  kills:        number
  deaths:       number
  assists:      number
  last_hits:    number
  gpm:          number
  xpm:          number
  hero_damage:  number
  tower_damage: number
  healing:      number
}

interface EventInfo {
  event_id: number
  icon:     string
  name:     string
  desc:     string
  type:     'buff' | 'debuff' | 'neutral'
  pct:      number
}

/** Per-match breakdown inside a player entry */
interface MatchResult {
  match_id:    number
  stats:       PlayerStats
  fantasy_pts: number
  ai_result:   boolean | null   // from Claude AI evaluation
  auto_result: boolean | null   // best available (ai ?? lambda)
}

/** One player's individual condition result inside a role entry */
interface PlayerEntry {
  player_id:              number | null
  player_nickname:        string | null
  // Per-match breakdown (new API)
  has_auto_checker:       boolean
  matches:                MatchResult[]
  met_count:              number   // matches where condition was met (or override=true)
  total_count:            number
  manual_result:          boolean | null   // day-level admin override (covers ALL matches)
  final_result:           boolean | null
  source:                 'ai' | 'auto' | 'manual' | 'pending'
  // Legacy compat
  player_stats:           PlayerStats | null
  individual_auto_result: boolean | null
}

/** Per-role condition block returned by GET /api/events/condition-status */
interface RoleCondition {
  // Top-level backward-compat fields (first player, or OR of all)
  player_id:       number | null
  player_nickname: string | null
  player_stats:    PlayerStats | null
  players?:        PlayerEntry[]
  event:           EventInfo | null
  auto_result:     boolean | null
  manual_result:   boolean | null
  final_result:    boolean | null
  source:          'auto' | 'manual' | 'pending'
}

interface UserConditions {
  user_id: string
  roles:   Record<string, RoleCondition>
}

// ── Helpers ────────────────────────────────────────────────────────────────────

const ROLES = ['Carry', 'Mid', 'Offlane', 'Support']

function fmtStats(s: PlayerStats): string {
  const parts = [
    `K:${s.kills} D:${s.deaths} A:${s.assists}`,
    `GPM:${s.gpm}`,
  ]
  if (s.hero_damage > 0)  parts.push(`DMG:${(s.hero_damage / 1000).toFixed(1)}k`)
  if (s.healing > 0)      parts.push(`Heal:${(s.healing / 1000).toFixed(1)}k`)
  if (s.tower_damage > 0) parts.push(`Tower:${(s.tower_damage / 1000).toFixed(1)}k`)
  if (s.last_hits > 0)    parts.push(`LH:${s.last_hits}`)
  return parts.join(' · ')
}

// ── StatusBadge — takes per-player values directly ────────────────────────────

function StatusBadge({
  source, finalResult, compact = false,
}: {
  source: string; finalResult: boolean | null; compact?: boolean
}) {
  const isManual = source === 'manual'
  const isAi     = source === 'ai'
  const label    = isManual ? 'МАН' : isAi ? 'AI' : 'АВТО'

  if (finalResult === true) {
    return (
      <span className={`flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-lg border ${
        isManual
          ? 'bg-blue-500/15 border-blue-400/25 text-blue-300'
          : 'bg-green-500/15 border-green-400/25 text-green-300'
      }`}>
        <CheckCircle size={11} />
        {!compact && `${label} `}✓
      </span>
    )
  }
  if (finalResult === false) {
    return (
      <span className={`flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-lg border ${
        isManual
          ? 'bg-blue-500/15 border-blue-400/25 text-blue-300'
          : 'bg-red-500/15 border-red-400/25 text-red-300'
      }`}>
        <XCircle size={11} />
        {!compact && `${label} `}✗
      </span>
    )
  }
  return (
    <span className="flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-lg border bg-yellow-400/10 border-yellow-400/20 text-yellow-300">
      ? Вручную
    </span>
  )
}

// ── ConditionRow ───────────────────────────────────────────────────────────────

function ConditionRow({
  role, cond, userId, day,
  onResultChange,
}: {
  role:           string
  cond:           RoleCondition
  userId:         string
  day:            1 | 2
  onResultChange: (
    userId: string, day: 1 | 2, role: string,
    met: boolean | null, playerId: number | null
  ) => void
}) {
  // Track which player's buttons are currently loading: null = idle
  const [savingFor, setSavingFor] = useState<number | null>(null)

  const setResult = async (met: boolean | null, playerId: number | null) => {
    setSavingFor(playerId)
    try {
      const res = await fetch('/api/events/condition-result', {
        method:      'POST',
        credentials: 'include',
        headers:     { 'Content-Type': 'application/json' },
        body:        JSON.stringify({ user_id: userId, day, role, player_id: playerId, met }),
      })
      if (res.ok) {
        onResultChange(userId, day, role, met, playerId)
      } else {
        toast.error('Ошибка сохранения')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setSavingFor(null)
    }
  }

  const ev = cond.event
  if (!ev) {
    return (
      <div className="flex items-center gap-3 py-1.5 px-3 rounded-xl border border-white/[0.03] bg-white/[0.01]">
        <span className="w-20 text-xs font-bold text-white/30">{role}</span>
        <span className="text-xs text-white/20">— не выбрано событие</span>
      </div>
    )
  }

  const typeColor = ev.type === 'buff' ? 'text-green-400' : ev.type === 'debuff' ? 'text-red-400' : 'text-white/40'
  const sign      = ev.type === 'debuff' ? '−' : '+'

  // Resolve player list: use `players` array (new API), fall back to legacy single-player fields
  const players: PlayerEntry[] = cond.players?.length
    ? cond.players
    : cond.player_nickname
      ? [{
          player_id:              cond.player_id,
          player_nickname:        cond.player_nickname,
          has_auto_checker:       false,
          matches:                [],
          met_count:              cond.final_result === true ? 1 : 0,
          total_count:            0,
          player_stats:           cond.player_stats,
          individual_auto_result: cond.auto_result,
          manual_result:          cond.manual_result,
          final_result:           cond.final_result,
          source:                 cond.source === 'pending' ? 'pending' : cond.source as PlayerEntry['source'],
        }]
      : []

  const nicknameLine = players.length > 0
    ? players.map(p => p.player_nickname ?? '').filter(Boolean).join(' + ') || null
    : null

  const multiPlayer = players.length > 1

  return (
    <div className="py-2 px-3 rounded-xl border border-white/[0.04] bg-white/[0.02] space-y-1.5">
      {/* Top row: role label · player name(s) · event badge */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-20 text-xs font-black text-white/50 flex-shrink-0">{role}</span>

        {nicknameLine ? (
          <span className="text-xs font-semibold text-white/80">{nicknameLine}</span>
        ) : (
          <span className="text-xs text-white/25">нет игрока этой роли в ростере</span>
        )}

        <div className="flex items-center gap-1.5 ml-auto">
          <span className="text-base leading-none">{ev.icon}</span>
          <span className="text-xs font-semibold text-white/70 max-w-[120px] truncate">{ev.name}</span>
          <span className={`text-xs font-black ${typeColor}`}>{sign}{ev.pct}%</span>
        </div>
      </div>

      {/* Condition description */}
      <div className="text-[11px] text-white/35 italic pl-[88px]">{ev.desc}</div>

      {/* Per-player stats + controls */}
      <div className="pl-[88px] space-y-1.5">
        {players.length === 0 && (
          <span className="text-[11px] text-white/20">нет данных матча</span>
        )}

        {players.map((p, i) => {
          const isSaving = savingFor === p.player_id
          const pManual  = p.manual_result

          return (
            <div key={p.player_id ?? i} className={`space-y-1 ${
              multiPlayer ? 'rounded-lg border border-white/[0.04] bg-white/[0.015] px-2 py-1.5' : ''
            }`}>
              {/* Nickname + match summary when multiple players share the role */}
              {multiPlayer && (
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[10px] text-white/50 font-bold">{p.player_nickname}</span>
                  <span className="text-[10px] text-white/30">
                    {p.met_count}/{p.total_count} матч.
                  </span>
                </div>
              )}

              {/* Per-match rows */}
              {p.matches.length > 0 ? (
                <div className="space-y-0.5">
                  {p.matches.map((m) => {
                    const effectiveResult = pManual !== null ? pManual : m.auto_result
                    const matchSource     = pManual !== null ? 'manual' : (m.ai_result !== null ? 'ai' : 'auto')
                    return (
                      <div key={m.match_id} className="flex flex-wrap items-center gap-1.5 py-0.5">
                        <span className="text-[10px] text-white/25 font-mono flex-shrink-0 w-[66px]">
                          #{String(m.match_id).slice(-6)}
                        </span>
                        <span className="text-[11px] text-white/35 font-mono flex-1 min-w-0 truncate">
                          {fmtStats(m.stats)}
                        </span>
                        <StatusBadge source={matchSource} finalResult={effectiveResult} compact />
                      </div>
                    )
                  })}
                </div>
              ) : (
                <span className="text-[11px] text-white/20">нет данных матча — загрузи матч во вкладке «Матчи»</span>
              )}

              {/* Day-level override controls */}
              <div className="flex items-center gap-1.5 pt-0.5">
                {!multiPlayer && p.matches.length > 0 && (
                  <span className="text-[10px] text-white/30 flex-1">
                    {p.met_count}/{p.total_count} матч. выполнено
                  </span>
                )}
                <div className="flex items-center gap-1 ml-auto">
                  <button
                    disabled={isSaving || pManual === true}
                    onClick={() => setResult(true, p.player_id)}
                    title="Override: считать выполненным во всех матчах"
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition-all
                      bg-green-500/10 border-green-500/20 text-green-400 hover:bg-green-500/20
                      disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    {isSaving ? <Loader2 size={10} className="animate-spin" /> : <CheckCircle size={10} />}
                    Да
                  </button>

                  <button
                    disabled={isSaving || pManual === false}
                    onClick={() => setResult(false, p.player_id)}
                    title="Override: считать не выполненным"
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition-all
                      bg-red-500/10 border-red-500/20 text-red-400 hover:bg-red-500/20
                      disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <XCircle size={10} />
                    Нет
                  </button>

                  {pManual !== null && (
                    <button
                      disabled={isSaving}
                      onClick={() => setResult(null, p.player_id)}
                      title="Сбросить override — вернуть AI результат"
                      className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition-all
                        bg-white/5 border-white/10 text-white/40 hover:bg-white/10
                        disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <RotateCcw size={10} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

export function EventConditionsPanel() {
  const [day,         setDay]         = useState<1 | 2>(1)
  const [data,        setData]        = useState<UserConditions[] | null>(null)
  const [loading,     setLoading]     = useState(false)
  const [autoRunning, setAutoRunning] = useState(false)
  const [recalcing,   setRecalcing]   = useState(false)
  const [expanded,    setExpanded]    = useState<Record<string, boolean>>({})

  const fetchData = useCallback(async (d = day) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/events/condition-status?day=${d}`, { credentials: 'include' })
      if (res.ok) setData(await res.json())
      else toast.error('Не удалось загрузить статусы условий')
    } catch { toast.error('Ошибка сети') }
    finally  { setLoading(false) }
  }, [day])

  useEffect(() => { fetchData(day) }, [day]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleAutoCheck = async () => {
    setAutoRunning(true)
    try {
      const res = await fetch(`/api/events/auto-check?day=${day}`, { method: 'POST', credentials: 'include' })
      const d   = await res.json()
      if (res.ok) {
        toast.success(`Авто-проверка: ${d.checked} проверено, ${d.skipped_no_checker} ручных, ${d.skipped_manual_override} уже вручную`)
        fetchData(day)
      } else {
        toast.error(d.detail ?? 'Ошибка авто-проверки')
      }
    } catch { toast.error('Ошибка сети') }
    finally  { setAutoRunning(false) }
  }

  const handleRecalculate = async () => {
    setRecalcing(true)
    try {
      const res = await fetch('/api/leaderboard/admin/recalculate', { method: 'POST', credentials: 'include' })
      const d   = await res.json()
      if (res.ok) {
        const msg = d.skipped_days?.length
          ? `⚠️ Пропущено: дни ${d.skipped_days.join(', ')} — нет данных матча`
          : `✅ Пересчитано: дни ${d.updated_days?.join(', ')}`
        toast(msg, { duration: 5000 })
      } else {
        toast.error(d.detail ?? 'Ошибка пересчёта')
      }
    } catch { toast.error('Ошибка сети') }
    finally  { setRecalcing(false) }
  }

  /**
   * Update the local state for a specific player's condition result
   * after the admin sets/resets it.
   */
  const handleResultChange = (
    userId:   string,
    _d:       1 | 2,
    role:     string,
    met:      boolean | null,
    playerId: number | null,
  ) => {
    setData((prev) => prev?.map((u) => {
      if (u.user_id !== userId) return u
      const roleCond = u.roles[role]
      if (!roleCond) return u

      // Update the targeted player entry
      const updatedPlayers: PlayerEntry[] = (roleCond.players ?? []).map((p) => {
        if (p.player_id !== playerId) return p
        const newManual = met
        const newSource: PlayerEntry['source'] =
          met !== null ? 'manual' : (p.individual_auto_result !== null ? 'auto' : 'pending')
        const newFinal = met !== null ? met : p.individual_auto_result
        return { ...p, manual_result: newManual, source: newSource, final_result: newFinal }
      })

      // Recompute top-level summary fields (OR of per-player finals)
      const finals  = updatedPlayers.map(p => p.final_result)
      const topFinal: RoleCondition['final_result'] =
        finals.includes(true)  ? true  :
        finals.includes(false) ? false : null
      const topSource: RoleCondition['source'] =
        updatedPlayers.some(p => p.source === 'manual') ? 'manual' :
        updatedPlayers.some(p => p.source === 'auto')   ? 'auto'   : 'pending'

      return {
        ...u,
        roles: {
          ...u.roles,
          [role]: {
            ...roleCond,
            players:      updatedPlayers,
            final_result: topFinal,
            source:       topSource,
            manual_result: updatedPlayers.length === 1 ? met : roleCond.manual_result,
          },
        },
      }
    }) ?? null)
  }

  // Summary counters — count per individual player (each support counted separately)
  const counts = data?.reduce(
    (acc, u) => {
      Object.values(u.roles).forEach((c) => {
        if (!c.event) return
        const list = c.players?.length ? c.players : null
        if (list) {
          list.forEach((p) => {
            acc.total++
            if (p.final_result === true)  acc.met++
            if (p.final_result === false) acc.notMet++
            if (p.final_result === null)  acc.pending++
          })
        } else {
          acc.total++
          if (c.final_result === true)  acc.met++
          if (c.final_result === false) acc.notMet++
          if (c.final_result === null)  acc.pending++
        }
      })
      return acc
    },
    { total: 0, met: 0, notMet: 0, pending: 0 },
  )

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-black flex items-center gap-2 flex-1">
          <Zap size={20} className="text-yellow-400" />
          Условия баффов/дебаффов
          {counts && counts.total > 0 && (
            <span className="text-sm font-normal text-white/40">
              {counts.met}✓ {counts.notMet}✗ {counts.pending}?
            </span>
          )}
        </h2>

        <button
          onClick={handleAutoCheck}
          disabled={autoRunning || loading}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-500/10 border border-purple-400/25 text-purple-300 text-sm font-bold hover:bg-purple-500/20 transition-all disabled:opacity-40"
        >
          {autoRunning ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          Авто-проверка
        </button>

        <button
          onClick={handleRecalculate}
          disabled={recalcing}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan/10 border border-cyan/25 text-cyan text-sm font-bold hover:bg-cyan/20 transition-all disabled:opacity-40"
        >
          {recalcing ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
          Пересчитать
        </button>

        <button
          onClick={() => fetchData(day)}
          disabled={loading}
          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white/50 text-sm hover:bg-white/10 transition-all disabled:opacity-40"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <p className="text-xs text-white/40">
        Авто-проверка считывает статы игроков и определяет выполнено ли условие.
        Два саппорта проверяются <span className="text-white/60 font-semibold">независимо</span> — один может получить бафф, другой нет.
        Нажми «Пересчитать» чтобы применить результаты к очкам.
      </p>

      {/* Day tabs */}
      <div className="flex gap-1 p-1 rounded-xl border border-white/5 bg-white/[0.02] w-fit">
        {([1, 2] as const).map((d) => (
          <button
            key={d}
            onClick={() => setDay(d)}
            className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${
              day === d
                ? 'bg-yellow-400/15 text-yellow-300 border border-yellow-400/20'
                : 'text-white/40 hover:text-white/70 hover:bg-white/5'
            }`}
          >
            День {d}
          </button>
        ))}
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-white/30 text-sm py-4 justify-center">
          <Loader2 size={16} className="animate-spin" /> Загрузка…
        </div>
      )}

      {!loading && data?.length === 0 && (
        <p className="text-center text-white/25 text-xs py-4">
          Никто не роллил события для дня {day}
        </p>
      )}

      {/* Per-user collapsible sections */}
      {!loading && (data?.length ?? 0) > 0 && (
        <div className="space-y-2">
          {data!.map((u) => {
            const isOpen   = expanded[u.user_id] !== false  // default: open
            const allRoles = ROLES.filter((r) => r in u.roles)

            // Count met/total per player (each support = separate unit)
            const { metCount, totalCount } = allRoles.reduce((acc, r) => {
              const c = u.roles[r]
              if (!c.event) return acc
              const list = c.players?.length ? c.players : null
              if (list) {
                acc.totalCount += list.length
                acc.metCount   += list.filter(p => p.final_result === true).length
              } else {
                acc.totalCount++
                if (c.final_result === true) acc.metCount++
              }
              return acc
            }, { metCount: 0, totalCount: 0 })

            return (
              <div key={u.user_id} className="rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden">
                <button
                  onClick={() => setExpanded((e) => ({ ...e, [u.user_id]: !isOpen }))}
                  className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-white/[0.03] transition-all text-left"
                >
                  <span className="font-bold text-sm flex-1">{u.user_id}</span>
                  <span className="text-xs text-white/40">{metCount}/{totalCount} выполнено</span>
                  {isOpen ? <ChevronUp size={14} className="text-white/30" /> : <ChevronDown size={14} className="text-white/30" />}
                </button>

                {isOpen && (
                  <div className="px-3 pb-3 space-y-1.5 border-t border-white/[0.03] pt-2">
                    {ROLES.map((role) => {
                      const cond = u.roles[role]
                      if (!cond) return null
                      return (
                        <ConditionRow
                          key={role}
                          role={role}
                          cond={cond}
                          userId={u.user_id}
                          day={day}
                          onResultChange={handleResultChange}
                        />
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
