import { useState, useCallback } from 'react'
import { Sparkles, Calculator, Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import toast from 'react-hot-toast'

type BestRosterPlayer = {
  id: number; nickname: string; team: string; role: string
  mmr: number; avatar: string; pts: number; is_captain: boolean
}
type BestRoster = { total_pts: number; total_mmr: number; players: BestRosterPlayer[] }

export function BestRostersCalculator() {
  const [bestDay,      setBestDay]      = useState<1 | 2>(1)
  const [bestRosters,  setBestRosters]  = useState<BestRoster[] | null>(null)
  const [bestLoading,  setBestLoading]  = useState(false)
  const [bestExpanded, setBestExpanded] = useState<number | null>(0)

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

  return (
    <div className="rounded-3xl border border-white/5 bg-white/[0.02] p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-black flex items-center gap-2">
          <Sparkles size={20} className="text-yellow-400" />
          Лучший возможный состав
        </h2>
        <div className="flex items-center gap-2">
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
  )
}
