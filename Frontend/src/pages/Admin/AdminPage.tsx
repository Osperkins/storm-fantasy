/**
 * AdminPage — orchestrator only.
 * All heavy sub-sections live in ./components/*.
 *
 * Tabs:
 *   ops       — Lock/unlock, sync, recalculate, backup, health
 *   users     — Stats, registered users, rosters, scores, actual results
 *   buffs     — Event rolls + condition checker (the buff/debuff system)
 *   analytics — Prediction stats, charts, rate limits
 *   settings  — Soda player, tab visibility, legacy events CRUD
 */
import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  Lock, Unlock, RefreshCw, Users, Shield, ExternalLink,
  ChevronDown, ChevronUp, Target, Database, Calculator,
  Download, Eraser, RotateCcw, Activity,
  CheckCircle, XCircle, Loader2, BarChart2, Zap,
  Settings, Droplets, EyeIcon, Save, X, Trash2,
} from 'lucide-react'
import { useConfigStore, type TabVisibility, DEFAULT_TAB_VISIBILITY } from '../../store/configStore'
import { teams } from '../../data/teams'
import { useUserStore }        from '../../store/userStore'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import { usePredictionsStore } from '../../store/predictionsStore'
import { useTournamentStore }  from '../../store/tournamentStore'
import { Navigate }            from 'react-router-dom'
import toast from 'react-hot-toast'

// ── Sub-components ────────────────────────────────────────────────────────────
import { ParticipantRow }        from './components/ParticipantRow'
import { ActualResultsEditor }   from './components/ActualResultsEditor'
import { PredictionStats }       from './components/PredictionStats'
import type { ByUser }           from './components/PredictionStats'
import { ChartsPanel }           from './components/ChartsPanel'
import { EventRollsManager }     from './components/EventRollsManager'
import { RegisteredUsersList }   from './components/RegisteredUsersList'
import { BestRostersCalculator } from './components/BestRostersCalculator'
import { RateLimitDashboard }    from './components/RateLimitDashboard'
import { ManualScoreEditor }     from './components/ManualScoreEditor'
import { EventConditionsPanel }  from './components/EventConditionsPanel'
import { MatchesPanel }           from './components/MatchesPanel'
import { ChampionPicksPanel }     from './components/ChampionPicksPanel'

// ── Types ─────────────────────────────────────────────────────────────────────
type AdminTab = 'ops' | 'users' | 'buffs' | 'analytics' | 'settings' | 'matches'

type PlayerEvent = {
  id: number; player_id: number; icon: string; title: string
  description: string; effect_type: string; is_active: boolean
  nickname: string; team: string; avatar: string; role: string
}
type EventForm = { player_id: string; icon: string; title: string; description: string; effect_type: string }

