/**
 * IPD Paperless Service Worker v3.0
 * - Network-First for /api/* (always fetch live HOSxP data when online)
 * - Stale-While-Revalidate for core UI shell & static assets
 */
const CACHE_NAME = 'ipd-paperless-v3.1';
const SHELL_ASSETS = [
  '/',
  '/css/style.css?v=3.1.0',
  '/js/app.js?v=3.1.0',
  '/js/modules/document-engine.js?v=3.1.0',
  '/manifest.json',
  '/images/default-avatar.svg',
  '/images/login-hero-3d.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never serve stale data for auth or clinical APIs: Network-First
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request).catch(() => caches.match(request))
    );
    return;
  }

  // Static app shell: Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
