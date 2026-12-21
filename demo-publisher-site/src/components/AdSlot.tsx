import { useEffect, useRef, useState } from 'react'
import { API_BASE, serve, type ServeResponse } from '../api'
import { trackServed } from '../lib/pageAds'

/** No real geo-IP/UA sniffing here (out of scope for a demo) -- a real
 * publisher page would get these server-side or from the device itself. */
export function demoCity(): string {
  return 'Pune'
}
export function demoDevice(): string {
  return window.innerWidth < 768 ? 'mobile' : 'desktop'
}

export function AdSlot({ slotId, width, height, label, fallbackImageUrl }: { slotId: number; width: number; height: number; label: string; fallbackImageUrl: string }) {
  const [creative, setCreative] = useState<ServeResponse | null>(null)
  const [status, setStatus] = useState<'loading' | 'filled' | 'empty'>('loading')
  const [impressionFired, setImpressionFired] = useState(false)
  // 'composed': the creative's image loaded but its shape is far from the slot's (a square
  // photo in a 728x90 banner), so it's laid out beside the headline instead of shrunk to fit.
  const [imageStatus, setImageStatus] = useState<'creative' | 'composed' | 'fallback' | 'unavailable'>('creative')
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

    const request = serve(slotId, demoCity(), demoDevice())
    trackServed(slotId, request.then((response) => response?.creativeId ?? null))
    request.then((response) => {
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
      {status === 'loading' && <div className="ad-slot-placeholder is-loading" role="status" aria-label="Loading ad" />}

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
            src={imageStatus === 'fallback' ? fallbackImageUrl : creative.imageUrl}
            alt={imageStatus === 'fallback' ? '' : creative.headline}
            width={width}
            height={height}
            onLoad={(event) => {
              const img = event.currentTarget
              const ratio = img.naturalWidth / img.naturalHeight / (width / height)
              if (imageStatus === 'creative' && (ratio < 0.5 || ratio > 2)) setImageStatus('composed')
            }}
            onError={() => setImageStatus((current) => current === 'fallback' ? 'unavailable' : 'fallback')}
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
