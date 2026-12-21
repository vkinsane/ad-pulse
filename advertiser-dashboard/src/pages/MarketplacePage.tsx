import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { marketplaceReport } from '../api/reports'
import { useAuth } from '../auth/AuthContext'
import { Avatar } from '../components/AdvertiserSwitcher'
import { DataTable, Td, Th } from '../components/DataTable'
import { IconCoin, IconCursorClick, IconEye, IconTrendUp } from '../components/icons'
import { ArtAnalytics } from '../components/LoopArt'
import { PageHeader, Section } from '../components/Page'
import { PlacementTable } from '../components/PlacementsSection'
import { QueryState } from '../components/QueryState'
import { StatTile } from '../components/StatTile'
import { Button } from '@/components/ui/button'
import { daysAgo, shortDay, toDateParam } from '../lib/dates'
import { count } from '../lib/metrics'
import { formatMicros, formatRupees } from '../lib/money'
import { dailyFillSeries, fillRate, withUnfilledSlots } from '../lib/placements'
import { MetricChart } from '../components/MetricChart'

const RANGE_DAYS = 14
const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

/**
 * The marketplace's own view: every advertiser that ran on its slots, whichever one the admin is
 * acting as. Spend here is the marketplace's revenue. Fill rate isn't shown: /serve doesn't
 * record the requests it leaves empty, so there's no denominator to divide by yet.
 */
