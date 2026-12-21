import { useIsFetching } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Below this, a load is fast enough that flashing a loader would feel worse than showing nothing. */
const SHOW_AFTER_MS = 150
/** Once shown, stay up this long so the bar never blinks on and off. */
const MIN_VISIBLE_MS = 400

/**
 * Thin bar along the top while a view change is still loading its data.
 * It starts on every navigation (or advertiser switch, via `viewKey`) and ends
 * when the queries that view kicked off settle -- background refetches on an
 * already-open view don't trigger it.
 */
export function RouteProgress({ viewKey }: { viewKey: string }) {
  const fetching = useIsFetching() > 0
  const [navigating, setNavigating] = useState(false)
  const [visible, setVisible] = useState(false)
  const shownAt = useRef(0)

  useEffect(() => {
    setNavigating(true)
  }, [viewKey])

  // Give the new view one frame to start its queries before deciding it's done.
  useEffect(() => {
    if (!navigating || fetching) return
    const done = setTimeout(() => setNavigating(false), 50)
    return () => clearTimeout(done)
  }, [navigating, fetching])

  useEffect(() => {
    if (navigating) {
      const show = setTimeout(() => {
        shownAt.current = Date.now()
        setVisible(true)
      }, SHOW_AFTER_MS)
      return () => clearTimeout(show)
    }
    const hide = setTimeout(() => setVisible(false), Math.max(0, MIN_VISIBLE_MS - (Date.now() - shownAt.current)))
    return () => clearTimeout(hide)
  }, [navigating])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="progressbar"
          aria-label="Loading page"
          className="fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-gradient-to-r from-sky-400 via-emerald-400 to-amber-400"
          initial={{ scaleX: 0, opacity: 1 }}
          // Eases towards 90% while loading; the exit fills it and fades it out.
          animate={{ scaleX: navigating ? 0.9 : 1, transition: { duration: navigating ? 2.5 : 0.2, ease: 'easeOut' } }}
          exit={{ scaleX: 1, opacity: 0, transition: { duration: 0.3 } }}
        />
      )}
    </AnimatePresence>
  )
}

/** Fades each view in, instead of the old page snapping to the new one. */
export function ViewTransition({ viewKey, children }: { viewKey: string; children: ReactNode }) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.div
      key={viewKey}
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  )
}
