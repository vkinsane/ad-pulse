import type { DailyFill, PlacementMetric, SlotFill } from '../api/types'

export interface PlacementRow extends PlacementMetric {
  /** Percent of all impressions in the table, for the share bar. */
  share: number
  /** Highest CTR among slots with enough impressions to mean something. */
  best: boolean
}

// Below this a 1-in-3 fluke would "win", so tiny slots can't take the Best CTR label.
export const MIN_IMPRESSIONS_FOR_BEST = 100

export function placementRows(metrics: PlacementMetric[]): PlacementRow[] {
  const total = metrics.reduce((sum, m) => sum + m.impressions, 0)
  const ranked = metrics.filter((m) => m.slotId != null && m.impressions >= MIN_IMPRESSIONS_FOR_BEST)
  // A "best" needs something to beat.
  const bestId = ranked.length >= 2 ? ranked.reduce((a, b) => (b.ctrPercent > a.ctrPercent ? b : a)).slotId : null
  return metrics.map((m) => ({
    ...m,
    share: total === 0 ? 0 : Math.round((m.impressions / total) * 1000) / 10,
    best: m.slotId != null && m.slotId === bestId,
  }))
}

export function placementLabel(m: PlacementMetric): { name: string; detail: string } {
  if (m.slotId == null) return { name: 'Earlier clicks', detail: 'Recorded before clicks were tracked per slot' }
  return { name: m.slotName ?? `Slot ${m.slotId}`, detail: `${m.width}×${m.height}${m.siteName ? ` · ${m.siteName}` : ''}` }
}

/** Percent of requests that got an ad, or null when there were no requests to judge by. */
export function fillRate(requests: number, filled: number): number | null {
  return requests === 0 ? null : Math.round((filled / requests) * 1000) / 10
}

/**
 * Adds slots that had requests but no impressions: a slot nobody fills is exactly what a fill
 * report should surface, and it would otherwise be missing from a delivery-only table.
 */
export function withUnfilledSlots(metrics: PlacementMetric[], fill: SlotFill[], siteName: string | null): PlacementMetric[] {
  const shown = new Set(metrics.map((m) => m.slotId))
  const missing = fill
    .filter((f) => f.requests > 0 && !shown.has(f.slotId))
    .map((f) => ({ slotId: f.slotId, slotName: f.slotName, width: f.width, height: f.height, siteName, impressions: 0, clicks: 0, spendMicros: 0, ctrPercent: 0 }))
  return [...metrics, ...missing]
}

/**
 * Fill rate per day for the trend chart. A day with no requests is null, not 0%: nothing was asked,
 * so nothing went unfilled, and a 0 would draw a false crash (the chart leaves a gap instead).
 */
export function dailyFillSeries(days: DailyFill[]): { days: string[]; rates: (number | null)[]; hasData: boolean } {
  const rates = days.map((d) => fillRate(d.requests, d.filled))
  return { days: days.map((d) => d.day), rates, hasData: rates.some((r) => r != null) }
}
