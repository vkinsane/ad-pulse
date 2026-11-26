import { useLiveMetrics } from '../hooks/useLiveMetrics'
import { formatRupees } from '../lib/money'
import { MultiMetricChart } from './MultiMetricChart'

export function LiveMetricsPanel() {
  const { metric, history, connected } = useLiveMetrics()

  return (
    <div className="card live-card">
      <div className="section-header">
        <div><h2>Live performance</h2><p>Fresh metrics, streamed as activity comes in.</p></div>
        <span className={`live-status${connected ? ' connected' : ''}`}>
          <span className="live-dot" />
          {connected ? 'Connected' : 'Connecting…'}
        </span>
      </div>
      {metric ? (
        <MultiMetricChart
          labels={history.map((h) => new Date(h.at).toLocaleTimeString('en-IN', { hour12: false }))}
          series={[
            { name: 'Active campaigns', data: history.map((h) => h.metric.campaignsWithActivity), color: '#4f46e5', format: (v) => String(Math.round(v)) },
            { name: 'Impressions', data: history.map((h) => h.metric.impressions), color: '#0e7490', format: (v) => Math.round(v).toLocaleString('en-IN') },
            { name: 'Clicks', data: history.map((h) => h.metric.clicks), color: '#be185d', format: (v) => Math.round(v).toLocaleString('en-IN') },
            { name: 'Spend', data: history.map((h) => h.metric.spendMicros / 1_000_000), color: '#946009', format: (v) => formatRupees(v) },
          ]}
        />
      ) : (
        <p className="page-loading">Waiting for the first snapshot…</p>
      )}
    </div>
  )
}
