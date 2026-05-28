import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Trash2, Loader2, X, RotateCcw } from 'lucide-react'
import toast from 'react-hot-toast'

// ── Types ──────────────────────────────────────────────────────────────────────

/** One rolled event option */
interface RollOption {
  event_id: number
  icon:     string
  name:     string
  type:     string
  pct:      number
}

/** Condition result for a (user_id, day, role) from event_results */
type CondMet = boolean | null   // null = pending

/** Per-role state: either old format (flat event) or new format (options + chosen) */
type RoleRoll =
  | RollOption                                                          // legacy flat format
  | { options: RollOption[]; chosen: RollOption | null }               // new 3-choice format

type RollEntry = {
  user_id:   string
  day:       1 | 2
  rolls:     Record<string, RoleRoll>
  rolled_at: string
}

// ── Helpers ────────────────────────────────────────────────────────────────────

const typeColors: Record<string, string> = {
  buff:    'text-green-400',
  debuff:  'text-red-400',
  neutral: 'text-white/40',
}

/** Normalise a role roll to the new format for display */
function getChosen(rr: RoleRoll): RollOption | null {
  if ('options' in rr) return rr.chosen
  return rr   // legacy: treat the flat event as chosen
}

function getOptionsCount(rr: RoleRoll): number {
  if ('options' in rr) return rr.options.length
  return 1
}

// ── Component ──────────────────────────────────────────────────────────────────

/** Sparse map of condition results: user_id → day → role → met */
type CondMap = Record<string, Record<number, Record<string, CondMet>>>

