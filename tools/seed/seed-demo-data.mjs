#!/usr/bin/env node
/**
 * Seeds three realistic demo advertisers with campaigns, creatives and about
 * four weeks of delivery history, then drives a little real traffic for today.
 *
 *   node tools/seed/seed-demo-data.mjs            # backend on :8080, Postgres via docker compose
 *   node tools/seed/seed-demo-data.mjs --reset    # delete the demo advertisers first, then reseed
 *
 * Accounts and creatives go through the real API. History is backfilled in SQL
 * (one transaction), keeping the raw impressions/clicks tables and the
 * campaign_spend_daily ledger consistent, because reports read the former and
 * pacing/spend read the latter. Safe to re-run: existing demo advertisers are
 * skipped.
 */
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const API = process.env.ADPULSE_API ?? 'http://localhost:8080'
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const IMG = 'http://localhost:5174/images'
// Local-dev-only password shared by the demo accounts (see README.md).
const DEMO_PASSWORD = 'AdPulse-Demo-7Qx2'

// The Daily Pulse's slots. It becomes the demo marketplace; its advertisers only run there.
const SLOT_728x90 = [2]
const SLOT_300x250 = [3]
const MARKETPLACE_SLOT = 2
const MARKETPLACE_KEY = 'pk_test_dailypulse' // fixed dev key, so the demo site and SDK example can hardcode it
const MARKETPLACE_ADMIN_EMAIL = 'meera.kapoor@dailypulse.test'
const ALL_CITIES = ['Mumbai', 'Pune', 'Bengaluru', 'Delhi', 'Hyderabad', 'Chennai', 'Kolkata', 'Ahmedabad']

const rupees = (r) => Math.round(r * 1_000_000)
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * startDaysAgo: first day of history. stopDaysAgo: last day with delivery
 * (1 = yesterday; paused campaigns stop earlier). baseImpressions is a typical
 * weekday at full ramp; weekendLift scales Sat/Sun.
 */
