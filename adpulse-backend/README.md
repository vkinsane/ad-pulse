# AdPulse backend

A modular-monolith ad-serving and campaign-analytics platform — one Spring
Boot app, organized by feature, with the serving/tracking/pacing hot path
kept deliberately separate from admin CRUD. Full architecture writeup
(module map, database schema, request lifecycle, pacing mechanism) is here:
https://claude.ai/code/artifact/0038e42f-7f9d-4b44-9a79-8dbfd2cf5c22

Stack: Java 17, Spring Boot 4.0.8, PostgreSQL 16, Flyway, Spring Security +
JWT, Testcontainers.

## Pacing: before/after

Budget enforcement has two interchangeable implementations behind a
`BudgetPacer` interface, selected by `adpulse.pacing.strategy`:

- **`row-lock`** (v1) — `SELECT ... FOR UPDATE` on the campaign's
  `campaign_spend_daily` row on every click. Correct, but serializes every
  click against the same campaign+day.
- **`in-memory`** (v2, the default) — a lock-free per-campaign CAS loop over
  an in-memory budget snapshot; charges touch memory only, and a
  `@Scheduled` job batches writes to Postgres every `flush-interval-ms`
  (default 1000ms).

Measured with a custom load-test harness (`tools/loadgen/` — a Java CLI
using `HttpClient` + `ExecutorService`, chosen over k6/JMeter to stay in the
stack this project is for learning) driving real traffic against a running
instance, on a MacBook dev machine (not an isolated benchmarking rig — see
the variance note below).

### Correctness: a campaign with a tight budget never overspends, either way

50 threads, 2000 simulated ad views, `bidMicros=1`, `totalBudgetMicros=500`
(so the campaign exhausts almost immediately and most attempts become free
`204`s once it does):

| strategy | final spend | budget | overspend |
|---|---|---|---|
| row-lock | 500 | 500 | 0 (0.000%) |
| in-memory | 500 | 500 | 0 (0.000%) |

Confirmed over 3 row-lock runs and 2 in-memory runs — zero overspend every
time. This is the thing pacing v2 had to not break: the lock-free CAS loop
is exact for concurrency within one JVM, same guarantee as the row lock, by
construction (see the architecture doc for why).

### Throughput: a campaign whose budget never binds, so the lock never gets a break

This is the scenario that actually isolates the row lock's cost. 200
threads, 5000 simulated ad views, `totalBudgetMicros=100000` — big enough
that the budget never binds, so every click keeps contending on the same
row for the entire run under `row-lock`, instead of the campaign exhausting
early and the rest becoming cheap `204`s:

| strategy | throughput (req/s) | p50 (ms) | p95 (ms) | p99 (ms) | overspend |
|---|---|---|---|---|---|
| row-lock (run 1) | 635.0 | 269.7 | 609.4 | 843.5 | 0 |
| row-lock (run 2) | 556.4 | 334.6 | 613.5 | 785.4 | 0 |
| in-memory (run 1) | 1669.2 | 103.3 | 231.8 | 332.2 | 0 |
| in-memory (run 2) | 1486.6 | 108.9 | 272.5 | 383.5 | 0 |
| in-memory (run 3) | 1629.5 | 101.5 | 247.6 | 339.5 | 0 |

**~2.5x higher throughput, roughly a third the p95/p99 latency, same zero
overspend** — removing the per-click Postgres round-trip from the hot path
is the entire effect; nothing about correctness changed.

### The honest tradeoff

v2 is not "free" — it trades synchronous durability for speed. If the app
crashes between flushes, the unflushed in-memory spend is lost from
Postgres, so a restart's warm-up re-grants budget that was already spent.
That window is bounded by `flush-interval-ms × throughput`, not unbounded —
a durability gap, not a race condition. The CAS loop itself never lets two
threads both "win" a charge that together overspend.

### A note on variance

Run-to-run throughput on this setup swings by 30-50% (e.g. row-lock's
"tight budget" scenario measured anywhere from ~900 to ~1400 req/s across
clean runs, with one ~180 req/s outlier discarded as a one-off system
hiccup, reproduced-checked by re-running). This is a personal dev machine
running Docker Desktop, not a dedicated benchmarking rig — the *direction*
and *rough magnitude* of the row-lock-vs-in-memory gap is reproducible; the
exact numbers are not meant to be precise lab measurements.

### Reproducing this

```
# one-time: an admin user + publisher + ad_slot (300x250) for the harness to serve against
docker exec adpulse-postgres-1 psql -U adpulse -d adpulse -c "
INSERT INTO users (email, password_hash, role, advertiser_id)
VALUES ('loadgen-admin@example.com', '<a bcrypt hash>', 'ADMIN', NULL);
INSERT INTO publishers (name, domain) VALUES ('Loadgen Demo Site', 'loadgen-demo.example');
INSERT INTO ad_slots (publisher_id, name, width, height)
SELECT id, 'loadgen-banner', 300, 250 FROM publishers WHERE domain = 'loadgen-demo.example';
"

# build the harness once
./adpulse-backend/mvnw -f tools/loadgen/pom.xml -q package

# run the app under each strategy, then point the harness at it
cd adpulse-backend
./mvnw spring-boot:run -Dspring-boot.run.arguments="--adpulse.pacing.strategy=row-lock"
java -jar ../tools/loadgen/target/loadgen.jar --slot-id <id> --strategy-label v1-row-lock \
  --threads 200 --clicks 5000 --bid-micros 1 --total-budget-micros 100000
```

## Tests

```
docker compose up -d        # repo root — local Postgres for dev
cd adpulse-backend
./mvnw test                  # needs Docker running; 8/8 as of pacing v2
```
