// Frontend/src/pages/Auth/AuthPage.tsx
//
// Поток входа в три шага — как было задумано:
//   1. nickname            — ввели никнейм, сервер сказал есть/нет в форме
//                            и нужно ли создавать пароль
//   2a. create-password    — первый вход, создаём пароль
//   2b. enter-password     — повторный вход, вводим существующий пароль
//
// Принципиальное отличие от прежней версии:
//   - localStorage с паролями больше не используется (Finding 3).
//   - Никаких запросов к Google Sheets с фронта для проверки никнейма —
//     это делает бэкенд через /api/auth/check.
//   - Минимальная длина пароля поднята с 4 до 8 символов.

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Swords, Lock, ExternalLink, Eye, EyeOff } from 'lucide-react'
import { useUserStore } from '../../store/userStore'
import * as authApi from '../../services/auth/api'
import SocialLinks from '../../components/layout/SocialLinks'

const FORM_URL = 'https://forms.gle/y3w4edNteGgTs3Pq8'

type Step = 'nickname' | 'create-password' | 'enter-password'

export default function AuthPage() {
  const [step, setStep]         = useState<Step>('nickname')
  const [login, setLogin]       = useState('')        // то, что ввёл пользователь
  const [displayLogin, setDisplayLogin] = useState('') // правильный регистр из формы
  const [password, setPassword] = useState('')
  const [confirm, setConfirm]   = useState('')
  const [regCode, setRegCode]   = useState('')
  const [showPwd, setShowPwd]   = useState(false)
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  const loginWithPassword    = useUserStore((s) => s.loginWithPassword)
  const registerWithPassword = useUserStore((s) => s.registerWithPassword)
  const navigate             = useNavigate()

  // ── Шаг 1: ввели никнейм ──────────────────────────────────
  const handleNicknameSubmit = async () => {
    const trimmed = login.trim()
    if (trimmed.length < 2) {
      setError('Никнейм слишком короткий')
      return
    }

    setLoading(true)
    setError('')

    try {
      // Сервер сходит в Google Sheets и в нашу БД и скажет, что делать дальше.
      const result = await authApi.checkNickname(trimmed)

      if (!result.exists) {
        setError('Никнейм не найден. Зарегистрируйся через форму ниже.')
        setLoading(false)
        return
      }

      // Запоминаем красивый регистр для отображения в шапке следующего шага.
      setDisplayLogin(result.display_nickname || trimmed)

      // Развилка: есть ли уже пароль для этого никнейма?
      if (result.has_password) {
        setStep('enter-password')
      } else {
        setStep('create-password')
      }
      setLoading(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка проверки. Попробуй ещё раз.')
      setLoading(false)
    }
  }

  // ── Шаг 2a: создаём пароль (первый вход) ──────────────────
  const handleCreatePassword = async () => {
    // Валидация на фронте — для быстрой обратной связи. Сервер
    // продублирует проверку через min_length в Pydantic-схеме.
    if (password.length < 8) {
      setError('Минимум 8 символов')
      return
    }
    if (password !== confirm) {
      setError('Пароли не совпадают')
      return
    }

    setLoading(true)
    setError('')

    try {
      await registerWithPassword(login.trim(), password, regCode.trim() || undefined)
      const isAdmin = useUserStore.getState().isAdmin()
      navigate(isAdmin ? '/admin' : '/fantasy')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать пароль')
      setLoading(false)
    }
  }

  // ── Шаг 2b: вводим существующий пароль ────────────────────
  const handleEnterPassword = async () => {
    if (!password) {
      setError('Введи пароль')
      return
    }

    setLoading(true)
    setError('')

    try {
      await loginWithPassword(login.trim(), password)
      const isAdmin = useUserStore.getState().isAdmin()
      navigate(isAdmin ? '/admin' : '/fantasy')
    } catch (err) {
      // Сервер намеренно возвращает одинаковое сообщение для
      // 'нет такого никнейма' и 'неверный пароль' — мы его просто
      // показываем как есть.
      setError(err instanceof Error ? err.message : 'Неверный никнейм или пароль')
      setLoading(false)
    }
  }

  const back = () => {
    setStep('nickname')
    setError('')
    setPassword('')
    setConfirm('')
    setRegCode('')
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-cyan/10 blur-[120px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative w-full max-w-sm"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-cyan/10 border border-cyan/20 mb-4">
            <Swords size={28} className="text-cyan" />
          </div>
          <h1 className="text-3xl font-black text-cyan">STORM</h1>
          <p className="text-orange font-bold tracking-widest text-sm">FANTASY</p>
        </div>

        {step === 'nickname' && (
          <div className="mb-4 rounded-2xl border border-orange/20 bg-orange/5 px-4 py-3 flex items-start gap-3">
            <Lock size={15} className="text-orange flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-orange">Регистрация закрыта</div>
              <div className="text-xs text-orange/70 mt-0.5">Только участники из формы могут войти</div>
            </div>
          </div>
        )}

        <div className="rounded-3xl border border-white/10 bg-black/40 backdrop-blur-xl p-6 space-y-4">

          {step === 'nickname' && (
            <>
              <div>
                <h2 className="text-xl font-black">Войти</h2>
                <p className="text-sm text-white/40 mt-1">Введи никнейм из формы регистрации</p>
              </div>
              <Field
                label="Никнейм"
                value={login}
                onChange={(v) => { setLogin(v); setError('') }}
                placeholder="Например: Yaggodl"
                onEnter={handleNicknameSubmit}
                disabled={loading}
              />
              {error && <Err text={error} />}
              <button
                onClick={handleNicknameSubmit}
                disabled={loading || login.trim().length < 2}
                className="w-full py-3 rounded-2xl bg-cyan text-black font-black text-sm hover:bg-cyan/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {loading ? 'Проверяем...' : 'Продолжить'}
              </button>
              <a
                href={FORM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-2xl border border-white/10 bg-white/5 text-white/60 text-sm hover:bg-white/10 hover:text-white transition-all"
              >
                <ExternalLink size={14} />Зарегистрироваться через форму
              </a>
            </>
          )}

          {step === 'create-password' && (
            <>
              <div>
                <h2 className="text-xl font-black">Создай пароль</h2>
                <p className="text-sm text-white/40 mt-1">
                  Привет, <span className="text-cyan font-semibold">{displayLogin}</span>!
                </p>
              </div>
              <PwdField
                label="Пароль"
                value={password}
                onChange={(v) => { setPassword(v); setError('') }}
                show={showPwd}
                toggle={() => setShowPwd(!showPwd)}
                placeholder="Минимум 8 символов"
                onEnter={() => {}}
              />
              <PwdField
                label="Подтверждение"
                value={confirm}
                onChange={(v) => { setConfirm(v); setError('') }}
                show={showPwd}
                toggle={() => setShowPwd(!showPwd)}
                placeholder="Повтори пароль"
                onEnter={() => {}}
              />
              <Field
                label="Код доступа"
                value={regCode}
                onChange={(v) => { setRegCode(v); setError('') }}
                placeholder="Введи код из формы регистрации"
                onEnter={handleCreatePassword}
                disabled={loading}
              />
              {error && <Err text={error} />}
              <button
                onClick={handleCreatePassword}
                disabled={loading || password.length < 8 || !confirm}
                className="w-full py-3 rounded-2xl bg-cyan text-black font-black text-sm hover:bg-cyan/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {loading ? 'Создаём...' : 'Установить пароль и войти'}
              </button>
              <Back onClick={back} />
            </>
          )}

          {step === 'enter-password' && (
            <>
              <div>
                <h2 className="text-xl font-black">Введи пароль</h2>
                <p className="text-sm text-white/40 mt-1">
                  Аккаунт <span className="text-cyan font-semibold">{displayLogin}</span>
                </p>
              </div>
              <PwdField
                label="Пароль"
                value={password}
                onChange={(v) => { setPassword(v); setError('') }}
                show={showPwd}
                toggle={() => setShowPwd(!showPwd)}
                placeholder="Твой пароль"
                onEnter={handleEnterPassword}
              />
              {error && <Err text={error} />}
              <button
                onClick={handleEnterPassword}
                disabled={loading || !password}
                className="w-full py-3 rounded-2xl bg-cyan text-black font-black text-sm hover:bg-cyan/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {loading ? 'Входим...' : 'Войти'}
              </button>
              <Back onClick={back} />
            </>
          )}
        </div>

        <div className="mt-6 flex justify-center">
          <SocialLinks direction="row" size="md" />
        </div>
      </motion.div>
    </div>
  )
}

// ── Маленькие вспомогательные компоненты, как было ──────────

function Err({ text }: { text: string }) {
  return (
    <div className="px-3 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
      {text}
    </div>
  )
}

function Field({
  label, value, onChange, placeholder, onEnter, disabled,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder: string
  onEnter: () => void
  disabled?: boolean
}) {
  return (
    <div>
      <label className="text-xs text-white/40 font-semibold uppercase tracking-wider block mb-1.5">
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onEnter()}
        placeholder={placeholder}
        disabled={disabled}
        maxLength={32}
        className="w-full px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white placeholder-white/20 focus:outline-none focus:border-cyan/40 transition-all text-sm disabled:opacity-50"
      />
    </div>
  )
}

function PwdField({
  label, value, onChange, show, toggle, placeholder, onEnter,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  show: boolean
  toggle: () => void
  placeholder: string
  onEnter: () => void
}) {
  return (
    <div>
      <label className="text-xs text-white/40 font-semibold uppercase tracking-wider block mb-1.5">
        {label}
      </label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onEnter()}
          placeholder={placeholder}
          className="w-full px-4 py-3 pr-11 rounded-2xl bg-white/5 border border-white/10 text-white placeholder-white/20 focus:outline-none focus:border-cyan/40 transition-all text-sm"
        />
        <button
          type="button"
          onClick={toggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60"
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </div>
  )
}

function Back({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full text-xs text-white/30 hover:text-white/60 transition-colors py-1">
      ← Назад
    </button>
  )
}