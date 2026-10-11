import { useQuery } from '@tanstack/react-query'
import { creativeMetrics, dailySeries } from '../api/reports'
import { QueryState } from './QueryState'
import { SpendChart } from './SpendChart'
import { formatMicros } from '../lib/money'

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function ReportsSection({ campaignId }: { campaignId: number }) {
  // +1 day of slack on "to" guards against the viewer's clock being a little
  // behind the server's -- harmless for an inclusive "last 30 days" range.
  const to = isoDate(new Date(Date.now() + 24 * 60 * 60 * 1000))
  const from = isoDate(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000))

  const { data: daily, isLoading: dailyLoading, error: dailyError } = useQuery({
    queryKey: ['dailySeries', campaignId, from, to],
    queryFn: () => dailySeries(campaignId, from, to),
  })

  const { data: byCreative, isLoading: creativeLoading, error: creativeError } = useQuery({
    queryKey: ['creativeMetrics', campaignId],
    queryFn: () => creativeMetrics(campaignId),
  })

  return (
    <div className="section">
      <div className="section-header">
        <h2>Reports (last 30 days)</h2>
      </div>
      <QueryState isLoading={dailyLoading} error={dailyError} isEmpty={daily?.length === 0} emptyMessage="No activity yet in this range.">
        <div className="card">
          <SpendChart data={daily ?? []} />
        </div>
      </QueryState>

      <h3 style={{ marginTop: 28, marginBottom: 12 }}>CTR by creative</h3>
      <QueryState isLoading={creativeLoading} error={creativeError} isEmpty={byCreative?.length === 0} emptyMessage="No creative activity yet.">
        <div className="table-card">
          <table>
            <thead>
              <tr>
                <th>Creative</th>
                <th className="numeric">Impressions</th>
                <th className="numeric">Clicks</th>
                <th className="numeric">Spend</th>
                <th className="numeric">CTR</th>
              </tr>
            </thead>
            <tbody>
              {byCreative?.map((c) => (
                <tr key={c.creativeId}>
                  <td>{c.headline}</td>
                  <td className="numeric">{c.impressions}</td>
                  <td className="numeric">{c.clicks}</td>
                  <td className="numeric">{formatMicros(c.spendMicros)}</td>
                  <td className="numeric">{c.ctrPercent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
    </div>
  )
}
