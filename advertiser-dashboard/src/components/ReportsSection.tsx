import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { creativeMetrics, dailySeries } from '../api/reports'
import { QueryState } from './QueryState'
import { MetricChart } from './MetricChart'
import { SegmentedControl } from './SegmentedControl'
import { METRICS, count, endsToday, type MetricName } from '../lib/metrics'
import { shortDay } from '../lib/dates'
import { formatMicros } from '../lib/money'
import { DataTable, Td, Th } from './DataTable'
import { Section } from './Page'

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function ReportsSection({ campaignId }: { campaignId: number }) {
  // +1 day of slack on "to" guards against the viewer's clock being a little
  // behind the server's -- harmless for an inclusive "last 30 days" range.
  const to = isoDate(new Date(Date.now() + 24 * 60 * 60 * 1000))
  const from = isoDate(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000))

  const {
    data: daily,
    isLoading: dailyLoading,
    error: dailyError,
  } = useQuery({
    queryKey: ['dailySeries', campaignId, from, to],
    queryFn: () => dailySeries(campaignId, from, to),
  })

  const {
    data: byCreative,
    isLoading: creativeLoading,
    error: creativeError,
  } = useQuery({
    queryKey: ['creativeMetrics', campaignId],
    queryFn: () => creativeMetrics(campaignId),
  })

  const [metric, setMetric] = useState<MetricName>('Spend')
  const chosen = METRICS[metric]

  return (
    <div className="grid gap-6 lg:grid-cols-5 [&>*]:min-w-0">
      <Section
        id="reports"
        title={`${metric} by day`}
        description="Last 30 days."
        className="lg:col-span-3"
        action={
          <SegmentedControl
            label="Metric"
            options={['Spend', 'Clicks', 'Impressions', 'CTR'] as const}
            value={metric}
            onChange={setMetric}
          />
        }
      >
        <QueryState isLoading={dailyLoading} error={dailyError} isEmpty={daily?.length === 0} emptyMessage="No activity yet in this range.">
          {daily && (
            <MetricChart
              name={metric}
              color={chosen.color}
              format={chosen.format}
              axisFormat={chosen.axisFormat}
              labels={daily.map((d) => shortDay(d.day))}
              data={daily.map(chosen.value)}
              partialLast={endsToday(daily)}
              height={260}
            />
          )}
        </QueryState>
      </Section>

      <Section title="CTR by creative" description="Lifetime, per creative." className="lg:col-span-2">
        <QueryState
          isLoading={creativeLoading}
          error={creativeError}
          isEmpty={byCreative?.length === 0}
          emptyMessage="No creative activity yet."
        >
          <DataTable>
            <thead>
              <tr>
                <Th>Creative</Th>
                <Th numeric>Imps</Th>
                <Th numeric>Clicks</Th>
                <Th numeric>Spend</Th>
                <Th numeric>CTR</Th>
              </tr>
            </thead>
            <tbody>
              {byCreative?.map((c) => (
                <tr key={c.creativeId} className="border-b last:border-0">
                  <Td className="font-medium">{c.headline}</Td>
                  <Td numeric>{count(c.impressions)}</Td>
                  <Td numeric>{count(c.clicks)}</Td>
                  <Td numeric>{formatMicros(c.spendMicros)}</Td>
                  <Td numeric>{c.ctrPercent}%</Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </QueryState>
      </Section>
    </div>
  )
}
