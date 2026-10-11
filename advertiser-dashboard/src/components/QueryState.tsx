import type { ReactNode } from 'react'
import { ApiError } from '../api/client'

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
    return <p className="page-loading">Loading…</p>
  }
  if (error) {
    return <p className="form-error">{error instanceof ApiError ? error.problem.detail ?? error.message : 'Something went wrong.'}</p>
  }
  if (isEmpty) {
    return <p className="page-loading">{emptyMessage}</p>
  }
  return <>{children}</>
}
