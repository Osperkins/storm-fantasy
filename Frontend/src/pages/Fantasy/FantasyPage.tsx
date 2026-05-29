import { useState, useCallback, useEffect, useRef, Fragment } from 'react'
import { motion } from 'framer-motion'
import { Clock, Lock, Bell, Check } from 'lucide-react'
import DaySwitcher from '../../components/fantasy/DaySwitcher'
import PlayerGrid from '../../components/fantasy/PlayerGrid'
import RosterPanel from '../../components/roster/RosterPanel'
import EventRollSection from '../../components/fantasy/EventRollSection'
import { useFantasyStore } from '../../store/fantasyStore'
import { isFantasyLockedForDay, msUntilLock } from '../../config/tournament'
import { useTournamentStore } from '../../store/tournamentStore'
import { useT } from '../../i18n'

// ── Deadline reminder button ────────────────────────────────────────
const THIRTY_MIN = 30 * 60 * 1000

function ReminderButton({ ms, day }: { ms: number; day: 1 | 2 }) {
  const { t }                        = useT()
  const [status, setStatus]          = useState<'idle' | 'set' | 'denied' | 'unsupported'>('idle')
  const timerRef                     = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Clean up timeout on unmount
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current) }, [])

  if (!('Notification' in window)) return null   // not supported (old browsers)
  if (ms <= THIRTY_MIN) return null               // already within 30 min — no point
  if (ms <= 0) return null                        // locked

  const handleRemind = async () => {
    if (Notification.permission === 'denied') { setStatus('denied'); return }

    const perm = Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission()

    if (perm !== 'granted') { setStatus('denied'); return }

    const delay = ms - THIRTY_MIN
    timerRef.current = setTimeout(() => {
      new Notification(t('reminder_notif_title', { day: String(day) }), {
        body: t('reminder_notif_body'),
        icon: '/logo.png',
      })
    }, delay)
    setStatus('set')
  }

  if (status === 'set') {
    return (
      <div className="flex items-center gap-1.5 text-xs text-green-400/70 font-semibold">
        <Check size={11} /> {t('reminder_set')}
      </div>
    )
  }

  if (status === 'denied') {
    return (
      <div className="text-[10px] text-red-400/60">
        {t('reminder_denied')}
      </div>
    )
  }

  return (
    <button
      onClick={handleRemind}
      className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white/60 transition-colors"
    >
      <Bell size={11} /> {t('reminder_btn')}
    </button>
  )
}

