/* ABE Technicien : hors réseau + notifications push. */
const CACHE = 'abe-tech-v11';
const SHELL = [
  '/qrcode/app/', '/qrcode/app/app.js?v=10', '/qrcode/app/app.css?v=9', '/qrcode/assets/chat.js?v=4', '/qrcode/assets/chat.css?v=4', '/qrcode/assets/pull.js?v=1',
  '/qrcode/assets/qr.css?v=5', '/qrcode/assets/qr-data.js?v=2', '/qrcode/assets/qr-ui.js?v=4',
  '/qrcode/assets/icons.svg', '/qrcode/assets/vendor/jsQR.min.js', '/qrcode/assets/vendor/qrcode.js',
  '/assets/img/logo/abe-logo.png', '/assets/img/logo/icon-192.png',
  '/assets/fonts/barlow-condensed-latin-700-normal.woff2', '/assets/fonts/barlow-condensed-latin-800-normal.woff2',
  '/assets/fonts/barlow-latin-400-normal.woff2', '/assets/fonts/barlow-latin-600-normal.woff2'
];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.pathname.startsWith('/qrcode/api/')) return; // l'API n'est jamais mise en cache
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok && u.origin === location.origin) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }))
  );
});
// Push sans contenu : on demande au serveur la dernière notification non lue.
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let n = null, count = 0;
    // Contenu chiffré joint à la notification : affiché même sans réseau.
    try { if (e.data) { n = e.data.json(); count = n.count || 0; } } catch (err) {}
    if (!n) try {
      const sub = await self.registration.pushManager.getSubscription();
      const r = await fetch('/qrcode/api/?a=push_dernier', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub ? sub.endpoint : '' }) });
      const j = await r.json(); if (j.n) n = j.n; count = j.count || 0;
    } catch (err) {}
    n = n || { title: 'ABE Technicien', text: 'Nouveau message du bureau', go: 'today' };
    if (self.navigator && self.navigator.setAppBadge && count) { try { await self.navigator.setAppBadge(count); } catch (x) {} }
    const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    cl.forEach(c => c.postMessage({ type: 'push' }));
    await self.registration.showNotification(n.title, { body: n.text, icon: '/assets/img/logo/icon-192.png', badge: '/assets/img/logo/icon-192.png', tag: 'abe-' + Date.now(), renotify: true, data: { go: n.go || 'today' }, vibrate: [80, 50, 80], timestamp: Date.now() });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const go = (e.notification.data && e.notification.data.go) || 'today';
  const map = { messages: 'msgs', msgs: 'msgs', agenda: 'agenda', stock: 'plus', today: 'today' };
  const target = '/qrcode/app/?go=' + (map[go] || 'today');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cl => {
    const w = cl.find(c => c.url.includes('/qrcode/app/'));
    if (w) { w.postMessage({ type: 'go', go: map[go] || 'today' }); return w.focus(); }
    return self.clients.openWindow(target);
  }));
});
