/**
 * VotesPage — Nominations & Votes (admin-only, coming soon)
 *
 * Sections:
 *  1. MVP голосование  — выбрать одного игрока из всех участников
 *  2. Шоу-матч        — номинировать по 1 игроку на каждую из 5 позиций
 *                       (Carry / Mid / Offlane / Safelane Support / Offlane Support)
 *                       У каждого пользователя 5 голосов
 *
 * Доступ: только для admin. Статус: в разработке.
 */

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Star, Users, Wrench, Trophy, Crown, Shield, Swords, ChevronRight, Check } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { useUserStore } from '../../store/userStore'
import { fetchPlayers } from '../../api/playersApi'
import type { Player } from '../../types/player'

// ── 5 позиций для шоу-матча ───────────────────────────────────────
const SHOWMATCH_SLOTS = [
  { key: 'pos1', label: 'Позиция 1 (Carry)',    roleFilter: 'Carry',   icon: Swords, color: 'text-red-400',    border: 'border-red-400/20',    bg: 'bg-red-400/5'    },
  { key: 'pos2', label: 'Позиция 2 (Mid)',       roleFilter: 'Mid',     icon: Star,   color: 'text-cyan',       border: 'border-cyan/20',       bg: 'bg-cyan/5'       },
  { key: 'pos3', label: 'Позиция 3 (Offlane)',   roleFilter: 'Offlane', icon: Shield, color: 'text-orange',     border: 'border-orange/20',     bg: 'bg-orange/5'     },
  { key: 'pos4', label: 'Позиция 4 (Support)',   roleFilter: 'Support', icon: Users,  color: 'text-green-400',  border: 'border-green-400/20',  bg: 'bg-green-400/5'  },
  { key: 'pos5', label: 'Позиция 5 (Hard Sup)',  roleFilter: 'Support', icon: Crown,  color: 'text-purple-400', border: 'border-purple-400/20', bg: 'bg-purple-400/5' },
] as const

type SlotKey = typeof SHOWMATCH_SLOTS[number]['key']

// ── Role colour map (matches FantasyPage PlayerCard) ─────────────
const ROLE_COLOR: Record<string, string> = {
  Carry:   'text-orange bg-orange/10',
  Mid:     'text-purple-400 bg-purple-400/10',
  Offlane: 'text-red-400 bg-red-400/10',
  Support: 'text-cyan bg-cyan/10',
}

