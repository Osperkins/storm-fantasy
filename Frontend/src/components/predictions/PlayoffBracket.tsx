/**
 * PlayoffBracket — сетка плей-офф.
 *
 * Структура матчей (кто с кем играет) берётся из bracketConfig.
 * Компонент — чистый view: получает picks из стора, отображает,
 * при клике вызывает setBracketPick (логика — в store).
 */

import { useShallow } from 'zustand/react/shallow'
import { getQualifiedTeams } from '../../services/predictions/getQualifiedTeams'
import { usePredictionsStore, selectGroupPlacements, selectBracketPicks } from '../../store/predictionsStore'
import {
  QF_CONFIG, SF_CONFIG, GF_CONFIG,
  QF_KEYS, SF_KEYS,
} from '../../services/predictions/bracketConfig'
import type { BracketKey, QualifiedMap } from '../../services/predictions/bracketConfig'
import { teams } from '../../data/teams'
import type { Team } from '../../types/prediction'

// ── Хелперы ───────────────────────────────────────────────────────────────────

function teamById(id: number | undefined): Team | null {
  if (!id) return null
  return teams.find((t) => t.id === id) ?? null
}

function teamFromQualified(qualified: QualifiedMap, pos: string): Team | null {
  const entry = (qualified as Record<string, Team | null>)[pos]
  return entry ?? null
}

// ── MatchCard ─────────────────────────────────────────────────────────────────

interface MatchCardProps {
  matchId:  BracketKey
  teamA:    Team | null
  teamB:    Team | null
  winnerId: number | null
  onPick:   (matchId: BracketKey, teamId: number) => void
  label?:   string
  locked?:  boolean
}

function MatchCard({ matchId, teamA, teamB, winnerId, onPick, label, locked = false }: MatchCardProps) {
  const bothKnown    = !!(teamA && teamB) && !locked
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
          <TeamSlot
            team={teamA}
            isWinner={!!teamA && winnerId === teamA.id}
            canPick={bothKnown}
            onPick={() => teamA && onPick(matchId, teamA.id)}
          />
          <div className="h-px bg-white/5" />
          <TeamSlot
            team={teamB}
            isWinner={!!teamB && winnerId === teamB.id}
            canPick={bothKnown}
            onPick={() => teamB && onPick(matchId, teamB.id)}
          />
        </>
      )}
    </div>
  )
}

// ── TeamSlot ──────────────────────────────────────────────────────────────────

