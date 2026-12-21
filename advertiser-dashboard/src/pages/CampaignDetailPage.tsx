import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { BarChart3, Images, Users } from 'lucide-react'
import { listCreatives } from '../api/creatives'
import { PipelineFlow } from '../components/PipelineFlow'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { activateCampaign, deleteCampaign, getCampaign, pauseCampaign, resumeCampaign } from '../api/campaigns'
import { ApiError } from '../api/client'
import type { Targeting } from '../api/types'
import { PageHeader } from '../components/Page'
import { FormError, QueryState } from '../components/QueryState'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '../components/StatusBadge'
import { formatRupees as rupees } from '../lib/money'
import { CreativesSection } from '../components/CreativesSection'
import { ReportsSection } from '../components/ReportsSection'
import { PlacementsSection } from '../components/PlacementsSection'
import { ArtBudget } from '../components/LoopArt'
import { ConfirmButton } from '../components/ConfirmButton'

function audienceStat(targeting: Targeting): string {
  const cities = targeting.cities?.length ?? 0
  if (!cities && !targeting.devices?.length && !targeting.hours?.length) return 'Everyone'
  return cities ? `${cities} cit${cities === 1 ? 'y' : 'ies'}` : 'Targeted'
}

function audienceDescription(targeting: Targeting): string {
  const parts = [
    targeting.cities?.length ? targeting.cities.join(', ') : 'all cities',
    targeting.devices?.length ? targeting.devices.join(' and ') : 'every device',
    targeting.hours?.length ? `${targeting.hours.length} hours a day` : 'all day',
  ]
  return `Shown in ${parts[0]}, on ${parts[1]}, ${parts[2]}. Open to change who sees it.`
}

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
  const noCreatives = creatives.data?.length === 0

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

  const spentPercent = campaign ? Math.min(100, Math.round((campaign.spendMicros / campaign.totalBudgetMicros) * 100)) : 0

  return (
    <QueryState isLoading={isLoading} error={error}>
      {campaign && (
        <div className="space-y-6">
          <PageHeader
            art={<ArtBudget />}
            documentTitle={campaign.name}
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
                  <ConfirmButton onConfirm={() => remove.mutate()} loading={remove.isPending} loadingText="Deleting…">
                    Delete
                  </ConfirmButton>
                )}
                {campaign.status === 'DRAFT' && (
                  // With no creatives an active campaign has nothing to serve, so activating would
                  // just look broken. The visible hint below the header says what's missing.
                  <Button
                    onClick={() => activate.mutate()}
                    loading={activate.isPending}
                    loadingText="Activating…"
                    disabled={noCreatives}
                  >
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
          {campaign.status === 'DRAFT' && noCreatives && (
            <p className="text-sm text-muted-foreground">
              Add a creative below before activating: with no ads, there's nothing to serve.
            </p>
          )}

          {/* One budget strip instead of three tiles: the numbers plus how much of the total is gone. Click to change. */}
          <Link
            to={`/campaigns/${campaign.id}/edit`}
            title="Click to change bid or budgets"
            className="block rounded-xl border bg-card p-5 transition-colors hover:border-foreground/30"
          >
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {(
                [
                  ['Bid per click', campaign.bidMicros],
                  ['Daily budget', campaign.dailyBudgetMicros],
                  ['Total budget', campaign.totalBudgetMicros],
                  ['Spent', campaign.spendMicros],
                ] as const
              ).map(([label, micros]) => (
                <div key={label}>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</dt>
                  <dd className="font-heading text-xl font-bold tabular-nums">{rupees(micros / 1_000_000)}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
              <div className="h-full rounded-full bg-amber-400" style={{ width: `${spentPercent}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{spentPercent}% of the total budget spent</p>
          </Link>

          <PipelineFlow
            chip={campaign.status === 'ACTIVE' ? 'Serving' : campaign.status.charAt(0) + campaign.status.slice(1).toLowerCase()}
            featured={0}
            items={[
              {
                title: 'Audience',
                stat: audienceStat(campaign.targeting),
                description: audienceDescription(campaign.targeting),
                icon: <Users />,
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
          <PlacementsSection days={30} campaignId={campaign.id} />
        </div>
      )}
    </QueryState>
  )
}
