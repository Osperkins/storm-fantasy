import { useState, useEffect, useCallback, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Lock, Unlock, RefreshCw, Users, Shield, ExternalLink, ChevronDown, ChevronUp, Crown, Star, Target, Save, Database, Calculator, Download, Edit3, AlertCircle, Trash2, Eraser, UserCheck, KeyRound, RotateCcw, Trophy, Eye, Activity, CheckCircle, XCircle, Sparkles, Loader2, BarChart2, X, Zap, Settings, Droplets, EyeIcon } from 'lucide-react'
import { useConfigStore, type TabVisibility, DEFAULT_TAB_VISIBILITY } from '../../store/configStore'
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

  const [saving,      setSaving]      = useState(false)
  const [calculating, setCalculating] = useState(false)

  const handleSave = async () => {
    setActualResults({ actualGroupPlacements: groupPlacements, actualBracketResults: bracketResults })
    setSaving(true)
    try {
      const res = await fetch('/api/predictions/admin/set-results', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          group_placements: groupPlacements,
          bracket_results:  bracketResults,
        }),
      })
      if (res.ok) {
        toast.success('Фактические результаты сохранены ✓')
      } else {
        toast.error('Ошибка сохранения на сервер')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setSaving(false)
    }
  }

  const handleCalculate = async () => {
    setCalculating(true)
    try {
      const res = await fetch('/api/predictions/admin/calculate-scores', {
        method: 'POST',
        credentials: 'include',
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(`✅ Рассчитано ${data.calculated} участников`)
      } else {
        toast.error(data.detail ?? 'Ошибка расчёта')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setCalculating(false)
    }
  }

  const handleReset = () => {
    if (!window.confirm('Сбросить все фактические результаты?\n\nОчки за предсказания обнулятся у всех участников на этом устройстве.')) return
    setGroupPlacements({})
    setBracketResults({})
    setActualResults({ actualGroupPlacements: {}, actualBracketResults: {} })
    fetch('/api/predictions/admin/set-results', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ group_placements: {}, bracket_results: {} }),
    }).catch(() => {})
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
          disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-cyan/10 border border-cyan/20 text-cyan font-bold text-sm hover:bg-cyan/20 transition-all disabled:opacity-40"
        >
          {saving ? <RefreshCw size={15} className="animate-spin" /> : <Save size={15} />}
          Сохранить результаты
        </button>
        <button
          onClick={handleCalculate}
          disabled={calculating}
          className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-300 font-bold text-sm hover:bg-purple-500/20 transition-all disabled:opacity-40"
        >
          {calculating ? <RefreshCw size={15} className="animate-spin" /> : <Calculator size={15} />}
          Рассчитать очки за предсказания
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

type ByUser = Record<string, { groupPlacements: Record<number, number>; bracketPicks: Record<string, number> }>

// ── Prediction statistics ─────────────────────────────────

interface PredictionStatsProps {
  byUser:           ByUser
  registeredUsers:  Array<{ nickname: string }>
}

