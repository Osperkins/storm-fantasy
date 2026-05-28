import { useState, useCallback } from 'react'
import { ChevronDown, ChevronUp, Crown, AlertCircle, RefreshCw, Star } from 'lucide-react'
import { getUserRoster } from '../../../services/leaderboard/leaderboardApi'
import type { UserRosterDay } from '../../../services/leaderboard/leaderboardApi'
import type { LeaderboardEntry } from '../../../store/leaderboardStore'

export function ParticipantRow({ entry, rank }: { entry: LeaderboardEntry; rank: number }) {
  const [expanded,  setExpanded]  = useState(false)
  const [roster,    setRoster]    = useState<UserRosterDay[] | null>(null)
  const [loading,   setLoading]   = useState(false)
  const [fetchErr,  setFetchErr]  = useState<string | null>(null)

  const handleToggle = useCallback(async () => {
    const next = !expanded
    setExpanded(next)
    if (next && roster === null && !loading) {
      setLoading(true)
      setFetchErr(null)
      try {
        const data = await getUserRoster(entry.id)
        setRoster(data)
      } catch (e) {
        setFetchErr(e instanceof Error ? e.message : 'Ошибка')
      } finally {
        setLoading(false)
      }
    }
  }, [expanded, roster, loading, entry.id])

  const day1 = roster?.find((d) => d.day === 1) ?? null
  const day2 = roster?.find((d) => d.day === 2) ?? null

  return (
    <div className="rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden">
      <button
        onClick={handleToggle}
        className="w-full flex items-center gap-3 p-3 hover:bg-white/5 transition-all text-left"
      >
        <span className="text-white/30 text-sm w-6 flex-shrink-0">#{rank}</span>
        <img src={entry.avatar} alt={entry.login}
          className="w-8 h-8 rounded-full border border-white/10 flex-shrink-0"
          onError={(e) => { e.currentTarget.style.display = 'none' }} />
        <span className="font-semibold flex-1 text-sm">{entry.login}</span>
        <div className="hidden sm:flex gap-4 text-xs text-white/50 flex-shrink-0">
          <span>Д1: <span className={entry.hasDay1 ? 'text-white font-semibold' : 'text-white/30'}>{entry.day1Points.toFixed(1)}</span></span>
          <span>Д2: <span className={entry.hasDay2 ? 'text-white font-semibold' : 'text-white/30'}>{entry.day2Points.toFixed(1)}</span></span>
        </div>
        <span className="text-cyan font-black flex-shrink-0">{entry.totalPoints.toFixed(1)}</span>
        {loading
          ? <RefreshCw size={14} className="text-white/30 flex-shrink-0 animate-spin" />
          : expanded
            ? <ChevronUp size={14} className="text-white/30 flex-shrink-0" />
            : <ChevronDown size={14} className="text-white/30 flex-shrink-0" />
        }
      </button>

      {expanded && (
        <div className="px-3 pb-3">
          {fetchErr && (
            <div className="flex items-center gap-2 text-xs text-red-400 p-2">
              <AlertCircle size={12} /> {fetchErr}
            </div>
          )}
          {loading && (
            <div className="text-xs text-white/30 p-2">Загрузка составов…</div>
          )}
          {!loading && !fetchErr && (
            <div className="grid sm:grid-cols-2 gap-2 mt-1">
              {day1 ? (
                <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3 space-y-1">
                  <div className="text-xs font-bold text-white/40 uppercase tracking-wider mb-2">Состав День 1</div>
                  {day1.players.map((p) => (
                    <div key={p.id} className="flex items-center gap-2 text-xs">
                      {p.is_captain && <Crown size={10} className="text-yellow-400 flex-shrink-0" />}
                      <span className={p.is_captain ? 'text-yellow-300 font-semibold' : 'text-white/70'}>
                        {p.nickname}
                      </span>
                      {p.is_captain && <span className="text-yellow-300/40 text-[10px]">капитан</span>}
                    </div>
                  ))}
                  <div className="pt-1 border-t border-white/5 text-xs text-yellow-300 font-bold flex items-center gap-1">
                    <Star size={10} />{day1.total_pts.toFixed(1)} pts
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-white/10 p-3 text-xs text-white/30 text-center">
                  День 1 — состав не сохранён
                </div>
              )}
              {day2 ? (
                <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3 space-y-1">
                  <div className="text-xs font-bold text-white/40 uppercase tracking-wider mb-2">Состав День 2</div>
                  {day2.players.map((p) => (
                    <div key={p.id} className="flex items-center gap-2 text-xs">
                      {p.is_captain && <Crown size={10} className="text-yellow-400 flex-shrink-0" />}
                      <span className={p.is_captain ? 'text-yellow-300 font-semibold' : 'text-white/70'}>
                        {p.nickname}
                      </span>
                      {p.is_captain && <span className="text-yellow-300/40 text-[10px]">капитан</span>}
                    </div>
                  ))}
                  <div className="pt-1 border-t border-white/5 text-xs text-yellow-300 font-bold flex items-center gap-1">
                    <Star size={10} />{day2.total_pts.toFixed(1)} pts
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-white/10 p-3 text-xs text-white/30 text-center">
                  День 2 — состав не сохранён
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
