import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { createCreative, deleteCreative, listCreatives, updateCreative } from '../api/creatives'
import { ApiError } from '../api/client'
import type { CreativeResponse } from '../api/types'
import { FormField } from './FormField'
import { QueryState } from './QueryState'
import { StatusBadge } from './StatusBadge'

const schema = z.object({
  headline: z.string().min(1, 'Required'),
  imageUrl: z.string().min(1, 'Required'),
  clickUrl: z.string().min(1, 'Required'),
  width: z.coerce.number().int().positive('Must be greater than 0'),
  height: z.coerce.number().int().positive('Must be greater than 0'),
})
// z.coerce makes the schema's input type (pre-coercion, what useForm's
// generic needs) differ from its output type (post-coercion, what the
// resolver actually hands the submit callback) -- z.input here, not
// z.infer, is what keeps that distinction type-safe end to end.
type FormValues = z.input<typeof schema>
type SubmitValues = z.output<typeof schema>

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
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, SubmitValues>({
    resolver: zodResolver(schema),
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
    <form className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }} onSubmit={handleSubmit((v) => mutation.mutate(v))}>
      <FormField label="Headline" error={errors.headline?.message}>
        <input type="text" {...register('headline')} />
      </FormField>
      <FormField label="Image URL" error={errors.imageUrl?.message}>
        <input type="text" {...register('imageUrl')} />
      </FormField>
      <FormField label="Click URL (landing page)" error={errors.clickUrl?.message}>
        <input type="text" {...register('clickUrl')} />
      </FormField>
      <div style={{ display: 'flex', gap: 10 }}>
        <FormField label="Width" error={errors.width?.message}>
          <input type="number" {...register('width')} />
        </FormField>
        <FormField label="Height" error={errors.height?.message}>
          <input type="number" {...register('height')} />
        </FormField>
      </div>
      {formError && <p className="form-error">{formError}</p>}
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" disabled={isSubmitting || mutation.isPending}>
          {editing ? 'Save' : 'Add creative'}
        </button>
        <button type="button" className="secondary" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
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
    <div className="section">
      <div className="section-header">
        <h2>Creatives</h2>
        {!adding && !editingId && (
          <button type="button" onClick={() => setAdding(true)}>
            Add creative
          </button>
        )}
      </div>

      <QueryState isLoading={isLoading} error={error} isEmpty={!adding && creatives?.length === 0} emptyMessage="No creatives yet.">
        <div className="table-card">
          <table>
            <thead>
              <tr>
                <th>Headline</th>
                <th>Size</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {creatives?.map((creative) =>
                editingId === creative.id ? null : (
                  <tr key={creative.id}>
                    <td>{creative.headline}</td>
                    <td className="numeric">
                      {creative.width}×{creative.height}
                    </td>
                    <td>
                      <StatusBadge status={creative.status} />
                    </td>
                    <td style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="secondary" onClick={() => setEditingId(creative.id)}>
                        Edit
                      </button>
                      <button type="button" className="secondary danger" onClick={() => remove.mutate(creative.id)} disabled={remove.isPending}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </QueryState>

      {adding && <CreativeForm campaignId={campaignId} editing={null} onDone={() => setAdding(false)} />}
      {editingCreative && <CreativeForm campaignId={campaignId} editing={editingCreative} onDone={() => setEditingId(null)} />}
    </div>
  )
}
