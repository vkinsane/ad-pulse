import {
  HaloSelect,
  HaloSelectContent,
  HaloSelectItem,
  HaloSelectTrailingIndicator,
  HaloSelectTrigger,
  HaloSelectValue,
} from '@/components/ui/halo-select'

export interface SelectOption {
  value: string
  label: string
}

/** Single-select on Cult UI's HaloSelect; values are strings, '' means nothing picked. */
export function Select({
  id,
  value,
  onChange,
  options,
  placeholder,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
}) {
  // HaloSelectTrigger sits inside w-max/w-fit rim wrappers and caps itself at 20rem;
  // stretch every wrapper and lift the cap so it fills the form field.
  return (
    <div className="[&_[data-slot=halo-select-trigger]]:max-w-full [&_div:has([data-slot=halo-select-trigger])]:w-full">
      <HaloSelect
        id={id}
        items={options}
        value={value === '' ? null : value}
        onValueChange={(next) => onChange(next == null ? '' : String(next))}
        placeholder={placeholder}
      >
        <HaloSelectTrigger className="w-full">
          <HaloSelectValue />
          <HaloSelectTrailingIndicator />
        </HaloSelectTrigger>
        <HaloSelectContent>
          {options.map((option, index) => (
            <HaloSelectItem key={option.value} value={option.value} index={index}>
              {option.label}
            </HaloSelectItem>
          ))}
        </HaloSelectContent>
      </HaloSelect>
    </div>
  )
}
