import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import * as authApi from '../api/auth'
import { ApiError } from '../api/client'
import * as sessionApi from '../api/session'
import type { AdvertiserResponse, SessionResponse } from '../api/types'
import {
  clearSession,
  getActAsAdvertiserId,
  getRefreshToken,
  setAccessToken,
  setActAsAdvertiserId,
  setRefreshToken,
} from '../api/tokenStore'
import { queryClient } from '../lib/queryClient'

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

interface AuthContextValue {
  status: AuthStatus
  session: SessionResponse | null
  /** The advertiser being viewed: your own, or the one a marketplace admin is acting as. */
  advertiser: AdvertiserResponse | null
  /** Marketplace admins: every advertiser in the marketplace (switcher options). Empty otherwise. */
  advertisers: AdvertiserResponse[]
  isMarketplaceAdmin: boolean
  switchAdvertiser: (id: number) => void
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, advertiserName: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [session, setSession] = useState<SessionResponse | null>(null)
  const [advertisers, setAdvertisers] = useState<AdvertiserResponse[]>([])
  const [advertiser, setAdvertiser] = useState<AdvertiserResponse | null>(null)

  /** Loads who's signed in; marketplace admins also get their advertisers and resume acting as the last one. */
  async function loadSession() {
    const stored = getActAsAdvertiserId()
    let current: SessionResponse
    try {
      current = await sessionApi.session()
    } catch (error) {
      // A stale act-as id (e.g. left over from another account) is refused with 403; drop it and retry.
      if (!(error instanceof ApiError && error.status === 403 && stored)) throw error
      setActAsAdvertiserId(null)
      current = await sessionApi.session()
    }
    if (current.role === 'MARKETPLACE_ADMIN') {
      const options = await sessionApi.marketplaceAdvertisers()
      const chosen = options.find((a) => String(a.id) === stored) ?? options[0] ?? null
      setActAsAdvertiserId(chosen?.id ?? null)
      setAdvertisers(options)
      setAdvertiser(chosen)
    } else {
      setAdvertisers([])
      setAdvertiser(current.advertiser)
    }
    setSession(current)
    setStatus('authenticated')
  }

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
        await loadSession()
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
    await loadSession()
  }

  async function register(email: string, password: string, advertiserName: string) {
    const auth = await authApi.register(email, password, advertiserName)
    setAccessToken(auth.accessToken)
    setRefreshToken(auth.refreshToken)
    await loadSession()
  }

  function switchAdvertiser(id: number) {
    const next = advertisers.find((a) => a.id === id)
    if (!next || next.id === advertiser?.id) {
      return
    }
    setActAsAdvertiserId(next.id)
    // Everything cached belongs to the previous advertiser.
    queryClient.clear()
    setAdvertiser(next)
  }

  function logout() {
    clearSession()
    queryClient.clear()
    setSession(null)
    setAdvertisers([])
    setAdvertiser(null)
    setStatus('unauthenticated')
  }

  return (
    <AuthContext.Provider
      value={{
        status,
        session,
        advertiser,
        advertisers,
        isMarketplaceAdmin: session?.role === 'MARKETPLACE_ADMIN',
        switchAdvertiser,
        login,
        register,
        logout,
      }}
    >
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
