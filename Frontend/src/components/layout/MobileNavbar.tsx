import { Home, Trophy, Shield, Target, User, BookOpen, Settings } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useUserStore } from '../../store/userStore'

const ALL_LINKS = [
  { name: 'Главная',      icon: Home,     path: '/',            adminOnly: false },
  { name: 'Фэнтези',      icon: Shield,   path: '/fantasy',     adminOnly: false },
  { name: 'Предсказания', icon: Target,   path: '/predictions', adminOnly: false },
  { name: 'Топ',          icon: Trophy,   path: '/leaderboard', adminOnly: false },
  { name: 'Правила',      icon: BookOpen, path: '/rules',       adminOnly: false },
  { name: 'Админ',        icon: Settings, path: '/admin',       adminOnly: true  },
]

export default function MobileNavbar() {
  const user     = useUserStore((s) => s.user)
  const isAdmin  = useUserStore((s) => s.isAdmin())
  const navigate = useNavigate()

  const links = ALL_LINKS.filter((l) => !l.adminOnly || isAdmin)

  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-black/80 backdrop-blur-2xl">
      <div className="grid h-16" style={{ gridTemplateColumns: `repeat(${links.length + 1}, 1fr)` }}>
        {links.map(({ name, icon: Icon, path }) => (
          <NavLink key={name} to={path} end={path === '/'}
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
                <span>{name}</span>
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
              <span>Войти</span>
            </>
          )}
        </button>
      </div>
    </div>
  )
}