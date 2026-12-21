import type { PlacementMetric } from '../api/types'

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
