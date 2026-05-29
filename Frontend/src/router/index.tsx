import { createBrowserRouter, Navigate, useRouteError, isRouteErrorResponse, useNavigate, useLocation } from 'react-router-dom'
import { RefreshCw, Home, AlertTriangle, SearchX } from 'lucide-react'

import MainLayout      from '../layouts/MainLayout'
import AuthPage        from '../pages/Auth/AuthPage'
import HomePage        from '../pages/Home/HomePage'
import FantasyPage     from '../pages/Fantasy/FantasyPage'
import LeaderboardPage from '../pages/Leaderboard/LeaderboardPage'
import PredictionsPage from '../pages/predictions/PredictionsPage'
import ProfilePage     from '../pages/Profile/ProfilePage'
import AdminPage       from '../pages/Admin/AdminPage'
import ViewUserPage    from '../pages/Admin/ViewUserPage'
import MatchesPage     from '../pages/Matches/MatchesPage'
import RulesPage       from '../pages/Rules/RulesPage'
import VotesPage       from '../pages/Votes/VotesPage'
import SharePage       from '../pages/Share/SharePage'
import EventsPage      from '../pages/Events/EventsPage'
import ProtectedRoute  from '../guards/ProtectedRoute'

// Standalone 404 page — rendered by the catch-all '*' route
function NotFoundPage() {
  const navigate  = useNavigate()
  const location  = useLocation()
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-5 p-8 text-center bg-[#0A0A0F]">
      <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
        <SearchX size={28} className="text-white/40" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-black text-white">Страница не найдена</h1>
        <p className="text-white/40 text-sm max-w-xs leading-relaxed">
          Путь <span className="text-white/60 font-mono">{location.pathname}</span> не существует.
        </p>
      </div>
      <button
        onClick={() => navigate('/')}
        className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-cyan/10 border border-cyan/20 text-cyan font-bold text-sm hover:bg-cyan/20 transition-all"
      >
        <Home size={14} />
        На главную
      </button>
    </div>
  )
}

// Route-level error boundary — handles 404s, route crashes, loader errors.
// Component render errors are caught by AppErrorBoundary in main.tsx.
function ErrorBoundary() {
  const error    = useRouteError()
  const navigate = useNavigate()

  const is404 = isRouteErrorResponse(error) && error.status === 404
  const detail = import.meta.env.DEV && error instanceof Error
    ? (error.stack ?? error.message)
    : ''

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-5 p-8 text-center bg-[#0A0A0F]">

      <div className={`w-16 h-16 rounded-2xl flex items-center justify-center border ${
        is404
          ? 'bg-white/5 border-white/10'
          : 'bg-red-500/10 border-red-500/20'
      }`}>
        {is404
          ? <SearchX size={28} className="text-white/40" />
          : <AlertTriangle size={28} className="text-red-400" />
        }
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-black text-white">
          {is404 ? 'Страница не найдена' : 'Что-то пошло не так'}
        </h1>
        <p className="text-white/40 text-sm max-w-xs leading-relaxed">
          {is404
            ? 'Такой страницы не существует. Возможно, ссылка устарела.'
            : 'Произошла непредвиденная ошибка. Попробуй перезагрузить страницу.'
          }
        </p>
      </div>

      {detail && (
        <pre className="max-w-md text-xs text-white/25 whitespace-pre-wrap text-left bg-white/5 rounded-2xl p-4 border border-white/5">
          {detail}
        </pre>
      )}

      <div className="flex gap-3">
        {!is404 && (
          <button
            onClick={() => window.location.reload()}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-cyan/10 border border-cyan/20 text-cyan font-bold text-sm hover:bg-cyan/20 transition-all"
          >
            <RefreshCw size={14} />
            Перезагрузить
          </button>
        )}
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 px-5 py-2.5 rounded-2xl border border-white/10 bg-white/5 text-white/60 font-semibold text-sm hover:bg-white/10 transition-all"
        >
          <Home size={14} />
          На главную
        </button>
      </div>

    </div>
  )
}

export const router = createBrowserRouter([
  { path: '/auth',           element: <AuthPage />,  errorElement: <ErrorBoundary /> },
  { path: '/share/:nickname', element: <SharePage />, errorElement: <ErrorBoundary /> },

  {
    path: '/',
    element: <MainLayout />,
    errorElement: <ErrorBoundary />,
    children: [
      { index: true,         element: <HomePage /> },
      { path: 'rules',       element: <RulesPage /> },
      { path: 'leaderboard', element: <LeaderboardPage /> },
      { path: 'matches',     element: <MatchesPage /> },
      {
        path: 'predictions',
        element: <ProtectedRoute><PredictionsPage /></ProtectedRoute>,
      },

      // Protected — login required
      {
        path: 'fantasy',
        element: <ProtectedRoute><FantasyPage /></ProtectedRoute>,
      },
      {
        path: 'profile',
        element: <ProtectedRoute><ProfilePage /></ProtectedRoute>,
      },
      {
        path: 'admin',
        element: <ProtectedRoute adminOnly><AdminPage /></ProtectedRoute>,
      },
      {
        path: 'profile/:userId',
        element: <ProtectedRoute adminOnly><ViewUserPage /></ProtectedRoute>,
      },

      // Votes / Nominations — admin only
      {
        path: 'votes',
        element: <ProtectedRoute adminOnly><VotesPage /></ProtectedRoute>,
      },

      // Events — public page, nav visibility controlled by admin config
      { path: 'events', element: <EventsPage /> },

      // Results removed from nav — content moved to /profile
      { path: 'results', element: <Navigate to="/profile" replace /> },

      // Catch-all 404
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
