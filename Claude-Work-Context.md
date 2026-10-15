# AdPulse — Session Work Summary

**Project:** AdPulse — a mini ad-serving and campaign-analytics platform (Java/Spring Boot backend, PostgreSQL, two React/TypeScript frontends), built as a learning project.
**Scope of this document:** everything accomplished across this working session, in chronological order, with enough technical detail to resume or audit the work later.

---

## 1. Backend: completed the SSE live-dashboard feed

This closed out the last item on the original backend roadmap.

- **New endpoint:** `GET /api/v1/stream/metrics` (Server-Sent Events). Authenticated the same way as the existing `/reports/*` endpoints — no extra `@PreAuthorize`, scoped server-side via `principal.isAdmin() ? null : principal.advertiserId()`.
- **`LiveMetricsRegistry`** — holds subscribed `SseEmitter`s: admin subscribers in their own list, advertiser subscribers in a `ConcurrentHashMap` keyed by `advertiserId` (no null-key workaround needed since admins have a separate list).
- Sends an **immediate snapshot** on subscribe, then a thin `LiveMetricsBroadcastScheduler` (`@Scheduled`, mirrors the shape of the existing `PacingFlushScheduler`) pushes updates on `live-feed-interval-ms` (default 2000ms).
- Reads from **`campaign_spend_daily`** (the live pacing ledger) rather than the 10-second-lagged `creative_daily_rollup` materialized view that `/reports/overview` uses — so the live feed has no staleness beyond pacing v2's own flush lag.
- Added `LiveMetricsStreamIntegrationTest` (MockMvc async + Awaitility) confirming the stream sends an initial snapshot and then keeps pushing on the real scheduled interval, not just once.
- Manually verified end-to-end with `curl` against a running instance: numbers jumped from zero to `clicks:1, spendMicros:500000` on the next tick after a real `/serve` → `/t/click` round trip.
- Full backend test suite: **9/9 green**.

## 2. `Flows.md` — end-to-end flow documentation

Wrote a comprehensive reference document covering every request flow in the system, frontend → backend → database:

1. Auth (register, login, refresh, every authenticated request)
2. Advertiser management (admin)
3. Campaign CRUD + lifecycle (`DRAFT → ACTIVE ⇄ PAUSED`, `EXHAUSTED`/`ENDED`)
4. Creative CRUD
5. Publisher + ad-slot admin
6. Ad serving (`GET /serve?slot=&city=&device=`)
7. Tracking (impression `GET /t/imp`, click `GET /t/click` → `302`)
8. Pacing (`row-lock` v1 vs `in-memory` v2, inside the click flow)
9. Reporting
10. Live dashboard feed (SSE)
11. Scheduled background jobs
12. The load-test harness (`tools/loadgen/`)

## 3. Frontend #1: Advertiser Dashboard (built from scratch)

`advertiser-dashboard/` — Vite + React 18/19 + TypeScript, react-router-dom, TanStack Query, React Hook Form + Zod, Recharts. Plain hand-written CSS, no UI library.

**One required backend change:** no CORS configuration existed anywhere in the backend. Added a `CorsConfigurationSource` bean to `SecurityConfig.java` plus `adpulse.cors.allowed-origins` (comma-split) in `application.yml`, defaulting to `http://localhost:5173`.

**Pages/features built:**

- Login / Register (JWT access token in memory, refresh token in `localStorage`; refresh tokens are never rotated by the backend, confirmed from source — so the frontend never re-persists one after a refresh call)
- Dashboard — overview stat cards + the live SSE panel
- Campaigns list (paginated table)
- Campaign detail — stats, status actions (Activate/Pause/Resume/Delete), creatives, reports
- Campaign create/edit form

**Notable engineering details:**

- `useLiveMetrics` hand-rolls the SSE wire format over `fetch` + `ReadableStream` (`hooks/useLiveMetrics.ts`) because the native `EventSource` API cannot send an `Authorization` header, which this endpoint requires. Includes a 2s reconnect loop and line-buffering across chunk boundaries.
- `lib/money.ts` converts rupee-decimal input to integer micros via string/BigInt math — never `parseFloat(x) * 1_000_000` — to avoid float rounding drift on real budget inputs.
- Verified live: clicks ticked 2→5 and spend ₹1.50→₹3.75 with zero page reload while traffic was driven from another terminal.
- Full manual walkthrough: register → create campaign → edit → activate → pause → resume → delete (DRAFT only) → add/edit/delete creative → real traffic via `/serve` + `/t/click` showing up on the reports chart and the live panel → logout → login again → state persisted.
- `tsc -b && vite build` clean.

## 4. Frontend #2: Demo Publisher Site (built from scratch)

