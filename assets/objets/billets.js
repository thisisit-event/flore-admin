// FLORE QG · Les billets (20/12/2026) : un grand billet de 8 000 cases, une case par place vendue.
// Chiffres : QG_BUDGET.synthese() (lecture seule, mêmes droits que le BP). En démonstration : chiffres fictifs.
(function () {
  'use strict';
  window.FLORE_OBJETS = window.FLORE_OBJETS || {};
  var OBJECTIF = 8000;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  function fmt(n) { return nf.format(Math.round(Number(n || 0))).replace(/\u202f/g, '\u00a0'); }
  function reduit() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }

  async function lire(ctx) {
    if (ctx.demo) return { vendus: 1200, pointMort: 3500, cible: 6000, encaisse: 24000, majVentes: '', paliers: [], demo: true };
    if (!window.QG_BUDGET || !window.QG_BUDGET.synthese) return null;
    var s = await window.QG_BUDGET.synthese();
    return s;
  }
  function reperes(D) {
    var L = [];
    if (D.pointMort > 0 && D.pointMort < OBJECTIF) L.push({ n: Math.round(D.pointMort), t: 'Point mort', c: '#FFB65C' });
    if (D.cible > 0 && D.cible < OBJECTIF && Math.abs(D.cible - D.pointMort) > 150) L.push({ n: Math.round(D.cible), t: 'Scénario cible', c: '#B9A7F5' });
    L.push({ n: OBJECTIF, t: 'Objectif 8 000', c: '#DAEF52' });
    return L.sort(function (a, b) { return a.n - b.n; });
  }

  function gabarit(D) {
    var v = Math.round(D.vendus || 0), pc = Math.min(100, v / OBJECTIF * 100), R = reperes(D);
    var prochain = R.filter(function (r) { return r.n > v; })[0];
    return '<div class="ob-bil">' +
      '<section class="ob-bil-scene">' +
        '<div class="ob-bil-billet">' +
          '<div class="ob-bil-grille"><canvas aria-label="' + fmt(v) + ' cases remplies sur 8 000"></canvas><div class="ob-bil-bulle" hidden></div><div class="ob-bil-reperes"></div></div>' +
          '<div class="ob-bil-talon" aria-hidden="true"><span class="ob-bil-marque">FLORE FESTIVAL</span><b data-compte="' + v + '">0</b><span class="ob-bil-sous">billets vendus</span>' +
            '<span class="ob-bil-date">17.04.2027<br>Ainterexpo, Bourg-en-Bresse</span><i class="ob-bil-code"></i></div>' +
        '</div>' +
        '<p class="ob-bil-aide">Une case = un billet. Survolez le billet pour lire les cases.</p>' +
      '</section>' +
      '<aside class="ob-bil-panneau">' +
        '<p class="ob-bil-sur">Billetterie</p><h2>' + fmt(v) + ' <small>sur 8 000</small></h2>' +
        (D.demo ? '<p class="ob-bil-demo">Démonstration : chiffres fictifs.</p>' : (D.majVentes ? '<p class="ob-bil-demo vrai">Ventes à jour du ' + esc(D.majVentes) + '.</p>' : '')) +
        '<div class="ob-bil-barre"><i style="width:' + pc + '%"></i>' + R.map(function (r) { return '<em style="left:' + (r.n / OBJECTIF * 100) + '%;--c:' + r.c + '" title="' + esc(r.t) + '"></em>'; }).join('') + '</div>' +
        '<p class="ob-bil-pc"><b>' + (Math.round(pc * 10) / 10).toString().replace('.', ',') + ' %</b> de l\'objectif</p>' +
        '<ul class="ob-bil-liste">' + R.map(function (r) {
          var ok = v >= r.n;
          return '<li class="' + (ok ? 'ok' : '') + '"><i style="background:' + r.c + '"></i><span>' + esc(r.t) + '</span><b>' + fmt(r.n) + '</b><small>' + (ok ? 'atteint' : 'encore ' + fmt(r.n - v)) + '</small></li>';
        }).join('') + '</ul>' +
        (prochain ? '<div class="ob-bil-carte"><span>Prochain repère</span><b>' + esc(prochain.t) + '</b><p>Encore <strong>' + fmt(prochain.n - v) + '</strong> billets.</p></div>' : '') +
        (D.encaisse ? '<div class="ob-bil-carte sec"><span>Encaissé (BP)</span><b>' + fmt(D.encaisse) + ' €</b></div>' : '') +
      '</aside>' +
    '</div>';
  }

  function dessiner(el, D, E) {
    var cv = el.querySelector('canvas'), boite = el.querySelector('.ob-bil-grille'), bulle = el.querySelector('.ob-bil-bulle'), repEl = el.querySelector('.ob-bil-reperes');
    var v = Math.min(OBJECTIF, Math.round(D.vendus || 0)), R = reperes(D);
    var G = {};
    function mesurer() {
      var pad = parseFloat(getComputedStyle(boite).paddingLeft) || 0, W = boite.clientWidth - 2 * pad, H = boite.clientHeight - 2 * pad; if (W < 40 || H < 40) return false;
      function taillePas(c) { return Math.min(W / c, H / Math.ceil(OBJECTIF / c)); }
      var cols = [40, 50, 64, 80, 100, 125, 160, 200, 250].reduce(function (a, b) { return taillePas(b) > taillePas(a) ? b : a; }), rows = Math.ceil(OBJECTIF / cols);   // un diviseur de 8 000 : le billet tombe juste, cases les plus grandes possible
      var pas = Math.min(W / cols, H / rows), dpr = Math.min(window.devicePixelRatio || 1, 2);
      G = { W: W, H: H, cols: cols, rows: rows, pas: pas, ox: (W - cols * pas) / 2, oy: (H - rows * pas) / 2, dpr: dpr };
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
      return true;
    }
    function couleur(i) {
      // Bleu FLORE vers violet puis rose, au fil des ventes
      var k = i / OBJECTIF, a = [15, 99, 149], b = [185, 167, 245], c = [246, 169, 198], m, t;
      if (k < 0.5) { m = [a, b]; t = k / 0.5; } else { m = [b, c]; t = (k - 0.5) / 0.5; }
      return 'rgb(' + m[0].map(function (x, j) { return Math.round(x + (m[1][j] - x) * t); }).join(',') + ')';
    }
    function rendu(jusqua) {
      var x = cv.getContext('2d'); x.setTransform(G.dpr, 0, 0, G.dpr, 0, 0); x.clearRect(0, 0, G.W, G.H);
      var s = Math.max(1, G.pas * 0.78), r = G.pas > 6 ? 1.5 : 0;
      for (var i = 0; i < OBJECTIF; i++) {
        var cx = G.ox + (i % G.cols) * G.pas, cy = G.oy + Math.floor(i / G.cols) * G.pas;
        x.fillStyle = i < jusqua ? couleur(i) : 'rgba(16,35,63,0.07)';
        if (r) { x.beginPath(); x.roundRect(cx, cy, s, s, r); x.fill(); } else x.fillRect(cx, cy, s, s);
      }
      // Lignes des repères (point mort, scénario cible, objectif)
      R.forEach(function (rp) {
        var ly = G.oy + Math.ceil(rp.n / G.cols) * G.pas - (G.pas - s) / 2;
        if (rp.n >= OBJECTIF) return;
        x.save(); x.strokeStyle = '#10233F'; x.lineWidth = 2; x.setLineDash([6, 4]); x.beginPath(); x.moveTo(G.ox, ly); x.lineTo(G.ox + G.cols * G.pas, ly); x.stroke();
        x.strokeStyle = rp.c; x.lineWidth = 2; x.setLineDash([6, 4]); x.lineDashOffset = 5; x.beginPath(); x.moveTo(G.ox, ly + 1); x.lineTo(G.ox + G.cols * G.pas, ly + 1); x.stroke(); x.restore();
      });
      // Case courante : la prochaine vente, en lime
      if (jusqua === v && v < OBJECTIF) {
        var nx = G.ox + (v % G.cols) * G.pas, ny = G.oy + Math.floor(v / G.cols) * G.pas;
        x.fillStyle = '#DAEF52'; x.strokeStyle = '#10233F'; x.lineWidth = 1; x.beginPath(); x.roundRect(nx - 1, ny - 1, s + 2, s + 2, 2); x.fill(); x.stroke();
      }
    }
    function poserReperes() {
      repEl.innerHTML = R.map(function (r) {
        var cx = G.ox + 64, cy = G.oy + Math.ceil(r.n / G.cols) * G.pas;   // le repère tombe en fin de rangée : étiquette à gauche de sa ligne
        return '<span class="ob-bil-drapeau' + (v >= r.n ? ' ok' : '') + '" style="left:' + cx + 'px;top:' + cy + 'px;--c:' + r.c + '"><b>' + esc(r.t) + '</b><small>' + fmt(r.n) + '</small></span>';
      }).join('');
    }
    function tout(animer) {
      if (!mesurer()) return;
      poserReperes();
      if (!animer || reduit()) { rendu(v); return; }
      var t0 = performance.now(), dur = 1600;
      (function pas(t) {
        if (E.fini) return;
        var k = Math.min(1, (t - t0) / dur), q = 1 - Math.pow(1 - k, 3);
        rendu(Math.round(v * q)); if (k < 1) E.raf = requestAnimationFrame(pas);
      })(t0);
    }
    function survol(ev) {
      var r = cv.getBoundingClientRect(), mx = ev.clientX - r.left - G.ox, my = ev.clientY - r.top - G.oy;
      var c = Math.floor(mx / G.pas), l = Math.floor(my / G.pas), i = l * G.cols + c;
      if (c < 0 || l < 0 || c >= G.cols || i >= OBJECTIF) { bulle.hidden = true; return; }
      var seg = R.filter(function (x) { return i < x.n; })[0];
      bulle.innerHTML = '<b>Billet n° ' + fmt(i + 1) + '</b><span>' + (i < v ? 'vendu' : i === v ? 'le prochain' : 'à vendre') + (seg ? ', avant « ' + esc(seg.t) + ' »' : '') + '</span>';
      bulle.style.left = (ev.clientX - boite.getBoundingClientRect().left + 12) + 'px'; bulle.style.top = (ev.clientY - boite.getBoundingClientRect().top + 12) + 'px'; bulle.hidden = false;
    }
    function sortie() { bulle.hidden = true; }
    cv.addEventListener('pointermove', survol); cv.addEventListener('pointerleave', sortie);
    var ro = new ResizeObserver(function () { tout(false); }); ro.observe(boite);
    E.off.push(function () { cv.removeEventListener('pointermove', survol); cv.removeEventListener('pointerleave', sortie); ro.disconnect(); });
    tout(true);
  }
  function compter(el) {
    el.querySelectorAll('[data-compte]').forEach(function (b) {
      var fin = Number(b.getAttribute('data-compte')) || 0;
      if (reduit()) { b.textContent = fmt(fin); return; }
      var t0 = performance.now();
      (function pas(t) { var k = Math.min(1, (t - t0) / 1600); b.textContent = fmt(fin * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(pas); })(t0);
    });
  }

  window.FLORE_OBJETS.billets = {
    titre: 'Les billets',
    monter: function (el, ctx) {
      ctx = ctx || {};
      var E = { fini: false, off: [], raf: 0 };
      el.innerHTML = '<div class="ob-bil-vide">Lecture des ventes…</div>';
      lire(ctx).then(function (D) {
        if (E.fini) return;
        if (!D) { el.innerHTML = '<div class="ob-bil-vide">Les ventes se lisent avec l\'accès Compta.</div>'; return; }
        el.innerHTML = gabarit(D);
        compter(el); dessiner(el, D, E);
      }, function (err) {
        if (E.fini) return;
        if (window.Sentry && Sentry.captureException) Sentry.captureException(err);
        el.innerHTML = '<div class="ob-bil-vide">Les ventes n\'ont pas pu être lues.</div>';
      });
      return { detruire: function () { E.fini = true; cancelAnimationFrame(E.raf); E.off.forEach(function (f) { try { f(); } catch (e) { /* déjà retiré */ } }); el.innerHTML = ''; } };
    }
  };
})();
