import { useQuery } from '@tanstack/react-query'
import { Activity, Code2, Megaphone } from 'lucide-react'
import { useState } from 'react'
import { listCampaigns } from '../api/campaigns'
import { PipelineFlow } from '../components/PipelineFlow'
import { overview, overviewDaily } from '../api/reports'
import { IconCoin, IconCursorClick, IconEye, IconTrendUp } from '../components/icons'
import { LiveMetricsPanel } from '../components/LiveMetricsPanel'
import { CHART_COLORS, MultiMetricChart } from '../components/MultiMetricChart'
import { PageHeader, Section } from '../components/Page'
import { QueryState } from '../components/QueryState'
import { StatTile } from '../components/StatTile'
import { daysAgo, shortDay, toDateParam } from '../lib/dates'
import { formatRupees } from '../lib/money'

const RANGE_DAYS = 14
const count = (v: number) => Math.round(v).toLocaleString('en-IN')

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function DashboardPage() {
  const totals = useQuery({ queryKey: ['overview'], queryFn: overview })
  const { data: series, isLoading, error } = useQuery({
    queryKey: ['overview-daily', RANGE_DAYS],
    queryFn: () => overviewDaily(toDateParam(daysAgo(RANGE_DAYS - 1)), toDateParam(new Date())),
  })
  const campaigns = useQuery({ queryKey: ['campaigns', 0], queryFn: () => listCampaigns(0) })
  const t = totals.data
  const activeCount = campaigns.data?.content.filter((c) => c.status === 'ACTIVE').length
  // Clicking a KPI tile highlights that line in Trends; clicking it again shows all lines.
  const [focus, setFocus] = useState<string | null>(null)
  function toggleFocus(name: string) {
    setFocus((current) => (current === name ? null : name))
    scrollToId('trends')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description={
          <>
            A clear view of your campaigns, delivery, and spend — last {RANGE_DAYS} days
            {t ? ` · ${t.campaignsWithActivity} campaign${t.campaignsWithActivity === 1 ? '' : 's'} with activity` : ''}.
          </>
        }
      />

      {t && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {(
            [
              ['Impressions', t.impressions, count, undefined, <IconEye />],
              ['Clicks', t.clicks, count, undefined, <IconCursorClick />],
              ['Spend', t.spendMicros / 1_000_000, formatRupees, 2, <IconCoin />],
              ['CTR', Number(t.ctrPercent), (v: number) => `${v}%`, 2, <IconTrendUp />],
            ] as const
          ).map(([label, value, format, precision, icon]) => (
            <StatTile
              key={label}
              label={label}
              value={value}
              format={format}
              precision={precision}
              icon={icon}
              active={focus === label}
              onClick={() => toggleFocus(label)}
              hint={focus === label ? 'Click to show all trends' : 'Click to highlight in Trends'}
            />
          ))}
        </div>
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
            title: 'Live performance',
            description: 'Impressions, clicks and spend streaming in right now.',
            icon: <Activity />,
            accent: '#fb923c',
            onClick: () => scrollToId('live'),
          },
        ]}
      />

      <Section
        id="trends"
        title="Trends"
        description={focus ? `Highlighting ${focus}. Click its tile again to show every line.` : `Daily delivery and spend, last ${RANGE_DAYS} days.`}
      >
        <QueryState isLoading={isLoading} error={error}>
          {series && (
            <MultiMetricChart
              focus={focus}
              labels={series.map((d) => shortDay(d.day))}
              series={[
                { name: 'Impressions', data: series.map((d) => d.impressions), color: CHART_COLORS[0], format: count },
                { name: 'Clicks', data: series.map((d) => d.clicks), color: CHART_COLORS[1], format: count },
                { name: 'Spend', data: series.map((d) => d.spendMicros / 1_000_000), color: CHART_COLORS[2], format: (v) => formatRupees(v) },
                { name: 'CTR', data: series.map((d) => Number(d.ctrPercent)), color: CHART_COLORS[3], format: (v) => `${Number(v.toFixed(2))}%` },
              ]}
            />
          )}
        </QueryState>
      </Section>

      <LiveMetricsPanel />
    </div>
  )
}
