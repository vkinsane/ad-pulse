// Backend convention: money is always an integer of micros (1,000,000
// micros = ₹1). The UI only ever shows/accepts rupees with paise precision
// (2 decimals) -- nobody should type a fractional micro. Conversion uses
// integer string math, not float multiplication, which is exposed to
// rounding error on real inputs like "19.99" (0.1 + 0.2 !== 0.3 territory).

const MICROS_PER_RUPEE = 1_000_000

/** Rejects more than 2 decimal places before any conversion happens. */
export const RUPEES_PATTERN = /^\d+(\.\d{1,2})?$/

/** "19.99" -> 19990000. Caller must validate with RUPEES_PATTERN first. */
export function rupeesToMicros(rupees: string): number {
  const [wholePart, fractionPart = ''] = rupees.split('.')
  const paise = fractionPart.padEnd(2, '0').slice(0, 2)
  const totalPaise = BigInt(wholePart) * 100n + BigInt(paise)
  return Number(totalPaise * 10_000n)
}

/** 19990000 -> "19.99" */
export function microsToRupees(micros: number): string {
  return (micros / MICROS_PER_RUPEE).toFixed(2)
}

const rupeeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 19990000 -> "₹19.99" */
export function formatMicros(micros: number): string {
  return rupeeFormatter.format(micros / MICROS_PER_RUPEE)
}

/** 19.99 -> "₹19.99" */
export function formatRupees(rupees: number): string {
  return rupeeFormatter.format(rupees)
}
