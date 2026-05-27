import { useEffect, useState, useMemo, useRef } from 'react'
import { motion } from 'framer-motion'
import { Crown, Star, Trophy, Target, Share2, Check, ArrowRight, Plus, Minus, Download } from 'lucide-react'
import { useUserStore } from '../../store/userStore'
import { useFantasyStore, selectDays } from '../../store/fantasyStore'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import { Navigate } from 'react-router-dom'
import type { Player } from '../../types/player'
import PredictionScorePanel from '../../components/leaderboard/PredictionScorePanel'
import { toPng } from 'html-to-image'
import { useT } from '../../i18n'

// ── helpers ──────────────────────────────────────────────

const ROLE_COLOR: Record<string, string> = {
  Carry:   'text-sky-400',
  Mid:     'text-purple-400',
  Offlane: 'text-red-400',
  Support: 'text-cyan',
}

// ── Roster card for one day ───────────────────────────────

function DayRosterCard({ day, roster, captainId, totalPoints }: {
  day: 1 | 2
  roster: Player[]
  captainId: number | null
  totalPoints: number
}) {
  const { t } = useT()
  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 backdrop-blur-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-black">{t('day_n', { n: String(day) })}</h3>
        <div className="flex items-center gap-1 text-yellow-300 font-black">
          <Star size={14} />
          {totalPoints.toFixed(1)} pts
        </div>
      </div>

      {roster.length === 0 ? (
        <p className="text-sm text-white/30">{t('profile_no_roster')}</p>
      ) : (
        <div className="space-y-2">
          {roster.map((player) => {
            const isCaptain  = player.id === captainId
            const pts        = player.fantasyPoints ?? 0
            const displayPts = isCaptain ? pts * 2 : pts

            return (
              <div
                key={player.id}
                className={`flex items-center gap-3 p-2.5 rounded-2xl border ${
                  isCaptain ? 'border-yellow-400/20 bg-yellow-400/5' : 'border-white/5 bg-white/[0.02]'
                }`}
              >
                <img
                  src={player.avatar}
                  alt={player.nickname}
                  className="w-9 h-9 rounded-xl object-cover border border-white/10 flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {isCaptain && <Crown size={11} className="text-yellow-400 flex-shrink-0" />}
                    <span className={`font-bold text-sm truncate ${isCaptain ? 'text-yellow-300' : ''}`}>
                      {player.nickname}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={`text-[10px] font-semibold ${ROLE_COLOR[player.role] ?? 'text-white/40'}`}>
                      {player.role}
                    </span>
                    <span className="text-[10px] text-white/30">{player.mmr.toLocaleString()} MMR</span>
                  </div>
                </div>
                <div className={`text-sm font-black flex items-center gap-0.5 flex-shrink-0 ${displayPts > 0 ? 'text-yellow-300' : 'text-white/20'}`}>
                  <Star size={10} />
                  {displayPts > 0 ? displayPts.toFixed(1) : '—'}
                  {isCaptain && pts > 0 && <span className="text-[9px] text-yellow-300/50 ml-0.5">×2</span>}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── Main profile page ─────────────────────────────────────

export default function ProfilePage() {
  const { t }            = useT()
  const user             = useUserStore((s) => s.user)
  const days             = useFantasyStore(selectDays)
  const entries          = useLeaderboardStore((s) => s.entries)
  const fetchLeaderboard = useLeaderboardStore((s) => s.fetchLeaderboard)

  useEffect(() => { fetchLeaderboard() }, [fetchLeaderboard])

  const rosterRef    = useRef<HTMLDivElement>(null)
  const [shareCopied, setShareCopied]  = useState(false)
  const [exporting,   setExporting]    = useState(false)

  const handleExportPng = async () => {
    if (!rosterRef.current || !user) return
    setExporting(true)
    try {
      const dataUrl = await toPng(rosterRef.current, {
        backgroundColor: '#070B14',
        pixelRatio: 2,
        style: { borderRadius: '24px', padding: '24px' },
      })
      const a = document.createElement('a')
      a.href = dataUrl
      a.download = `storm-fantasy-${user.login}.png`
      a.click()
    } catch {
      // silent — browser may block canvas for cross-origin images
    } finally {
      setExporting(false)
    }
  }

  const handleShare = () => {
    if (!user) return
    const url = `${window.location.origin}/share/${encodeURIComponent(user.login)}`
    navigator.clipboard.writeText(url).then(() => {
      setShareCopied(true)
      setTimeout(() => setShareCopied(false), 2000)
    })
  }

  if (!user) return <Navigate to="/auth" replace />

  const myEntry            = entries.find((e) => e.login === user.login)
  const myRank             = myEntry?.rank ?? null
  const totalParticipants  = entries.length
  const predictionPoints   = myEntry?.predictionPoints ?? 0

  const EMPTY_DAY_FALLBACK = { roster: [] as Player[], captainId: null as number | null, totalPoints: 0 }
  const day1 = days[1] ?? EMPTY_DAY_FALLBACK
  const day2 = days[2] ?? EMPTY_DAY_FALLBACK

  const fantasyTotal = day1.totalPoints + day2.totalPoints

  // Compute Day 1 → Day 2 diff (only when both days have players)
  const rosterDiff = useMemo(() => {
    if (day1.roster.length === 0 || day2.roster.length === 0) return null
    const ids1 = new Set(day1.roster.map((p) => p.id))
    const ids2 = new Set(day2.roster.map((p) => p.id))
    const added   = day2.roster.filter((p) => !ids1.has(p.id))
    const removed = day1.roster.filter((p) => !ids2.has(p.id))
    const captain1 = day1.captainId
    const captain2 = day2.captainId
    const captainChanged = captain1 !== captain2
    return { added, removed, captainChanged, captain1, captain2 }
  }, [day1, day2])

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 md:p-6 max-w-5xl mx-auto space-y-6"
    >
      {/* ── Header ── */}
      <div className="flex items-center gap-4">
        <img
          src={user.avatar}
          alt={user.login}
          className="w-16 h-16 rounded-2xl border border-cyan/30"
          onError={(e) => { e.currentTarget.style.display = 'none' }}
        />
        <div className="flex-1 min-w-0">
          <h1 className="text-3xl font-black truncate">{user.login}</h1>
          <div className="flex items-center flex-wrap gap-2 mt-0.5">
            <span className={`text-sm font-semibold ${user.role === 'admin' ? 'text-orange' : 'text-green-400'}`}>
              {user.role === 'admin' ? t('profile_admin_badge') : t('profile_player_badge')}
            </span>
            {myRank !== null && totalParticipants > 0 && (
              <span className="flex items-center gap-1 text-sm font-bold text-yellow-300">
                <Trophy size={13} />
                #{myRank} {t('of')} {totalParticipants}
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={handleExportPng}
            disabled={exporting}
            className="flex items-center gap-2 px-3 py-2 rounded-2xl border border-white/10 bg-white/5 text-white/50 text-sm hover:text-white hover:bg-white/10 transition-all disabled:opacity-40"
          >
            <Download size={14} />
            <span className="hidden sm:inline">{exporting ? t('profile_exporting') : t('profile_export_png')}</span>
          </button>
          <button
            onClick={handleShare}
            className="flex items-center gap-2 px-3 py-2 rounded-2xl border border-white/10 bg-white/5 text-white/50 text-sm hover:text-white hover:bg-white/10 transition-all"
          >
            {shareCopied
              ? <><Check size={14} className="text-green-400" /> {t('profile_copied')}</>
              : <><Share2 size={14} /> {t('profile_share_btn')}</>
            }
          </button>
        </div>
      </div>

      {/* ── Score summary ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-yellow-400/20 bg-yellow-400/5 p-4 text-center">
          <div className="text-xs text-white/40 mb-1">{t('profile_fantasy_d1')}</div>
          <div className="text-2xl font-black text-yellow-300">{day1.totalPoints.toFixed(1)}</div>
        </div>
        <div className="rounded-2xl border border-yellow-400/20 bg-yellow-400/5 p-4 text-center">
          <div className="text-xs text-white/40 mb-1">{t('profile_fantasy_d2')}</div>
          <div className="text-2xl font-black text-yellow-300">{day2.totalPoints.toFixed(1)}</div>
        </div>
        <div className="rounded-2xl border border-orange/20 bg-orange/5 p-4 text-center">
          <div className="text-xs text-white/40 mb-1 flex items-center justify-center gap-1">
            <Trophy size={10} /> {t('profile_total_label')}
          </div>
          <div className="text-2xl font-black text-orange">{fantasyTotal.toFixed(1)}</div>
        </div>
        <div className="rounded-2xl border border-purple-500/20 bg-purple-500/5 p-4 text-center">
          <div className="text-xs text-white/40 mb-1 flex items-center justify-center gap-1">
            <Target size={10} /> {t('profile_pred_label')}
          </div>
          <div className="text-2xl font-black text-purple-400">{predictionPoints.toFixed(0)}</div>
        </div>
      </div>

      {/* ── Fantasy rosters ── */}
      <section ref={rosterRef}>
        <h2 className="text-xl font-black mb-3 flex items-center gap-2">
          <Star size={18} className="text-yellow-400" />
          {t('profile_rosters_title')}
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          <DayRosterCard
            day={1}
            roster={day1.roster}
            captainId={day1.captainId}
            totalPoints={day1.totalPoints}
          />
          <DayRosterCard
            day={2}
            roster={day2.roster}
            captainId={day2.captainId}
            totalPoints={day2.totalPoints}
          />
        </div>
      </section>

      {/* ── Day 1 → Day 2 diff ── */}
      {rosterDiff && (rosterDiff.added.length > 0 || rosterDiff.removed.length > 0 || rosterDiff.captainChanged) && (
        <section>
          <h2 className="text-xl font-black mb-3 flex items-center gap-2">
            <ArrowRight size={18} className="text-cyan" />
            {t('profile_diff_title')}
          </h2>
          <div className="rounded-3xl border border-white/5 bg-black/20 p-4 flex flex-wrap gap-3">
            {rosterDiff.removed.map((p) => (
              <div key={p.id} className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border border-red-500/20 bg-red-500/5 text-sm text-red-400">
                <Minus size={11} className="flex-shrink-0" />
                <span className="font-semibold truncate max-w-[100px]">{p.nickname}</span>
              </div>
            ))}
            {rosterDiff.added.map((p) => (
              <div key={p.id} className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border border-green-500/20 bg-green-500/5 text-sm text-green-400">
                <Plus size={11} className="flex-shrink-0" />
                <span className="font-semibold truncate max-w-[100px]">{p.nickname}</span>
              </div>
            ))}
            {rosterDiff.captainChanged && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border border-yellow-400/20 bg-yellow-400/5 text-sm text-yellow-300">
                <Crown size={11} className="flex-shrink-0" />
                <span className="font-semibold">
                  {day2.roster.find((p) => p.id === rosterDiff.captain2)?.nickname ?? '?'}
                </span>
                <span className="text-yellow-400/50 text-xs">{t('profile_new_captain')}</span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── Prediction score breakdown ── */}
      <section>
        <h2 className="text-xl font-black mb-3 flex items-center gap-2">
          <Target size={18} className="text-purple-400" />
          {t('profile_pred_section')}
        </h2>
        <PredictionScorePanel />
      </section>
    </motion.div>
  )
}