const ADVERTISERS = [
  {
    name: 'Urban Threads',
    email: 'priya.sharma@urbanthreads.test',
    campaigns: [
      {
        name: 'Winter Jackets 2026',
        bid: 4.5, daily: 1200, total: 30000,
        startDaysAgo: 26, stopDaysAgo: 1, endInDays: 40,
        targeting: { cities: ['Mumbai', 'Pune', 'Bengaluru', 'Delhi'] },
        baseImpressions: 7800, weekendLift: 1.3,
        status: 'ACTIVE',
        creatives: [
          { headline: 'Winter Jackets: Up to 40% Off', image: 'jacket.jpg', w: 728, h: 90, share: 0.55, ctr: 0.019 },
          { headline: 'Layer Up: The New Puffer Collection', image: 'jacket.jpg', w: 300, h: 250, share: 0.45, ctr: 0.026 },
        ],
      },
      {
        name: 'Sneaker Drop: Retargeting',
        bid: 3.2, daily: 800, total: 15000,
        startDaysAgo: 20, stopDaysAgo: 6, endInDays: 25,
        targeting: { devices: ['mobile'] },
        baseImpressions: 6200, weekendLift: 1.35,
        status: 'PAUSED',
        creatives: [
          { headline: 'The Drop Is Live: Court Classics', image: 'sneakers.jpg', w: 300, h: 250, share: 1, ctr: 0.031 },
        ],
      },
      {
        name: 'Sunglasses Summer Preview',
        bid: 2.5, daily: 500, total: 12000,
        startInDays: 30, endInDays: 90,
        targeting: { cities: ['Mumbai', 'Chennai', 'Bengaluru'] },
        status: 'DRAFT',
        creatives: [
          { headline: 'Summer, Sorted: Polarised Shades from ₹999', image: 'sunglasses.jpg', w: 728, h: 90 },
        ],
      },
    ],
  },
  {
    name: 'Casa Verde Home',
    email: 'rohan.mehta@casaverde.test',
    campaigns: [
      {
        name: 'Festive Home Makeover',
        bid: 5.0, daily: 1500, total: 40000,
        startDaysAgo: 21, stopDaysAgo: 1, endInDays: 20,
        targeting: { cities: ['Mumbai', 'Pune', 'Ahmedabad'] },
        baseImpressions: 9200, weekendLift: 1.4,
        status: 'ACTIVE',
        creatives: [
          { headline: 'Festive Home Makeover: Flat 30% Off', image: 'living-room.jpg', w: 728, h: 90, share: 0.5, ctr: 0.017 },
          { headline: 'Statement Lamps from ₹1,499', image: 'lamp.jpg', w: 300, h: 250, share: 0.5, ctr: 0.024 },
        ],
      },
      {
        name: 'Ergonomic Chair Clearance',
        bid: 3.8, daily: 900, total: 12000,
        startDaysAgo: 24, stopDaysAgo: 1, endInDays: 15,
        targeting: { devices: ['desktop'] },
        baseImpressions: 9500, weekendLift: 0.8,
        status: 'EXHAUSTED',
        creatives: [
          { headline: 'Work in Comfort: Ergo Chairs, 45% Off', image: 'chair.jpg', w: 300, h: 250, share: 1, ctr: 0.027 },
        ],
      },
    ],
  },
  {
    name: 'Nimbus Audio',
    email: 'ananya.iyer@nimbusaudio.test',
    campaigns: [
      {
        name: 'Nimbus Air Pro Launch',
        bid: 6.0, daily: 2000, total: 50000,
        startDaysAgo: 14, stopDaysAgo: 1, endInDays: 45,
        targeting: { cities: ['Bengaluru', 'Hyderabad', 'Delhi', 'Chennai'] },
        baseImpressions: 11000, weekendLift: 1.15,
        status: 'ACTIVE',
        creatives: [
          { headline: 'Nimbus Air Pro: Silence, Perfected', image: 'headphones.jpg', w: 728, h: 90, share: 0.6, ctr: 0.021 },
          { headline: 'Pre-order Air Pro, Get a Free Case', image: 'headphones.jpg', w: 300, h: 250, share: 0.4, ctr: 0.029 },
        ],
      },
      {
        name: 'BoomBox Mini Speaker',
        bid: 3.5, daily: 700, total: 20000,
        startDaysAgo: 27, stopDaysAgo: 1, endInDays: 30,
        targeting: {},
        baseImpressions: 5200, weekendLift: 1.25,
        status: 'ACTIVE',
        creatives: [
          { headline: 'BoomBox Mini: Big Sound, Pocket Size', image: 'speaker.jpg', w: 300, h: 250, share: 1, ctr: 0.023 },
        ],
      },
      {
        name: 'New Year Audio Sale',
        bid: 4.0, daily: 1500, total: 25000,
        startInDays: 6, endInDays: 18,
        targeting: {},
        status: 'DRAFT',
        creatives: [
          { headline: 'Ring in 2027 with 35% Off All Audio', image: 'speaker.jpg', w: 728, h: 90 },
        ],
      },
    ],
  },
]

/* ---------- tiny deterministic RNG so re-seeds look the same ---------- */
let seed = 20261220
function rand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296
  return seed / 4294967296
}
const jitter = (spread) => 1 + (rand() * 2 - 1) * spread

/* ---------- API ---------- */
async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) {
    const error = new Error(`${method} ${path} → ${res.status}: ${data?.detail ?? text}`)
    error.status = res.status
    throw error
  }
  return data
}

async function signIn(advertiser) {
  try {
    const auth = await api('/api/v1/auth/register', {
      method: 'POST',
      body: { email: advertiser.email, password: DEMO_PASSWORD, advertiserName: advertiser.name },
    })
    return { token: auth.accessToken, created: true }
  } catch (error) {
    if (error.status !== 409 && error.status !== 400) throw error
    const auth = await api('/api/v1/auth/login', { method: 'POST', body: { email: advertiser.email, password: DEMO_PASSWORD } })
    return { token: auth.accessToken, created: false }
  }
}

// The app's "day" is the IST calendar date (pacing ledger, dashboard ranges),
// so count days back from today in Asia/Kolkata, not from today in UTC.
const TODAY_IST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())

/** UTC midnight of the IST calendar date `daysAgo` days back (negative = future). */
function dayStart(daysAgo) {
  return new Date(Date.parse(`${TODAY_IST}T00:00:00Z`) - daysAgo * DAY_MS)
}

