import type { CartLine, CartTotals } from './cart'

export interface Order {
  id: string
  placedAt: string
  transactionId: string
  paymentLabel: string
  phone: string
  lines: { name: string; image: string; quantity: number; priceRupees: number }[]
  totals: CartTotals
}

const KEY = 'mela-last-order'

export function newOrderId(): string {
  return `MELA-${Date.now().toString(36).toUpperCase()}`
}

export function snapshotLines(lines: CartLine[]): Order['lines'] {
  return lines.map((l) => ({ name: l.product.name, image: l.product.image, quantity: l.quantity, priceRupees: l.product.priceRupees }))
}

export function saveOrder(order: Order): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(order))
  } catch {
    // non-essential: confirmation still renders from memory
  }
}
