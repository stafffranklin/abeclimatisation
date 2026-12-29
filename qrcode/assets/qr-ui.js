/* Éléments d'interface partagés : étiquette, bandeau démo, message bref. */
(function () {
  'use strict';
  var Q = window.ABEQR;
  var LOGO = '/assets/img/logo/abe-logo.png';

  Q.label = function (id, mini) {
    if (mini) {
      return '<div class="lbl-wrap"><div class="lbl lbl--mini">' +
        '<div class="lbl-top"><img src="' + LOGO + '" alt="ABE Climatisation"></div>' +
        '<div class="lbl-qr"><img src="' + Q.qr(id) + '" alt="Code QR ' + id + '"><div class="lbl-id">' + id + '</div></div>' +
        '<div class="lbl-band"><span class="lbl-tel">438 938-8530</span></div></div></div>';
    }
    return '<div class="lbl-wrap"><div class="lbl">' +
      '<div class="lbl-qr"><img src="' + Q.qr(id) + '" alt="Code QR ' + id + '"><div class="lbl-id">' + id + '</div></div>' +
      '<div class="lbl-info"><img src="' + LOGO + '" alt="ABE Climatisation Inc.">' +
      '<div class="lbl-title">Carnet<span>d’entretien</span></div>' +
      '<div class="lbl-list">Historique · Garantie<br>Prochain entretien · Service</div>' +
      '<div class="lbl-scan">' + Q.ico('camera') + 'Scannez-moi</div></div>' +
      '<div class="lbl-band"><span class="lbl-tel">438 938-8530</span><span class="lbl-web">abeclimatisation.com<br>RBQ 5747-7218-01</span></div>' +
      '</div></div>';
  };

  Q.demoBar = function (extra) {
    var bar = document.createElement('div');
    bar.className = 'demo-bar';
    bar.innerHTML = '<b>Démonstration</b><span>Données fictives préparées par TagVolt Agency pour ABE Climatisation.</span>' +
      (extra || '') + '<button type="button" data-reset>Réinitialiser la démo</button>';
    document.body.prepend(bar);
    bar.querySelector('[data-reset]').addEventListener('click', function () { Q.reset(); location.reload(); });
  };

  var tt;
  Q.toast = function (msg) {
    var t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = Q.ico('check') + '<span>' + msg + '</span>';
    requestAnimationFrame(function () { t.classList.add('on'); });
    clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('on'); }, 3200);
  };

  Q.param = function (k) { return new URLSearchParams(location.search).get(k); };
})();
