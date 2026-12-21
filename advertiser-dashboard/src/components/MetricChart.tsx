import type { ApexOptions } from 'apexcharts'
import Chart from 'react-apexcharts'

const AXIS = '#a3a3a3'
const GRID = '#2a2a2a'

/**
 * One measure over time, on its own real axis. An earlier version drew four
 * measures with different units on hidden scales: the lines only showed
 * shapes, and you had to hover to read any number.
 */
export function MetricChart({
  labels,
  data,
  name,
  color,
  format,
  axisFormat = format,
  partialLast = false,
  height = 300,
}: {
  labels: string[]
  /** null = no value that day; drawn as a gap. */
  data: (number | null)[]
  name: string
  /** Hex (ApexCharts can't resolve CSS variables). */
  color: string
  format: (value: number) => string
  /** Shorter labels for the y-axis; defaults to `format`. */
  axisFormat?: (value: number) => string
  /** The last point is a day still in progress: draw it dashed so the dip doesn't read as a crash. */
  partialLast?: boolean
  height?: number
}) {
  const options: ApexOptions = {
    chart: { type: 'area', fontFamily: 'inherit', toolbar: { show: false }, zoom: { enabled: false }, background: 'transparent' },
    colors: [color],
    stroke: { width: 2.5, curve: 'smooth' },
    fill: { type: 'gradient', gradient: { shadeIntensity: 0, opacityFrom: 0.25, opacityTo: 0, stops: [0, 100] } },
    forecastDataPoints: partialLast ? { count: 1, dashArray: 5, strokeWidth: 2.5 } : undefined,
    dataLabels: { enabled: false },
    // A point with gaps on both sides draws no line, so it would be invisible without its own marker.
    markers: {
      size: 0,
      hover: { size: 4 },
      discrete: data.flatMap((v, i) =>
        v != null && data[i - 1] == null && data[i + 1] == null
          ? [{ seriesIndex: 0, dataPointIndex: i, fillColor: color, strokeColor: color, size: 4 }]
          : [],
      ),
    },
    grid: { borderColor: GRID, xaxis: { lines: { show: false } } },
    xaxis: {
      categories: labels,
      tickAmount: Math.min(labels.length - 1, 8),
      labels: { rotate: 0, hideOverlappingLabels: true, style: { colors: AXIS, fontSize: '11px' } },
      axisBorder: { show: false },
      axisTicks: { show: false },
      tooltip: { enabled: false },
    },
    yaxis: { min: 0, forceNiceScale: true, labels: { formatter: axisFormat, style: { colors: AXIS, fontSize: '11px' } } },
    legend: { show: false },
    theme: { mode: 'dark' },
    // Phones fit about four date labels before they collide.
    responsive: [{ breakpoint: 640, options: { xaxis: { tickAmount: 4 } } }],
    tooltip: { theme: 'dark', y: { formatter: format } },
  }

  return (
    <div className="-mx-2">
      <Chart type="area" height={height} options={options} series={[{ name, data }]} />
    </div>
  )
}
