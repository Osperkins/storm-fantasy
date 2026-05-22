import { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import { useFantasyStore } from '../../store/fantasyStore'
import { msUntilLock, isFantasyLockedForDay } from '../../config/tournament'

function formatCountdown(ms: number): string {
  if (ms <= 0) return 'Locked'
  const totalSeconds = Math.floor(ms / 1000)
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  if (h > 0) return `${h}h ${m}m ${s}s`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

function LockTimer({ day }: { day: 1 | 2 }) {
  const [ms, setMs] = useState<number | null>(() => msUntilLock(day))

  useEffect(() => {
    const initial = msUntilLock(day)
    if (initial === null) return // no lock date set — don't show timer

    setMs(initial)
    const interval = setInterval(() => {
      const remaining = msUntilLock(day)
      setMs(remaining)
      if (remaining !== null && remaining <= 0) clearInterval(interval)
    }, 1000)

    return () => clearInterval(interval)
  }, [day])

  if (ms === null) return null // lock date not configured yet

  const locked = ms <= 0
  const urgent = ms > 0 && ms < 5 * 60 * 1000 // last 5 minutes

  return (
    <div className={`flex items-center gap-1.5 text-xs font-semibold tabular-nums ${
      locked ? 'text-red-400' : urgent ? 'text-orange' : 'text-white/40'
    }`}>
      <Lock size={10} />
      {locked ? 'Roster locked' : `Locks in ${formatCountdown(ms)}`}
    </div>
  )
}

export default function DaySwitcher() {
  const currentDay  = useFantasyStore((s) => s.currentDay)
  const setCurrentDay = useFantasyStore((s) => s.setCurrentDay)

  return (
    <div className="flex items-center gap-3 mt-3 flex-wrap">
      {([1, 2] as const).map((day) => {
        const active = currentDay === day
        const locked = isFantasyLockedForDay(day)

        return (
          <div key={day} className="flex flex-col gap-1">
            <button
              onClick={() => setCurrentDay(day)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-semibold transition-all ${
                active
                  ? 'border-cyan/30 bg-cyan/15 text-cyan'
                  : 'border-white/10 bg-white/5 text-white/50 hover:text-white/80'
              }`}
            >
              Day {day}
              {locked && <Lock size={12} className="text-red-400" />}
            </button>

            {/* Countdown shown under the active day tab */}
            {active && <LockTimer day={day} />}
          </div>
        )
      })}
    </div>
  )
}