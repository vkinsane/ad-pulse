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

// 'unreachable': we hold a refresh token but couldn't reach the server to use it.
type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'unreachable'

interface AuthContextValue {
  status: AuthStatus
  session: SessionResponse | null
  /** The advertiser being viewed: your own, or the one a marketplace admin is acting as. */
  advertiser: AdvertiserResponse | null
  /** Marketplace admins: every advertiser in the marketplace (switcher options). Empty otherwise. */
  advertisers: AdvertiserResponse[]
  isMarketplaceAdmin: boolean
  switchAdvertiser: (id: number) => void
  /** Marketplace admins: add a just-onboarded advertiser to the switcher and act as it. */
  addAdvertiser: (created: AdvertiserResponse) => void
  /** Marketplace admins: refresh one advertiser (e.g. after suspending it) without switching to it. */
  updateAdvertiser: (updated: AdvertiserResponse) => void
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
      .catch((err) => {
        // Only a real rejection (expired/invalid token, account gone) ends the session.
        // A network error or 5xx -- e.g. the backend restarting -- must not log everyone out.
        if (err instanceof ApiError && err.status < 500) {
          clearSession()
          setStatus('unauthenticated')
        } else {
          setStatus('unreachable')
        }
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

  function addAdvertiser(created: AdvertiserResponse) {
    // Takes the new row directly: switchAdvertiser looks it up in `advertisers`, which
    // this render's closure doesn't have yet.
    setAdvertisers((list) => [...list.filter((a) => a.id !== created.id), created].sort((a, b) => a.name.localeCompare(b.name)))
    setActAsAdvertiserId(created.id)
    queryClient.clear()
    setAdvertiser(created)
  }

  function updateAdvertiser(updated: AdvertiserResponse) {
    setAdvertisers((list) => list.map((a) => (a.id === updated.id ? updated : a)))
    setAdvertiser((current) => (current?.id === updated.id ? updated : current))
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
        addAdvertiser,
        updateAdvertiser,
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
