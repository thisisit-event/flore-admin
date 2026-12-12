// FLORE 2027 · Dashboard · Exposants : cartes de stand (QR code de la fiche + nom, dans l'univers FLORE)
// Une carte par exposant, toujours tirée de la base au moment de l'ouverture : rien à saisir, rien à corriger à la main.
// On finalise au dernier moment : la vue dit quelles cartes sont prêtes (fiche en ligne, emplacement attribué) et
// fabrique un seul PDF pour l'imprimeur (format fini + 3 mm de fond perdu, QR code en vectoriel, 300 dpi pour le reste).
// L'adresse du QR code suit exactement la règle du site (scripts/exposants/publier.py : nom public, doublon → nom + ville).
// Rien n'est écrit en base. Aucune donnée réelle dans ce fichier.
(function () {
  'use strict';
  var JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  var SITE = 'https://flore-festival.fr/nos-exposants/';
  var FORMATS = {
    a6: { nom: 'A6 paysage', l: 148, h: 105 },
    carre: { nom: 'Carré 10 × 10 cm', l: 100, h: 100 }
  };
  var FOND_PERDU = 3, DPI = 300, PX_MM = DPI / 25.4;
  var NUIT = '#0E1E3D', MARINE = '#15395B', ENCRE = '#12263D', DOUX = '#5B6B80', SOLEIL = '#DAEF52', NUIT_TEXTE = '#C9D6E4';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  function slugPublic(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  // ------------------------------------------------------------------ Ressources (polices du site, logo, jsPDF)
  var pret = null;
  function preparer() {
    if (pret) return pret;
    var police = function (poids, fichier) {
      var f = new FontFace('Telegraf', 'url(assets/fonts/' + fichier + ')', { weight: poids });
      return f.load().then(function (x) { document.fonts.add(x); });
    };
    pret = Promise.all([
      police('400', 'telegraf-regular.woff2'), police('800', 'telegraf-ultrabold.woff2'),
      image('assets/logo-flore-blanc.png', 'Logo FLORE indisponible'), image('assets/fond-carte-stand.jpg?v=1', 'Fond FLORE indisponible'),
      Promise.all(MOTS.map(function (m) { return manuscrit(m, m === 'horaires' ? SOLEIL : '#FFFFFF'); }))
    ]).then(function (r) {
      var mots = {}; MOTS.forEach(function (m, i) { mots[m] = r[4][i]; });
      return { logo: teinter(r[2], SOLEIL), fond: r[3], mots: mots };
    });
    pret.catch(function () { pret = null; });
    return pret;
  }
  // Écriture à la main de l'affiche (SVG blancs, assets/manuscrit) ; jamais la phrase « 100 % » de l'affiche
  var MOTS = ['samedi', '17', 'avril', '2027', 'horaires'];
  function manuscrit(nom, couleur) {
    return fetch('assets/manuscrit/' + nom + '.svg?v=1').then(function (r) { if (!r.ok) throw new Error('Écriture FLORE indisponible'); return r.text(); })
      .then(function (t) { return image(URL.createObjectURL(new Blob([t.replace(/#FFFFFF/g, couleur)], { type: 'image/svg+xml' })), 'Écriture FLORE indisponible'); })
      .then(function (im) {
        // Rendu net à 300 dpi : l'image SVG est rastérisée une fois, assez grande
        var cv = document.createElement('canvas'), h = 400; cv.height = h; cv.width = Math.round(h * im.naturalWidth / im.naturalHeight);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); return cv;
      });
  }
  // Logo FLORE en couleur soleil, comme sur l'affiche
  function teinter(im, couleur) {
    var cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    var g = cv.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = couleur; g.fillRect(0, 0, cv.width, cv.height);
    return cv;
  }
  function image(src, erreur) {
    return new Promise(function (ok, ko) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ko(new Error(erreur)); }; i.src = src; });
  }
  function chargerJsPdf() {
    if (window.jspdf) return Promise.resolve();
    return new Promise(function (ok, ko) {
      var s = document.createElement('script'); s.src = JSPDF; s.onload = ok;
      s.onerror = function () { ko(new Error('Bibliothèque PDF indisponible. Vérifiez votre connexion.')); };
      document.head.appendChild(s);
    });
  }

  // ------------------------------------------------------------------ Liste des cartes, depuis les fiches du QG
  // E : fiches telles que construites par exposants.js ({ x, nom, exposant, prospect, inactif, esp })
  function cartes(E) {
    var garde = E.filter(function (e) { return e.exposant && !e.prospect && !e.inactif && !e.x.fiche_test; });
    // Adresses déjà en ligne : même ordre et même règle de doublon que le site
    var vus = {}, adresse = {};
    garde.filter(function (e) { return e.x.fiche_site_active && e.x.fiche_publique; })
      .sort(function (a, b) { return String(a.x.nom_affiche || '').localeCompare(String(b.x.nom_affiche || '')); })
      .forEach(function (e) {
        var p = e.x.fiche_publique || {};
        var s = slugPublic(p.nom) || e.x.slug;
        if (vus[s]) s = slugPublic((p.nom || '') + ' ' + (p.ville || '')) || e.x.slug;
        vus[s] = 1; adresse[e.id] = s;
      });
    return garde.map(function (e) {
      var x = e.x, p = x.fiche_publique || {};
      var enLigne = !!adresse[e.id];
      var nom = String(p.nom || x.nom_affiche || e.nom || '').trim();
      var manque = [];
      if (!enLigne) manque.push('fiche pas encore en ligne');
      if (!x.numero_emplacement) manque.push('pas d\'emplacement');
      if (!nom) manque.push('pas de nom affiché');
      return { id: e.id, nom: nom || 'Sans nom', emplacement: x.numero_emplacement || '', url: SITE + (adresse[e.id] || slugPublic(nom) || x.slug) + '/',
               enLigne: enLigne, pret: !manque.length, manque: manque };
    }).sort(function (a, b) {
      return String(a.emplacement).localeCompare(String(b.emplacement), 'fr', { numeric: true }) || a.nom.localeCompare(b.nom, 'fr');
    });
  }

  // ------------------------------------------------------------------ Dessin d'une carte (en millimètres, fond perdu compris)
  // Le bas de la carte est pris dans la fente du socle : FLORE et la date (écriture de l'affiche) en haut, rien d'important
  // en bas (ZONE_SOCLE). Ordre de lecture : le stand, le nom, quoi faire (scanner), puis le QR code.
  // avecQr : false pour le PDF (le QR code y est posé en vectoriel par-dessus)
  var ZONE_SOCLE = 14;
  function dessiner(cv, c, fmt, res, avecQr, pxmm) {
    var F = FORMATS[fmt], L = F.l + 2 * FOND_PERDU, H = F.h + 2 * FOND_PERDU, k = pxmm;
    cv.width = Math.round(L * k); cv.height = Math.round(H * k);
    var g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
    var o = FOND_PERDU, carre = fmt === 'carre', m = carre ? 6 : 7;
    // Fond FLORE (ciel, dessins de fleurs, grain), recadré pour couvrir toute la carte
    var f = res.fond, ech = Math.max(L / f.naturalWidth, H / f.naturalHeight);
    g.drawImage(f, (L - f.naturalWidth * ech) / 2, (H - f.naturalHeight * ech) / 2, f.naturalWidth * ech, f.naturalHeight * ech);

    // En-tête comme l'affiche : FLORE en soleil à gauche, « Samedi 17 avril 2027 » écrit à la main à droite, horaires en soleil
    var lh = carre ? 8 : 10, lw = lh * res.logo.width / res.logo.height, yh = o + m;
    g.drawImage(res.logo, o + m, yh, lw, lh);
    var u = carre ? 3.9 : 4.8;                        // hauteur de référence de l'écriture
    var mots = [['samedi', u], ['17', u * 1.15], ['avril', u * .86], ['2027', u]], esp = u * .42;
    var largeur = mots.reduce(function (t, w) { var im = res.mots[w[0]]; return t + w[1] * im.width / im.height; }, 0) + esp * (mots.length - 1);
    var x = o + F.l - m - largeur, base = yh + (carre ? 5.6 : 6.9);
    mots.forEach(function (w) { var im = res.mots[w[0]], l = w[1] * im.width / im.height; g.drawImage(im, x, base - w[1], l, w[1]); x += l + esp; });
    var hh = carre ? 2.5 : 3.1, hw = hh * res.mots.horaires.width / res.mots.horaires.height;
    g.drawImage(res.mots.horaires, o + F.l - m - hw, base + (carre ? 1.6 : 2), hw, hh);

    // Zone utile : entre l'en-tête et la fente du socle
    var haut = yh + lh + (carre ? 3.5 : 5), bas = o + F.h - ZONE_SOCLE;
    // A6 : QR à gauche, centré dans la hauteur utile. Carré : taille et position fixées après le texte.
    var qr = carre ? { c: 0 } : { c: Math.min(56, bas - haut) };
    if (!carre) { qr.x = o + m; qr.y = haut + (bas - haut - qr.c) / 2; }

    g.textAlign = carre ? 'center' : 'left'; g.textBaseline = 'alphabetic';
    var xt = carre ? o + F.l / 2 : qr.x + qr.c + 6, lt = carre ? F.l - 2 * m : o + F.l - m - xt;
    // Hiérarchie pensée pour la sécurité : ce que le visiteur cherche (allergènes) passe avant le nom,
    // déjà visible sur l'enseigne du stand. Le nom reste là pour vérifier qu'on scanne le bon stand.
    function ajuster(texte, poids, taille, maxL, mini) {
      var l;
      do { g.font = poids + ' ' + taille + 'px Telegraf'; l = couper(g, texte, lt); taille -= .2; }
      while ((l.length > maxL || l.some(function (x) { return g.measureText(x).width > lt; })) && taille > mini);
      return { l: l, t: taille + .2, p: poids };
    }
    // Coupure choisie (jamais un mot seul en fin de bloc) ; la taille baisse jusqu'à ce que chaque ligne tienne
    function lignesFixes(l, poids, taille) {
      do { g.font = poids + ' ' + taille + 'px Telegraf'; taille -= .2; }
      while (l.some(function (x) { return g.measureText(x).width > lt; }) && taille > 3.5);
      return { l: l, t: taille + .2, p: poids };
    }
    var blocs = [
      { c: SOLEIL, a: { l: ['SCANNEZ POUR VOIR'], t: carre ? 3 : 3.6, p: '800' }, apres: carre ? 1.4 : 2.2 },
      { c: '#FFFFFF', a: carre ? ajuster('Allergènes, composition, prix', '800', 5.4, 2, 3.5) : lignesFixes(['Allergènes,', 'composition', 'et prix'], '800', 8.6), apres: carre ? 3.2 : 5.5, filet: true },
    ];
    if (c.emplacement) blocs.push({ c: SOLEIL, a: { l: ['STAND ' + String(c.emplacement).toUpperCase()], t: carre ? 2.6 : 3, p: '800' }, apres: carre ? 1 : 1.4 });
    blocs.push({ c: '#FFFFFF', a: ajuster(c.nom, '600', carre ? 4 : 5.4, 2, 2.8), apres: 0 });
    var hBloc = blocs.reduce(function (h, b) { return h + b.a.l.length * b.a.t * 1.12 + b.apres; }, 0);
    if (carre) {
      // QR le plus grand possible (44 mm au plus), puis QR + texte centrés ensemble dans la zone utile
      qr.c = Math.min(44, bas - haut - 3 - hBloc - 2);
      var bloc = qr.c + 3 + hBloc;
      qr.x = o + (F.l - qr.c) / 2; qr.y = haut + (bas - haut - bloc) / 2;
    }
    g.fillStyle = '#FFFFFF'; arrondi(g, qr.x, qr.y, qr.c, qr.c, 2.5); g.fill();
    if (avecQr) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); window.FLORE_QR.dessiner(g, c.url, Math.round(qr.x * k), Math.round(qr.y * k), Math.round(qr.c * k), NUIT, null); g.restore(); }
    var y = carre ? qr.y + qr.c + 3 : haut + (bas - haut - hBloc) / 2;
    g.shadowColor = 'rgba(8, 24, 50, .25)'; g.shadowBlur = .8 * k; g.shadowOffsetY = .15 * k;
    blocs.forEach(function (b) {
      g.fillStyle = b.c; g.font = b.a.p + ' ' + b.a.t + 'px Telegraf';
      b.a.l.forEach(function (x) { y += b.a.t * 1.12; g.fillText(x, xt, y - b.a.t * .2); });
      if (b.filet) {
        // filet fin : sépare « quoi faire » de « chez qui »
        var fl = carre ? 14 : 18, fx = carre ? xt - fl / 2 : xt, fy = y + b.apres / 2;
        g.save(); g.shadowColor = 'transparent'; g.fillStyle = 'rgba(255, 255, 255, .45)'; g.fillRect(fx, fy - .15, fl, .3); g.restore();
      }
      y += b.apres;
    });
    g.shadowColor = 'transparent';
    return { qr: qr, L: L, H: H };
  }
  function arrondi(g, x, y, l, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + l, y, x + l, y + h, r); g.arcTo(x + l, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + l, y, r); g.closePath();
  }
  function couper(g, texte, largeur) {
    var mots = String(texte).split(/\s+/), l = [], cur = '';
    mots.forEach(function (m) {
      var essai = cur ? cur + ' ' + m : m;
      if (g.measureText(essai).width <= largeur || !cur) cur = essai; else { l.push(cur); cur = m; }
    });
    if (cur) l.push(cur);
    return l;
  }
  function espace(g, texte, x, y, pas) {
    for (var i = 0; i < texte.length; i++) { g.fillText(texte[i], x, y); x += g.measureText(texte[i]).width + pas; }
  }
  // ------------------------------------------------------------------ PDF pour l'imprimeur
  async function pdf(liste, fmt, res, progression) {
    await chargerJsPdf();
    var F = FORMATS[fmt], L = F.l + 2 * FOND_PERDU, H = F.h + 2 * FOND_PERDU;
    var doc = new window.jspdf.jsPDF({ unit: 'mm', format: [L, H], orientation: L > H ? 'landscape' : 'portrait', compress: true });
    var cv = document.createElement('canvas');
    for (var i = 0; i < liste.length; i++) {
      if (i) doc.addPage([L, H], L > H ? 'landscape' : 'portrait');
      var c = liste[i], d = dessiner(cv, c, fmt, res, false, PX_MM);
      doc.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, L, H, undefined, 'FAST');
      // QR code en vectoriel : net à toutes les tailles d'impression
      var q = window.FLORE_QR.matrice(c.url), t = d.qr.c / (q.taille + 8);
      doc.setFillColor(14, 30, 61);
      for (var r = 0; r < q.taille; r++) {
        for (var col = 0; col < q.taille; col++) {
          if (!q.modules[r][col]) continue;
          var debut = col; while (col + 1 < q.taille && q.modules[r][col + 1]) col++;
          doc.rect(d.qr.x + (debut + 4) * t, d.qr.y + (r + 4) * t, (col - debut + 1) * t + .01, t + .01, 'F');
        }
      }
      if (progression) progression(i + 1, liste.length);
      if (i % 5 === 4) await new Promise(function (ok) { setTimeout(ok, 0); });
    }
    return doc.output('blob');
  }
  function telecharger(blob, nom) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  // ------------------------------------------------------------------ Vue
  async function rendre(zone, E) {
    var fmt = localStorage.getItem('flore-cartes-format');
    if (!FORMATS[fmt]) fmt = 'a6';
    var liste = cartes(E), prets = liste.filter(function (c) { return c.pret; });
    zone.innerHTML = '<div class="titre-vue"><h1>Cartes de stand</h1><p>Une carte par exposant : le QR code de sa fiche, son nom, l\'univers FLORE. ' +
      'Tout vient de la base au moment où vous ouvrez cette page : faites le PDF au dernier moment, il sera à jour.</p></div>' +
      (liste.length ? '<section class="bloc cartes-barre">' +
        '<div class="cartes-etat"><b>' + prets.length + ' carte' + (prets.length > 1 ? 's' : '') + ' prête' + (prets.length > 1 ? 's' : '') + ' sur ' + liste.length + '</b>' +
          '<span class="histo">Prête = fiche en ligne sur le site et emplacement attribué. Les autres mèneraient à une page vide ou n\'auraient pas de numéro de stand.</span></div>' +
        '<div class="cartes-actions"><label class="histo" for="cartes-format">Format</label><select id="cartes-format">' +
          Object.keys(FORMATS).map(function (k) { return '<option value="' + k + '"' + (k === fmt ? ' selected' : '') + '>' + esc(FORMATS[k].nom) + '</option>'; }).join('') + '</select>' +
          '<button type="button" class="btn" id="cartes-pdf"' + (prets.length ? '' : ' disabled') + '>PDF des cartes prêtes (' + prets.length + ')</button>' +
          '<button type="button" class="btn sec" id="cartes-pdf-tout">PDF de toutes (' + liste.length + ')</button></div>' +
        '<p class="histo" id="cartes-msg" aria-live="polite">Pour l\'imprimeur : une carte par page, format fini ' + FORMATS[fmt].l + ' × ' + FORMATS[fmt].h + ' mm + 3 mm de fond perdu, QR code vectoriel. Pelliculage mat conseillé.</p></section>' +
        '<div class="cartes-grille ' + fmt + '">' + liste.map(function (c, i) {
          return '<figure class="carte-stand' + (c.pret ? '' : ' a-finir') + '"><canvas data-i="' + i + '" aria-label="Carte de ' + esc(c.nom) + '"></canvas>' +
            '<figcaption><b>' + esc(c.nom) + '</b>' + (c.pret ? '<span class="tag vert">Prête</span>' : '<span class="tag manque">' + esc(c.manque.join(', ')) + '</span>') +
            '<a class="lien" href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(c.url.replace(/^https:\/\//, '')) + '</a></figcaption></figure>';
        }).join('') + '</div>'
        : '<div class="vide">Aucun exposant dans le parcours pour le moment. Les cartes apparaîtront ici dès qu\'il y en aura.</div>');
    if (!liste.length) return;
    var res;
    try { res = await preparer(); } catch (e) { zone.querySelector('#cartes-msg').textContent = e.message; return; }
    zone.querySelectorAll('canvas[data-i]').forEach(function (cv) { dessiner(cv, liste[+cv.dataset.i], fmt, res, true, 4); });
    zone.querySelector('#cartes-format').addEventListener('change', function (ev) { localStorage.setItem('flore-cartes-format', ev.target.value); rendre(zone, E); });
    var msg = zone.querySelector('#cartes-msg');
    var lancer = async function (bouton, l, nom) {
      var b = zone.querySelectorAll('.cartes-actions button'); b.forEach(function (x) { x.disabled = true; });
      try {
        var blob = await pdf(l, fmt, res, function (n, t) { msg.textContent = 'Préparation : carte ' + n + ' sur ' + t + '…'; });
        telecharger(blob, nom + '-' + fmt + '.pdf');
        msg.textContent = 'PDF téléchargé : ' + l.length + ' carte' + (l.length > 1 ? 's' : '') + '. Envoyez-le tel quel à l\'imprimeur.';
      } catch (e) { msg.textContent = e.message || 'Le PDF n\'a pas pu être fabriqué.'; }
      b.forEach(function (x) { x.disabled = false; }); if (!prets.length) zone.querySelector('#cartes-pdf').disabled = true;
    };
    zone.querySelector('#cartes-pdf').addEventListener('click', function (ev) { lancer(ev.target, prets, 'flore-cartes-stand'); });
    zone.querySelector('#cartes-pdf-tout').addEventListener('click', function (ev) { lancer(ev.target, liste, 'flore-cartes-stand-toutes'); });
  }

  window.FLORE_CARTES = { rendre: rendre, cartes: cartes, dessiner: dessiner, preparer: preparer, FORMATS: FORMATS };
})();
