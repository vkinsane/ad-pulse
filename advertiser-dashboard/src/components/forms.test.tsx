import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm } from 'react-hook-form'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { InventorySlot } from '../api/types'
import type { CreativeFormValues } from '../lib/creativeForm'
import { CreativeFormFields } from './CreativeFormFields'
import { GettingStarted } from './GettingStarted'
import { QueryState } from './QueryState'
import { SegmentedControl } from './SegmentedControl'

const slot = (id: number, name: string, width: number, height: number, publisherName: string): InventorySlot => ({
  id,
  name,
  width,
  height,
  publisherId: id,
  publisherName,
  publisherDomain: 'example.test',
})

function CreativeFields({ width, height }: { width: number; height: number }) {
  const { register, watch, setValue, formState } = useForm<CreativeFormValues>({ defaultValues: { width, height } })
  return <CreativeFormFields register={register} errors={formState.errors} watch={watch} setValue={setValue} />
}

function renderCreativeFields(width: number, height: number) {
  const queryClient = new QueryClient()
  // Seed the inventory query so the component never hits the network.
  queryClient.setQueryData(['inventory-slots'], [
    slot(1, 'sidebar-box', 300, 250, 'The Daily Pulse'),
    slot(2, 'loadgen-banner', 300, 250, 'Loadgen'),
    slot(3, 'homepage-banner', 728, 90, 'The Daily Pulse'),
  ])
  render(
    <QueryClientProvider client={queryClient}>
      <CreativeFields width={width} height={height} />
    </QueryClientProvider>,
  )
}

describe('CreativeFormFields size picker', () => {
  it('groups slots by size and says where the chosen size runs', () => {
    renderCreativeFields(300, 250)
    expect(screen.getByText('300×250 — The Daily Pulse · sidebar-box, Loadgen · loadgen-banner')).toBeInTheDocument()
  })

  it("flags a size no slot uses instead of silently changing it", () => {
    renderCreativeFields(160, 600)
    expect(screen.getByText("160×600 — no ad space uses this size, so it won't serve")).toBeInTheDocument()
  })
})

describe('SegmentedControl', () => {
  it('marks the chosen option and reports clicks', async () => {
    const onChange = vi.fn()
    render(<SegmentedControl label="Metric" options={['Spend', 'Clicks'] as const} value="Spend" onChange={onChange} />)
    expect(screen.getByRole('radio', { name: 'Spend' })).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(screen.getByRole('radio', { name: 'Clicks' }))
    expect(onChange).toHaveBeenCalledWith('Clicks')
  })
})

describe('GettingStarted', () => {
  it('gives a brand-new account a link for every first step', () => {
    render(
      <MemoryRouter>
        <GettingStarted />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: /Create campaign/ })).toHaveAttribute('href', '/campaigns/new')
    expect(screen.getByRole('link', { name: /See the snippet/ })).toHaveAttribute('href', '/sdk')
  })
})

describe('QueryState errors', () => {
  it('explains an unreachable server and retries the failed queries', async () => {
    const queryClient = new QueryClient()
    const refetch = vi.spyOn(queryClient, 'refetchQueries').mockResolvedValue()
    render(
      <QueryClientProvider client={queryClient}>
        <QueryState isLoading={false} error={new TypeError('Failed to fetch')}>
          <p>content</p>
        </QueryState>
      </QueryClientProvider>,
    )
    expect(screen.getByText(/Couldn't reach the AdPulse server/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(refetch).toHaveBeenCalledOnce()
  })
})
