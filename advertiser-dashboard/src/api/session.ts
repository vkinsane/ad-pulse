import { apiFetch } from './client'
import type { AdvertiserResponse, InstallResponse, SessionResponse } from './types'

export function session(): Promise<SessionResponse> {
  return apiFetch('/api/v1/session', { auth: true })
}

/** Marketplace admins only: the advertisers they can switch between. */
export function marketplaceAdvertisers(): Promise<AdvertiserResponse[]> {
  return apiFetch('/api/v1/marketplace/advertisers', { auth: true })
}

export function install(): Promise<InstallResponse> {
  return apiFetch('/api/v1/sdk/install', { auth: true })
}
