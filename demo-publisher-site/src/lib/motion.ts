import { useEffect, useState } from 'react'

/**
 * Fades `[data-reveal]` elements up as they scroll into view. Re-scans whenever `key` changes
 * (a new view or category filter renders fresh cards). Elements already on screen reveal at once,
 * so nothing above the fold flashes empty.
 */
export function useScrollReveal(key: unknown) {
  useEffect(() => {
    const items = document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-visible)')
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'))
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    )
    items.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [key])
}

/** Re-renders once a second with the time left until `end`; null once it has passed. */
export function useCountdown(end: Date) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const left = Math.max(0, end.getTime() - now)
  if (left === 0) return null
  const s = Math.floor(left / 1000)
  return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 }
}

/** Cycles through `items` every `ms`, returning the current index. */
export function useRotation(length: number, ms: number) {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setIndex((i) => (i + 1) % length), ms)
    return () => clearInterval(timer)
  }, [length, ms])
  return index
}
