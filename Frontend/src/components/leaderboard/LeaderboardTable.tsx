import { useState, useMemo, useCallback } from 'react'
import { Crown, Medal, ChevronDown, Shield, Trophy } from 'lucide-react'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import type { LeaderboardEntry } from '../../store/leaderboardStore'
import { useUserStore } from '../../store/userStore'
import { usePredictionsStore, selectBracketPicks } from '../../store/predictionsStore'
import { getUserRoster, type UserRosterDay } from '../../services/leaderboard/leaderboardApi'
import { teams } from '../../data/teams'
import { useT } from '../../i18n'

// ── Rank icon ─────────────────────────────────────────────────────

function RankIcon({ rank }: { rank: number }) {
  if (rank === 1) return (
    <div
      className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 shadow-[0_0_10px_rgba(251,191,36,0.4)]"
      style={{ background: 'radial-gradient(circle at 38% 32%, #FFE566, #FFB800 55%, #7A5000)' }}
    >
      <Crown size={13} className="text-black/60" />
    </div>
  )
  if (rank === 2) return (
    <div
      className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
      style={{ background: 'radial-gradient(circle at 38% 32%, #F4F4F4, #C0C0C0 55%, #606060)' }}
    >
      <Medal size={13} className="text-black/50" />
    </div>
  )
  if (rank === 3) return (
    <div
      className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
      style={{ background: 'radial-gradient(circle at 38% 32%, #E8A87C, #CD7F32 55%, #6B3A10)' }}
    >
      <Medal size={13} className="text-black/50" />
    </div>
  )
  return <span className="text-white/30 text-sm font-mono w-7 text-center">#{rank}</span>
}

// ── Roster day panel ──────────────────────────────────────────────

function RosterDayCard({ day }: { day: UserRosterDay }) {
  const { t } = useT()
  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/5 p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-white/30">
          {t('day_n', { n: String(day.day) })}
        </span>
        <span className="text-[10px] font-semibold text-cyan/60 tabular-nums">
          {day.total_pts.toFixed(1)} pts
        </span>
      </div>
      <div className="space-y-1.5">
        {day.players.map((p) => (
          <div
            key={p.id}
            className={`flex items-center gap-2 text-sm ${
              p.is_captain ? 'text-orange font-bold' : 'text-white/60'
            }`}
          >
            {p.is_captain
              ? <Shield size={11} className="text-orange flex-shrink-0" />
              : <span className="w-[11px] inline-block flex-shrink-0" />
            }
            <span className="truncate">{p.nickname}</span>
            {p.is_captain && (
              <span className="text-[9px] text-orange/60 font-semibold flex-shrink-0">КАП</span>
            )}
          </div>
        ))}
        {day.players.length === 0 && (
          <div className="text-xs text-white/20">{t('lb_no_players')}</div>
        )}
      </div>
    </div>
  )
}

function RosterPanel({ roster }: { roster: UserRosterDay[] }) {
  const { t } = useT()
  if (roster.length === 0) {
    return (
      <div className="px-4 pb-4 pt-2 text-xs text-white/30">
        {t('lb_not_submitted')}
      </div>
    )
  }
  return (
    <div className="px-4 pb-4 pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
      {roster.map((day) => (
        <RosterDayCard key={day.day} day={day} />
      ))}
    </div>
  )
}

// ── Single leaderboard row ────────────────────────────────────────

interface RowProps {
  entry:               LeaderboardEntry
  position:            number
  activeTab:           string
  isExpanded:          boolean
  onToggle:            () => void
  rosterData:          UserRosterDay[] | null
  rosterLoading:       boolean
  rosterError:         boolean
  isMe:                boolean
  /** Local champion pick for the current user — used as fallback when API returns null (stale cache). */
  localChampionPickId: number | null
}

