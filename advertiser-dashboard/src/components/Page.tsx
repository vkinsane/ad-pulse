import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import {
  HaloCard,
  HaloCardAction,
  HaloCardContent,
  HaloCardDescription,
  HaloCardHeader,
  HaloCardTitle,
} from '@/components/ui/halo-card'

/** Eyebrow + title + description, with an optional action on the right. */
export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-1">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{eyebrow}</p>}
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {description && <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  )
}

/** A titled HaloCard: the building block for every dashboard section. */
export function Section({
  title,
  description,
  action,
  children,
  className,
  id,
}: {
  id?: string
  title?: ReactNode
  description?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <HaloCard interactive={false} id={id} className={cn('scroll-mt-24', className)} aria-label={typeof title === 'string' ? title : 'Section'}>
      {(title || action) && (
        <HaloCardHeader className="mb-4">
          {title && <HaloCardTitle className="text-base font-bold">{title}</HaloCardTitle>}
          {description && <HaloCardDescription>{description}</HaloCardDescription>}
          {action && <HaloCardAction>{action}</HaloCardAction>}
        </HaloCardHeader>
      )}
      <HaloCardContent>{children}</HaloCardContent>
    </HaloCard>
  )
}
