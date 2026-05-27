/**
 * EventRollSection — shown on FantasyPage below RosterPanel.
 *
 * Before rolling : big "Roll Events" button with description.
 * After rolling  : 4 locked role cards (Carry / Mid / Offlane / Support).
 *
 * One roll per (user, day) — locked server-side.
 */
import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Dices, Lock, TrendingUp, TrendingDown, Loader2 } from 'lucide-react'
import axios from 'axios'
import { useT } from '../../i18n'

// ── Types ────────────────────────────────────────────────────────────────────

interface EventRoll {
  event_id: number
  icon:     string
  name:     string
  desc:     string
  type:     'buff' | 'debuff'
  pct:      number
}

type DayRolls = Record<string, EventRoll>  // { Carry, Mid, Offlane, Support }

interface RollsState {
  locked: boolean
  rolls:  DayRolls
}

// ── Role styling ─────────────────────────────────────────────────────────────

const ROLE_STYLE: Record<string, { border: string; bg: string; text: string; label: string }> = {
  Carry:   { border: 'border-orange/30',      bg: 'bg-orange/5',      text: 'text-orange',      label: 'Carry'   },
  Mid:     { border: 'border-purple-400/30',  bg: 'bg-purple-400/5',  text: 'text-purple-400',  label: 'Mid'     },
  Offlane: { border: 'border-red-400/30',     bg: 'bg-red-400/5',     text: 'text-red-400',     label: 'Offlane' },
  Support: { border: 'border-cyan/30',        bg: 'bg-cyan/5',        text: 'text-cyan',         label: 'Support' },
}

const ROLES = ['Carry', 'Mid', 'Offlane', 'Support']

// ── Spinner card (shown while rolling) ──────────────────────────────────────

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

// ── Locked event card ────────────────────────────────────────────────────────

function EventCard({ role, roll, delay }: { role: string; roll: EventRoll; delay: number }) {
  const { t } = useT()
  const rs     = ROLE_STYLE[role]
  const isBuff = roll.type === 'buff'

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.85, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
      className={`rounded-2xl border ${rs.border} ${rs.bg} p-4 space-y-3 relative overflow-hidden`}
    >
      {/* Subtle background glow */}
      <div
        className={`absolute inset-0 pointer-events-none opacity-20 ${
          isBuff ? 'bg-gradient-to-br from-green-500/20' : 'bg-gradient-to-br from-red-500/20'
        }`}
      />

      {/* Role label */}
      <div className={`text-[11px] font-bold uppercase tracking-widest ${rs.text}`}>{rs.label}</div>

      {/* Event icon + name */}
      <div className="flex items-center gap-2">
        <span className="text-2xl leading-none">{roll.icon}</span>
        <span className="font-black text-sm leading-tight">{roll.name}</span>
      </div>

      {/* Description */}
      <p className="text-xs text-white/50 leading-relaxed">{roll.desc}</p>

      {/* Bonus badge */}
      <div className={`flex items-center gap-1.5 text-sm font-black rounded-xl px-2.5 py-1.5 w-fit border ${
        isBuff
          ? 'bg-green-500/15 border-green-500/25 text-green-400'
          : 'bg-red-500/15 border-red-500/25 text-red-400'
      }`}>
        {isBuff
          ? <TrendingUp  size={13} />
          : <TrendingDown size={13} />
        }
        {isBuff
          ? t('event_roll_buff_label',   { pct: String(roll.pct) })
          : t('event_roll_debuff_label', { pct: String(roll.pct) })
        }
      </div>
    </motion.div>
  )
}

// ── Main component ───────────────────────────────────────────────────────────

interface Props {
  day: 1 | 2
}

export default function EventRollSection({ day }: Props) {
  const { t } = useT()

  const [state,          setState]          = useState<RollsState | null>(null)
  const [spinning,       setSpinning]       = useState(false)
  const [loadErr,        setLoadErr]        = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)

  // Load existing rolls on mount / day change.
  const loadRolls = useCallback(async () => {
    setLoadErr(false)
    setInitialLoading(true)
    try {
      const { data } = await axios.get<{ day1: RollsState | null; day2: RollsState | null }>(
        '/api/events/my-rolls',
      )
      const key = `day${day}` as 'day1' | 'day2'
      setState(data[key])
    } catch {
      setLoadErr(true)
    } finally {
      setInitialLoading(false)
    }
  }, [day])

  useEffect(() => {
    setState(null)
    loadRolls()
  }, [day, loadRolls])

  const handleRoll = async () => {
    if (spinning || state?.locked) return
    setSpinning(true)
    try {
      const { data } = await axios.post<RollsState>('/api/events/roll', { day })
      // Show spinner cards for 1.2 s then reveal.
      await new Promise(r => setTimeout(r, 1200))
      setState(data)
    } catch {
      setLoadErr(true)
    } finally {
      setSpinning(false)
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 backdrop-blur-xl p-5 space-y-5">

      {/* Header row */}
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

        {state?.locked && (
          <div className="flex items-center gap-1.5 text-xs text-white/30 border border-white/10 rounded-xl px-2.5 py-1.5">
            <Lock size={11} />
            {t('event_roll_locked')}
          </div>
        )}
      </div>

      {/* Error */}
      {loadErr && !spinning && !state && (
        <div className="text-center py-6 text-red-400/70 text-sm">{t('event_roll_load_err')}</div>
      )}

      {/* Roll button — shown when not yet rolled */}
      <AnimatePresence>
        {!state && !spinning && !loadErr && !initialLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center gap-4 py-4"
          >
            <div className="text-6xl select-none">🎲</div>
            <p className="text-sm text-white/40 text-center max-w-xs leading-relaxed">
              Брось события один раз — они применятся к каждой роли твоего ростера. Изменить нельзя.
            </p>
            <button
              onClick={handleRoll}
              className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-cyan/10 border border-cyan/25 text-cyan font-black text-sm hover:bg-cyan/20 hover:scale-105 active:scale-95 transition-all"
            >
              <Dices size={16} />
              {t('event_roll_btn')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Spinning cards */}
      {spinning && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {ROLES.map((role, i) => (
            <SpinCard key={role} role={role} delay={i * 0.08} />
          ))}
        </div>
      )}

      {/* Rolled & locked cards */}
      {state?.locked && !spinning && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {ROLES.map((role, i) => {
            const roll = state.rolls[role]
            if (!roll) return null
            return (
              <EventCard key={role} role={role} roll={roll} delay={i * 0.07} />
            )
          })}
        </div>
      )}

      {/* Loading spinner while fetching existing rolls */}
      {initialLoading && !spinning && (
        <div className="flex items-center justify-center py-8 text-white/20">
          <Loader2 size={20} className="animate-spin" />
        </div>
      )}
    </div>
  )
}
