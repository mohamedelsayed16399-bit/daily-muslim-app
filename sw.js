const CACHE = 'daily-muslim-app-v5';
const PREFIX = 'daily-muslim-app-';
const LEGACY = ['daily-muslim-v4'];
function isOwnCache(k) { return (k.startsWith(PREFIX) || LEGACY.indexOf(k) !== -1) && k !== CACHE; }
const FILES = [
  './',
  './index.html',
  './css/styles.css',
  './js/data.js',
  './js/prayer.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter(isOwnCache).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req).then((cached) => {
        const network = fetch(req).then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        }).catch(() => {
          if (cached) return cached;
          // Offline navigation fallback: serve the app shell.
          if (req.mode === 'navigate') return cache.match('./index.html');
          return cached;
        });
        if (cached) return cached;
        return network.then((res) => {
          if (res) return res;
          if (req.mode === 'navigate') return cache.match('./index.html');
          return res;
        });
      })
    )
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((list) => {
      if (list.length) return list[0].focus();
      return self.clients.openWindow('./');
    })
  );
});
