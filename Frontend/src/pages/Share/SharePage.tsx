import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Crown, Shield, Copy, Check, Trophy, Home, Loader2 } from 'lucide-react'
import { getUserRoster } from '../../services/leaderboard/leaderboardApi'
import type { UserRosterDay } from '../../services/leaderboard/leaderboardApi'
import { useT } from '../../i18n'

// ── Single day card ────────────────────────────────────────

function DayCard({ day }: { day: UserRosterDay }) {
  const { t } = useT()
  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 backdrop-blur-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-black flex items-center gap-2">
          <Shield size={16} className="text-cyan" />
          {t('day_n', { n: String(day.day) })}
        </h3>
        {day.total_pts > 0 && (
          <span className="flex items-center gap-1 text-sm font-black text-yellow-300">
            <Trophy size={13} />
            {day.total_pts.toFixed(1)} pts
          </span>
        )}
      </div>

      {day.players.length === 0 ? (
        <p className="text-sm text-white/30">{t('share_not_submitted')}</p>
      ) : (
        <div className="space-y-2">
          {day.players.map((p) => (
            <div
              key={p.id}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl border ${
                p.is_captain
                  ? 'border-yellow-400/25 bg-yellow-400/5'
                  : 'border-white/5 bg-white/[0.02]'
              }`}
            >
              {p.is_captain
                ? <Crown size={14} className="text-yellow-400 flex-shrink-0" />
                : <span className="w-[14px] flex-shrink-0" />
              }
              <span className={`font-bold text-sm flex-1 truncate ${p.is_captain ? 'text-yellow-300' : 'text-white/80'}`}>
                {p.nickname}
              </span>
              {p.is_captain && (
                <span className="text-[10px] text-yellow-400/60 font-black flex-shrink-0 uppercase tracking-wider">
                  {t('share_captain')}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Main ──────────────────────────────────────────────────

export default function SharePage() {
  const { t }         = useT()
  const { nickname }  = useParams<{ nickname: string }>()
  const navigate      = useNavigate()

  const [days,    setDays]    = useState<UserRosterDay[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)
  const [copied,  setCopied]  = useState(false)

  useEffect(() => {
    if (!nickname) { setError(t('share_no_nickname')); setLoading(false); return }
    setLoading(true)
    getUserRoster(nickname)
      .then((data) => { setDays(data); setLoading(false) })
      .catch(() => { setError(t('share_load_error')); setLoading(false) })
  }, [nickname])

  const handleCopy = () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div className="min-h-screen bg-[#070B14] text-white">
      {/* Background blobs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 w-[500px] h-[500px] rounded-full bg-cyan/8 blur-[120px]" />
        <div className="absolute -bottom-32 -right-32 w-[400px] h-[400px] rounded-full bg-orange/8 blur-[120px]" />
      </div>

      <div className="relative max-w-2xl mx-auto px-4 py-12 space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-3"
        >
          <img
            src="/logo.png"
            alt="STORM Fantasy"
            className="h-16 w-auto mx-auto drop-shadow-[0_0_30px_rgba(0,229,255,0.3)]"
          />
          <div>
            <h1 className="text-3xl font-black">
              {t('share_roster')}{' '}
              <span className="bg-gradient-to-r from-cyan to-blue-400 bg-clip-text text-transparent">
                {nickname}
              </span>
            </h1>
            <p className="text-sm text-white/40 mt-1">{t('share_subtitle')}</p>
          </div>
        </motion.div>

        {/* Content */}
        {loading && (
          <div className="flex items-center justify-center py-16 text-white/40 gap-3">
            <Loader2 size={20} className="animate-spin" />
            {t('share_loading')}
          </div>
        )}

        {error && !loading && (
          <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-6 text-center text-red-400">
            {error}
          </div>
        )}

        {!loading && !error && days !== null && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="space-y-4"
          >
            {days.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-white/30">
                {t('share_no_rosters')}
              </div>
            ) : (
              days.map((day) => <DayCard key={day.day} day={day} />)
            )}
          </motion.div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-3 justify-center pt-2">
          <button
            onClick={handleCopy}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-cyan/10 border border-cyan/20 text-cyan font-bold text-sm hover:bg-cyan/20 transition-all"
          >
            {copied
              ? <><Check size={14} /> {t('share_copied')}</>
              : <><Copy size={14} /> {t('share_copy')}</>
            }
          </button>
          <button
            onClick={() => navigate('/leaderboard')}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl border border-white/10 bg-white/5 text-white/60 font-semibold text-sm hover:bg-white/10 transition-all"
          >
            <Trophy size={14} />
            {t('share_leaderboard')}
          </button>
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl border border-white/10 bg-white/5 text-white/60 font-semibold text-sm hover:bg-white/10 transition-all"
          >
            <Home size={14} />
            {t('share_home')}
          </button>
        </div>
      </div>
    </div>
  )
}
