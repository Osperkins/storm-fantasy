import { useMemo } from 'react'
import { Crown } from 'lucide-react'
import { teams } from '../../../data/teams'
import type { LeaderboardEntry } from '../../../store/leaderboardStore'

function plural(n: number, one: string, few: string, many: string): string {
  const mod10  = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few
  return many
}

/**
 * Champion-pick distribution across the 16 teams, derived from the leaderboard
 * entries (each carries championPickId = bracket_picks.gf1). Shows which team
 * users most often picked to win the tournament.
 */
export function ChampionPicksPanel({ entries }: { entries: LeaderboardEntry[] }) {
  const { rows, totalPicks, max } = useMemo(() => {
    const counts = new Map<number, number>()
    let total = 0
    for (const e of entries) {
      if (e.championPickId == null) continue
      counts.set(e.championPickId, (counts.get(e.championPickId) ?? 0) + 1)
      total++
    }
    const list = teams
      .map((t) => ({ team: t, count: counts.get(t.id) ?? 0 }))
      .filter((r) => r.count > 0)
      .sort((a, b) => b.count - a.count)
    return { rows: list, totalPicks: total, max: list[0]?.count ?? 0 }
  }, [entries])

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl font-black flex items-center gap-2">
          <Crown size={20} className="text-yellow-400" />
          Кого пикают в чемпионы
        </h2>
        <span className="text-xs text-white/40">
          {totalPicks} {plural(totalPicks, 'голос', 'голоса', 'голосов')}
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-white/30 text-sm">
          Пока никто не выбрал чемпиона
        </div>
      ) : (
        <div className="space-y-2.5">
          {rows.map(({ team, count }, i) => {
            const pct    = totalPicks > 0 ? (count / totalPicks) * 100 : 0
            const barPct = max > 0 ? (count / max) * 100 : 0
            return (
              <div key={team.id} className="flex items-center gap-3">
                <span className="w-5 text-center text-sm font-black text-white/30 flex-shrink-0">
                  {i + 1}
                </span>
                <img
                  src={team.logo}
                  alt=""
                  className="w-8 h-8 rounded-lg object-contain flex-shrink-0"
                  onError={(e) => { e.currentTarget.style.visibility = 'hidden' }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1 gap-2">
                    <span className="text-sm font-semibold text-white/80 truncate">{team.name}</span>
                    <span className="text-xs text-white/40 flex-shrink-0 tabular-nums">
                      {count} · {pct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        i === 0
                          ? 'bg-gradient-to-r from-yellow-400/70 to-yellow-300'
                          : 'bg-gradient-to-r from-cyan/50 to-cyan/80'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
