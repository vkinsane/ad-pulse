import { Area, CartesianGrid, Legend, Line, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { DailyMetric } from '../api/types'

export function SpendChart({ data }: { data: DailyMetric[] }) {
  const chartData = data.map((d) => ({
    day: d.day,
    spendRupees: d.spendMicros / 1_000_000,
    ctrPercent: d.ctrPercent,
  }))

  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart data={chartData}>
        <defs>
          <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--money)" stopOpacity={0.12} />
            <stop offset="100%" stopColor="var(--money)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="ctrFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.12} />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="day" stroke="var(--text-faint)" fontSize={12} tickLine={false} axisLine={{ stroke: 'var(--border)' }} />
        <YAxis
          yAxisId="spend"
          stroke="var(--text-faint)"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          label={{ value: '₹', position: 'insideLeft', fill: 'var(--text-faint)' }}
        />
        <YAxis
          yAxisId="ctr"
          orientation="right"
          stroke="var(--text-faint)"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          label={{ value: 'CTR %', position: 'insideRight', fill: 'var(--text-faint)' }}
        />
        <Tooltip
          contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13, boxShadow: 'var(--shadow-pop)' }}
          labelStyle={{ color: 'var(--text)', fontWeight: 600 }}
        />
        <Legend wrapperStyle={{ fontSize: 13 }} />
        <Area yAxisId="spend" type="monotone" dataKey="spendRupees" fill="url(#spendFill)" stroke="none" legendType="none" />
        <Area yAxisId="ctr" type="monotone" dataKey="ctrPercent" fill="url(#ctrFill)" stroke="none" legendType="none" />
        <Line yAxisId="spend" type="monotone" dataKey="spendRupees" name="Spend (₹)" stroke="var(--money)" strokeWidth={2.5} dot={false} />
        <Line yAxisId="ctr" type="monotone" dataKey="ctrPercent" name="CTR %" stroke="var(--accent)" strokeWidth={2.5} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
