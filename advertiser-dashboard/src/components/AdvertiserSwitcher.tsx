import { Check, ChevronsUpDown, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { cn } from '@/lib/utils'

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground',
        className,
      )}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  )
}

/** Header dropdown for marketplace admins: pick which advertiser the whole workspace acts as. */
export function AdvertiserSwitcher() {
  const { advertiser, advertisers, switchAdvertiser } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function choose(id: number) {
    setOpen(false)
    if (id === advertiser?.id) return
    switchAdvertiser(id)
    // A campaign page of the previous advertiser would 403 for the new one.
    navigate('/dashboard')
  }

  function addNew() {
    setOpen(false)
    navigate('/sdk', { state: { add: true } })
  }

  if (advertisers.length === 0) {
    return <span className="text-sm text-muted-foreground">No advertisers yet</span>
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-44 items-center sm:w-auto sm:min-w-56 gap-2.5 rounded-lg border bg-card px-2.5 text-left transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {advertiser && <Avatar name={advertiser.name} />}
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Acting as</span>
          <span className="truncate text-sm font-semibold">{advertiser?.name ?? 'Choose advertiser'}</span>
        </span>
        <ChevronsUpDown aria-hidden="true" className="size-4 text-muted-foreground" />
      </button>
      {open && (
        // A plain list of buttons: a listbox role would promise arrow-key behaviour this doesn't have,
        // and wrapping buttons in role="option" left every option without an accessible name.
        <ul
          aria-label="Advertisers"
          className="absolute right-0 z-30 mt-2 max-h-80 w-full min-w-64 max-w-[calc(100vw-2rem)] overflow-auto rounded-lg border bg-popover p-1 shadow-xl"
        >
          {advertisers.map((a) => {
            const selected = a.id === advertiser?.id
            return (
              <li key={a.id}>
                <button
                  type="button"
                  aria-current={selected ? 'true' : undefined}
                  onClick={() => choose(a.id)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-sm transition-colors hover:bg-secondary',
                    selected && 'bg-secondary',
                  )}
                >
                  <Avatar name={a.name} className="size-6 text-[10px]" />
                  <span className="flex-1 truncate font-medium">{a.name}</span>
                  {a.status !== 'ACTIVE' && <span className="text-xs text-muted-foreground">{a.status.toLowerCase()}</span>}
                  {selected && <Check aria-hidden="true" className="size-4" />}
                </button>
              </li>
            )
          })}
          <li className="mt-1 border-t pt-1">
            <button
              type="button"
              onClick={addNew}
              className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <Plus aria-hidden="true" className="size-4" />
              Add advertiser
            </button>
          </li>
        </ul>
      )}
    </div>
  )
}
