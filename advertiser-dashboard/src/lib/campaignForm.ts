import { z } from 'zod'
import { RUPEES_PATTERN, rupeesToMicros } from './money'

const rupeesField = z
  .string()
  .regex(RUPEES_PATTERN, 'Enter an amount like 19.99')
  .refine((v) => Number(v) > 0, 'Must be greater than 0')

export const campaignSchema = z
  .object({
    name: z.string().min(1, 'Required'),
    bidRupees: rupeesField,
    dailyBudgetRupees: rupeesField,
    totalBudgetRupees: rupeesField,
    startAt: z.string().min(1, 'Required'),
    endAt: z.string().min(1, 'Required'),
    cities: z.string().optional(),
    devices: z.string().optional(),
    hours: z.string().optional(),
  })
  .refine((v) => new Date(v.endAt) > new Date(v.startAt), {
    message: 'End must be after start',
    path: ['endAt'],
  })
  // A bid bigger than a budget means pacing can never afford one click, so the campaign would
  // silently never serve. (Backend allows it on purpose: the pacing tests build exhausted budgets.)
  .refine(
    (v) =>
      !RUPEES_PATTERN.test(v.bidRupees) ||
      !RUPEES_PATTERN.test(v.dailyBudgetRupees) ||
      rupeesToMicros(v.bidRupees) <= rupeesToMicros(v.dailyBudgetRupees),
    {
      message: "Must be at least one click's bid",
      path: ['dailyBudgetRupees'],
    },
  )
  .refine(
    (v) =>
      !RUPEES_PATTERN.test(v.bidRupees) ||
      !RUPEES_PATTERN.test(v.totalBudgetRupees) ||
      rupeesToMicros(v.bidRupees) <= rupeesToMicros(v.totalBudgetRupees),
    {
      message: "Must be at least one click's bid",
      path: ['totalBudgetRupees'],
    },
  )

export type CampaignFormValues = z.infer<typeof campaignSchema>
