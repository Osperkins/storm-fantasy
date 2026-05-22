import { useFantasyStore } from '../../store/fantasyStore'
import { selectRoster } from '../../store/fantasyStore'

const roles = [
  { role: 'Carry', limit: 1, color: 'text-orange border-orange/30 bg-orange/10' },
  { role: 'Mid', limit: 1, color: 'text-purple-400 border-purple-400/30 bg-purple-400/10' },
  { role: 'Offlane', limit: 1, color: 'text-red-400 border-red-400/30 bg-red-400/10' },
  { role: 'Support', limit: 2, color: 'text-cyan border-cyan/30 bg-cyan/10' },
]

export default function RoleSlots() {
  const roster = useFantasyStore(selectRoster)

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
      {roles.map(({ role, limit, color }) => {
        const count = roster.filter((p) => p.role === role).length
        const full = count >= limit

        return (
          <div
            key={role}
            className={`rounded-2xl border p-3 transition-all ${
              full ? 'border-green-500/30 bg-green-500/10' : 'border-white/10 bg-white/5'
            }`}
          >
            <div className={`text-xs font-semibold ${full ? 'text-green-400' : 'text-white/40'}`}>
              {role}
            </div>
            <div className={`mt-1 text-lg font-black ${full ? 'text-green-400' : color.split(' ')[0]}`}>
              {count}/{limit}
            </div>
          </div>
        )
      })}
    </div>
  )
}