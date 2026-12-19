import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { HaloCard } from '@/components/ui/halo-card'
import { RollingNumber } from '@/components/ui/rolling-number'
import { cn } from '@/lib/utils'

/**
 * One KPI: label, an animated number, and an optional icon. Pass `to` (route)
 * or `onClick` to make the whole tile clickable; `hint` says what a click does
 * and `active` marks a toggled-on tile.
 */
export function StatTile({
  label,
  value,
  format,
  precision,
  icon,
  to,
  onClick,
  hint,
  active,
}: {
  label: string
  value: number
  format?: (value: number) => string
  precision?: number
  icon?: ReactNode
  to?: string
  onClick?: () => void
  hint?: string
  active?: boolean
}) {
  const card = (
    <HaloCard
      padding="sm"
      aria-label={label}
      className={cn('h-full transition-colors', (to || onClick) && 'group-hover:border-foreground/30', active && 'border-foreground/60')}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className="font-heading text-3xl font-bold tabular-nums tracking-tight">
            <RollingNumber value={value} format={format} precision={precision} />
          </p>
          {hint && <p className="text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{hint}</p>}
        </div>
        {icon && <span className={cn('text-muted-foreground transition-colors [&_svg]:size-5', active && 'text-foreground')}>{icon}</span>}
      </div>
    </HaloCard>
  )
  const interactive = 'group block rounded-xl text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
  if (to) {
    return (
      <Link to={to} className={interactive} title={hint} aria-label={hint ? `${label}: ${hint}` : label}>
        {card}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={active} className={cn(interactive, 'w-full')} title={hint} aria-label={hint ? `${label}: ${hint}` : label}>
        {card}
      </button>
    )
  }
  return card
}
