import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '@/components/ui/button'
import { CodeBlock, KeyField } from './CodeBlock'
import { ConfirmButton } from './ConfirmButton'
import { PipelineFlow } from './PipelineFlow'
import { QueryState } from './QueryState'

describe('Button', () => {
  it('disables itself and swaps the label while loading', () => {
    render(
      <Button loading loadingText="Saving…">
        Save
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Saving…' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })

  it('stays clickable when idle', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Save</Button>)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(onClick).toHaveBeenCalledOnce()
  })
})

describe('ConfirmButton', () => {
  it('needs a second click before running the action', async () => {
    const onConfirm = vi.fn()
    render(<ConfirmButton onConfirm={onConfirm}>Delete</ConfirmButton>)
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Click again to delete' }))
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it('turns destructive when armed even if the caller picked another variant', async () => {
    render(
      <ConfirmButton variant="ghost" onConfirm={() => {}}>
        Delete
      </ConfirmButton>,
    )
    const button = screen.getByRole('button', { name: 'Delete' })
    expect(button).toHaveAttribute('data-variant', 'ghost')
    await userEvent.click(button)
    expect(screen.getByRole('button', { name: 'Click again to delete' })).toHaveAttribute('data-variant', 'destructive')
  })

  it('disarms when focus moves away', async () => {
    const onConfirm = vi.fn()
    render(
      <>
        <ConfirmButton onConfirm={onConfirm}>Delete</ConfirmButton>
        <button type="button">Elsewhere</button>
      </>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
    expect(onConfirm).not.toHaveBeenCalled()
  })
})

describe('CodeBlock and KeyField', () => {
  it('copies the snippet when the block or its button is clicked', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    render(<CodeBlock code="<div data-adpulse-slot=&quot;2&quot;></div>" />)
    await user.click(screen.getByText(/data-adpulse-slot/))
    expect(writeText).toHaveBeenLastCalledWith('<div data-adpulse-slot="2"></div>')
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument()
  })

  it('copies a key from its copy button', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    render(<KeyField label="Publishable key" value="pk_test_dailypulse" />)
    await user.click(screen.getByRole('button', { name: 'Copy publishable key' }))
    expect(writeText).toHaveBeenLastCalledWith('pk_test_dailypulse')
  })
})

describe('PipelineFlow', () => {
  it('turns every card into a working link or button', async () => {
    const onClick = vi.fn()
    render(
      <MemoryRouter>
        <PipelineFlow
          chip="AdPulse"
          items={[
            { title: 'Campaigns', description: 'd', icon: null, accent: '#fff', to: '/campaigns' },
            { title: 'SDK', description: 'd', icon: null, accent: '#fff', to: '/sdk' },
            { title: 'Live', description: 'd', icon: null, accent: '#fff', onClick },
          ]}
        />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: /Campaigns/ })).toHaveAttribute('href', '/campaigns')
    await userEvent.click(screen.getByRole('button', { name: /Live/ }))
    expect(onClick).toHaveBeenCalledOnce()
  })
})

describe('QueryState', () => {
  it('shows a skeleton while loading, faded in only after a short delay', () => {
    vi.useFakeTimers()
    render(
      <QueryState isLoading error={null}>
        <p>content</p>
      </QueryState>,
    )
    const skeleton = screen.getByRole('status', { name: 'Loading' })
    expect(skeleton).toHaveClass('opacity-0')
    act(() => vi.advanceTimersByTime(250))
    expect(skeleton).toHaveClass('opacity-100')
    expect(screen.queryByText('content')).not.toBeInTheDocument()
    vi.useRealTimers()
  })

  it('offers a next step instead of a dead-end empty state', () => {
    render(
      <QueryState isLoading={false} error={null} isEmpty emptyMessage="No campaigns yet." emptyAction={<button type="button">Create campaign</button>}>
        <p>content</p>
      </QueryState>,
    )
    expect(screen.getByText('No campaigns yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create campaign' })).toBeInTheDocument()
    expect(screen.queryByText('content')).not.toBeInTheDocument()
  })
})