function Row({
  entry, position, activeTab,
  isExpanded, onToggle,
  rosterData, rosterLoading, rosterError,
  isMe,
  localChampionPickId,
}: RowProps) {
  const { t } = useT()
  const isTop3          = position <= 3
  const isPredictionsTab = activeTab === 'predictions'
  const canExpand       = !isPredictionsTab

  return (
    <div
      className={`rounded-2xl border transition-all overflow-hidden ${
        isMe
          ? 'border-cyan/40 bg-cyan/5 shadow-[0_0_0_1px_rgba(0,229,255,0.15)]'
          : isTop3
            ? 'border-yellow-400/20 bg-yellow-400/5'
            : isExpanded
              ? 'border-cyan/20 bg-white/[0.02]'
              : 'border-white/5 bg-white/[0.02]'
      }`}
    >
      {/* ── Row header (clickable) ── */}
      <button
        onClick={canExpand ? onToggle : undefined}
        disabled={!canExpand}
        className={`w-full flex items-center gap-4 p-4 text-left transition-all ${
          canExpand ? 'cursor-pointer hover:bg-white/5' : 'cursor-default'
        }`}
      >
        {/* Rank */}
        <div className="w-8 flex justify-center flex-shrink-0">
          <RankIcon rank={position} />
        </div>

        {/* Avatar */}
        <img
          src={entry.avatar}
          alt={entry.login}
          className="w-10 h-10 rounded-full border border-white/10 bg-white/10 flex-shrink-0"
          onError={(e) => { e.currentTarget.style.display = 'none' }}
        />

        {/* Name + captain */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-bold truncate">{entry.login}</span>
            {isMe && (
              <span className="text-[10px] font-black text-cyan bg-cyan/15 border border-cyan/25 px-1.5 py-0.5 rounded-md flex-shrink-0">
                {t('lb_me')}
              </span>
            )}
          </div>
          {!isPredictionsTab && entry.captainNickname && (
            <div className="text-xs text-white/30 truncate">⚔ {entry.captainNickname}</div>
          )}
        </div>

        {/* Points */}
        {isPredictionsTab ? (
          <div className="text-right flex-shrink-0 space-y-0.5">
            <div className="text-xs text-white/30">{t('lb_tab_preds')}</div>
            <div className="text-xl font-black text-purple-400">
              {entry.predictionPoints.toFixed(0)}
            </div>
            {/* Champion pick — prefer API value, fall back to local store for current user */}
            {(() => {
              const pickId = entry.championPickId ?? (isMe ? localChampionPickId : null)
              const team = pickId != null
                ? teams.find((t) => t.id === pickId) ?? null
                : null
              return team ? (
                <div className="flex items-center justify-end gap-1 text-[10px] text-yellow-400/80 font-semibold">
                  <Trophy size={9} />
                  {team.name}
                </div>
              ) : (
                <div className="text-[10px] text-white/20">{t('lb_no_pick')}</div>
              )
            })()}
          </div>
        ) : (
          <>
            <div className="hidden sm:flex gap-6 text-sm">
              <div className="text-center">
                <div className="text-xs text-white/30">{t('day1')}</div>
                <div className={`font-semibold ${activeTab === 'day1' ? 'text-cyan' : 'text-white'}`}>
                  {entry.day1Points.toFixed(1)}
                </div>
              </div>
              <div className="text-center">
                <div className="text-xs text-white/30">{t('day2')}</div>
                <div className={`font-semibold ${activeTab === 'day2' ? 'text-cyan' : 'text-white'}`}>
                  {entry.day2Points.toFixed(1)}
                </div>
              </div>
            </div>
            <div className="text-right flex-shrink-0">
              <div className="text-xs text-white/30">{t('total')}</div>
              <div className="text-xl font-black text-cyan">{entry.totalPoints.toFixed(1)}</div>
            </div>
          </>
        )}

        {/* Expand chevron */}
        {canExpand && (
          <ChevronDown
            size={16}
            className={`text-white/30 flex-shrink-0 transition-transform duration-200 ${
              isExpanded ? 'rotate-180' : ''
            }`}
          />
        )}
      </button>

      {/* ── Expanded roster panel ── */}
      {isExpanded && (
        <div className="border-t border-white/5">
          {rosterLoading && (
            <div className="px-4 pb-4 pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-28 rounded-xl bg-white/[0.03] animate-pulse" />
              ))}
            </div>
          )}
          {!rosterLoading && rosterError && (
            <div className="px-4 pb-3 pt-2 text-xs text-red-400">
              {t('lb_roster_error')}
            </div>
          )}
          {!rosterLoading && !rosterError && rosterData !== null && (
            <RosterPanel roster={rosterData} />
          )}
        </div>
      )}
    </div>
  )
}

