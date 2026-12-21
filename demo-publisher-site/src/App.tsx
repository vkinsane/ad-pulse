import { useRef, useState, type CSSProperties } from 'react'
import { AdSlot } from './components/AdSlot'
import { CartDrawer } from './components/CartDrawer'
import { NativeAdCard } from './components/NativeAdCard'
import { Checkout } from './components/Checkout'
import { OrderConfirmation } from './components/OrderConfirmation'
import { useCart } from './lib/cart'
import { formatRupees } from './lib/money'
import { useCountdown, useRotation, useScrollReveal } from './lib/motion'
import { saveOrder, type Order } from './lib/orders'
import { categories, products, type Category, type Product } from './products'

function discountPercent(product: Product): number {
  return Math.round((1 - product.priceRupees / product.originalPriceRupees) * 100)
}

const PROMOS = [
  'A little festive joy, delivered.',
  'Free shipping on orders over ₹499',
  'Easy 7-day returns on everything',
]

// The festive edit runs to the end of the year, so the countdown always has something to count.
const SALE_ENDS = new Date(new Date().getFullYear(), 11, 31, 23, 59, 59)

// The Daily Pulse's in-feed slot (300x250, created by tools/seed). Override for a fresh database.
const NATIVE_SLOT_ID = Number(import.meta.env.VITE_ADPULSE_NATIVE_SLOT ?? 4)
// Third position: inside the first row on desktop, so it's seen, but never the first thing.
const NATIVE_AFTER = 2

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function SaleCountdown() {
  const left = useCountdown(SALE_ENDS)
  if (!left) return <span className="hero-note">Thoughtfully picked. Festively priced.</span>
  return (
    <p className="sale-countdown" aria-label={`Festive prices end in ${left.days} days and ${left.hours} hours`}>
      <span aria-hidden="true" className="sale-dot" />
      Festive prices end in
      <span className="sale-clock" aria-hidden="true">
        {left.days > 0 && <b>{left.days}d</b>}
        <b>{pad(left.hours)}</b>:<b>{pad(left.minutes)}</b>:<b key={left.seconds} className="tick">{pad(left.seconds)}</b>
      </span>
    </p>
  )
}

function CartIcon() {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="21" r="1" />
      <circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
    </svg>
  )
}

