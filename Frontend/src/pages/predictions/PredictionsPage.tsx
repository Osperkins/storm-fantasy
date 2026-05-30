import { useEffect, useRef, useCallback } from 'react'
import { motion } from 'framer-motion'
import { RotateCcw, Target, Trophy, Save, Lock, CheckCircle, AlertCircle, Loader2 } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import toast from 'react-hot-toast'

import GroupStage from '../../components/predictions/GroupStage'
import PlayoffBracket from '../../components/predictions/PlayoffBracket'
import { usePredictionsStore, selectGroupPlacements, selectBracketPicks, VALID_BRACKET_KEYS } from '../../store/predictionsStore'
import { isFantasyLockedForDay } from '../../config/tournament'
import { useTournamentStore } from '../../store/tournamentStore'
import { teams } from '../../data/teams'
import { useT } from '../../i18n'

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max === 0 ? 0 : Math.round((value / max) * 100)
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div
          className="h-full rounded-full bg-cyan transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs font-semibold text-white/40 tabular-nums w-8 text-right">
        {pct}%
      </span>
    </div>
  )
}

export default function PredictionsPage() {
  const { t } = useT()
  // Subscribe to tournamentStore so lock toggles re-render
  useTournamentStore()
  // Staged lock: group + quarterfinals freeze on Day 1; semifinals + final on Day 2.
  const qfLocked  = isFantasyLockedForDay(1)   // group stage + QF
  const lateLocked = isFantasyLockedForDay(2)  // SF + GF (champion pick)
  const locked = qfLocked && lateLocked        // everything closed

  const { groupPlacements, bracketPicks, resetPredictions, currentUserId, saveToBackend, loadFromBackend, lastSavedAt, savePending } =
    usePredictionsStore(
      useShallow((s) => ({
        groupPlacements:  selectGroupPlacements(s),
        bracketPicks:     selectBracketPicks(s),
        resetPredictions: s.resetPredictions,
        currentUserId:    s.currentUserId,
        saveToBackend:    s.saveToBackend,
        loadFromBackend:  s.loadFromBackend,
        lastSavedAt:      s.lastSavedAt,
        savePending:      s.savePending,
      }))
    )

  const stableLoad = useCallback(() => {
    if (currentUserId !== 'anonymous') loadFromBackend()
  }, [currentUserId, loadFromBackend])

  const loadRef = useRef(stableLoad)
  loadRef.current = stableLoad
  useEffect(() => { loadRef.current() }, [])

  // Progress
  const maxGroupPicks     = 8
  const maxBracketPicks   = 7
  const totalGroupPicks   = Math.min(maxGroupPicks,   Object.values(groupPlacements).filter((v) => v > 0).length)
  const totalBracketPicks = Math.min(maxBracketPicks, Object.keys(bracketPicks).filter((k) => VALID_BRACKET_KEYS.has(k)).length)

  // Predicted champion
  const champId   = bracketPicks['gf1'] ?? null
  const champTeam = champId ? teams.find((t) => t.id === champId) ?? null : null

  const handleReset = () => {
    if (qfLocked) return
    if (window.confirm(t('pred_reset_confirm'))) resetPredictions()
  }

  const handleSave = async () => {
    const ok = await saveToBackend()
    if (ok) {
      toast.success(t('pred_toast_saved'), { duration: 2000 })
    } else {
      toast.error(t('pred_toast_error'), { duration: 4000 })
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto"
    >
      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-black">{t('pred_title')}</h1>
          <p className="mt-2 text-white/40 text-sm">
            {locked ? t('pred_subtitle_locked') : t('pred_subtitle_open')}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start">
          {/* Save status badge */}
          {!locked && (
            <div className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-xl border transition-all ${
              savePending
                ? 'border-yellow-400/20 bg-yellow-400/5 text-yellow-400/70'
                : lastSavedAt > 0
                  ? 'border-green-500/20 bg-green-500/5 text-green-400/70'
                  : 'border-white/5 text-white/20'
            }`}>
              {savePending
                ? <><Loader2 size={11} className="animate-spin" /> {t('pred_saving_label')}</>
                : lastSavedAt > 0
                  ? <><CheckCircle size={11} /> {t('pred_saved_label')}</>
                  : null
              }
            </div>
          )}

          {/* Save button */}
          <button
            onClick={handleSave}
            disabled={locked}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-cyan/20 bg-cyan/10 text-cyan text-sm font-semibold hover:bg-cyan/20 transition-all disabled:opacity-40"
          >
            <Save size={14} />
            {t('pred_save_btn')}
          </button>

          {/* Reset — hidden once stage 1 locks */}
          {!qfLocked && (
            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-red-500/20 bg-red-500/10 text-red-400 text-sm font-semibold hover:bg-red-500/20 transition-all"
            >
              <RotateCcw size={14} />
              {t('pred_reset_btn')}
            </button>
          )}
        </div>
      </div>

      {/* ── SAVE ERROR BANNER ── */}
      {savePending && lastSavedAt === 0 && !locked && (
        <div className="flex items-center gap-3 rounded-2xl border border-yellow-400/20 bg-yellow-400/5 px-5 py-3">
          <AlertCircle size={16} className="text-yellow-400 flex-shrink-0" />
          <p className="text-sm text-yellow-300/80">
            {t('pred_save_pending_msg')}
          </p>
        </div>
      )}

      {/* ── LOCK BANNER ── */}
      {locked && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-400/20 bg-red-400/5 px-5 py-4">
          <Lock size={18} className="text-red-400 flex-shrink-0" />
          <div>
            <div className="font-black text-red-300">{t('pred_lock_title')}</div>
            <div className="text-xs text-white/40 mt-0.5">{t('pred_lock_sub')}</div>
          </div>
        </div>
      )}

      {/* ── PREDICTED CHAMPION ── */}
      {champTeam ? (
        <div className="rounded-3xl border border-yellow-400/25 bg-yellow-400/5 p-5 flex flex-col sm:flex-row items-center gap-4">
          <Trophy size={28} className="text-yellow-400 flex-shrink-0" />
          <div className="flex-1 text-center sm:text-left">
            <div className="text-xs font-black text-yellow-400/60 uppercase tracking-widest mb-1">
              {t('pred_my_champion')}
            </div>
            <div className="text-2xl font-black text-yellow-300">{champTeam.name}</div>
          </div>
          <img
            src={champTeam.logo}
            alt={champTeam.name}
            className="w-16 h-16 rounded-2xl object-cover bg-white/10 flex-shrink-0"
          />
        </div>
      ) : (
        <div className="rounded-3xl border border-dashed border-white/10 px-5 py-4 text-center text-white/30 text-sm">
          <Trophy size={16} className="inline mr-2 opacity-40" />
          {t('pred_no_champion')}
        </div>
      )}

      {/* ── PROGRESS CARDS ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 space-y-2">
          <div className="flex items-center gap-2">
            <Target size={14} className="text-cyan" />
            <span className="text-sm font-semibold">{t('pred_group_stage')}</span>
            <span className="ml-auto text-xs text-white/40 tabular-nums">
              {totalGroupPicks}/{maxGroupPicks}
            </span>
          </div>
          <ProgressBar value={totalGroupPicks} max={maxGroupPicks} />
        </div>

        <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 space-y-2">
          <div className="flex items-center gap-2">
            <Target size={14} className="text-orange" />
            <span className="text-sm font-semibold">{t('pred_playoffs')}</span>
            <span className="ml-auto text-xs text-white/40 tabular-nums">
              {totalBracketPicks}/{maxBracketPicks}
            </span>
          </div>
          <ProgressBar value={totalBracketPicks} max={maxBracketPicks} />
        </div>
      </div>

      {/* ── GROUP STAGE ── */}
      <section>
        <div className="flex flex-wrap items-baseline gap-3 mb-4">
          <h2 className="text-xl font-black">{t('pred_group_stage')}</h2>
          <span className="text-xs text-white/35 font-medium">
            {t('pred_group_note')}
          </span>
        </div>
        <GroupStage disabled={qfLocked} />
      </section>

      {/* ── PLAYOFF BRACKET ── */}
      <section>
        <PlayoffBracket qfDisabled={qfLocked} lateDisabled={lateLocked} />
      </section>
    </motion.div>
  )
}
