import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { BarChart3, Images, Wallet } from 'lucide-react'
import { listCreatives } from '../api/creatives'
import { PipelineFlow } from '../components/PipelineFlow'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { activateCampaign, deleteCampaign, getCampaign, pauseCampaign, resumeCampaign } from '../api/campaigns'
import { ApiError } from '../api/client'
import { PageHeader } from '../components/Page'
import { FormError, QueryState } from '../components/QueryState'
import { StatTile } from '../components/StatTile'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '../components/StatusBadge'
import { IconCalendarDays, IconTag, IconWallet } from '../components/icons'
import { formatRupees as rupees } from '../lib/money'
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

  const creatives = useQuery({ queryKey: ['creatives', campaignId], queryFn: () => listCreatives(campaignId) })

  function scrollToId(target: string) {
    document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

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
        <div className="space-y-6">
          <PageHeader
            eyebrow="Campaign"
            title={
              <span className="flex flex-wrap items-center gap-3">
                {campaign.name} <StatusBadge status={campaign.status} />
              </span>
            }
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Button asChild variant="outline">
                  <Link to={`/campaigns/${campaign.id}/edit`}>Edit</Link>
                </Button>
                {campaign.status === 'DRAFT' && (
                  <Button variant="destructive" onClick={() => remove.mutate()} disabled={remove.isPending}>
                    Delete
                  </Button>
                )}
                {campaign.status === 'DRAFT' && (
                  <Button onClick={() => activate.mutate()} loading={activate.isPending} loadingText="Activating…">
                    Activate
                  </Button>
                )}
                {campaign.status === 'ACTIVE' && (
                  <Button variant="outline" onClick={() => pause.mutate()} loading={pause.isPending} loadingText="Pausing…">
                    Pause
                  </Button>
                )}
                {campaign.status === 'PAUSED' && (
                  <Button onClick={() => resume.mutate()} loading={resume.isPending} loadingText="Resuming…">
                    Resume
                  </Button>
                )}
              </div>
            }
          />

          {actionError && <FormError>{actionError}</FormError>}

          <div className="grid gap-4 sm:grid-cols-3">
            {(
              [
                ['Bid (per click)', campaign.bidMicros, <IconTag />],
                ['Daily budget', campaign.dailyBudgetMicros, <IconCalendarDays />],
                ['Total budget', campaign.totalBudgetMicros, <IconWallet />],
              ] as const
            ).map(([label, micros, icon]) => (
              <StatTile
                key={label}
                label={label}
                value={micros / 1_000_000}
                precision={2}
                format={rupees}
                icon={icon}
                to={`/campaigns/${campaign.id}/edit`}
                hint="Click to change"
              />
            ))}
          </div>

          <PipelineFlow
            chip={campaign.status === 'ACTIVE' ? 'Serving' : campaign.status.charAt(0) + campaign.status.slice(1).toLowerCase()}
            featured={0}
            items={[
              {
                title: 'Budget used',
                stat: `${Math.min(100, Math.round((campaign.spendMicros / campaign.totalBudgetMicros) * 100))}%`,
                description: `${rupees(campaign.spendMicros / 1_000_000)} of ${rupees(campaign.totalBudgetMicros / 1_000_000)} spent. Open to raise the budget or bid.`,
                icon: <Wallet />,
                accent: '#fbbf24',
                to: `/campaigns/${campaign.id}/edit`,
              },
              {
                title: 'Creatives',
                stat: creatives.data ? `${creatives.data.length}` : undefined,
                description: 'The ads that rotate in this campaign. Jump to add, edit or remove one.',
                icon: <Images />,
                accent: '#38bdf8',
                onClick: () => scrollToId('creatives'),
              },
              {
                title: 'Reports',
                description: 'Daily spend, CTR and per-creative performance for the last 30 days.',
                icon: <BarChart3 />,
                accent: '#34d399',
                onClick: () => scrollToId('reports'),
              },
            ]}
          />

          <CreativesSection campaignId={campaign.id} />
          <ReportsSection campaignId={campaign.id} />
        </div>
      )}
    </QueryState>
  )
}
