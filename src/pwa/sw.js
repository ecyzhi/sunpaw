// Service worker for Sunpaw. The build (src/pwa/integration.mjs) copies this
// file to dist/sw.js and fills in VERSION, BASE and PRECACHE (every page and
// asset in the build), so the game works offline once it has been opened once.
//
// It shares an origin with the ecyzhi.com site, whose own worker has scope '/'.
// Its scope is BASE ('/sunpaw/'), which is longer, so the browser hands every
// Sunpaw page to this worker once it is installed. Cache storage is shared by
// the whole origin, so this worker only ever deletes caches named 'sunpaw-*',
// and it refills its cache if something else deleted it.
const VERSION = '__VERSION__';
const BASE = '__BASE__';
const PRECACHE = __PRECACHE__;
const PREFIX = 'sunpaw-';
const CACHE = PREFIX + VERSION;
// On a slow connection, show the saved copy of the page after this long
// instead of waiting; the fresh copy still lands in the cache for next time.
const NETWORK_TIMEOUT_MS = 4000;

function precache() {
  return caches.open(CACHE).then((cache) =>
    // cache: 'reload' skips the browser's HTTP cache. GitHub Pages lets
    // browsers keep pages for 10 minutes, so without it a fresh deploy could
    // precache an old page that points at scripts the deploy removed.
    cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })))
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Drop older Sunpaw versions except the one just before this, which a
      // page that is still open may need for its scripts. It goes next update.
      // caches.keys() lists caches in the order they were made.
      const ours = (await caches.keys()).filter((key) => key.startsWith(PREFIX) && key !== CACHE);
      const keepPrev = ours.length ? ours[ours.length - 1] : null;
      await Promise.all(ours.filter((key) => key !== keepPrev).map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

// '/sunpaw', '/sunpaw/index.html' and '/sunpaw/?x' are all cached as '/sunpaw/'.
function pageKey(url) {
  let path = url.pathname.replace(/index\.html$/, '');
  if (!path.endsWith('/') && !/\.[a-z0-9]+$/i.test(path)) path += '/';
  return path;
}

function keep(cache, key, response) {
  if (response.ok && response.type === 'basic' && !response.redirected) {
    cache.put(key, response.clone());
  }
  return response;
}

// If the cache was cleared (by the browser, or by another worker on this
// origin), fetch whatever is missing while we are online.
let refilling = null;
function refill() {
  if (!refilling) {
    refilling = (async () => {
      const cache = await caches.open(CACHE);
      const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
      const missing = PRECACHE.filter((url) => !have.has(url));
      if (missing.length) await cache.addAll(missing.map((url) => new Request(url, { cache: 'reload' })));
    })()
      .catch(() => {})
      .finally(() => {
        refilling = null;
      });
  }
  return refilling;
}

async function cachedPage(key) {
  return (
    (await caches.match(key, { ignoreVary: true })) ||
    (await caches.match(BASE, { ignoreVary: true }))
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;

  if (request.mode === 'navigate') {
    // Pages: network first so players online get the latest version, then
    // the saved page when offline or when the network is slow.
    const key = pageKey(url);
    const network = (async () => {
      const cache = await caches.open(CACHE);
      // 'no-cache' revalidates with the server every time, for the same
      // reason as 'reload' above. redirect: 'manual' hands any server
      // redirect back to the browser; following it here would answer the
      // navigation with a redirected response, which the browser rejects.
      const res = await fetch(url.href, { cache: 'no-cache', credentials: 'same-origin', redirect: 'manual' });
      keep(cache, key, res);
      return res;
    })();
    event.waitUntil(network.then(() => refill()).catch(() => {}));
    event.respondWith(
      (async () => {
        const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS));
        try {
          const res = await Promise.race([network, timeout]);
          if (res) return res;
          // Slow network: use the saved page if there is one, else keep waiting.
          return (await cachedPage(key)) || (await network);
        } catch {
          return (await cachedPage(key)) || Response.error();
        }
      })()
    );
    return;
  }

  // Assets: built files have hashed names, so a cached copy is always right.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
      if (cached) return cached;
      // A page from an older version may still be open and ask for that
      // version's files, so look in every cache before the network.
      const older = await caches.match(request, { ignoreSearch: true, ignoreVary: true });
      if (older) return older;
      return keep(cache, request, await fetch(request));
    })()
  );
});
