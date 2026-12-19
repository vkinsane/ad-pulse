# AdPulse

Learning project: a mini ad-serving + campaign-analytics platform.
Java 17 / Spring Boot 4.0.8 modular monolith, PostgreSQL 16 + Flyway, two
React + TypeScript frontends, and a vanilla-JS ad-tag SDK.

## Read before starting work
- `PROGRESS.md` is the build log: decisions, gotchas and verification steps. Check it before suggesting "let's build X next".
- `Architecture-design.md` covers every module: feature packages, full schema, both frontends.
- `Flows.md` traces every request end to end (frontend → backend → DB).
- `Claude-Work-Context.md` summarizes the earlier build sessions.
- **`TODOS.md` is the user's live task list.** At the start of every session, read it and implement every line not yet prefixed with ✅, then prefix each finished line with `✅ `. Keep doing this whenever the user adds lines. Images it references (for example `image.png`) sit in the repo root.
- `Edits.md` is the older task list. Pick the unchecked `- [ ]` items.
- `initial-discussion-system-design.md` is the original system design.
- Published diagrams:
  - Architecture: https://claude.ai/code/artifact/0038e42f-7f9d-4b44-9a79-8dbfd2cf5c22 (predates the SSE feed)
  - Resume Systems Lab, whose AdPulse and Osmos-Reach tabs informed the SDK: https://claude.ai/artifact/YFT9wF7pqsT4aP7urTQpBJ

## Layout and ports
| Piece | Path | Port |
|---|---|---|
| Backend API | `adpulse-backend/` (package per feature: auth, advertiser, campaign, creative, publisher, serving, tracking, pacing, reporting) | 8080 |
| Advertiser dashboard | `advertiser-dashboard/` (Vite, React, TanStack Query, RHF + Zod, Tailwind v4 + shadcn + **Cult UI**) | 5173 |
| Demo publisher site | `demo-publisher-site/` (Vite + React e-commerce page with `AdSlot`) | 5174 |
| JS SDK + example | `adpulse-sdk/` (`adpulse.js`, `example/index.html`) | 5175 |
| Load generator | `tools/loadgen/` (standalone Java CLI for the pacing load test) | - |
| Postgres | `docker-compose.yml` | 5432 |

## Commands
```bash
docker compose up -d                                   # Postgres
cd adpulse-backend && ./mvnw test                      # Testcontainers, needs Docker
cd adpulse-backend && ./mvnw spring-boot:run
cd advertiser-dashboard && npm run dev
cd demo-publisher-site && npm run dev
npx http-server adpulse-sdk -p 5175 -c-1               # then open /example/
node tools/seed/seed-demo-data.mjs [--reset]           # 3 demo advertisers + ~4 weeks of history (logins in tools/seed/README.md)
```

