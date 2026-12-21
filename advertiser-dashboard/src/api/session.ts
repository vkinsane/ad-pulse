import { apiFetch } from './client'
import type { AdvertiserResponse, InstallResponse, SessionResponse } from './types'

export function session(): Promise<SessionResponse> {
  return apiFetch('/api/v1/session', { auth: true })
}

/** Marketplace admins only: the advertisers they can switch between. */
export function marketplaceAdvertisers(): Promise<AdvertiserResponse[]> {
  return apiFetch('/api/v1/marketplace/advertisers', { auth: true })
}

export interface OnboardAdvertiserRequest {
  name: string
  /** Both or neither: with them the advertiser can also sign in as themselves. */
  loginEmail?: string
  loginPassword?: string
}

/** Marketplace admins only: add an advertiser to their own marketplace. */
export function onboardAdvertiser(body: OnboardAdvertiserRequest): Promise<AdvertiserResponse> {
  return apiFetch('/api/v1/marketplace/advertisers', { method: 'POST', body, auth: true })
}

/** Marketplace admins: suspend stops all of an advertiser's ads at once; ACTIVE resumes them. */
export function setAdvertiserStatus(id: number, status: AdvertiserResponse['status']): Promise<AdvertiserResponse> {
  return apiFetch(`/api/v1/marketplace/advertisers/${id}/status`, { method: 'PATCH', body: { status }, auth: true })
}

/** Marketplace admins: the minimum CPC bid for one of their slots (0 removes the floor). */
export function setSlotFloor(slotId: number, floorCpcMicros: number): Promise<InstallResponse['slots'][number]> {
  return apiFetch(`/api/v1/marketplace/slots/${slotId}/floor`, { method: 'PUT', body: { floorCpcMicros }, auth: true })
}

/** Marketplace admins: create an advertiser's login, or reset its email and password. */
export function setAdvertiserLogin(id: number, body: { email: string; password: string }): Promise<{ advertiserId: number; email: string }> {
  return apiFetch(`/api/v1/marketplace/advertisers/${id}/login`, { method: 'PUT', body, auth: true })
}

export function install(): Promise<InstallResponse> {
  return apiFetch('/api/v1/sdk/install', { auth: true })
}
