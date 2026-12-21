/**
 * What each slot on the current page is showing. Keyed by slot id, so remounting a slot (shop ->
 * checkout -> shop) replaces its entry instead of piling up stale creative ids.
 */
const served = new Map<number, Promise<number | null>>()

export function trackServed(slotId: number, creativeId: Promise<number | null>) {
  served.set(slotId, creativeId)
}

/** Creative ids every other slot ended up showing, once they've all answered. */
export async function servedElsewhere(slotId: number): Promise<number[]> {
  const others = [...served.entries()].filter(([id]) => id !== slotId).map(([, p]) => p)
  return (await Promise.all(others)).filter((id): id is number => id !== null)
}
