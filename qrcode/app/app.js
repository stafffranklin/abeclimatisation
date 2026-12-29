/* =========================================================
   ABE Technicien · application des techniciens (PWA)
   Démonstration : données fictives, enregistrées dans le
   navigateur. Réalisé par TagVolt Agency.
   ========================================================= */
(function () {
  'use strict';
  var Q = window.ABEQR, esc = Q.esc, ico = Q.ico;
  var KEY = 'abe-app-v1';
  var IMG = '/assets/img/realisations/';
  var DEMO_PH = ['nettoyage-climatiseur-entretien.webp', 'technicien-entretien-climatiseur.webp', 'unite-exterieure-vue-dessus-720.webp', 'climatiseur-mural-interieur-blanc-720.webp', 'thermopompe-gree-mur-brique-720.webp'];
  var TECHS = [{ id: 'jb', nom: 'Jonathan B.', pre: 'Jonathan' }, { id: 'kl', nom: 'Kevin L.', pre: 'Kevin' }, { id: 'sm', nom: 'Samuel M.', pre: 'Samuel' }];
  var JOBS = [
    { id: 'J1', time: '8 h 30', unit: 'ABE-0418', type: 'Entretien', note: 'Entretien annuel en retard, le client a été relancé.', tel: '514 555-0131' },
    { id: 'J2', time: '10 h 30', unit: 'ABE-0416', type: 'Réparation', note: 'Cliquetis au démarrage (demande R-1027 reçue par QR).', tel: '514 555-0187' },
    { id: 'J3', time: '13 h 30', unit: 'ABE-0413', type: 'Entretien', note: 'Entretien annuel, filtre 16×25×1 à prévoir.', tel: '514 555-0164' },
    { id: 'J4', time: '15 h 30', unit: 'ABE-0601', type: 'Installation', site: 'Résidence Nguyen', quartier: 'Anjou', rue: 'rue Bélanger', note: 'Thermopompe murale 12 000 BTU. Coller et activer l’étiquette ABE-0601.', tel: '514 555-0119' }
  ];
  var PARTS = [['Filtre 16×25×1', 'unité'], ['Condensateur de démarrage', 'unité'], ['Contacteur', 'unité'], ['Sonde de température', 'unité'], ['Télécommande', 'unité'], ['Réfrigérant R-410A', 'lb'], ['Réfrigérant R-32', 'lb'], ['Pompe de condensat', 'unité'], ['Tuyau de drain', 'pi']];
  var RECOS = ['Aucune', 'Entretien aux 6 mois', 'Remplacer le filtre au prochain passage', 'Prévoir le remplacement d’une pièce', 'Soumission à préparer'];

  /* ---------- stockage ---------- */
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Mémoire du téléphone pleine : retirez quelques photos'); } }
  var S = load(); S.jobs = S.jobs || {}; S.reports = S.reports || seedReports();
  function seedReports() {
    return [{ no: 'INT-' + Q.at(-1).replace(/-/g, '') + '-03', date: Q.at(-1), start: '14:05', end: '15:02', dur: 57, tech: 'Jonathan B.', unit: 'ABE-0419', site: 'Résidence Morin', quartier: 'Rivière-des-Prairies', type: 'Entretien',
      checks: Q.checklist.slice(), mes: { hp: '318', bp: '112', tr: '22', ts: '11', amp: '6.8', v: '238' }, parts: { 'Filtre 16×25×1': 1 },
      avant: [IMG + DEMO_PH[2]], apres: [IMG + DEMO_PH[0]], note: 'Entretien complet. Unité extérieure dégagée, drain nettoyé.', reco: 'Aucune', sig: null, synced: true }];
  }

  var ap = document.getElementById('ap');
  var isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  var fine = matchMedia('(pointer:fine)').matches;
  var Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  var deferredInstall = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; });

  ap.innerHTML =
    '<div class="ap-splash" id="splash"><div class="mk"><img src="/assets/img/logo/icon-192.png" alt=""></div><small>ABE Technicien</small></div>' +
    '<div class="ap-login" id="login" hidden></div>' +
    '<div id="off" class="offline-b" hidden>Zone sans réseau : les rapports seront envoyés au retour du réseau</div>' +
    '<header class="ap-hd safe-top" id="hd"></header><main class="ap-main" id="main"></main>' +
    '<nav class="ap-tabs" id="tabs">' +
      tab('today', 'home', 'Journée') + tab('units', 'list', 'Appareils') +
      '<button class="scan" type="button" data-tab="scan" aria-label="Scanner une étiquette"><span>' + ico('scan') + '</span></button>' +
      tab('reports', 'doc', 'Rapports') + tab('profile', 'user', 'Profil') + '</nav>';
  function tab(id, i, l) { return '<button type="button" data-tab="' + id + '">' + ico(i) + l + '</button>'; }

  var hd = document.getElementById('hd'), main = document.getElementById('main'), tabs = document.getElementById('tabs');
  var current = 'today', sheets = [];

  /* ---------- outils ---------- */
  var tt;
  function toast(m) {
    var t = ap.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); ap.appendChild(t); }
    t.style.position = 'absolute'; t.style.bottom = '96px';
    t.innerHTML = ico('check') + '<span>' + m + '</span>';
    requestAnimationFrame(function () { t.classList.add('on'); });
    clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('on'); }, 3000);
  }
  function buzz() { if (navigator.vibrate) navigator.vibrate(30); }
  function tech() { return TECHS.find(function (t) { return t.id === S.tech; }) || TECHS[0]; }
  function jobUnit(j) { return Q.get(j.unit) || { id: j.unit, site: j.site, quartier: j.quartier, rue: j.rue, type: 'Thermopompe murale', marque: '', modele: '', photo: IMG + 'thermopompe-gree-support-toiture-720.webp', blank: true }; }
  function hhmm(d) { d = d || new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function offline() { return !!S.offline || !navigator.onLine; }
  function maps(u) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent((u.rue || '') + ', ' + (u.quartier || '') + ', QC'); }
  function shrink(file, cb) {
    var r = new FileReader();
    r.onload = function () { var img = new Image(); img.onload = function () { var s = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', .72)); }; img.src = r.result; };
    r.readAsDataURL(file);
  }

  /* ---------- démarrage ---------- */
  setTimeout(function () {
    document.getElementById('splash').classList.add('out');
    if (!S.tech) showLogin(); else go('today');
  }, 1100);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/qrcode/app/sw.js', { scope: '/qrcode/app/' }).catch(function () {});
  window.addEventListener('online', syncNow); window.addEventListener('offline', function () { refreshOff(); });

  function showLogin() {
    var L = document.getElementById('login'), sel = 'jb', pin = '';
    L.hidden = false;
    function draw(err) {
      L.innerHTML = '<div class="logo"><img src="/assets/img/logo/abe-logo.png" alt="ABE Climatisation Inc."></div><h1>ABE Technicien</h1><p>Choisissez votre profil et entrez votre NIP</p>' +
        '<div class="who">' + TECHS.map(function (t) { return '<button type="button" data-t="' + t.id + '" class="' + (t.id === sel ? 'on' : '') + '"><i>' + t.pre[0] + '</i>' + t.pre + '</button>'; }).join('') + '</div>' +
        '<div class="dots' + (err ? ' err' : '') + '">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (i < pin.length ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
        '<div class="pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button type="button" data-n="' + n + '">' + n + '</button>'; }).join('') + '<span></span><button type="button" data-n="0">0</button><button type="button" class="ghost" data-del>Effacer</button></div>' +
        '<p class="hint">Version de démonstration · données fictives<br>NIP : n’importe quels 4 chiffres</p>';
    }
    draw();
    L.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return; buzz();
      if (b.dataset.t) { sel = b.dataset.t; draw(); return; }
      if (b.hasAttribute('data-del')) { pin = pin.slice(0, -1); draw(); return; }
      if (b.dataset.n != null && pin.length < 4) { pin += b.dataset.n; draw(); }
      if (pin.length === 4) { setTimeout(function () { S.tech = sel; save(); L.hidden = true; go('today'); toast('Bonjour ' + tech().pre); }, 220); }
    };
  }

  tabs.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (!b) return; buzz(); if (b.dataset.tab === 'scan') openCam(); else go(b.dataset.tab); });

  function go(t) {
    current = t;
    tabs.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === t); });
    refreshOff();
    ({ today: vToday, units: vUnits, reports: vReports, profile: vProfile })[t]();
    main.scrollTop = 0;
  }
  function header(title, sub, right) {
    hd.innerHTML = '<div class="row"><div style="flex:1"><h1>' + title + '</h1>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>' + (right || '<button class="av" type="button" data-prof>' + tech().pre[0] + '</button>') + '</div>' +
      '<span class="sync' + (offline() ? ' off' : '') + '">' + (offline() ? 'Hors ligne · ' + pending() + ' en attente' : 'Synchronisé avec le bureau') + '</span>';
    var p = hd.querySelector('[data-prof]'); if (p) p.onclick = function () { go('profile'); };
  }
  function pending() { return S.reports.filter(function (r) { return !r.synced; }).length; }
  function refreshOff() { document.getElementById('off').hidden = !offline(); }
  function syncNow() {
    var n = pending(); if (!n || offline()) { refreshOff(); return; }
    S.reports.forEach(function (r) { r.synced = true; }); save(); refreshOff();
    toast(n + ' rapport' + (n > 1 ? 's' : '') + ' envoyé' + (n > 1 ? 's' : '') + ' au bureau');
    if (!sheets.length) go(current);
  }

  /* ---------- Journée ---------- */
  function vToday() {
    var d = new Date().toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' });
    header('Bonjour ' + tech().pre, d.charAt(0).toUpperCase() + d.slice(1));
    var done = JOBS.filter(function (j) { return S.jobs[j.id] === 'done'; }).length;
    var next = JOBS.find(function (j) { return S.jobs[j.id] !== 'done'; });
    var mins = S.reports.filter(function (r) { return r.date === Q.today; }).reduce(function (a, r) { return a + r.dur; }, 0);
    var html = installBanner() +
      '<div class="stats"><div><b>' + JOBS.length + '</b><span>visites</span></div><div><b>' + done + '</b><span>terminées</span></div><div><b>' + (mins >= 60 ? Math.floor(mins / 60) + ' h ' + String(mins % 60).padStart(2, '0') : mins + ' min') + '</b><span>sur place</span></div></div>';
    if (next) {
      var u = jobUnit(next), st = S.jobs[next.id] || 'todo';
      var btn = { todo: ico('nav') + 'Je suis en route', route: ico('clock') + 'Arrivé · démarrer l’intervention', site: ico('wrench') + 'Reprendre l’intervention' }[st];
      html += '<div class="sec-t">Prochain rendez-vous <small>' + next.time + '</small></div>' +
        '<div class="nxt"><div class="ph" style="background-image:url(' + u.photo + ')"><span>' + next.type + ' · ' + next.unit + '</span></div><div class="in"><h2>' + esc(u.site) + '</h2><p>' + esc(u.rue) + ', ' + esc(u.quartier) + '</p>' +
        '<div class="tags"><span>' + esc(u.type) + (u.marque ? ' · ' + esc(u.marque) : '') + '</span>' + (u.status ? '<span>' + esc(u.statusLabel) + '</span>' : '<span>Nouvelle étiquette</span>') + '</div>' +
        '<p style="margin-top:10px;font-size:13.5px">' + esc(next.note) + '</p>' +
        '<div class="acts"><a href="' + maps(u) + '" target="_blank" rel="noopener">' + ico('nav') + 'Itinéraire</a><a href="tel:' + next.tel.replace(/\s/g, '') + '">' + ico('phone') + 'Appeler</a><button type="button" data-unit="' + next.unit + '">' + ico('tag') + 'Fiche</button></div>' +
        '<button class="btn go" type="button" data-step="' + next.id + '">' + btn + '</button></div></div>';
    } else {
      html += '<div class="card" style="text-align:center;margin-top:16px"><div class="ok-box"><div class="big">' + ico('check') + '</div><h3>Journée terminée</h3><p>Tous les rapports sont envoyés. Bonne soirée.</p></div></div>';
    }
    html += '<div class="sec-t">Journée <small>' + done + ' sur ' + JOBS.length + '</small></div>' + JOBS.map(function (j) {
      var u = jobUnit(j), st = S.jobs[j.id] || 'todo';
      return '<button class="job' + (st === 'done' ? ' done' : '') + '" type="button" data-unit="' + j.unit + '"><span class="t">' + j.time + '</span><span><strong>' + esc(u.site) + '</strong><span>' + j.type + ' · ' + esc(u.quartier) + '</span></span><span class="st ' + st + '">' + { todo: 'À faire', route: 'En route', site: 'Sur place', done: 'Terminé' }[st] + '</span></button>';
    }).join('');
    main.innerHTML = '<div class="ap-view">' + html + '</div>';
    bindCommon();
    var sb = main.querySelector('[data-step]');
    if (sb) sb.onclick = function () {
      buzz(); var j = JOBS.find(function (x) { return x.id === sb.dataset.step; }), st = S.jobs[j.id] || 'todo';
      if (st === 'todo') { S.jobs[j.id] = 'route'; save(); vToday(); toast('Texto envoyé au client : « ' + tech().pre + ' d’ABE est en route »'); }
      else { S.jobs[j.id] = 'site'; save(); startWork({ job: j, unit: j.unit, type: j.type }); }
    };
  }
  function installBanner() {
    if (isStandalone || S.noInstall) return '';
    return '<div class="install"><img src="/assets/img/logo/icon-192.png" alt=""><div><b>Installer ABE Technicien</b>Icône sur l’écran d’accueil, plein écran, fonctionne sans réseau.</div><button type="button" data-install>Installer</button></div>';
  }
  function bindCommon() {
    main.querySelectorAll('[data-unit]').forEach(function (b) { b.onclick = function () { buzz(); openUnit(b.dataset.unit); }; });
    var ib = main.querySelector('[data-install]'); if (ib) ib.onclick = install;
  }
  function install() {
    if (deferredInstall) { deferredInstall.prompt(); deferredInstall.userChoice.then(function () { deferredInstall = null; }); return; }
    if (/iphone|ipad/i.test(navigator.userAgent)) toast('Touchez Partager, puis « Sur l’écran d’accueil »');
    else toast('Menu du navigateur → « Installer l’application » ou « Ajouter à l’écran d’accueil »');
  }

  /* ---------- Appareils ---------- */
  var uFilter = '', uQuery = '';
  function vUnits() {
    header('Appareils', Q.all().length + ' carnets actifs');
    main.innerHTML = '<div class="ap-view"><label class="searchbar">' + ico('search') + '<input id="uq" placeholder="Client, quartier, numéro…" value="' + esc(uQuery) + '"></label>' +
      '<div class="filters">' + [['', 'Tous'], ['late', 'En retard'], ['soon', 'À prévoir'], ['ok', 'À jour']].map(function (f) { return '<button type="button" data-f="' + f[0] + '" class="' + (uFilter === f[0] ? 'on' : '') + '">' + f[1] + '</button>'; }).join('') + '</div><div id="ul"></div></div>';
    function list() {
      var L = Q.all().filter(function (u) { return (!uFilter || u.status === uFilter) && (!uQuery || (u.id + u.site + u.quartier + u.type + u.marque).toLowerCase().indexOf(uQuery.toLowerCase()) > -1); }).sort(function (a, b) { return a.dueIn - b.dueIn; });
      document.getElementById('ul').innerHTML = L.map(function (u) {
        return '<button class="list-i" type="button" data-unit="' + u.id + '"><img src="' + u.photo + '" alt=""><span><span class="uid">' + u.id + '</span><strong>' + esc(u.site) + '</strong><span>' + esc(u.type) + ' · ' + esc(u.quartier) + '</span></span><span class="pill pill--' + u.status + '">' + Q.fmt(u.next, { day: 'numeric', month: 'short' }) + '</span></button>';
      }).join('') || '<p class="empty">Aucun appareil trouvé.</p>';
      bindCommon();
    }
    list();
    document.getElementById('uq').oninput = function (e) { uQuery = e.target.value; list(); };
    main.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { uFilter = b.dataset.f; main.querySelectorAll('[data-f]').forEach(function (x) { x.classList.toggle('on', x === b); }); list(); }; });
  }

  /* ---------- Rapports ---------- */
  function vReports() {
    header('Rapports', S.reports.length + ' rapport' + (S.reports.length > 1 ? 's' : ''));
    main.innerHTML = '<div class="ap-view">' + (S.reports.length ? S.reports.map(function (r, i) {
      return '<button class="list-i" type="button" data-rep="' + i + '"><img src="' + (r.apres[0] || r.avant[0] || '/assets/img/logo/icon-192.png') + '" alt=""><span><span class="uid">' + r.no + '</span><strong>' + esc(r.site) + '</strong><span>' + r.type + ' · ' + Q.fmtShort(r.date) + ' · ' + r.dur + ' min</span></span><span class="st ' + (r.synced ? 'done' : 'route') + '">' + (r.synced ? 'Envoyé' : 'En attente') + '</span></button>';
    }).join('') : '<p class="empty">Les rapports terminés apparaissent ici.</p>') + '</div>';
    main.querySelectorAll('[data-rep]').forEach(function (b) { b.onclick = function () { openReport(S.reports[+b.dataset.rep]); }; });
  }

  /* ---------- Profil ---------- */
  function vProfile() {
    var t = tech(), mine = S.reports.filter(function (r) { return r.tech === t.nom; });
    header('Profil', 'ABE Climatisation', ' ');
    main.innerHTML = '<div class="ap-view"><div class="prof"><i>' + t.pre[0] + '</i><h2>' + t.nom + '</h2><p>Technicien · ABE Climatisation</p></div>' +
      '<div class="stats" style="margin:14px 0 18px"><div><b>' + mine.length + '</b><span>rapports</span></div><div><b>' + mine.reduce(function (a, r) { return a + r.avant.length + r.apres.length; }, 0) + '</b><span>photos</span></div><div><b>' + Math.round(mine.reduce(function (a, r) { return a + r.dur; }, 0) / 6) / 10 + ' h</b><span>sur place</span></div></div>' +
      '<div class="menu">' +
        '<label>' + ico('refresh') + 'Simuler une zone sans réseau<input type="checkbox" id="offt"' + (S.offline ? ' checked' : '') + '><span class="sw"></span></label>' +
        '<button type="button" data-install>' + ico('home') + 'Installer sur l’écran d’accueil<span class="r">' + (isStandalone ? 'installée' : '') + '</span></button>' +
        '<a href="/qrcode/tableau/">' + ico('list') + 'Tableau de bord du bureau<span class="r">' + ico('chev') + '</span></a>' +
        '<a href="/qrcode/etiquettes/">' + ico('tag') + 'Étiquettes à imprimer<span class="r">' + ico('chev') + '</span></a>' +
        '<button type="button" id="rst">' + ico('undo') + 'Réinitialiser la démo</button>' +
        '<button type="button" id="lo">' + ico('logout') + 'Se déconnecter</button>' +
      '</div><p class="empty" style="padding-top:18px">ABE Technicien · version de démonstration<br>Conçu par TagVolt Agency</p></div>';
    bindCommon();
    document.getElementById('offt').onchange = function (e) { S.offline = e.target.checked; save(); if (!S.offline) syncNow(); refreshOff(); header('Profil', 'ABE Climatisation', ' '); toast(S.offline ? 'Mode sans réseau : tout continue de fonctionner' : 'Réseau retrouvé'); };
    document.getElementById('rst').onclick = function () { localStorage.removeItem(KEY); Q.reset(); location.reload(); };
    document.getElementById('lo').onclick = function () { S.tech = null; save(); showLogin(); };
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
    if (!sheets.length) go(current);
  }
  function closeAll() { sheets.slice().forEach(function (s) { s.remove(); }); sheets = []; go(current); }

  function openUnit(id) {
    if (Q.isBlank(id)) return openBlank(id);
    var u = Q.get(id); if (!u) return toast('Code non reconnu');
    var ICO = { Installation: 'home', Entretien: 'wrench', 'Réparation': 'alert', Inspection: 'search' };
    var el = sheet({ title: esc(u.site), sub: u.id + ' · ' + esc(u.quartier),
      body: '<div class="nxt" style="margin-bottom:12px"><div class="ph" style="background-image:url(' + u.photo + ');height:150px"><span>' + esc(u.type) + '</span></div><div class="in"><h2 style="font-size:22px">' + esc(u.marque) + ' ' + esc(u.modele) + '</h2><p>Série ' + esc(u.serie) + ' · ' + esc(u.refr) + ' · ' + (u.btu ? u.btu.toLocaleString('fr-CA') + ' BTU/h' : '') + '</p><div class="tags"><span>' + u.statusLabel + '</span><span>Prochain : ' + Q.fmtShort(u.next) + '</span></div>' +
        '<div class="acts"><a href="' + maps(u) + '" target="_blank" rel="noopener">' + ico('nav') + 'Itinéraire</a><a href="tel:+14389388530">' + ico('phone') + 'Bureau</a><a href="' + Q.url(u.id) + '" target="_blank" rel="noopener">' + ico('share') + 'Carnet</a></div></div></div>' +
        '<div class="sec-t">Garanties</div><div class="recap">' + u.garanties.map(function (g) { return '<div><span>' + esc(g.nom) + '</span><b>' + (g.reste > 0 ? 'jusqu’au ' + Q.fmtShort(g.fin) : 'terminée') + '</b></div>'; }).join('') + '</div>' +
        '<div class="sec-t">Historique <small>' + u.hist.length + ' visites</small></div><div class="card"><ol class="tl">' + u.hist.slice().reverse().map(function (h) {
          return '<li data-t="' + esc(h.type) + '"><span class="dot">' + ico(ICO[h.type] || 'wrench') + '</span><div class="when">' + Q.fmt(h.date) + ' · ' + esc(h.tech) + '</div><h3>' + esc(h.type) + '</h3><p>' + esc(h.note) + '</p>' + (h.photos && h.photos.length ? '<div class="ph">' + h.photos.slice(0, 4).map(function (p) { return '<img src="' + p + '" alt="">'; }).join('') + '</div>' : '') + '</li>';
        }).join('') + '</ol></div>',
      foot: '<button class="btn btn--block" type="button" id="ni">' + ico('wrench') + 'Nouvelle intervention</button>' });
    el.querySelector('#ni').onclick = function () {
      var j = JOBS.find(function (x) { return x.unit === u.id && S.jobs[x.id] !== 'done'; });
      if (j) S.jobs[j.id] = 'site';
      startWork({ job: j, unit: u.id, type: j ? j.type : 'Entretien' });
    };
  }

  function openBlank(id) {
    var el = sheet({ title: id, sub: 'Étiquette vierge',
      body: '<div style="padding:10px 8px 0;transform:rotate(-1.5deg)">' + Q.label(id) + '</div><div class="wz-t" style="margin-top:22px">Nouvelle étiquette détectée</div><p class="wz-s">Ce code n’est relié à aucun appareil. Activez le carnet pour l’appareil sur lequel vous venez de la coller.</p>',
      foot: '<button class="btn btn--block" type="button" id="ac">' + ico('key') + 'Activer et démarrer l’installation</button>' });
    el.querySelector('#ac').onclick = function () {
      var j = JOBS.find(function (x) { return x.unit === id && S.jobs[x.id] !== 'done'; });
      if (j) S.jobs[j.id] = 'site';
      startWork({ job: j, unit: id, type: 'Installation', blank: true });
    };
  }

  /* ---------- caméra ---------- */
  var stream = null, raf = null;
  function openCam() {
    var c = document.createElement('div'); c.className = 'cam';
    c.innerHTML = '<video playsinline muted></video><div class="fr"></div><div class="top"><button type="button" data-x aria-label="Fermer">' + ico('x') + '</button><button type="button" data-torch aria-label="Lampe" hidden>' + ico('flash') + '</button></div><p class="err" hidden></p>' +
      '<div class="bot"><p>Visez le code QR de l’étiquette</p><div class="demo">' + ['ABE-0418', 'ABE-0416', 'ABE-0413'].map(function (i) { return '<button type="button" data-id="' + i + '">' + i + '</button>'; }).join('') +
      Q.blanks.filter(function (i) { return Q.isBlank(i); }).slice(0, 1).map(function (i) { return '<button class="v" type="button" data-id="' + i + '">' + i + ' · vierge</button>'; }).join('') + '</div><button class="man" type="button" data-man>Entrer le numéro à la main</button></div>';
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
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { err.hidden = false; err.textContent = 'Caméra non disponible ici. Choisissez une étiquette de démo.'; return; }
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
      }).catch(function () { err.hidden = false; err.textContent = 'Accès à la caméra refusé. Choisissez une étiquette de démo.'; });
    });
  }
  function loadJsQR(cb) { if (window.jsQR) return cb(); var s = document.createElement('script'); s.src = '/qrcode/assets/vendor/jsQR.min.js'; s.onload = cb; document.head.appendChild(s); }

  /* ---------- intervention (assistant) ---------- */
  var timer = null;
  function startWork(o) {
    var W = { job: o.job, unit: o.unit, type: o.type, blank: !!o.blank, t0: Date.now(), start: hhmm(), avant: [], apres: [], checks: Q.checklist.slice(0, 4), mes: {}, parts: {}, note: '', interne: '', reco: 'Aucune', sig: null, cl: {}, eq: {}, gar: { g1: 10, g2: 10, g3: 2, freq: 12 } };
    if (W.job && W.blank) { W.cl = { site: W.job.site, quartier: W.job.quartier, rue: W.job.rue, tel: W.job.tel }; }
    var steps = W.type === 'Installation'
      ? [['client', 'Le client'], ['equip', 'L’appareil'], ['avant', 'Photos de l’installation'], ['garantie', 'Garantie et entretien'], ['fin', 'Signature du client']]
      : [['avant', 'Photos à l’arrivée'], ['verif', 'Vérifications et mesures'], ['pieces', 'Pièces utilisées'], ['apres', 'Photos et notes'], ['fin', 'Signature du client']];
    var i = 0, u = Q.get(W.unit);
    var siteName = u ? u.site : (W.cl.site || 'Nouvel appareil');
    var el = sheet({ title: W.type, sub: W.unit + ' · ' + esc(siteName), close: true,
      right: '<span class="chrono"><i></i><span id="chr">00:00</span></span>',
      extra: '<div class="wz">' + steps.map(function () { return '<i></i>'; }).join('') + '</div>',
      body: '<div id="wb"></div>', foot: '<div class="row"><button class="btn btn--line" type="button" id="wp">Précédent</button><button class="btn" type="button" id="wn">Suivant</button></div>',
      onBack: function () { if (!confirm('Quitter l’intervention ? Les informations entrées seront perdues.')) return false; clearInterval(timer); } });
    clearInterval(timer);
    timer = setInterval(function () { var s = Math.floor((Date.now() - W.t0) / 1000), c = el.querySelector('#chr'); if (c) c.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000);
    var wb = el.querySelector('#wb'), wp = el.querySelector('#wp'), wn = el.querySelector('#wn'), body = el.querySelector('.ap-main');

    function render() {
      el.querySelectorAll('.wz i').forEach(function (b, k) { b.classList.toggle('on', k <= i); });
      wp.style.visibility = i ? 'visible' : 'hidden';
      wn.innerHTML = i === steps.length - 1 ? ico('send') + 'Terminer' : 'Suivant';
      var k = steps[i][0], h = '<div class="ap-view"><div class="wz-t">' + steps[i][1] + '</div>';
      if (k === 'client') h += '<p class="wz-s">Ces renseignements servent au carnet et aux rappels d’entretien.</p>' + fld('site', 'Résidence ou commerce', W.cl.site) + '<div class="row2">' + fld('quartier', 'Ville ou quartier', W.cl.quartier) + fld('rue', 'Rue', W.cl.rue) + '</div>' + fld('tel', 'Cellulaire du client', W.cl.tel, 'tel') +
        '<label class="tog" style="margin-top:14px"><span>Le client accepte les rappels d’entretien par texto</span><input type="checkbox" checked><span class="sw"></span></label>';
      if (k === 'equip') h += '<p class="wz-s">Photographiez la plaque signalétique : les champs se remplissent seuls.</p><label class="plate-btn' + (W.eq.marque ? ' done' : '') + '" id="pl">' + ico(W.eq.marque ? 'check' : 'camera') + '<span><strong>' + (W.eq.marque ? 'Plaque lue' : 'Photographier la plaque') + '</strong><span>Lecture automatique (simulée dans la démo)</span></span><input type="file" accept="image/*" capture="environment" hidden id="plf"></label><div id="rd"></div>' +
        '<div class="fld"><label for="f-type">Type</label><select id="f-type">' + ['Thermopompe murale', 'Thermopompe centrale', 'Thermopompe multizone', 'Climatiseur mural', 'Unité de toiture', 'Fournaise'].map(function (t) { return '<option' + (W.eq.type === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div>' +
        '<div class="row2">' + fld('marque', 'Marque', W.eq.marque) + fld('modele', 'Modèle', W.eq.modele) + '</div>' + fld('serie', 'Numéro de série', W.eq.serie) + '<div class="row2">' + fld('btu', 'BTU/h', W.eq.btu, 'number') + fld('refr', 'Réfrigérant', W.eq.refr) + '</div>';
      if (k === 'avant') h += '<p class="wz-s">' + (W.type === 'Installation' ? 'L’appareil installé, les lignes, le support et la plaque.' : 'L’état de l’appareil avant de commencer. Touchez le crayon pour entourer un problème.') + '</p>' + photos('avant');
      if (k === 'verif') h += '<div class="seg" style="margin-bottom:6px">' + ['Entretien', 'Réparation', 'Inspection'].map(function (t) { return '<label><input type="radio" name="vt" value="' + t + '"' + (W.type === t ? ' checked' : '') + '><span>' + t + '</span></label>'; }).join('') + '</div>' +
        '<span class="lbl-s">Points vérifiés</span><div class="toggles">' + Q.checklist.map(function (c) { return '<label class="tog"><span>' + esc(c) + '</span><input type="checkbox" value="' + esc(c) + '"' + (W.checks.indexOf(c) > -1 ? ' checked' : '') + '><span class="sw"></span></label>'; }).join('') + '</div>' +
        '<span class="lbl-s">Mesures</span><div class="mes">' + mes('hp', 'Haute pression', 'psi') + mes('bp', 'Basse pression', 'psi') + mes('tr', 'Air de retour', '°C') + mes('ts', 'Air soufflé', '°C') + mes('amp', 'Compresseur', 'A') + mes('v', 'Tension', 'V') +
        '<div class="delta"><span>Écart de température</span><b id="dt">' + delta() + '</b></div></div>';
      if (k === 'pieces') h += '<p class="wz-s">Ce qui a été posé ou ajouté. Le bureau s’en sert pour la facture et l’inventaire du camion.</p><div class="parts">' + PARTS.map(function (p) { var q = W.parts[p[0]] || 0; return '<div class="pt' + (q ? ' has' : '') + '"><strong>' + p[0] + '<small>par ' + p[1] + '</small></strong><div class="qty"><button type="button" data-p="' + esc(p[0]) + '" data-d="-1" aria-label="Moins">−</button><b>' + q + '</b><button type="button" data-p="' + esc(p[0]) + '" data-d="1" aria-label="Plus">+</button></div></div>'; }).join('') + '</div>';
      if (k === 'apres') h += '<span class="lbl-s" style="margin-top:0">Photos après le travail</span>' + photos('apres') +
        '<span class="lbl-s">Note pour le client</span>' + ta('note', W.note || (W.type === 'Réparation' ? '' : 'Entretien complet, appareil en bon état de fonctionnement.'), 'Ce que vous avez fait, ce que le client doit savoir') +
        '<span class="lbl-s">Note interne (bureau seulement)</span>' + ta('interne', W.interne, 'Pièce à commander, accès difficile, etc.') +
        '<span class="lbl-s">Recommandation</span><div class="reco">' + RECOS.map(function (r) { return '<label><input type="radio" name="reco" value="' + esc(r) + '"' + (W.reco === r ? ' checked' : '') + '><span>' + esc(r) + '</span></label>'; }).join('') + '</div>';
      if (k === 'garantie') h += '<p class="wz-s">Le client verra ces dates dans son carnet.</p><div class="row2">' + fld('g1', 'Compresseur (ans)', W.gar.g1, 'number') + fld('g2', 'Pièces (ans)', W.gar.g2, 'number') + '</div>' + fld('g3', 'Main-d’œuvre ABE (ans)', W.gar.g3, 'number') +
        '<span class="lbl-s">Entretien recommandé</span><div class="seg">' + [6, 12, 24].map(function (m) { return '<label><input type="radio" name="freq" value="' + m + '"' + (W.gar.freq == m ? ' checked' : '') + '><span>Aux ' + m + ' mois</span></label>'; }).join('') + '</div>' +
        '<span class="lbl-s">Note d’installation</span>' + ta('note', W.note || 'Installation et mise en service, démonstration de la télécommande au client.', '');
      if (k === 'fin') {
        var nParts = Object.keys(W.parts).filter(function (p) { return W.parts[p]; });
        h += '<div class="recap" style="margin-bottom:14px"><div><span>Arrivée</span><b>' + W.start + '</b></div><div><span>Durée</span><b id="dur">' + Math.max(1, Math.round((Date.now() - W.t0) / 60000)) + ' min</b></div><div><span>Photos</span><b>' + (W.avant.length + W.apres.length) + '</b></div>' +
          (W.type !== 'Installation' ? '<div><span>Points vérifiés</span><b>' + W.checks.length + ' sur ' + Q.checklist.length + '</b></div><div><span>Pièces</span><b>' + (nParts.length ? nParts.map(function (p) { return W.parts[p] + ' × ' + p; }).join(', ') : 'aucune') + '</b></div>' : '<div><span>Appareil</span><b>' + esc((W.eq.marque || '') + ' ' + (W.eq.modele || '')) + '</b></div>') +
          '<div><span>Recommandation</span><b>' + esc(W.reco) + '</b></div></div>' +
          '<span class="lbl-s">Signature du client</span><div class="sig2"><canvas id="sg"></canvas><span class="line">Signature</span><button type="button" id="sgc">Effacer</button></div>' +
          '<p class="wz-s" style="margin-top:10px">Le rapport part au client par texto et s’ajoute au carnet ' + W.unit + '.</p>';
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
        (fine ? '<button class="add" type="button" data-demo>' + ico('image') + 'Photo démo</button>' : '') + '</div>';
    }
    function collect() {
      wb.querySelectorAll('[data-k]').forEach(function (inp) { var k = inp.dataset.k; if (steps[i][0] === 'client') W.cl[k] = inp.value.trim(); else if (steps[i][0] === 'equip') W.eq[k] = inp.value.trim(); else if (steps[i][0] === 'garantie') W.gar[k] = +inp.value; });
      var ty = wb.querySelector('#f-type'); if (ty) W.eq.type = ty.value;
      var fr = wb.querySelector('input[name=freq]:checked'); if (fr) W.gar.freq = +fr.value;
      var vt = wb.querySelector('input[name=vt]:checked'); if (vt) W.type = vt.value;
      if (wb.querySelector('.toggles')) W.checks = [].map.call(wb.querySelectorAll('.toggles input:checked'), function (x) { return x.value; });
      var rc = wb.querySelector('input[name=reco]:checked'); if (rc) W.reco = rc.value;
      wb.querySelectorAll('[data-t]').forEach(function (t) { W[t.dataset.t] = t.value.trim(); });
    }
    function bindStep(k) {
      wb.querySelectorAll('[data-m]').forEach(function (inp) { inp.oninput = function () { W.mes[inp.dataset.m] = inp.value.replace(',', '.'); var d = wb.querySelector('#dt'); if (d) d.textContent = delta(); }; });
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
        var read = function () {
          wb.querySelector('#rd').innerHTML = '<div class="reading"><i></i>Lecture de la plaque…</div>';
          setTimeout(function () {
            var vals = { marque: 'Gree', modele: 'Sapphire 12 000', serie: 'GS12-' + (8000 + Math.floor(Math.random() * 999)) + '-QC', btu: 12000, refr: 'R-32' };
            Object.keys(vals).forEach(function (f) { var inp = wb.querySelector('#f-' + f); inp.value = vals[f]; inp.classList.add('fill-flash'); W.eq[f] = vals[f]; });
            wb.querySelector('#rd').innerHTML = ''; pl.classList.add('done'); pl.querySelector('strong').textContent = 'Plaque lue : 5 champs remplis'; pl.querySelector('use').setAttribute('href', '/qrcode/assets/icons.svg#i-check'); buzz();
          }, 1300);
        };
        wb.querySelector('#plf').onchange = read;
        pl.addEventListener('click', function (e) { if (fine) { e.preventDefault(); read(); } });
      }
      if (k === 'fin') sigPad(wb.querySelector('#sg'), wb.querySelector('#sgc'), function (d) { W.sig = d; });
    }
    wp.onclick = function () { collect(); if (i > 0) { i--; render(); } };
    wn.onclick = function () {
      collect(); buzz();
      var k = steps[i][0];
      if (k === 'client' && !W.cl.site) return toast('Indiquez le nom de la résidence');
      if (k === 'equip' && (!W.eq.marque || !W.eq.modele)) return toast('Photographiez la plaque ou entrez marque et modèle');
      if (i < steps.length - 1) { i++; render(); return; }
      finish(W); clearInterval(timer);
    };
    render();
  }

  function finish(W) {
    var t = tech(), now = new Date(), dur = Math.max(1, Math.round((Date.now() - W.t0) / 60000));
    var photosAll = W.avant.concat(W.apres);
    var smallPh = photosAll.slice(0, 4);
    if (W.blank) {
      var u0 = { id: W.unit, site: W.cl.site, quartier: W.cl.quartier, rue: W.cl.rue, type: W.eq.type, marque: W.eq.marque, modele: W.eq.modele, serie: W.eq.serie || '—', btu: +W.eq.btu || 0, refr: W.eq.refr || '—',
        photo: W.avant[0] && W.avant[0].indexOf('data:') !== 0 ? W.avant[0] : IMG + 'thermopompe-gree-support-toiture-720.webp', freq: W.gar.freq || 12,
        garanties: [{ nom: 'Compresseur', ans: W.gar.g1 || 10 }, { nom: 'Pièces', ans: W.gar.g2 || 10 }, { nom: 'Main-d’œuvre ABE', ans: W.gar.g3 || 2 }],
        hist: [{ date: Q.today, type: 'Installation', tech: t.nom, note: W.note, checks: [], photos: smallPh, sig: W.sig }], installed: Q.today, scans: 1 };
      Q.saveUnit(u0);
    } else {
      Q.addVisit(W.unit, { date: Q.today, type: W.type, tech: t.nom, note: W.note || W.type + ' effectué.', checks: W.type === 'Entretien' ? W.checks : [], photos: smallPh, sig: W.sig });
    }
    var u = Q.get(W.unit);
    var n = S.reports.filter(function (r) { return r.date === Q.today; }).length + 1;
    var rep = { no: 'INT-' + Q.today.replace(/-/g, '') + '-' + String(n).padStart(2, '0'), date: Q.today, start: W.start, end: hhmm(now), dur: dur, tech: t.nom, unit: W.unit, site: u.site, quartier: u.quartier, type: W.type,
      checks: W.type === 'Installation' ? [] : W.checks, mes: W.mes, parts: W.parts, avant: W.avant, apres: W.apres, note: W.note, interne: W.interne, reco: W.reco, sig: W.sig, synced: !offline(),
      eq: W.blank ? W.eq : null };
    S.reports.unshift(rep);
    if (W.job) S.jobs[W.job.id] = 'done';
    save();
    closeAll();
    var msg = 'ABE Climatisation : ' + (W.type === 'Installation' ? 'merci pour votre confiance. Le carnet d’entretien de votre appareil est prêt' : 'votre ' + u.type.toLowerCase() + ' a été vérifiée aujourd’hui') + '. Rapport et prochain entretien : abeclimatisation.com/qrcode/a/?id=' + u.id;
    var el = sheet({ title: 'Intervention terminée', sub: rep.no, close: true,
      body: '<div class="done-scr" style="padding-top:10px"><div class="big">' + ico('check') + '</div><h2>' + (rep.synced ? 'Rapport envoyé' : 'Rapport enregistré') + '</h2><p>' + (rep.synced ? 'Le client l’a reçu et le carnet ' + u.id + ' est à jour.' : 'Pas de réseau : il partira tout seul dès le retour du réseau.') + ' Durée : ' + dur + ' min.</p>' +
        '<div class="sms"><small>Texto au client</small>' + esc(msg) + '</div></div>',
      foot: '<button class="btn btn--block" type="button" id="vr">' + ico('doc') + 'Voir le rapport</button><a class="btn btn--line btn--block" style="margin-top:8px" href="' + Q.url(u.id) + '&new=1" target="_blank" rel="noopener">Ouvrir le carnet du client</a>' });
    el.querySelector('#vr').onclick = function () { openReport(rep); };
    if (current === 'today') vToday();
  }

  /* ---------- rapport ---------- */
  function openReport(r) {
    var u = Q.get(r.unit) || {};
    var parts = Object.keys(r.parts || {}).filter(function (p) { return r.parts[p]; });
    var M = r.mes || {}, mrow = [['hp', 'Haute pression', 'psi'], ['bp', 'Basse pression', 'psi'], ['tr', 'Air de retour', '°C'], ['ts', 'Air soufflé', '°C'], ['amp', 'Compresseur', 'A'], ['v', 'Tension', 'V']].filter(function (m) { return M[m[0]]; });
    var ph = function (arr, l) { return arr.map(function (p) { return '<div><img src="' + p + '" alt=""><small>' + l + '</small></div>'; }).join(''); };
    var html = '<div class="rep"><div class="rep-h"><img src="/assets/img/logo/abe-logo.png" alt="ABE Climatisation"><div><b>Rapport d’intervention</b>' + r.no + '<br>' + Q.fmt(r.date) + '</div></div><div class="rep-b">' +
      '<h3>Client et appareil</h3><div class="kv"><div><span>Client</span><b>' + esc(r.site) + '</b></div><div><span>Lieu</span><b>' + esc(r.quartier || u.quartier || '') + '</b></div><div><span>Appareil</span><b>' + esc(u.type || '') + '</b></div><div><span>Marque et modèle</span><b>' + esc((u.marque || '') + ' ' + (u.modele || '')) + '</b></div><div><span>Série</span><b>' + esc(u.serie || '') + '</b></div><div><span>Étiquette</span><b>' + r.unit + '</b></div></div>' +
      '<h3>Intervention</h3><div class="kv"><div><span>Type</span><b>' + r.type + '</b></div><div><span>Technicien</span><b>' + esc(r.tech) + '</b></div><div><span>Arrivée · départ</span><b>' + r.start + ' · ' + r.end + '</b></div><div><span>Durée sur place</span><b>' + r.dur + ' min</b></div></div>' +
      (r.checks && r.checks.length ? '<h3>Points vérifiés</h3><ul>' + r.checks.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' : '') +
      (mrow.length ? '<h3>Mesures</h3><div class="kv">' + mrow.map(function (m) { return '<div><span>' + m[1] + '</span><b>' + String(M[m[0]]).replace('.', ',') + ' ' + m[2] + '</b></div>'; }).join('') + '</div>' : '') +
      (parts.length ? '<h3>Pièces utilisées</h3><ul>' + parts.map(function (p) { return '<li>' + r.parts[p] + ' × ' + esc(p) + '</li>'; }).join('') + '</ul>' : '') +
      (r.note ? '<h3>Travaux et remarques</h3><p>' + esc(r.note) + '</p>' : '') +
      (r.reco && r.reco !== 'Aucune' ? '<h3>Recommandation</h3><p>' + esc(r.reco) + '</p>' : '') +
      ((r.avant.length || r.apres.length) ? '<h3>Photos</h3><div class="phs2">' + ph(r.avant, r.type === 'Installation' ? 'Installation' : 'Avant') + ph(r.apres, 'Après') + '</div>' : '') +
      '<h3>Signature du client</h3>' + (r.sig ? '<img class="sg" src="' + r.sig + '" alt="Signature">' : '<p style="color:var(--sub)">Client absent, rapport envoyé par texto.</p>') +
      '</div><div class="rep-f">ABE Climatisation Inc. · 6199 boulevard Métropolitain Est, Saint-Léonard · 438 938-8530 · Licence RBQ 5747-7218-01</div></div>' +
      (r.interne ? '<div class="card" style="margin-top:12px"><b style="font-size:13px;color:var(--orange-600)">Note interne (non envoyée au client)</b><p style="font-size:14px;margin-top:4px">' + esc(r.interne) + '</p></div>' : '');
    sheet({ title: 'Rapport', sub: r.no, body: html,
      foot: '<div class="row"><button class="btn btn--line" type="button" onclick="window.print()">' + ico('print') + 'PDF</button><button class="btn" type="button" id="shr">' + ico('share') + 'Partager</button></div>' })
      .querySelector('#shr').onclick = function () {
        var url = location.origin + Q.url(r.unit);
        if (navigator.share) navigator.share({ title: 'Rapport ' + r.no + ' · ABE Climatisation', text: 'Rapport d’intervention ' + r.no, url: url }).catch(function () {});
        else { navigator.clipboard && navigator.clipboard.writeText(url); toast('Lien du carnet copié'); }
      };
  }

  /* ---------- annotation des photos ---------- */
  function annotate(src, cb) {
    var o = document.createElement('div'); o.className = 'anno';
    o.innerHTML = '<div class="cv"><canvas></canvas></div><div class="bar"><div class="col"><button type="button" data-c="#E8302A" style="background:#E8302A" aria-label="Rouge"></button><button type="button" data-c="#FFB000" style="background:#FFB000" aria-label="Jaune"></button><button type="button" data-c="#ffffff" style="background:#fff" aria-label="Blanc"></button></div>' +
      '<button class="btn btn--ghost" type="button" data-u style="flex:none;padding:0 14px">' + ico('undo') + '</button><button class="btn btn--ghost" type="button" data-x>Annuler</button><button class="btn" type="button" data-ok>Garder</button></div>';
    ap.appendChild(o);
    var cv = o.querySelector('canvas'), x = cv.getContext('2d'), img = new Image(), hist = [], color = '#E8302A', drawing = false;
    img.onload = function () {
      var s = Math.min(1, 1100 / Math.max(img.width, img.height)); cv.width = img.width * s; cv.height = img.height * s; x.drawImage(img, 0, 0, cv.width, cv.height);
      x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = Math.max(4, cv.width / 110);
    };
    img.src = src;
    function pt(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; }
    cv.onpointerdown = function (e) { hist.push(x.getImageData(0, 0, cv.width, cv.height)); drawing = true; var p = pt(e); x.strokeStyle = color; x.beginPath(); x.moveTo(p[0], p[1]); cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = function (e) { if (!drawing) return; var p = pt(e); x.lineTo(p[0], p[1]); x.stroke(); };
    cv.onpointerup = function () { drawing = false; };
    o.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.c) color = b.dataset.c;
      if (b.hasAttribute('data-u') && hist.length) x.putImageData(hist.pop(), 0, 0);
      if (b.hasAttribute('data-x')) o.remove();
      if (b.hasAttribute('data-ok')) { cb(cv.toDataURL('image/jpeg', .78)); o.remove(); toast('Photo annotée'); }
    };
  }

  /* ---------- dictée ---------- */
  var rec = null;
  function dictate(btn, area) {
    if (rec) { rec.stop(); return; }
    rec = new Speech(); rec.lang = 'fr-CA'; rec.interimResults = false; rec.continuous = false;
    btn.classList.add('rec');
    rec.onresult = function (e) { var t = e.results[0][0].transcript; area.value = (area.value ? area.value.replace(/\s*$/, ' ') : '') + t.charAt(0).toUpperCase() + t.slice(1) + '.'; area.dispatchEvent(new Event('input')); };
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

  // ouverture directe par lien (?scan=ABE-0412)
  var direct = Q.param('scan');
  if (direct) setTimeout(function () { if (S.tech) openUnit(direct.toUpperCase()); }, 1200);
})();
