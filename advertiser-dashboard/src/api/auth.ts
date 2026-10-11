import { apiFetch } from './client'
import type { AdvertiserResponse, AuthResponse } from './types'

export function register(email: string, password: string, advertiserName: string): Promise<AuthResponse> {
  return apiFetch('/api/v1/auth/register', { method: 'POST', body: { email, password, advertiserName } })
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return apiFetch('/api/v1/auth/login', { method: 'POST', body: { email, password } })
}

export function refresh(refreshToken: string): Promise<AuthResponse> {
  return apiFetch('/api/v1/auth/refresh', { method: 'POST', body: { refreshToken } })
}

export function me(): Promise<AdvertiserResponse> {
  return apiFetch('/api/v1/advertisers/me', { auth: true })
}
