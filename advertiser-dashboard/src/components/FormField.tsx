import type { ReactNode } from 'react'

export function FormField({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: ReactNode
}) {
  return (
    <label className="form-field">
      <span className="form-field-label">{label}</span>
      {children}
      {error && <span className="form-field-error">{error}</span>}
    </label>
  )
}
