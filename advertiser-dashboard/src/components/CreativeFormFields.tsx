import type { FieldErrors, UseFormRegister } from 'react-hook-form'
import type { CreativeFormValues } from '../lib/creativeForm'
import { FormField } from './FormField'

/** The field markup shared by the live (CreativesSection) and staged (StagedCreativeEditor) creative forms. */
export function CreativeFormFields({
  register,
  errors,
}: {
  register: UseFormRegister<CreativeFormValues>
  errors: FieldErrors<CreativeFormValues>
}) {
  return (
    <>
      <FormField label="Headline" error={errors.headline?.message}>
        <input type="text" {...register('headline')} />
      </FormField>
      <FormField label="Image URL" error={errors.imageUrl?.message}>
        <input type="text" {...register('imageUrl')} />
      </FormField>
      <FormField label="Click URL (landing page)" error={errors.clickUrl?.message}>
        <input type="text" {...register('clickUrl')} />
      </FormField>
      <div className="form-grid-2">
        <FormField label="Width" error={errors.width?.message}>
          <input type="number" {...register('width')} />
        </FormField>
        <FormField label="Height" error={errors.height?.message}>
          <input type="number" {...register('height')} />
        </FormField>
      </div>
    </>
  )
}