export function MarketplacePage() {
  const { session, advertiser, switchAdvertiser } = useAuth()
  const navigate = useNavigate()
  const from = toDateParam(daysAgo(RANGE_DAYS - 1))
  const to = toDateParam(new Date())
  const { data, isLoading, error } = useQuery({
    queryKey: ['marketplace-report', from, to],
    queryFn: () => marketplaceReport(from, to),
  })

  const totals = data && {
    impressions: data.slots.reduce((sum, s) => sum + s.impressions, 0),
    clicks: data.slots.reduce((sum, s) => sum + s.clicks, 0),
    revenueMicros: data.slots.reduce((sum, s) => sum + s.spendMicros, 0),
  }
  const ctr = totals && totals.impressions > 0 ? Math.round((totals.clicks / totals.impressions) * 10000) / 100 : 0
  const requests = data?.fill.reduce((sum, f) => sum + f.requests, 0) ?? 0
  const trend = data ? dailyFillSeries(data.fillDaily) : null
  const overallFill = fillRate(requests, data?.fill.reduce((sum, f) => sum + f.filled, 0) ?? 0)
  const topRevenue = Math.max(1, ...(data?.advertisers.map((a) => a.spendMicros) ?? []))

  function actAs(id: number) {
    switchAdvertiser(id)
    navigate('/dashboard')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        art={<ArtAnalytics />}
        eyebrow="Marketplace"
        title={session?.marketplace?.name ?? 'Marketplace'}
        description={`Every advertiser on your slots over the last ${RANGE_DAYS} days. Advertiser spend here is your revenue.`}
      />

      <QueryState isLoading={isLoading} error={error}>
        {data && totals && (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatTile label="Revenue" value={totals.revenueMicros / 1_000_000} format={formatRupees} precision={2} icon={<IconCoin />} onClick={() => scrollToId('advertisers')} hint="Revenue by advertiser" />
              <StatTile label="Impressions" value={totals.impressions} format={count} icon={<IconEye />} onClick={() => scrollToId('slots')} hint="Impressions by slot" />
              <StatTile
                label="Fill rate"
                value={overallFill ?? 0}
                format={(v) => (overallFill == null ? '–' : `${v}%`)}
                precision={1}
                icon={<IconCursorClick />}
                onClick={() => scrollToId('fill-trend')}
                hint={overallFill == null ? 'No ad requests recorded yet' : `${count(requests)} ad requests; fill over time`}
              />
              <StatTile label="CTR" value={ctr} format={(v) => `${v}%`} precision={2} icon={<IconTrendUp />} onClick={() => scrollToId('slots')} hint="CTR by slot" />
            </div>

            <Section
              id="fill-trend"
              title="Fill rate over time"
              description="Share of ad requests that got an ad, per day. A drop means demand isn't keeping up: campaigns ran out of budget, paused, or don't target these slots. Today is still in progress (dashed)."
            >
              {trend?.hasData ? (
                <MetricChart
                  labels={trend.days.map(shortDay)}
                  data={trend.rates}
                  name="Fill rate"
                  color="#34d399"
                  format={(v) => `${v}%`}
                  partialLast
                  height={220}
                />
              ) : null}
              {trend?.hasData && trend.rates.filter((r) => r != null).length < 3 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Request counting started on {shortDay(trend.days[trend.rates.findIndex((r) => r != null)])}, so earlier days are
                  blank rather than 0%.
                </p>
              )}
              {!trend?.hasData && (
                <p className="text-sm text-muted-foreground">
                  No ad requests recorded in this range yet. Request counting started with this release, so older days stay empty.
                </p>
              )}
            </Section>

            <Section
              id="slots"
              title="By slot"
              description="How each placement on your site delivers, across all advertisers. Fill rate is the share of ad requests that got an ad; it counts from when request tracking started."
            >
              {data.slots.length === 0 && requests === 0 ? (
                <p className="text-sm text-muted-foreground">No ads have served on your slots in this range yet.</p>
              ) : (
                <PlacementTable metrics={withUnfilledSlots(data.slots, data.fill, session?.marketplace?.name ?? null)} fill={data.fill} />
              )}
            </Section>

            <Section
              id="advertisers"
              title="Revenue by advertiser"
              description="Your own advertisers and self-serve ones that won your slots. Act as one of yours to manage its campaigns."
            >
              {data.advertisers.length === 0 ? (
                <p className="text-sm text-muted-foreground">No advertiser has run on your slots in this range yet.</p>
              ) : (
                <DataTable>
                  <thead>
                    <tr>
                      <Th>Advertiser</Th>
                      <Th>Share of revenue</Th>
                      <Th numeric>Imps</Th>
                      <Th numeric>Clicks</Th>
                      <Th numeric>Revenue</Th>
                      <Th>
                        <span className="sr-only">Actions</span>
                      </Th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.advertisers.map((a) => {
                      const share = totals.revenueMicros === 0 ? 0 : Math.round((a.spendMicros / totals.revenueMicros) * 1000) / 10
                      return (
                        <tr key={a.advertiserId} className="border-b last:border-0">
                          <Td>
                            <span className="flex items-center gap-2.5 whitespace-nowrap">
                              <Avatar name={a.name} className="size-6 text-[10px]" />
                              <span className="font-medium">{a.name}</span>
                              {!a.ownAdvertiser && (
                                <span className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                                  Self-serve
                                </span>
                              )}
                            </span>
                          </Td>
                          <Td className="min-w-32">
                            <span className="flex items-center gap-2">
                              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                                <span className="block h-full rounded-full bg-amber-400" style={{ width: `${(a.spendMicros / topRevenue) * 100}%` }} />
                              </span>
                              <span className="w-12 text-right text-xs tabular-nums text-muted-foreground">{share}%</span>
                            </span>
                          </Td>
                          <Td numeric>{count(a.impressions)}</Td>
                          <Td numeric>{count(a.clicks)}</Td>
                          <Td numeric>{formatMicros(a.spendMicros)}</Td>
                          <Td>
                            {a.ownAdvertiser && a.advertiserId !== advertiser?.id && (
                              <Button variant="outline" size="sm" onClick={() => actAs(a.advertiserId)}>
                                Act as
                              </Button>
                            )}
                          </Td>
                        </tr>
                      )
                    })}
                  </tbody>
                </DataTable>
              )}
            </Section>
          </>
        )}
      </QueryState>
    </div>
  )
}
