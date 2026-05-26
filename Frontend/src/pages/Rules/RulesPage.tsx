import { motion } from 'framer-motion'
import { BookOpen, Swords, Target, Trophy, Crown, Users, Clock } from 'lucide-react'

const SCORING = [
  { stat: 'Убийство',    pts: '+3.0',    note: 'за каждое' },
  { stat: 'Смерть',      pts: '−1.0',    note: 'за каждую' },
  { stat: 'Помощь',      pts: '+1.5',    note: 'за каждую' },
  { stat: 'Last Hit',    pts: '+0.003',  note: 'за каждый CS' },
  { stat: 'GPM',         pts: '+0.002',  note: 'за каждый gold/min' },
  { stat: 'Урон герою',  pts: '+0.00005',note: 'за единицу урона' },
  { stat: 'Урон башне',  pts: '+0.0001', note: 'за единицу урона' },
  { stat: 'Лечение',     pts: '+0.0001', note: 'за единицу хила' },
  { stat: 'Капитан',     pts: '×2',      note: 'множитель очков' },
]

const PREDICTION_SCORING = [
  { event: 'Команда выходит с 1-го места в группе', pts: '+3' },
  { event: 'Команда выходит с 2-го места в группе', pts: '+2' },
  { event: 'Верный победитель четвертьфинала',       pts: '+3' },
  { event: 'Верный победитель полуфинала',           pts: '+5' },
  { event: 'Верный чемпион турнира',                 pts: '+10' },
]

const ROSTER_RULES = [
  { icon: Users,  title: '5 игроков',        desc: 'Ровно 5 игроков в ростере — не больше, не меньше.' },
  { icon: Crown,  title: 'Капитан',           desc: 'Один из игроков — капитан. Его очки умножаются на 2.' },
  { icon: Swords, title: 'Лимит MMR — 30 000', desc: 'Суммарный MMR всех 5 игроков не должен превышать 30 000.' },
  { icon: Target, title: 'Состав по ролям',   desc: '1 Carry, 1 Mid, 1 Offlane, 2 Support.' },
  { icon: Clock,  title: '2 дня',             desc: 'Отдельный ростер на каждый день — День 1 и День 2.' },
]

export default function RulesPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-10">

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-2xl bg-cyan/10 border border-cyan/20 flex items-center justify-center">
            <BookOpen size={20} className="text-cyan" />
          </div>
          <h1 className="text-3xl font-black">Правила</h1>
        </div>
        <p className="text-white/40 text-sm">Как работает Storm Fantasy — всё что нужно знать перед турниром</p>
      </motion.div>

      {/* Roster rules */}
      <section>
        <h2 className="text-xl font-black mb-4 flex items-center gap-2">
          <Swords size={18} className="text-cyan" /> Сборка ростера
        </h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {ROSTER_RULES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 flex gap-3">
              <div className="w-9 h-9 rounded-xl bg-cyan/10 flex items-center justify-center flex-shrink-0">
                <Icon size={16} className="text-cyan" />
              </div>
              <div>
                <div className="font-bold text-sm">{title}</div>
                <div className="text-xs text-white/45 mt-0.5 leading-relaxed">{desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Fantasy scoring */}
      <section>
        <h2 className="text-xl font-black mb-4 flex items-center gap-2">
          <Trophy size={18} className="text-yellow-400" /> Система очков — Фэнтези
        </h2>
        <p className="text-sm text-white/45 mb-4 leading-relaxed">
          Очки начисляются автоматически по реальной игровой статистике каждого матча.
          Итоговые очки игрока за день — сумма по всем его матчам.
        </p>
        <div className="rounded-2xl border border-white/5 bg-white/[0.02] px-5 py-4 mb-4 space-y-2 text-sm">
          <div className="flex items-start gap-3">
            <span className="text-cyan font-black flex-shrink-0 w-12">БО1</span>
            <span className="text-white/55 leading-relaxed">
              Каждая игра считается отдельно — очки за все БО1 суммируются.
            </span>
          </div>
          <div className="w-full border-t border-white/5" />
          <div className="flex items-start gap-3">
            <span className="text-orange font-black flex-shrink-0 w-12">БО3</span>
            <span className="text-white/55 leading-relaxed">
              Считается <span className="text-white font-semibold">средняя</span> по всем сыгранным картам:{' '}
              <span className="font-mono text-white/70 text-xs bg-white/5 px-1.5 py-0.5 rounded-lg">
                (карта 1 + карта 2) / 2
              </span>
            </span>
          </div>
        </div>
        <div className="rounded-3xl border border-white/5 bg-white/[0.03] overflow-hidden">
          <div className="grid grid-cols-1 divide-y divide-white/5">
            {SCORING.map(({ stat, pts, note }) => (
              <div key={stat} className="px-5 py-3 flex items-center gap-3">
                <span className="text-sm text-white/60 flex-1">{stat}</span>
                <span className="text-xs text-white/30">{note}</span>
                <span className={`text-sm font-black tabular-nums w-16 text-right ${
                  pts.startsWith('−') ? 'text-red-400' :
                  pts === '×2'        ? 'text-yellow-400' :
                  'text-cyan'
                }`}>
                  {pts}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 px-1 text-xs text-white/30 leading-relaxed">
          Пример: игрок с 8 kills, 2 deaths, 12 assists, 300 CS, 500 GPM →{' '}
          <span className="text-cyan/60 font-semibold">
            8×3 − 2×1 + 12×1.5 + 300×0.003 + 500×0.002 = 24 − 2 + 18 + 0.9 + 1 = 41.9 pts
          </span>
        </div>
      </section>

      {/* Prediction scoring */}
      <section>
        <h2 className="text-xl font-black mb-4 flex items-center gap-2">
          <Target size={18} className="text-orange" /> Система очков — Предсказания
        </h2>
        <p className="text-sm text-white/45 mb-4 leading-relaxed">
          Заполни групповую стадию и плей-офф до начала турнира.
          Очки начисляются за каждое верное предсказание.
        </p>
        <div className="rounded-3xl border border-white/5 bg-white/[0.03] overflow-hidden">
          <div className="grid grid-cols-1 divide-y divide-white/5">
            {PREDICTION_SCORING.map(({ event, pts }) => (
              <div key={event} className="px-5 py-3 flex items-center gap-3">
                <span className="text-sm text-white/60 flex-1">{event}</span>
                <span className="text-sm font-black text-cyan tabular-nums">{pts}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section>
        <h2 className="text-xl font-black mb-4 flex items-center gap-2">
          <Clock size={18} className="text-orange" /> Расписание и дедлайны
        </h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {[
            { day: 'День 1 — 30 мая', lock: 'Лок ростеров в 10:00 МСК', color: 'border-cyan/20 bg-cyan/5' },
            { day: 'День 2 — 31 мая', lock: 'Лок ростеров в 11:00 МСК', color: 'border-orange/20 bg-orange/5' },
          ].map(({ day, lock, color }) => (
            <div key={day} className={`rounded-2xl border ${color} p-4`}>
              <div className="font-black text-sm">{day}</div>
              <div className="text-xs text-white/45 mt-1 flex items-center gap-1.5">
                <Clock size={11} className="text-orange" />{lock}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-white/30 leading-relaxed px-1">
          После блокировки изменить ростер нельзя. Предсказания также блокируются с началом первого матча.
        </p>
      </section>

    </div>
  )
}
