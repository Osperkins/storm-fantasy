import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Swords, Trophy, Target, ChevronRight, Clock, Users, Zap } from 'lucide-react'

const FEATURES = [
  {
    icon: Swords,
    title: 'Собери ростер',
    desc: 'Выбери 5 игроков из участников турнира. Лимит MMR — 30 000. Назначь капитана — он приносит двойные очки.',
    color: 'text-cyan',
    border: 'border-cyan/20',
    bg: 'bg-cyan/5',
  },
  {
    icon: Target,
    title: 'Предсказания',
    desc: 'Заполни групповую стадию и сетку плей-офф. Сохрани свой прогноз до начала турнира.',
    color: 'text-orange',
    border: 'border-orange/20',
    bg: 'bg-orange/5',
  },
  {
    icon: Trophy,
    title: 'Таблица лидеров',
    desc: 'Очки начисляются по реальной статистике матчей. Смотри кто лидирует в реальном времени.',
    color: 'text-yellow-400',
    border: 'border-yellow-400/20',
    bg: 'bg-yellow-400/5',
  },
]

const SCORING = [
  { stat: 'Убийство',   pts: '+3.0'   },
  { stat: 'Смерть',     pts: '−1.0'   },
  { stat: 'Помощь',     pts: '+1.5'   },
  { stat: 'Last Hit',   pts: '+0.003' },
  { stat: 'GPM',        pts: '+0.002' },
  { stat: 'Урон герою', pts: '+0.00005' },
  { stat: 'Урон башне', pts: '+0.0001' },
  { stat: 'Лечение',    pts: '+0.0001' },
  { stat: 'Капитан',    pts: '×2'     },
]

const TIMELINE = [
  { day: '30 мая', time: '10:00', label: 'День 1 — старт матчей', lock: 'Лок ростеров в 10:00' },
  { day: '31 мая', time: '11:00', label: 'День 2 — финальный день', lock: 'Лок ростеров в 11:00' },
]

export default function HomePage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen">

      {/* ── HERO ── */}
      <section className="relative overflow-hidden px-6 pt-16 pb-20 md:pt-24 md:pb-28">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-32 -left-32 w-[600px] h-[600px] rounded-full bg-cyan/10 blur-[120px]" />
          <div className="absolute -bottom-32 -right-32 w-[500px] h-[500px] rounded-full bg-orange/10 blur-[120px]" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative max-w-4xl mx-auto text-center"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan/20 bg-cyan/10 px-4 py-1.5 text-sm text-cyan font-semibold mb-6">
            <Zap size={14} />
            STORM FANTASY — Dota 2 турнир
          </div>

          <h1 className="text-5xl md:text-7xl font-black leading-[1.05] tracking-tight">
            Собери команду
            <br />
            <span className="text-cyan drop-shadow-[0_0_30px_rgba(0,229,255,0.5)]">мечты</span>
            {' '}и победи
          </h1>

          <p className="mt-6 text-white/55 text-lg md:text-xl max-w-2xl leading-relaxed">
            Выбери лучших игроков турнира, назначь капитана и следи за своей командой
            в реальном времени. Лимит MMR — 30 000. Лучший ростер забирает приз.
          </p>

          <div className="mt-10 flex flex-wrap gap-4 justify-center">
            <button
              onClick={() => navigate('/fantasy')}
              className="group flex items-center gap-2 px-8 py-4 rounded-2xl bg-cyan text-black font-black text-lg hover:bg-cyan/90 transition-all hover:scale-105 active:scale-100 shadow-[0_0_40px_rgba(0,229,255,0.3)]"
            >
              Собрать ростер
              <ChevronRight size={20} className="group-hover:translate-x-1 transition-transform" />
            </button>
            <button
              onClick={() => navigate('/predictions')}
              className="flex items-center gap-2 px-8 py-4 rounded-2xl border border-white/10 bg-white/5 text-white font-bold text-lg hover:bg-white/10 transition-all"
            >
              Предсказания
            </button>
          </div>

          {/* Stats strip — FIX: real numbers */}
          <div className="mt-12 flex flex-wrap gap-6 text-sm justify-center">
            {[
              { icon: Users,  label: '5 игроков',  sub: 'в ростере' },
              { icon: Clock,  label: '2 дня',       sub: '30–31 мая' },
              { icon: Trophy, label: '$1,300+',      sub: 'призовой фонд' },
            ].map(({ icon: Icon, label, sub }) => (
              <div key={label} className="flex items-center gap-2.5 text-white/60">
                <Icon size={16} className="text-cyan" />
                <span>
                  <span className="text-white font-semibold">{label}</span>{' '}{sub}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* ── FEATURES ── */}
      <section className="px-6 pb-16">
        <h2 className="text-2xl font-black mb-6 text-white/80">Как это работает</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {FEATURES.map(({ icon: Icon, title, desc, color, border, bg }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1, duration: 0.4 }}
              className={`rounded-3xl border ${border} ${bg} p-6 backdrop-blur-xl`}
            >
              <Icon size={28} className={`${color} mb-4`} />
              <h3 className="text-lg font-black mb-2">{title}</h3>
              <p className="text-sm text-white/50 leading-relaxed">{desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── TIMELINE ── */}
      <section className="px-6 pb-16">
        <h2 className="text-2xl font-black mb-6 text-white/80">Расписание</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {TIMELINE.map(({ day, time, label, lock }) => (
            <div key={day} className="rounded-3xl border border-white/5 bg-white/[0.03] p-6 flex gap-4">
              <div className="w-14 h-14 rounded-2xl bg-cyan/10 border border-cyan/20 flex flex-col items-center justify-center flex-shrink-0">
                <span className="text-cyan text-xs font-bold">{time}</span>
              </div>
              <div>
                <div className="font-black text-base">{day}</div>
                <div className="text-sm text-white/60 mt-0.5">{label}</div>
                <div className="text-xs text-orange/70 mt-1.5 flex items-center gap-1">
                  <Clock size={10} /> {lock}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── SCORING ── */}
      <section className="px-6 pb-20">
        <h2 className="text-2xl font-black mb-6 text-white/80">Система очков</h2>
        <div className="rounded-3xl border border-white/5 bg-white/[0.03] overflow-hidden">
          <div className="grid grid-cols-2 sm:grid-cols-3 divide-x divide-y divide-white/5">
            {SCORING.map(({ stat, pts }) => (
              <div key={stat} className="p-4 flex items-center justify-between gap-2">
                <span className="text-sm text-white/60">{stat}</span>
                <span className={`text-sm font-black tabular-nums ${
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
      </section>

    </div>
  )
}