import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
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
  // Serving fills a slot with a creative of exactly the same dimensions.
  const matching = slots?.filter((s) => s.width === width && s.height === height) ?? []
  const [pickedSlotId, setPickedSlotId] = useState<number | null>(null)
  const previewSlot = matching.find((s) => s.id === pickedSlotId) ?? matching[0]
  const selectedSlot = previewSlot?.id ?? ''

  function pickSlot(value: string) {
    const slot = slots?.find((s) => s.id === Number(value))
    if (!slot) return
    setPickedSlotId(slot.id)
    setValue('width', slot.width, { shouldValidate: true })
    setValue('height', slot.height, { shouldValidate: true })
  }

  return (
    <>
      <FormField label="Ad space (inventory)">
        <Select
          value={String(selectedSlot)}
          onChange={pickSlot}
          placeholder="Custom size — pick a slot to fill its dimensions"
          options={(slots ?? []).map((slot) => ({ value: String(slot.id), label: `${slot.publisherName} · ${slot.name} (${slot.width}×${slot.height})` }))}
        />
      </FormField>
      <p className="-mt-2 text-xs text-muted-foreground">
        {matching.length > 0
          ? `This creative (${width}×${height}) will be eligible to serve in: ${matching.map((s) => `${s.publisherName} / ${s.name}`).join(', ')}.`
          : slots
            ? `No ad space currently has a ${width || '?'}×${height || '?'} size, so this creative would not be served anywhere.`
            : 'Loading ad spaces…'}
      </p>
      <FormField label="Headline" error={errors.headline?.message}>
        <HaloInput type="text" {...register('headline')} />
      </FormField>
      <FormField label="Image URL" error={errors.imageUrl?.message}>
        <HaloInput type="text" {...register('imageUrl')} />
      </FormField>
      <FormField label="Click URL (landing page)" error={errors.clickUrl?.message}>
        <HaloInput type="text" {...register('clickUrl')} />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField label="Width" error={errors.width?.message}>
          <HaloInput type="number" {...register('width')} />
        </FormField>
        <FormField label="Height" error={errors.height?.message}>
          <HaloInput type="number" {...register('height')} />
        </FormField>
      </div>
      <CreativePreview headline={watch('headline') ?? ''} imageUrl={watch('imageUrl') ?? ''} width={width} height={height} slot={previewSlot} />
    </>
  )
}