interface TeamSlotProps {
  team:     Team | null
  isWinner: boolean
  canPick:  boolean
  onPick:   () => void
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

// ── PlayoffBracket ────────────────────────────────────────────────────────────

export default function PlayoffBracket(
  { qfDisabled = false, lateDisabled = false }:
  { qfDisabled?: boolean; lateDisabled?: boolean }
) {
  const { groupPlacements, bracketPicks, setBracketPick } = usePredictionsStore(
    useShallow((s) => ({
      groupPlacements: selectGroupPlacements(s),
      bracketPicks:    selectBracketPicks(s),
      setBracketPick:  s.setBracketPick,
    }))
  )

  const fullyDisabled = qfDisabled && lateDisabled

  // ── Вычисляем участников матчей из bracketConfig ──────────────────────────

  const qualified = getQualifiedTeams(groupPlacements) as QualifiedMap

  // ЧФ: команды из группового этапа
  const qfMatches = QF_KEYS.map((id) => {
    const { posA, posB, label } = QF_CONFIG[id]
    return {
      matchId:  id,
      teamA:    teamFromQualified(qualified, posA),
      teamB:    teamFromQualified(qualified, posB),
      label,
      winnerId: bracketPicks[id] ?? null,
    }
  })

  // ПФ: победители ЧФ
  const sfMatches = SF_KEYS.map((id) => {
    const { qfA, qfB, label } = SF_CONFIG[id]
    return {
      matchId:  id,
      teamA:    teamById(bracketPicks[qfA]),
      teamB:    teamById(bracketPicks[qfB]),
      label,
      winnerId: bracketPicks[id] ?? null,
    }
  })

  // ГФ: победители ПФ
  const gfMatch = {
    matchId:  'gf1' as BracketKey,
    teamA:    teamById(bracketPicks[GF_CONFIG.sfA]),
    teamB:    teamById(bracketPicks[GF_CONFIG.sfB]),
    label:    GF_CONFIG.label,
    winnerId: bracketPicks['gf1'] ?? null,
  }

  // ── Вспомогательные данные для шапки ────────────────────────────────────
  const groupsDone = Object.values(groupPlacements).filter((v) => v > 0).length === 8
  const totalPicks = [...QF_KEYS, ...SF_KEYS, 'gf1'].filter((id) => bracketPicks[id]).length

  return (
    <div className={`rounded-3xl border border-white/5 bg-black/20 backdrop-blur-xl p-5 max-w-5xl mx-auto ${fullyDisabled ? 'pointer-events-none' : ''}`}>

      {/* ── Шапка ── */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-2xl font-black">Плей-офф</h2>
          <p className="mt-1 text-sm text-white/40">
            {fullyDisabled
              ? 'Прогнозирование закрыто'
              : qfDisabled
                ? 'ЧФ зафиксированы — выбери победителей полуфиналов и финала'
                : groupsDone
                  ? 'Нажми на команду — выбери победителя матча'
                  : 'Сначала заполни групповую стадию'}
          </p>
        </div>
        <span className="text-xs text-white/40 font-medium tabular-nums">{totalPicks}/7 пиков</span>
      </div>

      {fullyDisabled && (
        <div className="mb-5 rounded-2xl border border-red-400/20 bg-red-400/5 px-4 py-3 text-sm text-red-300/80 text-center font-semibold">
          🔒 Приём прогнозов закрыт
        </div>
      )}

      {qfDisabled && !fullyDisabled && (
        <div className="mb-5 rounded-2xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-sm text-amber-200/80 text-center font-semibold">
          🔒 Группа и четвертьфиналы зафиксированы. Полуфиналы и финал можно ставить до начала Дня 2.
        </div>
      )}

      {!qfDisabled && !groupsDone && (
        <div className="mb-5 rounded-2xl border border-orange/20 bg-orange/5 px-4 py-3 text-sm text-orange/80">
          Заполни места в группах — матчи ЧФ появятся автоматически.
        </div>
      )}

      {/* ══════════════════════════════════════════
          МОБИЛЬНАЯ ВЕРСИЯ — вертикальный стек
          ══════════════════════════════════════════ */}
      <div className="flex flex-col gap-5 md:hidden">

        <div>
          <div className="text-[10px] font-black text-cyan/70 uppercase tracking-wider mb-2">Четвертьфинал</div>
          <div className="flex flex-col gap-2">
            {qfMatches.map((m) => (
              <MatchCard key={m.matchId} {...m} onPick={setBracketPick} locked={qfDisabled} />
            ))}
          </div>
        </div>

        <div>
          <div className="text-[10px] font-black text-cyan/70 uppercase tracking-wider mb-2">Полуфинал</div>
          <div className="flex flex-col gap-2">
            {sfMatches.map((m) => (
              <MatchCard key={m.matchId} {...m} onPick={setBracketPick} locked={lateDisabled} />
            ))}
          </div>
        </div>

        <div>
          <div className="text-[10px] font-black text-orange/70 uppercase tracking-wider mb-2">Гранд Финал</div>
          <MatchCard {...gfMatch} onPick={setBracketPick} locked={lateDisabled} />
        </div>

      </div>

      {/* ══════════════════════════════════════════
          ДЕСКТОП — горизонтальная bracket-сетка
          ЧФ → коннектор → ПФ → коннектор → ГФ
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
              <MatchCard {...qfMatches[0]} onPick={setBracketPick} locked={qfDisabled} />
              <MatchCard {...qfMatches[1]} onPick={setBracketPick} locked={qfDisabled} />
            </div>
            {/* Нижняя пара → SF2 */}
            <div className="flex flex-col gap-2">
              <MatchCard {...qfMatches[2]} onPick={setBracketPick} locked={qfDisabled} />
              <MatchCard {...qfMatches[3]} onPick={setBracketPick} locked={qfDisabled} />
            </div>
          </div>

          {/* ── Коннектор ЧФ → ПФ ── */}
          <div className="w-[5%] flex flex-col">
            <div className="flex-1 flex flex-col">
              <div className="flex-1 border-r-2 border-t-2 border-white/[0.12] rounded-tr-xl" />
              <div className="flex-1 border-r-2 border-b-2 border-white/[0.12] rounded-br-xl" />
            </div>
            <div className="flex-1 flex flex-col">
              <div className="flex-1 border-r-2 border-t-2 border-white/[0.12] rounded-tr-xl" />
              <div className="flex-1 border-r-2 border-b-2 border-white/[0.12] rounded-br-xl" />
            </div>
          </div>

          {/* ── Полуфинал ── */}
          <div className="w-[25%] flex flex-col">
            <div className="flex-1 flex items-center py-3">
              <div className="w-full">
                <MatchCard {...sfMatches[0]} onPick={setBracketPick} locked={lateDisabled} />
              </div>
            </div>
            <div className="flex-1 flex items-center py-3">
              <div className="w-full">
                <MatchCard {...sfMatches[1]} onPick={setBracketPick} locked={lateDisabled} />
              </div>
            </div>
          </div>

          {/* ── Коннектор ПФ → ГФ ── */}
          <div className="w-[5%] flex flex-col">
            <div className="flex-1 border-r-2 border-t-2 border-white/[0.12] rounded-tr-xl" />
            <div className="flex-1 border-r-2 border-b-2 border-white/[0.12] rounded-br-xl" />
          </div>

          {/* ── Гранд Финал ── */}
          <div className="w-[29%] flex items-center">
            <div className="w-full">
              <MatchCard {...gfMatch} onPick={setBracketPick} locked={lateDisabled} />
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
