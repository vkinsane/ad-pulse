import { describe, expect, it } from 'vitest'
import type { PlacementMetric } from '../api/types'
import { dailyFillSeries, fillRate, placementLabel, placementRows, withUnfilledSlots } from './placements'

const slot = (slotId: number | null, impressions: number, ctrPercent: number): PlacementMetric => ({
  slotId,
  slotName: slotId == null ? null : `slot-${slotId}`,
  width: 300,
  height: 250,
  siteName: 'The Daily Pulse',
  impressions,
  clicks: Math.round((impressions * ctrPercent) / 100),
  spendMicros: 0,
  ctrPercent,
})

describe('placementRows', () => {
  it('gives each slot its share of impressions', () => {
    const rows = placementRows([slot(2, 300, 1), slot(3, 100, 2)])
    expect(rows.map((r) => r.share)).toEqual([75, 25])
  })

  it('marks the best CTR only among slots with enough impressions', () => {
    // Slot 4 has a 50% CTR on 4 impressions: a fluke, not a winner.
    const rows = placementRows([slot(2, 300, 1), slot(3, 200, 2.5), slot(4, 4, 50)])
    expect(rows.filter((r) => r.best).map((r) => r.slotId)).toEqual([3])
  })

  it('names no winner when there is nothing to compare', () => {
    expect(placementRows([slot(2, 500, 3)]).some((r) => r.best)).toBe(false)
    expect(placementRows([]).length).toBe(0)
  })

  it('never crowns the unattributed bucket and handles zero impressions', () => {
    const rows = placementRows([slot(null, 0, 0), slot(2, 0, 0)])
    expect(rows.every((r) => !r.best && r.share === 0)).toBe(true)
  })
})

describe('placementLabel', () => {
  it('describes a slot by size and site, and explains the unattributed row', () => {
    expect(placementLabel(slot(3, 1, 0))).toEqual({ name: 'slot-3', detail: '300×250 · The Daily Pulse' })
    expect(placementLabel(slot(null, 0, 0)).name).toBe('Earlier clicks')
  })
})

describe('fill rate', () => {
  it('is the share of requests that got an ad, and unknown with no requests', () => {
    expect(fillRate(8, 6)).toBe(75)
    expect(fillRate(3, 2)).toBe(66.7)
    expect(fillRate(0, 0)).toBeNull()
  })

  it('adds slots that were asked for ads but never filled', () => {
    const fill = [
      { slotId: 2, slotName: 'banner', width: 728, height: 90, requests: 10, filled: 9 },
      { slotId: 4, slotName: 'in-feed', width: 300, height: 250, requests: 5, filled: 0 },
      { slotId: 5, slotName: 'unused', width: 300, height: 250, requests: 0, filled: 0 },
    ]
    const merged = withUnfilledSlots([slot(2, 9, 1)], fill, 'The Daily Pulse')
    expect(merged.map((m) => m.slotId)).toEqual([2, 4])
    expect(merged[1]).toMatchObject({ slotName: 'in-feed', impressions: 0, siteName: 'The Daily Pulse' })
  })
})

describe('daily fill series', () => {
  it('leaves days with no requests as gaps rather than 0%', () => {
    const series = dailyFillSeries([
      { day: '2026-12-20', requests: 0, filled: 0 },
      { day: '2026-12-21', requests: 4, filled: 3 },
      { day: '2026-12-22', requests: 10, filled: 10 },
    ])
    expect(series.days).toEqual(['2026-12-20', '2026-12-21', '2026-12-22'])
    expect(series.rates).toEqual([null, 75, 100])
    expect(series.hasData).toBe(true)
  })

  it('has no data when nothing was requested', () => {
    expect(dailyFillSeries([{ day: '2026-12-22', requests: 0, filled: 0 }]).hasData).toBe(false)
  })
})
