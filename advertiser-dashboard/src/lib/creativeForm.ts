import { z } from 'zod'

// Shared by the live creative editor (CreativesSection, campaignId already
// exists) and the staged one (StagedCreativeEditor, used while a campaign
// is still being created) -- same fields, same validation, different
// persistence timing.
export const creativeSchema = z.object({
  headline: z.string().min(1, 'Required'),
  imageUrl: z.string().min(1, 'Required'),
  clickUrl: z.string().min(1, 'Required'),
  width: z.coerce.number().int().positive('Must be greater than 0'),
  height: z.coerce.number().int().positive('Must be greater than 0'),
})
// z.coerce makes the schema's input type (pre-coercion, what useForm's
// generic needs) differ from its output type (post-coercion, what the
// resolver actually hands the submit callback) -- z.input here, not
// z.infer, is what keeps that distinction type-safe end to end.
export type CreativeFormValues = z.input<typeof creativeSchema>
export type CreativeSubmitValues = z.output<typeof creativeSchema>
