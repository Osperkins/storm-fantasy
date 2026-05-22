import { motion } from 'framer-motion'
import { Crown, Medal, ChevronDown, ChevronUp, User } from 'lucide-react'
import { useState } from 'react'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import type { LeaderboardEntry, RosterSnapshot } from '../../store/leaderboardStore'

function RankIcon({ rank }: { rank: number }) {
  if (rank === 1) return <Crown size={16} className="text-yellow-400" />
  if (rank === 2) return <Medal size={16} className="text-gray-300" />
  if (rank === 3) return <Medal size={16} className="text-amber-600" />
  return <span className="text-white/30 text-sm font-mono">#{rank}</span>
}

function RosterDetails({ snapshot, label }: { snapshot: RosterSnapshot; label: string }) {
  return (
    <div className="p-3 rounded-xl bg-white/5 border border-white/5 space-y-1">
      <div className="text-xs text-white/40 font-semibold uppercase tracking-wider mb-2">{label}</div>
      {snapshot.playerNicknames.map((nick) => (
        <div key={nick} className="flex items-center gap-2 text-xs text-white/70">
          {nick === snapshot.captainNickname && (
            <Crown size={10} className="text-yellow-400 flex-shrink-0" />
          )}
          <span className={nick === snapshot.captainNickname ? 'text-yellow-300 font-semibold' : ''}>
            {nick}
          </span>
          {nick === snapshot.captainNickname && (
            <span className="text-yellow-300/40 text-[10px]">капитан</span>
          )}
        </div>
      ))}
      <div className="pt-1 border-t border-white/5 text-xs text-cyan font-bold">
        {snapshot.totalPoints.toFixed(1)} очков
      </div>
    </div>
  )
}

function EntryRow({ entry, rank, tab }: {
  entry: LeaderboardEntry
  rank: number
  tab: 'total' | 'day1' | 'day2'
}) {
  const [expanded, setExpanded] = useState(false)
  const isTop3 = rank <= 3
  const pts = tab === 'day1' ? entry.day1Points : tab === 'day2' ? entry.day2Points : entry.totalPoints

  return (
    <div className={`rounded-2xl border overflow-hidden transition-all ${
      isTop3 ? 'border-yellow-400/20 bg-yellow-400/5' : 'border-white/5 bg-white/[0.02]'
    }`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-4 p-4 hover:bg-white/5 transition-all text-left"
      >
        <div className="w-8 flex justify-center flex-shrink-0">
          <RankIcon rank={rank} />
        </div>
        <img
          src={entry.avatar}
          alt={entry.login}
          className="w-10 h-10 rounded-full border border-white/10 flex-shrink-0"
          onError={(e) => { e.currentTarget.style.display = 'none' }}
        />
        <div className="flex-1 min-w-0">
          <div className="font-bold truncate">{entry.login}</div>
          <div className="text-xs text-white/40">
            {[entry.day1 && 'День 1', entry.day2 && 'День 2'].filter(Boolean).join(' · ')}
          </div>
        </div>
        <div className="hidden sm:flex gap-4 text-sm flex-shrink-0">
          <div className="text-center">
            <div className="text-xs text-white/30">День 1</div>
            <div className="font-semibold">{entry.day1Points.toFixed(1)}</div>
          </div>
          <div className="text-center">
            <div className="text-xs text-white/30">День 2</div>
            <div className="font-semibold">{entry.day2Points.toFixed(1)}</div>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <div className="text-xs text-white/30">
            {tab === 'total' ? 'Итого' : tab === 'day1' ? 'День 1' : 'День 2'}
          </div>
          <div className="text-xl font-black text-cyan">{pts.toFixed(1)}</div>
        </div>
        <div className="text-white/30 flex-shrink-0">
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 grid sm:grid-cols-2 gap-3">
          {entry.day1 && <RosterDetails snapshot={entry.day1} label="Состав День 1" />}
          {entry.day2 && <RosterDetails snapshot={entry.day2} label="Состав День 2" />}
          {!entry.day1 && !entry.day2 && (
            <p className="text-xs text-white/30">Составы не сохранены</p>
          )}
        </div>
      )}
    </div>
  )
}

export default function LeaderboardPage() {
  const { activeTab, setTab, entries } = useLeaderboardStore()
  const sorted = [...entries].sort((a, b) => {
    if (activeTab === 'day1') return b.day1Points - a.day1Points
    if (activeTab === 'day2') return b.day2Points - a.day2Points
    return b.totalPoints - a.totalPoints
  })

  const tabs: { key: 'total' | 'day1' | 'day2'; label: string }[] = [
    { key: 'total', label: 'Общий' },
    { key: 'day1',  label: 'День 1' },
    { key: 'day2',  label: 'День 2' },
  ]

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 md:p-6 max-w-[900px] mx-auto"
    >
      <h1 className="text-4xl font-black mb-1">Лидерборд</h1>
      <p className="text-white/40 text-sm mb-6">Лучшие фэнтези-менеджеры STORM турнира</p>

      {/* Stats — FIX: updated prize pool */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-center">
          <div className="text-xs text-white/40">Участников</div>
          <div className="text-3xl font-black mt-1">{entries.length}</div>
        </div>
        <div className="rounded-2xl border border-orange/20 bg-orange/5 p-4 text-center">
          <div className="text-xs text-white/40">Призовой фонд</div>
          <div className="text-2xl font-black mt-1 text-orange">$1,300+</div>
        </div>
        <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-center">
          <div className="text-xs text-white/40">Статус</div>
          <div className="text-xl font-black mt-1 text-red-400">Закрыт</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-xl border text-sm font-semibold transition-all ${
              activeTab === key
                ? 'border-cyan/30 bg-cyan/10 text-cyan'
                : 'border-white/10 bg-white/5 text-white/50 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 p-12 text-center">
          <User size={32} className="mx-auto text-white/20 mb-3" />
          <p className="text-white/40">Пока никто не сохранил ростер</p>
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map((entry, i) => (
            <EntryRow key={entry.id} entry={entry} rank={i + 1} tab={activeTab} />
          ))}
        </div>
      )}
    </motion.div>
  )
}