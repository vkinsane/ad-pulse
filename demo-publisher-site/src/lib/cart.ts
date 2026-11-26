import { useCallback, useEffect, useMemo, useState } from 'react'
import { productById, type Product } from '../products'

const STORAGE_KEY = 'mela-cart'
export const FREE_SHIPPING_THRESHOLD = 499
export const SHIPPING_FEE = 49

export interface CartLine {
  product: Product
  quantity: number
}

export interface CartTotals {
  subtotal: number
  shipping: number
  total: number
  itemCount: number
}

function load(): Record<string, number> {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    return typeof parsed === 'object' && parsed ? parsed : {}
  } catch {
    return {}
  }
}

export function computeTotals(lines: CartLine[]): CartTotals {
  const subtotal = lines.reduce((sum, l) => sum + l.product.priceRupees * l.quantity, 0)
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE
  return { subtotal, shipping, total: subtotal + shipping, itemCount: lines.reduce((n, l) => n + l.quantity, 0) }
}

export function useCart() {
  const [quantities, setQuantities] = useState<Record<string, number>>(load)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(quantities))
    } catch {
      // storage blocked -- the cart still works for this page load
    }
  }, [quantities])

  const lines = useMemo<CartLine[]>(
    () =>
      Object.entries(quantities).flatMap(([id, quantity]) => {
        const product = productById(id)
        return product && quantity > 0 ? [{ product, quantity }] : []
      }),
    [quantities],
  )

  const add = useCallback((id: string) => setQuantities((q) => ({ ...q, [id]: (q[id] ?? 0) + 1 })), [])
  const setQuantity = useCallback(
    (id: string, quantity: number) =>
      setQuantities((q) => {
        const { [id]: _removed, ...rest } = q
        return quantity > 0 ? { ...rest, [id]: Math.min(quantity, 10) } : rest
      }),
    [],
  )
  const clear = useCallback(() => setQuantities({}), [])

  return { lines, totals: computeTotals(lines), add, setQuantity, clear }
}