## Locked-in decisions (don't re-ask)
- CPC-only pricing, and one user per advertiser.
- Use JPA for CRUD. Use JdbcTemplate on the hot and cross-aggregate paths (serving, tracking, pacing, reporting).
- Money is BIGINT **micros** end to end. Never use floats.
- Pacing sits behind the `BudgetPacer` interface. v1 is `RowLockBudgetPacer`; v2 is `InMemoryBudgetPacer` (CAS plus a 1 s batched flush). Choose with `adpulse.pacing.strategy`; the default is `in-memory`.
- Tracking is idempotent via `ON CONFLICT DO NOTHING` on `requestId`. Tracking tokens live 120 min.
- CORS origins come from `adpulse.cors.allowed-origins` and default to 5173, 5174 and 5175. A new browser origin has to be added there.
- `/serve` and `/t/**` are public (`permitAll`). Everything else needs a JWT.
- **Marketplaces (V4):** a publisher can be a marketplace. Its advertisers have `advertisers.marketplace_id` and only serve on its slots; advertisers with a NULL `marketplace_id` are self-serve and run anywhere. Role `MARKETPLACE_ADMIN` has `users.publisher_id`.
- **Act-as:** a marketplace admin sends `X-Act-As-Advertiser: <id>`. `JwtAuthenticationFilter` checks that the advertiser is in the admin's marketplace, sets `advertiserId`, and adds `ROLE_ADVERTISER`, so campaign, creative and report code is unchanged. Read scope through `AuthenticatedUser.advertiserScope()`, never `isAdmin() ? null : advertiserId()`: an admin with no advertiser picked must get 403, not platform-wide data.
- **Keys:** `/serve` requires `key` (the publisher's `publishable_key`, `pk_…`) and accepts an optional `advertiser` (`advertisers.sdk_key`, `ak_…`) that pins a slot to one advertiser. The SDK reads `data-key` and `data-adpulse-advertiser`. The seed sets The Daily Pulse to the fixed dev key `pk_test_dailypulse`.

## Gotchas already hit
- Spring Boot 4 autoconfigures a Jackson **3** `ObjectMapper`, but jjwt pulls in Jackson 2. Never `@Autowired` the classic `com.fasterxml` `ObjectMapper`; construct it directly.
- Homebrew `postgresql@18` can hold port 5432 and shadow the Docker DB. Check with `lsof -nP -iTCP:5432 -sTCP:LISTEN`, and stop it with `/opt/homebrew/opt/postgresql@18/bin/pg_ctl -D /opt/homebrew/var/postgresql@18 stop -m fast`.
- A full host disk can corrupt Docker Desktop's `Docker.raw`. The only fix is deleting it and relaunching Docker.
- Native `EventSource` can't send `Authorization`, so the SSE feed uses a hand-rolled fetch + ReadableStream reader (`hooks/useLiveMetrics.ts`).
- Dashboard UI is **Cult UI** (https://www.cult-ui.com), copied into `src/components/ui/` via `npx shadcn@latest add @cult-ui/<name>`. Theme tokens live in `src/styles/globals.css`. Patches made for Vite: removed a `next/image` import and replaced `<style jsx global>` with `<style>`; also defined the `fine-hover` custom variant Cult UI relies on. Several Halo components wrap themselves in `w-fit`/`w-max` shells, so stretch them from the caller (see `components/Select.tsx`).
- Bold dark theme: `<html class="dark">` in `index.html`, near-black tokens in the `.dark` block of `globals.css`. Cult UI's pastel gradient glows are switched off by the "Bold & clear" layer at the end of `globals.css` (it hides `blur-*` blob layers, makes surfaces solid, and makes `HaloButton` solid white). Keep that layer when adding new Halo components. Status pills are plain Tailwind (`StatusBadge.tsx`).
- `/error` must stay `permitAll`. Otherwise every real 400/403/404 is re-dispatched to `/error`, fails auth, and reaches the browser as a 401, which makes the dashboard silently log the user out. MockMvc doesn't do the error dispatch, so tests won't catch this.
- Browser automation: screenshot pixels and CSS pixels differ by about 1.22x, so click in screenshot coordinates. `target="_blank"` is blocked in the automated browser.

## Status (2026-12-20)
- The original roadmap is complete: backend, both frontends, the SSE live feed, and pacing load-test numbers in `adpulse-backend/README.md`.
- The **JS SDK** (`adpulse-sdk/`) is verified end to end. It needs `data-key`; see "Keys" above.
- **Marketplace admin:** sidebar layout, an advertiser switcher in the header, and the **SDK & keys** page (`/sdk`). Demo logins are in `tools/seed/README.md`; the marketplace admin is `meera.kapoor@dailypulse.test`.
- Everything since the initial commits is **uncommitted**. Commit only when the user asks.
- Still open: a UI for onboarding advertisers into a marketplace (today only the seed links them).

## Dashboard UI conventions
- **One button:** `@/components/ui/button` (`Button`). Variant rule: `default` (solid white) for the main action of a view, `outline` for secondary actions, `ghost` for inline row actions, `destructive` for deletes. Use `size="sm"` in tables and `size="lg"` for page-level CTAs and form submits. Use `loading` and `loadingText` for pending states. `HaloButton` was removed for inconsistency, so don't reintroduce it.
- **Everything clickable does something:** KPI tiles (`StatTile` takes `to` or `onClick` plus a `hint`), table rows open their item (action cells `stopPropagation`), code snippets and keys copy on click, and the sidebar marketplace card and logo link somewhere.
- **`PipelineFlow`** (`components/PipelineFlow.tsx`) is AdPulse's version of Cult UI's Circuit Board: a chip, animated traces, and three clickable cards. It's used on the Dashboard, Campaign detail and SDK pages. Add it only to important views.
- Content is full width (no `max-w-*` page container). Sections take an `id` for scroll-to links.

## Working style
- The user builds module by module and verifies each step: run the tests, then do a real browser walkthrough.
- Comments explain *why*. Many backend files carry `LEARN [Qnn]` notes for interview prep, so match that style.
