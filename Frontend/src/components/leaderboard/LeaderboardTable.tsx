import { useState, useMemo, useCallback } from 'react'
import { Crown, Medal, ChevronDown, ChevronRight, Shield, Trophy } from 'lucide-react'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import type { LeaderboardEntry } from '../../store/leaderboardStore'
import { useUserStore } from '../../store/userStore'
import { usePredictionsStore, selectBracketPicks } from '../../store/predictionsStore'
import {
  getRosterBreakdown,
  type RosterBreakdown,
  type PlayerBreakdown,
  type MatchBreakdown,
} from '../../services/leaderboard/leaderboardApi'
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

// ── Match-level row ───────────────────────────────────────────────

function MatchRow({ m }: { m: MatchBreakdown }) {
  const changed = Math.abs(m.adjusted_pts - m.base_pts) > 0.01
  const gained  = m.adjusted_pts > m.base_pts

  return (
    <div className="flex items-center gap-2 text-[11px] text-white/35 py-0.5">
      <span className="font-mono text-white/20">#{m.match_id}</span>
      <span className="tabular-nums">{m.base_pts.toFixed(1)}</span>

      {changed && (
        <>
          <ChevronRight size={10} className="text-white/20" />
          <span className={`font-semibold tabular-nums ${gained ? 'text-green-400' : 'text-red-400'}`}>
            {m.adjusted_pts.toFixed(1)}
          </span>
        </>
      )}

      {m.event_met !== null && (
        <span className={m.event_met ? 'text-green-400/80' : 'text-red-400/50'}>
          {m.event_met ? '✓' : '✗'}
        </span>
      )}

      {m.event_source && (
        <span className="text-white/20 ml-0.5">
          {m.event_source === 'manual' ? 'руч.' : m.event_source === 'ai' ? 'AI' : 'авт.'}
        </span>
      )}
    </div>
  )
}

// ── Per-player row with expandable match list ─────────────────────

