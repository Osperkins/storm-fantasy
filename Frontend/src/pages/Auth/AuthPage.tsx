// Frontend/src/pages/Auth/AuthPage.tsx
//
// Шаги авторизации:
//   1. nickname         — вводим никнейм, сервер говорит есть/нет пароль
//   2a. create-password — первый вход: создаём пароль + код доступа
//   2b. enter-password  — повторный вход: вводим пароль
//   2c. reset-password  — забыли пароль: новый пароль + мастер-токен

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Swords, ExternalLink, Eye, EyeOff, Clock, Info } from 'lucide-react'
import { useUserStore } from '../../store/userStore'
import * as authApi from '../../services/auth/api'
import SocialLinks from '../../components/layout/SocialLinks'

const FORM_URL = 'https://forms.gle/y3w4edNteGgTs3Pq8'

type Step = 'nickname' | 'create-password' | 'enter-password' | 'reset-password'

export default function AuthPage() {
  const [step, setStep]               = useState<Step>('nickname')
  const [login, setLogin]             = useState('')
  const [displayLogin, setDisplayLogin] = useState('')
  const [password, setPassword]       = useState('')
  const [confirm, setConfirm]         = useState('')
  const [regCode, setRegCode]         = useState('')
  const [resetToken, setResetToken]   = useState('')
  const [showPwd,     setShowPwd]     = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError]             = useState('')
  const [loading, setLoading]         = useState(false)

  const loginWithPassword    = useUserStore((s) => s.loginWithPassword)
  const registerWithPassword = useUserStore((s) => s.registerWithPassword)
  const navigate             = useNavigate()

  // ── Шаг 1 ─────────────────────────────────────────────────
  const handleNicknameSubmit = async () => {
    const trimmed = login.trim()
    if (trimmed.length < 2) { setError('Никнейм слишком короткий'); return }
    setLoading(true); setError('')
    try {
      const result = await authApi.checkNickname(trimmed)
      setDisplayLogin(result.display_nickname || trimmed)
      setStep(result.has_password ? 'enter-password' : 'create-password')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка проверки')
    } finally { setLoading(false) }
  }

  // ── Шаг 2a ────────────────────────────────────────────────
  const handleCreatePassword = async () => {
    if (password.length < 8) { setError('Минимум 8 символов'); return }
    if (password !== confirm) { setError('Пароли не совпадают'); return }
    setLoading(true); setError('')
    try {
      await registerWithPassword(login.trim(), password, regCode.trim() || undefined)
      navigate(useUserStore.getState().isAdmin() ? '/admin' : '/fantasy')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать пароль')
      setLoading(false)
    }
  }

  // ── Шаг 2b ────────────────────────────────────────────────
  const handleEnterPassword = async () => {
    if (!password) { setError('Введи пароль'); return }
    setLoading(true); setError('')
    try {
      await loginWithPassword(login.trim(), password)
      navigate(useUserStore.getState().isAdmin() ? '/admin' : '/fantasy')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Неверный никнейм или пароль')
      setLoading(false)
    }
  }

  // ── Шаг 2c ────────────────────────────────────────────────
  const handleResetPassword = async () => {
    if (password.length < 8) { setError('Минимум 8 символов'); return }
    if (password !== confirm) { setError('Пароли не совпадают'); return }
    if (!resetToken.trim())  { setError('Введи токен сброса'); return }
    setLoading(true); setError('')
    try {
      await authApi.resetPassword(login.trim(), password, resetToken.trim())
      // Сервер создал сессию. Вызываем init() — он дёрнет /api/auth/me,
      // синхронизирует userStore + fantasyStore + predictionsStore через syncUserId.
      await useUserStore.getState().init()
      navigate(useUserStore.getState().isAdmin() ? '/admin' : '/fantasy')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сбросить пароль')
      setLoading(false)
    }
  }

  const back = () => {
    setStep('nickname')
    setError(''); setPassword(''); setConfirm(''); setRegCode(''); setResetToken('')
    setShowPwd(false); setShowConfirm(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-cyan/10 blur-[120px]" />
      </div>

      {/* Flex row: form (always) + info panel (xl+) */}
      <div className="flex items-center justify-center gap-8 w-full">

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative w-full max-w-sm"
      >
        {/* Логотип */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-cyan/10 border border-cyan/20 mb-4">
            <Swords size={28} className="text-cyan" />
          </div>
          <h1 className="text-3xl font-black text-cyan">STORM</h1>
          <p className="text-orange font-bold tracking-widest text-sm">FANTASY</p>
        </div>


        <div className="rounded-3xl border border-white/10 bg-black/40 backdrop-blur-xl p-6 space-y-4">

          {/* ── Шаг 1: никнейм ────────────────────────────── */}
          {step === 'nickname' && (
            <>
              <div>
                <h2 className="text-xl font-black">Войти</h2>
                <p className="text-sm text-white/40 mt-1">Введи свой никнейм</p>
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

          {/* ── Шаг 2a: создать пароль ────────────────────── */}
          {step === 'create-password' && (
            <>
              <div>
                <h2 className="text-xl font-black">Создай пароль</h2>
                <p className="text-sm text-white/40 mt-1">
                  Привет, <span className="text-cyan font-semibold">{displayLogin}</span>!
                </p>
              </div>
              <PwdField label="Пароль" value={password}
                onChange={(v) => { setPassword(v); setError('') }}
                show={showPwd} toggle={() => setShowPwd(!showPwd)}
                placeholder="Минимум 8 символов" onEnter={() => {}} />
              <PwdField label="Подтверждение" value={confirm}
                onChange={(v) => { setConfirm(v); setError('') }}
                show={showConfirm} toggle={() => setShowConfirm(!showConfirm)}
                placeholder="Повтори пароль" onEnter={() => {}} />
              <Field label="Код доступа" value={regCode}
                onChange={(v) => { setRegCode(v); setError('') }}
                placeholder="Код из формы регистрации"
                onEnter={handleCreatePassword} disabled={loading} />
              <p className="text-xs text-white/30 leading-relaxed -mt-1">
                Код выдаётся после{' '}
                <a
                  href={FORM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyan/60 hover:text-cyan underline underline-offset-2 transition-colors"
                >
                  заполнения формы
                </a>
                {' '}и обновляется каждые 6 часов. Уже заполнил — проверь ЛС от организатора.
              </p>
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

          {/* ── Шаг 2b: ввести пароль ─────────────────────── */}
          {step === 'enter-password' && (
            <>
              <div>
                <h2 className="text-xl font-black">Введи пароль</h2>
                <p className="text-sm text-white/40 mt-1">
                  Аккаунт <span className="text-cyan font-semibold">{displayLogin}</span>
                </p>
              </div>
              <PwdField label="Пароль" value={password}
                onChange={(v) => { setPassword(v); setError('') }}
                show={showPwd} toggle={() => setShowPwd(!showPwd)}
                placeholder="Твой пароль" onEnter={handleEnterPassword} />
              {error && <Err text={error} />}
              <button
                onClick={handleEnterPassword}
                disabled={loading || !password}
                className="w-full py-3 rounded-2xl bg-cyan text-black font-black text-sm hover:bg-cyan/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {loading ? 'Входим...' : 'Войти'}
              </button>
              <p className="text-center text-xs text-white/25 py-1">
                Забыл пароль? Обратись к администратору
              </p>
              <Back onClick={back} />
            </>
          )}

          {/* ── Шаг 2c: сброс пароля ──────────────────────── */}
          {step === 'reset-password' && (
            <>
              <div>
                <h2 className="text-xl font-black">Сброс пароля</h2>
                <p className="text-sm text-white/40 mt-1">
                  Аккаунт <span className="text-cyan font-semibold">{displayLogin}</span>
                </p>
              </div>
              <PwdField label="Новый пароль" value={password}
                onChange={(v) => { setPassword(v); setError('') }}
                show={showPwd} toggle={() => setShowPwd(!showPwd)}
                placeholder="Минимум 8 символов" onEnter={() => {}} />
              <PwdField label="Подтверждение" value={confirm}
                onChange={(v) => { setConfirm(v); setError('') }}
                show={showConfirm} toggle={() => setShowConfirm(!showConfirm)}
                placeholder="Повтори пароль" onEnter={() => {}} />
              <Field label="Токен сброса" value={resetToken}
                onChange={(v) => { setResetToken(v); setError('') }}
                placeholder="Код из Vercel env REGISTRATION_CODE"
                onEnter={handleResetPassword} disabled={loading} />
              {error && <Err text={error} />}
              <button
                onClick={handleResetPassword}
                disabled={loading || password.length < 8 || !confirm || !resetToken.trim()}
                className="w-full py-3 rounded-2xl bg-orange text-black font-black text-sm hover:bg-orange/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {loading ? 'Сбрасываем...' : 'Сбросить пароль и войти'}
              </button>
              <Back onClick={back} />
            </>
          )}

        </div>

        <div className="mt-6 flex justify-center">
          <SocialLinks direction="row" size="md" />
        </div>
      </motion.div>

      {/* ── Info panel (xl+ only, right of form) ────────────── */}
      <motion.aside
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.35, delay: 0.15 }}
        className="hidden xl:flex flex-col w-56 flex-shrink-0 gap-3"
      >
        <div className="rounded-3xl border border-white/8 bg-black/30 backdrop-blur-xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Clock size={14} className="text-cyan flex-shrink-0" />
            <span className="text-[11px] font-bold text-white/50 uppercase tracking-widest">
              Код доступа
            </span>
          </div>

          <p className="text-sm text-white/70 leading-relaxed">
            Код обновляется{' '}
            <span className="text-cyan font-semibold">каждые 6 часов</span>.
          </p>

          <p className="text-sm text-white/45 leading-relaxed">
            Получить его можно, заполнив{' '}
            <a
              href={FORM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan/70 hover:text-cyan underline underline-offset-2 transition-colors"
            >
              форму участника
            </a>
            . Код придёт в личные сообщения от организатора.
          </p>

          <a
            href={FORM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-cyan/10 border border-cyan/20 text-cyan text-xs font-bold hover:bg-cyan/20 transition-all"
          >
            <ExternalLink size={12} />
            Заполнить форму
          </a>
        </div>

        <div className="flex items-start gap-2 px-1">
          <Info size={12} className="text-white/20 flex-shrink-0 mt-0.5" />
          <p className="text-[11px] text-white/25 leading-relaxed">
            Если уже заполнял форму — проверь ЛС от организатора или напиши ему напрямую.
          </p>
        </div>
      </motion.aside>

      </div>{/* end flex row */}
    </div>
  )
}

// ── Вспомогательные компоненты ───────────────────────────────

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
  label: string; value: string; onChange: (v: string) => void
  placeholder: string; onEnter: () => void; disabled?: boolean
}) {
  return (
    <div>
      <label className="text-xs text-white/40 font-semibold uppercase tracking-wider block mb-1.5">
        {label}
      </label>
      <input
        type="text" value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onEnter()}
        placeholder={placeholder} disabled={disabled} maxLength={64}
        className="w-full px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-white placeholder-white/20 focus:outline-none focus:border-cyan/40 transition-all text-sm disabled:opacity-50"
      />
    </div>
  )
}

function PwdField({
  label, value, onChange, show, toggle, placeholder, onEnter,
}: {
  label: string; value: string; onChange: (v: string) => void
  show: boolean; toggle: () => void; placeholder: string; onEnter: () => void
}) {
  return (
    <div>
      <label className="text-xs text-white/40 font-semibold uppercase tracking-wider block mb-1.5">
        {label}
      </label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'} value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onEnter()}
          placeholder={placeholder}
          className="w-full px-4 py-3 pr-11 rounded-2xl bg-white/5 border border-white/10 text-white placeholder-white/20 focus:outline-none focus:border-cyan/40 transition-all text-sm"
        />
        <button type="button" onClick={toggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60">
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
