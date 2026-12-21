/*!
 * AdPulse SDK: one-line embeddable ad tag.
 *
 *   <div data-adpulse-slot="2" data-width="728" data-height="90"></div>
 *   <script async src="https://…/adpulse.js" data-api="http://localhost:8080" data-key="pk_…"></script>
 *
 * data-key is the site's publishable key (required by /serve). A slot can add
 * data-adpulse-advertiser="ak_…" to show only that advertiser's ads, and
 * data-adpulse-format="native" to render an in-feed card that takes on the
 * host page's font and colours instead of a fixed-size banner.
 *
 * Slots on one page never show the same creative twice: requests go out one
 * at a time and each excludes the creatives already served on the page.
 *
 * Pull model: for each slot the SDK asks GET /serve for an ad, renders it
 * inside a signed click link, and fires the impression beacon only once the
 * ad is viewable (>= 50% of it on screen for 1 continuous second).
 *
 * Plain ES2017, no dependencies, no build step. It must never break the
 * host page, so every entry point swallows its own errors.
 */
(function (window, document) {
  'use strict'

  if (window.AdPulse && window.AdPulse.version) {
    // Script included twice: the first copy already owns the page.
    return
  }

  var VERSION = '1.1.0'
  var VIEWABLE_RATIO = 0.5
  var VIEWABLE_MS = 1000
  var MOBILE_BREAKPOINT = 768
  // A hung /serve would stall the page-wide queue below, so each request gets a deadline.
  var SERVE_TIMEOUT_MS = 5000

  // document.currentScript is only set while this file is executing, so it
  // has to be read now, not later inside a callback.
  var script = document.currentScript
  var API_BASE = ((script && script.getAttribute('data-api')) || 'http://localhost:8080').replace(/\/+$/, '')
  var PUBLISHABLE_KEY = (script && script.getAttribute('data-key')) || ''

  function warn(message, error) {
    try {
      console.warn('[AdPulse] ' + message, error || '')
    } catch (ignored) {
      // console can be missing in very old embedded webviews
    }
  }

  function setState(el, state) {
    el.setAttribute('data-adpulse-state', state)
  }

  function device() {
    return window.innerWidth < MOBILE_BREAKPOINT ? 'mobile' : 'desktop'
  }

  function isNative(el) {
    return el.getAttribute('data-adpulse-format') === 'native'
  }

  function context(el) {
    return {
      city: el.getAttribute('data-city') || '',
      device: device(),
      advertiser: el.getAttribute('data-adpulse-advertiser') || ''
    }
  }

  function query(params) {
    return Object.keys(params)
      .filter(function (key) { return params[key] !== '' && params[key] != null })
      .map(function (key) { return encodeURIComponent(key) + '=' + encodeURIComponent(params[key]) })
      .join('&')
  }

  /* ---------- Styles (scoped by the adp- prefix) ---------- */

  function injectStyles() {
    if (document.getElementById('adp-styles')) {
      return
    }
    var style = document.createElement('style')
    style.id = 'adp-styles'
    style.textContent = [
      '.adp-frame{position:relative;box-sizing:border-box;max-width:100%;overflow:hidden;background:#f3f4f6;font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif}',
      '.adp-frame *{box-sizing:border-box}',
      '.adp-link{display:block;width:100%;height:100%;color:inherit;text-decoration:none}',
      '.adp-img{display:block;width:100%;height:100%;object-fit:cover;border:0}',
      '.adp-copy{display:flex;width:100%;height:100%;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:12px;text-align:center;background:#111827;color:#fff}',
      '.adp-headline{font-weight:600}',
      '.adp-cta{font-size:12px;opacity:.8}',
      '.adp-empty{display:flex;width:100%;height:100%;align-items:center;justify-content:center;color:#9ca3af;font-size:12px}',
      // Composed: the image's shape is far from the slot's, so it sits beside (or above) the headline instead of being cropped to a sliver.
      '.adp-composed{display:flex;background:#f5efe4;color:#1f2937}',
      '.adp-composed .adp-img{flex:none;width:40%;order:2}',
      '.adp-composed.adp-stack{flex-direction:column}',
      '.adp-composed.adp-stack .adp-img{width:100%;height:60%;order:0}',
      '.adp-side{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:4px;padding:8px 14px}',
      '.adp-badge{position:absolute;top:0;right:0;padding:1px 6px;background:rgba(0,0,0,.55);color:#fff;font-size:10px;letter-spacing:.04em;pointer-events:none}',
      // Native: inherits the host's font and text colour so it reads as part of the feed, but keeps a visible "Sponsored" label.
      '.adp-native{display:block;max-width:100%;font:inherit;color:inherit}',
      '.adp-native .adp-card{display:flex;flex-direction:column;height:100%;overflow:hidden;border:1px solid rgba(127,127,127,.25);border-radius:10px;color:inherit;text-decoration:none;transition:border-color .15s}',
      '.adp-native .adp-card:hover,.adp-native .adp-card:focus-visible{border-color:currentColor}',
      '.adp-native .adp-media{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;border:0;background:rgba(127,127,127,.12)}',
      '.adp-native .adp-body{display:flex;flex-direction:column;gap:4px;padding:10px 12px 12px}',
      '.adp-native .adp-label{font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;opacity:.6}',
      '.adp-native .adp-headline{font-weight:600;line-height:1.3}',
      '.adp-native .adp-cta{font-size:13px;opacity:.75}'
    ].join('')
    ;(document.head || document.documentElement).appendChild(style)
  }

  /* ---------- B1: ask the ad server ---------- */

  // Creatives already on this page. Requests run one at a time through `queue`, so each one can
  // exclude what the earlier slots got: two slots of the same size would otherwise both win the
  // same highest bid and show the same ad side by side.
  var served = []
  var queue = Promise.resolve()

  function enqueue(task) {
    var run = queue.then(task, task)
    queue = run.catch(function () {})
    return run
  }

  function fetchAd(slotId, ctx) {
    var url = API_BASE + '/serve?' + query({
      slot: slotId, key: PUBLISHABLE_KEY, advertiser: ctx.advertiser, city: ctx.city, device: ctx.device,
      exclude: served.join(',')
    })
    var controller = window.AbortController ? new AbortController() : null
    var timer = controller && setTimeout(function () { controller.abort() }, SERVE_TIMEOUT_MS)
    return fetch(url, { credentials: 'omit', signal: controller ? controller.signal : undefined }).then(function (res) {
      // 204 = no eligible campaign, a normal outcome, not an error.
      if (res.status === 204 || !res.ok) {
        return null
      }
      return res.json()
    }).then(function (ad) {
      if (ad && ad.creativeId != null) {
        served.push(ad.creativeId)
      }
      return ad
    }).finally(function () {
      clearTimeout(timer)
    })
  }

  /* ---------- B2: render ---------- */

  function sizeFrame(el) {
    var width = parseInt(el.getAttribute('data-width'), 10)
    var height = parseInt(el.getAttribute('data-height'), 10)
    el.classList.add('adp-frame')
    if (width > 0) {
      el.style.width = width + 'px'
    }
    if (width > 0 && height > 0) {
      // Reserve the box before the ad arrives so the page doesn't jump.
      el.style.aspectRatio = width + ' / ' + height
    }
  }

  function renderEmpty(el) {
    el.innerHTML = ''
    var empty = document.createElement('div')
    empty.className = 'adp-empty'
    empty.textContent = 'Advertisement'
    el.appendChild(empty)
  }

  function renderTextFallback(link, headline) {
    link.innerHTML = ''
    var copy = document.createElement('span')
    copy.className = 'adp-copy'
    var title = document.createElement('span')
    title.className = 'adp-headline'
    title.textContent = headline
    var cta = document.createElement('span')
    cta.className = 'adp-cta'
    cta.textContent = 'Shop now ↗'
    copy.appendChild(title)
    copy.appendChild(cta)
    link.appendChild(copy)
  }

  function renderAd(el, ad) {
    el.innerHTML = ''
    var link = document.createElement('a')
    link.className = 'adp-link'
    // The click goes through /t/click, which records it and 302s to the landing page.
    link.href = API_BASE + ad.clickUrl
    link.target = '_blank'
    link.rel = 'noopener sponsored'
    link.setAttribute('aria-label', ad.headline + ' (advertisement, opens in a new tab)')

    if (ad.imageUrl) {
      var img = document.createElement('img')
      img.className = 'adp-img'
      img.alt = ad.headline
      img.onerror = function () { renderTextFallback(link, ad.headline) }
      img.onload = function () {
        var slotW = el.clientWidth, slotH = el.clientHeight
        if (!slotW || !slotH || !img.naturalWidth) return
        var ratio = (img.naturalWidth / img.naturalHeight) / (slotW / slotH)
        if (ratio > 0.5 && ratio < 2) return
        // A square photo in a 728x90 banner: lay it out beside the headline.
        link.className = 'adp-link adp-composed' + (slotW / slotH < 1.5 ? ' adp-stack' : '')
        var side = document.createElement('span')
        side.className = 'adp-side'
        var headline = document.createElement('span')
        headline.className = 'adp-headline'
        headline.textContent = ad.headline
        var cta = document.createElement('span')
        cta.className = 'adp-cta'
        cta.textContent = 'Shop now \u2197'
        side.appendChild(headline)
        side.appendChild(cta)
        link.appendChild(side)
      }
      img.src = ad.imageUrl
      link.appendChild(img)
    } else {
      renderTextFallback(link, ad.headline)
    }

    var badge = document.createElement('span')
    badge.className = 'adp-badge'
    badge.textContent = 'Ad'

    el.appendChild(link)
    el.appendChild(badge)
  }

  /** In-feed card: image, "Sponsored" label, headline, call to action, all in the host's type. */
  function renderNative(el, ad) {
    el.innerHTML = ''
    var link = document.createElement('a')
    link.className = 'adp-card'
    link.href = API_BASE + ad.clickUrl
    link.target = '_blank'
    link.rel = 'noopener sponsored'
    link.setAttribute('aria-label', ad.headline + ' (sponsored, opens in a new tab)')
    if (ad.imageUrl) {
      var img = document.createElement('img')
      img.className = 'adp-media'
      img.alt = ''
      img.onerror = function () { img.remove() }
      img.src = ad.imageUrl
      link.appendChild(img)
    }
    var body = document.createElement('span')
    body.className = 'adp-body'
    var label = document.createElement('span')
    label.className = 'adp-label'
    label.textContent = 'Sponsored'
    var headline = document.createElement('span')
    headline.className = 'adp-headline'
    headline.textContent = ad.headline
    var cta = document.createElement('span')
    cta.className = 'adp-cta'
    cta.textContent = 'Learn more \u2192'
    body.appendChild(label)
    body.appendChild(headline)
    body.appendChild(cta)
    link.appendChild(body)
    el.appendChild(link)
  }

  /** No fill: a banner keeps its reserved box, but a native card leaves no gap in the feed. */
  function renderNoFill(el) {
    if (isNative(el)) {
      el.innerHTML = ''
      el.style.display = 'none'
    } else {
      renderEmpty(el)
    }
  }

  /* ---------- B3: viewable impression ---------- */

  function pixel(url) {
    new Image().src = url
  }

  function sendBeacon(url) {
    // /t/imp is a GET that answers 204. no-cors + keepalive needs no CORS
    // preflight and survives the page being closed mid-request.
    try {
      if (window.fetch) {
        fetch(url, { mode: 'no-cors', keepalive: true, credentials: 'omit' }).catch(function () {
          pixel(url)
        })
        return
      }
    } catch (ignored) {
      // fall through to the pixel
    }
    pixel(url)
  }

  function fireImpression(el, ad, ctx) {
    if (el.__adpFired) {
      return
    }
    el.__adpFired = true
    sendBeacon(API_BASE + ad.impressionUrl + '&' + query({ city: ctx.city, device: ctx.device }))
    setState(el, 'viewed')
    try {
      el.dispatchEvent(new CustomEvent('adpulse:impression', { bubbles: true, detail: { creativeId: ad.creativeId } }))
    } catch (ignored) {
      // CustomEvent constructor missing: the beacon still went out
    }
  }

  // One observer for every slot on the page; per-slot state lives on the element.
  var observer = null
  var watched = []

  function clearTimer(el) {
    if (el.__adpTimer) {
      clearTimeout(el.__adpTimer)
      el.__adpTimer = null
    }
  }

  function startTimer(el) {
    if (el.__adpTimer || el.__adpFired || document.visibilityState === 'hidden') {
      return
    }
    el.__adpTimer = setTimeout(function () {
      el.__adpTimer = null
      if (observer) {
        observer.unobserve(el)
      }
      fireImpression(el, el.__adpAd, el.__adpCtx)
    }, VIEWABLE_MS)
  }

  function getObserver() {
    if (observer) {
      return observer
    }
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var el = entry.target
        el.__adpVisible = entry.isIntersecting && entry.intersectionRatio >= VIEWABLE_RATIO
        if (el.__adpVisible) {
          startTimer(el)
        } else {
          clearTimer(el)
        }
      })
    }, { threshold: [0, VIEWABLE_RATIO] })

    // A backgrounded tab is not "viewed", even if the slot is on screen.
    document.addEventListener('visibilitychange', function () {
      watched.forEach(function (el) {
        if (document.visibilityState === 'hidden') {
          clearTimer(el)
        } else if (el.__adpVisible) {
          startTimer(el)
        }
      })
    })
    return observer
  }

  function watchViewability(el, ad, ctx) {
    if (!('IntersectionObserver' in window)) {
      // Can't measure viewability: count the render instead of losing the impression.
      fireImpression(el, ad, ctx)
      return
    }
    el.__adpAd = ad
    el.__adpCtx = ctx
    watched.push(el)
    getObserver().observe(el)
  }

  /* ---------- Slot lifecycle ---------- */

  function load(el) {
    try {
      if (!el || el.hasAttribute('data-adpulse-state')) {
        return
      }
      var slotId = el.getAttribute('data-adpulse-slot')
      if (!slotId) {
        return
      }
      if (!PUBLISHABLE_KEY) {
        warn('missing data-key on the AdPulse <script> tag')
        setState(el, 'empty')
        return
      }
      setState(el, 'loading')
      injectStyles()
      if (isNative(el)) {
        el.classList.add('adp-native')
      } else {
        sizeFrame(el)
      }
      var ctx = context(el)

      enqueue(function () { return fetchAd(slotId, ctx) }).then(function (ad) {
        if (!ad) {
          setState(el, 'empty')
          renderNoFill(el)
          return
        }
        if (isNative(el)) {
          renderNative(el, ad)
        } else {
          renderAd(el, ad)
        }
        setState(el, 'filled')
        watchViewability(el, ad, ctx)
      }).catch(function (error) {
        warn('slot ' + slotId + ' did not fill', error)
        setState(el, 'empty')
        renderNoFill(el)
      })
    } catch (error) {
      warn('failed to load slot', error)
    }
  }

  function scan() {
    try {
      var slots = Array.prototype.slice.call(document.querySelectorAll('[data-adpulse-slot]'))
      // Fixed-size slots pick first; native cards fit any creative, so they take what's left.
      slots.sort(function (a, b) { return Number(isNative(a)) - Number(isNative(b)) })
      for (var i = 0; i < slots.length; i++) {
        load(slots[i])
      }
    } catch (error) {
      warn('failed to scan the page for slots', error)
    }
  }

  window.AdPulse = { version: VERSION, load: load, scan: scan }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scan)
  } else {
    scan()
  }
})(window, document)
