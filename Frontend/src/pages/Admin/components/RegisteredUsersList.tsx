import { useState, useEffect, useCallback } from 'react'
import { UserCheck, RefreshCw, AlertCircle, X, ChevronDown, ChevronUp, Eye, KeyRound, Crown, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

interface User {
  nickname:   string
  role:       string
  created_at: string | null
}

interface Props {
  onUsersLoaded?: (users: User[]) => void
  fetchLeaderboard: () => void
}

export function RegisteredUsersList({ onUsersLoaded, fetchLeaderboard }: Props) {
  const navigate = useNavigate()
  const [users,        setUsers]        = useState<User[]>([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [usersError,   setUsersError]   = useState<string | null>(null)
  const [usersSearch,  setUsersSearch]  = useState('')
  const [showAllUsers, setShowAllUsers] = useState(false)

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true)
    setUsersError(null)
    try {
      const res = await fetch('/api/auth/admin/users', { credentials: 'include' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setUsers(data)
      onUsersLoaded?.(data)
    } catch (e) {
      setUsersError(e instanceof Error ? e.message : 'Ошибка')
    } finally {
      setUsersLoading(false)
    }
  }, [onUsersLoaded])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  const handleResetUserPassword = useCallback(async (nickname: string) => {
    const newPwd = window.prompt(`Новый пароль для «${nickname}» (минимум 8 символов):`)
    if (!newPwd) return
    if (newPwd.length < 8) { toast.error('Пароль минимум 8 символов'); return }
    try {
      const res = await fetch('/api/auth/admin/set-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ nickname, new_password: newPwd }),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(`🔑 Пароль для «${data.nickname}» обновлён`)
      } else {
        toast.error(data.detail ?? 'Ошибка')
      }
    } catch {
      toast.error('Ошибка сети')
    }
  }, [])

  const handleDeleteUser = useCallback(async (nickname: string) => {
    if (!window.confirm(`Удалить пользователя «${nickname}»?\n\nВсе его ростеры тоже будут удалены. Это действие необратимо.`)) return
    try {
      const res = await fetch('/api/auth/admin/delete-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ nickname }),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(`🗑 Пользователь «${data.deleted}» удалён`)
        setUsers((prev) => prev.filter((u) => u.nickname !== nickname))
        fetchLeaderboard()
      } else {
        toast.error(data.detail ?? 'Ошибка удаления')
      }
    } catch {
      toast.error('Ошибка сети')
    }
  }, [fetchLeaderboard])

  const handleSetUserRole = useCallback(async (nickname: string, currentRole: string) => {
    const newRole = currentRole === 'admin' ? 'player' : 'admin'
    const label = newRole === 'admin' ? `назначить «${nickname}» администратором` : `снять права администратора у «${nickname}»`
    if (!window.confirm(`Вы уверены, что хотите ${label}?\n\nПользователю нужно будет перезайти в аккаунт.`)) return
    try {
      const res = await fetch('/api/auth/admin/set-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ nickname, role: newRole }),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(newRole === 'admin' ? `👑 «${data.nickname}» теперь администратор` : `✅ «${data.nickname}» теперь обычный игрок`)
        setUsers((prev) => prev.map((u) => u.nickname === data.nickname ? { ...u, role: newRole } : u))
      } else {
        toast.error(data.detail ?? 'Ошибка смены роли')
      }
    } catch {
      toast.error('Ошибка сети')
    }
  }, [])

  const filteredUsers  = usersSearch
    ? users.filter((u) => u.nickname.toLowerCase().includes(usersSearch.toLowerCase()))
    : users
  const displayedUsers = showAllUsers ? filteredUsers : filteredUsers.slice(0, 5)
  const hiddenCount    = filteredUsers.length - 5

  return (
    <div className="rounded-3xl border border-white/5 bg-black/20 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-black flex items-center gap-2">
          <UserCheck size={20} className="text-cyan" />
          Зарегистрированные пользователи
          <span className="text-sm font-normal text-white/40 ml-1">{users.length} чел.</span>
        </h2>
        <button
          onClick={fetchUsers}
          disabled={usersLoading}
          className="flex items-center gap-1.5 text-xs text-white/30 hover:text-white/60 transition-colors"
        >
          <RefreshCw size={12} className={usersLoading ? 'animate-spin' : ''} />
          Обновить
        </button>
      </div>

      {usersError && (
        <div className="flex items-center gap-2 text-sm text-red-400 mb-3">
          <AlertCircle size={14} /> {usersError}
        </div>
      )}

      {users.length > 0 && (
        <div className="relative mb-3">
          <input
            type="text"
            placeholder="Поиск по нику…"
            value={usersSearch}
            onChange={(e) => setUsersSearch(e.target.value)}
            className="w-full pl-3 pr-8 py-2 rounded-xl border border-white/10 bg-white/5 text-sm placeholder-white/20 text-white focus:outline-none focus:border-cyan/30 transition-all"
          />
          {usersSearch && (
            <button onClick={() => setUsersSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/60"
            >
              <X size={12} />
            </button>
          )}
        </div>
      )}

      {usersLoading && users.length === 0 ? (
        <div className="text-white/30 text-sm">Загрузка…</div>
      ) : users.length === 0 ? (
        <div className="text-white/30 text-sm">Нет зарегистрированных пользователей</div>
      ) : (
        <div className="space-y-1">
          {filteredUsers.length === 0 && (
            <div className="text-xs text-white/30 py-2 text-center">Никого не нашлось</div>
          )}
          {displayedUsers.map((u, i) => (
            <div
              key={u.nickname}
              className="flex items-center gap-3 px-3 py-2 rounded-xl border border-white/5 bg-white/[0.02]"
            >
              <span className="text-white/30 text-xs w-6 flex-shrink-0">{i + 1}</span>
              <span className="font-semibold flex-1 text-sm">{u.nickname}</span>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-lg flex-shrink-0 ${
                u.role === 'admin'
                  ? 'bg-orange/10 text-orange border border-orange/20'
                  : 'bg-cyan/10 text-cyan border border-cyan/20'
              }`}>
                {u.role === 'admin' ? '⚡ admin' : 'player'}
              </span>
              {u.created_at && (
                <span className="text-white/30 text-xs flex-shrink-0">
                  {new Date(u.created_at).toLocaleDateString('ru')}
                </span>
              )}
              <button
                onClick={() => navigate(`/profile/${u.nickname}`)}
                title={`Просмотреть профиль ${u.nickname}`}
                className="flex-shrink-0 p-1 rounded-lg text-white/20 hover:text-purple-400 hover:bg-purple-500/10 transition-all"
              >
                <Eye size={13} />
              </button>
              <button
                onClick={() => handleResetUserPassword(u.nickname)}
                title={`Сбросить пароль ${u.nickname}`}
                className="flex-shrink-0 p-1 rounded-lg text-white/20 hover:text-cyan hover:bg-cyan/10 transition-all"
              >
                <KeyRound size={13} />
              </button>
              <button
                onClick={() => handleSetUserRole(u.nickname, u.role)}
                title={u.role === 'admin' ? `Снять права админа у ${u.nickname}` : `Назначить ${u.nickname} администратором`}
                className={`flex-shrink-0 p-1 rounded-lg transition-all ${
                  u.role === 'admin'
                    ? 'text-orange/60 hover:text-orange hover:bg-orange/10'
                    : 'text-white/20 hover:text-orange hover:bg-orange/10'
                }`}
              >
                <Crown size={13} />
              </button>
              {u.role !== 'admin' && (
                <button
                  onClick={() => handleDeleteUser(u.nickname)}
                  title={`Удалить ${u.nickname}`}
                  className="flex-shrink-0 p-1 rounded-lg text-white/20 hover:text-red-400 hover:bg-red-500/10 transition-all"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
          {filteredUsers.length > 5 && !usersSearch && (
            <button
              onClick={() => setShowAllUsers((v) => !v)}
              className="w-full flex items-center justify-center gap-2 py-2 text-xs text-white/40 hover:text-white/70 transition-colors"
            >
              {showAllUsers
                ? <><ChevronUp size={13} /> Свернуть</>
                : <><ChevronDown size={13} /> Показать ещё {hiddenCount} {hiddenCount === 1 ? 'участника' : hiddenCount < 5 ? 'участника' : 'участников'}</>
              }
            </button>
          )}
        </div>
      )}
    </div>
  )
}
