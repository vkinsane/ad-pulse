import { useQuery } from '@tanstack/react-query'
import { overview } from '../api/reports'
import { LiveMetricsPanel } from '../components/LiveMetricsPanel'
import { QueryState } from '../components/QueryState'
import { IconCoin, IconCursorClick, IconEye, IconTarget, IconTrendUp } from '../components/icons'
import { formatMicros } from '../lib/money'

export function DashboardPage() {
  const { data, isLoading, error } = useQuery({ queryKey: ['overview'], queryFn: overview })

  return (
    <div>
      <p className="page-eyebrow">Overview</p>
      <h1>Dashboard</h1>
      <p className="page-description">A clear view of your campaigns, delivery, and spend.</p>

      <div className="section">
        <QueryState isLoading={isLoading} error={error}>
          {data && (
            <div className="card-grid">
              <div className="stat-card">
                <span className="stat-icon">
                  <IconTarget />
                </span>
                <div>
                  <div className="stat-label">Campaigns with activity</div>
                  <div className="stat-value">{data.campaignsWithActivity}</div>
                </div>
              </div>
              <div className="stat-card">
                <span className="stat-icon">
                  <IconEye />
                </span>
                <div>
                  <div className="stat-label">Impressions</div>
                  <div className="stat-value">{data.impressions}</div>
                </div>
              </div>
              <div className="stat-card">
                <span className="stat-icon">
                  <IconCursorClick />
                </span>
                <div>
                  <div className="stat-label">Clicks</div>
                  <div className="stat-value">{data.clicks}</div>
                </div>
              </div>
              <div className="stat-card">
                <span className="stat-icon stat-icon--money">
                  <IconCoin />
                </span>
                <div>
                  <div className="stat-label">Spend</div>
                  <div className="stat-value">{formatMicros(data.spendMicros)}</div>
                </div>
              </div>
              <div className="stat-card">
                <span className="stat-icon stat-icon--success">
                  <IconTrendUp />
                </span>
                <div>
                  <div className="stat-label">CTR</div>
                  <div className="stat-value">{data.ctrPercent}%</div>
                </div>
              </div>
            </div>
          )}
        </QueryState>
      </div>

      <LiveMetricsPanel />
    </div>
  )
}