`demo-publisher-site/` — a second, deliberately separate Vite + React + TypeScript app (fixed dev port 5174) playing the role of a real publisher's web page, to exercise the ad-serving loop from outside AdPulse's own frontend. No router/TanStack Query/RHF/Zod — no auth or forms needed, just `useState`/`useEffect`.

**`AdSlot.tsx`** — the core reusable component:
1. Calls `GET /serve?slot=&city=&device=`; renders whatever creative wins, or a clean placeholder on `204`.
2. Fires the impression as a real **tracking-pixel beacon** (`new Image().src = impressionUrl`), the actual mechanism ad tech uses — no CORS needed for an `<img>` load, fire-and-forget.
3. Wraps the creative in a plain `<a href={clickUrl} target="_blank">` — the click itself *is* hitting `/t/click`, which charges the campaign and `302`s to the landing page. No JS needed for the click path.

**Bugs found and fixed during this build:**

- **StrictMode double-fetch:** React 18 double-invokes effects in dev, and `/serve` mints a fresh token/requestId on every call (no dedupe collision), so a naive effect would double-fire impressions. Fixed with a `useRef` "already fetched" guard. Verified: exactly 2 `/t/imp` requests on a fresh load (one per slot), not 4.
- **Impression confirmation never appearing:** `/t/imp` returns `204` (no body) by design, so an `<img>` beacon never fires `onload` for it — only `onerror`. Fixed by treating both as "request completed."

**One more backend CORS change:** extended `adpulse.cors.allowed-origins` to `http://localhost:5173,http://localhost:5174`.

**Data bootstrap** (one-time SQL, matching the technique `tools/loadgen/` already documents): a `publishers` row ("The Daily Pulse" at the time) with two `ad_slots` (728×90 banner, 300×250 sidebar), plus a matching creative added to the existing "Diwali Sale Campaign" via the advertiser dashboard's own form.

**Full loop verified manually:** both slots fill with real creatives → impression beacons fire and confirm → clicking an ad hits `/t/click` and lands on the advertiser's real landing page → the advertiser dashboard's live SSE panel and reports both reflect the new activity in real time.

This closed the entire original project roadmap (backend + both frontends). `PROGRESS.md` and this project's persistent memory file were updated to reflect that.

## 5. Environment check and demo credentials

- Verified the full local stack was already running: Postgres (Docker), backend on `:8080`, advertiser dashboard on `:5173`, demo publisher site on `:5174`.
- The user asked for demo advertiser credentials. No original password was recoverable (bcrypt-hashed at rest, never recorded). Reset the password hash directly in the local dev Postgres for the existing "Acme Ads" account and verified the new credentials against the real `/api/v1/auth/login` endpoint before handing them over:
  - Email: `frontend-check@example.com`
  - Password: `Demo@1234`
  - This is the account tied to the "Diwali Sale Campaign" that the demo publisher site's ad slots serve against.

## 6. Advertiser Dashboard — visual redesign

The user flagged the dashboard as "very plain." Redesigned `index.css` end to end:

- **Design tokens:** indigo-violet accent (`#7c6cf0`, not a generic blue), a dedicated amber token for money figures, layered dark surfaces (`--bg`/`--surface`/`--surface-raised`/`--surface-hover`).
- **Typography:** Plus Jakarta Sans (display/headings) + Manrope (body/UI) + IBM Plex Mono with tabular numerals for every stat value, money amount, and table figure — loaded via Google Fonts.
- **New `components/icons.tsx`** — a small hand-authored inline SVG set (no icon library): stat-card icon chips (campaigns, impressions, clicks, spend, CTR, bid, budget, wallet) and a nav/auth brand mark.
- Tables rewrapped in elevated `.table-card` containers with hover rows and right-aligned numeric columns.
- Status badges got a color-coded dot; destructive actions (delete) got a proper red `.danger` button variant.
- Live metrics panel's "connected" indicator pulses via CSS animation (`prefers-reduced-motion`-aware).
- Auth pages got the brand mark and a softer elevated card with an ambient background glow.

**Follow-up "add some color" pass** (the first pass still read as mostly monochrome with only small color chips):
- Stat cards got a colored left border matching their icon's tone (indigo/amber/green) and a hover lift.
- Buttons got a subtle gradient fill and a colored glow ring on hover/focus instead of a flat color swap.
- Table cards got a thin accent→money→success gradient bar across the top; the nav got a matching gradient hairline underneath it.
- The live panel gets a soft green glow border when connected.
- The spend chart got gradient area fills under both lines (amber for spend, indigo for CTR) instead of bare strokes.
- Background ambient glow strengthened with a third green-tinted radial gradient.

Both passes verified visually in the browser against real campaign data, with `tsc -b`/`vite build` kept clean throughout.

