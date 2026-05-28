import { useState } from 'react'
import { ChevronRight, Loader2, CheckCircle, Zap, Clock } from 'lucide-react'
import toast from 'react-hot-toast'

// ── Types ──────────────────────────────────────────────────────────────────────

interface ProcessedMatch {
  match_id:        number
  players_updated: number
  duration:        number
  radiant_win:     boolean
  day:             1 | 2
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmtDuration(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

// ── Main Component ─────────────────────────────────────────────────────────────

export function MatchesPanel() {
  const [matchId,   setMatchId]   = useState('')
  const [day,       setDay]       = useState<1 | 2>(1)
  const [loading,   setLoading]   = useState(false)
  const [processed, setProcessed] = useState<ProcessedMatch[]>([])

  const handleLoad = async () => {
    const id = parseInt(matchId.trim(), 10)
    if (isNaN(id) || id <= 0) {
      toast.error('Введи корректный Match ID')
      return
    }

    setLoading(true)
    try {
      const res  = await fetch('/api/match/sync', {
        method:      'POST',
        credentials: 'include',
        headers:     { 'Content-Type': 'application/json' },
        body:        JSON.stringify({ match_id: id, day }),
      })
      const data = await res.json()

      if (res.ok) {
        toast.success(
          `Матч ${id} загружен! ${data.players_updated} игроков · условия оценены AI`,
          { duration: 5000 },
        )
        setProcessed((prev) => [
          { match_id: id, players_updated: data.players_updated,
            duration: data.duration, radiant_win: data.radiant_win, day },
          ...prev,
        ])
        setMatchId('')
      } else {
        toast.error(data.detail ?? 'Ошибка загрузки матча')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-4">
      {/* Header */}
      <div>
        <h2 className="text-xl font-black flex items-center gap-2">
          <Zap size={20} className="text-blue-400" />
          Загрузка матчей
        </h2>
        <p className="mt-1 text-xs text-white/40 leading-relaxed">
          Введи Match ID из STRATZ / OpenDota. Система загрузит статистику всех 10 игроков,
          обновит очки и <span className="text-white/60 font-semibold">автоматически оценит условия баффов</span> с
          помощью AI для всех участников. После загрузки баджи во вкладке «Баффы» обновятся.
        </p>
      </div>

      {/* Input row */}
      <div className="flex flex-wrap gap-2 items-center">
        <input
          type="number"
          placeholder="Match ID (напр. 8123456789)"
          value={matchId}
          onChange={(e) => setMatchId(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !loading && handleLoad()}
          className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-white/5 border border-white/10
                     text-sm text-white placeholder-white/25
                     focus:outline-none focus:border-white/25 transition-colors"
        />

        {/* Day selector */}
        <div className="flex gap-1 p-1 rounded-xl border border-white/5 bg-white/[0.02]">
          {([1, 2] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDay(d)}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all ${
                day === d
                  ? 'bg-yellow-400/15 text-yellow-300 border border-yellow-400/20'
                  : 'text-white/40 hover:text-white/70 hover:bg-white/5'
              }`}
            >
              День {d}
            </button>
          ))}
        </div>

        <button
          onClick={handleLoad}
          disabled={loading || !matchId.trim()}
          className="flex items-center gap-2 px-5 py-2 rounded-xl
                     bg-blue-500/15 border border-blue-400/25 text-blue-300 text-sm font-bold
                     hover:bg-blue-500/25 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading
            ? <Loader2 size={14} className="animate-spin" />
            : <ChevronRight size={14} />}
          {loading ? 'Загрузка…' : 'Загрузить и обработать'}
        </button>
      </div>

      {/* Info note about AI */}
      <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl border border-blue-400/10 bg-blue-400/5">
        <Zap size={13} className="text-blue-400 mt-0.5 flex-shrink-0" />
        <p className="text-[11px] text-blue-300/70 leading-relaxed">
          После загрузки матча Claude AI читает статы всех 10 игроков и сопоставляет каждого с описанием
          его события (напр. «Kills &gt; 5 при Deaths &lt; 2»). Это позволяет проверить даже условия типа
          «лучший GPM в лобби» без ручной проверки.
        </p>
      </div>

      {/* Processed matches list */}
      {processed.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-white/30 font-semibold uppercase tracking-wider">
            Обработанные в этой сессии
          </p>

          <div className="space-y-1.5">
            {processed.map((m) => (
              <div
                key={`${m.match_id}-${m.day}`}
                className="flex flex-wrap items-center gap-3 px-3 py-2.5
                           rounded-xl border border-white/[0.04] bg-white/[0.02]"
              >
                <CheckCircle size={14} className="text-green-400 flex-shrink-0" />

                <span className="font-mono text-sm text-white/70">#{m.match_id}</span>

                <span className={`text-xs font-bold px-2 py-0.5 rounded-lg border ${
                  m.day === 1
                    ? 'border-yellow-400/20 bg-yellow-400/10 text-yellow-300'
                    : 'border-cyan/20 bg-cyan/10 text-cyan'
                }`}>
                  День {m.day}
                </span>

                <span className="flex items-center gap-1 text-xs text-white/40">
                  <Clock size={11} />
                  {fmtDuration(m.duration)}
                </span>

                <span className={`text-xs font-semibold ${m.radiant_win ? 'text-green-400' : 'text-red-400'}`}>
                  {m.radiant_win ? 'Radiant побеждает' : 'Dire побеждает'}
                </span>

                <span className="ml-auto text-xs text-white/30">
                  {m.players_updated} игроков обновлено
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
