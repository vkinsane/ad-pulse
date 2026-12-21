# AdPulse — progress & resume notes

Learning project: build a mini ad-serving + campaign analytics platform to
learn Java, PostgreSQL, Spring Boot, and React by building something real.
**The entire original roadmap is complete**: backend (`adpulse-backend/`,
9/9 tests green), the React advertiser dashboard (`advertiser-dashboard/`),
and the demo publisher site (`demo-publisher-site/`) are all built and
verified end to end.

## Decisions already made (don't re-ask these)

- **Pricing**: CPC only (no CPM, no `PricingStrategy` strategy interface needed).
- **Multi-tenancy**: one user per advertiser, enforced by a unique nullable FK
  (`users.advertiser_id`). Not multi-user-per-advertiser.
- **Data access**: Spring Data JPA for CRUD (auth/advertiser/campaign/creative);
  plain `JdbcTemplate` for anything on a hot path or spanning aggregates
  (serving, tracking, pacing, reporting).
- **Java/Spring**: Java 17 + Spring Boot **4.0.8** (Spring Boot 3.x is no
  longer offered by start.spring.io; Java 17 is still a supported baseline
  on 4.x, so the original "Java 17 + Boot 3" choice became "Java 17 + Boot 4").
- **Frontend (not started)**: Vite + React + TypeScript + TanStack Query for
  server state, React Hook Form + Zod for the campaign form, charts for
  spend/CTR. Decided, not yet built.
- **Build order** (explicitly chosen over starting the UI early): finish the
  backend roadmap below, *then* build the React advertiser dashboard and the
  demo publisher site.

## What's built — backend roadmap complete (compiles clean; tests verified, 9/9 green — see below)

Package-per-feature, each sliced `domain` / `repo` / `service` / `web`:

1. **auth** — JWT access (15 min) + refresh (7 day) tokens, `JwtAuthenticationFilter`,
   role-based `SecurityConfig` (401 via explicit entry point, 403 via `@PreAuthorize`),
   register/login/refresh.
