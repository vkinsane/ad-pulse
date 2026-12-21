import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { InstallResponse } from '../api/types'
import { loginSchema } from '../lib/loginForm'
import { ManageAdvertiserPanel } from './ManageAdvertiserPanel'

const setAdvertiserStatus = vi.hoisted(() => vi.fn())
const setAdvertiserLogin = vi.hoisted(() => vi.fn())
const updateAdvertiser = vi.hoisted(() => vi.fn())
vi.mock('../api/session', () => ({ setAdvertiserStatus, setAdvertiserLogin }))
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ updateAdvertiser }) }))

const base: InstallResponse['advertisers'][number] = { id: 7, name: 'Bloom Bakery', status: 'ACTIVE', sdkKey: 'ak_test', loginEmail: null }

function renderPanel(advertiser = base) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ManageAdvertiserPanel advertiser={advertiser} />
    </QueryClientProvider>,
  )
}

describe('ManageAdvertiserPanel', () => {
  beforeEach(() => {
    setAdvertiserStatus.mockReset()
    setAdvertiserLogin.mockReset()
    updateAdvertiser.mockReset()
  })

  it('offers to create a login when there is none, and reset when there is', () => {
    renderPanel()
    expect(screen.getByRole('button', { name: 'Create login' })).toBeInTheDocument()
  })

  it('says reset for an advertiser that already signs in', () => {
    renderPanel({ ...base, loginEmail: 'ops@bloom.test' })
    expect(screen.getByRole('button', { name: 'Reset login' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveValue('ops@bloom.test')
  })

  it('needs two clicks to suspend, then updates the switcher', async () => {
    setAdvertiserStatus.mockResolvedValue({ ...base, status: 'SUSPENDED', createdAt: '' })
    renderPanel()
    await userEvent.click(screen.getByRole('button', { name: 'Suspend' }))
    expect(setAdvertiserStatus).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Click again to suspend' }))
    expect(setAdvertiserStatus).toHaveBeenCalledWith(7, 'SUSPENDED')
    await waitFor(() => expect(updateAdvertiser).toHaveBeenCalledWith(expect.objectContaining({ status: 'SUSPENDED' })))
  })

  it('reactivates a suspended advertiser in one click', async () => {
    setAdvertiserStatus.mockResolvedValue({ ...base, createdAt: '' })
    renderPanel({ ...base, status: 'SUSPENDED' })
    await userEvent.click(screen.getByRole('button', { name: 'Reactivate' }))
    expect(setAdvertiserStatus).toHaveBeenCalledWith(7, 'ACTIVE')
  })

  it('saves a login and clears the password field afterwards', async () => {
    setAdvertiserLogin.mockResolvedValue({ advertiserId: 7, email: 'ops@bloom.test' })
    renderPanel()
    await userEvent.type(screen.getByLabelText('Email'), 'ops@bloom.test')
    await userEvent.type(screen.getByLabelText('Password'), 'long-enough')
    await userEvent.click(screen.getByRole('button', { name: 'Create login' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('can now sign in as ops@bloom.test'))
    expect(setAdvertiserLogin).toHaveBeenCalledWith(7, { email: 'ops@bloom.test', password: 'long-enough' })
    expect(screen.getByLabelText('Password')).toHaveValue('')
  })
})

describe('loginSchema', () => {
  it('matches the backend rules', () => {
    expect(loginSchema.safeParse({ email: 'ops@bloom.test', password: 'long-enough' }).success).toBe(true)
    expect(loginSchema.safeParse({ email: 'nope', password: 'long-enough' }).success).toBe(false)
    expect(loginSchema.safeParse({ email: 'ops@bloom.test', password: 'short' }).success).toBe(false)
  })
})
