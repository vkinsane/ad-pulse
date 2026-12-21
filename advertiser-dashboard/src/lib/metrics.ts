import type { DailyMetric } from '../api/types'
import { toDateParam } from './dates'
import { formatRupees } from './money'

export const count = (v: number) => Math.round(v).toLocaleString('en-IN')

export type MetricName = 'Impressions' | 'Clicks' | 'Spend' | 'CTR'

/** How each daily measure is read, formatted and coloured, shared by every chart so they all look alike. */
export const METRICS: Record<
  MetricName,
  { color: string; format: (v: number) => string; axisFormat?: (v: number) => string; value: (d: DailyMetric) => number }
> = {
  Impressions: { color: '#818cf8', format: count, value: (d) => d.impressions },
  Clicks: { color: '#38bdf8', format: count, value: (d) => d.clicks },
  // The axis drops paise: ₹2,000 reads faster than ₹2,000.00, and the tooltip still shows the exact amount.
  Spend: { color: '#fbbf24', format: (v) => formatRupees(v), axisFormat: (v) => `₹${count(v)}`, value: (d) => d.spendMicros / 1_000_000 },
  CTR: { color: '#34d399', format: (v) => `${Number(v.toFixed(2))}%`, value: (d) => Number(d.ctrPercent) },
}

/** Today's row is still filling up; charts dash it so its dip doesn't read as a crash. */
export function endsToday(series: DailyMetric[]): boolean {
  return series.length > 0 && series[series.length - 1].day === toDateParam(new Date())
}
