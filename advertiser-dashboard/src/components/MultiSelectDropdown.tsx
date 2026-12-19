import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

export interface MultiSelectOption<T extends string | number> {
  value: T
  label: string
}

/** Dropdown with a checkbox per option; an empty selection means "no restriction". */
export function MultiSelectDropdown<T extends string | number>({
  options,
  value,
  onChange,
  allLabel,
  countNoun,
  id,
}: {
  id?: string
  options: MultiSelectOption<T>[]
  value: T[]
  onChange: (value: T[]) => void
  allLabel: string
  countNoun: string
}) {
  const ref = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    function close(e: MouseEvent) {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  function toggle(v: T) {
    const next = value.includes(v) ? value.filter((x) => x !== v) : [...value, v]
    onChange(options.map((o) => o.value).filter((x) => next.includes(x)).concat(next.filter((x) => !options.some((o) => o.value === x))))
  }

  const labelOf = (v: T) => options.find((o) => o.value === v)?.label ?? String(v)
  const summary = value.length === 0 ? allLabel : value.length <= 2 ? value.map(labelOf).join(', ') : `${value.length} ${countNoun} selected`

  return (
    <details className="group relative" ref={ref}>
      <summary
        id={id}
        className="flex h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-xl border bg-card px-3 text-sm shadow-xs transition-colors hover:bg-muted/50 [&::-webkit-details-marker]:hidden"
      >
        <span className="truncate">{summary}</span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="absolute z-30 mt-2 w-full min-w-64 rounded-xl border bg-popover p-2 text-popover-foreground shadow-lg">
        <div className="mb-2 flex justify-between px-1 text-xs">
          <button type="button" className="font-medium text-foreground hover:underline" onClick={() => onChange(options.map((o) => o.value))}>
            Select all
          </button>
          <button type="button" className="text-muted-foreground hover:underline disabled:opacity-50" onClick={() => onChange([])} disabled={value.length === 0}>
            Clear
          </button>
        </div>
        <div className={cn('grid gap-1', options.length > 6 ? 'grid-cols-3' : 'grid-cols-1')}>
          {options.map((o) => {
            const selected = value.includes(o.value)
            return (
              <label
                key={o.value}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent',
                  selected && 'bg-accent font-medium',
                )}
              >
                <input type="checkbox" className="sr-only" checked={selected} onChange={() => toggle(o.value)} />
                <span className={cn('grid size-4 place-items-center rounded border', selected && 'border-primary bg-primary text-primary-foreground')}>
                  {selected && <Check className="size-3" aria-hidden="true" />}
                </span>
                <span>{o.label}</span>
              </label>
            )
          })}
        </div>
      </div>
    </details>
  )
}
