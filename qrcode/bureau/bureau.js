/* =========================================================
   ABE Bureau · v1
   Espace d'André branché sur /qrcode/api/ : journée de l'équipe,
   planification, clients, rapports reçus, factures, soumissions,
   messages, demandes QR, entretiens, comptes et liste de prix.
   Réalisé par TagVolt Agency.
   ========================================================= */
(function () {
  'use strict';
  var API = '/qrcode/api/';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ico = function (n) { return '<svg class="ico" aria-hidden="true"><use href="/qrcode/assets/icons.svg#i-' + n + '"/></svg>'; };
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juill.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var TYPES = ['Entretien', 'Réparation', 'Installation', 'Inspection'];
  var EQ = ['Thermopompe murale', 'Thermopompe centrale', 'Thermopompe multizone', 'Climatiseur mural', 'Unité de toiture', 'Fournaise', 'Réfrigération commerciale'];
  var TOK = null; try { TOK = localStorage.getItem('abe-btok'); } catch (e) {}
  var D = null, view = 'aujourdhui', wk = 0, pDay = '', thread = null, unreadPrev = -1;
  var root = document.getElementById('bu');

  /* ---------- outils ---------- */
  function api(a, body, q) {
    return fetch(API + '?a=' + a + (q || ''), { method: body ? 'POST' : 'GET', headers: Object.assign({ 'Content-Type': 'application/json' }, TOK ? { 'X-ABE-Token': TOK } : {}), body: body ? JSON.stringify(body) : undefined, cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return { ok: false, message: 'Réponse illisible du serveur.' }; }).then(function (j) { j._s = r.status; return j; }); })
      .then(function (j) { if (j._s === 401 && TOK && a !== 'login') logout(); return j; })
      .catch(function () { return { ok: false, message: 'Pas de connexion Internet.' }; });
  }
  function money(n) { return (+n || 0).toLocaleString('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $'; }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dt(s) { return new Date(s + 'T12:00:00'); }
  function fmt(s, y) { if (!s) return ''; var d = dt(s); return d.getDate() + ' ' + MOIS[d.getMonth()] + (y === false ? '' : ' ' + d.getFullYear()); }
  function heure(h) { var p = (h || '').split(':'); return +p[0] + ' h' + (p[1] && p[1] !== '00' ? ' ' + p[1] : ''); }
  function ago(t) { var m = Math.round((Date.now() - t) / 60000); if (m < 1) return 'à l’instant'; if (m < 60) return 'il y a ' + m + ' min'; var h = Math.round(m / 60); return h < 24 ? 'il y a ' + h + ' h' : 'il y a ' + Math.round(h / 24) + ' j'; }
  function hhmm(t) { var d = new Date(+t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function recent(d) { return d >= iso(new Date(dt(D.today).getTime() - 30 * 86400000)); }
  function techs() { return D.users.filter(function (u) { return u.role === 'tech' && +u.actif; }); }
  function client(id) { return D.clients.find(function (c) { return +c.id === +id; }); }
  function unit(id) { return D.units.find(function (u) { return u.id === id; }); }
  var tt;
  function toast(m) {
    var t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = ico('check') + '<span>' + esc(m) + '</span>';
    requestAnimationFrame(function () { t.classList.add('on'); });
    clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('on'); }, 3200);
  }
  var actx = null;
  document.addEventListener('pointerdown', function () { if (!actx && (window.AudioContext || window.webkitAudioContext)) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } }, { once: true });
  function chime() { if (!actx) return; try { [660, 990].forEach(function (f, i) { var o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, actx.currentTime + i * .13); g.gain.linearRampToValueAtTime(.1, actx.currentTime + i * .13 + .02); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + i * .13 + .4); o.connect(g); g.connect(actx.destination); o.start(actx.currentTime + i * .13); o.stop(actx.currentTime + i * .13 + .45); }); } catch (e) {} }
  var bt;
  function banner(n) {
    var b = document.querySelector('.bn');
    if (!b) { b = document.createElement('div'); b.className = 'bn'; document.body.appendChild(b); }
    b.innerHTML = '<img src="/assets/img/logo/icon-192.png" alt=""><div><b>' + esc(n.title) + '</b><span>' + esc(n.text) + '</span></div>';
    requestAnimationFrame(function () { b.classList.add('on'); });
    b.onclick = function () { b.classList.remove('on'); go(n.go || 'aujourdhui'); };
    clearTimeout(bt); bt = setTimeout(function () { b.classList.remove('on'); }, 6000);
    chime();
  }

  /* ---------- connexion ---------- */
  function showLogin(note) {
    root.innerHTML = '<div class="bl"><div class="bl-c" id="blc"></div></div>';
    var c = document.getElementById('blc'), users = [], sel = null, pin = '', msg = note || '', busy = false;
    function draw(err) {
      var ad = users.filter(function (u) { return u.role === 'admin'; });
      if (!sel && ad[0]) sel = ad[0].id;
      c.innerHTML = '<div class="lg"><img src="/assets/img/logo/abe-logo.png" alt="ABE Climatisation Inc."></div><h1>Bureau ABE</h1><p>Planification, rapports, factures et équipe</p>' +
        '<div class="bl-who">' + ad.map(function (u) { return '<button type="button" data-u="' + u.id + '" class="' + (u.id === sel ? 'on' : '') + '">' + esc(u.prenom + ' ' + u.nom) + '</button>'; }).join('') + '</div>' +
        '<div class="bl-dots' + (err ? ' err' : '') + '">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (i < pin.length ? 'on' : '') + '"></i>'; }).join('') + '</div><p class="bl-msg">' + esc(msg) + '</p>' +
        '<div class="bl-pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button type="button" data-n="' + n + '">' + n + '</button>'; }).join('') + '<button type="button" class="gh" data-c>Code</button><button type="button" data-n="0">0</button><button type="button" class="gh" data-d aria-label="Effacer">' + ico('back') + '</button></div>' +
        '<p class="credit">Site conçu par <a href="https://tagvolt.com" style="color:inherit">TagVolt Agency</a></p>';
    }
    draw();
    api('users').then(function (j) { if (j.ok) { users = j.users; c.dataset.demo = j.demo ? 1 : 0; draw(); } else { msg = j.message; draw(); } });
    function key(k) {
      if (busy) return;
      if (k === 'c') { msg = c.dataset.demo === '1' ? 'Démonstration : NIP 0000' : 'NIP fourni par TagVolt à l’installation.'; draw(); return; }
      if (k === 'd') { pin = pin.slice(0, -1); draw(); return; }
      if (pin.length < 4) { pin += k; msg = ''; draw(); }
      if (pin.length === 4) {
        busy = true;
        api('login', { user_id: sel, pin: pin, role: 'admin' }).then(function (j) {
          busy = false; pin = '';
          if (!j.ok) { msg = j.message; draw(true); return; }
          TOK = j.token; try { localStorage.setItem('abe-btok', TOK); } catch (e) {}
          start();
        });
      }
    }
    c.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.u) { sel = +b.dataset.u; pin = ''; draw(); } else if (b.dataset.n) key(b.dataset.n); else if (b.hasAttribute('data-c')) key('c'); else if (b.hasAttribute('data-d')) key('d'); };
    document.onkeydown = function (e) { if (!document.getElementById('blc')) return; if (/^\d$/.test(e.key)) key(e.key); if (e.key === 'Backspace') key('d'); };
  }
  function logout() { TOK = null; try { localStorage.removeItem('abe-btok'); } catch (e) {} D = null; closeDw(); showLogin(); }

  /* ---------- squelette ---------- */
  var NAV = [['Aujourd’hui', null], ['aujourdhui', 'home', 'Vue du jour'], ['planning', 'cal', 'Planification'], ['messages', 'inbox', 'Messages'],
    ['Clients', null], ['clients', 'user', 'Clients'], ['entretiens', 'snow', 'Entretiens et rappels'], ['demandes', 'bell', 'Demandes par QR'],
    ['Argent', null], ['rapports', 'doc', 'Rapports reçus'], ['factures', 'tag', 'Factures'], ['soumissions', 'list', 'Soumissions'],
    ['Réglages', null], ['equipe', 'wrench', 'Équipe et comptes'], ['prix', 'box', 'Prix et stock']];
  function shell() {
    root.innerHTML = '<div class="bu-mbar"><button type="button" id="mb" aria-label="Menu">' + ico('list') + '</button><img src="/assets/img/logo/abe-logo.png" alt="ABE"><b id="bu-title">Bureau</b><button type="button" id="mn" aria-label="Messages">' + ico('bell') + '<span class="n" hidden></span></button></div>' +
      '<div class="bu-app"><aside class="bu-side" id="side"><a class="logo" href="/qrcode/bureau/"><img src="/assets/img/logo/abe-logo.png" alt="ABE Climatisation Inc."></a><nav>' +
      NAV.map(function (n) { return n[1] === null ? '<small>' + n[0] + '</small>' : '<a href="#' + n[0] + '" data-v="' + n[0] + '">' + ico(n[1]) + n[2] + '<span class="n" id="n-' + n[0] + '"></span></a>'; }).join('') +
      '</nav><span class="sp"></span><div class="foot"><div class="me"><i>' + esc(D.me.prenom[0]) + '</i><div>' + esc(D.me.prenom) + '<small>ABE Climatisation</small></div></div>' +
      '<button type="button" id="pushb">' + ico('bell') + 'Notifications sur cet appareil</button><a href="/qrcode/etiquettes/" target="_blank">' + ico('print') + 'Imprimer des étiquettes</a><a href="/qrcode/app/" target="_blank">' + ico('scan') + 'Application technicien</a>' +
      (D.demo ? '<button type="button" id="rst">' + ico('refresh') + 'Remettre la démo à zéro</button>' : '') + '<button type="button" id="lo">' + ico('logout') + 'Se déconnecter</button>' +
      '<p class="credit">Site conçu par <a href="https://tagvolt.com" target="_blank" rel="noopener">TagVolt Agency</a></p></div></aside><main class="bu-main" id="main"></main></div>';
    var side = document.getElementById('side');
    document.getElementById('mb').onclick = function () { side.classList.toggle('on'); };
    document.getElementById('mn').onclick = function () { go('messages'); };
    side.querySelectorAll('[data-v]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); side.classList.remove('on'); go(a.dataset.v); }; });
    document.getElementById('lo').onclick = function () { api('logout', {}); logout(); };
    document.getElementById('pushb').onclick = enablePush;
    var rs = document.getElementById('rst'); if (rs) rs.onclick = function () { if (!confirm('Remettre toutes les données de démonstration à zéro ?')) return; api('demo_reset', {}).then(function () { logout(); }); };
  }
  function badges() {
    var newReq = D.requests.filter(function (r) { return r.statut === 'nouvelle'; }).length;
    var msgs = D.team.reduce(function (a, t) { return a + t.unread; }, 0);
    var toBill = D.reports.filter(function (r) { return !r.facture_id; }).length;
    var late = D.units.filter(function (u) { return u.status === 'late' && !u.reminder; }).length;
    var set = { messages: msgs, demandes: newReq, rapports: toBill, entretiens: late };
    Object.keys(set).forEach(function (k) { var el = document.getElementById('n-' + k); if (el) el.textContent = set[k] || ''; });
    var mn = document.querySelector('#mn .n'); if (mn) { var n = msgs + newReq; mn.hidden = !n; mn.textContent = n; }
    var unread = D.notifs.filter(function (n) { return !+n.lu; }).length;
    if (navigator.setAppBadge) { try { unread ? navigator.setAppBadge(unread) : navigator.clearAppBadge(); } catch (e) {} }
  }
  function go(v, keep) {
    if (!D) return;
    if (!views[v]) v = 'aujourdhui';
    view = v;
    if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
    document.querySelectorAll('.bu-side [data-v]').forEach(function (a) { a.classList.toggle('on', a.dataset.v === v); });
    var mt = document.getElementById('bu-title'); if (mt) mt.textContent = (NAV.find(function (n) { return n[0] === v; }) || [0, 0, 'Bureau'])[2];
    var m = document.getElementById('main'); var st = window.scrollY;
    views[v](m);
    if (!keep) window.scrollTo(0, 0); else window.scrollTo(0, st);
    badges();
  }
  function top(title, sub, acts) { return '<div class="bu-top"><div><h1>' + title + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (acts ? '<div class="acts">' + acts + '</div>' : '') + '</div>'; }
  function on(sel, ev, fn, ctx) { (ctx || document).querySelectorAll(sel).forEach(function (el) { el.addEventListener(ev, function (e) { fn(el, e); }); }); }

  /* ---------- tiroir ---------- */
  function drawer(o) {
    closeDw(true);
    var bg = document.createElement('div'); bg.className = 'dw-bg';
    var d = document.createElement('aside'); d.className = 'dw'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML = '<div class="dw-h"><h2>' + o.title + (o.sub ? '<small>' + o.sub + '</small>' : '') + '</h2>' + (o.right || '') + '<button class="ib" type="button" data-x aria-label="Fermer">' + ico('x') + '</button></div><div class="dw-b">' + o.body + '</div>' + (o.foot ? '<div class="dw-f">' + o.foot + '</div>' : '');
    document.body.appendChild(bg); document.body.appendChild(d);
    requestAnimationFrame(function () { bg.classList.add('on'); d.classList.add('on'); });
    bg.onclick = function () { closeDw(); }; d.querySelector('[data-x]').onclick = function () { closeDw(); };
    return d;
  }
  function closeDw(now) {
    document.querySelectorAll('.dw,.dw-bg').forEach(function (el) { el.classList.remove('on'); if (now) el.remove(); else setTimeout(function () { el.remove(); }, 300); });
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDw(); });
  function printDw() { document.body.classList.add('printing'); setTimeout(function () { window.print(); document.body.classList.remove('printing'); }, 50); }
  function val(d, n) { var el = d.querySelector('[name="' + n + '"]'); if (!el) return ''; return el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.value.trim(); }
  function fld(n, l, v, t, extra) { return '<div class="fld"><label for="f-' + n + '">' + l + '</label><input id="f-' + n + '" name="' + n + '" type="' + (t || 'text') + '" value="' + esc(v == null ? '' : v) + '"' + (extra || '') + '></div>'; }
  function sel(n, l, opts, v) { return '<div class="fld"><label for="f-' + n + '">' + l + '</label><select id="f-' + n + '" name="' + n + '">' + opts.map(function (o) { var k = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(k) + '"' + (String(k) === String(v) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></div>'; }
  function area(n, l, v) { return '<div class="fld"><label for="f-' + n + '">' + l + '</label><textarea id="f-' + n + '" name="' + n + '" rows="3">' + esc(v || '') + '</textarea></div>'; }

  /* ---------- données ---------- */
  function load(silent) {
    return api('bureau').then(function (j) {
      if (!j.ok) { if (!silent) toast(j.message || 'Erreur'); return; }
      var first = !D; D = j;
      var unread = D.notifs.filter(function (n) { return !+n.lu; }).length;
      if (silent && unreadPrev >= 0 && unread > unreadPrev) { var n = D.notifs.find(function (x) { return !+x.lu; }); if (n) banner(n); }
      unreadPrev = unread;
      if (first) { shell(); go((location.hash || '#aujourdhui').slice(1)); }
      else if (silent) {
        var typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
        if (!document.querySelector('.dw') && !typing && view !== 'planning') go(view, true); else badges();
        if (view === 'messages' && thread && !typing) loadThread(thread, true);
      } else go(view, true);
    });
  }
  function start() {
    document.onkeydown = null;
    load().then(function () {
      if (!D) return;
      setInterval(function () { if (!document.hidden) load(true); }, 20000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) load(true); });
    });
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/qrcode/bureau/sw.js', { scope: '/qrcode/bureau/' }).catch(function () {});
    navigator.serviceWorker.addEventListener('message', function (e) { if (!e.data) return; if (e.data.type === 'push') load(true); if (e.data.type === 'go') go(e.data.go); });
  }
  window.addEventListener('hashchange', function () { var v = location.hash.slice(1); if (D && v !== view) go(v); });
  function b64ToU8(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); var raw = atob(s + '==='.slice((s.length + 3) % 4)); var a = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i); return a; }
  function enablePush() {
    if (!('Notification' in window) || !('PushManager' in window) || !('serviceWorker' in navigator)) return toast('Ce navigateur ne reçoit pas les notifications. Sur iPhone, installez d’abord la page sur l’écran d’accueil.');
    Notification.requestPermission().then(function (p) {
      if (p !== 'granted') return toast('Notifications refusées dans le navigateur.');
      Promise.all([navigator.serviceWorker.ready, api('vapid')]).then(function (r) { return r[0].pushManager.getSubscription().then(function (s) { return s || r[0].pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(r[1].key) }); }); })
        .then(function (sub) { return api('push_sub', { endpoint: sub.endpoint }); }).then(function () { api('push_test', {}); toast('Notifications activées sur cet appareil'); })
        .catch(function () { toast('Impossible d’activer les notifications ici.'); });
    });
  }

  /* =========================================================
     VUES
     ========================================================= */
  var views = {};

  /* ---------- Vue du jour ---------- */
  views.aujourdhui = function (m) {
    var d = new Date().toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' });
    var jobs = D.team.reduce(function (a, t) { return a.concat(t.jobs); }, []), done = jobs.filter(function (j) { return j.statut === 'done'; }).length;
    var toBill = D.reports.filter(function (r) { return !r.facture_id; });
    var unpaid = D.invoices.filter(function (f) { return f.statut !== 'payée'; });
    var newReq = D.requests.filter(function (r) { return r.statut === 'nouvelle'; });
    var late = D.units.filter(function (u) { return u.status === 'late'; });
    m.innerHTML = top('Bonjour ' + esc(D.me.prenom), d.charAt(0).toUpperCase() + d.slice(1), '<button class="btn btn--line" type="button" data-new-client>' + ico('user') + 'Nouveau client</button><button class="btn" type="button" data-new-job>' + ico('cal') + 'Nouveau rendez-vous</button>') +
      '<div class="kp"><a href="#planning"><b>' + done + ' / ' + jobs.length + '</b><span>visites faites aujourd’hui</span></a>' +
      '<a href="#rapports" class="' + (toBill.length ? 'warn' : '') + '"><b>' + toBill.length + '</b><span>rapports à facturer</span></a>' +
      '<a href="#factures"><b>' + money(unpaid.reduce(function (a, f) { return a + f.total; }, 0)).replace(',00', '') + '</b><span>' + unpaid.length + ' facture' + (unpaid.length > 1 ? 's' : '') + ' à encaisser</span></a>' +
      '<a href="#demandes" class="' + (newReq.length ? 'bad' : '') + '"><b>' + newReq.length + '</b><span>demandes de clients par QR</span></a>' +
      '<a href="#entretiens" class="' + (late.length ? 'warn' : '') + '"><b>' + late.length + '</b><span>entretiens en retard</span></a></div>' +
      '<div class="g2"><div>' +
        '<section class="pn"><div class="pn-h"><h2>' + ico('wrench') + 'Équipe sur le terrain</h2><span class="tag">' + D.team.length + ' technicien' + (D.team.length > 1 ? 's' : '') + '</span></div><div class="pn-b"><div class="tm2">' +
        (D.team.length ? D.team.map(function (t) {
          var c = t.cur, ck = t.clock, pc = t.jobs.length ? Math.round(t.done / t.jobs.length * 100) : 0;
          var st = c ? ({ route: 'En route vers ', site: 'Sur place chez ', todo: 'Prochain : ' }[c.statut] || '') + esc(c.site) + ' · ' + heure(c.heure) : (t.jobs.length ? 'Journée terminée' : 'Aucun rendez-vous aujourd’hui');
          return '<div class="tc"><i>' + esc(t.nom[0]) + '<em class="' + (ck && ck.in_t && !ck.out_t ? 'on' : '') + '"></em></i><div><b>' + esc(t.nom) + ' <small style="display:inline">· ' + esc(t.camion || '') + '</small></b><small>' + st + '</small><small>' + t.done + ' sur ' + t.jobs.length + ' visites' + (ck && ck.in_t ? ' · pointé à ' + hhmm(ck.in_t) : ' · pas encore pointé') + '</small><div class="pg"><i style="width:' + pc + '%"></i></div></div>' +
            '<div class="ac"><button class="ib" type="button" data-msg="' + t.id + '" aria-label="Écrire à ' + esc(t.nom) + '">' + ico('inbox') + (t.unread ? '<span class="n">' + t.unread + '</span>' : '') + '</button><button class="ib" type="button" data-plan="' + t.id + '" aria-label="Ajouter un rendez-vous">' + ico('cal') + '</button></div></div>';
        }).join('') : '<p class="pn-e">Ajoutez vos techniciens dans Équipe et comptes.</p>') + '</div></div></section>' +
        '<section class="pn"><div class="pn-h"><h2>' + ico('doc') + 'Rapports reçus</h2><a class="btn btn--line btn--sm" href="#rapports">Tout voir</a></div>' +
        (D.reports.length ? D.reports.slice(0, 6).map(repRow).join('') : '<p class="pn-e">Les rapports signés par les clients arrivent ici dès que le technicien termine.</p>') + '</section>' +
      '</div><div>' +
        (newReq.length ? '<section class="pn"><div class="pn-h"><h2>' + ico('bell') + 'Demandes à traiter</h2></div>' + newReq.slice(0, 4).map(reqRow).join('') + '</section>' : '') +
        '<section class="pn"><div class="pn-h"><h2>' + ico('bell') + 'Activité</h2>' + (D.notifs.some(function (n) { return !+n.lu; }) ? '<button class="btn btn--line btn--sm" type="button" data-readall>Tout marquer lu</button>' : '') + '</div>' +
        (D.notifs.length ? D.notifs.slice(0, 10).map(function (n) { return '<button class="rw" type="button" data-go="' + esc(n.go) + '" style="grid-template-columns:36px 1fr auto"><span class="ph0" style="width:36px;height:36px;border-radius:50%">' + ico(n.ico || 'bell') + '</span><span><b>' + esc(n.title) + '</b><small>' + esc(n.text) + '</small></span><span class="r"><small>' + ago(+n.t) + '</small>' + (!+n.lu ? '<span class="tag o">nouveau</span>' : '') + '</span></button>'; }).join('') : '<p class="pn-e">Rien de nouveau pour le moment.</p>') + '</section>' +
        (D.low.length ? '<section class="pn"><div class="pn-h"><h2>' + ico('box') + 'Stock bas dans les camions</h2></div><div class="tbw"><table class="tb"><tbody>' + D.low.map(function (l) { return '<tr><td>' + esc(l.prenom) + ' <small style="color:var(--sub)">' + esc(l.camion || '') + '</small></td><td>' + esc(l.nom) + '</td><td class="num"><span class="tag o">' + (+l.qty) + ' / min. ' + l.minimum + '</span></td></tr>'; }).join('') + '</tbody></table></div></section>' : '') +
      '</div></div>';
    bindRows(m);
    on('[data-msg]', 'click', function (b) { thread = +b.dataset.msg; go('messages'); }, m);
    on('[data-plan]', 'click', function (b) { jobForm({ tech_id: +b.dataset.plan, date: D.today }); }, m);
    on('[data-new-job]', 'click', function () { jobForm({ date: D.today }); }, m);
    on('[data-new-client]', 'click', function () { clientForm({}); }, m);
    on('[data-go]', 'click', function (b) { go(b.dataset.go); }, m);
    on('[data-readall]', 'click', function () { api('notifs_lu', {}).then(function () { load(); }); }, m);
  };
  function repRow(r) {
    return '<button class="rw" type="button" data-rep="' + r.id + '">' + (r.apres[0] || r.avant[0] ? '<img src="' + (r.apres[0] || r.avant[0]) + '" alt="" loading="lazy">' : '<span class="ph0">' + ico('doc') + '</span>') +
      '<span><span class="uid2">' + esc(r.no) + '</span><b>' + esc(r.site) + '</b><small>' + esc(r.type) + ' · ' + esc(r.tech) + ' · ' + fmt(r.date, false) + ' · ' + r.dur + ' min' + (r.note5 ? ' · ' + r.note5 + ' ★' : '') + '</small></span>' +
      '<span class="r">' + (r.facture_id ? '<span class="tag g">Facturé</span>' : (recent(r.date) ? '<span class="tag o">À facturer</span>' : '')) + (r.interne ? '<small>note interne</small>' : '') + '</span></button>';
  }
  function reqRow(r) {
    var u = unit(r.unit_id);
    return '<button class="rw" type="button" data-req="' + r.id + '" style="grid-template-columns:40px 1fr auto"><span class="ph0" style="width:40px;height:40px;border-radius:50%;background:#fbe6e5;color:var(--red)">' + ico('alert') + '</span><span><span class="uid2">' + esc(r.no) + ' · ' + esc(r.unit_id) + '</span><b>' + esc(r.nom) + (u ? ' · ' + esc(u.site) : '') + '</b><small>' + esc((r.symptoms || []).join(', ')) + '</small></span><span class="r">' +
      '<span class="tag ' + (r.statut === 'nouvelle' ? 'r' : r.statut === 'planifiée' ? 'o' : 'g') + '">' + esc(r.statut) + '</span><small>' + fmt(r.date, false) + '</small></span></button>';
  }
  function bindRows(m) {
    on('[data-rep]', 'click', function (b) { openReport(+b.dataset.rep); }, m);
    on('[data-req]', 'click', function (b) { openRequest(+b.dataset.req); }, m);
    on('[data-inv]', 'click', function (b) { openInvoice(+b.dataset.inv); }, m);
    on('[data-qt]', 'click', function (b) { openQuote(+b.dataset.qt); }, m);
    on('[data-cl]', 'click', function (b) { openClient(+b.dataset.cl); }, m);
  }

  /* ---------- Planification ---------- */
  views.planning = function (m) {
    var s = new Date(D.today + 'T12:00:00'); var dow = (s.getDay() + 6) % 7; s.setDate(s.getDate() - dow + wk * 7);
    var days = []; for (var i = 0; i < 7; i++) { var x = new Date(s); x.setDate(s.getDate() + i); days.push(iso(x)); }
    m.innerHTML = top('Planification', 'Semaine du ' + fmt(days[0], false) + ' au ' + fmt(days[6]), '<button class="btn btn--line" type="button" data-w="-1" aria-label="Semaine précédente">' + ico('back') + '</button><button class="btn btn--line" type="button" data-w="0">Cette semaine</button><button class="btn btn--line" type="button" data-w="1" aria-label="Semaine suivante" style="transform:scaleX(-1)">' + ico('back') + '</button><button class="btn" type="button" data-new-job>' + ico('cal') + 'Nouveau rendez-vous</button>') +
      '<section class="pn"><div class="pn-h"><div class="legend"><span><i style="background:#cfdcef"></i>Prévu</span><span><i style="background:var(--orange)"></i>En route ou sur place</span><span><i style="background:var(--green)"></i>Terminé</span></div><p style="margin:0;width:auto">Cliquez une case vide pour planifier, un rendez-vous pour le modifier. Le technicien est prévenu sur son téléphone.</p></div><div class="tbw" id="plw"><p class="pn-e">Chargement…</p></div></section>';
    on('[data-w]', 'click', function (b) { wk = +b.dataset.w === 0 ? 0 : wk + +b.dataset.w; views.planning(m); }, m);
    on('[data-new-job]', 'click', function () { jobForm({ date: days[0] < D.today && D.today <= days[6] ? D.today : days[0] }); }, m);
    api('planning', null, '&from=' + days[0] + '&to=' + days[6]).then(function (j) {
      if (!j.ok) return;
      var T = techs(), w = document.getElementById('plw');
      if (!w) return;
      if (innerWidth < 900) {
        if (days.indexOf(pDay) < 0) pDay = days.indexOf(D.today) > -1 ? D.today : days[0];
        w.innerHTML = '<div class="pd">' + days.map(function (d) { var x = dt(d); return '<button type="button" data-pd="' + d + '" class="' + (d === pDay ? 'on' : '') + (d === D.today ? ' td' : '') + '">' + x.toLocaleDateString('fr-CA', { weekday: 'short' }).replace('.', '') + '<b>' + x.getDate() + '</b></button>'; }).join('') + '</div>' +
          T.map(function (t) { var js = j.jobs.filter(function (x) { return +x.tech_id === +t.id && x.date === pDay; }); return '<div class="pt2"><h3>' + esc(t.prenom) + ' <small style="font-family:var(--fb);font-size:13px;color:var(--sub);font-weight:400">' + js.length + ' visite' + (js.length > 1 ? 's' : '') + '</small><button class="chip2" type="button" data-add="' + t.id + '">+ Ajouter</button></h3>' + js.map(function (x) { return '<button type="button" class="jb" data-job="' + x.id + '" data-st="' + x.statut + '" data-t="' + esc(x.type) + '"><b>' + heure(x.heure) + ' · ' + esc(x.type) + '</b>' + esc(x.site || '') + '</button>'; }).join('') + '</div>'; }).join('');
        on('[data-pd]', 'click', function (b) { pDay = b.dataset.pd; views.planning(m); }, w);
        on('[data-add]', 'click', function (b) { jobForm({ tech_id: +b.dataset.add, date: pDay }); }, w);
        on('.jb', 'click', function (b) { jobForm(j.jobs.find(function (y) { return +y.id === +b.dataset.job; })); }, w);
        return;
      }
      w.innerHTML = '<div class="pl"><div class="hd"></div>' + days.map(function (d) { var x = dt(d); return '<div class="hd' + (d === D.today ? ' td' : '') + '">' + x.toLocaleDateString('fr-CA', { weekday: 'short' }).replace('.', '') + '<b>' + x.getDate() + '</b></div>'; }).join('') +
        T.map(function (t) {
          return '<div class="who"><i>' + esc(t.prenom[0]) + '</i><span>' + esc(t.prenom) + '<small>' + esc(t.camion || '') + '</small></span></div>' + days.map(function (d) {
            var js = j.jobs.filter(function (x) { return +x.tech_id === +t.id && x.date === d; });
            return '<div class="cell" data-cell="' + t.id + '|' + d + '">' + js.map(function (x) { return '<button type="button" class="jb" data-job="' + x.id + '" data-st="' + x.statut + '" data-t="' + esc(x.type) + '"><b>' + heure(x.heure) + ' · ' + esc(x.type) + '</b>' + esc(x.site || '') + '</button>'; }).join('') + '</div>';
          }).join('');
        }).join('') + '</div>';
      on('.cell', 'click', function (c, e) { if (e.target.closest('.jb')) return; var p = c.dataset.cell.split('|'); jobForm({ tech_id: +p[0], date: p[1] }); }, w);
      on('.jb', 'click', function (b) { var x = j.jobs.find(function (y) { return +y.id === +b.dataset.job; }); jobForm(x); }, w);
    });
  };
  function jobForm(j) {
    j = j || {};
    var cid = j.client_id || (j.unit_id && unit(j.unit_id) ? unit(j.unit_id).client_id : '') || '';
    var d = drawer({ title: j.id ? 'Modifier le rendez-vous' : 'Nouveau rendez-vous', sub: j.id ? (j.statut === 'done' ? 'Terminé' : 'Le technicien sera prévenu du changement') : 'Le technicien le reçoit tout de suite sur son téléphone',
      body: sel('client_id', 'Client', [['', 'Choisir un client…']].concat(D.clients.map(function (c) { return [c.id, c.nom + (c.quartier ? ' · ' + c.quartier : '')]; })), cid) +
        '<div id="uw"></div>' +
        sel('tech_id', 'Technicien', techs().map(function (t) { return [t.id, t.prenom + ' ' + t.nom + (t.camion ? ' · ' + t.camion : '')]; }), j.tech_id) +
        '<div class="f2">' + fld('date', 'Date', j.date || D.today, 'date') + fld('heure', 'Heure', j.heure || '09:00', 'time', ' step="900"') + '</div>' +
        sel('type', 'Type de visite', TYPES, j.type || 'Entretien') + area('note', 'Note pour le technicien', j.note) +
        '<p style="font-size:13.5px;color:var(--sub)">Nouveau client ? <button type="button" class="chip2" data-nc>Créer la fiche</button></p>',
      foot: (j.id ? '<button class="btn btn--line" type="button" data-del style="flex:none;color:var(--red)">Supprimer</button>' : '') + '<button class="btn" type="button" data-save>' + ico('send') + (j.id ? 'Enregistrer' : 'Planifier et prévenir') + '</button>' });
    function units() {
      var c = val(d, 'client_id'), us = D.units.filter(function (u) { return +u.client_id === +c; });
      d.querySelector('#uw').innerHTML = sel('unit', 'Appareil', [['', us.length ? 'Choisir un appareil (facultatif)' : 'Aucun appareil enregistré']].concat(us.map(function (u) { return [u.id, u.id + ' · ' + u.type + ' ' + (u.marque || '')]; })), j.unit_id || '');
    }
    units(); d.querySelector('[name=client_id]').onchange = units;
    d.querySelector('[data-nc]').onclick = function () { clientForm({}, function (id) { jobForm(Object.assign({}, j, { client_id: id })); }); };
    d.querySelector('[data-save]').onclick = function () {
      var b = { id: j.id || 0, client_id: +val(d, 'client_id'), unit: val(d, 'unit'), tech_id: +val(d, 'tech_id'), date: val(d, 'date'), heure: val(d, 'heure'), type: val(d, 'type'), note: val(d, 'note') };
      if (!b.client_id) return toast('Choisissez un client');
      api('job_save', b).then(function (r) { if (!r.ok) return toast(r.message); closeDw(); toast('Rendez-vous enregistré · le technicien est prévenu'); load(); });
    };
    var del = d.querySelector('[data-del]'); if (del) del.onclick = function () { if (!confirm('Supprimer ce rendez-vous ? Le technicien sera prévenu.')) return; api('job_delete', { id: j.id }).then(function (r) { if (!r.ok) return toast(r.message); closeDw(); toast('Rendez-vous supprimé'); load(); }); };
  }

  /* ---------- Clients ---------- */
  var cq = '';
  views.clients = function (m) {
    m.innerHTML = top('Clients', D.clients.length + ' fiches · ' + D.units.length + ' appareils suivis', '<button class="btn" type="button" data-new-client>' + ico('user') + 'Nouveau client</button>') +
      '<section class="pn"><div class="pn-h"><div class="tools" style="width:100%"><label class="sch">' + ico('search') + '<input id="cq" placeholder="Nom, téléphone, rue, quartier…" value="' + esc(cq) + '"></label></div></div><div id="cl"></div></section>';
    function list() {
      var q = cq.toLowerCase(), L = D.clients.filter(function (c) { return !q || (c.nom + ' ' + (c.tel || '') + ' ' + (c.rue || '') + ' ' + (c.quartier || '')).toLowerCase().indexOf(q) > -1; });
      document.getElementById('cl').innerHTML = L.length ? '<div class="tbw"><table class="tb"><thead><tr><th>Client</th><th class="hide-m">Adresse</th><th class="hide-m">Téléphone</th><th class="num">Appareils</th></tr></thead><tbody>' + L.map(function (c) {
        var us = D.units.filter(function (u) { return +u.client_id === +c.id; }), late = us.some(function (u) { return u.status === 'late'; });
        return '<tr class="k" data-cl="' + c.id + '"><td><b>' + esc(c.nom) + '</b>' + (late ? ' <span class="tag o">entretien en retard</span>' : '') + '</td><td class="hide-m">' + esc(c.rue || '') + (c.quartier ? ', ' + esc(c.quartier) : '') + '</td><td class="hide-m">' + esc(c.tel || '') + '</td><td class="num">' + c.n_units + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="pn-e">Aucun client trouvé.</p>';
      bindRows(document.getElementById('cl'));
    }
    list();
    document.getElementById('cq').oninput = function (e) { cq = e.target.value; list(); };
    on('[data-new-client]', 'click', function () { clientForm({}); }, m);
  };
  function clientForm(c, after) {
    var d = drawer({ title: c.id ? 'Modifier la fiche' : 'Nouveau client', sub: c.id ? esc(c.nom) : 'Résidence ou commerce',
      body: fld('nom', 'Nom (résidence, commerce)', c.nom) + '<div class="f2">' + fld('tel', 'Téléphone', c.tel, 'tel') + fld('courriel', 'Courriel', c.courriel, 'email') + '</div>' +
        '<div class="f2">' + fld('rue', 'Adresse', c.rue) + fld('quartier', 'Ville ou quartier', c.quartier) + '</div>' + area('acces', 'Consignes d’accès (code, chien, stationnement)', c.acces) + area('notes', 'Notes internes', c.notes) +
        '<label class="fld" style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="consent_sms"' + (c.id ? (+c.consent_sms ? ' checked' : '') : ' checked') + ' style="width:20px;height:20px"> Le client accepte les rappels d’entretien par texto</label>',
      foot: '<button class="btn" type="button" data-save>' + ico('check') + 'Enregistrer</button>' });
    d.querySelector('[data-save]').onclick = function () {
      var b = { id: c.id || 0 }; ['nom', 'tel', 'courriel', 'rue', 'quartier', 'acces', 'notes', 'consent_sms'].forEach(function (k) { b[k] = val(d, k); });
      api('client_save', b).then(function (r) { if (!r.ok) return toast(r.message); toast('Fiche enregistrée'); load().then(function () { if (after) after(r.id); else openClient(r.id); }); });
    };
  }
  function openClient(id) {
    api('client', null, '&id=' + id).then(function (j) {
      if (!j.ok) return toast(j.message);
      var c = j.client;
      var d = drawer({ title: esc(c.nom), sub: esc((c.rue || '') + (c.quartier ? ', ' + c.quartier : '')),
        body: '<div class="kv2"><div><span>Téléphone</span><b>' + (c.tel ? '<a href="tel:' + esc(c.tel.replace(/[^\d+]/g, '')) + '">' + esc(c.tel) + '</a>' : '—') + '</b></div><div><span>Courriel</span><b>' + (c.courriel ? '<a href="mailto:' + esc(c.courriel) + '">' + esc(c.courriel) + '</a>' : '—') + '</b></div><div><span>Rappels par texto</span><b>' + (+c.consent_sms ? 'Acceptés' : 'Refusés') + '</b></div><div><span>Client depuis</span><b>' + (c.created ? new Date(+c.created).getFullYear() : '—') + '</b></div></div>' +
          (c.acces ? '<div class="sec2">Consignes d’accès</div><div class="note-i">' + esc(c.acces) + '</div>' : '') + (c.notes ? '<div class="sec2">Notes internes</div><p>' + esc(c.notes) + '</p>' : '') +
          '<div class="sec2">Appareils</div>' + (j.units.length ? j.units.map(function (u) { return '<div class="rw" style="cursor:default;padding:10px 0"><img src="' + u.photo + '" alt=""><span><span class="uid2">' + u.id + '</span><b>' + esc(u.type) + ' · ' + esc(u.marque || '') + ' ' + esc(u.modele || '') + '</b><small>Installé le ' + fmt(u.installed) + ' · prochain entretien ' + fmt(u.next) + '</small></span><span class="r"><span class="tag ' + (u.status === 'late' ? 'r' : u.status === 'soon' ? 'o' : 'g') + '">' + esc(u.statusLabel) + '</span><a class="chip2" style="display:inline-flex;align-items:center;text-decoration:none" href="/qrcode/a/?id=' + u.id + '" target="_blank">Carnet</a></span></div>'; }).join('') : '<p style="color:var(--sub)">Aucun appareil. Ajoutez-le ici ou le technicien l’activera en scannant une étiquette vierge.</p>') +
          '<button class="chip2" type="button" data-addu style="margin-top:6px">+ Ajouter un appareil</button>' +
          (j.jobs.length ? '<div class="sec2">Rendez-vous à venir</div>' + j.jobs.map(function (x) { return '<p>' + fmt(x.date) + ' à ' + heure(x.heure) + ' · ' + esc(x.type) + '</p>'; }).join('') : '') +
          '<div class="sec2">Historique</div>' + (j.reports.length ? j.reports.map(repRow).join('') : '<p style="color:var(--sub)">Aucune intervention.</p>') +
          (j.invoices.length ? '<div class="sec2">Factures</div>' + j.invoices.map(invRow).join('') : '') + (j.quotes.length ? '<div class="sec2">Soumissions</div>' + j.quotes.map(qtRow).join('') : ''),
        foot: '<button class="btn btn--line" type="button" data-edit>' + ico('pen') + 'Modifier</button><button class="btn" type="button" data-job>' + ico('cal') + 'Planifier une visite</button>' });
      d.querySelectorAll('.rw[data-rep]').forEach(function (b) { b.style.padding = '10px 0'; });
      bindRows(d);
      d.querySelector('[data-edit]').onclick = function () { clientForm(c); };
      d.querySelector('[data-job]').onclick = function () { jobForm({ client_id: c.id, date: D.today }); };
      d.querySelector('[data-addu]').onclick = function () { unitForm({ client_id: c.id }); };
    });
  }
  function unitForm(u) {
    var d = drawer({ title: 'Ajouter un appareil', sub: esc((client(u.client_id) || {}).nom || ''),
      body: sel('id', 'Étiquette QR', D.labels.length ? D.labels.map(function (l) { return [l, l + ' · vierge']; }) : [['', 'Aucune étiquette vierge']], D.labels[0]) +
        '<p style="font-size:13.5px;color:var(--sub);margin:-6px 0 12px">Ou tapez un autre numéro : <input name="id2" placeholder="ABE-0000" style="width:120px;border:1px solid var(--line);border-radius:4px;padding:4px 8px"></p>' +
        sel('type', 'Type', EQ, EQ[0]) + '<div class="f2">' + fld('marque', 'Marque', '') + fld('modele', 'Modèle', '') + '</div>' + fld('serie', 'Numéro de série', '') +
        '<div class="f2">' + fld('btu', 'BTU/h', '', 'number') + fld('refr', 'Réfrigérant', 'R-410A') + '</div><div class="f2">' + fld('installed', 'Date d’installation', D.today, 'date') + sel('freq', 'Entretien', [['12', 'Aux 12 mois'], ['6', 'Aux 6 mois'], ['24', 'Aux 24 mois']], '12') + '</div>',
      foot: '<button class="btn" type="button" data-save>' + ico('check') + 'Activer le carnet</button>' });
    d.querySelector('[data-save]').onclick = function () {
      var b = { client_id: u.client_id, id: val(d, 'id2') || val(d, 'id') }; ['type', 'marque', 'modele', 'serie', 'btu', 'refr', 'installed', 'freq'].forEach(function (k) { b[k] = val(d, k); }); b.btu = +b.btu; b.freq = +b.freq;
      api('unit_save', b).then(function (r) { if (!r.ok) return toast(r.message); toast('Carnet ' + r.id + ' activé'); load().then(function () { openClient(u.client_id); }); });
    };
  }

  /* ---------- Rapports ---------- */
  var rf = 'tous';
  views.rapports = function (m) {
    m.innerHTML = top('Rapports reçus', 'Chaque intervention signée par le client, avec photos, mesures et pièces · 30 derniers jours') +
      '<section class="pn"><div class="pn-h"><div class="tools">' + [['tous', 'Tous'], ['afacturer', 'À facturer'], ['factures', 'Facturés']].map(function (x) { return '<button class="chip2' + (rf === x[0] ? ' on' : '') + '" type="button" data-f="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></div><div id="rl"></div></section>';
    function list() {
      var L = D.reports.filter(function (r) { return rf === 'tous' || (rf === 'afacturer' ? !r.facture_id : !!r.facture_id); });
      document.getElementById('rl').innerHTML = L.length ? L.map(repRow).join('') : '<p class="pn-e">Aucun rapport.</p>';
      bindRows(document.getElementById('rl'));
    }
    list();
    on('[data-f]', 'click', function (b) { rf = b.dataset.f; m.querySelectorAll('[data-f]').forEach(function (x) { x.classList.toggle('on', x === b); }); list(); }, m);
  };
  function openReport(id) {
    var r = D.reports.find(function (x) { return x.id === id; });
    if (!r) { api('rapport_get', null, '&id=' + id).then(function (j) { if (j.ok) { D.reports.push(j.report); openReport(id); } else toast(j.message); }); return; }
    var M = r.mes || {}, mrow = [['hp', 'Haute pression', 'psi'], ['bp', 'Basse pression', 'psi'], ['tr', 'Air de retour', '°C'], ['ts', 'Air soufflé', '°C'], ['amp', 'Compresseur', 'A'], ['v', 'Tension', 'V']].filter(function (k) { return M[k[0]] !== undefined && M[k[0]] !== ''; });
    var parts = Object.keys(r.parts || {});
    var ph = r.avant.map(function (p) { return [p, r.type === 'Installation' ? 'Installation' : 'Avant']; }).concat(r.apres.map(function (p) { return [p, 'Après']; }));
    var d = drawer({ title: esc(r.site), sub: esc(r.no) + ' · ' + esc(r.type) + ' · ' + fmt(r.date),
      body: '<div class="kv2"><div><span>Technicien</span><b>' + esc(r.tech) + '</b></div><div><span>Arrivée · départ</span><b>' + esc(r.start) + ' · ' + esc(r.end || '') + ' (' + r.dur + ' min)</b></div><div><span>Appareil</span><b>' + esc(r.unit) + (r.u ? ' · ' + esc(r.u.type) : '') + '</b></div><div><span>Avis du client</span><b>' + (r.note5 ? '★★★★★'.slice(0, r.note5) + ' ' + r.note5 + ' sur 5' : '—') + '</b></div></div>' +
        (r.interne ? '<div class="sec2">Note interne du technicien</div><div class="note-i">' + esc(r.interne) + '</div>' : '') +
        (r.checks && r.checks.length ? '<div class="sec2">Points vérifiés</div><ul class="mini">' + r.checks.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' : '') +
        (mrow.length ? '<div class="sec2">Mesures</div><div class="kv2">' + mrow.map(function (k) { return '<div><span>' + k[1] + '</span><b>' + String(M[k[0]]).replace('.', ',') + ' ' + k[2] + '</b></div>'; }).join('') + '</div>' : '') +
        (parts.length ? '<div class="sec2">Pièces utilisées</div><ul class="mini">' + parts.map(function (p) { return '<li>' + r.parts[p] + ' × ' + esc(p) + '</li>'; }).join('') + '</ul>' : '') +
        (r.note ? '<div class="sec2">Note pour le client</div><p>' + esc(r.note) + '</p>' : '') + (r.reco && r.reco !== 'Aucune' ? '<div class="sec2">Recommandation</div><p><span class="tag o">' + esc(r.reco) + '</span></p>' : '') +
        (ph.length ? '<div class="sec2">Photos</div><div class="phg">' + ph.map(function (p) { return '<a href="' + p[0] + '" target="_blank" rel="noopener"><img src="' + p[0] + '" alt="" loading="lazy"><small>' + p[1] + '</small></a>'; }).join('') + '</div>' : '') +
        '<div class="sec2">Signature du client</div>' + (r.sig ? '<img class="sigi" src="' + r.sig + '" alt="Signature">' : '<p style="color:var(--sub)">Client absent.</p>'),
      foot: '<button class="btn btn--line" type="button" data-pr>' + ico('print') + 'Imprimer</button>' + (r.client_id ? '<button class="btn btn--line" type="button" data-cl="' + r.client_id + '">' + ico('user') + 'Fiche client</button>' : '') +
        (r.facture_id ? '<button class="btn btn--navy" type="button" data-inv="' + r.facture_id + '">' + ico('tag') + 'Voir la facture</button>' : '<button class="btn" type="button" data-bill>' + ico('tag') + 'Créer la facture</button>') });
    d.querySelector('[data-pr]').onclick = printDw;
    bindRows(d);
    var b = d.querySelector('[data-bill]'); if (b) b.onclick = function () { api('facture_creer', { report_id: r.id }).then(function (j) { if (!j.ok) return toast(j.message); toast('Facture ' + j.invoice.no + ' créée'); load().then(function () { openInvoice(j.invoice.id, true); }); }); };
  }

  /* ---------- Factures ---------- */
  var ff = 'tous';
  function invRow(f) {
    var late = f.statut !== 'payée' && f.echeance < D.today;
    return '<button class="rw" type="button" data-inv="' + f.id + '" style="grid-template-columns:40px 1fr auto"><span class="ph0" style="width:40px;height:40px;border-radius:50%">' + ico('tag') + '</span><span><span class="uid2">' + esc(f.no) + '</span><b>' + esc(f.client ? f.client.nom : '') + '</b><small>' + fmt(f.date) + (f.statut === 'payée' ? ' · payée le ' + fmt(f.paid_at, false) + ' (' + esc(f.mode) + ')' : ' · échéance ' + fmt(f.echeance, false)) + '</small></span><span class="r"><b>' + money(f.total) + '</b><span class="tag ' + (f.statut === 'payée' ? 'g' : late ? 'r' : 'o') + '">' + (late ? 'en retard' : esc(f.statut)) + '</span></span></button>';
  }
  views.factures = function (m) {
    var unpaid = D.invoices.filter(function (f) { return f.statut !== 'payée'; }), mo = D.today.slice(0, 7);
    var paidM = D.invoices.filter(function (f) { return f.statut === 'payée' && (f.paid_at || '').slice(0, 7) === mo; });
    m.innerHTML = top('Factures', 'Taxes calculées (TPS 5 %, TVQ 9,975 %), prêtes à imprimer ou à envoyer en PDF') +
      '<div class="kp kp3"><div class="warn"><b>' + money(unpaid.reduce(function (a, f) { return a + f.total; }, 0)) + '</b><span>à encaisser · ' + unpaid.length + ' facture' + (unpaid.length > 1 ? 's' : '') + '</span></div><div><b>' + money(paidM.reduce(function (a, f) { return a + f.total; }, 0)) + '</b><span>encaissé ce mois-ci</span></div><div><b>' + D.reports.filter(function (r) { return !r.facture_id; }).length + '</b><span>rapports pas encore facturés</span></div></div>' +
      '<section class="pn"><div class="pn-h"><div class="tools">' + [['tous', 'Toutes'], ['apayer', 'À payer'], ['payees', 'Payées']].map(function (x) { return '<button class="chip2' + (ff === x[0] ? ' on' : '') + '" type="button" data-f="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div><a class="btn btn--line btn--sm" href="#rapports">Facturer un rapport</a></div><div id="fl"></div></section>';
    function list() {
      var L = D.invoices.filter(function (f) { return ff === 'tous' || (ff === 'apayer' ? f.statut !== 'payée' : f.statut === 'payée'); });
      document.getElementById('fl').innerHTML = L.length ? L.map(invRow).join('') : '<p class="pn-e">Aucune facture. Ouvrez un rapport reçu et touchez « Créer la facture ».</p>';
      bindRows(document.getElementById('fl'));
    }
    list();
    on('[data-f]', 'click', function (b) { ff = b.dataset.f; m.querySelectorAll('[data-f]').forEach(function (x) { x.classList.toggle('on', x === b); }); list(); }, m);
  };
  function openInvoice(id, editing) {
    var f = D.invoices.find(function (x) { return x.id === id; }); if (!f) return;
    var lines = f.lines.map(function (l) { return l.slice(); }), edit = !!editing && f.statut !== 'payée';
    var c = f.client || {};
    function tot() { var s = lines.reduce(function (a, l) { return a + (+l[1] || 0) * (+l[2] || 0); }, 0); return { s: s, tps: s * .05, tvq: s * .09975, t: s * 1.14975 }; }
    function body() {
      var t = tot();
      return '<div class="inv"><div class="inv-h"><img src="/assets/img/logo/abe-logo.png" alt="ABE Climatisation"><div class="r"><b>Facture</b>' + esc(f.no) + '<br>Date : ' + fmt(f.date) + '<br>Échéance : ' + fmt(f.echeance) + '</div></div><div class="inv-b">' +
        '<div class="inv-to"><div><span>Facturé à</span><b>' + esc(c.nom || '') + '</b><br>' + esc(c.rue || '') + (c.quartier ? '<br>' + esc(c.quartier) : '') + (c.tel ? '<br>' + esc(c.tel) : '') + '</div><div><span>Émise par</span><b>ABE Climatisation Inc.</b><br>6199 boulevard Métropolitain Est<br>Saint-Léonard (Québec)<br>438 938-8530 · RBQ 5747-7218-01</div></div>' +
        '<table><thead><tr><th>Description</th><th class="num">Qté</th><th class="num">Prix</th><th class="num">Montant</th>' + (edit ? '<th></th>' : '') + '</tr></thead><tbody>' +
        lines.map(function (l, i) { return edit ? '<tr><td><input data-l="' + i + '" data-k="0" value="' + esc(l[0]) + '"></td><td class="num"><input class="q" type="number" step="0.5" min="0" data-l="' + i + '" data-k="1" value="' + l[1] + '"></td><td class="num"><input class="p" type="number" step="0.01" min="0" data-l="' + i + '" data-k="2" value="' + l[2] + '"></td><td class="num">' + money(l[1] * l[2]) + '</td><td><button class="rm" type="button" data-rm="' + i + '" aria-label="Retirer">×</button></td></tr>' : '<tr><td>' + esc(l[0]) + '</td><td class="num">' + String(l[1]).replace('.', ',') + '</td><td class="num">' + money(l[2]) + '</td><td class="num">' + money(l[1] * l[2]) + '</td></tr>'; }).join('') +
        '</tbody><tfoot><tr><td colspan="3" class="num">Sous-total</td><td class="num">' + money(t.s) + '</td></tr><tr><td colspan="3" class="num">TPS 5 %</td><td class="num">' + money(t.tps) + '</td></tr><tr><td colspan="3" class="num">TVQ 9,975 %</td><td class="num">' + money(t.tvq) + '</td></tr><tr class="g"><td colspan="3" class="num">Total</td><td class="num">' + money(t.t) + '</td></tr></tfoot></table>' +
        (edit ? '<div class="noprint" style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="chip2" type="button" data-addl>+ Ligne libre</button><select class="sel" data-addc><option value="">+ Depuis la liste de prix…</option>' + D.catalog.filter(function (x) { return +x.actif; }).map(function (x) { return '<option value="' + x.id + '">' + esc(x.nom) + ' · ' + money(x.prix) + '</option>'; }).join('') + '</select></div>' : '') +
        (f.statut === 'payée' ? '<p style="margin-top:18px"><span class="paid">PAYÉE</span> <span style="color:var(--sub);font-size:14px;margin-left:10px">le ' + fmt(f.paid_at) + ' · ' + esc(f.mode) + '</span></p>' : '<p style="margin-top:16px;font-size:13.5px;color:var(--sub)">Paiement par virement Interac à info@abeclimatisation.com, par carte ou par chèque à l’ordre d’ABE Climatisation Inc.</p>') +
        '</div><div class="inv-f">Merci de votre confiance. TPS et TVQ : numéros d’inscription à indiquer par ABE.</div></div>';
    }
    var d = drawer({ title: 'Facture ' + esc(f.no), sub: esc(c.nom || '') + ' · ' + money(f.total), body: '<div id="ib">' + body() + '</div>',
      foot: f.statut === 'payée' ? '<button class="btn btn--line" type="button" data-pr>' + ico('print') + 'Imprimer ou PDF</button>' + (c.courriel ? '<a class="btn btn--navy" href="mailto:' + esc(c.courriel) + '?subject=' + encodeURIComponent('Facture ' + f.no + ' · ABE Climatisation') + '">' + ico('send') + 'Courriel</a>' : '') :
        '<button class="btn btn--line" type="button" data-ed>' + ico('pen') + (edit ? 'Enregistrer les lignes' : 'Modifier') + '</button><button class="btn btn--line" type="button" data-pr>' + ico('print') + 'PDF</button><button class="btn" type="button" data-pay>' + ico('check') + 'Marquer payée</button>' });
    var ib = d.querySelector('#ib');
    function rebind() {
      ib.querySelectorAll('[data-l]').forEach(function (inp) { inp.onchange = function () { var l = lines[+inp.dataset.l]; l[+inp.dataset.k] = inp.dataset.k === '0' ? inp.value : +inp.value; ib.innerHTML = body(); rebind(); }; });
      ib.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = function () { lines.splice(+b.dataset.rm, 1); ib.innerHTML = body(); rebind(); }; });
      var al = ib.querySelector('[data-addl]'); if (al) al.onclick = function () { lines.push(['Main-d’œuvre', 1, 0]); ib.innerHTML = body(); rebind(); };
      var ac = ib.querySelector('[data-addc]'); if (ac) ac.onchange = function () { var x = D.catalog.find(function (y) { return +y.id === +ac.value; }); if (x) { lines.push([x.nom, 1, +x.prix]); ib.innerHTML = body(); rebind(); } };
    }
    rebind();
    d.querySelector('[data-pr]').onclick = printDw;
    var ed = d.querySelector('[data-ed]'); if (ed) ed.onclick = function () {
      if (!edit) { closeDw(true); openInvoice(id, true); return; }
      api('facture_maj', { id: f.id, lines: lines }).then(function (j) { if (!j.ok) return toast(j.message); toast('Facture mise à jour'); load().then(function () { openInvoice(id); }); });
    };
    var pay = d.querySelector('[data-pay]'); if (pay) pay.onclick = function () {
      var w = drawer({ title: 'Paiement reçu', sub: esc(f.no) + ' · ' + money(tot().t), body: sel('mode', 'Mode de paiement', ['Interac', 'Carte', 'Comptant', 'Chèque'], 'Interac'), foot: '<button class="btn" type="button" data-ok>' + ico('check') + 'Confirmer le paiement</button>' });
      w.querySelector('[data-ok]').onclick = function () { api('facture_payee', { id: f.id, mode: val(w, 'mode') }).then(function (j) { if (!j.ok) return toast(j.message); toast('Facture marquée payée'); load().then(function () { openInvoice(id); }); }); };
    };
  }

  /* ---------- Soumissions ---------- */
  function qtRow(q) { return '<button class="rw" type="button" data-qt="' + q.id + '" style="grid-template-columns:40px 1fr auto"><span class="ph0" style="width:40px;height:40px;border-radius:50%">' + ico('list') + '</span><span><span class="uid2">' + esc(q.no) + '</span><b>' + esc(q.site) + '</b><small>' + esc(q.tech) + ' · ' + fmt(q.date, false) + (q.signed ? ' · signée par le client' : '') + '</small></span><span class="r"><b>' + money(q.total) + '</b><span class="tag ' + ({ 'acceptée': 'g', 'refusée': 'r', 'facturée': 'n' }[q.statut] || 'o') + '">' + esc(q.statut) + '</span></span></button>'; }
  views.soumissions = function (m) {
    m.innerHTML = top('Soumissions', 'Préparées par les techniciens chez le client, signées sur l’écran') + '<section class="pn">' + (D.quotes.length ? D.quotes.map(qtRow).join('') : '<p class="pn-e">Les soumissions faites sur place arrivent ici.</p>') + '</section>';
    bindRows(m);
  };
  function openQuote(id) {
    var q = D.quotes.find(function (x) { return x.id === id; }); if (!q) return;
    var d = drawer({ title: 'Soumission ' + esc(q.no), sub: esc(q.site) + ' · ' + esc(q.tech),
      body: '<div class="inv"><div class="inv-h"><img src="/assets/img/logo/abe-logo.png" alt="ABE Climatisation"><div class="r"><b>Soumission</b>' + esc(q.no) + '<br>' + fmt(q.date) + '</div></div><div class="inv-b"><div class="inv-to"><div><span>Client</span><b>' + esc(q.site) + '</b><br>' + esc(q.quartier) + '</div><div><span>Appareil</span><b>' + esc(q.unit || '') + '</b></div></div>' +
        '<table><thead><tr><th>Travaux</th><th class="num">Qté</th><th class="num">Montant</th></tr></thead><tbody>' + q.lines.map(function (l) { return '<tr><td>' + esc(l[0]) + '</td><td class="num">' + l[1] + '</td><td class="num">' + money(l[1] * l[2]) + '</td></tr>'; }).join('') + '</tbody>' +
        '<tfoot><tr><td colspan="2" class="num">Sous-total</td><td class="num">' + money(q.sub) + '</td></tr><tr><td colspan="2" class="num">TPS et TVQ</td><td class="num">' + money(q.tps + q.tvq) + '</td></tr><tr class="g"><td colspan="2" class="num">Total</td><td class="num">' + money(q.total) + '</td></tr></tfoot></table>' +
        (q.note ? '<p style="margin-top:14px;font-size:14px">' + esc(q.note) + '</p>' : '') + '<div class="sec2" style="margin-top:18px">Accord du client</div>' + (q.sig ? '<img class="sigi" src="' + q.sig + '" alt="Signature">' : '<p style="color:var(--sub)">Pas encore signée.</p>') + '</div></div>',
      foot: '<button class="btn btn--line" type="button" data-pr>' + ico('print') + 'PDF</button>' + (q.statut === 'facturée' ? '' : (q.statut !== 'acceptée' ? '<button class="btn btn--line" type="button" data-st="acceptée">Acceptée</button><button class="btn btn--line" type="button" data-st="refusée" style="color:var(--red)">Refusée</button>' : '') + '<button class="btn" type="button" data-bill>' + ico('tag') + 'Facturer</button>') });
    d.querySelector('[data-pr]').onclick = printDw;
    d.querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () { api('quote_statut', { id: q.id, statut: b.dataset.st }).then(function () { toast('Soumission ' + b.dataset.st); closeDw(); load(); }); }; });
    var bl = d.querySelector('[data-bill]'); if (bl) bl.onclick = function () { api('facture_creer', { quote_id: q.id }).then(function (j) { if (!j.ok) return toast(j.message); toast('Facture ' + j.invoice.no + ' créée'); load().then(function () { openInvoice(j.invoice.id); }); }); };
  }

  /* ---------- Messages ---------- */
  views.messages = function (m) {
    var T = D.team; if (!thread && T[0]) thread = T[0].id;
    m.innerHTML = top('Messages', 'Écrivez à un technicien : il reçoit une notification sur son téléphone') +
      '<section class="pn ms"><div class="ms-l">' + T.map(function (t) { return '<button type="button" data-t="' + t.id + '" class="' + (t.id === thread ? 'on' : '') + '"><i>' + esc(t.nom[0]) + '</i><span><b>' + esc(t.nom.split(' ')[0]) + '</b><small>' + esc(t.camion || '') + '</small></span>' + (t.unread ? '<span class="n">' + t.unread + '</span>' : '<span></span>') + '</button>'; }).join('') + '</div>' +
      '<div class="ms-r"><div class="ms-t" id="mt2"><p class="pn-e">Chargement…</p></div><div class="quick" style="padding:8px 12px 0;display:flex;gap:6px;flex-wrap:wrap">' + ['Appelle-moi quand tu peux', 'Rendez-vous ajouté à ta journée', 'Le client a appelé, il t’attend', 'Pièce prête au bureau'].map(function (q) { return '<button class="chip2" type="button" data-q="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div>' +
      '<form class="ms-c" id="mf"><input id="mi" placeholder="Écrire un message…" autocomplete="off"><button type="submit" aria-label="Envoyer">' + ico('send') + '</button></form></div></section>';
    on('[data-t]', 'click', function (b) { thread = +b.dataset.t; views.messages(m); }, m);
    on('[data-q]', 'click', function (b) { send(b.dataset.q); }, m);
    document.getElementById('mf').onsubmit = function (e) { e.preventDefault(); var v = document.getElementById('mi').value.trim(); if (v) send(v); };
    function send(txt) { if (!thread) return; document.getElementById('mi').value = ''; api('message_bureau', { tech_id: thread, text: txt }).then(function (r) { if (!r.ok) return toast(r.message); loadThread(thread); }); }
    if (thread) loadThread(thread);
  };
  function loadThread(id, silent) {
    api('thread', null, '&tech=' + id).then(function (j) {
      var t = document.getElementById('mt2'); if (!t || !j.ok) return;
      var day = '';
      t.innerHTML = j.msgs.length ? j.msgs.map(function (x) { var d = new Date(+x.t).toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' }), s = ''; if (d !== day) { day = d; s = '<span class="ms-day">' + d + '</span>'; } return s + '<div class="bb' + (x.sender === 'bureau' ? ' me' : '') + '">' + (x.sender !== 'bureau' ? '<em>' + esc(x.who) + '</em>' : '') + esc(x.text) + '<small>' + hhmm(x.t) + '</small></div>'; }).join('') : '<p class="pn-e">Aucun message avec ce technicien.</p>';
      t.scrollTop = t.scrollHeight;
      var tm = D.team.find(function (x) { return x.id === id; }); if (tm && tm.unread) { tm.unread = 0; badges(); var b = document.querySelector('.ms-l [data-t="' + id + '"] .n'); if (b) b.remove(); }
    });
  }

  /* ---------- Demandes ---------- */
  views.demandes = function (m) {
    m.innerHTML = top('Demandes par QR', 'Envoyées par les clients en scannant l’étiquette de leur appareil') + '<section class="pn">' + (D.requests.length ? D.requests.map(reqRow).join('') : '<p class="pn-e">Aucune demande pour le moment.</p>') + '</section>';
    bindRows(m);
  };
  function openRequest(id) {
    var r = D.requests.find(function (x) { return +x.id === id; }); if (!r) return;
    var u = unit(r.unit_id) || {};
    var d = drawer({ title: esc(r.nom), sub: esc(r.no) + ' · ' + esc(r.unit_id) + ' · ' + fmt(r.date),
      body: '<div class="kv2"><div><span>Téléphone</span><b><a href="tel:' + esc((r.tel || '').replace(/[^\d+]/g, '')) + '">' + esc(r.tel) + '</a></b></div><div><span>Appareil</span><b>' + esc(u.type || '') + ' · ' + esc(u.site || '') + '</b></div></div>' +
        '<div class="sec2">Ce que le client constate</div><p>' + (r.symptoms || []).map(function (s) { return '<span class="tag o" style="margin:0 4px 4px 0">' + esc(s) + '</span>'; }).join('') + '</p>' + (r.message ? '<p style="margin-top:8px">' + esc(r.message) + '</p>' : '') +
        (r.statut === 'nouvelle' ? '<div class="sec2">Planifier la visite</div>' + sel('tech_id', 'Technicien', techs().map(function (t) { return [t.id, t.prenom + ' ' + t.nom]; }), '') + '<div class="f2">' + fld('date', 'Date', iso(new Date(dt(D.today).getTime() + 86400000)), 'date') + fld('heure', 'Heure', '09:00', 'time') + '</div>' : ''),
      foot: (u.client_id ? '<button class="btn btn--line" type="button" data-cl="' + u.client_id + '">' + ico('user') + 'Fiche</button>' : '') + (r.statut === 'nouvelle' ? '<button class="btn" type="button" data-plan>' + ico('cal') + 'Planifier et prévenir</button>' : r.statut === 'planifiée' ? '<button class="btn" type="button" data-done>' + ico('check') + 'Marquer terminée</button>' : '') });
    bindRows(d);
    var p = d.querySelector('[data-plan]'); if (p) p.onclick = function () { api('demande_statut', { id: r.id, statut: 'planifiée', tech_id: +val(d, 'tech_id'), date: val(d, 'date'), heure: val(d, 'heure') }).then(function (j) { if (!j.ok) return toast(j.message); closeDw(); toast('Visite planifiée · le technicien est prévenu'); load(); }); };
    var dn = d.querySelector('[data-done]'); if (dn) dn.onclick = function () { api('demande_statut', { id: r.id, statut: 'terminée' }).then(function () { closeDw(); load(); }); };
  }

  /* ---------- Entretiens et rappels ---------- */
  var ef = 'late', eSel = {};
  views.entretiens = function (m) {
    var cnt = function (s) { return D.units.filter(function (u) { return u.status === s; }).length; };
    m.innerHTML = top('Entretiens et rappels', 'Calculés selon la date du dernier entretien et la fréquence de chaque appareil') +
      '<section class="pn"><div class="pn-h"><div class="tools">' + [['late', 'En retard · ' + cnt('late')], ['soon', 'À prévoir · ' + cnt('soon')], ['ok', 'À jour · ' + cnt('ok')], ['', 'Tous']].map(function (x) { return '<button class="chip2' + (ef === x[0] ? ' on' : '') + '" type="button" data-f="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="tools"><button class="btn btn--line btn--sm" type="button" data-rem="Courriel">' + ico('send') + 'Rappel par courriel</button><button class="btn btn--sm" type="button" data-rem="Texto">' + ico('phone') + 'Rappel par texto</button></div></div><div class="tbw" id="el"></div></section>';
    function list() {
      var L = D.units.filter(function (u) { return !ef || u.status === ef; }).sort(function (a, b) { return a.dueIn - b.dueIn; });
      document.getElementById('el').innerHTML = L.length ? '<table class="tb"><thead><tr><th style="width:36px"><input type="checkbox" id="sa" aria-label="Tout choisir"></th><th>Étiquette</th><th>Client</th><th class="hide-m">Appareil</th><th>Prochain entretien</th><th class="hide-m">Dernier rappel</th><th></th></tr></thead><tbody>' + L.map(function (u) {
        return '<tr><td><input type="checkbox" data-s="' + u.id + '"' + (eSel[u.id] ? ' checked' : '') + '></td><td class="uid2">' + u.id + '</td><td><b>' + esc(u.site) + '</b><br><small style="color:var(--sub)">' + esc(u.quartier) + '</small></td><td class="hide-m">' + esc(u.type) + '</td><td><span class="tag ' + (u.status === 'late' ? 'r' : u.status === 'soon' ? 'o' : 'g') + '">' + fmt(u.next) + '</span></td><td class="hide-m">' + (u.reminder ? esc(u.reminder.canal) + ' · ' + fmt(u.reminder.date, false) : '—') + '</td><td><button class="chip2" type="button" data-pj="' + u.id + '">Planifier</button></td></tr>';
      }).join('') + '</tbody></table>' : '<p class="pn-e">Aucun appareil dans cette catégorie.</p>';
      var sa = document.getElementById('sa'); if (sa) sa.onchange = function () { L.forEach(function (u) { eSel[u.id] = sa.checked; }); list(); };
      on('[data-s]', 'change', function (c) { eSel[c.dataset.s] = c.checked; }, document.getElementById('el'));
      on('[data-pj]', 'click', function (b) { var u = unit(b.dataset.pj); jobForm({ client_id: u.client_id, unit_id: u.id, type: 'Entretien', date: D.today }); }, document.getElementById('el'));
    }
    list();
    on('[data-f]', 'click', function (b) { ef = b.dataset.f; eSel = {}; views.entretiens(m); }, m);
    on('[data-rem]', 'click', function (b) {
      var ids = Object.keys(eSel).filter(function (k) { return eSel[k]; });
      if (!ids.length) return toast('Cochez au moins un appareil');
      api('rappels', { ids: ids, canal: b.dataset.rem }).then(function (j) { if (!j.ok) return toast(j.message); eSel = {}; toast(j.n + ' rappel' + (j.n > 1 ? 's' : '') + ' enregistré' + (j.n > 1 ? 's' : '') + (b.dataset.rem === 'Texto' ? ' · envoi des textos à brancher (Twilio)' : '')); load(); });
    }, m);
  };

  /* ---------- Équipe et comptes ---------- */
  views.equipe = function (m) {
    m.innerHTML = top('Équipe et comptes', 'Chaque personne se connecte avec son prénom et un NIP de 4 chiffres', '<button class="btn" type="button" data-nu>' + ico('user') + 'Ajouter une personne</button>') +
      '<section class="pn"><div class="tbw"><table class="tb"><thead><tr><th>Nom</th><th>Rôle</th><th class="hide-m">Camion</th><th class="hide-m">Téléphone</th><th>Accès</th><th></th></tr></thead><tbody>' + D.users.map(function (u) {
        return '<tr><td><b>' + esc(u.prenom + ' ' + u.nom) + '</b></td><td>' + (u.role === 'admin' ? '<span class="tag n">Bureau</span>' : '<span class="tag">Technicien</span>') + '</td><td class="hide-m">' + esc(u.camion || '—') + '</td><td class="hide-m">' + esc(u.tel || '—') + '</td><td>' + (+u.actif ? '<span class="tag g">Actif</span>' : '<span class="tag r">Désactivé</span>') + '</td><td><button class="chip2" type="button" data-eu="' + u.id + '">Modifier</button></td></tr>';
      }).join('') + '</tbody></table></div></section>' +
      '<section class="pn"><div class="pn-h"><h2>' + ico('key') + 'Liens à donner à l’équipe</h2></div><div class="pn-b"><div class="kv2"><div><span>Application des techniciens</span><b>abeclimatisation.com/qrcode/app</b></div><div><span>Bureau</span><b>abeclimatisation.com/qrcode/bureau</b></div></div><p style="margin-top:10px;font-size:14px;color:var(--sub)">Sur le téléphone, ouvrir le lien dans Chrome (Android) ou Safari (iPhone), puis « Ajouter à l’écran d’accueil » pour l’installer et recevoir les notifications.</p></div></section>';
    on('[data-nu]', 'click', function () { userForm({ role: 'tech', actif: 1 }); }, m);
    on('[data-eu]', 'click', function (b) { userForm(D.users.find(function (u) { return +u.id === +b.dataset.eu; })); }, m);
  };
  function userForm(u) {
    var d = drawer({ title: u.id ? 'Modifier ' + esc(u.prenom) : 'Ajouter une personne', sub: u.id ? 'Laissez le NIP vide pour le garder' : 'Elle pourra se connecter tout de suite',
      body: '<div class="f2">' + fld('prenom', 'Prénom', u.prenom) + fld('nom', 'Nom', u.nom) + '</div>' + sel('role', 'Rôle', [['tech', 'Technicien (application terrain)'], ['admin', 'Bureau (cet espace)']], u.role) +
        '<div class="f2">' + fld('camion', 'Camion', u.camion) + fld('tel', 'Téléphone', u.tel, 'tel') + '</div>' + fld('pin', 'NIP de 4 chiffres', '', 'text', ' inputmode="numeric" maxlength="4" pattern="\\d{4}" autocomplete="off"') +
        (u.id ? '<label class="fld" style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="actif"' + (+u.actif ? ' checked' : '') + ' style="width:20px;height:20px"> Accès actif (décocher pour bloquer un ancien employé)</label>' : ''),
      foot: '<button class="btn" type="button" data-save>' + ico('check') + 'Enregistrer</button>' });
    d.querySelector('[data-save]').onclick = function () {
      var b = { id: u.id || 0 }; ['prenom', 'nom', 'role', 'camion', 'tel', 'pin'].forEach(function (k) { b[k] = val(d, k); }); b.actif = u.id ? val(d, 'actif') : 1;
      api('user_save', b).then(function (r) { if (!r.ok) return toast(r.message); closeDw(); toast('Compte enregistré'); load(); });
    };
  }

  /* ---------- Prix et stock ---------- */
  views.prix = function (m) {
    var row = function (c) { return '<tr class="k" data-ec="' + c.id + '"><td><b>' + esc(c.nom) + '</b>' + (+c.actif ? '' : ' <span class="tag r">retiré</span>') + '</td><td class="num">' + money(c.prix) + '</td>' + (c.sorte === 'piece' ? '<td class="num hide-m">' + c.minimum + ' ' + esc(c.unite || '') + '</td>' : '') + '</tr>'; };
    m.innerHTML = top('Prix et stock', 'Les techniciens utilisent ces prix pour les soumissions, et le bureau pour les factures', '<button class="btn" type="button" data-nc>' + ico('tag') + 'Ajouter un prix</button>') +
      '<div class="g2e"><section class="pn"><div class="pn-h"><h2>' + ico('wrench') + 'Travaux</h2></div><div class="tbw"><table class="tb"><tbody>' + D.catalog.filter(function (c) { return c.sorte === 'travail'; }).map(row).join('') + '</tbody></table></div></section>' +
      '<section class="pn"><div class="pn-h"><h2>' + ico('box') + 'Pièces</h2><p>Le minimum déclenche l’alerte de stock bas dans chaque camion.</p></div><div class="tbw"><table class="tb"><thead><tr><th>Pièce</th><th class="num">Prix</th><th class="num hide-m">Minimum</th></tr></thead><tbody>' + D.catalog.filter(function (c) { return c.sorte === 'piece'; }).map(row).join('') + '</tbody></table></div></section></div>';
    on('[data-nc]', 'click', function () { catForm({ sorte: 'travail', actif: 1 }); }, m);
    on('[data-ec]', 'click', function (b) { catForm(D.catalog.find(function (c) { return +c.id === +b.dataset.ec; })); }, m);
  };
  function catForm(c) {
    var d = drawer({ title: c.id ? 'Modifier le prix' : 'Ajouter un prix', sub: c.id ? esc(c.nom) : '',
      body: fld('nom', 'Nom', c.nom) + sel('sorte', 'Catégorie', [['travail', 'Travail'], ['piece', 'Pièce (suivie dans les camions)']], c.sorte) + '<div class="f2">' + fld('prix', 'Prix avant taxes ($)', c.prix, 'number', ' step="0.01" min="0"') + fld('unite', 'Unité (pièces)', c.unite) + '</div>' + fld('minimum', 'Minimum dans chaque camion', c.minimum || 0, 'number', ' min="0"') +
        (c.id ? '<label class="fld" style="display:flex;gap:10px;align-items:center"><input type="checkbox" name="actif"' + (+c.actif ? ' checked' : '') + ' style="width:20px;height:20px"> Disponible pour les soumissions et factures</label>' : ''),
      foot: '<button class="btn" type="button" data-save>' + ico('check') + 'Enregistrer</button>' });
    d.querySelector('[data-save]').onclick = function () {
      var b = { id: c.id || 0, nom: val(d, 'nom'), sorte: val(d, 'sorte'), prix: +val(d, 'prix'), unite: val(d, 'unite'), minimum: +val(d, 'minimum'), actif: c.id ? val(d, 'actif') : 1 };
      api('catalog_save', b).then(function (r) { if (!r.ok) return toast(r.message); closeDw(); toast('Prix enregistré'); load(); });
    };
  }

  /* ---------- départ ---------- */
  if (TOK) start(); else showLogin();
})();
