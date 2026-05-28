import { useMemo } from 'react'
import { useThemeStore } from '../../../store/themeStore'

export interface AnalyticsBucket { bucket: string | null; count: number }

export interface AnalyticsData {
  hourly: { users: AnalyticsBucket[]; rosters: AnalyticsBucket[]; predictions: AnalyticsBucket[] }
  daily:  { users: AnalyticsBucket[]; rosters: AnalyticsBucket[]; predictions: AnalyticsBucket[] }
}

const COLOR_HEX: Record<string, string> = {
  'bg-cyan':       '#00E5FF',
  'bg-yellow-400': '#FACC15',
  'bg-purple-400': '#C084FC',
}

export function MiniBarChart({ data, color, label }: { data: AnalyticsBucket[]; color: string; label: string }) {
  const hex = COLOR_HEX[color] ?? '#00E5FF'
  const isLight = useThemeStore((s) => s.theme === 'light')
  const gridStroke   = isLight ? 'rgba(15,23,42,0.07)'  : 'rgba(255,255,255,0.05)'
  const tickFill     = isLight ? 'rgba(15,23,42,0.40)'  : 'rgba(255,255,255,0.25)'
  const dateLblFill  = isLight ? 'rgba(15,23,42,0.45)'  : 'rgba(255,255,255,0.20)'
  const maxCount = useMemo(() => Math.max(1, ...data.map((d) => d.count)), [data])
  const W = 680
  const H = 120
  const PAD_L = 28
  const PAD_B = 28
  const chartW = W - PAD_L - 4
  const chartH = H - PAD_B - 6
  const n = data.length

  if (n === 0) {
    return (
      <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
        <div className="text-xs text-white/40 mb-2 font-semibold uppercase tracking-wider">{label}</div>
        <div className="flex items-center justify-center h-20 text-white/20 text-sm">Нет данных</div>
      </div>
    )
  }

  const barW   = Math.max(2, Math.floor(chartW / n) - 2)
  const step   = chartW / n
  const yTicks = [0, Math.round(maxCount / 2), maxCount]

  const fmtLabel = (b: string | null): string => {
    if (!b) return ''
    const d = new Date(b)
    if (isNaN(d.getTime())) return ''
    const h = d.getUTCHours()
    const day = d.getUTCDate()
    const mon = d.getUTCMonth() + 1
    return `${String(day).padStart(2,'0')}.${String(mon).padStart(2,'0')} ${String(h).padStart(2,'0')}:00`
  }

  const showEvery = Math.ceil(n / 8)

  return (
    <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4">
      <div className="text-xs text-white/40 mb-3 font-semibold uppercase tracking-wider flex items-center gap-2">
        <span className={`inline-block w-2 h-2 rounded-full ${color}`} />
        {label}
        <span className="ml-auto text-white/25 normal-case tracking-normal">
          всего: {data.reduce((s, d) => s + d.count, 0)}
        </span>
      </div>
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full"
          style={{ minWidth: `${Math.max(300, n * 8)}px`, height: '120px' }}
        >
          {yTicks.map((v) => {
            const y = PAD_B + chartH - (v / maxCount) * chartH
            return (
              <g key={v}>
                <line x1={PAD_L} y1={y} x2={W - 4} y2={y} stroke={gridStroke} strokeWidth="1" />
                <text x={PAD_L - 3} y={y + 3} textAnchor="end" fill={tickFill} fontSize="9">{v}</text>
              </g>
            )
          })}
          {data.map((d, i) => {
            const barH   = Math.max(1, (d.count / maxCount) * chartH)
            const x      = PAD_L + i * step + (step - barW) / 2
            const y      = PAD_B + chartH - barH
            const lbl    = fmtLabel(d.bucket)
            return (
              <g key={i}>
                <rect x={x} y={y} width={barW} height={barH} rx="2" fill={hex} opacity={0.7} />
                {i % showEvery === 0 && lbl && (
                  <text
                    x={x + barW / 2}
                    y={H - 2}
                    textAnchor="middle"
                    fill={dateLblFill}
                    fontSize="7"
                    transform={`rotate(-30 ${x + barW / 2} ${H - 2})`}
                  >
                    {lbl}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}
