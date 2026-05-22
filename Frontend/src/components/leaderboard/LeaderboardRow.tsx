import type { FantasyEntry } from '../../types/leaderboard'

interface Props {
  entry: FantasyEntry
}

export default function LeaderboardRow({
  entry,
}: Props) {
  return (
    <div className="
      grid
      grid-cols-[60px_1fr_120px]
      items-center
      gap-4

      rounded-2xl
      border border-white/5
      bg-white/5

      px-4 py-3

      hover:bg-white/10
      transition-all
    ">
      {/* RANK */}
      <div className="
        text-xl
        font-black
        text-cyan
      ">
        #{entry.rank}
      </div>

      {/* USER */}
      <div>
        <div className="
          font-bold
        ">
          {entry.username}
        </div>

        <div className="
          text-xs
          text-white/40
        ">
          Day {entry.day}
        </div>
      </div>

      {/* POINTS */}
      <div className="
        text-right
      ">
        <div className="
          text-2xl
          font-black
          text-orange
        ">
          {entry.totalPoints}
        </div>

        <div className="
          text-xs
          text-white/40
        ">
          fantasy pts
        </div>
      </div>
    </div>
  )
}