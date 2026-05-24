import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import toast from 'react-hot-toast'
import { calcPredictionScore } from '../services/predictions/predictionScoring'
import type { PredictionResults, PredictionScore } from '../services/predictions/predictionScoring'
import { getQualifiedTeams } from '../services/predictions/getQualifiedTeams'

// ── Constants ─────────────────────────────────────────────────────────────────

export const VALID_BRACKET_KEYS = new Set(['qf1','qf2','qf3','qf4','sf1','sf2','gf1'])

// ── Bracket structure ─────────────────────────────────────────────────────────
//
// Which group positions feed each QF match.
// Must mirror the matchup layout in PlayoffBracket.tsx.
const QF_GROUP_SOURCES: Record<string, [string, string]> = {
  qf1: ['A1', 'D2'],
  qf2: ['B1', 'C2'],
  qf3: ['C1', 'B2'],
  qf4: ['D1', 'A2'],
}

// Which two QF matches feed each SF match.
const SF_FROM_QF: Record<string, [string, string]> = {
  sf1: ['qf1', 'qf2'],
  sf2: ['qf3', 'qf4'],
}

// ── Bracket validation ────────────────────────────────────────────────────────
//
// After ANY pick change (group or bracket), run this function to strip
// downstream picks that became inconsistent.  Returns a cleaned copy —
// never mutates the input object.
//
// Invariants enforced (checked in order so each layer can depend on the one above):
//   QF pick  ∈ {teamA, teamB} of that QF match (derived from group placements)
//   SF pick  ∈ {winner of upstream QF-A, winner of upstream QF-B}
//   GF pick  ∈ {winner of SF1, winner of SF2}

function validateBracketPicks(
  bracketPicks: Record<string, number>,
  groupPlacements: Record<number, number>,
): Record<string, number> {
  const qualified = getQualifiedTeams(groupPlacements) as Record<string, { id: number } | null>
  let p = { ...bracketPicks }

  // 1. QF picks — must be one of the two teams in that match
  for (const [qfId, [posA, posB]] of Object.entries(QF_GROUP_SOURCES)) {
    const pick = p[qfId]
    if (!pick) continue
    const idA = qualified[posA]?.id
    const idB = qualified[posB]?.id
    if (pick !== idA && pick !== idB) delete p[qfId]
  }

  // 2. SF picks — must be the winner of one of the two upstream QFs
  for (const [sfId, [qfA, qfB]] of Object.entries(SF_FROM_QF)) {
    const pick = p[sfId]
    if (!pick) continue
    if (pick !== p[qfA] && pick !== p[qfB]) delete p[sfId]
  }

  // 3. GF pick — must be the winner of SF1 or SF2
  if (p['gf1'] && p['gf1'] !== p['sf1'] && p['gf1'] !== p['sf2']) delete p['gf1']

  return p
}

// ── Types ─────────────────────────────────────────────────────────────────────

interface UserPredictions {
  /** teamId → place (only 1 or 2; key is absent if team not picked) */
  groupPlacements: Record<number, number>
  /** matchId → teamId (only keys from VALID_BRACKET_KEYS) */
  bracketPicks:    Record<string, number>
}

const EMPTY_PREDS: UserPredictions = { groupPlacements: {}, bracketPicks: {} }
const EMPTY_ACTUAL: PredictionResults = {
  actualGroupPlacements: {},
  actualBracketResults:  {},
}

function getU(byUser: Record<string, UserPredictions>, userId: string): UserPredictions {
  return byUser[userId] ?? EMPTY_PREDS
}

// ── Pending-save flag ─────────────────────────────────────────────────────────
//
// Set to true as soon as the user makes any pick (before the debounced save).
// Set to false after saveToBackend completes (success or fail).
//
// Used by loadFromBackend: if _pendingSave is true, we skip overwriting local
// state with backend data — the user has unpersisted changes that are more
// recent than what the server knows about.
//
// This is the only reliable guard against the race condition where navigating
// between pages triggers loadFromBackend while a debounced save is in flight.
// Count-based comparison (old approach) fails when the user CHANGES a pick
// (count stays the same, so backend wins and overwrites the change).

let _saveTimer: ReturnType<typeof setTimeout> | null = null
let _pendingSave = false

