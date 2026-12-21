import { describe, expect, it } from 'vitest'
import { RUPEES_PATTERN, formatMicros, microsToRupees, rupeesToMicros } from './money'

describe('money', () => {
  it('converts rupee strings to micros without float error', () => {
    expect(rupeesToMicros('19.99')).toBe(19_990_000)
    expect(rupeesToMicros('0.1')).toBe(100_000)
    expect(rupeesToMicros('5')).toBe(5_000_000)
    // 0.1 + 0.2 style float drift must not leak in.
    expect(rupeesToMicros('1234567.89')).toBe(1_234_567_890_000)
  })

  it('round-trips micros back to rupees', () => {
    expect(microsToRupees(19_990_000)).toBe('19.99')
    expect(microsToRupees(0)).toBe('0.00')
  })

  it('accepts at most two decimals', () => {
    expect(RUPEES_PATTERN.test('10')).toBe(true)
    expect(RUPEES_PATTERN.test('10.5')).toBe(true)
    expect(RUPEES_PATTERN.test('10.55')).toBe(true)
    expect(RUPEES_PATTERN.test('10.555')).toBe(false)
    expect(RUPEES_PATTERN.test('-1')).toBe(false)
    expect(RUPEES_PATTERN.test('1e3')).toBe(false)
    expect(RUPEES_PATTERN.test('')).toBe(false)
  })

  it('formats micros as Indian rupees', () => {
    expect(formatMicros(2_000_000_000)).toBe('₹2,000.00')
    expect(formatMicros(1_000_000_000_000)).toBe('₹10,00,000.00')
  })
})
