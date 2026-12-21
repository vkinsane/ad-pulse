import { useEffect, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { HaloCard, HaloCardAction, HaloCardContent, HaloCardDescription, HaloCardHeader, HaloCardTitle } from '@/components/ui/halo-card'

/** Eyebrow + title + description, an optional looping illustration on the left, and an optional action on the right. */
export function PageHeader({
  eyebrow,
  title,
  description,
  action,
  art,
  documentTitle,
}: {
  /** Browser tab title; defaults to the title when it's plain text. */
  documentTitle?: string
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  art?: ReactNode
}) {
  const tabTitle = documentTitle ?? (typeof title === 'string' ? title : undefined)
  useEffect(() => {
    if (tabTitle) document.title = `${tabTitle} · AdPulse`
  }, [tabTitle])

  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="flex items-center gap-5">
        {art && <span className="hidden sm:block">{art}</span>}
        <div className="space-y-1">
          {eyebrow && <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{eyebrow}</p>}
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {description && <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>}
        </div>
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
    <HaloCard
      interactive={false}
      id={id}
      className={cn('scroll-mt-24', className)}
      aria-label={typeof title === 'string' ? title : 'Section'}
    >
      {(title || action) && (
        // On phones the action drops below the title instead of squeezing it into a narrow column.
        <HaloCardHeader className="mb-4 max-sm:grid-cols-1!">
          {title && <HaloCardTitle className="text-base font-bold">{title}</HaloCardTitle>}
          {description && <HaloCardDescription>{description}</HaloCardDescription>}
          {action && (
            <HaloCardAction className="max-sm:col-start-1 max-sm:row-span-1 max-sm:row-start-3 max-sm:mt-2 max-sm:justify-self-start">
              {action}
            </HaloCardAction>
          )}
        </HaloCardHeader>
      )}
      <HaloCardContent>{children}</HaloCardContent>
    </HaloCard>
  )
}
