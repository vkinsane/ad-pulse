import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ApiError } from '../api/client'
import { FormField } from '../components/FormField'
import { AuthLayout } from '../components/AuthLayout'
import { FormError } from '../components/QueryState'
import { Button } from '@/components/ui/button'
import { HaloInput } from '@/components/ui/halo-input'
import { useAuth } from '../auth/AuthContext'

// Mirrors RegisterRequest's validation exactly: @NotBlank @Email email,
// @NotBlank @Size(min=8,max=72) password, @NotBlank advertiserName.
const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters').max(72, 'At most 72 characters'),
  advertiserName: z.string().min(1, 'Required'),
})
type FormValues = z.infer<typeof schema>

export function RegisterPage() {
  const { register: registerAccount } = useAuth()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  async function onSubmit(values: FormValues) {
    setFormError(null)
    try {
      await registerAccount(values.email, values.password, values.advertiserName)
      navigate('/dashboard')
    } catch (err) {
      setFormError(err instanceof ApiError ? err.problem.detail ?? err.message : 'Registration failed')
    }
  }

  return (
    <AuthLayout title="Create your account" intro="Your campaigns and reporting, in one workspace.">
      <form className="flex flex-col gap-5" onSubmit={handleSubmit(onSubmit)}>
        <FormField label="Company / Advertiser name" error={errors.advertiserName?.message}>
          <HaloInput type="text" {...register('advertiserName')} autoComplete="organization" />
        </FormField>
        <FormField label="Email" error={errors.email?.message}>
          <HaloInput type="email" {...register('email')} autoComplete="email" />
        </FormField>
        <FormField label="Password" error={errors.password?.message}>
          <HaloInput type="password" {...register('password')} autoComplete="new-password" />
        </FormField>
        {formError && <FormError>{formError}</FormError>}
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting} loadingText="Creating account…">
          Create account
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Already have an account? <Link className="font-medium text-foreground underline-offset-4 hover:underline" to="/login">Log in</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
