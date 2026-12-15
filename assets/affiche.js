// FLORE QG · Affiche officielle (admin complet) : l'affiche FLORE 2027 composée par le code à partir des éléments de marque
// (assets/affiche/) : fond bleu granuleux, mots manuscrits vectoriels de l'affiche de Morgan, marguerites détourées,
// partenaires lus en base (annonce_publique = vrai). Une seule fonction de composition, une mise en page par gabarit
// (portrait, carré, story, paysage). Référence : affiche « eco de l'ain » (10 × 14 cm, unité = le point de cette affiche).
// Règles : un seul facteur d'échelle pour tous les mots, jamais étirés ; blanc et lime d'origine ; aucun montant ni niveau
// écrit sur l'affiche ; Schär (Fondateur) seul dans son drapeau en haut à droite ; les autres partenaires dans la bande
// « Nos partenaires » de l'affiche exposant (flore-exposants/assets/app.js, dessinerAffiche), Radio Scoop toujours à droite.
// Lecture seule : rien n'est écrit en base, aucun envoi. Démo locale (127.0.0.1 ou localhost, ?demo-affiche) : partenaires fictifs.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, type) { if (UI && UI.toast) UI.toast(m, { type: type }); else if (window.QG) QG.toast(m); }

  var DOS = 'assets/affiche/', VER = '?v=20261215af1';
  var CDN_LOGOS = 'https://enjoylife.b-cdn.net/Flore/web/logo-';
  var JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';

  // Mots manuscrits : largeur et hauteur en points de l'affiche 10 × 14 cm (_tailles-couleurs.json)
  var MOTS = {
    'premier-festival': [93.7, 20.02], 'sans-gluten-sans-lactose': [176.63, 19.78], 'flore': [233.97, 102.6],
    'concerts': [57.48, 23.37], 'street-foods': [75.3, 21.14], 'boutiques': [64.27, 21.47], 'conferences': [68.37, 20.46], 'safe-zone': [59.47, 19.31],
    'samedi': [38.76, 14.45], '17': [37.56, 24.35], 'avril': [37.54, 14.59], '2027': [37.06, 18.09], '11h-22h': [37.92, 8.89],
    'ainterexpo': [79.84, 25.24], 'bourg-en-bresse': [106.99, 20.96], 'flore-festival-fr': [77.74, 17.73]
  };
  // Marguerites (marguerites.webp, 2829 × 4000) : proportions et repères utiles à la mise en page
  var FL = { r: 2829 / 4000, hautD: 0.83, basG: 0.145, basD: 0.9 };
  // Positions de la référence (points) : liste, date, lieu, relatives à leur premier mot
  var LISTE = [['concerts', 0, 0], ['street-foods', -0.3, 20.5], ['boutiques', 0, 41], ['conferences', 0, 61.5], ['safe-zone', 0, 82]];
  var DATE = [['samedi', 1.4, 0], ['17', 1.3, 14.3], ['avril', 0, 36.8], ['2027', 0.5, 49.4], ['11h-22h', 0, 67.3]];
  var LIEU = [['ainterexpo', 0.5, 0], ['bourg-en-bresse', 0, 24.6], ['flore-festival-fr', -0.6, 43.3]];

  var MM = 300 / 25.4; // px par mm à 300 dpi
  var FORMATS = [
    { id: 'a3', titre: 'A3', detail: '297 × 420 mm, 300 dpi', w: 3508, h: 4961, mm: [297, 420], g: 'portrait', impression: true },
    { id: 'a4', titre: 'A4', detail: '210 × 297 mm, 300 dpi', w: 2480, h: 3508, mm: [210, 297], g: 'portrait', impression: true },
    { id: '40x60', titre: '40 × 60 cm', detail: '400 × 600 mm, 300 dpi', w: 4724, h: 7087, mm: [400, 600], g: 'portrait', impression: true },
    { id: 'web', titre: 'Affiche web', detail: '1414 × 2000 px', w: 1414, h: 2000, g: 'portrait' },
    { id: 'instagram', titre: 'Post Instagram 4:5', detail: '1080 × 1350 px', w: 1080, h: 1350, g: 'portrait' },
    { id: 'carre', titre: 'Carré 1:1', detail: '1080 × 1080 px', w: 1080, h: 1080, g: 'carre' },
    { id: 'story', titre: 'Story 9:16', detail: '1080 × 1920 px', w: 1080, h: 1920, g: 'story' },
    { id: 'banniere', titre: 'Bannière site 16:9', detail: '1920 × 1080 px', w: 1920, h: 1080, g: 'paysage' },
    { id: 'og', titre: 'Image de partage', detail: '1200 × 630 px', w: 1200, h: 630, g: 'paysage' }
  ];
  function format(id) { return FORMATS.find(function (f) { return f.id === id; }); }

  // ------------------------------------------------------------ Chargements (une fois)
  function image(src, croise) {
    return new Promise(function (ok, ko) {
      var i = new Image(); if (croise) i.crossOrigin = 'anonymous';
      i.onload = function () { ok(i); }; i.onerror = function () { ko(new Error('Image indisponible : ' + src)); }; i.src = src;
    });
  }
  function script(src) {
    return new Promise(function (ok, ko) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { ko(new Error('Script indisponible')); }; document.head.appendChild(s); });
  }
  var A = null;
  function elements() {
    if (A) return A;
    A = (async function () {
      var polices = Promise.all([new FontFace('Telegraf', 'url(assets/fonts/telegraf-regular.woff2)', { weight: '400' })]
        .map(function (f) { return f.load().then(function (y) { document.fonts.add(y); }); })).catch(function () {});
      var rough = window.rough ? Promise.resolve() : script('assets/vendor/rough-4.6.6.js');
      var textes = {};
      await Promise.all(Object.keys(MOTS).map(function (n) {
        return fetch(DOS + 'manuscrit/' + n + '.svg' + VER).then(function (r) { if (!r.ok) throw new Error('Mot manquant : ' + n); return r.text(); }).then(function (t) { textes[n] = t; });
      }));
      var r = await Promise.all([image(DOS + 'fond.jpg' + VER), image(DOS + 'marguerites.webp' + VER), polices, rough]);
      return { fond: r[0], fleur: r[1], svg: textes, cache: {} };
    })();
    A.catch(function () { A = null; });
    return A;
  }
  // Un mot rendu net à sa taille finale : le SVG reçoit la largeur et la hauteur en pixels (proportions d'origine)
  function mot(el, n, w, h) {
    var cle = n + '@' + Math.round(w);
    if (el.cache[cle]) return el.cache[cle];
    var t = el.svg[n].replace(/<svg([^>]*?)\swidth="[^"]*"/, '<svg$1 width="' + w.toFixed(2) + '"').replace(/<svg([^>]*?)\sheight="[^"]*"/, '<svg$1 height="' + h.toFixed(2) + '"');
    var url = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' }));
    el.cache[cle] = image(url).finally(function () { setTimeout(function () { URL.revokeObjectURL(url); }, 2000); });
    return el.cache[cle];
  }
  // Logos des partenaires : logo complet du CDN par slug, sinon le logo rangé dans la fiche (lien ou image)
  var LOGOS = {};
  function logo(p) {
    if (LOGOS[p.slug]) return LOGOS[p.slug];
    LOGOS[p.slug] = image(CDN_LOGOS + p.slug + '-flore-festival.webp', true).catch(function () {
      if (p.logo && (/^https:\/\//.test(p.logo) || /^data:image\//.test(p.logo))) return image(p.logo, true);
      throw new Error('Logo introuvable');
    }).then(function (i) { return rogner(i); });
    return LOGOS[p.slug];
  }
  // Retire les marges transparentes d'un logo (le drapeau Schär est centré dans un carré)
  function rogner(img) {
    try {
      var c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      var x = c.getContext('2d'); x.drawImage(img, 0, 0);
      var d = x.getImageData(0, 0, c.width, c.height).data, x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (var y = 0; y < c.height; y++) for (var i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] > 8) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0 || (x0 === 0 && y0 === 0 && x1 === c.width - 1 && y1 === c.height - 1)) return img;
      var o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
      o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
      return o;
    } catch (e) { return img; }
  }
  function lw(i) { return i.naturalWidth || i.width; }
  function lh(i) { return i.naturalHeight || i.height; }

  // ------------------------------------------------------------ Partenaires : rôle sur l'affiche
  // fondateur : drapeau seul en haut à droite ; majeur : grand logo ; media : taille standard, toujours le plus à droite
  function role(p) {
    if (/fondateur/i.test(p.formule || '')) return 'fondateur';
    if (p.palier === 'media') return 'media';
    if (p.palier === 'majeur') return 'majeur';
    return 'officiel';
  }
  function place(p) {
    var r = role(p);
    if (r === 'fondateur') return 'Drapeau en haut à droite, le plus grand';
    if (r === 'majeur') return 'Bande des partenaires, grand logo';
    if (r === 'media') return 'Bande des partenaires, taille standard, le plus à droite';
    return 'Bande des partenaires, taille standard';
  }
  function ranger(L) {
    var pub = L.filter(function (p) { return p.annonce_publique; }).sort(function (a, b) { return (a.ordre || 0) - (b.ordre || 0); });
    var fond = pub.filter(function (p) { return role(p) === 'fondateur'; });
    var bande = pub.filter(function (p) { return role(p) !== 'fondateur'; });
    var rang = { majeur: 0, officiel: 1, media: 2 };
    bande.sort(function (a, b) { return (rang[role(a)] - rang[role(b)]) || ((a.ordre || 0) - (b.ordre || 0)); });
    return { fondateur: fond, bande: bande };
  }

  // ------------------------------------------------------------ Mises en page (en points ; k = facteur commun des mots)
  function colonne(mots, L, x, y) { L.forEach(function (m) { mots.push([m[0], x + m[1], y + m[2]]); }); }
  var GABARITS = {
    // Référence 283,5 × 396,75 : plus haut, le surplus se répartit ; plus large, la colonne de droite suit le bord droit
    portrait: function (W, H) {
      var dy = Math.max(0, H - 396.75), dx = Math.max(0, W - 283.5), t = dy * 0.5, mi = dy * 0.6, M = [];
      M.push(['premier-festival', 24.5, 17.4 + t], ['sans-gluten-sans-lactose', 24.7, 35.9 + t], ['flore', 25.3, 60.3 + t]);
      colonne(M, LISTE, 23.3, 194.3 + mi);
      var xd = 221.1 + dx; colonne(M, DATE, xd, 179.6 + mi);
      colonne(M, LIEU, 23.6, 319.7 + dy);
      var ft = 141 + t, fh = Math.max(261.6, H + 2.7 - ft), fw = fh * FL.r;
      var fx = Math.min(159.7 + dx * 0.45 - fw / 2, xd - 3 - FL.hautD * fw);
      return { mots: M, fleur: [fx, ft, fh], drapeau: [W - 26, 60], bande: [W - 22, H - 14, W * 0.5] };
    },
    // Carré : la date monte à droite de FLORE, sous le drapeau ; marguerites à droite
    carre: function (W, H) {
      var M = [];
      M.push(['premier-festival', 24, 22], ['sans-gluten-sans-lactose', 24.2, 40.5], ['flore', 24.8, 65]);
      colonne(M, DATE, W - 64, 80);
      colonne(M, LISTE, 24, 196);
      colonne(M, LIEU, 24, H - 77);
      var ft = 142, fh = 270, fw = fh * FL.r;
      return { mots: M, fleur: [W * 0.5 - fw / 2, ft, fh], drapeau: [W - 26, 60], bande: [W - 22, H - 14, W * 0.42] };
    },
    // Story 9:16 : marges hautes et basses pour l'interface d'Instagram ; date et lieu en colonne à gauche
    story: function (W, H) {
      var M = [], top = 58;
      M.push(['premier-festival', 24.5, top], ['sans-gluten-sans-lactose', 24.7, top + 18.5], ['flore', 25.3, top + 43]);
      var fb = top + 43 + 102.6;
      colonne(M, LISTE, 24, fb + 16);
      colonne(M, DATE, 24, fb + 128);
      colonne(M, LIEU, 24, H - 88);
      var ft = fb - 20, fh = 300, fw = fh * FL.r;
      return { mots: M, fleur: [W - FL.basD * fw - 6, ft, fh], drapeau: [W - 26, 60], bande: [W - 22, H - 27, W * 0.5] };
    },
    // Paysage (bannière, partage) : à gauche la marque (en-tête, FLORE, marguerites devant son bas) ; à droite les
    // informations en trois colonnes (programme, date, lieu) ; drapeau en haut à droite, bande des partenaires en bas
    paysage: function (W, H) {
      var M = [], xl = 32;
      M.push(['premier-festival', xl, 26], ['sans-gluten-sans-lactose', xl + 0.2, 44.5], ['flore', xl + 0.8, 69]);
      var xr = 300 + Math.max(0, W - 586.7) * 0.5, yc = H * 0.5;
      colonne(M, LISTE, xr, yc - 51);
      colonne(M, DATE, xr + 95, yc - 38);
      colonne(M, LIEU, xr + 160, yc - 31);
      var ft = 140, fh = 232, fw = fh * FL.r;
      return { mots: M, fleur: [165 - fw / 2, ft, fh], drapeau: [W - 30, 60], bande: [W - 24, H - 18, W * 0.4] };
    }
  };
  // Échelle (pixels par point) de chaque gabarit
  function unite(f, w, h) {
    if (f.g === 'portrait') return w / h <= 283.5 / 396.75 ? w / 283.5 : h / 396.75;
    if (f.g === 'carre') return w / 400;
    if (f.g === 'story') return w / 283.5;
    return h / 330;
  }

  // ------------------------------------------------------------ Bande « Nos partenaires » (style de l'affiche exposant)
  // Mêmes mesures que dessinerAffiche (flore-exposants), en pixels de l'A4 exposant (2480 px de large), mises à l'échelle.
  function graine(t) { var g = 7; String(t).split('').forEach(function (c) { g = (g * 31 + c.charCodeAt(0)) % 2147483647; }); return g || 1; }
  function poser(x, img, w, hh, marge) {
    var r = Math.min((w - marge) / lw(img), (hh - marge) / lh(img));
    x.drawImage(img, -lw(img) * r / 2, -lh(img) * r / 2, lw(img) * r, lh(img) * r);
  }
  function etiquette(x, rc, cx, cy, w, hh, angle, sd, f, dessiner) {
    x.save(); x.translate(cx, cy); x.rotate(angle * Math.PI / 180);
    x.save(); x.shadowColor = 'rgba(8,20,45,.28)'; x.shadowBlur = 22 * f; x.shadowOffsetY = 8 * f;
    rc.polygon([[-w / 2, -hh / 2], [w / 2, -hh / 2 + 4], [w / 2 - 3, hh / 2], [-w / 2 + 2, hh / 2 - 3]], { fill: '#FFFFFF', fillStyle: 'solid', stroke: 'none', roughness: 1.4, seed: sd });
    x.restore();
    if (dessiner) dessiner(x, w, hh);
    x.save(); x.rotate((angle > 0 ? -1 : 1) * 9 * Math.PI / 180); x.fillStyle = 'rgba(244,236,210,.82)';
    x.fillRect(-w * 0.16, -hh / 2 - 26, w * 0.32, 52); x.restore();
    x.restore();
  }
  // droite, bas : coin bas droit de la bande (px) ; f : px par pixel A4 exposant ; maxW : largeur permise (px)
  function bande(x, logos, droite, bas, f, maxW) {
    if (!logos.length || !window.rough) return;
    var dim = function (l) { return l.grand ? { w: 300, h: 160 } : { w: 170, h: 128 }; }, ec = 30;
    var larg = logos.reduce(function (a, l) { return a + dim(l).w; }, 0) + (logos.length - 1) * ec, bw = larg + 80, bh = 220;
    if (bw * f > maxW) f = maxW / bw;
    var rc = window.rough.canvas(x.canvas), sd = graine('flore-affiche-officielle');
    x.save(); x.translate(droite, bas); x.scale(f, f);
    var bx = -bw / 2, by = -bh / 2 - 12;
    x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = '#FFFFFF'; x.font = '400 36px Telegraf, sans-serif';
    x.fillText('Nos partenaires', bx - bw / 2 + 10, by - bh / 2 - 26);
    etiquette(x, rc, bx, by, bw, bh, -1.5, sd + 1, f, function (x2) {
      var tx = -larg / 2;
      logos.forEach(function (l) { var d = dim(l); x2.save(); x2.translate(tx + d.w / 2, 4); poser(x2, l.img, d.w, d.h, 0); x2.restore(); tx += d.w + ec; });
    });
    x.restore();
  }

  // ------------------------------------------------------------ Composition
  // opts : { echelle (aperçu), fondsPerdus (impression, 3 mm) }. Rend un canvas.
  async function composer(fid, partenaires, opts) {
    opts = opts || {};
    var f = format(fid); if (!f) throw new Error('Format inconnu');
    var el = await elements(), e = opts.echelle || 1;
    var b = f.impression && opts.fondsPerdus ? 3 * MM * e : 0;
    var w = Math.round(f.w * e), h = Math.round(f.h * e);
    var c = document.createElement('canvas'); c.width = Math.round(w + 2 * b); c.height = Math.round(h + 2 * b);
    var x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    // Fond : la zone bleue vide de la photo, en couverture (grain d'origine)
    var F = el.fond, r = Math.max(c.width / F.width, c.height / F.height), sw = c.width / r, sh = c.height / r;
    x.drawImage(F, 0, (F.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    x.translate(b, b);
    var u = unite(f, w, h), W = w / u, H = h / u, G = GABARITS[f.g](W, H), k = 1;
    var P = function (v) { return v * u; };
    // Mots manuscrits, tous au même facteur k
    var imgs = await Promise.all(G.mots.map(function (m) { var d = MOTS[m[0]]; return mot(el, m[0], P(d[0] * k), P(d[1] * k)); }));
    // En-tête et FLORE d'abord, puis les marguerites devant le bas de FLORE, puis les autres mots (jamais cachés par une tige)
    var TETE = ['premier-festival', 'sans-gluten-sans-lactose', 'flore'];
    var peindre = function (devant) { G.mots.forEach(function (m, i) { if ((TETE.indexOf(m[0]) < 0) === devant) { var d = MOTS[m[0]]; x.drawImage(imgs[i], P(m[1]), P(m[2]), P(d[0] * k), P(d[1] * k)); } }); };
    peindre(false);
    var fl = G.fleur; x.drawImage(el.fleur, P(fl[0]), P(fl[1]), P(fl[2] * FL.r), P(fl[2]));
    peindre(true);
    // Partenaires
    var R = ranger(partenaires || []);
    var lus = await Promise.all(R.fondateur.concat(R.bande).map(function (p) { return logo(p).then(function (i) { return { p: p, img: i }; }, function () { return null; }); }));
    var fond = lus.filter(function (l) { return l && role(l.p) === 'fondateur'; });
    var autres = lus.filter(function (l) { return l && role(l.p) !== 'fondateur'; }).map(function (l) { return { img: l.img, grand: role(l.p) === 'majeur' }; });
    // Drapeau du Fondateur collé en haut (jusqu'au bord du fond perdu), ombre douce
    var dr = G.drapeau, dxp = P(dr[0]);
    fond.slice().reverse().forEach(function (l) {
      var hh = P(dr[1]) + b, ww = hh * lw(l.img) / lh(l.img);
      x.save(); x.shadowColor = 'rgba(8,20,45,.25)'; x.shadowBlur = P(3); x.shadowOffsetY = P(1);
      x.drawImage(l.img, dxp - ww, -b, ww, hh); x.restore();
      dxp -= ww + P(4);
    });
    var bd = G.bande;
    bande(x, autres, P(bd[0]), P(bd[1]), u * 283.5 / 2480 * k, P(bd[2]));
    return c;
  }

  // ------------------------------------------------------------ Export
  function jour() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function nom(f, fp, ext) { return 'FLORE-affiche-' + f.id + (fp ? '-fonds-perdus' : '') + '-' + jour() + '.' + ext; }
  function telecharger(blob, n) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = n; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  // PNG : la résolution d'impression est inscrite (pHYs, 300 dpi) pour les formats imprimés
  async function png(c, dpi) {
    var blob = await new Promise(function (ok) { c.toBlob(ok, 'image/png'); });
    if (!dpi) return blob;
    var buf = new Uint8Array(await blob.arrayBuffer()), ppm = Math.round(dpi / 0.0254);
    var data = new Uint8Array(13); var dv = new DataView(data.buffer); dv.setUint8(0, 0x70); dv.setUint8(1, 0x48); dv.setUint8(2, 0x59); dv.setUint8(3, 0x73);
    dv.setUint32(4, ppm); dv.setUint32(8, ppm); dv.setUint8(12, 1);
    var crc = crc32(data), chunk = new Uint8Array(21), cv = new DataView(chunk.buffer);
    cv.setUint32(0, 9); chunk.set(data, 4); cv.setUint32(17, crc);
    var fin = 33; // signature (8) + IHDR (25)
    var out = new Uint8Array(buf.length + 21); out.set(buf.subarray(0, fin)); out.set(chunk, fin); out.set(buf.subarray(fin), fin + 21);
    return new Blob([out], { type: 'image/png' });
  }
  var TABLE = null;
  function crc32(u8) {
    if (!TABLE) { TABLE = []; for (var n = 0; n < 256; n++) { var c = n; for (var j = 0; j < 8; j++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; TABLE[n] = c >>> 0; } }
    var crc = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) crc = TABLE[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  async function pdf(f, c, fp) {
    if (!window.jspdf) await script(JSPDF);
    var m = fp ? 6 : 0, pw = f.mm[0] + m, ph = f.mm[1] + m;
    var doc = new window.jspdf.jsPDF({ unit: 'mm', format: [pw, ph], orientation: pw > ph ? 'landscape' : 'portrait', compress: true });
    doc.addImage(c.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, pw, ph, undefined, 'NONE');
    doc.setProperties({ title: 'FLORE 2027 · Affiche officielle ' + f.titre });
    return doc.output('blob');
  }

  // ------------------------------------------------------------ Données
  function enDemo() { return !!(window.QG && QG.moi && QG.moi.demo); }
  var DEMO = [
    { slug: 'schar', nom: 'Schär', palier: 'majeur', formule: 'Partenaire Fondateur', annonce_publique: true, ordre: 3 },
    { slug: 'gutsense', nom: 'Gutsense', palier: 'majeur', formule: 'Majeur', annonce_publique: true, ordre: 0 },
    { slug: 'afdiag', nom: 'AFDIAG', palier: 'officiel', formule: 'Partenaire Officiel', annonce_publique: true, ordre: 1 },
    { slug: 'sans-gluten-pizza', nom: 'Sans Gluten Pizza', palier: 'officiel', formule: 'Partenaire Officiel', annonce_publique: true, ordre: 2 },
    { slug: 'radio-scoop', nom: 'Radio Scoop', palier: 'media', formule: 'Partenaire média', annonce_publique: true, ordre: 5 }
  ];
  async function lirePartenaires() {
    if (enDemo()) return DEMO.map(function (p) { return Object.assign({}, p); });
    // Jamais le montant : seulement ce qui place le logo
    var r = await api.client.from('partenaires').select('slug,nom,palier,formule,statut,annonce_publique,ordre,logo:donnees->>logo').order('ordre');
    if (r.error) throw r.error;
    return r.data || [];
  }

  // ------------------------------------------------------------ Écran
  var S = { ouverte: false, partenaires: [], fp: false, bat: { schar: false, scoop: false }, tour: 0 };
  function ecran() {
    var R = ranger(S.partenaires), pub = R.fondateur.concat(R.bande);
    var caches = S.partenaires.filter(function (p) { return !p.annonce_publique && p.statut === 'signe'; }).length;
    var lignes = pub.map(function (p) { return '<tr><td><b>' + esc(p.nom) + '</b></td><td>' + esc(place(p)) + '</td></tr>'; }).join('');
    var h = '<div class="titre-vue af-titre"><div><h1>Affiche officielle</h1><p>Composée à partir des éléments de marque. Suit tout seule les partenaires annoncés.</p></div></div>' +
      '<div class="af-haut">' +
        '<section class="af-bloc"><h2>Partenaires sur l\'affiche <span>' + pub.length + '</span></h2>' +
          (pub.length ? '<table class="af-table"><thead><tr><th>Partenaire</th><th>Place</th></tr></thead><tbody>' + lignes + '</tbody></table>'
            : '<p class="af-aide">Aucun partenaire annoncé : l\'affiche sort sans logo.</p>') +
          '<p class="af-aide">Seuls les partenaires annoncés publiquement apparaissent. Ordre et taille selon les contrats ; aucun montant ni niveau écrit.' +
          (caches ? ' ' + caches + ' partenaire' + (caches > 1 ? 's signés attendent' : ' signé attend') + ' leur annonce.' : '') + '</p></section>' +
        '<section class="af-bloc af-bat"><h2>BAT avant impression</h2>' +
          '<label class="af-case"><input type="checkbox" data-af-bat="schar"' + (S.bat.schar ? ' checked' : '') + '><span><b>Schär</b> : BAT obligatoire avant impression de toute nouvelle version (3 jours ouvrés).</span></label>' +
          '<label class="af-case"><input type="checkbox" data-af-bat="scoop"' + (S.bat.scoop ? ' checked' : '') + '><span><b>Radio Scoop</b> : BAT avant chaque reproduction.</span></label>' +
          '<p class="af-aide">Simple rappel, rien n\'est enregistré ni envoyé.</p></section>' +
      '</div>' +
      '<div class="af-options"><label class="af-case af-fp"><input type="checkbox" data-af-fp' + (S.fp ? ' checked' : '') + '><span>Fonds perdus 3 mm (formats d\'impression)</span></label></div>' +
      '<div class="af-grille">' + FORMATS.map(function (f) {
        return '<article class="af-carte" data-af-format="' + f.id + '"><div class="af-apercu af-' + f.g + '"><div class="af-attente">Composition…</div></div>' +
          '<div class="af-corps"><div><b>' + esc(f.titre) + '</b><span>' + esc(f.detail) + (f.impression && S.fp ? ' + 3 mm' : '') + '</span></div>' +
          '<div class="af-act"><button type="button" class="ui-btn ui-btn-petit ui-btn-principal" data-af="png" data-id="' + f.id + '">Télécharger</button>' +
          (f.impression ? '<button type="button" class="ui-btn ui-btn-petit" data-af="pdf" data-id="' + f.id + '">PDF</button>' : '') + '</div></div></article>';
      }).join('') + '</div>' +
      '<p class="af-version">Version du ' + new Date().toLocaleDateString('fr-FR') + ' · ' + pub.length + ' partenaire' + (pub.length > 1 ? 's' : '') + ' · fond, marguerites et lettrage de l\'affiche de Morgan</p>';
    $('#af-vue').innerHTML = h;
    apercus();
  }
  async function apercus() {
    var tour = ++S.tour;
    for (var i = 0; i < FORMATS.length; i++) {
      var f = FORMATS[i], boite = $('[data-af-format="' + f.id + '"] .af-apercu');
      if (!boite) return;
      try {
        var e = Math.min(1, 560 / Math.max(f.w, f.h));
        var c = await composer(f.id, S.partenaires, { echelle: e, fondsPerdus: S.fp });
        if (tour !== S.tour || !S.ouverte) return;
        c.className = 'af-canvas'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Aperçu ' + f.titre);
        boite.innerHTML = ''; boite.appendChild(c);
      } catch (err) { boite.innerHTML = '<div class="af-attente">Aperçu impossible : ' + esc(err.message || 'erreur') + '</div>'; }
    }
  }
  async function exporter(b, fid, type) {
    var f = format(fid), t = b.textContent; b.disabled = true; b.textContent = 'Préparation…';
    try {
      var fp = !!(f.impression && S.fp);
      var c = await composer(fid, S.partenaires, { fondsPerdus: fp });
      if (type === 'pdf') telecharger(await pdf(f, c, fp), nom(f, fp, 'pdf'));
      else telecharger(await png(c, f.impression ? 300 : 72), nom(f, fp, 'png'));
      c.width = c.height = 0;
    } catch (e) { toast('Export impossible : ' + (e.message || 'erreur'), 'erreur'); }
    b.disabled = false; b.textContent = t;
  }
  var lie = false;
  function lier() {
    if (lie) return; lie = true;
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest('#af-vue [data-af]'); if (!b) return;
      exporter(b, b.getAttribute('data-id'), b.getAttribute('data-af'));
    });
    document.addEventListener('change', function (ev) {
      if (!ev.target.closest('#af-vue')) return;
      var bt = ev.target.getAttribute('data-af-bat'); if (bt) { S.bat[bt] = ev.target.checked; return; }
      if (ev.target.hasAttribute('data-af-fp')) { S.fp = ev.target.checked; ecran(); }
    });
  }
  async function ouvrir(reste, ctx) {
    S.ctx = ctx; S.ouverte = true; window.scrollTo(0, 0);
    $('#vue').innerHTML = '<div id="af-vue" class="af-vue"></div>';
    lier();
    var v = $('#af-vue'); if (UI && UI.squelette) UI.squelette(v, 3); else v.textContent = 'Chargement…';
    try { S.partenaires = await lirePartenaires(); }
    catch (e) {
      if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire les partenaires.', reessayer: function () { ouvrir(reste, ctx); } });
      return;
    }
    ecran();
  }

  window.FLORE_AFFICHE = { formats: FORMATS, composer: composer, ranger: ranger, demo: DEMO };
  window.QG_AFFICHE = {
    ouvrir: ouvrir,
    quitter: function () { S.ouverte = false; S.tour++; },
    reinitialiser: function () { S.ouverte = false; S.partenaires = []; S.tour++; }
  };
})();
