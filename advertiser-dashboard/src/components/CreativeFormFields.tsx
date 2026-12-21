import { useQuery } from '@tanstack/react-query'
import type { FieldErrors, UseFormRegister, UseFormSetValue, UseFormWatch } from 'react-hook-form'
import { listInventorySlots } from '../api/inventory'
import type { CreativeFormValues } from '../lib/creativeForm'
import { CreativePreview } from './CreativePreview'
import { FormField } from './FormField'
import { Select } from './Select'
import { HaloInput } from '@/components/ui/halo-input'

/** The field markup shared by the live (CreativesSection) and staged (StagedCreativeEditor) creative forms. */
export function CreativeFormFields({
  register,
  errors,
  watch,
  setValue,
}: {
  register: UseFormRegister<CreativeFormValues>
  errors: FieldErrors<CreativeFormValues>
  watch: UseFormWatch<CreativeFormValues>
  setValue: UseFormSetValue<CreativeFormValues>
}) {
  const { data: slots } = useQuery({ queryKey: ['inventory-slots'], queryFn: listInventorySlots })

  const width = Number(watch('width'))
  const height = Number(watch('height'))
  const sizeKey = `${width}x${height}`

  // One choice per distinct slot size: a creative serves in every slot of exactly its size,
  // so picking a size (not a slot) is the real decision. Width/height follow from it.
  const sizes = new Map<string, { width: number; height: number; places: string[] }>()
  for (const slot of slots ?? []) {
    const key = `${slot.width}x${slot.height}`
    const entry = sizes.get(key) ?? { width: slot.width, height: slot.height, places: [] }
    entry.places.push(`${slot.publisherName} · ${slot.name}`)
    sizes.set(key, entry)
  }
  const options = [...sizes.entries()].map(([key, size]) => ({
    value: key,
    label: `${size.width}×${size.height} — ${size.places.join(', ')}`,
  }))
  // An older creative may have a size no slot uses any more; keep it visible instead of silently changing it.
  if (slots && width && height && !sizes.has(sizeKey)) {
    options.push({ value: sizeKey, label: `${width}×${height} — no ad space uses this size, so it won't serve` })
  }
  const previewSlot = slots?.find((s) => s.width === width && s.height === height)

  function pickSize(value: string) {
    const [w, h] = value.split('x').map(Number)
    setValue('width', w, { shouldValidate: true })
    setValue('height', h, { shouldValidate: true })
  }

  return (
    <>
      <FormField label="Size" error={errors.width?.message ?? errors.height?.message}>
        <Select value={sizeKey} onChange={pickSize} placeholder={slots ? 'Pick a size' : 'Loading ad spaces…'} options={options} />
      </FormField>
      <FormField label="Headline" error={errors.headline?.message}>
        <HaloInput type="text" placeholder="Shown if the image can't load" {...register('headline')} />
      </FormField>
      <FormField label="Image URL" error={errors.imageUrl?.message}>
        <HaloInput type="text" placeholder="https://…" {...register('imageUrl')} />
      </FormField>
      <FormField label="Click URL (landing page)" error={errors.clickUrl?.message}>
        <HaloInput type="text" placeholder="https://…" {...register('clickUrl')} />
      </FormField>
      <CreativePreview headline={watch('headline') ?? ''} imageUrl={watch('imageUrl') ?? ''} width={width} height={height} slot={previewSlot} />
    </>
  )
}
