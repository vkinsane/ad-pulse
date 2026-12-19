import type { ApexOptions } from 'apexcharts'
import Chart from 'react-apexcharts'

export interface MetricSeries {
  name: string
  /** One value per x label. */
  data: number[]
  /** Hex color (ApexCharts can't resolve CSS variables). */
  color: string
  format: (value: number) => string
}

const FONT = 'inherit'
const AXIS = '#a3a3a3'
const GRID = '#2a2a2a'

/** Hex series palette for the dashboard (ApexCharts can't resolve CSS variables). */
export const CHART_COLORS = ['#818cf8', '#38bdf8', '#fbbf24', '#34d399', '#f472b6'] as const

/**
 * One chart, every measure. The measures have different units, so each
 * series gets its own (hidden) y-scale and the hover tooltip is where the
 * actual values are read -- the plot shows the shape of each trend.
 */
export function MultiMetricChart({
  labels,
  series,
  height = 320,
  focus,
}: {
  labels: string[]
  series: MetricSeries[]
  height?: number
  /** Name of a series to highlight; the others fade back. */
  focus?: string | null
}) {
  const dimmed = (s: MetricSeries) => focus != null && s.name !== focus
  const options: ApexOptions = {
    chart: {
      type: 'line',
      fontFamily: FONT,
      toolbar: { show: false },
      zoom: { enabled: false },
      animations: { enabled: false },
      background: 'transparent',
    },
    // 8-digit hex: the trailing alpha fades the series that aren't in focus.
    colors: series.map((s) => (dimmed(s) ? `${s.color}33` : s.color)),
    stroke: { width: series.map((s) => (dimmed(s) ? 1.5 : focus ? 3.5 : 2.5)), curve: 'smooth' },
    markers: { size: 0, hover: { size: 4 } },
    grid: { borderColor: GRID, strokeDashArray: 0, xaxis: { lines: { show: false } } },
    xaxis: {
      categories: labels,
      tickAmount: Math.min(labels.length - 1, 8),
      labels: { rotate: 0, style: { colors: AXIS, fontSize: '11px' } },
      axisBorder: { show: false },
      axisTicks: { show: false },
      crosshairs: { stroke: { color: GRID, dashArray: 0 } },
      tooltip: { enabled: false },
    },
    // Only the first series gets a visible axis; the rest scale independently.
    yaxis: series.map((s, i) => ({
      show: i === 0,
      min: 0,
      forceNiceScale: true,
      labels: { formatter: (v: number) => s.format(v), style: { colors: AXIS, fontSize: '11px' } },
    })),
    legend: { position: 'top', horizontalAlign: 'left', fontSize: '13px', labels: { colors: AXIS }, markers: { size: 6, shape: 'square' as const } },
    theme: { mode: 'dark' },
    tooltip: {
      theme: 'dark',
      shared: true,
      intersect: false,
      style: { fontSize: '12.5px' },
      y: series.map((s) => ({ formatter: (v: number) => s.format(v) })),
    },
  }

  return (
    <div className="-mx-2">
      <Chart
        type="line"
        height={height}
        options={options}
        series={series.map((s) => ({ name: s.name, data: s.data }))}
      />
    </div>
  )
}
