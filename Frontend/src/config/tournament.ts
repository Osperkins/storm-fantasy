// FIX #6: lock state lives in tournamentStore (Zustand + localStorage persist)
// so the admin toggle survives page refresh without mutating module constants.
// tournamentStore.ts does NOT import from here → no circular dependency.
import { useTournamentStore } from '../store/tournamentStore'

// FIX #7 (admin logins): role is determined server-side; kept for reference.
export const ADMIN_LOGINS = ['0speryll']

export const TOURNAMENT = {
  // fantasyLocked: the authoritative value is in tournamentStore.
  // This field is kept so any code that reads TOURNAMENT.fantasyLocked
  // compiles, but isFantasyLockedForDay() ignores it in favour of the store.
  fantasyLocked: false,

  // Даты лока ростеров — за час до начала матчей (значение = время лока в МСК)
  lockDates: {
    1: '2026-05-30T09:00:00+03:00', // День 1: лок 09:00 МСК (матчи с 10:00 МСК)
    2: '2026-05-31T10:00:00+03:00', // День 2: лок 10:00 МСК (матчи с 11:00 МСК)
  } as Record<1 | 2, string | null>,

  rosterSize: 5,
  mmrCap: 30000,
  prizePool: '$1,300+',

  // Когда турнир считается завершённым — следующий день после последнего матча.
  // Используется на главной для показа баннера "Итоги опубликованы".
  endDate: '2026-06-01T00:00:00+03:00',
}

export function msUntilLock(day: 1 | 2): number | null {
  if (useTournamentStore.getState().fantasyLocked) return 0
  const lockDate = TOURNAMENT.lockDates[day]
  if (!lockDate) return null
  return Math.max(0, new Date(lockDate).getTime() - Date.now())
}

export function isFantasyLockedForDay(day: 1 | 2): boolean {
  if (useTournamentStore.getState().fantasyLocked) return true
  const ms = msUntilLock(day)
  return ms !== null && ms <= 0
}
