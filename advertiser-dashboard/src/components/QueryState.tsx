import { useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../api/client'
import { Button } from '@/components/ui/button'

/**
 * The loading/error/empty states every list/detail page needs, written
 * once instead of copy-pasted into each page.
 */
export function QueryState({
  isLoading,
  error,
  isEmpty,
  emptyMessage = 'Nothing here yet.',
  emptyArt,
  emptyAction,
  children,
}: {
  /** Optional illustration and next-step button for the empty state, so it never dead-ends. */
  emptyArt?: ReactNode
  emptyAction?: ReactNode
  isLoading: boolean
  error: unknown
  isEmpty?: boolean
  emptyMessage?: string
  children: ReactNode
}) {
  if (isLoading) {
    return <LoadingSkeleton />
  }
  if (error) {
    return <ErrorState error={error} />
  }
  if (isEmpty) {
    return (
      <div className="flex flex-col items-center gap-4 py-14 text-center">
        {emptyArt}
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
        {emptyAction}
      </div>
    )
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

/**
 * Placeholder rows shaped like the content that's coming, shown only after a
 * short delay: fast loads show nothing at all instead of a flash of loader.
 */
export function LoadingSkeleton() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 200)
    return () => clearTimeout(t)
  }, [])

  return (
    <div
      role="status"
      aria-label="Loading"
      className={`space-y-3 py-2 transition-opacity duration-300 ${show ? 'opacity-100' : 'opacity-0'}`}
    >
      {[100, 92, 96, 84].map((width, i) => (
        <div
          key={i}
          className="h-9 animate-pulse rounded-md bg-secondary/70"
          style={{ width: `${width}%`, animationDelay: `${i * 120}ms` }}
        />
      ))}
    </div>
  )
}

/**
 * Says what failed and offers a way out. A fetch that never reached the server
 * (TypeError) gets a plain "can't reach" message; the retry refetches every
 * query on screen that failed, so pages don't each have to wire up refetch.
 */
function ErrorState({ error }: { error: unknown }) {
  const queryClient = useQueryClient()
  const message =
    error instanceof ApiError
      ? (error.problem.detail ?? error.message)
      : error instanceof TypeError
        ? "Couldn't reach the AdPulse server. It may be restarting; try again in a moment."
        : 'Something went wrong.'
  return (
    <div className="flex flex-wrap items-center gap-3">
      <FormError>{message}</FormError>
      <Button
        variant="outline"
        size="sm"
        onClick={() => queryClient.refetchQueries({ type: 'active', predicate: (query) => query.state.status === 'error' })}
      >
        Try again
      </Button>
    </div>
  )
}
