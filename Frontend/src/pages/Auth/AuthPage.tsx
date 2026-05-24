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
import { useT } from '../../i18n'
import { useLanguageStore } from '../../store/languageStore'

const FORM_URL = 'https://forms.gle/y3w4edNteGgTs3Pq8'

type Step = 'nickname' | 'create-password' | 'enter-password' | 'reset-password'

export default function AuthPage() {
  const { t } = useT()
  const lang    = useLanguageStore((s) => s.lang)
  const setLang = useLanguageStore((s) => s.setLang)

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
    if (trimmed.length < 2) { setError(t('auth_err_short_nick')); return }
    setLoading(true); setError('')
    try {
      const result = await authApi.checkNickname(trimmed)
      setDisplayLogin(result.display_nickname || trimmed)
      setStep(result.has_password ? 'enter-password' : 'create-password')
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth_err_check'))
    } finally { setLoading(false) }
  }

  // ── Шаг 2a ────────────────────────────────────────────────
  const handleCreatePassword = async () => {
    if (password.length < 8) { setError(t('auth_err_min8')); return }
    if (password !== confirm) { setError(t('auth_err_mismatch')); return }
    setLoading(true); setError('')
    try {
      await registerWithPassword(login.trim(), password, regCode.trim() || undefined)
      navigate(useUserStore.getState().isAdmin() ? '/admin' : '/fantasy')
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth_err_create'))
      setLoading(false)
    }
  }

  // ── Шаг 2b ────────────────────────────────────────────────
  const handleEnterPassword = async () => {
    if (!password) { setError(t('auth_err_no_pwd')); return }
    setLoading(true); setError('')
    try {
      await loginWithPassword(login.trim(), password)
      navigate(useUserStore.getState().isAdmin() ? '/admin' : '/fantasy')
    } catch (err) {
      setError(err instanceof Error ? err.message : t('auth_err_login'))
      setLoading(false)
    }
  }

  // ── Шаг 2c ────────────────────────────────────────────────
  const handleResetPassword = async () => {
    if (password.length < 8) { setError(t('auth_err_min8')); return }
    if (password !== confirm) { setError(t('auth_err_mismatch')); return }
    if (!resetToken.trim())  { setError(t('auth_err_no_token')); return }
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
    <div className="relative min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-cyan/10 blur-[120px]" />
      </div>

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


        {/* Card + side panel share this relative wrapper */}
        <div className="relative">

        <div className="rounded-3xl border border-white/10 bg-black/40 backdrop-blur-xl p-6 space-y-4">

          {/* ── Шаг 1: никнейм ────────────────────────────── */}
          {step === 'nickname' && (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl font-black">{t('auth_login_title')}</h2>
                  <p className="text-sm text-white/40 mt-1">{t('auth_login_subtitle')}</p>
                </div>
                {/* Language selector */}
                <div className="flex items-center gap-0.5 rounded-xl border border-white/10 overflow-hidden flex-shrink-0">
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
                </div>
              </div>
              <Field
                label={t('auth_nick_label')}
                value={login}
                onChange={(v) => { setLogin(v); setError('') }}
                placeholder={t('auth_nick_placeholder')}
                onEnter={handleNicknameSubmit}
                disabled={loading}
              />
              {error && <Err text={error} />}
              <button
                onClick={handleNicknameSubmit}
                disabled={loading || login.trim().length < 2}
                className="w-full py-3 rounded-2xl bg-cyan text-black font-black text-sm hover:bg-cyan/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {loading ? t('auth_checking') : t('btn_continue')}
              </button>
            </>
          )}

          {/* ── Шаг 2a: создать пароль ────────────────────── */}
          {step === 'create-password' && (
            <>
              <div>
                <h2 className="text-xl font-black">{t('auth_create_pwd_title')}</h2>
                <p className="text-sm text-white/40 mt-1">
                  {t('auth_hello', { name: displayLogin }).replace('{name}', displayLogin)}
                </p>
              </div>
              <PwdField label={t('auth_pwd_label')} value={password}
                onChange={(v) => { setPassword(v); setError('') }}
                show={showPwd} toggle={() => setShowPwd(!showPwd)}
                placeholder={t('auth_pwd_placeholder')} onEnter={() => {}} />
              <PwdField label={t('auth_confirm_label')} value={confirm}
                onChange={(v) => { setConfirm(v); setError('') }}
                show={showConfirm} toggle={() => setShowConfirm(!showConfirm)}
                placeholder={t('auth_confirm_placeholder')} onEnter={() => {}} />
              <Field label={t('auth_code_label')} value={regCode}
                onChange={(v) => { setRegCode(v); setError('') }}
                placeholder={t('auth_code_placeholder')}
                onEnter={handleCreatePassword} disabled={loading} />
              <p className="text-xs text-white/30 leading-relaxed -mt-1">
                {t('auth_code_hint').split('заполнения формы')[0]}
                <a href={FORM_URL} target="_blank" rel="noopener noreferrer"
                  className="text-cyan/60 hover:text-cyan underline underline-offset-2 transition-colors">
                  {lang === 'ru' ? 'заполнения формы' : 'the form'}
                </a>
                {lang === 'ru' ? ' и обновляется каждые 6 часов. Уже заполнил — проверь ЛС от организатора.' : ' and updates every 6 hours. Already filled? Check DMs.'}
              </p>
              {error && <Err text={error} />}
              <button
                onClick={handleCreatePassword}
                disabled={loading || password.length < 8 || !confirm}
                className="w-full py-3 rounded-2xl bg-cyan text-black font-black text-sm hover:bg-cyan/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {loading ? t('auth_creating') : t('auth_set_pwd_btn')}
              </button>
              <Back label={t('btn_back')} onClick={back} />
            </>
          )}

          {/* ── Шаг 2b: ввести пароль ─────────────────────── */}
          {step === 'enter-password' && (
            <>
              <div>
                <h2 className="text-xl font-black">{t('auth_enter_pwd_title')}</h2>
                <p className="text-sm text-white/40 mt-1">
                  {lang === 'ru' ? 'Аккаунт ' : 'Account '}<span className="text-cyan font-semibold">{displayLogin}</span>
                </p>
              </div>
              <PwdField label={t('auth_pwd_label')} value={password}
                onChange={(v) => { setPassword(v); setError('') }}
                show={showPwd} toggle={() => setShowPwd(!showPwd)}
                placeholder={t('auth_pwd_placeholder')} onEnter={handleEnterPassword} />
              {error && <Err text={error} />}
              <button
                onClick={handleEnterPassword}
                disabled={loading || !password}
                className="w-full py-3 rounded-2xl bg-cyan text-black font-black text-sm hover:bg-cyan/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {loading ? t('auth_entering') : t('auth_enter_pwd_btn')}
              </button>
              <p className="text-center text-xs text-white/25 py-1">
                {t('auth_forgot_pwd')}
              </p>
              <Back label={t('btn_back')} onClick={back} />
            </>
          )}

          {/* ── Шаг 2c: сброс пароля ──────────────────────── */}
          {step === 'reset-password' && (
            <>
              <div>
                <h2 className="text-xl font-black">{t('auth_reset_pwd_title')}</h2>
                <p className="text-sm text-white/40 mt-1">
                  {lang === 'ru' ? 'Аккаунт ' : 'Account '}<span className="text-cyan font-semibold">{displayLogin}</span>
                </p>
              </div>
              <PwdField label={t('auth_new_pwd_label')} value={password}
                onChange={(v) => { setPassword(v); setError('') }}
                show={showPwd} toggle={() => setShowPwd(!showPwd)}
                placeholder={t('auth_pwd_placeholder')} onEnter={() => {}} />
              <PwdField label={t('auth_confirm_label')} value={confirm}
                onChange={(v) => { setConfirm(v); setError('') }}
                show={showConfirm} toggle={() => setShowConfirm(!showConfirm)}
                placeholder={t('auth_confirm_placeholder')} onEnter={() => {}} />
              <Field label={t('auth_reset_token_label')} value={resetToken}
                onChange={(v) => { setResetToken(v); setError('') }}
                placeholder={t('auth_reset_token_placeholder')}
                onEnter={handleResetPassword} disabled={loading} />
              {error && <Err text={error} />}
              <button
                onClick={handleResetPassword}
                disabled={loading || password.length < 8 || !confirm || !resetToken.trim()}
                className="w-full py-3 rounded-2xl bg-orange text-black font-black text-sm hover:bg-orange/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {loading ? t('auth_resetting') : t('auth_reset_btn')}
              </button>
              <Back label={t('btn_back')} onClick={back} />
            </>
          )}

        </div>

        {/* ── Info panel — absolute to the right, top-aligned with card ── */}
        <motion.aside
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.35, delay: 0.15 }}
          className="hidden xl:flex flex-col absolute left-[calc(100%+3rem)] top-0 w-60 gap-3"
        >
          <div className="rounded-3xl border border-white/8 bg-black/30 backdrop-blur-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Clock size={14} className="text-cyan flex-shrink-0" />
              <span className="text-[11px] font-bold text-white/50 uppercase tracking-widest">
                {t('auth_code_info_title')}
              </span>
            </div>

            <p className="text-sm text-white/70 leading-relaxed">
              {lang === 'ru'
                ? <>{t('auth_code_info_updates').replace('Код обновляется ', '')}{' '}<span className="text-cyan font-semibold">каждые 6 часов</span>.</>
                : <>{t('auth_code_info_updates')}</>
              }
            </p>

            <p className="text-sm text-white/45 leading-relaxed">
              {t('auth_code_info_get')}{' '}
              <a href={FORM_URL} target="_blank" rel="noopener noreferrer"
                className="text-cyan/70 hover:text-cyan underline underline-offset-2 transition-colors">
                {t('auth_code_info_form')}
              </a>
              {t('auth_code_info_dm')}
            </p>

            <a href={FORM_URL} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-cyan/10 border border-cyan/20 text-cyan text-xs font-bold hover:bg-cyan/20 transition-all"
            >
              <ExternalLink size={12} />
              {t('auth_code_info_form_btn')}
            </a>
          </div>

          <div className="flex items-start gap-2 px-1">
            <Info size={12} className="text-white/20 flex-shrink-0 mt-0.5" />
            <p className="text-[11px] text-white/25 leading-relaxed">
              {t('auth_code_info_note')}
            </p>
          </div>
        </motion.aside>

        </div>{/* end relative card wrapper */}

        <div className="mt-6 flex justify-center">
          <SocialLinks direction="row" size="md" />
        </div>
      </motion.div>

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

function Back({ onClick, label = '← Назад' }: { onClick: () => void; label?: string }) {
  return (
    <button onClick={onClick} className="w-full text-xs text-white/30 hover:text-white/60 transition-colors py-1">
      {label}
    </button>
  )
}
