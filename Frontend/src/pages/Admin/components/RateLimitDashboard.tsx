import { useState, useCallback } from 'react'
import { Activity, RefreshCw, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'

type RlEntry = { key: string; value: string | null; ttl: number; category: string }
type RlData  = { total_keys: number; shown: number; by_category: Record<string, number>; entries: RlEntry[] }

export function RateLimitDashboard() {
  const [rlData,    setRlData]    = useState<RlData | null>(null)
  const [rlLoading, setRlLoading] = useState(false)
  const [rlFilter,  setRlFilter]  = useState<string>('all')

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

  return (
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
  )
}
