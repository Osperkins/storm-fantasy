import { useState, useCallback, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Clock, Lock } from 'lucide-react'
import { useT } from '../../i18n'
import DaySwitcher from '../../components/fantasy/DaySwitcher'
import PlayerGrid from '../../components/fantasy/PlayerGrid'
import RosterPanel from '../../components/roster/RosterPanel'
import { useFantasyStore } from '../../store/fantasyStore'
import { selectTotalMMR, selectTotalPoints } from '../../store/fantasyStore'
import { isFantasyLockedForDay, msUntilLock } from '../../config/tournament'
import { useTournamentStore } from '../../store/tournamentStore'

// ── Small header countdown ───────────────────────────────────────────
function LockCountdown({ day }: { day: 1 | 2 }) {
  const { t } = useT()
  const [ms, setMs] = useState<number | null>(() => msUntilLock(day))
  useTournamentStore()

  useEffect(() => {
    setMs(msUntilLock(day))
    const id = setInterval(() => setMs(msUntilLock(day)), 1000)
    return () => clearInterval(id)
  }, [day])

  if (ms === null || ms <= 0) return null

  const totalSecs = Math.floor(ms / 1000)
  const days  = Math.floor(totalSecs / 86400)
  const hours = Math.floor((totalSecs % 86400) / 3600)
  const mins  = Math.floor((totalSecs % 3600) / 60)
  const secs  = totalSecs % 60
  const pad   = (n: number) => String(n).padStart(2, '0')

  const timeStr = days > 0
    ? `${days}д ${pad(hours)}:${pad(mins)}:${pad(secs)}`
    : `${pad(hours)}:${pad(mins)}:${pad(secs)}`

  const urgent  = ms < 10 * 60 * 1000
  const warning = ms < 60 * 60 * 1000

  return (
    <div className={`rounded-2xl border px-4 py-2 flex items-center gap-2.5 transition-colors ${
      urgent
        ? 'border-red-400/30 bg-red-400/10 animate-pulse'
        : warning
          ? 'border-yellow-400/30 bg-yellow-400/10'
          : 'border-white/10 bg-white/5'
    }`}>
      <Clock size={14} className={urgent ? 'text-red-400' : warning ? 'text-yellow-400' : 'text-white/40'} />
      <div>
        <div className="text-[10px] text-white/40 uppercase tracking-wider leading-none mb-0.5">
          {t('fantasy_lock_label')}
        </div>
        <div className={`text-xl font-black tabular-nums leading-none ${
          urgent ? 'text-red-300' : warning ? 'text-yellow-300' : ''
        }`}>
          {timeStr}
        </div>
      </div>
    </div>
  )
}

// ── Big countdown replacing DashboardStats ───────────────────────────
function BigCountdown({ day }: { day: 1 | 2 }) {
  const [ms, setMs] = useState<number | null>(() => msUntilLock(day))
  useTournamentStore()

  useEffect(() => {
    setMs(msUntilLock(day))
    const id = setInterval(() => setMs(msUntilLock(day)), 1000)
    return () => clearInterval(id)
  }, [day])

  const locked = isFantasyLockedForDay(day)

  if (locked) {
    return (
      <div className="rounded-3xl border border-red-400/20 bg-red-400/5 px-6 py-5 flex items-center gap-4">
        <Lock size={28} className="text-red-400 flex-shrink-0" />
        <div>
          <div className="text-xl font-black text-red-300">Ростер заблокирован</div>
          <div className="text-sm text-white/40 mt-0.5">Приём составов на День {day} закрыт</div>
        </div>
      </div>
    )
  }

  if (ms === null) return null

  const totalSecs = Math.floor(ms / 1000)
  const d     = Math.floor(totalSecs / 86400)
  const h     = Math.floor((totalSecs % 86400) / 3600)
  const m     = Math.floor((totalSecs % 3600) / 60)
  const s     = totalSecs % 60
  const pad   = (n: number) => String(n).padStart(2, '0')

  const urgent  = ms < 10 * 60 * 1000
  const warning = ms < 60 * 60 * 1000

  const numCls = urgent ? 'text-red-300' : warning ? 'text-yellow-300' : 'text-white'
  const sepCls = urgent ? 'text-red-300/40' : warning ? 'text-yellow-300/40' : 'text-white/20'

  const units: Array<{ val: number; label: string }> = d > 0
    ? [{ val: d, label: 'дней' }, { val: h, label: 'часов' }, { val: m, label: 'минут' }, { val: s, label: 'секунд' }]
    : [{ val: h, label: 'часов' }, { val: m, label: 'минут' }, { val: s, label: 'секунд' }]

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
        До блокировки ростера — День {day}
      </div>

      <div className="flex items-end justify-center gap-1 md:gap-3">
        {units.map(({ val, label }, i) => (
          <>
            <div key={label} className="flex flex-col items-center min-w-[3rem] md:min-w-[5rem]">
              <div className={`text-4xl md:text-6xl lg:text-7xl font-black tabular-nums leading-none ${numCls}`}>
                {pad(val)}
              </div>
              <div className="text-[9px] md:text-[11px] text-white/30 uppercase tracking-wider mt-1">{label}</div>
            </div>
            {i < units.length - 1 && (
              <div className={`text-4xl md:text-6xl lg:text-7xl font-black leading-none mb-5 ${sepCls}`}>:</div>
            )}
          </>
        ))}
      </div>
    </div>
  )
}

