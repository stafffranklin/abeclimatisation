/* Estimateur LogisVert — taux du guide Hydro-Québec v1.11 (30 novembre 2026)
   50 $ / 1 000 BTU/h à -8 °C (ENERGY STAR), 120 $ (ENERGY STAR climat froid),
   220 $ avec la bonification multilogements (climat froid), +5 % mesures multiples
   (non cumulable avec multilogements). Mettre à jour RATES si Hydro-Québec change ses taux. */
(function () {
  'use strict';
  var RATES = { std: 50, cold: 120, multiCold: 220, multiBonus: 0.05 };
  var form = document.getElementById('est'); if (!form) return;
  var fr = document.documentElement.lang.indexOf('fr') === 0;
  var out = document.getElementById('est-val'), calc = document.getElementById('est-calc'),
      notes = document.getElementById('est-notes'), send = document.getElementById('est-send'),
      unitsWrap = document.getElementById('units-wrap'), multiWrap = document.getElementById('multi-wrap');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var shown = 0;

  function money(n) {
    n = Math.round(n);
    return fr ? n.toLocaleString('fr-CA').replace(/ | /g, ' ') + ' $' : '$' + n.toLocaleString('en-CA');
  }
  function num(n) { return fr ? n.toLocaleString('fr-CA').replace(/ | /g, ' ') : n.toLocaleString('en-CA'); }
  function val(name) { var el = form.querySelector('[name="' + name + '"]:checked'); return el ? el.value : null; }
  function animate(to) {
    if (reduce) { out.textContent = money(to); shown = to; return; }
    var from = shown, t0 = performance.now();
    (function step(t) {
      var p = Math.min(1, (t - t0) / 500), e = 1 - Math.pow(1 - p, 3);
      out.textContent = money(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step); else shown = to;
    })(t0);
  }

  function update() {
    var hab = val('hab'), sys = val('sys'), btu = parseInt(val('btu'), 10), cc = val('cc') === 'oui';
    var isMulti = hab === 'multi';
    unitsWrap.hidden = !isMulti; multiWrap.hidden = isMulti;
    var units = isMulti ? Math.max(1, Math.min(19, parseInt(form.units.value, 10) || 1)) : 1;
    var multiMeasures = !isMulti && form.multi.checked;
    var rate = cc ? (isMulti ? RATES.multiCold : RATES.cold) : RATES.std;
    var per = btu / 1000 * rate;
    var bonus = multiMeasures ? per * RATES.multiBonus : 0;
    var total = (per + bonus) * units;
    animate(total);

    var c = num(btu) + ' BTU/h × ' + (fr ? rate + ' $ / 1 000' : '$' + rate + ' / 1,000');
    if (multiMeasures) c += ' + 5 %';
    if (isMulti) c += ' × ' + units + (fr ? ' logement' + (units > 1 ? 's' : '') : ' unit' + (units > 1 ? 's' : ''));
    calc.textContent = c;

    var n = [];
    if (fr) {
      n.push(sys === 'centrale' ? 'Thermopompe centrale (bibloc), unité extérieure de 12 000 BTU/h ou plus' : 'Thermopompe murale (minibibloc), unité extérieure de 12 000 BTU/h ou plus');
      if (!cc) n.push('Un modèle climat froid donnerait ' + money((btu / 1000 * (isMulti ? RATES.multiCold : RATES.cold)) * units * (multiMeasures ? 1.05 : 1)));
      if (isMulti) n.push(cc ? 'Bonification multilogements incluse (propriétaire, installations depuis le 15 juin 2026)' : 'La bonification multilogements exige un minibibloc climat froid');
    } else {
      n.push(sys === 'centrale' ? 'Central (ducted split) heat pump, outdoor unit of 12,000 BTU/h or more' : 'Wall-mounted (mini-split) heat pump, outdoor unit of 12,000 BTU/h or more');
      if (!cc) n.push('A cold-climate model would earn ' + money((btu / 1000 * (isMulti ? RATES.multiCold : RATES.cold)) * units * (multiMeasures ? 1.05 : 1)));
      if (isMulti) n.push(cc ? 'Multi-unit bonus included (owner, installs since June 15, 2026)' : 'The multi-unit bonus requires a cold-climate mini-split');
    }
    notes.innerHTML = '';
    n.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; notes.appendChild(li); });

    var summary = (fr ? 'Estimation LogisVert : ' : 'LogisVert estimate: ') + money(total) + ' (' +
      (sys === 'centrale' ? (fr ? 'centrale' : 'central') : (fr ? 'murale' : 'wall-mounted')) + ', ' + c + ', ' +
      (cc ? (fr ? 'climat froid' : 'cold climate') : 'ENERGY STAR') + ')';
    var mod = (form.modele && form.modele.value || '').trim().slice(0, 80);
    if (mod) summary += (fr ? ' · Modèle : ' : ' · Model: ') + mod;
    try { sessionStorage.setItem('abe_estimate', JSON.stringify({ amount: Math.round(total), text: summary, sys: sys, hab: hab })); } catch (e) {}
  }
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  send.addEventListener('click', function () { try { sessionStorage.setItem('abe_estimate_send', '1'); } catch (e) {} });
  update();
})();
