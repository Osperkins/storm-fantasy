import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Star, Users, Trophy, Crown, Shield, Swords, ChevronRight, Check, BarChart2, Loader2, X, Search } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { useUserStore } from '../../store/userStore'
import { fetchPlayers } from '../../api/playersApi'
import type { Player } from '../../types/player'
import toast from 'react-hot-toast'
import { useT } from '../../i18n'
import type { TranslationKey } from '../../i18n'

// ── Slot keys ─────────────────────────────────────────────────────
type SlotKey = 'pos1' | 'pos2' | 'pos3' | 'pos4' | 'pos5'

// ── Static showmatch slot config (non-translatable fields) ────────
const SHOWMATCH_SLOTS_CONFIG = [
  { key: 'pos1' as SlotKey, labelKey: 'votes_pos1' as TranslationKey, roleFilter: 'Carry',   icon: Swords, color: 'text-red-400',    border: 'border-red-400/20',    bg: 'bg-red-400/5'    },
  { key: 'pos2' as SlotKey, labelKey: 'votes_pos2' as TranslationKey, roleFilter: 'Mid',     icon: Star,   color: 'text-cyan',       border: 'border-cyan/20',       bg: 'bg-cyan/5'       },
  { key: 'pos3' as SlotKey, labelKey: 'votes_pos3' as TranslationKey, roleFilter: 'Offlane', icon: Shield, color: 'text-orange',     border: 'border-orange/20',     bg: 'bg-orange/5'     },
  { key: 'pos4' as SlotKey, labelKey: 'votes_pos4' as TranslationKey, roleFilter: 'Support', icon: Users,  color: 'text-green-400',  border: 'border-green-400/20',  bg: 'bg-green-400/5'  },
  { key: 'pos5' as SlotKey, labelKey: 'votes_pos5' as TranslationKey, roleFilter: 'Support', icon: Crown,  color: 'text-purple-400', border: 'border-purple-400/20', bg: 'bg-purple-400/5' },
] as const

// ── Results types ─────────────────────────────────────────────────
type VoteEntry = { player_id: number; nickname: string; team: string; avatar: string; votes: number; pct: number }
type Results = {
  total_mvp_votes: number
  total_show_voters: number
  mvp: VoteEntry[]
  showmatch: Partial<Record<SlotKey, VoteEntry[]>>
}

// ── Role colour map ───────────────────────────────────────────────
const ROLE_COLOR: Record<string, string> = {
  Carry:   'text-orange bg-orange/10',
  Mid:     'text-purple-400 bg-purple-400/10',
  Offlane: 'text-red-400 bg-red-400/10',
  Support: 'text-cyan bg-cyan/10',
}

