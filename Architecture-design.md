# AdPulse — Architecture of All Modules

A module-by-module reference for the whole system: the Spring Boot backend's ten feature packages, the full database schema, and both React frontends. Written to be read standalone — each section explains what the module owns, its key classes/endpoints, and the mechanisms that make it non-trivial.

---

## 1. System overview

Three deployable pieces, one PostgreSQL database:

```mermaid
flowchart LR
    subgraph Frontends
        AD["advertiser-dashboard\n:5173 — React + TanStack Query"]
        DP["demo-publisher-site\n:5174 — React, ad slots"]
    end

    subgraph BE["adpulse-backend :8080 — Spring Boot, package-per-feature"]
        AUTH[auth]
        ADV[advertiser]
        CAMP[campaign]
        CREA[creative]
        PUB[publisher]
        SERVE[serving]
        TRACK[tracking]
        PACE[pacing]
        REPORT[reporting]
        COMMON[common]
    end

    PG[("PostgreSQL :5432\npartitioned impressions/clicks")]

    AD -- "JWT + REST" --> AUTH
    AD -- REST --> CAMP
    AD -- REST --> CREA
    AD -- REST --> REPORT
    REPORT -. "SSE push, 2s" .-> AD

    DP -- "GET /serve" --> SERVE
    DP -- "beacon: GET /t/imp" --> TRACK
    DP -- "click: GET /t/click" --> TRACK

    SERVE --> PACE
    TRACK --> PACE
    AUTH --> PG
    ADV --> PG
    CAMP --> PG
    CREA --> PG
    PUB --> PG
    SERVE --> PG
    TRACK --> PG
    PACE --> PG
    REPORT --> PG
```

**Module layering convention** (applies to every backend module below): `domain` (entities/value types) → `repo` (data access — Spring Data JPA for CRUD, plain `JdbcTemplate` for anything on a hot path or spanning aggregates) → `service` (business logic, transactions) → `web` (controllers, request/response DTOs). `security` and `scheduling` appear where a module needs them.

---

## 2. Backend modules

### 2.1 `common` — cross-cutting infrastructure

Not a feature; shared plumbing every other module depends on.

- `ApiExceptionHandler` — `@ControllerAdvice` turning `NotFoundException` → 404, `ConflictException` → 409, validation failures → 400, each as an RFC 7807 Problem Detail body.
- `NotFoundException`, `ConflictException` — the two exception types every service throws instead of hand-rolling `ResponseEntity` error bodies.

### 2.2 `auth` — accounts, JWT issuance, request authentication

| Class | Role |
|---|---|
| `User`, `Role` | domain — `email`, `passwordHash`, `role` (`ADMIN`/`ADVERTISER`), nullable `advertiserId` |
| `UserRepository` | JPA |
| `AuthService` | register/login/refresh business logic, BCrypt password hashing |
| `JwtService` | mints and parses JWTs (access + refresh) |
| `AuthenticatedUser` | the Spring Security principal — `userId`, `email`, `role`, `advertiserId` |
| `JwtAuthenticationFilter` | reads `Authorization: Bearer`, populates the `SecurityContext` |
| `SecurityConfig` | the filter chain, CORS, which paths are public |
| `AuthController` | `POST /api/v1/auth/{register,login,refresh}` |

**JWT shape** (`JwtService`): HMAC-signed, claims are `sub` (userId), `email`, `role`, `advertiserId` (as a string, or `null` for admins), and `type` (`access` or `refresh`) — the `type` claim is checked on every parse, so a refresh token can never authenticate a normal request and vice versa. Access tokens live 15 minutes, refresh tokens 7 days (`adpulse.jwt.access-token-ttl-minutes` / `refresh-token-ttl-days`), and **refresh tokens are never rotated** — the same refresh token is reused for the full 7 days.

