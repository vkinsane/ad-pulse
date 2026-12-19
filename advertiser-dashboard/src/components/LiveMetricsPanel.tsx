import { useLiveMetrics } from '../hooks/useLiveMetrics'
import { formatRupees } from '../lib/money'
import { CHART_COLORS, MultiMetricChart } from './MultiMetricChart'
import { Section } from './Page'
import { HaloBadge } from '@/components/ui/halo-badge'
import { HaloProgress } from '@/components/ui/halo-progress'

export function LiveMetricsPanel() {
  const { metric, history, connected } = useLiveMetrics()

  return (
    <Section
      id="live"
      title="Live performance"
      description="Fresh metrics, streamed as activity comes in."
      action={
        <HaloBadge variant={connected ? 'default' : 'outline'} live={connected} layout={false}>
          {connected ? 'Connected' : 'Connecting…'}
        </HaloBadge>
      }
    >
      {metric ? (
        <MultiMetricChart
          labels={history.map((h) => new Date(h.at).toLocaleTimeString('en-IN', { hour12: false }))}
          series={[
            { name: 'Active campaigns', data: history.map((h) => h.metric.campaignsWithActivity), color: CHART_COLORS[0], format: (v) => String(Math.round(v)) },
            { name: 'Impressions', data: history.map((h) => h.metric.impressions), color: CHART_COLORS[1], format: (v) => Math.round(v).toLocaleString('en-IN') },
            { name: 'Clicks', data: history.map((h) => h.metric.clicks), color: CHART_COLORS[4], format: (v) => Math.round(v).toLocaleString('en-IN') },
            { name: 'Spend', data: history.map((h) => h.metric.spendMicros / 1_000_000), color: CHART_COLORS[2], format: (v) => formatRupees(v) },
          ]}
        />
      ) : (
        <div className="mx-auto max-w-sm py-10">
          <HaloProgress value={null} label="Waiting for the first snapshot…" />
        </div>
      )}
    </Section>
  )
}
