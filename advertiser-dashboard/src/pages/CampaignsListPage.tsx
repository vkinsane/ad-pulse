import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { listCampaigns } from '../api/campaigns'
import { QueryState } from '../components/QueryState'
import { StatusBadge } from '../components/StatusBadge'
import { formatMicros } from '../lib/money'

export function CampaignsListPage() {
  const [page, setPage] = useState(0)
  const { data, isLoading, error } = useQuery({
    queryKey: ['campaigns', page],
    queryFn: () => listCampaigns(page),
  })

  return (
    <div>
      <div className="page-header">
        <div>
          <p className="page-eyebrow">Manage</p>
          <h1>Campaigns</h1>
        </div>
        <Link to="/campaigns/new">
          <button type="button">New campaign</button>
        </Link>
      </div>

      <QueryState isLoading={isLoading} error={error} isEmpty={data?.content.length === 0} emptyMessage="No campaigns yet.">
        <div className="table-card">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Status</th>
                <th className="numeric">Bid</th>
                <th className="numeric">Daily budget</th>
                <th className="numeric">Total budget</th>
              </tr>
            </thead>
            <tbody>
              {data?.content.map((campaign) => (
                <tr key={campaign.id}>
                  <td>
                    <Link to={`/campaigns/${campaign.id}`}>{campaign.name}</Link>
                  </td>
                  <td>
                    <StatusBadge status={campaign.status} />
                  </td>
                  <td className="numeric">{formatMicros(campaign.bidMicros)}</td>
                  <td className="numeric">{formatMicros(campaign.dailyBudgetMicros)}</td>
                  <td className="numeric">{formatMicros(campaign.totalBudgetMicros)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {data && data.totalPages > 1 && (
          <div className="page-header" style={{ marginTop: 16, marginBottom: 0 }}>
            <button type="button" className="secondary" disabled={data.first} onClick={() => setPage((p) => p - 1)}>
              Previous
            </button>
            <span className="stat-label">
              Page {data.number + 1} of {data.totalPages}
            </span>
            <button type="button" className="secondary" disabled={data.last} onClick={() => setPage((p) => p + 1)}>
              Next
            </button>
          </div>
        )}
      </QueryState>
    </div>
  )
}
