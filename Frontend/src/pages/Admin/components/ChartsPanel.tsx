import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Loader2, BarChart2 } from 'lucide-react'
import { MiniBarChart } from './MiniBarChart'
import type { AnalyticsData } from './MiniBarChart'

export function ChartsPanel() {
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
          <MiniBarChart data={series.users}       color="bg-cyan"        label="Регистрации пользователей" />
          <MiniBarChart data={series.rosters}     color="bg-yellow-400"  label="Сохранённые ростеры" />
          <MiniBarChart data={series.predictions} color="bg-purple-400"  label="Активность предсказаний" />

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
