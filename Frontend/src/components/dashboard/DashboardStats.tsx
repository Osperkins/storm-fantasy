import { Users, Trophy, Lock } from 'lucide-react'

interface Props {
  totalPlayers: number
}

export default function DashboardStats({ totalPlayers }: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4">

      {/* PLAYERS */}
      <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm text-white/40">Игроков в пуле</div>
            <div className="mt-2 text-4xl font-black">{totalPlayers}</div>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-cyan/10 flex items-center justify-center">
            <Users className="text-cyan" />
          </div>
        </div>
      </div>

      {/* PRIZE POOL — FIX: updated to $1,500+ */}
      <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm text-white/40">Призовой фонд</div>
            <div className="mt-2 text-3xl font-black text-orange">$1,500+</div>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-orange/10 flex items-center justify-center">
            <Trophy className="text-orange" />
          </div>
        </div>
      </div>

      {/* STATUS — FIX: registration closed */}
      <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm text-white/40">Статус</div>
            <div className="mt-2 text-2xl font-black text-red-400">
              Регистрация закрыта
            </div>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 flex items-center justify-center">
            <Lock className="text-red-400" />
          </div>
        </div>
      </div>

    </div>
  )
}