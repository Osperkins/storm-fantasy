import { createBrowserRouter, Navigate, useRouteError, isRouteErrorResponse } from 'react-router-dom'

import MainLayout      from '../layouts/MainLayout'
import AuthPage        from '../pages/Auth/AuthPage'
import HomePage        from '../pages/Home/HomePage'
import FantasyPage     from '../pages/Fantasy/FantasyPage'
import LeaderboardPage from '../pages/Leaderboard/LeaderboardPage'
import PredictionsPage from '../pages/predictions/PredictionsPage'
import ProfilePage     from '../pages/Profile/ProfilePage'
import AdminPage       from '../pages/Admin/AdminPage'
import RulesPage       from '../pages/Rules/RulesPage'
import ProtectedRoute  from '../guards/ProtectedRoute'

// FIX #14: global error boundary — replaces the default React white-screen crash
function ErrorBoundary() {
  const error = useRouteError()
  let message = 'Что-то пошло не так'
  let detail  = ''

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? 'Страница не найдена' : `Ошибка ${error.status}`
    detail  = error.statusText
  } else if (error instanceof Error) {
    message = 'Что-то пошло не так'
    // Only show technical detail in local dev; never expose stack trace to users
    if (import.meta.env.DEV) detail = error.stack ?? error.message
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-8 text-center bg-background">
      <div className="text-6xl">💥</div>
      <h1 className="text-2xl font-black text-white">{message}</h1>
      {detail && import.meta.env.DEV && (
        <pre className="max-w-lg text-xs text-white/30 whitespace-pre-wrap text-left bg-white/5 rounded-2xl p-4">
          {detail}
        </pre>
      )}
      <a
        href="/"
        className="px-5 py-2.5 rounded-2xl bg-cyan/10 border border-cyan/20 text-cyan font-bold text-sm hover:bg-cyan/20 transition-all"
      >
        На главную
      </a>
    </div>
  )
}

export const router = createBrowserRouter([
  { path: '/auth', element: <AuthPage />, errorElement: <ErrorBoundary /> },

  {
    path: '/',
    element: <MainLayout />,
    errorElement: <ErrorBoundary />,
    children: [
      { index: true,         element: <HomePage /> },
      { path: 'rules',       element: <RulesPage /> },
      { path: 'leaderboard', element: <LeaderboardPage /> },
      { path: 'predictions', element: <PredictionsPage /> },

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

      // Results removed from nav — content moved to /profile
      { path: 'results', element: <Navigate to="/profile" replace /> },
    ],
  },
])
