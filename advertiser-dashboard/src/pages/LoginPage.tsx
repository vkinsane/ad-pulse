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

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
})
type FormValues = z.infer<typeof schema>

export function LoginPage() {
  const { login } = useAuth()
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
      await login(values.email, values.password)
      navigate('/dashboard')
    } catch (err) {
      setFormError(err instanceof ApiError ? err.problem.detail ?? err.message : 'Login failed')
    }
  }

  return (
    <AuthLayout title="Welcome back" intro="Log in to your AdPulse workspace.">
      <form className="flex flex-col gap-5" onSubmit={handleSubmit(onSubmit)}>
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
