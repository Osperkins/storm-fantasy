// Frontend/src/guards/ProtectedRoute.tsx
//
// Охранник маршрутов с учётом того, что состояние сессии загружается
// асинхронно. Раньше (с localStorage) состояние было известно сразу,
// а теперь мы спрашиваем сервер — это занимает доли секунды, но за
// эти доли секунды без явной защиты пользователя выкинет на /auth,
// и он не поймёт, почему.

import { Navigate } from 'react-router-dom'
import { useUserStore } from '../store/userStore'

interface Props {
  children: React.ReactNode
  adminOnly?: boolean
}

export default function ProtectedRoute({ children, adminOnly = false }: Props) {
  const user         = useUserStore((s) => s.user)
  const initializing = useUserStore((s) => s.initializing)
  const isAdmin      = useUserStore((s) => s.isAdmin())

  // Пока спрашиваем сервер 'кто я?' — показываем тихий заглушечный экран.
  // Это короткий момент (десятки миллисекунд при тёплом кеше), но без него
  // пользователи с активной сессией кратковременно видят /auth.
  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 rounded-full border-2 border-cyan/30 border-t-cyan animate-spin" />
      </div>
    )
  }

  if (!user) return <Navigate to="/auth" replace />
  if (adminOnly && !isAdmin) return <Navigate to="/" replace />

  return <>{children}</>
}