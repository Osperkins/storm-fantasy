import { LogOut, User, Sun, Moon } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import SocialLinks from './SocialLinks'
import { useUserStore } from '../../store/userStore'
import { useLeaderboardStore } from '../../store/leaderboardStore'
import { useLanguageStore } from '../../store/languageStore'
import { useT } from '../../i18n'
import type { TranslationKey } from '../../i18n'

const PAGE_TITLE_KEYS: Record<string, TranslationKey> = {
  '/':            'page_home',
  '/fantasy':     'page_fantasy',
  '/predictions': 'page_predictions',
  '/leaderboard': 'page_leaderboard',
  '/profile':     'page_profile',
  '/admin':       'page_admin',
  '/rules':       'page_rules',
}

export default function Topbar() {
  const { t } = useT()
  const user     = useUserStore((s) => s.user)
  const logout   = useUserStore((s) => s.logout)
  const navigate = useNavigate()
  const location = useLocation()
  const entries  = useLeaderboardStore((s) => s.entries)
  const lang     = useLanguageStore((s) => s.lang)
  const setLang  = useLanguageStore((s) => s.setLang)

  const [isLight, setIsLight] = useState(
    () => document.documentElement.classList.contains('light')
  )
  const toggleTheme = () => {
    const next = !isLight
    setIsLight(next)
    document.documentElement.classList.toggle('light', next)
    try { localStorage.setItem('storm-theme', next ? 'light' : 'dark') } catch (_) {}
  }

  const titleKey = PAGE_TITLE_KEYS[location.pathname]
  const title = titleKey ? t(titleKey) : ''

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
        <img
          src="/logo.png"
          alt="STORM Cup"
          className="h-8 w-auto flex-shrink-0 drop-shadow-[0_0_8px_rgba(0,229,255,0.4)]"
        />
        <span className="text-sm font-bold text-white/60 tracking-wide shrink-0">{title}</span>
        <SocialLinks direction="row" size="sm" />
      </div>

      <div className="flex items-center gap-2">

        {/* Language switcher — скрыт до полного перевода */}
        {/* <div className="flex items-center rounded-xl border border-white/10 overflow-hidden">
          {(['ru', 'en'] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className={`px-2.5 py-1.5 text-xs font-black transition-all ${
                lang === l
                  ? 'bg-cyan/20 text-cyan'
                  : 'text-white/30 hover:text-white/60 hover:bg-white/5'
              }`}
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div> */}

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