**Authorization model:** `SecurityConfig` permits `/api/v1/auth/**` and `/serve`, `/t/**` without authentication; every other endpoint requires a valid access JWT. Role gating is per-method `@PreAuthorize("hasRole('ADVERTISER')")` / `('ADMIN')`, not path-based.

**One user ↔ one advertiser:** enforced at the database level (`users.advertiser_id UNIQUE`), not just in application code — see §3.

### 2.3 `advertiser` — advertiser accounts (admin-managed)

| Class | Role |
|---|---|
| `Advertiser`, `AdvertiserStatus` | domain — `name`, `status` (`ACTIVE`/`SUSPENDED`) |
| `AdvertiserService` | admin list, `/me` for the logged-in advertiser, suspend/activate |
| `AdvertiserController` | `GET /api/v1/advertisers` (admin), `GET /me`, `PATCH /{id}/status` (admin) |

A suspended advertiser's campaigns are **not** automatically paused — suspension is an account-level gate the serving path doesn't currently check (campaign `status` is the only thing `/serve` looks at).

### 2.4 `campaign` — campaign CRUD and lifecycle

| Class | Role |
|---|---|
| `Campaign`, `CampaignStatus` | domain — bid/budgets in micros, `targeting` as a `Map<String,Object>` (JSONB), optimistic-locking `version` |
| `CampaignRepository` | JPA, `findAllByAdvertiserId` for non-admin scoping |
| `CampaignService` | CRUD, the state machine, ownership checks |
| `CampaignController` | full REST surface, see below |

**State machine:** `DRAFT → ACTIVE ⇄ PAUSED`. `EXHAUSTED` and `ENDED` are **not** reachable via any API call — `EXHAUSTED` is set by the pacing module the moment a charge would exceed the budget; `ENDED` is reserved for a scheduled job that doesn't exist yet (campaigns past `endAt` aren't currently auto-ended). `DELETE` only succeeds on `DRAFT` campaigns — pause or let a live campaign exhaust instead of deleting it.

**Ownership scoping:** every lookup goes through `findOwned()`, which returns **404, not 403**, when a campaign belongs to a different advertiser — deliberately indistinguishable from "doesn't exist," so cross-tenant probing can't even confirm an ID is in use.

**Endpoints** (`/api/v1/campaigns`): `GET` (paginated list), `GET /{id}`, `POST`, `PUT /{id}`, `DELETE /{id}`, `POST /{id}/activate`, `/pause`, `/resume`. Every response now also carries `spendMicros` — a real lifetime-spend lookup against the pacing ledger (added this session; batched for the list endpoint, single-lookup for everything else — see `reporting`'s `ReportingRepository`).

### 2.5 `creative` — creatives nested under a campaign

| Class | Role |
|---|---|
| `Creative`, `CreativeStatus` | domain — `headline`, `imageUrl`, `clickUrl`, `width`, `height`, `status` (`ACTIVE`/`PAUSED`) |
| `CreativeService` | CRUD, same ownership scoping as campaigns (via the parent campaign) |
| `CreativeController` | `/api/v1/campaigns/{campaignId}/creatives` (list, create), `/api/v1/creatives/{id}` (update, delete) |

A creative's `width`/`height` is what `/serve` matches against an `AdSlot`'s size — there's no resizing or cropping, only an exact match.

### 2.6 `publisher` — publishers and ad slots (admin-only)

| Class | Role |
|---|---|
| `Publisher` | `name`, `domain` |
| `AdSlot` | `publisherId`, `name`, `width`, `height` — what a publisher page requests an ad into |
| `PublisherController` | full CRUD, every endpoint `@PreAuthorize("hasRole('ADMIN')")` |

No self-serve way for a publisher to register itself — both demo sites' publishers/ad_slots were bootstrapped with direct SQL (documented in `tools/loadgen/`'s README and `PROGRESS.md`), since this endpoint is intentionally admin-gated and neither frontend built this session needed a publisher-facing UI.

### 2.7 `serving` — the ad decision engine