function PlayerRow({ player }: { player: PlayerBreakdown }) {
  const [open, setOpen] = useState(false)
  const hasMatches = player.matches.length > 0

  const eventColor =
    player.event?.type === 'buff'   ? 'text-green-400 border-green-400/20 bg-green-400/10' :
    player.event?.type === 'debuff' ? 'text-red-400 border-red-400/20 bg-red-400/10' :
                                      'text-white/30 border-white/10 bg-transparent'

  return (
    <div>
      <button
        className={`w-full flex items-center gap-2 py-1 text-sm ${hasMatches ? 'cursor-pointer' : 'cursor-default'}`}
        onClick={() => hasMatches && setOpen((o) => !o)}
        disabled={!hasMatches}
      >
        {/* Captain icon or spacer */}
        {player.is_captain
          ? <Shield size={11} className="text-orange flex-shrink-0" />
          : <span className="w-[11px] inline-block flex-shrink-0" />
        }

        {/* Name */}
        <span className={`flex-1 text-left truncate ${
          player.is_captain ? 'text-orange font-bold' : 'text-white/70'
        }`}>
          {player.player_nickname}
          {player.is_captain && (
            <span className="ml-1 text-[9px] text-orange/50 font-semibold">×2</span>
          )}
        </span>

        {/* Event badge */}
        {player.event && (
          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border flex-shrink-0 ${eventColor}`}>
            {player.event.type === 'buff' ? '+' : player.event.type === 'debuff' ? '−' : ''}
            {player.event.pct}%
          </span>
        )}

        {/* Subtotal */}
        <span className="text-xs tabular-nums text-white/50 flex-shrink-0">
          {player.subtotal.toFixed(1)}
        </span>

        {/* Chevron */}
        {hasMatches && (
          <ChevronDown
            size={11}
            className={`text-white/20 flex-shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          />
        )}
      </button>

      {/* Event description (shown when expanded or always if no matches yet) */}
      {player.event && (open || !hasMatches) && (
        <div className="ml-[19px] mb-1 text-[10px] text-white/25 truncate">
          {player.event.icon} {player.event.desc}
        </div>
      )}

      {/* Match rows */}
      {open && hasMatches && (
        <div className="ml-[19px] border-l border-white/[0.06] pl-2 pb-1">
          {player.matches.map((m) => (
            <MatchRow key={m.match_id} m={m} />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Day card ──────────────────────────────────────────────────────

function RosterDayCard({ day }: { day: RosterBreakdown }) {
  const { t } = useT()
  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/5 p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-white/30">
          {t('day_n', { n: String(day.day) })}
        </span>
        <span className="text-[10px] font-semibold text-cyan/60 tabular-nums">
          {day.total.toFixed(1)} pts
        </span>
      </div>

      {day.players.length === 0 ? (
        <div className="text-xs text-white/20">{t('lb_no_players')}</div>
      ) : (
        <div className="space-y-0.5">
          {day.players.map((p) => (
            <PlayerRow key={p.player_id} player={p} />
          ))}
        </div>
      )}
    </div>
  )
}

function RosterPanel({ breakdown }: { breakdown: RosterBreakdown[] }) {
  const { t } = useT()
  if (breakdown.length === 0) {
    return (
      <div className="px-4 pb-4 pt-2 text-xs text-white/30">
        {t('lb_not_submitted')}
      </div>
    )
  }
  return (
    <div className="px-4 pb-4 pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
      {breakdown.map((day) => (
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
  breakdownData:       RosterBreakdown[] | null
  breakdownLoading:    boolean
  breakdownError:      boolean
  isMe:                boolean
  localChampionPickId: number | null
}

function Row({
  entry, position, activeTab,
  isExpanded, onToggle,
  breakdownData, breakdownLoading, breakdownError,
  isMe,
  localChampionPickId,
}: RowProps) {
  const { t } = useT()
  const isTop3           = position <= 3
  const isPredictionsTab = activeTab === 'predictions'
  const canExpand        = !isPredictionsTab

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
          {/* Under the nickname: nothing on Total, that day's captain on day tabs */}
          {(() => {
            const dayCaptain =
              activeTab === 'day1' ? entry.day1CaptainNickname :
              activeTab === 'day2' ? entry.day2CaptainNickname :
              null
            return dayCaptain ? (
              <div className="text-xs text-white/30 truncate">⚔ {dayCaptain}</div>
            ) : null
          })()}
        </div>

        {/* Points */}
        {isPredictionsTab ? (
          <div className="text-right flex-shrink-0 space-y-0.5">
            <div className="text-xs text-white/30">{t('lb_tab_preds')}</div>
            <div className="text-xl font-black text-purple-400">
              {entry.predictionPoints.toFixed(0)}
            </div>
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

      {/* ── Expanded breakdown panel ── */}
      {isExpanded && (
        <div className="border-t border-white/5">
          {breakdownLoading && (
            <div className="px-4 pb-4 pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-28 rounded-xl bg-white/[0.03] animate-pulse" />
              ))}
            </div>
          )}
          {!breakdownLoading && breakdownError && (
            <div className="px-4 pb-3 pt-2 text-xs text-red-400">
              {t('lb_roster_error')}
            </div>
          )}
          {!breakdownLoading && !breakdownError && breakdownData !== null && (
            <RosterPanel breakdown={breakdownData} />
          )}
        </div>
      )}
    </div>
  )
}

// ── Table ─────────────────────────────────────────────────────────

interface LeaderboardTableProps {
  search?:    string
  rosterOnly?: boolean
}

export default function LeaderboardTable({ search = '', rosterOnly = false }: LeaderboardTableProps) {
  const { t }        = useT()
  const entries      = useLeaderboardStore((s) => s.entries)
  const activeTab    = useLeaderboardStore((s) => s.activeTab)
  const currentUser  = useUserStore((s) => s.user)
  const currentLogin = currentUser?.login.toLowerCase() ?? null

  const myBracketPicks       = usePredictionsStore(selectBracketPicks)
  const myLocalChampionPickId: number | null = (myBracketPicks['gf1'] as number | undefined) ?? null

  // Breakdown state (replaces old rosterCache)
  const [expandedId,      setExpandedId]      = useState<string | null>(null)
  const [breakdownCache,  setBreakdownCache]  = useState<Record<string, RosterBreakdown[]>>({})
  const [loadingIds,      setLoadingIds]      = useState<Set<string>>(new Set())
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

  const handleToggle = useCallback(async (userId: string, entry: LeaderboardEntry) => {
    if (expandedId === userId) {
      setExpandedId(null)
      return
    }
    setExpandedId(userId)

    // Already loaded
    if (breakdownCache[userId] !== undefined) return

    // Errored: retry after 30 s
    const lastError = errorTimestamps[userId]
    if (lastError && Date.now() - lastError < 30_000) return

    setLoadingIds((prev) => new Set(prev).add(userId))
    try {
      // Fetch breakdown for the days this user has actually submitted
      const fetches: Promise<RosterBreakdown | null>[] = [
        entry.hasDay1 ? getRosterBreakdown(userId, 1) : Promise.resolve(null),
        entry.hasDay2 ? getRosterBreakdown(userId, 2) : Promise.resolve(null),
      ]
      const [bd1, bd2] = await Promise.all(fetches)
      const results = [bd1, bd2].filter((x): x is RosterBreakdown => x !== null && x.players.length > 0)
      setBreakdownCache((prev) => ({ ...prev, [userId]: results }))
      setErrorTimestamps((prev) => { const s = { ...prev }; delete s[userId]; return s })
    } catch {
      setErrorTimestamps((prev) => ({ ...prev, [userId]: Date.now() }))
    } finally {
      setLoadingIds((prev) => { const s = new Set(prev); s.delete(userId); return s })
    }
  }, [expandedId, breakdownCache, errorTimestamps])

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
            onToggle={() => handleToggle(entry.id, entry)}
            breakdownData={breakdownCache[entry.id] ?? null}
            breakdownLoading={loadingIds.has(entry.id)}
            breakdownError={entry.id in errorTimestamps}
            isMe={isMe}
            localChampionPickId={isMe ? myLocalChampionPickId : null}
          />
        )
      })}
    </div>
  )
}
