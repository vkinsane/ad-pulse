import { formatRupees } from '../lib/money'
import type { Order } from '../lib/orders'

export function OrderConfirmation({ order, onContinue }: { order: Order; onContinue: () => void }) {
  const placed = new Date(order.placedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

  return (
    <main className="confirmation">
      <div className="confirmation-check" aria-hidden="true">✓</div>
      <h1>Thank you for your order!</h1>
      <p className="confirmation-lead">Your payment was successful and your order is confirmed. We'll send order updates to +91 {order.phone}.</p>

      <div className="confirmation-card">
        <dl className="confirmation-meta">
          <div><dt>Order number</dt><dd>{order.id}</dd></div>
          <div><dt>Placed</dt><dd>{placed}</dd></div>
          <div><dt>Paid with</dt><dd>{order.paymentLabel}</dd></div>
          <div><dt>Transaction</dt><dd>{order.transactionId}</dd></div>
        </dl>

        <ul className="confirmation-lines">
          {order.lines.map((l) => (
            <li key={l.name}>
              <img src={`/images/${l.image}.jpg`} alt="" width="52" height="52" />
              <span className="os-name">{l.name}<small>Qty {l.quantity}</small></span>
              <span>{formatRupees(l.priceRupees * l.quantity)}</span>
            </li>
          ))}
        </ul>

        <div className="summary-row"><span>Subtotal</span><span>{formatRupees(order.totals.subtotal)}</span></div>
        <div className="summary-row"><span>Delivery</span><span>{order.totals.shipping === 0 ? 'Free' : formatRupees(order.totals.shipping)}</span></div>
        <div className="summary-row summary-total"><span>Total paid</span><span>{formatRupees(order.totals.total)}</span></div>

        <p className="confirmation-eta">Estimated delivery in 3–5 days.</p>
      </div>

      <button type="button" className="primary-button confirmation-cta" onClick={onContinue}>Continue shopping</button>
    </main>
  )
}
