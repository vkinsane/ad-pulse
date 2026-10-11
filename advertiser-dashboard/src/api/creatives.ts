import { apiFetch } from './client'
import type { CreativeRequest, CreativeResponse } from './types'

export function listCreatives(campaignId: number): Promise<CreativeResponse[]> {
  return apiFetch(`/api/v1/campaigns/${campaignId}/creatives`, { auth: true })
}

export function createCreative(campaignId: number, body: CreativeRequest): Promise<CreativeResponse> {
  return apiFetch(`/api/v1/campaigns/${campaignId}/creatives`, { method: 'POST', body, auth: true })
}

export function updateCreative(id: number, body: CreativeRequest): Promise<CreativeResponse> {
  return apiFetch(`/api/v1/creatives/${id}`, { method: 'PUT', body, auth: true })
}

export function deleteCreative(id: number): Promise<void> {
  return apiFetch(`/api/v1/creatives/${id}`, { method: 'DELETE', auth: true })
}
