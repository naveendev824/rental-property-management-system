import axios from 'axios'

const REFRESH_TOKEN_KEY = 'rental_refresh_token'
let accessToken = null
let refreshPromise = null

export const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
})

export function setAccessToken(token) {
  accessToken = token || null
}

export function clearAuthSession() {
  accessToken = null
  sessionStorage.removeItem(REFRESH_TOKEN_KEY)
}

export function saveRefreshToken(token) {
  sessionStorage.setItem(REFRESH_TOKEN_KEY, token)
}

export function getRefreshToken() {
  return sessionStorage.getItem(REFRESH_TOKEN_KEY)
}

export async function renewAccessToken() {
  if (refreshPromise) return refreshPromise

  const refreshToken = getRefreshToken()
  if (!refreshToken) throw new Error('No refresh token is available')

  refreshPromise = client
    .post('/auth/refresh', { refresh_token: refreshToken }, { skipAuth: true })
    .then(({ data }) => {
      setAccessToken(data.access_token)
      return data.access_token
    })
    .finally(() => {
      refreshPromise = null
    })

  return refreshPromise
}

client.interceptors.request.use((config) => {
  if (!config.skipAuth && accessToken) {
    config.params = { ...config.params, token: accessToken }
  }
  return config
})

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config
    if (
      error.response?.status === 401 &&
      config &&
      !config.skipAuth &&
      config._retried
    ) {
      clearAuthSession()
      window.dispatchEvent(new Event('auth:expired'))
      return Promise.reject(error)
    }
    if (
      error.response?.status !== 401 ||
      !config ||
      config.skipAuth ||
      config._retried
    ) {
      return Promise.reject(error)
    }

    config._retried = true
    try {
      const token = await renewAccessToken()
      config.params = { ...config.params, token }
      return client(config)
    } catch (refreshError) {
      clearAuthSession()
      window.dispatchEvent(new Event('auth:expired'))
      return Promise.reject(refreshError)
    }
  }
)

export function getApiError(error) {
  const detail = error?.response?.data?.detail
  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg).filter(Boolean).join('. ')
  }
  if (typeof detail === 'string') return detail
  return error?.message || 'Something went wrong. Please try again.'
}
