// FLORE QG · Affiche officielle (admin complet) : la source de tout ce qui part (marques, partenaires, médias, espaces).
// Fichiers officiels : les versions de Morgan rangées dans la Médiathèque (catégorie Affiche, lien https), reconnues par leur
// proportion, avec les partenaires annoncés (annonce_publique = vrai) posés en bas à droite. Formats sans fichier : affiche
// provisoire composée par le code (fond granuleux, mots manuscrits vectoriels, marguerites détourées, un gabarit par forme).
// Règles : aucun montant ni niveau écrit ; Schär (Fondateur) seul dans son drapeau en haut à droite ; les autres dans une
// rangée de pastilles blanches, logos en couleur, Majeur en case double et en premier (contrats : « logo ×2, prioritaire »),
// Radio Scoop toujours à droite.
// Écriture : seulement « Mettre à jour la Médiathèque » (versions composées vers le bucket privé, visibles des espaces).
// Démo locale (127.0.0.1 ou localhost, ?demo-affiche) : partenaires fictifs, rien n'est enregistré.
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
    // Fond de l'affiche personnalisée des exposants : fichier de Morgan dont le titre contient « exposant » (bas libre en bande
    // claire, où l'espace exposant pose logo, nom, code promo et QR). Diffusé à l'espace exposant seul ; carte cachée sans ce fichier.
    { id: 'a4exposant', titre: 'A4 exposant', detail: '210 × 297 mm, bas libre pour l\'affiche de chaque exposant', w: 2480, h: 3508, mm: [210, 297], g: 'portrait', impression: true,
      source: /exposant/i, espaces: ['exposant'], seulOfficiel: true },
    { id: 'web', titre: 'Affiche web', detail: '1414 × 2000 px', w: 1414, h: 2000, g: 'portrait' },
    { id: 'carre', titre: 'Carré 1:1', detail: '1080 × 1080 px', w: 1080, h: 1080, g: 'carre' },
    { id: 'instagram', titre: 'Post Instagram 4:5', detail: '1080 × 1350 px', w: 1080, h: 1350, g: 'portrait' },
    { id: 'story', titre: 'Story 9:16', detail: '1080 × 1920 px', w: 1080, h: 1920, g: 'story' },
    { id: 'banniere', titre: 'Bannière site 16:9', detail: '1920 × 1080 px', w: 1920, h: 1080, g: 'paysage' },
    { id: 'og', titre: 'Image de partage · signature e-mail', detail: '1200 × 630 px, usage interne', w: 1200, h: 630, g: 'paysage', interne: true }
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
    return new Promise(function (ok, ko) { var s = document.createElement('script'); s.src = src; if (src === JSPDF) { s.integrity = 'sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk'; s.crossOrigin = 'anonymous'; } s.onload = ok; s.onerror = function () { ko(new Error('Script indisponible')); }; document.head.appendChild(s); });
  }
  var A = null;
  function elements() {
    if (A) return A;
    A = (async function () {
      var polices = Promise.all([new FontFace('Telegraf', 'url(assets/fonts/telegraf-regular.woff2)', { weight: '400' })]
        .map(function (f) { return f.load().then(function (y) { document.fonts.add(y); }); })).catch(function () {});
      var textes = {};
      await Promise.all(Object.keys(MOTS).map(function (n) {
        return fetch(DOS + 'manuscrit/' + n + '.svg' + VER).then(function (r) { if (!r.ok) throw new Error('Mot manquant : ' + n); return r.text(); }).then(function (t) { textes[n] = t; });
      }));
      var r = await Promise.all([image(DOS + 'fond.jpg' + VER), image(DOS + 'marguerites.webp' + VER), polices]);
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
    if (r === 'majeur') return 'Rangée en bas à droite, case double, en premier';
    if (r === 'media') return 'Rangée en bas à droite, case simple, le plus à droite';
    return 'Rangée en bas à droite, case simple';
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

  // ------------------------------------------------------------ Logos
  function poser(x, img, w, hh, marge) {
    var r = Math.min((w - marge) / lw(img), (hh - marge) / lh(img));
    x.drawImage(img, -lw(img) * r / 2, -lh(img) * r / 2, lw(img) * r, lh(img) * r);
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
    rangeeLogos(x, autres, P(bd[0]), P(bd[1]), P(bd[2]), Math.min(w, h) * 0.055);
    return c;
  }

  // ------------------------------------------------------------ Export
  function jour() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function nom(f, fp, ext) { return 'FLORE-affiche-' + f.id + (fp ? '-fonds-perdus' : '') + '-' + jour() + '.' + ext; }
  function telecharger(blob, n) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = n; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  // PNG : la résolution d'impression réelle est inscrite (pHYs) pour les formats imprimés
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

  // ------------------------------------------------------------ Fichiers officiels (versions faites à la main par Morgan)
  // Rangés dans la Médiathèque (catégorie Affiche, statut prêt, adresse https) : chacun remplace la composition des formats
  // de même proportion (à 1,5 % près). Le Fondateur est déjà sur le fichier ; les autres partenaires annoncés sont posés
  // en bas à droite, calés sur la grille : [bord droit, bas de la rangée, largeur maximale, hauteur des pastilles], en fraction.
  var ZONES = { a4exposant: [0.918, 0.868, 0.45, 0.034], // pastilles AU-DESSUS de la bande claire (elle commence à 88,5 %)
    portrait: [0.918, 0.947, 0.45, 0.034], carre: [0.92, 0.961, 0.43, 0.058], story: [0.927, 0.911, 0.45, 0.033], instagram: [0.918, 0.937, 0.47, 0.047], paysage: [0.945, 0.9, 0.27, 0.06],
    banniere: [0.9375, 0.91, 0.29, 0.06], og: [0.9375, 0.9393, 0.29, 0.0643] }; // og : tirée du paysage 16:9, recadrée
  function associer(lus) {
    var m = {};
    FORMATS.forEach(function (f) {
      // Même proportion (à 1,5 % près) : le plus grand fichier ; sinon la plus proche à 7,5 % près, recadrée au centre
      // (l'image de partage 1200 × 630 se tire ainsi du paysage 16:9, en rognant 3 % en haut et en bas)
      // Un fichier réservé (titre « … exposant ») ne sert qu'à son format, jamais aux autres
      var r = f.w / f.h, best = null, proche = null, ecart = 0.075;
      lus.filter(function (o) {
        var t = o.titre || '';
        return f.source ? f.source.test(t) : !FORMATS.some(function (g) { return g.source && g.source.test(t); });
      }).forEach(function (o) {
        var d = Math.abs(lw(o.img) / lh(o.img) - r) / r;
        if (d <= 0.015) { if (!best || lw(o.img) * lh(o.img) > lw(best.img) * lh(best.img)) best = o; }
        else if (d <= ecart) { proche = o; ecart = d; }
      });
      if (best || proche) m[f.id] = best || proche;
    });
    return m;
  }
  async function lireOfficiels() {
    var lus;
    if (enDemo()) {
      // Démo : un faux fichier officiel carré (la composition sans partenaire, marquée), pour voir le rendu sans donnée réelle
      var c = await composer('carre', [], { echelle: 0.5 }), x = c.getContext('2d');
      x.fillStyle = 'rgba(255,255,255,.9)'; x.font = '400 22px Telegraf, sans-serif'; x.fillText('Fichier officiel (démo)', 24, 30);
      lus = [{ titre: 'Démo', img: c }];
    } else {
      var r = await api.client.from('mediatheque').select('titre,url,fichier,maj_le').eq('categorie', 'affiche').eq('statut', 'pret').is('corbeille_le', null);
      if (r.error) throw r.error;
      S.diffuse = (r.data || []).filter(function (o) { return o.fichier && o.titre.indexOf(DIFFUSE) === 0; })
        .reduce(function (a, o) { return !a || o.maj_le > a ? o.maj_le : a; }, null);
      var L = (r.data || []).filter(function (o) { return !o.fichier && /^https:\/\/[^\s<>"']{4,}$/.test(o.url || ''); });
      lus = (await Promise.all(L.map(function (o) {
        return image(o.url, true).then(function (i) { return { titre: o.titre, img: i }; }, function () { return null; });
      }))).filter(Boolean);
    }
    return associer(lus);
  }
  // Définition réelle d'un format : avec un fichier officiel, celle du fichier de Morgan. Impression : jamais agrandi
  // (un agrandissement n'ajoute aucun détail), plafonné à 300 dpi ; écran : au moins la taille du format ; interne : la taille du format.
  function sortie(f) {
    var o = S.officiels[f.id], e = 1;
    if (o) { var k = lw(o.img) / f.w; e = f.impression ? Math.min(1, k) : f.interne ? 1 : Math.max(1, k); }
    var w = Math.round(f.w * e), h = Math.round(f.h * e), dpi = f.mm ? Math.round(w * 25.4 / f.mm[0]) : 0;
    var detail = !o ? f.detail : f.mm ? f.mm[0] + ' × ' + f.mm[1] + ' mm, ' + dpi + ' dpi' : w + ' × ' + h + ' px' + (f.interne ? ', usage interne' : '');
    return { e: e, w: w, h: h, dpi: dpi, detail: detail };
  }
  // Le fichier en couverture du format (recadrage centré si la proportion diffère un peu), puis la bande des partenaires
  async function officiel(o, f, partenaires, opts) {
    opts = opts || {};
    var e = opts.echelle || 1, b = f.impression && opts.fondsPerdus ? 3 * MM * e : 0;
    var w = Math.round(f.w * e), h = Math.round(f.h * e);
    var c = document.createElement('canvas'); c.width = Math.round(w + 2 * b); c.height = Math.round(h + 2 * b);
    var x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    var I = o.img, r = Math.max(c.width / lw(I), c.height / lh(I)), sw = c.width / r, sh = c.height / r;
    x.drawImage(I, (lw(I) - sw) / 2, (lh(I) - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    x.translate(b, b);
    var R = ranger(partenaires || []);
    var lus = await Promise.all(R.bande.map(function (p) {
      return logo(p).then(function (i) { return { img: i, grand: role(p) === 'majeur' }; }, function () { return null; });
    }));
    var Z = ZONES[f.id] || ZONES[f.g] || ZONES.portrait;
    rangeeLogos(x, lus.filter(Boolean), w * Z[0], h * Z[1], w * Z[2], h * Z[3]);
    return c;
  }
  // Logos partenaires des fichiers officiels : une rangée de pastilles blanches, logos en couleur (version positive sur
  // blanc, celle des chartes), calée sur la grille de l'affiche. Toutes les cases ont la même hauteur ; un Majeur occupe
  // une case double, en premier (grille des contrats : Majeur « logo ×2, prioritaire », Officiel « logo standard »).
  // Radio Scoop reste le plus à droite. Aucun niveau écrit.
  function arrondi(x, x0, y0, w, hh, r) {
    x.beginPath(); x.moveTo(x0 + r, y0); x.arcTo(x0 + w, y0, x0 + w, y0 + hh, r); x.arcTo(x0 + w, y0 + hh, x0, y0 + hh, r);
    x.arcTo(x0, y0 + hh, x0, y0, r); x.arcTo(x0, y0, x0 + w, y0, r); x.closePath();
  }
  function rangeeLogos(x, logos, droite, bas, maxW, maxH) {
    if (!logos.length) return;
    var CASE = 1.3, EC = 0.2;
    var larg = function (l) { return l.grand ? 2 * CASE + EC : CASE; };
    var total = logos.reduce(function (a, l) { return a + larg(l); }, 0) + (logos.length - 1) * EC;
    var u = Math.min(maxW / total, maxH), tx = droite - total * u, y0 = bas - u;
    logos.forEach(function (l) {
      var w = larg(l) * u;
      x.save(); x.shadowColor = 'rgba(8,20,45,.18)'; x.shadowBlur = u * 0.12; x.shadowOffsetY = u * 0.03;
      arrondi(x, tx, y0, w, u, u * 0.14); x.fillStyle = '#FFFFFF'; x.fill(); x.restore();
      x.save(); x.translate(tx + w / 2, y0 + u / 2); poser(x, l.img, w * (l.grand ? 0.9 : 0.8), u * 0.72, 0); x.restore();
      tx += w + EC * u;
    });
  }
  // ------------------------------------------------------------ Diffusion
  // Les versions composées (fichier de Morgan + partenaires annoncés) vont dans la Médiathèque : c'est ce que voient et
  // téléchargent les espaces presse, partenaires, exposants, Club et équipe. Une ligne par format, retrouvée par son titre ;
  // l'ancien fichier est retiré une fois le nouveau enregistré. Les fichiers de Morgan (liens) restent des sources internes.
  var DIFFUSE = 'Affiche officielle 2027 · ', ESPACES = ['presse', 'partenaire', 'exposant', 'club', 'equipe'];
  async function diffuser(b) {
    var L = FORMATS.filter(function (f) { return S.officiels[f.id] && !f.interne; }); // signature et partage : pour nous seuls
    if (!L.length) return;
    if (enDemo()) { toast('Démonstration : rien n\'est enregistré.'); return; }
    var t = b.textContent, n = 0; b.disabled = true;
    try {
      var lus = await api.client.from('mediatheque').select('id,titre,fichier').eq('categorie', 'affiche').is('corbeille_le', null);
      if (lus.error) throw lus.error;
      for (var i = 0; i < L.length; i++) {
        var f = L[i]; b.textContent = 'Mise à jour ' + (i + 1) + ' sur ' + L.length + '…';
        // À la définition réelle du fichier de Morgan (2000 px pour le carré ; l'A3 n'est pas agrandi)
        var so = sortie(f), c = await rendu(f.id, { echelle: so.e });
        var taille = f.mm ? so.detail + ' (' + c.width + ' × ' + c.height + ' px)' : c.width + ' × ' + c.height + ' px', blob = await new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', 0.92); });
        c.width = c.height = 0;
        var x = (lus.data || []).find(function (m) { return m.titre === DIFFUSE + f.titre; });
        var id = x ? x.id : crypto.randomUUID(), chemin = 'elements/' + id + '/' + Date.now().toString(36) + '-flore-affiche-' + f.id + '.jpg';
        var up = await api.client.storage.from('mediatheque').upload(chemin, blob, { contentType: 'image/jpeg', upsert: false });
        if (up.error) throw up.error;
        var v = { fichier: chemin, url: null, statut: 'pret', format: 'JPG', description: taille + ', avec les partenaires annoncés', public_vise: f.espaces || ESPACES };
        var r = x ? await api.client.from('mediatheque').update(v).eq('id', id).select('id')
          : await api.client.from('mediatheque').insert(Object.assign({ id: id, titre: DIFFUSE + f.titre, categorie: 'affiche', ordre: FORMATS.indexOf(f) }, v)).select('id');
        if (r.error || !r.data || !r.data.length) {
          await api.client.storage.from('mediatheque').remove([chemin]).catch(function () {});
          throw r.error || new Error('action réservée à l\'admin');
        }
        if (x && x.fichier) await api.client.storage.from('mediatheque').remove([x.fichier]).catch(function () {});
        n++;
      }
      S.diffuse = new Date().toISOString();
      toast('Médiathèque à jour : ' + n + ' format' + (n > 1 ? 's' : ''));
      ecran();
    } catch (e) { toast('Mise à jour impossible : ' + (e.message || 'erreur'), 'erreur'); b.disabled = false; b.textContent = t; }
  }

  function rendreSans(fid, opts) {
    var o = S.officiels[fid];
    return o ? officiel(o, format(fid), S.partenaires, opts) : composer(fid, S.partenaires, opts);
  }
  // Numéro de licence d'entrepreneur de spectacles, obligatoire sur les affiches (Code du travail, R7122-12) : une petite ligne en bas
  // à gauche, alignée sur l'adresse du site (Morgan, 29/12/2026 : « propre et discret »). [bord gauche (ou droit si 4e valeur), ligne de base, hauteur de texte], en fraction ;
  // la hauteur est prise sur le petit côté. Pas sur les images internes (partage, signature).
  var LICENCE = 'MG Entertainment · Licence 3-031205';
  var PIED = { portrait: [0.085, 0.971, 0.0145], a4exposant: [0.0715, 0.875, 0.0142], instagram: [0.081, 0.964, 0.0158], carre: [0.06, 0.978, 0.0148], story: [0.927, 0.932, 0.0178, 1], paysage: [0.0585, 0.963, 0.0165] };
  async function rendu(fid, opts) {
    var c = await rendreSans(fid, opts), f = format(fid), z = PIED[f.id] || PIED[f.g];
    if (f.interne || !z) return c;
    var b = f.impression && opts && opts.fondsPerdus ? 3 * MM * (opts.echelle || 1) : 0, w = c.width - 2 * b, h = c.height - 2 * b, t = Math.min(w, h) * z[2];
    await document.fonts.load('500 20px Inter').catch(function () {});
    var x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, b, b); x.globalAlpha = 0.85; x.fillStyle = '#F8F8F3'; x.textAlign = z[3] ? 'right' : 'left'; x.textBaseline = 'alphabetic';
    x.font = '500 ' + t + 'px Inter, sans-serif'; x.fillText(LICENCE, w * z[0], h * z[1]); x.globalAlpha = 1;
    return c;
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
  var S = { ouverte: false, partenaires: [], officiels: {}, diffuse: null, fp: false, bat: { schar: false, scoop: false }, tour: 0 };
  function ecran() {
    var R = ranger(S.partenaires), pub = R.fondateur.concat(R.bande);
    var nOff = Object.keys(S.officiels).length;
    var caches = S.partenaires.filter(function (p) { return !p.annonce_publique && p.statut === 'signe'; }).length;
    var lignes = pub.map(function (p) { return '<tr><td><b>' + esc(p.nom) + '</b></td><td>' + esc(place(p)) + '</td></tr>'; }).join('');
    var h = '<div class="titre-vue af-titre"><div><h1>Affiche officielle</h1><p>' + (nOff ? 'La source de tout ce qui part : marques, partenaires, médias, espaces. « Fichier officiel » : le fichier de Morgan avec les partenaires annoncés. « Provisoire » : en attendant son fichier.' : 'Provisoire : en attendant les fichiers de Morgan (Médiathèque, catégorie Affiche).') + '</p></div></div>' +
      '<div class="af-haut">' +
        '<section class="af-bloc"><h2>Partenaires sur l\'affiche <span>' + pub.length + '</span></h2>' +
          (pub.length ? '<table class="af-table"><thead><tr><th>Partenaire</th><th>Place</th></tr></thead><tbody>' + lignes + '</tbody></table>'
            : '<p class="af-aide">Aucun partenaire annoncé : l\'affiche sort sans logo.</p>') +
          '<p class="af-aide">Seuls les partenaires annoncés publiquement apparaissent. Ordre et taille selon les contrats ; aucun montant ni niveau écrit.' +
          (caches ? ' ' + caches + ' partenaire' + (caches > 1 ? 's signés attendent' : ' signé attend') + ' leur annonce.' : '') + '</p></section>' +
        '<section class="af-bloc"><h2>Diffusion</h2>' +
          '<p class="af-aide">Les fichiers officiels, avec les partenaires ci-contre, vont dans la Médiathèque : espaces presse, partenaires, exposants, Club et équipe. L\'A4 exposant va à l\'espace exposant seul : c\'est le fond de l\'affiche personnalisée de chaque exposant. L\'image de partage et signature reste interne.' +
          (S.diffuse ? ' Dernière mise à jour le ' + new Date(S.diffuse).toLocaleDateString('fr-FR') + '.' : ' Pas encore diffusés.') + '</p>' +
          (FORMATS.some(function (f) { return S.officiels[f.id] && !f.interne; }) ? '<button type="button" class="ui-btn ui-btn-petit ui-btn-principal" data-af-diffuser>Mettre à jour la Médiathèque</button>' : '') + '</section>' +
        '<section class="af-bloc af-bat"><h2>BAT avant impression</h2>' +
          '<label class="af-case"><input type="checkbox" data-af-bat="schar"' + (S.bat.schar ? ' checked' : '') + '><span><b>Schär</b> : BAT obligatoire avant impression de toute nouvelle version (3 jours ouvrés).</span></label>' +
          '<label class="af-case"><input type="checkbox" data-af-bat="scoop"' + (S.bat.scoop ? ' checked' : '') + '><span><b>Radio Scoop</b> : BAT avant chaque reproduction.</span></label>' +
          '<p class="af-aide">Simple rappel, rien n\'est enregistré ni envoyé.</p></section>' +
      '</div>' +
      '<div class="af-options"><label class="af-case af-fp"><input type="checkbox" data-af-fp' + (S.fp ? ' checked' : '') + '><span>Fonds perdus 3 mm (formats d\'impression)</span></label></div>' +
      '<div class="af-grille">' + FORMATS.map(function (f) {
        if (f.seulOfficiel && !S.officiels[f.id]) return '';
        return '<article class="af-carte" data-af-format="' + f.id + '"><div class="af-apercu af-' + f.g + '"><div class="af-attente">Composition…</div></div>' +
          '<div class="af-corps"><div><b>' + esc(f.titre) + '</b><span>' + esc(sortie(f).detail) + (f.impression && S.fp ? ' + 3 mm' : '') + '</span>' +
          (S.officiels[f.id] ? '<em class="af-off">Fichier officiel</em>' : '<em class="af-off af-prov">Provisoire</em>') + '</div>' +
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
      if (!boite) { if (f.seulOfficiel && !S.officiels[f.id]) continue; return; }
      try {
        var e = Math.min(1, 560 / Math.max(f.w, f.h));
        var c = await rendu(f.id, { echelle: e, fondsPerdus: S.fp });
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
      var so = sortie(f), c = await rendu(fid, { echelle: so.e, fondsPerdus: fp });
      if (type === 'pdf') telecharger(await pdf(f, c, fp), nom(f, fp, 'pdf'));
      else telecharger(await png(c, f.impression ? so.dpi : 72), nom(f, fp, 'png'));
      c.width = c.height = 0;
    } catch (e) { toast('Export impossible : ' + (e.message || 'erreur'), 'erreur'); }
    b.disabled = false; b.textContent = t;
  }
  var lie = false;
  function lier() {
    if (lie) return; lie = true;
    document.addEventListener('click', function (ev) {
      var d = ev.target.closest('#af-vue [data-af-diffuser]'); if (d) { diffuser(d); return; }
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
    try { S.partenaires = await lirePartenaires(); try { S.officiels = await lireOfficiels(); } catch (e2) { S.officiels = {}; } }
    catch (e) {
      if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire les partenaires.', reessayer: function () { ouvrir(reste, ctx); } });
      return;
    }
    ecran();
  }

  window.FLORE_AFFICHE = { formats: FORMATS, composer: composer, ranger: ranger, demo: DEMO, officiel: officiel, associer: associer };
  window.QG_AFFICHE = {
    ouvrir: ouvrir,
    quitter: function () { S.ouverte = false; S.tour++; },
    reinitialiser: function () { S.ouverte = false; S.partenaires = []; S.officiels = {}; S.diffuse = null; S.tour++; }
  };
})();
