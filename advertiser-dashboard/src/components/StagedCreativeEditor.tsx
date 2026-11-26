import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { CreativeRequest } from '../api/types'
import { creativeSchema, type CreativeFormValues, type CreativeSubmitValues } from '../lib/creativeForm'
import { CreativeFormFields } from './CreativeFormFields'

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
    <form className="card creative-form" onSubmit={handleSubmit(onSave)}>
      <CreativeFormFields register={register} errors={errors} watch={watch} setValue={setValue} />
      <div className="form-actions">
        <button type="submit">{editing ? 'Save' : 'Add creative'}</button>
        <button type="button" className="secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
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
    <div className="form-section">
      <div className="section-header">
        <h3>Creatives (optional)</h3>
        {!adding && editingIndex === null && (
          <button type="button" className="secondary" onClick={() => setAdding(true)}>
            Add creative
          </button>
        )}
      </div>

      {value.length > 0 && (
        <div className="table-card">
          <table>
            <thead>
              <tr>
                <th>Headline</th>
                <th className="numeric">Size</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {value.map((creative, index) =>
                editingIndex === index ? null : (
                  <tr key={index}>
                    <td>{creative.headline}</td>
                    <td className="numeric">
                      {creative.width}×{creative.height}
                    </td>
                    <td style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <button type="button" className="secondary" onClick={() => setEditingIndex(index)}>
                        Edit
                      </button>
                      <button type="button" className="secondary danger" onClick={() => remove(index)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}

      {value.length === 0 && !adding && (
        <p className="form-hint">No creatives staged yet — add at least one here, or skip and add them from the campaign page after it's created.</p>
      )}

      {adding && <StagedForm editing={null} onSave={handleSave} onCancel={() => setAdding(false)} />}
      {editingIndex !== null && <StagedForm editing={value[editingIndex]} onSave={handleSave} onCancel={() => setEditingIndex(null)} />}
    </div>
  )
}
