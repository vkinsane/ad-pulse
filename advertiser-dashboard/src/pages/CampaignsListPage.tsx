import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { activateCampaign, listCampaigns, pauseCampaign, resumeCampaign } from '../api/campaigns'
import { ApiError } from '../api/client'
import type { CampaignResponse } from '../api/types'
import { PageHeader, Section } from '../components/Page'
import { QueryState } from '../components/QueryState'
import { DataTable, Td, Th } from '../components/DataTable'
import { StatusBadge } from '../components/StatusBadge'
import { formatMicros } from '../lib/money'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'
import { ArtMegaphone } from '../components/LoopArt'

// Rows carry only the status toggle; edit and delete live on the campaign page the row opens.
type CampaignAction = 'activate' | 'pause' | 'resume'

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
    <div className="flex flex-wrap items-center gap-2">
      {action && actionLabel && (
        <Button variant="outline" size="sm" onClick={() => mutation.mutate(action)} loading={mutation.isPending} loadingText={`${actionLabel}…`}>
          {actionLabel}
        </Button>
      )}
      {actionError && <span className="text-xs text-destructive">{actionError}</span>}
    </div>
  )
}

/** Spend against the total budget in one cell: the amounts plus a bar, instead of two columns to compare by eye. */
function BudgetUsed({ spent, total }: { spent: number; total: number }) {
  const percent = total > 0 ? Math.min(100, Math.round((spent / total) * 100)) : 0
  return (
    <div className="min-w-40 space-y-1.5">
      <div className="flex justify-between gap-3 text-xs tabular-nums">
        <span className="font-semibold">{formatMicros(spent)}</span>
        <span className="text-muted-foreground">of {formatMicros(total)}</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-secondary" role="meter" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Budget used">
        <div className="h-full rounded-full bg-amber-400" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

export function CampaignsListPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(0)
  const { data, isLoading, error } = useQuery({
    queryKey: ['campaigns', page],
    queryFn: () => listCampaigns(page),
  })

  return (
    <div>
      <PageHeader
        art={<ArtMegaphone />}
        eyebrow="Manage"
        title="Campaigns"
        description="Manage delivery, budgets, and lifetime spend in one place."
        action={
          <Button size="lg" onClick={() => navigate('/campaigns/new')}>
            <Plus aria-hidden="true" />
            New campaign
          </Button>
        }
      />

      <QueryState isLoading={isLoading} error={error} isEmpty={data?.content.length === 0}
        emptyMessage="No campaigns yet. Create one to start serving ads."
        emptyArt={<ArtMegaphone className="size-24" />}
        emptyAction={
          <Button onClick={() => navigate('/campaigns/new')}>
            <Plus aria-hidden="true" />
            Create campaign
          </Button>
        }>
        {/* Phones: one card per campaign, so spend and the status action are visible without sideways scrolling. */}
        <ul className="space-y-3 md:hidden">
          {data?.content.map((campaign) => (
            <li key={campaign.id} className="space-y-3 rounded-xl border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <Link className="font-medium leading-snug hover:underline" to={`/campaigns/${campaign.id}`}>
                  {campaign.name}
                </Link>
                <StatusBadge status={campaign.status} />
              </div>
              <BudgetUsed spent={campaign.spendMicros} total={campaign.totalBudgetMicros} />
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatMicros(campaign.bidMicros)} per click · {formatMicros(campaign.dailyBudgetMicros)} a day
                </span>
                <CampaignRowActions campaign={campaign} />
              </div>
            </li>
          ))}
        </ul>

        <Section className="hidden md:block">
          <DataTable>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Status</Th>
                <Th numeric>Bid</Th>
                <Th numeric>Daily budget</Th>
                <Th>Spent of total</Th>
                <Th>
                  <span className="sr-only">Status action</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {data?.content.map((campaign) => (
                // Whole row opens the campaign; the name stays a real link for keyboard and middle-click.
                <tr
                  key={campaign.id}
                  className="cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/40"
                  onClick={() => navigate(`/campaigns/${campaign.id}`)}
                >
                  <Td>
                    <Link className="font-medium hover:underline" to={`/campaigns/${campaign.id}`}>{campaign.name}</Link>
                  </Td>
                  <Td>
                    <StatusBadge status={campaign.status} />
                  </Td>
                  <Td numeric>{formatMicros(campaign.bidMicros)}</Td>
                  <Td numeric>{formatMicros(campaign.dailyBudgetMicros)}</Td>
                  <Td>
                    <BudgetUsed spent={campaign.spendMicros} total={campaign.totalBudgetMicros} />
                  </Td>
                  <Td onClick={(event) => event.stopPropagation()} className="cursor-default">
                    <CampaignRowActions campaign={campaign} />
                  </Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </Section>

        {data && data.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between">
            <Button variant="outline" size="sm" disabled={data.first} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {data.number + 1} of {data.totalPages}
            </span>
            <Button variant="outline" size="sm" disabled={data.last} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        )}
      </QueryState>
    </div>
  )
}
