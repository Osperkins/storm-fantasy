/**
 * EventRollSection — shown on FantasyPage below RosterPanel.
 *
 * New behaviour (3-choice per role):
 *   1. Each role starts with a "Roll 3 options" button.
 *   2. After rolling: 3 choice cards appear — user picks one.
 *   3. After picking: the chosen event is shown locked.
 *
 * One roll-options + one pick per (user, day, role) — locked server-side.
 */
import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Dices, Lock, TrendingUp, TrendingDown, Loader2, CheckCircle2 } from 'lucide-react'
import axios from 'axios'
import { useT } from '../../i18n'

// ── Types ────────────────────────────────────────────────────────────────────

interface EventOption {
  event_id: number
  icon:     string
  name:     string
  desc:     string
  type:     'buff' | 'debuff' | 'neutral'
  pct:      number
}

/** Per-role state in the new format */
interface RoleState {
  options: EventOption[]
  chosen:  EventOption | null
}

/** Legacy flat format (one event direct) — for backwards compat */
type LegacyRoll = Omit<EventOption, 'event_id'> & { event_id: number }

type RoleRollRaw = RoleState | LegacyRoll

/** Full day state returned by my-rolls endpoint */
interface DayRolls {
  rolls: Record<string, RoleRollRaw>
}

// ── Role styling ─────────────────────────────────────────────────────────────

const ROLE_STYLE: Record<string, { border: string; bg: string; text: string; label: string }> = {
  Carry:   { border: 'border-orange/30',      bg: 'bg-orange/5',      text: 'text-orange',      label: 'Carry'   },
  Mid:     { border: 'border-purple-400/30',  bg: 'bg-purple-400/5',  text: 'text-purple-400',  label: 'Mid'     },
  Offlane: { border: 'border-red-400/30',     bg: 'bg-red-400/5',     text: 'text-red-400',     label: 'Offlane' },
  Support: { border: 'border-cyan/30',        bg: 'bg-cyan/5',        text: 'text-cyan',         label: 'Support' },
}

const ROLES = ['Carry', 'Mid', 'Offlane', 'Support']

// ── Helpers ──────────────────────────────────────────────────────────────────

function normaliseRole(raw: RoleRollRaw): RoleState {
  if ('options' in raw) return raw as RoleState
  // Legacy flat format: treat the single event as already-chosen
  const ev = raw as LegacyRoll
  return { options: [ev], chosen: ev }
}

// ── Sub-components ────────────────────────────────────────────────────────────

/** Spinner placeholder shown while rolling */
function SpinCard({ role, delay }: { role: string; delay: number }) {
  const rs = ROLE_STYLE[role]
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.85, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className={`rounded-2xl border ${rs.border} ${rs.bg} p-4 flex flex-col items-center gap-3`}
    >
      <div className={`text-xs font-bold uppercase tracking-widest ${rs.text}`}>{rs.label}</div>
      <div className="text-3xl animate-spin">🎲</div>
      <div className="h-3 w-24 rounded-full bg-white/10 animate-pulse" />
      <div className="h-2 w-16 rounded-full bg-white/5 animate-pulse" />
    </motion.div>
  )
}

