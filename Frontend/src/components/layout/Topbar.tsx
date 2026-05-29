import { LogOut, User, Sun, Moon } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useUserStore } from '../../store/userStore'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import { useThemeStore } from '../../store/themeStore'
import { useT } from '../../i18n'
import type { TranslationKey } from '../../i18n'
import SocialLinks from './SocialLinks'
import { useOnlineStats } from '../../hooks/useOnlineStats'

const PAGE_TITLE_KEYS: Record<string, TranslationKey> = {
  '/':            'page_home',
  '/fantasy':     'page_fantasy',
  '/predictions': 'page_predictions',
  '/leaderboard': 'page_leaderboard',
  '/profile':     'page_profile',
  '/admin':       'page_admin',
  '/rules':       'page_rules',
  '/votes':       'page_votes',
  '/events':      'page_events',
}

export default function Topbar() {
  const { t } = useT()
  const user     = useUserStore((s) => s.user)
  const logout   = useUserStore((s) => s.logout)
  const navigate = useNavigate()
  const location = useLocation()
  const entries     = useLeaderboardStore((s) => s.entries)
  const theme       = useThemeStore((s) => s.theme)
  const toggleTheme = useThemeStore((s) => s.toggle)
  const isLight     = theme === 'light'
  const titleKey = PAGE_TITLE_KEYS[location.pathname]
  const title = titleKey ? t(titleKey) : ''
  const liveStats = useOnlineStats()

  const userRank = user
    ? entries.find((e) => e.login.toLowerCase() === user.login.toLowerCase())?.rank ?? null
    : null

  const handleLogout = () => {
    logout()
    navigate('/auth')
  }

  return (
    <header className="h-16 border-b border-white/5 bg-white/5 backdrop-blur-xl px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-sm font-bold text-white/60 tracking-wide shrink-0">{title}</span>

        {liveStats && (
          <>
            <span className="hidden sm:block text-white/15 select-none shrink-0">·</span>

            {/* Online indicator */}
            <span className="hidden sm:flex items-center gap-1.5 text-xs text-white/40 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400/80 animate-pulse shrink-0" />
              <span className="tabular-nums text-green-400/70 font-semibold">{liveStats.online}</span>
              <span>онлайн</span>
            </span>

            <span className="hidden sm:block text-white/15 select-none shrink-0">·</span>

            {/* Total participants */}
            <span className="hidden sm:block text-xs text-white/40 shrink-0 tabular-nums">
              {liveStats.total} участников
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-2">

        {/* Social links — скрыты на мобиле */}
        <div className="hidden md:flex">
          <SocialLinks direction="row" size="sm" />
        </div>

        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          title={isLight ? 'Dark theme' : 'Light theme'}
          className="p-2 rounded-xl text-white/30 hover:text-white/70 hover:bg-white/5 transition-all"
        >
          {isLight ? <Moon size={16} /> : <Sun size={16} />}
        </button>

        {user ? (
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/profile')}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity"
              title={t('nav_profile')}
            >
              <img
                src={user.avatar}
                alt={user.login}
                className="w-9 h-9 rounded-full border border-cyan/30"
                onError={(e) => { e.currentTarget.style.display = 'none' }}
              />
              <span className="hidden sm:block text-sm font-semibold">{user.login}</span>
              {userRank !== null && (
                <span className="hidden sm:block text-xs font-black text-cyan/70 bg-cyan/10 border border-cyan/20 px-2 py-0.5 rounded-lg tabular-nums">
                  #{userRank}
                </span>
              )}
            </button>
            <button
              onClick={handleLogout}
              className="p-2 rounded-xl text-white/30 hover:text-red-400 hover:bg-red-400/10 transition-all"
              title={t('btn_logout')}
            >
              <LogOut size={16} />
            </button>
          </div>
        ) : (
          <button
            onClick={() => navigate('/auth')}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-cyan/10 border border-cyan/20 text-cyan text-sm font-semibold hover:bg-cyan/20 transition-all"
          >
            <User size={14} />
            {t('btn_login')}
          </button>
        )}
      </div>
    </header>
  )
}
