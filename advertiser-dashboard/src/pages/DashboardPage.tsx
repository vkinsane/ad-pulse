import { useQuery } from '@tanstack/react-query'
import { overview, overviewDaily } from '../api/reports'
import { LiveMetricsPanel } from '../components/LiveMetricsPanel'
import { MultiMetricChart } from '../components/MultiMetricChart'
import { QueryState } from '../components/QueryState'
import { daysAgo, shortDay, toDateParam } from '../lib/dates'
import { formatRupees } from '../lib/money'

const RANGE_DAYS = 14

export function DashboardPage() {
  const totals = useQuery({ queryKey: ['overview'], queryFn: overview })
  const { data: series, isLoading, error } = useQuery({
    queryKey: ['overview-daily', RANGE_DAYS],
    queryFn: () => overviewDaily(toDateParam(daysAgo(RANGE_DAYS - 1)), toDateParam(new Date())),
  })

  return (
    <div>
      <p className="page-eyebrow">Overview</p>
      <h1>Dashboard</h1>
      <p className="page-description">
        A clear view of your campaigns, delivery, and spend — last {RANGE_DAYS} days
        {totals.data ? ` · ${totals.data.campaignsWithActivity} campaign${totals.data.campaignsWithActivity === 1 ? '' : 's'} with activity` : ''}.
      </p>

      <div className="section">
        <QueryState isLoading={isLoading} error={error}>
          {series && totals.data && (
            <MultiMetricChart
              labels={series.map((d) => shortDay(d.day))}
              series={[
                { name: 'Impressions', data: series.map((d) => d.impressions), color: '#4f46e5', format: (v) => Math.round(v).toLocaleString('en-IN') },
                { name: 'Clicks', data: series.map((d) => d.clicks), color: '#0e7490', format: (v) => Math.round(v).toLocaleString('en-IN') },
                { name: 'Spend', data: series.map((d) => d.spendMicros / 1_000_000), color: '#946009', format: (v) => formatRupees(v) },
                { name: 'CTR', data: series.map((d) => Number(d.ctrPercent)), color: '#147454', format: (v) => `${Number(v.toFixed(2))}%` },
              ]}
            />
          )}
        </QueryState>
      </div>

      <LiveMetricsPanel />
    </div>
  )
}
