export const API_BASE = 'http://localhost:8080'

// The Daily Pulse's publishable key. tools/seed sets this fixed dev value; override with VITE_ADPULSE_KEY.
export const PUBLISHABLE_KEY: string = import.meta.env.VITE_ADPULSE_KEY ?? 'pk_test_dailypulse'

// Matches com.adpulse.serving.web.ServeResponse exactly.
export interface ServeResponse {
  creativeId: number
  headline: string
  imageUrl: string
  impressionUrl: string
  clickUrl: string
}

/**
 * GET /serve is public (no auth) but still needs CORS, since this is a
 * JSON fetch from a different origin -- unlike the impression beacon
 * (plain <img> load) or the click-through (plain <a href>), neither of
 * which are subject to CORS at all.
 *
 * Returns null on a 204 (no eligible campaign) or any failure -- a real
 * publisher page shouldn't break because an ad didn't fill.
 */
export async function serve(slotId: number, city: string, device: string, exclude: number[] = []): Promise<ServeResponse | null> {
  try {
    // exclude: creatives already on this page, so a same-size slot picks a different ad.
    const skip = exclude.length ? `&exclude=${exclude.join(',')}` : ''
    const res = await fetch(`${API_BASE}/serve?slot=${slotId}&key=${encodeURIComponent(PUBLISHABLE_KEY)}&city=${encodeURIComponent(city)}&device=${encodeURIComponent(device)}${skip}`)
    if (res.status === 204) {
      return null
    }
    if (!res.ok) {
      return null
    }
    return (await res.json()) as ServeResponse
  } catch {
    return null
  }
}
