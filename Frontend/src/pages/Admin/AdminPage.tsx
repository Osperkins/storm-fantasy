import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Lock, Unlock, RefreshCw, Users, Shield, ExternalLink, ChevronDown, ChevronUp, Crown, Star, Target, Save, Database, Calculator, Download, Edit3, AlertCircle, Trash2, Eraser, UserCheck, KeyRound, RotateCcw, Trophy, Eye, Activity, CheckCircle, XCircle, BarChart3, TrendingUp } from 'lucide-react'
import { PREDICTION_SCORES } from '../../services/predictions/predictionScoring'
import { useUserStore } from '../../store/userStore'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import { usePredictionsStore } from '../../store/predictionsStore'
import type { LeaderboardEntry } from '../../store/leaderboardStore'
import { getUserRoster } from '../../services/leaderboard/leaderboardApi'
import type { UserRosterDay } from '../../services/leaderboard/leaderboardApi'
import { useTournamentStore } from '../../store/tournamentStore'
import { generateGroups } from '../../services/predictions/generateGroups'
import { getQualifiedTeams } from '../../services/predictions/getQualifiedTeams'
import { teams } from '../../data/teams'
import { Navigate, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

// ── Participant row (fetches roster from backend on expand) ───────────────────────────────────────

function ParticipantRow({ entry, rank }: { entry: LeaderboardEntry; rank: number }) {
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
          onError={(e) => { e.currentTarget.style.display='none' }} />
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

// ── Actual Results Editor ─────────────────────────────────

// seeds: qualified-team slot names for QFs; prevMatches: source matches for SF/GF
const BRACKET_MATCHES = [
  { id: 'qf1', label: 'QF 1 (A1 vs D2)', seeds: ['A1', 'D2']   as string[], prevMatches: [] as string[] },
  { id: 'qf2', label: 'QF 2 (B1 vs C2)', seeds: ['B1', 'C2']   as string[], prevMatches: [] as string[] },
  { id: 'qf3', label: 'QF 3 (C1 vs B2)', seeds: ['C1', 'B2']   as string[], prevMatches: [] as string[] },
  { id: 'qf4', label: 'QF 4 (D1 vs A2)', seeds: ['D1', 'A2']   as string[], prevMatches: [] as string[] },
  { id: 'sf1', label: 'SF 1',             seeds: []              as string[], prevMatches: ['qf1', 'qf2'] },
  { id: 'sf2', label: 'SF 2',             seeds: []              as string[], prevMatches: ['qf3', 'qf4'] },
  { id: 'gf1', label: 'Grand Final',      seeds: []              as string[], prevMatches: ['sf1', 'sf2'] },
]

function ActualResultsEditor() {
  const setActualResults  = usePredictionsStore((s) => s.setActualResults)
  const savedActual       = usePredictionsStore((s) => s.actualResults)

  const [groupPlacements, setGroupPlacements] = useState<Record<number, number>>(
    savedActual.actualGroupPlacements
  )
  const [bracketResults, setBracketResults] = useState<Record<string, number>>(
    savedActual.actualBracketResults
  )

  const groups = generateGroups()

  const toggleGroupPlace = (teamId: number, place: number) => {
    setGroupPlacements((prev) => {
      // Swap if another team in same group already has this place
      const conflict = Object.entries(prev).find(
        ([id, p]) => p === place && Number(id) !== teamId &&
          groups.some((g) => g.standings.some((s) => s.team.id === Number(id)) &&
            g.standings.some((s) => s.team.id === teamId))
      )
      const next = { ...prev }
      if (conflict) delete next[Number(conflict[0])]
      if (prev[teamId] === place) delete next[teamId]
      else next[teamId] = place
      return next
    })
  }

  const handleSave = () => {
    setActualResults({ actualGroupPlacements: groupPlacements, actualBracketResults: bracketResults })
    toast.success('Фактические результаты сохранены')
  }

  const handleReset = () => {
    if (!window.confirm('Сбросить все фактические результаты?\n\nОчки за предсказания обнулятся у всех участников на этом устройстве.')) return
    setGroupPlacements({})
    setBracketResults({})
    setActualResults({ actualGroupPlacements: {}, actualBracketResults: {} })
    toast.success('Результаты сброшены')
  }

  return (
    <div className="space-y-5">
      {/* Group stage actual results */}
      <div>
        <h3 className="text-sm font-bold text-white/60 uppercase tracking-wider mb-3">
          Итоги групп — кто вышел (1-е и 2-е места)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {groups.map((group) => (
            <div key={group.name} className="rounded-2xl border border-white/5 bg-white/[0.02] p-3">
              <div className="text-xs font-black text-white/50 mb-2">{group.name}</div>
              <div className="space-y-1">
                {group.standings.map(({ team }) => {
                  const place = groupPlacements[team.id] ?? 0
                  return (
                    <div key={team.id} className="flex items-center gap-2">
                      <span className="text-xs text-white/70 flex-1 truncate">{team.name}</span>
                      {[1, 2].map((p) => (
                        <button
                          key={p}
                          onClick={() => toggleGroupPlace(team.id, p)}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-lg transition-all ${
                            place === p
                              ? 'bg-cyan/20 text-cyan border border-cyan/30'
                              : 'bg-white/5 text-white/30 border border-white/5 hover:bg-white/10'
                          }`}
                        >
                          {p === 1 ? '1st' : '2nd'}
                        </button>
                      ))}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bracket actual results */}
      <div>
        <h3 className="text-sm font-bold text-white/60 uppercase tracking-wider mb-3">
          Итоги плейофф — победители матчей
        </h3>
        {(() => {
          const qualified = getQualifiedTeams(groupPlacements)

          // Returns exactly the 2 teams that can win a given match.
          const teamsForMatch = (seeds: string[], prevMatches: string[]) => {
            if (seeds.length > 0) {
              // QF: pick the 2 seeded qualified teams
              const result = seeds.map(s => qualified[s]).filter(Boolean) as typeof teams
              return result.length > 0 ? result : teams   // fallback if groups not set
            }
            // SF / GF: teams are winners of previous matches
            const result = prevMatches
              .map(mid => teams.find(t => t.id === bracketResults[mid]))
              .filter(Boolean) as typeof teams
            return result.length > 0 ? result : teams     // fallback if QFs not set
          }

          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {BRACKET_MATCHES.map(({ id, label, seeds, prevMatches }) => {
                const options = teamsForMatch(seeds, prevMatches)
                return (
                  <div key={id} className="flex items-center gap-2">
                    <span className="text-xs text-white/50 w-36 flex-shrink-0">{label}</span>
                    <select
                      value={bracketResults[id] ?? ''}
                      onChange={(e) => {
                        const val = Number(e.target.value)
                        setBracketResults((prev) => val
                          ? { ...prev, [id]: val }
                          : Object.fromEntries(Object.entries(prev).filter(([k]) => k !== id))
                        )
                      }}
                      className="flex-1 bg-white/5 border border-white/10 rounded-xl px-2 py-1.5 text-xs text-white focus:outline-none focus:border-cyan/30"
                    >
                      <option value="">— не выбрано —</option>
                      {options.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                )
              })}
            </div>
          )
        })()}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          onClick={handleSave}
          className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-cyan/10 border border-cyan/20 text-cyan font-bold text-sm hover:bg-cyan/20 transition-all"
        >
          <Save size={15} />
          Сохранить результаты
        </button>
        <button
          onClick={handleReset}
          className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 font-bold text-sm hover:bg-red-500/20 transition-all"
        >
          <RotateCcw size={15} />
          Откатить результаты
        </button>
      </div>
    </div>
  )
}

// ── Prediction Statistics (expanded) ──────────────────────

type ByUser = Record<string, { groupPlacements: Record<number,number>; bracketPicks: Record<string,number> }>
type ActualResults = { actualGroupPlacements: Record<number,number>; actualBracketResults: Record<string,number> }

const SLOT_LABELS: Record<string,string> = {
  qf1:'ЧФ 1', qf2:'ЧФ 2', qf3:'ЧФ 3', qf4:'ЧФ 4',
  sf1:'ПФ 1', sf2:'ПФ 2', gf1:'Финал',
}
const SLOT_PTS: Record<string,number> = {
  qf1: PREDICTION_SCORES.qf, qf2: PREDICTION_SCORES.qf, qf3: PREDICTION_SCORES.qf, qf4: PREDICTION_SCORES.qf,
  sf1: PREDICTION_SCORES.sf, sf2: PREDICTION_SCORES.sf,
  gf1: PREDICTION_SCORES.final,
}

function BarRow({
  name, count, total, correct, wrong,
}: { name: string; count: number; total: number; correct?: boolean; wrong?: boolean }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 min-w-0">
        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              correct ? 'bg-green-400/70' : wrong ? 'bg-red-400/50' : 'bg-purple-400/60'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
      <span className="text-xs text-white/60 truncate w-[90px] flex-shrink-0">{name}</span>
      <span className={`text-xs font-black w-8 text-right flex-shrink-0 tabular-nums ${
        correct ? 'text-green-400' : wrong ? 'text-red-400/70' : 'text-white/70'
      }`}>{pct}%</span>
      <span className="text-[10px] text-white/25 w-8 text-right flex-shrink-0 tabular-nums">{count}</span>
    </div>
  )
}

function PredictionStats({ byUser, actualResults }: { byUser: ByUser; actualResults: ActualResults }) {
  // Only count users who actually made at least one pick
  const allPreds = Object.values(byUser).filter(
    (u) => Object.keys(u.bracketPicks).length > 0 || Object.values(u.groupPlacements).some((v) => v > 0)
  )
  const total = allPreds.length
  if (total === 0) return (
    <div className="rounded-3xl border border-dashed border-white/10 p-6 text-center text-white/30 text-sm">
      Нет данных о предсказаниях
    </div>
  )

  const hasGroupResults  = Object.keys(actualResults.actualGroupPlacements).length > 0
  const hasBracketResults = Object.keys(actualResults.actualBracketResults).length > 0

  // ── Bracket counts ─────────────────────────────────────
  const bracketCounts: Record<string, Record<number, number>> = {}
  allPreds.forEach(({ bracketPicks }) => {
    Object.entries(bracketPicks).forEach(([mid, teamId]) => {
      if (!bracketCounts[mid]) bracketCounts[mid] = {}
      bracketCounts[mid][teamId] = (bracketCounts[mid][teamId] ?? 0) + 1
    })
  })

  // ── Group stage counts ──────────────────────────────────
  const groups = generateGroups()
  // groupAdvanceCounts[teamId] = how many users picked this team to advance (top 2)
  const groupAdvanceCounts: Record<number, number> = {}
  allPreds.forEach(({ groupPlacements }) => {
    Object.entries(groupPlacements).forEach(([teamId, place]) => {
      if (place <= 2) {
        const id = Number(teamId)
        groupAdvanceCounts[id] = (groupAdvanceCounts[id] ?? 0) + 1
      }
    })
  })

  // ── Per-user accuracy ───────────────────────────────────
  const userAccuracy = allPreds.map(({ bracketPicks, groupPlacements }) => {
    let correct = 0, possible = 0
    // Bracket
    Object.entries(bracketPicks).forEach(([mid, teamId]) => {
      possible++
      if (hasBracketResults && actualResults.actualBracketResults[mid] === teamId) correct++
    })
    // Group (each top-2 advance pick)
    Object.entries(groupPlacements).forEach(([teamId, place]) => {
      if (place <= 2) {
        possible++
        if (hasGroupResults) {
          const actualPlace = actualResults.actualGroupPlacements[Number(teamId)]
          if (actualPlace !== undefined && actualPlace <= 2) correct++
        }
      }
    })
    return { correct, possible }
  })
  const avgCorrect = userAccuracy.length > 0
    ? (userAccuracy.reduce((s, a) => s + a.correct, 0) / userAccuracy.length).toFixed(1)
    : '—'
  const avgPossible = userAccuracy.length > 0
    ? (userAccuracy.reduce((s, a) => s + a.possible, 0) / userAccuracy.length).toFixed(0)
    : '—'

  // Champion (gf1 pick)
  const champCounts = bracketCounts['gf1'] ?? {}
  const champEntries = Object.entries(champCounts)
    .map(([id, n]) => ({ team: teams.find((t) => t.id === Number(id)), count: n }))
    .filter((e) => e.team)
    .sort((a, b) => b.count - a.count)

  const bracketSlotGroups = [
    { label: '1/4 финала', slots: ['qf1','qf2','qf3','qf4'], color: 'text-cyan' },
    { label: '1/2 финала', slots: ['sf1','sf2'],             color: 'text-orange' },
    { label: 'Финал',      slots: ['gf1'],                   color: 'text-yellow-400' },
  ]

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-6">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-black flex items-center gap-2">
          <BarChart3 size={20} className="text-purple-400" />
          Статистика предсказаний
        </h2>
        <div className="flex flex-wrap gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-purple-400/10 border border-purple-400/20 text-purple-300 text-xs font-bold">
            {total} участников заполнили
          </span>
          {(hasGroupResults || hasBracketResults) && (
            <span className="px-3 py-1.5 rounded-xl bg-green-400/10 border border-green-400/20 text-green-300 text-xs font-bold">
              Avg: {avgCorrect} / {avgPossible} верных
            </span>
          )}
        </div>
      </div>

      {/* Champion spotlight */}
      {champEntries.length > 0 && (
        <div>
          <div className="text-xs font-black text-white/40 uppercase tracking-widest mb-2 flex items-center gap-2">
            <Trophy size={12} className="text-yellow-400" /> Фаворит на чемпионство (Финал)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {champEntries.slice(0, 4).map(({ team, count }, i) => {
              const pct = Math.round((count / total) * 100)
              const isActualChamp = hasBracketResults && actualResults.actualBracketResults['gf1'] === team!.id
              return (
                <div key={team!.id}
                  className={`rounded-2xl border p-3 text-center transition-all ${
                    isActualChamp
                      ? 'border-yellow-400/40 bg-yellow-400/10'
                      : i === 0
                        ? 'border-purple-400/30 bg-purple-400/10'
                        : 'border-white/5 bg-white/[0.02]'
                  }`}>
                  <div className={`text-2xl font-black tabular-nums ${
                    isActualChamp ? 'text-yellow-300' : i === 0 ? 'text-purple-300' : 'text-white/60'
                  }`}>{pct}%</div>
                  <div className="text-xs text-white/60 truncate mt-0.5">{team!.name}</div>
                  <div className="text-[10px] text-white/30">{count} пиков</div>
                  {isActualChamp && (
                    <div className="text-[10px] text-yellow-400 font-bold mt-1">✓ Победитель</div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Group stage */}
      <div>
        <div className="text-xs font-black text-white/40 uppercase tracking-widest mb-3 flex items-center gap-2">
          <Users size={12} className="text-cyan" /> Групповой этап — кто выйдет
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {groups.map((group) => {
            const teamRows = group.standings
              .map((s) => ({
                team: s.team,
                count: groupAdvanceCounts[s.team.id] ?? 0,
                correct: hasGroupResults && (actualResults.actualGroupPlacements[s.team.id] ?? 99) <= 2,
                wrong:   hasGroupResults && (actualResults.actualGroupPlacements[s.team.id] ?? 99) > 2
                  && (groupAdvanceCounts[s.team.id] ?? 0) > 0,
              }))
              .sort((a, b) => b.count - a.count)
            return (
              <div key={group.name} className="rounded-2xl border border-white/5 bg-white/[0.02] p-3">
                <div className="text-[10px] font-black text-cyan/60 uppercase tracking-wider mb-2">
                  {group.name}
                </div>
                <div className="space-y-1.5">
                  {teamRows.map(({ team, count, correct, wrong }) => (
                    <BarRow
                      key={team.id}
                      name={team.name}
                      count={count}
                      total={total}
                      correct={hasGroupResults && correct && count > 0}
                      wrong={hasGroupResults && wrong}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Bracket QF + SF */}
      {bracketSlotGroups.map(({ label, slots, color }) => (
        <div key={label}>
          <div className={`text-xs font-black text-white/40 uppercase tracking-widest mb-3 flex items-center gap-2`}>
            <TrendingUp size={12} className={color} /> {label}
            <span className="font-normal text-white/20 normal-case">+{SLOT_PTS[slots[0]]} pts за угаданный</span>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {slots.map((mid) => {
              const counts = bracketCounts[mid] ?? {}
              const slotEntries = Object.entries(counts)
                .map(([id, n]) => ({ team: teams.find((t) => t.id === Number(id)), count: n }))
                .filter((e) => e.team)
                .sort((a, b) => b.count - a.count)
              if (slotEntries.length === 0) return (
                <div key={mid} className="rounded-2xl border border-dashed border-white/5 p-3 text-center text-white/20 text-xs">
                  {SLOT_LABELS[mid]} — нет пиков
                </div>
              )
              const actualWinner = actualResults.actualBracketResults[mid]
              const correctCount = hasBracketResults && actualWinner
                ? (counts[actualWinner] ?? 0)
                : null
              return (
                <div key={mid} className="rounded-2xl border border-white/5 bg-white/[0.02] p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-[10px] font-black text-white/40 uppercase tracking-wider">
                      {SLOT_LABELS[mid]}
                    </div>
                    {correctCount !== null && (
                      <span className="text-[10px] text-green-400 font-bold">
                        {Math.round((correctCount / total) * 100)}% угадали
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {slotEntries.map(({ team, count }) => (
                      <BarRow
                        key={team!.id}
                        name={team!.name}
                        count={count}
                        total={total}
                        correct={hasBracketResults && actualResults.actualBracketResults[mid] === team!.id}
                        wrong={hasBracketResults && !!actualResults.actualBracketResults[mid] && actualResults.actualBracketResults[mid] !== team!.id}
                      />
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ))}

      {/* Accuracy distribution */}
      {(hasGroupResults || hasBracketResults) && (
        <div>
          <div className="text-xs font-black text-white/40 uppercase tracking-widest mb-3 flex items-center gap-2">
            <CheckCircle size={12} className="text-green-400" /> Точность участников
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[0,1,2,3,4,5,6,7].map((n) => {
              const count = userAccuracy.filter((u) => u.correct === n).length
              if (count === 0) return null
              return (
                <div key={n} className="rounded-xl border border-white/5 bg-white/[0.02] p-2.5 text-center">
                  <div className="text-2xl font-black text-white/70">{count}</div>
                  <div className="text-[10px] text-white/30 mt-0.5">{n} верных пиков</div>
                </div>
              )
            })}
          </div>
        </div>
      )}

    </div>
  )
}

// ── Player Pick Statistics ────────────────────────────────

/**
 * allPickNicknames: flat array of every player nickname picked across ALL
 * users and both days (fetched from /api/leaderboard/admin/all-rosters).
 */
function PlayerPickStats({ allPickNicknames }: { allPickNicknames: string[] }) {
  const counts: Record<string, number> = {}
  let totalPicks = 0

  allPickNicknames.forEach((nick) => {
    counts[nick] = (counts[nick] ?? 0) + 1
    totalPicks++
  })

  const top10 = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)

  if (top10.length === 0) return (
    <div className="rounded-3xl border border-dashed border-white/10 p-6 text-center text-white/30 text-sm">
      Нет данных о составах
    </div>
  )

  const medals = ['🥇', '🥈', '🥉']

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-3">
      <div className="flex items-baseline gap-3">
        <h2 className="text-xl font-black flex items-center gap-2">
          <Users size={20} className="text-cyan" />
          Топ-10 самых популярных игроков
        </h2>
        <span className="text-xs text-white/30">
          всего {totalPicks} пиков · оба дня
        </span>
      </div>

      <div className="space-y-1">
        {top10.map(([nick, count], i) => (
          <div key={nick} className="flex items-center gap-3 px-3 py-2 rounded-xl border border-white/5 bg-white/[0.02]">
            <span className="w-7 text-center flex-shrink-0">
              {i < 3
                ? <span className="text-base">{medals[i]}</span>
                : <span className="text-xs font-bold text-white/25">#{i + 1}</span>
              }
            </span>
            <span className="flex-1 text-sm font-bold text-white/80 truncate">{nick}</span>
            <span className="text-lg font-black text-cyan tabular-nums flex-shrink-0">{count}</span>
            <span className="text-xs text-white/30 flex-shrink-0 tabular-nums w-20 text-right">
              из {totalPicks} пиков
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Prediction Completers List ────────────────────────────

function PredictionCompletersList({ byUser }: { byUser: ByUser }) {
  const [showAll, setShowAll] = useState(false)

  const list = Object.entries(byUser)
    .map(([userId, u]) => ({
      userId,
      bracketCount: Object.keys(u.bracketPicks).length,
      groupCount:   Object.values(u.groupPlacements).filter((v) => v > 0).length,
      total:        Object.keys(u.bracketPicks).length + Object.values(u.groupPlacements).filter((v) => v > 0).length,
    }))
    .filter((e) => e.total > 0)
    .sort((a, b) => b.total - a.total)

  if (list.length === 0) return (
    <div className="rounded-3xl border border-dashed border-white/10 p-6 text-center text-white/30 text-sm">
      Никто ещё не заполнял предсказания
    </div>
  )

  const displayed = showAll ? list : list.slice(0, 5)
  const hidden = list.length - 5

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black flex items-center gap-2">
          <Target size={20} className="text-purple-400" />
          Кто заполнил предсказания
          <span className="text-sm font-normal text-white/40 ml-1">{list.length} чел.</span>
        </h2>
      </div>

      <div className="space-y-1.5">
        {displayed.map((e, i) => (
          <div key={e.userId} className="flex items-center gap-3 px-3 py-2 rounded-xl border border-white/5 bg-white/[0.02]">
            <span className="text-white/30 text-xs w-6 flex-shrink-0">#{i + 1}</span>
            <span className="font-semibold flex-1 text-sm truncate">{e.userId}</span>
            <span className="text-[10px] text-white/40 flex-shrink-0">
              Группы: <span className="text-white/60 font-bold">{e.groupCount}/8</span>
            </span>
            <span className="text-[10px] text-white/40 flex-shrink-0">
              Плейофф: <span className="text-purple-400 font-bold">{e.bracketCount}/7</span>
            </span>
            <div className="w-16 h-1.5 rounded-full bg-white/10 overflow-hidden flex-shrink-0">
              <div
                className="h-full rounded-full bg-purple-400/60"
                style={{ width: `${Math.round((e.total / 15) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {list.length > 5 && (
        <button
          onClick={() => setShowAll((v) => !v)}
          className="w-full flex items-center justify-center gap-2 py-2 text-xs text-white/40 hover:text-white/70 transition-colors"
        >
          {showAll
            ? <><ChevronUp size={13} /> Свернуть</>
            : <><ChevronDown size={13} /> Показать ещё {hidden} {hidden === 1 ? 'участника' : hidden < 5 ? 'участника' : 'участников'}</>
          }
        </button>
      )}
    </div>
  )
}

// ── Main ──────────────────────────────────────────────────

export default function AdminPage() {
  const isAdmin              = useUserStore((s) => s.isAdmin())
  const entries              = useLeaderboardStore((s) => s.entries)
  const fetchLeaderboard     = useLeaderboardStore((s) => s.fetchLeaderboard)
  const setPredictionPoints  = useLeaderboardStore((s) => s.setPredictionPoints)
  const byUser               = usePredictionsStore((s) => s.byUser)
  const actualResults        = usePredictionsStore((s) => s.actualResults)
  const navigate             = useNavigate()
  const locked            = useTournamentStore((s) => s.fantasyLocked)
  const setFantasyLocked  = useTournamentStore((s) => s.setFantasyLocked)

  // ── Backend predictions (all users) ──────────────────────
  const [backendByUser,        setBackendByUser]        = useState<ByUser | null>(null)
  const [predsFetching,        setPredsFetching]        = useState(false)

  const fetchBackendPredictions = useCallback(async () => {
    setPredsFetching(true)
    try {
      const res = await fetch('/api/predictions/admin/all', { credentials: 'include' })
      if (res.ok) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        setBackendByUser(await res.json() as any as ByUser)
      }
    } catch { /* ignore */ } finally {
      setPredsFetching(false)
    }
  }, [])

  // Refresh all data every time the admin page is opened
  useEffect(() => {
    fetchLeaderboard()
    fetchBackendPredictions()
  }, [fetchLeaderboard, fetchBackendPredictions])

  if (!isAdmin) return <Navigate to="/" replace />

  // FIX #6: write to the persisted store instead of mutating TOURNAMENT directly
  const handleToggleLock = () => {
    setFantasyLocked(!locked)
    toast.success(locked ? 'Фэнтези разблокировано' : 'Фэнтези заблокировано')
  }

  const [syncDay, setSyncDay] = useState<'' | '1' | '2'>('')
  const [showAllUsers,        setShowAllUsers]        = useState(false)
  const [showAllParticipants, setShowAllParticipants] = useState(false)
  const [predForm, setPredForm]         = useState({ userId: '', pts: '' })
  const [predLoading, setPredLoading]   = useState(false)

  // Health check state
  const [health, setHealth] = useState<{ api: boolean | null; db: boolean | null }>({
    api: null, db: null,
  })
  const [healthLoading, setHealthLoading] = useState(false)

  const handleHealthCheck = async () => {
    setHealthLoading(true)
    setHealth({ api: null, db: null })
    const [apiOk, dbOk] = await Promise.all([
      fetch('/api/health', { credentials: 'include' })
        .then((r) => r.ok).catch(() => false),
      fetch('/api/players', { credentials: 'include' })
        .then((r) => r.ok).catch(() => false),
    ])
    setHealth({ api: apiOk, db: dbOk })
    setHealthLoading(false)
  }

  const handleSyncPlayers = async () => {
    try {
      const url = syncDay
        ? `/api/players/sync-from-sheet?day=${syncDay}`
        : '/api/players/sync-from-sheet'
      const res = await fetch(url, { method: 'POST', credentials: 'include' })
      const data = await res.json()
      if (res.ok) {
        const pts = syncDay ? ` (pts день ${syncDay})` : ' (без очков)'
        toast.success(`Синхронизировано игроков: ${data.synced}${pts}`)
      } else {
        toast.error(data.detail ?? 'Ошибка синхронизации')
      }
    } catch {
      toast.error('Ошибка сети')
    }
  }

  const handleClearAllRosters = async () => {
    const confirmed = window.confirm(
      '⚠️ УДАЛИТЬ ВСЕ РОСТЕРЫ?\n\nЭто сотрёт все составы всех участников. Используй только для очистки тестовых данных перед турниром.\n\nПродолжить?'
    )
    if (!confirmed) return
    try {
      const res = await fetch('/api/leaderboard/admin/clear-all-rosters', {
        method: 'POST', credentials: 'include',
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(`🗑 Удалено ${data.deleted_rows} ростер(ов). Лидерборд очищен.`)
        fetchLeaderboard()
      } else {
        toast.error(data.detail ?? 'Ошибка')
      }
    } catch {
      toast.error('Ошибка сети')
    }
  }

  const handleRecalculate = async () => {
    try {
      const res = await fetch('/api/leaderboard/admin/recalculate', {
        method: 'POST', credentials: 'include',
      })
      const data = await res.json()
      if (res.ok) {
        if (data.skipped_days?.length > 0) {
          toast(`⚠️ Пропущено: дни ${data.skipped_days.join(', ')} — нет очков в таблице игроков.\nСначала синхронизируй с нужным днём.`, { duration: 6000 })
        } else {
          toast.success(data.message ?? 'Пересчитано')
        }
        fetchLeaderboard()
      } else {
        toast.error(data.detail ?? 'Ошибка пересчёта')
      }
    } catch {
      toast.error('Ошибка сети')
    }
  }

  const handleExportCSV = () => {
    const header = 'Никнейм,День1,День2,Итого,Состав День1,Состав День2'
    const rows = entries.map((e) => [
      e.login,
      e.day1Points.toFixed(1),
      e.day2Points.toFixed(1),
      e.totalPoints.toFixed(1),
      e.day1?.playerNicknames.join(';') ?? '',
      e.day2?.playerNicknames.join(';') ?? '',
    ].join(','))
    const csv  = [header, ...rows].join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url; a.download = 'storm-fantasy-results.csv'; a.click()
    URL.revokeObjectURL(url)
    toast.success('CSV экспортирован')
  }

  // ── Manual score override ──────────────────────────────────
  const [scoreForm, setScoreForm] = useState({ userId: '', day: 1 as 1 | 2, pts: '' })
  const [scoreLoading, setScoreLoading] = useState(false)

  const handleSetScore = async () => {
    if (!scoreForm.userId.trim()) { toast.error('Введите никнейм'); return }
    const pts = parseFloat(scoreForm.pts)
    if (isNaN(pts) || pts < 0) { toast.error('Введите корректное число очков'); return }
    setScoreLoading(true)
    try {
      const res = await fetch('/api/leaderboard/admin/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ user_id: scoreForm.userId.trim(), day: scoreForm.day, total_pts: pts }),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(`✅ ${scoreForm.userId} | День ${scoreForm.day} → ${pts} очков`)
        setScoreForm((f) => ({ ...f, pts: '' }))
        fetchLeaderboard()
      } else {
        toast.error(data.detail ?? 'Ошибка')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setScoreLoading(false)
    }
  }

  const handleDeleteRoster = async () => {
    const uid = scoreForm.userId.trim()
    if (!uid) { toast.error('Введите никнейм для удаления'); return }
    if (!window.confirm(`Удалить ВСЕ ростеры пользователя "${uid}" из БД?`)) return
    setScoreLoading(true)
    try {
      const res = await fetch('/api/leaderboard/admin/delete-roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ user_id: uid }),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(`🗑 Удалено ${data.deleted_rows} ростер(а) для "${uid}"`)
        setScoreForm((f) => ({ ...f, userId: '', pts: '' }))
        fetchLeaderboard()
      } else {
        toast.error(data.detail ?? 'Ошибка')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setScoreLoading(false)
    }
  }

  const handleSetPredPoints = () => {
    if (!predForm.userId.trim()) { toast.error('Введите никнейм'); return }
    const pts = parseFloat(predForm.pts)
    if (isNaN(pts) || pts < 0) { toast.error('Введите корректное число очков'); return }
    setPredictionPoints(predForm.userId.trim(), pts)
    toast.success(`⭐ ${predForm.userId} → ${pts} очков за предсказания`)
    setPredLoading(false)
    setPredForm((f) => ({ ...f, pts: '' }))
  }

  // ── Registered users list ─────────────────────────────────
  const [users,        setUsers]        = useState<Array<{ nickname: string; role: string; created_at: string | null }>>([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [usersError,   setUsersError]   = useState<string | null>(null)

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true)
    setUsersError(null)
    try {
      const res = await fetch('/api/auth/admin/users', { credentials: 'include' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setUsers(await res.json())
    } catch (e) {
      setUsersError(e instanceof Error ? e.message : 'Ошибка')
    } finally {
      setUsersLoading(false)
    }
  }, [])

  const handleResetUserPassword = useCallback(async (nickname: string) => {
    const newPwd = window.prompt(`Новый пароль для «${nickname}» (минимум 8 символов):`)
    if (!newPwd) return
    if (newPwd.length < 8) { toast.error('Пароль минимум 8 символов'); return }
    try {
      const res = await fetch('/api/auth/admin/set-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ nickname, new_password: newPwd }),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(`🔑 Пароль для «${data.nickname}» обновлён`)
      } else {
        toast.error(data.detail ?? 'Ошибка')
      }
    } catch {
      toast.error('Ошибка сети')
    }
  }, [])

  const handleDeleteUser = useCallback(async (nickname: string) => {
    if (!window.confirm(`Удалить пользователя «${nickname}»?\n\nВсе его ростеры тоже будут удалены. Это действие необратимо.`)) return
    try {
      const res = await fetch('/api/auth/admin/delete-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ nickname }),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(`🗑 Пользователь «${data.deleted}» удалён`)
        setUsers((prev) => prev.filter((u) => u.nickname !== nickname))
        fetchLeaderboard()
      } else {
        toast.error(data.detail ?? 'Ошибка удаления')
      }
    } catch {
      toast.error('Ошибка сети')
    }
  }, [fetchLeaderboard])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  const sheetUrl = `https://docs.google.com/spreadsheets/d/${import.meta.env.VITE_SHEET_ID || '1pp6a3a0Ka6xYgUZQRjAuapbpPTgztExwviMB9U-X4q4'}/edit`

  const sorted = [...entries].sort((a, b) => b.totalPoints - a.totalPoints)

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 md:p-6 max-w-[960px] mx-auto space-y-6"
    >
      {/* Header */}
      <div className="flex items-center gap-3">
        <Shield size={24} className="text-cyan" />
        <div>
          <h1 className="text-3xl font-black">Админ-панель</h1>
          <p className="text-sm text-white/40">Управление турниром</p>
        </div>
      </div>

      {/* Actions */}
      <div className="grid sm:grid-cols-3 gap-3">
        <button onClick={handleToggleLock}
          className={`flex flex-col items-center gap-3 p-5 rounded-3xl border font-bold transition-all ${
            locked
              ? 'border-green-500/30 bg-green-500/10 text-green-400 hover:bg-green-500/20'
              : 'border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20'
          }`}>
          {locked ? <Unlock size={24} /> : <Lock size={24} />}
          {locked ? 'Разблокировать фэнтези' : 'Заблокировать фэнтези'}
        </button>

        <button onClick={handleExportCSV}
          className="flex flex-col items-center gap-3 p-5 rounded-3xl border border-cyan/20 bg-cyan/5 text-cyan hover:bg-cyan/10 font-bold transition-all">
          <RefreshCw size={24} />
          Экспорт CSV
        </button>

        <a href={sheetUrl} target="_blank" rel="noopener noreferrer"
          className="flex flex-col items-center gap-3 p-5 rounded-3xl border border-white/10 bg-white/5 text-white/60 hover:text-white hover:bg-white/10 font-bold transition-all">
          <ExternalLink size={24} />
          Google Sheets
        </a>
      </div>

      {/* Data management */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <a
          href="/api/admin/backup"
          download
          className="flex items-center gap-3 p-4 rounded-3xl border border-green-500/20 bg-green-500/5 text-green-300 hover:bg-green-500/15 font-bold transition-all text-sm"
        >
          <Download size={20} className="flex-shrink-0" />
          <div className="text-left">
            <div>Скачать бекап БД</div>
            <div className="text-xs text-green-400/60 font-normal">JSON-файл: юзеры, ростеры, игроки</div>
          </div>
        </a>
        <div className="flex flex-col gap-2 p-4 rounded-3xl border border-purple-500/20 bg-purple-500/5">
          <button onClick={handleSyncPlayers}
            className="flex items-center gap-3 text-purple-300 hover:text-purple-100 font-bold transition-all text-sm">
            <Database size={20} className="flex-shrink-0" />
            <div className="text-left">
              <div>Синхронизировать игроков</div>
              <div className="text-xs text-purple-400/60 font-normal">Google Sheets → DB</div>
            </div>
          </button>
          <select
            value={syncDay}
            onChange={(e) => setSyncDay(e.target.value as '' | '1' | '2')}
            className="bg-white/5 border border-purple-500/20 rounded-xl px-2 py-1 text-xs text-white focus:outline-none w-full"
          >
            <option value="">Только игроки (без очков)</option>
            <option value="1">+ очки День 1 из таблицы</option>
            <option value="2">+ очки День 2 из таблицы</option>
          </select>
        </div>
        <button onClick={handleRecalculate}
          className="flex items-center gap-3 p-4 rounded-3xl border border-yellow-500/20 bg-yellow-500/5 text-yellow-300 hover:bg-yellow-500/15 font-bold transition-all text-sm">
          <Calculator size={20} className="flex-shrink-0" />
          <div className="text-left">
            <div>Пересчитать все очки</div>
            <div className="text-xs text-yellow-400/60 font-normal">Перезаписать total_pts всех ростеров из players</div>
          </div>
        </button>
        <button onClick={handleClearAllRosters}
          className="flex items-center gap-3 p-4 rounded-3xl border border-red-500/30 bg-red-500/5 text-red-400 hover:bg-red-500/15 font-bold transition-all text-sm">
          <Eraser size={20} className="flex-shrink-0" />
          <div className="text-left">
            <div>Очистить все ростеры</div>
            <div className="text-xs text-red-400/50 font-normal">Удалить все тестовые данные перед турниром</div>
          </div>
        </button>
      </div>

      {/* Stats */}
      {(() => {
        const effectiveByUser = backendByUser ?? byUser
        const predCount = Object.values(effectiveByUser).filter(
          (u) => Object.keys(u.bracketPicks).length > 0 || Object.keys(u.groupPlacements).length > 0
        ).length
        return (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-2xl border border-cyan/15 bg-cyan/5 p-4 text-center">
              <div className="text-xs text-white/40">Зарегистрировано</div>
              <div className="text-3xl font-black text-cyan">{usersLoading ? '…' : users.length}</div>
            </div>
            <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-center">
              <div className="text-xs text-white/40">Состав Д1</div>
              <div className="text-3xl font-black">{entries.filter((e) => e.hasDay1).length}</div>
            </div>
            <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-center">
              <div className="text-xs text-white/40">Состав Д2</div>
              <div className="text-3xl font-black">{entries.filter((e) => e.hasDay2).length}</div>
            </div>
            <div className="rounded-2xl border border-purple-500/15 bg-purple-500/5 p-4 text-center">
              <div className="text-xs text-white/40">Предсказания</div>
              <div className="text-3xl font-black text-purple-400">{predCount}</div>
            </div>
            <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 text-center">
              <div className="text-xs text-white/40">Статус</div>
              <div className={`text-lg font-black ${locked ? 'text-red-400' : 'text-green-400'}`}>
                {locked ? 'Закрыт' : 'Открыт'}
              </div>
            </div>
          </div>
        )
      })()}

      {/* Registered users list */}
      <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-black flex items-center gap-2">
            <UserCheck size={20} className="text-cyan" />
            Зарегистрированные пользователи
            <span className="text-sm font-normal text-white/40 ml-1">{users.length} чел.</span>
          </h2>
          <button
            onClick={fetchUsers}
            disabled={usersLoading}
            className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white/60 transition-colors"
          >
            <RefreshCw size={12} className={usersLoading ? 'animate-spin' : ''} />
            Обновить
          </button>
        </div>

        {usersError && (
          <div className="flex items-center gap-2 text-sm text-red-400 mb-3">
            <AlertCircle size={14} /> {usersError}
          </div>
        )}

        {usersLoading && users.length === 0 ? (
          <div className="text-white/30 text-sm">Загрузка…</div>
        ) : users.length === 0 ? (
          <div className="text-white/30 text-sm">Нет зарегистрированных пользователей</div>
        ) : (() => {
          // API returns newest-first (ORDER BY created_at DESC).
          // Show first 5 by default (= most recently registered).
          const displayedUsers = showAllUsers ? users : users.slice(0, 5)
          const hiddenCount    = users.length - 5
          return (
            <div className="space-y-1">
              {displayedUsers.map((u, i) => (
                <div
                  key={u.nickname}
                  className="flex items-center gap-3 px-3 py-2 rounded-xl border border-white/5 bg-white/[0.02]"
                >
                  <span className="text-white/30 text-xs w-6 flex-shrink-0">{i + 1}</span>
                  <span className="font-semibold flex-1 text-sm">{u.nickname}</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-lg flex-shrink-0 ${
                    u.role === 'admin'
                      ? 'bg-orange/10 text-orange border border-orange/20'
                      : 'bg-cyan/10 text-cyan border border-cyan/20'
                  }`}>
                    {u.role === 'admin' ? '⚡ admin' : 'player'}
                  </span>
                  {u.created_at && (
                    <span className="text-white/30 text-xs flex-shrink-0">
                      {new Date(u.created_at).toLocaleDateString('ru')}
                    </span>
                  )}
                  <button
                    onClick={() => navigate(`/profile/${u.nickname}`)}
                    title={`Просмотреть профиль ${u.nickname}`}
                    className="flex-shrink-0 p-1 rounded-lg text-white/20 hover:text-purple-400 hover:bg-purple-500/10 transition-all"
                  >
                    <Eye size={13} />
                  </button>
                  <button
                    onClick={() => handleResetUserPassword(u.nickname)}
                    title={`Сбросить пароль ${u.nickname}`}
                    className="flex-shrink-0 p-1 rounded-lg text-white/20 hover:text-cyan hover:bg-cyan/10 transition-all"
                  >
                    <KeyRound size={13} />
                  </button>
                  {u.role !== 'admin' && (
                    <button
                      onClick={() => handleDeleteUser(u.nickname)}
                      title={`Удалить ${u.nickname}`}
                      className="flex-shrink-0 p-1 rounded-lg text-white/20 hover:text-red-400 hover:bg-red-500/10 transition-all"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
              {users.length > 5 && (
                <button
                  onClick={() => setShowAllUsers((v) => !v)}
                  className="w-full flex items-center justify-center gap-2 py-2 text-xs text-white/40 hover:text-white/70 transition-colors"
                >
                  {showAllUsers
                    ? <><ChevronUp size={13} /> Свернуть</>
                    : <><ChevronDown size={13} /> Показать ещё {hiddenCount} {hiddenCount === 1 ? 'участника' : hiddenCount < 5 ? 'участника' : 'участников'}</>
                  }
                </button>
              )}
            </div>
          )
        })()}
      </div>

      {/* Prediction actual results */}
      <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
        <h2 className="text-xl font-black mb-4 flex items-center gap-2">
          <Target size={20} className="text-cyan" />
          Фактические результаты предсказаний
        </h2>
        <ActualResultsEditor />
      </div>

      {/* Manual prediction points */}
      <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
        <h2 className="text-xl font-black mb-2 flex items-center gap-2">
          <Trophy size={20} className="text-purple-400" />
          Очки за предсказания
        </h2>
        <p className="text-xs text-white/40 mb-4">
          Сохраняется локально на этом устройстве. Используй когда автоматический расчёт недоступен.
        </p>
        <datalist id="admin-pred-users">
          {entries.map((e) => <option key={e.id} value={e.id} />)}
        </datalist>
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/50">Никнейм участника</label>
            <input
              type="text"
              list="admin-pred-users"
              placeholder={entries[0]?.id ?? 'Nickname'}
              value={predForm.userId}
              onChange={(e) => setPredForm((f) => ({ ...f, userId: e.target.value }))}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-purple-400/40 w-48"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/50">Очки предсказания</label>
            <input
              type="number"
              min="0"
              step="0.5"
              placeholder="25.0"
              value={predForm.pts}
              onChange={(e) => setPredForm((f) => ({ ...f, pts: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && handleSetPredPoints()}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-purple-400/40 w-28"
            />
          </div>
          <button
            onClick={handleSetPredPoints}
            disabled={predLoading}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-purple-500/15 border border-purple-500/25 text-purple-300 font-bold text-sm hover:bg-purple-500/25 transition-all disabled:opacity-40"
          >
            <Star size={15} />
            Установить
          </button>
        </div>
      </div>

      {/* Manual score override */}
      <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
        <h2 className="text-xl font-black mb-4 flex items-center gap-2">
          <Edit3 size={20} className="text-orange-400" />
          Ручная установка очков
        </h2>
        <p className="text-xs text-white/40 mb-4">
          Используй после подсчёта итогов в таблице. Если ростер не был сохранён — создаётся пустой с указанными очками.
        </p>
        {/* Datalist populated from leaderboard store — shows exact user_ids from DB */}
        <datalist id="admin-users">
          {entries.map((e) => <option key={e.id} value={e.id} />)}
        </datalist>

        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/50">
              Никнейм участника <span className="text-orange-400/60">(точно как в DB)</span>
            </label>
            <input
              type="text"
              list="admin-users"
              placeholder={entries[1]?.id ?? 'ShibalaТМ'}
              value={scoreForm.userId}
              onChange={(e) => setScoreForm((f) => ({ ...f, userId: e.target.value }))}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-orange-400/40 w-48"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/50">День</label>
            <select
              value={scoreForm.day}
              onChange={(e) => setScoreForm((f) => ({ ...f, day: Number(e.target.value) as 1 | 2 }))}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-400/40 w-24"
            >
              <option value={1}>День 1</option>
              <option value={2}>День 2</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/50">Очки</label>
            <input
              type="number"
              min="0"
              step="0.5"
              placeholder="90.0"
              value={scoreForm.pts}
              onChange={(e) => setScoreForm((f) => ({ ...f, pts: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && handleSetScore()}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-orange-400/40 w-28"
            />
          </div>
          <button
            onClick={handleSetScore}
            disabled={scoreLoading}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-orange-500/15 border border-orange-500/25 text-orange-300 font-bold text-sm hover:bg-orange-500/25 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {scoreLoading ? <RefreshCw size={15} className="animate-spin" /> : <Save size={15} />}
            Установить
          </button>
          <button
            onClick={handleDeleteRoster}
            disabled={scoreLoading}
            title="Удалить все ростеры этого пользователя из БД"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 font-bold text-sm hover:bg-red-500/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Trash2 size={15} />
            Удалить
          </button>
        </div>
      </div>

      {/* Health check */}
      <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-black flex items-center gap-2">
            <Activity size={20} className="text-green-400" />
            Состояние сервисов
          </h2>
          <button
            onClick={handleHealthCheck}
            disabled={healthLoading}
            className="flex items-center gap-1.5 text-xs text-white/40 hover:text-white/70 transition-colors disabled:opacity-40"
          >
            <RefreshCw size={12} className={healthLoading ? 'animate-spin' : ''} />
            Проверить
          </button>
        </div>
        <div className="flex flex-wrap gap-3">
          {([
            { key: 'api', label: 'API / FastAPI' },
            { key: 'db',  label: 'База данных' },
          ] as const).map(({ key, label }) => {
            const status = health[key]
            return (
              <div key={key}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-semibold ${
                  status === null
                    ? 'border-white/10 bg-white/5 text-white/30'
                    : status
                      ? 'border-green-500/30 bg-green-500/10 text-green-300'
                      : 'border-red-500/30 bg-red-500/10 text-red-400'
                }`}>
                {status === null
                  ? <span className="w-3 h-3 rounded-full bg-white/20 flex-shrink-0" />
                  : status
                    ? <CheckCircle size={14} className="flex-shrink-0" />
                    : <XCircle size={14} className="flex-shrink-0" />
                }
                {label}
              </div>
            )
          })}
          {health.api === null && health.db === null && (
            <p className="text-xs text-white/25 self-center">
              Нажми «Проверить» чтобы пингануть сервер
            </p>
          )}
        </div>
      </div>

      {/* ─── Who filled predictions ─────────────────────────────────── */}
      <div className="space-y-1">
        <div className="flex items-center justify-end">
          <button
            onClick={fetchBackendPredictions}
            disabled={predsFetching}
            className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white/60 transition-colors"
          >
            <RefreshCw size={12} className={predsFetching ? 'animate-spin' : ''} />
            {backendByUser ? 'Обновить предсказания' : 'Загрузить предсказания'}
          </button>
        </div>
        <PredictionCompletersList byUser={backendByUser ?? byUser} />
      </div>

      {/* ─── Extended Prediction Statistics ────────────────────────────── */}
      <PredictionStats byUser={backendByUser ?? byUser} actualResults={actualResults} />

      {/* All participants with rosters */}
      <div>
        <h2 className="text-xl font-black mb-3 flex items-center gap-2">
          <Users size={20} />
          Все участники — составы
        </h2>

        {sorted.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-white/30 text-sm">
            Никто ещё не сохранил ростер
          </div>
        ) : (
          <div className="space-y-2">
            {(showAllParticipants ? sorted : sorted.slice(0, 5)).map((entry, i) => (
              <ParticipantRow key={entry.id} entry={entry} rank={i + 1} />
            ))}
            {sorted.length > 5 && (
              <button
                onClick={() => setShowAllParticipants((v) => !v)}
                className="w-full flex items-center justify-center gap-2 py-2 text-xs text-white/40 hover:text-white/70 transition-colors"
              >
                {showAllParticipants
                  ? <><ChevronUp size={13} /> Свернуть</>
                  : <><ChevronDown size={13} /> Показать ещё {sorted.length - 5} {(sorted.length - 5) === 1 ? 'участника' : (sorted.length - 5) < 5 ? 'участника' : 'участников'}</>
                }
              </button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  )
}