// FLORE 2027 · QG · Objet « Le calendrier »
// Bloc mural illustré (décembre 2026 à avril 2027) : un post-it par action sur sa date, page qu'on arrache
// en tirant le coin vers le haut, agenda semaine à spirale. Lecture seule de la table actions ; en démo,
// aucune requête et des actions fictives. Classes préfixées ob-cal-.
(function () {
  'use strict';

  window.FLORE_OBJETS = window.FLORE_OBJETS || {};

  var FESTIVAL = new Date(2027, 3, 17);
  var PREMIER = 2026 * 12 + 11;   // décembre 2026
  var DERNIER = 2027 * 12 + 3;    // avril 2027
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  var SOURCES = {
    morgan: { nom: 'Morgan', coul: '#FFB65C' },
    bp: { nom: 'Budget', coul: '#9FD4F2' },
    marketing: { nom: 'Marketing', coul: '#F6A9C6' },
    claude: { nom: 'Claude', coul: '#B9A7F5' }
  };
  var FERIES = {
    '2026-12-25': 'Noël', '2027-01-01': 'Jour de l’an', '2027-03-29': 'Lundi de Pâques',
    '2026-11-11': 'Armistice', '2027-05-01': 'Fête du travail', '2027-05-08': 'Victoire 1945'
  };
  var THEMES = {
    11: 'Neige et sapins', 0: 'Le givre', 1: 'Les bourgeons', 2: 'La prairie fleurit', 3: 'La fête'
  };

  /* ---------- outils ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function f(n) { return Math.round(n * 10) / 10; }
  function deux(n) { return (n < 10 ? '0' : '') + n; }
  function cle(d) { return d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate()); }
  function lireDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function jourSem(d) { return (d.getDay() + 6) % 7; }   // lundi = 0
  function ajouter(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return x; }
  function joursEntre(a, b) { return Math.round((b - a) / 864e5); }
  function semaineIso(d) {
    var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    var j = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - j);
    var debut = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - debut) / 864e5 + 1) / 7);
  }
  function maj1(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function dateLongue(d) { return maj1(JOURS[jourSem(d)]) + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()]; }
  function rnd(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function srcDe(a) { return SOURCES[a.source] || SOURCES.morgan; }
  function mouvementReduit() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

  /* ---------- données ---------- */
  function demo(auj) {
    var lignes = [
      [-6, 'Relancer les devis de signalétique', 'morgan', '#/'],
      [-2, 'Valider le visuel de la semaine', 'marketing', '#/'],
      [0, 'Répondre aux questions des exposants', 'claude', '#/'],
      [1, 'Point budget du mois', 'bp', '#/'],
      [1, 'Préparer la newsletter de janvier', 'marketing', null],
      [1, 'Relire le planning des bénévoles', 'morgan', null],
      [3, 'Caler la visite technique du hall', 'morgan', null],
      [6, 'Envoyer le dossier à la presse régionale', 'marketing', '#/'],
      [9, 'Commander les badges bénévoles', 'bp', null],
      [9, 'Mettre à jour le plan du hall', 'claude', '#/'],
      [13, 'Relancer les partenaires en attente', 'morgan', null],
      [16, 'Annoncer un nouvel artiste', 'marketing', null],
      [22, 'Bilan des ventes du mois', 'bp', '#/'],
      [22, 'Point avec la commission santé', 'morgan', null],
      [26, 'Choisir le prestataire son et lumière', 'morgan', null],
      [32, 'Tourner la vidéo du hall', 'marketing', null],
      [37, 'Envoyer les badges aux exposants', 'claude', null],
      [43, 'Clore la liste des exposants du Jardin', 'claude', '#/'],
      [47, 'Valider le plan de masse', 'morgan', null],
      [52, 'Réunion sécurité en préfecture', 'morgan', null],
      [55, 'Bilan des ventes du mois', 'bp', null],
      [61, 'Commander la signalétique', 'bp', null],
      [65, 'Shooting des affiches', 'marketing', null],
      [71, 'Lancer la campagne affichage', 'marketing', null],
      [75, 'Former les chefs d’équipe bénévoles', 'morgan', null],
      [80, 'Imprimer les plans du festival', 'bp', null],
      [86, 'Brief des bénévoles', 'morgan', null],
      [86, 'Valider les menus du Jardin', 'claude', null],
      [93, 'Répétition générale de la scène', 'morgan', null],
      [101, 'Derniers réglages billetterie', 'claude', null],
      [108, 'Livraison du matériel scène', 'bp', null],
      [116, 'Montage du hall', 'morgan', null],
      [117, 'Accueil des exposants', 'morgan', null],
      [117, 'Dernier tour du hall', 'morgan', null],
      [null, 'Trouver un nom pour l’espace enfants', 'morgan', null],
      [null, 'Idée : atelier pâtisserie en direct', 'marketing', null]
    ];
    return lignes.map(function (l, i) {
      return { id: 'demo-' + i, titre: l[1], echeance: l[0] == null ? null : cle(ajouter(auj, l[0])), source: l[2], lien: l[3] };
    });
  }

  function charger(ctx) {
    var c = ctx && ctx.api && ctx.api.client;
    if (!c) return Promise.reject(new Error('Base indisponible'));
    return c.from('actions')
      .select('id,titre,echeance,lien,source')
      .is('fait_le', null).is('supprime_le', null)
      .order('echeance', { ascending: true, nullsFirst: false })
      .limit(500)
      .then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }

  /* ---------- illustrations (SVG dessinés, 640 x 240) ---------- */
  function colline(base, a1, f1, p1, a2, f2, p2) {
    function y(x) { return base + a1 * Math.sin(x * f1 + p1) + a2 * Math.sin(x * f2 + p2); }
    var d = 'M0 ' + f(y(0));
    for (var x = 8; x <= 640; x += 8) d += ' L' + x + ' ' + f(y(x));
    return { d: d + ' V240 H0Z', ligne: d, y: y };
  }
  function grad(id, stops, vertical) {
    var s = '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (vertical === false ? 1 : 0) + '" y2="' + (vertical === false ? 0 : 1) + '">';
    stops.forEach(function (st) { s += '<stop offset="' + st[0] + '" stop-color="' + st[1] + '"' + (st[2] != null ? ' stop-opacity="' + st[2] + '"' : '') + '/>'; });
    return s + '</linearGradient>';
  }
  function halo(id, coul) {
    return '<radialGradient id="' + id + '"><stop offset="0" stop-color="' + coul + '" stop-opacity=".95"/><stop offset=".35" stop-color="' + coul + '" stop-opacity=".55"/><stop offset="1" stop-color="' + coul + '" stop-opacity="0"/></radialGradient>';
  }
  function sapin(x, y, h, c1, c2, neige) {
    var s = '<g>';
    s += '<rect x="' + f(x - h * 0.045) + '" y="' + f(y - h * 0.14) + '" width="' + f(h * 0.09) + '" height="' + f(h * 0.16) + '" rx="1" fill="#6B4A3A"/>';
    var etages = [[0.38, 0.9, 0.37], [0.18, 0.64, 0.29], [0, 0.4, 0.2]];
    etages.forEach(function (e, i) {
      var ay = y - h + e[0] * h, by = y - h + e[1] * h, hw = e[2] * h, c = i % 2 ? c2 : c1;
      s += '<path d="M' + f(x) + ' ' + f(ay) + ' L' + f(x + hw) + ' ' + f(by) + ' Q' + f(x) + ' ' + f(by - h * 0.07) + ' ' + f(x - hw) + ' ' + f(by) + 'Z" fill="' + c + '"/>';
      if (neige) {
        var ny = ay + (by - ay) * 0.42, nw = hw * 0.42;
        s += '<path d="M' + f(x) + ' ' + f(ay) + ' L' + f(x + nw) + ' ' + f(ny) + ' Q' + f(x + nw * 0.5) + ' ' + f(ny - 3) + ' ' + f(x + nw * 0.2) + ' ' + f(ny + 1.5) +
          ' Q' + f(x - nw * 0.2) + ' ' + f(ny - 3.5) + ' ' + f(x - nw * 0.45) + ' ' + f(ny + 1) + ' L' + f(x - nw) + ' ' + f(ny) + 'Z" fill="#FFFFFF"/>';
        s += '<path d="M' + f(x + hw * 0.92) + ' ' + f(by - 0.5) + ' Q' + f(x) + ' ' + f(by - h * 0.1) + ' ' + f(x - hw * 0.92) + ' ' + f(by - 0.5) + '" fill="none" stroke="#FFFFFF" stroke-width="' + f(Math.max(1.2, h * 0.035)) + '" stroke-linecap="round"/>';
      }
    });
    return s + '</g>';
  }
  function marguerite(x, base, h, r, lean, delai, classe) {
    var hx = x + lean, hy = base - h, s = '';
    s += '<g class="' + (classe || 'ob-cal-tige') + '" style="transform-origin:' + f(x) + 'px ' + f(base) + 'px;animation-delay:' + f(delai) + 's">';
    s += '<path d="M' + f(x) + ' ' + f(base) + ' Q' + f(x + lean * 0.2) + ' ' + f(base - h * 0.5) + ' ' + f(hx) + ' ' + f(hy) + '" fill="none" stroke="#4E9A4A" stroke-width="' + f(Math.max(1, r * 0.16)) + '" stroke-linecap="round"/>';
    if (r > 5) {
      s += '<path d="M' + f(x + lean * 0.12) + ' ' + f(base - h * 0.3) + ' q' + f(r * 0.9) + ' ' + f(-r * 0.5) + ' ' + f(r * 1.4) + ' ' + f(-r * 0.2) + ' q' + f(-r * 0.5) + ' ' + f(r * 0.5) + ' ' + f(-r * 1.4) + ' ' + f(r * 0.2) + 'Z" fill="#5DAA55"/>';
    }
    for (var k = 0; k < 12; k++) {
      s += '<ellipse cx="' + f(hx) + '" cy="' + f(hy - r * 0.56) + '" rx="' + f(r * 0.24) + '" ry="' + f(r * 0.52) + '" transform="rotate(' + (k * 30) + ' ' + f(hx) + ' ' + f(hy) + ')" fill="#FFFFFF" stroke="#E9E2D3" stroke-width=".5"/>';
    }
    s += '<circle cx="' + f(hx) + '" cy="' + f(hy) + '" r="' + f(r * 0.36) + '" fill="#FFC23C"/>';
    s += '<circle cx="' + f(hx - r * 0.08) + '" cy="' + f(hy - r * 0.08) + '" r="' + f(r * 0.16) + '" fill="#FFD976"/>';
    return s + '</g>';
  }
  function nuage(x, y, k, delai) {
    return '<g class="ob-cal-nuage" style="animation-delay:' + delai + 's"><g transform="translate(' + x + ' ' + y + ') scale(' + k + ')" fill="#FFFFFF">' +
      '<circle cx="0" cy="0" r="16"/><circle cx="18" cy="-8" r="20"/><circle cx="40" cy="-2" r="15"/><circle cx="56" cy="4" r="10"/>' +
      '<rect x="-12" y="0" width="76" height="14" rx="7"/></g></g>';
  }
  function branche(R, x, y, len, ang, ep, prof, traits, givre) {
    var x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    traits.push('<path d="M' + f(x) + ' ' + f(y) + ' L' + f(x2) + ' ' + f(y2) + '" stroke-width="' + f(ep) + '"/>');
    if (givre && prof < 3) givre.push('<circle cx="' + f((x + x2) / 2) + '" cy="' + f((y + y2) / 2 - ep * 0.4) + '" r="' + f(0.8 + R() * 1.1) + '"/>');
    if (prof <= 0) { if (givre) givre.push('<circle cx="' + f(x2) + '" cy="' + f(y2) + '" r="' + f(1 + R() * 1.2) + '"/>'); return; }
    var n = R() < 0.35 ? 3 : 2;
    for (var i = 0; i < n; i++) {
      branche(R, x2, y2, len * (0.64 + R() * 0.14), ang + (i - (n - 1) / 2) * (0.5 + R() * 0.25) + (R() - 0.5) * 0.25, ep * 0.66, prof - 1, traits, givre);
    }
  }
  function fougere(R, x, y, ang, len, prof, out) {
    var pas = 6, px = x, py = y, a = ang;
    for (var i = 0; i < len / pas; i++) {
      var nx = px + Math.cos(a) * pas, ny = py + Math.sin(a) * pas;
      out.push('M' + f(px) + ' ' + f(py) + 'L' + f(nx) + ' ' + f(ny));
      if (prof > 0 && i > 0 && i % 2 === 0) {
        var cote = (i / 2) % 2 ? 1 : -1, l = (len - i * pas) * 0.42;
        if (l > 5) fougere(R, nx, ny, a + cote * (0.95 + R() * 0.2), l, prof - 1, out);
      }
      a += (R() - 0.5) * 0.18; px = nx; py = ny;
    }
  }
  function courbe(p, t) {   // Bézier cubique : point et tangente
    var u = 1 - t;
    var x = u * u * u * p[0] + 3 * u * u * t * p[2] + 3 * u * t * t * p[4] + t * t * t * p[6];
    var y = u * u * u * p[1] + 3 * u * u * t * p[3] + 3 * u * t * t * p[5] + t * t * t * p[7];
    var dx = 3 * u * u * (p[2] - p[0]) + 6 * u * t * (p[4] - p[2]) + 3 * t * t * (p[6] - p[4]);
    var dy = 3 * u * u * (p[3] - p[1]) + 6 * u * t * (p[5] - p[3]) + 3 * t * t * (p[7] - p[5]);
    return { x: x, y: y, a: Math.atan2(dy, dx) };
  }

  function illusDecembre(u) {
    var R = rnd(12), s = '<defs>' + grad(u + 'c', [[0, '#9CCFEE'], [0.62, '#DDF0FB'], [1, '#F6FBFE']]) + halo(u + 's', '#FFF4D6') + '</defs>';
    s += '<rect width="640" height="240" fill="url(#' + u + 'c)"/>';
    s += '<circle cx="492" cy="74" r="86" fill="url(#' + u + 's)"/><circle cx="492" cy="74" r="23" fill="#FFF8E8"/>';
    var pics = [[0, 158], [58, 112], [96, 136], [170, 72], [236, 134], [302, 94], [358, 130], [432, 68], [502, 128], [562, 96], [640, 140]];
    var d = 'M' + pics.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L') + ' V240 H0Z';
    s += '<path d="' + d + '" fill="#C2D8EC"/>';
    for (var i = 1; i < pics.length - 1; i++) {
      var p = pics[i], g = pics[i - 1], dr = pics[i + 1];
      if (p[1] > g[1] || p[1] > dr[1]) continue;
      var k = 0.32, lx = p[0] + (g[0] - p[0]) * k, ly = p[1] + (g[1] - p[1]) * k, rx = p[0] + (dr[0] - p[0]) * k, ry = p[1] + (dr[1] - p[1]) * k;
      s += '<path d="M' + p[0] + ' ' + p[1] + ' L' + f(rx) + ' ' + f(ry) + ' L' + f(rx - (rx - p[0]) * 0.35) + ' ' + f(ry - 4) + ' L' + f(p[0] + 2) + ' ' + f(ry + 2) + ' L' + f(lx + (p[0] - lx) * 0.4) + ' ' + f(ly - 3) + ' L' + f(lx) + ' ' + f(ly) + 'Z" fill="#FFFFFF"/>';
    }
    var c1 = colline(172, 7, 0.011, 0.6, 4, 0.027, 1.2);
    s += '<path d="' + c1.d + '" fill="#E4EFF8"/>';
    for (i = 0; i < 15; i++) { var x = 14 + i * 44 + R() * 18; s += sapin(x, c1.y(x) + 4, 24 + R() * 16, '#88B4C4', '#7AA9BA', true); }
    var c2 = colline(206, 8, 0.009, 2.2, 3, 0.03, 0.4);
    s += '<path d="' + c2.d + '" fill="#FFFFFF"/><path d="' + c2.ligne + '" fill="none" stroke="#D3E3F0" stroke-width="3"/>';
    var avant = [[34, 78], [70, 96], [104, 70], [140, 58], [486, 64], [520, 92], [556, 76], [596, 98], [626, 70]];
    avant.forEach(function (t, j) { s += sapin(t[0], c2.y(t[0]) + 6, t[1], j % 2 ? '#1F5C6C' : '#286E7C', j % 2 ? '#286E7C' : '#1F5C6C', true); });
    s += '<ellipse cx="320" cy="226" rx="120" ry="7" fill="#E9F2F9"/>';
    s += '<g class="ob-cal-flocons">';
    for (i = 0; i < 48; i++) {
      var dur = 7 + R() * 8;
      s += '<circle cx="' + f(R() * 640) + '" cy="-6" r="' + f(1.1 + R() * 2.3) + '" fill="#FFFFFF" style="--dx:' + f((R() - 0.5) * 60) + 'px;animation-duration:' + f(dur) + 's;animation-delay:' + f(-R() * dur) + 's"/>';
    }
    return s + '</g>';
  }

  function illusJanvier(u) {
    var R = rnd(31), s = '<defs>' + grad(u + 'c', [[0, '#C3D0EE'], [0.7, '#EAF0FA'], [1, '#F7F9FD']]) + halo(u + 's', '#FFFFFF') +
      grad(u + 'l', [[0, '#B4D2EB'], [1, '#E3EFF9']]) + grad(u + 'g', [[0, '#FFFFFF', 0], [0.5, '#FFFFFF', 0.85], [1, '#FFFFFF', 0]], false) +
      '<clipPath id="' + u + 'lc"><ellipse cx="360" cy="204" rx="230" ry="24"/></clipPath></defs>';
    s += '<rect width="640" height="240" fill="url(#' + u + 'c)"/>';
    s += '<circle cx="150" cy="84" r="70" fill="url(#' + u + 's)"/><circle cx="150" cy="84" r="19" fill="#FFFFFF" opacity=".95"/>';
    var h1 = colline(158, 10, 0.008, 1, 5, 0.023, 0);
    s += '<path d="' + h1.d + '" fill="#D9E2F1"/>';
    s += '<g stroke="#9AAAC4" stroke-linecap="round" fill="none" opacity=".75">';
    for (var t = 0; t < 16; t++) {
      var tx = 160 + t * 22 + R() * 10, tr = [];
      branche(rnd(200 + t), tx, h1.y(tx) + 4, 9 + R() * 5, -Math.PI / 2, 1.6, 3, tr, null);
      s += tr.join('');
    }
    s += '</g>';
    var h2 = colline(184, 6, 0.012, 2, 3, 0.031, 1);
    s += '<path d="' + h2.d + '" fill="#F2F5FB"/>';
    s += '<ellipse cx="360" cy="204" rx="230" ry="24" fill="url(#' + u + 'l)"/>';
    s += '<g clip-path="url(#' + u + 'lc)"><g class="ob-cal-reflet"><rect x="-120" y="176" width="90" height="60" fill="url(#' + u + 'g)" transform="skewX(-25)"/></g>' +
      '<path d="M180 200 H300 M330 210 H470 M240 214 H300 M420 198 H520" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity=".8"/></g>';
    var arbres = [[86, 182, 46], [560, 186, 52], [610, 190, 34], [44, 192, 30]];
    arbres.forEach(function (a, j) {
      var traits = [], givre = [], Rb = rnd(70 + j);
      branche(Rb, a[0], a[1], a[2] * 0.55, -Math.PI / 2 + (Rb() - 0.5) * 0.1, a[2] * 0.12, 5, traits, givre);
      s += '<g stroke="#5D7290" stroke-linecap="round" fill="none">' + traits.join('') + '</g><g fill="#FFFFFF" opacity=".95">' + givre.join('') + '</g>';
    });
    s += '<g stroke="#8EA4C2" stroke-width="1.4" stroke-linecap="round" fill="none">';
    for (var i = 0; i < 26; i++) {
      var x = (i < 13 ? 150 + i * 7 : 470 + (i - 13) * 6) + R() * 4, hh = 14 + R() * 18, lean = (R() - 0.5) * 10;
      s += '<path d="M' + f(x) + ' 236 Q' + f(x + lean * 0.3) + ' ' + f(236 - hh * 0.6) + ' ' + f(x + lean) + ' ' + f(236 - hh) + '"/>';
    }
    s += '</g>';
    var fr = [];
    fougere(R, -4, -4, 0.75, 120, 2, fr); fougere(R, -4, 40, 0.25, 80, 2, fr); fougere(R, 40, -4, 1.25, 70, 2, fr);
    fougere(R, 644, -4, Math.PI - 0.75, 120, 2, fr); fougere(R, 644, 46, Math.PI - 0.25, 80, 2, fr); fougere(R, 600, -4, Math.PI - 1.2, 70, 2, fr);
    fougere(R, 250, -4, 1.4, 34, 1, fr); fougere(R, 380, -4, 1.7, 40, 1, fr);
    s += '<path class="ob-cal-givre" d="' + fr.join('') + '" fill="none" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" opacity=".9"/>';
    return s;
  }

  function illusFevrier(u) {
    var R = rnd(7), s = '<defs>' + grad(u + 'c', [[0, '#FBE1CF'], [0.55, '#F6EEE6'], [1, '#E8F2F9']]) + halo(u + 's', '#FFE2B6') + '</defs>';
    s += '<rect width="640" height="240" fill="url(#' + u + 'c)"/>';
    s += '<circle cx="520" cy="96" r="92" fill="url(#' + u + 's)"/><circle cx="520" cy="96" r="26" fill="#FFEBCB"/>';
    var h1 = colline(166, 9, 0.01, 0.4, 4, 0.025, 2);
    s += '<path d="' + h1.d + '" fill="#CFE0C3"/>';
    var h2 = colline(196, 7, 0.012, 2.4, 3, 0.03, 0.2);
    s += '<path d="' + h2.d + '" fill="#AFCF98"/>';
    [[90, 196, 40], [300, 200, 30], [470, 194, 46], [600, 198, 26]].forEach(function (n) {
      s += '<ellipse cx="' + n[0] + '" cy="' + f(h2.y(n[0]) + 6) + '" rx="' + n[2] + '" ry="5" fill="#FFFFFF" opacity=".9"/>';
    });
    s += '<path d="M0 226 Q320 214 640 228 V240 H0Z" fill="#9BC383"/>';
    // perce-neige
    for (var i = 0; i < 12; i++) {
      var x = 40 + i * 50 + R() * 20, b = 232, hh = 18 + R() * 10;
      s += '<g class="ob-cal-tige" style="transform-origin:' + f(x) + 'px ' + b + 'px;animation-delay:' + f(-R() * 4) + 's">' +
        '<path d="M' + f(x) + ' ' + b + ' Q' + f(x + 2) + ' ' + f(b - hh) + ' ' + f(x + 7) + ' ' + f(b - hh + 3) + '" fill="none" stroke="#5E9C58" stroke-width="1.4" stroke-linecap="round"/>' +
        '<path d="M' + f(x + 7) + ' ' + f(b - hh + 3) + ' q-3 4 -1 9 q2 -2 1 -9 M' + f(x + 7) + ' ' + f(b - hh + 3) + ' q3 4 1 9 q-2 -2 -1 -9 M' + f(x + 7) + ' ' + f(b - hh + 3) + ' q0 5 0 9" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round"/></g>';
    }
    var B = [-30, 64, 150, 70, 250, 150, 440, 124];
    s += '<path d="M' + B.slice(0, 2).join(' ') + ' C' + B.slice(2).join(' ') + '" fill="none" stroke="#6B4A3A" stroke-width="9" stroke-linecap="round"/>';
    s += '<path d="M' + B.slice(0, 2).join(' ') + ' C' + B.slice(2).join(' ') + '" fill="none" stroke="#8A6550" stroke-width="2.5" stroke-linecap="round" transform="translate(0 -2.5)" opacity=".6"/>';
    var rameaux = [[0.22, -1, 70], [0.38, 1, 56], [0.5, -1, 60], [0.66, 1, 44], [0.8, -1, 52], [0.93, 1, 40]];
    var bourgeons = [];
    rameaux.forEach(function (r, j) {
      var p = courbe(B, r[0]), a = p.a + r[1] * 0.75, l = r[2];
      var x2 = p.x + Math.cos(a) * l, y2 = p.y + Math.sin(a) * l, cx = p.x + Math.cos(a - r[1] * 0.25) * l * 0.55, cy = p.y + Math.sin(a - r[1] * 0.25) * l * 0.55;
      s += '<path d="M' + f(p.x) + ' ' + f(p.y) + ' Q' + f(cx) + ' ' + f(cy) + ' ' + f(x2) + ' ' + f(y2) + '" fill="none" stroke="#6B4A3A" stroke-width="3.5" stroke-linecap="round"/>';
      bourgeons.push([x2, y2, a, j % 3 === 0]);
      bourgeons.push([(p.x + x2) / 2 + Math.cos(a + 1.4) * 3, (p.y + y2) / 2 + Math.sin(a + 1.4) * 3, a - r[1] * 0.9, false]);
    });
    [0.12, 0.3, 0.45, 0.58, 0.74, 0.88].forEach(function (t, j) { var p = courbe(B, t); bourgeons.push([p.x, p.y - 4, p.a - Math.PI / 2 + (j % 2 ? 0.3 : -0.3), false]); });
    bourgeons.forEach(function (b, j) {
      var deg = b[2] * 180 / Math.PI + 90;
      s += '<g class="ob-cal-bourgeon" style="animation-delay:' + f(-j * 0.37) + 's"><g transform="translate(' + f(b[0]) + ' ' + f(b[1]) + ') rotate(' + f(deg) + ')">';
      if (b[3]) {
        for (var k = 0; k < 5; k++) s += '<ellipse cx="0" cy="-7" rx="4.6" ry="7" transform="rotate(' + (k * 72) + ')" fill="#FBD3E2" stroke="#F2A7C4" stroke-width=".6"/>';
        s += '<circle r="3" fill="#FFC85A"/>';
      } else {
        s += '<path d="M0 2 Q-5 -4 0 -12 Q5 -4 0 2Z" fill="#F6A9C6"/><path d="M0 -12 Q2 -8 1 -4" stroke="#E2789F" stroke-width="1.2" fill="none"/>' +
          '<path d="M-3 1 Q-5 -3 -1 -4 M3 1 Q5 -3 1 -4" stroke="#7FAF64" stroke-width="2" fill="none" stroke-linecap="round"/>';
      }
      s += '</g></g>';
    });
    var o = courbe(B, 0.6), ox = o.x, oy = o.y - 5;
    s += '<g class="ob-cal-oiseau" style="transform-origin:' + f(ox) + 'px ' + f(oy) + 'px"><g transform="translate(' + f(ox) + ' ' + f(oy) + ')">' +
      '<path d="M8 -6 L22 -2 L10 0Z" fill="#5E4536"/><ellipse cx="0" cy="-10" rx="12" ry="10" fill="#7A5A48"/>' +
      '<path d="M-10 -9 Q-2 2 8 -6 Q4 -15 -6 -14Z" fill="#F08A4B"/><circle cx="-6" cy="-20" r="7" fill="#7A5A48"/>' +
      '<path d="M-12 -21 L-17 -19 L-12 -18Z" fill="#E7B04A"/><circle cx="-8" cy="-21.5" r="1.4" fill="#10233F"/>' +
      '<path d="M-2 0 L-3 5 M2 0 L3 5" stroke="#5E4536" stroke-width="1.3" stroke-linecap="round"/></g></g>';
    return s;
  }

  function illusMars(u) {
    var R = rnd(3), s = '<defs>' + grad(u + 'c', [[0, '#A3D6F5'], [0.7, '#E2F4FE'], [1, '#F2FAFF']]) + halo(u + 's', '#FFE59A') + '</defs>';
    s += '<rect width="640" height="240" fill="url(#' + u + 'c)"/>';
    s += '<circle cx="560" cy="76" r="80" fill="url(#' + u + 's)"/>';
    s += '<g class="ob-cal-rayons" style="transform-origin:560px 76px">';
    for (var i = 0; i < 12; i++) s += '<path d="M560 76 L' + f(560 + Math.cos(i * Math.PI / 6) * 56) + ' ' + f(76 + Math.sin(i * Math.PI / 6) * 56) + '" stroke="#FFE08A" stroke-width="3" stroke-linecap="round" opacity=".55"/>';
    s += '</g><circle cx="560" cy="76" r="24" fill="#FFD45C"/>';
    s += nuage(90, 80, 0.9, 0) + nuage(300, 64, 0.65, -9) + nuage(430, 98, 0.5, -4);
    var h1 = colline(162, 10, 0.009, 0.3, 4, 0.024, 1.4);
    s += '<path d="' + h1.d + '" fill="#C4E6AA"/>';
    var h2 = colline(186, 8, 0.011, 2.1, 4, 0.029, 0.6);
    s += '<path d="' + h2.d + '" fill="#9DD383"/>';
    for (i = 0; i < 34; i++) { var x = R() * 640; s += marguerite(x, h2.y(x) + 10 + R() * 8, 10 + R() * 6, 2.8 + R() * 1.4, (R() - 0.5) * 4, -R() * 4); }
    var h3 = colline(214, 6, 0.013, 0.9, 3, 0.034, 2);
    s += '<path d="' + h3.d + '" fill="#7CC26A"/>';
    var avant = [[26, 13], [70, 10], [118, 15], [170, 9], [232, 12], [292, 8], [352, 14], [410, 10], [462, 16], [520, 11], [574, 14], [622, 10]];
    avant.forEach(function (a, j) { s += marguerite(a[0] + R() * 14, 244, 30 + R() * 24, a[1], (R() - 0.5) * 12, -j * 0.4); });
    s += '<g class="ob-cal-papillon"><g transform="translate(250 120)"><g class="ob-cal-ailes">' +
      '<path d="M0 0 Q-14 -16 -18 -4 Q-14 6 0 0Z" fill="#F6A9C6"/><path d="M0 0 Q-10 12 -6 15 Q2 12 0 0Z" fill="#B9A7F5"/>' +
      '<path d="M0 0 Q14 -16 18 -4 Q14 6 0 0Z" fill="#F6A9C6"/><path d="M0 0 Q10 12 6 15 Q-2 12 0 0Z" fill="#B9A7F5"/></g>' +
      '<rect x="-1.2" y="-6" width="2.4" height="14" rx="1.2" fill="#10233F"/></g></g>';
    return s;
  }

  function illusAvril(u) {
    var i, R = rnd(17), s = '<defs>' + grad(u + 'c', [[0, '#7F9BE0'], [0.42, '#C9A9E8'], [0.72, '#F6B2C8'], [1, '#FFC98A']]) +
      halo(u + 's', '#FFE0A8') + grad(u + 'v', [[0, '#FFE7A6'], [1, '#FFC36B']]) + grad(u + 'f', [[0, '#FFF6C8', 0.55], [1, '#FFF6C8', 0]]) + '</defs>';
    s += '<rect width="640" height="240" fill="url(#' + u + 'c)"/>';
    s += '<circle cx="330" cy="150" r="110" fill="url(#' + u + 's)"/><circle cx="330" cy="150" r="36" fill="#FFE3B0"/>';
    var h1 = colline(170, 8, 0.01, 1.1, 4, 0.026, 0.2);
    s += '<path d="' + h1.d + '" fill="#A98BCF" opacity=".55"/>';
    // le hall
    s += '<g>';
    s += '<path d="M96 132 Q300 78 500 132 V206 H96Z" fill="#F3ECE2"/>';
    s += '<path d="M88 136 Q300 74 508 136" fill="none" stroke="#10233F" stroke-width="9" stroke-linecap="round"/>';
    [116, 150, 184, 382, 416, 450].forEach(function (x) {
      s += '<rect x="' + x + '" y="150" width="28" height="44" rx="2" fill="url(#' + u + 'v)" stroke="#10233F" stroke-width="2"/>';
      s += '<path d="M' + (x + 14) + ' 150 V194 M' + x + ' 168 H' + (x + 28) + '" stroke="#10233F" stroke-width="1.2" opacity=".45"/>';
    });
    s += '<path d="M228 206 V160 H370 V206" fill="#FFE2A0" stroke="#10233F" stroke-width="2.5"/>';
    s += '<path d="M252 206 V172 H346 V206" fill="#FFCF6E" stroke="#10233F" stroke-width="2"/><path d="M299 172 V206" stroke="#10233F" stroke-width="2"/>';
    s += '<rect x="220" y="152" width="158" height="10" rx="3" fill="#0F6395" stroke="#10233F" stroke-width="2"/>';
    s += '<rect x="214" y="108" width="170" height="30" rx="5" fill="#10233F"/>';
    s += '<text x="299" y="129" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="800" font-size="17" letter-spacing="5" fill="#FFF7EA">FLORE</text>';
    s += '</g>';
    // la scène
    s += '<g>';
    s += '<path d="M520 104 H630 M524 104 V196 M626 104 V196" stroke="#10233F" stroke-width="4" stroke-linecap="round" fill="none"/>';
    s += '<path d="M524 112 L540 104 M540 112 L556 104 M556 112 L572 104 M572 112 L588 104 M588 112 L604 104 M604 112 L620 104" stroke="#10233F" stroke-width="1.5"/>';
    [[548, -14], [575, 0], [602, 14]].forEach(function (l, j) {
      s += '<g class="ob-cal-faisceau" style="transform-origin:' + l[0] + 'px 112px;animation-delay:' + (-j * 1.3) + 's"><path d="M' + (l[0] - 4) + ' 114 L' + (l[0] - 26 + l[1]) + ' 196 L' + (l[0] + 26 + l[1]) + ' 196 L' + (l[0] + 4) + ' 114Z" fill="url(#' + u + 'f)"/></g>';
      s += '<rect x="' + (l[0] - 5) + '" y="108" width="10" height="9" rx="2" fill="#10233F"/>';
    });
    s += '<rect x="512" y="192" width="124" height="14" rx="2" fill="#10233F"/>';
    s += '<g class="ob-cal-artiste" style="transform-origin:575px 192px"><circle cx="575" cy="166" r="5.5" fill="#10233F"/><path d="M567 192 Q567 174 575 173 Q583 174 583 192Z" fill="#10233F"/>' +
      '<path d="M583 178 L590 168" stroke="#10233F" stroke-width="2.4" stroke-linecap="round"/><path d="M590 168 V192" stroke="#10233F" stroke-width="1.2"/></g>';
    s += '</g>';
    // guirlandes
    var couls = ['#F6A9C6', '#FFB65C', '#B9A7F5', '#9FD4F2', '#FFFFFF'];
    [[0, 40, 640, 46, 22], [0, 60, 640, 56, 18]].forEach(function (g, gi) {
      var x0 = g[0], y0 = g[1], x1 = g[2], y1 = g[3], creux = g[4];
      var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + creux * 2;
      s += '<g class="ob-cal-guirlande" style="animation-delay:' + (-gi * 1.7) + 's">';
      s += '<path d="M' + x0 + ' ' + y0 + ' Q' + cx + ' ' + cy + ' ' + x1 + ' ' + y1 + '" fill="none" stroke="#10233F" stroke-width="1.4"/>';
      for (var k = 0; k < 22; k++) {
        var t = (k + 0.5) / 22, uu = 1 - t;
        var px = uu * uu * x0 + 2 * uu * t * cx + t * t * x1, py = uu * uu * y0 + 2 * uu * t * cy + t * t * y1;
        if (gi === 0) {
          s += '<path d="M' + f(px - 9) + ' ' + f(py - 1) + ' L' + f(px + 9) + ' ' + f(py + 1) + ' L' + f(px) + ' ' + f(py + 19) + 'Z" fill="' + couls[(k + gi) % couls.length] + '" stroke="#10233F" stroke-width=".8"/>';
        } else {
          s += '<circle class="ob-cal-ampoule" cx="' + f(px) + '" cy="' + f(py + 4) + '" r="3.6" fill="#FFE58A" style="animation-delay:' + f(-R() * 2) + 's"/>';
        }
      }
      s += '</g>';
    });
    // la foule
    var bleus = ['#10233F', '#1A3B66', '#0F6395', '#24446F'];
    for (i = 0; i < 34; i++) {
      var fx = 4 + i * 19 + R() * 6, fy = 222 + R() * 8, k2 = 0.9 + R() * 0.35, c = bleus[i % 4];
      var bras = R() < 0.3;
      s += '<g class="ob-cal-fan" style="animation-delay:' + f(-R() * 1.2) + 's;animation-duration:' + f(0.9 + R() * 0.5) + 's"><g transform="translate(' + f(fx) + ' ' + f(fy) + ') scale(' + f(k2) + ')" fill="' + c + '">' +
        '<circle cx="0" cy="-14" r="6.5"/><path d="M-11 12 Q-11 -6 0 -6 Q11 -6 11 12Z"/>' +
        (bras ? '<path d="M7 -2 L15 -20" stroke="' + c + '" stroke-width="4" stroke-linecap="round"/>' : '') + '</g></g>';
    }
    s += marguerite(14, 244, 26, 9, 3, -1) + marguerite(40, 244, 18, 7, -3, -2) + marguerite(626, 244, 24, 9, -4, -0.5) + marguerite(604, 244, 16, 6, 2, -1.6);
    s += '<g class="ob-cal-confettis">';
    for (i = 0; i < 26; i++) {
      var dur = 6 + R() * 6;
      s += '<rect x="' + f(R() * 640) + '" y="-8" width="5" height="3" rx="1" fill="' + couls[i % 4] + '" style="--dx:' + f((R() - 0.5) * 70) + 'px;animation-duration:' + f(dur) + 's;animation-delay:' + f(-R() * dur) + 's"/>';
    }
    return s + '</g>';
  }

  function illusNeutre(u) {
    var s = '<defs>' + grad(u + 'c', [[0, '#BFE2F5'], [1, '#F3FAFE']]) + '</defs><rect width="640" height="240" fill="url(#' + u + 'c)"/>';
    var h = colline(190, 8, 0.01, 1, 4, 0.03, 0);
    return s + nuage(120, 70, 0.8, 0) + nuage(420, 50, 0.6, -6) + '<path d="' + h.d + '" fill="#A7D892"/>';
  }

  function illustration(mi, u) {
    var m = mi % 12, a = Math.floor(mi / 12), corps;
    if (a === 2026 && m === 11) corps = illusDecembre(u);
    else if (a === 2027 && m === 0) corps = illusJanvier(u);
    else if (a === 2027 && m === 1) corps = illusFevrier(u);
    else if (a === 2027 && m === 2) corps = illusMars(u);
    else if (a === 2027 && m === 3) corps = illusAvril(u);
    else corps = illusNeutre(u);
    return '<svg class="ob-cal-svg" viewBox="0 0 640 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">' + corps + '</svg>';
  }

  /* ---------- géométrie du pli ---------- */
  function couper(poly, M, n, garderPli) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var A = poly[i], B = poly[(i + 1) % poly.length];
      var sa = (A[0] - M[0]) * n[0] + (A[1] - M[1]) * n[1];
      var sb = (B[0] - M[0]) * n[0] + (B[1] - M[1]) * n[1];
      if (garderPli) { sa = -sa; sb = -sb; }
      var ia = sa <= 0, ib = sb <= 0;
      if (ia) out.push(A);
      if (ia !== ib) { var t = sa / (sa - sb); out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); }
    }
    return out;
  }
  function polygone(pts) {
    if (pts.length < 3) return 'polygon(0 0, 0 0, 0 0)';
    return 'polygon(' + pts.map(function (p) { return f(p[0]) + 'px ' + f(p[1]) + 'px'; }).join(',') + ')';
  }
  function bordDechire(W, y0, R) {
    var pts = [], pas = 7, x = 0;
    pts.push([0, y0 + 2]);
    while (x < W) { x = Math.min(W, x + pas * (0.6 + R() * 0.8)); pts.push([x, y0 + (R() * 5 - 1.5)]); }
    return pts;
  }

  /* ---------- le module ---------- */
  function monter(el, ctx) {
    ctx = ctx || {};
    var demoMode = !!ctx.demo;
    var reduit = mouvementReduit();
    var u = 'obcal' + Math.floor(Math.random() * 1e6) + '-';
    var auj = new Date(); auj = new Date(auj.getFullYear(), auj.getMonth(), auj.getDate());
    var miAuj = auj.getFullYear() * 12 + auj.getMonth();
    var debut = Math.min(PREMIER, miAuj), fin = Math.max(DERNIER, miAuj);
    var mi = Math.max(debut, Math.min(fin, miAuj));
    var lundi = ajouter(auj, -jourSem(auj));
    var actions = [], parJour = {}, retard = [], sansDate = [];
    var timers = [], rafs = [], ecoutes = [], detruit = false, enAnim = false, pli = null;
    var jx = Math.max(0, joursEntre(auj, FESTIVAL));

    function plusTard(fn, ms) { var t = setTimeout(function () { timers.splice(timers.indexOf(t), 1); if (!detruit) fn(); }, ms); timers.push(t); return t; }
    function ecouter(cible, type, fn, opt) { cible.addEventListener(type, fn, opt); ecoutes.push([cible, type, fn, opt]); }
    function image(fn) { var id = requestAnimationFrame(function (t) { rafs.splice(rafs.indexOf(id), 1); if (!detruit) fn(t); }); rafs.push(id); return id; }
    function aller(lien) {
      if (!lien) return;
      if (typeof ctx.aller === 'function') ctx.aller(lien);
      else if (/^#\//.test(lien)) location.hash = lien.slice(1);
      else window.open(lien, '_blank', 'noopener');
    }

    var racine = document.createElement('div');
    racine.className = 'ob-cal' + (reduit ? ' ob-cal-calme' : '');
    racine.setAttribute('lang', 'fr');
    racine.innerHTML =
      '<div class="ob-cal-barre">' +
        '<div class="ob-cal-onglets" role="tablist" aria-label="Affichage du calendrier">' +
          '<button type="button" role="tab" class="ob-cal-onglet" data-vue="mois" aria-selected="true">Mois</button>' +
          '<button type="button" role="tab" class="ob-cal-onglet" data-vue="semaine" aria-selected="false">Semaine</button>' +
        '</div>' +
        '<ul class="ob-cal-legende" aria-label="Couleurs des post-it">' +
          Object.keys(SOURCES).map(function (k) { return '<li><i style="--c:' + SOURCES[k].coul + '"></i>' + SOURCES[k].nom + '</li>'; }).join('') +
          '<li><i style="--c:#FF7B72"></i>En retard</li>' +
        '</ul>' +
      '</div>' +
      '<div class="ob-cal-etat" hidden></div>' +
      '<section class="ob-cal-vmois">' +
        '<div class="ob-cal-mur">' +
          '<div class="ob-cal-bloc">' +
            '<div class="ob-cal-attache" aria-hidden="true"><i></i></div>' +
            '<div class="ob-cal-notes-coin"></div>' +
            '<div class="ob-cal-reliure">' +
              '<span class="ob-cal-marque">FLORE<small>2027</small></span>' +
              '<div class="ob-cal-jx" aria-label="J-' + jx + ' avant le festival"><span class="ob-cal-jxt">J-<span class="ob-cal-roue"></span></span><small>avant le festival</small></div>' +
            '</div>' +
            '<div class="ob-cal-talon" aria-hidden="true"></div>' +
            '<div class="ob-cal-pile"></div>' +
            '<div class="ob-cal-tranche" aria-hidden="true"><i></i><i></i><i></i></div>' +
          '</div>' +
          '<div class="ob-cal-chutes" aria-hidden="true"></div>' +
        '</div>' +
        '<div class="ob-cal-nav">' +
          '<button type="button" class="ob-cal-btn ob-cal-prec"></button>' +
          '<span class="ob-cal-astuce">Tirez le coin de la page vers le haut pour l’arracher</span>' +
          '<button type="button" class="ob-cal-btn ob-cal-suiv"></button>' +
        '</div>' +
      '</section>' +
      '<section class="ob-cal-vsem" hidden></section>' +
      '<p class="ob-cal-apple"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="2.5" width="13" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M1.5 6.5h13M5 1v3M11 1v3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>Le calendrier Apple Flore arrive bientôt ici.</p>';
    el.appendChild(racine);

    var $ = function (s) { return racine.querySelector(s); };
    var pile = $('.ob-cal-pile'), vmois = $('.ob-cal-vmois'), vsem = $('.ob-cal-vsem'), etat = $('.ob-cal-etat');
    var btnPrec = $('.ob-cal-prec'), btnSuiv = $('.ob-cal-suiv'), chutes = $('.ob-cal-chutes'), coinNotes = $('.ob-cal-notes-coin');

    /* compte à rebours qui roule */
    (function () {
      var roue = $('.ob-cal-roue'), ch = String(jx).split('');
      roue.innerHTML = ch.map(function () { return '<span class="ob-cal-chiffre"><span>' + '0123456789'.split('').join('</span><span>') + '</span></span>'; }).join('');
      var bandes = roue.querySelectorAll('.ob-cal-chiffre');
      image(function () {
        image(function () {
          ch.forEach(function (c, i) {
            var b = bandes[i];
            b.style.setProperty('--n', c);
            b.style.transitionDelay = (0.15 + i * 0.18) + 's';
            b.classList.add('ob-cal-roule');
          });
        });
      });
    })();

    /* ---------- pages du mois ---------- */
    function caseHtml(d, horsMois) {
      var k = cle(d), cls = 'ob-cal-case', wd = jourSem(d), inner = '';
      if (horsMois) cls += ' ob-cal-hors';
      if (wd >= 5) cls += ' ob-cal-we';
      var estAuj = !horsMois && k === cle(auj), estFlore = !horsMois && k === cle(FESTIVAL);
      if (estAuj) cls += ' ob-cal-auj';
      if (estFlore) cls += ' ob-cal-flore';
      if (!horsMois && d < auj) cls += ' ob-cal-passe';
      inner += '<span class="ob-cal-num">' + d.getDate() + '</span>';
      if (!horsMois && FERIES[k]) inner += '<span class="ob-cal-ferie">' + esc(FERIES[k]) + '</span>';
      if (estFlore) inner += '<span class="ob-cal-dore">FLORE</span><span class="ob-cal-eclat" aria-hidden="true"></span>';
      if (estAuj) inner += '<svg class="ob-cal-feutre" viewBox="0 0 100 64" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M74 7 C46 -1 9 6 6 30 C3 54 38 61 63 57 C88 53 99 38 94 21 C90 9 72 3 47 6"/></svg>';
      var liste = !horsMois && parJour[k];
      if (liste && liste.length) {
        var R = rnd(hash(k)), rot = f((R() - 0.5) * 9), a0 = liste[0], c = srcDe(a0).coul;
        var enRetard = d < auj;
        var pcls = 'ob-cal-postit' + (liste.length > 1 ? ' ob-cal-pile' + Math.min(3, liste.length) : '') + (enRetard ? ' ob-cal-pretard' : '');
        var c2 = liste[1] ? srcDe(liste[1]).coul : c, c3 = liste[2] ? srcDe(liste[2]).coul : c2;
        inner += '<button type="button" class="' + pcls + '" data-cle="' + k + '" style="--c:' + (enRetard ? '#FF8A80' : c) + ';--c2:' + c2 + ';--c3:' + c3 + ';--r:' + rot + 'deg" aria-label="' +
          esc(liste.length + (liste.length > 1 ? ' actions le ' : ' action le ') + dateLongue(d) + ' : ' + liste.map(function (a) { return a.titre; }).join(', ')) + '">' +
          '<span class="ob-cal-punaise" aria-hidden="true"></span><span class="ob-cal-ptxt">' + esc(a0.titre) + '</span>' +
          (liste.length > 1 ? '<b class="ob-cal-nb">' + liste.length + '</b>' : '') + '</button>';
      }
      return '<div class="' + cls + '" data-cle="' + k + '">' + inner + '</div>';
    }

    function nbMois(m) {
      var n = 0, a = Math.floor(m / 12), mm = m % 12;
      actions.forEach(function (x) { var d = lireDate(x.echeance); if (d && d.getFullYear() === a && d.getMonth() === mm && d >= auj) n++; });
      return n;
    }

    function feuille(m) {
      var a = Math.floor(m / 12), mm = m % 12;
      var premier = new Date(a, mm, 1), nbJ = new Date(a, mm + 1, 0).getDate();
      var dec = jourSem(premier), semaines = Math.ceil((dec + nbJ) / 7);
      var cases = '';
      for (var i = 0; i < semaines * 7; i++) {
        var d = new Date(a, mm, 1 - dec + i);
        cases += caseHtml(d, d.getMonth() !== mm);
      }
      var n = nbMois(m), theme = THEMES[mm] && (a === 2027 || (a === 2026 && mm === 11)) ? THEMES[mm] : '';
      var aFlore = a === 2027 && mm === 3;
      var div = document.createElement('div');
      div.className = 'ob-cal-feuille';
      div.dataset.mi = m;
      div.innerHTML =
        '<article class="ob-cal-page" aria-label="' + maj1(MOIS[mm]) + ' ' + a + '">' +
          '<div class="ob-cal-perfo" aria-hidden="true"></div>' +
          '<div class="ob-cal-illus">' + illustration(m, u + m + '-') + '</div>' +
          '<header class="ob-cal-mtete">' +
            '<h3 class="ob-cal-mnom">' + maj1(MOIS[mm]) + ' <span>' + a + '</span></h3>' +
            '<p class="ob-cal-msous">' + (theme ? esc(theme) + ', ' : '') + (n ? '<b>' + n + '</b> action' + (n > 1 ? 's' : '') + ' à venir' : 'rien de prévu pour l’instant') + '</p>' +
            (aFlore ? '<span class="ob-cal-tampon">Le mois<br>du festival</span>' : '') +
          '</header>' +
          '<div class="ob-cal-jsem" aria-hidden="true">' + ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(function (j) { return '<span>' + j + '</span>'; }).join('') + '</div>' +
          '<div class="ob-cal-grille">' + cases + '</div>' +
        '</article>' +
        (m < fin ? '<button type="button" class="ob-cal-coin" aria-label="Arracher la page et passer à ' + MOIS[(mm + 1) % 12] + '"><i></i></button>' : '') +
        '<div class="ob-cal-rabat" aria-hidden="true"><div class="ob-cal-rabat-in"></div></div>';
      return div;
    }

    function courante() { return pile.querySelector('.ob-cal-feuille.ob-cal-dessus'); }

    function construirePile() {
      pile.innerHTML = '';
      if (mi + 1 <= fin) { var dessous = feuille(mi + 1); dessous.classList.add('ob-cal-dessous'); pile.appendChild(dessous); }
      var dessus = feuille(mi); dessus.classList.add('ob-cal-dessus'); pile.appendChild(dessus);
      majNav();
      repos(dessus);
    }

    function majNav() {
      var mm = mi % 12;
      btnPrec.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' + maj1(MOIS[(mm + 11) % 12]);
      btnSuiv.innerHTML = maj1(MOIS[(mm + 1) % 12]) + '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      btnPrec.disabled = mi <= debut;
      btnSuiv.disabled = mi >= fin;
      racine.classList.toggle('ob-cal-fin', mi >= fin);
    }

    /* ---------- le pli et l'arrachage ---------- */
    var HAUT = 9;   // ligne de perforation (px depuis le haut de la page)

    function geo(fe) {
      var page = fe.querySelector('.ob-cal-page');
      var g = fe._g;
      if (!g || g.W !== page.offsetWidth || g.H !== page.offsetHeight) {
        g = fe._g = { fe: fe, page: page, rabat: fe.querySelector('.ob-cal-rabat'), interieur: fe.querySelector('.ob-cal-rabat-in'),
          W: page.offsetWidth, H: page.offsetHeight, forme: null, px: null, py: null };
      }
      return g;
    }
    function pointRepos(g) { var k = Math.max(16, Math.min(28, g.W * 0.036)); return [g.W - k, g.H - k * 1.15]; }
    function aUnCoin(fe) { return !!fe.querySelector('.ob-cal-coin') && fe.classList.contains('ob-cal-dessus'); }

    function plier(g, px, py) {
      var W = g.W, H = g.H, C = [W, H], T = [W, HAUT];
      var dx = px - T[0], dy = py - T[1], dist = Math.hypot(dx, dy), max = (H - HAUT) * 0.998;
      if (dist > max) { px = T[0] + dx / dist * max; py = T[1] + dy / dist * max; }
      var vx = C[0] - px, vy = C[1] - py, L = Math.hypot(vx, vy);
      g.px = px; g.py = py;
      if (L < 1) { deplier(g); return; }
      var n = [vx / L, vy / L], M = [(C[0] + px) / 2, (C[1] + py) / 2];
      var forme = g.forme || [[0, 0], [W, 0], [W, H], [0, H]];
      var reste = couper(forme, M, n, false), plie = couper(forme, M, n, true);
      g.page.style.clipPath = polygone(reste);
      g.interieur.style.clipPath = polygone(plie);
      var md = M[0] * n[0] + M[1] * n[1];
      var a = 1 - 2 * n[0] * n[0], b = -2 * n[0] * n[1], d = 1 - 2 * n[1] * n[1];
      g.rabat.style.transform = 'matrix(' + a + ',' + b + ',' + b + ',' + d + ',' + f(2 * md * n[0]) + ',' + f(2 * md * n[1]) + ')';
      var ang = Math.atan2(n[0], -n[1]);
      var Lg = Math.abs(W * Math.sin(ang)) + Math.abs(H * Math.cos(ang));
      var S = [W / 2 - n[0] * Lg / 2, H / 2 - n[1] * Lg / 2];
      var p0 = Math.max(0, Math.min(100, ((M[0] - S[0]) * n[0] + (M[1] - S[1]) * n[1]) / Lg * 100));
      g.interieur.style.background = 'linear-gradient(' + f(ang * 180 / Math.PI) + 'deg, #DCCEB2 ' + f(p0) + '%, #FCF8EE ' + f(p0 + 0.8) + '%, #F3EBDA ' + f(p0 + 10) + '%, #E6D9BF 100%)';
      g.rabat.style.visibility = 'visible';
      // ombre portée sous le rabat, plus forte quand la page se soulève
      var leve = Math.min(1, L / H);
      g.rabat.style.setProperty('--ob-ombre', f(3 + leve * 16) + 'px');
      g.fe.classList.toggle('ob-cal-plie', L > 40);
    }
    function deplier(g) {
      g.px = g.py = null;
      g.page.style.clipPath = g.forme ? polygone(g.forme) : '';
      g.rabat.style.visibility = 'hidden';
      g.rabat.style.transform = '';
      g.fe.classList.remove('ob-cal-plie');
    }
    function repos(fe) {
      if (!fe) return;
      var g = geo(fe);
      if (g.W < 40 || g.H < 40) return;
      if (aUnCoin(fe)) { var p = pointRepos(g); plier(g, p[0], p[1]); } else deplier(g);
    }
    function annulerAnim(fe) { if (fe) fe._jeton = null; }
    function animerPli(g, vers, ms, ease, fini) {
      var de = g.px == null ? [g.W, g.H] : [g.px, g.py], t0 = null, jeton = {};
      g.fe._jeton = jeton;
      function pas(t) {
        if (g.fe._jeton !== jeton) return;
        if (t0 === null) t0 = t;
        var k = Math.min(1, (t - t0) / ms), e = ease(k);
        plier(g, de[0] + (vers[0] - de[0]) * e, de[1] + (vers[1] - de[1]) * e);
        if (k < 1) image(pas); else { g.fe._jeton = null; if (fini) fini(); }
      }
      image(pas);
    }
    var sortie = function (k) { return 1 - Math.pow(1 - k, 3); };
    var ressort = function (k) { var c = 1.5; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
    var enDouceur = function (k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };

    function rabattre(g, fini) {
      if (!aUnCoin(g.fe)) { animerPli(g, [g.W, g.H], 300, ressort, function () { deplier(g); if (fini) fini(); }); return; }
      animerPli(g, pointRepos(g), 380, ressort, fini);
    }

    function arracher(g) {
      enAnim = true;
      fermerNote(true);
      var R = rnd(Date.now() % 9973);
      g.forme = bordDechire(g.W, HAUT, R).concat([[g.W, g.H], [0, g.H]]);
      plier(g, g.px == null ? g.W : g.px, g.py == null ? g.H : g.py);
      racine.classList.add('ob-cal-arrachee');
      var dessous = pile.querySelector('.ob-cal-dessous');
      if (!reduit) {
        var rect = g.fe.getBoundingClientRect(), mr = chutes.getBoundingClientRect(), k = rect.width / g.W;
        for (var i = 0; i < 11; i++) {
          var b = document.createElement('i');
          b.style.left = f(rect.left - mr.left + (0.04 + R() * 0.92) * rect.width) + 'px';
          b.style.top = f(rect.top - mr.top + HAUT * k) + 'px';
          b.style.setProperty('--dx', f((R() - 0.5) * 140) + 'px');
          b.style.setProperty('--rot', f((R() - 0.5) * 900) + 'deg');
          b.style.animationDelay = f(R() * 0.15) + 's';
          chutes.appendChild(b);
          (function (bb) { plusTard(function () { bb.remove(); }, 1700); })(b);
        }
      }
      function terminer() {
        g.fe.remove();
        mi += 1;
        if (dessous) { dessous.classList.remove('ob-cal-dessous'); dessous.classList.add('ob-cal-dessus'); }
        if (mi + 1 <= fin) { var nv = feuille(mi + 1); nv.classList.add('ob-cal-dessous'); pile.insertBefore(nv, pile.firstChild); }
        majNav();
        repos(courante());
        enAnim = false;
        annoncer(maj1(MOIS[mi % 12]) + ' ' + Math.floor(mi / 12));
        relancerIndice();
      }
      if (reduit || !g.fe.animate) { terminer(); return; }
      g.fe.classList.add('ob-cal-tombe');
      var anim = g.fe.animate([
        { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
        { transform: 'translate(4px,-12px) rotate(-1.5deg)', opacity: 1, offset: 0.12 },
        { transform: 'translate(-24px,22%) rotate(8deg)', opacity: 1, offset: 0.5 },
        { transform: 'translate(-60px,130%) rotate(24deg)', opacity: 0 }
      ], { duration: 1200, easing: 'cubic-bezier(.5,0,.75,.35)', fill: 'forwards' });
      anim.onfinish = terminer;
    }

    function arracherAuto() {
      var fe = courante();
      if (!fe || enAnim || mi >= fin) return;
      arreterIndice();
      var g = geo(fe);
      enAnim = true;
      if (reduit) { arracher(g); return; }
      animerPli(g, [g.W * 0.72, g.H * 0.5], 480, enDouceur, function () { arracher(g); });
    }

    function revenir() {
      if (enAnim || mi <= debut) return;
      fermerNote(true);
      arreterIndice();
      enAnim = true;
      var ancien = pile.querySelector('.ob-cal-dessous');
      if (ancien) ancien.remove();
      var cur = courante();
      if (cur) { annulerAnim(cur); cur.classList.remove('ob-cal-dessus'); cur.classList.add('ob-cal-dessous'); deplier(geo(cur)); }
      mi -= 1;
      var nv = feuille(mi); nv.classList.add('ob-cal-dessus');
      pile.appendChild(nv);
      majNav();
      repos(nv);
      annoncer(maj1(MOIS[mi % 12]) + ' ' + Math.floor(mi / 12));
      if (reduit || !nv.animate) { enAnim = false; relancerIndice(); return; }
      var a = nv.animate([
        { transform: 'translate(0,-46px) rotate(-2.5deg)', opacity: 0 },
        { transform: 'translate(0,4px) rotate(0.4deg)', opacity: 1, offset: 0.7 },
        { transform: 'none', opacity: 1 }
      ], { duration: 520, easing: 'cubic-bezier(.2,.7,.3,1)' });
      a.onfinish = function () { enAnim = false; relancerIndice(); };
    }

    // prise du coin à la main
    ecouter(pile, 'pointerdown', function (e) {
      var coin = e.target.closest && e.target.closest('.ob-cal-coin');
      if (!coin || enAnim || e.button > 0) return;
      var fe = coin.closest('.ob-cal-feuille');
      if (!fe || !fe.classList.contains('ob-cal-dessus')) return;
      e.preventDefault();
      arreterIndice();
      annulerAnim(fe);
      fe._survol = false;
      var g = geo(fe), r = fe.getBoundingClientRect(), k = r.width / g.W || 1;
      var cx = g.px == null ? g.W : g.px, cy = g.py == null ? g.H : g.py;
      pli = { g: g, r: r, k: k, id: e.pointerId, x0: e.clientX, y0: e.clientY, bouge: false,
        ox: cx - (e.clientX - r.left) / k, oy: cy - (e.clientY - r.top) / k };
      try { coin.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
      racine.classList.add('ob-cal-tire');
    });
    ecouter(pile, 'pointermove', function (e) {
      if (!pli || e.pointerId !== pli.id) return;
      if (!pli.bouge && Math.hypot(e.clientX - pli.x0, e.clientY - pli.y0) < 4) return;
      pli.bouge = true;
      plier(pli.g, (e.clientX - pli.r.left) / pli.k + pli.ox, (e.clientY - pli.r.top) / pli.k + pli.oy);
    });
    function lacher(e) {
      if (!pli || (e && e.pointerId !== pli.id)) return;
      var p = pli; pli = null;
      racine.classList.remove('ob-cal-tire');
      if (!p.bouge) { if (e && e.type === 'pointerup') arracherAuto(); return; }
      var leve = (p.g.H - p.g.py) / p.g.H;
      if (leve > 0.3 && mi < fin) { enAnim = true; animerPli(p.g, [p.g.px - p.g.W * 0.06, p.g.py - p.g.H * 0.1], 130, sortie, function () { arracher(p.g); }); }
      else rabattre(p.g, function () { relancerIndice(); });
    }
    ecouter(pile, 'pointerup', lacher);
    ecouter(pile, 'pointercancel', lacher);
    ecouter(pile, 'lostpointercapture', function (e) { if (pli && e.pointerId === pli.id) lacher(e); });
    ecouter(pile, 'keydown', function (e) {
      if (e.target.closest && e.target.closest('.ob-cal-coin') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); arracherAuto(); }
    });
    // survol du coin : la page se soulève un peu
    ecouter(pile, 'pointerover', function (e) {
      if (pli || enAnim || reduit || e.pointerType === 'touch' || !(e.target.closest && e.target.closest('.ob-cal-coin'))) return;
      var fe = courante(); if (!fe || fe._survol) return;
      arreterIndice();
      var g = geo(fe); fe._survol = true;
      animerPli(g, [g.W - g.W * 0.06, g.H - g.H * 0.09], 260, sortie);
    });
    ecouter(pile, 'pointerout', function (e) {
      if (pli || enAnim || !(e.target.closest && e.target.closest('.ob-cal-coin'))) return;
      if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.ob-cal-coin')) return;
      var fe = courante(); if (!fe || !fe._survol) return;
      fe._survol = false;
      rabattre(geo(fe), function () { relancerIndice(); });
    });

    // petit indice : le coin se soulève tout seul de temps en temps
    var tIndice = null;
    function arreterIndice() { if (tIndice) { clearTimeout(tIndice); timers.splice(timers.indexOf(tIndice), 1); tIndice = null; } }
    function relancerIndice(delai) {
      arreterIndice();
      if (reduit || mi >= fin) return;
      tIndice = plusTard(function () {
        tIndice = null;
        var fe = courante();
        if (!fe || enAnim || pli || fe._survol || fe._jeton || racine.classList.contains('ob-cal-vue-semaine') || document.hidden) { relancerIndice(4000); return; }
        var g = geo(fe);
        animerPli(g, [g.W - g.W * 0.07, g.H - g.H * 0.1], 620, enDouceur, function () {
          plusTard(function () { if (!pli && !enAnim && !fe._survol) rabattre(g, function () { relancerIndice(); }); }, 320);
        });
      }, delai || 9000);
    }

    // la taille change (fenêtre, menu replié) : le coin se replace
    var ro = window.ResizeObserver ? new ResizeObserver(function () {
      if (pli || enAnim) return;
      var fe = courante(); if (!fe || fe._jeton) return;
      var avant = fe._g; var g = geo(fe);
      if (!avant || avant !== g) repos(fe);
    }) : null;
    if (ro) ro.observe(pile);

    ecouter(btnSuiv, 'click', arracherAuto);
    ecouter(btnPrec, 'click', revenir);

    /* ---------- la note agrandie ---------- */
    var voile = null, noteSource = null;
    function ouvrirNote(liste, titre, depuis, couleur) {
      fermerNote(true);
      noteSource = depuis || null;
      voile = document.createElement('div');
      voile.className = 'ob-cal-voile';
      var c = couleur || (liste[0] ? srcDe(liste[0]).coul : '#FFE08A');
      voile.innerHTML =
        '<div class="ob-cal-grande" role="dialog" aria-modal="true" aria-label="' + esc(titre) + '" style="--c:' + c + '">' +
          '<span class="ob-cal-punaise ob-cal-punaise-g" aria-hidden="true"></span>' +
          '<button type="button" class="ob-cal-fermer" aria-label="Fermer"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>' +
          '<p class="ob-cal-gdate">' + esc(titre) + '</p>' +
          '<ul class="ob-cal-gliste">' + liste.map(function (a, i) {
            var d = lireDate(a.echeance), s = srcDe(a);
            return '<li style="--s:' + s.coul + '">' +
              '<span class="ob-cal-gsrc">' + esc(s.nom) + (d && d < auj ? ', prévu le ' + d.getDate() + ' ' + MOIS[d.getMonth()] : '') + '</span>' +
              '<p class="ob-cal-gtitre">' + esc(a.titre) + '</p>' +
              (a.lien ? '<button type="button" class="ob-cal-ouvrir" data-i="' + i + '">Ouvrir<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11l6-6M6 5h5v5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : '') +
              '</li>';
          }).join('') + '</ul>' +
        '</div>';
      document.body.appendChild(voile);
      var note = voile.querySelector('.ob-cal-grande');
      voile.addEventListener('click', function (e) {
        if (e.target === voile || (e.target.closest && e.target.closest('.ob-cal-fermer'))) { fermerNote(); return; }
        var b = e.target.closest && e.target.closest('.ob-cal-ouvrir');
        if (b) { var a = liste[+b.dataset.i]; fermerNote(true); aller(a.lien); }
      });
      image(function () { voile && voile.classList.add('ob-cal-voile-on'); });
      if (depuis && note.animate && !reduit) {
        var a = depuis.getBoundingClientRect(), b = note.getBoundingClientRect();
        if (a.width && b.width) {
          var sx = a.width / b.width, sy = a.height / b.height;
          note.animate([
            { transform: 'translate(' + f(a.left - b.left) + 'px,' + f(a.top - b.top) + 'px) scale(' + f(sx * 100) / 100 + ',' + f(sy * 100) / 100 + ') rotate(' + (depuis.style.getPropertyValue('--r') || '0deg') + ')', opacity: 0.6 },
            { transform: 'none', opacity: 1 }
          ], { duration: 420, easing: 'cubic-bezier(.2,.9,.25,1.12)' });
        }
      }
      var btn = note.querySelector('.ob-cal-ouvrir') || note.querySelector('.ob-cal-fermer');
      try { btn.focus({ preventScroll: true }); } catch (x) { /* rien */ }
    }
    function fermerNote(vite) {
      if (!voile) return;
      var v = voile, src = noteSource; voile = null; noteSource = null;
      var note = v.querySelector('.ob-cal-grande');
      if (vite || reduit || !note.animate) { v.remove(); return; }
      v.classList.remove('ob-cal-voile-on');
      var fin2 = { transform: 'scale(.6) rotate(-4deg)', opacity: 0 };
      if (src && document.body.contains(src)) {
        var a = src.getBoundingClientRect(), b = note.getBoundingClientRect();
        if (a.width) fin2 = { transform: 'translate(' + f(a.left - b.left) + 'px,' + f(a.top - b.top) + 'px) scale(' + f(a.width / b.width * 100) / 100 + ',' + f(a.height / b.height * 100) / 100 + ')', opacity: 0.4 };
      }
      var an = note.animate([{ transform: 'none', opacity: 1 }, fin2], { duration: 260, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' });
      an.onfinish = function () { v.remove(); if (src && document.body.contains(src)) { try { src.focus({ preventScroll: true }); } catch (x) { /* rien */ } } };
    }
    ecouter(document, 'keydown', function (e) { if (e.key === 'Escape' && voile) fermerNote(); });

    ecouter(racine, 'click', function (e) {
      var p = e.target.closest && e.target.closest('.ob-cal-postit');
      if (p) { var d = lireDate(p.dataset.cle); ouvrirNote(parJour[p.dataset.cle] || [], dateLongue(d), p); return; }
      var r = e.target.closest && e.target.closest('.ob-cal-retard');
      if (r) { ouvrirNote(retard, retard.length + (retard.length > 1 ? ' actions en retard' : ' action en retard'), r, '#FF8A80'); return; }
      var sd = e.target.closest && e.target.closest('.ob-cal-sansdate');
      if (sd) { ouvrirNote(sansDate, 'Sans date', sd, '#E9DCC3'); return; }
      var li = e.target.closest && e.target.closest('.ob-cal-ligne');
      if (li) { var a = actions.filter(function (x) { return String(x.id) === li.dataset.id; })[0]; if (a) ouvrirNote([a], dateLongue(lireDate(a.echeance)), li); return; }
      var o = e.target.closest && e.target.closest('.ob-cal-onglet');
      if (o) { changerVue(o.dataset.vue); return; }
      var sn = e.target.closest && e.target.closest('[data-sem]');
      if (sn) { lundi = ajouter(lundi, +sn.dataset.sem * 7); dessinerSemaine(+sn.dataset.sem); }
    });

    /* ---------- post-it du coin : en retard, sans date ---------- */
    function dessinerCoin() {
      var h = '';
      if (retard.length) {
        h += '<button type="button" class="ob-cal-retard" aria-label="' + retard.length + ' actions en retard">' +
          '<span class="ob-cal-punaise" aria-hidden="true"></span>' +
          '<span class="ob-cal-rtitre">En retard</span>' +
          '<span class="ob-cal-rnb"><b>' + retard.length + '</b> action' + (retard.length > 1 ? 's' : '') + '</span>' +
          '<span class="ob-cal-rliste">' + retard.slice(0, 2).map(function (a) { return '<span>' + esc(a.titre) + '</span>'; }).join('') + '</span>' +
          '</button>';
      }
      if (sansDate.length) {
        h += '<button type="button" class="ob-cal-sansdate"><b>' + sansDate.length + '</b> sans date</button>';
      }
      coinNotes.innerHTML = h;
    }

    /* ---------- la semaine (agenda à spirale) ---------- */
    function dessinerSemaine(sens) {
      var dim = ajouter(lundi, 6);
      var memeMois = lundi.getMonth() === dim.getMonth();
      var titre = 'du ' + lundi.getDate() + (memeMois ? '' : ' ' + MOIS[lundi.getMonth()]) + ' au ' + dim.getDate() + ' ' + MOIS[dim.getMonth()];
      var total = 0, enRet = 0;
      function jour(i) {
        var d = ajouter(lundi, i), k = cle(d), liste = parJour[k] || [];
        total += liste.length; if (d < auj) enRet += liste.length;
        var cls = 'ob-cal-jour' + (k === cle(auj) ? ' ob-cal-jauj' : '') + (k === cle(FESTIVAL) ? ' ob-cal-jflore' : '') + (i >= 5 ? ' ob-cal-jwe' : '');
        var lignes = liste.map(function (a) {
          return '<li><button type="button" class="ob-cal-ligne" data-id="' + esc(a.id) + '" style="--c:' + srcDe(a).coul + '"><i aria-hidden="true"></i>' + esc(a.titre) +
            (d < auj ? '<em class="ob-cal-lret">en retard</em>' : '') + '</button></li>';
        }).join('');
        var vides = Math.max(0, (i < 4 ? 3 : 2) - liste.length);
        for (var v = 0; v < vides; v++) lignes += '<li class="ob-cal-vide" aria-hidden="true"></li>';
        return '<div class="' + cls + '"><h4><span class="ob-cal-jn">' + d.getDate() + '</span><span class="ob-cal-jnom">' + maj1(JOURS[i]) + '</span>' +
          (FERIES[k] ? '<span class="ob-cal-jfer">' + esc(FERIES[k]) + '</span>' : '') +
          (k === cle(auj) ? '<span class="ob-cal-jtag">Aujourd’hui</span>' : '') +
          (k === cle(FESTIVAL) ? '<span class="ob-cal-jtag ob-cal-jtag-or">FLORE</span>' : '') + '</h4>' +
          '<ul>' + lignes + '</ul></div>';
      }
      var gauche = '', droite = '';
      for (var i = 0; i < 4; i++) gauche += jour(i);
      for (i = 4; i < 7; i++) droite += jour(i);
      var base = (lundi <= auj && auj <= dim) ? auj : lundi;
      var j = Math.max(0, joursEntre(base, FESTIVAL));
      droite += '<div class="ob-cal-jour ob-cal-notes"><h4><span class="ob-cal-jnom">Notes</span></h4><ul>' +
        '<li><b>' + total + '</b> action' + (total > 1 ? 's' : '') + ' cette semaine</li>' +
        (enRet ? '<li class="ob-cal-nret"><b>' + enRet + '</b> en retard</li>' : '<li>Rien en retard cette semaine</li>') +
        '<li>Encore <b>' + j + '</b> jour' + (j > 1 ? 's' : '') + ' avant FLORE</li></ul></div>';
      var anneaux = ''; for (i = 0; i < 16; i++) anneaux += '<i></i>';
      vsem.innerHTML =
        '<div class="ob-cal-snav">' +
          '<button type="button" class="ob-cal-btn" data-sem="-1" aria-label="Semaine précédente"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
          '<div class="ob-cal-stitre"><b>Semaine ' + semaineIso(lundi) + '</b><span>' + titre + '</span></div>' +
          '<button type="button" class="ob-cal-btn" data-sem="1" aria-label="Semaine suivante"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
        '</div>' +
        '<div class="ob-cal-cahier' + (sens ? (sens > 0 ? ' ob-cal-tourne-g' : ' ob-cal-tourne-d') : '') + '">' +
          '<div class="ob-cal-fcahier ob-cal-fg">' + gauche + '</div>' +
          '<div class="ob-cal-spirale" aria-hidden="true">' + anneaux + '</div>' +
          '<div class="ob-cal-fcahier ob-cal-fd">' + droite + '</div>' +
        '</div>';
    }

    function changerVue(v) {
      racine.classList.toggle('ob-cal-vue-semaine', v === 'semaine');
      racine.querySelectorAll('.ob-cal-onglet').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.vue === v ? 'true' : 'false'); });
      vmois.hidden = v === 'semaine';
      vsem.hidden = v !== 'semaine';
      if (v === 'semaine') { fermerNote(true); dessinerSemaine(0); }
    }

    var vivant = document.createElement('p');
    vivant.className = 'ob-cal-sr'; vivant.setAttribute('aria-live', 'polite');
    racine.appendChild(vivant);
    function annoncer(t) { vivant.textContent = t; }

    /* ---------- données ---------- */
    function ranger(liste) {
      actions = (liste || []).filter(function (a) { return a && a.titre; });
      parJour = {}; retard = []; sansDate = [];
      actions.forEach(function (a) {
        var d = lireDate(a.echeance);
        if (!d) { sansDate.push(a); return; }
        var k = cle(d);
        (parJour[k] = parJour[k] || []).push(a);
        if (d < auj) retard.push(a);
      });
      retard.sort(function (a, b) { return a.echeance < b.echeance ? -1 : 1; });
    }

    function afficher() {
      dessinerCoin();
      construirePile();
      if (racine.classList.contains('ob-cal-vue-semaine')) dessinerSemaine(0);
      relancerIndice(reduit ? 0 : 2600);
    }

    if (demoMode) { ranger(demo(auj)); afficher(); }
    else {
      ranger([]); afficher();
      racine.classList.add('ob-cal-charge');
      charger(ctx).then(function (l) {
        if (detruit) return;
        racine.classList.remove('ob-cal-charge');
        ranger(l); afficher();
      }).catch(function () {
        if (detruit) return;
        racine.classList.remove('ob-cal-charge');
        etat.hidden = false;
        etat.textContent = 'Les actions ne se chargent pas pour l’instant. Le calendrier reste consultable.';
      });
    }

    return {
      detruire: function () {
        detruit = true;
        timers.forEach(clearTimeout); timers = [];
        if (ro) ro.disconnect();
        rafs.forEach(cancelAnimationFrame); rafs = [];
        ecoutes.forEach(function (x) { x[0].removeEventListener(x[1], x[2], x[3]); }); ecoutes = [];
        if (voile) { voile.remove(); voile = null; }
        racine.querySelectorAll('.ob-cal-feuille').forEach(function (fe) { if (fe.getAnimations) fe.getAnimations().forEach(function (a) { a.cancel(); }); });
        racine.remove();
      }
    };
  }

  window.FLORE_OBJETS.calendrier = { titre: 'Le calendrier', monter: monter };
})();
