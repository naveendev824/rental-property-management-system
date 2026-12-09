import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import {
  clearAuthSession,
  getRefreshToken,
  renewAccessToken,
  saveRefreshToken,
  setAccessToken,
} from '../api/client'
import { authApi } from '../api/authApi'

const AuthContext = createContext(null)

export function homeForRole(role) {
  return {
    Admin: '/admin',
    Owner: '/owner',
    Tenant: '/tenant',
  }[role] || '/unsupported-role'
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function restoreSession() {
      if (!getRefreshToken()) {
        if (active) setLoading(false)
        return
      }

      try {
        await renewAccessToken()
        const { data } = await authApi.profile()
        if (active) setUser(data)
      } catch {
        clearAuthSession()
        if (active) setUser(null)
      } finally {
        if (active) setLoading(false)
      }
    }

    restoreSession()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const handleExpired = () => {
      setUser(null)
      setLoading(false)
    }
    window.addEventListener('auth:expired', handleExpired)
    return () => window.removeEventListener('auth:expired', handleExpired)
  }, [])

  const login = useCallback(async (credentials) => {
    const { data } = await authApi.login(credentials)
    setAccessToken(data.access_token)
    saveRefreshToken(data.refresh_token)
    try {
      const profile = await authApi.profile()
      setUser(profile.data)
      return profile.data
    } catch (error) {
      clearAuthSession()
      setUser(null)
      throw error
    }
  }, [])

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken()
    try {
      if (refreshToken) await authApi.logout(refreshToken)
    } finally {
      clearAuthSession()
      setUser(null)
    }
  }, [])

  const value = { user, loading, login, logout }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