function App() {
  const cart = useCart()
  const [view, setView] = useState<'shop' | 'checkout' | 'confirmation'>('shop')
  const [order, setOrder] = useState<Order | null>(null)
  const [justAdded, setJustAdded] = useState<string | null>(null)
  const [category, setCategory] = useState<Category | 'All'>('All')
  const [cartOpen, setCartOpen] = useState(false)
  const [toast, setToast] = useState<Product | null>(null)
  // Long enough to read and reach "View bag"; hovering the toast holds it open.
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  function hideToastLater(ms = 4500) {
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), ms)
  }
  const promo = useRotation(PROMOS.length, 4000)
  useScrollReveal(`${view}:${category}`)

  function goTo(next: 'shop' | 'checkout' | 'confirmation') {
    setView(next)
    setCartOpen(false)
    window.scrollTo({ top: 0 })
  }

  function addToCart(product: Product) {
    cart.add(product.id)
    setJustAdded(product.id)
    setTimeout(() => setJustAdded((id) => (id === product.id ? null : id)), 1200)
    setToast(product)
    hideToastLater()
  }

  function handlePaid(placed: Order) {
    saveOrder(placed)
    setOrder(placed)
    cart.clear()
    goTo('confirmation')
  }

  const visibleProducts = products.filter((product) => category === 'All' || product.category === category)

  function renderProduct(product: Product, i: number) {
    return (
      <article className="product-card" key={product.id} data-reveal style={{ '--i': i % 3 } as CSSProperties}>
        <div className="product-tile">
          <img src={`/images/${product.image}.jpg`} alt={product.imageAlt} width="640" height="640" loading="lazy" decoding="async" />
          <span className="product-discount">−{discountPercent(product)}%</span>
        </div>
        <div className="product-info">
          <span className="product-category">{product.category}</span>
          <h3 className="product-name">{product.name}</h3>
          <div className="product-price-row">
            <span className="product-price">{formatRupees(product.priceRupees)}</span>
            <span className="product-price-original">{formatRupees(product.originalPriceRupees)}</span>
          </div>
          <button type="button" className={`add-to-cart${justAdded === product.id ? ' is-added' : ''}`} aria-label={`Add ${product.name} to cart`} onClick={() => addToCart(product)}>
            {justAdded === product.id ? 'Added ✓' : 'Add to cart'} <span aria-hidden="true">{justAdded === product.id ? '' : '+'}</span>
          </button>
        </div>
      </article>
    )
  }

  return (
    <div className="site">
      {/* One message at a time, cross-fading. Keyed so each change replays the entrance animation. */}
      <div className="promo-strip">
        <span key={promo} className="promo-message">{PROMOS[promo]}</span>
      </div>

      <header className="site-header">
        <div className="site-header-inner">
          <a className="site-logo" href="#" onClick={() => { setCategory('All'); goTo('shop') }}>mela<span>.</span></a>
          <nav className="site-nav" aria-label="Product categories">
            {categories.map((item) => <a key={item} href="#products" onClick={() => setCategory(item)}>{item}</a>)}
          </nav>
          <div className="site-header-actions">
            <button type="button" className="cart-button" aria-haspopup="dialog" onClick={() => setCartOpen(true)}>
              <CartIcon />
              Cart
              {/* Keyed on the count so every add replays the bump. */}
              <span key={cart.totals.itemCount} className="cart-count" aria-live="polite">{cart.totals.itemCount}</span>
            </button>
          </div>
        </div>
      </header>

      <CartDrawer
        open={cartOpen}
        lines={cart.lines}
        totals={cart.totals}
        onClose={() => setCartOpen(false)}
        onSetQuantity={cart.setQuantity}
        onCheckout={() => goTo('checkout')}
      />

      {view === 'checkout' && (cart.lines.length > 0 ? (
        <Checkout lines={cart.lines} totals={cart.totals} onBack={() => goTo('shop')} onPaid={handlePaid} />
      ) : (
        <main className="checkout"><p>Your bag is empty.</p><button type="button" className="primary-button" onClick={() => goTo('shop')}>Back to shop</button></main>
      ))}
      {view === 'confirmation' && order && <OrderConfirmation order={order} onContinue={() => goTo('shop')} />}

      {view === 'shop' && (<>
      <div className="banner-slot-wrap">
        <AdSlot slotId={2} width={728} height={90} label="Sponsored" fallbackImageUrl="/images/living-room.jpg" />
      </div>

      <div className="hero-promo">
        <div className="hero-copy">
          <p className="eyebrow">The festive edit · 2026</p>
          <h1>Little upgrades.<br />Everyday joy.</h1>
          <p>Make room for things you love. Fresh finds for your home, your wardrobe, and everything in between.</p>
          <a className="shop-button" href="#products" onClick={() => setCategory('All')}>Shop the collection <span aria-hidden="true">↗</span></a>
          <SaleCountdown />
        </div>
        <div className="hero-photo">
          <img src="/images/living-room.jpg" alt="A sunlit living room with a cream sofa, warm wood furniture, and soft neutral textures" width="1200" height="900" fetchPriority="high" />
          <div className="hero-photo-caption"><span>Good living starts here</span><strong>Make yourself at home.</strong></div>
        </div>
      </div>

      <div className="store-benefits"><span><b aria-hidden="true">↗</b> Free delivery over ₹499</span><span><b aria-hidden="true">↺</b> Easy 7-day returns</span><span><b aria-hidden="true">✓</b> Fresh finds, every season</span></div>

      <main className="site-body">
        <section id="products" className="catalog">
          <div className="catalog-heading"><div><p className="eyebrow">Good finds. Great prices.</p><h2 className="section-title">Your next favourite</h2></div><span>{visibleProducts.length} finds</span></div>
          <div className="category-filters" aria-label="Filter products">
            {(['All', ...categories] as const).map((item) => <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)}>{item === 'All' ? 'All finds' : item}</button>)}
          </div>
          <div className="product-grid">
            {/* The native card is a keyed sibling, so React keeps it mounted when filters reorder the grid:
                no re-serve (and no second impression) on every click. */}
            {[
              ...visibleProducts.slice(0, NATIVE_AFTER).map(renderProduct),
              <NativeAdCard key="native" slotId={NATIVE_SLOT_ID} />,
              ...visibleProducts.slice(NATIVE_AFTER).map((product, i) => renderProduct(product, i + NATIVE_AFTER)),
            ]}
          </div>
        </section>

        <aside className="sidebar">
          <div className="sidebar-ad-wrap">
            <AdSlot slotId={3} width={300} height={250} label="Advertisement" fallbackImageUrl="/images/headphones.jpg" />
          </div>
          <a className="editorial-card" data-reveal href="#products" onClick={() => setCategory('Home & Living')}>
            <img src="/images/chair.jpg" alt="A comfortable accent chair for your favourite corner" width="640" height="640" loading="lazy" />
            <div><p className="eyebrow">The home edit</p><h2>Your space,<br />a little softer.</h2><span>Explore home &amp; living ↗</span></div>
          </a>
        </aside>
      </main>

      </>)}

      {toast && (
        <div className="toast" role="status" onMouseEnter={() => clearTimeout(toastTimer.current)} onMouseLeave={() => hideToastLater(1500)}>
          <img src={`/images/${toast.image}.jpg`} alt="" width="40" height="40" />
          <span><b>Added to bag</b>{toast.name}</span>
          <button type="button" onClick={() => { setToast(null); setCartOpen(true) }}>View bag</button>
        </div>
      )}

      <footer className="site-footer">
        <div><a className="site-logo" href="#">mela<span>.</span></a><p>Everyday things. A little more joy.</p></div>
        <p className="site-footer-note">A demo storefront powered by AdPulse. Sponsored placements use real ad serving and tracking. Product photography via Unsplash; catalog and offers are illustrative.</p>
      </footer>
    </div>
  )
}

export default App
