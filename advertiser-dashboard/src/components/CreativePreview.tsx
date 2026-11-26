import { useEffect, useState } from 'react'
import type { InventorySlot } from '../api/types'

/**
 * Approximates how the creative will render in a publisher's ad slot --
 * mirrors the structure of demo-publisher-site's AdSlot (separate app, so
 * copied rather than imported): image contained in a slot-sized frame,
 * headline text when the image is missing or fails to load.
 */
export function CreativePreview({
  headline,
  imageUrl,
  width,
  height,
  slot,
}: {
  headline: string
  imageUrl: string
  width: number
  height: number
  slot?: InventorySlot
}) {
  const [imageFailed, setImageFailed] = useState(false)
  useEffect(() => setImageFailed(false), [imageUrl])

  if (!(width > 0 && height > 0)) return null

  const banner = width > height * 3
  const showImage = imageUrl.trim() !== '' && !imageFailed
  const hasContent = showImage || headline.trim() !== ''

  return (
    <div className="ad-preview">
      <span className="ad-preview-label">
        Preview — {slot ? `${slot.publisherName} · ${slot.name} (${width}×${height})` : `custom size ${width}×${height}`}
      </span>
      <div className={`ad-preview-slot ${banner ? 'ad-preview-slot--banner' : 'ad-preview-slot--rectangle'}`} style={{ width }}>
        <div className="ad-preview-frame" style={{ aspectRatio: `${width} / ${height}` }}>
          {!hasContent && <div className="ad-preview-placeholder">Ad space ({width}×{height})</div>}
          {hasContent && (
            <div className="ad-preview-creative">
              {showImage && <img src={imageUrl} alt={headline} onError={() => setImageFailed(true)} />}
              {!showImage && headline.trim() !== '' && <div className="ad-preview-copy">{headline}</div>}
            </div>
          )}
        </div>
        <div className="ad-preview-caption">{banner ? 'Sponsored' : 'Advertisement'}</div>
      </div>
    </div>
  )
}