The most algorithmically interesting module. `GET /serve?slot=&city=&device=` is public (no auth).

| Class | Role |
|---|---|
| `ServeContext` | `(city, device, hour)` — the request's targeting dimensions |
| `TargetingRule` (sealed interface) | `CityRule`, `DeviceRule`, `HourRule` — each a `record` with a `matches(ServeContext)` method; an empty set on a rule means "unconstrained on this dimension" |
| `TargetingEvaluator` | ANDs every rule a campaign's `targeting` JSONB actually specifies |
| `Candidate` / `ServingRepository` | `JdbcTemplate` query joining `ACTIVE` campaigns (within their date range) to creatives matching the slot's exact width/height |
| `TrackingToken(Service)` | mints/parses the signed, short-lived tokens embedded in the response |
| `ServingService` | orchestrates: find candidates → filter by targeting → pick highest bid → mint tokens |
| `ServeController` / `ServeResponse` | the HTTP layer; `ServeResponse` is `(creativeId, headline, imageUrl, impressionUrl, clickUrl)` |

**Decision algorithm** (`ServingService.serve`): load every `ACTIVE` candidate whose creative size matches the slot, filter to those whose targeting matches the request context, then take the single highest bidder (`Comparator.comparingLong(Candidate::bidMicros)`) — plain highest-CPC-bid-wins, no eCPM/CTR-prediction ranking yet. A `204 No Content` (empty `Optional`) is a normal "no fill," not an error.

**Tracking tokens:** two signed, short-lived JWTs are minted per serve — one `IMPRESSION`, one `CLICK` — sharing a single random `requestId` (`UUID`) but each carrying its own `type` claim so one token can't be replayed as the other. They're signed with a **separate secret** from the auth JWTs (`adpulse.tracking.secret`) and deliberately carry no user identity — anyone holding the token can fire it, exactly like a real ad-tracking pixel/redirect URL.

### 2.8 `tracking` — consuming impression/click tokens

Public endpoints, no auth: `GET /t/imp?token=`, `GET /t/click?token=`.

| Class | Role |
|---|---|
| `TrackingWriteRepository` | `JdbcTemplate` — dedupe-insert + the real event-table insert |
| `TrackingService` | the two flows below |
| `TrackingController` | thin HTTP wrapper — `/t/imp` returns `204`, `/t/click` returns `302` |

