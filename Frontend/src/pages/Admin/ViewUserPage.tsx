/**
 * ViewUserPage — Admin-only view of any participant's fantasy rosters + predictions.
 * Route: /profile/:userId
 *
 * Fantasy rosters: fetched from GET /api/leaderboard/user-roster/:userId
 * Predictions:     fetched from GET /api/predictions/admin/all (backend, not localStorage)
 */

import { useEffect, useState } from 'react'
import { useParams, useNavigate, Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowLeft, Crown, Star, Users, Swords, Check, X,
  AlertCircle, Shield, Trophy,
} from 'lucide-react'
import { useUserStore } from '../../store/userStore'
import { usePredictionsStore } from '../../store/predictionsStore'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import { getUserRoster, type UserRosterDay } from '../../services/leaderboard/leaderboardApi'
import { generateGroups } from '../../services/predictions/generateGroups'
import { teams } from '../../data/teams'
import { PREDICTION_SCORES } from '../../services/predictions/predictionScoring'

interface UserPredictions {
  groupPlacements: Record<string, number>
  bracketPicks:    Record<string, number>
}

// ── Reusable helpers ──────────────────────────────────────

const ROUND_LABELS: Record<string, string> = {
  qf1: 'ЧФ 1', qf2: 'ЧФ 2', qf3: 'ЧФ 3', qf4: 'ЧФ 4',
  sf1: 'ПФ 1', sf2: 'ПФ 2',
  gf1: 'Финал',
}
const ROUND_PTS: Record<string, number> = {
  qf1: PREDICTION_SCORES.qf, qf2: PREDICTION_SCORES.qf,
  qf3: PREDICTION_SCORES.qf, qf4: PREDICTION_SCORES.qf,
  sf1: PREDICTION_SCORES.sf, sf2: PREDICTION_SCORES.sf,
  gf1: PREDICTION_SCORES.final,
}

function teamById(id: number) {
  return teams.find((t) => t.id === id)
}

// ── Group predictions ─────────────────────────────────────

