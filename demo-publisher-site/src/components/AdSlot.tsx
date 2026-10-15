import { useEffect, useRef, useState } from 'react'
import { API_BASE, serve, type ServeResponse } from '../api'

/** No real geo-IP/UA sniffing here (out of scope for a demo) -- a real
 * publisher page would get these server-side or from the device itself. */
function demoCity(): string {
  return 'Pune'
}
function demoDevice(): string {
  return window.innerWidth < 768 ? 'mobile' : 'desktop'
}

export function AdSlot({ slotId, width, height, label, fallbackImageUrl }: { slotId: number; width: number; height: number; label: string; fallbackImageUrl: string }) {
  const [creative, setCreative] = useState<ServeResponse | null>(null)
  const [status, setStatus] = useState<'loading' | 'filled' | 'empty'>('loading')
  const [impressionFired, setImpressionFired] = useState(false)
  const [imageStatus, setImageStatus] = useState<'creative' | 'fallback' | 'unavailable'>('creative')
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
    <div className={`ad-slot ${width > height * 3 ? 'ad-slot--banner' : 'ad-slot--rectangle'}`} style={{ width }}>
      <div className="ad-slot-frame" style={{ aspectRatio: `${width} / ${height}` }}>
      {status === 'loading' && <div className="ad-slot-placeholder">Loading ad…</div>}

      {status === 'empty' && (
        <div className="ad-slot-placeholder">
          Ad space ({width}×{height})
        </div>
      )}

      {status === 'filled' && creative && (
        <a className={`ad-slot-link${imageStatus !== 'creative' ? ' ad-slot-link--fallback' : ''}`} href={API_BASE + creative.clickUrl} target="_blank" rel="noopener" aria-label={`${creative.headline} (opens in a new tab)`}>
          {/* Failed demo URLs get local photography. The served headline,
              click token, and impression beacon still belong to the real ad. */}
          {imageStatus !== 'unavailable' && <img
            src={imageStatus === 'creative' ? creative.imageUrl : fallbackImageUrl}
            alt={imageStatus === 'creative' ? creative.headline : ''}
            width={width}
            height={height}
            onError={() => setImageStatus((current) => current === 'creative' ? 'fallback' : 'unavailable')}
          />}
          {imageStatus !== 'creative' && <div className="ad-slot-copy">
            <span className="ad-slot-headline">{creative.headline}</span>
            <span className="ad-slot-cta">Shop now <span aria-hidden="true">↗</span></span>
          </div>}
        </a>
      )}
      </div>

      <div className="ad-slot-caption">
        {label}
        {impressionFired && <span className="ad-slot-confirmed"> · ✓ impression recorded</span>}
      </div>
    </div>
  )
}
