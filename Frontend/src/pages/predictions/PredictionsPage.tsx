import { motion } from 'framer-motion'
import { RotateCcw, Target } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'

import GroupStage from '../../components/predictions/GroupStage'
import PlayoffBracket from '../../components/predictions/PlayoffBracket'
import { usePredictionsStore } from '../../store/predictionsStore'
import { selectGroupPlacements, selectBracketPicks } from '../../store/predictionsStore'

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max === 0 ? 0 : Math.round((value / max) * 100)
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full rounded-full bg-cyan transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs font-semibold text-white/40 tabular-nums w-8 text-right">
        {pct}%
      </span>
    </div>
  )
}

export default function PredictionsPage() {
  const { groupPlacements, bracketPicks, resetPredictions } =
    usePredictionsStore(
      useShallow((s) => ({
        groupPlacements: selectGroupPlacements(s),
        bracketPicks: selectBracketPicks(s),
        resetPredictions: s.resetPredictions,
      }))
    )

  // Progress: 16 teams × 4 places + bracket matches
  const totalGroupPicks = Object.values(groupPlacements).filter(
    (v) => v > 0
  ).length
  const totalBracketPicks = Object.keys(bracketPicks).length
  const maxGroupPicks = 8  // 4 groups × 2 qualifiers each
  const maxBracketPicks = 7            // 4 QF + 2 SF + 1 GF

  const handleReset = () => {
    if (window.confirm('Сбросить все предсказания?')) resetPredictions()
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="p-4 md:p-6 space-y-6 max-w-[1400px] mx-auto"
    >
      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black">
            Tournament Predictions
          </h1>
          <p className="mt-2 text-white/40 text-sm">
            Predict group standings and playoff results. Picks are saved
            automatically.
          </p>
        </div>

        <button
          onClick={handleReset}
          className="
            self-start flex items-center gap-2
            px-4 py-2.5 rounded-2xl
            border border-red-500/20 bg-red-500/10
            text-red-400 text-sm font-semibold
            hover:bg-red-500/20 transition-all
          "
        >
          <RotateCcw size={14} />
          Reset all
        </button>
      </div>

      {/* ── PROGRESS CARDS ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 space-y-2">
          <div className="flex items-center gap-2">
            <Target size={14} className="text-cyan" />
            <span className="text-sm font-semibold">Group stage</span>
            <span className="ml-auto text-xs text-white/40 tabular-nums">
              {totalGroupPicks}/{maxGroupPicks}
            </span>
          </div>
          <ProgressBar value={totalGroupPicks} max={maxGroupPicks} />
        </div>

        <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 space-y-2">
          <div className="flex items-center gap-2">
            <Target size={14} className="text-orange" />
            <span className="text-sm font-semibold">Playoff bracket</span>
            <span className="ml-auto text-xs text-white/40 tabular-nums">
              {totalBracketPicks}/{maxBracketPicks}
            </span>
          </div>
          <ProgressBar value={totalBracketPicks} max={maxBracketPicks} />
        </div>
      </div>

      {/* ── GROUP STAGE ── */}
      <section>
        <h2 className="text-xl font-black mb-4">Group Stage</h2>
        <GroupStage />
      </section>

      {/* ── PLAYOFF BRACKET ── */}
      <section>
        <PlayoffBracket />
      </section>
    </motion.div>
  )
}