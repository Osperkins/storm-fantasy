import { useState } from 'react'
import { Edit3, Trophy, Download, RefreshCw, Save, Trash2, Star } from 'lucide-react'
import toast from 'react-hot-toast'
import type { LeaderboardEntry } from '../../../store/leaderboardStore'

interface Props {
  entries:            LeaderboardEntry[]
  fetchLeaderboard:   () => void
  setPredictionPoints:(userId: string, pts: number) => void
}

export function ManualScoreEditor({ entries, fetchLeaderboard, setPredictionPoints }: Props) {
  // ── Manual score override ──────────────────────────────
  const [scoreForm,    setScoreForm]    = useState({ userId: '', day: 1 as 1 | 2, pts: '' })
  const [scoreLoading, setScoreLoading] = useState(false)

  // ── Prediction points ──────────────────────────────────
  const [predForm,    setPredForm]    = useState({ userId: '', pts: '' })
  const [predLoading, setPredLoading] = useState(false)

  // ── Batch CSV import ───────────────────────────────────
  const [csvText,       setCsvText]       = useState('')
  const [csvParsed,     setCsvParsed]     = useState<Array<{ userId: string; day: 1 | 2; pts: number }>>([])
  const [csvError,      setCsvError]      = useState<string | null>(null)
  const [csvImporting,  setCsvImporting]  = useState(false)
  const [csvImportDone, setCsvImportDone] = useState(false)

  const parseCsv = (raw: string) => {
    setCsvError(null); setCsvImportDone(false)
    const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean)
    const parsed: Array<{ userId: string; day: 1 | 2; pts: number }> = []
    const errors: string[] = []
    for (const [i, line] of lines.entries()) {
      if (i === 0 && /никнейм|nickname|user/i.test(line)) continue
      const parts = line.split(/[,;\t]/).map((p) => p.trim())
      if (parts.length < 3) { errors.push(`Строка ${i + 1}: нужно 3 колонки (ник, день, очки)`); continue }
      const [userId, dayStr, ptsStr] = parts
      const day = parseInt(dayStr, 10) as 1 | 2
      const pts = parseFloat(ptsStr)
      if (!userId) { errors.push(`Строка ${i + 1}: пустой никнейм`); continue }
      if (day !== 1 && day !== 2) { errors.push(`Строка ${i + 1}: день должен быть 1 или 2`); continue }
      if (isNaN(pts) || pts < 0) { errors.push(`Строка ${i + 1}: некорректные очки "${ptsStr}"`); continue }
      parsed.push({ userId, day, pts })
    }
    if (errors.length > 0) { setCsvError(errors.join('\n')); setCsvParsed([]); return }
    if (parsed.length === 0) { setCsvError('Не найдено ни одной строки для импорта'); return }
    setCsvParsed(parsed)
  }

  const handleCsvImport = async () => {
    if (csvParsed.length === 0) return
    setCsvImporting(true); setCsvImportDone(false)
    let ok = 0; let fail = 0
    for (const { userId, day, pts } of csvParsed) {
      try {
        const res = await fetch('/api/leaderboard/admin/scores', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ user_id: userId, day, total_pts: pts }),
        })
        if (res.ok) ok++; else fail++
      } catch { fail++ }
    }
    setCsvImporting(false); setCsvImportDone(true)
    if (fail === 0) toast.success(`✅ Импортировано ${ok} записей`)
    else toast(`Импортировано ${ok}, ошибок: ${fail}`, { icon: '⚠️' })
    fetchLeaderboard()
    if (fail === 0) { setCsvText(''); setCsvParsed([]) }
  }

  const handleSetScore = async () => {
    if (!scoreForm.userId.trim()) { toast.error('Введите никнейм'); return }
    const pts = parseFloat(scoreForm.pts)
    if (isNaN(pts) || pts < 0) { toast.error('Введите корректное число очков'); return }
    setScoreLoading(true)
    try {
      const res = await fetch('/api/leaderboard/admin/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ user_id: scoreForm.userId.trim(), day: scoreForm.day, total_pts: pts }),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(`✅ ${scoreForm.userId} | День ${scoreForm.day} → ${pts} очков`)
        setScoreForm((f) => ({ ...f, pts: '' }))
        fetchLeaderboard()
      } else {
        toast.error(data.detail ?? 'Ошибка')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setScoreLoading(false)
    }
  }

  const handleDeleteRoster = async () => {
    const uid = scoreForm.userId.trim()
    if (!uid) { toast.error('Введите никнейм для удаления'); return }
    if (!window.confirm(`Удалить ВСЕ ростеры пользователя "${uid}" из БД?`)) return
    setScoreLoading(true)
    try {
      const res = await fetch('/api/leaderboard/admin/delete-roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ user_id: uid }),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(`🗑 Удалено ${data.deleted_rows} ростер(а) для "${uid}"`)
        setScoreForm((f) => ({ ...f, userId: '', pts: '' }))
        fetchLeaderboard()
      } else {
        toast.error(data.detail ?? 'Ошибка')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setScoreLoading(false)
    }
  }

  const handleSetPredPoints = async () => {
    if (!predForm.userId.trim()) { toast.error('Введите никнейм'); return }
    const pts = parseFloat(predForm.pts)
    if (isNaN(pts) || pts < 0) { toast.error('Введите корректное число очков'); return }
    setPredLoading(true)
    try {
      const res = await fetch('/api/predictions/admin/set-user-score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ user_id: predForm.userId.trim(), prediction_pts: pts }),
      })
      const data = await res.json()
      if (res.ok) {
        setPredictionPoints(predForm.userId.trim(), pts)
        toast.success(`⭐ ${predForm.userId} → ${pts} очков за предсказания`)
        setPredForm((f) => ({ ...f, pts: '' }))
        fetchLeaderboard()
      } else {
        toast.error(data.detail ?? 'Ошибка')
      }
    } catch {
      toast.error('Ошибка сети')
    } finally {
      setPredLoading(false)
    }
  }

  return (
    <>
      {/* Prediction points */}
      <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
        <h2 className="text-xl font-black mb-2 flex items-center gap-2">
          <Trophy size={20} className="text-purple-400" />
          Очки за предсказания
        </h2>
        <p className="text-xs text-white/40 mb-4">
          Ручная установка очков предсказаний для одного участника (пишется на сервер).
          Используй если автоматический расчёт даёт неправильное значение для конкретного юзера.
        </p>
        <datalist id="admin-pred-users">
          {entries.map((e) => <option key={e.id} value={e.id} />)}
        </datalist>
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/50">Никнейм участника</label>
            <input
              type="text"
              list="admin-pred-users"
              placeholder={entries[0]?.id ?? 'Nickname'}
              value={predForm.userId}
              onChange={(e) => setPredForm((f) => ({ ...f, userId: e.target.value }))}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-purple-400/40 w-48"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/50">Очки предсказания</label>
            <input
              type="number"
              min="0"
              step="0.5"
              placeholder="25.0"
              value={predForm.pts}
              onChange={(e) => setPredForm((f) => ({ ...f, pts: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && handleSetPredPoints()}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-purple-400/40 w-28"
            />
          </div>
          <button
            onClick={handleSetPredPoints}
            disabled={predLoading}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-purple-500/15 border border-purple-500/25 text-purple-300 font-bold text-sm hover:bg-purple-500/25 transition-all disabled:opacity-40"
          >
            <Star size={15} />
            Установить
          </button>
        </div>
      </div>

      {/* Manual score override */}
      <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
        <h2 className="text-xl font-black mb-4 flex items-center gap-2">
          <Edit3 size={20} className="text-orange-400" />
          Ручная установка очков
        </h2>
        <p className="text-xs text-white/40 mb-4">
          Используй после подсчёта итогов в таблице. Если ростер не был сохранён — создаётся пустой с указанными очками.
        </p>
        <datalist id="admin-users">
          {entries.map((e) => <option key={e.id} value={e.id} />)}
        </datalist>
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/50">
              Никнейм участника <span className="text-orange-400/60">(точно как в DB)</span>
            </label>
            <input
              type="text"
              list="admin-users"
              placeholder={entries[1]?.id ?? 'ShibalaТМ'}
              value={scoreForm.userId}
              onChange={(e) => setScoreForm((f) => ({ ...f, userId: e.target.value }))}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-orange-400/40 w-48"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/50">День</label>
            <select
              value={scoreForm.day}
              onChange={(e) => setScoreForm((f) => ({ ...f, day: Number(e.target.value) as 1 | 2 }))}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-400/40 w-24"
            >
              <option value={1}>День 1</option>
              <option value={2}>День 2</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-white/50">Очки</label>
            <input
              type="number"
              min="0"
              step="0.5"
              placeholder="90.0"
              value={scoreForm.pts}
              onChange={(e) => setScoreForm((f) => ({ ...f, pts: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && handleSetScore()}
              className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-white/20 focus:outline-none focus:border-orange-400/40 w-28"
            />
          </div>
          <button
            onClick={handleSetScore}
            disabled={scoreLoading}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-orange-500/15 border border-orange-500/25 text-orange-300 font-bold text-sm hover:bg-orange-500/25 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {scoreLoading ? <RefreshCw size={15} className="animate-spin" /> : <Save size={15} />}
            Установить
          </button>
          <button
            onClick={handleDeleteRoster}
            disabled={scoreLoading}
            title="Удалить все ростеры этого пользователя из БД"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 font-bold text-sm hover:bg-red-500/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Trash2 size={15} />
            Удалить
          </button>
        </div>
      </div>

      {/* Batch CSV import */}
      <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
        <h2 className="text-xl font-black mb-2 flex items-center gap-2">
          <Download size={20} className="text-cyan" />
          Массовый импорт очков (CSV)
        </h2>
        <p className="text-xs text-white/40 mb-4">
          Формат: <span className="text-white/70 font-mono">Никнейм, День, Очки</span> — по одной строке.
          Пример: <span className="text-white/70 font-mono">ShibalaТМ, 1, 112.5</span>
        </p>
        <textarea
          rows={6}
          placeholder={"Никнейм, День, Очки\nShibalaТМ, 1, 112.5\nPlayerTwo, 2, 98.0"}
          value={csvText}
          onChange={(e) => { setCsvText(e.target.value); setCsvParsed([]); setCsvError(null); setCsvImportDone(false) }}
          className="w-full bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white placeholder-white/20 font-mono focus:outline-none focus:border-cyan/30 resize-y mb-3"
        />
        {csvError && (
          <div className="mb-3 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-2 text-xs text-red-400 whitespace-pre-line">
            {csvError}
          </div>
        )}
        {csvParsed.length > 0 && !csvError && (
          <div className="mb-3 rounded-xl border border-green-500/20 bg-green-500/5 px-4 py-2 text-xs text-green-400">
            ✓ Найдено {csvParsed.length} строк для импорта.{' '}
            {csvParsed.map((r) => `${r.userId} Д${r.day}→${r.pts}`).join(' | ')}
          </div>
        )}
        {csvImportDone && !csvImporting && (
          <div className="mb-3 text-xs text-green-400">✅ Импорт завершён</div>
        )}
        <div className="flex gap-3">
          <button
            onClick={() => parseCsv(csvText)}
            disabled={!csvText.trim()}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-white/5 border border-white/10 text-white/60 font-bold text-sm hover:bg-white/10 transition-all disabled:opacity-40"
          >
            Проверить
          </button>
          <button
            onClick={handleCsvImport}
            disabled={csvParsed.length === 0 || csvImporting}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-cyan/10 border border-cyan/20 text-cyan font-bold text-sm hover:bg-cyan/20 transition-all disabled:opacity-40"
          >
            {csvImporting
              ? <><RefreshCw size={14} className="animate-spin" /> Импортируем…</>
              : <><Save size={14} /> Импортировать {csvParsed.length > 0 ? `(${csvParsed.length})` : ''}</>
            }
          </button>
        </div>
      </div>
    </>
  )
}
