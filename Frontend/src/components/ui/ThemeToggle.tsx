import { Sun, Moon } from 'lucide-react'
import { useThemeStore } from '../../store/themeStore'

export default function ThemeToggle() {
  const { theme, toggle } = useThemeStore()
  const isLight = theme === 'light'

  return (
    <button
      onClick={toggle}
      title={isLight ? 'Тёмная тема' : 'Светлая тема'}
      className="flex items-center gap-2 w-full rounded-xl px-3 py-1.5 text-xs font-medium text-white/40 hover:text-white/70 hover:bg-white/5 transition-all"
    >
      {isLight
        ? <Moon size={13} className="flex-shrink-0" />
        : <Sun  size={13} className="flex-shrink-0" />}
      {isLight ? 'Тёмная тема' : 'Светлая тема'}
    </button>
  )
}