async function createCampaign(token, c) {
  const startAt = c.startDaysAgo != null ? dayStart(c.startDaysAgo) : dayStart(-c.startInDays)
  const endAt = dayStart(-c.endInDays)
  const campaign = await api('/api/v1/campaigns', {
    method: 'POST',
    token,
    body: {
      name: c.name,
      bidMicros: rupees(c.bid),
      dailyBudgetMicros: rupees(c.daily),
      totalBudgetMicros: rupees(c.total),
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      targeting: Object.keys(c.targeting).length ? c.targeting : undefined,
    },
  })
  const creatives = []
  for (const cr of c.creatives) {
    creatives.push(
      await api(`/api/v1/campaigns/${campaign.id}/creatives`, {
        method: 'POST',
        token,
        body: { headline: cr.headline, imageUrl: `${IMG}/${cr.image}`, clickUrl: 'http://localhost:5174/', width: cr.w, height: cr.h },
      }),
    )
  }
  return { campaign, creatives }
}

/* ---------- history ---------- */

/** Per-day delivery for one campaign, respecting daily and total budget caps. */
function planHistory(c) {
  const bidMicros = rupees(c.bid)
  const days = []
  let totalSpend = 0
  for (let daysAgo = c.startDaysAgo; daysAgo >= c.stopDaysAgo; daysAgo--) {
    const day = dayStart(daysAgo)
    const dow = day.getUTCDay()
    const weekend = dow === 0 || dow === 6 ? c.weekendLift : 1
    const age = c.startDaysAgo - daysAgo
    const ramp = Math.min(1, 0.45 + age * 0.2) // launches take a few days to reach full delivery
    let spendLeftToday = rupees(c.daily)
    const perCreative = []
    for (const cr of c.creatives) {
      const impressions = Math.round(c.baseImpressions * cr.share * weekend * ramp * jitter(0.12))
      let clicks = Math.round(impressions * cr.ctr * jitter(0.18))
      const affordable = Math.floor(Math.min(spendLeftToday, rupees(c.total) - totalSpend) / bidMicros)
      clicks = Math.max(0, Math.min(clicks, affordable))
      spendLeftToday -= clicks * bidMicros
      totalSpend += clicks * bidMicros
      perCreative.push({ impressions, clicks })
    }
    days.push({ day, perCreative })
    if (rupees(c.total) - totalSpend < bidMicros) break // budget exhausted
  }
  return { days, totalSpend }
}

function sqlFor(c, campaignId, creativeIds) {
  const bidMicros = rupees(c.bid)
  const cities = c.targeting.cities ?? ALL_CITIES
  const devices = c.targeting.devices ?? ['mobile', 'mobile', 'desktop'] // mobile-heavy by default
  const cityArr = `ARRAY[${cities.map((x) => `'${x}'`).join(',')}]`
  const deviceArr = `ARRAY[${devices.map((x) => `'${x}'`).join(',')}]`
  const { days } = planHistory(c)
  const out = []
  for (const { day, perCreative } of days) {
    const d = day.toISOString().slice(0, 10)
    // 00:30-18:00 UTC is the same calendar day in UTC (rollup) and IST (pacing ledger).
    const ts = `'${d} 00:30:00+00'::timestamptz + random() * interval '17 hours 30 minutes'`
    let dayImps = 0
    let dayClicks = 0
    perCreative.forEach(({ impressions, clicks }, i) => {
      const cr = c.creatives[i]
      const slots = cr.w === 728 ? SLOT_728x90 : SLOT_300x250
      const slotArr = `ARRAY[${slots.join(',')}]`
      out.push(
        `INSERT INTO impressions (request_id, campaign_id, creative_id, slot_id, served_at, city, device, cost_micros)
         SELECT gen_random_uuid(), ${campaignId}, ${creativeIds[i]}, (${slotArr})[1 + floor(random() * ${slots.length})::int], ${ts},
                (${cityArr})[1 + floor(random() * ${cities.length})::int], (${deviceArr})[1 + floor(random() * ${devices.length})::int], 0
         FROM generate_series(1, ${impressions});`,
      )
      if (clicks > 0) {
        out.push(
          // Same slot pick as the impressions above, so per-placement reports have clicks to show.
          `INSERT INTO clicks (request_id, campaign_id, creative_id, slot_id, clicked_at, cost_micros)
           SELECT gen_random_uuid(), ${campaignId}, ${creativeIds[i]}, (${slotArr})[1 + floor(random() * ${slots.length})::int], ${ts}, ${bidMicros}
           FROM generate_series(1, ${clicks});`,
        )
      }
      dayImps += impressions
      dayClicks += clicks
    })
    out.push(
      `INSERT INTO campaign_spend_daily (campaign_id, day, spend_micros, impressions, clicks)
       VALUES (${campaignId}, '${d}', ${dayClicks * bidMicros}, ${dayImps}, ${dayClicks});`,
    )
  }
  return out
}

