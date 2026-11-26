import type { MultiSelectOption } from '../components/MultiSelectDropdown'

function hourLabel(h: number): string {
  const fmt = (n: number) => {
    const hour = n % 24
    return `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? 'AM' : 'PM'}`
  }
  return `${fmt(h)} – ${fmt(h + 1)}`
}

export const HOUR_OPTIONS: MultiSelectOption<number>[] = Array.from({ length: 24 }, (_, h) => ({ value: h, label: hourLabel(h) }))

export const DEVICE_OPTIONS: MultiSelectOption<string>[] = [
  { value: 'mobile', label: 'Mobile' },
  { value: 'desktop', label: 'Desktop' },
]
