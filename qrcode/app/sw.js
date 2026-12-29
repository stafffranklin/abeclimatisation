/* ABE Technicien : garde l'application disponible sans réseau (sous-sols, toits). */
const CACHE = 'abe-tech-v2';
const SHELL = [
  '/qrcode/app/', '/qrcode/app/app.js?v=2', '/qrcode/app/app.css?v=2',
  '/qrcode/assets/qr.css?v=4', '/qrcode/assets/qr-data.js?v=2', '/qrcode/assets/qr-ui.js?v=2',
  '/qrcode/assets/icons.svg', '/qrcode/assets/vendor/jsQR.min.js',
  '/assets/img/logo/abe-logo.png', '/assets/img/logo/icon-192.png',
  '/assets/fonts/barlow-condensed-latin-700-normal.woff2', '/assets/fonts/barlow-condensed-latin-800-normal.woff2',
  '/assets/fonts/barlow-latin-400-normal.woff2', '/assets/fonts/barlow-latin-600-normal.woff2'
];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok && new URL(e.request.url).origin === location.origin) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }))
  );
});
