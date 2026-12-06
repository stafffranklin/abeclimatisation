/* ABE Climatisation — scripts communs (TagVolt Agency) */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fr = (root.lang || 'fr').indexOf('fr') === 0;
  var hasG = typeof window.gsap !== 'undefined';
  if (hasG && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  /* ---------- En-tête : se cache en descendant, revient en remontant ---------- */
  var hdr = d.querySelector('.hdr'), callbar = d.querySelector('.callbar'), lastY = 0, ticking = false;
  function onScroll() {
    var y = window.scrollY;
    if (hdr) {
      hdr.classList.toggle('is-scrolled', y > 10);
      if (!d.body.classList.contains('menu-open')) hdr.classList.toggle('is-hidden', y > 400 && y > lastY + 4);
      if (y < lastY - 4) hdr.classList.remove('is-hidden');
    }
    if (callbar) callbar.classList.toggle('is-on', y > 500);
    lastY = y; ticking = false;
  }
  window.addEventListener('scroll', function () { if (!ticking) { requestAnimationFrame(onScroll); ticking = true; } }, { passive: true });
  onScroll();

  /* ---------- Menu mobile ---------- */
  var burger = d.querySelector('.burger'), mnav = d.getElementById('mnav');
  if (burger && mnav) {
    burger.addEventListener('click', function () {
      var open = d.body.classList.toggle('menu-open');
      burger.setAttribute('aria-expanded', open);
      mnav.setAttribute('aria-hidden', !open);
      if (open) { hdr.classList.remove('is-hidden'); var f = mnav.querySelector('a,summary'); f && f.focus({ preventScroll: true }); }
    });
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && d.body.classList.contains('menu-open')) { burger.click(); burger.focus(); }
    });
    mnav.addEventListener('click', function (e) { if (e.target.closest('a')) { d.body.classList.remove('menu-open'); burger.setAttribute('aria-expanded', false); } });
  }

  /* ---------- Apparitions au défilement ---------- */
  var rv = d.querySelectorAll('[data-rv]');
  if (reduce) {
    rv.forEach(function (el) { el.style.opacity = 1; el.style.transform = 'none'; });
  } else if (hasG && window.ScrollTrigger) {
    ScrollTrigger.batch(rv, {
      start: 'top 88%', once: true,
      onEnter: function (els) { gsap.to(els, { opacity: 1, x: 0, y: 0, duration: .8, ease: 'power3.out', stagger: .07, overwrite: true }); }
    });
  } else if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.style.transition = 'opacity .8s, transform .8s cubic-bezier(.2,.7,.1,1)'; e.target.style.opacity = 1; e.target.style.transform = 'none'; io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -10% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else { rv.forEach(function (el) { el.style.opacity = 1; el.style.transform = 'none'; }); }

  /* ---------- Hero : lignes du titre + image en masque ---------- */
  var hero = d.querySelector('.hero');
  if (hero && hasG && !reduce) {
    var tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
    tl.from('.hero h1 .ln>span', { yPercent: 110, duration: 1, stagger: .09 })
      .from('.hero-zone, .hero-sub, .hero-actions', { y: 20, opacity: 0, duration: .7, stagger: .08 }, '-=.6')
      .from('.hero-media img', { scale: 1.18, duration: 1.6, ease: 'power2.out' }, 0)
      .from('.hero-badge', { x: -30, opacity: 0, duration: .7 }, '-=.9');
    gsap.to('.hero-media img', { yPercent: 8, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  }
  var phero = d.querySelector('.phero');
  if (phero && hasG && !reduce) {
    gsap.from('.phero h1, .phero .lead, .phero-actions', { y: 30, opacity: 0, duration: .9, stagger: .08, ease: 'power3.out' });
    gsap.from('.phero-img img', { scale: 1.12, duration: 1.8, ease: 'power2.out' });
  }

  /* ---------- Compteurs ---------- */
  d.querySelectorAll('[data-count]').forEach(function (el) {
    var end = parseFloat(el.getAttribute('data-count'));
    if (reduce || !('IntersectionObserver' in window)) { el.textContent = end; return; }
    el.textContent = '0';
    var o = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; o.disconnect();
      var t0 = performance.now(), dur = 1400;
      (function step(t) {
        var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(end * e);
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    }, { threshold: .6 });
    o.observe(el);
  });

  /* ---------- Accordéon de services (ordinateur) ---------- */
  var svc = d.querySelector('.svc');
  if (svc) {
    var items = [].slice.call(svc.querySelectorAll('.svc-item'));
    function activate(i) {
      svc.classList.add('has-active');
      svc.style.setProperty('--cols', items.map(function (_, k) { return k === i ? '2.6fr' : '1fr'; }).join(' '));
      items.forEach(function (it, k) { it.classList.toggle('is-active', k === i); });
    }
    items.forEach(function (it, i) {
      it.addEventListener('mouseenter', function () { activate(i); });
      it.addEventListener('focus', function () { activate(i); });
    });
    activate(0);
  }

  /* ---------- Curseur « quatre saisons » ---------- */
  var seasons = d.querySelector('.seasons');
  if (seasons) {
    var input = seasons.querySelector('input[type=range]'), read = seasons.querySelector('[data-temp]'),
        mode = seasons.querySelector('[data-mode]'), txt = seasons.querySelector('[data-text]'),
        flows = seasons.querySelectorAll('.flow span');
    var T = JSON.parse(seasons.getAttribute('data-i18n'));
    function upd() {
      var v = parseInt(input.value, 10);
      read.textContent = (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v);
      var t = (v + 30) / 65; seasons.style.setProperty('--t', t.toFixed(3));
      var m, color;
      if (v <= -15) { m = T.cold; color = '#5aa7ff'; }
      else if (v < 16) { m = T.heat; color = '#ff9a4a'; }
      else if (v < 21) { m = T.idle; color = '#cfd8e3'; }
      else { m = T.cool; color = '#7fd0ff'; }
      mode.querySelector('span').textContent = m.label; txt.textContent = m.text;
      seasons.style.setProperty('--mode', color);
      input.setAttribute('aria-valuetext', v + ' °C, ' + m.label);
      flows.forEach(function (f, i) {
        var on = !(v >= 16 && v < 21);
        f.style.opacity = on ? (.35 + .15 * i) : 0;
        f.style.transform = 'rotate(' + (-30 + i * 22) + 'deg) scaleX(' + (on ? 1 : .2) + ')';
      });
    }
    input.addEventListener('input', upd); upd();
  }

  /* ---------- Parcours : la ligne se trace au défilement ---------- */
  var steps = d.querySelector('.steps');
  if (steps) {
    var line = steps.querySelector('.steps-line'), list = steps.querySelectorAll('.step');
    function stepsUpd() {
      var r = steps.getBoundingClientRect(), vh = window.innerHeight;
      var p = Math.max(0, Math.min(1, (vh * .8 - r.top) / (r.height + vh * .2)));
      if (reduce) p = 1;
      line.style.setProperty('--p', p.toFixed(3));
      list.forEach(function (s, i) { s.classList.toggle('is-on', p >= (i / list.length) + .02); });
    }
    window.addEventListener('scroll', function () { requestAnimationFrame(stepsUpd); }, { passive: true });
    stepsUpd();
  }

  /* ---------- Cartes inclinables (ordinateur, pointeur fin) ---------- */
  if (!reduce && window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
    d.querySelectorAll('[data-tilt]').forEach(function (c) {
      c.addEventListener('mousemove', function (e) {
        var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        c.style.transform = 'rotateY(' + (x * 10) + 'deg) rotateX(' + (-y * 10) + 'deg)';
      });
      c.addEventListener('mouseleave', function () { c.style.transform = ''; });
    });
  }

  /* ---------- Galerie : filtres + visionneuse ---------- */
  var gal = d.querySelector('.gal');
  if (gal) {
    var figs = [].slice.call(gal.querySelectorAll('figure'));
    d.querySelectorAll('.filters button').forEach(function (b) {
      b.addEventListener('click', function () {
        var f = b.getAttribute('data-f');
        d.querySelectorAll('.filters button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        figs.forEach(function (fig) { fig.classList.toggle('is-hidden', f !== 'all' && fig.getAttribute('data-cat').indexOf(f) < 0); });
      });
    });
    var lb = d.querySelector('.lb'), lbImg = lb.querySelector('img'), lbCap = lb.querySelector('p'), lbCount = lb.querySelector('.lb-count'), cur = 0, lastFocus;
    function visible() { return figs.filter(function (f) { return !f.classList.contains('is-hidden'); }); }
    function show(i) {
      var v = visible(); cur = (i + v.length) % v.length; var f = v[cur];
      lbImg.src = f.getAttribute('data-full'); lbImg.alt = f.querySelector('img').alt;
      lbCap.textContent = f.querySelector('figcaption').textContent;
      lbCount.textContent = String(cur + 1).padStart(2, '0') + ' / ' + String(v.length).padStart(2, '0');
    }
    function open(i) { lastFocus = d.activeElement; show(i); lb.classList.add('is-open'); lb.setAttribute('aria-hidden', 'false'); lb.querySelector('.lb-x').focus(); }
    function close() { lb.classList.remove('is-open'); lb.setAttribute('aria-hidden', 'true'); lastFocus && lastFocus.focus(); }
    figs.forEach(function (f) {
      f.querySelector('.gal-btn').addEventListener('click', function () { open(visible().indexOf(f)); });
    });
    lb.querySelector('.lb-x').addEventListener('click', close);
    lb.querySelector('.lb-p').addEventListener('click', function () { show(cur - 1); });
    lb.querySelector('.lb-n').addEventListener('click', function () { show(cur + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    d.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') show(cur - 1); if (e.key === 'ArrowRight') show(cur + 1);
    });
    var sx = 0;
    lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) { var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1)); });
  }

  /* ---------- Carte Google : chargée seulement au clic (vie privée) ---------- */
  d.querySelectorAll('[data-map]').forEach(function (b) {
    b.addEventListener('click', function () {
      var box = b.closest('.map'), f = d.createElement('iframe');
      f.src = b.getAttribute('data-map'); f.title = b.getAttribute('data-title') || 'Google Maps'; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
      box.innerHTML = ''; box.appendChild(f);
    });
  });

  /* ---------- Année du pied de page ---------- */
  d.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
