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
    <div className="space-y-2">
      <span className="text-xs font-medium text-muted-foreground">
        Preview — {slot ? `${slot.publisherName} · ${slot.name} (${width}×${height})` : `custom size ${width}×${height}`}
      </span>
      <div className={banner ? 'max-w-full' : 'max-w-xs'} style={{ width }}>
        <div className="relative max-w-full overflow-hidden rounded-md border bg-muted" style={{ aspectRatio: `${width} / ${height}` }}>
          {!hasContent && <div className="grid h-full place-items-center text-xs text-muted-foreground">Ad space ({width}×{height})</div>}
          {hasContent && (
            <div className="h-full">
              {showImage && <img className="size-full object-cover" src={imageUrl} alt={headline} onError={() => setImageFailed(true)} />}
              {!showImage && headline.trim() !== '' && (
                <div className="grid h-full place-items-center bg-neutral-900 p-3 text-center text-sm font-semibold text-white">{headline}</div>
              )}
            </div>
          )}
        </div>
        <div className="mt-1 text-[11px] uppercase tracking-wider text-muted-foreground">{banner ? 'Sponsored' : 'Advertisement'}</div>
      </div>
    </div>
  )
}
