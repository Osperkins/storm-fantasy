import { useNavigate } from 'react-router-dom'
import { useState, useEffect, Fragment } from 'react'
import { motion } from 'framer-motion'
import { Swords, Trophy, Target, ChevronRight, Clock, Users, Lock, PartyPopper } from 'lucide-react'
import { TOURNAMENT, msUntilLock, isFantasyLockedForDay } from '../../config/tournament'
import { useTournamentStore } from '../../store/tournamentStore'
import { useT } from '../../i18n'

// ── Countdown to next lock ──────────────────────────────────────────

function HomeCountdown() {
  const { t } = useT()
  const adminLocked = useTournamentStore((s) => s.fantasyLocked)
  const day1Locked  = adminLocked || isFantasyLockedForDay(1)
  const day2Locked  = adminLocked || isFantasyLockedForDay(2)
  const allLocked   = day1Locked && day2Locked

  // Count down to Day 1 if still open, otherwise Day 2
  const targetDay: 1 | 2 = day1Locked ? 2 : 1

  const [ms, setMs] = useState<number | null>(() => msUntilLock(targetDay))

  useEffect(() => {
    setMs(msUntilLock(targetDay))
    const id = setInterval(() => setMs(msUntilLock(targetDay)), 1000)
    return () => clearInterval(id)
  }, [targetDay])

  if (adminLocked || allLocked) {
    return (
      <div className="rounded-3xl border border-red-400/20 bg-red-400/5 px-6 py-5 flex items-center gap-4">
        <Lock size={28} className="text-red-400 flex-shrink-0" />
        <div>
          <div className="text-xl font-black text-red-300">{t('roster_locked')}</div>
          <div className="text-sm text-white/40 mt-0.5">{t('roster_locked_sub')}</div>
        </div>
      </div>
    )
  }

  if (ms === null) return null

  const totalSecs = Math.floor(ms / 1000)
  const d   = Math.floor(totalSecs / 86400)
  const h   = Math.floor((totalSecs % 86400) / 3600)
  const m   = Math.floor((totalSecs % 3600) / 60)
  const s   = totalSecs % 60
  const pad = (n: number) => String(n).padStart(2, '0')

  const urgent  = ms < 10 * 60 * 1000
  const warning = ms < 60 * 60 * 1000

  const numCls = urgent ? 'text-red-300' : warning ? 'text-yellow-300' : 'text-white'
  const sepCls = urgent ? 'text-red-300/40' : warning ? 'text-yellow-300/40' : 'text-white/20'

  const units: Array<{ val: number; label: string }> = d > 0
    ? [
        { val: d, label: t('time_days')    },
        { val: h, label: t('time_hours')   },
        { val: m, label: t('time_minutes') },
        { val: s, label: t('time_seconds') },
      ]
    : [
        { val: h, label: t('time_hours')   },
        { val: m, label: t('time_minutes') },
        { val: s, label: t('time_seconds') },
      ]

  return (
    <div className={`rounded-3xl border px-6 py-5 transition-colors ${
      urgent
        ? 'border-red-400/30 bg-red-400/10 animate-pulse'
        : warning
          ? 'border-yellow-400/30 bg-yellow-400/10'
          : 'border-white/5 bg-black/20'
    }`}>
      <div className="text-xs font-bold text-white/35 uppercase tracking-widest mb-3 flex items-center gap-2">
        <Clock size={12} />
        {t('countdown_title', { day: String(targetDay) })}
      </div>

      <div className="flex items-end justify-center gap-1 md:gap-3">
        {units.map(({ val, label }, i) => (
          <Fragment key={label}>
            <div className="flex flex-col items-center min-w-[3rem] md:min-w-[5rem]">
              <div className={`text-4xl md:text-6xl lg:text-7xl font-black tabular-nums leading-none ${numCls}`}>
                {pad(val)}
              </div>
              <div className="text-[9px] md:text-[11px] text-white/30 uppercase tracking-wider mt-1">{label}</div>
            </div>
            {i < units.length - 1 && (
              <div className={`text-4xl md:text-6xl lg:text-7xl font-black leading-none mb-5 ${sepCls}`}>:</div>
            )}
          </Fragment>
        ))}
      </div>
    </div>
  )
}