/** Locked card after user has chosen */
function ChosenCard({ role, ev, delay }: { role: string; ev: EventOption; delay: number }) {
  const { t } = useT()
  const rs     = ROLE_STYLE[role]
  const isBuff = ev.type === 'buff'

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.85, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
      className={`rounded-2xl border ${rs.border} ${rs.bg} p-4 space-y-3 relative overflow-hidden`}
    >
      <div className={`absolute inset-0 pointer-events-none opacity-20 ${
        isBuff ? 'bg-gradient-to-br from-green-500/20' : 'bg-gradient-to-br from-red-500/20'
      }`} />
      <div className="flex items-center justify-between">
        <div className={`text-[11px] font-bold uppercase tracking-widest ${rs.text}`}>{rs.label}</div>
        <div className="flex items-center gap-1 text-[10px] text-white/30">
          <Lock size={9} /> выбрано
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-2xl leading-none">{ev.icon}</span>
        <span className="font-black text-sm leading-tight">{ev.name}</span>
      </div>
      <p className="text-xs text-white/50 leading-relaxed">{ev.desc}</p>
      <div className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 w-fit border ${
        isBuff
          ? 'bg-green-500/15 border-green-500/25 text-green-400'
          : 'bg-red-500/15 border-red-500/25 text-red-400'
      }`}>
        {isBuff ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
        <div className="flex flex-col leading-none">
          <span className="text-[11px] font-black uppercase tracking-wide">
            {isBuff ? t('event_roll_buff_label') : t('event_roll_debuff_label')}
          </span>
          <span className="text-[10px] font-semibold opacity-80 mt-0.5">
            {isBuff
              ? t('event_roll_buff_pct',   { pct: String(ev.pct) })
              : t('event_roll_debuff_pct', { pct: String(ev.pct) })}
          </span>
        </div>
      </div>
    </motion.div>
  )
}

/** 3-option picker shown after rolling, before choosing */
function OptionPicker({
  role,
  options,
  picking,
  onPick,
}: {
  role:    string
  options: EventOption[]
  picking: boolean
  onPick:  (ev: EventOption) => void
}) {
  const { t } = useT()
  const rs = ROLE_STYLE[role]

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl border ${rs.border} ${rs.bg} p-4 space-y-3`}
    >
      <div className="flex items-center justify-between">
        <div className={`text-[11px] font-bold uppercase tracking-widest ${rs.text}`}>{rs.label}</div>
        <div className="text-[10px] text-white/40">{t('event_roll_pick_hint')}</div>
      </div>

      <div className="space-y-2">
        {options.map((ev) => {
          const isBuff = ev.type === 'buff'
          return (
            <button
              key={ev.event_id}
              onClick={() => !picking && onPick(ev)}
              disabled={picking}
              className={`w-full text-left rounded-xl border p-3 transition-all group ${
                picking ? 'opacity-60 cursor-not-allowed' : 'hover:border-white/20 hover:bg-white/5 cursor-pointer'
              } ${isBuff ? 'border-green-500/15 bg-green-500/5' : 'border-red-500/15 bg-red-500/5'}`}
            >
              <div className="flex items-center gap-2">
                <span className="text-xl leading-none flex-shrink-0">{ev.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-sm truncate">{ev.name}</div>
                  <div className="text-xs text-white/40 truncate mt-0.5">{ev.desc}</div>
                </div>
                <div className={`flex-shrink-0 flex items-center gap-1 text-xs font-black ${
                  isBuff ? 'text-green-400' : 'text-red-400'
                }`}>
                  {isBuff ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                  {isBuff ? '+' : '−'}{ev.pct}%
                </div>
                <div className="flex-shrink-0 w-6 h-6 rounded-lg border border-white/10 bg-white/5 group-hover:border-white/30 group-hover:bg-white/10 flex items-center justify-center transition-all">
                  {picking ? <Loader2 size={10} className="animate-spin text-white/30" /> : null}
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </motion.div>
  )
}

/** "Not rolled yet" card with roll button */
function UnrolledCard({
  role,
  rolling,
  onRoll,
}: {
  role:    string
  rolling: boolean
  onRoll:  () => void
}) {
  const rs = ROLE_STYLE[role]
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`rounded-2xl border border-dashed ${rs.border} opacity-70 p-4 flex flex-col items-center gap-3`}
    >
      <div className={`text-[11px] font-bold uppercase tracking-widest ${rs.text}`}>{rs.label}</div>
      <div className="text-3xl select-none">🎲</div>
      <button
        onClick={onRoll}
        disabled={rolling}
        className={`flex items-center gap-1.5 px-4 py-2 rounded-xl border ${rs.border} bg-white/5 text-xs font-bold transition-all hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed ${rs.text}`}
      >
        {rolling
          ? <><Loader2 size={12} className="animate-spin" /> Бросаем…</>
          : <><Dices size={12} /> Бросить 3 варианта</>}
      </button>
    </motion.div>
  )
}

// ── Main component ───────────────────────────────────────────────────────────

interface Props {
  day: 1 | 2
}

export default function EventRollSection({ day }: Props) {
  const { t } = useT()

  /** null = not loaded yet; {} = loaded but nothing */
  const [roleStates,      setRoleStates]      = useState<Record<string, RoleState> | null>(null)
  const [rollingRole,     setRollingRole]      = useState<string | null>(null)
  const [pickingRole,     setPickingRole]      = useState<string | null>(null)
  const [loadErr,         setLoadErr]          = useState(false)
  const [initialLoading,  setInitialLoading]   = useState(true)

  // ── Load existing rolls on mount / day change ──────────────────────────
  const loadRolls = useCallback(async () => {
    setLoadErr(false)
    setInitialLoading(true)
    try {
      const { data } = await axios.get<{ day1: DayRolls | null; day2: DayRolls | null }>(
        '/api/events/my-rolls',
      )
      const key  = `day${day}` as 'day1' | 'day2'
      const day_ = data[key]
      if (!day_) {
        setRoleStates({})
      } else {
        const states: Record<string, RoleState> = {}
        for (const [role, raw] of Object.entries(day_.rolls)) {
          states[role] = normaliseRole(raw)
        }
        setRoleStates(states)
      }
    } catch {
      setLoadErr(true)
    } finally {
      setInitialLoading(false)
    }
  }, [day])

  useEffect(() => {
    setRoleStates(null)
    loadRolls()
  }, [day, loadRolls])

  // ── Roll 3 options for one role ────────────────────────────────────────
  const handleRollRole = async (role: string) => {
    if (rollingRole) return
    setRollingRole(role)
    try {
      const { data } = await axios.post<{ day: number; rolls: Record<string, RoleRollRaw> }>(
        '/api/events/roll',
        { day, role },
      )
      // Slight delay so spinner is visible
      await new Promise(r => setTimeout(r, 800))
      setRoleStates((prev) => {
        const next = { ...(prev ?? {}) }
        for (const [r, raw] of Object.entries(data.rolls)) {
          next[r] = normaliseRole(raw)
        }
        return next
      })
    } catch {
      setLoadErr(true)
    } finally {
      setRollingRole(null)
    }
  }

  // ── Pick one of the 3 options ──────────────────────────────────────────
  const handlePick = async (role: string, ev: EventOption) => {
    if (pickingRole) return
    setPickingRole(role)
    try {
      const { data } = await axios.post<{ ok: boolean; rolls: Record<string, RoleRollRaw> }>(
        '/api/events/pick',
        { day, role, event_id: ev.event_id },
      )
      setRoleStates(() => {
        const next: Record<string, RoleState> = {}
        for (const [r, raw] of Object.entries(data.rolls)) {
          next[r] = normaliseRole(raw)
        }
        return next
      })
    } catch {
      setLoadErr(true)
    } finally {
      setPickingRole(null)
    }
  }

  // ── Derived state ──────────────────────────────────────────────────────
  const allDone = roleStates !== null &&
    ROLES.every((r) => roleStates[r]?.chosen != null)

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 backdrop-blur-xl p-5 space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0">
            <Dices size={18} className="text-white/60" />
          </div>
          <div>
            <div className="font-black text-base">{t('event_roll_title')}</div>
            <div className="text-xs text-white/40 mt-0.5">{t('event_roll_subtitle')}</div>
          </div>
        </div>

        {allDone && (
          <div className="flex items-center gap-1.5 text-xs text-green-400 border border-green-500/20 bg-green-500/5 rounded-xl px-2.5 py-1.5">
            <CheckCircle2 size={11} />
            {t('event_roll_all_done')}
          </div>
        )}
      </div>

      {/* Error */}
      {loadErr && !initialLoading && (
        <div className="text-center py-6 text-red-400/70 text-sm">{t('event_roll_load_err')}</div>
      )}

      {/* Initial loading */}
      {initialLoading && (
        <div className="flex items-center justify-center py-8 text-white/20">
          <Loader2 size={20} className="animate-spin" />
        </div>
      )}

      {/* Description (before any rolls) */}
      <AnimatePresence>
        {!initialLoading && !loadErr && roleStates !== null && Object.keys(roleStates).length === 0 && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-sm text-white/40 text-center max-w-sm mx-auto leading-relaxed"
          >
            {t('event_roll_description')}
          </motion.p>
        )}
      </AnimatePresence>

      {/* Per-role grid */}
      {!initialLoading && !loadErr && roleStates !== null && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ROLES.map((role, i) => {
            const rs = roleStates[role]

            // Still rolling (spinner)
            if (rollingRole === role) {
              return <SpinCard key={role} role={role} delay={0} />
            }

            // Not rolled yet
            if (!rs) {
              return (
                <UnrolledCard
                  key={role}
                  role={role}
                  rolling={rollingRole === role}
                  onRoll={() => handleRollRole(role)}
                />
              )
            }

            // Options rolled, waiting to pick
            if (!rs.chosen) {
              return (
                <OptionPicker
                  key={role}
                  role={role}
                  options={rs.options}
                  picking={pickingRole === role}
                  onPick={(ev) => handlePick(role, ev)}
                />
              )
            }

            // Chosen and locked
            return (
              <ChosenCard
                key={role}
                role={role}
                ev={rs.chosen}
                delay={i * 0.06}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
