import { useMemo } from 'react'
import { Crown, Medal } from 'lucide-react'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import type { LeaderboardEntry } from '../../store/leaderboardStore'

function RankIcon({ rank }: { rank: number }) {
  if (rank === 1) return <Crown size={16} className="text-yellow-400" />
  if (rank === 2) return <Medal size={16} className="text-gray-300" />
  if (rank === 3) return <Medal size={16} className="text-amber-600" />
  return <span className="text-white/30 text-sm font-mono w-4 text-center">#{rank}</span>
}

function Row({ entry, position, activeTab }: {
  entry: LeaderboardEntry
  position: number
  activeTab: string
}) {
  const isTop3 = position <= 3
  const isPredictionsTab = activeTab === 'predictions'

  return (
    <div className={`flex items-center gap-4 p-4 rounded-2xl border transition-all ${
      isTop3 ? 'border-yellow-400/20 bg-yellow-400/5' : 'border-white/5 bg-white/[0.02] hover:bg-white/5'
    }`}>
      <div className="w-8 flex justify-center flex-shrink-0">
        <RankIcon rank={position} />
      </div>

      <img
        src={entry.avatar}
        alt={entry.login}
        className="w-10 h-10 rounded-full border border-white/10 bg-white/10 flex-shrink-0"
        onError={(e) => {
          e.currentTarget.style.display = 'none'
        }}
      />

      <div className="flex-1 min-w-0">
        <div className="font-bold truncate">{entry.login}</div>
        {!isPredictionsTab && entry.captainNickname && (
          <div className="text-xs text-white/30 truncate">⚔ {entry.captainNickname}</div>
        )}
      </div>

      {isPredictionsTab ? (
        <div className="text-right flex-shrink-0">
          <div className="text-xs text-white/30">Предсказания</div>
          <div className="text-xl font-black text-purple-400">{entry.predictionPoints.toFixed(0)}</div>
        </div>
      ) : (
        <>
          <div className="hidden sm:flex gap-6 text-sm">
            <div className="text-center">
              <div className="text-xs text-white/30">День 1</div>
              <div className={`font-semibold ${activeTab === 'day1' ? 'text-cyan' : 'text-white'}`}>
                {entry.day1Points.toFixed(1)}
              </div>
            </div>
            <div className="text-center">
              <div className="text-xs text-white/30">День 2</div>
              <div className={`font-semibold ${activeTab === 'day2' ? 'text-cyan' : 'text-white'}`}>
                {entry.day2Points.toFixed(1)}
              </div>
            </div>
          </div>

          <div className="text-right flex-shrink-0">
            <div className="text-xs text-white/30">Итого</div>
            <div className="text-xl font-black text-cyan">{entry.totalPoints.toFixed(1)}</div>
          </div>
        </>
      )}
    </div>
  )
}

export default function LeaderboardTable() {
  const entries   = useLeaderboardStore((s) => s.entries)
  const activeTab = useLeaderboardStore((s) => s.activeTab)

  const sorted = useMemo(() => {
    return [...entries].sort((a, b) => {
      if (activeTab === 'day1')        return b.day1Points       - a.day1Points
      if (activeTab === 'day2')        return b.day2Points       - a.day2Points
      if (activeTab === 'predictions') return b.predictionPoints - a.predictionPoints
      return b.totalPoints - a.totalPoints
    })
  }, [entries, activeTab])

  if (sorted.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-white/30">
        Результатов пока нет — таблица обновляется после матчей
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {sorted.map((entry, idx) => (
        <Row key={entry.id} entry={entry} position={idx + 1} activeTab={activeTab} />
      ))}
    </div>
  )
}
