// FLORE QG · Recrutement des bénévoles (rubrique « equipes ») : une série de stories prêtes à publier (couverture,
// missions, ce que tu y gagnes, trois étapes) et, pour chaque poste à pourvoir, sa propre story. Demande de Morgan du
// 12/12/2026, visuels refaits le 21/12/2026 dans le style FLORE (fond bleu à grain de l'affiche, marguerites, Telegraf).
// Lit les tables communes postes, affectations, equipes, parametres et la médiathèque (photo d'équipe) ; écrit seulement
// le besoin d'un poste (droit d'écriture de la rubrique, la base décide). Les visuels sont dessinés dans le navigateur
// (canvas) : rien n'est envoyé ni publié d'ici.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t) { if (UI && UI.toast) UI.toast(m, { type: t }); }

  var JOURS = [['vendredi', 'Vendredi 16 avril', 'Montage'], ['samedi', 'Samedi 17 avril', 'Jour J'], ['dimanche', 'Dimanche 18 avril', 'Dimanche']];
  var LIEN = 'flore-festival.fr/benevoles';
  // Postes tenus par des pros ou des partenaires : jamais proposés aux bénévoles
  var PAS_BENEVOLE = /event manager|régie générale|pc organisation/i;
  var R = { ouverte: false, ctx: null, postes: [], aff: [], eq: [], ouvertes: null, jour: '', tous: false, serie: null, serieCle: '' };
  function ecriture() { return !!(R.ctx && R.ctx.ecriture); }
  function hm(t) { var s = String(t || '').slice(0, 5).split(':'); return s.length < 2 ? '' : s[0] === '00' && s[1] === '00' ? 'minuit' : Number(s[0]) + ' h' + (s[1] !== '00' ? ' ' + s[1] : ''); }
  function jourLib(j, i) { for (var k = 0; k < JOURS.length; k++) if (JOURS[k][0] === j) return JOURS[k][i == null ? 1 : i]; return j; }
  function pris(p) { return R.aff.filter(function (a) { return a.poste_id === p.id; }).length; }
  function manque(p) { return Math.max(0, (p.besoin || 0) - pris(p)); }
  // Même règle que Bénévoles et l'Organigramme (postes.pour) : un seul chiffre partout
  function benevole(p) { return window.FLORE_EQUIPE ? window.FLORE_EQUIPE.benevole(p) : !PAS_BENEVOLE.test(p.nom); }
  // Le démontage se fait le samedi soir, jamais le dimanche : aucun visuel ne propose un créneau du dimanche
  function aPublier(p) { return benevole(p) && p.jour !== 'dimanche' && manque(p) > 0; }
  function nomEq(id) { var e = R.eq.filter(function (x) { return x.id === id; })[0]; return e ? e.nom : ''; }

  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('postes').select('*').order('jour').order('debut').limit(2000),
      c.from('affectations').select('poste_id').limit(10000),
      c.from('equipes').select('id,nom').limit(200),
      c.from('parametres').select('demandes_acces_ouvertes').maybeSingle()
    ]);
    if (r[0].error) throw r[0].error;
    R.postes = r[0].data || []; R.aff = r[1].data || []; R.eq = r[2].data || [];
    R.ouvertes = r[3].error ? null : !!(r[3].data && r[3].data.demandes_acces_ouvertes);
  }

  // ---------- Écran ----------
  function ligne(p) {
    var m = manque(p), n = pris(p), dim = p.jour === 'dimanche';
    return '<li class="rc-l' + (m ? '' : ' rc-plein') + '"><div class="rc-l-qui"><b>' + esc(p.nom) + '</b><small>' + esc(jourLib(p.jour)) + ' · ' + hm(p.debut) + ' à ' + hm(p.fin) + (nomEq(p.equipe_id) ? ' · ' + esc(nomEq(p.equipe_id)) : '') + '</small></div>' +
      '<div class="rc-l-n">' + (m ? '<span><b>' + m + '</b> à trouver</span>' : '<span class="tag vert">Complet</span>') + '<small>' + n + ' sur ' + p.besoin + '</small></div>' +
      '<div class="rc-l-act">' + (ecriture() ? '<span class="rc-pm"><button type="button" data-rc="moins" data-id="' + p.id + '" aria-label="Une place de moins pour ' + esc(p.nom) + '">−</button><button type="button" data-rc="plus" data-id="' + p.id + '" aria-label="Une place de plus pour ' + esc(p.nom) + '">+</button></span>' : '') +
      (m && !dim && benevole(p) ? '<button type="button" class="btn petit" data-rc="story" data-id="' + p.id + '">Story du poste</button>' : '') + '</div></li>';
  }
  function carteSerie(v, i) {
    return '<figure class="rc-v">' + (v.url ? '<button type="button" class="rc-v-img" data-rc="voir" data-i="' + i + '" aria-label="Agrandir la story ' + esc(v.titre) + '"><img src="' + v.url + '" alt="" width="1080" height="1920"></button>' : '<div class="rc-v-img rc-v-vide"></div>') +
      '<figcaption><b>' + esc(v.titre) + '</b>' + (v.url ? '<a class="btn petit" href="' + v.url + '" download="' + esc(v.fichier) + '">Télécharger</a>' : '<span class="rc-v-att">Préparation…</span>') + '</figcaption></figure>';
  }
  function serieHtml() {
    var S = R.serie || MODELES.map(function (m) { return { titre: m.titre }; });
    return '<div class="rc-galerie">' + S.map(carteSerie).join('') + '</div>';
  }
  function rendre() {
    var z = document.getElementById('rc-vue'); if (!z || !R.ouverte) return;
    var B = R.postes.filter(function (p) { return R.tous || benevole(p); });
    // Les chiffres du haut suivent les stories : sans le dimanche, qui reste à revoir
    var BS = B.filter(function (p) { return p.jour !== 'dimanche'; }), dim = B.filter(function (p) { return p.jour === 'dimanche'; }).reduce(function (s, p) { return s + manque(p); }, 0);
    var tot = BS.reduce(function (s, p) { return s + (p.besoin || 0); }, 0), ok = BS.reduce(function (s, p) { return s + Math.min(p.besoin || 0, pris(p)); }, 0);
    var statut = R.ouvertes === null ? '' : R.ouvertes
      ? '<span class="rc-statut rc-statut-ok">Le formulaire est ouvert : ' + LIEN + '</span>'
      : '<a class="rc-statut rc-statut-non" href="/demandes">Le formulaire est fermé. Ouvre-le dans Demandes d’accès avant de publier.</a>';
    var h = '<div class="titre-vue"><h1>Recrutement</h1><p>Les stories pour trouver les bénévoles, et les postes encore à pourvoir.</p></div>' +
      '<section class="eq-bloc rc-serie"><div class="eq-bloc-t"><h2>Stories de recrutement</h2><span class="tag">1080 × 1920</span>' +
      '<button type="button" class="btn" data-rc="tout"' + (R.serie && R.serie.every(function (v) { return v.url; }) ? '' : ' disabled') + '>Tout télécharger</button></div>' +
      serieHtml() +
      '<p class="eq-note">Rien n\'est publié d\'ici. Télécharge, vérifie, puis publie depuis Instagram en posant le lien sur le cadre prévu en bas. Les chiffres suivent les postes ci-dessous.</p></section>' +
      '<div class="rc-tete"><div class="rc-chiffre"><b>' + (tot - ok) + '</b><span>places à pourvoir</span></div><div class="rc-chiffre"><b>' + ok + '</b><span>pourvues sur ' + tot + '</span></div>' +
      (dim ? '<div class="rc-chiffre rc-chiffre-dim"><b>' + dim + '</b><span>le dimanche, à revoir</span></div>' : '') + statut + '</div>' +
      '<div class="rc-filtres"><div class="eq-chips"><button type="button" data-rc="jour" data-v=""' + (R.jour ? '' : ' aria-pressed="true"') + '>Tous les jours</button>' +
      JOURS.map(function (j) { var n = B.filter(function (p) { return p.jour === j[0]; }).reduce(function (s, p) { return s + manque(p); }, 0);
        return n || R.jour === j[0] ? '<button type="button" data-rc="jour" data-v="' + j[0] + '"' + (R.jour === j[0] ? ' aria-pressed="true"' : '') + '>' + j[2] + ' <b>' + n + '</b></button>' : ''; }).join('') + '</div>' +
      '<label class="rc-case"><input type="checkbox" data-rc="tous"' + (R.tous ? ' checked' : '') + '> Voir aussi les postes tenus par des pros</label></div>';
    JOURS.filter(function (j) { return !R.jour || R.jour === j[0]; }).forEach(function (j) {
      var L = B.filter(function (p) { return p.jour === j[0]; });
      if (!L.length) return;
      h += '<section class="eq-bloc"><div class="eq-bloc-t"><h2>' + esc(j[1]) + '</h2><span class="tag">' + esc(j[2]) + '</span></div>' +
        (j[0] === 'dimanche' ? '<p class="rc-alerte">Pas de story pour le dimanche : le démontage a lieu le samedi soir, de 22 h à minuit. Ces créneaux sont à revoir.</p>' : '') +
        '<ul class="rc-liste">' + L.map(ligne).join('') + '</ul></section>';
    });
    var f = document.activeElement && document.activeElement.closest && document.activeElement.closest('[data-rc]');
    var cle = f ? f.getAttribute('data-rc') + '|' + (f.getAttribute('data-id') || f.getAttribute('data-v') || f.getAttribute('data-i') || '') : '';
    z.innerHTML = h;
    if (cle) { var n = [].slice.call(z.querySelectorAll('[data-rc]')).filter(function (x) { return x.getAttribute('data-rc') + '|' + (x.getAttribute('data-id') || x.getAttribute('data-v') || x.getAttribute('data-i') || '') === cle; })[0]; if (n) n.focus(); }
  }

  // ---------- Dessin des stories (1080 × 1920) ----------
  var W = 1080, H = 1920, M = 84, MAX = W - 2 * M;
  var BLANC = '#FFFFFF', LIME = '#DAEF52';
  var TG = 'Telegraf, Inter, sans-serif';
  var res = null;
  function image(src, cors) {
    return new Promise(function (ok) { var i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; });
  }
  // Photo d'équipe : lue dans la médiathèque (jamais écrite dans le code) ; sans droit de lecture, la couverture s'en passe
  async function photoEquipe() {
    try {
      var r = await api.client.from('mediatheque').select('url').eq('categorie', 'photos').is('corbeille_le', null).ilike('titre', '%équipe%').not('url', 'is', null).order('ordre').limit(1);
      var u = !r.error && r.data && r.data[0] && r.data[0].url;
      return u ? await image(u, true) : null;
    } catch (e) { return null; }
  }
  function ressources() {
    if (res) return res;
    var f = [new FontFace('Telegraf', 'url(assets/fonts/telegraf-ultrabold.woff2)', { weight: '800' }), new FontFace('Telegraf', 'url(assets/fonts/telegraf-regular.woff2)', { weight: '400' })];
    res = Promise.all([
      Promise.all(f.map(function (x) { return x.load().then(function (y) { document.fonts.add(y); }); })).catch(function () { /* police système */ }),
      image('assets/affiche/fond.jpg'), image('assets/affiche/marguerites.webp'), image('assets/logo-flore-blanc.png'), photoEquipe()
    ]).then(function (r) { return { fond: r[1], fleurs: r[2], logo: r[3], photo: r[4] }; });
    return res;
  }
  function couvrir(x, img, dx, dy, dw, dh, fx, fy) {
    var s = Math.max(dw / img.width, dh / img.height), sw = dw / s, sh = dh / s;
    var sx = Math.max(0, Math.min(img.width - sw, img.width * fx - sw / 2)), sy = Math.max(0, Math.min(img.height - sh, img.height * fy - sh / 2));
    x.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }
  function rond(x, a, b, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h); }
  function police(x, poids, taille, esp) { x.font = poids + ' ' + taille + 'px ' + TG; if ('letterSpacing' in x) x.letterSpacing = (esp || 0) + 'px'; }
  function lignes(x, texte, larg) {
    if (String(texte).indexOf('\n') >= 0) return String(texte).split('\n').reduce(function (a, t) { return a.concat(lignes(x, t, larg)); }, []);
    var mots = String(texte).split(' '), L = [], cur = '';
    mots.forEach(function (m) { var t = cur ? cur + ' ' + m : m; if (x.measureText(t).width > larg && cur) { L.push(cur); cur = m; } else cur = t; });
    if (cur) L.push(cur);
    // Pas de mot seul en dernière ligne quand on peut l'éviter
    if (L.length > 1 && L[L.length - 1].indexOf(' ') < 0) { var av = L[L.length - 2].split(' '); if (av.length > 2) { var t2 = av.pop() + ' ' + L[L.length - 1]; if (x.measureText(t2).width <= larg) { L[L.length - 2] = av.join(' '); L[L.length - 1] = t2; } } }
    return L;
  }
  function fond(x, R0) {
    if (R0.fond) couvrir(x, R0.fond, 0, 0, W, H, 0.5, 0.5); else { x.fillStyle = '#2E7FB8'; x.fillRect(0, 0, W, H); }
    // Voile marine léger en haut et en bas : plus de contraste sous le texte, la couleur FLORE reste au centre
    var g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(21,57,91,.28)'); g.addColorStop(.3, 'rgba(21,57,91,.06)'); g.addColorStop(.62, 'rgba(21,57,91,.06)'); g.addColorStop(1, 'rgba(21,57,91,.5)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  function fleurs(x, R0, cx, cy, h, rot) {
    if (!R0.fleurs) return;
    var w = h * R0.fleurs.width / R0.fleurs.height;
    x.save(); x.translate(cx, cy); x.rotate((rot || 0) * Math.PI / 180);
    x.shadowColor = 'rgba(10,30,55,.35)'; x.shadowBlur = 40; x.shadowOffsetY = 16;
    x.drawImage(R0.fleurs, -w / 2, -h / 2, w, h); x.restore();
  }
  function logo(x, R0) { if (R0.logo) x.drawImage(R0.logo, M, 196, 230, 230 * R0.logo.height / R0.logo.width); }
  function surtitre(x, t, y) {
    var taille = 30; police(x, 800, taille, 4);
    while (taille > 20 && x.measureText(t.toUpperCase()).width > MAX) { taille -= 2; police(x, 800, taille, 3); }
    x.fillStyle = LIME; x.fillText(t.toUpperCase(), M, y);
  }
  // Titre sur plusieurs lignes, interligne serré (0,9) ; la taille baisse jusqu'à ce que chaque ligne tienne.
  // L = [[texte, couleur]] ; y = haut du bloc ; renvoie le bas du bloc.
  function titre(x, L, y, taille) {
    var t = taille;
    function regle() { police(x, 800, t, -t * 0.02); }
    regle();
    while (t > 64 && L.some(function (l) { return x.measureText(l[0]).width > MAX; })) { t -= 4; regle(); }
    var lh = t * 0.9, b = y + t * 0.74;
    L.forEach(function (l, i) { x.fillStyle = l[1] || BLANC; x.fillText(l[0], M, b + i * lh); });
    return b + (L.length - 1) * lh + t * 0.16;
  }
  function texte(x, t, y, o) {
    o = o || {}; police(x, o.poids || 400, o.taille || 44, o.esp || 0);
    var L = lignes(x, t, o.max || MAX), lh = o.lh || (o.taille || 44) * 1.22, b = y + (o.taille || 44) * 0.74;
    x.fillStyle = o.couleur || BLANC;
    L.forEach(function (l, i) { x.fillText(l, o.x || M, b + i * lh); });
    return b + (L.length - 1) * lh + (o.taille || 44) * 0.26;
  }
  // Cadre du sticker lien d'Instagram, avec l'adresse écrite en clair dessous (la story marche même sans sticker)
  function appel(x, y, label) {
    police(x, 800, 42, 0); x.fillStyle = LIME; x.fillText(label, M, y + 31);
    var by = y + 58, bw = 600, bh = 120;
    rond(x, M, by, bw, bh, 60); x.fillStyle = 'rgba(255,255,255,.08)'; x.fill(); x.lineWidth = 4; x.strokeStyle = LIME; x.stroke();
    police(x, 400, 34, 0); x.fillStyle = BLANC; x.fillText(LIEN, M, by + bh + 50);
  }
  function grain(x) {
    var d = x.getImageData(0, 0, W, H), a = d.data;
    for (var i = 0; i < a.length; i += 4) { var n = (Math.random() - 0.5) * 12; a[i] += n; a[i + 1] += n; a[i + 2] += n; }
    x.putImageData(d, 0, 0);
  }
  function toile() { var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d'); x.textAlign = 'left'; x.textBaseline = 'alphabetic'; return { c: c, x: x }; }
  // Les marguerites signent chaque story en bas à droite ; plus bas quand le texte descend plus loin (bas = true)
  async function story(dessin, bas) {
    var R0 = await ressources(), t = toile();
    fond(t.x, R0); logo(t.x, R0);
    dessin(t.x, R0);
    if (bas) fleurs(t.x, R0, 930, 2040, 1000, 10); else fleurs(t.x, R0, 870, 1930, 1000, 10);
    grain(t.x);
    return t.c;
  }

  // Chiffres lus dans les postes (hors dimanche, hors postes tenus par des pros)
  function chiffres() {
    var P = R.postes.filter(aPublier), fam = {};
    P.forEach(function (p) {
      var k = nomEq(p.equipe_id) || 'Autres missions';
      fam[k] = fam[k] || { n: 0, jours: {} }; fam[k].n += manque(p); fam[k].jours[p.jour] = 1;
    });
    var L = Object.keys(fam).map(function (k) { return { nom: k, n: fam[k].n, jours: fam[k].jours }; }).sort(function (a, b) { return b.n - a.n; });
    return { total: P.reduce(function (s, p) { return s + manque(p); }, 0), familles: L };
  }
  function joursLib(j) { return j.vendredi && j.samedi ? 'Vendredi et samedi' : j.vendredi ? 'Vendredi, montage' : 'Samedi, jour J'; }

  var MODELES = [
    { cle: 'couverture', titre: 'Fais FLORE avec nous', dessin: function (x, R0, C) {
      surtitre(x, 'Samedi 17 avril 2027 · Bourg-en-Bresse', 470);
      var y = titre(x, [['Fais'], ['FLORE'], ['avec nous.', LIME]], 512, 176);
      y = texte(x, 'On cherche ' + C.total + ' bénévole' + (C.total > 1 ? 's' : '') + ' pour le premier festival sans gluten et sans lactose.', y + 44, { taille: 44, lh: 54 });
      if (R0.photo) {
        var py = y + 50, ph = 1440 - py;
        x.save(); x.shadowColor = 'rgba(10,30,55,.4)'; x.shadowBlur = 36; x.shadowOffsetY = 14; rond(x, M, py, MAX, ph, 24); x.fillStyle = '#15395B'; x.fill(); x.restore();
        x.save(); rond(x, M, py, MAX, ph, 24); x.clip(); couvrir(x, R0.photo, M, py, MAX, ph, 0.5, 0.6); x.restore();
      }
      appel(x, 1500, 'Demande ton accès');
    } },
    { cle: 'missions', titre: 'Choisis ta mission', bas: true, dessin: function (x, R0, C) {
      surtitre(x, 'Bénévoles · FLORE 2027', 470);
      var y = titre(x, [['Choisis'], ['ta mission.', LIME]], 512, 168);
      y = texte(x, C.total + ' places à prendre,\nle vendredi 16 et le samedi 17 avril 2027.', y + 40, { taille: 42, lh: 52 });
      var F = C.familles.slice(0, 6), ry = y + 46, rh = 100;
      F.forEach(function (f, i) {
        var t = ry + i * rh;
        x.fillStyle = 'rgba(255,255,255,.32)'; x.fillRect(M, t, MAX, 2);
        police(x, 800, 66, -1); x.fillStyle = LIME; x.fillText(String(f.n), M, t + 74);
        police(x, 800, 44, -0.5); x.fillStyle = BLANC; x.fillText(f.nom, M + 150, t + 50);
        police(x, 400, 30, 0); x.fillStyle = 'rgba(255,255,255,.8)'; x.fillText(joursLib(f.jours), M + 150, t + 86);
      });
      x.fillStyle = 'rgba(255,255,255,.32)'; x.fillRect(M, ry + F.length * rh, MAX, 2);
      appel(x, Math.max(1500, ry + F.length * rh + 44), 'Demande ton accès');
    } },
    { cle: 'ce-que-tu-y-gagnes', titre: 'Ton festival, à ta façon', bas: true, dessin: function (x) {
      surtitre(x, 'Comment ça se passe', 470);
      var y = titre(x, [['Ton festival,'], ['à ta façon.', LIME]], 512, 150) + 34;
      [['01', 'Tes envies de missions', 'Tu nous dis ce qui te plaît, on construit l\'équipe avec ça.'],
       ['02', 'Tes moments', 'Tu choisis quand tu es là : avant le festival, le jour J, ou les deux.'],
       ['03', 'Un cadre clair', 'Une convention simple et ton droit à l\'image, écrits noir sur blanc.'],
       ['04', 'L\'ambiance festival', 'Une équipe soudée autour d\'une journée de fête, pas un job.']].forEach(function (it) {
        x.fillStyle = 'rgba(255,255,255,.32)'; x.fillRect(M, y, MAX, 2);
        police(x, 800, 34, 1); x.fillStyle = LIME; x.fillText(it[0], M, y + 58);
        police(x, 800, 46, -0.5); x.fillStyle = BLANC; x.fillText(it[1], M + 90, y + 58);
        y = texte(x, it[2].replace(' :', '\u00A0:'), y + 78, { taille: 34, lh: 42, x: M + 90, max: MAX - 90, couleur: 'rgba(255,255,255,.9)' }) + 26;
      });
      appel(x, Math.max(1500, y + 30), 'Demande ton accès');
    } },
    { cle: 'trois-etapes', titre: 'Trois étapes, pas une de plus', dessin: function (x) {
      surtitre(x, 'Comment ça se passe', 470);
      var y = titre(x, [['Trois étapes,'], ['pas une de plus.', LIME]], 512, 150) + 40;
      [['1', 'Tu fais ta demande', 'Bénévole, comité ou bureau : dis-nous qui tu es.'],
       ['2', 'FLORE confirme ton rôle', 'L\'équipe valide ta demande et t\'ouvre l\'accès.'],
       ['3', 'Tu entres dans ton espace', 'Tes envies de missions, tes moments et toutes les infos du jour J.']].forEach(function (it) {
        police(x, 800, 120, -2); x.fillStyle = LIME; x.fillText(it[0], M - 4, y + 100);
        police(x, 800, 48, -0.5); x.fillStyle = BLANC; x.fillText(it[1], M + 110, y + 44);
        y = Math.max(y + 130, texte(x, it[2].replace(' :', '\u00A0:'), y + 64, { taille: 34, lh: 42, x: M + 110, max: MAX - 110, couleur: 'rgba(255,255,255,.9)' })) + 44;
      });
      appel(x, Math.max(1500, y + 10), 'Demande ton accès');
    } }
  ];
  function fichier(t) { return 'flore-benevoles-' + String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.png'; }
  function nomPoste(p) { return String(p.nom).replace(/\s*·\s*(journée|ouverture|soir|après-midi et soir|jour J|montage|démontage)$/i, ''); }
  function dessinPoste(p) {
    var m = manque(p);
    return function (x) {
      surtitre(x, 'Bénévoles · FLORE 2027', 470);
      var y = titre(x, [['On cherche'], [m + ' bénévole' + (m > 1 ? 's' : ''), LIME]], 512, 168);
      // Nom du poste : grand, sur trois lignes au plus
      var t = 76; police(x, 800, t, -1);
      while (t > 52 && lignes(x, nomPoste(p), MAX).length > 3) { t -= 4; police(x, 800, t, -1); }
      y = texte(x, nomPoste(p), y + 52, { poids: 800, taille: t, lh: t * 0.98, esp: -1 });
      y = texte(x, jourLib(p.jour) + ' 2027', y + 40, { taille: 44, lh: 54 });
      y = texte(x, hm(p.debut) + ' à ' + hm(p.fin), y + 4, { taille: 44, lh: 54 });
      if (nomEq(p.equipe_id)) texte(x, 'Équipe ' + nomEq(p.equipe_id), y + 22, { taille: 32, couleur: 'rgba(255,255,255,.8)' });
      appel(x, 1500, 'Demande ton accès');
    };
  }
  function enUrl(c) { return new Promise(function (ok) { c.toBlob(function (b) { ok(b ? URL.createObjectURL(b) : c.toDataURL('image/png')); }, 'image/png'); }); }

  // La série se redessine quand les chiffres changent (besoin d'un poste, nouvelle affectation)
  async function preparerSerie() {
    var C = chiffres(), cle = JSON.stringify(C);
    if (R.serie && R.serieCle === cle) return;
    R.serieCle = cle;
    var ancien = R.serie; R.serie = MODELES.map(function (m) { return { titre: m.titre, fichier: fichier(m.cle) }; });
    if (ancien) ancien.forEach(function (v) { if (v.url && v.url.indexOf('blob:') === 0) URL.revokeObjectURL(v.url); });
    rendre();
    for (var i = 0; i < MODELES.length; i++) {
      if (R.serieCle !== cle) return;
      try {
        var c = await story(function (x, R0) { MODELES[i].dessin(x, R0, C); }, MODELES[i].bas), u = await enUrl(c);
        if (R.serieCle !== cle) { URL.revokeObjectURL(u); return; }
        R.serie[i].url = u; rendre();
      } catch (e) { toast('Story impossible : ' + (e.message || e), 'erreur'); return; }
    }
  }
  function voir(i) {
    var v = R.serie && R.serie[i]; if (!v || !v.url) return;
    UI.panneau.ouvrir({ titre: v.titre, contenu: '<div class="rc-story"><img src="' + v.url + '" alt="Story ' + esc(v.titre) + '"><div class="rc-story-act"><a class="btn lime" href="' + v.url + '" download="' + esc(v.fichier) + '">Télécharger</a></div></div>',
      precedent: i > 0 ? function () { voir(i - 1); } : null, suivant: i < R.serie.length - 1 ? function () { voir(i + 1); } : null });
  }
  async function storyPoste(p) {
    UI.panneau.ouvrir({ titre: 'Story du poste', contenu: '<div class="rc-story"><div class="rc-v-vide rc-story-att">Préparation de la story…</div></div>' });
    try {
      var c = await story(dessinPoste(p)), url = await enUrl(c);
      var z = document.querySelector('.rc-story'); if (!z) return;
      z.innerHTML = '<img src="' + url + '" alt="Story : on cherche ' + manque(p) + ' bénévoles, ' + esc(nomPoste(p)) + '">' +
        '<div class="rc-story-act"><a class="btn lime" href="' + url + '" download="' + esc(fichier(p.nom + ' ' + p.jour)) + '">Télécharger</a></div>' +
        '<p class="eq-note">Posez le sticker lien d\'Instagram sur le cadre vert, vers ' + LIEN + '.</p>';
    } catch (e) { toast('Story impossible : ' + (e.message || e), 'erreur'); }
  }
  function toutTelecharger() {
    (R.serie || []).forEach(function (v, i) {
      setTimeout(function () { var a = document.createElement('a'); a.href = v.url; a.download = v.fichier; document.body.appendChild(a); a.click(); a.remove(); }, i * 450);
    });
  }

  async function changerBesoin(id, d) {
    var p = R.postes.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    var v = Math.max(0, (p.besoin || 0) + d);
    var r = await api.client.from('postes').update({ besoin: v }).eq('id', id).select('id');
    if (r.error || !(r.data || []).length) return toast(r.error ? (r.error.message || 'Refusé par la base.') : 'Rien n\'a été enregistré : élément introuvable ou droits insuffisants.', 'erreur');
    p.besoin = v; rendre(); preparerSerie();
  }
  function clic(ev) {
    var b = ev.target.closest('[data-rc]'); if (!b || !R.ouverte) return;
    var a = b.getAttribute('data-rc'), id = b.getAttribute('data-id');
    if (a === 'jour') { R.jour = b.getAttribute('data-v'); rendre(); }
    else if (a === 'story') storyPoste(R.postes.filter(function (p) { return p.id === id; })[0]);
    else if (a === 'voir') voir(Number(b.getAttribute('data-i')));
    else if (a === 'tout') toutTelecharger();
    else if (a === 'plus') changerBesoin(id, 1);
    else if (a === 'moins') changerBesoin(id, -1);
  }
  function change(ev) { var i = ev.target.closest && ev.target.closest('[data-rc="tous"]'); if (i && R.ouverte) { R.tous = i.checked; rendre(); } }
  // conteneur : Bénévoles monte cet écran chez lui (/benevoles/recruter) ; sans conteneur, il prend toute la page
  async function ouvrir(reste, ctx, conteneur) {
    R.ouverte = true; R.ctx = ctx || {};
    var v = conteneur || document.getElementById('vue'); if (v) v.innerHTML = '<div id="rc-vue" class="pr-vue"><div class="vide">Chargement…</div></div>';
    document.addEventListener('click', clic); document.addEventListener('change', change);
    try { await lire(); rendre(); preparerSerie(); } catch (e) { toast('Lecture impossible : ' + (e.message || e), 'erreur'); }
  }
  function quitter() { R.ouverte = false; document.removeEventListener('click', clic); document.removeEventListener('change', change); }
  // Export (outil de Claude) : la série puis une story par poste à pourvoir, chacune en PNG
  async function exporter() {
    if (!R.postes.length) await lire();
    var C = chiffres(), L = MODELES.map(function (m, i) { return { fichier: String(i + 1).padStart(2, '0') + '-' + fichier(m.cle), bas: m.bas, dessin: function (x, R0) { m.dessin(x, R0, C); } }; });
    R.postes.filter(aPublier).forEach(function (p) { L.push({ fichier: 'postes/' + fichier(p.nom + ' ' + p.jour), dessin: dessinPoste(p) }); });
    return { n: L.length, png: async function (i) { var c = await story(L[i].dessin, L[i].bas); return { fichier: L[i].fichier, url: c.toDataURL('image/png') }; } };
  }
  window.QG_RECRUTEMENT = { ouvrir: ouvrir, quitter: quitter, exporter: exporter, reinitialiser: function () { R.jour = ''; R.tous = false; } };
})();