function PredictionStats({ byUser, registeredUsers }: PredictionStatsProps) {
  const allPredUsers = Object.values(byUser)
  const total        = Object.keys(byUser).length

  // Breakdown по стадиям
  const groupCount   = allPredUsers.filter((u) => Object.keys(u.groupPlacements).length > 0).length
  const bracketCount = allPredUsers.filter((u) => Object.keys(u.bracketPicks).length > 0).length

  // Подсчёт пиков на чемпиона (gf1) + список по никам
  const champCounts: Record<number, number> = {}
  const userChampPick: Record<string, number | null> = {}   // nickname → teamId | null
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

  // Кто НЕ выбрал чемпиона: зарегистрированные пользователи без gf1
  const missingChamp = registeredUsers.filter((u) => {
    const pred = byUser[u.nickname]
    return !pred || !pred.bracketPicks['gf1']
  })

  // Кто выбрал — список ников с командой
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
      {/* Прогресс по стадиям */}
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

      {/* Список команд по пикам на чемпиона */}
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

      {/* Детальная таблица — кто выбрал / кто нет */}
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
              {/* Не выбрали */}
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

              {/* Выбрали */}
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

// ── Analytics Types ────────────────────────────────────────
interface AnalyticsBucket { bucket: string | null; count: number }
interface AnalyticsData {
  hourly: { users: AnalyticsBucket[]; rosters: AnalyticsBucket[]; predictions: AnalyticsBucket[] }
  daily:  { users: AnalyticsBucket[]; rosters: AnalyticsBucket[]; predictions: AnalyticsBucket[] }
}

const COLOR_HEX: Record<string, string> = {
  'bg-cyan':       '#00E5FF',
  'bg-yellow-400': '#FACC15',
  'bg-purple-400': '#C084FC',
}

// ── MiniBarChart ────────────────────────────────────────────
function MiniBarChart({ data, color, label }: { data: AnalyticsBucket[]; color: string; label: string }) {
  const hex = COLOR_HEX[color] ?? '#00E5FF'
  const maxCount = useMemo(() => Math.max(1, ...data.map((d) => d.count)), [data])
  const W = 680
  const H = 120
  const PAD_L = 28
  const PAD_B = 28
  const chartW = W - PAD_L - 4
  const chartH = H - PAD_B - 6
  const n = data.length

  if (n === 0) {
    return (
      <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
        <div className="text-xs text-white/40 mb-2 font-semibold uppercase tracking-wider">{label}</div>
        <div className="flex items-center justify-center h-20 text-white/20 text-sm">Нет данных</div>
      </div>
    )
  }

  const barW   = Math.max(2, Math.floor(chartW / n) - 2)
  const step   = chartW / n

  // Y-axis ticks (0, max/2, max)
  const yTicks = [0, Math.round(maxCount / 2), maxCount]

  // Format bucket label: show hour or day depending on granularity
  const fmtLabel = (b: string | null): string => {
    if (!b) return ''
    const d = new Date(b)
    if (isNaN(d.getTime())) return ''
    const h = d.getUTCHours()
    const day = d.getUTCDate()
    const mon = d.getUTCMonth() + 1
    // If time component is non-zero, we're in hourly mode
    return `${String(day).padStart(2,'0')}.${String(mon).padStart(2,'0')} ${String(h).padStart(2,'0')}:00`
  }

  // Only show every Nth x-label to avoid overlap
  const showEvery = Math.ceil(n / 8)

  return (
    <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
      <div className="text-xs text-white/40 mb-3 font-semibold uppercase tracking-wider flex items-center gap-2">
        <span className={`inline-block w-2 h-2 rounded-full ${color}`} />
        {label}
        <span className="ml-auto text-white/25 normal-case tracking-normal">
          всего: {data.reduce((s, d) => s + d.count, 0)}
        </span>
      </div>
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full"
          style={{ minWidth: `${Math.max(300, n * 8)}px`, height: '120px' }}
        >
          {/* Y-axis grid lines */}
          {yTicks.map((v) => {
            const y = PAD_B + chartH - (v / maxCount) * chartH
            return (
              <g key={v}>
                <line x1={PAD_L} y1={y} x2={W - 4} y2={y} stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
                <text x={PAD_L - 3} y={y + 3} textAnchor="end" fill="rgba(255,255,255,0.25)" fontSize="9">{v}</text>
              </g>
            )
          })}
          {/* Bars */}
          {data.map((d, i) => {
            const barH   = Math.max(1, (d.count / maxCount) * chartH)
            const x      = PAD_L + i * step + (step - barW) / 2
            const y      = PAD_B + chartH - barH
            const lbl    = fmtLabel(d.bucket)
            return (
              <g key={i}>
                <rect
                  x={x} y={y}
                  width={barW} height={barH}
                  rx="2"
                  fill={hex}
                  opacity={0.7}
                />
                {i % showEvery === 0 && lbl && (
                  <text
                    x={x + barW / 2}
                    y={H - 2}
                    textAnchor="middle"
                    fill="rgba(255,255,255,0.2)"
                    fontSize="7"
                    transform={`rotate(-30 ${x + barW / 2} ${H - 2})`}
                  >
                    {lbl}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}

// ── ChartsPanel ─────────────────────────────────────────────
function ChartsPanel() {
  const [data,    setData]    = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState<string | null>(null)
  const [mode,    setMode]    = useState<'hourly' | 'daily'>('hourly')

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/analytics', { credentials: 'include' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setData(await res.json())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка загрузки')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  const series = data ? data[mode] : null

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="text-xl font-black flex items-center gap-2 flex-1">
          <BarChart2 size={20} className="text-cyan" />
          Аналитика активности
        </h2>
        <div className="flex rounded-xl border border-white/10 overflow-hidden text-xs font-bold">
          {(['hourly', 'daily'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 transition-all ${
                mode === m ? 'bg-cyan/20 text-cyan' : 'text-white/40 hover:text-white/70 hover:bg-white/5'
              }`}
            >
              {m === 'hourly' ? 'По часам' : 'По дням'}
            </button>
          ))}
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/10 bg-white/5 text-white/50 text-xs hover:text-white hover:bg-white/10 transition-all disabled:opacity-40"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
          Обновить
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-16 text-white/30 gap-3">
          <Loader2 size={20} className="animate-spin" />
          Загрузка данных…
        </div>
      )}

      {!loading && series && (
        <div className="space-y-4">
          <MiniBarChart
            data={series.users}
            color="bg-cyan"
            label="Регистрации пользователей"
          />
          <MiniBarChart
            data={series.rosters}
            color="bg-yellow-400"
            label="Сохранённые ростеры"
          />
          <MiniBarChart
            data={series.predictions}
            color="bg-purple-400"
            label="Активность предсказаний"
          />

          {/* Summary numbers */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-cyan/15 bg-cyan/5 p-4 text-center">
              <div className="text-xs text-white/40 mb-1">Всего пользователей</div>
              <div className="text-2xl font-black text-cyan">
                {series.users.reduce((s, d) => s + d.count, 0)}
              </div>
            </div>
            <div className="rounded-2xl border border-yellow-400/15 bg-yellow-400/5 p-4 text-center">
              <div className="text-xs text-white/40 mb-1">Ростеров сохранено</div>
              <div className="text-2xl font-black text-yellow-300">
                {series.rosters.reduce((s, d) => s + d.count, 0)}
              </div>
            </div>
            <div className="rounded-2xl border border-purple-500/15 bg-purple-500/5 p-4 text-center">
              <div className="text-xs text-white/40 mb-1">Предсказаний сохранено</div>
              <div className="text-2xl font-black text-purple-400">
                {series.predictions.reduce((s, d) => s + d.count, 0)}
              </div>
            </div>
          </div>
        </div>
      )}

      {!loading && !error && series && series.users.length === 0 && series.rosters.length === 0 && (
        <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-white/30 text-sm">
          Данных пока нет — пользователи ещё не регистрировались
        </div>
      )}
    </div>
  )
}

// ── Event rolls manager ────────────────────────────────────

type RollEntry = {
  user_id: string
  day: 1 | 2
  rolls: Record<string, { event_id: number; icon: string; name: string; type: string; pct: number }>
  rolled_at: string
}

function EventRollsManager() {
  const [rolls,    setRolls]    = useState<RollEntry[] | null>(null)
  const [loading,  setLoading]  = useState(false)
  const [clearing, setClearing] = useState<string>('')   // 'all' | '<user_id>:<day>'
  const [search,   setSearch]   = useState('')

  const fetch_ = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/events/rolls', { credentials: 'include' })
      if (res.ok) setRolls(await res.json())
      else toast.error('Не удалось загрузить броски')
    } catch { toast.error('Ошибка сети') }
    finally  { setLoading(false) }
  }, [])

  useEffect(() => { fetch_() }, [fetch_])

  const handleClearAll = async () => {
    if (!window.confirm('Удалить ВСЕ броски событий?\n\nВсе пользователи смогут бросить заново. Это действие необратимо.')) return
    setClearing('all')
    try {
      const res = await fetch('/api/events/rolls', { method: 'DELETE', credentials: 'include' })
      const d   = await res.json()
      if (res.ok) { toast.success(`Удалено ${d.deleted_rows} броска(ов)`); setRolls([]) }
      else toast.error('Ошибка')
    } catch { toast.error('Ошибка сети') }
    finally  { setClearing('') }
  }

  const handleClearUser = async (userId: string, day?: 1 | 2) => {
    const key = day ? `${userId}:${day}` : userId
    setClearing(key)
    try {
      const url = day
        ? `/api/events/rolls/${encodeURIComponent(userId)}?day=${day}`
        : `/api/events/rolls/${encodeURIComponent(userId)}`
      const res = await fetch(url, { method: 'DELETE', credentials: 'include' })
      const d   = await res.json()
      if (res.ok) {
        toast.success(`Бросок «${userId}»${day ? ` Д${day}` : ''} удалён`)
        setRolls((prev) => prev?.filter((r) =>
          day ? !(r.user_id === userId && r.day === day) : r.user_id !== userId
        ) ?? null)
      } else toast.error(d.detail ?? 'Ошибка')
    } catch { toast.error('Ошибка сети') }
    finally  { setClearing('') }
  }

  const filtered = search
    ? rolls?.filter((r) => r.user_id.toLowerCase().includes(search.toLowerCase()))
    : rolls

  // Group by user
  const byUser = (filtered ?? []).reduce<Record<string, RollEntry[]>>((acc, r) => {
    ;(acc[r.user_id] ??= []).push(r)
    return acc
  }, {})

  const typeColors = { buff: 'text-green-400', debuff: 'text-red-400', neutral: 'text-white/40' }

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-black flex items-center gap-2 flex-1">
          <RotateCcw size={20} className="text-purple-400" />
          Броски событий
          {rolls !== null && (
            <span className="text-sm font-normal text-white/40">{rolls.length} запис(ей)</span>
          )}
        </h2>
        <button
          onClick={handleClearAll}
          disabled={clearing === 'all' || !rolls?.length}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/25 text-red-400 text-sm font-bold hover:bg-red-500/20 transition-all disabled:opacity-40"
        >
          {clearing === 'all' ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
          Сбросить все
        </button>
        <button
          onClick={fetch_}
          disabled={loading}
          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white/50 text-sm hover:bg-white/10 transition-all disabled:opacity-40"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      <p className="text-xs text-white/40">
        Каждый пользователь может бросить события один раз на каждый день. Здесь можно сбросить бросок конкретного пользователя, чтобы он смог сделать его заново.
      </p>

      {/* Search */}
      {(rolls?.length ?? 0) > 3 && (
        <div className="relative">
          <input
            type="text"
            placeholder="Поиск по нику…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-3 pr-8 py-2 rounded-xl border border-white/10 bg-white/5 text-sm placeholder-white/20 text-white focus:outline-none focus:border-purple-400/30"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/60">
              <X size={12} />
            </button>
          )}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center gap-2 text-white/30 text-sm py-4 justify-center">
          <Loader2 size={16} className="animate-spin" /> Загрузка…
        </div>
      )}

      {/* Empty */}
      {!loading && rolls?.length === 0 && (
        <p className="text-center text-white/25 text-xs py-4">Никто ещё не бросал события</p>
      )}

      {/* Rolls grouped by user */}
      {!loading && Object.keys(byUser).length > 0 && (
        <div className="space-y-2">
          {Object.entries(byUser).map(([userId, userRolls]) => {
            const clearingUser = clearing === userId
            const sortedRolls  = [...userRolls].sort((a, b) => a.day - b.day)
            return (
              <div key={userId} className="rounded-2xl border border-white/5 bg-white/[0.02] overflow-hidden">
                {/* User header */}
                <div className="flex items-center gap-3 px-4 py-2.5 border-b border-white/5">
                  <span className="font-bold text-sm flex-1">{userId}</span>
                  <div className="flex gap-1">
                    {sortedRolls.map((r) => (
                      <button
                        key={r.day}
                        disabled={clearing === `${userId}:${r.day}`}
                        onClick={() => handleClearUser(userId, r.day)}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400/80 text-xs font-bold hover:bg-red-500/20 transition-all disabled:opacity-40"
                      >
                        {clearing === `${userId}:${r.day}` ? <Loader2 size={11} className="animate-spin" /> : <X size={11} />}
                        Д{r.day}
                      </button>
                    ))}
                    <button
                      disabled={clearingUser}
                      onClick={() => handleClearUser(userId)}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-500/15 border border-red-500/25 text-red-400 text-xs font-bold hover:bg-red-500/25 transition-all disabled:opacity-40"
                    >
                      {clearingUser ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
                      Все
                    </button>
                  </div>
                </div>

                {/* Roll rows */}
                {sortedRolls.map((r) => (
                  <div key={r.day} className="px-4 py-2 border-b border-white/[0.03] last:border-0">
                    <div className="text-[10px] text-white/30 mb-1.5 font-bold uppercase tracking-wider">День {r.day}</div>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(r.rolls).map(([role, ev]) => (
                        <div key={role} className="flex items-center gap-1.5 rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-1">
                          <span className="text-sm">{ev.icon}</span>
                          <span className="text-xs text-white/50">{role}</span>
                          <span className={`text-xs font-bold ${typeColors[ev.type as keyof typeof typeColors] ?? 'text-white/40'}`}>
                            {ev.type === 'debuff' ? '−' : '+'}{ev.pct}%
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="text-[10px] text-white/20 mt-1">
                      {new Date(r.rolled_at).toLocaleString('ru')}
                    </div>
                  </div>
                ))}
              </div>
            )
          })}
        </div>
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
  const navigate             = useNavigate()
  const locked           = useTournamentStore((s) => s.fantasyLocked)
  const setBackendLock   = useTournamentStore((s) => s.setBackendLock)

  // ── Backend predictions (all users) — used for predCount stat ───────────
  const [backendByUser, setBackendByUser] = useState<ByUser | null>(null)

  const fetchBackendPredictions = useCallback(async () => {
    try {
      const res = await fetch('/api/predictions/admin/all', { credentials: 'include' })
      if (res.ok) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        setBackendByUser(await res.json() as any as ByUser)
      }
    } catch { /* ignore */ }
  }, [])

  // Refresh all data every time the admin page is opened
  useEffect(() => {
    fetchLeaderboard()
    fetchBackendPredictions()
  }, [fetchLeaderboard, fetchBackendPredictions])

  if (!isAdmin) return <Navigate to="/" replace />

  // Write lock state to the backend so it propagates to all users' browsers.
  const handleToggleLock = async () => {
    const ok = await setBackendLock(!locked)
    if (ok) {
      toast.success(locked ? 'Фэнтези разблокировано' : 'Фэнтези заблокировано')
    } else {
      toast.error('Не удалось изменить блокировку — проверь соединение')
    }
  }

  const [activeTab,            setActiveTab]            = useState<'main' | 'charts' | 'settings'>('main')

  // ── Config store ──────────────────────────────────────────────
  const sodaPlayerStore    = useConfigStore((s) => s.sodaPlayer)
  const setSodaPlayerStore = useConfigStore((s) => s.setSodaPlayer)
  const tabVisStore        = useConfigStore((s) => s.tabVisibility)
  const setTabVisStore     = useConfigStore((s) => s.setTabVisibility)

  // ── Soda player state ─────────────────────────────────────────
  const [sodaInput,  setSodaInput]  = useState('')
  const [sodaSaving, setSodaSaving] = useState(false)

  // ── Events state ──────────────────────────────────────────────
  type PlayerEvent = {
    id: number; player_id: number; icon: string; title: string
    description: string; effect_type: string; is_active: boolean
    nickname: string; team: string; avatar: string; role: string
  }
  type EventForm = { player_id: string; icon: string; title: string; description: string; effect_type: string }
  const [eventsData,    setEventsData]    = useState<PlayerEvent[] | null>(null)
  const [eventsLoading, setEventsLoading] = useState(false)
  const [eventForm,     setEventForm]     = useState<EventForm>({ player_id: '', icon: '⚡', title: '', description: '', effect_type: 'neutral' })
  const [savingEvent,   setSavingEvent]   = useState(false)
  const [settingsPlayers, setSettingsPlayers] = useState<{ id: number; nickname: string; team: string }[]>([])

  // ── Settings tab helpers ──────────────────────────────────────
  const fetchSettingsEvents = useCallback(async () => {
    setEventsLoading(true)
    try {
      const r = await fetch('/api/events', { credentials: 'include' })
      setEventsData(await r.json())
    } catch { setEventsData([]) }
    finally  { setEventsLoading(false) }
  }, [])

  useEffect(() => {
    if (activeTab !== 'settings') return
    setSodaInput(sodaPlayerStore ?? '')
    fetchSettingsEvents()
    if (settingsPlayers.length === 0) {
      fetch('/api/players?day=1', { credentials: 'include' })
        .then((r) => r.json())
        .then((data: { id: number; nickname: string; team: string }[]) => setSettingsPlayers(data))
        .catch(() => {})
    }
  }, [activeTab, sodaPlayerStore, fetchSettingsEvents, settingsPlayers.length])

  const handleSaveSoda = async () => {
    setSodaSaving(true)
    try {
      await setSodaPlayerStore(sodaInput.trim() || null)
      toast.success(sodaInput.trim() ? `Содовая → ${sodaInput.trim()}` : 'Содовая снята')
    } catch { toast.error('Ошибка сохранения') }
    finally  { setSodaSaving(false) }
  }

  const handleCreateEvent = async () => {
    if (!eventForm.player_id || !eventForm.title.trim() || !eventForm.description.trim()) {
      toast.error('Заполни все поля')
      return
    }
    setSavingEvent(true)
    try {
      await fetch('/api/events', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          player_id:   Number(eventForm.player_id),
          icon:        eventForm.icon || '⚡',
          title:       eventForm.title,
          description: eventForm.description,
          effect_type: eventForm.effect_type,
        }),
      })
      toast.success('Событие создано')
      setEventForm({ player_id: '', icon: '⚡', title: '', description: '', effect_type: 'neutral' })
      await fetchSettingsEvents()
    } catch { toast.error('Ошибка создания') }
    finally  { setSavingEvent(false) }
  }

  const handleDeleteEvent = async (id: number) => {
    try {
      await fetch(`/api/events/${id}`, { method: 'DELETE', credentials: 'include' })
      setEventsData((prev) => prev?.filter((e) => e.id !== id) ?? null)
    } catch { toast.error('Ошибка удаления') }
  }

  const [syncDay,              setSyncDay]              = useState<'' | '1' | '2'>('')
  const [showAllUsers,        setShowAllUsers]          = useState(false)
  const [showAllParticipants, setShowAllParticipants]   = useState(false)

  // ── Best possible rosters ──────────────────────────────────
  type BestRosterPlayer = { id: number; nickname: string; team: string; role: string; mmr: number; avatar: string; pts: number; is_captain: boolean }
  type BestRoster = { total_pts: number; total_mmr: number; players: BestRosterPlayer[] }
  const [bestDay,      setBestDay]      = useState<1 | 2>(1)
  const [bestRosters,  setBestRosters]  = useState<BestRoster[] | null>(null)
  const [bestLoading,  setBestLoading]  = useState(false)
  const [bestExpanded, setBestExpanded] = useState<number | null>(0)
  const [predForm, setPredForm]         = useState({ userId: '', pts: '' })
  const [predLoading, setPredLoading]   = useState(false)

  // ── Redis / Rate-limit dashboard ──────────────────────────────
  type RlEntry = { key: string; value: string | null; ttl: number; category: string }
  type RlData  = { total_keys: number; shown: number; by_category: Record<string, number>; entries: RlEntry[] }
  const [rlData,    setRlData]    = useState<RlData | null>(null)
  const [rlLoading, setRlLoading] = useState(false)
  const [rlFilter,  setRlFilter]  = useState<string>('all')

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
      fetch('/api/players?day=1', { credentials: 'include' })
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

  const handleClearAllPredictions = async () => {
    if (!window.confirm(
      '⚠️ СБРОСИТЬ ВСЕ ПРЕДСКАЗАНИЯ?\n\nЭто удалит сетки прогнозов всех участников из базы данных. Используй только для очистки тестовых данных.\n\nПродолжить?'
    )) return
    try {
      const res = await fetch('/api/predictions/admin/clear-all', {
        method: 'POST', credentials: 'include',
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(`🗑 Предсказания удалены (${data.deleted_rows} записей)`)
        setBackendByUser(null)
        fetchBackendPredictions()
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

  const handleBustLeaderboardCache = async () => {
    try {
      const res = await fetch('/api/leaderboard/admin/refresh-cache', {
        method: 'POST', credentials: 'include',
      })
      if (res.ok) {
        toast.success('Кэш лидерборда сброшен — обновляем…')
        fetchLeaderboard(true)
      } else {
        toast.error('Ошибка сброса кэша')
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

  const [backupLoading, setBackupLoading] = useState(false)

  const handleDownloadBackup = async () => {
    setBackupLoading(true)
    try {
      const res = await fetch('/api/admin/backup', { credentials: 'include' })
      if (!res.ok) { toast.error(`Ошибка бекапа: HTTP ${res.status}`); return }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const backup: any = await res.json()

      // Merge: add human-readable participants_summary with resolved team names
      const effectivePreds = backendByUser ?? byUser
      const sorted = [...entries].sort((a, b) => b.totalPoints - a.totalPoints)
      const participants = sorted.map((e, idx) => {
        const preds = effectivePreds[e.login] ?? { groupPlacements: {}, bracketPicks: {} }
        const gf1Id = preds.bracketPicks['gf1'] as number | undefined
        const championTeam = gf1Id != null ? (teams.find((t) => t.id === gf1Id)?.name ?? null) : null
        return {
          rank:              idx + 1,
          nickname:          e.login,
          total_points:      e.totalPoints,
          day1_points:       e.day1Points,
          day2_points:       e.day2Points,
          prediction_points: e.predictionPoints,
          has_day1:          e.hasDay1,
          has_day2:          e.hasDay2,
          champion_pick:     championTeam,
          predictions: {
            group_placements: preds.groupPlacements,
            bracket_picks:    preds.bracketPicks,
          },
        }
      })
      backup.participants_summary = participants

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: 'application/json;charset=utf-8' },
      )
      const url = URL.createObjectURL(blob)
      const a   = document.createElement('a')
      const ts  = new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', '-')
      a.href = url; a.download = `storm-fantasy-backup-${ts}.json`; a.click()
      URL.revokeObjectURL(url)
      toast.success('Бекап скачан')
    } catch {
      toast.error('Ошибка скачивания бекапа')
    } finally {
      setBackupLoading(false)
    }
  }

  // ── Manual score override ──────────────────────────────────
  const [scoreForm, setScoreForm] = useState({ userId: '', day: 1 as 1 | 2, pts: '' })
  const [scoreLoading, setScoreLoading] = useState(false)

  // ── Batch CSV score import ─────────────────────────────────
  const [csvText,       setCsvText]       = useState('')
  const [csvParsed,     setCsvParsed]     = useState<Array<{ userId: string; day: 1 | 2; pts: number }>>([])
  const [csvError,      setCsvError]      = useState<string | null>(null)
  const [csvImporting,  setCsvImporting]  = useState(false)
  const [csvImportDone, setCsvImportDone] = useState(false)

  const parseCsv = (raw: string) => {
    setCsvError(null); setCsvImportDone(false)
    const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean)
    const parsed: Array<{ userId: string; day: 1 | 2; pts: number }> = []
    const errors: string[] = []
    for (const [i, line] of lines.entries()) {
      // Skip header rows
      if (i === 0 && /никнейм|nickname|user/i.test(line)) continue
      const parts = line.split(/[,;\t]/).map((p) => p.trim())
      if (parts.length < 3) { errors.push(`Строка ${i + 1}: нужно 3 колонки (ник, день, очки)`); continue }
      const [userId, dayStr, ptsStr] = parts
      const day = parseInt(dayStr, 10) as 1 | 2
      const pts = parseFloat(ptsStr)
      if (!userId) { errors.push(`Строка ${i + 1}: пустой никнейм`); continue }
      if (day !== 1 && day !== 2) { errors.push(`Строка ${i + 1}: день должен быть 1 или 2`); continue }
      if (isNaN(pts) || pts < 0) { errors.push(`Строка ${i + 1}: некорректные очки "${ptsStr}"`); continue }
      parsed.push({ userId, day, pts })
    }
    if (errors.length > 0) { setCsvError(errors.join('\n')); setCsvParsed([]); return }
    if (parsed.length === 0) { setCsvError('Не найдено ни одной строки для импорта'); return }
    setCsvParsed(parsed)
  }

  const handleCsvImport = async () => {
    if (csvParsed.length === 0) return
    setCsvImporting(true); setCsvImportDone(false)
    let ok = 0; let fail = 0
    for (const { userId, day, pts } of csvParsed) {
      try {
        const res = await fetch('/api/leaderboard/admin/scores', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ user_id: userId, day, total_pts: pts }),
        })
        if (res.ok) ok++; else fail++
      } catch { fail++ }
    }
    setCsvImporting(false); setCsvImportDone(true)
    if (fail === 0) toast.success(`✅ Импортировано ${ok} записей`)
    else toast(`Импортировано ${ok}, ошибок: ${fail}`, { icon: '⚠️' })
    fetchLeaderboard()
    if (fail === 0) { setCsvText(''); setCsvParsed([]) }
  }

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

  const handleSetPredPoints = async () => {
    if (!predForm.userId.trim()) { toast.error('Введите никнейм'); return }
    const pts = parseFloat(predForm.pts)
    if (isNaN(pts) || pts < 0) { toast.error('Введите корректное число очков'); return }
    setPredLoading(true)
    try {
      const res = await fetch('/api/predictions/admin/set-user-score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ user_id: predForm.userId.trim(), prediction_pts: pts }),
      })
      const data = await res.json()
      if (res.ok) {
        setPredictionPoints(predForm.userId.trim(), pts)  // update local store too
        toast.success(`⭐ ${predForm.userId} → ${pts} очков за предсказания`)
        setPredForm((f) => ({ ...f, pts: '' }))
        fetchLeaderboard()
      } else {
        toast.error(data.detail ?? 'Ошибка')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setPredLoading(false)
    }
  }

  // ── Registered users list ─────────────────────────────────
  const [users,        setUsers]        = useState<Array<{ nickname: string; role: string; created_at: string | null }>>([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [usersError,   setUsersError]   = useState<string | null>(null)
  const [usersSearch,  setUsersSearch]  = useState('')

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

  const handleSetUserRole = useCallback(async (nickname: string, currentRole: string) => {
    const newRole = currentRole === 'admin' ? 'player' : 'admin'
    const label = newRole === 'admin' ? `назначить «${nickname}» администратором` : `снять права администратора у «${nickname}»`
    if (!window.confirm(`Вы уверены, что хотите ${label}?\n\nПользователю нужно будет перезайти в аккаунт.`)) return
    try {
      const res = await fetch('/api/auth/admin/set-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ nickname, role: newRole }),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(newRole === 'admin' ? `👑 «${data.nickname}» теперь администратор` : `✅ «${data.nickname}» теперь обычный игрок`)
        setUsers((prev) => prev.map((u) => u.nickname === data.nickname ? { ...u, role: newRole } : u))
      } else {
        toast.error(data.detail ?? 'Ошибка смены роли')
      }
    } catch {
      toast.error('Ошибка сети')
    }
  }, [])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  const fetchBestRosters = useCallback(async (day: 1 | 2) => {
    setBestLoading(true)
    setBestRosters(null)
    setBestExpanded(0)
    try {
      const res = await fetch(`/api/admin/best-rosters?day=${day}&top=10`, { credentials: 'include' })
      if (res.ok) setBestRosters(await res.json())
      else toast.error('Не удалось рассчитать составы')
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setBestLoading(false)
    }
  }, [])

  const fetchRateLimits = useCallback(async () => {
    setRlLoading(true)
    try {
      const res = await fetch('/api/admin/rate-limits', { credentials: 'include' })
      if (res.ok) setRlData(await res.json())
      else toast.error('Не удалось загрузить данные Redis')
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setRlLoading(false)
    }
  }, [])

  const sheetUrl = `https://docs.google.com/spreadsheets/d/${import.meta.env.VITE_SHEET_ID || '1pp6a3a0Ka6xYgUZQRjAuapbpPTgztExwviMB9U-X4q4'}/edit`

  const sorted = [...entries].sort((a, b) => b.totalPoints - a.totalPoints)

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 md:p-6 max-w-5xl mx-auto space-y-6"
    >
      {/* Header */}
      <div className="flex items-center gap-3">
        <Shield size={24} className="text-cyan" />
        <div>
          <h1 className="text-3xl font-black">Админ-панель</h1>
          <p className="text-sm text-white/40">Управление турниром</p>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 rounded-2xl border border-white/5 bg-white/[0.02] p-1">
        {([
          { id: 'main',     label: 'Управление', icon: Shield    },
          { id: 'charts',   label: 'Графики',     icon: BarChart2 },
          { id: 'settings', label: 'Настройки',   icon: Settings  },
        ] as const).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all flex-1 justify-center ${
              activeTab === id
                ? 'bg-cyan/15 text-cyan border border-cyan/20'
                : 'text-white/40 hover:text-white/70 hover:bg-white/5'
            }`}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'charts' && <ChartsPanel />}

      {/* ═══════════════════════════════════════════════════════════
          НАСТРОЙКИ TAB
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === 'settings' && <>

        {/* ── Soda player ──────────────────────────────────────── */}
        <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-4">
          <h2 className="text-xl font-black flex items-center gap-2">
            <Droplets size={20} className="text-yellow-400" />
            Содовая анимация
          </h2>
          <p className="text-xs text-white/40">
            Укажи никнейм игрока — при добавлении этого игрока в ростер будет запущена анимация.
            Оставь пустым чтобы отключить.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={eventForm.player_id ? '' : sodaInput}
              onChange={(e) => setSodaInput(e.target.value)}
              className="flex-1 min-w-[200px] bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400/40"
            >
              <option value="">— нет —</option>
              {settingsPlayers.map((p) => (
                <option key={p.id} value={p.nickname}>{p.nickname} ({p.team})</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="или введи никнейм вручную"
              value={sodaInput}
              onChange={(e) => setSodaInput(e.target.value)}
              className="flex-1 min-w-[180px] bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-yellow-400/40"
            />
            <button
              onClick={handleSaveSoda}
              disabled={sodaSaving}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-yellow-400/15 border border-yellow-400/25 text-yellow-300 font-bold text-sm hover:bg-yellow-400/25 transition-all disabled:opacity-40"
            >
              {sodaSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Сохранить
            </button>
            {sodaPlayerStore && (
              <button
                onClick={() => { setSodaInput(''); setSodaPlayerStore(null); toast.success('Содовая снята') }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white/40 font-bold text-sm hover:bg-white/10 transition-all"
              >
                <X size={14} /> Снять
              </button>
            )}
          </div>
          {sodaPlayerStore && (
            <div className="flex items-center gap-2 text-sm text-yellow-300/70">
              <Droplets size={14} />
              Текущий игрок: <span className="font-black text-yellow-300">{sodaPlayerStore}</span>
            </div>
          )}
        </div>

        {/* ── Tab visibility ────────────────────────────────────── */}
        <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-4">
          <h2 className="text-xl font-black flex items-center gap-2">
            <EyeIcon size={20} className="text-cyan" />
            Видимость вкладок
          </h2>
          <p className="text-xs text-white/40">
            Управляй какие вкладки видны в навигации. Изменения применяются сразу.
          </p>
          <div className="space-y-2">
            {([
              { path: '/',            label: 'Главная',      emoji: '🏠' },
              { path: '/fantasy',     label: 'Фэнтези',      emoji: '⚔️' },
              { path: '/predictions', label: 'Предсказания', emoji: '🎯' },
              { path: '/leaderboard', label: 'Лидерборд',    emoji: '🏆' },
              { path: '/rules',       label: 'Правила',      emoji: '📖' },
              { path: '/events',      label: 'События',      emoji: '⚡' },
              { path: '/votes',       label: 'Номинации',    emoji: '⭐' },
              { path: '/admin',       label: 'Админ-панель', emoji: '⚙️' },
            ]).map(({ path, label, emoji }) => {
              const locked = path === '/admin'
              const current = (tabVisStore[path as string] ?? DEFAULT_TAB_VISIBILITY[path as string] ?? 'all') as TabVisibility
              return (
                <div key={path} className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.02] border border-white/5">
                  <span className="text-base w-7 text-center">{emoji}</span>
                  <span className="flex-1 text-sm font-semibold text-white/80">{label}</span>
                  <div className="flex gap-1">
                    {([
                      { vis: 'all'    as TabVisibility, label: 'Все',    color: 'green' },
                      { vis: 'admin'  as TabVisibility, label: 'Админы', color: 'yellow' },
                      { vis: 'hidden' as TabVisibility, label: 'Скрыта', color: 'red', disabledFor: locked },
                    ]).map(({ vis, label: vLabel, color, disabledFor }) => {
                      const isActive = current === vis
                      const isDisabled = disabledFor
                      const colors: Record<string, string> = {
                        green:  isActive ? 'bg-green-500/20 text-green-400 border-green-500/30' : 'text-white/30 border-white/10 hover:bg-white/5',
                        yellow: isActive ? 'bg-yellow-400/20 text-yellow-300 border-yellow-400/30' : 'text-white/30 border-white/10 hover:bg-white/5',
                        red:    isActive ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'text-white/30 border-white/10 hover:bg-white/5',
                      }
                      return (
                        <button
                          key={vis}
                          disabled={isDisabled || isActive}
                          onClick={() => setTabVisStore(path as string, vis)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all disabled:opacity-40 disabled:cursor-not-allowed ${colors[color]}`}
                        >
                          {vLabel}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* ── Event rolls management ───────────────────────────── */}
        <EventRollsManager />

        {/* ── Events management ─────────────────────────────────── */}
        <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-black flex items-center gap-2">
              <Zap size={20} className="text-cyan" />
              Управление событиями
            </h2>
            <button
              onClick={fetchSettingsEvents}
              disabled={eventsLoading}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white/50 text-sm hover:bg-white/10 transition-all disabled:opacity-40"
            >
              <RefreshCw size={14} className={eventsLoading ? 'animate-spin' : ''} />
              Обновить
            </button>
          </div>

          {/* Create event form */}
          <div className="rounded-2xl border border-cyan/15 bg-cyan/5 p-4 space-y-3">
            <div className="text-sm font-bold text-cyan/80 mb-1">Новое событие</div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-white/40">Игрок</label>
                <select
                  value={eventForm.player_id}
                  onChange={(e) => setEventForm((f) => ({ ...f, player_id: e.target.value }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan/30"
                >
                  <option value="">Выбери игрока...</option>
                  {settingsPlayers.map((p) => (
                    <option key={p.id} value={p.id}>{p.nickname} ({p.team})</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <div className="space-y-1 w-24">
                  <label className="text-xs text-white/40">Иконка</label>
                  <input
                    type="text"
                    placeholder="⚡"
                    value={eventForm.icon}
                    onChange={(e) => setEventForm((f) => ({ ...f, icon: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan/30"
                  />
                </div>
                <div className="space-y-1 flex-1">
                  <label className="text-xs text-white/40">Тип</label>
                  <select
                    value={eventForm.effect_type}
                    onChange={(e) => setEventForm((f) => ({ ...f, effect_type: e.target.value }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan/30"
                  >
                    <option value="neutral">Нейтральный</option>
                    <option value="buff">Бафф</option>
                    <option value="debuff">Дебафф</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/40">Название</label>
              <input
                type="text"
                placeholder="Например: Разогрев"
                value={eventForm.title}
                onChange={(e) => setEventForm((f) => ({ ...f, title: e.target.value }))}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-cyan/30"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-white/40">Описание</label>
              <input
                type="text"
                placeholder="Например: +20% к очкам в следующем матче"
                value={eventForm.description}
                onChange={(e) => setEventForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-cyan/30"
              />
            </div>
            <button
              onClick={handleCreateEvent}
              disabled={savingEvent}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-cyan/15 border border-cyan/25 text-cyan font-bold text-sm hover:bg-cyan/25 transition-all disabled:opacity-40"
            >
              {savingEvent ? <Loader2 size={15} className="animate-spin" /> : <Zap size={15} />}
              Создать событие
            </button>
          </div>

          {/* Events list */}
          {eventsLoading && (
            <div className="flex items-center gap-2 text-white/30 text-sm py-4 justify-center">
              <Loader2 size={16} className="animate-spin" />Загружаем события…
            </div>
          )}
          {!eventsLoading && eventsData?.length === 0 && (
            <p className="text-center text-white/25 text-xs py-4">Событий пока нет — создай первое выше</p>
          )}
          {!eventsLoading && eventsData && eventsData.length > 0 && (
            <div className="space-y-2">
              {eventsData.map((ev) => {
                const effectColors: Record<string, string> = {
                  buff:    'text-green-400 bg-green-500/10 border-green-500/20',
                  debuff:  'text-red-400 bg-red-500/10 border-red-500/20',
                  neutral: 'text-white/40 bg-white/5 border-white/10',
                }
                return (
                  <div key={ev.id} className="flex items-center gap-3 p-3 rounded-2xl border border-white/5 bg-white/[0.02]">
                    <span className="text-xl w-8 text-center flex-shrink-0">{ev.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-sm">{ev.title}</div>
                      <div className="text-xs text-white/40 truncate">{ev.nickname} · {ev.description}</div>
                    </div>
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-lg border uppercase flex-shrink-0 ${effectColors[ev.effect_type] ?? effectColors.neutral}`}>
                      {ev.effect_type}
                    </span>
                    <button
                      onClick={() => handleDeleteEvent(ev.id)}
                      className="p-1.5 rounded-lg text-red-400/50 hover:text-red-400 hover:bg-red-400/10 transition-all flex-shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

      </>}

      {activeTab === 'main' && <>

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
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
        <button
          onClick={handleDownloadBackup}
          disabled={backupLoading}
          className="flex items-center gap-3 p-4 rounded-3xl border border-green-500/20 bg-green-500/5 text-green-300 hover:bg-green-500/15 font-bold transition-all text-sm disabled:opacity-50"
        >
          <Download size={20} className={`flex-shrink-0 ${backupLoading ? 'animate-bounce' : ''}`} />
          <div className="text-left">
            <div>{backupLoading ? 'Скачивание…' : 'Скачать бекап БД'}</div>
            <div className="text-xs text-green-400/60 font-normal">JSON: юзеры, ростеры, игроки, предсказания</div>
          </div>
        </button>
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
        <button onClick={handleClearAllPredictions}
          className="flex items-center gap-3 p-4 rounded-3xl border border-red-500/30 bg-red-500/5 text-red-400 hover:bg-red-500/15 font-bold transition-all text-sm">
          <RotateCcw size={20} className="flex-shrink-0" />
          <div className="text-left">
            <div>Сбросить все предсказания</div>
            <div className="text-xs text-red-400/50 font-normal">Удалить сетки прогнозов из базы данных</div>
          </div>
        </button>
        <button onClick={handleBustLeaderboardCache}
          className="flex items-center gap-3 p-4 rounded-3xl border border-cyan/20 bg-cyan/5 text-cyan hover:bg-cyan/10 font-bold transition-all text-sm">
          <RefreshCw size={20} className="flex-shrink-0" />
          <div className="text-left">
            <div>Сбросить кэш лидерборда</div>
            <div className="text-xs text-cyan/50 font-normal">Принудительно обновить данные из БД</div>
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

      {/* Prediction stats */}
      <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-black flex items-center gap-2">
            <BarChart2 size={20} className="text-purple-400" />
            Статистика предсказаний
          </h2>
          <button
            onClick={fetchBackendPredictions}
            className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white/60 transition-colors"
          >
            <RefreshCw size={12} />
            Обновить
          </button>
        </div>
        {backendByUser === null ? (
          <p className="text-sm text-white/30 py-4 text-center">Загрузка данных…</p>
        ) : (
          <PredictionStats byUser={backendByUser} registeredUsers={users} />
        )}
      </div>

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

        {/* Search */}
        {users.length > 0 && (
          <div className="relative mb-3">
            <input
              type="text"
              placeholder="Поиск по нику…"
              value={usersSearch}
              onChange={(e) => setUsersSearch(e.target.value)}
              className="w-full pl-3 pr-8 py-2 rounded-xl border border-white/10 bg-white/5 text-sm placeholder-white/20 text-white focus:outline-none focus:border-cyan/30 transition-all"
            />
            {usersSearch && (
              <button onClick={() => setUsersSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/60"
              >
                <X size={12} />
              </button>
            )}
          </div>
        )}

        {usersLoading && users.length === 0 ? (
          <div className="text-white/30 text-sm">Загрузка…</div>
        ) : users.length === 0 ? (
          <div className="text-white/30 text-sm">Нет зарегистрированных пользователей</div>
        ) : (() => {
          // API returns newest-first (ORDER BY created_at DESC).
          // Show first 5 by default (= most recently registered).
          const filteredUsers  = usersSearch
            ? users.filter((u) => u.nickname.toLowerCase().includes(usersSearch.toLowerCase()))
            : users
          const displayedUsers = showAllUsers ? filteredUsers : filteredUsers.slice(0, 5)
          const hiddenCount    = filteredUsers.length - 5
          return (
            <div className="space-y-1">
              {filteredUsers.length === 0 && (
                <div className="text-xs text-white/30 py-2 text-center">Никого не нашлось</div>
              )}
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
                  <button
                    onClick={() => handleSetUserRole(u.nickname, u.role)}
                    title={u.role === 'admin' ? `Снять права админа у ${u.nickname}` : `Назначить ${u.nickname} администратором`}
                    className={`flex-shrink-0 p-1 rounded-lg transition-all ${
                      u.role === 'admin'
                        ? 'text-orange/60 hover:text-orange hover:bg-orange/10'
                        : 'text-white/20 hover:text-orange hover:bg-orange/10'
                    }`}
                  >
                    <Crown size={13} />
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
              {filteredUsers.length > 5 && !usersSearch && (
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
          Ручная установка очков предсказаний для одного участника (пишется на сервер).
          Используй если автоматический расчёт даёт неправильное значение для конкретного юзера.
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

      {/* Batch CSV import */}
      <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
        <h2 className="text-xl font-black mb-2 flex items-center gap-2">
          <Download size={20} className="text-cyan" />
          Массовый импорт очков (CSV)
        </h2>
        <p className="text-xs text-white/40 mb-4">
          Формат: <span className="text-white/70 font-mono">Никнейм, День, Очки</span> — по одной строке.
          Пример: <span className="text-white/70 font-mono">ShibalaТМ, 1, 112.5</span>
        </p>
        <textarea
          rows={6}
          placeholder={"Никнейм, День, Очки\nShibalaТМ, 1, 112.5\nPlayerTwo, 2, 98.0"}
          value={csvText}
          onChange={(e) => { setCsvText(e.target.value); setCsvParsed([]); setCsvError(null); setCsvImportDone(false) }}
          className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white placeholder-white/20 font-mono focus:outline-none focus:border-cyan/30 resize-y mb-3"
        />
        {csvError && (
          <div className="mb-3 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-2 text-xs text-red-400 whitespace-pre-line">
            {csvError}
          </div>
        )}
        {csvParsed.length > 0 && !csvError && (
          <div className="mb-3 rounded-xl border border-green-500/20 bg-green-500/5 px-4 py-2 text-xs text-green-400">
            ✓ Найдено {csvParsed.length} строк для импорта.{' '}
            {csvParsed.map((r) => `${r.userId} Д${r.day}→${r.pts}`).join(' | ')}
          </div>
        )}
        {csvImportDone && !csvImporting && (
          <div className="mb-3 text-xs text-green-400">✅ Импорт завершён</div>
        )}
        <div className="flex gap-3">
          <button
            onClick={() => parseCsv(csvText)}
            disabled={!csvText.trim()}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-white/5 border border-white/10 text-white/60 font-bold text-sm hover:bg-white/10 transition-all disabled:opacity-40"
          >
            Проверить
          </button>
          <button
            onClick={handleCsvImport}
            disabled={csvParsed.length === 0 || csvImporting}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-cyan/10 border border-cyan/20 text-cyan font-bold text-sm hover:bg-cyan/20 transition-all disabled:opacity-40"
          >
            {csvImporting
              ? <><RefreshCw size={14} className="animate-spin" /> Импортируем…</>
              : <><Save size={14} /> Импортировать {csvParsed.length > 0 ? `(${csvParsed.length})` : ''}</>
            }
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

      {/* ── Best possible rosters ───────────────────────────────── */}
      <div className="rounded-3xl border border-white/5 bg-white/[0.02] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-black flex items-center gap-2">
            <Sparkles size={20} className="text-yellow-400" />
            Лучший возможный состав
          </h2>
          <div className="flex items-center gap-2">
            {/* Day selector */}
            <div className="flex rounded-xl border border-white/10 overflow-hidden">
              {([1, 2] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setBestDay(d)}
                  className={`px-3 py-1.5 text-xs font-black transition-all ${
                    bestDay === d
                      ? 'bg-yellow-400/20 text-yellow-300'
                      : 'text-white/30 hover:text-white/60 hover:bg-white/5'
                  }`}
                >
                  День {d}
                </button>
              ))}
            </div>
            <button
              onClick={() => fetchBestRosters(bestDay)}
              disabled={bestLoading}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-yellow-400/10 border border-yellow-400/20 text-yellow-300 text-sm font-bold hover:bg-yellow-400/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {bestLoading
                ? <><Loader2 size={14} className="animate-spin" /> Считаем...</>
                : <><Calculator size={14} /> Рассчитать</>}
            </button>
          </div>
        </div>

        <p className="text-xs text-white/30">
          Перебор всех валидных комбинаций (1 Carry + 1 Mid + 1 Offlane + 2 Support, MMR ≤ 30 000).
          Капитан назначается автоматически — игрок с максимальными очками.
        </p>

        {bestLoading && (
          <div className="flex items-center gap-2 text-white/40 text-sm py-4 justify-center">
            <Loader2 size={16} className="animate-spin" />
            Перебираем комбинации...
          </div>
        )}

        {bestRosters && !bestLoading && (
          <div className="space-y-2">
            {bestRosters.map((roster, idx) => {
              const isOpen = bestExpanded === idx
              const medals = ['🥇', '🥈', '🥉']
              const rankLabel = idx < 3 ? medals[idx] : `#${idx + 1}`
              return (
                <div key={idx} className={`rounded-2xl border transition-all overflow-hidden ${
                  isOpen ? 'border-yellow-400/25 bg-yellow-400/5' : 'border-white/5 bg-white/[0.02] hover:border-white/10'
                }`}>
                  {/* Header row — always visible */}
                  <button
                    onClick={() => setBestExpanded(isOpen ? null : idx)}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left"
                  >
                    <span className="text-base w-8 flex-shrink-0 text-center">{rankLabel}</span>
                    <div className="flex-1 flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                      {roster.players.map((p) => (
                        <span key={p.id} className={`text-xs font-semibold ${p.is_captain ? 'text-yellow-300' : 'text-white/70'}`}>
                          {p.is_captain ? '👑 ' : ''}{p.nickname}
                          <span className="text-white/30 ml-1">({p.pts.toFixed(1)})</span>
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-4 flex-shrink-0">
                      <div className="text-right">
                        <div className="text-sm font-black text-yellow-300">{roster.total_pts.toFixed(1)} pts</div>
                        <div className="text-[10px] text-white/30">{roster.total_mmr.toLocaleString()} MMR</div>
                      </div>
                      {isOpen ? <ChevronUp size={14} className="text-white/30" /> : <ChevronDown size={14} className="text-white/30" />}
                    </div>
                  </button>

                  {/* Expanded player cards */}
                  {isOpen && (
                    <div className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-5 gap-2">
                      {roster.players.map((p) => (
                        <div key={p.id} className={`rounded-xl border p-3 flex flex-col items-center gap-2 text-center ${
                          p.is_captain ? 'border-yellow-400/30 bg-yellow-400/5' : 'border-white/5 bg-white/[0.02]'
                        }`}>
                          {p.is_captain && <span className="text-[10px] font-black text-yellow-400 uppercase tracking-widest">Капитан</span>}
                          <img
                            src={p.avatar}
                            alt={p.nickname}
                            className="w-12 h-12 rounded-xl object-cover border border-white/10"
                            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
                          />
                          <div>
                            <div className="text-xs font-black truncate max-w-[80px]">{p.nickname}</div>
                            <div className="text-[10px] text-white/40">{p.role}</div>
                          </div>
                          <div className={`text-sm font-black ${p.is_captain ? 'text-yellow-300' : 'text-white/80'}`}>
                            {p.is_captain ? (p.pts * 2).toFixed(1) : p.pts.toFixed(1)}
                            <span className="text-[10px] font-normal text-white/30 ml-0.5">pts</span>
                          </div>
                          <div className="text-[10px] text-white/25">{p.mmr.toLocaleString()} MMR</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {bestRosters && bestRosters.length === 0 && !bestLoading && (
          <p className="text-white/30 text-sm text-center py-4">
            Нет валидных составов — проверьте что игроки занесены в БД с корректными ролями и MMR.
          </p>
        )}
      </div>

      {/* ── Redis / Rate-limit dashboard ── */}
      <div className="rounded-3xl border border-white/5 bg-white/[0.02] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-cyan" />
            <h2 className="text-sm font-black text-white/80">Redis — Rate Limits</h2>
            {rlData && (
              <span className="text-[10px] font-black text-white/30 bg-white/5 border border-white/10 px-2 py-0.5 rounded-lg">
                {rlData.total_keys} ключей
              </span>
            )}
          </div>
          <button
            onClick={fetchRateLimits}
            disabled={rlLoading}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-cyan/10 border border-cyan/20 text-cyan text-xs font-bold hover:bg-cyan/20 transition-all disabled:opacity-50"
          >
            {rlLoading ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
            {rlLoading ? 'Загрузка...' : 'Обновить'}
          </button>
        </div>

        {rlData && (
          <>
            {/* Category summary pills */}
            <div className="flex flex-wrap gap-2">
              {(['all', ...Object.keys(rlData.by_category)] as string[]).map((cat) => {
                const count = cat === 'all' ? rlData.shown : rlData.by_category[cat]
                const colors: Record<string, string> = {
                  ratelimit: 'border-red-400/30 bg-red-400/10 text-red-300',
                  session:   'border-cyan/30 bg-cyan/10 text-cyan',
                  cache:     'border-green-400/30 bg-green-400/10 text-green-300',
                  other:     'border-white/10 bg-white/5 text-white/40',
                  all:       'border-white/20 bg-white/10 text-white/70',
                }
                const active = rlFilter === cat
                return (
                  <button
                    key={cat}
                    onClick={() => setRlFilter(cat)}
                    className={`px-2.5 py-1 rounded-xl border text-[10px] font-black transition-all ${
                      active
                        ? (colors[cat] ?? colors.other)
                        : 'border-white/5 bg-white/[0.02] text-white/25 hover:text-white/50'
                    }`}
                  >
                    {cat} <span className="opacity-60">({count})</span>
                  </button>
                )
              })}
            </div>

            {/* Key table */}
            <div className="overflow-x-auto rounded-2xl border border-white/5">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/5 text-white/30 font-semibold">
                    <th className="text-left px-3 py-2">Ключ</th>
                    <th className="text-left px-3 py-2 w-20">Тип</th>
                    <th className="text-right px-3 py-2 w-16">Знач.</th>
                    <th className="text-right px-3 py-2 w-16">TTL (с)</th>
                  </tr>
                </thead>
                <tbody>
                  {rlData.entries
                    .filter((e) => rlFilter === 'all' || e.category === rlFilter)
                    .slice(0, 50)
                    .map((e, i) => {
                      const catColor: Record<string, string> = {
                        ratelimit: 'text-red-400 bg-red-400/10',
                        session:   'text-cyan bg-cyan/10',
                        cache:     'text-green-400 bg-green-400/10',
                        other:     'text-white/40 bg-white/5',
                      }
                      return (
                        <tr
                          key={i}
                          className="border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors"
                        >
                          <td className="px-3 py-1.5 font-mono text-white/60 max-w-[260px] truncate">
                            {e.key}
                          </td>
                          <td className="px-3 py-1.5">
                            <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-black ${catColor[e.category] ?? catColor.other}`}>
                              {e.category}
                            </span>
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono text-white/50">
                            {e.value ?? '—'}
                          </td>
                          <td className={`px-3 py-1.5 text-right font-black tabular-nums ${
                            e.ttl > 0 && e.ttl < 120
                              ? 'text-red-400'
                              : e.ttl > 0
                                ? 'text-white/50'
                                : 'text-white/20'
                          }`}>
                            {e.ttl === -1 ? '∞' : e.ttl === -2 ? 'gone' : e.ttl}
                          </td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
              {rlData.entries.filter((e) => rlFilter === 'all' || e.category === rlFilter).length === 0 && (
                <p className="text-center text-white/25 text-xs py-4">Нет ключей в этой категории</p>
              )}
            </div>
          </>
        )}

        {!rlData && !rlLoading && (
          <p className="text-white/25 text-xs text-center py-3">
            Нажми «Обновить» чтобы загрузить состояние Redis
          </p>
        )}
      </div>

      </>}

    </motion.div>
  )
}