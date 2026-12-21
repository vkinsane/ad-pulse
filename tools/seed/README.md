# Demo data seed

Creates three realistic advertisers with campaigns, creatives, about four weeks
of delivery history, and some live traffic for today.

```bash
# backend on :8080, Postgres via docker compose, demo publisher site on :5174 (creative images)
node tools/seed/seed-demo-data.mjs
SEED_TRAFFIC=2000 node tools/seed/seed-demo-data.mjs   # more live traffic for today
node tools/seed/seed-demo-data.mjs --reset             # wipe only the demo advertisers, then reseed
```

Re-running is safe: advertisers that already exist are skipped, and only the
live-traffic step runs again.

## Demo accounts (local dev only)

All accounts share the password `AdPulse-Demo-7Qx2`.

**Marketplace admin:** `meera.kapoor@dailypulse.test` runs The Daily Pulse
marketplace. All three advertisers below belong to it. The admin switches
between them from the header and can view and manage each one's campaigns.
The seed gives the marketplace the fixed dev publishable key
`pk_test_dailypulse`, which the demo site and the SDK example use.

| Advertiser | Login | Campaigns |
|---|---|---|
| Urban Threads (apparel) | `priya.sharma@urbanthreads.test` | Winter Jackets 2026 (active) · Sneaker Drop: Retargeting (paused) · Sunglasses Summer Preview (draft) |
| Casa Verde Home (home decor) | `rohan.mehta@casaverde.test` | Festive Home Makeover (active) · Ergonomic Chair Clearance (budget exhausted) |
| Nimbus Audio (consumer audio) | `ananya.iyer@nimbusaudio.test` | Nimbus Air Pro Launch (active) · BoomBox Mini Speaker (active) · New Year Audio Sale (draft, starts in 6 days) |

**First-run account:** `firstrun.test@example.test` (same password) is a
self-serve advertiser registered through the UI with no campaigns, for
checking the empty / getting-started experience. It isn't created by the
seed; register it again after a `--reset`.

## How the history is generated

- Accounts, campaigns and creatives go through the real API. Creative images
  are the demo publisher site's product photos.
- Past days are backfilled in one SQL transaction. Raw `impressions` and
  `clicks` rows feed the reports, and `campaign_spend_daily` rows feed spend
  and pacing. The two always agree.
- Daily volume has weekend lift, a launch ramp-up over the first few days,
  ±12% noise, and a CTR for each creative (about 1.7–3.1%). Clicks cost the
  bid and are capped by the daily and total budgets, so the clearance campaign
  runs out of budget.
- Fill-rate history (`slot_requests_daily`) is derived from the backfilled
  impressions: requests = impressions ÷ a 90–97% daily fill rate, with a
  three-day dip to about 72% eight to ten days back. It only fills past days
  that have no row yet, so re-running the seed never touches real counts.
  `SEED_TRAFFIC=0` re-runs it without sending live traffic.
- Days are IST calendar dates, matching the app. Event times stay between
  00:30 and 18:00 UTC, which is the same date in UTC (rollup) and IST
  (pacing ledger).
- Today's numbers come from real `/serve` → `/t/imp` → `/t/click` traffic, so
  pacing and the live dashboard feed behave exactly as they do in production.
