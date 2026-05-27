import { motion } from 'framer-motion'
import { BookOpen, Swords, Target, Trophy, Crown, Users, Clock } from 'lucide-react'
import { useT } from '../../i18n'

export default function RulesPage() {
  const { t } = useT()

  const SCORING = [
    { stat: t('scoring_kill'),        pts: '+3.0',     note: t('scoring_per_kill')   },
    { stat: t('scoring_death'),       pts: '−1.0',     note: t('scoring_per_death')  },
    { stat: t('scoring_assist'),      pts: '+1.5',     note: t('scoring_per_assist') },
    { stat: 'Last Hit',               pts: '+0.003',   note: t('scoring_per_cs')     },
    { stat: 'GPM',                    pts: '+0.002',   note: t('scoring_per_gpm')    },
    { stat: t('scoring_hero_dmg'),    pts: '+0.00005', note: t('scoring_per_dmg')    },
    { stat: t('scoring_tower_dmg'),   pts: '+0.0001',  note: t('scoring_per_dmg')    },
    { stat: t('scoring_healing'),     pts: '+0.0001',  note: t('scoring_per_heal')   },
    { stat: t('scoring_captain_row'), pts: '×2',       note: t('scoring_multiplier') },
  ]

  const PREDICTION_SCORING = [
    { event: t('pred_score_1'), pts: '+3'  },
    { event: t('pred_score_2'), pts: '+2'  },
    { event: t('pred_score_3'), pts: '+3'  },
    { event: t('pred_score_4'), pts: '+5'  },
    { event: t('pred_score_5'), pts: '+10' },
  ]

  const ROSTER_RULES = [
    { icon: Users,  title: t('rules_r1_title'), desc: t('rules_r1_desc') },
    { icon: Crown,  title: t('rules_r2_title'), desc: t('rules_r2_desc') },
    { icon: Swords, title: t('rules_r3_title'), desc: t('rules_r3_desc') },
    { icon: Target, title: t('rules_r4_title'), desc: t('rules_r4_desc') },
    { icon: Clock,  title: t('rules_r5_title'), desc: t('rules_r5_desc') },
  ]

  const TIMELINE = [
    { day: t('rules_timeline_day1'), lock: t('rules_timeline_day1_lock'), color: 'border-cyan/20 bg-cyan/5'    },
    { day: t('rules_timeline_day2'), lock: t('rules_timeline_day2_lock'), color: 'border-orange/20 bg-orange/5' },
  ]

  // Split the BO3 desc around the {avg} placeholder so we can style the word separately.
  const bo3Parts = t('rules_bo3_desc').split('{avg}')

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-10">

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-2xl bg-cyan/10 border border-cyan/20 flex items-center justify-center">
            <BookOpen size={20} className="text-cyan" />
          </div>
          <h1 className="text-3xl font-black">{t('rules_title')}</h1>
        </div>
        <p className="text-white/40 text-sm">{t('rules_subtitle')}</p>
      </motion.div>

      {/* Roster rules */}
      <section>
        <h2 className="text-xl font-black mb-4 flex items-center gap-2">
          <Swords size={18} className="text-cyan" /> {t('rules_roster_section')}
        </h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {ROSTER_RULES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-2xl border border-white/5 bg-white/[0.03] p-4 flex gap-3">
              <div className="w-9 h-9 rounded-xl bg-cyan/10 flex items-center justify-center flex-shrink-0">
                <Icon size={16} className="text-cyan" />
              </div>
              <div>
                <div className="font-bold text-sm">{title}</div>
                <div className="text-xs text-white/45 mt-0.5 leading-relaxed">{desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Fantasy scoring */}
      <section>
        <h2 className="text-xl font-black mb-4 flex items-center gap-2">
          <Trophy size={18} className="text-yellow-400" /> {t('rules_fantasy_scoring')}
        </h2>
        <p className="text-sm text-white/45 mb-4 leading-relaxed">
          {t('rules_scoring_desc')}
        </p>
        <div className="rounded-2xl border border-white/5 bg-white/[0.02] px-5 py-4 mb-4 space-y-2 text-sm">
          <div className="flex items-start gap-3">
            <span className="text-cyan font-black flex-shrink-0 w-12">{t('rules_bo1_label')}</span>
            <span className="text-white/55 leading-relaxed">
              {t('rules_bo1_desc')}
            </span>
          </div>
          <div className="w-full border-t border-white/5" />
          <div className="flex items-start gap-3">
            <span className="text-orange font-black flex-shrink-0 w-12">{t('rules_bo3_label')}</span>
            <span className="text-white/55 leading-relaxed">
              {bo3Parts[0]}
              <span className="text-white font-semibold">{t('rules_bo3_avg')}</span>
              {bo3Parts[1]}{' '}
              <span className="font-mono text-white/70 text-xs bg-white/5 px-1.5 py-0.5 rounded-lg">
                (карта 1 + карта 2) / 2
              </span>
            </span>
          </div>
        </div>
        <div className="rounded-3xl border border-white/5 bg-white/[0.03] overflow-hidden">
          <div className="grid grid-cols-1 divide-y divide-white/5">
            {SCORING.map(({ stat, pts, note }) => (
              <div key={stat} className="px-5 py-3 flex items-center gap-3">
                <span className="text-sm text-white/60 flex-1">{stat}</span>
                <span className="text-xs text-white/30">{note}</span>
                <span className={`text-sm font-black tabular-nums w-16 text-right ${
                  pts.startsWith('−') ? 'text-red-400' :
                  pts === '×2'        ? 'text-yellow-400' :
                  'text-cyan'
                }`}>
                  {pts}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 px-1 text-xs text-white/30 leading-relaxed">
          {t('rules_example')}{' '}
          <span className="text-cyan/60 font-semibold">
            8×3 − 2×1 + 12×1.5 + 300×0.003 + 500×0.002 = 24 − 2 + 18 + 0.9 + 1 = 41.9 pts
          </span>
        </div>
      </section>

      {/* Prediction scoring */}
      <section>
        <h2 className="text-xl font-black mb-4 flex items-center gap-2">
          <Target size={18} className="text-orange" /> {t('rules_pred_scoring')}
        </h2>
        <p className="text-sm text-white/45 mb-4 leading-relaxed">
          {t('rules_pred_desc')}
        </p>
        <div className="rounded-3xl border border-white/5 bg-white/[0.03] overflow-hidden">
          <div className="grid grid-cols-1 divide-y divide-white/5">
            {PREDICTION_SCORING.map(({ event, pts }) => (
              <div key={event} className="px-5 py-3 flex items-center gap-3">
                <span className="text-sm text-white/60 flex-1">{event}</span>
                <span className="text-sm font-black text-cyan tabular-nums">{pts}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section>
        <h2 className="text-xl font-black mb-4 flex items-center gap-2">
          <Clock size={18} className="text-orange" /> {t('rules_timeline_section')}
        </h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {TIMELINE.map(({ day, lock, color }) => (
            <div key={day} className={`rounded-2xl border ${color} p-4`}>
              <div className="font-black text-sm">{day}</div>
              <div className="text-xs text-white/45 mt-1 flex items-center gap-1.5">
                <Clock size={11} className="text-orange" />{lock}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-white/30 leading-relaxed px-1">
          {t('rules_after_lock')}
        </p>
      </section>

    </div>
  )
}
