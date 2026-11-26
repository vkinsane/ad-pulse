import { apiFetch } from './client'
import type { CreativeMetric, DailyMetric, OverviewMetric } from './types'

export function overview(): Promise<OverviewMetric> {
  return apiFetch('/api/v1/reports/overview', { auth: true })
}

export function dailySeries(campaignId: number, from: string, to: string): Promise<DailyMetric[]> {
  return apiFetch(`/api/v1/reports/campaigns/${campaignId}?from=${from}&to=${to}`, { auth: true })
}

export function creativeMetrics(campaignId: number): Promise<CreativeMetric[]> {
  return apiFetch(`/api/v1/reports/campaigns/${campaignId}/creatives`, { auth: true })
}

export function overviewDaily(from: string, to: string): Promise<DailyMetric[]> {
  return apiFetch(`/api/v1/reports/overview/daily?from=${from}&to=${to}`, { auth: true })
}
