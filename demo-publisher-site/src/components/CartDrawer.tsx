import { useEffect } from 'react'
import { FREE_SHIPPING_THRESHOLD, type CartLine, type CartTotals } from '../lib/cart'
import { formatRupees } from '../lib/money'

export function CartDrawer({
  open,
  lines,
  totals,
  onClose,
  onSetQuantity,
  onCheckout,
}: {
  open: boolean
  lines: CartLine[]
  totals: CartTotals
  onClose: () => void
  onSetQuantity: (id: string, quantity: number) => void
  onCheckout: () => void
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - totals.subtotal)

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Shopping bag" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h2>Your bag ({totals.itemCount})</h2>
          <button type="button" className="icon-button" aria-label="Close bag" onClick={onClose}>✕</button>
        </div>

        {lines.length === 0 ? (
          <div className="drawer-empty">
            <p>Your bag is empty.</p>
            <button type="button" className="primary-button" onClick={onClose}>Keep shopping</button>
          </div>
        ) : (
          <>
            <ul className="drawer-lines">
              {lines.map(({ product, quantity }) => (
                <li key={product.id} className="drawer-line">
                  <img src={`/images/${product.image}.jpg`} alt={product.imageAlt} width="72" height="72" />
                  <div className="drawer-line-info">
                    <span className="drawer-line-name">{product.name}</span>
                    <span className="drawer-line-price">{formatRupees(product.priceRupees)}</span>
                    <div className="qty">
                      <button type="button" aria-label={`Decrease ${product.name}`} onClick={() => onSetQuantity(product.id, quantity - 1)}>−</button>
                      <span aria-live="polite">{quantity}</span>
                      <button type="button" aria-label={`Increase ${product.name}`} onClick={() => onSetQuantity(product.id, quantity + 1)}>+</button>
                    </div>
                  </div>
                  <button type="button" className="link-remove" onClick={() => onSetQuantity(product.id, 0)}>Remove</button>
                </li>
              ))}
            </ul>

            <div className="drawer-footer">
              <p className="shipping-note">
                {remainingForFree > 0 ? `Add ${formatRupees(remainingForFree)} more for free delivery.` : 'You have free delivery.'}
              </p>
              <div className="summary-row"><span>Subtotal</span><span>{formatRupees(totals.subtotal)}</span></div>
              <div className="summary-row"><span>Delivery</span><span>{totals.shipping === 0 ? 'Free' : formatRupees(totals.shipping)}</span></div>
              <div className="summary-row summary-total"><span>Total</span><span>{formatRupees(totals.total)}</span></div>
              <button type="button" className="primary-button" onClick={onCheckout}>Checkout</button>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
