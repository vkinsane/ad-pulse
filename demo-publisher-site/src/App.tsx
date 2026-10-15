import { useState } from 'react'
import { AdSlot } from './components/AdSlot'

type Category = 'Electronics' | 'Fashion' | 'Home & Living' | 'Beauty'

interface Product {
  name: string
  category: Category
  priceRupees: number
  originalPriceRupees: number
  image: string
  imageAlt: string
}

const categories: Category[] = ['Electronics', 'Fashion', 'Home & Living', 'Beauty']

const products: Product[] = [
  { name: 'Studio Wireless Headphones', category: 'Electronics', priceRupees: 2499, originalPriceRupees: 4999, image: 'headphones', imageAlt: 'Black over-ear headphones on a golden yellow background' },
  { name: 'Minimal Desk Lamp', category: 'Home & Living', priceRupees: 899, originalPriceRupees: 1499, image: 'lamp', imageAlt: 'Modern adjustable desk lamp' },
  { name: 'Everyday Running Shoes', category: 'Fashion', priceRupees: 1799, originalPriceRupees: 2999, image: 'sneakers', imageAlt: 'Red running shoe with a white sole' },
  { name: 'The Everyday Accent Chair', category: 'Home & Living', priceRupees: 4299, originalPriceRupees: 6999, image: 'chair', imageAlt: 'Upholstered accent chair with wooden legs' },
  { name: 'Classic Biker Jacket', category: 'Fashion', priceRupees: 2199, originalPriceRupees: 3799, image: 'jacket', imageAlt: 'Black biker jacket with silver zip details' },
  { name: 'Portable Bluetooth Speaker', category: 'Electronics', priceRupees: 1599, originalPriceRupees: 2799, image: 'speaker', imageAlt: 'Portable wireless speaker in a product still life' },
  { name: 'Daily Skincare Essentials', category: 'Beauty', priceRupees: 649, originalPriceRupees: 999, image: 'skincare', imageAlt: 'Skincare bottles arranged with botanical ingredients' },
  { name: 'Everyday Sunglasses', category: 'Fashion', priceRupees: 999, originalPriceRupees: 1599, image: 'sunglasses', imageAlt: 'Classic dark-framed sunglasses' },
]

function discountPercent(product: Product): number {
  return Math.round((1 - product.priceRupees / product.originalPriceRupees) * 100)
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
  const [cartCount, setCartCount] = useState(0)
  const [category, setCategory] = useState<Category | 'All'>('All')
  const [cartOpen, setCartOpen] = useState(false)
  const visibleProducts = products.filter((product) => category === 'All' || product.category === category)

  return (
    <div className="site">
      <div className="promo-strip">A little festive joy, delivered. <span>Free shipping on orders over ₹499</span></div>

      <header className="site-header">
        <div className="site-header-inner">
          <a className="site-logo" href="#" onClick={() => setCategory('All')}>mela<span>.</span></a>
          <nav className="site-nav" aria-label="Product categories">
            {categories.map((item) => <a key={item} href="#products" onClick={() => setCategory(item)}>{item}</a>)}
          </nav>
          <div className="site-header-actions">
            <button type="button" className="cart-button" aria-expanded={cartOpen} aria-controls="cart-summary" onClick={() => setCartOpen((open) => !open)}>
              <CartIcon />
              Cart
              <span className="cart-count" aria-live="polite">{cartCount}</span>
            </button>
            {cartOpen && <div className="cart-summary" id="cart-summary"><strong>{cartCount ? `${cartCount} item${cartCount === 1 ? '' : 's'} in your bag` : 'Your bag is empty'}</strong><p>{cartCount ? 'Thanks for trying Mela! Checkout is not available in this demo.' : 'Find something you love in the collection below.'}</p></div>}
          </div>
        </div>
      </header>

      <div className="banner-slot-wrap">
        <AdSlot slotId={2} width={728} height={90} label="Sponsored" fallbackImageUrl="/images/living-room.jpg" />
      </div>

      <div className="hero-promo">
        <div className="hero-copy">
          <p className="eyebrow">The festive edit · 2026</p>
          <h1>Little upgrades.<br />Everyday joy.</h1>
          <p>Make room for things you love. Fresh finds for your home, your wardrobe, and everything in between.</p>
          <a className="shop-button" href="#products" onClick={() => setCategory('All')}>Shop the collection <span aria-hidden="true">↗</span></a>
          <span className="hero-note">Thoughtfully picked. Festively priced.</span>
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
            {visibleProducts.map((product) => (
              <article className="product-card" key={product.name}>
                <div className="product-tile">
                  <img src={`/images/${product.image}.jpg`} alt={product.imageAlt} width="640" height="640" loading="lazy" decoding="async" />
                  <span className="product-discount">−{discountPercent(product)}%</span>
                </div>
                <div className="product-info">
                  <span className="product-category">{product.category}</span>
                  <h3 className="product-name">{product.name}</h3>
                  <div className="product-price-row">
                    <span className="product-price">₹{product.priceRupees.toLocaleString('en-IN')}</span>
                    <span className="product-price-original">₹{product.originalPriceRupees.toLocaleString('en-IN')}</span>
                  </div>
                  <button type="button" className="add-to-cart" aria-label={`Add ${product.name} to cart`} onClick={() => setCartCount((c) => c + 1)}>
                    Add to cart <span aria-hidden="true">+</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <aside className="sidebar">
          <div className="sidebar-ad-wrap">
            <AdSlot slotId={3} width={300} height={250} label="Advertisement" fallbackImageUrl="/images/headphones.jpg" />
          </div>
          <a className="editorial-card" href="#products" onClick={() => setCategory('Home & Living')}>
            <img src="/images/chair.jpg" alt="A comfortable accent chair for your favourite corner" width="640" height="640" loading="lazy" />
            <div><p className="eyebrow">The home edit</p><h2>Your space,<br />a little softer.</h2><span>Explore home &amp; living ↗</span></div>
          </a>
        </aside>
      </main>

      <footer className="site-footer">
        <div><a className="site-logo" href="#">mela<span>.</span></a><p>Everyday things. A little more joy.</p></div>
        <p className="site-footer-note">A demo storefront powered by AdPulse. Sponsored placements use real ad serving and tracking. Product photography via Unsplash; catalog and offers are illustrative.</p>
      </footer>
    </div>
  )
}

export default App