export default function FantasyPage() {
  const { t } = useT()
  const [playersCount, setPlayersCount] = useState(0)
  const [activeRole,   setActiveRole]   = useState<string | null>(null)

  const handleSlotClick = useCallback((role: string) => {
    setActiveRole((prev) => (prev === role ? null : role))
  }, [])
  const totalPoints = useFantasyStore(selectTotalPoints)
  const totalMMR    = useFantasyStore(selectTotalMMR)
  const currentDay  = useFantasyStore((s) => s.currentDay)
  useTournamentStore()
  const locked = isFantasyLockedForDay(currentDay as 1 | 2)

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-background text-white overflow-x-hidden"
    >
      {/* HEADER */}
      <header className="border-b border-white/5 px-4 py-3">
        <div className="max-w-[1450px] mx-auto flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-black">STORM FANTASY</h1>
            <p className="mt-1 text-sm text-white/50">Собери идеальный фэнтези-состав</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-2xl border border-orange/20 bg-orange/10 px-4 py-2">
              <div className="text-xs text-white/40">{t('fantasy_pts_label')}</div>
              <div className="text-xl font-black text-orange">{totalPoints}</div>
            </div>

            <div className="rounded-2xl border border-cyan/20 bg-cyan/10 px-4 py-2">
              <div className="text-xs text-white/40">{t('fantasy_mmr_label')}</div>
              <div className="text-xl font-black text-cyan">
                {totalMMR.toLocaleString()}/30,000
              </div>
            </div>

            {locked ? (
              <div className="rounded-2xl border border-red-400/20 bg-red-400/10 px-4 py-2 text-sm font-semibold text-red-300">
                {t('fantasy_locked')}
              </div>
            ) : (
              <>
                <LockCountdown day={currentDay as 1 | 2} />
                <div className="rounded-2xl border border-green-400/20 bg-green-400/10 px-4 py-2 text-sm font-semibold text-green-300">
                  {t('fantasy_open')}
                </div>
              </>
            )}
          </div>
        </div>
        <div className="max-w-[1450px] mx-auto">
          <DaySwitcher />
        </div>
      </header>

      {/* BIG COUNTDOWN (replaces DashboardStats) */}
      <section className="max-w-[1240px] mx-auto w-full px-4 pt-4">
        <BigCountdown day={currentDay as 1 | 2} />
      </section>

      {/* MAIN */}
      <div className="max-w-[1400px] mx-auto px-3 pb-8">
        <div className="mt-4">
          <RosterPanel activeFilterRole={activeRole} onSlotClick={handleSlotClick} />
        </div>

        <div className="mt-4 rounded-3xl border border-white/5 bg-black/10 backdrop-blur-xl overflow-hidden">
          <PlayerGrid onPlayersLoaded={setPlayersCount} externalRole={activeRole} />
        </div>
      </div>
    </motion.div>
  )
}
