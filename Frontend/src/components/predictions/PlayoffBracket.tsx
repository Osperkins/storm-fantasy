import { useShallow } from 'zustand/react/shallow'
import { getQualifiedTeams } from '../../services/predictions/getQualifiedTeams'
import { usePredictionsStore, selectGroupPlacements, selectBracketPicks } from '../../store/predictionsStore'
import { teams } from '../../data/teams'
import type { Team } from '../../types/prediction'

function teamById(id: number | null | undefined): Team | null {
  if (!id) return null
  return teams.find((t) => t.id === id) ?? null
}

interface MatchCardProps {
  matchId: string
  teamA: Team | null
  teamB: Team | null
  winnerId: number | null
  onPick: (matchId: string, teamId: number) => void
  label?: string
}

function MatchCard({ matchId, teamA, teamB, winnerId, onPick, label }: MatchCardProps) {
  const bothKnown = teamA && teamB
  const neitherKnown = !teamA && !teamB

  return (
    <div className="rounded-2xl border border-white/5 bg-white/[0.03] overflow-hidden">
      {label && (
        <div className="px-3 pt-2 pb-1 text-[10px] font-bold text-white/30 uppercase tracking-wider">
          {label}
        </div>
      )}

      {neitherKnown ? (
        <div className="px-3 py-4 text-sm text-white/20 text-center">TBD</div>
      ) : (
        <>
          <TeamSlot team={teamA} isWinner={!!teamA && winnerId === teamA.id} canPick={!!bothKnown} onPick={() => teamA && onPick(matchId, teamA.id)} />
          <div className="h-px bg-white/5" />
          <TeamSlot team={teamB} isWinner={!!teamB && winnerId === teamB.id} canPick={!!bothKnown} onPick={() => teamB && onPick(matchId, teamB.id)} />
        </>
      )}
    </div>
  )
}

interface TeamSlotProps {
  team: Team | null
  isWinner: boolean
  canPick: boolean
  onPick: () => void
}

function TeamSlot({ team, isWinner, canPick, onPick }: TeamSlotProps) {
  if (!team) {
    return (
      <div className="flex items-center gap-2 px-3 py-2.5">
        <div className="w-6 h-6 rounded-lg bg-white/5 flex-shrink-0" />
        <span className="text-sm text-white/20">TBD</span>
      </div>
    )
  }

  return (
    <button
      onClick={canPick ? onPick : undefined}
      disabled={!canPick}
      className={`
        w-full flex items-center gap-2 px-3 py-2.5 text-left transition-all
        ${canPick ? 'cursor-pointer' : 'cursor-default'}
        ${isWinner ? 'bg-cyan/10 hover:bg-cyan/15' : canPick ? 'hover:bg-white/5' : ''}
      `}
    >
      <img
        src={team.logo}
        alt={team.name}
        className="w-6 h-6 rounded-lg object-cover bg-white/10 flex-shrink-0"
      />
      <span className={`text-sm font-bold truncate flex-1 ${isWinner ? 'text-cyan' : ''}`}>
        {team.name}
      </span>
      {isWinner && (
        <span className="text-[10px] font-semibold text-cyan flex-shrink-0">WINS</span>
      )}
    </button>
  )
}

export default function PlayoffBracket() {
  const { groupPlacements, bracketPicks, setBracketPick } = usePredictionsStore(
    useShallow((s) => ({
      groupPlacements: selectGroupPlacements(s),
      bracketPicks: selectBracketPicks(s),
      setBracketPick: s.setBracketPick,
    }))
  )

  const qualified = getQualifiedTeams(groupPlacements)
  const groupsDone = Object.values(groupPlacements).filter((v) => v > 0).length === 8

  // QF matchups from group stage results
  const qfMatches = [
    { id: 'qf1', teamA: qualified.A1 as Team | null, teamB: qualified.B2 as Team | null, label: 'QF 1' },
    { id: 'qf2', teamA: qualified.B1 as Team | null, teamB: qualified.A2 as Team | null, label: 'QF 2' },
    { id: 'qf3', teamA: qualified.C1 as Team | null, teamB: qualified.D2 as Team | null, label: 'QF 3' },
    { id: 'qf4', teamA: qualified.D1 as Team | null, teamB: qualified.C2 as Team | null, label: 'QF 4' },
  ]

  // SF participants inferred from QF winner picks
  const sfMatches = [
    { id: 'sf1', teamA: teamById(bracketPicks['qf1']), teamB: teamById(bracketPicks['qf2']), label: 'SF 1' },
    { id: 'sf2', teamA: teamById(bracketPicks['qf3']), teamB: teamById(bracketPicks['qf4']), label: 'SF 2' },
  ]

  // GF participants inferred from SF winner picks
  const gfMatch = { id: 'gf1', teamA: teamById(bracketPicks['sf1']), teamB: teamById(bracketPicks['sf2']), label: 'Grand Final' }

  const totalPicks = ['qf1', 'qf2', 'qf3', 'qf4', 'sf1', 'sf2', 'gf1'].filter(
    (id) => bracketPicks[id]
  ).length

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 backdrop-blur-xl p-5 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-black">Playoffs</h2>
          <p className="mt-1 text-sm text-white/40">
            {groupsDone
              ? 'Click a team to pick the winner of each match'
              : 'Complete group stage picks to unlock QF matchups'}
          </p>
        </div>
        <span className="text-xs text-white/40 font-medium">{totalPicks}/7 picks</span>
      </div>

      {!groupsDone && (
        <div className="mb-5 rounded-2xl border border-orange/20 bg-orange/5 px-4 py-3 text-sm text-orange/80">
          Fill in all group stage placements first — QF matchups will appear automatically.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Quarterfinals */}
        <div className="space-y-3">
          <div className="text-xs font-bold text-cyan uppercase tracking-wider mb-1">Quarterfinals</div>
          {qfMatches.map((m) => (
            <MatchCard key={m.id} matchId={m.id} teamA={m.teamA} teamB={m.teamB} winnerId={bracketPicks[m.id] ?? null} onPick={setBracketPick} label={m.label} />
          ))}
        </div>

        {/* Semifinals */}
        <div className="space-y-3">
          <div className="text-xs font-bold text-cyan uppercase tracking-wider mb-1">Semifinals</div>
          {sfMatches.map((m) => (
            <MatchCard key={m.id} matchId={m.id} teamA={m.teamA} teamB={m.teamB} winnerId={bracketPicks[m.id] ?? null} onPick={setBracketPick} label={m.label} />
          ))}
        </div>

        {/* Grand Final */}
        <div className="space-y-3">
          <div className="text-xs font-bold text-orange uppercase tracking-wider mb-1">Grand Final</div>
          <MatchCard matchId={gfMatch.id} teamA={gfMatch.teamA} teamB={gfMatch.teamB} winnerId={bracketPicks[gfMatch.id] ?? null} onPick={setBracketPick} label={gfMatch.label} />
        </div>
      </div>
    </div>
  )
}
