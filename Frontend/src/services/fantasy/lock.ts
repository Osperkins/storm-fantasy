import { isFantasyLockedForDay } from '../../config/tournament'
import { useFantasyStore } from '../../store/fantasyStore'

// FIX: was checking global lock only, now checks per-day
export function isFantasyLocked(): boolean {
  const day = useFantasyStore.getState().currentDay
  return isFantasyLockedForDay(day)
}