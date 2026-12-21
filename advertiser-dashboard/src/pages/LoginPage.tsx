import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { nextPath } from '../lib/next'
import { z } from 'zod'
import { ApiError } from '../api/client'
import { FormField } from '../components/FormField'
import { AuthLayout } from '../components/AuthLayout'
import { FormError } from '../components/QueryState'
import { Button } from '@/components/ui/button'
import { HaloInput } from '@/components/ui/halo-input'
import { useAuth } from '../auth/AuthContext'

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
})
type FormValues = z.infer<typeof schema>

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const expired = new URLSearchParams(location.search).has('expired')
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  async function onSubmit(values: FormValues) {
    setFormError(null)
    try {
      await login(values.email, values.password)
      navigate(nextPath(location.search), { replace: true })
    } catch (err) {
      setFormError(err instanceof ApiError ? err.problem.detail ?? err.message : 'Login failed')
    }
  }

  return (
    <AuthLayout title="Welcome back" intro="Log in to your AdPulse workspace.">
      <form className="flex flex-col gap-5" onSubmit={handleSubmit(onSubmit)}>
        {expired && (
          <p role="status" className="rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
            {/* Also shown after a password reset, which signs out every device: "expired" alone would mislead. */}
            You were signed out, either because the session expired or your login changed. Log in again to pick up where you left off.
          </p>
        )}
        <FormField label="Email" error={errors.email?.message}>
          <HaloInput type="email" {...register('email')} autoComplete="email" />
        </FormField>
        <FormField label="Password" error={errors.password?.message}>
          <HaloInput type="password" {...register('password')} autoComplete="current-password" />
        </FormField>
        {formError && <FormError>{formError}</FormError>}
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting} loadingText="Logging in…">
          Log in
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          No account? <Link className="font-medium text-foreground underline-offset-4 hover:underline" to="/register">Register</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
