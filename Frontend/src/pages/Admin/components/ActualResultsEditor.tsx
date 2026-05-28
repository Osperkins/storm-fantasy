import { useState } from 'react'
import { RefreshCw, Save, Calculator, RotateCcw } from 'lucide-react'
import { usePredictionsStore } from '../../../store/predictionsStore'
import { generateGroups } from '../../../services/predictions/generateGroups'
import { getQualifiedTeams } from '../../../services/predictions/getQualifiedTeams'
import { teams } from '../../../data/teams'
import toast from 'react-hot-toast'

const BRACKET_MATCHES = [
  { id: 'qf1', label: 'QF 1 (A1 vs D2)', seeds: ['A1', 'D2']   as string[], prevMatches: [] as string[] },
  { id: 'qf2', label: 'QF 2 (B1 vs C2)', seeds: ['B1', 'C2']   as string[], prevMatches: [] as string[] },
  { id: 'qf3', label: 'QF 3 (C1 vs B2)', seeds: ['C1', 'B2']   as string[], prevMatches: [] as string[] },
  { id: 'qf4', label: 'QF 4 (D1 vs A2)', seeds: ['D1', 'A2']   as string[], prevMatches: [] as string[] },
  { id: 'sf1', label: 'SF 1',             seeds: []              as string[], prevMatches: ['qf1', 'qf2'] },
  { id: 'sf2', label: 'SF 2',             seeds: []              as string[], prevMatches: ['qf3', 'qf4'] },
  { id: 'gf1', label: 'Grand Final',      seeds: []              as string[], prevMatches: ['sf1', 'sf2'] },
]

export function ActualResultsEditor() {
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
          const teamsForMatch = (seeds: string[], prevMatches: string[]) => {
            if (seeds.length > 0) {
              const result = seeds.map(s => qualified[s]).filter(Boolean) as typeof teams
              return result.length > 0 ? result : teams
            }
            const result = prevMatches
              .map(mid => teams.find(t => t.id === bracketResults[mid]))
              .filter(Boolean) as typeof teams
            return result.length > 0 ? result : teams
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
