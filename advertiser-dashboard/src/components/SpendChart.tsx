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
            <stop offset="0%" stopColor="#eab23e" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#eab23e" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="ctrFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7c6cf0" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#7c6cf0" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#242a36" />
        <XAxis dataKey="day" stroke="#596072" fontSize={12} tickLine={false} axisLine={{ stroke: '#242a36' }} />
        <YAxis
          yAxisId="spend"
          stroke="#596072"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          label={{ value: '₹', position: 'insideLeft', fill: '#596072' }}
        />
        <YAxis
          yAxisId="ctr"
          orientation="right"
          stroke="#596072"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          label={{ value: 'CTR %', position: 'insideRight', fill: '#596072' }}
        />
        <Tooltip
          contentStyle={{ background: '#171b24', border: '1px solid #242a36', borderRadius: 10, fontSize: 13 }}
          labelStyle={{ color: '#edf0f6', fontWeight: 600 }}
        />
        <Legend wrapperStyle={{ fontSize: 13 }} />
        <Area yAxisId="spend" type="monotone" dataKey="spendRupees" fill="url(#spendFill)" stroke="none" legendType="none" />
        <Area yAxisId="ctr" type="monotone" dataKey="ctrPercent" fill="url(#ctrFill)" stroke="none" legendType="none" />
        <Line yAxisId="spend" type="monotone" dataKey="spendRupees" name="Spend (₹)" stroke="#eab23e" strokeWidth={2.5} dot={false} />
        <Line yAxisId="ctr" type="monotone" dataKey="ctrPercent" name="CTR %" stroke="#7c6cf0" strokeWidth={2.5} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