// ── Player chip ───────────────────────────────────────────────────
function PlayerChip({
  player, selected, dimmed, onClick,
}: {
  player: Player
  selected: boolean
  dimmed: boolean
  onClick: () => void
}) {
  return (
    <div
      onClick={dimmed ? undefined : onClick}
      className={`relative overflow-hidden rounded-2xl border transition-colors cursor-pointer
        ${selected
          ? 'border-cyan/40 bg-cyan/10'
          : dimmed
            ? 'border-white/5 bg-white/[0.02] opacity-30 cursor-not-allowed pointer-events-none'
            : 'border-white/5 bg-black/30 hover:border-cyan/20'
        }`}
    >
      {!dimmed && !selected && (
        <div className="absolute inset-0 bg-gradient-to-br from-cyan/5 to-orange/5 opacity-0 hover:opacity-100 transition-all pointer-events-none" />
      )}
      <div className="relative p-3">
        <div className="flex items-center gap-3">
          <img
            src={player.avatar}
            alt={player.nickname}
            className="w-14 h-14 rounded-xl object-cover border border-white/10 flex-shrink-0"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
          />
          <div className="flex-1 min-w-0">
            <h3 className="font-black truncate text-sm">{player.nickname}</h3>
            <div className="mt-1 flex flex-wrap gap-1">
              <span className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${ROLE_COLOR[player.role] ?? 'text-white/60 bg-white/5'}`}>
                {player.role}
              </span>
              <span className="rounded-lg bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white/50">
                {player.team}
              </span>
            </div>
          </div>
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 transition-all ${
            selected ? 'bg-cyan/20 text-cyan' : 'bg-white/5 text-white/20'
          }`}>
            <Check size={14} />
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Role slot card ────────────────────────────────────────────────
function RoleSlot({
  slot, pickedPlayer, active, onActivate, onClear,
}: {
  slot: typeof SHOWMATCH_SLOTS_CONFIG[number] & { label: string }
  pickedPlayer: Player | null
  active: boolean
  onActivate: () => void
  onClear: () => void
}) {
  const { t } = useT()
  const Icon = slot.icon
  return (
    <div
      onClick={onActivate}
      className={`cursor-pointer rounded-3xl border ${slot.border} ${slot.bg} p-4 flex items-center gap-3 transition-all
        ${active ? 'ring-2 ring-cyan/40' : 'hover:brightness-110'}`}
    >
      <Icon size={20} className={`${slot.color} flex-shrink-0`} />
      <div className="flex-1 min-w-0">
        <div className={`text-xs font-black ${slot.color} mb-0.5`}>{slot.label}</div>
        {pickedPlayer ? (
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold truncate">{pickedPlayer.nickname}</span>
            <span className="text-[10px] text-white/40 truncate">{pickedPlayer.team}</span>
          </div>
        ) : (
          <span className="text-sm text-white/25 italic">
            {active ? t('votes_slot_active') : t('votes_slot_inactive')}
          </span>
        )}
      </div>
      {pickedPlayer && (
        <button
          onClick={(e) => { e.stopPropagation(); onClear() }}
          className="text-xs text-white/30 hover:text-red-400 transition-colors flex-shrink-0 p-1"
        >
          ✕
        </button>
      )}
    </div>
  )
}

// ── Vote result bar ───────────────────────────────────────────────
function VoteBar({ entry, rank }: { entry: VoteEntry; rank: number }) {
  const { t } = useT()
  const medals = ['🥇', '🥈', '🥉']
  return (
    <div className="flex items-center gap-3">
      <span className="w-6 text-sm flex-shrink-0 text-center">
        {rank <= 3 ? medals[rank - 1] : <span className="text-white/30 text-xs">#{rank}</span>}
      </span>
      <img
        src={entry.avatar}
        alt={entry.nickname}
        className="w-8 h-8 rounded-lg object-cover border border-white/10 flex-shrink-0"
        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1">
          <span className="text-sm font-bold truncate">{entry.nickname}</span>
          <span className="text-xs text-white/50 flex-shrink-0 ml-2">
            {entry.votes} {t('votes_vote_count')} · {entry.pct}%
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-cyan transition-all"
            style={{ width: `${Math.max(entry.pct, 2)}%` }}
          />
        </div>
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────
export default function VotesPage() {
  const { t }   = useT()
  const user    = useUserStore((s) => s.user)
  const isAdmin = useUserStore((s) => s.isAdmin())

  const [players,    setPlayers]    = useState<Player[]>([])
  const [loading,    setLoading]    = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)

  // MVP
  const [mvpId,     setMvpId]     = useState<number | null>(null)
  const [mvpSaving, setMvpSaving] = useState(false)
  const [mvpSearch, setMvpSearch] = useState('')

  // Showmatch
  const [showPicks,   setShowPicks]   = useState<Partial<Record<SlotKey, number>>>({})
  const [activeSlot,  setActiveSlot]  = useState<SlotKey | null>(null)
  const [showSaving,  setShowSaving]  = useState(false)

  // Results
  const [results,         setResults]         = useState<Results | null>(null)
  const [resultsLoading,  setResultsLoading]  = useState(false)

  // Section tab
  const [section, setSection] = useState<'mvp' | 'show' | 'results'>('mvp')

  // Load players + existing votes on mount
  useEffect(() => {
    fetchPlayers(1)
      .then(setPlayers)
      .catch((e: Error) => setFetchError(e.message))
      .finally(() => setLoading(false))

    fetch('/api/votes/my', { credentials: 'include' })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (!data) return
        if (data.mvp)       setMvpId(data.mvp)
        if (data.showmatch) setShowPicks(data.showmatch)
      })
      .catch(() => {/* silent */})
  }, [])

  const loadResults = async () => {
    setResultsLoading(true)
    try {
      const res = await fetch('/api/votes/results', { credentials: 'include' })
      if (res.ok) setResults(await res.json())
      else toast.error(t('votes_load_err'))
    } catch {
      toast.error(t('votes_net_err'))
    } finally {
      setResultsLoading(false)
    }
  }

  useEffect(() => {
    if (section === 'results') loadResults()
  }, [section])

  if (!user) return <Navigate to="/auth" replace />

  const pickedCount = Object.keys(showPicks).length
  const mvpPlayer   = players.find((p) => p.id === mvpId) ?? null

  // Build translated slot objects
  const SHOWMATCH_SLOTS = SHOWMATCH_SLOTS_CONFIG.map((s) => ({
    ...s,
    label: t(s.labelKey),
  }))

  const handleShowPick = (player: Player) => {
    if (!activeSlot) return
    setShowPicks((prev) => ({ ...prev, [activeSlot]: player.id }))
    const next = SHOWMATCH_SLOTS.find((s) => s.key !== activeSlot && showPicks[s.key] === undefined)
    setActiveSlot(next?.key ?? null)
  }

  const clearShowPick = (key: SlotKey) => {
    setShowPicks((prev) => { const n = { ...prev }; delete n[key]; return n })
  }

  const handleMvpSubmit = async () => {
    if (!mvpId) return
    setMvpSaving(true)
    try {
      const res = await fetch('/api/votes/mvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ player_id: mvpId }),
      })
      if (res.ok) toast.success(t('votes_toast_mvp_ok'))
      else toast.error((await res.json()).detail ?? t('votes_toast_err'))
    } catch {
      toast.error(t('votes_net_err'))
    } finally {
      setMvpSaving(false)
    }
  }

  const handleShowmatchSubmit = async () => {
    if (pickedCount < 5) return
    setShowSaving(true)
    try {
      const res = await fetch('/api/votes/showmatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ picks: showPicks }),
      })
      if (res.ok) toast.success(t('votes_toast_show_ok'))
      else toast.error((await res.json()).detail ?? t('votes_toast_err'))
    } catch {
      toast.error(t('votes_net_err'))
    } finally {
      setShowSaving(false)
    }
  }

  const activeSlotConfig = activeSlot ? SHOWMATCH_SLOTS_CONFIG.find((s) => s.key === activeSlot) : null
  const filtered = activeSlotConfig
    ? players.filter((p) => p.role === activeSlotConfig.roleFilter)
    : players

  const remaining = 5 - pickedCount
  const showNeedMore = remaining === 1
    ? t('votes_need_more_1', { n: String(remaining) })
    : t('votes_need_more_5', { n: String(remaining) })

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 md:p-6 max-w-5xl mx-auto space-y-6"
    >
      {/* ── Header ── */}
      <div>
        <h1 className="text-3xl md:text-4xl font-black">{t('votes_title')}</h1>
        <p className="mt-1 text-white/40 text-sm">
          {t('votes_subtitle_public')}
        </p>
      </div>

      {/* ── Section tabs ── */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setSection('mvp')}
          className={`flex items-center gap-2 px-4 py-2 rounded-2xl border text-sm font-bold transition-all ${
            section === 'mvp'
              ? 'border-yellow-400/30 bg-yellow-400/10 text-yellow-300'
              : 'border-white/10 bg-white/5 text-white/50 hover:text-white hover:bg-white/10'
          }`}
        >
          <Trophy size={14} /> {t('votes_tab_mvp')}
          {mvpId && <span className="w-2 h-2 rounded-full bg-yellow-400 flex-shrink-0" />}
        </button>
        <button
          onClick={() => setSection('show')}
          className={`flex items-center gap-2 px-4 py-2 rounded-2xl border text-sm font-bold transition-all ${
            section === 'show'
              ? 'border-cyan/30 bg-cyan/10 text-cyan'
              : 'border-white/10 bg-white/5 text-white/50 hover:text-white hover:bg-white/10'
          }`}
        >
          <Users size={14} /> {t('votes_tab_show')}
          {pickedCount > 0 && (
            <span className="text-[10px] font-black bg-cyan/20 text-cyan px-1.5 py-0.5 rounded-lg">
              {pickedCount}/5
            </span>
          )}
        </button>
        {isAdmin && (
          <button
            onClick={() => setSection('results')}
            className={`flex items-center gap-2 px-4 py-2 rounded-2xl border text-sm font-bold transition-all ${
              section === 'results'
                ? 'border-purple-400/30 bg-purple-400/10 text-purple-300'
                : 'border-white/10 bg-white/5 text-white/50 hover:text-white hover:bg-white/10'
            }`}
          >
            <BarChart2 size={14} /> {t('votes_tab_results')}
          </button>
        )}
      </div>

      {/* ── Loading / error ── */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-20 rounded-2xl bg-white/[0.03] animate-pulse" />
          ))}
        </div>
      )}
      {fetchError && (
        <div className="text-sm text-red-400 p-4 rounded-2xl border border-red-500/20 bg-red-500/5">
          {fetchError}
        </div>
      )}

      {/* ════════════ MVP ════════════ */}
      {!loading && !fetchError && section === 'mvp' && (
        <div className="space-y-4">
          {mvpPlayer ? (
            <div className="flex items-center gap-4 rounded-3xl border border-yellow-400/25 bg-yellow-400/5 p-5">
              <Trophy size={28} className="text-yellow-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-black text-yellow-400/60 uppercase tracking-widest mb-1">
                  {t('votes_mvp_choice')}
                </div>
                <div className="text-2xl font-black text-yellow-300">{mvpPlayer.nickname}</div>
                <div className="text-xs text-white/40 mt-0.5">{mvpPlayer.team}</div>
              </div>
              <img
                src={mvpPlayer.avatar}
                alt={mvpPlayer.nickname}
                className="w-14 h-14 rounded-2xl object-cover bg-white/10 flex-shrink-0"
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
              />
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-white/10 px-5 py-4 text-center text-white/30 text-sm">
              <Trophy size={16} className="inline mr-2 opacity-40" />
              {t('votes_mvp_placeholder')}
            </div>
          )}

          {/* Search */}
          <div className="relative">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/25 pointer-events-none" />
            <input
              type="text"
              placeholder={t('votes_search_placeholder')}
              value={mvpSearch}
              onChange={(e) => setMvpSearch(e.target.value)}
              className="w-full pl-9 pr-9 py-2.5 rounded-2xl border border-white/10 bg-white/5 text-sm placeholder-white/20 text-white focus:outline-none focus:border-yellow-400/30 transition-all"
            />
            {mvpSearch && (
              <button
                onClick={() => setMvpSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/60 transition-colors"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {players
              .filter((p) => {
                if (!mvpSearch.trim()) return true
                const q = mvpSearch.toLowerCase()
                return p.nickname.toLowerCase().includes(q) || p.team.toLowerCase().includes(q)
              })
              .map((p) => (
                <PlayerChip
                  key={p.id}
                  player={p}
                  selected={p.id === mvpId}
                  dimmed={false}
                  onClick={() => setMvpId(p.id === mvpId ? null : p.id)}
                />
              ))}
          </div>

          <button
            onClick={handleMvpSubmit}
            disabled={!mvpId || mvpSaving}
            className={`w-full py-3 rounded-2xl border text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              mvpId && !mvpSaving
                ? 'border-yellow-400/30 bg-yellow-400/10 text-yellow-300 hover:bg-yellow-400/20'
                : 'border-white/10 bg-white/5 text-white/30 cursor-not-allowed'
            }`}
          >
            {mvpSaving ? <Loader2 size={14} className="animate-spin" /> : <Trophy size={14} />}
            {mvpSaving ? t('votes_saving') : mvpId ? t('votes_submit_mvp') : t('votes_pick_player')}
          </button>
        </div>
      )}

      {/* ════════════ SHOWMATCH ════════════ */}
      {!loading && !fetchError && section === 'show' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-cyan/15 bg-cyan/5 px-4 py-3 text-sm text-white/60">
            <span className="font-bold text-cyan">{t('votes_show_hint_bold')}</span>{' '}
            {t('votes_show_hint').replace(t('votes_show_hint_bold'), '').trimStart()}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {SHOWMATCH_SLOTS.map((slot) => {
              const pickedPlayer = showPicks[slot.key] != null
                ? players.find((p) => p.id === showPicks[slot.key]) ?? null
                : null
              return (
                <RoleSlot
                  key={slot.key}
                  slot={slot}
                  pickedPlayer={pickedPlayer}
                  active={activeSlot === slot.key}
                  onActivate={() => setActiveSlot(activeSlot === slot.key ? null : slot.key)}
                  onClear={() => clearShowPick(slot.key)}
                />
              )
            })}
          </div>

          {activeSlot && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-white/60">
                <ChevronRight size={14} className="text-cyan" />
                {t('votes_pick_prompt')}{' '}
                <span className="font-black text-white">
                  {SHOWMATCH_SLOTS.find((s) => s.key === activeSlot)?.label}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {(filtered.length > 0 ? filtered : players).map((p) => {
                  const usedInOtherSlot = Object.entries(showPicks).some(
                    ([k, id]) => k !== activeSlot && id === p.id
                  )
                  return (
                    <PlayerChip
                      key={p.id}
                      player={p}
                      selected={showPicks[activeSlot] === p.id}
                      dimmed={usedInOtherSlot}
                      onClick={() => handleShowPick(p)}
                    />
                  )
                })}
              </div>
            </div>
          )}

          <button
            onClick={handleShowmatchSubmit}
            disabled={pickedCount < 5 || showSaving}
            className={`w-full py-3 rounded-2xl border text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              pickedCount === 5 && !showSaving
                ? 'border-cyan/30 bg-cyan/10 text-cyan hover:bg-cyan/20'
                : 'border-white/10 bg-white/5 text-white/30 cursor-not-allowed'
            }`}
          >
            {showSaving ? <Loader2 size={14} className="animate-spin" /> : <Users size={14} />}
            {showSaving
              ? t('votes_saving')
              : pickedCount < 5
                ? showNeedMore
                : t('votes_submit_show')}
          </button>
        </div>
      )}

      {/* ════════════ RESULTS ════════════ */}
      {section === 'results' && (
        <div className="space-y-6">
          {resultsLoading && (
            <div className="flex items-center gap-2 text-white/40 text-sm py-8 justify-center">
              <Loader2 size={16} className="animate-spin" />
              {t('votes_loading_results')}
            </div>
          )}

          {!resultsLoading && results && (
            <>
              {/* Counters */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-yellow-400/20 bg-yellow-400/5 p-4 text-center">
                  <div className="text-2xl font-black text-yellow-300">{results.total_mvp_votes}</div>
                  <div className="text-xs text-white/40 mt-1">{t('votes_mvp_votes_label')}</div>
                </div>
                <div className="rounded-2xl border border-cyan/20 bg-cyan/5 p-4 text-center">
                  <div className="text-2xl font-black text-cyan">{results.total_show_voters}</div>
                  <div className="text-xs text-white/40 mt-1">{t('votes_show_votes_label')}</div>
                </div>
              </div>

              {/* MVP results */}
              <div className="rounded-2xl border border-yellow-400/15 bg-yellow-400/5 p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-black text-yellow-300">
                  <Trophy size={14} /> {t('votes_mvp_top')}
                </div>
                {results.mvp.length === 0 ? (
                  <p className="text-white/30 text-sm text-center py-2">{t('votes_no_votes')}</p>
                ) : (
                  results.mvp.map((e, i) => <VoteBar key={e.player_id} entry={e} rank={i + 1} />)
                )}
              </div>

              {/* Showmatch results per slot */}
              <div className="space-y-4">
                <div className="text-sm font-black text-cyan">{t('votes_show_top')}</div>
                {SHOWMATCH_SLOTS.map((slot) => {
                  const entries = results.showmatch[slot.key] ?? []
                  const Icon = slot.icon
                  return (
                    <div key={slot.key} className={`rounded-2xl border ${slot.border} ${slot.bg} p-4 space-y-3`}>
                      <div className={`flex items-center gap-2 text-xs font-black ${slot.color}`}>
                        <Icon size={13} /> {slot.label}
                      </div>
                      {entries.length === 0 ? (
                        <p className="text-white/30 text-sm">{t('votes_no_votes')}</p>
                      ) : (
                        entries.slice(0, 5).map((e, i) => <VoteBar key={e.player_id} entry={e} rank={i + 1} />)
                      )}
                    </div>
                  )
                })}
              </div>

              <button
                onClick={loadResults}
                className="w-full py-2 rounded-2xl border border-white/10 bg-white/5 text-white/50 text-xs font-bold hover:bg-white/10 transition-all"
              >
                {t('votes_refresh')}
              </button>
            </>
          )}
        </div>
      )}
    </motion.div>
  )
}
