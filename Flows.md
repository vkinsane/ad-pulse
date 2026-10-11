# AdPulse — end-to-end flows

Every request flow in the app, actor → endpoint → backend → DB. No
frontend exists yet (see `PROGRESS.md`) — "frontend" below means the
future React advertiser dashboard / demo publisher page; today these
flows are exercised directly via `curl`/Postman/a browser hitting the API.
Full architecture (module map, schema, diagrams) is in the published
blueprint linked from `PROGRESS.md`; this file is the flow-by-flow detail.

---

## 1. Auth

### 1.1 Register (advertiser)
- **Actor**: anyone, public, no token.
- **Request**: `POST /api/v1/auth/register` `{email, password, advertiserName}`
- **Flow**:
  1. `AuthController` → `AuthService.register(...)`.
  2. Creates one `advertisers` row (status `ACTIVE`) and one `users` row
     (`role=ADVERTISER`, `advertiser_id` set, `password_hash` via
     `BCryptPasswordEncoder`) — both through Spring Data JPA.
  3. `JwtService` mints an access token (15 min) + refresh token (7 day),
     both carrying `userId`, `role`, `advertiserId` as claims.
- **DB**: `INSERT advertisers`, `INSERT users`.
- **Response**: `201` + `{accessToken, refreshToken, tokenType, expiresInSeconds}`.

### 1.2 Login
- **Request**: `POST /api/v1/auth/login` `{email, password}`
- **Flow**: `AuthService.login` → `UserRepository.findByEmail` → `BCryptPasswordEncoder.matches` → mint tokens (same shape as register). Bad credentials → `401` via `BadCredentialsException`.
- **DB**: `SELECT` on `users` only.

### 1.3 Refresh
- **Request**: `POST /api/v1/auth/refresh` `{refreshToken}`
- **Flow**: `JwtService.parse(token, TYPE_REFRESH)` validates signature/expiry/type claim → mints a new access token. No DB hit — everything needed is in the refresh token's claims.

### 1.4 Every authenticated request (cross-cutting)
- `JwtAuthenticationFilter` (runs once per request, before the controller): reads `Authorization: Bearer`, calls `JwtService.parse(token, TYPE_ACCESS)`, builds an `AuthenticatedUser(userId, email, role, advertiserId)` principal, sets it on `SecurityContextHolder` with a `ROLE_<role>` authority. No DB hit — the JWT itself is the source of truth; nothing is re-verified against the `users` table per request.
- Missing/invalid token → `401` (explicit `AuthenticationEntryPoint`). Wrong role for a `@PreAuthorize`-guarded endpoint → `403`.

---

## 2. Advertiser management (admin)

- `GET /api/v1/advertisers` — `@PreAuthorize("hasRole('ADMIN')")`, paginated list, `SELECT` on `advertisers`.
- `GET /api/v1/advertisers/me` — any authenticated advertiser, returns their own `advertisers` row via `advertiserId` from the principal.
- `POST /api/v1/advertisers/{id}/suspend` / `/activate` — `@PreAuthorize("hasRole('ADMIN')")`, `UPDATE advertisers SET status=...`.

---

## 3. Campaign CRUD + lifecycle

