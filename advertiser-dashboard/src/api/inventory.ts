import { apiFetch } from './client'
import type { InventorySlot } from './types'

export function listInventorySlots(): Promise<InventorySlot[]> {
  return apiFetch('/api/v1/inventory/slots', { auth: true })
}
