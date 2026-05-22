import { CheckCircle2, XCircle, Trophy, Users, Swords, Flame } from 'lucide-react'
import { usePredictionsStore } from '../../store/predictionsStore'
import { useUserStore } from '../../store/userStore'
import { PREDICTION_SCORES } from '../../services/predictions/predictionScoring'

export default function PredictionScorePanel() {
  const user          = useUserStore((s) => s.user)
  const getScore      = usePredictionsStore((s) => s.getScore)
  const actualResults = usePredictionsStore((s) => s.actualResults)

  const hasResults =
    Object.keys(actualResults.actualGroupPlacements).length > 0 ||
    Object.keys(actualResults.actualBracketResults).length > 0

  if (!user) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-white/30">
        Войдите, чтобы увидеть свои очки за предсказания
      </div>
    )
  }

  if (!hasResults) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-orange/20 bg-orange/5 px-5 py-4 text-sm text-orange/80 text-center">
          Администратор ещё не внёс финальные результаты — очки появятся после окончания турнира
        </div>
        <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-white/30">
          Полный рейтинг предсказаний будет доступен после внесения результатов
        </div>
      </div>
    )
  }

  const score = getScore()

  const rows = [
    {
      icon: Users,
      label: 'Выход из группы',
      desc:  `${score.correctGroups} из 8 угаданных`,
      pts:   score.groupPoints,
      max:   8 * PREDICTION_SCORES.group,
      color: 'text-cyan',
    },
    {
      icon: Swords,
      label: '1/4 финала',
      desc:  `${score.correctQF} из 4 угаданных`,
      pts:   score.correctQF * PREDICTION_SCORES.qf,
      max:   4 * PREDICTION_SCORES.qf,
      color: 'text-blue-400',
    },
    {
      icon: Flame,
      label: '1/2 финала',
      desc:  `${score.correctSF} из 2 угаданных`,
      pts:   score.correctSF * PREDICTION_SCORES.sf,
      max:   2 * PREDICTION_SCORES.sf,
      color: 'text-orange',
    },
    {
      icon: Trophy,
      label: 'Финал',
      desc:  score.correctFinal ? 'Угадан чемпион' : 'Чемпион не угадан',
      pts:   score.correctFinal ? PREDICTION_SCORES.final : 0,
      max:   PREDICTION_SCORES.final,
      color: 'text-yellow-400',
    },
  ]

  return (
    <div className="space-y-4">
      {/* Total score card */}
      <div className="rounded-3xl border border-purple-500/20 bg-purple-500/5 p-6 flex items-center justify-between">
        <div>
          <div className="text-sm text-white/40 mb-1">Твои очки за предсказания</div>
          <div className="text-5xl font-black text-purple-400">{score.totalPoints}</div>
        </div>
        <div className="text-right">
          <div className="text-sm text-white/40">Макс. возможно</div>
          <div className="text-2xl font-bold text-white/30">
            {8 * PREDICTION_SCORES.group + 4 * PREDICTION_SCORES.qf + 2 * PREDICTION_SCORES.sf + PREDICTION_SCORES.final}
          </div>
        </div>
      </div>

      {/* Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {rows.map(({ icon: Icon, label, desc, pts, max, color }) => (
          <div
            key={label}
            className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 flex items-start gap-3"
          >
            <Icon size={20} className={`${color} flex-shrink-0 mt-0.5`} />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm">{label}</div>
              <div className="text-xs text-white/40 mt-0.5">{desc}</div>
            </div>
            <div className="text-right flex-shrink-0">
              <span className={`text-xl font-black ${color}`}>{pts}</span>
              <span className="text-sm text-white/20"> / {max}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-white/5 bg-white/[0.02] px-4 py-3 text-xs text-white/30">
        {score.totalPoints > 0
          ? <CheckCircle2 size={14} className="text-green-400 flex-shrink-0" />
          : <XCircle     size={14} className="text-red-400/60 flex-shrink-0" />}
        Полный рейтинг всех участников появится здесь после синхронизации с сервером
      </div>
    </div>
  )
}
