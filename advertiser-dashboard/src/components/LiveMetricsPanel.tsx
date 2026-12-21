import { useLiveMetrics } from '../hooks/useLiveMetrics'
import { formatRupees } from '../lib/money'
import { Section } from './Page'
import { HaloBadge } from '@/components/ui/halo-badge'
import { HaloProgress } from '@/components/ui/halo-progress'
import { RollingNumber } from '@/components/ui/rolling-number'

const count = (v: number) => Math.round(v).toLocaleString('en-IN')

/**
 * All-time totals pushed over SSE every couple of seconds. Plain numbers that
 * roll as they change: an earlier multi-line chart drew four series of
 * different units on one axis and read as flat, meaningless lines.
 */
export function LiveMetricsPanel() {
  const { metric, connected } = useLiveMetrics()

  return (
    <Section
      id="live"
      title="Live totals"
      description="All time, updating every few seconds as ads are served and clicked."
      action={
        <HaloBadge variant={connected ? 'default' : 'outline'} live={connected} layout={false}>
          {connected ? 'Live' : 'Connecting…'}
        </HaloBadge>
      }
    >
      {metric ? (
        <dl className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          {(
            [
              ['Impressions', metric.impressions, count],
              ['Clicks', metric.clicks, count],
              ['Spend', metric.spendMicros / 1_000_000, formatRupees],
              ['Campaigns with activity', metric.campaignsWithActivity, count],
            ] as const
          ).map(([label, value, format]) => (
            <div key={label} className="space-y-1">
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</dt>
              <dd className="font-heading text-2xl font-bold tabular-nums">
                <RollingNumber value={value} format={format} precision={label === 'Spend' ? 2 : 0} />
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="mx-auto max-w-sm py-6">
          <HaloProgress value={null} label="Waiting for the first snapshot…" />
        </div>
      )}
    </Section>
  )
}
