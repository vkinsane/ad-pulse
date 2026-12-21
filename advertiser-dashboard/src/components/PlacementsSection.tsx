import { useQuery } from '@tanstack/react-query'
import { placements } from '../api/reports'
import type { PlacementMetric, SlotFill } from '../api/types'
import { toDateParam, daysAgo } from '../lib/dates'
import { count } from '../lib/metrics'
import { formatMicros } from '../lib/money'
import { fillRate, placementLabel, placementRows } from '../lib/placements'
import { DataTable, Td, Th } from './DataTable'
import { Section } from './Page'
import { QueryState } from './QueryState'

/** Which ad slots deliver and convert, for the whole account or one campaign. */
export function PlacementsSection({ days, campaignId }: { days: number; campaignId?: number }) {
  const from = toDateParam(daysAgo(days - 1))
  const to = toDateParam(new Date())
  const { data, isLoading, error } = useQuery({
    queryKey: ['placements', campaignId ?? 'all', from, to],
    queryFn: () => placements(from, to, campaignId),
  })

  return (
    <Section
      id="placements"
      title="By placement"
      description={`Where your ads ran in the last ${days} days, and which slots get clicked.`}
    >
      <QueryState isLoading={isLoading} error={error} isEmpty={data?.length === 0} emptyMessage="No impressions in this range yet.">
        <PlacementTable metrics={data ?? []} />
      </QueryState>
    </Section>
  )
}

/** The per-slot table on its own, for pages that already have the data (the marketplace report). */
export function PlacementTable({ metrics, fill }: { metrics: PlacementMetric[]; fill?: SlotFill[] }) {
  const rows = placementRows(metrics)
  const fillBySlot = new Map(fill?.map((f) => [f.slotId, f]))
  return (
    <DataTable>
      <thead>
        <tr>
          <Th>Placement</Th>
          <Th>Share of impressions</Th>
          <Th numeric>Imps</Th>
          <Th numeric>Clicks</Th>
          <Th numeric>CTR</Th>
          <Th numeric>Spend</Th>
          {fill && <Th numeric>Fill rate</Th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const { name, detail } = placementLabel(row)
          return (
            <tr key={row.slotId ?? 'unattributed'} className="border-b last:border-0">
              <Td>
                <span className="flex flex-col">
                  <span className="flex items-center gap-2 font-medium whitespace-nowrap">
                    {name}
                    {row.best && (
                      <span className="rounded-full border border-emerald-500/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-emerald-400">
                        Best CTR
                      </span>
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground">{detail}</span>
                </span>
              </Td>
              <Td className="min-w-32">
                {row.slotId != null && (
                  <span className="flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                      <span className="block h-full rounded-full bg-sky-400" style={{ width: `${row.share}%` }} />
                    </span>
                    <span className="w-12 text-right text-xs tabular-nums text-muted-foreground">{row.share}%</span>
                  </span>
                )}
              </Td>
              <Td numeric>{count(row.impressions)}</Td>
              <Td numeric>{count(row.clicks)}</Td>
              <Td numeric>{row.slotId == null ? '–' : `${row.ctrPercent}%`}</Td>
              <Td numeric>{formatMicros(row.spendMicros)}</Td>
              {fill && <FillCell fill={row.slotId == null ? undefined : fillBySlot.get(row.slotId)} />}
            </tr>
          )
        })}
      </tbody>
    </DataTable>
  )
}

function FillCell({ fill }: { fill?: SlotFill }) {
  const rate = fill ? fillRate(fill.requests, fill.filled) : null
  return (
    <Td numeric>
      {rate == null ? (
        <span className="text-muted-foreground">–</span>
      ) : (
        <span title={`${count(fill!.filled)} of ${count(fill!.requests)} requests filled`} className={rate < 50 ? 'text-amber-400' : undefined}>
          {rate}%
        </span>
      )}
    </Td>
  )
}
