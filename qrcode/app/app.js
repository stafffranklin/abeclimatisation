/* =========================================================
   ABE Technicien · application des techniciens (PWA) · v3
   Branchée sur le serveur /qrcode/api/ : comptes, journée,
   rapports, messages et notifications partagés avec le bureau.
   File d'attente hors réseau : les envois partent au retour
   du réseau. Réalisé par TagVolt Agency.
   ========================================================= */
(function () {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ico = function (n) { return '<svg class="ico" aria-hidden="true"><use href="/qrcode/assets/icons.svg#i-' + n + '"/></svg>'; };
  var API = '/qrcode/api/';
  var IMG = '/assets/img/realisations/';
  var DEMO_PH = ['nettoyage-climatiseur-entretien.webp', 'technicien-entretien-climatiseur.webp', 'unite-exterieure-vue-dessus-720.webp', 'climatiseur-mural-interieur-blanc-720.webp', 'thermopompe-gree-mur-brique-720.webp'];
  var RECOS = ['Aucune', 'Entretien aux 6 mois', 'Remplacer le filtre au prochain passage', 'Prévoir le remplacement d’une pièce', 'Soumission à préparer'];
  var TPS = 0.05, TVQ = 0.09975;
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juill.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

  /* ---------- mémoire locale ---------- */
  function ls(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('abe-' + k)); if (v === null) localStorage.removeItem('abe-' + k); else localStorage.setItem('abe-' + k, JSON.stringify(v)); } catch (e) { return null; } }
  var L = ls('local') || { onb: {} }; L.onb = L.onb || {};
  function saveL() { ls('local', L); }
  var TOK = ls('tok'), D = null, QUEUE = ls('queue') || [];

  /* ---------- serveur ---------- */
  function api(a, body, opt) {
    opt = opt || {};
    return fetch(API + '?a=' + a + (opt.q || ''), { method: body ? 'POST' : 'GET', headers: Object.assign({ 'Content-Type': 'application/json' }, TOK ? { 'X-ABE-Token': TOK } : {}), body: body ? JSON.stringify(body) : undefined, cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return { ok: false, message: 'Réponse illisible du serveur.' }; }).then(function (j) { j._status = r.status; return j; }); })
      .then(function (j) { if (j._status === 401 && TOK && a !== 'login') { logout(true); } return j; });
  }
  function offline() { return !!L.offline || !navigator.onLine; }
  // envoi avec file d'attente : en cas de coupure, l'action est rejouée plus tard
  function send(a, body) {
    if (offline()) { enqueue(a, body); return Promise.resolve({ ok: true, queued: true }); }
    return api(a, body).catch(function () { enqueue(a, body); return { ok: true, queued: true }; });
  }
  function enqueue(a, body) { QUEUE.push({ a: a, body: body, t: Date.now() }); ls('queue', QUEUE); refreshOff(); }
  var flushing = false;
  function flush() {
    if (flushing || offline() || !QUEUE.length || !TOK) return Promise.resolve();
    flushing = true;
    var n = QUEUE.length;
    return QUEUE.slice().reduce(function (p, item) { return p.then(function () { return api(item.a, item.body).then(function (r) { if (r.ok || (r._status >= 400 && r._status < 500)) QUEUE = QUEUE.filter(function (x) { return x !== item; }); }); }); }, Promise.resolve())
      .catch(function () {}).then(function () { ls('queue', QUEUE); flushing = false; if (!QUEUE.length) { toast(n + ' envoi' + (n > 1 ? 's' : '') + ' transmis au bureau'); refresh(); } refreshOff(); });
  }
  function refresh(silent) {
    if (!TOK) return Promise.resolve();
    if (offline()) { refreshOff(); return Promise.resolve(); }
    return api('etat').then(function (j) {
      if (!j.ok) return;
      var had = !!D, prevMsg = had ? unreadMsgs() : 0, prevN = had ? unreadNotifs() : 0;
      // on garde les éléments locaux pas encore envoyés
      var pend = had ? D.reports.filter(function (r) { return !r.synced; }) : [];
      D = j; D.reports = pend.concat(D.reports); ls('cache-' + j.me.id, j);
      if (silent && had && (unreadMsgs() > prevMsg || unreadNotifs() > prevN)) { var n = D.notifs.find(function (x) { return !+x.lu; }); if (n && !(current === 'msgs' && n.go === 'msgs')) banner(n.title, n.text, n.go); }
      if (!sheets.length) go(current, true); else refreshBadges();
    }).catch(function () {});
  }
  function logout(expired) { TOK = null; ls('tok', null); D = null; sheets.slice().forEach(function (s) { s.remove(); }); sheets = []; showLogin(expired ? 'Session expirée, reconnectez-vous.' : ''); }

  var ap = document.getElementById('ap');
  var isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  var fine = matchMedia('(pointer:fine)').matches;
  var Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  var deferredInstall = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; });

  ap.innerHTML =
    '<div class="ap-splash" id="splash"><div class="mk"><img src="/assets/img/logo/icon-192.png" alt=""></div><div class="ld"><i></i></div><p class="ldt">Chargement de votre journée…</p><small>ABE Technicien</small></div>' +
    '<div class="ap-login" id="login" hidden></div>' +
    '<div id="off" class="offline-b" hidden></div>' +
    '<div class="bnr" id="bnr" hidden></div>' +
    '<header class="ap-hd safe-top" id="hd"></header><main class="ap-main" id="main"></main>' +
    '<nav class="ap-tabs" id="tabs">' +
      tab('today', 'home', 'Journée') + tab('agenda', 'cal', 'Agenda') +
      '<button class="scan" type="button" data-tab="scan" aria-label="Scanner une étiquette"><span>' + ico('scan') + '</span></button>' +
      tab('msgs', 'inbox', 'Messages') + tab('plus', 'list', 'Plus') + '</nav>';
  function tab(id, i, l) { return '<button type="button" data-tab="' + id + '">' + ico(i) + '<em>' + l + '</em><b class="bdg" hidden></b></button>'; }
  var hd = document.getElementById('hd'), main = document.getElementById('main'), tabs = document.getElementById('tabs');
  var current = 'today', sheets = [];

  /* ---------- outils ---------- */
  var tt;
  function toast(m) {
    var t = ap.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); ap.appendChild(t); }
    t.style.position = 'absolute'; t.style.bottom = '100px';
    t.innerHTML = ico('check') + '<span>' + m + '</span>';
    requestAnimationFrame(function () { t.classList.add('on'); });
    clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('on'); }, 3000);
  }
  var bt, actx = null;
  document.addEventListener('pointerdown', function () { if (!actx && (window.AudioContext || window.webkitAudioContext)) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } }, { once: true });
  function chime() { if (!actx) return; try { [880, 1320].forEach(function (f, i) { var o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0, actx.currentTime + i * .12); g.gain.linearRampToValueAtTime(.12, actx.currentTime + i * .12 + .02); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + i * .12 + .35); o.connect(g); g.connect(actx.destination); o.start(actx.currentTime + i * .12); o.stop(actx.currentTime + i * .12 + .4); }); } catch (e) {} }
  function banner(title, text, go2) {
    var b = document.getElementById('bnr');
    b.innerHTML = '<img src="/assets/img/logo/icon-192.png" alt=""><div><b>' + esc(title) + '</b><span>' + esc(text) + '</span></div><small>maintenant</small>';
    b.hidden = false; requestAnimationFrame(function () { b.classList.add('on'); });
    if (navigator.vibrate) navigator.vibrate([40, 60, 40]); chime();
    b.onclick = function () { b.classList.remove('on'); if (go2 === 'stock') openStock(); else if (['today', 'agenda', 'msgs', 'plus'].indexOf(go2) > -1) { closeAll(); go(go2); } };
    clearTimeout(bt); bt = setTimeout(function () { b.classList.remove('on'); }, 5000);
  }
  function buzz() { if (navigator.vibrate) navigator.vibrate(20); }
  function tech() { return D ? D.me : { prenom: '', nom: '', camion: '' }; }
  function nomCourt() { return tech().prenom + ' ' + (tech().nom || '').charAt(0) + '.'; }
  function today() { return D ? D.today : new Date().toISOString().slice(0, 10); }
  function todayJobs() { return D ? D.jobs.filter(function (j) { return j.date === today(); }) : []; }
  function hFr(min) { min = Math.max(0, Math.round(min)); return Math.floor(min / 60) + ' h ' + String(min % 60).padStart(2, '0'); }
  function heure(h) { var p = (h || '').split(':'); return +p[0] + ' h' + (p[1] && p[1] !== '00' ? ' ' + p[1] : ''); }
  function hhmm(d) { d = d || new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function fmt(iso, long) { if (!iso) return ''; var d = new Date(iso + 'T12:00:00'); return d.getDate() + ' ' + MOIS[d.getMonth()] + (long !== false ? ' ' + d.getFullYear() : ''); }
  function ago(t) { var m = Math.round((Date.now() - t) / 60000); if (m < 1) return 'à l’instant'; if (m < 60) return 'il y a ' + m + ' min'; var h = Math.round(m / 60); return h < 24 ? 'il y a ' + h + ' h' : 'il y a ' + Math.round(h / 24) + ' j'; }
  function money(n) { return (+n).toLocaleString('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $'; }
  function maps(u) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent((u.rue || '') + ', ' + (u.quartier || '') + ', QC'); }
  function unreadMsgs() { return D ? D.msgs.filter(function (m) { return m.sender === 'bureau' && !+m.read_tech; }).length : 0; }
  function unreadNotifs() { return D ? D.notifs.filter(function (n) { return !+n.lu; }).length : 0; }
  function lowStock() { return D ? D.stock.filter(function (p) { return +p.qty < +p.minimum; }) : []; }
  function unitById(id) { return D ? D.units.find(function (u) { return u.id === id; }) : null; }
  function jobUnit(j) { return j.u ? { id: j.unit, site: j.site, quartier: j.quartier, rue: j.rue, type: j.u.type, marque: j.u.marque, photo: j.u.photo, status: j.u.status, statusLabel: j.u.statusLabel } : { id: j.unit, site: j.site, quartier: j.quartier, rue: j.rue, type: 'Nouvel appareil', marque: '', photo: IMG + 'thermopompe-gree-support-toiture-720.webp', blank: true }; }
  function shrink(file, cb) {
    var r = new FileReader();
    r.onload = function () { var img = new Image(); img.onload = function () { var s = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', .74)); }; img.src = r.result; };
    r.readAsDataURL(file);
  }
  function refreshBadges() {
    var b = { msgs: unreadMsgs(), plus: lowStock().length ? '!' : '' };
    tabs.querySelectorAll('[data-tab]').forEach(function (t) { var x = t.querySelector('.bdg'); if (!x) return; var v = b[t.dataset.tab]; x.hidden = !v; x.textContent = v || ''; });
    var bell = hd.querySelector('.bell b'); if (bell) { var n = unreadNotifs(); bell.hidden = !n; bell.textContent = n; }
    if (navigator.setAppBadge) { var tot = unreadMsgs() + unreadNotifs(); try { tot ? navigator.setAppBadge(tot) : navigator.clearAppBadge(); } catch (e) {} }
  }
  function refreshOff() {
    var o = document.getElementById('off');
    o.hidden = !offline() && !QUEUE.length;
    o.textContent = offline() ? 'Zone sans réseau · ' + QUEUE.length + ' envoi' + (QUEUE.length > 1 ? 's' : '') + ' en attente' : QUEUE.length ? 'Envoi en cours au bureau…' : '';
  }

  /* ---------- démarrage ---------- */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/qrcode/app/sw.js', { scope: '/qrcode/app/' }).catch(function () {});
    navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.type === 'push') refresh(true); if (e.data && e.data.type === 'go') { closeAll(); go(e.data.go === 'stock' ? 'plus' : e.data.go || 'today'); } });
  }
  window.addEventListener('online', function () { refreshOff(); flush().then(function () { refresh(); }); });
  window.addEventListener('offline', refreshOff);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { flush(); refresh(true); } });
  // Synchronisation instantanée : un petit signal toutes les 3 secondes, rechargement seulement si quelque chose a changé.
  var pinging = false;
  setInterval(function () {
    if (document.hidden || !TOK || !D || offline() || pinging || chat) return;
    pinging = true;
    api('ping').then(function (j) { pinging = false; if (!j.ok) return; tabTyping(!!j.typing && current !== 'msgs'); if (j.rev !== D.rev) refresh(true); }).catch(function () { pinging = false; });
  }, 3000);
  setInterval(function () { if (!document.hidden) flush(); }, 20000);

  var t0 = Date.now();
  function splashOut() { var s = document.getElementById('splash'); setTimeout(function () { s.classList.add('out'); }, Math.max(0, 900 - (Date.now() - t0))); }
  (function () {
    if (!TOK) { setTimeout(function () { splashOut(); showLogin(); }, 700); return; }
    var cached = ls('cache-' + (ls('uid') || 0)), shown = false;
    var fallback = setTimeout(function () { if (!shown && cached) { shown = true; D = cached; afterLogin(); splashOut(); } }, offline() ? 600 : 4000);
    refresh().then(function () {
      clearTimeout(fallback);
      if (!D) { if (cached) { D = cached; afterLogin(); } else if (TOK) showLogin(); }
      else if (!shown) afterLogin();
      shown = true; splashOut(); flush();
    });
  })();

  /* tirer vers le bas pour actualiser */
  var pullInd = ABEPull.attach({ scroller: main, host: ap, enabled: function () {
    if (!D || sheets.length || main.classList.contains('chatmode') || !document.getElementById('login').hidden) return false;
    pullInd.style.top = hd.offsetHeight + 'px'; return true;
  }, onRefresh: function () {
    agCache = {};
    if (offline()) { toast('Pas de réseau · les données du téléphone sont affichées'); return; }
    return Promise.all([flush(), refresh()]);
  } });

  function showLogin(note) {
    var Lg = document.getElementById('login'), users = ls('users') || [], sel = L.lastTech || null, pin = '', msg = note || '', busy = false, loaded = false;
    Lg.hidden = false;
    function draw(err) {
      var techs = users.filter(function (u) { return u.role === 'tech'; });
      if (!sel && techs[0]) sel = techs[0].id;
      var t = techs.find(function (x) { return x.id === sel; }) || {};
      Lg.innerHTML = '<div class="logo"><img src="/assets/img/logo/abe-logo.png" alt="ABE Climatisation Inc."></div><h1>ABE Technicien</h1><p>Touchez votre prénom, puis entrez votre NIP</p>' +
        '<div class="who">' + (techs.length ? techs.map(function (x) { return '<button type="button" data-t="' + x.id + '" class="' + (x.id === sel ? 'on' : '') + '"><i>' + esc(x.prenom[0]) + '</i>' + esc(x.prenom) + '</button>'; }).join('') : '<p style="opacity:.7">' + (loaded ? 'Aucun technicien pour le moment : le bureau crée les comptes dans Équipe et comptes.' : 'Connexion au serveur…') + '</p>') + '</div>' +
        '<div class="dots' + (err ? ' err' : '') + '">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (i < pin.length ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
        '<p class="lmsg' + (msg ? ' on' : '') + '">' + esc(msg || (t.prenom ? 'NIP de ' + t.prenom : '')) + '</p>' +
        '<div class="pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button type="button" data-n="' + n + '">' + n + '</button>'; }).join('') + '<button type="button" class="ghost" data-codes>Codes</button><button type="button" data-n="0">0</button><button type="button" class="ghost" data-del aria-label="Effacer">' + ico('back') + '</button></div>' +
        '<p class="hint">ABE Climatisation · conçu par TagVolt Agency</p>';
    }
    draw();
    api('users').then(function (j) { if (j.ok) { loaded = true; users = j.users; ls('users', users); if (!users.some(function (u) { return u.id === sel; })) sel = null; L.demo = j.demo; saveL(); draw(); } }).catch(function () { if (!users.length) { msg = 'Pas de réseau : connectez-vous une première fois avec Internet.'; draw(); } });
    Lg.onclick = function (e) {
      var b = e.target.closest('button'); if (!b || busy) return; buzz();
      if (b.dataset.t) { sel = +b.dataset.t; pin = ''; msg = ''; draw(); return; }
      if (b.hasAttribute('data-codes')) { msg = L.demo !== false ? 'Démo : Jonathan 1111 · Kevin 2222 · Samuel 3333' : 'Demandez votre NIP au bureau.'; draw(); return; }
      if (b.hasAttribute('data-del')) { pin = pin.slice(0, -1); draw(); return; }
      if (b.dataset.n != null && pin.length < 4) { pin += b.dataset.n; msg = ''; draw(); }
      if (pin.length === 4) {
        busy = true;
        api('login', { user_id: sel, pin: pin }).then(function (j) {
          busy = false; pin = '';
          if (!j.ok) { msg = j.message; if (navigator.vibrate) navigator.vibrate([60, 40, 60]); draw(true); return; }
          TOK = j.token; ls('tok', TOK); ls('uid', j.user.id); L.lastTech = sel; saveL();
          refresh().then(function () { Lg.hidden = true; afterLogin(); });
        }).catch(function () { busy = false; pin = ''; msg = 'Pas de réseau. Réessayez quand vous aurez du signal.'; draw(true); });
      }
    };
  }
  function afterLogin() {
    syncPush();
    var sp = new URLSearchParams(location.search), g = sp.get('go'), sc = sp.get('scan');
    if (!L.onb[tech().id]) onboarding(); else go(g && ['today', 'agenda', 'msgs', 'plus'].indexOf(g) > -1 ? g : 'today');
    if (sc) setTimeout(function () { openUnit(sc.toUpperCase()); }, 400);
  }

  function onboarding() {
    var slides = [['home', 'Votre journée en un coup d’œil', 'Vos rendez-vous dans l’ordre, avec l’adresse, les consignes d’accès et l’historique de l’appareil. Un bouton prévient le client que vous êtes en route.'],
      ['scan', 'Scannez l’étiquette de l’appareil', 'Le bouton orange ouvre la caméra. Une étiquette vierge ? L’application vous guide pour activer son carnet.'],
      ['bell', 'Le bureau vous joint ici', 'Nouveaux rendez-vous, messages d’André et rapports envoyés : activez les notifications pour les recevoir même quand l’application est fermée.']];
    var i = 0, o = document.createElement('div'); o.className = 'onb'; ap.appendChild(o);
    function draw() {
      o.innerHTML = '<button class="skip" type="button" data-end>Passer</button><div class="sl"><div class="ill">' + ico(slides[i][0]) + '</div><h2>' + slides[i][1] + '</h2><p>' + slides[i][2] + '</p></div>' +
        '<div class="ft"><div class="pg">' + slides.map(function (s, k) { return '<i class="' + (k === i ? 'on' : '') + '"></i>'; }).join('') + '</div><button class="btn btn--block" type="button" data-nx>' + (i < 2 ? 'Suivant' : 'Activer les notifications') + '</button>' + (i === 2 ? '<button class="btn btn--line btn--block" style="margin-top:8px" type="button" data-end>Plus tard</button>' : '') + '</div>';
    }
    draw();
    o.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return; buzz();
      if (b.hasAttribute('data-nx') && i < 2) { i++; draw(); return; }
      if (b.hasAttribute('data-nx')) enablePush();
      L.onb[tech().id] = 1; saveL(); o.classList.add('out'); setTimeout(function () { o.remove(); }, 300); go('today');
    };
  }

  /* ---------- notifications push ---------- */
  function pushState() { if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return 'non'; return Notification.permission; }
  function b64ToU8(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); var raw = atob(s + '==='.slice((s.length + 3) % 4)); var a = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i); return a; }
  function enablePush() {
    if (pushState() === 'non') { toast(/iphone|ipad/i.test(navigator.userAgent) && !isStandalone ? 'Sur iPhone : installez d’abord l’application sur l’écran d’accueil' : 'Ce navigateur ne reçoit pas les notifications'); return; }
    Notification.requestPermission().then(function (p) {
      if (p !== 'granted') { toast('Notifications refusées. Changez-le dans les réglages du navigateur.'); return; }
      Promise.all([navigator.serviceWorker.ready, api('vapid')]).then(function (r) {
        return r[0].pushManager.getSubscription().then(function (s) { return s || r[0].pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(r[1].key) }); });
      }).then(function (sub) { var k = sub.toJSON().keys || {}; return api('push_sub', { endpoint: sub.endpoint, keys: k }); }).then(function () { L.push = 1; saveL(); return api('push_test', {}); }).then(function (r) { toast(pushMsg(r)); if (current === 'today' && !sheets.length) vToday(); })
        .catch(function () { toast('Impossible d’activer les notifications ici'); });
    });
  }

  function pushMsg(r) {
    if (!r || !r.ok) return 'Test impossible pour le moment';
    if (!r.devices) return 'Aucun appareil abonné : touchez « Activer les notifications »';
    var ok = r.results.filter(function (x) { return x.code >= 200 && x.code < 300; }).length;
    return ok ? 'Notification envoyée à ' + ok + ' appareil' + (ok > 1 ? 's' : '') + '. Verrouillez le téléphone pour vérifier.' : 'Le service de notifications a refusé l’envoi (code ' + r.results[0].code + ')';
  }
  // Réabonne en silence (clés de chiffrement à jour) si les notifications sont déjà permises.
  function syncPush() {
    if (pushState() !== 'granted') return;
    Promise.all([navigator.serviceWorker.ready, api('vapid')]).then(function (r) {
      return r[0].pushManager.getSubscription().then(function (s) { return s || r[0].pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(r[1].key) }); });
    }).then(function (sub) { L.push = 1; saveL(); return api('push_sub', { endpoint: sub.endpoint, keys: sub.toJSON().keys || {} }); }).catch(function () {});
  }

  tabs.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (!b) return; buzz(); if (b.dataset.tab === 'scan') openCam(); else go(b.dataset.tab); });

  function go(t, keepScroll) {
    if (!D) return;
    if (t === 'msgs' && current === 'msgs' && keepScroll && chat) { refreshBadges(); return; }
    if (chat && t !== 'msgs') { chat.destroy(); chat = null; }
    main.classList.remove('chatmode');
    current = t;
    tabs.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === t); });
    refreshOff();
    var st = main.scrollTop; if (!keepScroll) main.scrollTop = 0;
    ({ today: vToday, agenda: vAgenda, msgs: vMsgs, plus: vPlus })[t]();
    if (keepScroll && t !== 'msgs') main.scrollTop = st;
    refreshBadges();
  }
  function tabTyping(on) {
    var t = document.querySelector('[data-tab="msgs"]'); if (!t) return;
    t.classList.toggle('typ', on);
    var lb = t.querySelector('em');
    if (lb) { if (!lb.dataset.txt) lb.dataset.txt = lb.textContent; lb.textContent = on ? 'Écrit…' : lb.dataset.txt; }
  }
  function header(title, sub, opts) {
    opts = opts || {};
    hd.className = 'ap-hd safe-top';
    hd.innerHTML = '<div class="row"><div style="flex:1;min-width:0"><h1>' + title + '</h1>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>' +
      '<button class="bell" type="button" aria-label="Notifications">' + ico('bell') + '<b hidden></b></button>' +
      '<button class="av" type="button" data-prof aria-label="Profil">' + esc((tech().prenom || ' ')[0]) + '</button></div>' +
      (opts.noSync ? '' : '<span class="sync' + (offline() ? ' off' : '') + '">' + (offline() ? 'Hors ligne · ' + QUEUE.length + ' en attente' : 'Synchronisé avec le bureau') + '</span>');
    hd.querySelector('[data-prof]').onclick = function () { buzz(); openProfile(); };
    hd.querySelector('.bell').onclick = function () { buzz(); openNotifs(); };
    refreshBadges();
  }

  /* ---------- Journée ---------- */
  var TYPES = { 'Entretien': { c: 'ent', d: 60 }, 'Réparation': { c: 'rep', d: 90 }, 'Installation': { c: 'ins', d: 240 }, 'Inspection': { c: 'isp', d: 45 } };
  function tinfo(t) { return TYPES[t] || { c: 'ent', d: 60 }; }
  function toMin(h) { var p = (h || '0:0').split(':'); return +p[0] * 60 + +p[1]; }
  function minTo(m) { m = Math.round(m); return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''); }
  function durTxt(m) { return m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : '') : m + ' min'; }
  function inTxt(mins) { if (mins <= 0) return 'maintenant'; if (mins < 60) return 'dans ' + mins + ' min'; var h = Math.floor(mins / 60), m = mins % 60; return 'dans ' + h + ' h' + (m ? ' ' + String(m).padStart(2, '0') : ''); }
  function nowMin() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function stLbl(s) { return { todo: 'Prévu', route: 'En route', site: 'Sur place', done: 'Terminé' }[s] || ''; }
  // Météo du secteur (Open-Meteo, sans clé), gardée 30 min : utile à un technicien en climatisation et chauffage.
  var METEO = ls('meteo');
  function meteo(cb) {
    if (METEO && Date.now() - METEO.t < 1800000) return cb(METEO);
    fetch('https://api.open-meteo.com/v1/forecast?latitude=45.58&longitude=-73.60&current=temperature_2m,weather_code&daily=temperature_2m_min,temperature_2m_max&forecast_days=1&timezone=America%2FToronto')
      .then(function (r) { return r.json(); }).then(function (j) { if (!j.current) return; METEO = { t: Date.now(), temp: Math.round(j.current.temperature_2m), code: j.current.weather_code, min: Math.round(j.daily.temperature_2m_min[0]), max: Math.round(j.daily.temperature_2m_max[0]) }; ls('meteo', METEO); cb(METEO); }).catch(function () {});
  }
  function meteoMot(c) { return c === 0 ? 'Ciel dégagé' : c <= 3 ? 'Nuageux' : c <= 48 ? 'Brouillard' : c <= 67 ? 'Pluie' : c <= 77 ? 'Neige' : c <= 82 ? 'Averses' : c <= 86 ? 'Averses de neige' : 'Orages'; }
  function meteoHtml(m) { return '<span class="wx">' + ico(m.code >= 71 && m.code <= 86 ? 'snow' : 'gauge') + '<b>' + m.temp + ' °C</b>' + meteoMot(m.code) + ' · min ' + m.min + ' °</span>'; }

  function homeHeader() {
    var d = new Date().toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' });
    hd.className = 'ap-hd hd-home safe-top';
    hd.innerHTML = '<div class="row"><img class="hl" src="/assets/img/logo/icon-192.png" alt=""><div style="flex:1;min-width:0"><div class="hdate">' + d.charAt(0).toUpperCase() + d.slice(1) + '</div></div>' +
      '<button class="bell" type="button" aria-label="Notifications">' + ico('bell') + '<b hidden></b></button>' +
      '<button class="av" type="button" data-prof aria-label="Profil">' + esc((tech().prenom || ' ')[0]) + '</button></div>';
    hd.querySelector('[data-prof]').onclick = function () { buzz(); openProfile(); };
    hd.querySelector('.bell').onclick = function () { buzz(); openNotifs(); };
  }
  function vToday() {
    homeHeader();
    var J = todayJobs(), done = J.filter(function (j) { return j.statut === 'done'; }).length;
    var next = J.find(function (j) { return j.statut !== 'done'; });
    var mins = D.reports.filter(function (r) { return r.date === today(); }).reduce(function (a, r) { return a + r.dur; }, 0);
    var ck = D.clock || {}, nm = nowMin();
    var pct = J.length ? done / J.length : 0, C = 2 * Math.PI * 30;
    var hr = new Date().getHours(), salut = hr < 12 ? 'Bonjour' : hr < 18 ? 'Bon après-midi' : 'Bonsoir';
    var lowN = lowStock().length, unread = unreadMsgs();
    // héros : salutation, météo, carte de la journée
    var nextLine = next ? (next.statut === 'site' ? 'Intervention en cours chez <b>' + esc(next.site) + '</b>' : next.statut === 'route' ? 'En route vers <b>' + esc(next.site) + '</b>' : 'Prochaine visite <b>' + inTxt(toMin(next.heure) - nm) + '</b> · ' + heure(next.heure)) : (J.length ? '<b>Journée terminée.</b> Bravo !' : 'Aucune visite prévue aujourd’hui');
    var endJob = J[J.length - 1], endMin = endJob ? toMin(endJob.heure) + tinfo(endJob.type).d : 0;
    var html = '<section class="hero"><h1>' + salut + ' ' + esc(tech().prenom) + '</h1><div class="hero-l"><span class="sy' + (offline() ? ' off' : '') + '"><i></i>' + (offline() ? 'Hors ligne · ' + QUEUE.length + ' en attente' : 'Synchronisé') + '</span><span id="wx"></span></div></section>' +
      '<section class="day">' +
        '<div class="ring"><svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="30" class="tr"/><circle cx="36" cy="36" r="30" class="pr" stroke-dasharray="' + C + '" stroke-dashoffset="' + C * (1 - pct) + '"/></svg><b>' + done + '<small>/' + J.length + '</small></b></div>' +
        '<div class="day-t"><p>' + nextLine + '</p><div class="day-k"><span>' + ico('wrench') + J.length + ' visite' + (J.length > 1 ? 's' : '') + '</span><span>' + ico('clock') + (mins ? hFr(mins) : '0 h') + ' sur place</span>' + (endJob ? '<span>' + ico('home') + 'Fin vers ' + minTo(endMin) + '</span>' : '') + '</div></div>' +
        (!ck.in_t ? '<button class="day-ck" type="button" data-clockin>' + ico('clock') + '<span>Commencer ma journée</span><small>Pointer mon arrivée</small></button>'
          : '<div class="day-ck on">' + ico('check') + '<span>Pointé à ' + hhmm(new Date(+ck.in_t)) + '</span><small>' + hFr(((ck.out_t || Date.now()) - ck.in_t) / 60000) + ' au travail' + (tech().camion ? ' · ' + esc(tech().camion) : '') + '</small></div>') +
      '</section>';
    // rappels à faire une fois (installation, notifications)
    var once = '';
    if (L.push !== 1 && pushState() !== 'non' && pushState() !== 'denied') once += '<button class="once" type="button" data-push><span class="oi">' + ico('bell') + '</span><span><b>Activer les notifications</b>Pour recevoir le bureau même application fermée</span>' + ico('chev') + '</button>';
    if (!isStandalone && !L.noInstall) once += '<button class="once" type="button" data-install><span class="oi"><img src="/assets/img/logo/icon-192.png" alt=""></span><span><b>Installer l’application</b>Icône sur l’écran d’accueil, plein écran</span>' + ico('chev') + '</button>';
    if (once) html += '<div class="onces">' + once + '</div>';
    // prochain rendez-vous
    if (next) {
      var u = jobUnit(next), st = next.statut, ti = tinfo(next.type), dmin = toMin(next.heure) - nm;
      var btn = { todo: ico('nav') + 'Je suis en route', route: ico('check') + 'Je suis arrivé · commencer', site: ico('wrench') + 'Reprendre l’intervention' }[st] || ico('nav') + 'Je suis en route';
      html += '<div class="sec-t">' + (st === 'todo' ? 'Prochain rendez-vous' : 'En cours') + '<small>' + heure(next.heure) + ' · ≈ ' + durTxt(ti.d) + '</small></div>' +
        '<article class="nx2 ' + ti.c + '"><div class="ph" style="background-image:url(' + u.photo + ')"><span class="ty">' + esc(next.type) + '</span><span class="cd' + (st !== 'todo' ? ' live' : dmin < 30 ? ' soon' : '') + '">' + (st === 'route' ? '<i></i>En route' : st === 'site' ? '<i></i>Sur place' : inTxt(dmin)) + '</span>' +
          '<div class="ph-t"><h2>' + esc(u.site) + '</h2><p>' + ico('pin') + esc(u.rue) + ', ' + esc(u.quartier) + '</p></div></div>' +
        '<div class="in"><div class="eq"><span class="eqi">' + ico('snow') + '</span><span><b>' + esc(u.type) + (u.marque ? ' · ' + esc(u.marque) : '') + '</b><small>' + esc(next.unit || 'Nouvelle étiquette à activer') + '</small></span>' + (u.statusLabel ? '<span class="pill pill--' + (u.status || 'ok') + '">' + esc(u.statusLabel) + '</span>' : '<span class="pill pill--soon">À activer</span>') + '</div>' +
          (next.acces ? '<div class="acc">' + ico('key') + '<span><b>Consignes d’accès</b>' + esc(next.acces) + '</span></div>' : '') +
          (next.note ? '<div class="nt2">' + ico('inbox') + '<span><b>Note du bureau</b>' + esc(next.note) + '</span></div>' : '') +
          '<div class="acts4"><a href="' + maps(u) + '" target="_blank" rel="noopener"><i>' + ico('nav') + '</i>Itinéraire</a>' + (next.tel ? '<a href="tel:' + next.tel.replace(/[^\d+]/g, '') + '"><i>' + ico('phone') + '</i>Appeler</a>' : '<a href="tel:+14389388530"><i>' + ico('phone') + '</i>Bureau</a>') +
          '<button type="button" data-go="msgs"><i>' + ico('inbox') + '</i>Message</button><button type="button" data-unit="' + esc(next.unit) + '"><i>' + ico('tag') + '</i>Fiche</button></div>' +
          '<button class="btn go" type="button" data-step="' + next.id + '">' + btn + '</button>' + (st === 'route' ? '<p class="eta">' + ico('check') + 'Le client a été prévenu que vous êtes en route.</p>' : '') + '</div></article>';
    } else if (J.length) {
      html += '<div class="fin"><div class="big">' + ico('check') + '</div><h3>Journée terminée</h3><p>' + done + ' visite' + (done > 1 ? 's' : '') + ', tous les rapports sont au bureau.</p>' + (ck.in_t && !ck.out_t ? '<button class="btn btn--navy" type="button" data-open-time>' + ico('logout') + 'Terminer ma journée</button>' : '') + '</div>';
    } else html += '<div class="fin"><div class="big">' + ico('cal') + '</div><h3>Rien de prévu aujourd’hui</h3><p>Le bureau vous préviendra s’il ajoute un rendez-vous.</p></div>';
    // actions rapides
    html += '<div class="qa"><button type="button" data-qa="scan"><i class="o">' + ico('scan') + '</i>Scanner</button><button type="button" data-qa="msgs"><i>' + ico('inbox') + (unread ? '<b>' + unread + '</b>' : '') + '</i>Bureau</button><button type="button" data-qa="quote"><i>' + ico('tag') + '</i>Soumission</button><button type="button" data-qa="stock"><i>' + ico('box') + (lowN ? '<b>!</b>' : '') + '</i>Camion</button></div>';
    // la journée en frise
    if (J.length) {
      html += '<div class="sec-t">Ma journée<small>' + done + ' sur ' + J.length + ' terminée' + (done > 1 ? 's' : '') + '</small></div><ol class="fr">';
      J.forEach(function (j, i) {
        var u2 = jobUnit(j), t2 = tinfo(j.type), cur = next && j.id === next.id;
        if (i > 0) { var p = J[i - 1], gap = toMin(j.heure) - (toMin(p.heure) + tinfo(p.type).d); if (gap >= 45) html += '<li class="gap"><span>' + (toMin(p.heure) + tinfo(p.type).d <= 12 * 60 + 30 && toMin(j.heure) >= 12 * 60 ? 'Dîner · ' : 'Temps libre · ') + durTxt(gap) + '</span></li>'; }
        html += '<li class="' + j.statut + (cur ? ' cur' : '') + '" data-unit="' + esc(j.unit) + '"><span class="dot">' + (j.statut === 'done' ? ico('check') : '') + '</span><span class="h">' + heure(j.heure) + '<small>≈ ' + durTxt(t2.d) + '</small></span><span class="c"><b>' + esc(u2.site) + '</b><span><em class="tg ' + t2.c + '">' + esc(j.type) + '</em>' + esc(u2.quartier) + '</span></span><span class="st ' + j.statut + '">' + stLbl(j.statut) + '</span></li>';
      });
      html += '</ol>';
    }
    // demain
    var tomD = new Date(today() + 'T12:00:00'); tomD.setDate(tomD.getDate() + 1); var tomI = tomD.toISOString().slice(0, 10);
    var tom = D.jobs.filter(function (j) { return j.date === tomI; });
    html += '<button class="tmw" type="button" data-agenda><span class="tmw-d"><small>' + tomD.toLocaleDateString('fr-CA', { weekday: 'short' }).replace('.', '') + '</small><b>' + tomD.getDate() + '</b></span><span class="tmw-t"><b>Demain · ' + (tom.length ? tom.length + ' visite' + (tom.length > 1 ? 's' : '') : 'journée libre') + '</b>' + (tom.length ? 'Premier départ ' + heure(tom[0].heure) + ' · ' + esc(tom[0].site) : 'Aucun rendez-vous pour le moment') + '</span>' + ico('chev') + '</button>';
    main.innerHTML = '<div class="ap-view home">' + html + '</div>';
    meteo(function (m) { var w = main.querySelector('#wx'); if (w) w.innerHTML = meteoHtml(m); });
    bindCommon();
    main.querySelectorAll('[data-push]').forEach(function (b) { b.onclick = enablePush; });
    var ci = main.querySelector('[data-clockin]'); if (ci) ci.onclick = function () { buzz(); D.clock = { in_t: Date.now() }; send('pointage', { action: 'in' }); vToday(); toast('Journée commencée à ' + hhmm()); };
    var ag = main.querySelector('[data-agenda]'); if (ag) ag.onclick = function () { agDay = 1; agMode = 'jour'; go('agenda'); };
    var ot = main.querySelector('[data-open-time]'); if (ot) ot.onclick = openTime;
    main.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { buzz(); go(b.dataset.go); }; });
    main.querySelectorAll('[data-qa]').forEach(function (b) { b.onclick = function () {
      buzz(); var k = b.dataset.qa;
      if (k === 'scan') openCam(); else if (k === 'msgs') go('msgs'); else if (k === 'stock') openStock();
      else { var n2 = todayJobs().find(function (j) { return j.statut !== 'done' && !j.blank; }); var uu = n2 ? unitById(n2.unit) : D.units[0]; if (uu) newQuote(uu); }
    }; });
    var sb = main.querySelector('[data-step]');
    if (sb) sb.onclick = function () {
      buzz(); var j = D.jobs.find(function (x) { return x.id === +sb.dataset.step; });
      if (!D.clock || !D.clock.in_t) D.clock = { in_t: Date.now() };
      if (j.statut === 'todo') {
        j.statut = 'route'; vToday();
        send('job_statut', { job_id: j.id, statut: 'route' }).then(function (r) {
          var t = r && r.texto;
          toast(r && r.queued ? 'Hors réseau : le client sera prévenu au retour du signal' : t === 'envoyé' ? 'Texto envoyé au client : vous êtes en route' : t === 'simulé' ? 'Démonstration : le texto « en route » serait envoyé au client' : t === 'sans numéro' ? 'Pas de numéro dans la fiche : appelez le client' : t === 'en attente' ? 'Textos pas encore activés par le bureau' : 'Le texto au client n’a pas pu partir');
        });
      }
      else { if (j.statut !== 'site') { j.statut = 'site'; send('job_statut', { job_id: j.id, statut: 'site' }); } startWork({ job: j, unit: j.unit, type: j.type, blank: j.blank }); }
    };
  }
  function installBanner() {
    if (isStandalone || L.noInstall) return '';
    return '<div class="install"><img src="/assets/img/logo/icon-192.png" alt=""><div><b>Installer ABE Technicien</b>Icône sur l’écran d’accueil, plein écran, marche sans réseau.</div><button type="button" data-install>Installer</button></div>';
  }
  function bindCommon(root) {
    root = root || main;
    root.querySelectorAll('[data-unit]').forEach(function (b) { b.onclick = function () { buzz(); openUnit(b.dataset.unit); }; });
    var ib = root.querySelector('[data-install]'); if (ib) ib.onclick = install;
  }
  function install() {
    if (deferredInstall) { deferredInstall.prompt(); deferredInstall.userChoice.then(function () { deferredInstall = null; }); return; }
    if (/iphone|ipad/i.test(navigator.userAgent)) toast('Touchez Partager, puis « Sur l’écran d’accueil »');
    else toast('Menu du navigateur › « Installer l’application »');
  }

  /* ---------- Agenda : jour, semaine, 2 semaines, mois (simple à lire) ---------- */
  var agDay = 0, agMode = 'jour', agOff = 0, agSel = null, agCache = {};
  function dIso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dAdd(isoS, n) { var d = new Date(isoS + 'T12:00:00'); d.setDate(d.getDate() + n); return dIso(d); }
  function dLong(isoS, opt) { var d = new Date(isoS + 'T12:00:00'); var t = d.toLocaleDateString('fr-CA', opt || { weekday: 'long', day: 'numeric', month: 'long' }); return t.charAt(0).toUpperCase() + t.slice(1); }
  function rangeJobs(from, to, cb) {
    var max = dAdd(today(), 6);
    if (from >= today() && to <= max) return cb(D.jobs.filter(function (j) { return j.date >= from && j.date <= to; }), true);
    var k = from + '|' + to;
    if (agCache[k]) return cb(agCache[k], true);
    if (offline()) return cb(D.jobs.filter(function (j) { return j.date >= from && j.date <= to; }), false);
    cb(null);
    api('mes_rdv', null, { q: '&from=' + from + '&to=' + to }).then(function (j) { if (j.ok) { agCache[k] = j.jobs; if (current === 'agenda' && !sheets.length) vAgenda(); } });
  }
  function agRow(j) {
    var u = jobUnit(j), ti = tinfo(j.type);
    return '<button type="button" class="ag-i ' + ti.c + ' ' + j.statut + '" data-unit="' + esc(j.unit) + '"><span class="t">' + heure(j.heure) + '</span><span class="c"><b>' + esc(u.site) + '</b><small><em class="tg ' + ti.c + '">' + esc(j.type) + '</em>' + esc(u.quartier) + '</small></span>' + (j.statut === 'todo' ? ico('chev') : '<span class="st ' + j.statut + '">' + stLbl(j.statut) + '</span>') + '</button>';
  }
  function vAgenda() {
    var seg = '<div class="seg4">' + [['jour', 'Jour'], ['semaine', 'Semaine'], ['2sem', '2 semaines'], ['mois', 'Mois']].map(function (m) { return '<button type="button" data-m="' + m[0] + '" class="' + (agMode === m[0] ? 'on' : '') + '">' + m[1] + '</button>'; }).join('') + '</div>';
    var html = seg, from, to;
    if (agMode === 'jour') {
      header('Agenda', 'Mes 7 prochains jours', { noSync: true });
      var days = []; for (var k = 0; k < 7; k++) days.push(dAdd(today(), k));
      var jobsOf = function (d) { return D.jobs.filter(function (j) { return j.date === d; }); };
      var d0 = days[agDay], L2 = jobsOf(d0), last = L2[L2.length - 1];
      var lbl = agDay === 0 ? 'Aujourd’hui' : agDay === 1 ? 'Demain' : dLong(d0);
      html += '<div class="wk3">' + days.map(function (d, k) { var dt = new Date(d + 'T12:00:00'), n = jobsOf(d).length; return '<button type="button" data-d="' + k + '" class="' + (k === agDay ? 'on' : '') + (k === 0 ? ' td' : '') + '"><small>' + (k === 0 ? 'Auj.' : dt.toLocaleDateString('fr-CA', { weekday: 'short' }).replace('.', '')) + '</small><b>' + dt.getDate() + '</b><em>' + (n || '') + '</em></button>'; }).join('') + '</div>' +
        '<div class="ag-h"><h2>' + lbl + '</h2><span>' + (L2.length ? L2.length + ' visite' + (L2.length > 1 ? 's' : '') + ' · ' + heure(L2[0].heure) + ' à ' + minTo(toMin(last.heure) + tinfo(last.type).d) : 'Journée libre') + '</span></div>' +
        (L2.length ? '<div class="ag-l">' + L2.map(agRow).join('') + '</div>' : '<div class="vide">' + ico('cal') + '<b>Rien de prévu</b><span>Le bureau vous préviendra s’il ajoute un rendez-vous.</span></div>');
    } else if (agMode === 'semaine' || agMode === '2sem') {
      var n = agMode === 'semaine' ? 7 : 14;
      // la période commence le lundi de la semaine en cours
      var t0 = new Date(today() + 'T12:00:00'), mon = dAdd(today(), -((t0.getDay() + 6) % 7));
      from = dAdd(mon, agOff * n); to = dAdd(from, n - 1);
      header('Agenda', agMode === 'semaine' ? 'Vue de la semaine' : 'Vue sur 2 semaines', { noSync: true });
      html += '<div class="agnav"><button type="button" data-nav="-1" aria-label="Période précédente">' + ico('back') + '</button><b>' + dLong(from, { day: 'numeric', month: 'short' }) + ' – ' + dLong(to, { day: 'numeric', month: 'short', year: 'numeric' }) + '</b><button type="button" data-nav="1" aria-label="Période suivante" class="nx">' + ico('back') + '</button></div>';
      rangeJobs(from, to, function (J) {
        if (!J) { html += '<p class="empty">Chargement…</p>'; return; }
        html += '<div class="ag-h"><h2>' + J.length + ' visite' + (J.length > 1 ? 's' : '') + '</h2>' + (agOff ? '<button type="button" class="lnk" data-today>Revenir à aujourd’hui</button>' : '<span>' + (agMode === 'semaine' ? 'cette semaine' : 'ces 2 semaines') + '</span>') + '</div>';
        for (var i = 0; i < n; i++) {
          var d = dAdd(from, i), Ld = J.filter(function (j) { return j.date === d; });
          var past = d < today(), isT = d === today();
          html += '<section class="agd' + (Ld.length ? '' : ' libre') + (isT ? ' td' : '') + (past ? ' past' : '') + '"><div class="agd-h"><b>' + dLong(d, { weekday: 'long', day: 'numeric', month: 'short' }) + '</b><span>' + (isT ? '<em>Aujourd’hui</em>' : '') + (Ld.length ? Ld.length + ' visite' + (Ld.length > 1 ? 's' : '') : 'Libre') + '</span></div>' + (Ld.length ? '<div class="ag-l">' + Ld.map(agRow).join('') + '</div>' : '') + '</section>';
        }
      });
    } else {
      var base = new Date(today() + 'T12:00:00'); base.setDate(1); base.setMonth(base.getMonth() + agOff);
      from = dIso(base); var endM = new Date(base); endM.setMonth(endM.getMonth() + 1); endM.setDate(0); to = dIso(endM);
      if (!agSel || agSel < from || agSel > to) agSel = (today() >= from && today() <= to) ? today() : from;
      var mt = base.toLocaleDateString('fr-CA', { month: 'long', year: 'numeric' });
      header('Agenda', 'Vue du mois', { noSync: true });
      html += '<div class="agnav"><button type="button" data-nav="-1" aria-label="Mois précédent">' + ico('back') + '</button><b>' + mt.charAt(0).toUpperCase() + mt.slice(1) + '</b><button type="button" data-nav="1" aria-label="Mois suivant" class="nx">' + ico('back') + '</button></div>';
      rangeJobs(from, to, function (J) {
        if (!J) { html += '<p class="empty">Chargement…</p>'; return; }
        var lead = (base.getDay() + 6) % 7, cells = '';
        for (var e = 0; e < lead; e++) cells += '<span class="mc-x"></span>';
        for (var dd = 1; dd <= endM.getDate(); dd++) {
          var di = from.slice(0, 8) + String(dd).padStart(2, '0'), c = J.filter(function (j) { return j.date === di; }).length;
          cells += '<button type="button" data-sel="' + di + '" class="mc' + (di === today() ? ' td' : '') + (di === agSel ? ' on' : '') + (di < today() ? ' past' : '') + '"><b>' + dd + '</b>' + (c ? '<em>' + c + '</em>' : '<i></i>') + '</button>';
        }
        var Ls = J.filter(function (j) { return j.date === agSel; });
        html += '<div class="mcal"><div class="mc-w">' + ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="mc-g">' + cells + '</div></div>' +
          '<div class="ag-h"><h2>' + (agSel === today() ? 'Aujourd’hui' : dLong(agSel)) + '</h2><span>' + (Ls.length ? Ls.length + ' visite' + (Ls.length > 1 ? 's' : '') : 'Libre') + '</span></div>' +
          (Ls.length ? '<div class="ag-l">' + Ls.map(agRow).join('') + '</div>' : '<div class="vide sm">' + ico('cal') + '<span>Aucune visite ce jour-là.</span></div>') +
          '<p class="mc-t">' + J.length + ' visite' + (J.length > 1 ? 's' : '') + ' ce mois-ci</p>';
      });
    }
    main.innerHTML = '<div class="ap-view">' + html + '</div>';
    main.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { buzz(); agMode = b.dataset.m; agOff = 0; main.scrollTop = 0; vAgenda(); }; });
    main.querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { buzz(); agDay = +b.dataset.d; vAgenda(); }; });
    main.querySelectorAll('[data-nav]').forEach(function (b) { b.onclick = function () { buzz(); agOff += +b.dataset.nav; main.scrollTop = 0; vAgenda(); }; });
    main.querySelectorAll('[data-sel]').forEach(function (b) { b.onclick = function () { buzz(); agSel = b.dataset.sel; vAgenda(); }; });
    var tb = main.querySelector('[data-today]'); if (tb) tb.onclick = function () { agOff = 0; vAgenda(); };
    bindCommon();
  }

  /* ---------- Messages (instantané) ---------- */
  var chat = null;
  function vMsgs() {
    header('Messages', 'Bureau ABE · en direct', { noSync: true });
    main.classList.add('chatmode'); tabTyping(false);
    main.innerHTML = '<div class="ch-host"></div>';
    if (chat) chat.destroy();
    chat = ABEChat.create({ el: main.firstChild, side: 'tech', api: function (a, b, q) { return api(a, b, { q: q || '' }); }, toast: toast, otherName: 'Le bureau', placeholder: 'Écrire au bureau…',
      emptyTitle: 'Écrivez au bureau', emptyText: 'André reçoit votre message tout de suite. Photos, documents et messages vocaux sont acceptés.',
      quick: ['Je suis en route', 'J’ai 15 min de retard', 'Besoin d’une pièce', 'Client absent', 'Terminé chez le client'],
      onRead: function () { D.msgs.forEach(function (m) { m.read_tech = 1; }); if (D.notifs.some(function (n) { return n.go === 'msgs' && !+n.lu; })) api('lu', { type: 'notifs', go: 'msgs' }); D.notifs.forEach(function (n) { if (n.go === 'msgs') n.lu = 1; }); refreshBadges(); },
      onIncoming: function () { if (navigator.vibrate) navigator.vibrate(25); },
      onTyping: function (on) { var s = hd.querySelector('.sub'); if (s) { s.classList.toggle('typ', on); s.innerHTML = on ? '<span class="dots3"><i></i><i></i><i></i></span>Le bureau est en train d’écrire…' : 'Bureau ABE · en direct'; } },
      onRev: function (r) { if (D && r !== D.rev) { D.rev = r; refresh(true); } } });
    refreshBadges();
  }

  /* ---------- Plus ---------- */
  function vPlus() {
    header('Plus', esc(nomCourt()) + (tech().camion ? ' · ' + esc(tech().camion) : ''), { noSync: true });
    var low = lowStock().length, qn = D.quotes.length, ck = D.clock;
    var tiles = [['reports', 'doc', 'Rapports', D.reports.length + ' rapport' + (D.reports.length > 1 ? 's' : '') + ' récents'], ['quotes', 'tag', 'Soumissions', qn ? qn + ' envoyée' + (qn > 1 ? 's' : '') : 'Faire un prix sur place'],
      ['units', 'list', 'Appareils', D.units.length + ' carnets actifs'], ['stock', 'box', 'Inventaire du camion', low ? low + ' pièce' + (low > 1 ? 's' : '') + ' en stock bas' : 'Tout est en stock', low],
      ['invoices', 'check', 'Factures', (D.invoices || []).length ? (D.invoices || []).filter(function (f) { return f.statut !== 'payée'; }).length + ' à encaisser' : 'Facturer sur place'], ['time', 'clock', 'Feuille de temps', ck && ck.in_t ? 'Pointé à ' + hhmm(new Date(+ck.in_t)) : 'Pas encore pointé']];
    tiles.splice(2, 0, tiles.splice(tiles.findIndex(function (t) { return t[0] === 'invoices'; }), 1)[0]);
    main.innerHTML = '<div class="ap-view"><div class="tiles">' + tiles.map(function (t) { return '<button type="button" class="tile' + (t[4] ? ' warn' : '') + '" data-open="' + t[0] + '">' + ico(t[1]) + '<b>' + t[2] + '</b><span>' + t[3] + '</span></button>'; }).join('') + '</div>' +
      '<div class="menu" style="margin-top:14px"><button type="button" data-open="profile">' + ico('user') + 'Profil et réglages<span class="r">' + ico('chev') + '</span></button><button type="button" data-open="help">' + ico('alert') + 'Aide<span class="r">' + ico('chev') + '</span></button><a href="tel:+1' + String((D.entreprise || {}).tel || '438 938-8530').replace(/\D/g, '').slice(-10) + '">' + ico('phone') + 'Appeler le bureau<span class="r">' + esc((D.entreprise || {}).tel || '438 938-8530') + '</span></a></div></div>';
    main.querySelectorAll('[data-open]').forEach(function (b) { b.onclick = function () { buzz(); ({ reports: openReports, invoices: openInvoices, quotes: openQuotes, units: openUnits, stock: openStock, time: openTime, help: openHelp, profile: openProfile })[b.dataset.open](); }; });
  }

  /* ---------- écrans poussés ---------- */
  function sheet(o) {
    var el = document.createElement('section'); el.className = 'scr';
    el.innerHTML = '<header class="ap-hd safe-top"><div class="row"><button class="back" type="button" aria-label="Retour">' + ico(o.close ? 'x' : 'back') + '</button><div style="flex:1;min-width:0"><h1>' + o.title + '</h1>' + (o.sub ? '<div class="sub">' + o.sub + '</div>' : '') + '</div>' + (o.right || '') + '</div>' + (o.extra || '') + '</header>' +
      '<div class="ap-main">' + o.body + '</div>' + (o.foot ? '<div class="scr-ft">' + o.foot + '</div>' : '');
    ap.appendChild(el); sheets.push(el);
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('on'); }); });
    el.querySelector('.back').onclick = function () { buzz(); if (o.onBack && o.onBack() === false) return; closeSheet(el); };
    return el;
  }
  function closeSheet(el) {
    el = el || sheets[sheets.length - 1]; if (!el) return;
    sheets.splice(sheets.indexOf(el), 1); el.classList.remove('on');
    setTimeout(function () { el.remove(); }, 340);
    if (!sheets.length) go(current, true);
  }
  function closeAll() { sheets.slice().forEach(function (s) { s.remove(); }); sheets = []; if (D) go(current, true); }

  function openNotifs() {
    var N = D.notifs;
    var el = sheet({ title: 'Notifications', sub: unreadNotifs() + ' nouvelle' + (unreadNotifs() > 1 ? 's' : ''),
      body: (L.push !== 1 && pushState() !== 'non' ? '<div class="install"><span class="ic">' + ico('bell') + '</span><div><b>Recevoir sur le téléphone</b>Même quand l’application est fermée.</div><button type="button" id="ep">Activer</button></div>' : '') +
        (N.length ? N.map(function (n, k) { return '<button type="button" class="ntf' + (!+n.lu ? ' new' : '') + '" data-k="' + k + '">' + ico(n.ico || 'bell') + '<span><b>' + esc(n.title) + '</b>' + esc(n.text) + '<time>' + ago(+n.t) + '</time></span></button>'; }).join('') : '<p class="empty">Vous êtes à jour.</p>'),
      foot: '<button class="btn btn--line btn--block" type="button" id="rall">Tout marquer comme lu</button>' });
    var ep = el.querySelector('#ep'); if (ep) ep.onclick = enablePush;
    el.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { var n = N[+b.dataset.k]; n.lu = 1; send('lu', { type: 'notifs', id: n.id }); closeAll(); if (n.go === 'stock') openStock(); else go(['today', 'agenda', 'msgs', 'plus'].indexOf(n.go) > -1 ? n.go : 'today'); }; });
    el.querySelector('#rall').onclick = function () { N.forEach(function (n) { n.lu = 1; }); send('lu', { type: 'notifs' }); closeSheet(el); };
  }

  function openUnits() {
    var q = '', f = '';
    var el = sheet({ title: 'Appareils', sub: D.units.length + ' carnets actifs', body: '<label class="searchbar">' + ico('search') + '<input id="uq" placeholder="Client, quartier, numéro…"></label><div class="filters">' + [['', 'Tous'], ['late', 'En retard'], ['soon', 'À prévoir'], ['ok', 'À jour']].map(function (x) { return '<button type="button" data-f="' + x[0] + '" class="' + (x[0] === '' ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div><div id="ul"></div>' });
    function list() {
      var Ls = D.units.filter(function (u) { return (!f || u.status === f) && (!q || (u.id + u.site + u.quartier + u.type + u.marque).toLowerCase().indexOf(q.toLowerCase()) > -1); }).sort(function (a, b) { return a.dueIn - b.dueIn; });
      el.querySelector('#ul').innerHTML = Ls.map(function (u) { return '<button class="list-i" type="button" data-unit="' + u.id + '"><img src="' + u.photo + '" alt="" loading="lazy"><span><span class="uid">' + u.id + '</span><strong>' + esc(u.site) + '</strong><span>' + esc(u.type) + ' · ' + esc(u.quartier) + '</span></span><span class="pill pill--' + u.status + '">' + fmt(u.next, false) + '</span></button>'; }).join('') || '<p class="empty">Aucun appareil trouvé.</p>';
      bindCommon(el);
    }
    list();
    el.querySelector('#uq').oninput = function (e) { q = e.target.value; list(); };
    el.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { f = b.dataset.f; el.querySelectorAll('[data-f]').forEach(function (x) { x.classList.toggle('on', x === b); }); list(); }; });
  }

  function openReports() {
    var R = D.reports;
    var el = sheet({ title: 'Rapports', sub: R.length + ' rapport' + (R.length > 1 ? 's' : '') + ' · 60 derniers jours',
      body: R.length ? R.map(function (r, i) { return '<button class="list-i" type="button" data-rep="' + i + '">' + (r.apres[0] || r.avant[0] ? '<img src="' + (r.apres[0] || r.avant[0]) + '" alt="" loading="lazy">' : '<span class="qi">' + ico('doc') + '</span>') + '<span><strong>' + esc(r.site) + '</strong><span><em class="tg ' + tinfo(r.type).c + '">' + esc(r.type) + '</em>' + fmt(r.date) + '</span></span>' + (r.synced ? ico('chev') : '<span class="st route">En attente</span>') + '</button>'; }).join('') : '<div class="vide">' + ico('doc') + '<b>Aucun rapport</b><span>Vos interventions terminées apparaissent ici.</span></div>' });
    el.querySelectorAll('[data-rep]').forEach(function (b) { b.onclick = function () { openReport(R[+b.dataset.rep]); }; });
  }

  function openStock() {
    var el = sheet({ title: 'Inventaire du camion', sub: esc(tech().camion || ''),
      body: (lowStock().length ? '<div class="alert">' + ico('alert') + '<span><b>' + lowStock().length + ' pièce' + (lowStock().length > 1 ? 's' : '') + ' en stock bas</b>Demandez le réapprovisionnement avant demain matin.</span></div>' : '') +
        '<div class="parts">' + D.stock.map(function (p) { var low = +p.qty < +p.minimum; return '<div class="pt' + (low ? ' low' : '') + '"><strong>' + esc(p.nom) + '<small>' + (low ? 'Stock bas · minimum ' + p.minimum + ' ' + (p.unite || '') : 'Minimum ' + p.minimum + ' ' + (p.unite || '')) + '</small></strong><div class="qty"><button type="button" data-p="' + p.id + '" data-d="-1" aria-label="Moins">−</button><b>' + (+p.qty) + '</b><button type="button" data-p="' + p.id + '" data-d="1" aria-label="Plus">+</button></div></div>'; }).join('') + '</div>' +
        '<p class="wz-s" style="margin-top:6px">Les pièces notées pendant une intervention sont retirées du stock automatiquement.</p>',
      foot: '<button class="btn btn--block" type="button" id="reap">' + ico('send') + 'Demander le réapprovisionnement</button>' });
    el.querySelectorAll('[data-p]').forEach(function (b) { b.onclick = function () { buzz(); var p = D.stock.find(function (x) { return x.id === +b.dataset.p; }); p.qty = Math.max(0, +p.qty + +b.dataset.d); send('stock_set', { part_id: p.id, qty: p.qty }); var row = b.closest('.pt'); row.querySelector('b').textContent = p.qty; row.classList.toggle('low', +p.qty < +p.minimum); refreshBadges(); }; });
    el.querySelector('#reap').onclick = function () {
      if (!lowStock().length) return toast('Rien à commander : tout est en stock');
      send('reappro', {}).then(function (r) { toast(r.ok ? 'Demande envoyée au bureau' : r.message); refresh(true); });
    };
  }

  function openTime() {
    var ck = D.clock || {}, mins = ck.in_t ? ((ck.out_t || Date.now()) - ck.in_t) / 60000 : 0;
    var days = D.week.map(function (w) { return w[0] === today() ? [w[0], mins] : w; });
    var tot = days.reduce(function (a, d) { return a + d[1]; }, 0), mx = Math.max.apply(null, days.map(function (d) { return d[1]; }).concat([480]));
    var el = sheet({ title: 'Feuille de temps', sub: '5 derniers jours',
      body: '<div class="card"><div class="tt"><div><small>Aujourd’hui</small><b>' + (ck.in_t ? hFr(mins) : '0 h 00') + '</b><span>' + (ck.in_t ? 'Arrivée ' + hhmm(new Date(+ck.in_t)) + (ck.out_t ? ' · départ ' + hhmm(new Date(+ck.out_t)) : ' · en cours') : 'Pas encore pointé') + '</span></div><div><small>5 derniers jours</small><b>' + hFr(tot) + '</b><span>heures travaillées</span></div></div>' +
        '<div class="hbars">' + days.map(function (d) { return '<div><i style="height:' + Math.max(3, d[1] / mx * 100) + '%"' + (d[0] === today() ? ' class="cur"' : '') + '><b>' + (d[1] ? String(Math.round(d[1] / 6) / 10).replace('.', ',') : '') + '</b></i><small>' + new Date(d[0] + 'T12:00:00').toLocaleDateString('fr-CA', { weekday: 'short' }).replace('.', '') + '</small></div>'; }).join('') + '</div></div>' +
        '<div class="sec-t">Interventions d’aujourd’hui</div>' + (D.reports.filter(function (r) { return r.date === today(); }).map(function (r) { return '<div class="job"><span class="t">' + esc(r.start) + '</span><span><strong>' + esc(r.site) + '</strong><span>' + esc(r.type) + ' · ' + r.dur + ' min</span></span><span class="st done">' + esc(r.end || '') + '</span></div>'; }).join('') || '<p class="empty">Aucune intervention terminée aujourd’hui.</p>'),
      foot: ck.in_t && !ck.out_t ? '<button class="btn btn--navy btn--block" type="button" id="out">' + ico('logout') + 'Terminer ma journée</button>' : (!ck.in_t ? '<button class="btn btn--block" type="button" id="in">' + ico('clock') + 'Commencer ma journée</button>' : '') });
    var o = el.querySelector('#out'); if (o) o.onclick = function () { ck.out_t = Date.now(); D.clock = ck; send('pointage', { action: 'out' }); toast('Journée terminée : ' + hFr((ck.out_t - ck.in_t) / 60000)); closeSheet(el); setTimeout(openTime, 10); };
    var i2 = el.querySelector('#in'); if (i2) i2.onclick = function () { D.clock = { in_t: Date.now() }; send('pointage', { action: 'in' }); closeSheet(el); setTimeout(openTime, 10); };
  }

  /* Vérification du téléphone avant la mise en service : chaque fonction testée pour vrai. */
  function checkPhone() {
    var ios = /iphone|ipad/i.test(navigator.userAgent);
    var rows = [
      ['inst', 'Application installée sur l’écran d’accueil', isStandalone ? 'ok' : (ios ? 'ko' : 'warn'), isStandalone ? 'Oui' : (ios ? 'Obligatoire sur iPhone pour les notifications : Partager › Sur l’écran d’accueil' : 'Conseillé : menu du navigateur › Installer l’application')],
      ['net', 'Connexion au serveur', 'wait', 'Vérification…'],
      ['push', 'Notifications', pushState() === 'granted' ? 'wait' : pushState() === 'denied' ? 'ko' : 'warn', pushState() === 'granted' ? 'Permises · envoi d’un test…' : pushState() === 'denied' ? 'Bloquées : réglages du navigateur › Notifications › Autoriser' : pushState() === 'non' ? 'Non disponibles sur ce navigateur' : 'Pas encore activées'],
      ['cam', 'Caméra (scan et photos)', 'idle', 'Touchez pour tester'],
      ['mic', 'Micro (messages vocaux)', 'idle', 'Touchez pour tester'],
      ['bat', 'Économie de batterie', 'info', /android/i.test(navigator.userAgent) ? 'Samsung et Android : Paramètres › Applications › Chrome › Batterie › Sans restriction, sinon les notifications arrivent en retard' : 'Rien à régler']
    ];
    var col = { ok: 'var(--green)', ko: 'var(--red)', warn: 'var(--orange-600)', wait: 'var(--sub)', idle: 'var(--navy)', info: 'var(--sub)' };
    var el = sheet({ title: 'Vérifier ce téléphone', sub: 'À faire une fois, à l’installation', body: '<div class="menu" id="ck">' + rows.map(function (r) { return '<button type="button" data-k="' + r[0] + '" style="align-items:flex-start;text-align:left">' + ico(r[2] === 'ok' ? 'check' : r[2] === 'ko' ? 'x' : 'alert') + '<span style="flex:1"><b style="display:block">' + r[1] + '</b><small data-s style="color:' + col[r[2]] + ';font-size:13px;line-height:1.4;display:block">' + r[3] + '</small></span></button>'; }).join('') + '</div><p class="wz-s" style="margin-top:12px">Si une ligne reste en rouge, faites une capture de cet écran et envoyez-la au bureau dans Messages.</p>' });
    function set(k, st, txt) { var b = el.querySelector('[data-k="' + k + '"]'); if (!b) return; var sm = b.querySelector('[data-s]'); sm.textContent = txt; sm.style.color = col[st]; b.querySelector('use').setAttribute('href', '/qrcode/assets/icons.svg#i-' + (st === 'ok' ? 'check' : st === 'ko' ? 'x' : 'alert')); }
    var t0 = Date.now();
    api('ping').then(function (j) { set('net', j.ok ? 'ok' : 'ko', j.ok ? 'Oui · ' + (Date.now() - t0) + ' ms' : 'Erreur : ' + (j.message || '')); }).catch(function () { set('net', 'ko', 'Pas de réseau'); });
    if (pushState() === 'granted') { syncPush(); api('push_test', {}).then(function (r) { var ok = r.ok && r.results && r.results.some(function (x) { return x.code >= 200 && x.code < 300; }); set('push', ok ? 'ok' : 'ko', ok ? 'Test envoyé : verrouillez le téléphone, une notification doit apparaître' : pushMsg(r)); }); }
    el.querySelector('[data-k="push"]').onclick = function () { if (pushState() !== 'granted') enablePush(); };
    el.querySelector('[data-k="cam"]').onclick = function () {
      if (!navigator.mediaDevices) return set('cam', 'ko', 'Caméra non disponible');
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (st) { st.getTracks().forEach(function (t) { t.stop(); }); set('cam', 'ok', 'Fonctionne'); })
        .catch(function (e) { set('cam', 'ko', e && e.name === 'NotAllowedError' ? 'Refusée : autorisez la caméra pour ce site, et fermez les bulles d’autres applications (appel vidéo, barre flottante)' : 'Erreur : ' + (e && e.name)); });
    };
    el.querySelector('[data-k="mic"]').onclick = function () {
      if (!navigator.mediaDevices || !window.MediaRecorder) return set('mic', 'ko', 'Messages vocaux non pris en charge ici');
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) { st.getTracks().forEach(function (t) { t.stop(); }); set('mic', 'ok', 'Fonctionne'); })
        .catch(function (e) { set('mic', 'ko', e && e.name === 'NotAllowedError' ? 'Refusé : autorisez le micro pour ce site' : 'Erreur : ' + (e && e.name)); });
    };
  }

  function openHelp() {
    var steps = [['nav', 'Partir chez le client', 'Dans Journée, touchez « Je suis en route » : le client est prévenu. Itinéraire ouvre Google Maps.'],
      ['clock', 'Commencer l’intervention', 'À l’arrivée, touchez « Je suis arrivé ». Le chrono démarre et l’application vous guide étape par étape.'],
      ['camera', 'Photos', 'Touchez Photo pour prendre l’appareil avant et après. Le crayon orange permet d’entourer un problème.'],
      ['mic', 'Notes à la voix', 'Le micro dans une note écrit ce que vous dites, en français.'],
      ['check', 'Signature et rapport', 'Faites signer le client, il note le service, puis Terminer : le rapport part au bureau et le carnet du client est à jour.'],
      ['tag', 'Soumission', 'Plus › Soumissions : choisissez les travaux, les taxes se calculent, le client signe sur place.'],
      ['bell', 'Notifications', 'Activez-les une fois : messages du bureau et nouveaux rendez-vous arrivent même application fermée.'],
      ['refresh', 'Sans réseau', 'Tout continue de fonctionner. Les envois partent tout seuls au retour du réseau.']];
    sheet({ title: 'Aide', sub: 'Utiliser ABE Technicien', body: '<div class="help">' + steps.map(function (s, k) { return '<div class="hs"><span class="n">' + (k + 1) + '</span><div><b>' + ico(s[0]) + s[1] + '</b><p>' + s[2] + '</p></div></div>'; }).join('') + '</div>',
      foot: '<a class="btn btn--navy btn--block" href="tel:+14389388530">' + ico('phone') + 'Une question ? Appeler le bureau</a>' });
  }

  function openProfile() {
    var mine = D.reports, notes = mine.filter(function (r) { return r.note5; }), avg = notes.length ? notes.reduce(function (a, r) { return a + r.note5; }, 0) / notes.length : 0;
    var ps = pushState();
    var el = sheet({ title: 'Profil et réglages', sub: esc(nomCourt()),
      body: '<div class="prof"><i>' + esc((tech().prenom || ' ')[0]) + '</i><h2>' + esc(tech().prenom + ' ' + tech().nom) + '</h2><p>Technicien · ABE Climatisation' + (tech().camion ? ' · ' + esc(tech().camion) : '') + '</p></div>' +
        '<div class="stats" style="margin:14px 0 18px"><div><b>' + mine.length + '</b><span>rapports</span></div><div><b>' + (avg ? avg.toFixed(1).replace('.', ',') : '—') + '</b><span>note clients</span></div><div><b>' + mine.reduce(function (a, r) { return a + r.avant.length + r.apres.length; }, 0) + '</b><span>photos</span></div></div>' +
        '<div class="menu">' +
          '<button type="button" id="pu">' + ico('bell') + 'Notifications sur le téléphone<span class="r">' + (ps === 'granted' && L.push === 1 ? 'activées' : ps === 'denied' ? 'bloquées' : ps === 'non' ? 'non disponibles' : 'à activer') + '</span></button>' +
          '<button type="button" id="pt">' + ico('send') + 'Tester les notifications<span class="r">' + ico('chev') + '</span></button>' +
          '<button type="button" id="chk">' + ico('check') + 'Vérifier ce téléphone<span class="r">' + ico('chev') + '</span></button>' +
          '<label>' + ico('refresh') + 'Simuler une zone sans réseau<input type="checkbox" id="offt"' + (L.offline ? ' checked' : '') + '><span class="sw"></span></label>' +
          '<button type="button" data-install>' + ico('home') + 'Installer sur l’écran d’accueil<span class="r">' + (isStandalone ? 'installée' : '') + '</span></button>' +
          '<button type="button" id="tour">' + ico('alert') + 'Revoir la visite guidée</button>' +
          '<a href="/qrcode/confidentialite/" target="_blank" rel="noopener">' + ico('shield') + 'Confidentialité des données</a>' +
          '<button type="button" id="lo">' + ico('logout') + 'Se déconnecter</button>' +
        '</div><p class="empty" style="padding-top:18px">ABE Technicien · version 4<br>Conçu par TagVolt Agency</p>' });
    bindCommon(el);
    el.querySelector('#pu').onclick = function () { if (ps === 'denied') toast('Notifications bloquées : autorisez-les dans les réglages du navigateur pour abeclimatisation.com'); else enablePush(); };
    el.querySelector('#chk').onclick = checkPhone;
    el.querySelector('#pt').onclick = function () { toast('Envoi du test…'); api('push_test', {}).then(function (r) { toast(pushMsg(r)); }); };
    el.querySelector('#offt').onchange = function (e) { L.offline = e.target.checked; saveL(); refreshOff(); if (!L.offline) flush(); toast(L.offline ? 'Mode sans réseau : tout continue de fonctionner' : 'Réseau retrouvé'); };
    el.querySelector('#tour').onclick = function () { closeAll(); L.onb[tech().id] = 0; saveL(); onboarding(); };
    el.querySelector('#lo').onclick = function () { api('logout', {}).catch(function () {}); logout(); };
  }

  function unitSheet(u) {
    var ICO = { Installation: 'home', Entretien: 'wrench', 'Réparation': 'alert', Inspection: 'search' };
    var j = D.jobs.find(function (x) { return x.unit === u.id && x.statut !== 'done'; });
    var acc = (j && j.acces) || (u.client && u.client.acces) || '';
    var el = sheet({ title: esc(u.site), sub: u.id + ' · ' + esc(u.quartier),
      body: '<article class="nx2 fiche ' + (u.status === 'late' ? 'rep' : '') + '"><div class="ph" style="background-image:url(' + u.photo + ')"><span class="ty">' + esc(u.type) + '</span><span class="cd">' + u.id + '</span>' +
        '<div class="ph-t"><h2>' + esc(u.marque) + ' ' + esc(u.modele) + '</h2><p>' + esc('Série ' + (u.serie || '—')) + (u.btu ? ' · ' + (+u.btu).toLocaleString('fr-CA') + ' BTU/h' : '') + (u.refr ? ' · ' + esc(u.refr) : '') + '</p></div></div>' +
        '<div class="in"><div class="eq"><span class="eqi">' + ico('cal') + '</span><span><b>Prochain entretien</b><small style="font-family:var(--fb);letter-spacing:0;font-weight:500">' + fmt(u.next) + '</small></span><span class="pill pill--' + (u.status || 'ok') + '">' + esc(u.statusLabel) + '</span></div>' +
        (acc ? '<div class="acc">' + ico('key') + '<span><b>Consignes d’accès</b>' + esc(acc) + '</span></div>' : '') +
        '<div class="acts4" style="grid-template-columns:repeat(3,1fr)"><a href="' + maps(u) + '" target="_blank" rel="noopener"><i>' + ico('nav') + '</i>Itinéraire</a><button type="button" data-quote><i>' + ico('tag') + '</i>Soumission</button><a href="/qrcode/a/?id=' + u.id + '" target="_blank" rel="noopener"><i>' + ico('share') + '</i>Carnet</a></div></div></article>' +
        '<div class="sec-t">Garanties</div><div class="recap">' + (u.garanties || []).map(function (g) { return '<div><span>' + esc(g.nom) + '</span><b>' + (g.reste > 0 ? 'jusqu’au ' + fmt(g.fin) : 'terminée') + '</b></div>'; }).join('') + '</div>' +
        '<div class="sec-t">Historique <small>' + (u.hist ? u.hist.length + ' visites' : '') + '</small></div><div class="card">' + (u.hist ? '<ol class="tl">' + u.hist.slice().reverse().map(function (h) {
          return '<li data-t="' + esc(h.type) + '"><span class="dot">' + ico(ICO[h.type] || 'wrench') + '</span><div class="when">' + fmt(h.date) + ' · ' + esc(h.tech) + '</div><h3>' + esc(h.type) + '</h3><p>' + esc(h.note) + '</p>' + (h.photos && h.photos.length ? '<div class="ph">' + h.photos.slice(0, 4).map(function (p) { return '<img src="' + p + '" alt="" loading="lazy">'; }).join('') + '</div>' : '') + '</li>';
        }).join('') + '</ol>' : '<p class="empty">Historique disponible avec le réseau.</p>') + '</div>',
      foot: '<button class="btn btn--block" type="button" id="ni">' + ico('wrench') + 'Nouvelle intervention</button>' });
    el.querySelector('#ni').onclick = function () {
      var jj = D.jobs.find(function (x) { return x.unit === u.id && x.statut !== 'done' && x.date === today(); });
      if (jj && jj.statut !== 'site') { jj.statut = 'site'; send('job_statut', { job_id: jj.id, statut: 'site' }); }
      startWork({ job: jj, unit: u.id, type: jj ? jj.type : 'Entretien' });
    };
    el.querySelector('[data-quote]').onclick = function () { newQuote(u); };
  }
  function openUnit(id) {
    if (!id) return;
    id = id.toUpperCase();
    var cached = unitById(id), isBlankJob = D.jobs.some(function (j) { return j.unit === id && j.blank; });
    if (offline()) { if (cached) return unitSheet(cached); if (D.blanks.indexOf(id) > -1 || isBlankJob) return openBlank(id); return toast('Sans réseau : appareil inconnu dans le téléphone'); }
    api('appareil', null, { q: '&id=' + encodeURIComponent(id) }).then(function (j) {
      if (j.ok && j.blank) openBlank(id); else if (j.ok) unitSheet(j.unit); else toast(j.message || 'Code non reconnu');
    }).catch(function () { if (cached) unitSheet(cached); else toast('Pas de réseau'); });
  }

  function openBlank(id) {
    var el = sheet({ title: id, sub: 'Étiquette vierge',
      body: '<div style="padding:10px 8px 0;transform:rotate(-1.5deg)">' + (window.ABEQR && ABEQR.label ? ABEQR.label(id) : '') + '</div><div class="wz-t" style="margin-top:22px">Nouvelle étiquette détectée</div><p class="wz-s">Ce code n’est relié à aucun appareil. Activez le carnet pour l’appareil sur lequel vous venez de la coller.</p>',
      foot: '<button class="btn btn--block" type="button" id="ac">' + ico('key') + 'Activer et démarrer l’installation</button>' });
    el.querySelector('#ac').onclick = function () {
      var j = D.jobs.find(function (x) { return x.unit === id && x.statut !== 'done'; });
      if (j && j.statut !== 'site') { j.statut = 'site'; send('job_statut', { job_id: j.id, statut: 'site' }); }
      startWork({ job: j, unit: id, type: 'Installation', blank: true });
    };
  }

  /* ---------- factures sur place ---------- */
  function billReport(r) {
    if (offline()) return toast('La facture demande du réseau. Le bureau peut aussi la faire depuis votre rapport.');
    api('facture_creer', { report_id: r.id }).then(function (j) {
      if (!j.ok) return toast(j.message);
      r.facture_id = j.invoice.id; D.invoices = D.invoices || [];
      if (!D.invoices.some(function (f) { return f.id === j.invoice.id; })) D.invoices.unshift(j.invoice);
      viewInvoice(j.invoice);
    });
  }
  function openInvoices() {
    var F = D.invoices || [];
    var el = sheet({ title: 'Factures', sub: 'Faites sur place depuis vos rapports',
      body: (F.length ? F.map(function (f, i) { return '<button class="list-i" type="button" data-f="' + i + '"><span class="qi">' + ico('tag') + '</span><span><span class="uid">' + esc(f.no) + '</span><strong>' + esc(f.client ? f.client.nom : '') + '</strong><span>' + fmt(f.date) + ' · ' + money(f.total) + '</span></span><span class="st ' + (f.statut === 'payée' ? 'done' : 'route') + '">' + esc(f.statut) + '</span></button>'; }).join('') : '<div class="vide">' + ico('tag') + '<b>Aucune facture</b><span>Après une intervention, touchez « Faire la facture » : le rapport est repris avec les taxes.</span></div>') });
    el.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { viewInvoice(F[+b.dataset.f]); }; });
  }
  function shareDoc(d, kind) {
    var c = d.client || {}, tel = c.tel || d.tel, mail = c.courriel || d.courriel;
    var url = location.origin + d.lien, txt = (kind === 'f' ? 'Votre facture ' : 'Votre soumission ') + d.no + ' : ' + url;
    var el = sheet({ title: 'Envoyer au client', sub: esc(d.no), close: true,
      body: '<div class="menu">' + (tel ? '<button type="button" data-c="texto">' + ico('phone') + 'Texto au ' + esc(tel) + '</button>' : '') + (mail ? '<button type="button" data-c="courriel">' + ico('send') + 'Courriel à ' + esc(mail) + '</button>' : '') +
        '<button type="button" data-c="autre">' + ico('share') + 'Partager le lien autrement</button></div>' + (!tel && !mail ? '<p class="wz-s" style="margin-top:12px">Pas de téléphone ni de courriel dans la fiche du client : partagez le lien.</p>' : '') });
    el.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () {
      if (b.dataset.c === 'autre') { if (navigator.share) navigator.share({ title: d.no, text: txt, url: url }).catch(function () {}); else { navigator.clipboard && navigator.clipboard.writeText(url); toast('Lien copié'); } return; }
      api('doc_envoyer', { kind: kind === 'f' ? 'facture' : 'soumission', id: d.id, canal: b.dataset.c }).then(function (j) {
        if (!j.ok) return toast(j.message);
        var st = j.resultat.statut; toast(st === 'envoyé' ? 'Envoyé au client' : st === 'simulé' ? 'Démonstration : l’envoi est simulé' : st === 'en attente' ? 'Textos pas encore activés : partagez le lien' : 'Envoi impossible : ' + (j.resultat.err || st));
        if (st === 'envoyé' || st === 'simulé') closeSheet(el);
      });
    }; });
  }
  function coFoot() { var e = D.entreprise || {}; return esc(e.nom || 'ABE Climatisation Inc.') + ' · ' + esc(e.tel || '') + (e.rbq ? ' · Licence RBQ ' + esc(e.rbq) : '') + (e.tps ? '<br>TPS ' + esc(e.tps) + ' · TVQ ' + esc(e.tvq) : ''); }
  function viewInvoice(f) {
    var c = f.client || {};
    var el = sheet({ title: 'Facture', sub: esc(f.no) + ' · ' + money(f.total),
      body: '<div class="rep"><div class="rep-h"><img src="/assets/img/logo/abe-logo.png" alt="ABE Climatisation"><div><b>Facture</b>' + esc(f.no) + '<br>' + fmt(f.date) + '</div></div><div class="rep-b">' +
        '<h3>Facturé à</h3><div class="kv"><div><span>Client</span><b>' + esc(c.nom || '') + '</b></div><div><span>Adresse</span><b>' + esc((c.rue || '') + (c.quartier ? ', ' + c.quartier : '')) + '</b></div></div>' +
        '<h3>Détail</h3><table class="qtab">' + f.lines.map(function (l) { return '<tr><td>' + String(l[1]).replace('.', ',') + ' × ' + esc(l[0]) + '</td><td>' + money(l[1] * l[2]) + '</td></tr>'; }).join('') +
        '<tr class="s"><td>Sous-total</td><td>' + money(f.sub) + '</td></tr><tr><td>TPS 5 %</td><td>' + money(f.tps) + '</td></tr><tr><td>TVQ 9,975 %</td><td>' + money(f.tvq) + '</td></tr><tr class="g"><td>Total</td><td>' + money(f.total) + '</td></tr></table>' +
        (f.statut === 'payée' ? '<p style="margin-top:14px;font-weight:700;color:var(--green)">Payée le ' + fmt(f.paid_at) + ' · ' + esc(f.mode) + '</p>' : '<p style="margin-top:14px;color:var(--sub);font-size:13.5px">À payer avant le ' + fmt(f.echeance) + '. Le client peut aussi l’ouvrir avec le lien envoyé.</p>') +
        '</div><div class="rep-f">' + coFoot() + '</div></div>',
      foot: f.statut === 'payée' ? '<div class="row"><button class="btn btn--line" type="button" id="sh">' + ico('share') + 'Envoyer au client</button><button class="btn" type="button" id="cl2">' + ico('check') + 'Fermer</button></div>' :
        '<div class="row"><button class="btn btn--line" type="button" id="sh">' + ico('share') + 'Envoyer le lien</button><button class="btn" type="button" id="pay">' + ico('check') + 'Payée sur place</button></div>' });
    el.querySelector('#sh').onclick = function () { shareDoc(f, 'f'); };
    var c2 = el.querySelector('#cl2'); if (c2) c2.onclick = function () { closeSheet(el); };
    var pay = el.querySelector('#pay'); if (pay) pay.onclick = function () {
      var w = sheet({ title: 'Paiement reçu', sub: money(f.total), close: true, body: '<p class="wz-s">Comment le client a-t-il payé ?</p><div class="reco">' + ['Interac', 'Carte', 'Comptant', 'Chèque'].map(function (m, i) { return '<label><input type="radio" name="pm" value="' + m + '"' + (i === 0 ? ' checked' : '') + '><span>' + m + '</span></label>'; }).join('') + '</div>',
        foot: '<button class="btn btn--block" type="button" id="ok">' + ico('check') + 'Confirmer le paiement</button>' });
      w.querySelector('#ok').onclick = function () {
        var mode = w.querySelector('input[name=pm]:checked').value;
        api('facture_payee', { id: f.id, mode: mode }).then(function (j) { if (!j.ok) return toast(j.message); Object.assign(f, j.invoice); closeSheet(w); closeSheet(el); toast('Paiement enregistré · le bureau est prévenu'); setTimeout(function () { viewInvoice(f); }, 360); });
      };
    };
  }

  /* ---------- soumissions ---------- */
  function openQuotes() {
    var el = sheet({ title: 'Soumissions', sub: D.quotes.length + ' soumission' + (D.quotes.length > 1 ? 's' : ''),
      body: (D.quotes.length ? D.quotes.map(function (q, i) { return '<button class="list-i" type="button" data-q="' + i + '"><span class="qi">' + ico('tag') + '</span><span><span class="uid">' + esc(q.no || 'En attente') + '</span><strong>' + esc(q.site) + '</strong><span>' + fmt(q.date) + ' · ' + money(q.total) + '</span></span><span class="st ' + (q.signed ? 'done' : 'route') + '">' + esc(q.statut || (q.signed ? 'acceptée' : 'envoyée')) + '</span></button>'; }).join('') : '<div class="vide">' + ico('tag') + '<b>Aucune soumission</b><span>Faites un prix chez le client : les taxes se calculent et il signe sur l’écran.</span></div>'),
      foot: '<button class="btn btn--block" type="button" id="nq">' + ico('tag') + 'Nouvelle soumission</button>' });
    el.querySelector('#nq').onclick = function () { var n = todayJobs().find(function (j) { return j.statut !== 'done' && !j.blank; }); var u = n ? unitById(n.unit) : D.units[0]; if (u) newQuote(u); };
    el.querySelectorAll('[data-q]').forEach(function (b) { b.onclick = function () { viewQuote(D.quotes[+b.dataset.q]); }; });
  }
  function newQuote(u) {
    var items = {}, sig = null;
    var el = sheet({ title: 'Nouvelle soumission', sub: u.id + ' · ' + esc(u.site), close: true, body: '<div id="qb"></div>', foot: '<div class="qtot" id="qt"></div><button class="btn btn--block" type="button" id="qs">' + ico('send') + 'Envoyer au client</button>' });
    var qb = el.querySelector('#qb');
    function totals() { var sub = Object.keys(items).reduce(function (a, k) { var c = D.catalog.find(function (x) { return x.id === +k; }); return a + items[k] * (c ? +c.prix : 0); }, 0); return { sub: sub, tps: sub * TPS, tvq: sub * TVQ, total: sub * (1 + TPS + TVQ) }; }
    function drawTot() { var t = totals(); el.querySelector('#qt').innerHTML = '<div><span>Sous-total</span><b>' + money(t.sub) + '</b></div><div><span>TPS 5 % · TVQ 9,975 %</span><b>' + money(t.tps + t.tvq) + '</b></div><div class="g"><span>Total</span><b>' + money(t.total) + '</b></div>'; }
    qb.innerHTML = '<p class="wz-s">Touchez + pour ajouter un travail. Les prix viennent de la liste du bureau.</p><div class="parts">' + D.catalog.map(function (c) { return '<div class="pt"><strong>' + esc(c.nom) + '<small>' + money(c.prix) + '</small></strong><div class="qty"><button type="button" data-k="' + c.id + '" data-d="-1" aria-label="Moins">−</button><b>0</b><button type="button" data-k="' + c.id + '" data-d="1" aria-label="Plus">+</button></div></div>'; }).join('') + '</div>' +
      '<span class="lbl-s">Conditions pour le client</span><div class="ta"><textarea id="qn">Prix valide 30 jours. ABE vous aide à remplir la demande de subvention LogisVert si l’appareil y est admissible.</textarea></div>' +
      '<span class="lbl-s">Signature du client (bon pour accord)</span><div class="sig2"><canvas id="qsg"></canvas><span class="line">Bon pour accord</span><button type="button" id="qsc">Effacer</button></div>';
    qb.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { buzz(); var k = b.dataset.k; items[k] = Math.max(0, (items[k] || 0) + +b.dataset.d); if (!items[k]) delete items[k]; var row = b.closest('.pt'); row.querySelector('b').textContent = items[k] || 0; row.classList.toggle('has', !!items[k]); drawTot(); }; });
    sigPad(qb.querySelector('#qsg'), qb.querySelector('#qsc'), function (d) { sig = d; el.querySelector('#qs').innerHTML = ico('send') + (sig ? 'Envoyer la soumission signée' : 'Envoyer au client'); });
    drawTot();
    el.querySelector('#qs').onclick = function () {
      var t = totals(); if (!t.sub) return toast('Ajoutez au moins un travail');
      var lines = Object.keys(items).map(function (k) { return { id: +k, qty: items[k] }; });
      var local = { no: '', date: today(), unit: u.id, site: u.site, quartier: u.quartier, tech: nomCourt(), lines: lines.map(function (l) { var c = D.catalog.find(function (x) { return x.id === l.id; }); return [c.nom, l.qty, +c.prix]; }), note: qb.querySelector('#qn').value.trim(), sub: t.sub, tps: t.tps, tvq: t.tvq, total: t.total, sig: sig, signed: !!sig, statut: sig ? 'acceptée' : 'envoyée' };
      el.querySelector('#qs').disabled = true;
      send('soumission', { unit: u.id, lines: lines, note: local.note, sig: sig }).then(function (r) {
        var q = r.quote || local; D.quotes.unshift(q); closeSheet(el);
        toast(r.queued ? 'Soumission enregistrée : elle partira au retour du réseau' : (q.signed ? 'Soumission signée envoyée au bureau' : 'Soumission envoyée au bureau'));
        setTimeout(function () { viewQuote(q); }, 360);
      });
    };
  }
  function viewQuote(q) {
    var el = sheet({ title: 'Soumission', sub: esc(q.no || 'En attente d’envoi'), body: '<div class="rep"><div class="rep-h"><img src="/assets/img/logo/abe-logo.png" alt="ABE Climatisation"><div><b>Soumission</b>' + esc(q.no || '') + '<br>' + fmt(q.date) + '</div></div><div class="rep-b">' +
      '<h3>Client</h3><div class="kv"><div><span>Client</span><b>' + esc(q.site) + '</b></div><div><span>Lieu</span><b>' + esc(q.quartier) + '</b></div><div><span>Appareil</span><b>' + esc(q.unit) + '</b></div><div><span>Préparée par</span><b>' + esc(q.tech) + '</b></div></div>' +
      '<h3>Travaux</h3><table class="qtab">' + q.lines.map(function (l) { return '<tr><td>' + l[1] + ' × ' + esc(l[0]) + '</td><td>' + money(l[1] * l[2]) + '</td></tr>'; }).join('') +
      '<tr class="s"><td>Sous-total</td><td>' + money(q.sub) + '</td></tr><tr><td>TPS 5 %</td><td>' + money(q.tps) + '</td></tr><tr><td>TVQ 9,975 %</td><td>' + money(q.tvq) + '</td></tr><tr class="g"><td>Total</td><td>' + money(q.total) + '</td></tr></table>' +
      (q.note ? '<h3>Conditions</h3><p>' + esc(q.note) + '</p>' : '') + '<h3>Accord du client</h3>' + (q.sig ? '<img class="sg" src="' + q.sig + '" alt="Signature">' : '<p style="color:var(--sub)">Envoyée au client pour signature.</p>') +
      '</div><div class="rep-f">ABE Climatisation Inc. · 438 938-8530 · Licence RBQ 5747-7218-01</div></div>',
      foot: '<div class="row"><button class="btn btn--line" type="button" onclick="window.print()">' + ico('print') + 'PDF</button>' + (q.lien ? '<button class="btn" type="button" data-shq>' + ico('share') + (q.signed ? 'Envoyer au client' : 'Envoyer pour signature') + '</button>' : '<button class="btn" type="button" onclick="this.closest(\'.scr\').querySelector(\'.back\').click()">' + ico('check') + 'Fermer</button>') + '</div>' });
    var shq = el.querySelector('[data-shq]'); if (shq) shq.onclick = function () { shareDoc(q, 'q'); };
  }

  /* ---------- caméra ---------- */
  var stream = null, raf = null;
  function openCam() {
    var c = document.createElement('div'); c.className = 'cam';
    var demoIds = todayJobs().filter(function (j) { return j.statut !== 'done'; }).map(function (j) { return j.unit; }).slice(0, 4);
    c.innerHTML = '<video playsinline muted></video><div class="fr"></div><div class="top"><button type="button" data-x aria-label="Fermer">' + ico('x') + '</button><button type="button" data-torch aria-label="Lampe" hidden>' + ico('flash') + '</button></div><p class="err" hidden></p>' +
      '<div class="bot"><p>Visez le code QR de l’étiquette</p>' + (demoIds.length ? '<div class="demo">' + demoIds.map(function (i) { var bl = D.jobs.some(function (j) { return j.unit === i && j.blank; }); return '<button type="button" class="' + (bl ? 'v' : '') + '" data-id="' + esc(i) + '">' + esc(i) + (bl ? ' · vierge' : '') + '</button>'; }).join('') + '</div>' : '') + '<button class="man" type="button" data-man>Entrer le numéro à la main</button></div>';
    ap.appendChild(c);
    function close() { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } cancelAnimationFrame(raf); c.remove(); }
    function found(id) { buzz(); close(); openUnit(id.toUpperCase()); }
    c.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-x')) close();
      else if (b.dataset.id) found(b.dataset.id);
      else if (b.hasAttribute('data-man')) { var v = prompt('Numéro de l’étiquette (ex. ABE-0412)'); if (v) { v = v.trim().toUpperCase(); if (/^\d{4}$/.test(v)) v = 'ABE-' + v; found(v); } }
      else if (b.hasAttribute('data-torch') && stream) { var tr = stream.getVideoTracks()[0], on = !b.classList.contains('on'); tr.applyConstraints({ advanced: [{ torch: on }] }).then(function () { b.classList.toggle('on', on); }).catch(function () {}); }
    };
    var v = c.querySelector('video'), err = c.querySelector('.err');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { err.hidden = false; err.textContent = 'Caméra non disponible ici. Entrez le numéro à la main.'; return; }
    loadJsQR(function () {
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (s) {
        stream = s; v.srcObject = s; v.play();
        var tr = s.getVideoTracks()[0], caps = tr.getCapabilities ? tr.getCapabilities() : {};
        if (caps.torch) c.querySelector('[data-torch]').hidden = false;
        var cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
        (function tick() {
          if (!stream) return;
          if (v.readyState === v.HAVE_ENOUGH_DATA) {
            var w = 480, h = Math.round(v.videoHeight * 480 / v.videoWidth); cv.width = w; cv.height = h; x.drawImage(v, 0, 0, w, h);
            var code = window.jsQR(x.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
            var m = code && code.data && code.data.match(/ABE-\d{4}/i);
            if (m) return found(m[0]);
          }
          raf = requestAnimationFrame(tick);
        })();
      }).catch(function () { err.hidden = false; err.textContent = 'La caméra n’a pas pu s’ouvrir. Fermez les bulles ou fenêtres d’autres applications (appel vidéo, barre flottante), autorisez la caméra, puis réessayez.'; });
    });
  }
  function loadJsQR(cb) { if (window.jsQR) return cb(); var s = document.createElement('script'); s.src = '/qrcode/assets/vendor/jsQR.min.js'; s.onload = cb; document.head.appendChild(s); }

  /* ---------- intervention (assistant) ---------- */
  var timer = null;
  function startWork(o) {
    var CHECK = D.checklist || [];
    var W = { job: o.job, unit: o.unit, type: o.type, blank: !!o.blank, t0: Date.now(), start: hhmm(), avant: [], apres: [], checks: CHECK.slice(0, 4), mes: {}, parts: {}, note: '', interne: '', reco: 'Aucune', sig: null, note5: 0, cl: {}, eq: {}, gar: { g1: 10, g2: 10, g3: 2, freq: 12 }, consent: true };
    if (W.job && W.blank) W.cl = { site: W.job.site, quartier: W.job.quartier, rue: W.job.rue, tel: W.job.tel };
    var steps = W.type === 'Installation'
      ? [['client', 'Le client'], ['equip', 'L’appareil'], ['avant', 'Photos de l’installation'], ['garantie', 'Garantie et entretien'], ['fin', 'Signature et avis du client']]
      : [['avant', 'Photos à l’arrivée'], ['verif', 'Vérifications et mesures'], ['pieces', 'Pièces utilisées'], ['apres', 'Photos et notes'], ['fin', 'Signature et avis du client']];
    var i = 0, u = unitById(W.unit);
    var siteName = u ? u.site : (W.cl.site || 'Nouvel appareil');
    var el = sheet({ title: W.type, sub: W.unit + ' · ' + esc(siteName), close: true,
      right: '<span class="chrono"><i></i><span id="chr">00:00</span></span>',
      extra: '<div class="wz">' + steps.map(function () { return '<i></i>'; }).join('') + '</div><div class="wz-l" id="wzl"></div>',
      body: '<div id="wb"></div>', foot: '<div class="row"><button class="btn btn--line" type="button" id="wp">Précédent</button><button class="btn" type="button" id="wn">Suivant</button></div>',
      onBack: function () { if (!confirm('Quitter l’intervention ? Les informations entrées seront perdues.')) return false; clearInterval(timer); } });
    clearInterval(timer);
    timer = setInterval(function () { var s = Math.floor((Date.now() - W.t0) / 1000), c = el.querySelector('#chr'); if (c) c.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000);
    var wb = el.querySelector('#wb'), wp = el.querySelector('#wp'), wn = el.querySelector('#wn'), body = el.querySelector('.ap-main');

    function render() {
      el.querySelectorAll('.wz i').forEach(function (b, k) { b.classList.toggle('on', k <= i); });
      el.querySelector('#wzl').textContent = 'Étape ' + (i + 1) + ' sur ' + steps.length + (i < steps.length - 1 ? ' · ensuite : ' + steps[i + 1][1].toLowerCase() : '');
      wp.style.visibility = i ? 'visible' : 'hidden';
      wn.innerHTML = i === steps.length - 1 ? ico('send') + 'Terminer' : 'Suivant';
      var k = steps[i][0], h = '<div class="ap-view"><div class="wz-t">' + steps[i][1] + '</div>';
      if (k === 'client') h += '<p class="wz-s">Ces renseignements servent au carnet et aux rappels d’entretien.</p>' + fld('site', 'Résidence ou commerce', W.cl.site) + '<div class="row2">' + fld('quartier', 'Ville ou quartier', W.cl.quartier) + fld('rue', 'Rue', W.cl.rue) + '</div>' + fld('tel', 'Cellulaire du client', W.cl.tel, 'tel') +
        '<label class="tog" style="margin-top:14px"><span>Le client accepte les rappels d’entretien par texto</span><input type="checkbox" id="cons"' + (W.consent ? ' checked' : '') + '><span class="sw"></span></label>';
      if (k === 'equip') h += '<p class="wz-s">Photographiez la plaque signalétique, puis vérifiez les champs.</p><label class="plate-btn' + (W.plaque ? ' done' : '') + '" id="pl">' + ico(W.plaque ? 'check' : 'camera') + '<span><strong>' + (W.plaque ? 'Plaque photographiée' : 'Photographier la plaque') + '</strong><span>La photo est jointe au carnet</span></span><input type="file" accept="image/*" capture="environment" hidden id="plf"></label><div id="rd"></div>' +
        '<div class="fld"><label for="f-type">Type</label><select id="f-type">' + ['Thermopompe murale', 'Thermopompe centrale', 'Thermopompe multizone', 'Climatiseur mural', 'Unité de toiture', 'Fournaise', 'Réfrigération commerciale'].map(function (t) { return '<option' + (W.eq.type === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div>' +
        '<div class="row2">' + fld('marque', 'Marque', W.eq.marque) + fld('modele', 'Modèle', W.eq.modele) + '</div>' + fld('serie', 'Numéro de série', W.eq.serie) + '<div class="row2">' + fld('btu', 'BTU/h', W.eq.btu, 'number') + fld('refr', 'Réfrigérant', W.eq.refr) + '</div>';
      if (k === 'avant') h += '<p class="wz-s">' + (W.type === 'Installation' ? 'L’appareil installé, les lignes, le support et la plaque.' : 'L’état de l’appareil avant de commencer. Touchez le crayon pour entourer un problème.') + '</p>' + photos('avant');
      if (k === 'verif') h += '<div class="seg" style="margin-bottom:6px">' + ['Entretien', 'Réparation', 'Inspection'].map(function (t) { return '<label><input type="radio" name="vt" value="' + t + '"' + (W.type === t ? ' checked' : '') + '><span>' + t + '</span></label>'; }).join('') + '</div>' +
        '<span class="lbl-s">Points vérifiés <em id="ckn">' + W.checks.length + ' sur ' + CHECK.length + '</em></span><div class="toggles">' + CHECK.map(function (c) { return '<label class="tog"><span>' + esc(c) + '</span><input type="checkbox" value="' + esc(c) + '"' + (W.checks.indexOf(c) > -1 ? ' checked' : '') + '><span class="sw"></span></label>'; }).join('') + '</div>' +
        '<span class="lbl-s">Mesures</span><div class="mes">' + mes('hp', 'Haute pression', 'psi') + mes('bp', 'Basse pression', 'psi') + mes('tr', 'Air de retour', '°C') + mes('ts', 'Air soufflé', '°C') + mes('amp', 'Compresseur', 'A') + mes('v', 'Tension', 'V') +
        '<div class="delta"><span>Écart de température</span><b id="dt">' + delta() + '</b></div></div>';
      if (k === 'pieces') h += '<p class="wz-s">Ce qui a été posé ou ajouté. C’est retiré du stock du camion et transmis au bureau pour la facture.</p><div class="parts">' + D.stock.map(function (p) { var q = W.parts[p.id] || 0; return '<div class="pt' + (q ? ' has' : '') + '"><strong>' + esc(p.nom) + '<small>' + (+p.qty) + ' ' + esc(p.unite || '') + ' dans le camion</small></strong><div class="qty"><button type="button" data-p="' + p.id + '" data-d="-1" aria-label="Moins">−</button><b>' + q + '</b><button type="button" data-p="' + p.id + '" data-d="1" aria-label="Plus">+</button></div></div>'; }).join('') + '</div>';
      if (k === 'apres') h += '<span class="lbl-s" style="margin-top:0">Photos après le travail</span>' + photos('apres') +
        '<span class="lbl-s">Note pour le client</span>' + ta('note', W.note || (W.type === 'Réparation' ? '' : 'Entretien complet, appareil en bon état de fonctionnement.'), 'Ce que vous avez fait, ce que le client doit savoir') +
        '<span class="lbl-s">Note interne (bureau seulement)</span>' + ta('interne', W.interne, 'Pièce à commander, accès difficile, etc.') +
        '<span class="lbl-s">Recommandation</span><div class="reco">' + RECOS.map(function (r) { return '<label><input type="radio" name="reco" value="' + esc(r) + '"' + (W.reco === r ? ' checked' : '') + '><span>' + esc(r) + '</span></label>'; }).join('') + '</div>';
      if (k === 'garantie') h += '<p class="wz-s">Le client verra ces dates dans son carnet.</p><div class="row2">' + fld('g1', 'Compresseur (ans)', W.gar.g1, 'number') + fld('g2', 'Pièces (ans)', W.gar.g2, 'number') + '</div>' + fld('g3', 'Main-d’œuvre ABE (ans)', W.gar.g3, 'number') +
        '<span class="lbl-s">Entretien recommandé</span><div class="seg">' + [6, 12, 24].map(function (m) { return '<label><input type="radio" name="freq" value="' + m + '"' + (W.gar.freq == m ? ' checked' : '') + '><span>Aux ' + m + ' mois</span></label>'; }).join('') + '</div>' +
        '<span class="lbl-s">Note d’installation</span>' + ta('note', W.note || 'Installation et mise en service, démonstration de la télécommande au client.', '');
      if (k === 'fin') {
        var nParts = Object.keys(W.parts).filter(function (p) { return W.parts[p]; });
        h += '<div class="recap" style="margin-bottom:14px"><div><span>Arrivée</span><b>' + W.start + '</b></div><div><span>Durée</span><b>' + Math.max(1, Math.round((Date.now() - W.t0) / 60000)) + ' min</b></div><div><span>Photos</span><b>' + (W.avant.length + W.apres.length) + '</b></div>' +
          (W.type !== 'Installation' ? '<div><span>Points vérifiés</span><b>' + W.checks.length + ' sur ' + CHECK.length + '</b></div><div><span>Pièces</span><b>' + (nParts.length ? nParts.map(function (p) { var s = D.stock.find(function (x) { return x.id === +p; }); return W.parts[p] + ' × ' + esc(s ? s.nom : ''); }).join(', ') : 'aucune') + '</b></div>' : '<div><span>Appareil</span><b>' + esc((W.eq.marque || '') + ' ' + (W.eq.modele || '')) + '</b></div>') +
          '<div><span>Recommandation</span><b>' + esc(W.reco) + '</b></div></div>' +
          '<span class="lbl-s">Signature du client</span><div class="sig2"><canvas id="sg"></canvas><span class="line">Signature</span><button type="button" id="sgc">Effacer</button></div>' +
          '<span class="lbl-s">Le client note le service</span><div class="stars" id="stars">' + [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" data-s="' + n + '" class="' + (n <= W.note5 ? 'on' : '') + '" aria-label="' + n + ' sur 5">★</button>'; }).join('') + '</div>' +
          '<p class="wz-s" style="margin-top:10px">Le rapport part au bureau et s’ajoute au carnet ' + esc(W.unit) + '.</p>';
      }
      wb.innerHTML = h + '</div>'; body.scrollTop = 0;
      bindStep(k);
    }
    function fld(k, l, v, t) { return '<div class="fld"><label for="f-' + k + '">' + l + '</label><input id="f-' + k + '" data-k="' + k + '" type="' + (t || 'text') + '" value="' + esc(v == null ? '' : v) + '"></div>'; }
    function mes(k, l, u2) { return '<label><small>' + l + '</small><span><input inputmode="decimal" data-m="' + k + '" value="' + esc(W.mes[k] || '') + '" placeholder="—"><em>' + u2 + '</em></span></label>'; }
    function delta() { var a = parseFloat(W.mes.tr), b = parseFloat(W.mes.ts); return isNaN(a) || isNaN(b) ? '— °C' : Math.abs(a - b).toFixed(1).replace('.', ',') + ' °C'; }
    function ta(k, v, ph) { return '<div class="ta"><textarea data-t="' + k + '" placeholder="' + esc(ph) + '">' + esc(v || '') + '</textarea>' + (Speech ? '<button class="mic" type="button" data-mic="' + k + '" aria-label="Dicter">' + ico('mic') + '</button>' : '') + '</div>'; }
    function photos(set) {
      return '<div class="ph-grid" data-set="' + set + '">' + W[set].map(function (p, n) { return '<div class="p"><img src="' + p + '" alt=""><button class="pen" type="button" data-an="' + n + '" aria-label="Annoter">' + ico('pen') + '</button><button type="button" data-rm="' + n + '" aria-label="Retirer">' + ico('x') + '</button></div>'; }).join('') +
        '<label>' + ico('camera') + 'Photo<input type="file" accept="image/*" capture="environment" multiple></label>' +
        (fine && L.demo !== false ? '<button class="add" type="button" data-demo>' + ico('image') + 'Photo démo</button>' : '') + '</div>';
    }
    function collect() {
      wb.querySelectorAll('[data-k]').forEach(function (inp) { var k = inp.dataset.k; if (steps[i][0] === 'client') W.cl[k] = inp.value.trim(); else if (steps[i][0] === 'equip') W.eq[k] = inp.value.trim(); else if (steps[i][0] === 'garantie') W.gar[k] = +inp.value; });
      var ty = wb.querySelector('#f-type'); if (ty) W.eq.type = ty.value;
      var cs = wb.querySelector('#cons'); if (cs) W.consent = cs.checked;
      var fr = wb.querySelector('input[name=freq]:checked'); if (fr) W.gar.freq = +fr.value;
      var vt = wb.querySelector('input[name=vt]:checked'); if (vt) W.type = vt.value;
      if (wb.querySelector('.toggles')) W.checks = [].map.call(wb.querySelectorAll('.toggles input:checked'), function (x) { return x.value; });
      var rc = wb.querySelector('input[name=reco]:checked'); if (rc) W.reco = rc.value;
      wb.querySelectorAll('[data-t]').forEach(function (t) { W[t.dataset.t] = t.value.trim(); });
    }
    function bindStep(k) {
      wb.querySelectorAll('[data-m]').forEach(function (inp) { inp.oninput = function () { W.mes[inp.dataset.m] = inp.value.replace(',', '.'); var d = wb.querySelector('#dt'); if (d) d.textContent = delta(); }; });
      wb.querySelectorAll('.toggles input').forEach(function (c) { c.onchange = function () { buzz(); collect(); var n = wb.querySelector('#ckn'); if (n) n.textContent = W.checks.length + ' sur ' + CHECK.length; }; });
      wb.querySelectorAll('[data-p]').forEach(function (b) { b.onclick = function () { buzz(); var p = b.dataset.p; W.parts[p] = Math.max(0, (W.parts[p] || 0) + +b.dataset.d); var row = b.closest('.pt'); row.querySelector('b').textContent = W.parts[p]; row.classList.toggle('has', W.parts[p] > 0); }; });
      wb.querySelectorAll('.ph-grid').forEach(function (g) {
        var set = g.dataset.set;
        g.querySelector('input[type=file]').onchange = function (e) { [].slice.call(e.target.files, 0, 6).forEach(function (f) { shrink(f, function (url) { W[set].push(url); collect(); render(); }); }); };
        var dm = g.querySelector('[data-demo]'); if (dm) dm.onclick = function () { W[set].push(IMG + DEMO_PH[(W.avant.length + W.apres.length) % DEMO_PH.length]); collect(); render(); };
        g.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = function () { W[set].splice(+b.dataset.rm, 1); collect(); render(); }; });
        g.querySelectorAll('[data-an]').forEach(function (b) { b.onclick = function () { annotate(W[set][+b.dataset.an], function (url) { W[set][+b.dataset.an] = url; collect(); render(); }); }; });
      });
      wb.querySelectorAll('[data-mic]').forEach(function (b) { b.onclick = function () { dictate(b, wb.querySelector('[data-t="' + b.dataset.mic + '"]')); }; });
      if (k === 'equip') {
        var pl = wb.querySelector('#pl');
        wb.querySelector('#plf').onchange = function (e) {
          var f = e.target.files[0]; if (!f) return;
          shrink(f, function (url) { W.plaque = url; W.avant.unshift(url); pl.classList.add('done'); pl.querySelector('strong').textContent = 'Plaque photographiée'; pl.querySelector('use').setAttribute('href', '/qrcode/assets/icons.svg#i-check'); buzz(); var m = wb.querySelector('#f-marque'); if (m && !m.value) m.focus(); });
        };
      }
      if (k === 'fin') {
        sigPad(wb.querySelector('#sg'), wb.querySelector('#sgc'), function (d) { W.sig = d; });
        wb.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { buzz(); W.note5 = +b.dataset.s; wb.querySelectorAll('[data-s]').forEach(function (x) { x.classList.toggle('on', +x.dataset.s <= W.note5); }); }; });
      }
    }
    wp.onclick = function () { collect(); if (i > 0) { i--; render(); } };
    wn.onclick = function () {
      collect(); buzz();
      var k = steps[i][0];
      if (k === 'client' && !W.cl.site) return toast('Indiquez le nom de la résidence');
      if (k === 'equip' && (!W.eq.marque || !W.eq.modele)) return toast('Entrez au moins la marque et le modèle');
      if (i < steps.length - 1) { i++; render(); return; }
      wn.disabled = true;
      finish(W); clearInterval(timer);
    };
    render();
  }

  function finish(W) {
    var dur = Math.max(1, Math.round((Date.now() - W.t0) / 60000));
    var cid = (tech().id || 0) + '-' + Date.now();
    var payload = { cid: cid, job_id: W.job ? W.job.id : 0, unit: W.unit, type: W.type, checks: W.type === 'Installation' ? [] : W.checks, mes: W.mes, parts: W.parts, note: W.note, interne: W.interne, reco: W.reco, note5: W.note5, dur: dur, start: W.start,
      avant: W.avant, apres: W.apres, sig: W.sig, client: Object.assign({ consent: W.consent ? 1 : 0 }, W.cl), eq: W.eq, gar: W.gar };
    var u = unitById(W.unit) || { id: W.unit, site: W.cl.site || '', quartier: W.cl.quartier || '', type: W.eq.type || 'appareil' };
    var local = { no: '', date: today(), start: W.start, end: hhmm(), dur: dur, tech: nomCourt(), unit: W.unit, site: u.site, quartier: u.quartier, type: W.type, checks: payload.checks, mes: W.mes,
      parts: (function () { var o = {}; Object.keys(W.parts).forEach(function (p) { var s = D.stock.find(function (x) { return x.id === +p; }); if (W.parts[p] && s) { o[s.nom] = W.parts[p]; s.qty = Math.max(0, s.qty - W.parts[p]); } }); return o; })(),
      avant: W.avant, apres: W.apres, note: W.note, interne: W.interne, reco: W.reco, sig: W.sig, note5: W.note5, synced: false };
    if (W.job) W.job.statut = 'done';
    sheet({ title: 'Envoi du rapport', sub: esc(W.unit), body: '<div class="done-scr" style="padding-top:40px"><div class="reading" style="justify-content:center"><i></i>Envoi des photos et du rapport au bureau…</div></div>' });
    send('rapport', payload).then(function (r) {
      var rep = r.report || local;
      if (r.ok === false) toast(r.message || 'Rapport non envoyé');
      D.reports.unshift(rep);
      closeAll();
      var nextJ = todayJobs().find(function (j) { return j.statut !== 'done'; });
      var el = sheet({ title: 'Intervention terminée', sub: esc(rep.no || 'En attente d’envoi'), close: true,
        body: '<div class="done-scr" style="padding-top:10px"><div class="big">' + ico('check') + '</div><h2>' + (rep.synced ? 'Rapport envoyé' : 'Rapport enregistré') + '</h2><p>' + (rep.synced ? 'Le bureau l’a reçu et le carnet ' + esc(W.unit) + ' est à jour.' : 'Pas de réseau : il partira tout seul dès le retour du réseau.') + ' Durée : ' + dur + ' min.</p>' +
          (rep.id ? '<button class="btn btn--block" type="button" id="mkf" style="margin-bottom:10px">' + ico('tag') + 'Faire la facture maintenant</button>' : '') +
          (W.reco === 'Soumission à préparer' ? '<button class="btn btn--line btn--block" type="button" id="mkq" style="margin-bottom:10px">' + ico('tag') + 'Préparer la soumission maintenant</button>' : '') +
          (nextJ ? '<div class="card" style="text-align:left"><small style="color:var(--sub);font-size:12.5px">Prochain rendez-vous · ' + heure(nextJ.heure) + '</small><b style="display:block;font-size:17px;margin-top:2px">' + esc(nextJ.site) + '</b><span style="font-size:13.5px;color:var(--sub)">' + esc(nextJ.type) + ' · ' + esc(nextJ.quartier) + '</span></div>' : '') + '</div>',
        foot: '<button class="btn btn--block" type="button" id="vr">' + ico('doc') + 'Voir le rapport</button><button class="btn btn--line btn--block" style="margin-top:8px" type="button" id="bk">Retour à la journée</button>' });
      el.querySelector('#vr').onclick = function () { openReport(rep); };
      el.querySelector('#bk').onclick = function () { closeAll(); go('today'); };
      var mf = el.querySelector('#mkf'); if (mf) mf.onclick = function () { billReport(rep); };
      var mk = el.querySelector('#mkq'); if (mk) mk.onclick = function () { var uu = unitById(W.unit) || u; newQuote(uu); };
      if (!r.queued) refresh(true);
    });
  }

  /* ---------- rapport ---------- */
  function openReport(r) {
    var parts = Object.keys(r.parts || {}).filter(function (p) { return r.parts[p]; });
    var M = r.mes || {}, mrow = [['hp', 'Haute pression', 'psi'], ['bp', 'Basse pression', 'psi'], ['tr', 'Air de retour', '°C'], ['ts', 'Air soufflé', '°C'], ['amp', 'Compresseur', 'A'], ['v', 'Tension', 'V']].filter(function (m) { return M[m[0]] !== undefined && M[m[0]] !== ''; });
    var ux = r.u || unitById(r.unit) || {};
    var ph = function (arr, l) { return arr.map(function (p) { return '<div><img src="' + p + '" alt="" loading="lazy"><small>' + l + '</small></div>'; }).join(''); };
    var ba = r.avant.length && r.apres.length ? '<h3>Avant et après</h3><div class="ba" id="ba"><img src="' + r.apres[0] + '" alt="Après"><div class="ba-b"><img src="' + r.avant[0] + '" alt="Avant"></div><span class="ba-h"></span><em class="l">Avant</em><em class="r">Après</em><input type="range" min="0" max="100" value="50" aria-label="Comparer avant et après"></div>' : '';
    var html = '<div class="rep"><div class="rep-h"><img src="/assets/img/logo/abe-logo.png" alt="ABE Climatisation"><div><b>Rapport d’intervention</b>' + esc(r.no || 'En attente d’envoi') + '<br>' + fmt(r.date) + '</div></div><div class="rep-b">' +
      '<h3>Client et appareil</h3><div class="kv"><div><span>Client</span><b>' + esc(r.site) + '</b></div><div><span>Lieu</span><b>' + esc(r.quartier || '') + '</b></div><div><span>Appareil</span><b>' + esc(ux.type || '') + '</b></div><div><span>Marque et modèle</span><b>' + esc((ux.marque || '') + ' ' + (ux.modele || '')) + '</b></div><div><span>Série</span><b>' + esc(ux.serie || '') + '</b></div><div><span>Étiquette</span><b>' + esc(r.unit) + '</b></div></div>' +
      '<h3>Intervention</h3><div class="kv"><div><span>Type</span><b>' + esc(r.type) + '</b></div><div><span>Technicien</span><b>' + esc(r.tech) + '</b></div><div><span>Arrivée · départ</span><b>' + esc(r.start) + ' · ' + esc(r.end || '') + '</b></div><div><span>Durée sur place</span><b>' + r.dur + ' min</b></div></div>' +
      (r.checks && r.checks.length ? '<h3>Points vérifiés</h3><ul>' + r.checks.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' : '') +
      (mrow.length ? '<h3>Mesures</h3><div class="kv">' + mrow.map(function (m) { return '<div><span>' + m[1] + '</span><b>' + String(M[m[0]]).replace('.', ',') + ' ' + m[2] + '</b></div>'; }).join('') + '</div>' : '') +
      (parts.length ? '<h3>Pièces utilisées</h3><ul>' + parts.map(function (p) { return '<li>' + r.parts[p] + ' × ' + esc(p) + '</li>'; }).join('') + '</ul>' : '') +
      (r.note ? '<h3>Travaux et remarques</h3><p>' + esc(r.note) + '</p>' : '') +
      (r.reco && r.reco !== 'Aucune' ? '<h3>Recommandation</h3><p>' + esc(r.reco) + '</p>' : '') + ba +
      ((r.avant.length || r.apres.length) ? '<h3>Photos</h3><div class="phs2">' + ph(r.avant, r.type === 'Installation' ? 'Installation' : 'Avant') + ph(r.apres, 'Après') + '</div>' : '') +
      '<h3>Signature du client</h3>' + (r.sig ? '<img class="sg" src="' + r.sig + '" alt="Signature">' : '<p style="color:var(--sub)">Client absent.</p>') +
      (r.note5 ? '<h3>Avis du client</h3><p class="st5">' + '★★★★★'.slice(0, r.note5) + '<span>' + '★★★★★'.slice(r.note5) + '</span> ' + r.note5 + ' sur 5</p>' : '') +
      '</div><div class="rep-f">ABE Climatisation Inc. · 6199 boulevard Métropolitain Est, Saint-Léonard · 438 938-8530 · Licence RBQ 5747-7218-01</div></div>' +
      (r.interne ? '<div class="card" style="margin-top:12px"><b style="font-size:13px;color:var(--orange-600)">Note interne (non envoyée au client)</b><p style="font-size:14px;margin-top:4px">' + esc(r.interne) + '</p></div>' : '');
    var el = sheet({ title: 'Rapport', sub: esc(r.no || ''), body: html,
      foot: '<div class="row"><button class="btn btn--line" type="button" onclick="window.print()">' + ico('print') + 'PDF</button><button class="btn btn--line" type="button" id="shr">' + ico('share') + 'Partager</button>' + (r.id ? '<button class="btn" type="button" id="bil">' + ico('tag') + (r.facture_id ? 'Facture' : 'Facturer') + '</button>' : '') + '</div>' });
    var bil = el.querySelector('#bil'); if (bil) bil.onclick = function () { billReport(r); };
    var bai = el.querySelector('.ba-b img'); if (bai) bai.style.width = el.querySelector('.ba').offsetWidth + 'px';
    var rg = el.querySelector('#ba input'); if (rg) rg.oninput = function () { el.querySelector('.ba-b').style.width = rg.value + '%'; el.querySelector('.ba-h').style.left = rg.value + '%'; };
    el.querySelector('#shr').onclick = function () {
      var url = location.origin + '/qrcode/a/?id=' + r.unit;
      if (navigator.share) navigator.share({ title: 'Rapport ' + (r.no || '') + ' · ABE Climatisation', url: url }).catch(function () {});
      else { navigator.clipboard && navigator.clipboard.writeText(url); toast('Lien du carnet copié'); }
    };
  }

  /* ---------- annotation des photos ---------- */
  function annotate(src, cb) {
    var o = document.createElement('div'); o.className = 'anno';
    o.innerHTML = '<div class="cv"><canvas></canvas></div><p class="anno-t">Dessinez au doigt pour entourer un problème</p><div class="bar"><div class="col"><button type="button" data-c="#E8302A" style="background:#E8302A" class="on" aria-label="Rouge"></button><button type="button" data-c="#FFB000" style="background:#FFB000" aria-label="Jaune"></button><button type="button" data-c="#ffffff" style="background:#fff" aria-label="Blanc"></button></div>' +
      '<button class="btn btn--ghost" type="button" data-u style="flex:none;padding:0 14px" aria-label="Annuler le dernier trait">' + ico('undo') + '</button><button class="btn btn--ghost" type="button" data-x>Annuler</button><button class="btn" type="button" data-ok>Garder</button></div>';
    ap.appendChild(o);
    var cv = o.querySelector('canvas'), x = cv.getContext('2d'), img = new Image(), hist = [], color = '#E8302A', drawing = false;
    img.onload = function () { var s = Math.min(1, 1280 / Math.max(img.width, img.height)); cv.width = img.width * s; cv.height = img.height * s; x.drawImage(img, 0, 0, cv.width, cv.height); x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = Math.max(4, cv.width / 110); };
    img.src = src;
    function pt(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; }
    cv.onpointerdown = function (e) { hist.push(x.getImageData(0, 0, cv.width, cv.height)); drawing = true; var p = pt(e); x.strokeStyle = color; x.beginPath(); x.moveTo(p[0], p[1]); cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = function (e) { if (!drawing) return; var p = pt(e); x.lineTo(p[0], p[1]); x.stroke(); };
    cv.onpointerup = function () { drawing = false; };
    o.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.c) { color = b.dataset.c; o.querySelectorAll('[data-c]').forEach(function (c) { c.classList.toggle('on', c === b); }); }
      if (b.hasAttribute('data-u') && hist.length) x.putImageData(hist.pop(), 0, 0);
      if (b.hasAttribute('data-x')) o.remove();
      if (b.hasAttribute('data-ok')) { cb(cv.toDataURL('image/jpeg', .8)); o.remove(); toast('Photo annotée'); }
    };
  }

  /* ---------- dictée ---------- */
  var rec = null;
  function dictate(btn, area) {
    if (rec) { rec.stop(); return; }
    rec = new Speech(); rec.lang = 'fr-CA'; rec.interimResults = false; rec.continuous = false;
    btn.classList.add('rec');
    rec.onresult = function (e) { var t = e.results[0][0].transcript; area.value = (area.value ? area.value.replace(/\s*$/, ' ') : '') + t.charAt(0).toUpperCase() + t.slice(1) + (area.tagName === 'TEXTAREA' ? '.' : ''); area.dispatchEvent(new Event('input')); };
    rec.onend = function () { btn.classList.remove('rec'); rec = null; };
    rec.onerror = function () { toast('Dictée indisponible, écrivez la note'); };
    rec.start();
  }

  /* ---------- signature ---------- */
  function sigPad(cv, clr, cb) {
    var r = cv.getBoundingClientRect(); cv.width = r.width * 2; cv.height = r.height * 2;
    var x = cv.getContext('2d'); x.scale(2, 2); x.lineWidth = 2.4; x.lineCap = 'round'; x.strokeStyle = '#0c1d36';
    var d = false;
    function p(e) { var b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
    cv.onpointerdown = function (e) { d = true; var q = p(e); x.beginPath(); x.moveTo(q[0], q[1]); cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = function (e) { if (!d) return; var q = p(e); x.lineTo(q[0], q[1]); x.stroke(); };
    cv.onpointerup = function () { d = false; cb(cv.toDataURL('image/png')); };
    clr.onclick = function () { x.clearRect(0, 0, cv.width, cv.height); cb(null); };
  }
})();
