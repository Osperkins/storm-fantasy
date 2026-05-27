import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Zap, RefreshCw, BookOpen, Crown,
  ChevronDown, ChevronUp, Pencil, X, Check,
  TrendingUp, TrendingDown, Loader2,
} from 'lucide-react'
import axios from 'axios'
import { useT } from '../../i18n'
import { useUserStore } from '../../store/userStore'

// ── Types ─────────────────────────────────────────────────────────────────────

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

interface PoolEvent {
  id:   number
  icon: string
  name: string
  desc: string
  type: 'buff' | 'debuff'
}

// ── Shared constants ───────────────────────────────────────────────────────────

const EFFECT_STYLE: Record<string, { badge: string; glow: string }> = {
  buff:    { badge: 'bg-green-500/15 text-green-400 border-green-500/20',  glow: 'border-green-500/20 bg-green-500/5'  },
  debuff:  { badge: 'bg-red-500/15 text-red-400 border-red-500/20',        glow: 'border-red-500/20 bg-red-500/5'      },
  neutral: { badge: 'bg-white/10 text-white/50 border-white/10',           glow: 'border-white/10 bg-white/[0.03]'     },
}

const ROLE_STYLE: Record<string, { text: string; border: string; bg: string }> = {
  Carry:   { text: 'text-orange',     border: 'border-orange/30',     bg: 'bg-orange/5'     },
  Mid:     { text: 'text-purple-400', border: 'border-purple-400/30', bg: 'bg-purple-400/5' },
  Offlane: { text: 'text-red-400',    border: 'border-red-400/30',    bg: 'bg-red-400/5'    },
  Support: { text: 'text-cyan',       border: 'border-cyan/30',       bg: 'bg-cyan/5'       },
}

const ROLES = ['Carry', 'Mid', 'Offlane', 'Support'] as const

// ── Rules block ────────────────────────────────────────────────────────────────

