/** Local-calendar YYYY-MM-DD (what the reports API's from/to params take). */
export function toDateParam(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function daysAgo(n: number): Date {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d
}

/** "2026-10-22" -> "22 Oct" */
export function shortDay(isoDay: string): string {
  return new Date(`${isoDay}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}
