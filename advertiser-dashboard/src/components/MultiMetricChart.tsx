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

const FONT = "'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"

/**
 * One chart, every measure. The measures have different units, so each
 * series gets its own (hidden) y-scale and the hover tooltip is where the
 * actual values are read -- the plot shows the shape of each trend.
 */
export function MultiMetricChart({ labels, series, height = 320 }: { labels: string[]; series: MetricSeries[]; height?: number }) {
  const options: ApexOptions = {
    chart: {
      type: 'line',
      fontFamily: FONT,
      toolbar: { show: false },
      zoom: { enabled: false },
      animations: { enabled: false },
      background: 'transparent',
    },
    colors: series.map((s) => s.color),
    stroke: { width: 2, curve: 'smooth' },
    markers: { size: 0, hover: { size: 4 } },
    grid: { borderColor: '#e4e8ef', strokeDashArray: 0, xaxis: { lines: { show: false } } },
    xaxis: {
      categories: labels,
      tickAmount: Math.min(labels.length - 1, 8),
      labels: { rotate: 0, style: { colors: '#68748a', fontSize: '11px' } },
      axisBorder: { show: false },
      axisTicks: { show: false },
      crosshairs: { stroke: { color: '#ccd3df', dashArray: 0 } },
      tooltip: { enabled: false },
    },
    // Only the first series gets a visible axis; the rest scale independently.
    yaxis: series.map((s, i) => ({
      show: i === 0,
      min: 0,
      forceNiceScale: true,
      labels: { formatter: (v: number) => s.format(v), style: { colors: '#68748a', fontSize: '11px' } },
    })),
    legend: { position: 'top', horizontalAlign: 'left', fontSize: '13px', labels: { colors: '#596579' }, markers: { size: 6, shape: 'square' as const } },
    tooltip: {
      shared: true,
      intersect: false,
      style: { fontSize: '12.5px' },
      y: series.map((s) => ({ formatter: (v: number) => s.format(v) })),
    },
  }

  return (
    <div className="metric-chart">
      <Chart
        type="line"
        height={height}
        options={options}
        series={series.map((s) => ({ name: s.name, data: s.data }))}
      />
    </div>
  )
}
