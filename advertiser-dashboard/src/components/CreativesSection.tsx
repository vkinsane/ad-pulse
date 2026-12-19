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
import { DataTable, Td, Th } from './DataTable'
import { Section } from './Page'
import { FormError } from './QueryState'
import { Button } from '@/components/ui/button'
import { HaloCard } from '@/components/ui/halo-card'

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

  const editingCreative = creatives?.find((c) => c.id === editingId) ?? null

  return (
    <Section
      id="creatives"
      title="Creatives"
      description="Ads in this campaign. Each one serves in slots of exactly its size."
      action={
        !adding && !editingId && (
          <Button size="sm" onClick={() => setAdding(true)}>
            Add creative
          </Button>
        )
      }
    >
      <QueryState isLoading={isLoading} error={error} isEmpty={!adding && creatives?.length === 0} emptyMessage="No creatives yet.">
        {creatives && creatives.length > 0 && (
          <DataTable>
            <thead>
              <tr>
                <Th>Headline</Th>
                <Th>Size</Th>
                <Th>Status</Th>
                <Th>
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody>
              {creatives.map((creative) =>
                editingId === creative.id ? null : (
                  <tr
                    key={creative.id}
                    className="cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/40"
                    title="Click to edit"
                    onClick={() => {
                      setAdding(false)
                      setEditingId(creative.id)
                    }}
                  >
                    <Td className="font-medium">{creative.headline}</Td>
                    <Td className="tabular-nums">
                      {creative.width}×{creative.height}
                    </Td>
                    <Td>
                      <StatusBadge status={creative.status} />
                    </Td>
                    <Td onClick={(event) => event.stopPropagation()} className="cursor-default">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => setEditingId(creative.id)}>
                          Edit
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => remove.mutate(creative.id)} disabled={remove.isPending}>
                          Delete
                        </Button>
                      </div>
                    </Td>
                  </tr>
                ),
              )}
            </tbody>
          </DataTable>
        )}
      </QueryState>

      {adding && <CreativeForm campaignId={campaignId} editing={null} onDone={() => setAdding(false)} />}
      {editingCreative && <CreativeForm campaignId={campaignId} editing={editingCreative} onDone={() => setEditingId(null)} />}
    </Section>
  )
}