2. **advertiser** — admin list, `/me`, suspend/activate.
3. **campaign** — full CRUD, `activate`/`pause`/`resume` state machine
   (DRAFT→ACTIVE⇄PAUSED; ENDED/EXHAUSTED not yet reachable via API, EXHAUSTED
   is set by pacing — see below), optimistic locking (`version`), JSONB
   `targeting` column. Ownership scoping: cross-tenant access returns 404,
   not 403 (doesn't reveal existence).
4. **creative** — CRUD nested under campaigns, same ownership scoping.
5. **publisher** — admin-only `Publisher` + `AdSlot` CRUD (slots are what a
   publisher page requests ads into).
6. **serving** (`GET /serve?slot=&city=&device=`) — loads ACTIVE campaigns
   whose creative matches the slot's width/height, evaluates `targeting`
   JSONB via a sealed `TargetingRule` interface (`CityRule`/`DeviceRule`/`HourRule`,
   plain polymorphic dispatch — exhaustive switch patterns over sealed types
   need Java 21, we're on 17), picks highest bid, mints two signed
   `TrackingToken`s (impression + click, same `requestId`, different `type`
   claim, own secret from the auth JWT's).
7. **tracking** (`GET /t/imp`, `GET /t/click`) — consumes those tokens.
   Idempotent via **non-partitioned dedupe tables** (`impression_dedupe`,
   `click_dedupe`) — a partitioned table can't have one global unique
   constraint on `request_id` alone (partition key must be in it), so the
   dedupe check lives outside the partitioned tables entirely. Click
   redirects (302) to the creative's landing page.
8. **pacing — v1 and v2, both built** — a `BudgetPacer` interface behind
   `adpulse.pacing.strategy` (`row-lock` | `in-memory`, default `in-memory`),
   so the two can be compared by flipping one property instead of a git
   checkout:
   - **v1 `RowLockBudgetPacer`** — `SELECT ... FOR UPDATE` on
     `campaign_spend_daily`, checks daily + total budget, denies and flips
     ACTIVE→EXHAUSTED on either breach. Correct, but serializes every click
     on the same campaign+day.
   - **v2 `InMemoryBudgetPacer`** (default) — lock-free per-campaign CAS loop
     over an `AtomicReference<BudgetSnapshot>`, warmed from Postgres on first
     access; charges only touch memory + pending counters. `PacingFlushScheduler`
     batches writes to `campaign_spend_daily` every `flush-interval-ms`
     (default 1000ms). Exact for concurrency within one JVM; the honest
     tradeoff is a durability gap (unflushed spend lost on crash, bounded by
     flush-interval × throughput), not a race condition. Exhaustion is
     notified on denial *and* on an accepted charge landing at/below zero,
     de-duplicated per campaign via an `AtomicBoolean` so the DB write happens
     at most once.
   - Before/after load-test numbers: done, see below.
9. **reporting** — `creative_daily_rollup` materialized view (built from raw
   `impressions`/`clicks`, *not* `campaign_spend_daily`, because the ledger
   has no `creative_id`), refreshed every 10s via `@Scheduled` +
   `REFRESH MATERIALIZED VIEW CONCURRENTLY`. Daily series uses a CTE +
   `SUM(...) OVER (ORDER BY day)` window function for cumulative spend.
   Endpoints: daily series, CTR-by-creative, platform/advertiser overview.
10. **live dashboard feed** (`GET /api/v1/stream/metrics`, SSE) — the last
    roadmap item, now done. `LiveMetricsRegistry` holds subscribed
    `SseEmitter`s (ADMIN subscribers in their own list, advertiser
    subscribers in a `ConcurrentHashMap` keyed by `advertiserId` — no
    null-key workaround needed), sends an immediate snapshot on subscribe,
    and a thin `LiveMetricsBroadcastScheduler` (`@Scheduled`, mirrors
    `PacingFlushScheduler`'s shape) pushes on `live-feed-interval-ms`
    (default 2000ms). Reads `campaign_spend_daily` (the pacing ledger), not
    `creative_daily_rollup` — no staleness beyond pacing v2's own flush lag,
    unlike the 10s-lagged rollup `/overview` uses. Same auth pattern as
    `/reports/*`: no `@PreAuthorize`, authenticated-either-role, scoped via
    `principal.isAdmin() ? null : principal.advertiserId()` inside the
    query. Manually verified end-to-end: numbers jumped from zero to
    `clicks:1, spendMicros:500000` on the next tick after a real
    `/serve`→`/t/click` round trip.

Migrations: `V1__core_schema.sql`, `V2__serving_and_tracking.sql` (publishers,
ad_slots, partitioned `impressions`/`clicks` with monthly partitions
bootstrapped by a `DO` block + a `DEFAULT` partition, dedupe tables,
`campaign_spend_daily`), `V3__reporting_rollup.sql` (the materialized view).

Tests (all Testcontainers + real Postgres, not H2):
`AdpulseBackendApplicationTests` (smoke), `CampaignFlowIntegrationTest`,
`ServingFlowIntegrationTest`, `PacingIntegrationTest`,
`InMemoryBudgetPacerConcurrencyTest` (2000 concurrent charges against a
tight budget grant exactly the budget, no more/less), `InMemoryBudgetPacerFlushTest`
(Awaitility — charges land in `campaign_spend_daily` within the flush
interval), `BudgetPacerSelectionTest` (property switch actually selects the
right bean), `LiveMetricsStreamIntegrationTest` (MockMvc async + Awaitility
— the SSE stream sends an immediate snapshot, then keeps pushing on the
real `@Scheduled` interval, not just once). 9/9 green.

`docker-compose.yml` at the repo root gives a local Postgres for normal dev
(separate from the Testcontainers one tests spin up themselves).

## ✅ Verified (2026-10-09)

`./mvnw test` now passes clean: 5/5 tests, `BUILD SUCCESS`. Docker +
Testcontainers + Flyway + Postgres 16 all work end to end.

Running it for the first time surfaced a real bug, not a test-infra issue:
**Spring Boot 4 ships Jackson 3** (`tools.jackson.core`/`tools.jackson.databind`)
and auto-configures its `ObjectMapper` bean from that package. `jjwt-jackson`
(used by the JWT libs) instead pulls in classic Jackson 2
(`com.fasterxml.jackson.databind`) as a transitive compile dependency — a
*different class* with no autoconfigured bean. `ServingRepository`
(`@Autowired ObjectMapper` for reading the `targeting` JSONB column) and all
three integration test classes (`@Autowired ObjectMapper` for parsing JSON
response bodies) asked for the classic-Jackson type, which Spring could never
supply, so the whole `ApplicationContext` failed to load — every single test
errored at context-load, not at assertion time. Fix: since this usage is
stateless and needs no Spring-configured serialization features, dropped the
`@Autowired` in all four spots and construct `new ObjectMapper()` directly
instead of registering a bean. If classic-Jackson `ObjectMapper` needs
Spring DI somewhere later, add a dedicated `@Bean` rather than relying on
autoconfiguration — Boot 4 will never autoconfigure one for the Jackson 2
type.

**Re-verified 2026-10-10** after an unrelated disk-full incident corrupted
Docker Desktop's VM disk mid-session (see gotchas below for the recovery
steps): full Docker reset, `docker compose up -d`, Flyway migrations
re-applied, `./mvnw test` → 8/8 green with `adpulse.pacing.strategy=in-memory`
as the real on-disk default (not just tested via a property override).

## Backend roadmap: complete (2026-10-11)

Nothing left on the backend list. For context on how the last two items
landed:

- **Pacing v2's before/after numbers**: `tools/loadgen/` (a standalone Java
  CLI, `HttpClient` + `ExecutorService`, its own tiny Maven project outside
  `adpulse-backend`'s build) drove real traffic against both strategies.
  Correctness: zero overspend either way across 5 runs. Throughput, in the
  scenario that actually isolates the row lock's cost (a budget big enough
  that it never binds, so the lock never gets a break): v2 is ~2.5x the
  throughput of v1 with roughly a third the p95/p99 latency. Full numbers
  and the one honest tradeoff (a bounded durability gap, not a race) are in
  `adpulse-backend/README.md`.
- **Live dashboard feed**: see item 10 above. Verified both by test
  (`LiveMetricsStreamIntegrationTest`) and manually end-to-end with `curl`
  against a real running instance.

## Frontend: advertiser dashboard built (2026-10-11)

`advertiser-dashboard/` — Vite + React 18 + TypeScript, react-router-dom,
TanStack Query, React Hook Form + Zod, recharts. Plain hand-written CSS,
no UI library. `tsc -b && vite build` clean; no automated frontend test
suite yet (deliberate scope decision) — verified instead by a full manual
browser walkthrough of every flow: register → create campaign → edit →
activate → pause → resume → delete-when-DRAFT → add/edit/delete creative →
real traffic via `/serve`+`/t/click` showing up on the reports chart and
the live SSE panel → logout → login again → state persisted.

**One backend touch was required**: no CORS config existed anywhere, so a
browser on a different origin (Vite's dev server) couldn't call the API at
all. Added a `CorsConfigurationSource` bean to `SecurityConfig.java` +
`adpulse.cors.allowed-origins` in `application.yml` (default
`http://localhost:5173`, comma-split list). `./mvnw test` stayed 9/9 green
after.

**Visual redesign (2026-10-11)**: the initial build was functionally
complete but visually plain (flat dark cards, no type system, default
blue accent). Redesigned `index.css` with a real token system — indigo
accent (`#7c6cf0`, not the generic blue), a dedicated amber token for
money figures, Plus Jakarta Sans (display) + Manrope (body) + IBM Plex
Mono (all tabular numbers — stat values, money, table figures) loaded via
Google Fonts in `index.html`. Added `components/icons.tsx` (small inline
SVG set, no icon library) for stat-card chips and the nav brand mark.
Tables now render inside a `.table-card` wrapper with hover rows and
right-aligned numeric columns; status badges got a color-coded dot;
destructive actions (campaign/creative delete) got a `.danger` button
variant; the live panel's "connected" dot pulses via CSS animation
(respects `prefers-reduced-motion`). No component logic or data flow
changed — `tsc -b && vite build` clean, and re-verified manually (create →
activate → add creative → delete, login/register pages) after the change.

Key design points (see the plan's "Confirmed API contract" section for the
full DTO reference if resuming this):
- Access token in memory only; refresh token in `localStorage` (refresh
  tokens are never rotated by the backend, confirmed — the frontend never
  needs to re-persist one after a refresh call). Silent refresh on app
  mount keeps a page reload from forcing re-login.
- `GET /api/v1/stream/metrics` needs an `Authorization` header, which the
  native `EventSource` API cannot send — `useLiveMetrics` hand-rolls the
  SSE wire format over `fetch` + `ReadableStream` instead
  (`hooks/useLiveMetrics.ts`), with a 2s reconnect loop and line-buffering
  across chunk boundaries. Verified live: clicks ticked 2→5 and spend
  ₹1.50→₹3.75 with zero page reload while traffic was driven in another
  terminal.
- Money: `lib/money.ts` converts rupee-decimal input to integer micros via
  string/BigInt math, never `parseFloat(x) * 1_000_000` (float rounding
  risk on real inputs). UI never shows raw micros.
- `targeting`'s three recognized keys (`cities`/`devices`/`hours`) are
  simply omitted from the request body when their form input is empty —
  confirmed equivalent to `null`/`{}` server-side, no special-casing needed.

Scope still open, not started:
- ~~Optional stretch: embeddable vanilla-JS ad tag~~ done 2026-11-26, see
  "JavaScript SDK" below; traffic generator for load testing serving/pacing.

## Frontend: demo publisher site built (2026-10-11)

`demo-publisher-site/` — a second, deliberately separate Vite + React 18 +
TypeScript app (fixed dev port 5174) that plays the role of a real
publisher's page: a small fake blog ("The Daily Pulse", real written copy,
not lorem ipsum) with a 728×90 banner slot under the header and a 300×250
sidebar slot beside the article. No router/TanStack Query/RHF/Zod — there's
no auth, no forms, no mutations, so none of the advertiser dashboard's
extra libraries are pulled in, just plain `useState`/`useEffect`.

Key design points:
- `AdSlot.tsx` is the one reusable component: on mount it calls
  `GET /serve?slot=&city=&device=` (hardcoded demo city `"Pune"`, device
  derived from `window.innerWidth`), renders whatever creative wins (or a
  clean placeholder on `204`), fires the impression as a real
  **tracking-pixel beacon** (`new Image().src = impressionUrl`, not
  `fetch` — no CORS needed, the actual mechanism ad tech uses), and wraps
  the creative in a plain `<a href={clickUrl} target="_blank">` — clicking
  it *is* hitting `/t/click`, which charges the campaign and 302-redirects
  to the advertiser's landing page. No JS needed for the click path at all.
- React 18 StrictMode double-invokes effects in dev, and `/serve` mints a
  fresh token/requestId every call (no dedupe collision on a genuine repeat
  call) — guarded with a `useRef` "already fetched" flag so dev mode
  doesn't double-fire impressions. Verified: exactly 2 `/t/imp` requests on
  a fresh load (one per slot), not 4.
- `/t/imp` responds `204` (no body) by design, so an `<img>` beacon never
  fires `onload` for it — only `onerror`. Both must be treated as "request
  completed" for a fire-and-forget beacon with nothing to display; wiring
  only `onload` silently never shows the "impression recorded" confirmation
  even though the beacon request succeeds.
- `API_BASE` is a plain constant (`http://localhost:8080`), no env-based
  config — this is a demo, not a deployable publisher integration.

**One backend touch, same pattern as the advertiser dashboard's CORS
change**: extended `adpulse.cors.allowed-origins` in `application.yml` to
`http://localhost:5173,http://localhost:5174` (already comma-split by the
existing bean, no Java code changes). `./mvnw test` stayed 9/9 green after.

**Data bootstrap** (one-time SQL, not app code, same technique
`tools/loadgen/` already documents — there's no public/self-serve way to
create publishers/ad_slots, that endpoint is `ADMIN`-only): a `publishers`
row ("The Daily Pulse", id=2) with two `ad_slots` (`homepage-banner`
728×90 id=2, `sidebar-box` 300×250 id=3). A matching 728×90 creative was
added to the existing "Diwali Sale Campaign" via the advertiser dashboard's
own Add-creative form (nice symmetry — exercising the first frontend to
set up the second), and its `targeting` JSONB was simplified to just
`{"cities": ["Mumbai", "Pune"]}` so both demo slots reliably fill
regardless of time-of-day or viewport-based device heuristics.

Verified by a full manual browser walkthrough: both slots render real
creatives → impression beacons fire and the "✓ impression recorded"
caption appears for each → clicking an ad hits `/t/click` and lands on the
advertiser's real landing page (`https://example.com/landing`) → switching
to the advertiser dashboard tab shows the live SSE panel and summary cards
both reflect the new impression/click activity in real time, no reload.
`tsc -b` / `vite build` clean.

## Gotchas hit this session (don't rediscover these)

- Spring Boot 4 moved `@AutoConfigureMockMvc` to
  `org.springframework.boot.webmvc.test.autoconfigure` (not the old
  `org.springframework.boot.test.autoconfigure.web.servlet`), and split
  `spring-boot-starter-test` into granular per-feature test starters.
- The Initializr-generated `TestcontainersConfiguration` was package-private;
  made it `public` so other test packages can `@Import` it.
- Removed `@FutureOrPresent` from `CampaignRequest.startAt` — it blocked
  backdated/immediate-start campaigns, which serving tests need (a campaign
  has to already be within its date range to be servable).
- JJWT numeric claims: don't trust `claims.get(name, Long.class)` — Jackson
  may deserialize a JSON number as `Integer`, causing a cast failure. Store
  numeric claims as strings, parse back explicitly. Done in both
  `JwtService` and `TrackingTokenService`.
- Flipping the pacing default to `in-memory` broke
  `ServingFlowIntegrationTest`'s synchronous read of `campaign_spend_daily`
  right after a click — v2 only updates that table on the next scheduled
  flush (up to `flush-interval-ms` later), not inline. Fixed by wrapping the
  assertion in `Awaitility.await()` instead of reading immediately; this is
  correct under either strategy (row-lock's "lag" is just zero).
- A Homebrew `postgresql@14` service (unrelated to this project, already
  running on this machine) binds the same host port 5432 that
  `docker-compose.yml` maps AdPulse's Postgres to. When the app can't find
  its tables/roles despite Docker looking fine, check
  `lsof -nP -iTCP:5432 -sTCP:LISTEN` for a second listener before assuming
  it's a Docker or migration problem — `brew services stop postgresql@14`
  (restart it later with `start` if something else on the machine needs it).
- A host disk filling to near-zero free space while Docker is running can
  corrupt Docker Desktop's internal VM disk (`Docker.raw`) — surfaces as
  `Buffer I/O error on dev vda1` in its VM console log and content-store
  blobs going missing, and a plain Docker Desktop restart does **not** fix
  already-corrupted on-disk state. The real fix is quitting Docker, deleting
  `~/Library/Containers/com.docker.docker/Data/vms/0/data/Docker.raw`
  (~5GB, safe — Docker recreates it fresh), and relaunching; local Docker
  volumes (our Postgres data) are lost but trivially recreated by Flyway on
  next start.
- `tools/loadgen/` found a real gap in itself, not in the app: `/serve`
  picks the single highest bidder for a slot, so two leftover ACTIVE test
  campaigns with the same bid tie, and the tiebreak silently favors
  whichever the query returns first — a new load-test run's traffic can
  land on a *previous* run's campaign instead of its own, making the spend
  audit look wrong when the pacer is actually fine. Fixed by having the
  harness `UPDATE campaigns SET status='PAUSED' WHERE status='ACTIVE'`
  before creating its own campaign. Also: auditing `campaign_spend_daily`
  right after traffic stops doesn't work under the in-memory pacer — reads
  have to wait at least one full `flush-interval-ms`, not just "two
  consecutive equal polls," since the ledger sits motionless *between*
  flush ticks too and a naive stability check can mistake that for "done."
- A `<input type="datetime-local">`'s segment order follows the browser's
  locale, not necessarily MM/DD/YYYY — on this machine it's DD/MM/YYYY.
  Typing digits in the wrong order doesn't error, it silently overflows
  into the next segment (month "25" typed where day was expected becomes
  a garbled year like "52027"). Not a bug to fix, just a real trap when
  driving the form (by hand or by browser automation) — check which
  segment is actually focused (placeholder text like `dd`/`mm` shows it)
  rather than assuming US format.
- `zod`'s `.coerce.number()` (used for the creative form's width/height,
  typed as text inputs) makes a schema's *input* type (pre-coercion) differ
  from its *output* type (post-coercion). `tsc --noEmit` didn't catch the
  mismatch, but `tsc -b` (what `vite build` actually runs) did. Fix: type
  `useForm` as `useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>`
  rather than a single `z.infer<typeof schema>` generic, so the submit
  callback's parameter is correctly the coerced (output) type.
- `/serve`'s `targeting.hours` filter checks the *current* server hour
  (`LocalTime.now().getHour()`) — a test campaign targeted to specific
  hours (e.g. `[9,10,18]`) will correctly return `204` outside those hours.
  Easy to mistake for a bug when manually driving traffic for a demo;
  check the targeting JSON (or just omit `hours`) before assuming `/serve`
  is broken.
- Browser-automation gotcha (not an app bug): `window.open`/`target="_blank"`
  is silently blocked in this environment's automated Chrome, so an
  automated click on an `<a target="_blank">` produces no new tab and no
  network request at all — confirmed directly via `window.open(...)`
  returning `null`. Diagnose by temporarily removing `target` on the live
  DOM (not the source file) and re-clicking in the same tab; a real user's
  click is unaffected. Separately, the click-automation tool's coordinates
  are in *screenshot*-pixel space, not actual CSS/viewport pixel space —
  this machine's screenshot (1568px wide) and actual viewport (1920px
  wide) differ by a ~1.22x scale factor, so coordinates read from
  `getBoundingClientRect()` must not be passed to the click tool directly;
  use the coordinates as they appear in the screenshot instead.

## To resume

```
docker compose up -d        # repo root — local Postgres for dev
cd adpulse-backend
./mvnw test                  # NEEDS DOCKER RUNNING — first thing to try
./mvnw spring-boot:run       # backend on :8080

cd ../advertiser-dashboard
npm run dev                  # frontend dev server on :5173

cd ../demo-publisher-site
npm run dev                  # publisher demo site dev server on :5174
```

Backend, the advertiser dashboard, and the demo publisher site are all
done — the original roadmap is closed. See "Optional stretch" above for
ideas if picking this project back up.

## JavaScript SDK: embeddable ad tag (2026-11-26)

`adpulse-sdk/adpulse.js`: one dependency-free IIFE, no build step. A
publisher adds `<div data-adpulse-slot="…">` plus one `<script>` tag.
- Pull model: `GET /serve` per slot → render inside the signed
  `/t/click` link → `GET /t/imp` beacon.
- The impression is **viewable**, not on render: an IntersectionObserver
  needs ≥50% of the slot on screen for 1 continuous second, the timer
  resets on scroll-away or a hidden tab, and it fires once per slot.
  The beacon is `fetch` with `no-cors` + `keepalive` (no preflight,
  survives unload), with an `Image()` pixel fallback.
- Isolation: the SDK never throws into the host page; double-include and
  double-load are no-ops (`data-adpulse-state` guard).
- No backend change except adding `http://localhost:5175` to the default
  CORS origins (`/serve` is a cross-origin JSON fetch).
- Example: `npx http-server adpulse-sdk -p 5175 -c-1` →
  `http://localhost:5175/example/`. The demo React site still uses its own
  `AdSlot` component.

## Marketplace admin, keys and sidebar (2026-12-20)

- V4 migration: `publishers.publishable_key`, `advertisers.marketplace_id` and `sdk_key`, `users.publisher_id`, plus role `MARKETPLACE_ADMIN`.
- Act-as: `X-Act-As-Advertiser`, checked in `JwtAuthenticationFilter`. `AuthenticatedUser.advertiserScope()` refuses to fall through to platform-wide data.
- New endpoints:
  - `GET /api/v1/session`
  - `GET /api/v1/marketplace/advertisers`
  - `GET /api/v1/sdk/install`
- `/serve` now requires `key` and takes an optional `advertiser` key. Updated to match: the SDK, the demo site, loadgen (reads the slot's key from the DB), and the seed.
- Dashboard:
  - sidebar layout
  - `AdvertiserSwitcher` in the header
  - `SdkPage` (`/sdk`) with copyable snippets
  - switching clears the query cache and remounts the pages
- Tests: `MarketplaceAdminIntegrationTest` (4 tests), and the serving test now covers a missing or wrong key. 13 tests pass.

## UX hardening pass (2026-12-20)

Driven by TODOS.md ("keep roasting the site and make it simpler"). Each round was checked in the browser, including at 390px phone width.

- **Two real bugs fixed:**
  - Backend: the SSE live feed completes on an `ASYNC` re-dispatch, which the JWT filter doesn't re-run, so every closed dashboard tab logged an `AccessDenied ... response is already committed` stack. Fix: `dispatcherTypeMatchers(DispatcherType.ASYNC).permitAll()`.
  - Dashboard: any startup-refresh failure cleared the session, so every backend restart logged everyone out. Now only a real rejection (`ApiError` < 500) signs out; a network error shows "can't reach the server, you're still signed in".
- **Charts:** one library (Recharts removed) and one `MetricChart` showing one metric on a real axis; today's partial day is dashed.
- **Bundle:** pages are lazy-loaded; the entry chunk went from 1.7 MB to 240 KB.
- **Flows:**
  - a getting-started checklist for brand-new accounts
  - creatives pick a *Size* (from inventory) and are shown as image cards
  - a bid larger than a budget is rejected in the form
  - campaigns with no creatives can't be activated
  - the edit page is form-only
- **Sessions:** an expired session returns you to the page you were on (`?next=`, open-redirect safe); an explicit logout doesn't.
- **Errors:** a "Try again" button that refetches every failed query.
- **Accessibility:** skip link, named switcher items, every route checked for unnamed controls.
- **Ads:** the demo site and the SDK lay a wrong-shaped image (a square photo in a 728×90 banner) beside the headline instead of shrinking or cropping it.
- **Tests:** dashboard Vitest suite at 36 tests, backend at 17.

## Marketplace advertiser onboarding (2026-12-22)

- **Backend:** `POST /api/v1/marketplace/advertisers` (`OnboardAdvertiserRequest`: `name`, plus optional `loginEmail` and `loginPassword`). It is `@Transactional`, so a refused login also rolls back the advertiser row. Responses:
  - 409 for a duplicate name in the marketplace (case-insensitive) or an email already in use
  - 400 for an email with no password, or a blank name
  - 403 for anyone who isn't a marketplace admin
- **New constructor:** `Advertiser(name, status, marketplaceId)` replaces the SQL `UPDATE` the tests used to join a marketplace.
- **Dashboard:** `OnboardAdvertiserForm` (RHF + Zod schema in `lib/onboardForm.ts`), with a "You run it / Give them a login" toggle. It's reachable from three places:
  - the SDK & keys page
  - the switcher's "Add advertiser" item
  - the no-advertiser screen
  On success, `addAdvertiser` in the AuthContext adds the advertiser to the switcher, starts acting as it, and opens the dashboard with its getting-started steps.
- **Storefront (TODOS: "make the marketplace site more lively"):**
  - a rotating promo strip
  - a live festive-sale countdown
  - staggered hero entrance with a slowly drifting photo
  - scroll-reveal product cards
  - a cart badge bump and an "Added to bag · View bag" toast
  - a slide-in cart drawer
  - an ad-slot shimmer and fade-in
  All of it respects reduced motion.
- **Managing advertisers:**
  - **Bug fixed:** `/serve` never checked `advertisers.status`, so suspending an advertiser didn't stop its ads. The serving query now requires `adv.status = 'ACTIVE'`.
  - **New endpoints:**
    - `PATCH /api/v1/marketplace/advertisers/{id}/status`
    - `PUT /api/v1/marketplace/advertisers/{id}/login` (creates the login, or resets it; the password is never returned)
  - **Install response:** each advertiser now carries its `loginEmail`.
  - **Dashboard:**
    - the keys table has a Login column and a Manage panel (Suspend uses `ConfirmButton`)
    - a banner shows on every page while you're viewing a suspended advertiser
- **Sign out everywhere on reset:**
  - V5 adds `users.token_version`; every JWT carries it as the `tv` claim, and `User.changeCredentials` bumps it.
  - `JwtAuthenticationFilter` and `/auth/refresh` both refuse a stale version.
  - The filter check costs one primary-key read per authenticated call. Without it, a reset user would keep working for up to the 15-minute access TTL. Public `/serve` and `/t/**` calls carry no token, so they never pay for it.
  - Tokens minted before V5 have no `tv`, so they count as version 0 and keep working.
- **Native in-feed ad on the storefront:**
  - A sponsored product card in Mela's grid (third position), served from a new 300×250 slot `in-feed-card`. The seed creates it idempotently; it's id 4 locally.
  - **Page de-dup:** each slot is its own highest-bid auction, so the card would have repeated the sidebar ad. `/serve` now takes `exclude` (creative ids already on the page). The card waits one task so every slot has registered in `lib/pageAds.ts`, then excludes their creatives.
  - **Impressions:** counted only when the card is viewable (at least 50% on screen for 1 s), the same rule the SDK uses. With no fill, no card is shown.
  - **Filters:** the card is a keyed grid sibling, so filtering doesn't remount or re-serve it.
- **Per-placement reporting:**
  - **V6:** `clicks.slot_id`, written from the tracking token on every click. Older rows were backfilled only where `request_id` matches an impression. Locally that covered 31 live clicks, not the seed's synthetic ones.
  - **Endpoint:** `GET /api/v1/reports/placements`. It aggregates impressions and clicks separately and FULL OUTER JOINs them, so a slot with only clicks still shows. Leftover null-slot clicks appear as an "Earlier clicks" row, so totals still add up.
  - **Seed:** history clicks now pick a slot the same way their impressions do.
  - **Local DB:** the ~49k existing synthetic clicks were attributed by the seed's own rule (728×90 → slot 2, 300×250 → slot 3) with a one-off SQL, at the user's choice.
  - **Dashboard:** `PlacementsSection` (share bar, Best CTR among slots with ≥100 impressions) on the Dashboard and Campaign detail.
- **Marketplace floor price (V8):**
  - **Backend:** `ad_slots.floor_cpc_micros` plus `AND camp.bid_micros >= ?` in the candidate SQL. `PUT /api/v1/marketplace/slots/{id}/floor` is validated 0 to ₹1,000, and returns 404 for slots of other sites.
  - **Dashboard:** `SlotFloorEditor` is an inline rupee input in the SDK & keys slots table. Parsing is in `lib/floor.ts` (blank = no floor). Saving updates the install cache and invalidates the marketplace report.
  - **Verified in the browser:** typing ₹5000 shows "At most ₹1000". A ₹50 floor on in-feed-card (bids are ₹0.75 to ₹6) made `/serve?slot=4` return 204 while slot 3 still returned 200. Clearing it brought back 200.
  - **Gotcha:** the test helper `insertActiveCampaign` always makes 333×111 creatives, so test slots must be that size.
- **SDK 1.1.0: page de-dup and native format:**
  - **De-dup:** requests are serialised through one promise queue so each can send `exclude=` the creatives already served on the page. Parallel requests would race and pick the same top bid. Each request has a 5 s AbortController deadline so a hung one can't stall the queue. Fixed-size slots go first and native last, because native fits anything.
  - **Native:** `data-adpulse-format="native"` renders a card (image, Sponsored label, headline, "Learn more") that inherits the host's font and colour, and hides itself (`display:none`) on no fill.
  - **Verified in the browser:** on the example page, slots 2, 3 and 4 requested one after another with `exclude` going from empty to `45` to `45,46`, and showed three different ads. A native slot pinned to a non-existent advertiser key hid itself.
  - **Dashboard:** the SDK & keys page now shows a native snippet, using the slot named for feeds.
- **Marketplace report (`/marketplace`):**
  - **Shows:** revenue, impressions, clicks and CTR for the last 14 days, a per-slot table (`PlacementTable`, now split out of `PlacementsSection`), and revenue by advertiser with "Act as" for the marketplace's own advertisers.
  - **Backend:** `byPlacement` gained a `publisherId` filter; `byAdvertiserOnPublisher` is new.
  - **Fill rate (V7 `slot_requests_daily`):** `ServeRequestCounter` keeps LongAdders per slot and day and flushes one batched `ON CONFLICT` upsert every 5 s, plus one on shutdown. Requests with a bad key aren't counted. A crash can lose up to 5 s of counts, which is acceptable for a ratio but would not be for money. The Marketplace page shows a Fill rate tile and column, and lists slots that were requested but never filled.
  - **Fill-rate trend:** the report's `fillDaily` has one row per day (`generate_series`, so missing days are 0 requests). The chart plots daily fill %, with no-request days as null (a gap, not a false 0% crash). Markers appear when there are fewer than 3 points, and a caption says when counting started.
  - **Seeded history:** the seed backfills past days of `slot_requests_daily` from its impressions (90–97% fill, with a dip to about 72% eight to ten days back). It uses DO NOTHING on conflict and past days only. Run `SEED_TRAFFIC=0 node tools/seed/seed-demo-data.mjs` to add it to an existing DB. Points with gaps on both sides get their own marker (`markers.discrete`), so today's partial day is visible after an empty day.
  - **Bug found while verifying:** `/serve?exclude=1,,2` (or a trailing comma, or an empty value) returned a 500, because Spring binds the empty items as nulls and `Set.copyOf` throws on null. Nulls are now dropped; covered by a test.
  - **Gotcha:** "Unresolved compilation problems" in surefire means the IDE's Eclipse compiler wrote into `target/` mid-build. Run `./mvnw clean test`.
- **Gotcha:** `./mvnw -q compile` once reported success while `SecurityConfig` still called the old filter constructor, because the incremental build didn't recompile it. Use `clean compile` after changing a constructor.
- **Tests:** backend 27 (10 new), dashboard 58 (22 new).

## Reference

Published architecture diagram — module map, full database schema
reference, auth, campaign state machine, the serving/tracking request
lifecycle, the pacing v1-vs-v2 mechanism, and reporting. **Does not yet
cover the live dashboard feed (SSE)** — last updated before that landed.
Re-read before assuming the rest is stale:
https://claude.ai/code/artifact/0038e42f-7f9d-4b44-9a79-8dbfd2cf5c22
