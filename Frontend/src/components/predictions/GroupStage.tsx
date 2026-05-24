import { useShallow } from 'zustand/react/shallow'
import { generateGroups } from '../../services/predictions/generateGroups'
import { usePredictionsStore } from '../../store/predictionsStore'
import { selectGroupPlacements } from '../../store/predictionsStore'
import TeamCard from './TeamCard'

const PLACES = [1, 2]

const PLACE_LABELS: Record<number, string> = {
  1: '1st Seed — Advances',
  2: '2nd Seed — Advances',
}

const groups = generateGroups()

export default function GroupStage({ disabled = false }: { disabled?: boolean }) {
  const { groupPlacements, setGroupPlacement } = usePredictionsStore(
    useShallow((s) => ({
      groupPlacements: selectGroupPlacements(s),
      setGroupPlacement: s.setGroupPlacement,
    }))
  )

  const handlePick = (teamId: number, place: number, groupStandings: { team: { id: number } }[]) => {
    if (disabled) return
    // Swap: if another team in this group already has this place, clear it
    const conflict = groupStandings.find(
      (s) => s.team.id !== teamId && groupPlacements[s.team.id] === place
    )
    if (conflict) {
      setGroupPlacement(conflict.team.id, 0)
    }
    // Toggle off if same place clicked again
    if (groupPlacements[teamId] === place) {
      setGroupPlacement(teamId, 0)
    } else {
      setGroupPlacement(teamId, place)
    }
  }

  return (
    <div className={`grid grid-cols-1 lg:grid-cols-2 gap-4 ${disabled ? 'pointer-events-none opacity-60' : ''}`}>
      {groups.map((group) => {
        return (
          <div
            key={group.name}
            className="rounded-3xl border border-white/5 bg-black/20 backdrop-blur-xl p-4"
          >
            {/* Header */}
            <div className="mb-4">
              <h3 className="text-lg font-black">{group.name}</h3>
            </div>

            {/* Place columns */}
            <div className="space-y-3">
              {PLACES.map((place) => {
                const pickedTeam = group.standings.find(
                  (s) => groupPlacements[s.team.id] === place
                )

                return (
                  <div key={place}>
                    {/* Place label */}
                    <div
                      className={`
                        text-[10px] font-semibold uppercase tracking-wider mb-1.5
                        ${place <= 2 ? 'text-cyan/60' : place === 3 ? 'text-orange/60' : 'text-white/30'}
                      `}
                    >
                      {PLACE_LABELS[place]}
                    </div>

                    {/* Team selector for this place */}
                    {pickedTeam ? (
                      <TeamCard
                        team={pickedTeam.team}
                        selected
                        badge={place}
                        onClick={() =>
                          handlePick(pickedTeam.team.id, place, group.standings)
                        }
                      />
                    ) : (
                      <div className="rounded-2xl border border-dashed border-white/10 p-2">
                        <div className="grid grid-cols-2 gap-1.5">
                          {group.standings
                            .filter(
                              (s) => (groupPlacements[s.team.id] ?? 0) === 0
                            )
                            .map((standing) => (
                              <TeamCard
                                key={standing.team.id}
                                team={standing.team}
                                onClick={() =>
                                  handlePick(standing.team.id, place, group.standings)
                                }
                              />
                            ))}
                        </div>
                        {group.standings.every(
                          (s) => (groupPlacements[s.team.id] ?? 0) > 0
                        ) && (
                          <p className="text-center text-xs text-white/30 py-1">
                            All teams placed
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}