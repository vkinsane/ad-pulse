import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ApiError } from '../api/client'
import { FormField } from '../components/FormField'
import { PulseLogo } from '../components/icons'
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
    <div className="auth-page">
      <form className="auth-form" onSubmit={handleSubmit(onSubmit)}>
        <span className="app-brand"><span className="app-brand-mark"><PulseLogo /></span>AdPulse</span>
        <h1>Create your account</h1>
        <p className="auth-intro">Your campaigns and reporting, in one workspace.</p>
        <FormField label="Company / Advertiser name" error={errors.advertiserName?.message}>
          <input type="text" {...register('advertiserName')} autoComplete="organization" />
        </FormField>
        <FormField label="Email" error={errors.email?.message}>
          <input type="email" {...register('email')} autoComplete="email" />
        </FormField>
        <FormField label="Password" error={errors.password?.message}>
          <input type="password" {...register('password')} autoComplete="new-password" />
        </FormField>
        {formError && <p className="form-error">{formError}</p>}
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
        <p className="auth-switch">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  )
}
