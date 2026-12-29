/* =========================================================
   ABE Technicien · application des techniciens (PWA) · v2
   Démonstration : données fictives, enregistrées dans le
   navigateur. Réalisé par TagVolt Agency.
   ========================================================= */
(function () {
  'use strict';
  var Q = window.ABEQR, esc = Q.esc, ico = Q.ico;
  var KEY = 'abe-app-v1';
  var IMG = '/assets/img/realisations/';
  var DEMO_PH = ['nettoyage-climatiseur-entretien.webp', 'technicien-entretien-climatiseur.webp', 'unite-exterieure-vue-dessus-720.webp', 'climatiseur-mural-interieur-blanc-720.webp', 'thermopompe-gree-mur-brique-720.webp'];
  var TECHS = [{ id: 'jb', nom: 'Jonathan B.', pre: 'Jonathan', pin: '1111', camion: 'Camion 1' }, { id: 'kl', nom: 'Kevin L.', pre: 'Kevin', pin: '2222', camion: 'Camion 2' }, { id: 'sm', nom: 'Samuel M.', pre: 'Samuel', pin: '3333', camion: 'Camion 3' }];
  var JOBS = [
    { id: 'J1', time: '8 h 30', unit: 'ABE-0418', type: 'Entretien', note: 'Entretien annuel en retard, le client a été relancé.', acces: 'Sonner à la porte de côté. Chien calme dans la cour.', tel: '514 555-0131' },
    { id: 'J2', time: '10 h 30', unit: 'ABE-0416', type: 'Réparation', note: 'Cliquetis au démarrage (demande R-1027 reçue par QR).', acces: 'Accès au toit par l’échelle arrière. Clé chez le gérant.', tel: '514 555-0187' },
    { id: 'J3', time: '13 h 30', unit: 'ABE-0413', type: 'Entretien', note: 'Entretien annuel, filtre 16×25×1 à prévoir.', acces: 'Le client travaille de la maison : appeler 10 min avant.', tel: '514 555-0164' },
    { id: 'J4', time: '15 h 30', unit: 'ABE-0601', type: 'Installation', site: 'Résidence Nguyen', quartier: 'Anjou', rue: 'rue Bélanger', note: 'Thermopompe murale 12 000 BTU. Coller et activer l’étiquette ABE-0601.', acces: 'Stationnement dans l’entrée. Unité extérieure côté cour.', tel: '514 555-0119' }
  ];
  var WEEK = { 1: [['8 h', 'ABE-0412', 'Entretien'], ['10 h 30', 'ABE-0422', 'Entretien'], ['14 h', 'ABE-0414', 'Entretien']], 2: [['9 h', 'ABE-0420', 'Réparation'], ['13 h', 'ABE-0423', 'Entretien']], 3: [['8 h 30', 'ABE-0415', 'Entretien'], ['11 h', 'ABE-0419', 'Inspection'], ['15 h', 'ABE-0417', 'Entretien']], 4: [['9 h 30', 'ABE-0421', 'Inspection']] };
  var PARTS = [['Filtre 16×25×1', 'unité', 6, 3], ['Condensateur de démarrage', 'unité', 3, 2], ['Contacteur', 'unité', 2, 2], ['Sonde de température', 'unité', 2, 1], ['Télécommande', 'unité', 1, 1], ['Réfrigérant R-410A', 'lb', 12, 5], ['Réfrigérant R-32', 'lb', 8, 5], ['Pompe de condensat', 'unité', 1, 1], ['Tuyau de drain', 'pi', 40, 15]];
  var RECOS = ['Aucune', 'Entretien aux 6 mois', 'Remplacer le filtre au prochain passage', 'Prévoir le remplacement d’une pièce', 'Soumission à préparer'];
  var CATALOG = [['Thermopompe murale 12 000 BTU, installée', 3950], ['Thermopompe murale 18 000 BTU, installée', 4650], ['Thermopompe centrale 36 000 BTU, installée', 9800], ['Remplacement de condensateur', 285], ['Remplacement de contacteur', 245], ['Nettoyage en profondeur', 189], ['Contrat d’entretien annuel', 175], ['Main-d’œuvre (heure)', 115]];
  var TPS = 0.05, TVQ = 0.09975;

  /* ---------- stockage ---------- */
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { var cur = load(); S.msgs = mergeMsgs(cur.msgs, S.msgs); localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Mémoire du téléphone pleine : retirez quelques photos'); } }
  function mergeMsgs(a, b) { var m = {}; (a || []).concat(b || []).forEach(function (x) { m[x.id] = Object.assign({}, m[x.id] || {}, x); }); return Object.keys(m).map(function (k) { return m[k]; }).sort(function (x, y) { return x.t - y.t; }); }
  var S = load();
  S.jobs = S.jobs || {}; S.reports = S.reports || seedReports(); S.onb = S.onb || {}; S.quotes = S.quotes || [];
  S.msgs = S.msgs || seedMsgs(); S.notifs = S.notifs || seedNotifs(); S.clock = S.clock || {}; S.week = S.week || seedWeek();
  if (!S.stock) { S.stock = {}; PARTS.forEach(function (p) { S.stock[p[0]] = p[2]; }); S.stock['Filtre 16×25×1'] = 2; }
  function seedReports() {
    return [{ no: 'INT-' + Q.at(-1).replace(/-/g, '') + '-03', date: Q.at(-1), start: '14:05', end: '15:02', dur: 57, tech: 'Jonathan B.', unit: 'ABE-0419', site: 'Résidence Morin', quartier: 'Rivière-des-Prairies', type: 'Entretien',
      checks: Q.checklist.slice(), mes: { hp: '318', bp: '112', tr: '22', ts: '11', amp: '6.8', v: '238' }, parts: { 'Filtre 16×25×1': 1 },
      avant: [IMG + DEMO_PH[2]], apres: [IMG + DEMO_PH[0]], note: 'Entretien complet. Unité extérieure dégagée, drain nettoyé.', reco: 'Aucune', sig: null, note5: 5, synced: true }];
  }
  function seedMsgs() {
    var t = Date.now();
    return [{ id: 'm1', from: 'bureau', tech: 'jb', who: 'André', text: 'Bon matin Jonathan. Le dépanneur de 10 h 30 préfère qu’on appelle avant d’arriver.', t: t - 3 * 3600e3 },
      { id: 'm2', from: 'tech', tech: 'jb', who: 'Jonathan B.', text: 'Parfait, je l’appelle en partant.', t: t - 2.9 * 3600e3 },
      { id: 'm3', from: 'bureau', tech: 'jb', who: 'André', text: 'Ajout à 15 h 30 : installation chez Nguyen à Anjou. L’étiquette ABE-0601 est dans le coffre.', t: t - 50 * 60e3, unread: true }];
  }
  function seedNotifs() {
    var t = Date.now();
    return [{ id: 'n1', ico: 'cal', title: 'Nouveau rendez-vous', text: 'Installation chez Résidence Nguyen à 15 h 30.', t: t - 50 * 60e3, unread: true, go: 'today' },
      { id: 'n2', ico: 'inbox', title: 'Message du bureau', text: 'André : l’étiquette ABE-0601 est dans le coffre.', t: t - 49 * 60e3, unread: true, go: 'msgs' },
      { id: 'n3', ico: 'box', title: 'Stock bas dans le camion', text: 'Filtre 16×25×1 : il en reste 2.', t: t - 20 * 60e3, unread: true, go: 'stock' }];
  }
  function seedWeek() { var w = {}; for (var d = 1; d <= 5; d++) w[Q.at(-d)] = [0, 432, 455, 418, 470, 440][d] || 0; return w; }

  var ap = document.getElementById('ap');
  var isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  var fine = matchMedia('(pointer:fine)').matches;
  var Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  var deferredInstall = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; });
  window.addEventListener('storage', function (e) { if (e.key !== KEY) return; var cur = load(); S.msgs = mergeMsgs(S.msgs, cur.msgs); if (current === 'msgs' && !sheets.length) vMsgs(); else refreshBadges(); });

  ap.innerHTML =
    '<div class="ap-splash" id="splash"><div class="mk"><img src="/assets/img/logo/icon-192.png" alt=""></div><small>ABE Technicien</small></div>' +
    '<div class="ap-login" id="login" hidden></div>' +
    '<div id="off" class="offline-b" hidden>Zone sans réseau : les rapports partiront au retour du réseau</div>' +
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
  function buzz() { if (navigator.vibrate) navigator.vibrate(25); }
  function tech() { return TECHS.find(function (t) { return t.id === S.tech; }) || TECHS[0]; }
  function jobUnit(j) { return Q.get(j.unit) || { id: j.unit, site: j.site, quartier: j.quartier, rue: j.rue, type: 'Thermopompe murale', marque: '', modele: '', photo: IMG + 'thermopompe-gree-support-toiture-720.webp', blank: true }; }
  function hhmm(d) { d = d || new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function hFr(min) { min = Math.max(0, Math.round(min)); return Math.floor(min / 60) + ' h ' + String(min % 60).padStart(2, '0'); }
  function ago(t) { var m = Math.round((Date.now() - t) / 60000); if (m < 1) return 'à l’instant'; if (m < 60) return 'il y a ' + m + ' min'; var h = Math.round(m / 60); return h < 24 ? 'il y a ' + h + ' h' : 'il y a ' + Math.round(h / 24) + ' j'; }
  function money(n) { return n.toLocaleString('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' $'; }
  function offline() { return !!S.offline || !navigator.onLine; }
  function maps(u) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent((u.rue || '') + ', ' + (u.quartier || '') + ', QC'); }
  function myMsgs() { return S.msgs.filter(function (m) { return m.tech === S.tech; }); }
  function unreadMsgs() { return myMsgs().filter(function (m) { return m.from === 'bureau' && m.unread; }).length; }
  function unreadNotifs() { return S.notifs.filter(function (n) { return n.unread; }).length; }
  function lowStock() { return PARTS.filter(function (p) { return (S.stock[p[0]] || 0) < p[3]; }); }
  function notify(ico2, title, text, go2) { S.notifs.unshift({ id: 'n' + Date.now(), ico: ico2, title: title, text: text, t: Date.now(), unread: true, go: go2 }); save(); refreshBadges(); }
  function shrink(file, cb) {
    var r = new FileReader();
    r.onload = function () { var img = new Image(); img.onload = function () { var s = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', .72)); }; img.src = r.result; };
    r.readAsDataURL(file);
  }
  function refreshBadges() {
    var b = { msgs: unreadMsgs(), plus: lowStock().length ? '!' : '' };
    tabs.querySelectorAll('[data-tab]').forEach(function (t) { var x = t.querySelector('.bdg'); if (!x) return; var v = b[t.dataset.tab]; x.hidden = !v; x.textContent = v || ''; });
    var bell = hd.querySelector('.bell b'); if (bell) { var n = unreadNotifs(); bell.hidden = !n; bell.textContent = n; }
  }

  /* ---------- démarrage ---------- */
  setTimeout(function () {
    document.getElementById('splash').classList.add('out');
    if (!S.tech) showLogin(); else afterLogin();
  }, 1100);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/qrcode/app/sw.js', { scope: '/qrcode/app/' }).catch(function () {});
  window.addEventListener('online', syncNow); window.addEventListener('offline', function () { refreshOff(); });

  function showLogin() {
    var L = document.getElementById('login'), sel = S.lastTech || 'jb', pin = '', msg = '';
    L.hidden = false;
    function locked() { return S.lockUntil && Date.now() < S.lockUntil; }
    function draw(err) {
      var t = TECHS.find(function (x) { return x.id === sel; });
      L.innerHTML = '<div class="logo"><img src="/assets/img/logo/abe-logo.png" alt="ABE Climatisation Inc."></div><h1>ABE Technicien</h1><p>Touchez votre prénom, puis entrez votre NIP</p>' +
        '<div class="who">' + TECHS.map(function (x) { return '<button type="button" data-t="' + x.id + '" class="' + (x.id === sel ? 'on' : '') + '"><i>' + x.pre[0] + '</i>' + x.pre + '</button>'; }).join('') + '</div>' +
        '<div class="dots' + (err ? ' err' : '') + '">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (i < pin.length ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
        '<p class="lmsg' + (msg ? ' on' : '') + '">' + (msg || 'NIP de ' + t.pre) + '</p>' +
        '<div class="pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button type="button" data-n="' + n + '">' + n + '</button>'; }).join('') + '<button type="button" class="ghost" data-codes>Codes</button><button type="button" data-n="0">0</button><button type="button" class="ghost" data-del aria-label="Effacer">' + ico('back') + '</button></div>' +
        '<p class="hint">Version de démonstration · données fictives</p>';
    }
    draw();
    L.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return; buzz();
      if (b.dataset.t) { sel = b.dataset.t; pin = ''; msg = ''; draw(); return; }
      if (b.hasAttribute('data-codes')) { msg = 'Démo : Jonathan 1111 · Kevin 2222 · Samuel 3333'; draw(); return; }
      if (b.hasAttribute('data-del')) { pin = pin.slice(0, -1); draw(); return; }
      if (locked()) { msg = 'Trop d’essais. Réessayez dans ' + Math.ceil((S.lockUntil - Date.now()) / 1000) + ' s'; pin = ''; draw(true); return; }
      if (b.dataset.n != null && pin.length < 4) { pin += b.dataset.n; msg = ''; draw(); }
      if (pin.length === 4) {
        var t = TECHS.find(function (x) { return x.id === sel; });
        if (pin === t.pin) { S.tech = sel; S.lastTech = sel; S.tries = 0; save(); setTimeout(function () { L.hidden = true; afterLogin(); }, 200); }
        else {
          S.tries = (S.tries || 0) + 1; pin = '';
          if (S.tries >= 5) { S.lockUntil = Date.now() + 30000; S.tries = 0; msg = 'Trop d’essais. Application bloquée 30 secondes'; }
          else msg = 'NIP incorrect · ' + (5 - S.tries) + ' essai' + (5 - S.tries > 1 ? 's' : '') + ' restant' + (5 - S.tries > 1 ? 's' : '');
          save(); if (navigator.vibrate) navigator.vibrate([60, 40, 60]); draw(true);
        }
      }
    };
  }
  function afterLogin() { if (!S.onb[S.tech]) onboarding(); else { go('today'); toast('Bonjour ' + tech().pre); } }

  function onboarding() {
    var slides = [['home', 'Votre journée en un coup d’œil', 'Vos rendez-vous dans l’ordre, avec l’adresse, les consignes d’accès et l’historique de l’appareil. Un bouton prévient le client que vous êtes en route.'],
      ['scan', 'Scannez l’étiquette de l’appareil', 'Le bouton orange ouvre la caméra. Une étiquette vierge ? L’application vous guide pour activer son carnet.'],
      ['doc', 'Le rapport part tout seul', 'Photos, mesures, pièces et signature : à la fin de l’intervention, le client reçoit son rapport par texto et le bureau est à jour.']];
    var i = 0, o = document.createElement('div'); o.className = 'onb'; ap.appendChild(o);
    function draw() {
      o.innerHTML = '<button class="skip" type="button" data-end>Passer</button><div class="sl"><div class="ill">' + ico(slides[i][0]) + '</div><h2>' + slides[i][1] + '</h2><p>' + slides[i][2] + '</p></div>' +
        '<div class="ft"><div class="pg">' + slides.map(function (s, k) { return '<i class="' + (k === i ? 'on' : '') + '"></i>'; }).join('') + '</div><button class="btn btn--block" type="button" data-nx>' + (i < 2 ? 'Suivant' : 'Commencer') + '</button></div>';
    }
    draw();
    o.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return; buzz();
      if (b.hasAttribute('data-nx') && i < 2) { i++; draw(); return; }
      S.onb[S.tech] = 1; save(); o.classList.add('out'); setTimeout(function () { o.remove(); }, 300); go('today');
    };
  }

  tabs.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (!b) return; buzz(); if (b.dataset.tab === 'scan') openCam(); else go(b.dataset.tab); });

  function go(t) {
    current = t;
    tabs.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === t); });
    refreshOff(); main.scrollTop = 0;
    ({ today: vToday, agenda: vAgenda, msgs: vMsgs, plus: vPlus })[t]();
    refreshBadges();
  }
  function header(title, sub, opts) {
    opts = opts || {};
    hd.innerHTML = '<div class="row"><div style="flex:1;min-width:0"><h1>' + title + '</h1>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>' +
      (opts.noBell ? '' : '<button class="bell" type="button" aria-label="Notifications">' + ico('bell') + '<b hidden></b></button>') +
      '<button class="av" type="button" data-prof aria-label="Profil">' + tech().pre[0] + '</button></div>' +
      (opts.noSync ? '' : '<span class="sync' + (offline() ? ' off' : '') + '">' + (offline() ? 'Hors ligne · ' + pending() + ' en attente' : 'Synchronisé avec le bureau') + '</span>');
    hd.querySelector('[data-prof]').onclick = function () { buzz(); openProfile(); };
    var bl = hd.querySelector('.bell'); if (bl) bl.onclick = function () { buzz(); openNotifs(); };
    refreshBadges();
  }
  function pending() { return S.reports.filter(function (r) { return !r.synced; }).length + S.quotes.filter(function (q) { return !q.synced; }).length; }
  function refreshOff() { document.getElementById('off').hidden = !offline(); }
  function syncNow() {
    var n = pending(); if (!n || offline()) { refreshOff(); return; }
    S.reports.forEach(function (r) { r.synced = true; }); S.quotes.forEach(function (q) { q.synced = true; }); save(); refreshOff();
    toast(n + ' document' + (n > 1 ? 's' : '') + ' envoyé' + (n > 1 ? 's' : '') + ' au bureau');
    if (!sheets.length) go(current);
  }

  /* ---------- Journée ---------- */
  function vToday() {
    var d = new Date().toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' });
    header('Bonjour ' + tech().pre, d.charAt(0).toUpperCase() + d.slice(1));
    var done = JOBS.filter(function (j) { return S.jobs[j.id] === 'done'; }).length;
    var next = JOBS.find(function (j) { return S.jobs[j.id] !== 'done'; });
    var mins = S.reports.filter(function (r) { return r.date === Q.today; }).reduce(function (a, r) { return a + r.dur; }, 0);
    var ck = S.clock[Q.today];
    var html = installBanner();
    if (!ck || !ck.in) html += '<div class="clock"><div>' + ico('clock') + '<span><b>Commencer ma journée</b>Le pointage compte vos heures pour la paie.</span></div><button class="btn" type="button" data-clockin>Pointer</button></div>';
    else if (!ck.out) html += '<div class="clock on"><div>' + ico('clock') + '<span><b>Journée commencée à ' + ck.in + '</b>' + hFr((Date.now() - ck.ts) / 60000) + ' au travail · ' + tech().camion + '</span></div></div>';
    html += '<div class="stats"><div><b>' + JOBS.length + '</b><span>visites</span></div><div><b>' + done + '</b><span>terminées</span></div><div><b>' + (mins ? hFr(mins) : '0 h') + '</b><span>sur place</span></div></div>';
    if (next) {
      var u = jobUnit(next), st = S.jobs[next.id] || 'todo';
      var btn = { todo: ico('nav') + 'Je suis en route', route: ico('clock') + 'Je suis arrivé · commencer', site: ico('wrench') + 'Reprendre l’intervention' }[st];
      html += '<div class="sec-t">Prochain rendez-vous <small>' + next.time + '</small></div>' +
        '<div class="nxt"><div class="ph" style="background-image:url(' + u.photo + ')"><span>' + next.type + ' · ' + next.unit + '</span></div><div class="in"><h2>' + esc(u.site) + '</h2><p>' + esc(u.rue) + ', ' + esc(u.quartier) + '</p>' +
        '<div class="tags"><span>' + esc(u.type) + (u.marque ? ' · ' + esc(u.marque) : '') + '</span>' + (u.status ? '<span>' + esc(u.statusLabel) + '</span>' : '<span>Nouvelle étiquette</span>') + '</div>' +
        '<div class="acc">' + ico('key') + '<span><b>Consignes d’accès</b>' + esc(next.acces) + '</span></div>' +
        '<p class="nt">' + esc(next.note) + '</p>' +
        '<div class="acts"><a href="' + maps(u) + '" target="_blank" rel="noopener">' + ico('nav') + 'Itinéraire</a><a href="tel:' + next.tel.replace(/\s/g, '') + '">' + ico('phone') + 'Appeler</a><button type="button" data-unit="' + next.unit + '">' + ico('tag') + 'Fiche</button></div>' +
        '<button class="btn go" type="button" data-step="' + next.id + '">' + btn + '</button>' + (st === 'route' ? '<p class="eta">Le client a reçu : « ' + tech().pre + ' d’ABE est en route. »</p>' : '') + '</div></div>';
    } else {
      html += '<div class="card" style="text-align:center;margin-top:16px"><div class="ok-box"><div class="big">' + ico('check') + '</div><h3>Journée terminée</h3><p>Tous les rapports sont envoyés. Pensez à pointer votre départ dans Plus › Feuille de temps.</p></div></div>';
    }
    html += '<div class="sec-t">Aujourd’hui <small>' + done + ' sur ' + JOBS.length + '</small></div>' + JOBS.map(function (j) {
      var u = jobUnit(j), st = S.jobs[j.id] || 'todo';
      return '<button class="job' + (st === 'done' ? ' done' : '') + '" type="button" data-unit="' + j.unit + '"><span class="t">' + j.time + '</span><span><strong>' + esc(u.site) + '</strong><span>' + j.type + ' · ' + esc(u.quartier) + '</span></span><span class="st ' + st + '">' + { todo: 'À faire', route: 'En route', site: 'Sur place', done: 'Terminé' }[st] + '</span></button>';
    }).join('');
    var tom = (WEEK[1] || []).length;
    html += '<button class="more" type="button" data-agenda>' + ico('cal') + '<span>Demain : ' + tom + ' visites prévues</span>' + ico('chev') + '</button>';
    main.innerHTML = '<div class="ap-view">' + html + '</div>';
    bindCommon();
    var ci = main.querySelector('[data-clockin]'); if (ci) ci.onclick = function () { buzz(); S.clock[Q.today] = { in: hhmm(), ts: Date.now() }; save(); vToday(); toast('Journée commencée à ' + hhmm()); };
    var ag = main.querySelector('[data-agenda]'); if (ag) ag.onclick = function () { agDay = 1; go('agenda'); };
    var sb = main.querySelector('[data-step]');
    if (sb) sb.onclick = function () {
      buzz(); var j = JOBS.find(function (x) { return x.id === sb.dataset.step; }), st = S.jobs[j.id] || 'todo';
      if (!S.clock[Q.today]) { S.clock[Q.today] = { in: hhmm(), ts: Date.now() }; }
      if (st === 'todo') { S.jobs[j.id] = 'route'; save(); vToday(); toast('Texto envoyé au client : vous êtes en route'); }
      else { S.jobs[j.id] = 'site'; save(); startWork({ job: j, unit: j.unit, type: j.type, blank: Q.isBlank(j.unit) }); }
    };
  }
  function installBanner() {
    if (isStandalone || S.noInstall) return '';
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

  /* ---------- Agenda ---------- */
  var agDay = 0;
  function vAgenda() {
    header('Agenda', 'Semaine de ' + tech().pre);
    var days = [];
    for (var k = 0; k < 7; k++) { var dt = new Date(); dt.setDate(dt.getDate() + k); days.push(dt); }
    var list = agDay === 0 ? JOBS.map(function (j) { return [j.time, j.unit, j.type, S.jobs[j.id] || 'todo']; }) : (WEEK[agDay] || []).map(function (r) { return r.concat(['todo']); });
    var dsel = days[agDay];
    main.innerHTML = '<div class="ap-view"><div class="wk">' + days.map(function (dt, k) {
      var n = k === 0 ? JOBS.length : (WEEK[k] || []).length;
      return '<button type="button" data-d="' + k + '" class="' + (k === agDay ? 'on' : '') + (dt.getDay() === 0 || dt.getDay() === 6 ? ' we' : '') + '"><small>' + dt.toLocaleDateString('fr-CA', { weekday: 'short' }).replace('.', '') + '</small><b>' + dt.getDate() + '</b><i>' + (n ? '•'.repeat(Math.min(n, 4)) : '') + '</i></button>';
    }).join('') + '</div>' +
      '<div class="sec-t">' + (agDay === 0 ? 'Aujourd’hui' : agDay === 1 ? 'Demain' : dsel.toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' })) + ' <small>' + list.length + ' visite' + (list.length > 1 ? 's' : '') + '</small></div>' +
      (list.length ? '<div class="tline">' + list.map(function (r) {
        var u = Q.get(r[1]) || jobUnit(JOBS.find(function (j) { return j.unit === r[1]; }) || { unit: r[1] });
        return '<button type="button" class="tl-i ' + r[3] + '" data-unit="' + r[1] + '"><span class="h">' + r[0] + '</span><span class="c"><strong>' + esc(u.site) + '</strong><span>' + r[2] + ' · ' + esc(u.type) + ' · ' + esc(u.quartier) + '</span></span><span class="st ' + r[3] + '">' + { todo: r[2] === 'Installation' ? 'Installation' : 'Prévu', route: 'En route', site: 'Sur place', done: 'Terminé' }[r[3]] + '</span></button>';
      }).join('') + '</div>' : '<p class="empty">Aucune visite prévue. Bonne fin de semaine.</p>') + '</div>';
    main.querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { buzz(); agDay = +b.dataset.d; vAgenda(); }; });
    bindCommon();
  }

  /* ---------- Messages ---------- */
  function vMsgs() {
    header('Messages', 'Bureau ABE · André', { noSync: true });
    var M = myMsgs(); M.forEach(function (m) { if (m.from === 'bureau') m.unread = false; }); save();
    var day = '';
    main.innerHTML = '<div class="ap-view chat" id="chat">' + M.map(function (m) {
      var d = new Date(m.t).toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' }), sep = '';
      if (d !== day) { day = d; sep = '<div class="day">' + d + '</div>'; }
      return sep + '<div class="msg ' + (m.from === 'tech' ? 'me' : 'them') + '">' + (m.from !== 'tech' ? '<small>' + esc(m.who) + '</small>' : '') + esc(m.text) + '<time>' + hhmm(new Date(m.t)) + '</time></div>';
    }).join('') + '</div>' +
      '<div class="quick">' + ['Je suis en route', 'J’ai 15 min de retard', 'Besoin d’une pièce', 'Client absent', 'Terminé chez le client'].map(function (q) { return '<button type="button" data-q="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div>' +
      '<form class="compose" id="cmp"><input id="ctext" placeholder="Écrire au bureau…" autocomplete="off">' + (Speech ? '<button class="mic" type="button" data-mic2 aria-label="Dicter">' + ico('mic') + '</button>' : '') + '<button type="submit" class="snd" aria-label="Envoyer">' + ico('send') + '</button></form>';
    requestAnimationFrame(function () { main.scrollTop = main.scrollHeight; });
    var inp = document.getElementById('ctext');
    main.querySelectorAll('[data-q]').forEach(function (b) { b.onclick = function () { sendMsg(b.dataset.q); }; });
    document.getElementById('cmp').onsubmit = function (e) { e.preventDefault(); if (inp.value.trim()) sendMsg(inp.value.trim()); };
    var mc = main.querySelector('[data-mic2]'); if (mc) mc.onclick = function () { dictate(mc, inp); };
    refreshBadges();
  }
  function sendMsg(text) {
    buzz();
    S.msgs.push({ id: 'm' + Date.now(), from: 'tech', tech: S.tech, who: tech().nom, text: text, t: Date.now() }); save(); vMsgs();
    var rep = /pièce/i.test(text) ? 'Dis-moi laquelle, je la fais préparer pour demain matin.' : /retard/i.test(text) ? 'Merci, je préviens le client.' : /absent/i.test(text) ? 'Laisse l’avis de passage, je le rappelle.' : 'Bien reçu, merci.';
    setTimeout(function () {
      S.msgs.push({ id: 'm' + Date.now(), from: 'bureau', tech: S.tech, who: 'André', text: rep, t: Date.now(), unread: current !== 'msgs' }); save();
      if (current === 'msgs' && !sheets.length) vMsgs(); else { notify('inbox', 'Message du bureau', 'André : ' + rep, 'msgs'); }
    }, 2200);
  }

  /* ---------- Plus ---------- */
  function vPlus() {
    header('Plus', tech().nom + ' · ' + tech().camion);
    var low = lowStock().length, qn = S.quotes.length;
    var tiles = [['reports', 'doc', 'Rapports', S.reports.length + ' rapport' + (S.reports.length > 1 ? 's' : '')], ['quotes', 'tag', 'Soumissions', qn ? qn + ' envoyée' + (qn > 1 ? 's' : '') : 'Faire un prix sur place'],
      ['units', 'list', 'Appareils', Q.all().length + ' carnets actifs'], ['stock', 'box', 'Inventaire du camion', low ? low + ' pièce' + (low > 1 ? 's' : '') + ' en stock bas' : 'Tout est en stock', low],
      ['time', 'clock', 'Feuille de temps', S.clock[Q.today] && S.clock[Q.today].in ? 'Pointé à ' + S.clock[Q.today].in : 'Pas encore pointé'], ['help', 'alert', 'Aide', 'Comment utiliser l’application']];
    main.innerHTML = '<div class="ap-view"><div class="tiles">' + tiles.map(function (t) { return '<button type="button" class="tile' + (t[4] ? ' warn' : '') + '" data-open="' + t[0] + '">' + ico(t[1]) + '<b>' + t[2] + '</b><span>' + t[3] + '</span></button>'; }).join('') + '</div>' +
      '<div class="menu" style="margin-top:14px"><button type="button" data-open="profile">' + ico('user') + 'Profil et réglages<span class="r">' + ico('chev') + '</span></button><a href="tel:+14389388530">' + ico('phone') + 'Appeler le bureau<span class="r">438 938-8530</span></a></div></div>';
    main.querySelectorAll('[data-open]').forEach(function (b) { b.onclick = function () { buzz(); ({ reports: openReports, quotes: openQuotes, units: openUnits, stock: openStock, time: openTime, help: openHelp, profile: openProfile })[b.dataset.open](); }; });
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

  function openNotifs() {
    var el = sheet({ title: 'Notifications', sub: unreadNotifs() + ' nouvelle' + (unreadNotifs() > 1 ? 's' : ''),
      body: S.notifs.length ? S.notifs.map(function (n, k) { return '<button type="button" class="ntf' + (n.unread ? ' new' : '') + '" data-k="' + k + '">' + ico(n.ico) + '<span><b>' + esc(n.title) + '</b>' + esc(n.text) + '<time>' + ago(n.t) + '</time></span></button>'; }).join('') : '<p class="empty">Vous êtes à jour.</p>',
      foot: '<button class="btn btn--line btn--block" type="button" id="rall">Tout marquer comme lu</button>' });
    el.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { var n = S.notifs[+b.dataset.k]; n.unread = false; save(); closeAll(); if (n.go === 'stock') openStock(); else go(n.go); }; });
    el.querySelector('#rall').onclick = function () { S.notifs.forEach(function (n) { n.unread = false; }); save(); closeSheet(el); };
  }

  function openUnits() {
    var q = '', f = '';
    var el = sheet({ title: 'Appareils', sub: Q.all().length + ' carnets actifs', body: '<label class="searchbar">' + ico('search') + '<input id="uq" placeholder="Client, quartier, numéro…"></label><div class="filters">' + [['', 'Tous'], ['late', 'En retard'], ['soon', 'À prévoir'], ['ok', 'À jour']].map(function (x) { return '<button type="button" data-f="' + x[0] + '" class="' + (x[0] === '' ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div><div id="ul"></div>' });
    function list() {
      var L = Q.all().filter(function (u) { return (!f || u.status === f) && (!q || (u.id + u.site + u.quartier + u.type + u.marque).toLowerCase().indexOf(q.toLowerCase()) > -1); }).sort(function (a, b) { return a.dueIn - b.dueIn; });
      el.querySelector('#ul').innerHTML = L.map(function (u) { return '<button class="list-i" type="button" data-unit="' + u.id + '"><img src="' + u.photo + '" alt=""><span><span class="uid">' + u.id + '</span><strong>' + esc(u.site) + '</strong><span>' + esc(u.type) + ' · ' + esc(u.quartier) + '</span></span><span class="pill pill--' + u.status + '">' + Q.fmt(u.next, { day: 'numeric', month: 'short' }) + '</span></button>'; }).join('') || '<p class="empty">Aucun appareil trouvé.</p>';
      bindCommon(el);
    }
    list();
    el.querySelector('#uq').oninput = function (e) { q = e.target.value; list(); };
    el.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { f = b.dataset.f; el.querySelectorAll('[data-f]').forEach(function (x) { x.classList.toggle('on', x === b); }); list(); }; });
  }

  function openReports() {
    var el = sheet({ title: 'Rapports', sub: S.reports.length + ' rapport' + (S.reports.length > 1 ? 's' : ''),
      body: S.reports.length ? S.reports.map(function (r, i) { return '<button class="list-i" type="button" data-rep="' + i + '"><img src="' + (r.apres[0] || r.avant[0] || '/assets/img/logo/icon-192.png') + '" alt=""><span><span class="uid">' + r.no + '</span><strong>' + esc(r.site) + '</strong><span>' + r.type + ' · ' + Q.fmtShort(r.date) + ' · ' + r.dur + ' min</span></span><span class="st ' + (r.synced ? 'done' : 'route') + '">' + (r.synced ? 'Envoyé' : 'En attente') + '</span></button>'; }).join('') : '<p class="empty">Les rapports terminés apparaissent ici.</p>' });
    el.querySelectorAll('[data-rep]').forEach(function (b) { b.onclick = function () { openReport(S.reports[+b.dataset.rep]); }; });
  }

  function openStock() {
    var el = sheet({ title: 'Inventaire du camion', sub: tech().camion,
      body: (lowStock().length ? '<div class="alert">' + ico('alert') + '<span><b>' + lowStock().length + ' pièce' + (lowStock().length > 1 ? 's' : '') + ' en stock bas</b>Demandez le réapprovisionnement avant demain matin.</span></div>' : '') +
        '<div class="parts">' + PARTS.map(function (p) { var q = S.stock[p[0]] || 0, low = q < p[3]; return '<div class="pt' + (low ? ' low' : '') + '"><strong>' + p[0] + '<small>' + (low ? 'Stock bas · minimum ' + p[3] + ' ' + p[1] : 'Minimum ' + p[3] + ' ' + p[1]) + '</small></strong><div class="qty"><button type="button" data-p="' + esc(p[0]) + '" data-d="-1" aria-label="Moins">−</button><b>' + q + '</b><button type="button" data-p="' + esc(p[0]) + '" data-d="1" aria-label="Plus">+</button></div></div>'; }).join('') + '</div>' +
        '<p class="wz-s" style="margin-top:6px">Les pièces notées pendant une intervention sont retirées du stock automatiquement.</p>',
      foot: '<button class="btn btn--block" type="button" id="reap">' + ico('send') + 'Demander le réapprovisionnement</button>' });
    el.querySelectorAll('[data-p]').forEach(function (b) { b.onclick = function () { buzz(); var p = b.dataset.p; S.stock[p] = Math.max(0, (S.stock[p] || 0) + +b.dataset.d); save(); var row = b.closest('.pt'), def = PARTS.find(function (x) { return x[0] === p; }); row.querySelector('b').textContent = S.stock[p]; row.classList.toggle('low', S.stock[p] < def[3]); refreshBadges(); }; });
    el.querySelector('#reap').onclick = function () {
      var L = lowStock(); if (!L.length) return toast('Rien à commander : tout est en stock');
      var txt = 'Réapprovisionnement ' + tech().camion + ' : ' + L.map(function (p) { return Math.max(1, p[2] - (S.stock[p[0]] || 0)) + ' × ' + p[0]; }).join(', ') + '.';
      S.msgs.push({ id: 'm' + Date.now(), from: 'tech', tech: S.tech, who: tech().nom, text: txt, t: Date.now() }); save();
      toast('Demande envoyée au bureau'); setTimeout(function () { S.msgs.push({ id: 'm' + Date.now(), from: 'bureau', tech: S.tech, who: 'André', text: 'Reçu. Ce sera prêt à l’atelier demain à 7 h 30.', t: Date.now(), unread: true }); save(); notify('inbox', 'Message du bureau', 'André : ce sera prêt demain à 7 h 30.', 'msgs'); }, 2500);
    };
  }

  function openTime() {
    var ck = S.clock[Q.today] || {}, mins = ck.in ? ((ck.outTs || Date.now()) - ck.ts) / 60000 : 0;
    var days = []; for (var k = 4; k >= 0; k--) { var d = Q.at(-k); days.push([d, k === 0 ? mins : (S.week[d] || 0)]); }
    var tot = days.reduce(function (a, d) { return a + d[1]; }, 0), mx = Math.max.apply(null, days.map(function (d) { return d[1]; }).concat([480]));
    var el = sheet({ title: 'Feuille de temps', sub: 'Semaine en cours',
      body: '<div class="card"><div class="tt"><div><small>Aujourd’hui</small><b>' + (ck.in ? hFr(mins) : '0 h 00') + '</b><span>' + (ck.in ? 'Arrivée ' + ck.in + (ck.out ? ' · départ ' + ck.out : ' · en cours') : 'Pas encore pointé') + '</span></div><div><small>5 derniers jours</small><b>' + hFr(tot) + '</b><span>heures travaillées</span></div></div>' +
        '<div class="hbars">' + days.map(function (d) { return '<div><i style="height:' + Math.max(3, d[1] / mx * 100) + '%"' + (d[0] === Q.today ? ' class="cur"' : '') + '><b>' + (d[1] ? String(Math.round(d[1] / 6) / 10).replace('.', ',') : '') + '</b></i><small>' + new Date(d[0] + 'T12:00:00').toLocaleDateString('fr-CA', { weekday: 'short' }).replace('.', '') + '</small></div>'; }).join('') + '</div></div>' +
        '<div class="sec-t">Interventions d’aujourd’hui</div>' + (S.reports.filter(function (r) { return r.date === Q.today; }).map(function (r) { return '<div class="job"><span class="t">' + r.start + '</span><span><strong>' + esc(r.site) + '</strong><span>' + r.type + ' · ' + r.dur + ' min</span></span><span class="st done">' + r.end + '</span></div>'; }).join('') || '<p class="empty">Aucune intervention terminée aujourd’hui.</p>'),
      foot: ck.in && !ck.out ? '<button class="btn btn--navy btn--block" type="button" id="out">' + ico('logout') + 'Terminer ma journée</button>' : (!ck.in ? '<button class="btn btn--block" type="button" id="in">' + ico('clock') + 'Commencer ma journée</button>' : '') });
    var o = el.querySelector('#out'); if (o) o.onclick = function () { ck.out = hhmm(); ck.outTs = Date.now(); S.clock[Q.today] = ck; save(); toast('Journée terminée : ' + hFr((ck.outTs - ck.ts) / 60000)); closeSheet(el); setTimeout(openTime, 10); };
    var i2 = el.querySelector('#in'); if (i2) i2.onclick = function () { S.clock[Q.today] = { in: hhmm(), ts: Date.now() }; save(); closeSheet(el); setTimeout(openTime, 10); };
  }

  function openHelp() {
    var steps = [['nav', 'Partir chez le client', 'Dans Journée, touchez « Je suis en route » : le client reçoit un texto. Itinéraire ouvre Google Maps.'],
      ['clock', 'Commencer l’intervention', 'À l’arrivée, touchez « Je suis arrivé ». Le chrono démarre et l’application vous guide étape par étape.'],
      ['camera', 'Photos', 'Touchez Photo pour prendre l’appareil avant et après. Le crayon orange permet d’entourer un problème.'],
      ['mic', 'Notes à la voix', 'Le micro dans une note écrit ce que vous dites, en français.'],
      ['check', 'Signature et rapport', 'Faites signer le client, il note le service, puis Terminer : le rapport part par texto et le carnet est à jour.'],
      ['tag', 'Soumission', 'Plus › Soumissions : choisissez les travaux, les taxes se calculent, le client signe sur place.'],
      ['refresh', 'Sans réseau', 'Tout continue de fonctionner. Les rapports partent tout seuls au retour du réseau.']];
    sheet({ title: 'Aide', sub: 'Utiliser ABE Technicien', body: '<div class="help">' + steps.map(function (s, k) { return '<div class="hs"><span class="n">' + (k + 1) + '</span><div><b>' + ico(s[0]) + s[1] + '</b><p>' + s[2] + '</p></div></div>'; }).join('') + '</div>',
      foot: '<a class="btn btn--navy btn--block" href="tel:+14389388530">' + ico('phone') + 'Une question ? Appeler le bureau</a>' });
  }

  function openProfile() {
    var t = tech(), mine = S.reports.filter(function (r) { return r.tech === t.nom; });
    var notes = mine.filter(function (r) { return r.note5; }), avg = notes.length ? notes.reduce(function (a, r) { return a + r.note5; }, 0) / notes.length : 0;
    var el = sheet({ title: 'Profil et réglages', sub: t.nom,
      body: '<div class="prof"><i>' + t.pre[0] + '</i><h2>' + t.nom + '</h2><p>Technicien · ABE Climatisation · ' + t.camion + '</p></div>' +
        '<div class="stats" style="margin:14px 0 18px"><div><b>' + mine.length + '</b><span>rapports</span></div><div><b>' + (avg ? avg.toFixed(1).replace('.', ',') : '—') + '</b><span>note clients</span></div><div><b>' + mine.reduce(function (a, r) { return a + r.avant.length + r.apres.length; }, 0) + '</b><span>photos</span></div></div>' +
        '<div class="menu">' +
          '<label>' + ico('refresh') + 'Simuler une zone sans réseau<input type="checkbox" id="offt"' + (S.offline ? ' checked' : '') + '><span class="sw"></span></label>' +
          '<button type="button" data-install>' + ico('home') + 'Installer sur l’écran d’accueil<span class="r">' + (isStandalone ? 'installée' : '') + '</span></button>' +
          '<button type="button" id="tour">' + ico('alert') + 'Revoir la visite guidée</button>' +
          '<a href="/qrcode/tableau/">' + ico('list') + 'Tableau de bord du bureau<span class="r">' + ico('chev') + '</span></a>' +
          '<button type="button" id="rst">' + ico('undo') + 'Réinitialiser la démo</button>' +
          '<button type="button" id="lo">' + ico('logout') + 'Se déconnecter</button>' +
        '</div><p class="empty" style="padding-top:18px">ABE Technicien · version de démonstration<br>Conçu par TagVolt Agency</p>' });
    bindCommon(el);
    el.querySelector('#offt').onchange = function (e) { S.offline = e.target.checked; save(); if (!S.offline) syncNow(); refreshOff(); toast(S.offline ? 'Mode sans réseau : tout continue de fonctionner' : 'Réseau retrouvé'); };
    el.querySelector('#tour').onclick = function () { closeAll(); S.onb[S.tech] = 0; onboarding(); };
    el.querySelector('#rst').onclick = function () { if (!confirm('Remettre toute la démo à zéro ?')) return; localStorage.removeItem(KEY); Q.reset(); location.reload(); };
    el.querySelector('#lo').onclick = function () { S.tech = null; save(); closeAll(); showLogin(); };
  }

  function openUnit(id) {
    if (Q.isBlank(id)) return openBlank(id);
    var u = Q.get(id); if (!u) return toast('Code non reconnu');
    var ICO = { Installation: 'home', Entretien: 'wrench', 'Réparation': 'alert', Inspection: 'search' };
    var j = JOBS.find(function (x) { return x.unit === u.id; });
    var el = sheet({ title: esc(u.site), sub: u.id + ' · ' + esc(u.quartier),
      body: '<div class="nxt" style="margin-bottom:12px"><div class="ph" style="background-image:url(' + u.photo + ');height:150px"><span>' + esc(u.type) + '</span></div><div class="in"><h2 style="font-size:22px">' + esc(u.marque) + ' ' + esc(u.modele) + '</h2><p>Série ' + esc(u.serie) + ' · ' + esc(u.refr) + (u.btu ? ' · ' + u.btu.toLocaleString('fr-CA') + ' BTU/h' : '') + '</p><div class="tags"><span>' + u.statusLabel + '</span><span>Prochain : ' + Q.fmtShort(u.next) + '</span></div>' +
        (j ? '<div class="acc">' + ico('key') + '<span><b>Consignes d’accès</b>' + esc(j.acces) + '</span></div>' : '') +
        '<div class="acts"><a href="' + maps(u) + '" target="_blank" rel="noopener">' + ico('nav') + 'Itinéraire</a><button type="button" data-quote>' + ico('tag') + 'Soumission</button><a href="' + Q.url(u.id) + '" target="_blank" rel="noopener">' + ico('share') + 'Carnet</a></div></div></div>' +
        '<div class="sec-t">Garanties</div><div class="recap">' + u.garanties.map(function (g) { return '<div><span>' + esc(g.nom) + '</span><b>' + (g.reste > 0 ? 'jusqu’au ' + Q.fmtShort(g.fin) : 'terminée') + '</b></div>'; }).join('') + '</div>' +
        '<div class="sec-t">Historique <small>' + u.hist.length + ' visites</small></div><div class="card"><ol class="tl">' + u.hist.slice().reverse().map(function (h) {
          return '<li data-t="' + esc(h.type) + '"><span class="dot">' + ico(ICO[h.type] || 'wrench') + '</span><div class="when">' + Q.fmt(h.date) + ' · ' + esc(h.tech) + '</div><h3>' + esc(h.type) + '</h3><p>' + esc(h.note) + '</p>' + (h.photos && h.photos.length ? '<div class="ph">' + h.photos.slice(0, 4).map(function (p) { return '<img src="' + p + '" alt="">'; }).join('') + '</div>' : '') + '</li>';
        }).join('') + '</ol></div>',
      foot: '<button class="btn btn--block" type="button" id="ni">' + ico('wrench') + 'Nouvelle intervention</button>' });
    el.querySelector('#ni').onclick = function () {
      var jj = JOBS.find(function (x) { return x.unit === u.id && S.jobs[x.id] !== 'done'; });
      if (jj) S.jobs[jj.id] = 'site';
      startWork({ job: jj, unit: u.id, type: jj ? jj.type : 'Entretien' });
    };
    el.querySelector('[data-quote]').onclick = function () { newQuote(u.id); };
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

  /* ---------- soumissions ---------- */
  function openQuotes() {
    var el = sheet({ title: 'Soumissions', sub: S.quotes.length + ' soumission' + (S.quotes.length > 1 ? 's' : ''),
      body: (S.quotes.length ? S.quotes.map(function (q, i) { return '<button class="list-i" type="button" data-q="' + i + '"><span class="qi">' + ico('tag') + '</span><span><span class="uid">' + q.no + '</span><strong>' + esc(q.site) + '</strong><span>' + Q.fmtShort(q.date) + ' · ' + money(q.total) + '</span></span><span class="st ' + (q.signed ? 'done' : 'route') + '">' + (q.signed ? 'Signée' : 'Envoyée') + '</span></button>'; }).join('') : '<p class="empty">Faites un prix chez le client : choisissez les travaux, les taxes se calculent et le client signe sur l’écran.</p>'),
      foot: '<button class="btn btn--block" type="button" id="nq">' + ico('tag') + 'Nouvelle soumission</button>' });
    el.querySelector('#nq').onclick = function () { var n = JOBS.find(function (j) { return S.jobs[j.id] !== 'done' && Q.get(j.unit); }); newQuote(n ? n.unit : 'ABE-0413'); };
    el.querySelectorAll('[data-q]').forEach(function (b) { b.onclick = function () { viewQuote(S.quotes[+b.dataset.q]); }; });
  }
  function newQuote(uid) {
    var u = Q.get(uid), items = {}, sig = null;
    var el = sheet({ title: 'Nouvelle soumission', sub: u.id + ' · ' + esc(u.site), close: true, body: '<div id="qb"></div>', foot: '<div class="qtot" id="qt"></div><button class="btn btn--block" type="button" id="qs">' + ico('send') + 'Envoyer au client</button>' });
    var qb = el.querySelector('#qb');
    function totals() { var sub = Object.keys(items).reduce(function (a, k) { return a + items[k] * CATALOG[+k][1]; }, 0); return { sub: sub, tps: sub * TPS, tvq: sub * TVQ, total: sub * (1 + TPS + TVQ) }; }
    function drawTot() { var t = totals(); el.querySelector('#qt').innerHTML = '<div><span>Sous-total</span><b>' + money(t.sub) + '</b></div><div><span>TPS 5 % · TVQ 9,975 %</span><b>' + money(t.tps + t.tvq) + '</b></div><div class="g"><span>Total</span><b>' + money(t.total) + '</b></div>'; }
    qb.innerHTML = '<p class="wz-s">Touchez + pour ajouter un travail. Prix de démonstration, à remplacer par la liste de prix d’ABE.</p><div class="parts">' + CATALOG.map(function (c, k) { return '<div class="pt"><strong>' + c[0] + '<small>' + money(c[1]) + '</small></strong><div class="qty"><button type="button" data-k="' + k + '" data-d="-1" aria-label="Moins">−</button><b>0</b><button type="button" data-k="' + k + '" data-d="1" aria-label="Plus">+</button></div></div>'; }).join('') + '</div>' +
      '<span class="lbl-s">Conditions pour le client</span><div class="ta"><textarea id="qn">Prix valide 30 jours. ABE vous aide à remplir la demande de subvention LogisVert si l’appareil y est admissible.</textarea></div>' +
      '<span class="lbl-s">Signature du client (bon pour accord)</span><div class="sig2"><canvas id="qsg"></canvas><span class="line">Bon pour accord</span><button type="button" id="qsc">Effacer</button></div>';
    qb.querySelectorAll('[data-k]').forEach(function (b) { b.onclick = function () { buzz(); var k = b.dataset.k; items[k] = Math.max(0, (items[k] || 0) + +b.dataset.d); if (!items[k]) delete items[k]; var row = b.closest('.pt'); row.querySelector('b').textContent = items[k] || 0; row.classList.toggle('has', !!items[k]); drawTot(); }; });
    sigPad(qb.querySelector('#qsg'), qb.querySelector('#qsc'), function (d) { sig = d; el.querySelector('#qs').innerHTML = ico('send') + (sig ? 'Envoyer la soumission signée' : 'Envoyer au client'); });
    drawTot();
    el.querySelector('#qs').onclick = function () {
      var t = totals(); if (!t.sub) return toast('Ajoutez au moins un travail');
      var n = S.quotes.length + 1, q = { no: 'SOU-' + Q.today.replace(/-/g, '').slice(2) + '-' + String(n).padStart(2, '0'), date: Q.today, unit: u.id, site: u.site, quartier: u.quartier, tech: tech().nom,
        lines: Object.keys(items).map(function (k) { return [CATALOG[+k][0], items[k], CATALOG[+k][1]]; }), note: qb.querySelector('#qn').value.trim(), sub: t.sub, tps: t.tps, tvq: t.tvq, total: t.total, sig: sig, signed: !!sig, synced: !offline() };
      S.quotes.unshift(q); save(); closeSheet(el); toast(q.signed ? 'Soumission signée et envoyée au client' : 'Soumission envoyée au client'); setTimeout(function () { viewQuote(q); }, 360);
    };
  }
  function viewQuote(q) {
    sheet({ title: 'Soumission', sub: q.no, body: '<div class="rep"><div class="rep-h"><img src="/assets/img/logo/abe-logo.png" alt="ABE Climatisation"><div><b>Soumission</b>' + q.no + '<br>' + Q.fmt(q.date) + '</div></div><div class="rep-b">' +
      '<h3>Client</h3><div class="kv"><div><span>Client</span><b>' + esc(q.site) + '</b></div><div><span>Lieu</span><b>' + esc(q.quartier) + '</b></div><div><span>Appareil</span><b>' + q.unit + '</b></div><div><span>Préparée par</span><b>' + esc(q.tech) + '</b></div></div>' +
      '<h3>Travaux</h3><table class="qtab">' + q.lines.map(function (l) { return '<tr><td>' + l[1] + ' × ' + esc(l[0]) + '</td><td>' + money(l[1] * l[2]) + '</td></tr>'; }).join('') +
      '<tr class="s"><td>Sous-total</td><td>' + money(q.sub) + '</td></tr><tr><td>TPS 5 %</td><td>' + money(q.tps) + '</td></tr><tr><td>TVQ 9,975 %</td><td>' + money(q.tvq) + '</td></tr><tr class="g"><td>Total</td><td>' + money(q.total) + '</td></tr></table>' +
      (q.note ? '<h3>Conditions</h3><p>' + esc(q.note) + '</p>' : '') + '<h3>Accord du client</h3>' + (q.sig ? '<img class="sg" src="' + q.sig + '" alt="Signature">' : '<p style="color:var(--sub)">Envoyée au client pour signature.</p>') +
      '</div><div class="rep-f">ABE Climatisation Inc. · 438 938-8530 · Licence RBQ 5747-7218-01 · Prix de démonstration</div></div>',
      foot: '<div class="row"><button class="btn btn--line" type="button" onclick="window.print()">' + ico('print') + 'PDF</button><button class="btn" type="button" onclick="this.closest(\'.scr\').querySelector(\'.back\').click()">' + ico('check') + 'Fermer</button></div>' });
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
    var W = { job: o.job, unit: o.unit, type: o.type, blank: !!o.blank, t0: Date.now(), start: hhmm(), avant: [], apres: [], checks: Q.checklist.slice(0, 4), mes: {}, parts: {}, note: '', interne: '', reco: 'Aucune', sig: null, note5: 0, cl: {}, eq: {}, gar: { g1: 10, g2: 10, g3: 2, freq: 12 } };
    if (W.job && W.blank) { W.cl = { site: W.job.site, quartier: W.job.quartier, rue: W.job.rue, tel: W.job.tel }; }
    var steps = W.type === 'Installation'
      ? [['client', 'Le client'], ['equip', 'L’appareil'], ['avant', 'Photos de l’installation'], ['garantie', 'Garantie et entretien'], ['fin', 'Signature et avis du client']]
      : [['avant', 'Photos à l’arrivée'], ['verif', 'Vérifications et mesures'], ['pieces', 'Pièces utilisées'], ['apres', 'Photos et notes'], ['fin', 'Signature et avis du client']];
    var i = 0, u = Q.get(W.unit);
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
        '<label class="tog" style="margin-top:14px"><span>Le client accepte les rappels d’entretien par texto</span><input type="checkbox" checked><span class="sw"></span></label>';
      if (k === 'equip') h += '<p class="wz-s">Photographiez la plaque signalétique : les champs se remplissent seuls.</p><label class="plate-btn' + (W.eq.marque ? ' done' : '') + '" id="pl">' + ico(W.eq.marque ? 'check' : 'camera') + '<span><strong>' + (W.eq.marque ? 'Plaque lue' : 'Photographier la plaque') + '</strong><span>Lecture automatique (simulée dans la démo)</span></span><input type="file" accept="image/*" capture="environment" hidden id="plf"></label><div id="rd"></div>' +
        '<div class="fld"><label for="f-type">Type</label><select id="f-type">' + ['Thermopompe murale', 'Thermopompe centrale', 'Thermopompe multizone', 'Climatiseur mural', 'Unité de toiture', 'Fournaise'].map(function (t) { return '<option' + (W.eq.type === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></div>' +
        '<div class="row2">' + fld('marque', 'Marque', W.eq.marque) + fld('modele', 'Modèle', W.eq.modele) + '</div>' + fld('serie', 'Numéro de série', W.eq.serie) + '<div class="row2">' + fld('btu', 'BTU/h', W.eq.btu, 'number') + fld('refr', 'Réfrigérant', W.eq.refr) + '</div>';
      if (k === 'avant') h += '<p class="wz-s">' + (W.type === 'Installation' ? 'L’appareil installé, les lignes, le support et la plaque.' : 'L’état de l’appareil avant de commencer. Touchez le crayon pour entourer un problème.') + '</p>' + photos('avant');
      if (k === 'verif') h += '<div class="seg" style="margin-bottom:6px">' + ['Entretien', 'Réparation', 'Inspection'].map(function (t) { return '<label><input type="radio" name="vt" value="' + t + '"' + (W.type === t ? ' checked' : '') + '><span>' + t + '</span></label>'; }).join('') + '</div>' +
        '<span class="lbl-s">Points vérifiés <em id="ckn">' + W.checks.length + ' sur ' + Q.checklist.length + '</em></span><div class="toggles">' + Q.checklist.map(function (c) { return '<label class="tog"><span>' + esc(c) + '</span><input type="checkbox" value="' + esc(c) + '"' + (W.checks.indexOf(c) > -1 ? ' checked' : '') + '><span class="sw"></span></label>'; }).join('') + '</div>' +
        '<span class="lbl-s">Mesures</span><div class="mes">' + mes('hp', 'Haute pression', 'psi') + mes('bp', 'Basse pression', 'psi') + mes('tr', 'Air de retour', '°C') + mes('ts', 'Air soufflé', '°C') + mes('amp', 'Compresseur', 'A') + mes('v', 'Tension', 'V') +
        '<div class="delta"><span>Écart de température</span><b id="dt">' + delta() + '</b></div></div>';
      if (k === 'pieces') h += '<p class="wz-s">Ce qui a été posé ou ajouté. C’est retiré du stock du camion et transmis au bureau pour la facture.</p><div class="parts">' + PARTS.map(function (p) { var q = W.parts[p[0]] || 0, s = S.stock[p[0]] || 0; return '<div class="pt' + (q ? ' has' : '') + '"><strong>' + p[0] + '<small>' + s + ' ' + p[1] + ' dans le camion</small></strong><div class="qty"><button type="button" data-p="' + esc(p[0]) + '" data-d="-1" aria-label="Moins">−</button><b>' + q + '</b><button type="button" data-p="' + esc(p[0]) + '" data-d="1" aria-label="Plus">+</button></div></div>'; }).join('') + '</div>';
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
          (W.type !== 'Installation' ? '<div><span>Points vérifiés</span><b>' + W.checks.length + ' sur ' + Q.checklist.length + '</b></div><div><span>Pièces</span><b>' + (nParts.length ? nParts.map(function (p) { return W.parts[p] + ' × ' + p; }).join(', ') : 'aucune') + '</b></div>' : '<div><span>Appareil</span><b>' + esc((W.eq.marque || '') + ' ' + (W.eq.modele || '')) + '</b></div>') +
          '<div><span>Recommandation</span><b>' + esc(W.reco) + '</b></div></div>' +
          '<span class="lbl-s">Signature du client</span><div class="sig2"><canvas id="sg"></canvas><span class="line">Signature</span><button type="button" id="sgc">Effacer</button></div>' +
          '<span class="lbl-s">Le client note le service</span><div class="stars" id="stars">' + [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" data-s="' + n + '" class="' + (n <= W.note5 ? 'on' : '') + '" aria-label="' + n + ' sur 5">★</button>'; }).join('') + '</div>' +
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
      wb.querySelectorAll('.toggles input').forEach(function (c) { c.onchange = function () { buzz(); collect(); var n = wb.querySelector('#ckn'); if (n) n.textContent = W.checks.length + ' sur ' + Q.checklist.length; }; });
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
      if (k === 'equip' && (!W.eq.marque || !W.eq.modele)) return toast('Photographiez la plaque ou entrez marque et modèle');
      if (i < steps.length - 1) { i++; render(); return; }
      finish(W); clearInterval(timer);
    };
    render();
  }

  function finish(W) {
    var t = tech(), now = new Date(), dur = Math.max(1, Math.round((Date.now() - W.t0) / 60000));
    var smallPh = W.avant.concat(W.apres).slice(0, 4);
    if (W.blank) {
      var u0 = { id: W.unit, site: W.cl.site, quartier: W.cl.quartier, rue: W.cl.rue, type: W.eq.type, marque: W.eq.marque, modele: W.eq.modele, serie: W.eq.serie || '—', btu: +W.eq.btu || 0, refr: W.eq.refr || '—',
        photo: W.avant[0] && W.avant[0].indexOf('data:') !== 0 ? W.avant[0] : IMG + 'thermopompe-gree-support-toiture-720.webp', freq: W.gar.freq || 12,
        garanties: [{ nom: 'Compresseur', ans: W.gar.g1 || 10 }, { nom: 'Pièces', ans: W.gar.g2 || 10 }, { nom: 'Main-d’œuvre ABE', ans: W.gar.g3 || 2 }],
        hist: [{ date: Q.today, type: 'Installation', tech: t.nom, note: W.note, checks: [], photos: smallPh, sig: W.sig }], installed: Q.today, scans: 1 };
      Q.saveUnit(u0);
    } else {
      Q.addVisit(W.unit, { date: Q.today, type: W.type, tech: t.nom, note: W.note || W.type + ' effectué.', checks: W.type === 'Entretien' ? W.checks : [], photos: smallPh, sig: W.sig });
    }
    Object.keys(W.parts).forEach(function (p) { if (W.parts[p]) S.stock[p] = Math.max(0, (S.stock[p] || 0) - W.parts[p]); });
    var u = Q.get(W.unit);
    var n = S.reports.filter(function (r) { return r.date === Q.today; }).length + 1;
    var rep = { no: 'INT-' + Q.today.replace(/-/g, '') + '-' + String(n).padStart(2, '0'), date: Q.today, start: W.start, end: hhmm(now), dur: dur, tech: t.nom, unit: W.unit, site: u.site, quartier: u.quartier, type: W.type,
      checks: W.type === 'Installation' ? [] : W.checks, mes: W.mes, parts: W.parts, avant: W.avant, apres: W.apres, note: W.note, interne: W.interne, reco: W.reco, sig: W.sig, note5: W.note5, synced: !offline() };
    S.reports.unshift(rep);
    if (W.job) S.jobs[W.job.id] = 'done';
    save();
    lowStock().forEach(function (p) { if (W.parts[p[0]]) notify('box', 'Stock bas dans le camion', p[0] + ' : il en reste ' + (S.stock[p[0]] || 0) + '.', 'stock'); });
    closeAll();
    var msg = 'ABE Climatisation : ' + (W.type === 'Installation' ? 'merci pour votre confiance. Le carnet d’entretien de votre appareil est prêt' : 'votre ' + u.type.toLowerCase() + ' a été vérifiée aujourd’hui') + '. Rapport et prochain entretien : abeclimatisation.com/qrcode/a/?id=' + u.id;
    var nextJ = JOBS.find(function (j) { return S.jobs[j.id] !== 'done'; });
    var el = sheet({ title: 'Intervention terminée', sub: rep.no, close: true,
      body: '<div class="done-scr" style="padding-top:10px"><div class="big">' + ico('check') + '</div><h2>' + (rep.synced ? 'Rapport envoyé' : 'Rapport enregistré') + '</h2><p>' + (rep.synced ? 'Le client l’a reçu et le carnet ' + u.id + ' est à jour.' : 'Pas de réseau : il partira tout seul dès le retour du réseau.') + ' Durée : ' + dur + ' min.</p>' +
        '<div class="sms"><small>Texto au client</small>' + esc(msg) + '</div>' + (W.reco === 'Soumission à préparer' ? '<button class="btn btn--line btn--block" type="button" id="mkq" style="margin-bottom:10px">' + ico('tag') + 'Préparer la soumission maintenant</button>' : '') +
        (nextJ ? '<div class="card" style="text-align:left"><small style="color:var(--sub);font-size:12.5px">Prochain rendez-vous · ' + nextJ.time + '</small><b style="display:block;font-size:17px;margin-top:2px">' + esc(jobUnit(nextJ).site) + '</b><span style="font-size:13.5px;color:var(--sub)">' + nextJ.type + ' · ' + esc(jobUnit(nextJ).quartier) + '</span></div>' : '') + '</div>',
      foot: '<button class="btn btn--block" type="button" id="vr">' + ico('doc') + 'Voir le rapport</button><button class="btn btn--line btn--block" style="margin-top:8px" type="button" id="bk">Retour à la journée</button>' });
    el.querySelector('#vr').onclick = function () { openReport(rep); };
    el.querySelector('#bk').onclick = function () { closeAll(); go('today'); };
    var mk = el.querySelector('#mkq'); if (mk) mk.onclick = function () { newQuote(u.id); };
    if (current === 'today') vToday();
  }

  /* ---------- rapport ---------- */
  function openReport(r) {
    var u = Q.get(r.unit) || {};
    var parts = Object.keys(r.parts || {}).filter(function (p) { return r.parts[p]; });
    var M = r.mes || {}, mrow = [['hp', 'Haute pression', 'psi'], ['bp', 'Basse pression', 'psi'], ['tr', 'Air de retour', '°C'], ['ts', 'Air soufflé', '°C'], ['amp', 'Compresseur', 'A'], ['v', 'Tension', 'V']].filter(function (m) { return M[m[0]]; });
    var ph = function (arr, l) { return arr.map(function (p) { return '<div><img src="' + p + '" alt=""><small>' + l + '</small></div>'; }).join(''); };
    var ba = r.avant.length && r.apres.length ? '<h3>Avant et après</h3><div class="ba" id="ba"><img src="' + r.apres[0] + '" alt="Après"><div class="ba-b"><img src="' + r.avant[0] + '" alt="Avant"></div><span class="ba-h"></span><em class="l">Avant</em><em class="r">Après</em><input type="range" min="0" max="100" value="50" aria-label="Comparer avant et après"></div>' : '';
    var html = '<div class="rep"><div class="rep-h"><img src="/assets/img/logo/abe-logo.png" alt="ABE Climatisation"><div><b>Rapport d’intervention</b>' + r.no + '<br>' + Q.fmt(r.date) + '</div></div><div class="rep-b">' +
      '<h3>Client et appareil</h3><div class="kv"><div><span>Client</span><b>' + esc(r.site) + '</b></div><div><span>Lieu</span><b>' + esc(r.quartier || u.quartier || '') + '</b></div><div><span>Appareil</span><b>' + esc(u.type || '') + '</b></div><div><span>Marque et modèle</span><b>' + esc((u.marque || '') + ' ' + (u.modele || '')) + '</b></div><div><span>Série</span><b>' + esc(u.serie || '') + '</b></div><div><span>Étiquette</span><b>' + r.unit + '</b></div></div>' +
      '<h3>Intervention</h3><div class="kv"><div><span>Type</span><b>' + r.type + '</b></div><div><span>Technicien</span><b>' + esc(r.tech) + '</b></div><div><span>Arrivée · départ</span><b>' + r.start + ' · ' + r.end + '</b></div><div><span>Durée sur place</span><b>' + r.dur + ' min</b></div></div>' +
      (r.checks && r.checks.length ? '<h3>Points vérifiés</h3><ul>' + r.checks.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' : '') +
      (mrow.length ? '<h3>Mesures</h3><div class="kv">' + mrow.map(function (m) { return '<div><span>' + m[1] + '</span><b>' + String(M[m[0]]).replace('.', ',') + ' ' + m[2] + '</b></div>'; }).join('') + '</div>' : '') +
      (parts.length ? '<h3>Pièces utilisées</h3><ul>' + parts.map(function (p) { return '<li>' + r.parts[p] + ' × ' + esc(p) + '</li>'; }).join('') + '</ul>' : '') +
      (r.note ? '<h3>Travaux et remarques</h3><p>' + esc(r.note) + '</p>' : '') +
      (r.reco && r.reco !== 'Aucune' ? '<h3>Recommandation</h3><p>' + esc(r.reco) + '</p>' : '') + ba +
      ((r.avant.length || r.apres.length) ? '<h3>Photos</h3><div class="phs2">' + ph(r.avant, r.type === 'Installation' ? 'Installation' : 'Avant') + ph(r.apres, 'Après') + '</div>' : '') +
      '<h3>Signature du client</h3>' + (r.sig ? '<img class="sg" src="' + r.sig + '" alt="Signature">' : '<p style="color:var(--sub)">Client absent, rapport envoyé par texto.</p>') +
      (r.note5 ? '<h3>Avis du client</h3><p class="st5">' + '★★★★★'.slice(0, r.note5) + '<span>' + '★★★★★'.slice(r.note5) + '</span> ' + r.note5 + ' sur 5</p>' : '') +
      '</div><div class="rep-f">ABE Climatisation Inc. · 6199 boulevard Métropolitain Est, Saint-Léonard · 438 938-8530 · Licence RBQ 5747-7218-01</div></div>' +
      (r.interne ? '<div class="card" style="margin-top:12px"><b style="font-size:13px;color:var(--orange-600)">Note interne (non envoyée au client)</b><p style="font-size:14px;margin-top:4px">' + esc(r.interne) + '</p></div>' : '');
    var el = sheet({ title: 'Rapport', sub: r.no, body: html,
      foot: '<div class="row"><button class="btn btn--line" type="button" onclick="window.print()">' + ico('print') + 'PDF</button><button class="btn" type="button" id="shr">' + ico('share') + 'Partager</button></div>' });
    var bai = el.querySelector('.ba-b img'); if (bai) bai.style.width = el.querySelector('.ba').offsetWidth + 'px';
    var rg = el.querySelector('#ba input'); if (rg) rg.oninput = function () { el.querySelector('.ba-b').style.width = rg.value + '%'; el.querySelector('.ba-h').style.left = rg.value + '%'; };
    el.querySelector('#shr').onclick = function () {
      var url = location.origin + Q.url(r.unit);
      if (navigator.share) navigator.share({ title: 'Rapport ' + r.no + ' · ABE Climatisation', text: 'Rapport d’intervention ' + r.no, url: url }).catch(function () {});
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
    img.onload = function () { var s = Math.min(1, 1100 / Math.max(img.width, img.height)); cv.width = img.width * s; cv.height = img.height * s; x.drawImage(img, 0, 0, cv.width, cv.height); x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = Math.max(4, cv.width / 110); };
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
      if (b.hasAttribute('data-ok')) { cb(cv.toDataURL('image/jpeg', .78)); o.remove(); toast('Photo annotée'); }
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

  // ouverture directe par lien (?scan=ABE-0412)
  var direct = Q.param('scan');
  if (direct) setTimeout(function () { if (S.tech && S.onb[S.tech]) openUnit(direct.toUpperCase()); }, 1300);
})();
