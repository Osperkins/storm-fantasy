import { Home, Trophy, Shield, Target, Settings, LogOut, TrendingUp, BookOpen } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useUserStore } from '../../store/userStore'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import SocialLinks from './SocialLinks'
import ThemeToggle from '../ui/ThemeToggle'
import { useEffect } from 'react'

// TODO: раскомментировать MvpVoteBlock перед стартом турнира
// import MvpVoteBlock from './MvpVoteBlock'  ← вынести в отдельный файл когда понадобится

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

const NAV_LINKS = [
  { name: 'Главная',      icon: Home,     path: '/'            },
  { name: 'Фэнтези',      icon: Shield,   path: '/fantasy'     },
  { name: 'Предсказания', icon: Target,   path: '/predictions' },
  { name: 'Лидерборд',    icon: Trophy,   path: '/leaderboard' },
  { name: 'Правила',      icon: BookOpen, path: '/rules'       },
]

export default function Sidebar() {
  const user     = useUserStore((s) => s.user)
  const isAdmin  = useUserStore((s) => s.isAdmin())
  const logout   = useUserStore((s) => s.logout)
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()   // userStore.logout() now calls syncUserId('anonymous') internally
    navigate('/auth')
  }

  return (
    <aside className="hidden lg:flex w-64 h-screen overflow-y-auto border-r border-white/5 bg-black/30 backdrop-blur-xl p-5 flex-col flex-shrink-0 sticky top-0">

      <NavLink to="/" className="block mb-8">
        <div className="text-2xl font-black text-cyan drop-shadow-[0_0_12px_rgba(0,229,255,0.7)]">STORM</div>
        <div className="text-orange font-bold tracking-widest text-sm">FANTASY</div>
      </NavLink>

      <nav className="space-y-1 flex-1">
        {NAV_LINKS.map(({ name, icon: Icon, path }) => (
          <NavLink
            key={name} to={path} end={path === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-2xl px-4 py-3 transition-all border text-sm font-semibold ${
                isActive
                  ? 'border-cyan/30 bg-cyan/10 text-cyan'
                  : 'border-transparent text-white/60 hover:text-white hover:bg-white/5 hover:border-white/5'
              }`
            }
          >
            <Icon size={18} />{name}
          </NavLink>
        ))}

        {isAdmin && (
          <NavLink to="/admin"
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-2xl px-4 py-3 transition-all border text-sm font-semibold mt-2 ${
                isActive
                  ? 'border-orange/30 bg-orange/10 text-orange'
                  : 'border-orange/10 text-orange/60 hover:text-orange hover:bg-orange/5'
              }`
            }
          >
            <Settings size={18} />Админ-панель
          </NavLink>
        )}
      </nav>

      {/* Sidebar widgets */}
      <div className="mt-2">
        <TopPlayersBlock />
      </div>

      <div className="pt-3 border-t border-white/5 mt-3 space-y-1">
        <ThemeToggle />
        <SocialLinks direction="col" />
      </div>

      <div className="pt-4 border-t border-white/10">
        {user ? (
          <div className="space-y-2">
            <button
              onClick={() => navigate('/profile')}
              className="w-full flex items-center gap-3 rounded-2xl bg-white/5 border border-white/5 p-3 hover:bg-white/8 transition-all text-left"
            >
              <img src={user.avatar} alt={user.login}
                className="w-9 h-9 rounded-full border border-cyan/30 flex-shrink-0"
                onError={(e) => { e.currentTarget.style.display = 'none' }} />
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm truncate">{user.login}</div>
                <div className={`text-xs ${user.role === 'admin' ? 'text-orange' : 'text-green-400'}`}>
                  {user.role === 'admin' ? '⚡ Админ' : '✓ Игрок'} · Профиль →
                </div>
              </div>
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 text-xs text-white/30 hover:text-red-400 transition-colors px-1"
            >
              <LogOut size={12} />Выйти
            </button>
          </div>
        ) : (
          <NavLink to="/auth"
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-2xl bg-cyan/10 border border-cyan/20 text-cyan text-sm font-semibold hover:bg-cyan/20 transition-all"
          >
            Войти
          </NavLink>
        )}
      </div>
    </aside>
  )
}