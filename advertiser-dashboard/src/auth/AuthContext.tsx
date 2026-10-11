import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import * as authApi from '../api/auth'
import type { AdvertiserResponse } from '../api/types'
import { clearSession, getRefreshToken, setAccessToken, setRefreshToken } from '../api/tokenStore'

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

interface AuthContextValue {
  status: AuthStatus
  advertiser: AdvertiserResponse | null
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, advertiserName: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [advertiser, setAdvertiser] = useState<AdvertiserResponse | null>(null)

  useEffect(() => {
    const existingRefreshToken = getRefreshToken()
    if (!existingRefreshToken) {
      setStatus('unauthenticated')
      return
    }
    authApi
      .refresh(existingRefreshToken)
      .then(async (auth) => {
        setAccessToken(auth.accessToken)
        const me = await authApi.me()
        setAdvertiser(me)
        setStatus('authenticated')
      })
      .catch(() => {
        clearSession()
        setStatus('unauthenticated')
      })
  }, [])

  async function login(email: string, password: string) {
    const auth = await authApi.login(email, password)
    setAccessToken(auth.accessToken)
    setRefreshToken(auth.refreshToken)
    const me = await authApi.me()
    setAdvertiser(me)
    setStatus('authenticated')
  }

  async function register(email: string, password: string, advertiserName: string) {
    const auth = await authApi.register(email, password, advertiserName)
    setAccessToken(auth.accessToken)
    setRefreshToken(auth.refreshToken)
    const me = await authApi.me()
    setAdvertiser(me)
    setStatus('authenticated')
  }

  function logout() {
    clearSession()
    setAdvertiser(null)
    setStatus('unauthenticated')
  }

  return (
    <AuthContext.Provider value={{ status, advertiser, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}
