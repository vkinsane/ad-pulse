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
            <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.12} />
            <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="ctrFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-chart-2)" stopOpacity={0.12} />
            <stop offset="100%" stopColor="var(--color-chart-2)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="day" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={{ stroke: 'var(--border)' }} />
        <YAxis
          yAxisId="spend"
          stroke="var(--muted-foreground)"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          label={{ value: '₹', position: 'insideLeft', fill: 'var(--muted-foreground)' }}
        />
        <YAxis
          yAxisId="ctr"
          orientation="right"
          stroke="var(--muted-foreground)"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          label={{ value: 'CTR %', position: 'insideRight', fill: 'var(--muted-foreground)' }}
        />
        <Tooltip
          contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }}
          labelStyle={{ color: 'var(--foreground)', fontWeight: 600 }}
        />
        <Legend wrapperStyle={{ fontSize: 13 }} />
        <Area yAxisId="spend" type="monotone" dataKey="spendRupees" fill="url(#spendFill)" stroke="none" legendType="none" />
        <Area yAxisId="ctr" type="monotone" dataKey="ctrPercent" fill="url(#ctrFill)" stroke="none" legendType="none" />
        <Line yAxisId="spend" type="monotone" dataKey="spendRupees" name="Spend (₹)" stroke="var(--color-chart-1)" strokeWidth={2.5} dot={false} />
        <Line yAxisId="ctr" type="monotone" dataKey="ctrPercent" name="CTR %" stroke="var(--color-chart-2)" strokeWidth={2.5} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
