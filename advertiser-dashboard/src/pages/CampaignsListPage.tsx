import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { activateCampaign, deleteCampaign, listCampaigns, pauseCampaign, resumeCampaign } from '../api/campaigns'
import { ApiError } from '../api/client'
import type { CampaignResponse } from '../api/types'
import { QueryState } from '../components/QueryState'
import { StatusBadge } from '../components/StatusBadge'
import { formatMicros } from '../lib/money'

type CampaignAction = 'activate' | 'pause' | 'resume' | 'delete'

function CampaignRowActions({ campaign }: { campaign: CampaignResponse }) {
  const queryClient = useQueryClient()
  const [actionError, setActionError] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: async (action: CampaignAction): Promise<void> => {
      switch (action) {
        case 'activate':
          await activateCampaign(campaign.id)
          return
        case 'pause':
          await pauseCampaign(campaign.id)
          return
        case 'resume':
          await resumeCampaign(campaign.id)
          return
        case 'delete':
          await deleteCampaign(campaign.id)
          return
      }
    },
    onSuccess: () => {
      setActionError(null)
      queryClient.invalidateQueries({ queryKey: ['campaigns'] })
    },
    onError: (error) => {
      setActionError(error instanceof ApiError ? error.problem.detail ?? error.message : 'Action failed')
    },
  })

  const action = campaign.status === 'DRAFT' ? 'activate' : campaign.status === 'ACTIVE' ? 'pause' : campaign.status === 'PAUSED' ? 'resume' : null
  const actionLabel = action === 'activate' ? 'Activate' : action === 'pause' ? 'Pause' : action === 'resume' ? 'Resume' : null

  return (
    <div className="row-actions">
      <Link className="table-action-button" to={`/campaigns/${campaign.id}/edit`}>
        Edit
      </Link>
      {action && actionLabel && (
        <button type="button" onClick={() => mutation.mutate(action)} disabled={mutation.isPending}>
          {mutation.isPending ? `${actionLabel}…` : actionLabel}
        </button>
      )}
      {campaign.status === 'DRAFT' && (
        <button type="button" className="secondary danger" onClick={() => mutation.mutate('delete')} disabled={mutation.isPending}>
          Delete
        </button>
      )}
      {actionError && <span className="row-action-error">{actionError}</span>}
    </div>
  )
}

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
          <p className="page-description">Manage delivery, budgets, and lifetime spend in one place.</p>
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
                <th className="numeric">Spend till now</th>
                <th>Actions</th>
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
                  <td className="numeric spend-cell">{formatMicros(campaign.spendMicros)}</td>
                  <td>
                    <CampaignRowActions campaign={campaign} />
                  </td>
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
