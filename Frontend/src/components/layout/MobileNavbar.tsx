import { Home, Trophy, Shield, Target, User, BookOpen, Settings, Star, Zap, Swords } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useUserStore } from '../../store/userStore'
import { useConfigStore } from '../../store/configStore'
import { useT } from '../../i18n'
import type { TranslationKey } from '../../i18n'

const ALL_LINKS: Array<{ nameKey: TranslationKey; icon: React.ComponentType<{ size: number }>; path: string }> = [
  { nameKey: 'nav_home',        icon: Home,     path: '/'            },
  { nameKey: 'nav_fantasy',     icon: Shield,   path: '/fantasy'     },
  { nameKey: 'nav_predictions', icon: Target,   path: '/predictions' },
  { nameKey: 'mob_leaderboard', icon: Trophy,   path: '/leaderboard' },
  { nameKey: 'mob_matches',     icon: Swords,   path: '/matches'     },
  { nameKey: 'nav_rules',       icon: BookOpen, path: '/rules'       },
  { nameKey: 'nav_events',      icon: Zap,      path: '/events'      },
  { nameKey: 'nav_votes',       icon: Star,     path: '/votes'       },
  { nameKey: 'nav_admin',       icon: Settings, path: '/admin'       },
]

export default function MobileNavbar() {
  const user     = useUserStore((s) => s.user)
  const isAdmin  = useUserStore((s) => s.isAdmin())
  const tabVis   = useConfigStore((s) => s.tabVisibility)
  const navigate = useNavigate()
  const { t }    = useT()

  const links = ALL_LINKS.filter(({ path }) => {
    const vis = tabVis[path] ?? 'all'
    if (vis === 'hidden') return false
    if (vis === 'admin' && !isAdmin) return false
    return true
  })

  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-black/80 backdrop-blur-2xl">
      <div className="grid h-16" style={{ gridTemplateColumns: `repeat(${links.length + 1}, 1fr)` }}>
        {links.map(({ nameKey, icon: Icon, path }) => (
          <NavLink key={path} to={path} end={path === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-all ${
                isActive ? 'text-cyan' : 'text-white/40'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className={isActive ? 'drop-shadow-[0_0_8px_rgba(0,229,255,0.8)] scale-110' : ''}>
                  <Icon size={20} />
                </div>
                <span>{t(nameKey)}</span>
              </>
            )}
          </NavLink>
        ))}

        {/* Profile button */}
        <button
          onClick={() => navigate(user ? '/profile' : '/auth')}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-white/40"
        >
          {user ? (
            <>
              <img src={user.avatar} alt="" className="w-6 h-6 rounded-full"
                onError={(e) => { e.currentTarget.style.display='none' }} />
              <span className="truncate max-w-[48px]">{user.login}</span>
            </>
          ) : (
            <>
              <User size={20} />
              <span>{t('mob_login')}</span>
            </>
          )}
        </button>
      </div>
    </div>
  )
}
