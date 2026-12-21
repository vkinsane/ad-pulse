import { z } from 'zod'

/** Mirrors AdvertiserLoginRequest: same email and password rules as registration. */
export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, '8 to 72 characters').max(72, '8 to 72 characters'),
})

export type LoginFormValues = z.infer<typeof loginSchema>
