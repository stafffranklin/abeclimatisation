/* =========================================================
   ABE Climatisation · Carnet d'entretien QR (démonstration)
   Données fictives. Les dates sont exprimées en jours par
   rapport à aujourd'hui pour que la démo reste toujours à jour.
   Les modifications faites pendant la démo sont gardées dans
   le navigateur (localStorage) et peuvent être réinitialisées.
   Réalisé par TagVolt Agency.
   ========================================================= */
(function () {
  'use strict';

  var KEY = 'abe-qr-demo-v1';
  var DAY = 86400000;
  var T0 = (function () { var d = new Date(); d.setHours(12, 0, 0, 0); return d.getTime(); })();
  function at(offset) { return new Date(T0 + offset * DAY).toISOString().slice(0, 10); }

  var PHOTO = '/assets/img/realisations/';
  var TECHS = { jb: 'Jonathan B.', kl: 'Kevin L.', sm: 'Samuel M.' };

  var CHECK_ENTRETIEN = ['Filtres nettoyés', 'Serpentins nettoyés', 'Drain vérifié', 'Pression du réfrigérant vérifiée', 'Connexions électriques serrées', 'Essai chauffage et climatisation'];

  /* id, résidence, quartier, rue, type, marque, modèle, série, BTU, réfrigérant,
     photo, fréquence (mois), garanties [nom, années], historique [jours, type, tech, note], scans */
  var RAW = [
    ['ABE-0412', 'Résidence Tremblay', 'Saint-Léonard', 'rue Jean-Talon Est', 'Thermopompe murale', 'Gree', 'Sapphire 12 000', 'GS12-4471-QC', 12000, 'R-410A', 'thermopompe-gree-mur-brique', 12,
      [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
      [[-930, 'Installation', 'jb', 'Installation sur support mural, ligne de 4,5 m isolée, test d’étanchéité à l’azote.'],
       [-560, 'Entretien', 'kl', 'Entretien annuel. Filtres très encrassés : rappel au client de les rincer chaque mois en saison.'],
       [-190, 'Entretien', 'jb', 'Entretien annuel complet, appareil en bon état.']], 14],
    ['ABE-0413', 'Résidence Gagnon', 'Anjou', 'avenue de la Nantaise', 'Thermopompe centrale', 'Gree', 'Flexx 36 000', 'GF36-1180-QC', 36000, 'R-410A', 'thermopompe-centrale-gree-sous-sol', 12,
      [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
      [[-720, 'Installation', 'sm', 'Remplacement d’une fournaise au mazout par thermopompe centrale. Dossier LogisVert remis au client.'],
       [-345, 'Entretien', 'kl', 'Entretien annuel, remplacement du filtre 16×25×1.']], 9],
    ['ABE-0414', 'Résidence Roy', 'Laval (Vimont)', 'boulevard des Laurentides', 'Thermopompe murale', 'Zephyr', 'Arctic 18 000', 'ZA18-9032-QC', 18000, 'R-32', '/qrcode/assets/img/zephyr-etiquette-qr-720.webp', 12,
      [['Compresseur', 10], ['Pièces', 7], ['Main-d’œuvre ABE', 2]],
      [[-340, 'Installation', 'jb', 'Unité extérieure sur base surélevée pour la neige, drain chauffant non requis.']], 6],
    ['ABE-0415', 'Triplex Bouchard', 'Rosemont', 'rue Masson', 'Thermopompe multizone', 'Gree', 'Multi 3 zones 24 000', 'GM24-3307-QC', 24000, 'R-410A', 'trois-thermopompes-gree-mur-brique', 12,
      [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
      [[-1100, 'Installation', 'sm', 'Trois unités murales, une par logement.'],
       [-740, 'Entretien', 'kl', 'Entretien des trois unités.'],
       [-300, 'Entretien', 'kl', 'Entretien des trois unités. Logement 2 : télécommande remplacée.'],
       [-120, 'Réparation', 'jb', 'Sonde de température extérieure remplacée (code d’erreur F3). Pièce couverte par la garantie.']], 21],
    ['ABE-0416', 'Dépanneur Côté', 'Saint-Léonard', 'boulevard Lacordaire', 'Unité de toiture', 'Comfortmaker', 'RTU 5 tonnes', 'CM60-7714-QC', 60000, 'R-410A', 'comfortmaker-installation-toiture', 6,
      [['Compresseur', 10], ['Pièces', 5], ['Main-d’œuvre ABE', 1]],
      [[-600, 'Installation', 'sm', 'Installation à la grue, raccord au conduit existant.'],
       [-410, 'Entretien', 'kl', 'Entretien semestriel, courroie ajustée.'],
       [-230, 'Entretien', 'kl', 'Entretien semestriel.'],
       [-205, 'Réparation', 'jb', 'Contacteur remplacé après un appel de service.']], 33],
    ['ABE-0417', 'Résidence Lavoie', 'Montréal-Nord', 'rue Fleury Est', 'Thermopompe murale', 'LG', 'Art Cool 12 000', 'LG12-5520-QC', 12000, 'R-32', 'thermopompe-lg-mur-brique', 12,
      [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
      [[-300, 'Installation', 'jb', 'Installation et mise en service, démonstration de la télécommande au client.']], 4],
    ['ABE-0418', 'Résidence Pelletier', 'Laval (Chomedey)', 'boulevard Cartier Ouest', 'Thermopompe murale', 'Gree', 'Sapphire 9 000', 'GS09-2251-QC', 9000, 'R-410A', 'thermopompe-gree-hiver-mur', 12,
      [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
      [[-820, 'Installation', 'kl', 'Installation sur mur de brique.'],
       [-470, 'Entretien', 'jb', 'Entretien annuel.']], 3],
    ['ABE-0419', 'Résidence Morin', 'Rivière-des-Prairies', 'boulevard Perras', 'Thermopompe murale', 'Gree', 'Sapphire 12 000', 'GS12-6610-QC', 12000, 'R-410A', 'thermopompe-gree-neige-sol', 12,
      [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
      [[-500, 'Installation', 'sm', 'Unité au sol sur support anti-neige.'],
       [-150, 'Entretien', 'kl', 'Entretien annuel. Le client a demandé un rappel par texto.']], 8],
    ['ABE-0420', 'Immeuble Saint-Michel', 'Saint-Michel', 'rue Jarry Est', 'Thermopompes (6 unités)', 'Kinghome', 'Série K 12 000', 'KH12-8890-QC', 72000, 'R-410A', 'rangee-thermopompes-kinghome-immeuble', 12,
      [['Compresseur', 7], ['Pièces', 5], ['Main-d’œuvre ABE', 1]],
      [[-640, 'Installation', 'sm', 'Six unités, une par logement. Contrat d’entretien avec le propriétaire.'],
       [-275, 'Entretien', 'kl', 'Entretien des six unités, logement 4 : drain débouché.']], 17],
    ['ABE-0421', 'Résidence Fortin', 'Saint-Léonard', 'rue Valdombre', 'Thermopompe murale', 'Gree', 'Sapphire 12 000', 'GS12-7012-QC', 12000, 'R-410A', 'thermopompe-gree-support-toiture', 12,
      [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
      [[-60, 'Installation', 'jb', 'Installation sur support de toiture. Subvention LogisVert : dossier envoyé.']], 2],
    ['ABE-0422', 'Résidence Ouellet', 'Anjou', 'boulevard des Galeries-d’Anjou', 'Climatiseur mural', 'Gree', 'Lomo 9 000', 'GL09-1144-QC', 9000, 'R-32', 'climatiseur-gree-mural-salon', 12,
      [['Compresseur', 7], ['Pièces', 5], ['Main-d’œuvre ABE', 1]],
      [[-760, 'Installation', 'kl', 'Climatiseur mural dans le salon.'],
       [-330, 'Entretien', 'jb', 'Entretien annuel.']], 5],
    ['ABE-0423', 'Restaurant Chez Nadia', 'Villeray', 'rue Saint-Hubert', 'Unité de toiture', 'Gree', 'Commercial 48 000', 'GC48-2290-QC', 48000, 'R-410A', 'deux-thermopompes-gree-toit-commercial', 6,
      [['Compresseur', 5], ['Pièces', 5], ['Main-d’œuvre ABE', 1]],
      [[-380, 'Installation', 'sm', 'Deux unités sur toit commercial.'],
       [-150, 'Entretien', 'kl', 'Entretien semestriel, serpentins très gras (cuisine) : fréquence de 6 mois recommandée.']], 12]
  ];

  var BLANKS = ['ABE-0601', 'ABE-0602', 'ABE-0603', 'ABE-0604', 'ABE-0605', 'ABE-0606', 'ABE-0607', 'ABE-0608', 'ABE-0609', 'ABE-0610', 'ABE-0611', 'ABE-0612'];

  var BASE_REQUESTS = [
    { id: 'R-1031', unit: 'ABE-0420', date: at(-2), symptoms: ['Ne chauffe plus assez'], message: 'Logement 3, la locataire dit que l’air sort tiède depuis hier soir.', nom: 'Gestion Saint-Michel', tel: '514 555-0142', statut: 'nouvelle', via: 'QR' },
    { id: 'R-1027', unit: 'ABE-0416', date: at(-9), symptoms: ['Bruit inhabituel'], message: 'Cliquetis au démarrage.', nom: 'Dépanneur Côté', tel: '514 555-0187', statut: 'planifiée', via: 'QR' }
  ];

  function hydrate(r) {
    var hist = r[13].map(function (h) {
      return { date: at(h[0]), type: h[1], tech: TECHS[h[2]], note: h[3], checks: h[1] === 'Entretien' ? CHECK_ENTRETIEN.slice() : [] };
    });
    return {
      id: r[0], site: r[1], quartier: r[2], rue: r[3], type: r[4], marque: r[5], modele: r[6], serie: r[7],
      btu: r[8], refr: r[9], photo: r[10].charAt(0) === '/' ? r[10] : PHOTO + r[10] + (r[10].charAt(0) === '/' ? '' : r[10].indexOf('sous-sol') > -1 || r[10].indexOf('salon') > -1 || r[10].indexOf('comfortmaker') > -1 ? '.webp' : '-720.webp'),
      freq: r[11], garanties: r[12].map(function (g) { return { nom: g[0], ans: g[1] }; }),
      hist: hist, installed: hist[0].date, scans: r[14]
    };
  }

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }

  function addMonths(iso, m) { var d = new Date(iso + 'T12:00:00'); d.setMonth(d.getMonth() + m); return d.toISOString().slice(0, 10); }
  function daysUntil(iso) { return Math.round((new Date(iso + 'T12:00:00').getTime() - T0) / DAY); }

  function compute(u) {
    var last = u.hist[u.hist.length - 1];
    var lastMaint = u.hist.slice().reverse().find(function (h) { return h.type === 'Entretien' || h.type === 'Installation'; }) || last;
    u.lastVisit = last.date;
    u.next = addMonths(lastMaint.date, u.freq);
    u.dueIn = daysUntil(u.next);
    u.status = u.dueIn < 0 ? 'late' : (u.dueIn <= 45 ? 'soon' : 'ok');
    u.statusLabel = { late: 'Entretien en retard', soon: 'Entretien à prévoir', ok: 'À jour' }[u.status];
    u.garanties.forEach(function (g) { g.fin = addMonths(u.installed, g.ans * 12); g.reste = daysUntil(g.fin); });
    var s = load();
    u.reminder = (s.reminders || {})[u.id] || null;
    return u;
  }

  var API = {
    techs: TECHS,
    checklist: CHECK_ENTRETIEN,
    blanks: BLANKS,
    today: at(0),
    at: at,
    daysUntil: daysUntil,
    all: function () {
      var s = load(), units = {};
      RAW.forEach(function (r) { units[r[0]] = hydrate(r); });
      Object.keys(s.units || {}).forEach(function (id) { units[id] = JSON.parse(JSON.stringify(s.units[id])); });
      return Object.keys(units).sort().map(function (id) { return compute(units[id]); });
    },
    get: function (id) { id = (id || '').toUpperCase(); return API.all().find(function (u) { return u.id === id; }) || null; },
    isBlank: function (id) { return BLANKS.indexOf((id || '').toUpperCase()) > -1 && !API.get(id); },
    saveUnit: function (u) {
      var s = load(); s.units = s.units || {};
      var c = JSON.parse(JSON.stringify(u));
      ['lastVisit', 'next', 'dueIn', 'status', 'statusLabel', 'reminder'].forEach(function (k) { delete c[k]; });
      s.units[u.id] = c; save(s);
    },
    addVisit: function (id, v) { var u = API.get(id); if (!u) return; u.hist.push(v); API.saveUnit(u); },
    requests: function () { var s = load(); return (s.requests || []).concat(BASE_REQUESTS).map(function (r) { var o = (s.reqStatus || {})[r.id]; if (o) r.statut = o; return r; }); },
    addRequest: function (r) { var s = load(); s.requests = s.requests || []; r.id = 'R-' + (1040 + s.requests.length); r.date = at(0); r.statut = 'nouvelle'; r.via = 'QR'; s.requests.unshift(r); save(s); return r; },
    setRequestStatus: function (id, st) { var s = load(); s.reqStatus = s.reqStatus || {}; s.reqStatus[id] = st; save(s); },
    markReminded: function (ids, canal) { var s = load(); s.reminders = s.reminders || {}; ids.forEach(function (id) { s.reminders[id] = { date: at(0), canal: canal }; }); save(s); },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} },
    fmt: function (iso, opt) {
      if (!iso) return '';
      return new Date(iso + 'T12:00:00').toLocaleDateString('fr-CA', opt || { day: 'numeric', month: 'long', year: 'numeric' });
    },
    fmtShort: function (iso) { return API.fmt(iso, { day: 'numeric', month: 'short', year: 'numeric' }); },
    duree: function (days) {
      var a = Math.abs(days);
      if (a < 45) return a + (a > 1 ? ' jours' : ' jour');
      if (a < 365) return Math.round(a / 30.4) + ' mois';
      var y = Math.floor(a / 365), m = Math.round((a - y * 365) / 30.4);
      return y + (y > 1 ? ' ans' : ' an') + (m ? ' ' + m + ' mois' : '');
    },
    esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
    qr: function (id) { return '/qrcode/assets/qr/' + id + '.svg'; },
    url: function (id) { return '/qrcode/a/?id=' + id; },
    ico: function (n, cls) { return '<svg class="ico ' + (cls || '') + '" aria-hidden="true"><use href="/qrcode/assets/icons.svg#i-' + n + '"/></svg>'; }
  };

  window.ABEQR = API;
})();
