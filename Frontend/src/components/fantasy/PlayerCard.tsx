import React, { memo, useCallback, useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Check, Star, Swords, Target, Shield, Sparkles, Lock } from 'lucide-react'
import { getCountryCode } from '../../utils/getCountryCode'
import type { Player } from '../../types/player'
import { useFantasyStore } from '../../store/fantasyStore'
import { selectRoster } from '../../store/fantasyStore'
import { useConfigStore } from '../../store/configStore'

// ── Sakuretti soda stream ────────────────────────────────────────────
interface SodaDrop {
  id: number
  x: number   // spawn X (fixed)
  y: number   // spawn Y (above card)
  dx: number  // horizontal drift
  dy: number  // fall distance
  size: number
  dur: number // animation duration per drop
}

interface Props {
  player: Player
  /** When true, the card shows a lock overlay and add is disabled. */
  locked?: boolean
}

export default memo(function PlayerCard({ player, locked = false }: Props) {
  const addPlayer = useFantasyStore((s) => s.addPlayer)
  const exists = useFantasyStore(
    useCallback((s) => selectRoster(s).some((p) => p.id === player.id), [player.id])
  )

  // Track roster transitions to drive the flash animation.
  // false→true  = player added   → green bounce
  // true→false  = player removed → brief shrink
  const [flash, setFlash] = useState<'add' | 'remove' | null>(null)
  const prevExistsRef = useRef(exists)
  useEffect(() => {
    if (prevExistsRef.current === exists) return
    setFlash(exists ? 'add' : 'remove')
    const t = setTimeout(() => setFlash(null), 450)
    prevExistsRef.current = exists
    return () => clearTimeout(t)
  }, [exists])

  const [imgFailed, setImgFailed] = useState(false)

  // ── Soda stream easter egg: configurable via admin panel ────────────
  const sodaPlayer  = useConfigStore((s) => s.sodaPlayer)
  const isSakuretti = !!sodaPlayer && player.nickname.toLowerCase() === sodaPlayer.toLowerCase()
  const [drops, setDrops]       = useState<SodaDrop[]>([])
  const dropCounter             = useRef(0)
  const cardRef                 = useRef<HTMLDivElement>(null)
  const streamIntervalRef       = useRef<ReturnType<typeof setInterval> | null>(null)
  const streamTimeoutRef        = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Cleanup on unmount
  useEffect(() => () => {
    if (streamIntervalRef.current) clearInterval(streamIntervalRef.current)
    if (streamTimeoutRef.current)  clearTimeout(streamTimeoutRef.current)
  }, [])

  const startSodaStream = useCallback(() => {
    // Don't start a second stream while one is running
    if (streamIntervalRef.current) return

    const TICK_MS    = 70   // spawn every 70ms
    const PER_TICK   = 3    // drops per tick
    const STREAM_MS  = 5000 // total duration

    streamIntervalRef.current = setInterval(() => {
      const card = cardRef.current
      if (!card) return
      const rect = card.getBoundingClientRect()

      // Stream centre ± narrow spread (like a bottle mouth)
      const cx = rect.left + rect.width / 2
      const spawnY = rect.top - 12   // just above the card

      const batch: SodaDrop[] = Array.from({ length: PER_TICK }, () => ({
        id:   dropCounter.current++,
        x:    cx + (Math.random() - 0.5) * rect.width * 0.35,
        y:    spawnY,
        dx:   (Math.random() - 0.5) * 18,          // slight horizontal wobble
        dy:   rect.height * 0.9 + Math.random() * 40, // fall through card height
        size: 4 + Math.random() * 9,
        dur:  0.55 + Math.random() * 0.25,
      }))

      setDrops(prev => [...prev, ...batch])
    }, TICK_MS)

    streamTimeoutRef.current = setTimeout(() => {
      if (streamIntervalRef.current) {
        clearInterval(streamIntervalRef.current)
        streamIntervalRef.current = null
      }
    }, STREAM_MS)
  }, [])

  const removeDrop = useCallback((id: number) => {
    setDrops(prev => prev.filter(d => d.id !== id))
  }, [])

  const roleColor: Record<string, string> = {
    Carry:   'text-orange bg-orange/10',
    Mid:     'text-purple-400 bg-purple-400/10',
    Offlane: 'text-red-400 bg-red-400/10',
    Support: 'text-cyan bg-cyan/10',
  }

  const ROLE_ICON: Record<string, React.ReactNode> = {
    Carry:   <Swords   size={7} className="flex-shrink-0" />,
    Mid:     <Target   size={7} className="flex-shrink-0" />,
    Offlane: <Shield   size={7} className="flex-shrink-0" />,
    Support: <Sparkles size={7} className="flex-shrink-0" />,
  }

  const AVATAR_GRADIENTS = [
    'from-cyan to-blue-500',
    'from-orange to-amber-400',
    'from-purple-500 to-pink-400',
    'from-green-400 to-teal-500',
    'from-red-400 to-orange-400',
    'from-indigo-500 to-purple-400',
  ]
  const avatarGradient =
    AVATAR_GRADIENTS[
      player.nickname.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) %
        AVATAR_GRADIENTS.length
    ]

  return (
    <>
    <motion.div
      ref={cardRef}
      whileHover={exists ? {} : { y: -2, scale: 1.01 }}
      animate={
        flash === 'add'    ? { scale: [1, 1.06, 1] } :
        flash === 'remove' ? { scale: [1, 0.95, 1] } :
        { scale: 1 }
      }
      transition={{ duration: 0.38, ease: [0.34, 1.56, 0.64, 1] }}
      className={`panel-highlight relative overflow-hidden rounded-2xl border transition-all ${
        locked
          ? 'border-white/5 bg-black/30 backdrop-blur-xl opacity-60 cursor-not-allowed'
          : exists
            ? 'border-green-500/40 bg-green-500/5'
            : 'border-white/5 bg-black/30 backdrop-blur-xl hover:border-cyan/20 hover:shadow-[0_0_22px_rgba(0,229,255,0.1)]'
      }`}
    >
      {/* Lock overlay */}
      {locked && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/20 backdrop-blur-[1px] rounded-2xl">
          <Lock size={18} className="text-white/30" />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-br from-cyan/5 to-orange/5 opacity-0 hover:opacity-100 transition-all" />

      <div className="relative p-3">
        <div className="flex items-center gap-3">
          {/* Avatar */}
          {imgFailed ? (
            <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${avatarGradient} flex items-center justify-center font-black text-white text-xl flex-shrink-0 border border-white/10`}>
              {player.nickname[0]?.toUpperCase()}
            </div>
          ) : (
            <img
              src={player.avatar}
              alt={player.nickname}
              className="w-14 h-14 rounded-xl object-cover border border-white/10"
              onError={() => setImgFailed(true)}
            />
          )}

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-black truncate text-sm">{player.nickname}</h3>
              <img
                src={`https://flagcdn.com/w40/${getCountryCode(player.country)}.png`}
                alt={player.country}
                className="w-5 h-4 rounded-sm border border-white/10 object-cover flex-shrink-0"
              />
            </div>

            <div className="mt-1 flex flex-wrap gap-1">
              <span className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold flex items-center gap-0.5 ${roleColor[player.role] ?? 'text-white/60 bg-white/5'}`}>
                {ROLE_ICON[player.role]}
                {player.role}
              </span>
              {player.team && (
                <span className="rounded-lg bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white/60 truncate max-w-[90px]">
                  {player.team}
                </span>
              )}
              <span className="rounded-lg bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white/50">
                {player.mmr}
              </span>
              {player.fantasyPoints > 0 && (
                <span className="rounded-lg bg-yellow-400/10 px-2 py-0.5 text-[10px] font-semibold text-yellow-300 flex items-center gap-0.5">
                  <Star size={8} />
                  {player.fantasyPoints.toFixed(1)}
                </span>
              )}
            </div>

            {/* Stats row if available */}
            {player.stats && (
              <div className="mt-1 flex gap-2 text-[10px] text-white/40">
                <span>{player.stats.kills}K</span>
                <span>{player.stats.deaths}D</span>
                <span>{player.stats.assists}A</span>
                <span>{player.stats.gpm} GPM</span>
              </div>
            )}
          </div>

          {/* Add button */}
          <button
            disabled={exists || locked}
            onClick={() => {
              if (locked || exists) return
              addPlayer(player)
              if (isSakuretti) startSodaStream()
            }}
            aria-label={locked ? 'Roster locked' : exists ? 'Already in roster' : `Add ${player.nickname}`}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all flex-shrink-0 ${
              locked
                ? 'bg-white/5 text-white/20 cursor-not-allowed'
                : exists
                  ? 'bg-green-500/20 text-green-300 cursor-default'
                  : 'bg-cyan/10 text-cyan hover:bg-cyan/20 active:scale-95'
            }`}
          >
            {locked ? <Lock size={14} /> : exists ? <Check size={16} /> : <Plus size={18} />}
          </button>
        </div>
      </div>
    </motion.div>

    {/* Sakuretti soda-stream portal — escapes overflow:hidden */}
    {isSakuretti && drops.length > 0 && createPortal(
      <AnimatePresence>
        {drops.map(drop => (
          <motion.span
            key={drop.id}
            style={{
              position: 'fixed',
              left: drop.x - drop.size / 2,
              top:  drop.y,
              width:  drop.size,
              height: drop.size * 2.2,          // tall teardrop — stream orientation
              borderRadius: '50% 50% 45% 45% / 40% 40% 60% 60%',
              background: 'radial-gradient(ellipse at 40% 25%, #FFFDE7, #FFD600 55%, #FF9800)',
              boxShadow: '0 0 5px rgba(255,214,0,0.9), 0 2px 12px rgba(255,193,7,0.45)',
              pointerEvents: 'none',
              zIndex: 99999,
            }}
            initial={{ opacity: 0.9, x: 0, y: 0, scaleX: 1, scaleY: 1 }}
            animate={{
              opacity: [0.9, 1, 0.8, 0],
              x: drop.dx,
              y: drop.dy,                       // fall straight down
              scaleX: [1, 0.85, 0.6],           // slightly squash as it falls
              scaleY: [1, 1.1,  0.7],
            }}
            transition={{
              duration: drop.dur,
              ease: [0.4, 0, 0.6, 1],           // accelerating gravity curve
            }}
            onAnimationComplete={() => removeDrop(drop.id)}
          />
        ))}
      </AnimatePresence>,
      document.body
    )}
    </>
  )
})