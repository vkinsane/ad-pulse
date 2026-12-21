import { act, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { getActAsAdvertiserId, getRefreshToken, setRefreshToken, setActAsAdvertiserId } from '../api/tokenStore'
import type { AdvertiserResponse, SessionResponse } from '../api/types'
import { AuthProvider, useAuth } from './AuthContext'

const session = vi.fn<() => Promise<SessionResponse>>()
const marketplaceAdvertisers = vi.fn<() => Promise<AdvertiserResponse[]>>()

const refresh = vi.hoisted(() => vi.fn())
vi.mock('../api/auth', () => ({ refresh }))
const TOKENS = { accessToken: 'access', refreshToken: 'refresh', tokenType: 'Bearer', expiresInSeconds: 900 }
vi.mock('../api/session', () => ({
  session: () => session(),
  marketplaceAdvertisers: () => marketplaceAdvertisers(),
}))

const advertiser = (id: number, name: string): AdvertiserResponse => ({ id, name, status: 'ACTIVE', createdAt: '2026-12-01T00:00:00Z' })
const ADVERTISERS = [advertiser(25, 'Casa Verde Home'), advertiser(26, 'Nimbus Audio'), advertiser(24, 'Urban Threads')]
const ADMIN_SESSION: SessionResponse = {
  email: 'admin@market.test',
  role: 'MARKETPLACE_ADMIN',
  actingAsAdvertiser: false,
  advertiser: null,
  marketplace: { id: 2, name: 'The Daily Pulse', domain: 'dailypulse.example' },
}

let api: ReturnType<typeof useAuth>
function Probe() {
  api = useAuth()
  return <p data-testid="who">{api.status === 'authenticated' ? (api.advertiser?.name ?? 'none') : api.status}</p>
}

function renderSignedIn() {
  setRefreshToken('refresh')
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  )
}

describe('AuthProvider session loading', () => {
  beforeEach(() => {
    refresh.mockReset().mockResolvedValue(TOKENS)
    session.mockReset()
    marketplaceAdvertisers.mockReset()
  })

  it('resumes acting as the advertiser picked last time', async () => {
    setActAsAdvertiserId(26)
    session.mockResolvedValue(ADMIN_SESSION)
    marketplaceAdvertisers.mockResolvedValue(ADVERTISERS)
    renderSignedIn()
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('Nimbus Audio'))
    expect(api.isMarketplaceAdmin).toBe(true)
    expect(getActAsAdvertiserId()).toBe('26')
  })

  it('drops a stale act-as id the backend refuses and falls back to the first advertiser', async () => {
    setActAsAdvertiserId(999)
    session.mockRejectedValueOnce(new ApiError(403, { title: 'Forbidden', status: 403 })).mockResolvedValue(ADMIN_SESSION)
    marketplaceAdvertisers.mockResolvedValue(ADVERTISERS)
    renderSignedIn()
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('Casa Verde Home'))
    expect(getActAsAdvertiserId()).toBe('25')
  })

  it('handles a marketplace with no advertisers yet', async () => {
    session.mockResolvedValue(ADMIN_SESSION)
    marketplaceAdvertisers.mockResolvedValue([])
    renderSignedIn()
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('none'))
    expect(getActAsAdvertiserId()).toBeNull()
  })

  it('acts as a newly onboarded advertiser straight away, even the first one', async () => {
    session.mockResolvedValue(ADMIN_SESSION)
    marketplaceAdvertisers.mockResolvedValue([])
    renderSignedIn()
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('none'))
    act(() => api.addAdvertiser(advertiser(30, 'Bloom Bakery')))
    expect(screen.getByTestId('who')).toHaveTextContent('Bloom Bakery')
    expect(getActAsAdvertiserId()).toBe('30')
    act(() => api.addAdvertiser(advertiser(31, 'Aster Labs')))
    // The switcher stays in name order.
    expect(api.advertisers.map((a) => a.name)).toEqual(['Aster Labs', 'Bloom Bakery'])
  })

  it('updates an advertiser in place without switching to it', async () => {
    setActAsAdvertiserId(25)
    session.mockResolvedValue(ADMIN_SESSION)
    marketplaceAdvertisers.mockResolvedValue(ADVERTISERS)
    renderSignedIn()
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('Casa Verde Home'))
    act(() => api.updateAdvertiser({ ...ADVERTISERS[1], status: 'SUSPENDED' }))
    expect(api.advertiser?.name).toBe('Casa Verde Home')
    expect(api.advertisers.find((a) => a.id === 26)?.status).toBe('SUSPENDED')
    act(() => api.updateAdvertiser({ ...ADVERTISERS[0], status: 'SUSPENDED' }))
    expect(api.advertiser?.status).toBe('SUSPENDED')
  })

  it('uses the signed-in advertiser for advertiser accounts and never sends act-as', async () => {
    session.mockResolvedValue({ ...ADMIN_SESSION, role: 'ADVERTISER', advertiser: ADVERTISERS[1], marketplace: null })
    renderSignedIn()
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('Nimbus Audio'))
    expect(api.isMarketplaceAdmin).toBe(false)
    expect(marketplaceAdvertisers).not.toHaveBeenCalled()
  })

  it('switching advertisers changes who every request acts as', async () => {
    session.mockResolvedValue(ADMIN_SESSION)
    marketplaceAdvertisers.mockResolvedValue(ADVERTISERS)
    renderSignedIn()
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('Casa Verde Home'))
    act(() => api.switchAdvertiser(24))
    expect(screen.getByTestId('who')).toHaveTextContent('Urban Threads')
    expect(getActAsAdvertiserId()).toBe('24')
  })

  it('logging out forgets the act-as choice', async () => {
    session.mockResolvedValue(ADMIN_SESSION)
    marketplaceAdvertisers.mockResolvedValue(ADVERTISERS)
    renderSignedIn()
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('Casa Verde Home'))
    act(() => api.logout())
    expect(screen.getByTestId('who')).toHaveTextContent('unauthenticated')
    expect(getActAsAdvertiserId()).toBeNull()
  })

  it('stays signed in when the server is unreachable at startup', async () => {
    refresh.mockRejectedValue(new TypeError('Failed to fetch'))
    renderSignedIn()
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('unreachable'))
    expect(getRefreshToken()).toBe('refresh')
  })

  it('signs out when the server rejects the refresh token', async () => {
    refresh.mockRejectedValue(new ApiError(401, { title: 'Unauthorized', status: 401 }))
    renderSignedIn()
    await waitFor(() => expect(screen.getByTestId('who')).toHaveTextContent('unauthenticated'))
    expect(getRefreshToken()).toBeNull()
  })
})
