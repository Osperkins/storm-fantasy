import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { RefreshCw, Search, X } from 'lucide-react'
import LeaderboardTable from '../../components/leaderboard/LeaderboardTable'
import PredictionScorePanel from '../../components/leaderboard/PredictionScorePanel'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import { TOURNAMENT } from '../../config/tournament'
import { useT } from '../../i18n'

export default function LeaderboardPage() {
  const { t } = useT()
  const entries          = useLeaderboardStore((s) => s.entries)
  const activeTab        = useLeaderboardStore((s) => s.activeTab)
  const loading          = useLeaderboardStore((s) => s.loading)
  const error            = useLeaderboardStore((s) => s.error)
  const setTab           = useLeaderboardStore((s) => s.setTab)
  const fetchLeaderboard = useLeaderboardStore((s) => s.fetchLeaderboard)
  const lastFetchedAt    = useLeaderboardStore((s) => s.lastFetchedAt)

  const [search,      setSearch]      = useState('')
  const [rosterOnly,  setRosterOnly]  = useState(false)

  useEffect(() => {
    fetchLeaderboard()

    const tournamentStart = new Date('2026-05-30T09:00:00+03:00').getTime()
    const tournamentEnd   = new Date(TOURNAMENT.endDate).getTime()
    const now = Date.now()
    if (now >= tournamentStart && now < tournamentEnd) {
      const id = setInterval(() => fetchLeaderboard(), 2 * 60 * 1000)
      return () => clearInterval(id)
    }
  }, [fetchLeaderboard])

  const isLive = useMemo(() => {
    const start = new Date('2026-05-30T09:00:00+03:00').getTime()
    const end   = new Date(TOURNAMENT.endDate).getTime()
    const now   = Date.now()
    return now >= start && now < end
  }, [])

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

  const updatedLabel = useMemo(() => {
    if (lastFetchedAt === 0) return null
    const diffSec = Math.floor((Date.now() - lastFetchedAt) / 1000)
    if (diffSec < 60) return t('lb_updated_now')
    const mins = Math.floor(diffSec / 60)
    return t('lb_updated_ago', { n: String(mins) })
  }, [lastFetchedAt, loading, t])

  const TABS = [
    { key: 'total',       label: t('lb_tab_total')  },
    { key: 'day1',        label: t('lb_tab_day1')   },
    { key: 'day2',        label: t('lb_tab_day2')   },
    { key: 'predictions', label: t('lb_tab_preds')  },
  ] as const

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="p-4 md:p-6 max-w-5xl mx-auto space-y-6"
    >
      {/* Header */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black">{t('lb_title')}</h1>
          <p className="mt-2 text-white/40 text-sm">
            {t('lb_page_subtitle')}
          </p>
        </div>

        <div className="flex flex-col items-end gap-1">
          <button
            onClick={() => fetchLeaderboard(true)}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-2 rounded-2xl border border-white/10 bg-white/5 text-white/50 text-sm hover:text-white hover:bg-white/10 transition-all disabled:opacity-40"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            {t('btn_refresh')}
          </button>
          {updatedLabel && (
            <span className="text-[10px] text-white/25 tabular-nums">
              {updatedLabel}
            </span>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-center">
          <div className="text-xs text-white/40 mb-1">{t('participants')}</div>
          <div className="text-3xl font-black">{entries.length}</div>
        </div>
        <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-center">
          <div className="text-xs text-white/40 mb-1">{t('lb_prize_pool_label')}</div>
          <div className="text-3xl font-black text-orange">{TOURNAMENT.prizePool}</div>
        </div>
        <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-center">
          <div className="text-xs text-white/40 mb-1">{t('lb_leader')}</div>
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

      {/* Search + filter row */}
      <div className="flex gap-2 items-center">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/25 pointer-events-none" />
          <input
            type="text"
            placeholder={t('lb_search_placeholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-9 py-2.5 rounded-2xl border border-white/10 bg-white/5 text-sm placeholder-white/20 text-white focus:outline-none focus:border-cyan/30 focus:bg-white/[0.08] transition-all"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/60 transition-colors"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <button
          onClick={() => setRosterOnly((v) => !v)}
          className={`flex-shrink-0 px-3 py-2.5 rounded-2xl border text-xs font-semibold transition-all ${
            rosterOnly
              ? 'border-cyan/30 bg-cyan/10 text-cyan'
              : 'border-white/10 bg-white/5 text-white/40 hover:text-white/60'
          }`}
        >
          {t('lb_with_roster')}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-400">
          {t('lb_load_error')}: {error}
          {entries.length > 0 && ` ${t('lb_cached')}`}
        </div>
      )}

      {/* Table / Panel */}
      {activeTab === 'predictions' ? (
        <div className="space-y-6">
          <PredictionScorePanel />
          <LeaderboardTable search={search} rosterOnly={rosterOnly} />
        </div>
      ) : loading && entries.length === 0 ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 rounded-2xl bg-white/[0.03] animate-pulse" />
          ))}
        </div>
      ) : (
        <LeaderboardTable search={search} rosterOnly={rosterOnly} />
      )}
    </motion.div>
  )
}
