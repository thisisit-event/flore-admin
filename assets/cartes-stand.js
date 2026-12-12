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
      new Promise(function (ok, ko) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ko(new Error('Logo FLORE indisponible')); }; i.src = 'assets/logo-flore-blanc.png'; })
    ]).then(function (r) { return { logo: r[2] }; });
    pret.catch(function () { pret = null; });
    return pret;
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
  // avecQr : false pour le PDF (le QR code y est posé en vectoriel par-dessus)
  function dessiner(cv, c, fmt, res, avecQr, pxmm) {
    var F = FORMATS[fmt], L = F.l + 2 * FOND_PERDU, H = F.h + 2 * FOND_PERDU, k = pxmm;
    cv.width = Math.round(L * k); cv.height = Math.round(H * k);
    var g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
    var o = FOND_PERDU; // origine du format fini
    var carre = fmt === 'carre';
    var bande = carre ? 17 : 21;
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, L, H);
    // Bandeau de nuit avec du grain, filet soleil
    var yb = o + F.h - bande;
    g.fillStyle = NUIT; g.fillRect(0, yb, L, H - yb);
    grain(g, 0, yb, L, H - yb, k);
    g.fillStyle = SOLEIL; g.fillRect(0, yb, L, 1.1);
    var lh = carre ? 7 : 8.5, lw = lh * res.logo.naturalWidth / res.logo.naturalHeight;
    g.drawImage(res.logo, o + 7, yb + (bande - lh) / 2 + .5, lw, lh);
    g.fillStyle = NUIT_TEXTE; g.textBaseline = 'middle'; g.textAlign = 'right';
    g.font = '400 ' + (carre ? 2.7 : 3.1) + 'px Telegraf';
    if (carre && c.emplacement) {
      g.fillStyle = SOLEIL; g.font = '800 3.4px Telegraf'; g.fillText('STAND ' + String(c.emplacement).toUpperCase(), o + F.l - 7, yb + bande / 2 - 1.9);
      g.fillStyle = NUIT_TEXTE; g.font = '400 2.5px Telegraf'; g.fillText('Samedi 17 avril 2027 · Ainterexpo', o + F.l - 7, yb + bande / 2 + 2.4);
    } else if (carre) { g.fillText('Samedi 17 avril 2027', o + F.l - 7, yb + bande / 2 - 1.6); g.fillText('Ainterexpo, Bourg-en-Bresse', o + F.l - 7, yb + bande / 2 + 2.2); }
    else g.fillText('Samedi 17 avril 2027 · Ainterexpo, Bourg-en-Bresse', o + F.l - 7, yb + bande / 2 + .5);

    var qr = carre ? { x: o + (F.l - 50) / 2, y: o + 5, c: 50 } : { x: o + 5, y: o + (F.h - bande - 63) / 2, c: 63 };
    if (avecQr) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); window.FLORE_QR.dessiner(g, c.url, Math.round(qr.x * k), Math.round(qr.y * k), Math.round(qr.c * k), NUIT, '#FFFFFF'); g.restore(); }

    g.textAlign = carre ? 'center' : 'left'; g.textBaseline = 'alphabetic';
    var xt = carre ? o + F.l / 2 : qr.x + qr.c + 3, lt = carre ? F.l - 14 : o + F.l - 7 - xt;
    // Nom : le plus grand possible, 3 lignes au plus (2 en carré)
    var maxL = carre ? 2 : 3, t = carre ? 7.5 : 10.5, lignes;
    do { g.font = '800 ' + t + 'px Telegraf'; lignes = couper(g, c.nom, lt); t -= .25; } while ((lignes.length > maxL || lignes.some(function (l) { return g.measureText(l).width > lt; })) && t > 4);
    t += .25;
    var hNom = lignes.length * t * 1.04;
    var phrase = carre ? ['Allergènes, composition, prix : scannez'] : ['Allergènes, composition, prix :', 'scannez le QR code'];
    var tp = carre ? 3.1 : 3.9, hStand = c.emplacement ? (carre ? 0 : 7) : 0;
    var bloc = hStand + hNom + 4 + phrase.length * tp * 1.3 + (carre ? 0 : 6);
    var y = carre ? qr.y + qr.c + 1 : o + (F.h - bande - bloc) / 2;
    if (c.emplacement && !carre) {
      g.fillStyle = MARINE; g.font = '800 3.1px Telegraf';
      espace(g, 'STAND ' + String(c.emplacement).toUpperCase(), xt, y + 3.1, .35);
      y += hStand;
    }
    g.fillStyle = ENCRE; g.font = '800 ' + t + 'px Telegraf';
    lignes.forEach(function (l) { y += t * 1.04; g.fillText(l, xt, y - t * .18); });
    y += 4;
    g.fillStyle = ENCRE; g.font = '400 ' + tp + 'px Telegraf';
    phrase.forEach(function (l) { y += tp * 1.3; g.fillText(l, xt, y - tp * .3); });
    if (!carre) {
      y += 5;
      var adr = c.url.replace(/^https:\/\//, '').replace(/\/$/, ''), ta = 2.5;
      g.font = '400 ' + ta + 'px Telegraf';
      while (g.measureText(adr).width > lt && ta > 1.6) { ta -= .1; g.font = '400 ' + ta + 'px Telegraf'; }
      g.fillStyle = DOUX; g.fillText(adr, xt, y);
    }
    return { qr: qr, L: L, H: H };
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
  // Grain discret (la matière FLORE), reproductible d'une carte à l'autre
  var motif = null;
  function grain(g, x, y, l, h, k) {
    if (!motif) {
      var t = document.createElement('canvas'); t.width = t.height = 160;
      var c = t.getContext('2d'), d = c.createImageData(160, 160), s = 7;
      for (var i = 0; i < d.data.length; i += 4) { s = (s * 16807) % 2147483647; var v = s % 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = v < 40 ? 22 : 0; }
      c.putImageData(d, 0, 0); motif = t;
    }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = g.createPattern(motif, 'repeat'); g.fillRect(x * k, y * k, l * k, h * k);
    g.restore();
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
      doc.setFillColor(255, 255, 255); doc.rect(d.qr.x, d.qr.y, d.qr.c, d.qr.c, 'F');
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

  window.FLORE_CARTES = { rendre: rendre, cartes: cartes, dessiner: dessiner, FORMATS: FORMATS };
})();