function _scheduleSave(get: () => PredictionsStore, delay = 400) {
  _pendingSave = true
  if (_saveTimer) clearTimeout(_saveTimer)
  _saveTimer = setTimeout(async () => {
    const { currentUserId, saveToBackend } = get()
    if (currentUserId !== 'anonymous') await saveToBackend()
    _pendingSave = false
  }, delay)
}

// ── Store interface ───────────────────────────────────────────────────────────

interface PredictionsStore {
  byUser:        Record<string, UserPredictions>
  currentUserId: string
  actualResults: PredictionResults

  setCurrentUser:       (userId: string) => void
  setGroupPlacement:    (teamId: number, place: number) => void
  setBracketPick:       (matchId: string, teamId: number) => void
  resetPredictions:     () => void
  setActualResults:     (r: PredictionResults) => void
  getScore:             () => PredictionScore
  migrateFromAnonymous: (userId: string) => void
  /** Persist current user's picks to the backend (requires active session). */
  saveToBackend:        () => Promise<void>
  /**
   * Load current user's picks from the backend and replace local state.
   * Skipped if there are unsaved local changes (_pendingSave = true).
   */
  loadFromBackend:      () => Promise<void>
}

// ── Store ─────────────────────────────────────────────────────────────────────

export const usePredictionsStore = create<PredictionsStore>()(
  persist(
    (set, get) => ({
      byUser:        {},
      currentUserId: 'anonymous',
      actualResults: EMPTY_ACTUAL,

      setCurrentUser: (userId) => set({ currentUserId: userId }),

      setGroupPlacement: (teamId, place) => {
        const { byUser, currentUserId } = get()
        const u = getU(byUser, currentUserId)

        // place=0 means "deselect" — delete the key so zeros never enter the store.
        // This prevents zeros from being saved to the backend and causing
        // "picks lost after refresh" bugs (zeros get filtered on load → empty groups).
        let newGroupPlacements: Record<number, number>
        if (place === 0) {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { [teamId]: _removed, ...rest } = u.groupPlacements
          newGroupPlacements = rest
        } else {
          newGroupPlacements = { ...u.groupPlacements, [teamId]: place }
        }

        // Cascade: when group placements change, qualified teams change, so
        // QF matchups change. Revalidate the whole bracket to drop any picks
        // that no longer match the updated matchups.
        const newBracketPicks = validateBracketPicks(u.bracketPicks, newGroupPlacements)

        set({
          byUser: {
            ...byUser,
            [currentUserId]: { ...u, groupPlacements: newGroupPlacements, bracketPicks: newBracketPicks },
          },
        })
        _scheduleSave(get)
      },

      setBracketPick: (matchId, teamId) => {
        const { byUser, currentUserId } = get()
        const u = getU(byUser, currentUserId)

        const currentPick = u.bracketPicks[matchId]

        // Toggle off: clicking the already-selected winner deselects it
        // (mirrors GroupStage behaviour; avoids phantom saves with no visible change).
        let newBracketPicks: Record<string, number>
        if (currentPick === teamId) {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { [matchId]: _removed, ...rest } = u.bracketPicks
          newBracketPicks = rest
          // No toast on deselect — the pick is gone, nothing to confirm.
        } else {
          newBracketPicks = { ...u.bracketPicks, [matchId]: teamId }
          toast.success('Пик сохранён')
        }

        // Cascade: strip any downstream picks that became invalid because
        // this match's winner changed (or was cleared).
        newBracketPicks = validateBracketPicks(newBracketPicks, u.groupPlacements)

        set({
          byUser: {
            ...byUser,
            [currentUserId]: { ...u, bracketPicks: newBracketPicks },
          },
        })
        _scheduleSave(get)
      },

      resetPredictions: () => {
        const { byUser, currentUserId } = get()
        set({ byUser: { ...byUser, [currentUserId]: EMPTY_PREDS } })
        toast.success('Предсказания сброшены')
        // Immediately save the empty state so the backend is also cleared.
        _scheduleSave(get, 0)
      },

      setActualResults: (r) => set({ actualResults: r }),

      getScore: (): PredictionScore => {
        const { byUser, currentUserId, actualResults } = get()
        const u = getU(byUser, currentUserId)
        return calcPredictionScore(u.groupPlacements, u.bracketPicks, actualResults)
      },

      migrateFromAnonymous: (userId) => {
        set((state) => {
          const anonData = state.byUser['anonymous']
          const userData = state.byUser[userId]
          if (!anonData) return {}
          const anonHasPicks =
            Object.keys(anonData.groupPlacements).length > 0 ||
            Object.keys(anonData.bracketPicks).length > 0
          const userHasPicks =
            userData &&
            (Object.keys(userData.groupPlacements).length > 0 ||
             Object.keys(userData.bracketPicks).length > 0)
          if (!anonHasPicks || userHasPicks) return {}
          return {
            byUser: {
              ...state.byUser,
              [userId]:  anonData,
              anonymous: EMPTY_PREDS,
            },
          }
        })
      },

      saveToBackend: async () => {
        const { byUser, currentUserId } = get()
        if (currentUserId === 'anonymous') return
        const u = getU(byUser, currentUserId)
        try {
          await fetch('/api/predictions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              group_placements: u.groupPlacements,
              bracket_picks:    u.bracketPicks,
            }),
          })
        } catch {
          // Silent — backend unavailable during local dev or network hiccup.
        }
      },

      loadFromBackend: async () => {
        const { currentUserId } = get()
        if (currentUserId === 'anonymous') return

        // User has unsaved local changes — skip overwriting to avoid losing them.
        // The debounced save will complete within 400 ms and update the backend.
        if (_pendingSave) return

        try {
          const res = await fetch('/api/predictions/my', { credentials: 'include' })
          if (!res.ok) return

          const data = await res.json() as {
            group_placements: Record<string, number>
            bracket_picks:    Record<string, number>
          }

          // Sanitize group placements:
          //   - convert string keys to numbers
          //   - only accept place 1 or 2 (anything else is invalid or a legacy zero)
          const groupPlacements: Record<number, number> = {}
          for (const [k, v] of Object.entries(data.group_placements ?? {})) {
            const id    = Number(k)
            const place = Number(v)
            if (id > 0 && (place === 1 || place === 2)) {
              groupPlacements[id] = place
            }
          }

          // Sanitize bracket picks: only keep known match IDs with valid team IDs,
          // then run validateBracketPicks to enforce structural consistency.
          let bracketPicks: Record<string, number> = {}
          for (const [k, v] of Object.entries(data.bracket_picks ?? {})) {
            const teamId = Number(v)
            if (VALID_BRACKET_KEYS.has(k) && teamId > 0) {
              bracketPicks[k] = teamId
            }
          }
          bracketPicks = validateBracketPicks(bracketPicks, groupPlacements)

          // Backend is source of truth — replace local state.
          // (_pendingSave guard above ensures no unsaved picks are overwritten)
          set((state) => ({
            byUser: {
              ...state.byUser,
              [currentUserId]: { groupPlacements, bracketPicks },
            },
          }))

          // If backend had dirty entries (legacy zeros, invalid keys, or now-invalid
          // bracket picks), they were silently dropped above. Push the clean version
          // back so the backend is repaired and future loads don't filter out anything.
          const rawGroupCount   = Object.keys(data.group_placements ?? {}).length
          const rawBracketCount = Object.keys(data.bracket_picks ?? {}).length
          const cleanGroupCount   = Object.keys(groupPlacements).length
          const cleanBracketCount = Object.keys(bracketPicks).length

          if (rawGroupCount > cleanGroupCount || rawBracketCount > cleanBracketCount) {
            // Fire-and-forget: don't set _pendingSave so loadFromBackend isn't blocked
            fetch('/api/predictions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({
                group_placements: groupPlacements,
                bracket_picks:    bracketPicks,
              }),
            }).catch(() => {})
          }
        } catch {
          // Silent
        }
      },
    }),
    { name: 'storm-predictions-v4', storage: createJSONStorage(() => localStorage) }
  )
)

// ── Selectors ─────────────────────────────────────────────────────────────────

export const selectGroupPlacements = (s: ReturnType<typeof usePredictionsStore.getState>) =>
  getU(s.byUser, s.currentUserId).groupPlacements

export const selectBracketPicks = (s: ReturnType<typeof usePredictionsStore.getState>) =>
  getU(s.byUser, s.currentUserId).bracketPicks
