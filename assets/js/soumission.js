/* Soumission en 4 étapes + formulaire de contact (même point d'envoi /api/demande.php) */
(function () {
  'use strict';
  var fr = document.documentElement.lang.indexOf('fr') === 0;
  var MSG = fr
    ? { pick: 'Choisissez un service pour continuer.', err: 'L’envoi a échoué. Réessayez ou appelez le 438 938-8530.', big: 'Photo trop lourde (8 Mo maximum) : ', max: 'Trois photos au maximum.', sending: 'Envoi…', consent: 'Cochez la case de consentement pour envoyer.' }
    : { pick: 'Pick a service to continue.', err: 'Sending failed. Try again or call 438 938-8530.', big: 'Photo too large (8 MB max): ', max: 'Three photos maximum.', sending: 'Sending…', consent: 'Tick the consent box to send.' };

  function validField(input) {
    var f = input.closest('.fld'), ok = true, v = input.value.trim();
    if (input.required && !v) ok = false;
    if (ok && input.type === 'email' && v) ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    if (ok && input.type === 'tel' && v) ok = v.replace(/\D/g, '').length >= 10;
    if (f) f.classList.toggle('err', !ok);
    return ok;
  }
  function send(form, onOk, alertBox, btn) {
    var label = btn.innerHTML; btn.disabled = true; btn.textContent = MSG.sending;
    alertBox.classList.remove('is-on');
    fetch(form.action, { method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .then(function (j) {
        if (j && j.ok) { onOk(); }
        else { alertBox.textContent = (j && j.message) || MSG.err; alertBox.classList.add('is-on'); }
      })
      .catch(function () { alertBox.textContent = MSG.err; alertBox.classList.add('is-on'); })
      .finally(function () { btn.disabled = false; btn.innerHTML = label; });
  }

  /* ---------- Soumission en étapes ---------- */
  var wiz = document.getElementById('wiz');
  if (wiz) {
    var panes = [].slice.call(wiz.querySelectorAll('.wiz-pane')), dots = wiz.querySelectorAll('.wiz-steps li'),
        bar = wiz.querySelector('.wiz-bar i'), prev = wiz.querySelector('[data-prev]'), next = wiz.querySelector('[data-next]'),
        submit = wiz.querySelector('[data-submit]'), alertBox = document.getElementById('wiz-alert'), i = 0;

    // Estimation LogisVert transmise par l'estimateur
    try {
      var est = JSON.parse(sessionStorage.getItem('abe_estimate') || 'null');
      if (est && sessionStorage.getItem('abe_estimate_send')) {
        wiz.estimation.value = est.text;
        var pill = document.getElementById('est-pill'); pill.hidden = false;
        pill.innerHTML = (fr ? 'Votre estimation LogisVert sera jointe : ' : 'Your LogisVert estimate will be attached: ') + '<strong></strong>';
        pill.querySelector('strong').textContent = est.text.replace(/^[^:]+:\s*/, '');
        var pre = wiz.querySelector('input[name=service][value="thermopompe-' + (est.sys === 'centrale' ? 'centrale' : 'murale') + '"]');
        if (pre) pre.checked = true;
      }
    } catch (e) {}
    // Service présélectionné par l'adresse (?service=...)
    var qs = new URLSearchParams(location.search).get('service');
    if (qs) { var q = wiz.querySelector('input[name=service][value="' + qs.replace(/[^a-z-]/g, '') + '"]'); if (q) q.checked = true; }

    function say(m) { alertBox.textContent = m; alertBox.classList.add('is-on'); }
    function go(n, noFocus) {
      i = n; alertBox.classList.remove('is-on');
      panes.forEach(function (p, k) { p.classList.toggle('is-on', k === i); });
      dots.forEach(function (d, k) { d.classList.toggle('is-on', k === i); d.classList.toggle('is-done', k < i); });
      bar.style.width = ((i + 1) / panes.length * 100) + '%';
      prev.hidden = i === 0; next.hidden = i === panes.length - 1; submit.hidden = i !== panes.length - 1;
      var top = wiz.getBoundingClientRect().top + window.scrollY - 100;
      if (!noFocus && window.scrollY > top) window.scrollTo({ top: top, behavior: 'smooth' });
      var h = panes[i].querySelector('h2'); if (h && !noFocus) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    }
    next.addEventListener('click', function () {
      if (i === 0 && !wiz.querySelector('input[name=service]:checked')) {
        say(MSG.pick); return;
      }
      go(i + 1);
    });
    prev.addEventListener('click', function () { go(i - 1); });

    // Photos : aperçu, limite de 3 et de 8 Mo
    var input = wiz.querySelector('input[type=file]'), thumbs = document.getElementById('thumbs'), drop = document.getElementById('drop'), files = [];
    function render() {
      thumbs.innerHTML = '';
      files.forEach(function (f, k) {
        var fig = document.createElement('figure'), img = document.createElement('img'), b = document.createElement('button');
        img.alt = f.name; img.src = URL.createObjectURL(f);
        img.onerror = function () { img.replaceWith(Object.assign(document.createElement('span'), { textContent: f.name, style: 'font-size:12px;padding:6px;display:block' })); };
        b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', (fr ? 'Retirer ' : 'Remove ') + f.name);
        b.onclick = function () { files.splice(k, 1); sync(); render(); };
        fig.appendChild(img); fig.appendChild(b); thumbs.appendChild(fig);
      });
    }
    function sync() { var dt = new DataTransfer(); files.forEach(function (f) { dt.items.add(f); }); input.files = dt.files; }
    function add(list) {
      [].slice.call(list).forEach(function (f) {
        if (files.length >= 3) { say(MSG.max); return; }
        if (f.size > 8 * 1024 * 1024) { say(MSG.big + f.name); return; }
        files.push(f);
      });
      try { sync(); } catch (e) {}
      render();
    }
    input.addEventListener('change', function () { var l = input.files; files = files.slice(0); add(l); });
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-over'); }); });
    drop.addEventListener('drop', function (e) { add(e.dataTransfer.files); });

    wiz.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      panes[3].querySelectorAll('input[required]:not([type=checkbox])').forEach(function (el) { if (!validField(el)) ok = false; });
      if (!ok) { var bad = wiz.querySelector('.fld.err input'); bad && bad.focus(); return; }
      if (!wiz.consentement.checked) { alertBox.textContent = MSG.consent; alertBox.classList.add('is-on'); return; }
      send(wiz, function () {
        panes.forEach(function (p) { p.classList.remove('is-on'); });
        document.getElementById('wiz-nav').hidden = true;
        dots.forEach(function (d) { d.classList.remove('is-on'); d.classList.add('is-done'); }); bar.style.width = '100%';
        var done = document.getElementById('wiz-done'); done.hidden = false; done.focus();
        try { sessionStorage.removeItem('abe_estimate_send'); } catch (e) {}
      }, alertBox, submit);
    });
    wiz.querySelectorAll('.fld input').forEach(function (el) { el.addEventListener('blur', function () { if (el.value) validField(el); }); });
    go(0, true);
  }

  /* ---------- Formulaire de contact simple ---------- */
  var cf = document.getElementById('contact-form');
  if (cf) {
    var cAlert = cf.querySelector('.form-alert'), cBtn = cf.querySelector('[type=submit]');
    cf.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      cf.querySelectorAll('input[required]:not([type=checkbox]),textarea[required]').forEach(function (el) { if (!validField(el)) ok = false; });
      if (!ok) return;
      if (!cf.consentement.checked) { cAlert.textContent = MSG.consent; cAlert.classList.add('is-on'); return; }
      send(cf, function () { cf.innerHTML = '<div class="wiz-done"><h2>' + (fr ? 'Message envoyé' : 'Message sent') + '</h2><p>' + (fr ? 'Merci, on vous répond sous 24 h.' : 'Thank you, we will reply within 24 hours.') + '</p></div>'; }, cAlert, cBtn);
    });
  }
})();
