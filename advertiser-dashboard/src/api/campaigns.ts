import { apiFetch } from './client'
import type { CampaignRequest, CampaignResponse, Page } from './types'

export function listCampaigns(page: number, size = 20): Promise<Page<CampaignResponse>> {
  return apiFetch(`/api/v1/campaigns?page=${page}&size=${size}`, { auth: true })
}

export function getCampaign(id: number): Promise<CampaignResponse> {
  return apiFetch(`/api/v1/campaigns/${id}`, { auth: true })
}

export function createCampaign(body: CampaignRequest): Promise<CampaignResponse> {
  return apiFetch('/api/v1/campaigns', { method: 'POST', body, auth: true })
}

export function updateCampaign(id: number, body: CampaignRequest): Promise<CampaignResponse> {
  return apiFetch(`/api/v1/campaigns/${id}`, { method: 'PUT', body, auth: true })
}

export function deleteCampaign(id: number): Promise<void> {
  return apiFetch(`/api/v1/campaigns/${id}`, { method: 'DELETE', auth: true })
}

export function activateCampaign(id: number): Promise<CampaignResponse> {
  return apiFetch(`/api/v1/campaigns/${id}/activate`, { method: 'POST', auth: true })
}

export function pauseCampaign(id: number): Promise<CampaignResponse> {
  return apiFetch(`/api/v1/campaigns/${id}/pause`, { method: 'POST', auth: true })
}

export function resumeCampaign(id: number): Promise<CampaignResponse> {
  return apiFetch(`/api/v1/campaigns/${id}/resume`, { method: 'POST', auth: true })
}