All endpoints `@PreAuthorize("hasRole('ADVERTISER'))`; ownership is enforced in `CampaignService` via `findByIdAndAdvertiserId` — a campaign that exists but belongs to someone else returns `404`, never `403` (doesn't reveal existence).

- `POST /api/v1/campaigns` — create, `status=DRAFT`. `INSERT campaigns` (JSONB `targeting`, micros budgets, `version=0`).
- `GET /api/v1/campaigns` — paginated, scoped to the caller's `advertiser_id`.
- `GET /api/v1/campaigns/{id}` / `PUT` / `DELETE` — standard CRUD, optimistic-locked on `version`.
- `POST /api/v1/campaigns/{id}/activate` — `DRAFT → ACTIVE` only (`CampaignService.transition`, throws `ConflictException` on any other current status).
- `POST /api/v1/campaigns/{id}/pause` — `ACTIVE → PAUSED`.
- `POST /api/v1/campaigns/{id}/resume` — `PAUSED → ACTIVE`.
- **`EXHAUSTED`** is never reached through this controller — it's set directly by the pacer (see §8) on a denied/zero-crossing charge, bypassing `CampaignService` entirely, because that decision happens on the serving/tracking hot path, not through a management call.
- `ENDED` exists in the `CampaignStatus` enum but has no transition path from any endpoint yet.

---

## 4. Creative CRUD

Nested under a campaign, same ownership scoping (via the parent campaign's `advertiser_id`).

- `POST /api/v1/campaigns/{campaignId}/creatives` — `INSERT creatives` (`ON DELETE CASCADE` from `campaigns`), `status=ACTIVE`, `width`/`height` must match an `ad_slots` row for `/serve` to ever pick it.
- `GET .../creatives`, `PUT /api/v1/creatives/{id}`, `DELETE /api/v1/creatives/{id}`.

---

## 5. Publisher + ad-slot admin

`@PreAuthorize("hasRole('ADMIN')")` on the whole controller — publishers and their slots are platform-managed, not advertiser-managed.

- `POST /api/v1/publishers` — `INSERT publishers`.
- `POST /api/v1/publishers/{id}/slots` — `INSERT ad_slots` (`width`/`height` define what creative sizes that slot can show).

---

## 6. Ad serving — `GET /serve?slot=&city=&device=`

Public, no auth (`SecurityConfig` explicitly `permitAll()`s this — it's called by an anonymous browser on a publisher's page, there's no user to authenticate).

1. `ServingController` → `ServingService.serve(slotId, city, device)`.
2. `AdSlotRepository.findById(slotId)` — `404` if the slot doesn't exist.
3. `ServingRepository.findCandidates(width, height, now)` — raw `JdbcTemplate` query:
   `campaigns JOIN creatives WHERE status='ACTIVE' AND start_at<=now AND end_at>=now AND creative width/height match the slot`.
4. Each candidate's `targeting` JSONB is filtered through `TargetingEvaluator.matchesAll` (sealed `TargetingRule`: `CityRule`/`DeviceRule`/`HourRule`, plain polymorphic dispatch).
5. Highest `bidMicros` wins (`Stream.max`). No match → `204 No Content`.
6. Winner: `TrackingTokenService.mint(...)` signs **two** short-lived JWTs (own secret, separate from the auth JWT's) sharing one `requestId` (a fresh `UUID`) but different `type` claims (`IMPRESSION` / `CLICK`).
7. Response: `{creativeId, headline, imageUrl, impressionUrl: "/t/imp?token=...", clickUrl: "/t/click?token=..."}`.
- **DB**: read-only (`campaigns`, `creatives`, `ad_slots`). Nothing is written here — not even an impression row; that only happens when the publisher page actually fires the beacon.

---

## 7. Tracking

Public, no auth (same `permitAll()` as `/serve`).

### 7.1 Impression — `GET /t/imp?token=`
1. `TrackingController` → `TrackingService.recordImpression`.
2. Parse+validate the impression token (wrong type/expired/malformed → `404`, same "don't reveal why" posture as cross-tenant campaign access).
3. `TrackingWriteRepository.tryInsertImpressionDedupe(requestId)` — `INSERT impression_dedupe (request_id) ON CONFLICT DO NOTHING`; only a real insert (first sighting) proceeds.
4. `INSERT impressions` (partitioned by `served_at`) with `cost_micros=0` (always free under CPC).
5. `BudgetPacer.recordFreeImpression(...)` — just increments the `impressions` counter on `campaign_spend_daily`, no budget check at all.
6. Response: `204`, always, dedupe hit or not.
- **DB**: `impression_dedupe`, `impressions` (one partition), `campaign_spend_daily`.

### 7.2 Click — `GET /t/click?token=` → `302`
1. Parse+validate the click token.
2. `CreativeRepository.findById` **before** the dedupe check — so the redirect URL is resolved even on a dedupe no-op.
3. `TrackingWriteRepository.tryInsertClickDedupe(requestId)` — same `ON CONFLICT DO NOTHING` pattern as impressions, own table (`click_dedupe`).
4. On first sighting only: `CampaignRepository.findById` for the bid, then `BudgetPacer.chargeIfBudgetAllows(campaignId, today, bidMicros)` — see §8 for what happens inside.
5. `INSERT clicks` with `cost_micros = charged ? bidMicros : 0` — kept reconciled with whatever the pacer actually allowed, even on a denial.
6. Response: `302 → creative.click_url`, **unconditionally** — whether the click was charged, denied, or a dedupe no-op, the person clicking lands on the advertiser's page regardless of billing.
- **DB**: `click_dedupe`, `clicks` (one partition), plus whatever §8 touches.

---

## 8. Pacing (inside step 7.2.4 above)

Two swappable implementations behind `BudgetPacer`, selected by `adpulse.pacing.strategy` (`row-lock` | `in-memory`, default `in-memory`).

### 8.1 `row-lock` (v1)
1. `PacingRepository.ensureRowExists` — upsert the `(campaign_id, day)` row in `campaign_spend_daily`.
2. `lockDailySpend` — `SELECT ... FOR UPDATE` on that row, held until the enclosing transaction commits. This is the serialization point: every click on the same campaign+day queues behind this lock.
3. Check `daily spend + cost > dailyBudget` and `total spend + cost > totalBudget`.
4. Over either cap → if `status==ACTIVE`, flip to `EXHAUSTED` directly on the JPA-managed `Campaign` entity (Hibernate dirty-checking persists it, no explicit `save()`); return `false` (deny).
5. Otherwise `UPDATE campaign_spend_daily SET spend_micros += cost, clicks += 1`; return `true`.
- **DB**: `campaign_spend_daily` (locked read + write), `campaigns` (status flip, same transaction).

### 8.2 `in-memory` (v2, default)
1. `InMemoryBudgetPacer.stateFor(campaignId, day)` — lazily warms a per-campaign `CampaignPacingState` from Postgres on first access (`campaigns` budgets minus already-spent via `PacingRepository.currentDailySpend`/`totalSpend`), cached in a `ConcurrentHashMap`. No DB hit on subsequent charges for the same campaign+day.
2. Lock-free CAS loop on an `AtomicReference<BudgetSnapshot>` — compute next remaining daily/total, deny (and notify-exhausted) if either goes negative, else `compareAndSet` and bump in-memory pending counters. Retries on a lost CAS race. Exact for concurrency within one JVM.
3. **Nothing hits Postgres on the charge path itself** — not even the exhaustion flip is synchronous with every denial after the first; a per-campaign `AtomicBoolean` ensures `PacingRepository.markExhausted` (raw `UPDATE campaigns SET status='EXHAUSTED', version=version+1 WHERE status='ACTIVE'`) fires at most once.
4. Separately, `PacingFlushScheduler` (`@Scheduled`, every `flush-interval-ms`, default 1000ms) calls `InMemoryBudgetPacer.flushPendingSpend()`, which drains every campaign's pending counters and batch-`UPDATE`s `campaign_spend_daily` in one round trip.
- **DB**: none on the hot path; `campaign_spend_daily` (batched) and `campaigns` (exhaustion flip only) on the scheduled/async side.
- **The tradeoff**: a durability gap, not a race — unflushed in-memory spend is lost from Postgres if the process crashes before a flush, bounded by `flush-interval-ms × throughput`. Measured before/after numbers (zero overspend either way, v2 at ~2.5x the throughput of v1 under sustained contention) are in `adpulse-backend/README.md`.

---

## 9. Reporting

All `@PreAuthorize`-free, authenticated-either-role, scoped inside the service via `principal.isAdmin() ? null : principal.advertiserId()`. All three read from `creative_daily_rollup`, a materialized view — up to 10s stale, refreshed by its own scheduled job (§11).

- `GET /api/v1/reports/overview` — platform-wide (ADMIN) or advertiser-scoped totals: campaigns with activity, impressions, clicks, spend, CTR.
- `GET /api/v1/reports/campaigns/{id}?from=&to=` — daily series via a CTE + `SUM(...) OVER (ORDER BY day)` window function for cumulative spend. Goes through `CampaignService.get(principal, id)` first (ownership check) rather than advertiser-scoping the SQL.
- `GET /api/v1/reports/campaigns/{id}/creatives` — CTR per creative for one campaign (the one place `creative_daily_rollup`'s per-creative grain is actually used — `campaign_spend_daily` can't answer this, it has no `creative_id`).

---

## 10. Live dashboard feed — `GET /api/v1/stream/metrics` (SSE)

Same auth pattern as §9 (authenticated-either-role, scoped in the service), but reads `campaign_spend_daily` directly instead of the rollup — no staleness beyond pacing v2's own flush lag.

1. `LiveMetricsController.stream` → `LiveMetricsRegistry.subscribe(principal)`.
2. Builds an `SseEmitter` (explicit 30-minute timeout — `EventSource` clients reconnect automatically, this just bounds one connection segment), registers it: ADMIN subscribers in a flat list, advertiser subscribers in a `ConcurrentHashMap<advertiserId, List<SseEmitter>>` (no null-key workaround needed since ADMIN has its own list).
3. Sends one immediate snapshot synchronously (`ReportingRepository.liveMetrics(advertiserScope)`) before returning the emitter, so the client isn't blank until the next tick.
4. `LiveMetricsBroadcastScheduler` (`@Scheduled`, every `live-feed-interval-ms`, default 2000ms) calls `LiveMetricsRegistry.broadcast()`: one `liveMetrics(null)` query pushed to every platform subscriber, one `liveMetrics(advertiserId)` query per advertiser with at least one live connection.
5. Disconnects are pruned both reactively (`onCompletion`/`onTimeout`/`onError` callbacks, atomic `ConcurrentHashMap.compute()` to avoid dropping a subscriber that lands mid-prune) and defensively (a failed `send()` during broadcast removes the emitter too).
- **DB**: one `SELECT` per distinct subscribed scope, per tick — not per connected client (two advertisers both watching get one query, one result, pushed to both).

---

## 11. Scheduled background jobs (no external trigger — always running)

| Job | Interval (config key) | What it does |
|---|---|---|
| `RollupRefreshScheduler` | `rollup-refresh-interval-ms` (10000) | `REFRESH MATERIALIZED VIEW CONCURRENTLY creative_daily_rollup` from raw `impressions`/`clicks` |
| `PacingFlushScheduler` | `flush-interval-ms` (1000) | Drains `InMemoryBudgetPacer`'s pending counters, batch-writes `campaign_spend_daily` — no-op bean if `strategy=row-lock` |
| `LiveMetricsBroadcastScheduler` | `live-feed-interval-ms` (2000) | Queries + pushes to every subscribed SSE client — no-op if nobody's connected |

---

## 12. Load-test harness (dev tooling, not part of the running app)

`tools/loadgen/` — a standalone Java CLI (its own Maven project, `HttpClient` + `ExecutorService`, no Spring), built to produce pacing v1-vs-v2 before/after numbers:

1. `PacingLoadTest.main` parses CLI args, calls `LoadTestReport.pauseLeftoverActiveCampaigns` (`UPDATE campaigns SET status='PAUSED' WHERE status='ACTIVE'` — avoids a new run's traffic landing on a previous run's campaign via a `/serve` bid tie).
2. `HttpSetup.run` — registers an advertiser, creates+activates one campaign, adds one creative (300×250, matching a pre-bootstrapped `ad_slots` row), all over the real public API.
3. `AdSimulator` (one per simulated ad view) — `GET /serve` for a fresh signed token, then `GET` the click URL, timed. A `204` from `/serve` means the campaign already exhausted.
4. `LoadTestReport.auditOverspend` — after traffic stops, waits past one flush cycle, then reads `SUM(spend_micros)` from `campaign_spend_daily` directly and compares against `total_budget_micros`.
5. Prints one Markdown-table-row summary (throughput, p50/p95/p99, final spend vs. budget, overspend %).
- **DB**: everything the real app's flows above already touch, plus direct reads for the audit — this tool doesn't add new tables or endpoints, it just drives existing flows at volume.
