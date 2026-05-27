import React, { memo, useCallback, useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Check, Star, Swords, Target, Shield, Sparkles, Lock } from 'lucide-react'
import { getCountryCode } from '../../utils/getCountryCode'
import type { Player } from '../../types/player'
import { useFantasyStore } from '../../store/fantasyStore'
import { selectRoster } from '../../store/fantasyStore'

// ── Sakuretti soda splash ────────────────────────────────────────────
interface SodaDrop {
  id: number
  x: number
  y: number
  dx: number
  dy: number
  size: number
  delay: number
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

  // ── Sakuretti easter egg: yellow soda splash ──────────────────────
  const isSakuretti = player.nickname.toLowerCase() === 'sakuretti'
  const [drops, setDrops] = useState<SodaDrop[]>([])
  const dropCounter = useRef(0)

  const spawnSodaSplash = useCallback((e: React.MouseEvent) => {
    const cx = e.clientX
    const cy = e.clientY
    const COUNT = 22
    const newDrops: SodaDrop[] = Array.from({ length: COUNT }, (_, i) => {
      const angle = (i / COUNT) * Math.PI * 2 + (Math.random() * 0.5 - 0.25)
      const speed = 70 + Math.random() * 160
      return {
        id: dropCounter.current++,
        x: cx,
        y: cy,
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed - 40, // slight upward bias like real splash
        size: 5 + Math.random() * 10,
        delay: Math.random() * 0.06,
      }
    })
    setDrops(prev => [...prev, ...newDrops])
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
            onClick={(e) => {
              if (locked || exists) return
              addPlayer(player)
              if (isSakuretti) spawnSodaSplash(e)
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

    {/* Sakuretti soda-splash portal — escapes overflow:hidden */}
    {isSakuretti && drops.length > 0 && createPortal(
      <AnimatePresence>
        {drops.map(drop => (
          <motion.span
            key={drop.id}
            style={{
              position: 'fixed',
              left: drop.x - drop.size / 2,
              top: drop.y - drop.size * 0.7,
              width: drop.size,
              height: drop.size * 1.45,
              borderRadius: '50% 50% 48% 52% / 62% 62% 38% 38%',
              background: 'radial-gradient(circle at 35% 28%, #FFFDE7, #FFD600, #FF8F00)',
              boxShadow: '0 0 6px rgba(255,214,0,0.95), 0 0 18px rgba(255,193,7,0.5)',
              pointerEvents: 'none',
              zIndex: 99999,
            }}
            initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            animate={{
              opacity: [1, 1, 0.6, 0],
              x: drop.dx,
              y: drop.dy + 55,   // gravity arc
              scale: [1, 1.25, 0.55],
            }}
            transition={{
              duration: 0.82,
              ease: [0.25, 0.46, 0.45, 0.94],
              delay: drop.delay,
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