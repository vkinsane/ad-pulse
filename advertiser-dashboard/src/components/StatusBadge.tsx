import { cn } from '@/lib/utils'

// Solid, high-contrast colour per status so state reads at a glance on the dark theme.
const TONE: Record<string, string> = {
  ACTIVE: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-400',
  PAUSED: 'border-amber-400/40 bg-amber-400/10 text-amber-400',
  DRAFT: 'border-border bg-secondary text-muted-foreground',
  EXHAUSTED: 'border-red-400/40 bg-red-400/10 text-red-400',
  ENDED: 'border-border bg-secondary text-muted-foreground',
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wider',
        TONE[status] ?? TONE.DRAFT,
      )}
    >
      {status === 'ACTIVE' && <span className="size-1.5 animate-pulse rounded-full bg-current" aria-hidden="true" />}
      {status}
    </span>
  )
}
