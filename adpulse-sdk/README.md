# AdPulse SDK

A dependency-free JavaScript ad tag. A publisher adds one `<script>` and a
`<div>` per ad slot; the SDK fetches the ad, renders it, and records a
**viewable** impression.

```html
<div data-adpulse-slot="2" data-width="728" data-height="90" data-city="Pune"></div>

<script async src="http://localhost:5175/adpulse.js" data-api="http://localhost:8080" data-key="pk_test_dailypulse"></script>
```

## What it does

1. **Ask for an ad (pull).** For every `[data-adpulse-slot]` it calls
   `GET /serve?slot=&city=&device=`. A `204` (no eligible campaign) or any
   error leaves a neutral "Advertisement" placeholder.
2. **Render.** The creative image goes inside `<a href="/t/click?token=…">`,
   so the backend records the click and 302s to the landing page. If the
   image fails to load, it falls back to the headline as text.
3. **Viewable impression.** An `IntersectionObserver` starts a 1-second
   timer once at least 50% of the slot is on screen. The timer resets if the
   slot scrolls away or the tab goes into the background. When it completes,
   `GET /t/imp?token=…` fires **once per slot** (`fetch` with
   `no-cors` + `keepalive`, falling back to an image pixel). Browsers without
   IntersectionObserver count the impression on render.

4. **No repeats on one page.** Slots request ads one at a time, and each
   request passes `exclude=<creative ids already on the page>`, so two slots
   of the same size never show the same ad. Fixed-size slots go first and
   native cards last, because a native card fits any creative. Each request
   has a 5-second deadline so a slow one can't hold up the rest.

The SDK never throws into the host page. Failures only show up as
`[AdPulse]` warnings in the console.

## Data attributes

| On | Attribute | Meaning |
|---|---|---|
| `<script>` | `data-api` | Backend base URL (default `http://localhost:8080`) |
| `<script>` | `data-key` | The site's publishable key (required). `/serve` refuses a key that doesn't own the slot |
| slot | `data-adpulse-advertiser` | Optional advertiser key: only that advertiser's ads fill the slot (brand pages) |
| slot | `data-adpulse-slot` | Ad slot id (required) |
| slot | `data-width`, `data-height` | Reserve the box so the page doesn't jump (ignored for native) |
| slot | `data-adpulse-format` | `native` renders an in-feed card instead of a banner (see below) |
| slot | `data-city` | Targeting city (the demo has no geo-IP) |

The SDK writes `data-adpulse-state` (`loading`, `filled`, `empty` or
`viewed`) on each slot and dispatches a bubbling `adpulse:impression` event
when the impression fires.

## Native (in-feed) format

```html
<div data-adpulse-slot="4" data-adpulse-format="native"></div>
```

Renders the creative as a card: image, a **Sponsored** label, the headline
and "Learn more". It uses the host page's font and text colour (only the
border and label are the SDK's), so it reads as part of a feed of stories
or products. It has no fixed size: it fills whatever grid cell or column it
sits in. If nothing fills it, the element is hidden rather than showing a
placeholder, so the feed doesn't get a gap. Viewability works the same as
for banners.

## JavaScript API

- `AdPulse.load(el)` loads a slot added after the page loaded.
- `AdPulse.scan()` loads every slot that hasn't been loaded yet.
- `AdPulse.version`

Loading the script twice, or calling `load` on the same slot twice, is a
no-op.

## Run the example

```bash
# backend on :8080 with an ACTIVE campaign targeting slots 2 and 3
npx http-server adpulse-sdk -p 5175 -c-1
# open http://localhost:5175/example/
```

`http://localhost:5175` is in the backend's default CORS origins, because
`/serve` is a cross-origin JSON fetch. The impression and click requests
don't need CORS.

## Keys

Each marketplace's publishable key and each advertiser's key are on the
dashboard's **SDK & keys** page, with ready-to-paste snippets. The demo seed
(`tools/seed`) gives The Daily Pulse the fixed dev key `pk_test_dailypulse`,
which the example page uses.
