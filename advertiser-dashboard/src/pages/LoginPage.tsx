import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ApiError } from '../api/client'
import { FormField } from '../components/FormField'
import { PulseLogo } from '../components/icons'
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
    <div className="auth-page">
      <form className="auth-form" onSubmit={handleSubmit(onSubmit)}>
        <span className="app-brand"><span className="app-brand-mark"><PulseLogo /></span>AdPulse</span>
        <h1>Welcome back</h1>
        <p className="auth-intro">Log in to your advertiser workspace.</p>
        <FormField label="Email" error={errors.email?.message}>
          <input type="email" {...register('email')} autoComplete="email" />
        </FormField>
        <FormField label="Password" error={errors.password?.message}>
          <input type="password" {...register('password')} autoComplete="current-password" />
        </FormField>
        {formError && <p className="form-error">{formError}</p>}
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Logging in…' : 'Log in'}
        </button>
        <p className="auth-switch">
          No account? <Link to="/register">Register</Link>
        </p>
      </form>
    </div>
  )
}
