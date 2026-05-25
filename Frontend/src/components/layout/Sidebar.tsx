import { Home, Trophy, Shield, Target, Settings, TrendingUp, BookOpen, Star } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useUserStore } from '../../store/userStore'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import { useT } from '../../i18n'
import { useEffect } from 'react'
import SocialLinks from './SocialLinks'

// ── Топ-3 лидерборда ─────────────────────────────────────
function TopPlayersBlock() {
  const entries = useLeaderboardStore((s) => s.entries)
  const fetch   = useLeaderboardStore((s) => s.fetchLeaderboard)

  useEffect(() => { fetch() }, [fetch])

  const top3 = [...entries]
    .sort((a, b) => b.totalPoints - a.totalPoints)
    .slice(0, 3)

  if (top3.length === 0) return null

  const medals = ['🥇', '🥈', '🥉']

  return (
    <div className="rounded-2xl border border-cyan/15 bg-cyan/5 p-3 space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-bold text-cyan">
        <TrendingUp size={12} />Топ лидерборда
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

export default function Sidebar() {
  const isAdmin = useUserStore((s) => s.isAdmin())
  const { t } = useT()

  const NAV_LINKS = [
    { nameKey: 'nav_home'        as const, icon: Home,     path: '/',            adminOnly: false },
    { nameKey: 'nav_fantasy'     as const, icon: Shield,   path: '/fantasy',     adminOnly: false },
    { nameKey: 'nav_predictions' as const, icon: Target,   path: '/predictions', adminOnly: false },
    { nameKey: 'nav_leaderboard' as const, icon: Trophy,   path: '/leaderboard', adminOnly: false },
    { nameKey: 'nav_rules'       as const, icon: BookOpen, path: '/rules',       adminOnly: false },
  ].filter((l) => !l.adminOnly || isAdmin)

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
        {NAV_LINKS.map(({ nameKey, icon: Icon, path }) => (
          <NavLink
            key={nameKey} to={path} end={path === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-2xl px-4 py-3 transition-all border text-sm font-semibold ${
                isActive
                  ? 'border-cyan/30 bg-cyan/10 text-cyan'
                  : 'border-transparent text-white/60 hover:text-white hover:bg-white/5 hover:border-white/5'
              }`
            }
          >
            <Icon size={18} />{t(nameKey)}
          </NavLink>
        ))}

        {isAdmin && (
          <>
            <NavLink to="/votes"
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-4 py-3 transition-all border text-sm font-semibold mt-2 ${
                  isActive
                    ? 'border-yellow-400/30 bg-yellow-400/10 text-yellow-300'
                    : 'border-yellow-400/10 text-yellow-400/60 hover:text-yellow-300 hover:bg-yellow-400/5'
                }`
              }
            >
              <Star size={18} />Номинации
            </NavLink>
            <NavLink to="/admin"
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-4 py-3 transition-all border text-sm font-semibold ${
                  isActive
                    ? 'border-orange/30 bg-orange/10 text-orange'
                    : 'border-orange/10 text-orange/60 hover:text-orange hover:bg-orange/5'
                }`
              }
            >
              <Settings size={18} />{t('nav_admin')}
            </NavLink>
          </>
        )}
      </nav>

      {/* Топ лидерборда + соцсети — внизу сайдбара */}
      <div className="mt-4 space-y-3">
        <TopPlayersBlock />
        <SocialLinks direction="row" size="sm" />
      </div>

    </aside>
  )
}
