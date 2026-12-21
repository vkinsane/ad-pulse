import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { onboardAdvertiser } from '../api/session'
import { useAuth } from '../auth/AuthContext'
import { Button } from '@/components/ui/button'
import { HaloInput } from '@/components/ui/halo-input'
import { LOGIN_CHOICES, onboardSchema, type OnboardFormValues } from '../lib/onboardForm'
import { FormField } from './FormField'
import { FormError } from './QueryState'
import { SegmentedControl } from './SegmentedControl'

/**
 * Adds an advertiser to the admin's marketplace, then switches to it and opens its (empty)
 * dashboard, where the getting-started steps take over. Used on SDK & keys and as the
 * first-run screen of a marketplace with no advertisers.
 */
export function OnboardAdvertiserForm({ onCancel }: { onCancel?: () => void }) {
  const { addAdvertiser } = useAuth()
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<OnboardFormValues>({
    resolver: zodResolver(onboardSchema),
    defaultValues: { name: '', login: 'You run it', loginEmail: '', loginPassword: '' },
  })
  const login = watch('login')

  const mutation = useMutation({
    mutationFn: (values: OnboardFormValues) =>
      onboardAdvertiser({
        name: values.name,
        ...(values.login === 'Give them a login' ? { loginEmail: values.loginEmail, loginPassword: values.loginPassword } : {}),
      }),
    onSuccess: (created) => {
      addAdvertiser(created)
      navigate('/dashboard')
    },
  })
  const error = mutation.error instanceof ApiError ? (mutation.error.problem.detail ?? mutation.error.message) : mutation.error ? 'Could not add the advertiser' : null

  return (
    <form className="space-y-4" onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
      <FormField label="Advertiser name" error={errors.name?.message}>
        <HaloInput type="text" placeholder="Bloom Bakery" autoComplete="organization" autoFocus {...register('name')} />
      </FormField>

      <div className="space-y-2">
        <SegmentedControl
          label="Who signs in"
          options={LOGIN_CHOICES}
          value={login}
          onChange={(choice) => setValue('login', choice)}
        />
        <p className="text-xs text-muted-foreground">
          {login === 'You run it'
            ? 'No login for them: you manage their campaigns by acting as them. You can give them one later under Manage.'
            : 'They can sign in and manage their own campaigns. Share the password with them yourself.'}
        </p>
      </div>

      {login === 'Give them a login' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Their email" error={errors.loginEmail?.message}>
            <HaloInput type="email" placeholder="marketing@brand.com" autoComplete="off" {...register('loginEmail')} />
          </FormField>
          <FormField label="Temporary password" error={errors.loginPassword?.message}>
            <HaloInput type="password" placeholder="At least 8 characters" autoComplete="new-password" {...register('loginPassword')} />
          </FormField>
        </div>
      )}

      {error && <FormError>{error}</FormError>}
      <div className="flex gap-2">
        <Button type="submit" loading={mutation.isPending} loadingText="Adding…">
          Add advertiser
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}