function EventRulesBlock() {
  const { t } = useT()
  const [open, setOpen] = useState(false)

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
      transition={{ duration: 0.3 }}
      className="rounded-3xl border border-cyan/15 bg-cyan/5 overflow-hidden"
    >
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
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// ── Pool event card (editable for admins) ──────────────────────────────────────

function PoolEventCard({
  event,
  isAdmin,
  onSaved,
  delay,
}: {
  event:   PoolEvent
  isAdmin: boolean
  onSaved: (updated: PoolEvent) => void
  delay:   number
}) {
  const [editing, setEditing] = useState(false)
  const [name,    setName]    = useState(event.name)
  const [desc,    setDesc]    = useState(event.desc)
  const [saving,  setSaving]  = useState(false)

  // Keep local state in sync if parent refreshes the event
  useEffect(() => { setName(event.name); setDesc(event.desc) }, [event.name, event.desc])

  const isBuff = event.type === 'buff'
  const effStyle = isBuff ? EFFECT_STYLE.buff : EFFECT_STYLE.debuff

  const handleSave = async () => {
    if (saving) return
    setSaving(true)
    try {
      const { data } = await axios.patch<PoolEvent>(
        `/api/events/pool/${event.id}`,
        { name: name.trim(), desc: desc.trim() },
        { withCredentials: true },
      )
      onSaved(data)
      setEditing(false)
    } catch {
      // silently keep editing open
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setName(event.name)
    setDesc(event.desc)
    setEditing(false)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      className={`rounded-2xl border p-4 space-y-3 relative ${effStyle.glow}`}
    >
      {/* Admin edit button */}
      {isAdmin && !editing && (
        <button
          onClick={() => setEditing(true)}
          className="absolute top-3 right-3 w-6 h-6 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/30 hover:text-white/70 hover:bg-white/10 transition-all"
        >
          <Pencil size={11} />
        </button>
      )}

      {/* Icon + name */}
      {editing ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-2xl leading-none flex-shrink-0">{event.icon}</span>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              maxLength={60}
              className="flex-1 bg-white/5 border border-white/15 rounded-xl px-3 py-1.5 text-sm font-bold text-white placeholder:text-white/30 focus:outline-none focus:border-cyan/40"
              placeholder="Название события"
            />
          </div>
          <textarea
            value={desc}
            onChange={e => setDesc(e.target.value)}
            rows={2}
            maxLength={120}
            className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-xs text-white/70 placeholder:text-white/30 resize-none focus:outline-none focus:border-cyan/40"
            placeholder="Описание события"
          />
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan/10 border border-cyan/20 text-cyan text-xs font-bold hover:bg-cyan/20 transition-all disabled:opacity-40"
            >
              {saving ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />}
              Сохранить
            </button>
            <button
              onClick={handleCancel}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-white/50 text-xs font-semibold hover:bg-white/10 transition-all"
            >
              <X size={11} />
              Отмена
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-start gap-2 pr-6">
            <span className="text-2xl leading-none flex-shrink-0 mt-0.5">{event.icon}</span>
            <span className="font-black text-sm leading-tight">{name}</span>
          </div>
          <p className="text-xs text-white/50 leading-relaxed">{desc}</p>
        </>
      )}

      {/* Buff/debuff badge */}
      {!editing && (
        <div className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg border uppercase tracking-wider ${effStyle.badge}`}>
          {isBuff ? <TrendingUp size={9} /> : <TrendingDown size={9} />}
          {isBuff ? 'Бафф' : 'Дебафф'}
        </div>
      )}
    </motion.div>
  )
}

// ── Event pool section ─────────────────────────────────────────────────────────

function EventPoolSection({ isAdmin }: { isAdmin: boolean }) {
  const [pool,         setPool]         = useState<Record<string, PoolEvent[]>>({})
  const [loading,      setLoading]      = useState(true)
  const [activeRole,   setActiveRole]   = useState<'Все' | typeof ROLES[number]>('Все')

  const loadPool = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await axios.get<Record<string, PoolEvent[]>>('/api/events/pool')
      setPool(data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadPool() }, [loadPool])

  const handleSaved = (role: string, updated: PoolEvent) => {
    setPool(prev => ({
      ...prev,
      [role]: prev[role]?.map(ev => ev.id === updated.id ? updated : ev) ?? [],
    }))
  }

  const visibleRoles = activeRole === 'Все' ? ROLES : [activeRole] as typeof ROLES[number][]
  const totalCount = Object.values(pool).reduce((s, arr) => s + arr.length, 0)

  return (
    <div className="space-y-4">
      {/* Section header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">Пул событий</h2>
          <p className="text-xs text-white/40 mt-0.5">
            {loading ? 'Загружаем…' : `${totalCount} событий · редактируй название и описание`}
          </p>
        </div>
      </div>

      {/* Role filter */}
      <div className="flex gap-2 flex-wrap">
        {(['Все', ...ROLES] as const).map(r => {
          const rs = r !== 'Все' ? ROLE_STYLE[r] : null
          const active = activeRole === r
          return (
            <button
              key={r}
              onClick={() => setActiveRole(r)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                active
                  ? rs
                    ? `${rs.border} ${rs.bg} ${rs.text}`
                    : 'border-white/20 bg-white/10 text-white'
                  : 'border-white/10 bg-white/5 text-white/40 hover:text-white/70'
              }`}
            >
              {r}
              {r !== 'Все' && (
                <span className="ml-1 opacity-50 font-normal">
                  {pool[r]?.length ?? 25}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16 text-white/20 gap-2">
          <Loader2 size={20} className="animate-spin" />
          <span className="text-sm">Загружаем пул событий…</span>
        </div>
      )}

      {/* Pool grid — grouped by role */}
      {!loading && visibleRoles.map(role => {
        const events = pool[role] ?? []
        const rs = ROLE_STYLE[role]
        return (
          <div key={role} className="space-y-3">
            <div className={`flex items-center gap-2 ${rs.text}`}>
              <div className={`h-px flex-1 ${rs.border} border-t`} />
              <span className="text-xs font-black uppercase tracking-widest px-1">{role}</span>
              <span className="text-xs opacity-50">{events.length}</span>
              <div className={`h-px flex-1 ${rs.border} border-t`} />
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {events.map((ev, i) => (
                <PoolEventCard
                  key={ev.id}
                  event={ev}
                  isAdmin={isAdmin}
                  onSaved={updated => handleSaved(role, updated)}
                  delay={i * 0.02}
                />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ── Active player events section ───────────────────────────────────────────────

function ActiveEventsSection() {
  const { t } = useT()
  const [events,  setEvents]  = useState<PlayerEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)

  const load = useCallback(async () => {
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
  }, [])

  useEffect(() => { load() }, [load])

  const effectLabel = (type: string) => {
    if (type === 'buff')   return t('events_effect_buff')
    if (type === 'debuff') return t('events_effect_debuff')
    return t('events_effect_neutral')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-white/20 gap-2">
        <Loader2 size={18} className="animate-spin" />
        <span className="text-sm">Загружаем назначенные события…</span>
      </div>
    )
  }

  if (error) return <div className="text-center py-12 text-red-400 text-sm">{error}</div>
  if (events.length === 0) {
    return (
      <div className="text-center py-16 space-y-3">
        <div className="text-5xl">🎲</div>
        <p className="text-white/40 text-sm">{t('events_empty')}</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-black">Назначенные события</h2>
          <p className="text-xs text-white/40 mt-0.5">Активные события у игроков турнира</p>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-white/40 text-xs hover:bg-white/10 hover:text-white transition-all"
        >
          <RefreshCw size={12} />
          {t('btn_refresh')}
        </button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {events.map((ev, i) => {
          const style = EFFECT_STYLE[ev.effect_type] ?? EFFECT_STYLE.neutral
          return (
            <motion.div
              key={ev.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: i * 0.04 }}
              className={`rounded-3xl border p-5 space-y-4 ${style.glow}`}
            >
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
    </div>
  )
}

// ── Main page ──────────────────────────────────────────────────────────────────

export default function EventsPage() {
  const { t }   = useT()
  const isAdmin = useUserStore(s => s.isAdmin())

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex items-center gap-4"
      >
        <div className="w-12 h-12 rounded-2xl bg-cyan/10 border border-cyan/20 flex items-center justify-center flex-shrink-0">
          <Zap size={22} className="text-cyan" />
        </div>
        <div>
          <h1 className="text-2xl font-black">{t('events_title')}</h1>
          <p className="text-sm text-white/40 mt-0.5">{t('events_subtitle')}</p>
        </div>
      </motion.div>

      {/* Rules */}
      <EventRulesBlock />

      {/* Full event pool (all 100, admin-editable) */}
      <EventPoolSection isAdmin={isAdmin} />

      {/* Active player events (admin-assigned) */}
      <div className="border-t border-white/5 pt-8">
        <ActiveEventsSection />
      </div>

    </div>
  )
}
