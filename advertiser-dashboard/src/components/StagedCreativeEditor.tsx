import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { CreativeRequest } from '../api/types'
import { creativeSchema, type CreativeFormValues, type CreativeSubmitValues } from '../lib/creativeForm'
import { CreativeFormFields } from './CreativeFormFields'
import { DataTable, Td, Th } from './DataTable'
import { Section } from './Page'
import { Button } from '@/components/ui/button'
import { HaloCard } from '@/components/ui/halo-card'

/**
 * Creative editing for a campaign that doesn't have an id yet -- a creative
 * needs a real campaignId (FK), so nothing here touches the network. It
 * just accumulates CreativeRequest objects in the parent's state; the
 * parent POSTs them for real right after the campaign itself is created.
 */
function StagedForm({
  editing,
  onSave,
  onCancel,
}: {
  editing: CreativeRequest | null
  onSave: (values: CreativeSubmitValues) => void
  onCancel: () => void
}) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreativeFormValues, unknown, CreativeSubmitValues>({
    resolver: zodResolver(creativeSchema),
    defaultValues: editing ?? { width: 300, height: 250 },
  })

  return (
    <HaloCard interactive={false} className="mt-4" aria-label={editing ? 'Edit creative' : 'New creative'}>
      <form className="flex flex-col gap-5" onSubmit={handleSubmit(onSave)}>
        <CreativeFormFields register={register} errors={errors} watch={watch} setValue={setValue} />
        <div className="flex gap-2">
          <Button type="submit">{editing ? 'Save' : 'Add creative'}</Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </HaloCard>
  )
}

export function StagedCreativeEditor({ value, onChange }: { value: CreativeRequest[]; onChange: (list: CreativeRequest[]) => void }) {
  const [adding, setAdding] = useState(false)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)

  function handleSave(creative: CreativeSubmitValues) {
    if (editingIndex !== null) {
      const next = [...value]
      next[editingIndex] = creative
      onChange(next)
      setEditingIndex(null)
    } else {
      onChange([...value, creative])
      setAdding(false)
    }
  }

  function remove(index: number) {
    onChange(value.filter((_, i) => i !== index))
  }

  return (
    <Section
      title="Creatives (optional)"
      description="Staged here, saved right after the campaign is created."
      action={
        !adding &&
        editingIndex === null && (
          <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
            Add creative
          </Button>
        )
      }
    >
      {value.length > 0 && (
        <DataTable>
          <thead>
            <tr>
              <Th>Headline</Th>
              <Th numeric>Size</Th>
              <Th>
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {value.map((creative, index) =>
              editingIndex === index ? null : (
                <tr key={index} className="border-b last:border-0">
                  <Td className="font-medium">{creative.headline}</Td>
                  <Td numeric>
                    {creative.width}×{creative.height}
                  </Td>
                  <Td>
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setEditingIndex(index)}>
                        Edit
                      </Button>
                      {/* Not saved yet, so nothing is lost: one click, no confirm. */}
                      <Button variant="ghost" size="sm" onClick={() => remove(index)}>
                        Remove
                      </Button>
                    </div>
                  </Td>
                </tr>
              ),
            )}
          </tbody>
        </DataTable>
      )}

      {value.length === 0 && !adding && (
        <p className="text-sm text-muted-foreground">No creatives staged yet. Add at least one here, or skip and add them from the campaign page after it's created.</p>
      )}

      {adding && <StagedForm editing={null} onSave={handleSave} onCancel={() => setAdding(false)} />}
      {editingIndex !== null && <StagedForm editing={value[editingIndex]} onSave={handleSave} onCancel={() => setEditingIndex(null)} />}
    </Section>
  )
}
