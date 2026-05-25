import { memo, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Plus, Check, Star } from 'lucide-react'
import { getCountryCode } from '../../utils/getCountryCode'
import type { Player } from '../../types/player'
import { useFantasyStore } from '../../store/fantasyStore'
import { selectRoster } from '../../store/fantasyStore'

interface Props {
  player: Player
}

export default memo(function PlayerCard({ player }: Props) {
  const addPlayer = useFantasyStore((s) => s.addPlayer)
  const exists = useFantasyStore(
    useCallback((s) => selectRoster(s).some((p) => p.id === player.id), [player.id])
  )

  const roleColor: Record<string, string> = {
    Carry: 'text-orange bg-orange/10',
    Mid: 'text-purple-400 bg-purple-400/10',
    Offlane: 'text-red-400 bg-red-400/10',
    Support: 'text-cyan bg-cyan/10',
  }

  return (
    <motion.div
      whileHover={{ y: -2, scale: 1.01 }}
      className="relative overflow-hidden rounded-2xl border border-white/5 bg-black/30 backdrop-blur-xl transition-all hover:border-cyan/20"
    >
      <div className="absolute inset-0 bg-gradient-to-br from-cyan/5 to-orange/5 opacity-0 hover:opacity-100 transition-all" />

      <div className="relative p-3">
        <div className="flex items-center gap-3">
          {/* Avatar */}
          <img
            src={player.avatar}
            alt={player.nickname}
            className="w-14 h-14 rounded-xl object-cover border border-white/10"
          />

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
              <span className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${roleColor[player.role] ?? 'text-white/60 bg-white/5'}`}>
                {player.role}
              </span>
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
            disabled={exists}
            onClick={() => addPlayer(player)}
            aria-label={exists ? 'Already in roster' : `Add ${player.nickname}`}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all flex-shrink-0 ${
              exists
                ? 'bg-green-500/20 text-green-300 cursor-default'
                : 'bg-cyan/10 text-cyan hover:bg-cyan/20 active:scale-95'
            }`}
          >
            {exists ? <Check size={16} /> : <Plus size={18} />}
          </button>
        </div>
      </div>
    </motion.div>
  )
})