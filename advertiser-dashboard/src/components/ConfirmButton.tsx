import { useEffect, useState, type ComponentProps } from 'react'
import { Button } from '@/components/ui/button'

/**
 * A destructive button that needs two clicks: the first arms it ("Click again
 * to delete"), the second runs the action. It disarms itself after a few
 * seconds or on blur, so a stray click (or a layout shift under the cursor)
 * can't delete anything. Avoids window.confirm, which blocks the page.
 */
export function ConfirmButton({
  onConfirm,
  confirmLabel = 'Click again to delete',
  variant = 'outline',
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, 'onClick'> & { onConfirm: () => void; confirmLabel?: string }) {
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])

  return (
    <Button
      {...props}
      // `variant` only styles the idle state; armed always turns destructive, whatever the caller passed.
      variant={armed ? 'destructive' : variant}
      className={armed ? props.className : `text-destructive hover:text-destructive ${props.className ?? ''}`}
      aria-live="polite"
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (armed) {
          setArmed(false)
          onConfirm()
        } else {
          setArmed(true)
        }
      }}
    >
      {armed ? confirmLabel : children}
    </Button>
  )
}
