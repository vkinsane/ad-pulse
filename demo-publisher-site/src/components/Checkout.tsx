import { useState, type FormEvent } from 'react'
import type { CartLine, CartTotals } from '../lib/cart'
import { charge, digitsOnly, type PaymentDetails } from '../lib/gateway'
import { formatRupees } from '../lib/money'
import { newOrderId, snapshotLines, type Order } from '../lib/orders'

type Errors = Partial<Record<string, string>>


export function Checkout({
  lines,
  totals,
  onBack,
  onPaid,
}: {
  lines: CartLine[]
  totals: CartTotals
  onBack: () => void
  onPaid: (order: Order) => void
}) {
  const [form, setForm] = useState({ phone: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [status, setStatus] = useState<'idle' | 'processing'>('idle')
  const [paymentError, setPaymentError] = useState<string | null>(null)

  function validate(): Errors {
    const e: Errors = {}
    if (digitsOnly(form.phone).length !== 10) e.phone = 'Enter a 10-digit mobile number'
    return e
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    setPaymentError(null)
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) {
      document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      return
    }

    // Payment form is removed for now: every order goes through the dummy gateway as a test UPI payment.
    const details: PaymentDetails = { method: 'upi', upiId: 'test@upi' }
    setStatus('processing')
    const result = await charge(details, totals.total)
    if (!result.ok) {
      setStatus('idle')
      setPaymentError(result.reason)
      return
    }

    onPaid({
      id: newOrderId(),
      placedAt: new Date().toISOString(),
      transactionId: result.transactionId,
      paymentLabel: 'Test payment',
      phone: digitsOnly(form.phone),
      lines: snapshotLines(lines),
      totals,
    })
  }

  const field = (id: string, label: string, input: React.ReactNode, error?: string) => (
    <label className="co-field" htmlFor={id}>
      <span>{label}</span>
      {input}
      {error && <span className="co-error" role="alert">{error}</span>}
    </label>
  )
  const invalid = (key: string) => (errors[key] ? { 'aria-invalid': true } : {})
  const busy = status === 'processing'

  return (
    <main className="checkout">
      <button type="button" className="back-link" onClick={onBack} disabled={busy}>← Back to shop</button>
      <h1>Checkout</h1>

      <form className="checkout-grid" onSubmit={submit} noValidate>
        <div className="checkout-main">
          <section className="co-section">
            <h2>1. Contact</h2>
            <div className="co-grid">
              <div className="co-span">
                {field('phone', 'Mobile number', <input id="phone" inputMode="numeric" autoComplete="tel" placeholder="10-digit number" maxLength={10} value={form.phone} onChange={(e) => setForm({ phone: digitsOnly(e.target.value) })} {...invalid('phone')} />, errors.phone)}
              </div>
            </div>
          </section>

        </div>

        <aside className="order-summary" aria-label="Order summary">
          <h2>Order summary</h2>
          <ul>
            {lines.map(({ product, quantity }) => (
              <li key={product.id}>
                <img src={`/images/${product.image}.jpg`} alt="" width="52" height="52" />
                <span className="os-name">{product.name}<small>Qty {quantity}</small></span>
                <span>{formatRupees(product.priceRupees * quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="summary-row"><span>Subtotal</span><span>{formatRupees(totals.subtotal)}</span></div>
          <div className="summary-row"><span>Delivery</span><span>{totals.shipping === 0 ? 'Free' : formatRupees(totals.shipping)}</span></div>
          <div className="summary-row summary-total"><span>Total</span><span>{formatRupees(totals.total)}</span></div>
          {paymentError && <div className="payment-error" role="alert">{paymentError}</div>}
          <button type="submit" className="primary-button" disabled={busy}>
            {busy ? 'Processing payment…' : `Pay ${formatRupees(totals.total)}`}
          </button>
        </aside>
      </form>

      {busy && (
        <div className="processing-overlay" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <p>Contacting your bank…</p>
          <small>Please don’t close this page.</small>
        </div>
      )}
    </main>
  )
}
