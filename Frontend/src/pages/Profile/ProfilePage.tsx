import { useMemo, useEffect, useRef, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Crown, Star, Target, Trophy, Swords, Users, Check, X } from 'lucide-react'
import { useUserStore } from '../../store/userStore'
import { useFantasyStore, selectDays } from '../../store/fantasyStore'
import { usePredictionsStore, selectGroupPlacements, selectBracketPicks } from '../../store/predictionsStore'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import { generateGroups } from '../../services/predictions/generateGroups'

import { teams } from '../../data/teams'
import { PREDICTION_SCORES } from '../../services/predictions/predictionScoring'
import { Navigate } from 'react-router-dom'
import type { Player } from '../../types/player'

// ── helpers ──────────────────────────────────────────────

const ROLE_COLOR: Record<string, string> = {
  Carry:   'text-sky-400',
  Mid:     'text-purple-400',
  Offlane: 'text-red-400',
  Support: 'text-cyan',
}

function teamById(id: number) {
  return teams.find((t) => t.id === id)
}

// ── Roster card for one day ───────────────────────────────

function DayRosterCard({ day, roster, captainId, totalPoints }: {
  day: 1 | 2
  roster: Player[]
  captainId: number | null
  totalPoints: number
}) {
  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 backdrop-blur-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-black">День {day}</h3>
        <div className="flex items-center gap-1 text-yellow-300 font-black">
          <Star size={14} />
          {totalPoints.toFixed(1)} pts
        </div>
      </div>

      {roster.length === 0 ? (
        <p className="text-sm text-white/30">Состав не собран</p>
      ) : (
        <div className="space-y-2">
          {roster.map((player) => {
            const isCaptain  = player.id === captainId
            const pts        = player.fantasyPoints ?? 0
            const displayPts = isCaptain ? pts * 2 : pts

            return (
              <div
                key={player.id}
                className={`flex items-center gap-3 p-2.5 rounded-2xl border ${
                  isCaptain ? 'border-yellow-400/20 bg-yellow-400/5' : 'border-white/5 bg-white/[0.02]'
                }`}
              >
                <img
                  src={player.avatar}
                  alt={player.nickname}
                  className="w-9 h-9 rounded-xl object-cover border border-white/10 flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {isCaptain && <Crown size={11} className="text-yellow-400 flex-shrink-0" />}
                    <span className={`font-bold text-sm truncate ${isCaptain ? 'text-yellow-300' : ''}`}>
                      {player.nickname}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={`text-[10px] font-semibold ${ROLE_COLOR[player.role] ?? 'text-white/40'}`}>
                      {player.role}
                    </span>
                    <span className="text-[10px] text-white/30">{player.mmr.toLocaleString()} MMR</span>
                  </div>
                </div>
                <div className={`text-sm font-black flex items-center gap-0.5 flex-shrink-0 ${displayPts > 0 ? 'text-yellow-300' : 'text-white/20'}`}>
                  <Star size={10} />
                  {displayPts > 0 ? displayPts.toFixed(1) : '—'}
                  {isCaptain && pts > 0 && <span className="text-[9px] text-yellow-300/50 ml-0.5">×2</span>}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── Group predictions summary ─────────────────────────────

function GroupPredictionsCard({ groupPlacements, actualResults }: {
  groupPlacements: Record<number, number>
  actualResults: Record<number, number>
}) {
  const groups    = generateGroups()
  const hasActual = Object.keys(actualResults).length > 0

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 backdrop-blur-xl p-5">
      <h3 className="text-lg font-black mb-4 flex items-center gap-2">
        <Users size={18} className="text-cyan" />
        Групповой этап
      </h3>
      <div className="grid grid-cols-2 gap-3">
        {groups.map((group) => (
          <div key={group.name} className="space-y-1">
            <div className="text-xs font-bold text-white/40 uppercase tracking-wider">{group.name}</div>
            {[1, 2].map((place) => {
              const picked = group.standings.find((s) => groupPlacements[s.team.id] === place)
              if (!picked) return (
                <div key={place} className="flex items-center gap-2 p-2 rounded-xl bg-white/5 border border-dashed border-white/10">
                  <span className="text-xs text-white/20">#{place} — не выбрано</span>
                </div>
              )

              const actualPlace  = actualResults[picked.team.id]
              const isCorrect    = hasActual && actualPlace !== undefined && actualPlace <= 2
              const isWrong      = hasActual && actualPlace !== undefined && actualPlace > 2

              return (
                <div
                  key={place}
                  className={`flex items-center gap-2 p-2 rounded-xl border ${
                    isCorrect ? 'border-green-500/30 bg-green-500/10' :
                    isWrong   ? 'border-red-500/30 bg-red-500/10' :
                    'border-white/5 bg-white/[0.03]'
                  }`}
                >
                  <span className={`text-[10px] font-bold w-4 flex-shrink-0 ${
                    place === 1 ? 'text-cyan' : 'text-orange'
                  }`}>#{place}</span>
                  <span className="text-xs font-semibold truncate">{picked.team.name}</span>
                  {isCorrect && (
                    <span className="ml-auto flex items-center gap-0.5 text-green-400 text-[10px] font-bold flex-shrink-0">
                      <Check size={10} /> +{PREDICTION_SCORES.group}
                    </span>
                  )}
                  {isWrong && <X size={10} className="ml-auto text-red-400 flex-shrink-0" />}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Bracket predictions summary ───────────────────────────

function BracketPredictionsCard({ bracketPicks, actualResults }: {
  bracketPicks:  Record<string, number>
  actualResults: Record<string, number>
}) {
  const hasActual = Object.keys(actualResults).length > 0

  const rounds = [
    { label: '1/4 финала', matches: ['qf1','qf2','qf3','qf4'], pts: PREDICTION_SCORES.qf },
    { label: '1/2 финала', matches: ['sf1','sf2'],              pts: PREDICTION_SCORES.sf },
    { label: 'Финал',      matches: ['gf1'],                    pts: PREDICTION_SCORES.final },
  ]

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 backdrop-blur-xl p-5">
      <h3 className="text-lg font-black mb-4 flex items-center gap-2">
        <Swords size={18} className="text-orange" />
        Плей-офф
      </h3>
      <div className="space-y-4">
        {rounds.map(({ label, matches, pts }) => (
          <div key={label}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-white/40 uppercase tracking-wider">{label}</span>
              <span className="text-xs text-cyan font-semibold">+{pts} за угаданный</span>
            </div>
            <div className="space-y-1">
              {matches.map((matchId) => {
                const pickedId   = bracketPicks[matchId]
                const actualId   = actualResults[matchId]
                const picked     = pickedId ? teamById(pickedId) : null
                const isCorrect  = hasActual && pickedId && actualId && pickedId === actualId
                const isWrong    = hasActual && pickedId && actualId && pickedId !== actualId

                return (
                  <div
                    key={matchId}
                    className={`flex items-center gap-3 p-2.5 rounded-xl border ${
                      isCorrect ? 'border-green-500/30 bg-green-500/10' :
                      isWrong   ? 'border-red-500/30 bg-red-500/10' :
                      'border-white/5 bg-white/[0.03]'
                    }`}
                  >
                    <span className="text-[10px] text-white/30 w-6 flex-shrink-0">{matchId.toUpperCase()}</span>
                    {picked ? (
                      <>
                        <span className="text-sm font-semibold flex-1 truncate">{picked.name}</span>
                        {isCorrect && (
                          <span className="flex items-center gap-0.5 text-green-400 text-xs font-bold flex-shrink-0">
                            <Check size={12} /> +{pts}
                          </span>
                        )}
                        {isWrong && <X size={12} className="text-red-400 flex-shrink-0" />}
                        {!hasActual && <span className="text-[10px] text-white/20 flex-shrink-0">ожидание</span>}
                      </>
                    ) : (
                      <span className="text-sm text-white/20">Не выбрано</span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Main profile page ─────────────────────────────────────

export default function ProfilePage() {
  const user            = useUserStore((s) => s.user)
  const days            = useFantasyStore(selectDays)
  const groupPlacements  = usePredictionsStore(selectGroupPlacements)
  const bracketPicks     = usePredictionsStore(selectBracketPicks)
  const actualResults    = usePredictionsStore((s) => s.actualResults)
  const getScore         = usePredictionsStore((s) => s.getScore)
  const loadFromBackend  = usePredictionsStore((s) => s.loadFromBackend)
  const currentUserId    = usePredictionsStore((s) => s.currentUserId)

  const entries         = useLeaderboardStore((s) => s.entries)
  const fetchLeaderboard = useLeaderboardStore((s) => s.fetchLeaderboard)

  const loadActualResults = usePredictionsStore((s) => s.loadActualResults)

  // getScore is a stable function ref from Zustand — no need to include it in deps.
  // Including it caused a new closure on every store mutation unrelated to scoring.
  const score = useMemo(() => getScore(), [groupPlacements, bracketPicks, actualResults])

  // Load picks from backend (and actual results for scoring) on mount
  const stableLoad = useCallback(() => {
    if (currentUserId !== 'anonymous') loadFromBackend()
    loadActualResults()  // always fetch — no auth required
  }, [currentUserId, loadFromBackend, loadActualResults])
  const loadRef = useRef(stableLoad)
  loadRef.current = stableLoad
  useEffect(() => { loadRef.current() }, [])

  // Refresh leaderboard to get accurate rank
  useEffect(() => { fetchLeaderboard() }, [fetchLeaderboard])

  if (!user) return <Navigate to="/auth" replace />

  const myEntry          = entries.find((e) => e.login === user.login)
  const myRank           = myEntry?.rank ?? null
  const totalParticipants = entries.length

  // FIX #8: null guard — days[1]/days[2] can be undefined for a brand-new user
  // whose store was never populated (EMPTY_USER_FANTASY should cover this, but
  // being defensive here prevents a crash if the store state is stale/empty).
  const EMPTY_DAY_FALLBACK = { roster: [] as Player[], captainId: null as number | null, totalPoints: 0 }
  const day1 = days[1] ?? EMPTY_DAY_FALLBACK
  const day2 = days[2] ?? EMPTY_DAY_FALLBACK

  const fantasyTotal = day1.totalPoints + day2.totalPoints
  const grandTotal   = fantasyTotal + score.totalPoints

  const hasResults = Object.keys(actualResults.actualBracketResults).length > 0 ||
                     Object.keys(actualResults.actualGroupPlacements).length > 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 md:p-6 max-w-[1100px] mx-auto space-y-6"
    >
      {/* ── Header ── */}
      <div className="flex items-center gap-4">
        <img
          src={user.avatar}
          alt={user.login}
          className="w-16 h-16 rounded-2xl border border-cyan/30"
          onError={(e) => { e.currentTarget.style.display = 'none' }}
        />
        <div className="flex-1 min-w-0">
          <h1 className="text-3xl font-black truncate">{user.login}</h1>
          <div className="flex items-center flex-wrap gap-2 mt-0.5">
            <span className={`text-sm font-semibold ${user.role === 'admin' ? 'text-orange' : 'text-green-400'}`}>
              {user.role === 'admin' ? '⚡ Администратор' : '✓ Игрок'}
            </span>
            {myRank !== null && totalParticipants > 0 && (
              <span className="flex items-center gap-1 text-sm font-bold text-yellow-300">
                <Trophy size={13} />
                #{myRank} из {totalParticipants}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Score summary ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-yellow-400/20 bg-yellow-400/5 p-4 text-center">
          <div className="text-xs text-white/40 mb-1">Фэнтези Д1</div>
          <div className="text-2xl font-black text-yellow-300">{day1.totalPoints.toFixed(1)}</div>
        </div>
        <div className="rounded-2xl border border-yellow-400/20 bg-yellow-400/5 p-4 text-center">
          <div className="text-xs text-white/40 mb-1">Фэнтези Д2</div>
          <div className="text-2xl font-black text-yellow-300">{day2.totalPoints.toFixed(1)}</div>
        </div>
        <div className="rounded-2xl border border-cyan/20 bg-cyan/5 p-4 text-center">
          <div className="text-xs text-white/40 mb-1">Предсказания</div>
          <div className="text-2xl font-black text-cyan">
            {hasResults ? score.totalPoints : '—'}
          </div>
        </div>
        <div className="rounded-2xl border border-orange/20 bg-orange/5 p-4 text-center col-span-2 sm:col-span-1">
          <div className="text-xs text-white/40 mb-1 flex items-center justify-center gap-1">
            <Trophy size={10} /> Итого
          </div>
          <div className="text-2xl font-black text-orange">
            {hasResults ? grandTotal.toFixed(1) : fantasyTotal.toFixed(1)}
          </div>
        </div>
      </div>

      {/* Score breakdown — only when results are published */}
      {hasResults && (
        <div className="rounded-2xl border border-cyan/10 bg-cyan/5 p-4">
          <div className="text-xs font-bold text-cyan/60 uppercase tracking-wider mb-3">
            Результаты предсказаний
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex items-center gap-1.5">
              <span className="text-white/40">Групповой этап:</span>
              <span className="font-bold text-green-400">
                {score.correctGroups}/8 верных (+{score.groupPoints} pts)
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-white/40">1/4 финала:</span>
              <span className="font-bold text-green-400">
                {score.correctQF}/4 верных (+{score.correctQF * PREDICTION_SCORES.qf} pts)
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-white/40">1/2 финала:</span>
              <span className="font-bold text-green-400">
                {score.correctSF}/2 верных (+{score.correctSF * PREDICTION_SCORES.sf} pts)
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-white/40">Финал:</span>
              <span className={`font-bold ${score.correctFinal ? 'text-yellow-400' : 'text-white/30'}`}>
                {score.correctFinal ? `+${PREDICTION_SCORES.final} pts ✓` : 'не угадан'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ── Fantasy rosters ── */}
      <section>
        <h2 className="text-xl font-black mb-3 flex items-center gap-2">
          <Star size={18} className="text-yellow-400" />
          Фэнтези составы
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          <DayRosterCard
            day={1}
            roster={day1.roster}
            captainId={day1.captainId}
            totalPoints={day1.totalPoints}
          />
          <DayRosterCard
            day={2}
            roster={day2.roster}
            captainId={day2.captainId}
            totalPoints={day2.totalPoints}
          />
        </div>
      </section>

      {/* ── Predictions ── */}
      <section>
        <h2 className="text-xl font-black mb-3 flex items-center gap-2">
          <Target size={18} className="text-cyan" />
          Предсказания
          {!hasResults && (
            <span className="text-xs font-normal text-white/30 ml-2">
              (очки появятся после публикации результатов)
            </span>
          )}
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          <GroupPredictionsCard
            groupPlacements={groupPlacements}
            actualResults={actualResults.actualGroupPlacements}
          />
          <BracketPredictionsCard
            bracketPicks={bracketPicks}
            actualResults={actualResults.actualBracketResults}
          />
        </div>
      </section>
    </motion.div>
  )
}