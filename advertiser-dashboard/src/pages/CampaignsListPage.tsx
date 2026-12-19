import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { activateCampaign, deleteCampaign, listCampaigns, pauseCampaign, resumeCampaign } from '../api/campaigns'
import { ApiError } from '../api/client'
import type { CampaignResponse } from '../api/types'
import { PageHeader, Section } from '../components/Page'
import { QueryState } from '../components/QueryState'
import { DataTable, Td, Th } from '../components/DataTable'
import { StatusBadge } from '../components/StatusBadge'
import { formatMicros } from '../lib/money'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'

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
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="ghost" size="sm">
        <Link to={`/campaigns/${campaign.id}/edit`}>Edit</Link>
      </Button>
      {action && actionLabel && (
        <Button variant="outline" size="sm" onClick={() => mutation.mutate(action)} disabled={mutation.isPending}>
          {mutation.isPending ? `${actionLabel}…` : actionLabel}
        </Button>
      )}
      {campaign.status === 'DRAFT' && (
        <Button variant="destructive" size="sm" onClick={() => mutation.mutate('delete')} disabled={mutation.isPending}>
          Delete
        </Button>
      )}
      {actionError && <span className="text-xs text-destructive">{actionError}</span>}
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

      <QueryState isLoading={isLoading} error={error} isEmpty={data?.content.length === 0} emptyMessage="No campaigns yet.">
        <Section>
          <DataTable>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Status</Th>
                <Th numeric>Bid</Th>
                <Th numeric>Daily budget</Th>
                <Th numeric>Total budget</Th>
                <Th numeric>Spend till now</Th>
                <Th>Actions</Th>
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
                  <Td numeric>{formatMicros(campaign.totalBudgetMicros)}</Td>
                  <Td numeric className="font-semibold">{formatMicros(campaign.spendMicros)}</Td>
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
