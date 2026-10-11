import { AdSlot } from './components/AdSlot'

function App() {
  return (
    <div className="site">
      <header className="site-header">
        <div className="site-header-inner">
          <span className="site-logo">The Daily Pulse</span>
          <nav className="site-nav">
            <a href="#">Home</a>
            <a href="#">Markets</a>
            <a href="#">Culture</a>
            <a href="#">Shopping</a>
          </nav>
        </div>
      </header>

      <div className="banner-slot-wrap">
        <AdSlot slotId={2} width={728} height={90} label="Sponsored" />
      </div>

      <main className="site-body">
        <article className="article">
          <span className="article-kicker">Shopping</span>
          <h1>Five Festive-Season Deals Worth Clearing Your Cart For</h1>
          <p className="article-byline">By Staff Reporter · October 11, 2026</p>

          <p>
            With the festive season in full swing, shoppers across the country are finding that this year's
            discounts run deeper and last longer than usual. Retailers who spent the last two quarters
            rebuilding inventory are now racing to clear shelves before the next product cycle lands, and
            that urgency is translating into real savings at checkout.
          </p>
          <p>
            Electronics and home appliances are leading the charge, with several marketplaces running
            layered promotions — a storewide percentage off, stacked with card-specific cashback, stacked
            again with exchange bonuses. Fashion and home décor aren't far behind, with many sellers timing
            their biggest campaigns to the week surrounding Diwali specifically.
          </p>
          <p>
            Analysts tracking regional spending patterns note that cities like Mumbai and Pune continue to
            account for a disproportionate share of festive online order volume, a trend platforms have
            leaned into with increasingly localized targeting for their ad campaigns this year.
          </p>
          <p>
            Whatever you're shopping for, the advice from most financial planners stays the same every
            season: compare the final price after every stacked discount, not just the headline percentage
            — and set a budget before you start browsing, not after.
          </p>
        </article>

        <aside className="sidebar">
          <AdSlot slotId={3} width={300} height={250} label="Advertisement" />
        </aside>
      </main>

      <footer className="site-footer">
        <p>The Daily Pulse is a demo publisher site built to exercise AdPulse's real serving and tracking endpoints end to end.</p>
      </footer>
    </div>
  )
}

export default App
