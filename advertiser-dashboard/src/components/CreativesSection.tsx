import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { createCreative, deleteCreative, listCreatives, updateCreative } from '../api/creatives'
import { ApiError } from '../api/client'
import type { CreativeResponse } from '../api/types'
import { creativeSchema, type CreativeFormValues as FormValues, type CreativeSubmitValues as SubmitValues } from '../lib/creativeForm'
import { CreativeFormFields } from './CreativeFormFields'
import { QueryState } from './QueryState'
import { StatusBadge } from './StatusBadge'
import { Section } from './Page'
import { FormError } from './QueryState'
import { Button } from '@/components/ui/button'
import { HaloCard } from '@/components/ui/halo-card'
import { ArtCompose } from './LoopArt'
import { ConfirmButton } from './ConfirmButton'

function CreativeForm({
  campaignId,
  editing,
  onDone,
}: {
  campaignId: number
  editing: CreativeResponse | null
  onDone: () => void
}) {
  const queryClient = useQueryClient()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, SubmitValues>({
    resolver: zodResolver(creativeSchema),
    defaultValues: editing
      ? { headline: editing.headline, imageUrl: editing.imageUrl, clickUrl: editing.clickUrl, width: editing.width, height: editing.height }
      : { width: 300, height: 250 },
  })

  const mutation = useMutation({
    mutationFn: (body: SubmitValues) => (editing ? updateCreative(editing.id, body) : createCreative(campaignId, body)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['creatives', campaignId] })
      onDone()
    },
    onError: (err) => setFormError(err instanceof ApiError ? err.problem.detail ?? err.message : 'Save failed'),
  })

  return (
    <HaloCard interactive={false} className="mt-4" aria-label={editing ? 'Edit creative' : 'New creative'}>
      <form className="flex flex-col gap-5" onSubmit={handleSubmit((v) => mutation.mutate(v))}>
        <CreativeFormFields register={register} errors={errors} watch={watch} setValue={setValue} />
        {formError && <FormError>{formError}</FormError>}
        <div className="flex gap-2">
          <Button type="submit" loading={isSubmitting || mutation.isPending} loadingText="Saving…">
            {editing ? 'Save' : 'Add creative'}
          </Button>
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </HaloCard>
  )
}

/** The ad image at its own aspect ratio; a broken URL falls back to the headline so the card never looks empty. */
function CreativeThumb({ creative }: { creative: CreativeResponse }) {
  const [broken, setBroken] = useState(false)
  if (broken) {
    return <span className="px-4 text-center text-sm text-muted-foreground">Image didn't load · {creative.headline}</span>
  }
  // A box at the slot's own shape (wide banners fill the width, boxes fill the height),
  // with the image cropped into it -- how the SDK actually renders the ad.
  const wide = creative.width / creative.height > 2
  return (
    <span
      className={`block overflow-hidden rounded ${wide ? 'w-full' : 'h-full'}`}
      style={{ aspectRatio: `${creative.width} / ${creative.height}` }}
    >
      <img src={creative.imageUrl} alt={creative.headline} loading="lazy" onError={() => setBroken(true)} className="size-full object-cover" />
    </span>
  )
}

export function CreativesSection({ campaignId }: { campaignId: number }) {
  const queryClient = useQueryClient()
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)

  const { data: creatives, isLoading, error } = useQuery({
    queryKey: ['creatives', campaignId],
    queryFn: () => listCreatives(campaignId),
  })

  const remove = useMutation({
    mutationFn: (id: number) => deleteCreative(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['creatives', campaignId] }),
  })
  const removeError = remove.error instanceof ApiError ? remove.error.problem.detail ?? remove.error.message : remove.error ? 'Delete failed' : null

  const editingCreative = creatives?.find((c) => c.id === editingId) ?? null

  return (
    <Section
      id="creatives"
      title="Creatives"
      description="Ads in this campaign. Each one serves in slots of exactly its size."
      action={
        // When there are none, the empty state carries the one "Add creative" button.
        !adding && !editingId && (creatives?.length ?? 0) > 0 && (
          <Button size="sm" onClick={() => setAdding(true)}>
            Add creative
          </Button>
        )
      }
    >
      <QueryState isLoading={isLoading} error={error} isEmpty={!adding && creatives?.length === 0} emptyMessage="No creatives yet. Add one so this campaign has something to show."
        emptyArt={<ArtCompose className="size-16" />}
        emptyAction={
          <Button size="sm" onClick={() => setAdding(true)}>
            Add creative
          </Button>
        }
      >
        {creatives && creatives.length > 0 && (
          // Cards with the real image: what's running matters more than its headline text.
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {creatives.map((creative) =>
              editingId === creative.id ? null : (
                <li key={creative.id} className="flex flex-col overflow-hidden rounded-xl border bg-background">
                  <button
                    type="button"
                    title="Click to edit"
                    aria-label={`Edit ${creative.headline}`}
                    className="grid h-40 place-items-center overflow-hidden bg-secondary/40 p-3 transition-colors hover:bg-secondary/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    onClick={() => {
                      setAdding(false)
                      setEditingId(creative.id)
                    }}
                  >
                    <CreativeThumb creative={creative} />
                  </button>
                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <p className="font-medium leading-snug">{creative.headline}</p>
                    <div className="mt-auto flex flex-wrap items-center gap-2">
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {creative.width}×{creative.height}
                      </span>
                      <StatusBadge status={creative.status} />
                      <span className="ml-auto flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setEditingId(creative.id)}>
                          Edit
                        </Button>
                        <ConfirmButton size="sm" variant="ghost" onConfirm={() => remove.mutate(creative.id)} disabled={remove.isPending}>
                          Delete
                        </ConfirmButton>
                      </span>
                    </div>
                  </div>
                </li>
              ),
            )}
          </ul>
        )}
      </QueryState>

      {removeError && (
        <div className="mt-3">
          <FormError>{removeError}</FormError>
        </div>
      )}
      {adding && <CreativeForm campaignId={campaignId} editing={null} onDone={() => setAdding(false)} />}
      {editingCreative && <CreativeForm campaignId={campaignId} editing={editingCreative} onDone={() => setEditingId(null)} />}
    </Section>
  )
}
