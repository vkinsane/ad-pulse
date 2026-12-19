// Access token lives in memory only (module-level variable, lost on reload
// -- recovered via a silent refresh on app bootstrap). Refresh token lives
// in localStorage so a reload doesn't force a re-login. Deliberate
// tradeoff: localStorage is XSS-exposed; a production system would prefer
// an httpOnly cookie, which the backend doesn't support. The backend never
// rotates the refresh token (AuthService.refresh echoes back the same one),
// so this module never needs to update it after a refresh call.

const REFRESH_TOKEN_KEY = 'adpulse.refreshToken'
// Marketplace admins only: the advertiser they're acting as, sent as X-Act-As-Advertiser.
const ACT_AS_KEY = 'adpulse.actAsAdvertiserId'

let accessToken: string | null = null

export function getAccessToken(): string | null {
  return accessToken
}

export function setAccessToken(token: string | null): void {
  accessToken = token
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY)
}

export function setRefreshToken(token: string): void {
  localStorage.setItem(REFRESH_TOKEN_KEY, token)
}

export function getActAsAdvertiserId(): string | null {
  return localStorage.getItem(ACT_AS_KEY)
}

export function setActAsAdvertiserId(id: number | null): void {
  if (id == null) {
    localStorage.removeItem(ACT_AS_KEY)
  } else {
    localStorage.setItem(ACT_AS_KEY, String(id))
  }
}

/** Headers every authenticated request carries: the bearer token, plus the acted-as advertiser if any. */
export function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = {}
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`
  }
  const actAs = getActAsAdvertiserId()
  if (actAs) {
    headers['X-Act-As-Advertiser'] = actAs
  }
  return headers
}

export function clearSession(): void {
  accessToken = null
  localStorage.removeItem(REFRESH_TOKEN_KEY)
  localStorage.removeItem(ACT_AS_KEY)
}
