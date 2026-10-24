/* Calm Coins service worker — deliberately minimal and conservative.
 *
 * What it does:
 *   - Page navigations: always go to the network. Only if the network fails do we show
 *     /offline.html. Pages (HTML) are NEVER cached, so a deploy is picked up on the next load
 *     and no signed-in data is ever stored by this worker.
 *   - /_next/static/* (content-hashed, immutable build files) and the app icons: cache-first.
 *   - Everything else (/api/*, /v1/*, RSC requests, POSTs, other origins, …) is not touched at
 *     all — the browser handles it exactly as if there were no service worker.
 *
 * Kill switch: build with NEXT_PUBLIC_DISABLE_SW=1 (the page then unregisters this worker and
 * clears its caches), or replace this file's body with the "self-destruct" snippet in
 * components/ServiceWorkerRegistration.tsx. Bump VERSION whenever this file's logic changes.
 */

const VERSION = "v1";
const PREFIX = "calmcoins-";
const SHELL_CACHE = `${PREFIX}shell-${VERSION}`;
const STATIC_CACHE = `${PREFIX}static-${VERSION}`;
const OFFLINE_URL = "/offline.html";
const ICONS = ["/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/apple-touch-icon-180.png"];
// Old builds' hashed files pile up across deploys; keep the static cache bounded.
const MAX_STATIC_ENTRIES = 300;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll([new Request(OFFLINE_URL, { cache: "reload" }), ...ICONS]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL_CACHE, STATIC_CACHE]);
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith(PREFIX) && !keep.has(n)).map((n) => caches.delete(n)));
      if (self.registration.navigationPreload) {
        try {
          await self.registration.navigationPreload.enable();
        } catch {}
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Never touch auth, API, or the worker itself.
  const p = url.pathname;
  if (p.startsWith("/api/") || p.startsWith("/v1/") || p === "/sw.js") return;

  if (request.mode === "navigate") {
    event.respondWith(networkWithOfflineFallback(event));
    return;
  }

  if (p.startsWith("/_next/static/") || ICONS.includes(p)) {
    event.respondWith(cacheFirst(request));
  }
  // Anything else: fall through to the network untouched.
});

async function networkWithOfflineFallback(event) {
  try {
    const preloaded = await event.preloadResponse;
    if (preloaded) return preloaded;
    return await fetch(event.request);
  } catch {
    const cached = await caches.match(OFFLINE_URL, { cacheName: SHELL_CACHE });
    return (
      cached ||
      new Response("You're offline. Please reconnect and try again.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
    );
  }
}

async function cacheFirst(request) {
  const cacheName = request.url.includes("/_next/static/") ? STATIC_CACHE : SHELL_CACHE;
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;

  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    const copy = response.clone();
    cache
      .put(request, copy)
      .then(() => (cacheName === STATIC_CACHE ? trim(cache) : undefined))
      .catch(() => {});
  }
  return response;
}

async function trim(cache) {
  const keys = await cache.keys();
  const excess = keys.length - MAX_STATIC_ENTRIES;
  // keys() returns insertion order, so the oldest entries go first.
  for (let i = 0; i < excess; i++) await cache.delete(keys[i]);
}
