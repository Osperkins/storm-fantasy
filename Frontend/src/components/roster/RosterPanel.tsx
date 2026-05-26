import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useShallow } from 'zustand/react/shallow'
import { Crown, Trash2, Star, RotateCcw, Check, AlertTriangle, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  useFantasyStore,
  selectRoster,
  selectCaptainId,
  selectTotalMMR,
  selectTotalPoints,
} from '../../store/fantasyStore'
import { useUserStore } from '../../store/userStore'
import { submitRoster as apiSubmitRoster } from '../../services/fantasy/rosterApi'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import { TOURNAMENT } from '../../config/tournament'
import type { Player } from '../../types/player'

const ROLE_COLOR: Record<string, string> = {
  Carry:   'text-orange',
  Mid:     'text-purple-400',
  Offlane: 'text-red-400',
  Support: 'text-cyan',
}

const ROLE_SLOTS = [
  { role: 'Carry',   limit: 1 },
  { role: 'Mid',     limit: 1 },
  { role: 'Offlane', limit: 1 },
  { role: 'Support', limit: 2 },
]

function PlayerSlot({ player, isCaptain, onRemove, onCaptain }: {
  player: Player
  isCaptain: boolean
  onRemove: () => void
  onCaptain: () => void
}) {
  const pts        = player.fantasyPoints ?? 0
  const displayPts = isCaptain ? pts * 2 : pts

  return (
    <div className={`relative flex-1 min-w-0 rounded-2xl border transition-all ${
      isCaptain
        ? 'border-yellow-400/30 bg-yellow-400/5'
        : 'border-white/10 bg-white/[0.03] hover:border-white/20'
    }`}>
      {/* Action buttons */}
      <div className="absolute top-2 left-2 right-2 flex justify-between z-10">
        <button
          onClick={onCaptain}
          title="Назначить капитаном (×2)"
          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
            isCaptain
              ? 'bg-yellow-400/20 text-yellow-400'
              : 'bg-black/40 text-white/30 hover:text-yellow-400 hover:bg-black/60'
          }`}
        >
          <Crown size={13} />
        </button>
        <button
          onClick={onRemove}
          title="Убрать"
          className="w-7 h-7 rounded-lg bg-black/40 text-white/30 hover:text-red-400 hover:bg-black/60 flex items-center justify-center transition-all"
        >
          <Trash2 size={13} />
        </button>
      </div>

      {/* Avatar */}
      <div className="pt-10 px-3 pb-3 flex flex-col items-center gap-1.5">
        <img
          src={player.avatar}
          alt={player.nickname}
          className="w-16 h-16 rounded-xl object-cover border border-white/10"
        />

        <div className="text-center w-full">
          <div className={`font-bold text-sm truncate ${isCaptain ? 'text-yellow-300' : ''}`}>
            {player.nickname}
          </div>
          <div className={`text-xs font-semibold ${ROLE_COLOR[player.role] ?? 'text-white/40'}`}>
            {player.role}
          </div>
          <div className="text-xs text-white/40 mt-0.5">
            {player.mmr.toLocaleString()} MMR
          </div>
          <div className={`flex items-center justify-center gap-0.5 mt-1 text-xs font-bold ${
            displayPts > 0 ? 'text-yellow-300' : 'text-white/20'
          }`}>
            <Star size={10} />
            {displayPts > 0 ? (
              <>
                {displayPts.toFixed(1)}
                {isCaptain && pts > 0 && (
                  <span className="text-yellow-300/50 text-[9px] ml-0.5">×2</span>
                )}
              </>
            ) : '—'}
          </div>
        </div>
      </div>
    </div>
  )
}

const ROLE_ACTIVE_BG: Record<string, string> = {
  Carry:   'border-orange/50 bg-orange/10',
  Mid:     'border-purple-400/50 bg-purple-400/10',
  Offlane: 'border-red-400/50 bg-red-400/10',
  Support: 'border-cyan/50 bg-cyan/10',
}

function EmptyPlayerSlot({
  role, isActive, onClick,
}: {
  role: string
  isActive: boolean
  onClick: () => void
}) {
  const activeCls = isActive
    ? (ROLE_ACTIVE_BG[role] ?? 'border-white/30 bg-white/10')
    : 'border-white/10 bg-white/[0.01] hover:border-white/20'

  return (
    <button
      onClick={onClick}
      title={`Показать только ${role}`}
      className={`flex-1 min-w-0 rounded-2xl border border-dashed flex flex-col items-center justify-center gap-1.5 py-8 transition-all cursor-pointer ${activeCls} ${!isActive ? 'shimmer-empty' : ''}`}
    >
      <div className={`text-2xl ${isActive ? ROLE_COLOR[role] ?? 'text-white/40' : 'text-white/10'}`}>+</div>
      <div className={`text-xs font-semibold ${isActive ? (ROLE_COLOR[role] ?? 'text-white/40') : 'text-white/20'}`}>
        {role}
      </div>
      {isActive && (
        <div className="text-[10px] text-white/30 mt-0.5">фильтр активен</div>
      )}
    </button>
  )
}

interface RosterPanelProps {
  /** Роль, по которой сейчас активен фильтр игроков (из FantasyPage) */
  activeFilterRole?: string | null
  /** Вызывается при клике на пустой слот — передаёт роль слота */
  onSlotClick?: (role: string) => void
}

export default function RosterPanel({ activeFilterRole, onSlotClick }: RosterPanelProps) {
  const { roster, captainId, totalMMR, totalPoints, currentDay, removePlayer, setCaptain, clearRoster } =
    useFantasyStore(
      useShallow((s) => ({
        roster:       selectRoster(s),
        captainId:    selectCaptainId(s),
        totalMMR:     selectTotalMMR(s),
        totalPoints:  selectTotalPoints(s),
        currentDay:   s.currentDay,
        removePlayer: s.removePlayer,
        setCaptain:   s.setCaptain,
        clearRoster:  s.clearRoster,
      }))
    )
  const user = useUserStore((s) => s.user)

  const mmrPct = Math.min((totalMMR / TOURNAMENT.mmrCap) * 100, 100)
  const full   = roster.length === TOURNAMENT.rosterSize

  // Auto-save state for UI feedback
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  // Reset save banner when the user switches days — otherwise "Saved ✓" from
  // Day 1 stays visible after switching to Day 2.
  useEffect(() => {
    setSaveStatus('idle')
  }, [currentDay])

  // Auto-save: submit to backend whenever the roster is complete + captain is set.
  // We track a hash of (day + player ids + captain) so we only send once per change.
  const lastSavedRef = useRef('')
  useEffect(() => {
    if (!full || !captainId || !user) return

    const hash = `${currentDay}:${[...roster.map(p => p.id)].sort().join(',')}:${captainId}`
    if (hash === lastSavedRef.current) return

    setSaveStatus('saving')
    apiSubmitRoster({
      day:        currentDay,
      player_ids: roster.map(p => p.id),
      captain_id: captainId,
      total_pts:  totalPoints,
    })
      .then(() => {
        lastSavedRef.current = hash
        setSaveStatus('saved')
        // Save the full snapshot (with player nicknames) so the admin panel
        // can show roster details even though the backend only stores IDs.
        useLeaderboardStore.getState().saveDaySnapshot(user.login, currentDay, {
          playerNicknames: roster.map(p => p.nickname),
          captainNickname: roster.find(p => p.id === captainId)?.nickname ?? null,
          totalPoints,
        })
      })
      .catch((err) => {
        setSaveStatus('error')
        const msg = err instanceof Error ? err.message : 'Ошибка сохранения'
        toast.error(`Состав не сохранён: ${msg}`)
        console.warn('[RosterPanel] auto-save failed:', err)
      })
  }, [full, captainId, roster, currentDay, user, totalPoints])

  // Build ordered slots: Carry, Mid, Offlane, Support, Support
  const slots: { role: string; player: Player | null }[] = []
  const used = new Set<number>()
  for (const { role, limit } of ROLE_SLOTS) {
    const matching = roster.filter((p) => p.role === role && !used.has(p.id))
    for (let i = 0; i < limit; i++) {
      const p = matching[i] ?? null
      if (p) used.add(p.id)
      slots.push({ role, player: p })
    }
  }

  return (
    <div className="panel-highlight relative rounded-3xl border border-white/5 bg-black/20 backdrop-blur-xl p-5 space-y-4">

      {/* ── Header ── */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-black">Твой ростер</h2>
          <p className="text-sm text-white/40 mt-0.5">{roster.length}/{TOURNAMENT.rosterSize} игроков</p>
        </div>
        {roster.length > 0 && (
          <button
            onClick={clearRoster}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-500/20 bg-red-500/10 text-red-400 text-sm font-semibold hover:bg-red-500/20 transition-all"
          >
            <RotateCcw size={13} />
            Очистить
          </button>
        )}
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-cyan/10 bg-cyan/5 p-4">
          <div className="text-xs text-white/40 mb-1">Team MMR</div>
          <div className={`text-2xl font-black ${totalMMR > TOURNAMENT.mmrCap ? 'text-red-400' : 'text-cyan'}`}>
            {totalMMR.toLocaleString()}
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden">
            <motion.div
              className={`h-full rounded-full ${totalMMR > TOURNAMENT.mmrCap ? 'bg-red-400' : 'bg-cyan'}`}
              initial={{ width: 0 }}
              animate={{ width: `${mmrPct}%` }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
            />
          </div>
          <div className="text-[10px] text-white/30 mt-1">лимит: {TOURNAMENT.mmrCap.toLocaleString()}</div>
        </div>

        <div className="rounded-2xl border border-yellow-400/10 bg-yellow-400/5 p-4">
          <div className="text-xs text-white/40 mb-1">Fantasy Points</div>
          <div className="text-2xl font-black text-yellow-300">{totalPoints.toFixed(1)}</div>
          {captainId ? (
            <div className="flex items-center gap-1 mt-2 text-xs text-yellow-400/60">
              <Crown size={11} />
              Капитан ×2 активен
            </div>
          ) : full ? (
            <div className="text-xs text-orange/60 mt-2">Выбери капитана ↓</div>
          ) : null}
        </div>
      </div>

      {/* ── Save status banner ── */}
      {full && !captainId && (
        <div className="flex items-center gap-2 rounded-2xl border border-orange/20 bg-orange/5 px-4 py-2.5 text-sm text-orange font-semibold">
          <AlertTriangle size={14} />
          Назначь капитана — ростер не сохранён
        </div>
      )}
      {full && captainId && saveStatus === 'saving' && (
        <div className="flex items-center gap-2 rounded-2xl border border-cyan/20 bg-cyan/5 px-4 py-2.5 text-sm text-cyan font-semibold">
          <RefreshCw size={14} className="animate-spin" />
          Сохранение…
        </div>
      )}
      {full && captainId && saveStatus === 'saved' && (
        <div className="flex items-center gap-2 rounded-2xl border border-green-500/20 bg-green-500/10 px-4 py-2.5 text-sm text-green-400 font-semibold">
          <Check size={14} />
          Состав сохранён ✓
        </div>
      )}
      {full && captainId && saveStatus === 'error' && (
        <div className="flex items-center gap-2 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm text-red-400 font-semibold">
          <AlertTriangle size={14} />
          Ошибка сохранения — проверь подключение
        </div>
      )}
      {full && captainId && saveStatus === 'idle' && (
        <div className="flex items-center gap-2 rounded-2xl border border-green-500/20 bg-green-500/10 px-4 py-2.5 text-sm text-green-400 font-semibold">
          <Check size={14} />
          Состав сохранён ✓
        </div>
      )}

      {/* ── Role counters ── */}
      <div className="grid grid-cols-4 gap-2">
        {ROLE_SLOTS.map(({ role, limit }) => {
          const count = roster.filter((p) => p.role === role).length
          const isFull = count >= limit
          return (
            <div key={role} className={`rounded-2xl border p-3 transition-all ${
              isFull ? 'border-green-500/30 bg-green-500/10' : 'border-white/10 bg-white/5'
            }`}>
              <div className={`text-xs font-semibold ${isFull ? 'text-green-400' : ROLE_COLOR[role]}`}>
                {role}
              </div>
              <div className={`text-lg font-black mt-0.5 ${isFull ? 'text-green-400' : 'text-white'}`}>
                {count}/{limit}
              </div>
            </div>
          )
        })}
      </div>

      {/* ── Player slots ── */}
      <div className="flex gap-2">
        {slots.map(({ role, player }, idx) =>
          player ? (
            <PlayerSlot
              key={player.id}
              player={player}
              isCaptain={player.id === captainId}
              onRemove={() => removePlayer(player.id)}
              onCaptain={() => setCaptain(player.id)}
            />
          ) : (
            <EmptyPlayerSlot
              key={`empty-${role}-${idx}`}
              role={role}
              isActive={activeFilterRole === role}
              onClick={() => onSlotClick?.(role)}
            />
          )
        )}
      </div>
    </div>
  )
}
