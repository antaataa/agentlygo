const CACHE_NAME = 'agentlygo-v5';

const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/app.js',
  './js/logic.js',
  './js/utils.js',
  './js/db.js',
  './js/store.js',
  './js/ui.js',
  './js/receipt.js',
  './js/views/beranda.js',
  './js/views/produk.js',
  './js/views/form-produk.js',
  './js/views/restok.js',
  './js/views/restok-sukses.js',
  './js/views/jual.js',
  './js/views/jual-bayar.js',
  './js/views/sukses-jual.js',
  './js/views/pelanggan.js',
  './js/views/form-pelanggan.js',
  './js/views/detail-pelanggan.js',
  './js/views/bayar-bon.js',
  './js/views/laporan.js',
  './js/views/arus-kas.js',
  './js/views/detail-transaksi.js',
  './js/views/pengaturan.js',
  './assets/fonts/mulish-latin.woff2',
  './assets/fonts/instrument-sans-latin.woff2',
  './assets/fonts/material-symbols-outlined.woff2',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type === 'basic') {
          cache.put(req, res.clone()).catch(() => {});
        }
        return res;
      } catch (err) {
        if (req.mode === 'navigate') {
          const fallback = await cache.match('./index.html');
          if (fallback) return fallback;
        }
        return new Response('Offline', {
          status: 503,
          statusText: 'Offline',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }
    })()
  );
});