export function EventRollsManager() {
  const [rolls,    setRolls]    = useState<RollEntry[] | null>(null)
  const [loading,  setLoading]  = useState(false)
  const [clearing, setClearing] = useState<string>('')
  const [search,   setSearch]   = useState('')
  const [condMap,  setCondMap]  = useState<CondMap>({})

  const fetchConds = useCallback(async () => {
    // Load condition statuses for both days (best-effort — ignore errors)
    try {
      const [r1, r2] = await Promise.all([
        fetch('/api/events/condition-status?day=1', { credentials: 'include' }),
        fetch('/api/events/condition-status?day=2', { credentials: 'include' }),
      ])
      const built: CondMap = {}
      for (const [dayNum, res] of [[1, r1], [2, r2]] as [number, Response][]) {
        if (!res.ok) continue
        const entries: { user_id: string; roles: Record<string, { final_result: boolean | null }> }[] = await res.json()
        for (const e of entries) {
          if (!built[e.user_id]) built[e.user_id] = {}
          if (!built[e.user_id][dayNum]) built[e.user_id][dayNum] = {}
          for (const [role, cond] of Object.entries(e.roles)) {
            built[e.user_id][dayNum][role] = cond.final_result
          }
        }
      }
      setCondMap(built)
    } catch { /* ignore */ }
  }, [])

  const fetch_ = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/events/rolls', { credentials: 'include' })
      if (res.ok) setRolls(await res.json())
      else toast.error('Не удалось загрузить броски')
    } catch { toast.error('Ошибка сети') }
    finally  { setLoading(false) }
    fetchConds()
  }, [fetchConds])

  useEffect(() => { fetch_() }, [fetch_])

  const handleClearAll = async () => {
    if (!window.confirm('Удалить ВСЕ броски событий?\n\nВсе пользователи смогут бросить заново. Это действие необратимо.')) return
    setClearing('all')
    try {
      const res = await fetch('/api/events/rolls', { method: 'DELETE', credentials: 'include' })
      const d   = await res.json()
      if (res.ok) { toast.success(`Удалено ${d.deleted_rows} броска(ов)`); setRolls([]) }
      else toast.error('Ошибка')
    } catch { toast.error('Ошибка сети') }
    finally  { setClearing('') }
  }

  const handleClearUser = async (userId: string, day?: 1 | 2) => {
    const key = day ? `${userId}:${day}` : userId
    setClearing(key)
    try {
      const url = day
        ? `/api/events/rolls/${encodeURIComponent(userId)}?day=${day}`
        : `/api/events/rolls/${encodeURIComponent(userId)}`
      const res = await fetch(url, { method: 'DELETE', credentials: 'include' })
      const d   = await res.json()
      if (res.ok) {
        toast.success(`Бросок «${userId}»${day ? ` Д${day}` : ''} удалён`)
        setRolls((prev) => prev?.filter((r) =>
          day ? !(r.user_id === userId && r.day === day) : r.user_id !== userId
        ) ?? null)
      } else toast.error(d.detail ?? 'Ошибка')
    } catch { toast.error('Ошибка сети') }
    finally  { setClearing('') }
  }

  const filtered = search
    ? rolls?.filter((r) => r.user_id.toLowerCase().includes(search.toLowerCase()))
    : rolls

  const byUser = (filtered ?? []).reduce<Record<string, RollEntry[]>>((acc, r) => {
    ;(acc[r.user_id] ??= []).push(r)
    return acc
  }, {})

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-black flex items-center gap-2 flex-1">
          <RotateCcw size={20} className="text-purple-400" />
          Броски событий
          {rolls !== null && (
            <span className="text-sm font-normal text-white/40">{rolls.length} запис(ей)</span>
          )}
        </h2>
        <button
          onClick={handleClearAll}
          disabled={clearing === 'all' || !rolls?.length}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/25 text-red-400 text-sm font-bold hover:bg-red-500/20 transition-all disabled:opacity-40"
        >
          {clearing === 'all' ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
          Сбросить все
        </button>
        <button
          onClick={fetch_}
          disabled={loading}
          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white/50 text-sm hover:bg-white/10 transition-all disabled:opacity-40"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <p className="text-xs text-white/40">
        Каждый пользователь может бросить события для каждой роли отдельно. Здесь можно сбросить бросок конкретного пользователя, чтобы он смог сделать его заново.
      </p>

      {/* Search */}
      {(rolls?.length ?? 0) > 3 && (
        <div className="relative">
          <input
            type="text"
            placeholder="Поиск по нику…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-3 pr-8 py-2 rounded-xl border border-white/10 bg-white/5 text-sm placeholder-white/20 text-white focus:outline-none focus:border-purple-400/30"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/60">
              <X size={12} />
            </button>
          )}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-white/30 text-sm py-4 justify-center">
          <Loader2 size={16} className="animate-spin" /> Загрузка…
        </div>
      )}

      {!loading && rolls?.length === 0 && (
        <p className="text-center text-white/25 text-xs py-4">Никто ещё не бросал события</p>
      )}

      {/* Rolls grouped by user */}
      {!loading && Object.keys(byUser).length > 0 && (
        <div className="space-y-2">
          {Object.entries(byUser).map(([userId, userRolls]) => {
            const clearingUser = clearing === userId
            const sortedRolls  = [...userRolls].sort((a, b) => a.day - b.day)
            return (
              <div key={userId} className="rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden">
                <div className="flex items-center gap-3 px-4 py-2.5 border-b border-white/5">
                  <span className="font-bold text-sm flex-1">{userId}</span>
                  <div className="flex gap-1">
                    {sortedRolls.map((r) => (
                      <button
                        key={r.day}
                        disabled={clearing === `${userId}:${r.day}`}
                        onClick={() => handleClearUser(userId, r.day)}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400/80 text-xs font-bold hover:bg-red-500/20 transition-all disabled:opacity-40"
                      >
                        {clearing === `${userId}:${r.day}` ? <Loader2 size={11} className="animate-spin" /> : <X size={11} />}
                        Д{r.day}
                      </button>
                    ))}
                    <button
                      disabled={clearingUser}
                      onClick={() => handleClearUser(userId)}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/15 border border-red-500/25 text-red-400 text-xs font-bold hover:bg-red-500/25 transition-all disabled:opacity-40"
                    >
                      {clearingUser ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
                      Все
                    </button>
                  </div>
                </div>

                {sortedRolls.map((r) => (
                  <div key={r.day} className="px-4 py-2 border-b border-white/[0.03] last:border-0">
                    <div className="text-[10px] text-white/30 mb-1.5 font-bold uppercase tracking-wider">День {r.day}</div>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(r.rolls).map(([role, rr]) => {
                        const ev = getChosen(rr)
                        const cnt = getOptionsCount(rr)
                        const isPending = 'options' in rr && !rr.chosen
                        const met: CondMet = ev
                          ? (condMap[userId]?.[r.day]?.[role] ?? null)
                          : null
                        const metBadge = met === true
                          ? <span className="text-[9px] font-black text-green-400 leading-none">✓</span>
                          : met === false
                            ? <span className="text-[9px] font-black text-red-400 leading-none">✗</span>
                            : ev
                              ? <span className="text-[9px] font-black text-yellow-400/60 leading-none">?</span>
                              : null
                        return (
                          <div key={role} className="flex items-center gap-1.5 rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-1">
                            {ev ? (
                              <>
                                <span className="text-sm">{ev.icon}</span>
                                <span className="text-xs text-white/50">{role}</span>
                                <span className={`text-xs font-bold ${typeColors[ev.type] ?? 'text-white/40'}`}>
                                  {ev.type === 'debuff' ? '−' : '+'}{ev.pct}%
                                </span>
                                {metBadge}
                              </>
                            ) : (
                              <>
                                <span className="text-xs text-white/30">{role}</span>
                                {isPending && (
                                  <span className="text-[10px] text-yellow-400/70 font-bold">{cnt} вар. / не выбрано</span>
                                )}
                              </>
                            )}
                          </div>
                        )
                      })}
                    </div>
                    <div className="text-[10px] text-white/20 mt-1">
                      {new Date(r.rolled_at).toLocaleString('ru')}
                    </div>
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
