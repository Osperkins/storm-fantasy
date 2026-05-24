import { Component, type ReactNode } from 'react'
import { RefreshCw, Home, AlertTriangle } from 'lucide-react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  errorMessage: string
}

/**
 * React class Error Boundary — catches render/lifecycle errors that
 * React Router's errorElement cannot intercept.
 *
 * Placed at the very top of the tree (main.tsx) so every unhandled
 * component crash shows a safe, friendly fallback instead of a white screen.
 */
export default class AppErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error: unknown): State {
    const msg = error instanceof Error ? error.message : 'Unknown error'
    return { hasError: true, errorMessage: msg }
  }

  componentDidCatch(error: unknown, info: { componentStack: string }) {
    // Log only in dev — never expose internals in production
    if (import.meta.env.DEV) {
      console.error('[AppErrorBoundary]', error, info.componentStack)
    }
  }

  handleReload = () => {
    // Reset state first so React can try rendering again
    this.setState({ hasError: false, errorMessage: '' })
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-5 p-8 text-center bg-[#0A0A0F]">
        <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
          <AlertTriangle size={28} className="text-red-400" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-black text-white">Что-то пошло не так</h1>
          <p className="text-white/40 text-sm max-w-xs leading-relaxed">
            Произошла непредвиденная ошибка. Попробуй перезагрузить страницу.
          </p>
        </div>

        {/* Show error message only in local dev */}
        {import.meta.env.DEV && this.state.errorMessage && (
          <pre className="max-w-md text-xs text-white/25 whitespace-pre-wrap text-left bg-white/5 rounded-2xl p-4 border border-white/5">
            {this.state.errorMessage}
          </pre>
        )}

        <div className="flex gap-3">
          <button
            onClick={this.handleReload}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-cyan/10 border border-cyan/20 text-cyan font-bold text-sm hover:bg-cyan/20 transition-all"
          >
            <RefreshCw size={14} />
            Перезагрузить
          </button>
          <a
            href="/"
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl border border-white/10 bg-white/5 text-white/60 font-semibold text-sm hover:bg-white/10 transition-all"
          >
            <Home size={14} />
            На главную
          </a>
        </div>
      </div>
    )
  }
}
