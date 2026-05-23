import { useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import DaySwitcher from '../../components/fantasy/DaySwitcher'
import PlayerGrid from '../../components/fantasy/PlayerGrid'
import RosterPanel from '../../components/roster/RosterPanel'
import DashboardStats from '../../components/dashboard/DashboardStats'
import { useFantasyStore } from '../../store/fantasyStore'
import { selectTotalMMR, selectTotalPoints } from '../../store/fantasyStore'
import { isFantasyLockedForDay } from '../../config/tournament'
import { useTournamentStore } from '../../store/tournamentStore'

export default function FantasyPage() {
  const [playersCount, setPlayersCount] = useState(0)
  const [activeRole,   setActiveRole]   = useState<string | null>(null)

  const handleSlotClick = useCallback((role: string) => {
    setActiveRole((prev) => (prev === role ? null : role))
  }, [])
  const totalPoints = useFantasyStore(selectTotalPoints)
  const totalMMR = useFantasyStore(selectTotalMMR)
  const currentDay = useFantasyStore((s) => s.currentDay)
  // Subscribing to tournamentStore ensures the badge re-renders on admin lock toggle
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
              <div className="text-xs text-white/40">Fantasy Points</div>
              <div className="text-xl font-black text-orange">{totalPoints}</div>
            </div>

            <div className="rounded-2xl border border-cyan/20 bg-cyan/10 px-4 py-2">
              <div className="text-xs text-white/40">Team MMR</div>
              <div className="text-xl font-black text-cyan">
                {totalMMR.toLocaleString()}/30,000
              </div>
            </div>

            {locked ? (
              <div className="rounded-2xl border border-red-400/20 bg-red-400/10 px-4 py-2 text-sm font-semibold text-red-300">
                🔒 Заявки закрыты
              </div>
            ) : (
              <div className="rounded-2xl border border-green-400/20 bg-green-400/10 px-4 py-2 text-sm font-semibold text-green-300">
                ✅ Заявки открыты
              </div>
            )}
          </div>
        </div>
        <div className="max-w-[1450px] mx-auto">
          <DaySwitcher />
        </div>
      </header>

      {/* DASHBOARD */}
      <section className="max-w-[1240px] mx-auto w-full px-4 pt-4">
        <DashboardStats totalPlayers={playersCount} />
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