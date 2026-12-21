import { z } from 'zod'

export const LOGIN_CHOICES = ['You run it', 'Give them a login'] as const

/** Mirrors OnboardAdvertiserRequest's rules so mistakes show inline instead of as a 400. */
export const onboardSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(120, 'Keep it under 120 characters'),
    login: z.enum(LOGIN_CHOICES),
    loginEmail: z.string().trim().optional(),
    loginPassword: z.string().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.login !== 'Give them a login') return
    if (!z.string().email().safeParse(values.loginEmail).success) {
      ctx.addIssue({ code: 'custom', path: ['loginEmail'], message: 'Enter a valid email' })
    }
    const password = values.loginPassword ?? ''
    if (password.length < 8 || password.length > 72) {
      ctx.addIssue({ code: 'custom', path: ['loginPassword'], message: '8 to 72 characters' })
    }
  })

export type OnboardFormValues = z.infer<typeof onboardSchema>