**Impression flow:** parse+validate the token → `INSERT ... ON CONFLICT DO NOTHING` into `impression_dedupe` keyed by `requestId` (a no-op return if already seen) → insert the real `impressions` row → tell the pacer to record a free impression (CPC pricing — impressions cost nothing, they're just counted).

**Click flow:** parse+validate the token → look up the creative (for its landing-page URL, needed regardless of dedupe outcome) → dedupe-insert into `click_dedupe`; only on a genuine first-time click does it look up the campaign, ask the `BudgetPacer` to charge the bid, and insert the `clicks` row with `cost_micros` reflecting whatever the pacer actually allowed (0 if denied) → **always** returns a `302` redirect to the landing page, whether or not this was a dedupe no-op or a denied charge, since the visitor should land on the page regardless.

**Why dedupe tables exist separately from the event tables:** `impressions`/`clicks` are range-partitioned (see §3), and Postgres requires a partitioned table's unique constraints to include the partition key — so there's no way to put a single global `UNIQUE(request_id)` directly on `impressions`. `impression_dedupe`/`click_dedupe` are small, unpartitioned, single-purpose tables that give one global idempotency check outside the partitioning constraint entirely.

### 2.9 `pacing` — budget enforcement, two interchangeable strategies

The hot-path module: every click runs through this before it's allowed to cost anything.

```java
public interface BudgetPacer {
    boolean chargeIfBudgetAllows(Long campaignId, LocalDate day, long costMicros);
    void recordFreeImpression(Long campaignId, LocalDate day);
}
```

Selected by `adpulse.pacing.strategy` (`row-lock` | `in-memory`, **default `in-memory`**), a `@ConditionalOnProperty`-gated bean swap — comparing the two is a config flip, not a `git checkout`.

| | `RowLockBudgetPacer` (v1) | `InMemoryBudgetPacer` (v2, default) |
|---|---|---|
| Mechanism | `SELECT ... FOR UPDATE` on the campaign's `campaign_spend_daily` row, every click | Lock-free CAS loop over an in-process `AtomicReference<BudgetSnapshot>`, warmed from Postgres on first access |
| Durability | Synchronous — every charge is committed immediately | A `PacingFlushScheduler` batches writes to `campaign_spend_daily` every `flush-interval-ms` (default 1000ms) |
| Correctness | Exact — serializes every click against the same campaign+day | Exact *within one JVM* — the CAS loop never lets two threads both "win" a charge that together overspend |
| Honest tradeoff | Throughput — every click on the same campaign+day contends for one row lock | A bounded durability gap: unflushed spend is lost on crash, bounded by `flush-interval-ms × throughput` — not a race condition |
| Measured (`tools/loadgen/`) | ~600 req/s, p95 ~610ms under sustained contention | **~1,600 req/s (~2.5x)**, p95 ~230-270ms (~1/3) |

**Exhaustion:** both strategies flip the campaign to `EXHAUSTED` the moment a charge is denied — v2 de-duplicates this DB write per campaign via an `AtomicBoolean` (`exhaustionNotified`) so it happens at most once even though every subsequent denied click would otherwise re-trigger it.

**`campaign_spend_daily`** (see §3) is the single source of truth both strategies read and write — it is *not* derived from the raw `impressions`/`clicks` tables, and reporting's rollup is built from those raw tables instead specifically so pacing's hot path never has to touch them.

### 2.10 `reporting` — analytics, the live feed, and (this session) spend aggregation

| Class | Role |
|---|---|
| `ReportingRepository` | all the SQL — see below |
| `ReportingService` | principal-scoping wrapper (`advertiserId` or `null` for admin) |
| `ReportingController` | `/api/v1/reports/{overview, campaigns/{id}, campaigns/{id}/creatives}` |
| `LiveMetricsRegistry` | holds subscribed `SseEmitter`s — admins in one list, advertisers in a `ConcurrentHashMap` keyed by `advertiserId` |
| `LiveMetricsBroadcastScheduler` | `@Scheduled` push every `live-feed-interval-ms` (default 2000ms) |
| `LiveMetricsController` | `GET /api/v1/stream/metrics` (SSE) |
| `RollupRefreshScheduler` | `@Scheduled REFRESH MATERIALIZED VIEW CONCURRENTLY` every 10s |

**Two parallel read paths, deliberately different freshness:**
- `overview()` / `dailySeries()` / `byCreative()` read `creative_daily_rollup`, a materialized view rebuilt from the raw partitioned `impressions`/`clicks` tables every 10s — this is the only place creative-level CTR breakdowns exist, since `campaign_spend_daily` has no `creative_id`.
- `liveMetrics()` (backing the SSE feed) reads `campaign_spend_daily` directly — the same ledger pacing writes to — so the live panel's staleness is bounded only by the pacer's flush interval (as little as the row-lock strategy's zero lag), not the rollup's 10s window.

**Spend-to-date aggregation (added this session):** `spendForCampaign(Long)` and the batched `spendByCampaignIds(List<Long>)` both sum `campaign_spend_daily.spend_micros` directly — the live ledger, unbounded by any reporting date range, the only correct source for a campaign's full lifetime spend. `CampaignController` calls these for every `CampaignResponse` it returns.

**SSE wire details:** standard `text/event-stream`; the backend needs an `Authorization` header to authenticate the subscribe request, which the browser's native `EventSource` API cannot send — the advertiser-dashboard frontend works around this with a hand-rolled `fetch` + `ReadableStream` reader (see §4).

---

## 3. Database schema

Three Flyway migrations, one PostgreSQL 16 database. Money is **always** a `BIGINT` of micros (1,000,000 micros = ₹1) — never a float, anywhere.

```mermaid
erDiagram
    advertisers ||--o| users : "1:1 via advertiser_id"
    advertisers ||--o{ campaigns : owns
    campaigns ||--o{ creatives : has
    campaigns ||--o{ campaign_spend_daily : "pacing ledger"
    publishers ||--o{ ad_slots : has
    campaigns ||--o{ impressions : serves
    creatives ||--o{ impressions : served_as
    ad_slots ||--o{ impressions : "served into"
    campaigns ||--o{ clicks : charges
    creatives ||--o{ clicks : "clicked on"
    impressions ||--o{ impression_dedupe : "idempotency key"
    clicks ||--o{ click_dedupe : "idempotency key"
```

### V1 — core schema (`advertisers`, `users`, `campaigns`, `creatives`)

- **`advertisers`** — `id`, `name`, `status` (`ACTIVE`/`SUSPENDED`).
- **`users`** — `email` (unique), `password_hash`, `role` (`ADMIN`/`ADVERTISER`), `advertiser_id` (**`UNIQUE`**, nullable). A `CHECK` constraint (`advertiser_role_requires_advertiser_id`) enforces that `ADVERTISER` rows always have one and `ADMIN` rows never do — the 1:1 user↔advertiser rule is a database invariant, not just application logic.
- **`campaigns`** — `advertiser_id` FK, `status` (`DRAFT`/`ACTIVE`/`PAUSED`/`EXHAUSTED`/`ENDED`), `bid_micros`/`daily_budget_micros`/`total_budget_micros` (all `CHECK (> 0)`), `start_at`/`end_at` (`CHECK (end_at > start_at)`), `targeting JSONB`, optimistic-lock `version`. Indexed on `advertiser_id` and `status`.
- **`creatives`** — `campaign_id` FK with `ON DELETE CASCADE`, `headline`/`image_url`/`click_url`, `width`/`height` (`CHECK (> 0)`), `status`.

### V2 — serving, tracking, and the pacing ledger

- **`publishers`**, **`ad_slots`** (`publisher_id` FK, `width`/`height`) — what a publisher page requests an ad into.
- **`campaign_spend_daily`** — `(campaign_id, day)` composite primary key, `spend_micros`/`impressions`/`clicks` counters. This is what the pacer locks/CASes on, **not** the raw event tables below.
- **`impressions`**, **`clicks`** — **range-partitioned by time** (`served_at`/`clicked_at`), the highest-volume tables in the system; partitioning keeps old data cheap to query (and droppable) without indexing the whole history. A Postgres constraint drives an unusual shape here: a partitioned table's primary key *must* include the partition key, so each PK is `(id, served_at)` / `(id, clicked_at)` rather than just `(id)` — which is also exactly why global request-id idempotency can't live on these tables directly (see dedupe tables below). `clicks.impression_id` is **not** a real foreign key (impressions' PK is composite, a plain column can't reference it) — acceptable for an analytics-only link. Monthly partitions are bootstrapped from one month ago through three months ahead via a `DO` block driven off `now()`, plus a `DEFAULT` partition as a catch-all; a production system would recreate this logic as a monthly scheduled job instead of a one-time migration.
- **`impression_dedupe`**, **`click_dedupe`** — small, unpartitioned, single-purpose tables keyed by `request_id PRIMARY KEY`, existing purely so idempotency has one global uniqueness check outside the partitioning constraint. Rows older than the tracking-token TTL are safe to prune — not implemented yet, noted as a future scheduled job.

### V3 — reporting rollup

- **`creative_daily_rollup`** (materialized view) — impressions `LEFT JOIN`ed to a per-day click/spend aggregate, grouped by `(campaign_id, creative_id, day)`, with a unique index on that same triple (required for `REFRESH MATERIALIZED VIEW CONCURRENTLY`, which is what lets the 10s refresh job run without blocking reads). Built from the raw partitioned tables, not `campaign_spend_daily`, specifically because the ledger carries no `creative_id`.

---

## 4. Frontend #1 — `advertiser-dashboard`

Vite + React 18/19 + TypeScript, react-router-dom, TanStack Query, React Hook Form + Zod, Recharts and ApexCharts. Styled with Tailwind v4 + shadcn tokens, using **Cult UI** components (Halo button/input/field/select/card/badge/progress, RollingNumber, CircuitBoard) vendored into `src/components/ui/` (redesigned 2026-12-20; previously plain hand-written CSS).

```
src/
  api/          client.ts (fetch wrapper + ApiError), tokenStore.ts (in-memory access token,
                localStorage refresh token), auth.ts, campaigns.ts, creatives.ts, reports.ts, types.ts
  auth/         AuthContext.tsx (login/register/logout, silent refresh on mount), RequireAuth.tsx
  hooks/        useLiveMetrics.ts — hand-rolled SSE reader
  lib/          money.ts (micros↔rupees, BigInt-safe), creativeForm.ts (shared Zod schema),
                queryClient.ts
  components/   Layout.tsx, icons.tsx (hand-authored SVG set incl. the animated logo),
                CreativesSection.tsx (live creative CRUD), CreativeFormFields.tsx (shared fields),
                StagedCreativeEditor.tsx (local-state-only, pre-campaign-creation),
                LiveMetricsPanel.tsx, SpendChart.tsx, ReportsSection.tsx, StatusBadge.tsx,
                FormField.tsx, QueryState.tsx
  pages/        LoginPage, RegisterPage, DashboardPage, CampaignsListPage,
                CampaignDetailPage, CampaignFormPage (shared by /new and /:id/edit)
```

**Routing** (`App.tsx`): `/login`, `/register` public; everything else behind `RequireAuth` + a shared `Layout`. `CampaignFormPage` is the single component behind both `/campaigns/new` and `/campaigns/:id/edit` — it branches on whether a route `:id` param is present.

**Auth flow:** access token kept in memory only (never persisted); refresh token in `localStorage`. On app mount, `AuthContext` silently calls the refresh endpoint if a refresh token exists, so a page reload doesn't force re-login. Refresh tokens are never re-persisted after a refresh call, since the backend never rotates them.

**Live data:** `useLiveMetrics` opens a `fetch` request to `GET /api/v1/stream/metrics` with `Accept: text/event-stream` and manually parses the SSE wire format off a `ReadableStream`, line-buffering across chunk boundaries, with a 2-second reconnect loop — built specifically because `EventSource` cannot send the `Authorization` header this endpoint requires.

**Creative editing (added this session):** two editors share one Zod schema (`lib/creativeForm.ts`) and one field layout (`CreativeFormFields.tsx`):
- `CreativesSection` — the "live" editor, used on `CampaignDetailPage` and the edit-mode `CampaignFormPage`; every add/edit/delete is a real mutation against a campaign that already exists.
- `StagedCreativeEditor` — used only on the create-mode `CampaignFormPage`, before a campaign (and therefore a valid `campaignId` FK target) exists. Holds `CreativeRequest[]` in local component state with no network calls; on the campaign form's submit, the campaign is created first, then every staged creative is POSTed via `Promise.allSettled`. If everything succeeds, the user is navigated straight to the campaign detail page; if anything fails, the page switches to showing the real `CreativesSection` for the now-existing campaign so failures can be retried in place.

**Money handling:** `lib/money.ts` converts rupee-decimal form input to integer micros via string/`BigInt` math — never `parseFloat(x) * 1_000_000` — avoiding float rounding error on real inputs like `19.99`.

---

## 5. Frontend #2 — `demo-publisher-site`

Vite + React + TypeScript, fixed dev port 5174. Deliberately minimal: no router, no TanStack Query, no form library, no auth — just `useState`/`useEffect`, because none of that is needed to prove the serving/tracking loop works from a real, independent HTTP client.

```
src/
  api.ts                   serve(slotId, city, device) -> ServeResponse | null; API_BASE constant
  components/AdSlot.tsx    the entire ad-serving mechanism (unchanged all session)
  App.tsx                  page shell — currently "Mela," a fake ecommerce storefront
```

**`AdSlot.tsx`** — the one component that actually talks to AdPulse:
1. On mount, `fetch`es `GET /serve?slot=&city=&device=`; renders the winning creative, or a placeholder on `204`.
2. Fires the impression as a real tracking-pixel beacon: `new Image().src = impressionUrl`. Since `/t/imp` returns `204` (no body), the `<img>` only ever fires `onerror`, never `onload` — both are wired to the same "mark fired" handler.
3. Wraps the creative in a plain `<a href={clickUrl} target="_blank">` — the browser's own click *is* the `/t/click` request; no JS is involved in the charge-and-redirect path at all.
4. Guards against React 18 StrictMode's dev-mode double effect invocation with a `useRef` "already fetched" flag — necessary because `/serve` mints a fresh token/requestId on every call, so a naive effect would fire two genuinely different impressions.

**`App.tsx`** (rebuilt this session as "Mela," an ecommerce storefront — see `Edits.md`): header with category nav and a local-state cart counter, a promo strip, a hero banner, an 8-item product grid with category-colored placeholder tiles, and a sidebar. The two `AdSlot` instances (728×90 banner, 300×250 sidebar) sit in the same structural positions they always have — only the surrounding page content and styling changed; `AdSlot.tsx` itself was never touched.

---

## 6. Cross-cutting concerns

- **Money:** every amount, everywhere (backend `BIGINT`, frontend state, form values) is an integer of micros until the last possible moment it's displayed or typed by a human. `formatMicros`/`rupeesToMicros`/`microsToRupees` (frontend) and the `_micros` column suffix convention (backend) are the only places the conversion happens.
- **Two separate JWT secrets:** `adpulse.jwt.secret` (user authentication) and `adpulse.tracking.secret` (ad-serving tokens) are deliberately independent — a tracking token proves "this specific ad was served," not "this is an authenticated user," and carries no user identity at all.
- **CORS:** no configuration existed at all until this session's frontend work. `SecurityConfig` now exposes a `CorsConfigurationSource` bean driven by `adpulse.cors.allowed-origins` (comma-split), currently `http://localhost:5173,http://localhost:5174`.
- **Error shape:** every error response is an RFC 7807 Problem Detail body (`ApiExceptionHandler`), consumed uniformly by both frontends' `ApiError` wrapper.
- **"Not found" over "forbidden":** both cross-tenant campaign access and invalid/expired tracking tokens deliberately return 404-shaped errors rather than 403 — never confirming that something a requester shouldn't see actually exists.
- **JPA vs. JDBC:** Spring Data JPA is used for straightforward CRUD (`auth`, `advertiser`, `campaign`, `creative`, `publisher`); plain `JdbcTemplate` is used anywhere on the serving/tracking/pacing hot path or spanning an aggregate query (`serving`, `tracking`, `pacing`, `reporting`) — a deliberate split, not inconsistency.

## 7. Dev topology

```
docker compose up -d        # Postgres 16, :5432 (repo-root docker-compose.yml)
adpulse-backend  ./mvnw spring-boot:run     → :8080
advertiser-dashboard  npm run dev            → :5173
demo-publisher-site   npm run dev            → :5174
```

Backend tests use Testcontainers (a throwaway Postgres per run), independent of the `docker-compose.yml` instance used for normal dev. `tools/loadgen/` is a standalone Java CLI (its own Maven module, outside `adpulse-backend`'s build) used only to load-test the two pacing strategies against a running instance — it is not part of the deployed application.
