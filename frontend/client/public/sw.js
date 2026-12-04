const CACHE_NAME = 'chhotu-pos-v4';
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/ramesh-upi-qr.jpg', '/kirana-hero.jpg'];
const CACHEABLE_DESTINATIONS = new Set(['document', 'script', 'style', 'image', 'font']);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || event.request.url.includes('/api/')) return;
  const dest = event.request.destination;

  // Network-first for code, styles, and documents so new deployments take effect immediately
  if (dest === 'document' || dest === 'script' || dest === 'style' || !dest) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.ok && (!dest || CACHEABLE_DESTINATIONS.has(dest))) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(event.request).then((m) => m || caches.match('/index.html')))
    );
    return;
  }

  // Cache-first with background refresh for static images and fonts
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
