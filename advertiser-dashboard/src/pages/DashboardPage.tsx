import { useQuery } from '@tanstack/react-query'
import { Activity, Code2, Megaphone } from 'lucide-react'
import { useState } from 'react'
import { listCampaigns } from '../api/campaigns'
import { PipelineFlow } from '../components/PipelineFlow'
import { overviewDaily } from '../api/reports'
import { IconCoin, IconCursorClick, IconEye, IconTrendUp } from '../components/icons'
import { LiveMetricsPanel } from '../components/LiveMetricsPanel'
import { MetricChart } from '../components/MetricChart'
import { PageHeader, Section } from '../components/Page'
import { QueryState } from '../components/QueryState'
import { StatTile } from '../components/StatTile'
import { daysAgo, shortDay, toDateParam } from '../lib/dates'
import { formatRupees } from '../lib/money'
import { METRICS, count, endsToday, type MetricName } from '../lib/metrics'
import { ArtAnalytics } from '../components/LoopArt'
import { GettingStarted } from '../components/GettingStarted'
import { PlacementsSection } from '../components/PlacementsSection'

const RANGE_DAYS = 14
function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function DashboardPage() {
  const {
    data: series,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['overview-daily', RANGE_DAYS],
    queryFn: () => overviewDaily(toDateParam(daysAgo(RANGE_DAYS - 1)), toDateParam(new Date())),
  })
  const campaigns = useQuery({ queryKey: ['campaigns', 0], queryFn: () => listCampaigns(0) })
  // Tiles are summed from the same 14-day series the chart draws, so the two always agree.
  const t = series && {
    impressions: series.reduce((sum, d) => sum + d.impressions, 0),
    clicks: series.reduce((sum, d) => sum + d.clicks, 0),
    spendMicros: series.reduce((sum, d) => sum + d.spendMicros, 0),
  }
  const ctr = t && t.impressions > 0 ? Math.round((t.clicks / t.impressions) * 10000) / 100 : 0
  const activeCount = campaigns.data?.content.filter((c) => c.status === 'ACTIVE').length
  // No campaigns yet: a dashboard of zeros is a dead end, so show the first steps instead.
  const isNewAccount = campaigns.data?.totalElements === 0
  // The tiles double as tabs: the chart below always shows the selected one.
  const [metric, setMetric] = useState<MetricName>('Spend')
  const chosen = METRICS[metric]

  return (
    <div className="space-y-6">
      <PageHeader
        art={<ArtAnalytics />}
        eyebrow="Overview"
        title="Dashboard"
        description={`Delivery and spend over the last ${RANGE_DAYS} days.`}
      />

      {isNewAccount ? (
        <GettingStarted />
      ) : (
        <>
          {t && (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {(
                [
                  ['Impressions', t.impressions, count, undefined, <IconEye />],
                  ['Clicks', t.clicks, count, undefined, <IconCursorClick />],
                  ['Spend', t.spendMicros / 1_000_000, formatRupees, 2, <IconCoin />],
                  ['CTR', ctr, (v: number) => `${v}%`, 2, <IconTrendUp />],
                ] as const
              ).map(([label, value, format, precision, icon]) => (
                <StatTile
                  key={label}
                  label={label}
                  value={value}
                  format={format}
                  precision={precision}
                  icon={icon}
                  active={metric === label}
                  onClick={() => setMetric(label)}
                  hint={`Show ${label === 'CTR' ? label : label.toLowerCase()} by day`}
                />
              ))}
            </div>
          )}

          <Section
            id="trends"
            title={`${metric} by day`}
            description={
              // A flat zero line looks broken; say why it's empty and what makes it move.
              t?.impressions === 0
                ? 'Nothing has served yet. Active campaigns show up here once a publisher page loads a slot of their size and your bid wins it.'
                : 'Last 14 days. Today is still in progress, so its point is dashed.'
            }
          >
            <QueryState isLoading={isLoading} error={error}>
              {series && (
                <MetricChart
                  name={metric}
                  color={chosen.color}
                  format={chosen.format}
                  axisFormat={chosen.axisFormat}
                  labels={series.map((d) => shortDay(d.day))}
                  data={series.map(chosen.value)}
                  partialLast={endsToday(series)}
                />
              )}
            </QueryState>
          </Section>

          <PlacementsSection days={RANGE_DAYS} />

          <LiveMetricsPanel />
        </>
      )}

      <PipelineFlow
        chip="AdPulse"
        featured={0}
        items={[
          {
            title: 'Campaigns',
            stat: activeCount == null ? undefined : `${activeCount} active`,
            description: 'Bids, budgets and creatives. Open to pause, resume or launch a new one.',
            icon: <Megaphone />,
            accent: '#38bdf8',
            to: '/campaigns',
          },
          {
            title: 'SDK & keys',
            description: 'One script tag on the site serves your ads and counts only viewable impressions.',
            icon: <Code2 />,
            accent: '#a3a3a3',
            to: '/sdk',
          },
          {
            title: 'Live totals',
            description: 'All-time impressions, clicks and spend, updating as they happen.',
            icon: <Activity />,
            accent: '#fb923c',
            onClick: () => scrollToId('live'),
          },
        ]}
      />
    </div>
  )
}
