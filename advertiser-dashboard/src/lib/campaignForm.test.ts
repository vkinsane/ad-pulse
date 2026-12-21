import { describe, expect, it } from 'vitest'
import { campaignSchema } from './campaignForm'

describe('campaign form rules', () => {
  const base = { name: 'x', bidRupees: '5', dailyBudgetRupees: '500', totalBudgetRupees: '5000', startAt: '2026-12-20T10:00', endAt: '2027-01-20T10:00' }

  it('accepts a bid that fits both budgets', () => {
    expect(campaignSchema.safeParse(base).success).toBe(true)
  })

  it("rejects a bid bigger than the daily budget, since no click could ever be paid for", () => {
    const result = campaignSchema.safeParse({ ...base, bidRupees: '600' })
    expect(result.success).toBe(false)
    expect(result.error?.issues.map((i) => i.path[0])).toContain('dailyBudgetRupees')
  })

  it('rejects an end before the start', () => {
    const result = campaignSchema.safeParse({ ...base, endAt: '2026-12-01T10:00' })
    expect(result.error?.issues.map((i) => i.path[0])).toContain('endAt')
  })
})