// ── Component ─────────────────────────────────────────────────────────────────
export default function AdminPage() {
  const isAdmin             = useUserStore((s) => s.isAdmin())
  const entries             = useLeaderboardStore((s) => s.entries)
  const fetchLeaderboard    = useLeaderboardStore((s) => s.fetchLeaderboard)
  const setPredictionPoints = useLeaderboardStore((s) => s.setPredictionPoints)
  const byUser              = usePredictionsStore((s) => s.byUser)
  const locked              = useTournamentStore((s) => s.fantasyLocked)
  const setBackendLock      = useTournamentStore((s) => s.setBackendLock)

  if (!isAdmin) return <Navigate to="/" replace />

  // ── Shared data ──────────────────────────────────────────────────────────────
  const [backendByUser, setBackendByUser] = useState<ByUser | null>(null)
  const [registeredUsers, setRegisteredUsers] = useState<Array<{ nickname: string }>>([])

  const fetchBackendPredictions = useCallback(async () => {
    try {
      const res = await fetch('/api/predictions/admin/all', { credentials: 'include' })
      if (res.ok) setBackendByUser(await res.json() as ByUser)
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    fetchLeaderboard()
    fetchBackendPredictions()
  }, [fetchLeaderboard, fetchBackendPredictions])

  // ── Tab state ────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<AdminTab>('ops')

  // ── Config / store ───────────────────────────────────────────────────────────
  const sodaPlayerStore    = useConfigStore((s) => s.sodaPlayer)
  const setSodaPlayerStore = useConfigStore((s) => s.setSodaPlayer)
  const tabVisStore        = useConfigStore((s) => s.tabVisibility)
  const setTabVisStore     = useConfigStore((s) => s.setTabVisibility)

  // ── Soda ─────────────────────────────────────────────────────────────────────
  const [sodaInput,  setSodaInput]  = useState('')
  const [sodaSaving, setSodaSaving] = useState(false)

  // ── Events (settings tab) ────────────────────────────────────────────────────
  const [eventsData,      setEventsData]      = useState<PlayerEvent[] | null>(null)
  const [eventsLoading,   setEventsLoading]   = useState(false)
  const [eventForm,       setEventForm]       = useState<EventForm>({ player_id: '', icon: '⚡', title: '', description: '', effect_type: 'neutral' })
  const [savingEvent,     setSavingEvent]     = useState(false)
  const [settingsPlayers, setSettingsPlayers] = useState<{ id: number; nickname: string; team: string }[]>([])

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
      toast.error('Заполни все поля'); return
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

  // ── Ops ──────────────────────────────────────────────────────────────────────
  const [syncDay,       setSyncDay]       = useState<'' | '1' | '2'>('')
  const [backupLoading, setBackupLoading] = useState(false)
  const [health,        setHealth]        = useState<{ api: boolean | null; db: boolean | null }>({ api: null, db: null })
  const [healthLoading, setHealthLoading] = useState(false)

  const handleToggleLock = async () => {
    const ok = await setBackendLock(!locked)
    if (ok) toast.success(locked ? 'Фэнтези разблокировано' : 'Фэнтези заблокировано')
    else    toast.error('Не удалось изменить блокировку — проверь соединение')
  }

  const handleHealthCheck = async () => {
    setHealthLoading(true)
    setHealth({ api: null, db: null })
    const [apiOk, dbOk] = await Promise.all([
      fetch('/api/health',      { credentials: 'include' }).then((r) => r.ok).catch(() => false),
      fetch('/api/players?day=1', { credentials: 'include' }).then((r) => r.ok).catch(() => false),
    ])
    setHealth({ api: apiOk, db: dbOk })
    setHealthLoading(false)
  }

  const handleSyncPlayers = async () => {
    try {
      const url  = syncDay ? `/api/players/sync-from-sheet?day=${syncDay}` : '/api/players/sync-from-sheet'
      const res  = await fetch(url, { method: 'POST', credentials: 'include' })
      const data = await res.json()
      if (res.ok) toast.success(`Синхронизировано: ${data.synced} игроков${syncDay ? ` (Д${syncDay})` : ' (без очков)'}`)
      else        toast.error(data.detail ?? 'Ошибка синхронизации')
    } catch { toast.error('Ошибка сети') }
  }

  const handleClearAllRosters = async () => {
    if (!window.confirm('⚠️ УДАЛИТЬ ВСЕ РОСТЕРЫ?\n\nЭто сотрёт все составы всех участников. Используй только для очистки тестовых данных перед турниром.\n\nПродолжить?')) return
    try {
      const res  = await fetch('/api/leaderboard/admin/clear-all-rosters', { method: 'POST', credentials: 'include' })
      const data = await res.json()
      if (res.ok) { toast.success(`🗑 Удалено ${data.deleted_rows} ростер(ов).`); fetchLeaderboard() }
      else        toast.error(data.detail ?? 'Ошибка')
    } catch { toast.error('Ошибка сети') }
  }

  const handleClearAllPredictions = async () => {
    if (!window.confirm('⚠️ СБРОСИТЬ ВСЕ ПРЕДСКАЗАНИЯ?\n\nЭто удалит сетки прогнозов всех участников из базы данных.\n\nПродолжить?')) return
    try {
      const res  = await fetch('/api/predictions/admin/clear-all', { method: 'POST', credentials: 'include' })
      const data = await res.json()
      if (res.ok) { toast.success(`🗑 Предсказания удалены (${data.deleted_rows} записей)`); setBackendByUser(null); fetchBackendPredictions() }
      else        toast.error(data.detail ?? 'Ошибка')
    } catch { toast.error('Ошибка сети') }
  }

  const handleRecalculate = async () => {
    try {
      const res  = await fetch('/api/leaderboard/admin/recalculate', { method: 'POST', credentials: 'include' })
      const data = await res.json()
      if (res.ok) {
        if (data.skipped_days?.length > 0)
          toast(`⚠️ Пропущено: дни ${data.skipped_days.join(', ')} — нет очков в таблице игроков.`, { duration: 6000 })
        else
          toast.success(data.message ?? 'Пересчитано')
        fetchLeaderboard()
      } else {
        toast.error(data.detail ?? 'Ошибка пересчёта')
      }
    } catch { toast.error('Ошибка сети') }
  }

  const handleBustLeaderboardCache = async () => {
    try {
      const res = await fetch('/api/leaderboard/admin/refresh-cache', { method: 'POST', credentials: 'include' })
      if (res.ok) { toast.success('Кэш лидерборда сброшен'); fetchLeaderboard(true) }
      else        toast.error('Ошибка сброса кэша')
    } catch { toast.error('Ошибка сети') }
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
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url; a.download = 'storm-fantasy-results.csv'; a.click()
    URL.revokeObjectURL(url)
    toast.success('CSV экспортирован')
  }

  const handleDownloadBackup = async () => {
    setBackupLoading(true)
    try {
      const res = await fetch('/api/admin/backup', { credentials: 'include' })
      if (!res.ok) { toast.error(`Ошибка бекапа: HTTP ${res.status}`); return }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const backup: any = await res.json()
      const effectivePreds = backendByUser ?? byUser
      const sorted = [...entries].sort((a, b) => b.totalPoints - a.totalPoints)
      const participants = sorted.map((e, idx) => {
        const preds = effectivePreds[e.login] ?? { groupPlacements: {}, bracketPicks: {} }
        const gf1Id = preds.bracketPicks['gf1'] as number | undefined
        return {
          rank: idx + 1, nickname: e.login,
          total_points: e.totalPoints, day1_points: e.day1Points, day2_points: e.day2Points,
          prediction_points: e.predictionPoints,
          has_day1: e.hasDay1, has_day2: e.hasDay2,
          champion_pick: gf1Id != null ? (teams.find(t => t.id === gf1Id)?.name ?? null) : null,
          predictions: { group_placements: preds.groupPlacements, bracket_picks: preds.bracketPicks },
        }
      })
      backup.participants_summary = participants
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' })
      const url  = URL.createObjectURL(blob)
      const a    = document.createElement('a')
      const ts   = new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', '-')
      a.href = url; a.download = `storm-fantasy-backup-${ts}.json`; a.click()
      URL.revokeObjectURL(url)
      toast.success('Бекап скачан')
    } catch {
      toast.error('Ошибка скачивания бекапа')
    } finally {
      setBackupLoading(false)
    }
  }

  // ── Misc ─────────────────────────────────────────────────────────────────────
  const [showAllParticipants, setShowAllParticipants] = useState(false)
  const sheetUrl = 'https://docs.google.com/spreadsheets/d/1pp6a3a0Ka6xYgUZQRjAuapbpPTgztExwviMB9U-X4q4/edit'
  const sorted   = [...entries].sort((a, b) => b.totalPoints - a.totalPoints)

  // ── Stats helper ─────────────────────────────────────────────────────────────
  const effectiveByUser = backendByUser ?? byUser
  const predCount = Object.values(effectiveByUser).filter(
    (u) => Object.keys(u.bracketPicks).length > 0 || Object.keys(u.groupPlacements).length > 0
  ).length

  // ── Tab definitions ───────────────────────────────────────────────────────────
  const TABS = [
    { id: 'ops'       as AdminTab, label: 'Управление', icon: Shield    },
    { id: 'matches'   as AdminTab, label: 'Матчи',      icon: Download  },
    { id: 'buffs'     as AdminTab, label: 'Баффы',      icon: Zap       },
    { id: 'users'     as AdminTab, label: 'Участники',  icon: Users     },
    { id: 'analytics' as AdminTab, label: 'Аналитика',  icon: BarChart2 },
    { id: 'settings'  as AdminTab, label: 'Настройки',  icon: Settings  },
  ]

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 md:p-6 max-w-5xl mx-auto space-y-6"
    >
      {/* ── Header ── */}
      <div className="flex items-center gap-3">
        <Shield size={24} className="text-cyan" />
        <div>
          <h1 className="text-3xl font-black">Админ-панель</h1>
          <p className="text-sm text-white/40">Управление турниром Storm Fantasy</p>
        </div>
        {/* Status pill */}
        <div className={`ml-auto flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold ${
          locked
            ? 'border-red-500/30 bg-red-500/10 text-red-400'
            : 'border-green-500/30 bg-green-500/10 text-green-400'
        }`}>
          {locked ? <Lock size={12} /> : <Unlock size={12} />}
          {locked ? 'Заблокировано' : 'Открыто'}
        </div>
      </div>

      {/* ── Tab bar ── */}
      <div className="flex gap-1 rounded-2xl border border-white/5 bg-white/[0.02] p-1 overflow-x-auto">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all flex-1 justify-center whitespace-nowrap ${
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

      {/* ════════════════════════════════════════════════════════════════════════
          TAB: УПРАВЛЕНИЕ
          Lock/unlock · Sync · Recalculate · Backup · Clear · Cache · Health
          ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'ops' && (
        <div className="space-y-4">

          {/* Lock + CSV + Sheet */}
          <div className="grid sm:grid-cols-3 gap-3">
            <button
              onClick={handleToggleLock}
              className={`flex flex-col items-center gap-3 p-5 rounded-3xl border font-bold transition-all ${
                locked
                  ? 'border-green-500/30 bg-green-500/10 text-green-400 hover:bg-green-500/20'
                  : 'border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20'
              }`}
            >
              {locked ? <Unlock size={24} /> : <Lock size={24} />}
              {locked ? 'Разблокировать фэнтези' : 'Заблокировать фэнтези'}
            </button>
            <button
              onClick={handleExportCSV}
              className="flex flex-col items-center gap-3 p-5 rounded-3xl border border-cyan/20 bg-cyan/5 text-cyan hover:bg-cyan/10 font-bold transition-all"
            >
              <RefreshCw size={24} />
              Экспорт CSV
            </button>
            <a
              href={sheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-3 p-5 rounded-3xl border border-white/10 bg-white/5 text-white/60 hover:text-white hover:bg-white/10 font-bold transition-all"
            >
              <ExternalLink size={24} />
              Google Sheets
            </a>
          </div>

          {/* Data operations */}
          <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-3">
            <h2 className="text-lg font-black text-white/70 flex items-center gap-2">
              <Database size={17} className="text-purple-400" />
              Операции с данными
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">

              {/* Backup */}
              <button
                onClick={handleDownloadBackup}
                disabled={backupLoading}
                className="flex items-center gap-3 p-4 rounded-2xl border border-green-500/20 bg-green-500/5 text-green-300 hover:bg-green-500/15 font-bold transition-all text-sm disabled:opacity-50"
              >
                <Download size={20} className={`flex-shrink-0 ${backupLoading ? 'animate-bounce' : ''}`} />
                <div className="text-left">
                  <div>{backupLoading ? 'Скачивание…' : 'Скачать бекап БД'}</div>
                  <div className="text-xs text-green-400/60 font-normal">JSON: юзеры, ростеры, игроки</div>
                </div>
              </button>

              {/* Sync */}
              <div className="flex flex-col gap-2 p-4 rounded-2xl border border-purple-500/20 bg-purple-500/5">
                <button
                  onClick={handleSyncPlayers}
                  className="flex items-center gap-3 text-purple-300 hover:text-purple-100 font-bold transition-all text-sm"
                >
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

              {/* Recalculate */}
              <button
                onClick={handleRecalculate}
                className="flex items-center gap-3 p-4 rounded-2xl border border-yellow-500/20 bg-yellow-500/5 text-yellow-300 hover:bg-yellow-500/15 font-bold transition-all text-sm"
              >
                <Calculator size={20} className="flex-shrink-0" />
                <div className="text-left">
                  <div>Пересчитать все очки</div>
                  <div className="text-xs text-yellow-400/60 font-normal">Перезаписать total_pts всех ростеров</div>
                </div>
              </button>

              {/* Clear rosters */}
              <button
                onClick={handleClearAllRosters}
                className="flex items-center gap-3 p-4 rounded-2xl border border-red-500/30 bg-red-500/5 text-red-400 hover:bg-red-500/15 font-bold transition-all text-sm"
              >
                <Eraser size={20} className="flex-shrink-0" />
                <div className="text-left">
                  <div>Очистить все ростеры</div>
                  <div className="text-xs text-red-400/50 font-normal">Только для тестовых данных!</div>
                </div>
              </button>

              {/* Clear predictions */}
              <button
                onClick={handleClearAllPredictions}
                className="flex items-center gap-3 p-4 rounded-2xl border border-red-500/30 bg-red-500/5 text-red-400 hover:bg-red-500/15 font-bold transition-all text-sm"
              >
                <RotateCcw size={20} className="flex-shrink-0" />
                <div className="text-left">
                  <div>Сбросить предсказания</div>
                  <div className="text-xs text-red-400/50 font-normal">Удалить сетки прогнозов из БД</div>
                </div>
              </button>

              {/* Bust cache */}
              <button
                onClick={handleBustLeaderboardCache}
                className="flex items-center gap-3 p-4 rounded-2xl border border-cyan/20 bg-cyan/5 text-cyan hover:bg-cyan/10 font-bold transition-all text-sm"
              >
                <RefreshCw size={20} className="flex-shrink-0" />
                <div className="text-left">
                  <div>Сбросить кэш лидерборда</div>
                  <div className="text-xs text-cyan/50 font-normal">Принудительно обновить из БД</div>
                </div>
              </button>

            </div>
          </div>

          {/* Health check */}
          <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-black flex items-center gap-2">
                <Activity size={18} className="text-green-400" />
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
                  <div key={key} className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-semibold ${
                    status === null  ? 'border-white/10 bg-white/5 text-white/30'
                    : status        ? 'border-green-500/30 bg-green-500/10 text-green-300'
                                    : 'border-red-500/30 bg-red-500/10 text-red-400'
                  }`}>
                    {status === null
                      ? <span className="w-3 h-3 rounded-full bg-white/20 flex-shrink-0" />
                      : status
                        ? <CheckCircle size={14} className="flex-shrink-0" />
                        : <XCircle    size={14} className="flex-shrink-0" />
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

        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
          TAB: УЧАСТНИКИ
          Stats · RegisteredUsersList · All rosters · ManualScoreEditor ·
          ActualResultsEditor · BestRostersCalculator
          ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'users' && (
        <div className="space-y-4">

          {/* Stats counters */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-2xl border border-cyan/15 bg-cyan/5 p-4 text-center">
              <div className="text-xs text-white/40">Зарегистрировано</div>
              <div className="text-3xl font-black text-cyan">{registeredUsers.length || '…'}</div>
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
              <div className="text-xs text-white/40">Статус фэнтези</div>
              <div className={`text-lg font-black ${locked ? 'text-red-400' : 'text-green-400'}`}>
                {locked ? 'Закрыт' : 'Открыт'}
              </div>
            </div>
          </div>

          {/* Registered users */}
          <RegisteredUsersList
            onUsersLoaded={setRegisteredUsers}
            fetchLeaderboard={fetchLeaderboard}
          />

          {/* All participants / rosters */}
          <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
            <h2 className="text-xl font-black mb-4 flex items-center gap-2">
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
                      : <><ChevronDown size={13} /> Показать ещё {sorted.length - 5}</>
                    }
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Manual score editor */}
          <ManualScoreEditor
            entries={entries}
            fetchLeaderboard={fetchLeaderboard}
            setPredictionPoints={setPredictionPoints}
          />

          {/* Actual results */}
          <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
            <h2 className="text-xl font-black mb-4 flex items-center gap-2">
              <Target size={20} className="text-cyan" />
              Фактические результаты предсказаний
            </h2>
            <ActualResultsEditor />
          </div>

          {/* Best rosters */}
          <BestRostersCalculator />

        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
          TAB: БАФФЫ
          EventRollsManager · EventConditionsPanel
          ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'buffs' && (
        <div className="space-y-4">

          <div className="rounded-2xl border border-white/5 bg-white/[0.015] px-4 py-3">
            <p className="text-sm text-white/50">
              Система эвент-баффов: игроки катают события по 3 варианта на каждую роль и выбирают одно.
              Условия проверяются <span className="text-white/70 font-semibold">автоматически через AI</span> при
              загрузке матча во вкладке «Матчи». Каждый матч проверяется отдельно — бафф применяется к очкам
              только тех матчей, где условие выполнено.
            </p>
          </div>

          {/* Roll management */}
          <EventRollsManager />

          {/* Condition checker + recalculate */}
          <EventConditionsPanel />

        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
          TAB: МАТЧИ
          Match ID input → STRATZ sync → AI condition evaluation
          ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'matches' && (
        <div className="space-y-4">
          <MatchesPanel />
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
          TAB: АНАЛИТИКА
          PredictionStats · ChartsPanel · RateLimitDashboard
          ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'analytics' && (
        <div className="space-y-4">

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
              <PredictionStats byUser={backendByUser} registeredUsers={registeredUsers} />
            )}
          </div>

          {/* Champion picks across the 16 teams */}
          <ChampionPicksPanel entries={entries} />

          {/* Charts */}
          <ChartsPanel />

          {/* Rate limits */}
          <RateLimitDashboard />

        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════
          TAB: НАСТРОЙКИ
          Soda player · Tab visibility · Legacy events CRUD
          ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'settings' && (
        <div className="space-y-4">

          {/* Soda player */}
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

          {/* Tab visibility */}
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
                const isAdminPath = path === '/admin'
                const current = (tabVisStore[path as string] ?? DEFAULT_TAB_VISIBILITY[path as string] ?? 'all') as TabVisibility
                return (
                  <div key={path} className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.02] border border-white/5">
                    <span className="text-base w-7 text-center">{emoji}</span>
                    <span className="flex-1 text-sm font-semibold text-white/80">{label}</span>
                    <div className="flex gap-1">
                      {([
                        { vis: 'all'    as TabVisibility, label: 'Все',    color: 'green' },
                        { vis: 'admin'  as TabVisibility, label: 'Админы', color: 'yellow' },
                        { vis: 'hidden' as TabVisibility, label: 'Скрыта', color: 'red', disabledFor: isAdminPath },
                      ]).map(({ vis, label: vLabel, color, disabledFor }) => {
                        const isActive = current === vis
                        const colors: Record<string, string> = {
                          green:  isActive ? 'bg-green-500/20 text-green-400 border-green-500/30' : 'text-white/30 border-white/10 hover:bg-white/5',
                          yellow: isActive ? 'bg-yellow-400/20 text-yellow-300 border-yellow-400/30' : 'text-white/30 border-white/10 hover:bg-white/5',
                          red:    isActive ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'text-white/30 border-white/10 hover:bg-white/5',
                        }
                        return (
                          <button
                            key={vis}
                            disabled={disabledFor || isActive}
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

          {/* Legacy events CRUD */}
          <div className="rounded-3xl border border-white/5 bg-black/20 p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black flex items-center gap-2">
                <Zap size={20} className="text-cyan" />
                Управление событиями (страница /events)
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

            {/* Create form */}
            <div className="rounded-2xl border border-cyan/15 bg-cyan/5 p-4 space-y-3">
              <div className="text-sm font-bold text-cyan/80">Новое событие</div>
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
                      type="text" placeholder="⚡" value={eventForm.icon}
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
                  type="text" placeholder="Например: Разогрев" value={eventForm.title}
                  onChange={(e) => setEventForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-cyan/30"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-white/40">Описание</label>
                <input
                  type="text" placeholder="Например: +20% к очкам в следующем матче" value={eventForm.description}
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
                <Loader2 size={16} className="animate-spin" /> Загружаем события…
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

        </div>
      )}
    </motion.div>
  )
}
