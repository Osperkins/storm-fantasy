import { Lock } from 'lucide-react'
import { useFantasyStore } from '../../store/fantasyStore'
import { isFantasyLockedForDay } from '../../config/tournament'
import { useTournamentStore } from '../../store/tournamentStore'

export default function DaySwitcher() {
  const currentDay    = useFantasyStore((s) => s.currentDay)
  const setCurrentDay = useFantasyStore((s) => s.setCurrentDay)
  // Subscribe reactively so the lock icon updates immediately after admin toggles.
  const adminLocked   = useTournamentStore((s) => s.fantasyLocked)

  return (
    <div className="flex items-center gap-3 mt-3 flex-wrap">
      {([1, 2] as const).map((day) => {
        const active = currentDay === day
        // Combine admin toggle (reactive) with time-based lock.
        const locked = adminLocked || isFantasyLockedForDay(day)

        return (
          <button
            key={day}
            onClick={() => setCurrentDay(day)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-semibold transition-all ${
              active
                ? 'border-cyan/30 bg-cyan/15 text-cyan'
                : 'border-white/10 bg-white/5 text-white/50 hover:text-white/80'
            }`}
          >
            День {day}
            {locked && <Lock size={12} className="text-red-400" />}
          </button>
        )
      })}
    </div>
  )
}