## 7. Project `README.md` (GitHub showcase)

Wrote a comprehensive root-level `README.md` for `github.com/vkinsane/ad-pulse`:
- Overview, tagline, tech-stack badges.
- Two Mermaid diagrams (render natively on GitHub): a module/architecture flowchart, and a sequence diagram for the serve → impression → click → pace request lifecycle.
- The pacing v1-vs-v2 comparison table (correctness + throughput numbers, condensed from `adpulse-backend/README.md`).
- Quickstart commands for all four pieces of the stack (Postgres, backend, both frontends).
- Project structure tree and links to the deeper docs (`Flows.md`, `PROGRESS.md`, the backend's own README, the published architecture artifact).

No screenshots were embedded (no reliable pipeline to pull browser pixels into a committable image file in this environment) — the Mermaid diagrams carry the visual weight instead.

## 8. Feature requests from `Edits.md`

The user listed four UI/feature requests (each with a reference screenshot: `image.png`, `image-1.png`, `image-2.png`, `image-3.png`). Two were ambiguous enough to warrant clarifying questions before implementation (asked via structured multiple-choice):

- *"Give me the option to edit creatives for a campaign in this screen"* → clarified that creative editing should be available on **both** the New-campaign and Edit-campaign screens (not just Edit), even though a creative can't exist until the campaign itself has an id.
- *"Spend till now" column* → clarified that the data source should be a **real backend aggregate** (not a frontend approximation reusing the last-30-days endpoint), since that's correct for campaigns of any age.

### 8.1 Campaign form: inline creative editing + layout improvement

- **Backend:** unchanged — this was a frontend-only feature built on existing creative CRUD endpoints.
- **New shared files:**
  - `lib/creativeForm.ts` — the creative Zod schema and input/output types, factored out so both the live and staged editors validate identically.
  - `components/CreativeFormFields.tsx` — the shared field markup (headline, image URL, click URL, width, height) used by both editors.
  - `components/StagedCreativeEditor.tsx` — a **local-state-only** creative list editor (add/edit/remove) for use before a campaign exists. No network calls — it just accumulates `CreativeRequest` objects.
- **`CampaignFormPage.tsx` rewritten:**
  - Layout reorganized from one long single-column form into sectioned cards — Name, "Bid & budget" (3-column grid), "Schedule" (2-column grid), "Targeting" (3-column grid).
  - **New-campaign flow:** a `StagedCreativeEditor` appears below the form. On submit, the campaign is created first; then every staged creative is POSTed via `Promise.allSettled`. If all succeed (or none were staged), the user is navigated straight to the campaign detail page as before. If some creatives fail, the page switches into a "finish up here" view — the real, live `CreativesSection` for the now-existing campaign, so failures can be retried immediately without losing context.
  - **Edit-campaign flow:** the real, live `CreativesSection` component is rendered directly below the campaign fields — no more detour to a separate detail page to manage creatives.
- Verified in the browser: staged a creative on a new campaign, submitted, confirmed it was auto-persisted and the page landed on the detail view; confirmed the Edit screen shows live creative management; cleaned up the test campaign afterward.
- `tsc -b`/`vite build` clean.

### 8.2 Animated logo

- `components/icons.tsx`'s `PulseLogo` — the waveform path now uses SVG `pathLength={100}` with a CSS `stroke-dasharray`/`stroke-dashoffset` keyframe animation, so the pulse line continuously draws and flows rather than sitting static. Respects `prefers-reduced-motion` (freezes fully drawn).
- Verified via computed styles in the browser (`animation-name: pulse-wave-flow`, 2.4s).

### 8.3 "Spend till now" column

- **Backend:**
  - `ReportingRepository` — added `spendForCampaign(Long campaignId)` (single-campaign lifetime spend) and `spendByCampaignIds(List<Long>)` (batched, avoids N+1 for the list page), both reading `campaign_spend_daily` directly — the live pacing ledger, unbounded by any reporting date range, the only correct source for "spend to date."
  - `CampaignResponse` — added a `spendMicros` field; the `from(Campaign)` factory became `from(Campaign, long spendMicros)`.
  - `CampaignController` — every endpoint that returns a `CampaignResponse` now supplies a real spend value: batched lookup for `list()`, a single lookup for `get()`/`update()`/`activate()`/`pause()`/`resume()`, and a genuine `0L` for `create()` (a brand-new campaign has no spend yet).
  - Backend test suite re-verified: **9/9 green**.
- **Frontend:** added `spendMicros` to the `CampaignResponse` type; added a right-aligned, amber-colored "Spend till now" column to the campaigns list table.
- Verified end to end: fetched campaign 12 (Diwali Sale Campaign) via the real API and confirmed `spendMicros: 5250000` (₹5.25), matching the previously-observed value exactly; confirmed the new column renders correctly in the browser.

### 8.4 Demo publisher site → ecommerce platform ("Mela")

Rebuilt `demo-publisher-site/` from a fake blog ("The Daily Pulse") into a fake ecommerce storefront ("Mela"), while leaving `AdSlot.tsx`'s serving/tracking mechanics completely untouched — only `App.tsx` and `index.css` changed (plus a Google Fonts link in `index.html`: Sora for display, Work Sans for body).

- **Header:** logo, category nav (Electronics/Fashion/Home & Living/Beauty), a working cart button with a live item-count badge (local `useState`, no backend).
- **Promo strip** above the header ("Free delivery on orders above ₹499 · Festive Sale is live now").
- **Hero promo banner** — the storefront's own marketing (distinct from the real ad slot), tying into the existing Diwali Sale campaign theme.
- **Product grid** — 8 products across the four categories, each with a category-colored gradient placeholder tile (monogram, since there's no real image hosting), strikethrough original price, computed discount percentage, and a working "Add to cart" button.
- **Sidebar** — a "Shop by category" list plus the real 300×250 ad slot.
- Both real ad slots (`AdSlot slotId={2}` banner, `AdSlot slotId={3}` sidebar) kept in their original positions, calling the same `/serve` → impression-beacon → click-through flow as before — all existing CSS class names (`ad-slot`, `ad-slot-link`, `ad-slot-headline`, etc.) preserved exactly since `AdSlot.tsx` references them directly, only their visual styling was updated to fit the new palette.
- Verified in the browser: both ad slots still serve real creatives and record impressions; "Add to cart" correctly increments the header badge; inspected the ad `<a>` tag directly and confirmed a real, freshly-signed `/t/click` token — the click-through mechanism is fully intact.
- `tsc -b`/`vite build` clean.

### Edits.md tracking

All four items were marked `[x]` done in `/Volumes/Vishal-Data/Codes/AdPulse/Edits.md` after verification.

---

## Verification summary

| Area | Result |
|---|---|
| Backend test suite (`./mvnw test`) | 9/9 green, re-verified after the `spendMicros` change |
| `advertiser-dashboard` (`tsc -b && vite build`) | Clean, verified after every change in this session |
| `demo-publisher-site` (`tsc -b && vite build`) | Clean, verified after every change in this session |
| Manual browser verification | Full flows walked for both frontends, including real traffic through `/serve` → `/t/imp` → `/t/click` |

## Files touched this session (backend)

- `adpulse-backend/.../reporting/repo/ReportingRepository.java` — spend-aggregation queries
- `adpulse-backend/.../campaign/web/CampaignResponse.java` — `spendMicros` field
- `adpulse-backend/.../campaign/web/CampaignController.java` — wires spend into every response
- `adpulse-backend/.../auth/security/SecurityConfig.java` — CORS bean (earlier in session)
- `adpulse-backend/src/main/resources/application.yml` — `adpulse.cors.allowed-origins`
- `adpulse-backend/.../reporting/**` — the SSE live feed (`LiveMetricsController`, `LiveMetricsRegistry`, `LiveMetricsBroadcastScheduler`) and its test

## Files touched this session (advertiser-dashboard)

- `index.css` — full visual redesign, twice (base pass + color pass)
- `index.html` — Google Fonts
- `src/api/types.ts` — `spendMicros`
- `src/components/icons.tsx` — icon set + animated logo
- `src/components/Layout.tsx`, `LiveMetricsPanel.tsx`, `SpendChart.tsx` — redesign + color pass
- `src/components/CreativesSection.tsx` — refactored onto the shared schema/fields
- `src/components/CreativeFormFields.tsx` *(new)*
- `src/components/StagedCreativeEditor.tsx` *(new)*
- `src/lib/creativeForm.ts` *(new)*
- `src/pages/CampaignFormPage.tsx` — rewritten (layout + inline creative editing)
- `src/pages/CampaignsListPage.tsx` — "Spend till now" column
- `src/pages/DashboardPage.tsx`, `CampaignDetailPage.tsx` — redesign pass

## Files touched this session (demo-publisher-site)

- `index.html` — Google Fonts
- `src/App.tsx` — rebuilt as the "Mela" ecommerce storefront
- `src/index.css` — full ecommerce visual redesign
- `src/components/AdSlot.tsx` — **unchanged** (serving/tracking mechanics untouched by design)

## Other files added this session

- `README.md` — GitHub-facing project showcase
- `Flows.md` — end-to-end request flow documentation
- `Edits.md` — the four feature requests, now all marked done
- `Claude-Work-Context.md` — this document