// ── Big countdown ────────────────────────────────────────────────────
function BigCountdown({ day }: { day: 1 | 2 }) {
  const { t }      = useT()
  const [ms, setMs] = useState<number | null>(() => msUntilLock(day))
  // Subscribe only to the field we care about — avoids re-rendering on
  // unrelated store mutations (e.g. fetchTournamentStatus polling).
  const adminLocked = useTournamentStore((s) => s.fantasyLocked)

  useEffect(() => {
    setMs(msUntilLock(day))
    const id = setInterval(() => setMs(msUntilLock(day)), 1000)
    return () => clearInterval(id)
  }, [day])

  // adminLocked is reactive (selector); also check the time-based lock.
  const locked = adminLocked || isFantasyLockedForDay(day)

  if (locked) {
    return (
      <div className="rounded-3xl border border-red-400/20 bg-red-400/5 px-6 py-5 flex items-center gap-4">
        <Lock size={28} className="text-red-400 flex-shrink-0" />
        <div>
          <div className="text-xl font-black text-red-300">{t('roster_locked')}</div>
          <div className="text-sm text-white/40 mt-0.5">{t('roster_locked_day_sub', { day: String(day) })}</div>
        </div>
      </div>
    )
  }

  if (ms === null) return null

  const totalSecs = Math.floor(ms / 1000)
  const d   = Math.floor(totalSecs / 86400)
  const h   = Math.floor((totalSecs % 86400) / 3600)
  const m   = Math.floor((totalSecs % 3600) / 60)
  const s   = totalSecs % 60
  const pad = (n: number) => String(n).padStart(2, '0')

  const urgent  = ms < 10 * 60 * 1000
  const warning = ms < 60 * 60 * 1000

  const numCls = urgent ? 'text-red-300' : warning ? 'text-yellow-300' : 'text-white'
  const sepCls = urgent ? 'text-red-300/40' : warning ? 'text-yellow-300/40' : 'text-white/20'

  const units: Array<{ val: number; label: string }> = d > 0
    ? [
        { val: d, label: t('time_days')    },
        { val: h, label: t('time_hours')   },
        { val: m, label: t('time_minutes') },
        { val: s, label: t('time_seconds') },
      ]
    : [
        { val: h, label: t('time_hours')   },
        { val: m, label: t('time_minutes') },
        { val: s, label: t('time_seconds') },
      ]

  return (
    <div className={`rounded-3xl border px-6 py-5 transition-colors ${
      urgent
        ? 'border-red-400/30 bg-red-400/10 animate-pulse'
        : warning
          ? 'border-yellow-400/30 bg-yellow-400/10'
          : 'border-white/5 bg-black/20'
    }`}>
      <div className="text-xs font-bold text-white/35 uppercase tracking-widest mb-3 flex items-center gap-2">
        <Clock size={12} />
        {t('countdown_title', { day: String(day) })}
      </div>

      <div className="flex items-end justify-center gap-1 md:gap-3">
        {units.map(({ val, label }, i) => (
          <Fragment key={label}>
            <div className="flex flex-col items-center min-w-[3rem] md:min-w-[5rem]">
              <div className={`text-4xl md:text-6xl lg:text-7xl font-black tabular-nums leading-none ${numCls}`}>
                {pad(val)}
              </div>
              <div className="text-[9px] md:text-[11px] text-white/30 uppercase tracking-wider mt-1">{label}</div>
            </div>
            {i < units.length - 1 && (
              <div className={`text-4xl md:text-6xl lg:text-7xl font-black leading-none mb-5 ${sepCls}`}>:</div>
            )}
          </Fragment>
        ))}
      </div>

      <div className="flex justify-center mt-3">
        <ReminderButton ms={ms} day={day} />
      </div>
    </div>
  )
}

export default function FantasyPage() {
  const [activeRole, setActiveRole] = useState<string | null>(null)

  const handleSlotClick = useCallback((role: string) => {
    setActiveRole((prev) => (prev === role ? null : role))
  }, [])
  const currentDay = useFantasyStore((s) => s.currentDay)

  // Reactive lock state for the roster panel: admin toggle (store) OR the
  // time-based lock crossing its deadline while the page is open. Re-checked
  // every second so the roster becomes read-only the moment the lock fires.
  const adminLocked = useTournamentStore((s) => s.fantasyLocked)
  const [locked, setLocked] = useState(() => isFantasyLockedForDay(currentDay as 1 | 2))
  useEffect(() => {
    const update = () => setLocked(isFantasyLockedForDay(currentDay as 1 | 2))
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [currentDay, adminLocked])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-background text-white overflow-x-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 pb-8 space-y-4 pt-4">
        {/* Day switcher */}
        <DaySwitcher />

        {/* Countdown */}
        <BigCountdown day={currentDay as 1 | 2} />

        {/* Roster slots */}
        <RosterPanel activeFilterRole={activeRole} onSlotClick={handleSlotClick} locked={locked} />

        {/* Event roll — independent of player selection, locked once done */}
        <EventRollSection day={currentDay as 1 | 2} />

        {/* Player grid */}
        <div className="rounded-3xl border border-white/5 bg-black/10 backdrop-blur-xl overflow-hidden">
          <PlayerGrid externalRole={activeRole} />
        </div>
      </div>
    </motion.div>
  )
}
