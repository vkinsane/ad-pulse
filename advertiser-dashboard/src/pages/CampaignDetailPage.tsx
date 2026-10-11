import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { activateCampaign, deleteCampaign, getCampaign, pauseCampaign, resumeCampaign } from '../api/campaigns'
import { ApiError } from '../api/client'
import { QueryState } from '../components/QueryState'
import { StatusBadge } from '../components/StatusBadge'
import { IconCalendarDays, IconTag, IconWallet } from '../components/icons'
import { formatMicros } from '../lib/money'
import { CreativesSection } from '../components/CreativesSection'
import { ReportsSection } from '../components/ReportsSection'

export function CampaignDetailPage() {
  const { id } = useParams()
  const campaignId = Number(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [actionError, setActionError] = useState<string | null>(null)

  const { data: campaign, isLoading, error } = useQuery({
    queryKey: ['campaign', id],
    queryFn: () => getCampaign(campaignId),
  })

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['campaign', id] })
    queryClient.invalidateQueries({ queryKey: ['campaigns'] })
  }

  function onActionError(err: unknown) {
    setActionError(err instanceof ApiError ? err.problem.detail ?? err.message : 'Action failed')
  }

  const activate = useMutation({ mutationFn: () => activateCampaign(campaignId), onSuccess: invalidate, onError: onActionError })
  const pause = useMutation({ mutationFn: () => pauseCampaign(campaignId), onSuccess: invalidate, onError: onActionError })
  const resume = useMutation({ mutationFn: () => resumeCampaign(campaignId), onSuccess: invalidate, onError: onActionError })
  const remove = useMutation({
    mutationFn: () => deleteCampaign(campaignId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] })
      navigate('/campaigns')
    },
    onError: onActionError,
  })

  return (
    <QueryState isLoading={isLoading} error={error}>
      {campaign && (
        <div>
          <div className="page-header">
            <h1>
              {campaign.name} <StatusBadge status={campaign.status} />
            </h1>
            <div className="page-header-actions">
              <Link to={`/campaigns/${campaign.id}/edit`}>
                <button type="button" className="secondary">
                  Edit
                </button>
              </Link>
              {campaign.status === 'DRAFT' && (
                <button type="button" onClick={() => activate.mutate()} disabled={activate.isPending}>
                  Activate
                </button>
              )}
              {campaign.status === 'ACTIVE' && (
                <button type="button" onClick={() => pause.mutate()} disabled={pause.isPending}>
                  Pause
                </button>
              )}
              {campaign.status === 'PAUSED' && (
                <button type="button" onClick={() => resume.mutate()} disabled={resume.isPending}>
                  Resume
                </button>
              )}
              {campaign.status === 'DRAFT' && (
                <button type="button" className="secondary danger" onClick={() => remove.mutate()} disabled={remove.isPending}>
                  Delete
                </button>
              )}
            </div>
          </div>

          {actionError && <p className="form-error">{actionError}</p>}

          <div className="card-grid" style={{ marginTop: actionError ? 16 : 0 }}>
            <div className="stat-card">
              <span className="stat-icon">
                <IconTag />
              </span>
              <div>
                <div className="stat-label">Bid</div>
                <div className="stat-value">{formatMicros(campaign.bidMicros)}</div>
              </div>
            </div>
            <div className="stat-card">
              <span className="stat-icon">
                <IconCalendarDays />
              </span>
              <div>
                <div className="stat-label">Daily budget</div>
                <div className="stat-value">{formatMicros(campaign.dailyBudgetMicros)}</div>
              </div>
            </div>
            <div className="stat-card">
              <span className="stat-icon stat-icon--money">
                <IconWallet />
              </span>
              <div>
                <div className="stat-label">Total budget</div>
                <div className="stat-value">{formatMicros(campaign.totalBudgetMicros)}</div>
              </div>
            </div>
          </div>

          <CreativesSection campaignId={campaign.id} />
          <ReportsSection campaignId={campaign.id} />
        </div>
      )}
    </QueryState>
  )
}
