// Access token lives in memory only (module-level variable, lost on reload
// -- recovered via a silent refresh on app bootstrap). Refresh token lives
// in localStorage so a reload doesn't force a re-login. Deliberate
// tradeoff: localStorage is XSS-exposed; a production system would prefer
// an httpOnly cookie, which the backend doesn't support. The backend never
// rotates the refresh token (AuthService.refresh echoes back the same one),
// so this module never needs to update it after a refresh call.

const REFRESH_TOKEN_KEY = 'adpulse.refreshToken'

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

export function clearSession(): void {
  accessToken = null
  localStorage.removeItem(REFRESH_TOKEN_KEY)
}
