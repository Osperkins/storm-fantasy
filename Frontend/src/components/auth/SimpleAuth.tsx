import { useState } from 'react'
import { useUserStore } from '../../store/userStore'

export default function SimpleAuth() {
  const [name, setName]     = useState('')
  const [error, setError]   = useState('')
  const setUser             = useUserStore((s) => s.setUser)

  const handleSubmit = () => {
    const trimmed = name.trim()
    if (trimmed.length < 2) {
      setError('Введи никнейм (минимум 2 символа)')
      return
    }
    if (trimmed.length > 32) {
      setError('Никнейм слишком длинный')
      return
    }
    // Generate stable avatar from nickname
    const avatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(trimmed)}`
    setUser({ id: trimmed.toLowerCase(), login: trimmed, avatar})
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-white/40 leading-relaxed">
        Введи никнейм чтобы сохранить ростер
      </p>
      <input
        type="text"
        value={name}
        onChange={(e) => { setName(e.target.value); setError('') }}
        onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
        placeholder="Твой никнейм"
        maxLength={32}
        className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder-white/30 focus:outline-none focus:border-cyan/40 transition-all"
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
      <button
        onClick={handleSubmit}
        className="w-full px-4 py-2.5 rounded-xl bg-cyan/10 border border-cyan/20 text-cyan font-semibold text-sm hover:bg-cyan/20 transition-all"
      >
        Войти
      </button>
    </div>
  )
}