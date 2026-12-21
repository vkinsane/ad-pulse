import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { setSlotFloor } from '../api/session'
import type { InstallResponse } from '../api/types'
import { Button } from '@/components/ui/button'
import { parseFloor } from '../lib/floor'
import { formatMicros, microsToRupees } from '../lib/money'

type Slot = InstallResponse['slots'][number]

/**
 * The slot's floor price, edited in place. Raising it keeps cheap bids off a premium placement,
 * at the cost of fill: the Marketplace page shows what that does to fill rate.
 */
export function SlotFloorEditor({ slot }: { slot: Slot }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  const save = useMutation({
    mutationFn: (micros: number) => setSlotFloor(slot.id, micros),
    onSuccess: (updated) => {
      queryClient.setQueryData<InstallResponse>(['sdk-install'], (old) =>
        old && { ...old, slots: old.slots.map((s) => (s.id === updated.id ? updated : s)) },
      )
      // Fill rates and delivery change with the floor.
      queryClient.invalidateQueries({ queryKey: ['marketplace-report'] })
      setEditing(false)
    },
    onError: (err) => setError(err instanceof ApiError ? err.problem.detail ?? err.message : 'Could not save'),
  })

  function open() {
    setValue(slot.floorCpcMicros ? microsToRupees(slot.floorCpcMicros) : '')
    setError(null)
    setEditing(true)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = parseFloor(value)
    if ('error' in parsed) {
      setError(parsed.error)
      return
    }
    save.mutate(parsed.micros)
  }

  if (!editing) {
    return (
      <Button variant="ghost" size="sm" onClick={open} aria-label={`Floor price for ${slot.name}: ${slot.floorCpcMicros ? formatMicros(slot.floorCpcMicros) : 'none'}. Change`}>
        {slot.floorCpcMicros ? formatMicros(slot.floorCpcMicros) : <span className="text-muted-foreground">No floor</span>}
      </Button>
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-1" onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}>
      <div className="flex items-center gap-1.5">
        <label className="sr-only" htmlFor={`floor-${slot.id}`}>
          Floor price for {slot.name}, in rupees
        </label>
        <span className="text-sm text-muted-foreground" aria-hidden="true">₹</span>
        <input
          id={`floor-${slot.id}`}
          autoFocus
          inputMode="decimal"
          placeholder="0.00"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `floor-${slot.id}-error` : undefined}
          className="h-8 w-20 rounded-md border bg-background px-2 text-sm tabular-nums focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        />
        <Button type="submit" size="sm" loading={save.isPending} loadingText="Saving…">
          Save
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>
          Cancel
        </Button>
      </div>
      {error && (
        <span id={`floor-${slot.id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </span>
      )}
    </form>
  )
}