function psql(sql) {
  const result = spawnSync('docker', ['compose', 'exec', '-T', 'postgres', 'psql', '-U', 'adpulse', '-d', 'adpulse', '-v', 'ON_ERROR_STOP=1', '-q'], {
    cwd: REPO_ROOT,
    input: sql,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  if (result.status !== 0) throw new Error(`psql failed:\n${result.stderr}`)
  return result.stdout
}

/* ---------- today's live traffic, through the real serve/track path ---------- */
async function driveTraffic(requests) {
  let served = 0
  let clicked = 0
  for (let i = 0; i < requests; i++) {
    const slot = [...SLOT_728x90, ...SLOT_300x250][Math.floor(rand() * 2)]
    const city = ALL_CITIES[Math.floor(rand() * ALL_CITIES.length)]
    const device = rand() < 0.65 ? 'mobile' : 'desktop'
    const res = await fetch(`${API}/serve?slot=${slot}&key=${MARKETPLACE_KEY}&city=${city}&device=${device}`)
    if (res.status !== 200) continue
    const ad = await res.json()
    await fetch(`${API}${ad.impressionUrl}&city=${city}&device=${device}`)
    served++
    if (rand() < 0.03) {
      await fetch(`${API}${ad.clickUrl}`, { redirect: 'manual' })
      clicked++
    }
  }
  return { served, clicked }
}

/* ---------- main ---------- */
if (process.argv.includes('--reset')) {
  const emails = ADVERTISERS.map((a) => `'${a.email}'`).join(',')
  const ids = `(SELECT advertiser_id FROM users WHERE email IN (${emails}))`
  const camps = `(SELECT id FROM campaigns WHERE advertiser_id IN ${ids})`
  psql(`BEGIN;
    DELETE FROM impressions WHERE campaign_id IN ${camps};
    DELETE FROM clicks WHERE campaign_id IN ${camps};
    DELETE FROM campaign_spend_daily WHERE campaign_id IN ${camps};
    DELETE FROM creatives WHERE campaign_id IN ${camps};
    DELETE FROM campaigns WHERE advertiser_id IN ${ids};
    CREATE TEMP TABLE demo_adv AS SELECT advertiser_id AS id FROM users WHERE email IN (${emails});
    DELETE FROM users WHERE email IN (${emails});
    DELETE FROM advertisers WHERE id IN (SELECT id FROM demo_adv);
    COMMIT;
    REFRESH MATERIALIZED VIEW CONCURRENTLY creative_daily_rollup;`)
  console.log('Removed existing demo advertisers.')
}

const summary = []
const sql = ['BEGIN;']
const exhausted = []

for (const advertiser of ADVERTISERS) {
  const { token, created } = await signIn(advertiser)
  if (!created) {
    summary.push(`${advertiser.name}: already exists, skipped`)
    continue
  }
  for (const c of advertiser.campaigns) {
    const { campaign, creatives } = await createCampaign(token, c)
    if (c.status === 'ACTIVE' || c.status === 'PAUSED' || c.status === 'EXHAUSTED') {
      await api(`/api/v1/campaigns/${campaign.id}/activate`, { method: 'POST', token })
    }
    if (c.status === 'PAUSED') {
      await api(`/api/v1/campaigns/${campaign.id}/pause`, { method: 'POST', token })
    }
    if (c.status === 'EXHAUSTED') exhausted.push(campaign.id)
    if (c.startDaysAgo != null) sql.push(...sqlFor(c, campaign.id, creatives.map((x) => x.id)))
    summary.push(`${advertiser.name} · ${c.name} (#${campaign.id}, ${c.status}, ${creatives.length} creative${creatives.length === 1 ? '' : 's'})`)
  }
}

if (sql.length > 1) {
  // The pacer flips a campaign to EXHAUSTED on a live click; backfilled history
  // never went through it, so set that status directly.
  if (exhausted.length) sql.push(`UPDATE campaigns SET status = 'EXHAUSTED' WHERE id IN (${exhausted.join(',')});`)
  sql.push('COMMIT;', 'REFRESH MATERIALIZED VIEW CONCURRENTLY creative_daily_rollup;')
  psql(sql.join('\n'))
}

// Marketplace: The Daily Pulse gets a fixed key, the demo advertisers join it, and it gets an admin.
// Idempotent, so it also runs when the advertisers already existed.
{
  const marketplaceId = `(SELECT publisher_id FROM ad_slots WHERE id = ${MARKETPLACE_SLOT})`
  const emails = ADVERTISERS.map((a) => `'${a.email}'`).join(',')
  psql(`CREATE EXTENSION IF NOT EXISTS pgcrypto;
    UPDATE publishers SET publishable_key = '${MARKETPLACE_KEY}' WHERE id = ${marketplaceId};
    UPDATE advertisers SET marketplace_id = ${marketplaceId}
      WHERE id IN (SELECT advertiser_id FROM users WHERE email IN (${emails}));
    INSERT INTO users (email, password_hash, role, publisher_id)
      VALUES ('${MARKETPLACE_ADMIN_EMAIL}', crypt('${DEMO_PASSWORD}', gen_salt('bf', 10)), 'MARKETPLACE_ADMIN', ${marketplaceId})
      ON CONFLICT (email) DO NOTHING;
    -- The storefront's native card in the product grid (demo site NATIVE_SLOT_ID). Same size as the
    -- sidebar, so existing creatives fill it; /serve's exclude keeps the two from showing the same ad.
    INSERT INTO ad_slots (publisher_id, name, width, height)
      SELECT ${marketplaceId}, 'in-feed-card', 300, 250
      WHERE NOT EXISTS (SELECT 1 FROM ad_slots WHERE publisher_id = ${marketplaceId} AND name = 'in-feed-card');
    -- Fill-rate history (V7 counts requests only from then on). Filled = the day's backfilled
    -- impressions on the slot; requests = filled / a daily rate of 90-97%, with a three-day dip to
    -- ~72% (8-10 days ago) so the Marketplace chart shows the kind of drop it exists to catch.
    -- Past days only and DO NOTHING on conflict, so real counts (today's, or any) are never overwritten.
    INSERT INTO slot_requests_daily (slot_id, day, requests, filled)
      SELECT slot_id, day,
             CEIL(filled / (CASE WHEN day BETWEEN CURRENT_DATE - 10 AND CURRENT_DATE - 8 THEN 0.70 ELSE 0.90 END
                            + (ABS(HASHTEXT(slot_id || ':' || day)) % 8) / 100.0))::bigint,
             filled
      FROM (SELECT i.slot_id, i.served_at::date AS day, COUNT(*) AS filled
            FROM impressions i JOIN ad_slots s ON s.id = i.slot_id AND s.publisher_id = ${marketplaceId}
            WHERE i.served_at < CURRENT_DATE
            GROUP BY i.slot_id, i.served_at::date) delivered
      ON CONFLICT (slot_id, day) DO NOTHING;`)
  summary.push(`The Daily Pulse marketplace: admin ${MARKETPLACE_ADMIN_EMAIL}, ${ADVERTISERS.length} advertisers`)
}

const traffic = await driveTraffic(Number(process.env.SEED_TRAFFIC ?? 600))

console.log(summary.join('\n'))
console.log(`\nToday's live traffic: ${traffic.served} impressions served, ${traffic.clicked} clicks.`)
console.log('Log in with the demo accounts listed in tools/seed/README.md.')
