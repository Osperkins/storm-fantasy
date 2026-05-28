import { useState, useEffect, useCallback } from 'react'
import { ChevronRight, Loader2, CheckCircle, XCircle, Zap, Clock, RefreshCw, History } from 'lucide-react'
import toast from 'react-hot-toast'

// ── Types ──────────────────────────────────────────────────────────────────────

interface ProcessedMatch {
  match_id:        number
  players_updated: number
  duration:        number
  radiant_win:     boolean
  day:             1 | 2
}

interface SyncLogEntry {
  id:         number
  source:     'manual' | 'cron' | 'admin_trigger'
  match_id:   number | null
  day:        number | null
  status:     'ok' | 'error' | 'skipped'
  detail:     string | null
  created_at: string | null
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmtDuration(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

function fmtTime(iso: string | null): string {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch {
    return iso
  }
}

function sourceLabel(src: string): string {
  if (src === 'manual')        return 'вручную'
  if (src === 'cron')          return 'cron'
  if (src === 'admin_trigger') return 'авто-кнопка'
  return src
}

// ── Main Component ─────────────────────────────────────────────────────────────

export function MatchesPanel() {
  const [matchId,      setMatchId]      = useState('')
  const [day,          setDay]          = useState<1 | 2>(1)
  const [loading,      setLoading]      = useState(false)
  const [autoLoading,  setAutoLoading]  = useState(false)
  const [logLoading,   setLogLoading]   = useState(false)
  const [processed,    setProcessed]    = useState<ProcessedMatch[]>([])
  const [syncLog,      setSyncLog]      = useState<SyncLogEntry[]>([])
  const [showLog,      setShowLog]      = useState(false)

  // ── Fetch sync log ────────────────────────────────────────────────

  const fetchLog = useCallback(async () => {
    setLogLoading(true)
    try {
      const res = await fetch('/api/match/sync-log', { credentials: 'include' })
      if (res.ok) {
        const data = await res.json() as SyncLogEntry[]
        setSyncLog(data)
      }
    } catch {
      /* silent */
    } finally {
      setLogLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchLog()
  }, [fetchLog])

  // ── Manual sync ───────────────────────────────────────────────────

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
        fetchLog()
      } else {
        toast.error(data.detail ?? 'Ошибка загрузки матча')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setLoading(false)
    }
  }

  // ── Auto-sync trigger ─────────────────────────────────────────────

  const handleAutoSync = async () => {
    setAutoLoading(true)
    try {
      const res  = await fetch('/api/match/admin/trigger-auto-sync', {
        method: 'POST', credentials: 'include',
      })
      const data = await res.json()

      if (res.ok) {
        if (!data.ok) {
          toast.error(data.detail ?? 'Авто-синк недоступен')
        } else if (data.synced.length === 0) {
          toast(`Новых матчей нет (проверено ${data.checked})`, { icon: 'ℹ️' })
        } else {
          toast.success(
            `Засинкано ${data.synced.length} новых матчей из ${data.checked} в лиге`,
            { duration: 5000 },
          )
        }
        if (data.errors?.length) {
          toast.error(`Ошибки: ${data.errors.map((e: { match_id: number }) => `#${e.match_id}`).join(', ')}`)
        }
        fetchLog()
      } else {
        toast.error(data.detail ?? 'Ошибка авто-синка')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setAutoLoading(false)
    }
  }

  // ── Render ────────────────────────────────────────────────────────

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-xl font-black flex items-center gap-2">
            <Zap size={20} className="text-blue-400" />
            Загрузка матчей
          </h2>
          <p className="mt-1 text-xs text-white/40 leading-relaxed">
            Введи Match ID вручную или нажми «Авто-синк» чтобы подтянуть все новые матчи лиги из STRATZ.
          </p>
        </div>

        {/* Auto-sync button */}
        <button
          onClick={handleAutoSync}
          disabled={autoLoading}
          className="flex items-center gap-2 px-4 py-2 rounded-xl
                     bg-purple-500/15 border border-purple-400/25 text-purple-300 text-sm font-bold
                     hover:bg-purple-500/25 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {autoLoading
            ? <Loader2 size={14} className="animate-spin" />
            : <RefreshCw size={14} />}
          {autoLoading ? 'Проверяем лигу…' : 'Авто-синк лиги'}
        </button>
      </div>

      {/* Manual input row */}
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
          {loading ? 'Загрузка…' : 'Загрузить вручную'}
        </button>
      </div>

      {/* Info note */}
      <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl border border-blue-400/10 bg-blue-400/5">
        <Zap size={13} className="text-blue-400 mt-0.5 flex-shrink-0" />
        <p className="text-[11px] text-blue-300/70 leading-relaxed">
          После загрузки матча Claude AI читает статы всех 10 игроков и сопоставляет каждого с описанием
          его события (напр. «Kills &gt; 5 при Deaths &lt; 2»). Авто-синк требует настроенного{' '}
          <code className="text-blue-200/60 text-[10px]">LEAGUE_ID</code> в Vercel env vars.
        </p>
      </div>

      {/* Processed this session */}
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

      {/* Sync log */}
      <div>
        <button
          onClick={() => { setShowLog((v) => !v); if (!showLog) fetchLog() }}
          className="flex items-center gap-2 text-xs text-white/40 hover:text-white/70 transition-colors"
        >
          <History size={13} />
          История синков
          <ChevronRight
            size={12}
            className={`transition-transform duration-150 ${showLog ? 'rotate-90' : ''}`}
          />
          {logLoading && <Loader2 size={11} className="animate-spin" />}
        </button>

        {showLog && (
          <div className="mt-2 space-y-1 max-h-64 overflow-y-auto pr-1">
            {syncLog.length === 0 && !logLoading && (
              <p className="text-xs text-white/25 px-2">Пока нет записей в sync_log</p>
            )}
            {syncLog.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center gap-2 px-2.5 py-2 rounded-lg
                           border border-white/[0.04] bg-white/[0.02] text-xs"
              >
                {entry.status === 'ok'
                  ? <CheckCircle size={12} className="text-green-400 flex-shrink-0" />
                  : <XCircle    size={12} className="text-red-400 flex-shrink-0" />
                }

                <span className="text-white/30">{fmtTime(entry.created_at)}</span>

                <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                  entry.source === 'cron'          ? 'border-purple-400/20 bg-purple-400/10 text-purple-300' :
                  entry.source === 'admin_trigger' ? 'border-cyan/20 bg-cyan/10 text-cyan' :
                                                    'border-white/10 bg-white/5 text-white/40'
                }`}>
                  {sourceLabel(entry.source)}
                </span>

                {entry.match_id && (
                  <span className="font-mono text-white/50">#{entry.match_id}</span>
                )}

                {entry.day && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded border ${
                    entry.day === 1
                      ? 'border-yellow-400/20 text-yellow-300'
                      : 'border-cyan/20 text-cyan'
                  }`}>
                    День {entry.day}
                  </span>
                )}

                {entry.detail && (
                  <span className="text-white/25 truncate max-w-[220px]">{entry.detail}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
