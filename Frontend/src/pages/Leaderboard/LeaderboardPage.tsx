import { useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import { RefreshCw } from 'lucide-react'
import LeaderboardTable from '../../components/leaderboard/LeaderboardTable'
import PredictionScorePanel from '../../components/leaderboard/PredictionScorePanel'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import { TOURNAMENT } from '../../config/tournament'

export default function LeaderboardPage() {
  const entries         = useLeaderboardStore((s) => s.entries)
  const activeTab       = useLeaderboardStore((s) => s.activeTab)
  const loading         = useLeaderboardStore((s) => s.loading)
  const error           = useLeaderboardStore((s) => s.error)
  const setTab          = useLeaderboardStore((s) => s.setTab)
  const fetchLeaderboard = useLeaderboardStore((s) => s.fetchLeaderboard)

  useEffect(() => {
    fetchLeaderboard()
  }, [fetchLeaderboard])

  // Compute leader for the currently-active tab so the stat card is consistent
  // with what the user sees in the sorted table.
  const leader = useMemo(() => {
    if (entries.length === 0) return '—'
    const sorted = [...entries].sort((a, b) => {
      if (activeTab === 'day1')        return b.day1Points       - a.day1Points
      if (activeTab === 'day2')        return b.day2Points       - a.day2Points
      if (activeTab === 'predictions') return b.predictionPoints - a.predictionPoints
      return b.totalPoints - a.totalPoints
    })
    return sorted[0]?.login ?? '—'
  }, [entries, activeTab])

  const TABS = [
    { key: 'total',       label: 'Итого'        },
    { key: 'day1',        label: 'День 1'       },
    { key: 'day2',        label: 'День 2'       },
    { key: 'predictions', label: 'Предсказания' },
  ] as const

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="p-4 md:p-6 max-w-[960px] mx-auto space-y-6"
    >
      {/* Header */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black">Лидерборд</h1>
          <p className="mt-2 text-white/40 text-sm">
            Лучшие фэнтези-менеджеры STORM FANTASY
          </p>
        </div>

        <button
          onClick={() => fetchLeaderboard(true)}
          disabled={loading}
          className="flex items-center gap-2 px-3 py-2 rounded-2xl border border-white/10 bg-white/5 text-white/50 text-sm hover:text-white hover:bg-white/10 transition-all disabled:opacity-40"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Обновить
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-center">
          <div className="text-xs text-white/40 mb-1">Участников</div>
          <div className="text-3xl font-black">{entries.length}</div>
        </div>
        <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-center">
          <div className="text-xs text-white/40 mb-1">Призовой фонд</div>
          <div className="text-3xl font-black text-orange">{TOURNAMENT.prizePool}</div>
        </div>
        <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-center">
          <div className="text-xs text-white/40 mb-1">Лидер</div>
          <div className="text-lg font-black text-cyan truncate">
            {leader}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-2xl bg-white/5 border border-white/5 w-fit">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-1.5 rounded-xl text-sm font-semibold transition-all ${
              activeTab === key
                ? 'bg-cyan/20 text-cyan border border-cyan/20'
                : 'text-white/40 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-400">
          Не удалось загрузить данные: {error}
          {entries.length > 0 && ' — показаны кэшированные результаты'}
        </div>
      )}

      {/* Table / Panel */}
      {activeTab === 'predictions' ? (
        // Show personal score breakdown + full ranked table so "my row" highlight
        // is visible on the Predictions tab just like on all other tabs.
        <div className="space-y-6">
          <PredictionScorePanel />
          <LeaderboardTable />
        </div>
      ) : loading && entries.length === 0 ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 rounded-2xl bg-white/[0.03] animate-pulse" />
          ))}
        </div>
      ) : (
        <LeaderboardTable />
      )}
    </motion.div>
  )
}
