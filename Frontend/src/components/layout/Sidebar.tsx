import { Home, Trophy, Shield, Target, Settings, TrendingUp, BookOpen, Star, Zap, Swords } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useUserStore } from '../../store/userStore'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import { useConfigStore } from '../../store/configStore'
import { useT } from '../../i18n'
import type { TranslationKey } from '../../i18n'
import { useEffect } from 'react'

// ── Топ-3 лидерборда ─────────────────────────────────────
function TopPlayersBlock() {
  const entries = useLeaderboardStore((s) => s.entries)
  const fetch   = useLeaderboardStore((s) => s.fetchLeaderboard)
  const { t }   = useT()

  useEffect(() => { fetch() }, [fetch])

  const top3 = [...entries]
    .sort((a, b) => b.totalPoints - a.totalPoints)
    .slice(0, 3)

  if (top3.length === 0) return null

  const medals = ['🥇', '🥈', '🥉']

  return (
    <div className="rounded-2xl border border-cyan/15 bg-cyan/5 p-3 space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-bold text-cyan">
        <TrendingUp size={12} />{t('sidebar_top_leaders')}
      </div>
      <div className="space-y-1">
        {top3.map((e, i) => (
          <div key={e.id} className="flex items-center gap-2 text-xs">
            <span>{medals[i]}</span>
            <span className="flex-1 truncate font-semibold text-white/80">{e.login}</span>
            <span className="text-cyan font-black">{e.totalPoints.toFixed(0)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Nav link styles ───────────────────────────────────────
type LinkStyle = 'default' | 'cyan' | 'yellow' | 'orange'

function linkClass(style: LinkStyle, isActive: boolean): string {
  if (style === 'yellow') return `flex items-center gap-3 rounded-2xl px-4 py-3 transition-all border text-sm font-semibold ${
    isActive ? 'border-yellow-400/30 bg-yellow-400/10 text-yellow-300'
             : 'border-yellow-400/10 text-yellow-400/60 hover:text-yellow-300 hover:bg-yellow-400/5'}`
  if (style === 'orange') return `flex items-center gap-3 rounded-2xl px-4 py-3 transition-all border text-sm font-semibold ${
    isActive ? 'border-orange/30 bg-orange/10 text-orange'
             : 'border-orange/10 text-orange/60 hover:text-orange hover:bg-orange/5'}`
  // default / cyan
  return `flex items-center gap-3 rounded-2xl px-4 py-3 transition-all border text-sm font-semibold ${
    isActive ? 'border-cyan/30 bg-cyan/10 text-cyan'
             : 'border-transparent text-white/60 hover:text-white hover:bg-white/5 hover:border-white/5'}`
}

// ── All nav links definition ──────────────────────────────
const ALL_LINKS: Array<{ nameKey: TranslationKey; icon: React.ComponentType<{ size: number }>; path: string; style: LinkStyle }> = [
  { nameKey: 'nav_home',        icon: Home,     path: '/',            style: 'default' },
  { nameKey: 'nav_fantasy',     icon: Shield,   path: '/fantasy',     style: 'default' },
  { nameKey: 'nav_predictions', icon: Target,   path: '/predictions', style: 'default' },
  { nameKey: 'nav_leaderboard', icon: Trophy,   path: '/leaderboard', style: 'default' },
  { nameKey: 'nav_matches',     icon: Swords,   path: '/matches',     style: 'default' },
  { nameKey: 'nav_rules',       icon: BookOpen, path: '/rules',       style: 'default' },
  { nameKey: 'nav_events',      icon: Zap,      path: '/events',      style: 'cyan'    },
  { nameKey: 'nav_votes',       icon: Star,     path: '/votes',       style: 'yellow'  },
  { nameKey: 'nav_admin',       icon: Settings, path: '/admin',       style: 'orange'  },
]

export default function Sidebar() {
  const isAdmin   = useUserStore((s) => s.isAdmin())
  const tabVis    = useConfigStore((s) => s.tabVisibility)
  const { t }     = useT()

  const visibleLinks = ALL_LINKS.filter(({ path }) => {
    const vis = tabVis[path] ?? 'all'
    if (vis === 'hidden') return false
    if (vis === 'admin' && !isAdmin) return false
    return true
  })

  return (
    <aside className="hidden lg:flex w-64 h-screen overflow-y-auto border-r border-white/5 bg-black/30 backdrop-blur-xl p-5 flex-col flex-shrink-0 sticky top-0">

      <NavLink to="/" className="flex items-center gap-3 mb-8 group">
        <img
          src="/logo.png"
          alt="STORM"
          className="h-10 w-auto drop-shadow-[0_0_14px_rgba(0,229,255,0.35)] group-hover:drop-shadow-[0_0_22px_rgba(0,229,255,0.55)] transition-all duration-300"
        />
        <span className="text-xl font-black text-orange tracking-widest drop-shadow-[0_0_8px_rgba(255,122,0,0.4)]">
          Fantasy
        </span>
      </NavLink>

      <nav className="space-y-1 flex-1">
        {visibleLinks.map(({ nameKey, icon: Icon, path, style }) => (
          <NavLink
            key={path} to={path} end={path === '/'}
            className={({ isActive }) => linkClass(style, isActive)}
          >
            <Icon size={18} />{t(nameKey)}
          </NavLink>
        ))}
      </nav>

      {/* Топ лидерборда — внизу сайдбара */}
      <div className="mt-4">
        <TopPlayersBlock />
      </div>

    </aside>
  )
}
