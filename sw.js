/* SR GramTech — Offline Service Worker (clean URLs, no .html links) */
const CACHE_NAME = 'sr-gramtech-cache-v27';
const ASSETS = [
  './',
  './styles.css',
  './mobile.css',
  './birth-form/',
  './birth-form.css',
  './manifest.webmanifest',
  './js/auth-config.js',
  './js/auth.js',
  './js/translit.js',
  './js/birth-print.js',
  './js/store.js',
  './js/charts.js',
  './js/app.js',
  './js/birth-form.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/logo.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    const isBirthForm = url.pathname.includes('/birth-form');
    const fallback = isBirthForm ? './birth-form/' : './';
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(fallback, copy));
          return res;
        })
        .catch(() => caches.match(fallback)),
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      });
    }),
  );
});
