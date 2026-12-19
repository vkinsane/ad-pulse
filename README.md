# AdPulse

A mini ad-serving and campaign-analytics platform — the kind of system that
sits behind a real ad network, built end to end as a learning project:
**Java/Spring Boot backend, two independent React frontends, real
budget-pacing under concurrency, a live SSE dashboard feed.**

![Java](https://img.shields.io/badge/Java-17-orange)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.0.8-6DB33F)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1)
![React](https://img.shields.io/badge/React-19-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6)
![Status](https://img.shields.io/badge/roadmap-complete-33d19d)

## What this is

AdPulse simulates the full loop a real ad platform runs: an advertiser
creates a campaign with a bid and a budget, a publisher's page asks for an
ad to fill a slot, the winning creative is served, the impression and click
are tracked, the campaign's spend is paced against its budget in real time,
and the advertiser watches all of it update live.

Three pieces, one repo:

| | |
|---|---|
| **[`adpulse-backend/`](adpulse-backend)** | Spring Boot API — auth, campaigns, serving, tracking, pacing, reporting, a live SSE feed |
| **[`advertiser-dashboard/`](advertiser-dashboard)** | React app an advertiser uses to manage campaigns and watch performance in real time |
| **[`demo-publisher-site/`](demo-publisher-site)** | A fake publisher's blog that calls the real `/serve` → impression → click flow, so the loop can be exercised end to end in a browser |

## Architecture

```mermaid
flowchart LR
    subgraph FE[" "]
        AD["advertiser-dashboard<br/>React + TanStack Query"]
        DP["demo-publisher-site<br/>React, ad slots"]
    end

    subgraph BE["adpulse-backend — Spring Boot, package-per-feature"]
        AUTH[auth]
        CAMP["campaign / creative"]
        SERVE["serving<br/>GET /serve"]
        TRACK["tracking<br/>GET /t/imp · /t/click"]
        PACE["pacing<br/>BudgetPacer"]
        REPORT[reporting]
        LIVE["live feed<br/>SSE"]
    end

    PG[("PostgreSQL<br/>partitioned impressions/clicks")]

    AD -- "JWT + REST" --> AUTH
    AD -- REST --> CAMP
    AD -- REST --> REPORT
    LIVE -. "push every 2s" .-> AD

    DP -- "GET /serve" --> SERVE
    DP -- "beacon: GET /t/imp" --> TRACK
    DP -- "click: GET /t/click" --> TRACK

    SERVE --> PACE
    TRACK --> PACE
    PACE --> PG
    CAMP --> PG
    REPORT --> PG
    LIVE --> PG
```

### Request lifecycle: serve → impression → click → pace

```mermaid
sequenceDiagram
    participant Pub as Publisher page
    participant Serve as GET /serve
    participant Imp as GET /t/imp
    participant Click as GET /t/click
    participant Pace as BudgetPacer

    Pub->>Serve: slot, city, device
    Serve->>Serve: match targeting, pick highest bid
    Serve-->>Pub: creative + signed impression/click tokens (same requestId)
    Pub->>Imp: tracking-pixel beacon
    Imp->>Imp: dedupe by requestId
    Imp-->>Pub: 204
    Note over Pub: visitor clicks the ad
    Pub->>Click: GET /t/click?token=...
    Click->>Pace: charge(campaignId, bidMicros)
    Pace-->>Click: accepted or denied (budget exhausted)
    Click-->>Pub: 302 → creative's landing page
```

## What's built

**Auth & accounts** — JWT access (15 min) + refresh (7 day) tokens, one
advertiser per user account, role-based access (`ADMIN` / `ADVERTISER`),
cross-tenant access returns `404` rather than `403` so it never reveals
another advertiser's campaign exists.

**Campaigns & creatives** — full CRUD, a real state machine
(`DRAFT → ACTIVE ⇄ PAUSED`, `EXHAUSTED`/`ENDED` reached automatically, not
via API), optimistic locking, JSONB targeting (`cities` / `devices` /
`hours`).

**Serving** — `GET /serve?slot=&city=&device=` loads eligible `ACTIVE`
campaigns for the slot's size, evaluates targeting, picks the highest
bidder, and mints two signed, single-use tokens (impression + click)
sharing one `requestId`.

**Tracking** — `GET /t/imp` and `GET /t/click` consume those tokens,
idempotent via dedicated dedupe tables (a partitioned table can't carry a
global unique constraint on `request_id` alone). A click charges the
campaign and `302`s straight to the landing page.

**Pacing — two interchangeable strategies behind one interface**, switched
with a single property (`adpulse.pacing.strategy`), load-tested
head-to-head with a custom harness (`tools/loadgen/`):

| | mechanism | correctness | throughput* |
|---|---|---|---|
| `row-lock` (v1) | `SELECT … FOR UPDATE` on every click | zero overspend | 1x baseline |
| `in-memory` (v2, default) | lock-free CAS over an in-memory snapshot, flushed to Postgres every 1s | zero overspend, same guarantee | **~2.5x**, ~1/3 the p95/p99 latency |

*v2's honest tradeoff: a bounded durability gap (unflushed spend lost on
crash), not a race condition — full numbers and methodology in
[`adpulse-backend/README.md`](adpulse-backend/README.md).

**Reporting** — a materialized view refreshed every 10s for daily spend
series and CTR-by-creative, built from raw impressions/clicks rather than
the pacing ledger (the ledger has no `creative_id`).

**Live dashboard feed** — `GET /api/v1/stream/metrics` (SSE), pushing
straight from the pacing ledger (so it's fresher than the 10s-lagged
rollup) every 2s to whichever advertiser — or admin — is subscribed.

**Two frontends, two different needs** — `advertiser-dashboard` is a full
TanStack Query + React Hook Form + Zod + Recharts app (auth, forms,
real-time state); `demo-publisher-site` deliberately uses none of that —
no auth, no forms, just a page hitting `/serve` and rendering whatever
wins, proving the backend is a real HTTP API and not something only its
own frontend can talk to.

## Tech stack

**Backend** — Java 17, Spring Boot 4.0.8, Spring Security + JWT,
PostgreSQL 16, Flyway, JDBC + JPA (JPA for CRUD, plain JDBC on the
serving/tracking/pacing hot path), Testcontainers.

**Frontends** — React 19, TypeScript, Vite · `advertiser-dashboard` adds
react-router-dom, TanStack Query, React Hook Form + Zod, Recharts.

## Quickstart

```bash
# 1. Postgres
docker compose up -d

# 2. Backend — http://localhost:8080
cd adpulse-backend
./mvnw test              # 9/9, needs Docker running (Testcontainers)
./mvnw spring-boot:run

# 3. Advertiser dashboard — http://localhost:5173
cd advertiser-dashboard
npm install && npm run dev

# 4. Demo publisher site — http://localhost:5174
cd demo-publisher-site
npm install && npm run dev

# 5. JavaScript SDK example — http://localhost:5175/example/
npx http-server adpulse-sdk -p 5175 -c-1
```

Money is always an integer of **micros** end to end
(1,000,000 micros = ₹1) — never a float — to avoid rounding drift on
budgets and spend.

## Project structure

```
adpulse-backend/     Spring Boot API, package-per-feature
  auth/ advertiser/ campaign/ creative/ publisher/
  serving/ tracking/ pacing/ reporting/

advertiser-dashboard/   React app — campaign management + live/reports UI
demo-publisher-site/    React app — a fake publisher page exercising /serve
adpulse-sdk/            Vanilla-JS ad tag: one <script>, viewable impressions

tools/loadgen/        Standalone Java CLI, load-tests the pacing strategies
docker-compose.yml    Local Postgres for dev
```

## Further reading

- [`Flows.md`](Flows.md) — every request flow end to end, frontend → backend → DB
- [`PROGRESS.md`](PROGRESS.md) — full build log: decisions, gotchas, verification steps
- [`initial-discussion-system-design.md`](initial-discussion-system-design.md) — the original system design
- [`adpulse-backend/README.md`](adpulse-backend/README.md) — pacing v1-vs-v2 load-test methodology and numbers
- [Architecture diagram](https://claude.ai/code/artifact/0038e42f-7f9d-4b44-9a79-8dbfd2cf5c22) — module map, full schema, auth, campaign state machine, pacing mechanism
