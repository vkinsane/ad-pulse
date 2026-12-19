import type { ReactNode } from 'react'
import { ApiError } from '../api/client'
import { HaloProgress } from '@/components/ui/halo-progress'

/**
 * The loading/error/empty states every list/detail page needs, written
 * once instead of copy-pasted into each page.
 */
export function QueryState({
  isLoading,
  error,
  isEmpty,
  emptyMessage = 'Nothing here yet.',
  children,
}: {
  isLoading: boolean
  error: unknown
  isEmpty?: boolean
  emptyMessage?: string
  children: ReactNode
}) {
  if (isLoading) {
    return (
      <div className="mx-auto max-w-sm py-16">
        <HaloProgress value={null} label="Loading…" />
      </div>
    )
  }
  if (error) {
    return <FormError>{error instanceof ApiError ? error.problem.detail ?? error.message : 'Something went wrong.'}</FormError>
  }
  if (isEmpty) {
    return <p className="py-16 text-center text-sm text-muted-foreground">{emptyMessage}</p>
  }
  return <>{children}</>
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
      {children}
    </p>
  )
}