function GroupGrid({
  groupPlacements,
  actualPlacements,
}: {
  groupPlacements: Record<number, number>
  actualPlacements: Record<number, number>
}) {
  const groups    = generateGroups()
  const hasActual = Object.keys(actualPlacements).length > 0

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
      <h3 className="text-lg font-black mb-4 flex items-center gap-2">
        <Users size={18} className="text-cyan" />
        Групповой этап
      </h3>
      <div className="grid grid-cols-2 gap-3">
        {groups.map((group) => (
          <div key={group.name}>
            <div className="text-[10px] font-black text-white/40 uppercase tracking-wider mb-1.5">
              {group.name}
            </div>
            {[1, 2].map((place) => {
              const picked = group.standings.find(
                (s) => groupPlacements[s.team.id] === place
              )
              if (!picked) return (
                <div key={place}
                  className="flex items-center gap-2 p-2 mb-1 rounded-xl bg-white/[0.03] border border-dashed border-white/10">
                  <span className="text-xs text-white/20">#{place} — не выбрано</span>
                </div>
              )
              const actualPlace = actualPlacements[picked.team.id]
              const correct = hasActual && actualPlace !== undefined && actualPlace <= 2
              const wrong   = hasActual && actualPlace !== undefined && actualPlace > 2
              return (
                <div key={place}
                  className={`flex items-center gap-2 p-2 mb-1 rounded-xl border ${
                    correct ? 'border-green-500/30 bg-green-500/10'
                    : wrong ? 'border-red-500/30 bg-red-500/10'
                    : 'border-white/5 bg-white/[0.03]'
                  }`}>
                  <span className={`text-[10px] font-bold w-4 ${
                    place === 1 ? 'text-cyan' : 'text-orange'
                  }`}>#{place}</span>
                  <span className="text-xs font-semibold truncate flex-1">
                    {picked.team.name}
                  </span>
                  {correct && (
                    <span className="flex items-center gap-0.5 text-green-400 text-[10px] font-bold flex-shrink-0">
                      <Check size={10} /> +{PREDICTION_SCORES.group}
                    </span>
                  )}
                  {wrong && <X size={10} className="text-red-400 flex-shrink-0" />}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Bracket predictions ───────────────────────────────────

function BracketGrid({
  bracketPicks,
  actualResults,
}: {
  bracketPicks:  Record<string, number>
  actualResults: Record<string, number>
}) {
  const hasActual = Object.keys(actualResults).length > 0
  const rounds = [
    { label: '1/4 финала', ids: ['qf1','qf2','qf3','qf4'] },
    { label: '1/2 финала', ids: ['sf1','sf2'] },
    { label: 'Финал',      ids: ['gf1'] },
  ]

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
      <h3 className="text-lg font-black mb-4 flex items-center gap-2">
        <Swords size={18} className="text-orange" />
        Плей-офф
      </h3>
      <div className="space-y-4">
        {rounds.map(({ label, ids }) => (
          <div key={label}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider">
                {label}
              </span>
              <span className="text-[10px] text-cyan/60">
                +{ROUND_PTS[ids[0]]} за угаданный
              </span>
            </div>
            <div className="space-y-1">
              {ids.map((mid) => {
                const pickedId  = bracketPicks[mid]
                const actualId  = actualResults[mid]
                const picked    = pickedId ? teamById(pickedId) : null
                const correct   = hasActual && pickedId && actualId && pickedId === actualId
                const wrong     = hasActual && pickedId && actualId && pickedId !== actualId
                return (
                  <div key={mid}
                    className={`flex items-center gap-3 p-2.5 rounded-xl border ${
                      correct ? 'border-green-500/30 bg-green-500/10'
                      : wrong ? 'border-red-500/30 bg-red-500/10'
                      : 'border-white/5 bg-white/[0.03]'
                    }`}>
                    <span className="text-[10px] text-white/30 w-10 flex-shrink-0">
                      {ROUND_LABELS[mid]}
                    </span>
                    {picked ? (
                      <>
                        <span className="text-sm font-semibold flex-1 truncate">
                          {picked.name}
                        </span>
                        {correct && (
                          <span className="flex items-center gap-0.5 text-green-400 text-xs font-bold flex-shrink-0">
                            <Check size={12} /> +{ROUND_PTS[mid]}
                          </span>
                        )}
                        {wrong && <X size={12} className="text-red-400 flex-shrink-0" />}
                        {!hasActual && (
                          <span className="text-[10px] text-white/20 flex-shrink-0">
                            ожидание
                          </span>
                        )}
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

// ── Roster day card ────────────────────────────────────────

function RosterCard({ day }: { day: UserRosterDay }) {
  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-black">День {day.day}</h3>
        <span className="flex items-center gap-1 text-yellow-300 font-black text-sm">
          <Star size={13} /> {day.total_pts.toFixed(1)} pts
        </span>
      </div>
      {day.players.length === 0 ? (
        <p className="text-sm text-white/30">Состав не заявлен</p>
      ) : (
        <div className="space-y-1.5">
          {day.players.map((p) => (
            <div key={p.id}
              className={`flex items-center gap-2.5 p-2 rounded-xl border ${
                p.is_captain
                  ? 'border-yellow-400/20 bg-yellow-400/5'
                  : 'border-white/5 bg-white/[0.02]'
              }`}>
              {p.is_captain
                ? <Crown size={12} className="text-yellow-400 flex-shrink-0" />
                : <Shield size={12} className="text-white/15 flex-shrink-0" />
              }
              <span className={`text-sm font-semibold truncate flex-1 ${
                p.is_captain ? 'text-yellow-300' : ''
              }`}>
                {p.nickname}
              </span>
              {p.is_captain && (
                <span className="text-[9px] text-yellow-300/50 font-bold flex-shrink-0">
                  КАП
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Main page ──────────────────────────────────────────────

export default function ViewUserPage() {
  const { userId } = useParams<{ userId: string }>()
  const navigate   = useNavigate()
  const isAdmin    = useUserStore((s) => s.isAdmin())

  // Actual tournament results from predictionsStore
  const actualResults = usePredictionsStore((s) => s.actualResults)

  // Leaderboard entry for points/rank
  const entries  = useLeaderboardStore((s) => s.entries)
  const lbEntry  = entries.find((e) => e.id === userId || e.login === userId)

  // Fantasy rosters from backend
  const [roster,    setRoster]    = useState<UserRosterDay[] | null>(null)
  const [rLoading,  setRLoading]  = useState(true)
  const [rError,    setRError]    = useState<string | null>(null)

  // Predictions fetched from backend (admin endpoint returns all users)
  const [userPreds,   setUserPreds]   = useState<UserPredictions | null>(null)
  const [predsLoading, setPredsLoading] = useState(true)
  const [predsError,  setPredsError]  = useState<string | null>(null)

  useEffect(() => {
    if (!userId) return
    setRLoading(true); setRError(null)
    getUserRoster(userId)
      .then(setRoster)
      .catch((e) => setRError(e instanceof Error ? e.message : 'Ошибка загрузки'))
      .finally(() => setRLoading(false))
  }, [userId])

  useEffect(() => {
    if (!userId) return
    setPredsLoading(true); setPredsError(null)
    fetch('/api/predictions/admin/all', { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const all: Record<string, UserPredictions> = await res.json()
        setUserPreds(all[userId] ?? null)
      })
      .catch((e) => setPredsError(e instanceof Error ? e.message : 'Ошибка загрузки'))
      .finally(() => setPredsLoading(false))
  }, [userId])

  const hasPreds = userPreds !== null &&
    (Object.keys(userPreds.groupPlacements).length > 0 ||
     Object.keys(userPreds.bracketPicks).length > 0)

  if (!isAdmin) return <Navigate to="/" replace />
  if (!userId)  return <Navigate to="/admin" replace />

  const avatar = lbEntry?.avatar ??
    `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(userId)}`

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 md:p-6 max-w-5xl mx-auto space-y-6"
    >
      {/* Back */}
      <button
        onClick={() => navigate('/admin')}
        className="flex items-center gap-2 text-sm text-white/40 hover:text-white/70 transition-colors"
      >
        <ArrowLeft size={15} /> Назад в панель
      </button>

      {/* Header */}
      <div className="flex items-center gap-4">
        <img src={avatar} alt={userId}
          className="w-16 h-16 rounded-2xl border border-white/10"
          onError={(e) => { e.currentTarget.style.display = 'none' }} />
        <div className="flex-1 min-w-0">
          <h1 className="text-3xl font-black truncate">{userId}</h1>
          <div className="flex items-center flex-wrap gap-2 mt-0.5">
            {lbEntry && (
              <span className="flex items-center gap-1 text-sm font-bold text-yellow-300">
                <Trophy size={13} /> #{lbEntry.rank} из {entries.length}
              </span>
            )}
            {lbEntry && (
              <span className="text-sm text-white/40">
                Фэнтези: <span className="text-white font-semibold">
                  {lbEntry.totalPoints.toFixed(1)} pts
                </span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Fantasy rosters */}
      <section>
        <h2 className="text-xl font-black mb-3 flex items-center gap-2">
          <Star size={18} className="text-yellow-400" />
          Фэнтези составы
        </h2>
        {rLoading ? (
          <div className="grid md:grid-cols-2 gap-4">
            {[1,2].map((i) => (
              <div key={i} className="h-48 rounded-3xl bg-white/[0.03] animate-pulse" />
            ))}
          </div>
        ) : rError ? (
          <div className="flex items-center gap-2 text-sm text-red-400 p-4 rounded-2xl border border-red-500/20 bg-red-500/5">
            <AlertCircle size={16} /> {rError}
          </div>
        ) : roster && roster.length > 0 ? (
          <div className="grid md:grid-cols-2 gap-4">
            {roster.map((day) => <RosterCard key={day.day} day={day} />)}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-white/30 text-sm">
            Участник ещё не сохранил ростер
          </div>
        )}
      </section>

      {/* Predictions */}
      <section>
        <h2 className="text-xl font-black mb-3 flex items-center gap-2">
          <Swords size={18} className="text-cyan" />
          Предсказания
        </h2>

        {predsLoading ? (
          <div className="grid md:grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-48 rounded-3xl bg-white/[0.03] animate-pulse" />
            ))}
          </div>
        ) : predsError ? (
          <div className="flex items-center gap-2 text-sm text-red-400 p-4 rounded-2xl border border-red-500/20 bg-red-500/5">
            <AlertCircle size={16} /> {predsError}
          </div>
        ) : !hasPreds ? (
          <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-white/30 text-sm">
            Участник ещё не сохранил предсказания
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            <GroupGrid
              groupPlacements={userPreds!.groupPlacements as Record<number, number>}
              actualPlacements={actualResults.actualGroupPlacements}
            />
            <BracketGrid
              bracketPicks={userPreds!.bracketPicks as Record<string, number>}
              actualResults={actualResults.actualBracketResults}
            />
          </div>
        )}
      </section>
    </motion.div>
  )
}
