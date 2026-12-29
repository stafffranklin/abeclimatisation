/* ABE Bureau : notifications push (rapports, messages, demandes). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let n = null, count = 0;
    try { if (e.data) { n = e.data.json(); count = n.count || 0; } } catch (err) {}
    if (!n) try {
      const sub = await self.registration.pushManager.getSubscription();
      const r = await fetch('/qrcode/api/?a=push_dernier', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub ? sub.endpoint : '' }) });
      const j = await r.json(); if (j.n) n = j.n; count = j.count || 0;
    } catch (err) {}
    n = n || { title: 'ABE Bureau', text: 'Nouvelle activité', go: 'aujourdhui' };
    if (self.navigator && self.navigator.setAppBadge && count) { try { await self.navigator.setAppBadge(count); } catch (x) {} }
    (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).forEach(c => c.postMessage({ type: 'push' }));
    await self.registration.showNotification(n.title, { body: n.text, icon: '/assets/img/logo/icon-192.png', badge: '/assets/img/logo/icon-192.png', tag: 'abe-b-' + Date.now(), renotify: true, data: { go: n.go || 'aujourdhui' }, vibrate: [80, 50, 80], timestamp: Date.now() });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const go = (e.notification.data && e.notification.data.go) || 'aujourdhui';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cl => {
    const w = cl.find(c => c.url.includes('/qrcode/bureau/'));
    if (w) { w.postMessage({ type: 'go', go }); return w.focus(); }
    return self.clients.openWindow('/qrcode/bureau/#' + go);
  }));
});
