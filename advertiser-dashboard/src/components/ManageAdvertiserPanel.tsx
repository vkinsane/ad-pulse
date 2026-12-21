import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { ApiError } from '../api/client'
import { setAdvertiserLogin, setAdvertiserStatus } from '../api/session'
import type { InstallResponse } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Button } from '@/components/ui/button'
import { HaloInput } from '@/components/ui/halo-input'
import { loginSchema, type LoginFormValues } from '../lib/loginForm'
import { ConfirmButton } from './ConfirmButton'
import { FormField } from './FormField'
import { FormError } from './QueryState'

type AdvertiserKey = InstallResponse['advertisers'][number]

const problem = (err: unknown, fallback: string) =>
  err instanceof ApiError ? (err.problem.detail ?? err.message) : err ? fallback : null

/** A marketplace admin's controls for one advertiser: who signs in as it, and whether its ads serve. */
export function ManageAdvertiserPanel({ advertiser }: { advertiser: AdvertiserKey }) {
  const queryClient = useQueryClient()
  const { updateAdvertiser } = useAuth()
  const [saved, setSaved] = useState<string | null>(null)
  const suspended = advertiser.status === 'SUSPENDED'

  const status = useMutation({
    mutationFn: () => setAdvertiserStatus(advertiser.id, suspended ? 'ACTIVE' : 'SUSPENDED'),
    onSuccess: (updated) => {
      updateAdvertiser(updated)
      queryClient.invalidateQueries({ queryKey: ['sdk-install'] })
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: advertiser.loginEmail ?? '', password: '' },
  })
  const login = useMutation({
    mutationFn: (values: LoginFormValues) => setAdvertiserLogin(advertiser.id, values),
    onSuccess: ({ email }) => {
      // Clear the password so it isn't left sitting in the form; say where it now works.
      reset({ email, password: '' })
      setSaved(`Saved. ${advertiser.name} can now sign in as ${email} with the password you set.`)
      queryClient.invalidateQueries({ queryKey: ['sdk-install'] })
    },
  })

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form className="space-y-3" onSubmit={handleSubmit((values) => { setSaved(null); login.mutate(values) })} noValidate>
        <div>
          <h4 className="font-heading text-sm font-semibold">Login</h4>
          <p className="text-xs text-muted-foreground">
            {advertiser.loginEmail
              ? 'Change the email or set a new password. Saving signs them out on every device; share the new password with them yourself.'
              : 'Nobody signs in as this advertiser yet. Give them a login to let them run their own campaigns.'}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Email" error={errors.email?.message}>
            <HaloInput type="email" placeholder="marketing@brand.com" autoComplete="off" {...register('email')} />
          </FormField>
          <FormField label={advertiser.loginEmail ? 'New password' : 'Password'} error={errors.password?.message}>
            <HaloInput type="password" placeholder="At least 8 characters" autoComplete="new-password" {...register('password')} />
          </FormField>
        </div>
        {problem(login.error, 'Could not save the login') && <FormError>{problem(login.error, 'Could not save the login')}</FormError>}
        {saved && (
          <p role="status" className="text-xs text-emerald-400">
            {saved}
          </p>
        )}
        <Button type="submit" size="sm" variant="outline" loading={login.isPending} loadingText="Saving…">
          {advertiser.loginEmail ? 'Reset login' : 'Create login'}
        </Button>
      </form>

      <div className="space-y-3">
        <div>
          <h4 className="font-heading text-sm font-semibold">Ads</h4>
          <p className="text-xs text-muted-foreground">
            {suspended
              ? "Suspended: none of this advertiser's ads serve. Campaigns and reports are kept, and reactivating picks up where it left off."
              : 'Serving normally. Suspending stops every one of its ads at once without changing its campaigns.'}
          </p>
        </div>
        {problem(status.error, 'Could not change the status') && <FormError>{problem(status.error, 'Could not change the status')}</FormError>}
        {suspended ? (
          <Button size="sm" onClick={() => status.mutate()} loading={status.isPending} loadingText="Reactivating…">
            Reactivate
          </Button>
        ) : (
          <ConfirmButton size="sm" confirmLabel="Click again to suspend" onConfirm={() => status.mutate()} loading={status.isPending} loadingText="Suspending…">
            Suspend
          </ConfirmButton>
        )}
      </div>
    </div>
  )
}
