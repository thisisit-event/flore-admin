// FLORE QG · Le tour de cou (26/12/2026) : le pass pend à son cordon. Un clic le retourne ; tirer dessus fait avancer la personne
// (choisir son poste, imprimer, pointer son arrivée). Mouvement repris de assets/objets/pass.js, dessin du pass : assets/pass-dessin.js.
// FLORE_CORDON.monter(el, { tirer: function () {…} }) → { montrer({ cle, recto, verso, nom, geste }), tirer(), detruire() }
(function () {
  'use strict';
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var G = 2600, K = 140, C = 1.55, KPHI = 170, CPHI = 9, KF = 150, CF = 17.6, PAS = 1 / 240, SEUIL = 58, uid = 0;

  function mousqueton(u) {
    return '<svg class="tc-mousqueton" viewBox="0 0 40 72" aria-hidden="true"><defs><linearGradient id="' + u + '-m" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7F8994"/><stop offset=".38" stop-color="#F7F9FB"/><stop offset=".62" stop-color="#B7C0C9"/><stop offset="1" stop-color="#6A7581"/></linearGradient></defs>' +
      '<rect x="12.5" y="0" width="15" height="9.5" rx="2.4" fill="url(#' + u + '-m)" stroke="#56606B" stroke-width=".6"/><circle cx="20" cy="13.4" r="3.6" fill="none" stroke="url(#' + u + '-m)" stroke-width="2.4"/><rect x="16.8" y="16.4" width="6.4" height="5.4" rx="1.7" fill="url(#' + u + '-m)" stroke="#56606B" stroke-width=".5"/>' +
      '<path d="M20 22 C 8.5 26, 8.5 45.5, 20 53 C 31.5 45.5, 31.5 26, 20 22 Z" fill="none" stroke="url(#' + u + '-m)" stroke-width="3.4" stroke-linejoin="round"/><ellipse cx="20" cy="61" rx="6.6" ry="8.2" fill="none" stroke="url(#' + u + '-m)" stroke-width="2.6"/></svg>';
  }

  function monter(el, o) {
    var u = 'tc' + (++uid), reduit = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    el.innerHTML = '<div class="tc"><svg class="tc-cordon" aria-hidden="true"><path class="tc-bord"/><path class="tc-brin tc-ar"/><path class="tc-bord"/><path class="tc-brin" id="' + u + '-f"/><text class="tc-mot"><textPath href="#' + u + '-f" startOffset="14">FLORE FESTIVAL   17 AVRIL 2027   FLORE FESTIVAL   17 AVRIL 2027   FLORE FESTIVAL</textPath></text></svg>' +
      '<div class="tc-pendule">' + mousqueton(u) + '<div class="tc-carte" role="button" tabindex="0"><div class="tc-face"></div><div class="tc-face tc-verso"></div></div></div><p class="tc-dit" aria-hidden="true"></p></div>';
    var scene = el.querySelector('.tc'), svg = el.querySelector('.tc-cordon'), pend = el.querySelector('.tc-pendule'), carte = el.querySelector('.tc-carte'), F1 = el.querySelectorAll('.tc-face'), dit = el.querySelector('.tc-dit');
    var bords = el.querySelectorAll('.tc-bord'), brins = el.querySelectorAll('.tc-brin');
    var F = { px: 0, py: 0, vx: 0, vy: 0, phi: 0, vphi: 0, tx: 0, ty: 0, fa: 0, vfa: 0, ft: 0, L: 60, L0: 0, ax: 0, cw: 0, ch: 0, clip: 0, acc: 0, t: 0, prise: null, pret: false };
    var raf = 0, mort = false, geste = null, vu = { cle: '', geste: '', nom: '' }, desab = [], arme = false;
    function on(n, t, f, x) { n.addEventListener(t, f, x); desab.push(function () { n.removeEventListener(t, f, x); }); }

    function disposer() {
      var W = scene.clientWidth, H = scene.clientHeight; if (!W || !H) return;
      var cw = Math.min(286, W * .74), ch = cw * 148 / 105, clip = cw * .24, dispo = H - 40 - 74 - clip;
      if (ch > dispo) { ch = Math.max(180, dispo); cw = ch * 105 / 148; clip = cw * .24; }
      F.W = W; F.H = H; F.cw = cw; F.ch = ch; F.clip = clip; F.ax = W / 2; F.L = Math.max(34, H - 74 - clip - ch); F.L0 = F.L - G / K;
      svg.setAttribute('width', W); svg.setAttribute('height', H);
      pend.style.width = cw + 'px'; pend.style.height = (clip + ch) + 'px';
      pend.querySelector('.tc-mousqueton').style.height = clip + 'px'; carte.style.top = (clip * .9) + 'px'; carte.style.height = ch + 'px';
      if (!F.pret) { F.pret = true; tomber(); } else if (!bouge()) F.py = F.L;
      rendre();
    }
    function tomber() { F.vx = F.vy = F.vphi = 0; if (reduit) { F.px = 0; F.py = F.L; } else { F.px = 38; F.py = F.L * .35; F.vx = -40; } reveiller(); }
    function rendre() {
      var X = F.ax + F.px, Y = F.py;
      pend.style.transform = 'translate3d(' + (X - F.cw / 2).toFixed(2) + 'px,' + Y.toFixed(2) + 'px,0) rotate(' + F.phi.toFixed(3) + 'deg)';
      carte.style.transform = 'rotateX(' + F.tx.toFixed(2) + 'deg) rotateY(' + (F.ty + F.fa).toFixed(2) + 'deg)';
      var d = Math.hypot(F.px, F.py), mou = Math.max(0, F.L - 6 - d) * .55, lat = clamp(-F.vx * .022, -28, 28);
      for (var i = 0; i < 2; i++) {
        var sx = F.ax + (i ? 7 : -7), sy = -8, bx = X, by = Y + 3, mx = (sx + bx) / 2, my = (sy + by) / 2, dx = bx - sx, dy = by - sy, l = Math.hypot(dx, dy) || 1, s = lat + mou * (i ? 1 : .7);
        var p = 'M' + sx.toFixed(1) + ' ' + sy + ' Q' + (mx + dy / l * s).toFixed(1) + ' ' + (my - dx / l * s + mou * .4).toFixed(1) + ' ' + bx.toFixed(1) + ' ' + by.toFixed(1);
        bords[i].setAttribute('d', p); brins[i].setAttribute('d', p);
      }
    }
    function pas(h) {
      var ax, ay;
      if (F.prise) { ax = -520 * (F.px - F.prise.x) - 45.6 * F.vx; ay = -520 * (F.py - F.prise.y) - 45.6 * F.vy; }
      else { var d = Math.hypot(F.px, F.py) || .001, ex = d - F.L0; ax = -K * ex * F.px / d - C * F.vx; ay = -K * ex * F.py / d - C * F.vy + G; }
      F.vx += ax * h; F.vy += ay * h; F.px += F.vx * h; F.py += F.vy * h;
      var th = clamp(-Math.atan2(F.px, F.py) * 57.2958, -80, 80);
      F.vphi += (-KPHI * (F.phi - th) - CPHI * F.vphi) * h; F.phi += F.vphi * h;
      var k = 1 - Math.exp(-h * 11); F.ty += (clamp(F.vx * .016, -26, 26) - F.ty) * k; F.tx += (clamp(-F.vy * .011, -16, 16) - F.tx) * k;
      F.vfa += (-KF * (F.fa - F.ft) - CF * F.vfa) * h; F.fa += F.vfa * h;
    }
    function bouge() { return !!F.prise || Math.abs(F.vx) + Math.abs(F.vy) > 1.2 || Math.abs(F.px) > .25 || Math.abs(F.py - F.L) > .25 || Math.abs(F.vphi) > .3 || Math.abs(F.phi) > .03 || Math.abs(F.fa - F.ft) > .08 || Math.abs(F.vfa) > .3 || Math.abs(F.tx) + Math.abs(F.ty) > .03; }
    function boucle(t) {
      raf = 0; if (mort) return;
      var dt = clamp((t - F.t) / 1000, 1 / 240, 1 / 30); F.t = t;
      if (reduit) { if (F.prise) { F.px = F.prise.x; F.py = F.prise.y; } else { F.px = 0; F.py = F.L; } F.fa = F.ft; F.phi = F.tx = F.ty = F.vx = F.vy = F.vphi = F.vfa = 0; rendre(); return; }
      F.acc += dt; for (var n = 0; F.acc >= PAS && n < 16; n++) { pas(PAS); F.acc -= PAS; }
      if (!bouge()) { F.px = F.vx = F.vy = F.vphi = F.vfa = F.phi = F.tx = F.ty = F.acc = 0; F.py = F.L; F.fa = F.ft; rendre(); return; }
      rendre(); raf = requestAnimationFrame(boucle);
    }
    function reveiller() { if (!raf && !mort && F.pret) { F.t = performance.now(); raf = requestAnimationFrame(boucle); } }
    function armer(x) { if (x === arme) return; arme = x; scene.classList.toggle('tc-arme', x); dit.textContent = x ? 'Lâche : ' + vu.geste.charAt(0).toLowerCase() + vu.geste.slice(1) : ''; }

    function pt(e) { var r = scene.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    on(carte, 'pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var m = pt(e); geste = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), b: false, ox: F.ax + F.px - m.x, oy: F.py - m.y };
      try { carte.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
      F.prise = { x: F.px, y: F.py }; scene.classList.add('tc-tenu'); reveiller();
    });
    on(carte, 'pointermove', function (e) {
      if (!geste || e.pointerId !== geste.id) return;
      if (!geste.b && Math.hypot(e.clientX - geste.x0, e.clientY - geste.y0) > 6) geste.b = true;
      if (!geste.b) return;
      var m = pt(e), x = m.x + geste.ox - F.ax, y = m.y + geste.oy, d = Math.hypot(x, y), lim = F.L * 1.02 + 6;
      if (d > lim) { var r = (lim + (d - lim) * .55) / d; x *= r; y *= r; }   // le cordon résiste
      F.prise = { x: x, y: y }; armer(!!vu.geste && y - F.L > SEUIL * .55); reveiller();
    });
    function lacher(e, annule) {
      if (!geste || (e && e.pointerId !== geste.id)) return;
      var g = geste, va = arme; geste = null; F.prise = null; scene.classList.remove('tc-tenu'); armer(false); reveiller();
      if (annule) return;
      if (!g.b && performance.now() - g.t0 < 450) return retourner();
      if (va && o.tirer) o.tirer();
    }
    on(carte, 'pointerup', function (e) { lacher(e, false); });
    on(carte, 'pointercancel', function (e) { lacher(e, true); });
    on(carte, 'lostpointercapture', function (e) { if (geste && e.pointerId === geste.id) lacher(e, true); });
    on(carte, 'keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); retourner(); } });
    on(window, 'resize', disposer);
    function retourner() { F.ft = F.ft ? 0 : 180; etiquette(); if (!reduit) { F.vy -= 240; F.vphi += F.ft ? 22 : -22; } reveiller(); }
    function etiquette() { carte.setAttribute('aria-label', 'Pass de ' + vu.nom + (F.ft ? ', dos avec le code' : ', face') + '. Entrée pour le retourner.'); }

    return {
      montrer: function (p) {
        var change = p.cle !== vu.cle; vu = p; F1[0].innerHTML = p.recto; F1[1].innerHTML = p.verso;
        if (change) { F.ft = F.fa = F.vfa = 0; } etiquette();
        if (!F.pret) disposer(); else if (change) tomber(); else { if (!reduit) F.vy += 180; reveiller(); }
      },
      // Le bouton sous le pass fait le même geste que la main
      tirer: function () { if (!reduit && F.pret) { F.vy += 900; reveiller(); } if (o.tirer) o.tirer(); },
      detruire: function () { mort = true; if (raf) cancelAnimationFrame(raf); desab.forEach(function (f) { f(); }); el.innerHTML = ''; }
    };
  }
  window.FLORE_CORDON = { monter: monter };
})();
