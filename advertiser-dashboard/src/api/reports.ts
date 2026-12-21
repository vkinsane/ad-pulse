import { apiFetch } from './client'
import type { CreativeMetric, DailyMetric, MarketplaceReport, PlacementMetric } from './types'

export function dailySeries(campaignId: number, from: string, to: string): Promise<DailyMetric[]> {
  return apiFetch(`/api/v1/reports/campaigns/${campaignId}?from=${from}&to=${to}`, { auth: true })
}

export function creativeMetrics(campaignId: number): Promise<CreativeMetric[]> {
  return apiFetch(`/api/v1/reports/campaigns/${campaignId}/creatives`, { auth: true })
}

/** Per ad slot; campaignId narrows it to one campaign, otherwise the whole account. */
export function placements(from: string, to: string, campaignId?: number): Promise<PlacementMetric[]> {
  const campaign = campaignId == null ? '' : `&campaignId=${campaignId}`
  return apiFetch(`/api/v1/reports/placements?from=${from}&to=${to}${campaign}`, { auth: true })
}

/** Marketplace admins: every advertiser's delivery on the marketplace's own slots. */
export function marketplaceReport(from: string, to: string): Promise<MarketplaceReport> {
  return apiFetch(`/api/v1/reports/marketplace?from=${from}&to=${to}`, { auth: true })
}

export function overviewDaily(from: string, to: string): Promise<DailyMetric[]> {
  return apiFetch(`/api/v1/reports/overview/daily?from=${from}&to=${to}`, { auth: true })
}
