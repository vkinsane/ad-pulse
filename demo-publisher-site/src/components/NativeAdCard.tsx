import { useEffect, useRef, useState } from 'react'
import { API_BASE, serve, type ServeResponse } from '../api'
import { servedElsewhere, trackServed } from '../lib/pageAds'
import { demoCity, demoDevice } from './AdSlot'

/**
 * A sponsored product card that sits in the catalog grid and looks like its neighbours, the way
 * marketplaces run in-feed ads. Two differences from AdSlot:
 *  - it waits for the page's other slots and excludes their creatives, so it never repeats the
 *    sidebar ad (same 300x250 size, same auction);
 *  - the impression counts only once the card is viewable: at least half on screen for one second
 *    (the IAB display rule the SDK uses too), not merely rendered at the bottom of a long grid.
 * No fill means no card at all: an empty "ad space" box in the middle of products would look broken.
 */
export function NativeAdCard({ slotId }: { slotId: number }) {
  const [ad, setAd] = useState<ServeResponse | null>(null)
  const [viewed, setViewed] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const fetched = useRef(false)
  const cardRef = useRef<HTMLElement>(null)

  useEffect(() => {
    // Same StrictMode guard as AdSlot: every /serve mints a new requestId, so a double call is a double impression.
    if (fetched.current) return
    fetched.current = true
    // Wait one task first: React runs mount effects in tree order, and the sidebar slot sits after
    // the grid, so without this it wouldn't have registered its request yet.
    const request = new Promise((resolve) => setTimeout(resolve))
      .then(() => servedElsewhere(slotId))
      .then((exclude) => serve(slotId, demoCity(), demoDevice(), exclude))
    trackServed(slotId, request.then((response) => response?.creativeId ?? null))
    request.then(setAd)
  }, [slotId])

  useEffect(() => {
    const el = cardRef.current
    if (!ad || viewed || !el) return
    const fire = () => {
      const beacon = new Image()
      beacon.onload = beacon.onerror = () => setViewed(true)
      beacon.src = API_BASE + ad.impressionUrl
    }
    if (!('IntersectionObserver' in window)) {
      fire()
      return
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.5 && document.visibilityState === 'visible') {
          timer ??= setTimeout(() => {
            observer.disconnect()
            fire()
          }, 1000)
        } else {
          clearTimeout(timer)
          timer = undefined
        }
      },
      { threshold: [0, 0.5] },
    )
    observer.observe(el)
    return () => {
      clearTimeout(timer)
      observer.disconnect()
    }
  }, [ad, viewed])

  if (!ad) return null

  return (
    <article ref={cardRef} className="product-card native-ad is-visible" aria-label={`Sponsored: ${ad.headline}`}>
      <a className="native-ad-link" href={API_BASE + ad.clickUrl} target="_blank" rel="noopener sponsored">
        <div className="product-tile">
          {!imageFailed && <img src={ad.imageUrl} alt="" width="640" height="640" loading="lazy" onError={() => setImageFailed(true)} />}
          <span className="product-discount native-ad-badge">Sponsored</span>
        </div>
        <div className="product-info">
          <span className="product-category">Promoted{viewed && <span className="native-ad-viewed"> · ✓ impression recorded</span>}</span>
          <h3 className="product-name">{ad.headline}</h3>
          <span className="add-to-cart native-ad-cta">
            Shop now <span aria-hidden="true">↗</span>
          </span>
        </div>
      </a>
    </article>
  )
}
