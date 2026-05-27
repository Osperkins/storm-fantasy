import { useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Swords, Trophy, Target, ChevronRight, Clock, Users, Lock } from 'lucide-react'
import { TOURNAMENT, msUntilLock, isFantasyLockedForDay } from '../../config/tournament'
import { useTournamentStore } from '../../store/tournamentStore'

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

// ── Countdown to next lock ──────────────────────────────────────────

function HomeCountdown() {
  // Find the next unlocked day
  const adminLocked  = useTournamentStore((s) => s.fantasyLocked)
  const day1Locked   = adminLocked || isFantasyLockedForDay(1)
  const day2Locked   = adminLocked || isFantasyLockedForDay(2)
  const allLocked    = day1Locked && day2Locked

  // Which day to count down to: prefer Day 1 if not locked, else Day 2
  const targetDay: 1 | 2 = day1Locked ? 2 : 1

  const [ms, setMs] = useState<number | null>(() => msUntilLock(targetDay))

  useEffect(() => {
    setMs(msUntilLock(targetDay))
    const id = setInterval(() => setMs(msUntilLock(targetDay)), 1000)
    return () => clearInterval(id)
  }, [targetDay])

  // Both days locked — show "tournament in progress" banner
  if (adminLocked) {
    return (
      <div className="rounded-3xl border border-red-400/20 bg-red-400/5 px-6 py-4 flex items-center gap-3 justify-center">
        <Lock size={18} className="text-red-400 flex-shrink-0" />
        <span className="text-red-300 font-bold text-sm">Приём составов заблокирован</span>
      </div>
    )
  }

  if (allLocked) {
    return (
      <div className="rounded-3xl border border-cyan/15 bg-cyan/5 px-6 py-4 text-center">
        <div className="text-xs text-white/40 mb-1 uppercase tracking-widest font-bold">Турнир идёт</div>
        <div className="text-lg font-black text-cyan">Следи за лидербордом 🏆</div>
      </div>
    )
  }

  if (ms === null || ms <= 0) return null

  const totalSecs = Math.floor(ms / 1000)
  const d  = Math.floor(totalSecs / 86400)
  const h  = Math.floor((totalSecs % 86400) / 3600)
  const m  = Math.floor((totalSecs % 3600) / 60)
  const s  = totalSecs % 60
  const pad = (n: number) => String(n).padStart(2, '0')

  const urgent  = ms < 10 * 60 * 1000   // < 10 min
  const warning = ms < 60 * 60 * 1000   // < 1 h

  const ringCls  = urgent  ? 'border-red-400/30 bg-red-400/5'
                 : warning ? 'border-yellow-400/30 bg-yellow-400/5'
                 :           'border-cyan/20 bg-cyan/5'
  const numCls   = urgent  ? 'text-red-300'
                 : warning ? 'text-yellow-300'
                 :           'text-cyan'
  const labelCls = urgent  ? 'text-red-300/50'
                 : warning ? 'text-yellow-300/50'
                 :           'text-cyan/50'
  const titleCls = urgent  ? 'text-red-300/60'
                 : warning ? 'text-yellow-300/60'
                 :           'text-white/40'

  const units = d > 0
    ? [{ v: d, l: 'дней' }, { v: h, l: 'часов' }, { v: m, l: 'минут' }, { v: s, l: 'сек' }]
    : [{ v: h, l: 'часов' }, { v: m, l: 'мин' }, { v: s, l: 'сек' }]

  return (
    <div className={`rounded-3xl border px-6 py-4 transition-colors ${ringCls}`}>
      <div className={`text-[10px] font-black uppercase tracking-widest mb-3 text-center ${titleCls}`}>
        До лока Дня {targetDay}
      </div>
      <div className="flex items-end justify-center gap-4">
        {units.map(({ v, l }, i) => (
          <div key={l} className="flex flex-col items-center gap-0.5">
            <span className={`text-3xl md:text-4xl font-black tabular-nums leading-none ${numCls}`}>
              {d > 0 && i === 0 ? v : pad(v)}
            </span>
            <span className={`text-[10px] font-semibold uppercase tracking-wider ${labelCls}`}>{l}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

const TIMELINE = [
  { day: '30 мая', time: '10:00', label: 'День 1 — старт матчей', lock: 'Лок ростеров в 10:00' },
  { day: '31 мая', time: '11:00', label: 'День 2 — финальный день', lock: 'Лок ростеров в 11:00' },
]

export default function HomePage() {
  const navigate = useNavigate()
  const [userCount, setUserCount] = useState<number | null>(null)

  useEffect(() => {
    fetch('/api/auth/stats')
      .then((r) => r.ok ? r.json() : null)
      .then((data) => { if (data) setUserCount(data.user_count) })
      .catch(() => {/* silent */})
  }, [])

  return (
    <div className="min-h-screen">

      {/* ── HERO ── */}
      <section className="relative overflow-hidden px-6 pt-16 pb-20 md:pt-24 md:pb-28">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="blob-float-1 absolute -top-32 -left-32 w-[600px] h-[600px] rounded-full bg-cyan/10 blur-[120px]" />
          <div className="blob-float-2 absolute -bottom-32 -right-32 w-[500px] h-[500px] rounded-full bg-orange/10 blur-[120px]" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative max-w-4xl mx-auto text-center"
        >
          <div className="flex justify-center mb-6">
            <img
              src="/logo.png"
              alt="STORM Cup Season 2"
              className="h-28 md:h-36 w-auto drop-shadow-[0_0_40px_rgba(0,229,255,0.35)]"
            />
          </div>

          <h1 className="text-5xl md:text-7xl font-black leading-[1.05] tracking-tight">
            Собери команду
            <br />
            <span
              className="bg-gradient-to-r from-[#00E5FF] via-[#7DD3FA] to-[#818CF8] bg-clip-text text-transparent drop-shadow-[0_0_40px_rgba(0,229,255,0.4)]"
            >из чатерсов</span>
          </h1>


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

          {/* Stats strip */}
          <div className="mt-12 flex flex-wrap gap-6 text-sm justify-center">
            {[
              { icon: Users,  label: '5 игроков',  sub: 'в ростере' },
              { icon: Clock,  label: '2 дня',       sub: '30–31 мая' },
              { icon: Trophy, label: TOURNAMENT.prizePool, sub: 'призовой фонд' },
            ].map(({ icon: Icon, label, sub }) => (
              <div key={label} className="flex items-center gap-2.5 text-white/60">
                <Icon size={16} className="text-cyan" />
                <span>
                  <span className="text-white font-semibold">{label}</span>{' '}{sub}
                </span>
              </div>
            ))}
            {userCount !== null && (
              <div className="flex items-center gap-2.5 text-white/60">
                <Users size={16} className="text-orange" />
                <span>
                  <span className="text-white font-semibold">{userCount}</span>{' '}
                  {userCount === 1 ? 'участник' : userCount < 5 ? 'участника' : 'участников'}
                </span>
              </div>
            )}
          </div>
        </motion.div>
      </section>

      {/* ── COUNTDOWN ── */}
      <section className="px-6 pb-6 max-w-md mx-auto w-full">
        <HomeCountdown />
      </section>

      {/* gradient separator */}
      <div className="mx-6 mb-8 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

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
              className={`panel-highlight relative rounded-3xl border ${border} ${bg} p-6 backdrop-blur-xl`}
            >
              <Icon size={28} className={`${color} mb-4`} />
              <h3 className="text-lg font-black mb-2">{title}</h3>
              <p className="text-sm text-white/50 leading-relaxed">{desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* gradient separator */}
      <div className="mx-6 mb-8 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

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


    </div>
  )
}