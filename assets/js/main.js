/* ABE Climatisation — scripts communs (TagVolt Agency) */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fr = (root.lang || 'fr').indexOf('fr') === 0;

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

  /* ---------- Curseur « quatre saisons » ---------- */
  var seasons = d.querySelector('.seasons');
  if (seasons) {
    var input = seasons.querySelector('input[type=range]'), read = seasons.querySelector('[data-temp]'),
        mode = seasons.querySelector('[data-mode]'), txt = seasons.querySelector('[data-text]');
    var T = JSON.parse(seasons.getAttribute('data-i18n'));
    function upd() {
      var v = parseInt(input.value, 10);
      read.textContent = (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v);
      var m, color;
      if (v <= -15) { m = T.cold; color = '#5aa7ff'; }
      else if (v < 16) { m = T.heat; color = '#ff9a4a'; }
      else if (v < 21) { m = T.idle; color = '#cfd8e3'; }
      else { m = T.cool; color = '#7fd0ff'; }
      mode.querySelector('span').textContent = m.label; txt.textContent = m.text;
      seasons.style.setProperty('--mode', color);
      input.setAttribute('aria-valuetext', v + ' °C, ' + m.label);
    }
    input.addEventListener('input', upd); upd();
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

  /* ---------- Mur de photos : pause hors écran et onglet caché ---------- */
  var wall = d.querySelector('.wall');
  if (wall && 'IntersectionObserver' in window) {
    var vis = true;
    new IntersectionObserver(function (es) { vis = es[0].isIntersecting; wall.classList.toggle('is-paused', !vis || d.hidden); }).observe(wall);
    d.addEventListener('visibilitychange', function () { wall.classList.toggle('is-paused', !vis || d.hidden); });
  }

  /* ---------- Année du pied de page ---------- */
  d.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();

/* Avis Google : flèches du défilement et « Lire la suite » */
document.querySelectorAll('.gw-rail').forEach(rail=>{
  const tr=rail.querySelector('.gw-track'),pv=rail.querySelector('.gw-prev'),nx=rail.querySelector('.gw-next');
  const step=()=>{const c=tr.querySelector('.gw-card');return c?c.getBoundingClientRect().width+16:300};
  const upd=()=>{pv.disabled=tr.scrollLeft<4;nx.disabled=tr.scrollLeft+tr.clientWidth>=tr.scrollWidth-4};
  pv.addEventListener('click',()=>tr.scrollBy({left:-step(),behavior:'smooth'}));
  nx.addEventListener('click',()=>tr.scrollBy({left:step(),behavior:'smooth'}));
  tr.addEventListener('scroll',upd,{passive:true});addEventListener('resize',upd);upd();
  tr.querySelectorAll('.gw-card').forEach(c=>{const q=c.querySelector('blockquote'),b=c.querySelector('.gw-more');
    if(q.scrollHeight>q.clientHeight+2)b.hidden=false;
    b.addEventListener('click',()=>{const o=c.classList.toggle('open');b.textContent=o?b.dataset.less:b.dataset.more})});
});

/* Avis Google : la note se compte jusqu'à sa valeur et les étoiles se remplissent, une seule fois (coupé en mouvement réduit) */
(()=>{const s=document.querySelector('.gw-sum');if(!s||matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window))return;
 const n=s.querySelector('.gw-score strong'),st=s.querySelector('.gw-stars');if(!n||!st)return;
 const txt=n.textContent.trim(),comma=txt.includes(','),val=parseFloat(txt.replace(',','.')),p=st.style.getPropertyValue('--p')||'94%';
 const fmt=v=>{const x=v.toFixed(1);return comma?x.replace('.',','):x};
 n.textContent=fmt(0);st.style.setProperty('--p','0%');
 const io=new IntersectionObserver(es=>{if(!es[0].isIntersecting)return;io.disconnect();
  requestAnimationFrame(()=>st.style.setProperty('--p',p));
  const t0=performance.now(),D=1200;const step=t=>{const k=Math.min(1,(t-t0)/D),e=1-Math.pow(1-k,3);n.textContent=fmt(val*e);if(k<1)requestAnimationFrame(step);else n.textContent=txt};requestAnimationFrame(step)},{threshold:.4});
 io.observe(s)})();

/* Ouverture « vitre givrée » : bouton Passer et fin propre (l'effet lui-même est en CSS et se termine seul) */
(function () {
  var h = document.documentElement; if (!h.classList.contains('intro')) return;
  var fr = h.lang && h.lang.indexOf('fr') === 0;
  var b = document.createElement('button'); b.type = 'button'; b.className = 'intro-skip'; b.textContent = fr ? 'Passer' : 'Skip';
  function end() { h.classList.remove('intro', 'go'); b.remove(); }
  b.addEventListener('click', end); document.body.appendChild(b);
  requestAnimationFrame(function () { h.classList.add('go'); });
  setTimeout(end, 2100);
})();
