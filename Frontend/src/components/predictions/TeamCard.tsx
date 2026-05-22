import { Check } from 'lucide-react'
import type { Team } from '../../types/prediction'

interface Props {
  team: Team
  selected?: boolean
  badge?: string | number | null
  onClick?: () => void
}

export default function TeamCard({ team, selected, badge, onClick }: Props) {
  return (
    <button
      onClick={onClick}
      className={`
        w-full flex items-center gap-3
        rounded-2xl border px-3 py-2
        transition-all duration-200
        ${
          selected
            ? 'border-cyan/40 bg-cyan/10 shadow-[0_0_12px_rgba(0,229,255,0.08)]'
            : 'border-white/5 bg-white/5 hover:bg-white/10 hover:border-white/10'
        }
      `}
    >
      <img
        src={team.logo}
        alt={team.name}
        className="w-9 h-9 rounded-xl object-cover bg-white/10"
      />

      <span className="flex-1 text-left font-bold text-sm truncate">
        {team.name}
      </span>

      {badge != null && (
        <span className="text-xs font-semibold px-2 py-0.5 rounded-lg bg-orange/10 text-orange">
          #{badge}
        </span>
      )}

      {selected && !badge && (
        <Check size={14} className="text-cyan flex-shrink-0" />
      )}
    </button>
  )
}