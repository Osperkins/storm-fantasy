import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Zap, RefreshCw } from 'lucide-react'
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
          Обновить
        </button>
      </motion.div>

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
