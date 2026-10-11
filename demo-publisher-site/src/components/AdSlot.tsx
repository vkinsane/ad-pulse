import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { API_BASE, serve, type ServeResponse } from '../api'

/** No real geo-IP/UA sniffing here (out of scope for a demo) -- a real
 * publisher page would get these server-side or from the device itself. */
function demoCity(): string {
  return 'Pune'
}
function demoDevice(): string {
  return window.innerWidth < 768 ? 'mobile' : 'desktop'
}

export function AdSlot({ slotId, width, height, label }: { slotId: number; width: number; height: number; label: string }) {
  const [creative, setCreative] = useState<ServeResponse | null>(null)
  const [status, setStatus] = useState<'loading' | 'filled' | 'empty'>('loading')
  const [impressionFired, setImpressionFired] = useState(false)
  // React 18 StrictMode double-invokes effects in dev -- and /serve mints a
  // fresh token/requestId on every call, so a naive effect would fire two
  // genuinely different impressions (no dedupe collision, since dedupe
  // keys on requestId). This guards against that.
  const fetched = useRef(false)

  useEffect(() => {
    if (fetched.current) {
      return
    }
    fetched.current = true

    serve(slotId, demoCity(), demoDevice()).then((response) => {
      if (!response) {
        setStatus('empty')
        return
      }
      setCreative(response)
      setStatus('filled')

      // Tracking-pixel beacon -- no CORS needed at all for an <img> load,
      // fire-and-forget, the real mechanism ad tech uses for impressions.
      // /t/imp responds 204 (no body) by design, so the <img> element has
      // no bytes to decode and always fires onerror, never onload -- both
      // mean "the request completed" here, since nothing is ever displayed.
      const beacon = new Image()
      const markFired = () => setImpressionFired(true)
      beacon.onload = markFired
      beacon.onerror = markFired
      beacon.src = API_BASE + response.impressionUrl
    })
  }, [slotId])

  return (
    <div className="ad-slot" style={{ width, height }}>
      {status === 'loading' && <div className="ad-slot-placeholder">Loading ad…</div>}

      {status === 'empty' && (
        <div className="ad-slot-placeholder">
          Ad space ({width}×{height})
        </div>
      )}

      {status === 'filled' && creative && (
        <a className="ad-slot-link" href={API_BASE + creative.clickUrl} target="_blank" rel="noopener">
          {/* Seeded demo creatives point at placeholder example.com images
              that don't actually resolve -- fall back to a styled text
              card instead of a broken-image icon. */}
          <img
            src={creative.imageUrl}
            alt={creative.headline}
            width={width}
            height={height}
            onError={(e: SyntheticEvent<HTMLImageElement>) => {
              e.currentTarget.style.display = 'none'
            }}
          />
          <span className="ad-slot-headline">{creative.headline}</span>
          <span className="ad-slot-cta">Shop now →</span>
        </a>
      )}

      <div className="ad-slot-caption">
        {label}
        {impressionFired && <span className="ad-slot-confirmed"> · ✓ impression recorded</span>}
      </div>
    </div>
  )
}
