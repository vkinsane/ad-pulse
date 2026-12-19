import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react'
import { HaloField, HaloFieldError, HaloFieldLabel } from '@/components/ui/halo-field'

/**
 * Label + control + error, on Cult UI's HaloField. The control gets a
 * generated id so the label's htmlFor points at it (HaloField is a plain
 * group, not a wrapping <label> like the old version).
 */
export function FormField({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: ReactNode
}) {
  const id = useId()
  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<{ id?: string; invalid?: boolean }>, { id, invalid: Boolean(error) || undefined })
    : children

  return (
    <HaloField data-invalid={Boolean(error) || undefined}>
      <HaloFieldLabel htmlFor={id}>{label}</HaloFieldLabel>
      {control}
      {error && <HaloFieldError>{error}</HaloFieldError>}
    </HaloField>
  )
}