export default function HomePage() {
  const { t } = useT()
  const navigate = useNavigate()
  const [userCount, setUserCount] = useState<number | null>(null)

  useEffect(() => {
    fetch('/api/auth/stats')
      .then((r) => r.ok ? r.json() : null)
      .then((data) => { if (data) setUserCount(data.user_count) })
      .catch(() => {/* silent */})
  }, [])

  const FEATURES = [
    {
      icon: Swords,
      title: t('home_feat1_title'),
      desc:  t('home_feat1_desc'),
      color: 'text-cyan',
      border: 'border-cyan/20',
      bg: 'bg-cyan/5',
    },
    {
      icon: Target,
      title: t('home_feat2_title'),
      desc:  t('home_feat2_desc'),
      color: 'text-orange',
      border: 'border-orange/20',
      bg: 'bg-orange/5',
    },
    {
      icon: Trophy,
      title: t('home_feat3_title'),
      desc:  t('home_feat3_desc'),
      color: 'text-yellow-400',
      border: 'border-yellow-400/20',
      bg: 'bg-yellow-400/5',
    },
  ]

  const TIMELINE = [
    { day: t('home_timeline_day1'), time: '10:00', label: t('home_timeline_day1_label'), lock: t('home_timeline_day1_lock') },
    { day: t('home_timeline_day2'), time: '11:00', label: t('home_timeline_day2_label'), lock: t('home_timeline_day2_lock') },
  ]

  const participantLabel = userCount === null ? null
    : userCount === 1   ? t('home_participant_1')
    : userCount < 5     ? t('home_participant_2_4')
    : t('home_participant_5')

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
            {t('home_hero_title')}
            <br />
            <span
              className="bg-gradient-to-r from-[#00E5FF] via-[#7DD3FA] to-[#818CF8] bg-clip-text text-transparent drop-shadow-[0_0_40px_rgba(0,229,255,0.4)]"
            >{t('home_hero_accent')}</span>
          </h1>

          <div className="mt-10 flex flex-wrap gap-4 justify-center">
            <button
              onClick={() => navigate('/fantasy')}
              className="group flex items-center gap-2 px-8 py-4 rounded-2xl bg-cyan text-black font-black text-lg hover:bg-cyan/90 transition-all hover:scale-105 active:scale-100 shadow-[0_0_40px_rgba(0,229,255,0.3)]"
            >
              {t('home_btn_fantasy')}
              <ChevronRight size={20} className="group-hover:translate-x-1 transition-transform" />
            </button>
            <button
              onClick={() => navigate('/predictions')}
              className="flex items-center gap-2 px-8 py-4 rounded-2xl border border-white/10 bg-white/5 text-white font-bold text-lg hover:bg-white/10 transition-all"
            >
              {t('home_btn_predictions')}
            </button>
          </div>

          {/* Stats strip */}
          <div className="mt-12 flex flex-wrap gap-6 text-sm justify-center">
            {[
              { icon: Users,  label: t('home_stat1_label'), sub: t('home_stat1_sub') },
              { icon: Clock,  label: t('home_stat2_label'), sub: t('home_stat2_sub') },
              { icon: Trophy, label: TOURNAMENT.prizePool,  sub: t('home_prize_sub') },
            ].map(({ icon: Icon, label, sub }) => (
              <div key={label} className="flex items-center gap-2.5 text-white/60">
                <Icon size={16} className="text-cyan" />
                <span>
                  <span className="text-white font-semibold">{label}</span>{' '}{sub}
                </span>
              </div>
            ))}
            {userCount !== null && participantLabel && (
              <div className="flex items-center gap-2.5 text-white/60">
                <Users size={16} className="text-orange" />
                <span>
                  <span className="text-white font-semibold">{userCount}</span>{' '}
                  {participantLabel}
                </span>
              </div>
            )}
          </div>
        </motion.div>
      </section>

      {/* ── TOURNAMENT ENDED BANNER ── */}
      {Date.now() > new Date(TOURNAMENT.endDate).getTime() && (
        <section className="px-6 pb-4">
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-yellow-400/30 bg-yellow-400/10 px-6 py-5 flex items-center gap-4"
          >
            <PartyPopper size={28} className="text-yellow-400 flex-shrink-0" />
            <div>
              <div className="text-xl font-black text-yellow-300">{t('home_tournament_ended')}</div>
              <div className="text-sm text-white/50 mt-0.5">
                {t('home_tournament_ended_sub')}
              </div>
            </div>
            <button
              onClick={() => navigate('/leaderboard')}
              className="ml-auto flex items-center gap-2 px-4 py-2 rounded-2xl bg-yellow-400/15 border border-yellow-400/25 text-yellow-300 font-bold text-sm hover:bg-yellow-400/25 transition-all flex-shrink-0"
            >
              {t('nav_leaderboard')}
              <ChevronRight size={14} />
            </button>
          </motion.div>
        </section>
      )}

      {/* ── COUNTDOWN ── */}
      <section className="px-6 pb-6">
        <HomeCountdown />
      </section>

      {/* gradient separator */}
      <div className="mx-6 mb-8 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

      {/* ── FEATURES ── */}
      <section className="px-6 pb-16">
        <h2 className="text-2xl font-black mb-6 text-white/80">{t('home_feat_title')}</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {FEATURES.map(({ icon: Icon, title, desc, color, border, bg }, i) => (
            <motion.div
              key={i}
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
        <h2 className="text-2xl font-black mb-6 text-white/80">{t('home_timeline_title')}</h2>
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
