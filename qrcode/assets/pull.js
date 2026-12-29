/* ABE · tirer vers le bas pour actualiser (application installée : le navigateur ne le fait plus).
   ABEPull.attach({ scroller, host, onRefresh, enabled }) */
(function () {
  'use strict';
  var ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>';
  function attach(o) {
    var sc = o.scroller || null, host = o.host || document.body, LIM = 64, MAX = 110;
    var ind = document.createElement('div'); ind.className = 'pl-ind' + (sc ? '' : ' fixed'); ind.setAttribute('aria-hidden', 'true');
    ind.innerHTML = '<span>' + ARROW + '</span>';
    host.appendChild(ind);
    var y0 = null, x0 = 0, d = 0, pulling = false, busy = false;
    function top() { return sc ? sc.scrollTop : (window.scrollY || document.documentElement.scrollTop); }
    function set(px, anim) {
      ind.style.transition = anim ? 'transform .3s cubic-bezier(.2,.8,.2,1), opacity .3s' : 'none';
      ind.style.transform = 'translate(-50%,' + (px - 46) + 'px)';
      ind.style.opacity = px > 6 ? 1 : 0;
      ind.firstChild.style.transform = 'rotate(' + Math.round(px * 3.2) + 'deg)';
      ind.classList.toggle('ready', px >= LIM);
    }
    function done() { set(0, true); setTimeout(function () { ind.classList.remove('spin'); busy = false; }, 300); }
    var target = sc || window;
    target.addEventListener('touchstart', function (e) {
      if (busy || e.touches.length > 1 || top() > 0 || (o.enabled && !o.enabled())) { y0 = null; return; }
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; d = 0; pulling = false;
    }, { passive: true });
    target.addEventListener('touchmove', function (e) {
      if (y0 === null) return;
      var dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
      if (!pulling) {
        if (dy < 6 || Math.abs(dx) > dy || top() > 0) { if (dy < 0 || Math.abs(dx) > 10) y0 = null; return; }
        pulling = true;
      }
      d = Math.min(MAX, dy * .5);
      if (e.cancelable) e.preventDefault();
      set(d);
    }, { passive: false });
    function end() {
      if (y0 === null || !pulling) { y0 = null; return; }
      y0 = null; pulling = false;
      if (d < LIM) return set(0, true);
      busy = true; ind.classList.add('spin'); set(LIM, true);
      if (navigator.vibrate) navigator.vibrate(12);
      var t0 = Date.now();
      Promise.resolve(o.onRefresh && o.onRefresh()).catch(function () {}).then(function () { setTimeout(done, Math.max(0, 700 - (Date.now() - t0))); });
    }
    target.addEventListener('touchend', end);
    target.addEventListener('touchcancel', end);
    return ind;
  }
  window.ABEPull = { attach: attach };
})();