// ── Player chip (same proportions as Fantasy PlayerCard) ──────────
function PlayerChip({
  player,
  selected,
  dimmed,
  onClick,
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
      {/* hover gradient overlay — mirrors Fantasy PlayerCard */}
      {!dimmed && !selected && (
        <div className="absolute inset-0 bg-gradient-to-br from-cyan/5 to-orange/5 opacity-0 hover:opacity-100 transition-all pointer-events-none" />
      )}

      <div className="relative p-3">
        <div className="flex items-center gap-3">
          {/* Avatar */}
          <img
            src={player.avatar}
            alt={player.nickname}
            className="w-14 h-14 rounded-xl object-cover border border-white/10 flex-shrink-0"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
          />

          {/* Info */}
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

          {/* Selected indicator */}
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 transition-all ${
            selected
              ? 'bg-cyan/20 text-cyan'
              : 'bg-white/5 text-white/20'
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
  slot,
  pickedPlayer,
  active,
  onActivate,
  onClear,
}: {
  slot: typeof SHOWMATCH_SLOTS[number]
  pickedPlayer: Player | null
  active: boolean
  onActivate: () => void
  onClear: () => void
}) {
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
            {active ? 'Выбери игрока ниже ↓' : 'Не выбран — нажми чтобы выбрать'}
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

// ── Main page ─────────────────────────────────────────────────────
export default function VotesPage() {
  const isAdmin = useUserStore((s) => s.isAdmin())

  const [players,    setPlayers]    = useState<Player[]>([])
  const [loading,    setLoading]    = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)

  // MVP: single player id
  const [mvpId, setMvpId] = useState<number | null>(null)

  // Showmatch: slot key → player id
  const [showPicks,  setShowPicks]  = useState<Partial<Record<SlotKey, number>>>({})
  const [activeSlot, setActiveSlot] = useState<SlotKey | null>(null)

  // Current section tab
  const [section, setSection] = useState<'mvp' | 'show'>('mvp')

  useEffect(() => {
    fetchPlayers(1)
      .then(setPlayers)
      .catch((e: Error) => setFetchError(e.message))
      .finally(() => setLoading(false))
  }, [])

  if (!isAdmin) return <Navigate to="/" replace />

  const pickedCount = Object.keys(showPicks).length
  const mvpPlayer   = players.find((p) => p.id === mvpId) ?? null

  const handleShowPick = (player: Player) => {
    if (!activeSlot) return
    setShowPicks((prev) => ({ ...prev, [activeSlot]: player.id }))
    // Auto-advance to next unfilled slot
    const next = SHOWMATCH_SLOTS.find((s) => s.key !== activeSlot && showPicks[s.key] === undefined)
    setActiveSlot(next?.key ?? null)
  }

  const clearShowPick = (key: SlotKey) => {
    setShowPicks((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  // Filtered players for active slot's role
  const filtered = activeSlot
    ? players.filter((p) => p.role === SHOWMATCH_SLOTS.find((s) => s.key === activeSlot)?.roleFilter)
    : players

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 md:p-6 max-w-5xl mx-auto space-y-6"
    >
      {/* ── "В разработке" banner ── */}
      <div className="flex items-center gap-3 rounded-2xl border border-orange/20 bg-orange/5 px-5 py-3">
        <Wrench size={18} className="text-orange flex-shrink-0" />
        <div>
          <div className="font-black text-orange text-sm">В разработке</div>
          <div className="text-xs text-white/40 mt-0.5">
            Раздел доступен только администраторам. Голосование откроется после запуска турнира.
          </div>
        </div>
      </div>

      {/* ── Header ── */}
      <div>
        <h1 className="text-3xl md:text-4xl font-black">Номинации</h1>
        <p className="mt-1 text-white/40 text-sm">
          MVP турнира и отбор участников для шоу-матча
        </p>
      </div>

      {/* ── Section tabs ── */}
      <div className="flex gap-2">
        <button
          onClick={() => setSection('mvp')}
          className={`flex items-center gap-2 px-4 py-2 rounded-2xl border text-sm font-bold transition-all ${
            section === 'mvp'
              ? 'border-yellow-400/30 bg-yellow-400/10 text-yellow-300'
              : 'border-white/10 bg-white/5 text-white/50 hover:text-white hover:bg-white/10'
          }`}
        >
          <Trophy size={14} /> MVP
        </button>
        <button
          onClick={() => setSection('show')}
          className={`flex items-center gap-2 px-4 py-2 rounded-2xl border text-sm font-bold transition-all ${
            section === 'show'
              ? 'border-cyan/30 bg-cyan/10 text-cyan'
              : 'border-white/10 bg-white/5 text-white/50 hover:text-white hover:bg-white/10'
          }`}
        >
          <Users size={14} /> Шоу-матч
          {pickedCount > 0 && (
            <span className="text-[10px] font-black bg-cyan/20 text-cyan px-1.5 py-0.5 rounded-lg">
              {pickedCount}/5
            </span>
          )}
        </button>
      </div>

      {/* ── Loading / error ── */}
      {loading && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-14 rounded-2xl bg-white/[0.03] animate-pulse" />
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
          {/* Current pick */}
          {mvpPlayer ? (
            <div className="flex items-center gap-4 rounded-3xl border border-yellow-400/25 bg-yellow-400/5 p-5">
              <Trophy size={28} className="text-yellow-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-black text-yellow-400/60 uppercase tracking-widest mb-1">
                  Ваш выбор MVP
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
              Выбери игрока — нажми на карточку ниже
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {players.map((p) => (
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
            disabled
            className="w-full py-3 rounded-2xl border border-white/10 bg-white/5 text-white/30 text-sm font-bold cursor-not-allowed flex items-center justify-center gap-2"
          >
            <Wrench size={14} />
            Голосование откроется вместе с турниром
          </button>
        </div>
      )}

      {/* ════════════ SHOWMATCH ════════════ */}
      {!loading && !fetchError && section === 'show' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-cyan/15 bg-cyan/5 px-4 py-3 text-sm text-white/60">
            <span className="font-bold text-cyan">5 голосов:</span>{' '}
            выбери по 1 игроку на каждую позицию. Нажми на слот, чтобы выбрать игрока.
          </div>

          {/* Slot cards */}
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

          {/* Player picker for active slot */}
          {activeSlot && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-white/60">
                <ChevronRight size={14} className="text-cyan" />
                Выбери игрока:{' '}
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
            disabled
            className="w-full py-3 rounded-2xl border border-white/10 bg-white/5 text-white/30 text-sm font-bold cursor-not-allowed flex items-center justify-center gap-2"
          >
            <Wrench size={14} />
            Голосование откроется вместе с турниром
          </button>
        </div>
      )}
    </motion.div>
  )
}
