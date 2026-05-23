import { Home, Trophy, Shield, Target, Settings, LogOut, Crown, TrendingUp } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useUserStore } from '../../store/userStore'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import SocialLinks from './SocialLinks'
import ThemeToggle from '../ui/ThemeToggle'
import { useState, useEffect } from 'react'

// ── MVP голосование ─────────────────────────────────────
const MVP_PLAYERS = ['bronchikk', 'Glamdring_q', 'kaifhub', 'modestxxx1784', 'smallsmileyface']

function MvpVoteBlock() {
  const user = useUserStore((s) => s.user)
  const storageKey = 'storm-mvp-vote'
  const [voted, setVoted] = useState<string | null>(() =>
    localStorage.getItem(storageKey)
  )
  const [votes, setVotes] = useState<Record<string, number>>(() => {
    try { return JSON.parse(localStorage.getItem('storm-mvp-counts') || '{}') } catch { return {} }
  })

  const handleVote = (nick: string) => {
    if (!user || voted) return
    const next = { ...votes, [nick]: (votes[nick] ?? 0) + 1 }
    setVotes(next)
    setVoted(nick)
    localStorage.setItem(storageKey, nick)
    localStorage.setItem('storm-mvp-counts', JSON.stringify(next))
  }

  const total = Object.values(votes).reduce((s, v) => s + v, 0)

  return (
    <div className="rounded-2xl border border-yellow-400/15 bg-yellow-400/5 p-3 space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-bold text-yellow-300">
        <Crown size={12} />МВП турнира
      </div>
      <div className="space-y-1">
        {MVP_PLAYERS.map((nick) => {
          const pct = total > 0 ? Math.round(((votes[nick] ?? 0) / total) * 100) : 0
          const isVoted = voted === nick
          return (
            <button
              key={nick}
              onClick={() => handleVote(nick)}
              disabled={!!voted || !user}
              className={`w-full text-left rounded-xl px-2.5 py-1.5 text-xs transition-all relative overflow-hidden ${
                isVoted
                  ? 'bg-yellow-400/20 border border-yellow-400/30 text-yellow-200'
                  : voted
                  ? 'bg-white/[0.02] border border-white/5 text-white/40 cursor-default'
                  : 'bg-white/[0.03] border border-white/5 text-white/70 hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              {voted && (
                <div
                  className="absolute inset-y-0 left-0 bg-yellow-400/10 transition-all"
                  style={{ width: `${pct}%` }}
                />
              )}
              <span className="relative flex items-center justify-between">
                <span className="font-semibold">{nick}</span>
                {voted && <span className="text-yellow-400/70">{pct}%</span>}
              </span>
            </button>
          )
        })}
      </div>
      {!user && <div className="text-[10px] text-white/30 text-center">Войди чтобы голосовать</div>}
      {voted && <div className="text-[10px] text-white/30 text-center">Твой голос учтён ✓</div>}
    </div>
  )
}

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
  { name: 'Главная',      icon: Home,   path: '/'            },
  { name: 'Фэнтези',      icon: Shield, path: '/fantasy'     },
  { name: 'Предсказания', icon: Target, path: '/predictions' },
  { name: 'Лидерборд',    icon: Trophy, path: '/leaderboard' },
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
    <aside className="hidden lg:flex w-64 min-h-screen border-r border-white/5 bg-black/30 backdrop-blur-xl p-5 flex-col flex-shrink-0">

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
      <div className="space-y-3 mt-2">
        {/* MvpVoteBlock скрыт до начала турнира */}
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