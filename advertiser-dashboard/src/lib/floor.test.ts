import { describe, expect, it } from 'vitest'
import { parseFloor } from './floor'

describe('parseFloor', () => {
  it('turns rupees into micros, and blank or 0 into no floor', () => {
    expect(parseFloor('2.50')).toEqual({ micros: 2_500_000 })
    expect(parseFloor(' ₹3 ')).toEqual({ micros: 3_000_000 })
    expect(parseFloor('')).toEqual({ micros: 0 })
    expect(parseFloor('0')).toEqual({ micros: 0 })
  })

  it('rejects junk, negatives, sub-paise and typo-sized floors', () => {
    expect(parseFloor('abc')).toHaveProperty('error')
    expect(parseFloor('-1')).toHaveProperty('error')
    expect(parseFloor('1.999')).toHaveProperty('error')
    expect(parseFloor('5000')).toEqual({ error: 'At most ₹1000' })
  })
})
