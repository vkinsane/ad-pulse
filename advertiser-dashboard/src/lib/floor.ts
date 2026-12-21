import { RUPEES_PATTERN, rupeesToMicros } from './money'

/** Same cap as the backend: anything above is almost certainly a typo. */
export const MAX_FLOOR_RUPEES = 1000

/** Rupees typed into the floor editor -> micros, or a message saying what's wrong. Blank = no floor. */
export function parseFloor(input: string): { micros: number } | { error: string } {
  const value = input.trim().replace(/^₹/, '')
  if (value === '') return { micros: 0 }
  if (!RUPEES_PATTERN.test(value)) return { error: 'Enter rupees, e.g. 2.50' }
  const micros = rupeesToMicros(value)
  if (micros > MAX_FLOOR_RUPEES * 1_000_000) return { error: `At most ₹${MAX_FLOOR_RUPEES}` }
  return { micros }
}
