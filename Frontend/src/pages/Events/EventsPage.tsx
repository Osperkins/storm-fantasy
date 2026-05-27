import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Zap, RefreshCw, BookOpen, Crown, ChevronDown, ChevronUp } from 'lucide-react'
import axios from 'axios'
import { useT } from '../../i18n'

interface PlayerEvent {
  id:          number
  player_id:   number
  icon:        string
  title:       string
  description: string
  effect_type: 'buff' | 'debuff' | 'neutral'
  is_active:   boolean
  nickname:    string
  team:        string
  avatar:      string
  role:        string
}

const EFFECT_STYLE: Record<string, { badge: string; glow: string }> = {
  buff:    { badge: 'bg-green-500/15 text-green-400 border-green-500/20',  glow: 'border-green-500/20 bg-green-500/5'  },
  debuff:  { badge: 'bg-red-500/15 text-red-400 border-red-500/20',        glow: 'border-red-500/20 bg-red-500/5'      },
  neutral: { badge: 'bg-white/10 text-white/50 border-white/10',           glow: 'border-white/10 bg-white/[0.03]'     },
}

// ── Rules block ─────────────────────────────────────────────────────────────
function EventRulesBlock() {
  const { t } = useT()
  const [open, setOpen] = useState(true)

  const rules = [
    { icon: '🎲', text: t('events_rules_p1') },
    { icon: '📦', text: t('events_rules_p2') },
    { icon: '⚡', text: t('events_rules_p3') },
    { icon: '👑', text: t('events_rules_p4') },
    { icon: '🔒', text: t('events_rules_p5') },
  ]

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="rounded-3xl border border-cyan/15 bg-cyan/5 overflow-hidden"
    >
      {/* Header */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-5 py-4 hover:bg-white/[0.02] transition-colors"
      >
        <div className="w-8 h-8 rounded-xl bg-cyan/15 border border-cyan/20 flex items-center justify-center flex-shrink-0">
          <BookOpen size={15} className="text-cyan" />
        </div>
        <span className="font-black text-sm text-cyan tracking-wide">{t('events_rules_title')}</span>
        <span className="ml-auto text-white/30">
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 space-y-3 border-t border-cyan/10">
              {rules.map(({ icon, text }, i) => (
                <div key={i} className="flex items-start gap-3 pt-3">
                  <span className="text-xl flex-shrink-0 leading-none mt-0.5">{icon}</span>
                  <p className="text-sm text-white/70 leading-relaxed">{text}</p>
                </div>
              ))}

              {/* Captain formula visualisation */}
              <div className="mt-4 rounded-2xl bg-black/30 border border-yellow-400/15 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Crown size={14} className="text-yellow-400" />
                  <span className="text-xs font-bold text-yellow-400 uppercase tracking-wider">Формула капитана</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-mono">
                  <span className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-white/60">Базовые очки</span>
                  <span className="text-white/30">→</span>
                  <span className="px-2 py-1 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400">× (1 ± бонус%)</span>
                  <span className="text-white/30">→</span>
                  <span className="px-2 py-1 rounded-lg bg-yellow-400/10 border border-yellow-400/20 text-yellow-400">× 2</span>
                </div>
              </div>

              {/* Role pool sizes */}
              <div className="grid grid-cols-4 gap-2 pt-1">
                {[
                  { role: 'Carry',   color: 'border-orange/30 bg-orange/10 text-orange' },
                  { role: 'Mid',     color: 'border-purple-400/30 bg-purple-400/10 text-purple-400' },
                  { role: 'Offlane', color: 'border-red-400/30 bg-red-400/10 text-red-400' },
                  { role: 'Support', color: 'border-cyan/30 bg-cyan/10 text-cyan' },
                ].map(({ role, color }) => (
                  <div key={role} className={`rounded-xl border p-2.5 text-center ${color}`}>
                    <div className="text-xs font-bold">{role}</div>
                    <div className="text-lg font-black">25</div>
                    <div className="text-[10px] opacity-60">событий</div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// ── Main page ───────────────────────────────────────────────────────────────
export default function EventsPage() {
  const { t } = useT()
  const [events,  setEvents]  = useState<PlayerEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const { data } = await axios.get<PlayerEvent[]>('/api/events')
      setEvents(data)
    } catch {
      setError('Не удалось загрузить события')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const effectLabel = (type: string) => {
    if (type === 'buff')   return t('events_effect_buff')
    if (type === 'debuff') return t('events_effect_debuff')
    return t('events_effect_neutral')
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex items-center gap-4"
      >
        <div className="w-12 h-12 rounded-2xl bg-cyan/10 border border-cyan/20 flex items-center justify-center flex-shrink-0">
          <Zap size={22} className="text-cyan" />
        </div>
        <div>
          <h1 className="text-2xl font-black">{t('events_title')}</h1>
          <p className="text-sm text-white/40 mt-0.5">{t('events_subtitle')}</p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="ml-auto flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white/50 text-sm hover:bg-white/10 hover:text-white transition-all disabled:opacity-40"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          {t('btn_refresh')}
        </button>
      </motion.div>

      {/* Rules block */}
      <EventRulesBlock />

      {/* States */}
      {loading && (
        <div className="flex items-center justify-center py-20 text-white/30 text-sm gap-2">
          <RefreshCw size={16} className="animate-spin" />
          Загружаем события…
        </div>
      )}

      {error && !loading && (
        <div className="text-center py-20 text-red-400 text-sm">{error}</div>
      )}

      {!loading && !error && events.length === 0 && (
        <div className="text-center py-24 space-y-3">
          <div className="text-5xl">🎲</div>
          <p className="text-white/40 text-sm">{t('events_empty')}</p>
        </div>
      )}

      {/* Events grid */}
      {!loading && !error && events.length > 0 && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {events.map((ev, i) => {
            const style = EFFECT_STYLE[ev.effect_type] ?? EFFECT_STYLE.neutral
            return (
              <motion.div
                key={ev.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: i * 0.05 }}
                className={`rounded-3xl border p-5 space-y-4 ${style.glow}`}
              >
                {/* Player info */}
                <div className="flex items-center gap-3">
                  <img
                    src={ev.avatar}
                    alt={ev.nickname}
                    className="w-11 h-11 rounded-full border border-white/10 object-cover flex-shrink-0"
                    onError={(e) => { e.currentTarget.style.display = 'none' }}
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{ev.nickname}</div>
                    <div className="text-xs text-white/40 truncate">{ev.team}</div>
                  </div>
                  <span className={`ml-auto text-[10px] font-bold px-2 py-0.5 rounded-lg border uppercase tracking-wider flex-shrink-0 ${style.badge}`}>
                    {effectLabel(ev.effect_type)}
                  </span>
                </div>

                {/* Event content */}
                <div className="rounded-2xl bg-black/20 border border-white/5 p-4 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{ev.icon}</span>
                    <span className="font-black text-sm">{ev.title}</span>
                  </div>
                  <p className="text-xs text-white/50 leading-relaxed pl-9">{ev.description}</p>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}

    </div>
  )
}
