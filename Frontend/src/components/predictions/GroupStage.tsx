/**
 * GroupStage — компонент выбора первого и второго места в каждой группе.
 *
 * Вся бизнес-логика (swap, toggle-off, каскадный сброс bracket) —
 * в predictionsStore.setGroupPlacement. Здесь только рендер.
 */

import { useShallow } from 'zustand/react/shallow'
import { generateGroups } from '../../services/predictions/generateGroups'
import { usePredictionsStore, selectGroupPlacements } from '../../store/predictionsStore'
import TeamCard from './TeamCard'

const PLACES  = [1, 2] as const
const LABELS: Record<number, string> = {
  1: '1st Seed — Advances',
  2: '2nd Seed — Advances',
}

// generateGroups() — чистая функция от статичных данных; вызываем вне компонента
const GROUPS = generateGroups()

// ── Компонент ─────────────────────────────────────────────────────────────────

export default function GroupStage({ disabled = false }: { disabled?: boolean }) {
  const { groupPlacements, setGroupPlacement } = usePredictionsStore(
    useShallow((s) => ({
      groupPlacements:   selectGroupPlacements(s),
      setGroupPlacement: s.setGroupPlacement,
    }))
  )

  return (
    <div className={`grid grid-cols-1 lg:grid-cols-2 gap-4 ${disabled ? 'pointer-events-none opacity-60' : ''}`}>
      {GROUPS.map((group) => (
        <div
          key={group.name}
          className="rounded-3xl border border-white/5 bg-black/20 backdrop-blur-xl p-4"
        >
          {/* Шапка группы */}
          <div className="mb-4">
            <h3 className="text-lg font-black">{group.name}</h3>
          </div>

          {/* Слоты мест */}
          <div className="space-y-3">
            {PLACES.map((place) => {
              // Команда, занимающая это место (если выбрана)
              const picked = group.standings.find((s) => groupPlacements[s.team.id] === place)

              return (
                <div key={place}>
                  {/* Лейбл места */}
                  <div className="text-[10px] font-semibold uppercase tracking-wider mb-1.5 text-cyan/60">
                    {LABELS[place]}
                  </div>

                  {picked ? (
                    // Выбранная команда — клик снимает пик (toggle-off в store)
                    <TeamCard
                      team={picked.team}
                      selected
                      badge={place}
                      onClick={() => setGroupPlacement(picked.team.id, place)}
                    />
                  ) : (
                    // Сетка незадействованных команд — клик назначает место
                    <div className="rounded-2xl border border-dashed border-white/10 p-2">
                      <div className="grid grid-cols-2 gap-1.5">
                        {group.standings
                          .filter((s) => !groupPlacements[s.team.id])
                          .map((standing) => (
                            <TeamCard
                              key={standing.team.id}
                              team={standing.team}
                              onClick={() => setGroupPlacement(standing.team.id, place)}
                            />
                          ))}
                      </div>

                      {/* Все команды разобраны, но слот ещё пуст */}
                      {group.standings.every((s) => groupPlacements[s.team.id]) && (
                        <p className="text-center text-xs text-white/30 py-1">All teams placed</p>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
