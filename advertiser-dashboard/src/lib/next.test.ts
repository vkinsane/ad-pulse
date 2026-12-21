import { describe, expect, it } from 'vitest'
import { loginUrl, nextPath } from './next'

describe('nextPath', () => {
  it('returns a same-app path', () => {
    expect(nextPath('?next=%2Fcampaigns%2F40')).toBe('/campaigns/40')
  })

  it('refuses open redirects and loops', () => {
    expect(nextPath('?next=https%3A%2F%2Fevil.example')).toBe('/dashboard')
    expect(nextPath('?next=%2F%2Fevil.example')).toBe('/dashboard')
    expect(nextPath('?next=%2Flogin')).toBe('/dashboard')
    expect(nextPath('')).toBe('/dashboard')
  })
})

describe('loginUrl', () => {
  it('carries the page and the expiry flag', () => {
    expect(loginUrl('/campaigns/40', true)).toBe('/login?expired=1&next=%2Fcampaigns%2F40')
    expect(loginUrl('/dashboard')).toBe('/login')
  })
})
