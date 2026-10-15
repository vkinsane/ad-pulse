import { useLiveMetrics } from '../hooks/useLiveMetrics'
import { formatMicros } from '../lib/money'
import { IconCoin, IconCursorClick, IconEye, IconTarget } from './icons'

export function LiveMetricsPanel() {
  const { metric, connected } = useLiveMetrics()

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
        <div className="card-grid">
          <div className="stat-card">
            <span className="stat-icon">
              <IconTarget />
            </span>
            <div>
              <div className="stat-label">Active campaigns</div>
              <div className="stat-value">{metric.campaignsWithActivity}</div>
            </div>
          </div>
          <div className="stat-card">
            <span className="stat-icon">
              <IconEye />
            </span>
            <div>
              <div className="stat-label">Impressions</div>
              <div className="stat-value">{metric.impressions}</div>
            </div>
          </div>
          <div className="stat-card">
            <span className="stat-icon">
              <IconCursorClick />
            </span>
            <div>
              <div className="stat-label">Clicks</div>
              <div className="stat-value">{metric.clicks}</div>
            </div>
          </div>
          <div className="stat-card">
            <span className="stat-icon stat-icon--money">
              <IconCoin />
            </span>
            <div>
              <div className="stat-label">Spend</div>
              <div className="stat-value">{formatMicros(metric.spendMicros)}</div>
            </div>
          </div>
        </div>
      ) : (
        <p className="page-loading">Waiting for the first snapshot…</p>
      )}
    </div>
  )
}
