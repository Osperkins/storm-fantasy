import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  ChevronRight, Loader2, CheckCircle, XCircle, Zap, Clock,
  RefreshCw, History, Users, Save, AlertTriangle, Trash2,
} from 'lucide-react'
import toast from 'react-hot-toast'

// ── Types ──────────────────────────────────────────────────────────────────────

interface ProcessedMatch {
  match_id:          number
  players_updated:   number
  duration:          number
  radiant_win:       boolean
  day:               1 | 2
  players_not_found: string[]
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

interface DbPlayer {
  id:        number
  nickname:  string
  team:      string
  role:      string
  steamName: string | null   // Steam display-name alias for match matching
  steamId:   number | null   // Steam32 account ID — permanent fallback
}

// ── Helpers ────────────────────────────────────────────────────────────────────

// Role display order within a team (lane order).
const ROLE_ORDER: Record<string, number> = { Carry: 0, Mid: 1, Offlane: 2, Support: 3 }

function fmtDuration(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

function fmtTime(iso: string | null): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleTimeString('ru-RU', {
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    })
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
  const [matchId,       setMatchId]       = useState('')
  const [day,           setDay]           = useState<1 | 2>(1)
  const [loading,       setLoading]       = useState(false)
  const [autoLoading,   setAutoLoading]   = useState(false)
  const [logLoading,    setLogLoading]    = useState(false)
  const [processed,     setProcessed]     = useState<ProcessedMatch[]>([])
  const [syncLog,       setSyncLog]       = useState<SyncLogEntry[]>([])
  const [showLog,       setShowLog]       = useState(false)

  // ── Nickname editor state ─────────────────────────────────────────
  const [players,        setPlayers]        = useState<DbPlayer[]>([])
  const [editNicks,      setEditNicks]      = useState<Record<number, string>>({})
  const [editSteam,      setEditSteam]      = useState<Record<number, string>>({})
  const [editSteamId,    setEditSteamId]    = useState<Record<number, string>>({})
  const [savingId,       setSavingId]       = useState<number | null>(null)
  const [showNickEditor, setShowNickEditor] = useState(false)
  const [notFound,       setNotFound]       = useState<string[]>([])   // from last sync

  // Players grouped by team (then lane order, then nickname) so the editor is
  // easy to scan — finding a specific player by their team instead of a flat list.
  const sortedPlayers = useMemo(
    () => [...players].sort((a, b) =>
      a.team.localeCompare(b.team, 'ru')
      || (ROLE_ORDER[a.role] ?? 9) - (ROLE_ORDER[b.role] ?? 9)
      || a.nickname.localeCompare(b.nickname, 'ru')
    ),
    [players],
  )

  // ── Delete (danger zone) state ────────────────────────────────────
  const [delMatchId,   setDelMatchId]   = useState('')
  const [delLoading,   setDelLoading]   = useState(false)
  const [delAllLoading, setDelAllLoading] = useState(false)

  // ── Fetch sync log ────────────────────────────────────────────────

  const fetchLog = useCallback(async () => {
    setLogLoading(true)
    try {
      const res = await fetch('/api/match/sync-log', { credentials: 'include' })
      if (res.ok) setSyncLog(await res.json() as SyncLogEntry[])
    } catch { /* silent */ }
    finally { setLogLoading(false) }
  }, [])

  // ── Fetch all DB players ──────────────────────────────────────────

  const fetchPlayers = useCallback(async () => {
    try {
      const res = await fetch('/api/players?day=1', { credentials: 'include' })
      if (res.ok) {
        const data = await res.json() as DbPlayer[]
        setPlayers(data)
        setEditNicks(Object.fromEntries(data.map(p => [p.id, p.nickname])))
        setEditSteam(Object.fromEntries(data.map(p => [p.id, p.steamName ?? ''])))
        setEditSteamId(Object.fromEntries(data.map(p => [p.id, p.steamId != null ? String(p.steamId) : ''])))
      }
    } catch { /* silent */ }
  }, [])

  useEffect(() => {
    fetchLog()
    fetchPlayers()
  }, [fetchLog, fetchPlayers])

  // ── Manual sync ───────────────────────────────────────────────────

  const handleLoad = async () => {
    const id = parseInt(matchId.trim(), 10)
    if (isNaN(id) || id <= 0) {
      toast.error('Введи корректный Match ID')
      return
    }

    setLoading(true)
    setNotFound([])
    try {
      const res  = await fetch('/api/match/sync', {
        method:      'POST',
        credentials: 'include',
        headers:     { 'Content-Type': 'application/json' },
        body:        JSON.stringify({ match_id: id, day }),
      })
      const data = await res.json()

      if (res.ok) {
        const nf: string[] = data.players_not_found ?? []
        toast.success(
          `Матч ${id} загружен! ${data.players_updated} игроков · AI оценены`,
          { duration: 5000 },
        )
        setProcessed((prev) => [
          {
            match_id: id,
            players_updated: data.players_updated,
            duration: data.duration,
            radiant_win: data.radiant_win,
            day,
            players_not_found: nf,
          },
          ...prev,
        ])
        if (nf.length > 0) {
          setNotFound(nf)
          setShowNickEditor(true)   // auto-open editor so admin can fix nicks
          toast(`Не найдено в базе: ${nf.join(', ')}`, { icon: '⚠️', duration: 7000 })
        }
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
            `Засинкано ${data.synced.length} новых матчей из ${data.checked}`,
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

  // ── Save player (official nickname + Steam alias + Steam ID) ────────

  const handleSaveRow = async (playerId: number) => {
    const player = players.find(p => p.id === playerId)
    if (!player) return

    const nick    = (editNicks[playerId]   ?? '').trim()
    const steam   = (editSteam[playerId]   ?? '').trim()
    const steamId = (editSteamId[playerId] ?? '').trim()

    const nickChanged    = !!nick && nick !== player.nickname
    const steamChanged   = steam   !== (player.steamName ?? '')
    const steamIdChanged = steamId !== (player.steamId != null ? String(player.steamId) : '')
    if (!nickChanged && !steamChanged && !steamIdChanged) return

    const payload: Record<string, string | number | null> = {}
    if (nickChanged)    payload.nickname   = nick
    if (steamChanged)   payload.steam_name = steam          // empty string clears alias
    if (steamIdChanged) payload.steam_id   = steamId ? parseInt(steamId, 10) : null

    setSavingId(playerId)
    try {
      const res = await fetch(`/api/players/${playerId}`, {
        method:      'PATCH',
        credentials: 'include',
        headers:     { 'Content-Type': 'application/json' },
        body:        JSON.stringify(payload),
      })
      if (res.ok) {
        const newSteamId = steamIdChanged
          ? (steamId ? parseInt(steamId, 10) : null)
          : player.steamId
        setPlayers(prev => prev.map(p => p.id === playerId
          ? {
              ...p,
              nickname:  nickChanged  ? nick                : p.nickname,
              steamName: steamChanged ? (steam   || null)   : p.steamName,
              steamId:   steamIdChanged ? newSteamId        : p.steamId,
            }
          : p))
        setNotFound(prev => prev.filter(n => n !== nick && n !== steam))
        toast.success('Сохранено')
      } else {
        const d = await res.json()
        toast.error(d.detail ?? 'Ошибка сохранения')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setSavingId(null)
    }
  }

  // ── Delete a specific match ───────────────────────────────────────

  const handleDeleteOne = async () => {
    const id = parseInt(delMatchId.trim(), 10)
    if (isNaN(id) || id <= 0) {
      toast.error('Введи корректный Match ID')
      return
    }
    if (!window.confirm(`Удалить матч #${id} и откатить все его очки? Это действие необратимо.`)) return

    setDelLoading(true)
    try {
      const res  = await fetch(`/api/match/admin/matches/${id}`, {
        method: 'DELETE', credentials: 'include',
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(
          `Матч #${id} удалён · пересчитано ${data.rosters_recomputed} ростеров`,
          { duration: 5000 },
        )
        setDelMatchId('')
        setProcessed(prev => prev.filter(m => m.match_id !== id))
        fetchLog()
        fetchPlayers()
      } else {
        toast.error(data.detail ?? 'Ошибка удаления матча')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setDelLoading(false)
    }
  }

  // ── Delete ALL matches ────────────────────────────────────────────

  const handleDeleteAll = async () => {
    if (!window.confirm(
      'Удалить ВСЕ матчи из базы и обнулить очки игроков и ростеров?\n' +
      'Это полностью откатит турнир. Действие необратимо!'
    )) return
    if (!window.confirm('Точно? Это удалит АБСОЛЮТНО все загруженные матчи.')) return

    setDelAllLoading(true)
    try {
      const res  = await fetch('/api/match/admin/matches', {
        method: 'DELETE', credentials: 'include',
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(
          `Удалено ${data.deleted} матчей · пересчитано ${data.rosters_recomputed} ростеров`,
          { duration: 6000 },
        )
        setProcessed([])
        fetchLog()
        fetchPlayers()
      } else {
        toast.error(data.detail ?? 'Ошибка удаления')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setDelAllLoading(false)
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
            Введи Match ID вручную или нажми «Авто-синк» чтобы подтянуть новые матчи из STRATZ.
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
          {autoLoading ? 'Проверяем…' : 'Авто-синк'}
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
          его события. Никнейм в базе должен точно совпадать с именем игрока в STRATZ — исправь в разделе
          «Никнеймы» ниже, если кто-то не найден.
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
              <div key={`${m.match_id}-${m.day}`} className="space-y-1">
                <div
                  className="flex flex-wrap items-center gap-3 px-3 py-2.5
                             rounded-xl border border-white/[0.04] bg-white/[0.02]"
                >
                  <CheckCircle size={14} className="text-green-400 flex-shrink-0" />
                  <span className="font-mono text-sm text-white/70">#{m.match_id}</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-lg border ${
                    m.day === 1
                      ? 'border-yellow-400/20 bg-yellow-400/10 text-yellow-300'
                      : 'border-cyan-400/20 bg-cyan-400/10 text-cyan-300'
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

                {/* Unmatched names warning inside the processed card */}
                {m.players_not_found.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl
                                  border border-yellow-400/20 bg-yellow-400/5 text-xs">
                    <AlertTriangle size={12} className="text-yellow-400 flex-shrink-0" />
                    <span className="text-yellow-300/80">Не найдено в базе:</span>
                    {m.players_not_found.map(name => (
                      <span key={name}
                        className="font-mono px-1.5 py-0.5 rounded bg-yellow-400/10 text-yellow-300 border border-yellow-400/20">
                        {name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Nickname editor ────────────────────────────────────────── */}
      <div>
        <button
          onClick={() => setShowNickEditor(v => !v)}
          className="flex items-center gap-2 text-xs text-white/40 hover:text-white/70 transition-colors"
        >
          <Users size={13} />
          Никнеймы игроков
          <ChevronRight
            size={12}
            className={`transition-transform duration-150 ${showNickEditor ? 'rotate-90' : ''}`}
          />
          {notFound.length > 0 && (
            <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md
                             bg-yellow-400/15 border border-yellow-400/25 text-yellow-300 text-[10px] font-bold">
              <AlertTriangle size={10} />
              {notFound.length} не найдено
            </span>
          )}
        </button>

        {showNickEditor && (
          <div className="mt-2 space-y-1 max-h-72 overflow-y-auto pr-1">
            {players.length === 0 && (
              <p className="text-xs text-white/25 px-2">Игроки не загружены</p>
            )}

            {/* Unmatched names hint strip */}
            {notFound.length > 0 && (
              <div className="flex flex-wrap items-start gap-2 px-3 py-2.5 rounded-xl
                              border border-yellow-400/20 bg-yellow-400/5 text-[11px] mb-2">
                <AlertTriangle size={13} className="text-yellow-400 mt-0.5 flex-shrink-0" />
                <div className="space-y-0.5">
                  <p className="text-yellow-300 font-semibold">STRATZ вернул имена, которых нет в базе:</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {notFound.map(n => (
                      <span key={n}
                        className="font-mono px-1.5 py-0.5 rounded bg-yellow-400/10
                                   text-yellow-200 border border-yellow-400/25">
                        {n}
                      </span>
                    ))}
                  </div>
                  <p className="text-white/30 mt-1">
                    Найди нужного игрока ниже. Впиши имя из матча в «Ник в Steam» или
                    его Dota ID (число, видно на OpenDota в URL профиля) в «Dota ID» —
                    турнирный ник при этом останется прежним.
                  </p>
                </div>
              </div>
            )}

            {/* Player rows — grouped by team */}
            {sortedPlayers.map((player, idx) => {
              const curNick    = editNicks[player.id]   ?? player.nickname
              const curSteam   = editSteam[player.id]   ?? (player.steamName ?? '')
              const curSteamId = editSteamId[player.id] ?? (player.steamId != null ? String(player.steamId) : '')
              const nickChanged    = !!curNick.trim() && curNick.trim() !== player.nickname
              const steamChanged   = curSteam.trim() !== (player.steamName ?? '')
              const steamIdChanged = curSteamId.trim() !== (player.steamId != null ? String(player.steamId) : '')
              const changed  = nickChanged || steamChanged || steamIdChanged
              const isSaving = savingId === player.id
              // Highlight if this player's nickname or steam alias is in the
              // last sync's not-found list.
              const unmatched = notFound.some(n => {
                const nn = n.toLowerCase()
                return nn === player.nickname.toLowerCase()
                    || nn === (player.steamName ?? '').toLowerCase()
              })
              // Team header before the first player of each team.
              const showTeamHeader = idx === 0 || sortedPlayers[idx - 1].team !== player.team

              return (
                <div key={player.id}>
                {showTeamHeader && (
                  <div className="flex items-center gap-2 px-1 pt-3 pb-1 first:pt-0">
                    <Users size={11} className="text-cyan/50 flex-shrink-0" />
                    <span className="text-[11px] font-bold text-cyan/70 uppercase tracking-wide truncate">
                      {player.team}
                    </span>
                    <span className="flex-1 h-px bg-white/5" />
                  </div>
                )}
                <div
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg
                              border text-xs transition-colors ${
                    unmatched
                      ? 'border-yellow-400/25 bg-yellow-400/5'
                      : 'border-white/[0.04] bg-white/[0.02]'
                  }`}
                >
                  {/* Role tag */}
                  <span className="flex-shrink-0 w-16 text-center text-[10px] px-1.5 py-0.5 rounded border
                                   border-white/10 bg-white/5 text-white/40">
                    {player.role}
                  </span>

                  {/* Official tournament nickname (shown across the site) */}
                  <input
                    value={curNick}
                    onChange={e => setEditNicks(prev => ({ ...prev, [player.id]: e.target.value }))}
                    onKeyDown={e => e.key === 'Enter' && changed && handleSaveRow(player.id)}
                    placeholder="Турнирный ник"
                    title="Официальный турнирный ник — показывается на сайте"
                    className={`flex-1 min-w-0 px-2 py-1 rounded-lg bg-white/5 border text-white text-xs
                                placeholder-white/20 focus:outline-none transition-colors ${
                      nickChanged
                        ? 'border-blue-400/40 focus:border-blue-400/60'
                        : 'border-white/10 focus:border-white/20'
                    }`}
                  />

                  {/* Steam display-name alias (used only to match game stats) */}
                  <input
                    value={curSteam}
                    onChange={e => setEditSteam(prev => ({ ...prev, [player.id]: e.target.value }))}
                    onKeyDown={e => e.key === 'Enter' && changed && handleSaveRow(player.id)}
                    placeholder="Ник в Steam"
                    title="Ник в Steam (из матча) — только для привязки статы, на сайте не виден"
                    className={`flex-1 min-w-0 px-2 py-1 rounded-lg bg-white/5 border text-white/70 text-xs
                                placeholder-white/20 focus:outline-none transition-colors ${
                      steamChanged
                        ? 'border-amber-400/40 focus:border-amber-400/60'
                        : 'border-white/10 focus:border-white/20'
                    }`}
                  />

                  {/* Steam32 ID — permanent fallback when nickname/steam_name don't match */}
                  <input
                    value={curSteamId}
                    onChange={e => {
                      const v = e.target.value.replace(/\D/g, '')   // digits only
                      setEditSteamId(prev => ({ ...prev, [player.id]: v }))
                    }}
                    onKeyDown={e => e.key === 'Enter' && changed && handleSaveRow(player.id)}
                    placeholder="Dota ID"
                    title="Steam32 / Dota ID (число с OpenDota) — используется если ник не совпадает"
                    className={`w-28 flex-shrink-0 px-2 py-1 rounded-lg bg-white/5 border text-white/70 text-xs
                                placeholder-white/20 focus:outline-none transition-colors tabular-nums ${
                      steamIdChanged
                        ? 'border-orange-400/40 focus:border-orange-400/60'
                        : 'border-white/10 focus:border-white/20'
                    }`}
                  />

                  {/* Save button */}
                  <button
                    onClick={() => handleSaveRow(player.id)}
                    disabled={!changed || isSaving}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold
                                transition-all flex-shrink-0 ${
                      changed && !isSaving
                        ? 'bg-blue-500/20 border border-blue-400/30 text-blue-300 hover:bg-blue-500/30'
                        : 'border border-white/5 text-white/20 cursor-not-allowed'
                    }`}
                  >
                    {isSaving
                      ? <Loader2 size={10} className="animate-spin" />
                      : <Save size={10} />}
                    {isSaving ? '…' : 'Сохранить'}
                  </button>
                </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Sync log ──────────────────────────────────────────────── */}
      <div>
        <button
          onClick={() => { setShowLog(v => !v); if (!showLog) fetchLog() }}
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
                  entry.source === 'admin_trigger' ? 'border-cyan-400/20 bg-cyan-400/10 text-cyan-300' :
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
                      : 'border-cyan-400/20 text-cyan-300'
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

      {/* ── Danger zone: delete matches ───────────────────────────── */}
      <div className="rounded-2xl border border-red-500/20 bg-red-500/[0.03] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle size={15} className="text-red-400" />
          <h3 className="text-sm font-black text-red-300">Удаление матчей</h3>
        </div>
        <p className="text-[11px] text-red-300/50 leading-relaxed">
          Удаление откатывает все очки матча: статы игроков, totals по дням и пересчёт ростеров.
          Действие необратимо.
        </p>

        {/* Delete one match */}
        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="number"
            placeholder="Match ID для удаления"
            value={delMatchId}
            onChange={(e) => setDelMatchId(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !delLoading && handleDeleteOne()}
            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-white/5 border border-white/10
                       text-sm text-white placeholder-white/25
                       focus:outline-none focus:border-red-400/40 transition-colors"
          />
          <button
            onClick={handleDeleteOne}
            disabled={delLoading || !delMatchId.trim()}
            className="flex items-center gap-2 px-4 py-2 rounded-xl
                       bg-red-500/15 border border-red-400/25 text-red-300 text-sm font-bold
                       hover:bg-red-500/25 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {delLoading
              ? <Loader2 size={14} className="animate-spin" />
              : <Trash2 size={14} />}
            {delLoading ? 'Удаление…' : 'Удалить матч'}
          </button>
        </div>

        {/* Delete all matches */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-red-500/10">
          <span className="text-[11px] text-red-300/50">Полный сброс турнира</span>
          <button
            onClick={handleDeleteAll}
            disabled={delAllLoading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl
                       bg-red-600/20 border border-red-500/40 text-red-200 text-sm font-bold
                       hover:bg-red-600/30 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {delAllLoading
              ? <Loader2 size={14} className="animate-spin" />
              : <Trash2 size={14} />}
            {delAllLoading ? 'Удаление…' : 'Удалить ВСЕ матчи'}
          </button>
        </div>
      </div>

    </div>
  )
}