// ── Table ─────────────────────────────────────────────────────────

interface LeaderboardTableProps {
  /** Filter entries by login substring (case-insensitive). */
  search?: string
  /** When true, only show users who have at least one submitted roster. */
  rosterOnly?: boolean
}

export default function LeaderboardTable({ search = '', rosterOnly = false }: LeaderboardTableProps) {
  const { t }        = useT()
  const entries      = useLeaderboardStore((s) => s.entries)
  const activeTab    = useLeaderboardStore((s) => s.activeTab)
  const currentUser  = useUserStore((s) => s.user)
  const currentLogin = currentUser?.login.toLowerCase() ?? null

  // Local champion pick — used as fallback for the current user's row when the
  // API returns null (e.g. stale Redis cache right after a new deployment).
  const myBracketPicks      = usePredictionsStore(selectBracketPicks)
  const myLocalChampionPickId: number | null = (myBracketPicks['gf1'] as number | undefined) ?? null

  // Expand / roster state — all local
  const [expandedId,    setExpandedId]    = useState<string | null>(null)
  const [rosterCache,   setRosterCache]   = useState<Record<string, UserRosterDay[]>>({})
  const [loadingIds,    setLoadingIds]    = useState<Set<string>>(new Set())
  // Map userId → timestamp of last fetch error, so we can retry after 30 seconds.
  const [errorTimestamps, setErrorTimestamps] = useState<Record<string, number>>({})

  const sorted = useMemo(() => {
    const q = search.toLowerCase().trim()
    const filtered = entries.filter((e) => {
      if (q && !e.login.toLowerCase().includes(q)) return false
      if (rosterOnly && !e.hasDay1 && !e.hasDay2) return false
      return true
    })
    return [...filtered].sort((a, b) => {
      if (activeTab === 'day1')        return b.day1Points       - a.day1Points
      if (activeTab === 'day2')        return b.day2Points       - a.day2Points
      if (activeTab === 'predictions') return b.predictionPoints - a.predictionPoints
      return b.totalPoints - a.totalPoints
    })
  }, [entries, activeTab, search, rosterOnly])

  const handleToggle = useCallback(async (userId: string) => {
    // Collapse if already open
    if (expandedId === userId) {
      setExpandedId(null)
      return
    }
    setExpandedId(userId)

    // Already successfully loaded — no need to fetch again
    if (rosterCache[userId] !== undefined) return

    // Errored: allow retry after 30 seconds
    const lastError = errorTimestamps[userId]
    if (lastError && Date.now() - lastError < 30_000) return

    // Fetch roster for this user
    setLoadingIds((prev) => new Set(prev).add(userId))
    try {
      const data = await getUserRoster(userId)
      setRosterCache((prev) => ({ ...prev, [userId]: data }))
      // Clear error timestamp on success
      setErrorTimestamps((prev) => { const s = { ...prev }; delete s[userId]; return s })
    } catch {
      setErrorTimestamps((prev) => ({ ...prev, [userId]: Date.now() }))
    } finally {
      setLoadingIds((prev) => { const s = new Set(prev); s.delete(userId); return s })
    }
  }, [expandedId, rosterCache, errorTimestamps])

  if (sorted.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-white/30">
        {search
          ? t('lb_search_empty', { q: search })
          : t('lb_empty')}
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {sorted.map((entry, idx) => {
        const isMe = currentLogin !== null && entry.login.toLowerCase() === currentLogin
        return (
          <Row
            key={entry.id}
            entry={entry}
            position={idx + 1}
            activeTab={activeTab}
            isExpanded={expandedId === entry.id}
            onToggle={() => handleToggle(entry.id)}
            rosterData={rosterCache[entry.id] ?? null}
            rosterLoading={loadingIds.has(entry.id)}
            rosterError={entry.id in errorTimestamps}
            isMe={isMe}
            localChampionPickId={isMe ? myLocalChampionPickId : null}
          />
        )
      })}
    </div>
  )
}
