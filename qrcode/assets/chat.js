/* =========================================================
   ABE · messagerie instantanée (composant partagé)
   ABEChat.create({ el, side:'tech'|'bureau', tech, api, quick, title })
   - synchronisation toutes les 2 secondes (messages, « écrit… », lu)
   - photos, caméra, fichiers, messages vocaux, émojis
   - accusés de lecture, nouvel envoi si échec, visionneuse d'images
   Réalisé par TagVolt Agency.
   ========================================================= */
(function () {
  'use strict';
  var SV = {
    ban: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 011-1h10"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12 2-12 2z"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 0 0-7 0v6A3.5 3.5 0 0 0 12 15zm6-3.5a6 6 0 0 1-12 0H4.3a7.7 7.7 0 0 0 6.85 7.64V22h1.7v-2.86a7.7 7.7 0 0 0 6.85-7.64z"/></svg>',
    smile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9.2"/><path d="M8.3 14.2a4.6 4.6 0 0 0 7.4 0"/><circle cx="9" cy="9.8" r=".6" fill="currentColor"/><circle cx="15" cy="9.8" r=".6" fill="currentColor"/></svg>',
    kbd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7 14h10"/></svg>',
    clip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m20.5 11.5-8.3 8.3a5.3 5.3 0 0 1-7.5-7.5l8.6-8.6a3.5 3.5 0 0 1 5 5l-8.6 8.6a1.8 1.8 0 0 1-2.5-2.5l7.9-7.9"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.8l1.5-2.2h6.4L16.7 7h2.8A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><circle cx="12" cy="12.8" r="3.6"/></svg>',
    img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="m21 15.5-5-5L5 20"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 4.5h4v15h-4zm7 0h4v15h-4z"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" width="20" height="20"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    tick1: '<svg class="ch-tick" viewBox="0 0 16 11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m1.5 6 3 3L11 2"/></svg>',
    tick2: '<svg class="ch-tick read" viewBox="0 0 16 11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m1.5 6 3 3L11 2M7.5 9 14.5 2"/></svg>',
    clock: '<svg class="ch-tick" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="8" cy="8" r="6"/><path d="M8 5v3.3l2 1.4"/></svg>'
  };
  var EMO = [
    ['😀', '😀 😃 😄 😁 😆 😅 😂 🤣 🙂 😉 😊 😇 🥰 😍 😘 😋 😛 😜 🤪 😎 🤩 🥳 🤔 🤨 😐 😑 😶 🙄 😏 😬 😌 😔 😴 😷 🤒 🥵 🥶 😵 🤯 😕 😟 😮 😲 😳 🥺 😢 😭 😱 😤 😡 🤬 😈 💀 🤡'],
    ['👍', '👍 👎 👌 ✌️ 🤞 🤟 🤙 👋 🙌 👏 🙏 🤝 💪 👊 ✊ ☝️ 👆 👇 👈 👉 ✋ 🖐️ 🫡 🤷 🤦 🙋 🙆 🙅 👀 💯'],
    ['🔧', '🔧 🔨 🪛 🔩 ⚙️ 🧰 🪜 🧯 🔥 ❄️ 🌡️ 💧 💨 🌬️ ⚡ 🔌 💡 🏠 🏢 🏭 🚚 🚐 🛠️ 📦 🧾 💵 💳 📷 📞 📅 ⏰ ⏱️ 📍 🗺️ 🅿️ 🔑 🐕 ☕ 🍩 🍕'],
    ['✅', '✅ ☑️ ✔️ ❌ ⚠️ 🚫 ❗ ❓ ‼️ ⭐ 🌟 ✨ 💥 🎉 🎊 🏆 🥇 👌 🆗 🆕 🔴 🟠 🟡 🟢 🔵 ⬆️ ⬇️ ➡️ ⬅️ ❤️ 🧡 💙 💚 🤍']
  ];
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juill.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var fine = matchMedia('(pointer:fine)').matches;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function linkify(s) { return esc(s).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/(\+?1?[ .-]?\(?\d{3}\)?[ .-]?\d{3}[ .-]\d{4})/g, function (m) { return '<a href="tel:' + m.replace(/[^\d+]/g, '') + '">' + m + '</a>'; }); }
  function hhmm(t) { var d = new Date(+t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function dayLbl(t) {
    var d = new Date(+t), n = new Date(), y = new Date(); y.setDate(n.getDate() - 1);
    if (d.toDateString() === n.toDateString()) return 'Aujourd’hui';
    if (d.toDateString() === y.toDateString()) return 'Hier';
    return d.toLocaleDateString('fr-CA', { weekday: 'long' }) + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()];
  }
  function size(n) { return n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(n / 1024)) + ' Ko'; }
  function onlyEmoji(s) { return s && s.length <= 12 && /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\u200d|\ufe0f|\s)+$/u.test(s) && /\p{Extended_Pictographic}/u.test(s); }
  function ext(n, t) { var e = (n || '').split('.').pop().toUpperCase(); if (/PDF/.test(t)) return ['PDF', '']; if (/word|DOC/i.test(t + e)) return ['DOC', 'doc']; if (/sheet|excel|XLS/i.test(t + e)) return ['XLS', 'xls']; return [e.slice(0, 4) || 'FICH', 'txt']; }
  function cid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function shrink(file, cb) {
    if (file.type === 'image/gif' || file.size < 350000) { var r0 = new FileReader(); r0.onload = function () { cb(r0.result); }; r0.readAsDataURL(file); return; }
    var r = new FileReader();
    r.onload = function () { var im = new Image(); im.onload = function () { var s = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', .82)); }; im.onerror = function () { cb(r.result); }; im.src = r.result; };
    r.readAsDataURL(file);
  }
  function lightbox(src, name) {
    var o = document.createElement('div'); o.className = 'ch-lb';
    o.innerHTML = '<header><span>' + esc(name || 'Photo') + '</span><div><a href="' + src + '" download="' + esc(name || 'photo.jpg') + '" aria-label="Télécharger">' + SV.dl + '</a><button type="button" aria-label="Fermer">' + SV.x + '</button></div></header><img src="' + src + '" alt="">';
    document.body.appendChild(o);
    o.querySelector('button').onclick = function () { o.remove(); };
    o.querySelector('img').onclick = function () { o.remove(); };
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { o.remove(); document.removeEventListener('keydown', k); } });
  }

  function create(o) {
    var el = o.el, side = o.side, mine = side, other = side === 'tech' ? 'bureau' : 'tech';
    var msgs = [], pend = [], lastId = 0, modT = 0, readUpto = 0, typing = false, files = [], alive = true, busy = false, lastTypingSent = 0, firstLoad = true, unseen = 0;
    var rec = null;
    el.innerHTML = '<div class="ch"><div class="ch-list" role="log" aria-live="polite"></div><button class="ch-down" type="button" hidden aria-label="Derniers messages">' + SV.down + '<b hidden></b></button>' +
      (o.quick && o.quick.length ? '<div class="ch-quick">' + o.quick.map(function (q) { return '<button type="button">' + esc(q) + '</button>'; }).join('') + '</div>' : '') +
      '<div class="ch-pre" hidden></div><div class="ch-cmp"><div class="ch-field"><button class="ch-ib" type="button" data-emo aria-label="Émojis">' + SV.smile + '</button>' +
      '<textarea rows="1" placeholder="' + esc(o.placeholder || 'Message') + '" enterkeyhint="send" aria-label="Message"></textarea>' +
      '<button class="ch-ib" type="button" data-att aria-label="Joindre un fichier">' + SV.clip + '</button>' + (fine ? '' : '<label class="ch-ib" aria-label="Prendre une photo">' + SV.cam + '<input type="file" accept="image/*" capture="environment" hidden data-camin></label>') + '</div>' +
      '<button class="ch-send" type="button" aria-label="Message vocal">' + SV.mic + '</button></div></div>';
    var root = el.firstChild, list = root.querySelector('.ch-list'), ta = root.querySelector('textarea'), sendB = root.querySelector('.ch-send'), pre = root.querySelector('.ch-pre'), downB = root.querySelector('.ch-down'), cmp = root.querySelector('.ch-cmp');

    function q(extra) { return (o.tech ? '&tech=' + o.tech : '') + (extra || ''); }
    function nearBottom() { return list.scrollHeight - list.scrollTop - list.clientHeight < 120; }
    function toBottom(smooth) { list.scrollTo({ top: list.scrollHeight, behavior: smooth ? 'smooth' : 'auto' }); unseen = 0; downB.hidden = true; }

    function bubble(m, prev, isPend) {
      var me = m.sender === mine, cont = prev && prev.sender === m.sender && (m.t - prev.t) < 300000 && new Date(+prev.t).toDateString() === new Date(+m.t).toDateString();
      var read = me && !isPend && m.id && m.id <= readUpto;
      var meta = '<span class="ch-meta">' + hhmm(m.t) + (me ? (isPend ? (m.fail ? '' : SV.clock) : (read ? SV.tick2 : SV.tick1)) : '') + '</span>';
      var body, cls = '';
      var src = m.file || m.local;
      if (m.kind === 'image' && src) { cls = ' med'; body = '<img class="ch-img" src="' + src + '" alt="Photo" loading="lazy" data-lb="' + esc(src) + '" data-n="' + esc(m.fname || '') + '">' + (m.text ? '<div class="ch-cap">' + linkify(m.text) + '</div>' : ''); }
      else if (m.kind === 'video' && src) { cls = ' med'; body = '<video class="ch-vid" src="' + src + '" controls preload="metadata" playsinline></video>' + (m.text ? '<div class="ch-cap">' + linkify(m.text) + '</div>' : ''); }
      else if (m.kind === 'audio' && src) { cls = ' med'; body = '<div class="ch-aud" data-src="' + esc(src) + '"><button type="button" aria-label="Écouter">' + SV.play + '</button><div class="wv">' + wave(m.id || m.cid) + '</div><small>' + (m.dur ? fmtDur(m.dur) : '0:00') + '</small></div>'; }
      else if (m.kind === 'file' && src) { var e = ext(m.fname, m.ftype); cls = ' med'; body = '<a class="ch-file" href="' + src + '" target="_blank" rel="noopener" download="' + esc(m.fname) + '"><i class="' + e[1] + '">' + e[0] + '</i><span><b>' + esc(m.fname) + '</b><small>' + size(m.fsize || 0) + ' · ouvrir</small></span></a>' + (m.text ? '<div class="ch-cap">' + linkify(m.text) + '</div>' : ''); }
      else if (m.del) { cls = ' del'; body = '<span class="ch-del">' + SV.ban + (me ? 'Vous avez supprimé ce message' : 'Ce message a été supprimé') + '</span>'; meta = '<span class="ch-meta">' + hhmm(m.t) + '</span>'; }
      else { if (onlyEmoji(m.text)) cls = ' emo'; body = linkify(m.text); }
      if (!isPend && m.id) body += '<button class="ch-mn" type="button" data-mn="' + m.id + '" aria-label="Options du message">' + SV.chev + '</button>';
      return '<div class="ch-m ' + (me ? 'me' : 'them') + (cont ? ' cont' : '') + (isPend ? ' pend' : '') + (m.fail ? ' fail' : '') + '"' + (isPend ? ' data-cid="' + m.cid + '"' : ' data-id="' + m.id + '"') + '>' +
        (!me && !cont ? '<span class="ch-who">' + esc(m.who) + '</span>' : '') +
        '<div class="ch-b' + cls + '">' + body + meta + '</div>' + (m.fail ? '<button class="ch-retry" type="button" data-retry="' + m.cid + '">Non envoyé · toucher pour réessayer</button>' : '') + '</div>';
    }
    function wave(seed) { var s = String(seed || 'x'), h = 0, out = ''; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; for (var k = 0; k < 28; k++) { h = (h * 1103515245 + 12345) | 0; out += '<i style="height:' + (25 + Math.abs(h % 75)) + '%"></i>'; } return out; }
    function fmtDur(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
    function render(keep) {
      var atBottom = nearBottom(), prevH = list.scrollHeight, prevTop = list.scrollTop;
      var all = msgs.concat(pend), html = '', day = '', prev = null;
      if (!all.length) html = '<div class="ch-empty"><b>' + esc(o.emptyTitle || 'Aucun message') + '</b>' + esc(o.emptyText || 'Écrivez le premier message. Photos, fichiers et messages vocaux sont acceptés.') + '</div>';
      all.forEach(function (m) { var d = dayLbl(m.t); if (d !== day) { day = d; html += '<div class="ch-day">' + d + '</div>'; prev = null; } html += bubble(m, prev, pend.indexOf(m) > -1); prev = m; });
      if (typing) html += '<div class="ch-typing"><span><i></i><i></i><i></i></span>' + esc(o.otherName || (side === 'tech' ? 'Le bureau' : 'Le technicien')) + ' écrit…</div>';
      list.innerHTML = html;
      list.querySelectorAll('.ch-img').forEach(function (im) { im.addEventListener('load', function () { if (atBottom || firstLoad) toBottom(); }, { once: true }); });
      if (firstLoad || atBottom || keep === 'bottom') toBottom(); else list.scrollTop = prevTop;
    }
    function merge(arr) {
      var added = 0;
      (arr || []).forEach(function (m) {
        if (msgs.some(function (x) { return x.id === m.id; })) return;
        var pi = m.cid ? pend.findIndex(function (p) { return p.cid === m.cid; }) : -1;
        if (pi > -1) { if (pend[pi].dur) m.dur = pend[pi].dur; pend.splice(pi, 1); }
        else if (m.sender !== mine) added++;
        msgs.push(m); lastId = Math.max(lastId, m.id);
      });
      msgs.sort(function (a, b) { return a.id - b.id; });
      return added;
    }
    function applyMods(arr) {
      var n = 0;
      (arr || []).forEach(function (u) {
        var k = msgs.findIndex(function (x) { return x.id === u.id; });
        if (k < 0) return;
        if (u.hide) msgs.splice(k, 1); else msgs[k] = u;
        n++;
      });
      return n;
    }
    /* ---- supprimer : pour moi ou pour tout le monde (comme WhatsApp) ---- */
    function closeMenu() { var s = document.querySelector('.ch-sheet'); if (s) s.remove(); }
    function openMenu(id) {
      var m = msgs.find(function (x) { return x.id === id; }); if (!m) return;
      closeMenu();
      if (navigator.vibrate) navigator.vibrate(15);
      var me = m.sender === mine, prev = m.del ? '' : (m.kind === 'image' ? 'Photo' : m.kind === 'audio' ? 'Message vocal' : m.kind === 'video' ? 'Vidéo' : m.kind === 'file' ? (m.fname || 'Fichier') : m.text);
      var sh = document.createElement('div'); sh.className = 'ch-sheet';
      sh.innerHTML = '<div class="ch-sh" role="dialog" aria-modal="true" aria-label="Supprimer le message"><b>Supprimer ce message ?</b>' + (prev ? '<p>« ' + esc(prev.length > 90 ? prev.slice(0, 90) + '…' : prev) + ' »</p>' : '') +
        (me && !m.del ? '<button type="button" class="red" data-do="tous">' + SV.trash + 'Supprimer pour tout le monde</button>' : '') +
        '<button type="button" class="red" data-do="moi">' + SV.trash + 'Supprimer pour moi</button>' +
        (m.text && !m.del ? '<button type="button" data-do="copie">' + SV.copy + 'Copier le texte</button>' : '') +
        '<button type="button" class="no" data-do="non">Annuler</button></div>';
      document.body.appendChild(sh);
      sh.addEventListener('click', function (e) {
        if (e.target === sh) return closeMenu();
        var b = e.target.closest('[data-do]'); if (!b) return;
        var d = b.dataset.do; closeMenu();
        if (d === 'copie') { try { navigator.clipboard.writeText(m.text); if (o.toast) o.toast('Texte copié'); } catch (er) {} return; }
        if (d === 'non') return;
        var k = msgs.indexOf(m), backup = Object.assign({}, m);
        if (d === 'moi') msgs.splice(k, 1); else { m.del = 1; m.kind = 'deleted'; m.text = ''; m.file = null; }
        render();
        o.api('msg_suppr', { id: m.id, mode: d, tech_id: o.tech || undefined }).then(function (j) {
          if (j && j.ok) { if (o.toast) o.toast(d === 'tous' ? 'Supprimé pour tout le monde' : 'Supprimé pour vous'); return; }
          if (d === 'moi') msgs.splice(k, 0, backup); else Object.assign(m, backup);
          render(); if (o.toast) o.toast((j && j.message) || 'Suppression impossible');
        }).catch(function () { if (d === 'moi') msgs.splice(k, 0, backup); else Object.assign(m, backup); render(); if (o.toast) o.toast('Pas de réseau, réessayez'); });
      });
      document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { closeMenu(); document.removeEventListener('keydown', k); } });
      var first = sh.querySelector('button'); if (first) first.focus();
    }
    function load() {
      return o.api('chat', null, q()).then(function (j) {
        if (!j.ok) return;
        msgs = []; lastId = 0; merge(j.msgs); readUpto = j.read_upto || 0; modT = j.mod_t || 0; render(); firstLoad = false;
        if (o.onRead) o.onRead();
      });
    }
    function poll() {
      if (!alive) return;
      if (!el.isConnected) { destroy(); return; }
      if (document.hidden || busy) return;
      busy = true;
      o.api('ping', null, q('&since=' + lastId + '&ds=' + modT + '&open=1')).then(function (j) {
        busy = false;
        if (!j || !j.ok) return;
        var wasBottom = nearBottom();
        var added = merge(j.msgs), changed = added || (j.msgs && j.msgs.length) || (j.read_upto || 0) !== readUpto || !!j.typing !== typing;
        var modded = applyMods(j.mods); modT = j.mod_t || modT;
        if (modded) changed = true;
        var was = typing;
        readUpto = j.read_upto || readUpto; typing = !!j.typing;
        if (was !== typing && o.onTyping) o.onTyping(typing);
        if (added && typing) { typing = false; if (o.onTyping) o.onTyping(false); }
        if (changed) render();
        if (added && !wasBottom) { unseen += added; downB.hidden = false; var b = downB.querySelector('b'); b.hidden = false; b.textContent = unseen; }
        if (added && o.onIncoming) o.onIncoming(added);
        if (o.onRev && j.rev) o.onRev(j.rev);
      }).catch(function () { busy = false; });
    }
    var timer = setInterval(poll, 2000);
    function onVis() { if (!document.hidden) poll(); }
    document.addEventListener('visibilitychange', onVis);
    function destroy() { closeMenu(); alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', onVis); if (rec) { try { rec.stop(); } catch (e) {} } }

    /* ---- envoi ---- */
    function doSend(p) {
      p.fail = false; render('bottom');
      var body = { cid: p.cid, text: p.text, tech_id: o.tech || undefined };
      if (p.data) { body.file = p.data; body.fname = p.fname; }
      o.api(side === 'tech' ? 'message' : 'message_bureau', body).then(function (j) {
        if (j && j.ok && j.msg) { j.msg.cid = p.cid; merge([j.msg]); render(); if (o.onSent) o.onSent(j.msg); }
        else { p.fail = true; render(); if (j && j.message && o.toast) o.toast(j.message); }
      }).catch(function () { p.fail = true; render(); });
    }
    function queue(kind, text, data, fname, ftype, fsize, dur) {
      var p = { cid: cid(), sender: mine, who: '', text: text || '', t: Date.now(), kind: kind, local: data || null, data: data || null, fname: fname, ftype: ftype, fsize: fsize, dur: dur };
      pend.push(p); doSend(p);
    }
    function submit() {
      var t = ta.value.trim();
      if (!t && !files.length) return;
      if (files.length) { files.forEach(function (f, i) { queue(f.kind, i === 0 ? t : '', f.data, f.name, f.type, f.size); }); files = []; drawPre(); }
      else queue('text', t);
      ta.value = ''; grow(); updateBtn(); closeEmo();
      if (!fine) ta.blur(); else ta.focus();
    }
    function grow() { ta.style.height = 'auto'; ta.style.height = Math.min(132, ta.scrollHeight) + 'px'; }
    function updateBtn() { var has = ta.value.trim() || files.length; sendB.innerHTML = has ? SV.send : SV.mic; sendB.setAttribute('aria-label', has ? 'Envoyer' : 'Message vocal'); }
    ta.addEventListener('input', function () {
      grow(); updateBtn();
      if (Date.now() - lastTypingSent > 2500 && ta.value.trim()) { lastTypingSent = Date.now(); o.api('ecrit', { tech_id: o.tech || undefined }).catch(function () {}); }
    });
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
    ta.addEventListener('focus', function () { setTimeout(function () { toBottom(); }, 300); });
    sendB.addEventListener('click', function () { if (ta.value.trim() || files.length) submit(); else startRec(); });
    root.querySelectorAll('.ch-quick button').forEach(function (b) { b.onclick = function () { queue('text', b.textContent); }; });
    downB.onclick = function () { toBottom(true); };
    list.addEventListener('scroll', function () { if (nearBottom()) { downB.hidden = true; unseen = 0; downB.querySelector('b').hidden = true; } });
    list.addEventListener('click', function (e) {
      var mn = e.target.closest('[data-mn]'); if (mn) { e.preventDefault(); openMenu(+mn.dataset.mn); return; }
      if (pressed) { pressed = false; e.preventDefault(); return; }
      var im = e.target.closest('[data-lb]'); if (im) { lightbox(im.dataset.lb, im.dataset.n); return; }
      var r = e.target.closest('[data-retry]'); if (r) { var p = pend.find(function (x) { return x.cid === r.dataset.retry; }); if (p) doSend(p); return; }
      var ab = e.target.closest('.ch-aud button, .ch-aud .wv'); if (ab) playAudio(ab.closest('.ch-aud'), e);
    });

    var pressT = null, pressed = false, pressXY = null;
    list.addEventListener('contextmenu', function (e) { var b = e.target.closest('.ch-m[data-id]'); if (!b || e.target.closest('a[href]:not(.ch-file)')) return; e.preventDefault(); openMenu(+b.dataset.id); });
    list.addEventListener('touchstart', function (e) {
      var b = e.target.closest('.ch-m[data-id]'); if (!b) return;
      pressed = false; pressXY = [e.touches[0].clientX, e.touches[0].clientY];
      pressT = setTimeout(function () { pressed = true; b.classList.add('held'); setTimeout(function () { b.classList.remove('held'); }, 250); openMenu(+b.dataset.id); }, 480);
    }, { passive: true });
    list.addEventListener('touchmove', function (e) { if (pressT && pressXY && (Math.abs(e.touches[0].clientX - pressXY[0]) > 8 || Math.abs(e.touches[0].clientY - pressXY[1]) > 8)) { clearTimeout(pressT); pressT = null; } }, { passive: true });
    list.addEventListener('touchend', function () { clearTimeout(pressT); pressT = null; });

    /* ---- lecture des messages vocaux ---- */
    var player = null, playing = null;
    function playAudio(box, e) {
      var src = box.dataset.src, btn = box.querySelector('button'), bars = box.querySelectorAll('.wv i'), t = box.querySelector('small');
      if (playing === box && e.target.closest('button')) { if (player.paused) player.play(); else player.pause(); return; }
      if (player) { player.pause(); if (playing) playing.querySelector('button').innerHTML = SV.play; }
      player = new Audio(src); playing = box;
      player.onplay = function () { btn.innerHTML = SV.pause; };
      player.onpause = function () { btn.innerHTML = SV.play; };
      player.onended = function () { btn.innerHTML = SV.play; bars.forEach(function (b) { b.classList.remove('on'); }); };
      player.ontimeupdate = function () { var d = isFinite(player.duration) ? player.duration : 0, p = d ? player.currentTime / d : 0; bars.forEach(function (b, i) { b.classList.toggle('on', i / bars.length <= p); }); t.textContent = fmtDur(player.currentTime); };
      player.onloadedmetadata = function () { if (isFinite(player.duration)) t.textContent = fmtDur(player.duration); };
      var wv = e.target.closest('.wv');
      player.play().then(function () { if (wv && isFinite(player.duration)) { var r = wv.getBoundingClientRect(); player.currentTime = player.duration * Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); } }).catch(function () { if (o.toast) o.toast('Lecture impossible sur cet appareil'); });
    }

    /* ---- pièces jointes ---- */
    function addFiles(fl) {
      [].slice.call(fl, 0, 10).forEach(function (f) {
        if (f.size > 20 * 1048576) { if (o.toast) o.toast(f.name + ' dépasse 20 Mo'); return; }
        var kind = /^image\//.test(f.type) ? 'image' : /^video\//.test(f.type) ? 'video' : /^audio\//.test(f.type) ? 'audio' : 'file';
        var done = function (data) { files.push({ kind: kind, data: data, name: f.name || (kind === 'image' ? 'photo.jpg' : 'fichier'), type: kind === 'image' && f.type !== 'image/gif' && f.size >= 350000 ? 'image/jpeg' : f.type, size: Math.round(data.length * .75) }); drawPre(); updateBtn(); };
        if (kind === 'image') shrink(f, done); else { var r = new FileReader(); r.onload = function () { done(r.result); }; r.readAsDataURL(f); }
      });
    }
    function drawPre() {
      pre.hidden = !files.length;
      pre.innerHTML = files.map(function (f, i) { return '<div>' + (f.kind === 'image' ? '<img src="' + f.data + '" alt="">' : esc(f.name)) + '<button type="button" data-rm="' + i + '" aria-label="Retirer">×</button></div>'; }).join('');
      pre.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = function () { files.splice(+b.dataset.rm, 1); drawPre(); updateBtn(); }; });
      if (files.length) ta.placeholder = 'Ajouter une légende…'; else ta.placeholder = o.placeholder || 'Message';
    }
    var menu = null;
    root.querySelector('[data-att]').onclick = function () {
      if (menu) { menu.remove(); menu = null; return; }
      closeEmo();
      menu = document.createElement('div'); menu.className = 'ch-menu';
      menu.innerHTML = '<label><span style="background:#7b5cd6">' + SV.img + '</span>Photos<input type="file" accept="image/*,video/*" multiple></label>' +
        '<label><span style="background:#e0457b">' + SV.cam + '</span>Caméra<input type="file" accept="image/*" capture="environment"></label>' +
        '<label><span style="background:#2b5fb3">' + SV.doc + '</span>Document<input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,application/pdf"></label>';
      root.appendChild(menu);
      menu.querySelectorAll('input').forEach(function (inp) { inp.onchange = function () { addFiles(inp.files); menu.remove(); menu = null; }; });
      setTimeout(function () { document.addEventListener('click', function off(e) { if (menu && !menu.contains(e.target) && !e.target.closest('[data-att]')) { menu.remove(); menu = null; } if (!menu) document.removeEventListener('click', off); }); }, 0);
    };
    var camIn = root.querySelector('[data-camin]'); if (camIn) camIn.onchange = function () { addFiles(camIn.files); camIn.value = ''; };
    ta.addEventListener('paste', function (e) { var f = e.clipboardData && e.clipboardData.files; if (f && f.length) { e.preventDefault(); addFiles(f); } });
    var dragN = 0, dropEl = null;
    root.addEventListener('dragenter', function (e) { if (!e.dataTransfer || [].indexOf.call(e.dataTransfer.types, 'Files') < 0) return; e.preventDefault(); dragN++; if (!dropEl) { dropEl = document.createElement('div'); dropEl.className = 'ch-drop'; dropEl.textContent = 'Déposez pour envoyer'; root.appendChild(dropEl); } });
    root.addEventListener('dragover', function (e) { if (dropEl) e.preventDefault(); });
    root.addEventListener('dragleave', function () { if (--dragN <= 0 && dropEl) { dropEl.remove(); dropEl = null; dragN = 0; } });
    root.addEventListener('drop', function (e) { if (!dropEl) return; e.preventDefault(); dropEl.remove(); dropEl = null; dragN = 0; addFiles(e.dataTransfer.files); });

    /* ---- émojis ---- */
    var emo = null, emoB = root.querySelector('[data-emo]');
    function closeEmo() { if (emo) { emo.remove(); emo = null; emoB.innerHTML = SV.smile; emoB.classList.remove('on'); } }
    emoB.onclick = function () {
      if (emo) { closeEmo(); ta.focus(); return; }
      if (menu) { menu.remove(); menu = null; }
      emo = document.createElement('div'); emo.className = 'ch-emo';
      var cat = 0;
      function draw() { emo.innerHTML = '<nav>' + EMO.map(function (c, i) { return '<button type="button" data-c="' + i + '" class="' + (i === cat ? 'on' : '') + '">' + c[0] + '</button>'; }).join('') + '</nav><div class="g">' + EMO[cat][1].split(' ').map(function (e) { return '<button type="button">' + e + '</button>'; }).join('') + '</div>'; }
      draw();
      emo.onclick = function (e) {
        var c = e.target.closest('[data-c]'); if (c) { cat = +c.dataset.c; draw(); return; }
        var b = e.target.closest('.g button'); if (!b) return;
        var s = ta.selectionStart || ta.value.length, en = ta.selectionEnd || s;
        ta.value = ta.value.slice(0, s) + b.textContent + ta.value.slice(en); ta.selectionStart = ta.selectionEnd = s + b.textContent.length;
        grow(); updateBtn(); if (fine) ta.focus();
      };
      root.appendChild(emo); emoB.innerHTML = SV.kbd; emoB.classList.add('on'); ta.blur(); setTimeout(toBottom, 50);
    };

    /* ---- message vocal ---- */
    function startRec() {
      if (!navigator.mediaDevices || !window.MediaRecorder) { if (o.toast) o.toast('Messages vocaux non pris en charge sur ce navigateur'); return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        var type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(function (t) { return MediaRecorder.isTypeSupported(t); }) || '';
        var mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined), chunks = [], t0 = Date.now(), cancelled = false;
        rec = mr;
        var field = cmp.querySelector('.ch-field'); field.hidden = true; sendB.hidden = true; field.style.display = 'none'; sendB.style.display = 'none';
        var bar = document.createElement('div'); bar.className = 'ch-rec'; bar.innerHTML = '<i></i><b>0:00</b><em>Enregistrement…</em><button type="button" data-cancel>Annuler</button>';
        var stopB = document.createElement('button'); stopB.className = 'ch-send'; stopB.type = 'button'; stopB.setAttribute('aria-label', 'Envoyer le message vocal'); stopB.innerHTML = SV.send;
        cmp.appendChild(bar); cmp.appendChild(stopB);
        var tick = setInterval(function () { var s = (Date.now() - t0) / 1000; bar.querySelector('b').textContent = fmtDur(s); if (s > 180) mr.stop(); }, 250);
        if (navigator.vibrate) navigator.vibrate(30);
        mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        mr.onstop = function () {
          clearInterval(tick); stream.getTracks().forEach(function (t) { t.stop(); }); rec = null;
          bar.remove(); stopB.remove(); field.style.display = ''; sendB.style.display = ''; field.hidden = false; sendB.hidden = false;
          var dur = (Date.now() - t0) / 1000;
          if (cancelled || dur < 0.8 || !chunks.length) return;
          var blob = new Blob(chunks, { type: (mr.mimeType || type || 'audio/webm').split(';')[0] });
          var r = new FileReader(); r.onload = function () { var data = r.result.replace(/^data:([^;,]+)[^,]*?;base64,/, 'data:$1;base64,'); queue('audio', '', data, 'message-vocal.' + (/mp4/.test(blob.type) ? 'm4a' : 'webm'), blob.type, blob.size, dur); };
          r.readAsDataURL(blob);
        };
        bar.querySelector('[data-cancel]').onclick = function () { cancelled = true; mr.stop(); };
        stopB.onclick = function () { mr.stop(); };
        mr.start();
      }).catch(function () { if (o.toast) o.toast('Autorisez le micro pour envoyer un message vocal'); });
    }
    load();
    return { destroy: destroy, reload: load, poll: poll };
  }
  window.ABEChat = { create: create };
})();
