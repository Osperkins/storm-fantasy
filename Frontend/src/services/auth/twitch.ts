// Implicit Flow — токен приходит прямо в URL без бэкенда
// Подходит для статического хостинга (Vercel, Netlify)
// Менее безопасно чем PKCE+backend, но полностью рабочее решение

const CLIENT_ID = import.meta.env.VITE_TWITCH_CLIENT_ID
const REDIRECT  = import.meta.env.VITE_TWITCH_REDIRECT

// --- CSRF protection via state param ---
function generateState(): string {
  const arr = new Uint8Array(16)
  crypto.getRandomValues(arr)
  return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('')
}

// --- Build auth URL ---
export const getTwitchAuthUrl = (): string => {
  const state = generateState()
  sessionStorage.setItem('twitch_oauth_state', state)

  const params = new URLSearchParams({
    client_id:     CLIENT_ID,
    redirect_uri:  REDIRECT,
    response_type: 'token',         // Implicit Flow — токен в URL фрагменте
    scope:         'user:read:email',
    state,
  })

  return `https://id.twitch.tv/oauth2/authorize?${params}`
}

// --- Handle callback — читаем токен из URL hash ---
export const handleTwitchCallback = (): string => {
  // Implicit Flow возвращает токен в hash: /auth/callback#access_token=xxx&state=yyy
  const hash   = window.location.hash.slice(1) // убираем #
  const params = new URLSearchParams(hash)

  const error = params.get('error')
  if (error) throw new Error(`Twitch OAuth error: ${error}`)

  const token = params.get('access_token')
  if (!token) throw new Error('No access token in callback URL')

  // CSRF check
  const returnedState = params.get('state')
  const savedState    = sessionStorage.getItem('twitch_oauth_state')
  if (!savedState || savedState !== returnedState) {
    throw new Error('OAuth state mismatch — possible CSRF attack')
  }
  sessionStorage.removeItem('twitch_oauth_state')

  const expiresIn = parseInt(params.get('expires_in') ?? '14400', 10)

  // Сохраняем только в sessionStorage — не в localStorage
  sessionStorage.setItem('twitch_token', token)
  sessionStorage.setItem('twitch_token_expires', String(Date.now() + expiresIn * 1000))

  return token
}

// --- Fetch Twitch user ---
export const getTwitchUser = async (token: string) => {
  const res = await fetch('https://api.twitch.tv/helix/users', {
    headers: {
      Authorization: `Bearer ${token}`,
      'Client-ID':   CLIENT_ID,
    },
  })

  if (res.status === 401) throw new Error('Twitch token expired or invalid')
  if (!res.ok)            throw new Error(`Twitch API error: ${res.status}`)

  const data = await res.json()
  if (!data.data?.length) throw new Error('Twitch user not found')

  return data.data[0]
}