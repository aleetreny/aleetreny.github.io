// Minimal runtime cache for content-hashed static assets on GitHub Pages.
//
// GitHub Pages serves every asset with Cache-Control: max-age=600 (10 minutes).
// Caching ONLY immutable hashed filenames (/assets/*-<hash>.* and
// /hoja/img/<sha1>-*.webp) gives instant repeat loads without ever serving a
// stale HTML shell: HTML navigations always bypass this worker and hit network.

const CACHE = 'hoja-assets-v1';
const MAX_ENTRIES = 260;

const IMMUTABLE_ASSET = /\/assets\/.+-[A-Za-z0-9_-]{6,}\.[a-z0-9]+$/i;
const HASHED_PHOTO = /\/hoja\/img\/[0-9a-f]{16}-.+\.webp$/i;

self.addEventListener('install', () => {
  void self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function trimCache(cache) {
  const keys = await cache.keys();
  const excess = keys.length - MAX_ENTRIES;
  if (excess <= 0) return;
  await Promise.all(keys.slice(0, excess).map((key) => cache.delete(key)));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.mode === 'navigate') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!IMMUTABLE_ASSET.test(url.pathname) && !HASHED_PHOTO.test(url.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok && response.type === 'basic') {
      void cache.put(request, response.clone()).then(() => trimCache(cache));
    }
    return response;
  })());
});
