import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/**
 * Plain, scrollable table styled with the shadcn tokens. The wrapper is
 * `relative` so absolutely positioned children (sr-only header labels) stay
 * inside the scroll box; otherwise they escape it and widen the whole page.
 */
export function DataTable({ className, ...props }: ComponentProps<'table'>) {
  return (
    <div className="relative -mx-2 overflow-x-auto">
      <table className={cn('w-full border-collapse text-sm', className)} {...props} />
    </div>
  )
}

export function Th({ numeric, className, ...props }: ComponentProps<'th'> & { numeric?: boolean }) {
  return (
    <th
      className={cn(
        'whitespace-nowrap border-b px-2 py-2.5 text-left text-xs font-medium text-muted-foreground',
        numeric && 'text-right',
        className,
      )}
      {...props}
    />
  )
}

export function Td({ numeric, className, ...props }: ComponentProps<'td'> & { numeric?: boolean }) {
  return <td className={cn('px-2 py-3 align-middle', numeric && 'text-right tabular-nums', className)} {...props} />
}
