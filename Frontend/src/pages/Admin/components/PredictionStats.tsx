import { useState } from 'react'
import { ChevronDown, ChevronUp, Trophy, XCircle, CheckCircle } from 'lucide-react'
import { teams } from '../../../data/teams'

export type ByUser = Record<string, { groupPlacements: Record<number, number>; bracketPicks: Record<string, number> }>

interface PredictionStatsProps {
  byUser:           ByUser
  registeredUsers:  Array<{ nickname: string }>
}

export function PredictionStats({ byUser, registeredUsers }: PredictionStatsProps) {
  const allPredUsers = Object.values(byUser)
  const total        = Object.keys(byUser).length

  const groupCount   = allPredUsers.filter((u) => Object.keys(u.groupPlacements).length > 0).length
  const bracketCount = allPredUsers.filter((u) => Object.keys(u.bracketPicks).length > 0).length

  const champCounts: Record<number, number> = {}
  const userChampPick: Record<string, number | null> = {}
  for (const [nick, u] of Object.entries(byUser)) {
    const gfPick = u.bracketPicks['gf1']
    if (gfPick != null) {
      const id = Number(gfPick)
      champCounts[id] = (champCounts[id] ?? 0) + 1
      userChampPick[nick] = id
    } else {
      userChampPick[nick] = null
    }
  }

  const champPicks = Object.entries(champCounts)
    .map(([tid, cnt]) => ({ team: teams.find((t) => t.id === Number(tid))!, count: cnt }))
    .filter((e) => e.team != null)
    .sort((a, b) => b.count - a.count)

  const champTotal = champPicks.reduce((s, p) => s + p.count, 0)

  const missingChamp = registeredUsers.filter((u) => {
    const pred = byUser[u.nickname]
    return !pred || !pred.bracketPicks['gf1']
  })

  const pickedList = registeredUsers
    .filter((u) => byUser[u.nickname]?.bracketPicks['gf1'] != null)
    .map((u) => {
      const teamId = Number(byUser[u.nickname].bracketPicks['gf1'])
      const team   = teams.find((t) => t.id === teamId)
      return { nickname: u.nickname, team }
    })

  const [showDetails, setShowDetails] = useState(false)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-white/5 bg-white/[0.02] px-2 py-2.5">
          <div className="text-[10px] text-white/30 mb-0.5">Группы</div>
          <div className="text-lg font-black text-white">{groupCount}</div>
          <div className="text-[10px] text-white/20">из {total}</div>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/[0.02] px-2 py-2.5">
          <div className="text-[10px] text-white/30 mb-0.5">Плей-офф</div>
          <div className="text-lg font-black text-white">{bracketCount}</div>
          <div className="text-[10px] text-white/20">из {total}</div>
        </div>
        <div className={`rounded-xl border px-2 py-2.5 ${
          champTotal > 0 ? 'border-yellow-400/20 bg-yellow-400/5' : 'border-white/5 bg-white/[0.02]'
        }`}>
          <div className="text-[10px] text-white/30 mb-0.5">Чемпион</div>
          <div className={`text-lg font-black ${champTotal > 0 ? 'text-yellow-400' : 'text-white/30'}`}>
            {champTotal}
          </div>
          <div className="text-[10px] text-white/20">из {registeredUsers.length}</div>
        </div>
      </div>

      {champPicks.length === 0 ? (
        <p className="text-sm text-white/25 text-center py-3">
          Никто ещё не выбрал чемпиона — нужно заполнить ЧФ → ПФ → Финал
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {champPicks.map(({ team, count }, i) => {
            const pct = Math.round((count / champTotal) * 100)
            return (
              <div
                key={team.id}
                className={`flex items-center gap-3 rounded-2xl border px-4 py-2.5 ${
                  i === 0 ? 'border-yellow-400/30 bg-yellow-400/5' : 'border-white/5 bg-white/[0.02]'
                }`}
              >
                {i === 0 && <Trophy size={13} className="text-yellow-400 flex-shrink-0" />}
                <span className={`text-sm font-bold flex-1 truncate ${i === 0 ? 'text-yellow-300' : 'text-white/55'}`}>
                  {team.name}
                </span>
                <span className={`text-sm font-black tabular-nums flex-shrink-0 ${i === 0 ? 'text-yellow-400' : 'text-white/35'}`}>
                  {pct}%
                </span>
                <span className="text-xs text-white/25 tabular-nums flex-shrink-0">({count})</span>
              </div>
            )
          })}
        </div>
      )}

      {registeredUsers.length > 0 && (
        <div>
          <button
            onClick={() => setShowDetails((v) => !v)}
            className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white/60 transition-colors"
          >
            {showDetails ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            Кто выбрал / кто нет
          </button>

          {showDetails && (
            <div className="mt-3 grid sm:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-red-500/15 bg-red-500/5 p-3">
                <div className="flex items-center gap-1.5 text-xs font-black text-red-400/80 mb-2">
                  <XCircle size={12} /> Не выбрали чемпиона ({missingChamp.length})
                </div>
                {missingChamp.length === 0 ? (
                  <p className="text-xs text-white/25">Все выбрали 🎉</p>
                ) : (
                  <div className="space-y-1">
                    {missingChamp.map((u) => {
                      const hasPreds = !!byUser[u.nickname]
                      return (
                        <div key={u.nickname} className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-white/70 flex-1 truncate">{u.nickname}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-md border ${
                            hasPreds
                              ? 'border-yellow-400/20 bg-yellow-400/5 text-yellow-400/70'
                              : 'border-white/10 text-white/25'
                          }`}>
                            {hasPreds ? 'частично' : 'нет пиков'}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-green-500/15 bg-green-500/5 p-3">
                <div className="flex items-center gap-1.5 text-xs font-black text-green-400/80 mb-2">
                  <CheckCircle size={12} /> Выбрали чемпиона ({pickedList.length})
                </div>
                {pickedList.length === 0 ? (
                  <p className="text-xs text-white/25">Пока никто</p>
                ) : (
                  <div className="space-y-1">
                    {pickedList.map(({ nickname, team }) => (
                      <div key={nickname} className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-white/70 flex-1 truncate">{nickname}</span>
                        <span className="text-[10px] text-yellow-400/70 font-semibold truncate max-w-[100px]">
                          {team?.name ?? '?'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
