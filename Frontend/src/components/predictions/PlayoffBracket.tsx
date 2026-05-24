import { useShallow } from 'zustand/react/shallow'
import { getQualifiedTeams } from '../../services/predictions/getQualifiedTeams'
import { usePredictionsStore, selectGroupPlacements, selectBracketPicks } from '../../store/predictionsStore'
import { teams } from '../../data/teams'
import type { Team } from '../../types/prediction'

function teamById(id: number | null | undefined): Team | null {
  if (!id) return null
  return teams.find((t) => t.id === id) ?? null
}

// ── MatchCard ─────────────────────────────────────────────────────

interface MatchCardProps {
  matchId: string
  teamA:   Team | null
  teamB:   Team | null
  winnerId: number | null
  onPick:  (matchId: string, teamId: number) => void
  label?:  string
}

function MatchCard({ matchId, teamA, teamB, winnerId, onPick, label }: MatchCardProps) {
  const bothKnown   = teamA && teamB
  const neitherKnown = !teamA && !teamB

  return (
    <div className="rounded-2xl border border-white/8 bg-white/[0.03] overflow-hidden">
      {label && (
        <div className="px-3 pt-2 pb-0.5 text-[10px] font-bold text-white/25 uppercase tracking-wider">
          {label}
        </div>
      )}
      {neitherKnown ? (
        <div className="px-3 py-4 text-xs text-white/20 text-center">TBD</div>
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

// ── TeamSlot ──────────────────────────────────────────────────────

interface TeamSlotProps {
  team:    Team | null
  isWinner: boolean
  canPick: boolean
  onPick:  () => void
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
      <img src={team.logo} alt={team.name}
        className="w-6 h-6 rounded-lg object-cover bg-white/10 flex-shrink-0" />
      <span className={`text-sm font-bold truncate flex-1 ${isWinner ? 'text-cyan' : ''}`}>
        {team.name}
      </span>
      {isWinner && <span className="text-[10px] font-semibold text-cyan flex-shrink-0">WINS</span>}
    </button>
  )
}

// ── Main bracket ─────────────────────────────────────────────────

export default function PlayoffBracket({ disabled = false }: { disabled?: boolean }) {
  const { groupPlacements, bracketPicks, setBracketPick } = usePredictionsStore(
    useShallow((s) => ({
      groupPlacements: selectGroupPlacements(s),
      bracketPicks:    selectBracketPicks(s),
      setBracketPick:  s.setBracketPick,
    }))
  )
  const pick = disabled ? () => {} : setBracketPick

  const qualified  = getQualifiedTeams(groupPlacements)
  const groupsDone = Object.values(groupPlacements).filter((v) => v > 0).length === 8

  const qfMatches = [
    { id: 'qf1', teamA: qualified.A1 as Team | null, teamB: qualified.D2 as Team | null, label: 'ЧФ 1 · 1A vs 2D' },
    { id: 'qf2', teamA: qualified.B1 as Team | null, teamB: qualified.C2 as Team | null, label: 'ЧФ 2 · 1B vs 2C' },
    { id: 'qf3', teamA: qualified.C1 as Team | null, teamB: qualified.B2 as Team | null, label: 'ЧФ 3 · 1C vs 2B' },
    { id: 'qf4', teamA: qualified.D1 as Team | null, teamB: qualified.A2 as Team | null, label: 'ЧФ 4 · 1D vs 2A' },
  ]

  const sfMatches = [
    { id: 'sf1', teamA: teamById(bracketPicks['qf1']), teamB: teamById(bracketPicks['qf2']), label: 'ПФ 1' },
    { id: 'sf2', teamA: teamById(bracketPicks['qf3']), teamB: teamById(bracketPicks['qf4']), label: 'ПФ 2' },
  ]

  const gfMatch = {
    id: 'gf1',
    teamA: teamById(bracketPicks['sf1']),
    teamB: teamById(bracketPicks['sf2']),
    label: 'Финал',
  }

  const totalPicks = ['qf1','qf2','qf3','qf4','sf1','sf2','gf1'].filter((id) => bracketPicks[id]).length

  return (
    <div className={`rounded-3xl border border-white/5 bg-black/20 backdrop-blur-xl p-5 max-w-5xl mx-auto ${disabled ? 'pointer-events-none' : ''}`}>

      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-2xl font-black">Плей-офф</h2>
          <p className="mt-1 text-sm text-white/40">
            {disabled
              ? 'Прогнозирование закрыто — турнир начался'
              : groupsDone
                ? 'Нажми на команду — выбери победителя матча'
                : 'Сначала заполни групповую стадию'}
          </p>
        </div>
        <span className="text-xs text-white/40 font-medium tabular-nums">{totalPicks}/7 пиков</span>
      </div>

      {disabled && (
        <div className="mb-5 rounded-2xl border border-red-400/20 bg-red-400/5 px-4 py-3 text-sm text-red-300/80 text-center font-semibold">
          🔒 Приём прогнозов закрыт — турнир начался
        </div>
      )}

      {!disabled && !groupsDone && (
        <div className="mb-5 rounded-2xl border border-orange/20 bg-orange/5 px-4 py-3 text-sm text-orange/80">
          Заполни места в группах — матчи ЧФ появятся автоматически.
        </div>
      )}

      {/* ══════════════════════════════════════════
          MOBILE  — простой вертикальный стек
          ══════════════════════════════════════════ */}
      <div className="flex flex-col gap-5 md:hidden">

        <div>
          <div className="text-[10px] font-black text-cyan/70 uppercase tracking-wider mb-2">Четвертьфинал</div>
          <div className="flex flex-col gap-2">
            {qfMatches.map((m) => (
              <MatchCard key={m.id} matchId={m.id} teamA={m.teamA} teamB={m.teamB}
                winnerId={bracketPicks[m.id] ?? null} onPick={pick} label={m.label} />
            ))}
          </div>
        </div>

        <div>
          <div className="text-[10px] font-black text-cyan/70 uppercase tracking-wider mb-2">Полуфинал</div>
          <div className="flex flex-col gap-2">
            {sfMatches.map((m) => (
              <MatchCard key={m.id} matchId={m.id} teamA={m.teamA} teamB={m.teamB}
                winnerId={bracketPicks[m.id] ?? null} onPick={pick} label={m.label} />
            ))}
          </div>
        </div>

        <div>
          <div className="text-[10px] font-black text-orange/70 uppercase tracking-wider mb-2">Гранд Финал</div>
          <MatchCard matchId={gfMatch.id} teamA={gfMatch.teamA} teamB={gfMatch.teamB}
            winnerId={bracketPicks[gfMatch.id] ?? null} onPick={pick} label={gfMatch.label} />
        </div>

      </div>

      {/* ══════════════════════════════════════════
          DESKTOP — горизонтальная сетка-браткет
          ЧФ  →connector→  ПФ  →connector→  ГФ
          ══════════════════════════════════════════ */}
      <div className="hidden md:block">

        {/* Заголовки колонок */}
        <div className="flex items-end mb-2 text-[10px] font-black uppercase tracking-wider">
          <div className="w-[36%] text-cyan/60">Четвертьфинал</div>
          <div className="w-[5%]" />
          <div className="w-[25%] text-cyan/60">Полуфинал</div>
          <div className="w-[5%]" />
          <div className="w-[29%] text-orange/70">Гранд Финал</div>
        </div>

        {/* Сетка */}
        <div className="flex min-h-[420px]">

          {/* ── Четвертьфинал ── */}
          <div className="w-[36%] flex flex-col justify-between">
            {/* Верхняя пара → SF1 */}
            <div className="flex flex-col gap-2">
              <MatchCard matchId="qf1" teamA={qfMatches[0].teamA} teamB={qfMatches[0].teamB}
                winnerId={bracketPicks['qf1'] ?? null} onPick={pick} label={qfMatches[0].label} />
              <MatchCard matchId="qf2" teamA={qfMatches[1].teamA} teamB={qfMatches[1].teamB}
                winnerId={bracketPicks['qf2'] ?? null} onPick={pick} label={qfMatches[1].label} />
            </div>
            {/* Нижняя пара → SF2 */}
            <div className="flex flex-col gap-2">
              <MatchCard matchId="qf3" teamA={qfMatches[2].teamA} teamB={qfMatches[2].teamB}
                winnerId={bracketPicks['qf3'] ?? null} onPick={pick} label={qfMatches[2].label} />
              <MatchCard matchId="qf4" teamA={qfMatches[3].teamA} teamB={qfMatches[3].teamB}
                winnerId={bracketPicks['qf4'] ?? null} onPick={pick} label={qfMatches[3].label} />
            </div>
          </div>

          {/* ── Коннектор ЧФ → ПФ ── */}
          <div className="w-[5%] flex flex-col">
            {/* Верхняя пара: линия от QF1+QF2 к SF1 */}
            <div className="flex-1 flex flex-col">
              <div className="flex-1 border-r-2 border-t-2 border-white/[0.12] rounded-tr-xl" />
              <div className="flex-1 border-r-2 border-b-2 border-white/[0.12] rounded-br-xl" />
            </div>
            {/* Нижняя пара: линия от QF3+QF4 к SF2 */}
            <div className="flex-1 flex flex-col">
              <div className="flex-1 border-r-2 border-t-2 border-white/[0.12] rounded-tr-xl" />
              <div className="flex-1 border-r-2 border-b-2 border-white/[0.12] rounded-br-xl" />
            </div>
          </div>

          {/* ── Полуфинал — по центру между парами ── */}
          <div className="w-[25%] flex flex-col">
            {/* SF1 — центр верхней половины */}
            <div className="flex-1 flex items-center py-3">
              <div className="w-full">
                <MatchCard matchId="sf1" teamA={sfMatches[0].teamA} teamB={sfMatches[0].teamB}
                  winnerId={bracketPicks['sf1'] ?? null} onPick={pick} label={sfMatches[0].label} />
              </div>
            </div>
            {/* SF2 — центр нижней половины */}
            <div className="flex-1 flex items-center py-3">
              <div className="w-full">
                <MatchCard matchId="sf2" teamA={sfMatches[1].teamA} teamB={sfMatches[1].teamB}
                  winnerId={bracketPicks['sf2'] ?? null} onPick={pick} label={sfMatches[1].label} />
              </div>
            </div>
          </div>

          {/* ── Коннектор ПФ → ГФ ── */}
          <div className="w-[5%] flex flex-col">
            {/* SF1 → GF: верхняя ветка */}
            <div className="flex-1 border-r-2 border-t-2 border-white/[0.12] rounded-tr-xl" />
            {/* SF2 → GF: нижняя ветка */}
            <div className="flex-1 border-r-2 border-b-2 border-white/[0.12] rounded-br-xl" />
          </div>

          {/* ── Гранд Финал — по центру между ПФ ── */}
          <div className="w-[29%] flex items-center">
            <div className="w-full">
              <MatchCard matchId="gf1" teamA={gfMatch.teamA} teamB={gfMatch.teamB}
                winnerId={bracketPicks['gf1'] ?? null} onPick={pick} label={gfMatch.label} />
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
