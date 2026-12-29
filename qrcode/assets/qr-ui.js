/* Éléments d'interface partagés : étiquette, bandeau démo, message bref. */
(function () {
  'use strict';
  var Q = window.ABEQR;
  var LOGO = '/assets/img/logo/abe-logo.png';
  // Code QR fabriqué dans le navigateur pour n'importe quel numéro (qrcode-generator, MIT) ;
  // sinon, image toute faite du dossier assets/qr (étiquettes de démonstration).
  var QRC = {};
  var staticQr = Q.qr;
  Q.qr = function (id) {
    if (!window.qrcode) return staticQr(id);
    if (QRC[id]) return QRC[id];
    var host = /abeclimatisation\.com$/.test(location.hostname) ? location.host : 'abeclimatisation.com';
    var q = window.qrcode(0, 'M'); q.addData('https://' + host + '/qrcode/a/?id=' + id); q.make();
    var n = q.getModuleCount(), d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + 2) + ' ' + (r + 2) + 'h1v1h-1z';
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (n + 4) + ' ' + (n + 4) + '" shape-rendering="crispEdges"><path fill="#0c1d36" d="' + d + '"/></svg>';
    return (QRC[id] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  };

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
      (extra || '');
    document.body.prepend(bar);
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
