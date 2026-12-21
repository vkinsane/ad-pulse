import { afterEach, describe, expect, it } from 'vitest'
import { authHeaders, clearSession, getActAsAdvertiserId, setAccessToken, setActAsAdvertiserId, setRefreshToken } from './tokenStore'

describe('tokenStore', () => {
  afterEach(() => clearSession())

  it('sends only the bearer token when not acting as anyone', () => {
    setAccessToken('t1')
    expect(authHeaders()).toEqual({ Authorization: 'Bearer t1' })
  })

  it('adds X-Act-As-Advertiser once an advertiser is chosen', () => {
    setAccessToken('t1')
    setActAsAdvertiserId(26)
    expect(authHeaders()).toEqual({ Authorization: 'Bearer t1', 'X-Act-As-Advertiser': '26' })
    setActAsAdvertiserId(null)
    expect(authHeaders()).not.toHaveProperty('X-Act-As-Advertiser')
  })

  it('logout clears the token, refresh token and act-as choice', () => {
    setAccessToken('t1')
    setRefreshToken('r1')
    setActAsAdvertiserId(5)
    clearSession()
    expect(authHeaders()).toEqual({})
    expect(getActAsAdvertiserId()).toBeNull()
    expect(localStorage.getItem('adpulse.refreshToken')).toBeNull()
  })
})
