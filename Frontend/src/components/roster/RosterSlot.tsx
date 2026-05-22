import { Crown, Trash2 } from 'lucide-react'

import type { Player } from '../../types/player'

interface Props {
  role: string

  player?: Player

  isCaptain?: boolean

  onRemove?: () => void
}

export default function RosterSlot({
  role,
  player,
  isCaptain,
  onRemove,
}: Props) {
  if (!player) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 p-4 h-[110px] flex items-center justify-center text-white/40">
        Empty {role} Slot
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-cyan/10 bg-white/5 p-4 h-[110px] flex items-center justify-between hover:border-cyan/30 transition-all">
      
      {/* LEFT */}
      <div className="flex items-center gap-4">
        
        <img
          src={player.avatar}
          className="w-14 h-14 rounded-2xl border border-cyan/20"
        />

        <div>
          <div className="flex items-center gap-2">
            
            <div className="font-bold">
              {player.nickname}
            </div>

            {isCaptain && (
              <Crown
                size={16}
                className="text-yellow-400"
              />
            )}
          </div>

          <div className="text-sm text-white/50">
            {player.team}
          </div>

          <div className="mt-1 text-xs text-cyan">
            {player.mmr} MMR
          </div>
        </div>
      </div>

      {/* RIGHT */}
      <button
        onClick={onRemove}
        className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 hover:bg-red-500/20 transition-all"
      >
        <Trash2 size={18} />
      </button>
    </div>
  )
}