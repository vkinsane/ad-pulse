import { useEffect, useRef } from 'react'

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
}: {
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
    <details className="hour-select" ref={ref}>
      <summary>{summary}</summary>
      <div className="hour-select-menu">
        <div className="hour-select-actions">
          <button type="button" className="link-button" onClick={() => onChange(options.map((o) => o.value))}>
            Select all
          </button>
          <button type="button" className="link-button" onClick={() => onChange([])} disabled={value.length === 0}>
            Clear
          </button>
        </div>
        <div className={options.length > 6 ? 'hour-select-options hour-select-options--grid' : 'hour-select-options'}>
          {options.map((o) => (
            <label key={o.value} className={`hour-select-option${value.includes(o.value) ? ' is-selected' : ''}`}>
              <input type="checkbox" checked={value.includes(o.value)} onChange={() => toggle(o.value)} />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      </div>
    </details>
  )
}
