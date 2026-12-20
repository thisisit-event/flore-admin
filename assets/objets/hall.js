// FLORE QG · Les halls en 3D (20/12/2026)
// Maquette d'Ainterexpo : Hall A (scène, tribune, Jardin des Saveurs), Hall B (Boutique, partenaires, activation),
// foyer d'entrée et auditorium. Les emplacements viennent de la base (table emplacements, lecture seule).
// Le reste vient du plan ImplantCAD et du plan d'architecte, lus en base à chaque ouverture (outils_docs),
// jamais recopiés dans ce fichier public : scène en praticables, tours, ponts, pendrillons, Vauban, mobilier,
// issues de secours, flux, murs du foyer et de l'auditorium. Sans accès au plan : maquette simplifiée.
// En démonstration : un plan fictif, aucun nom réel. Forme = type d'emplacement, couleur = statut.
// Modèles 3D : Kenney (CC0), dans assets/village/3d.
(function () {
  'use strict';
  window.FLORE_OBJETS = window.FLORE_OBJETS || {};

  var R3D = '/assets/village/3d/';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
  function fmt(n) { return nf.format(Number(n || 0)); }
  function reduit() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }

  var STATUTS = {
    attribue: { t: 'Attribué', c: '#0F6395' },
    option: { t: 'En option', c: '#FFB65C' },
    libre: { t: 'Libre', c: '#FFFFFF' },
    reserve: { t: 'Réservé', c: '#B9C2CE' }
  };
  var TYPES = { exposant: 'Emplacement exposant', partenaire: 'Stand partenaire', activation: 'Activation', loge: 'Loge', bar: 'Bar', autre: 'Emplacement' };
  var VENDABLES = { exposant: 1, partenaire: 1, activation: 1 };

  // Faces intérieures des halls, relevées sur le plan A0 (mètres, origine du plan d'ensemble)
  var HALLS = {
    A: { x: 4.93, y: 39.98, w: 44.80, h: 62.80, nom: 'Hall A', sous: 'Scène, tribune et Jardin des Saveurs', porte: [25.13, 29.53], trous: { e: [[51.4, 56.6]] }, kw: 400 },
    B: { x: 67.93, y: 8.72, w: 44.82, h: 62.81, nom: 'Hall B', sous: 'Boutique, partenaires et activations', porte: [88.13, 92.53], trous: { o: [[47.2, 52.3]] }, kw: null }
  };
  var TRIBUNE = { x: 8.78, y: 87.37, w: 37.11, h: 15.24, rangs: 12, parRang: 58 };
  var TRAVAIL = { scene: { x: 22.33, y: 44.6, w: 10, h: 10 }, regie: { x: 24.33, y: 73, w: 6, h: 3 }, assis: { x: 15, y: 79.2, w: 25, h: 6.7 } };
  var CX = 58.84, CZ = 55.75;
  // Auditorium des causeries, entre les deux halls : emplacement indicatif (226 places)
  var AUDI = { x: 52.2, y: 44, w: 13.2, h: 18, places: 226 };
  var ST_ART = { pressenti: 'Pressenti', option: 'En option', confirme: 'Confirmé', contrat_signe: 'Contrat signé' };
  var HOR = { arrivee: 'Arrivée', arr: 'Arrivée', inst: 'Installation', balance: 'Balances', balances: 'Balances', bal: 'Balances', soundcheck: 'Balances', check: 'Line check', set: 'Concert', concert: 'Concert', depart: 'Départ', fin: 'Fin' };
  var JOUR_C = { lun: 'Lun.', mar: 'Mar.', mer: 'Mer.', jeu: 'Jeu.', ven: 'Ven.', sam: 'Sam.', dim: 'Dim.' };
  function heureFr(t) { var m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? Number(m[1]) + ' h ' + m[2] : String(t || ''); }
  function creneauFr(v) {
    if (!Array.isArray(v)) return heureFr(v);
    var j = /^(lun|mar|mer|jeu|ven|sam|dim)/i.test(String(v[0] || '')) ? JOUR_C[String(v[0]).slice(0, 3).toLowerCase()] : '', r = j ? v.slice(1) : v.slice(0);
    var t = (r[0] ? heureFr(r[0]) : '') + (r[1] ? ' à ' + heureFr(r[1]) : ''), d = r[2] ? String(r[2]).split(' (')[0] : '';
    return [j, t].filter(Boolean).join(' ') + (d ? ' (' + d + ')' : '');
  }
  var JOURS = { vendredi: 'Ven.', samedi: 'Sam.', dimanche: 'Dim.' };
  var ESPACES = { hall_a: 'Hall A', hall_b: 'Hall B', accueil: 'Accueil, entrée 2', auditorium: 'Auditorium', scene: 'Scène', backstage: 'Coulisses', parvis: 'Parvis', parking: 'Parking', exterieur: 'Extérieur' };
  function initiales(n) { return String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (m) { return m.charAt(0).toUpperCase(); }).join(''); }
  function dateFr(d) { return d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) : ''; }

  // ---------- Plan CAD (ImplantCAD et plan d'architecte, lus en base à chaque ouverture, jamais copiés ici) ----------
  var ZONE_CAD = { x0: -1, y0: 0, x1: 116, y1: 122 };
  var HALL_C = { x: 95.2, y: 85.8, w: 72, h: 47.6 };
  // Bâtiment entre les halls (foyer, sanitaires, couloir sud, auditorium) : teinte du sol sous le plan d'architecte
  var BATI = [{ x: 49.73, y: 26.4, w: 18.2, h: 45.1 }, { x: 49.73, y: 71.5, w: 66.3, h: 14.4 }, { x: 49.73, y: 85.9, w: 4.9, h: 17.2 }, { x: 81.2, y: 85.9, w: 13.9, h: 21.5 }];
  function dansR(x, y, r, m) { m = m || 0; return x >= r.x - m && x <= r.x + r.w + m && y >= r.y - m && y <= r.y + r.h + m; }
  function centreO(o) {
    if (o.pts && o.pts.length) { var sx = 0, sy = 0; o.pts.forEach(function (p) { sx += p[0]; sy += p[1]; }); return [sx / o.pts.length, sy / o.pts.length]; }
    return [Number(o.x) + (Number(o.w) || 0) / 2, Number(o.y) + (Number(o.h) || 0) / 2];
  }
  function coinsO(o) {
    var a = (o.rot || 0) * Math.PI / 180, c = centreO(o), cs = Math.cos(a), sn = Math.sin(a);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (k) { var lx = k[0] * o.w / 2, ly = k[1] * o.h / 2; return [c[0] + lx * cs - ly * sn, c[1] + lx * sn + ly * cs]; });
  }
  function boiteO(o) {
    var pts = o.pts && o.pts.length ? o.pts : coinsO(o), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    pts.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  // Hauteur écrite dans le libellé : « h 0,80 », « à 3,30 m », « 7 m »
  function hauteurLib(t, def) {
    t = String(t || '');
    var m = t.match(/\bh\s+(\d+(?:[.,]\d+)?)/i) || t.match(/\bà\s+(\d+(?:[.,]\d+)?)\s*m\b/i) || t.match(/(\d+(?:[.,]\d+)?)\s*m\b(?!²)/);
    var v = m ? parseFloat(m[1].replace(',', '.')) : NaN;
    return isFinite(v) && v > 0 && v < 15 ? v : def;
  }
  // Libellé court et lisible : « ESPACE BIEN-ÊTRE » → « Espace bien-être »
  function court(t) {
    t = String(t || '').split(/ · | : |\(| ≈ | — | – |, /)[0].replace(/[↑↖→←↓]/g, '').trim();
    if (t && t === t.toUpperCase()) t = t.charAt(0) + t.slice(1).toLowerCase();
    return t.replace(/\bpc\b/gi, 'PC').replace(/\bflore\b/gi, 'FLORE').replace(/\bfoh\b/gi, 'FOH').replace(/\bschär\b/gi, 'Schär').replace(/\bhall ([ab])\b/gi, function (m, l) { return 'Hall ' + l.toUpperCase(); });
  }
  async function degz(b64) {
    var bin = atob(b64), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
  async function lireCad(c) {
    try {
      if (typeof DecompressionStream === 'undefined') return null;
      var r = await Promise.all([
        c.from('outils_docs').select('doc_id,maj_le,nom:donnees->>name').eq('outil', 'implantcad').eq('chemin', 'projects').order('maj_le', { ascending: false }).limit(12),
        c.from('outils_docs').select('donnees').eq('outil', 'implantcad').eq('chemin', '_fichiers').eq('doc_id', 'site/global.json').limit(1),
        c.from('outils_docs').select('donnees').eq('outil', 'implantcad').eq('chemin', '_fichiers').eq('doc_id', 'site/abords.json').limit(1)
      ]);
      var liste = r[0].data || [];
      // Le plan de travail : le plus récent qui n'est ni une sauvegarde ni une proposition
      var p = liste.filter(function (x) { return !/sauvegarde|copie|proposition|backup|essai/i.test(x.nom || ''); })[0] || liste[0];
      if (!p) return null;
      var q = await c.from('outils_docs').select('donnees').eq('outil', 'implantcad').eq('chemin', 'projects').eq('doc_id', p.doc_id).limit(1);
      var dn = q.data && q.data[0] && q.data[0].donnees; if (!dn) return null;
      var plan = dn.dataz ? await degz(dn.dataz) : (typeof dn.data === 'string' ? JSON.parse(dn.data) : dn.data);
      var fond = [];
      try { var g = r[1].data && r[1].data[0] && r[1].data[0].donnees; fond = g && g.texte ? (JSON.parse(g.texte).objects || []) : []; } catch (e) { fond = []; }
      if (!plan || !plan.objects || !plan.objects.length) return null;
      var abords = null;
      try { var ab = r[2].data && r[2].data[0] && r[2].data[0].donnees; abords = ab && ab.texte ? JSON.parse(ab.texte) : null; } catch (e) { abords = null; }
      return { nom: dn.name || plan.name || '', rev: dn.rev || '', maj: p.maj_le, objets: plan.objects, fond: fond, abords: abords };
    } catch (e) { return null; }
  }
  // Tri du plan : ce qui se peint au sol, ce qui se construit, la scène, l'auditorium, l'entrée
  // Logos : FLORE (fichiers du Dashboard) ; partenaires déjà annoncés et publiés sur flore-festival.fr (CDN du site).
  // Un logo de partenaire ne s'affiche que si la base le dit signé et annoncé (lu à chaque ouverture).
  var LOGO_FLORE = { blanc: '/assets/logo-flore-blanc.png', noir: '/assets/logo-flore-noir.png' };
  var CDN_LOGOS = 'https://enjoylife.b-cdn.net/Flore/web/';
  var LOGOS_PUBLICS = {
    schar: CDN_LOGOS + 'logo-schar-flore-festival.webp', 'schar-blanc': CDN_LOGOS + 'logo-schar-badge-blanc-flore-festival.webp',
    gutsense: CDN_LOGOS + 'logo-gutsense-flore-festival.webp', afdiag: CDN_LOGOS + 'logo-afdiag-flore-festival.webp',
    'radio-scoop': CDN_LOGOS + 'logo-radio-scoop-flore-festival.webp', 'sans-gluten-pizza': CDN_LOGOS + 'logo-sans-gluten-pizza-flore-festival.webp'
  };
  function nbPersonnes(L) { var m = {}; (L || []).forEach(function (x) { m[x.id || x.prenom] = 1; }); return Object.keys(m).length; }
  function normer(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
  // Côté ouvert d'un stand dans le plan (y vers le bas)
  var FACES = { bas: [0, 1], haut: [0, -1], gauche: [-1, 0], droite: [1, 0] };

  function prepCad(cad, L) {
    // Stands dont la maquette garde son modèle (le plan ne dessine rien dedans) : partenaires et Boutique.
    // Activation, bars et Jardin des Saveurs : on montre ce que le plan dessine (cerce, comptoirs, tables).
    var stands = (L || []).filter(function (e) { return !e.hors_plan && isFinite(e.x) && isFinite(e.y) && (e.type === 'partenaire' || (e.type === 'exposant' && e.hall === 'B')); });
    function dansStand(x, y) {
      for (var i = 0; i < stands.length; i++) { var e = stands[i]; if (x > e.x + 0.05 && x < e.x + e.largeur - 0.05 && y > e.y + 0.05 && y < e.y + e.profondeur - 0.05) return true; }
      return false;
    }
    var R = { nom: cad.nom, rev: cad.rev, maj: cad.maj, standsPlan: {}, objets: [], lignes: [], zones: [], fleches: [], textes: [], eau: [], estrades: [], accroches: [], ponts: [], fond: [], murs: [], cables: [], armoires: [], bars: [], abords: cad.abords || null, scene: null, audi: null, entree: null, regie: null, obstacles: [] };
    (L || []).forEach(function (e) { if (e.type === 'bar' && !e.hors_plan && isFinite(e.x) && isFinite(e.y)) R.bars.push({ x: e.x - 1, y: e.y - 1, w: e.largeur + 2, h: e.profondeur + 2 }); });
    (cad.objets || []).forEach(function (o) {
      if (!o || !o.layer) return;
      var c = centreO(o); if (!isFinite(c[0]) || !isFinite(c[1])) return;
      if (c[0] < ZONE_CAD.x0 || c[0] > ZONE_CAD.x1 || c[1] < ZONE_CAD.y0 || c[1] > ZONE_CAD.y1 || dansR(c[0], c[1], HALL_C)) return;
      var lay = o.layer, t = String(o.label || o.text || '');
      if (o.type === 'rect' && /^(armoire|bloc)$/.test(o.sym || '') && t) R.armoires.push(o);
      if (lay === 'miseenpage') { if (/^auditorium/i.test(t)) R.audi = { x: o.x, y: o.y, w: o.w, h: o.h }; if (/^bar\b/i.test(t) && o.w > 0) R.bars.push({ x: o.x, y: o.y, w: o.w, h: o.h }); return; }
      if (lay === 'notes') { if (o.type === 'text' && t) R.textes.push({ x: Number(o.x), y: Number(o.y), t: t }); return; }
      if (lay === 'eauax') { R.eau.push(c); return; }
      if (lay === 'stands') {
        if (o.type === 'zone' && o.pts && o.pts.length > 2) { o._stand = true; R.zones.push(o); }
        else if (o.type === 'rect' && o.num && o.w > 0 && o.h > 0) {
          // Un numéro peut couvrir plusieurs modules (bar 4 × 3 × 3) : on garde l'emprise totale
          var bo = boiteO(o), sp = R.standsPlan[o.num];
          if (!sp) R.standsPlan[o.num] = { x: bo.x, y: bo.y, w: bo.w, h: bo.h, face: o.face || '', walls: o.walls || '', label: t, sub: o.sub || '', rot: o.rot || 0, n: 1 };
          else { var xa = Math.min(sp.x, bo.x), ya = Math.min(sp.y, bo.y); sp.w = Math.max(sp.x + sp.w, bo.x + bo.w) - xa; sp.h = Math.max(sp.y + sp.h, bo.y + bo.h) - ya; sp.x = xa; sp.y = ya; sp.n++; }
        }
        return;
      }
      if (/^(cotes|guides|reperes|regles|elecB)$/.test(lay)) return;
      if (o.type === 'zone' && o.pts && o.pts.length > 2) {
        R.zones.push(o);
        if (/^ENTR[ÉE]E PUBLIC/i.test(t)) R.entree = c;
        if (/sc[èe]ne existante/i.test(t)) { var bz = boiteO(o); R.estrades.push({ b: bz, top: 0.4, audi: true }); R.audiScene = bz; }
        return;
      }
      if (o.type === 'line' && o.pts && o.pts.length > 1) {
        if (o.lstyle === 'flux') { R.fleches.push(o); return; }
        if ((o.lstyle === 'cable' || o.lstyle === 'plain') && (lay === 'technique' || lay === 'elecB')) { R.cables.push(o); return; }
        if (o.lstyle === 'cable' || o.lstyle === 'plain' || lay === 'technique') return;
        R.lignes.push(o);
        if (o.lstyle === 'truss') R.ponts.push(o);
        var bl = boiteO(o); R.obstacles.push({ x: bl.x - 0.15, y: bl.y - 0.15, w: bl.w + 0.3, h: bl.h + 0.3 });
        return;
      }
      if (o.type !== 'rect' || !(o.w > 0) || !(o.h > 0)) return;
      if (lay === 'mobilier' && dansStand(c[0], c[1])) return;
      if (lay === 'securite' && !o.sym) return;
      if (lay === 'technique' && /^(bloc|prise16)$/.test(o.sym || '')) return;
      if (lay === 'salle' && o.sym !== 'fauteuilsSalle') return;
      R.objets.push(o);
      var b = boiteO(o);
      if (o.sym === 'praticable') { var hp = hauteurLib(t, 0.8); R.estrades.push({ b: b, top: hp, lib: t }); }
      if (o.sym === 'accroche') R.accroches.push({ c: c, b: b, h: hauteurLib(t, 3), o: o });
      if (o.sym === 'foh') R.regie = R.regie || c;
      if (b.w * b.h > 0.08 && o.sym !== 'fauteuilsSalle') R.obstacles.push({ x: b.x - 0.1, y: b.y - 0.1, w: b.w + 0.2, h: b.h + 0.2 });
    });
    // La scène : les praticables hauts du Hall A
    var sc = R.estrades.filter(function (e) { return !e.audi && e.top >= 0.7 && !/delay|r[ée]gie/i.test(e.lib || '') && dansR(e.b.x + e.b.w / 2, e.b.y + e.b.h / 2, HALLS.A); });
    if (sc.length) {
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      sc.forEach(function (e) { x0 = Math.min(x0, e.b.x); y0 = Math.min(y0, e.b.y); x1 = Math.max(x1, e.b.x + e.b.w); y1 = Math.max(y1, e.b.y + e.b.h); });
      R.scene = { x: x0, y: y0, w: x1 - x0, h: y1 - y0, top: 0.8 };
    }
    // Plan d'architecte : murs du bâtiment hors des halls (les halls ont déjà leurs murs)
    var HA = HALLS.A, HB = HALLS.B, cand = [];
    var OUV = (cad.objets || []).filter(function (z) { return z.type === 'zone' && z.pts && /pas de cloison/i.test(z.label || ''); }).map(boiteO);
    (cad.fond || []).forEach(function (o) {
      if (o.type !== 'line' || !o.pts || o.pts.length < 2) return;
      var dedans = o.pts.some(function (p) { return BATI.some(function (b) { return p[0] >= b.x - 0.5 && p[0] <= b.x + b.w + 0.5 && p[1] >= b.y - 0.5 && p[1] <= b.y + b.h + 0.5; }); });
      if (!dedans) return;
      R.fond.push(o);
      if (o.fill !== '#2a2f3a') return;
      for (var i = 0; i < o.pts.length - 1; i++) {
        var a = o.pts[i], b2 = o.pts[i + 1], lg = Math.hypot(b2[0] - a[0], b2[1] - a[1]); if (lg < 0.6) continue;
        var mx = (a[0] + b2[0]) / 2, my = (a[1] + b2[1]) / 2;
        if (dansR(mx, my, HA, 1.1) || dansR(mx, my, HB, 1.1) || dansR(mx, my, HALL_C, 1)) continue;
        if (!BATI.some(function (r) { return dansR(mx, my, r, 0.8); })) continue;   // hors du bâtiment central : peint, pas monté
        if (OUV.some(function (r) { return dansR(mx, my, r, 0); })) continue;   // ouverture voulue par le plan : rien de monté
        var ang = Math.atan2(b2[1] - a[1], b2[0] - a[0]); if (ang < 0) ang += Math.PI; if (ang >= Math.PI - 1e-6) ang = 0;
        if (Math.min(ang, Math.abs(ang - Math.PI / 2), Math.PI - ang) > 0.09) continue;   // traits en biais : rampes et symboles, peints seulement
        cand.push({ a: a, b: b2, l: lg, ang: ang, mx: mx, my: my });
      }
    });
    // Les escaliers et les hachures (beaucoup de traits parallèles serrés) restent peints, pas montés
    cand.forEach(function (s) {
      var n = 0, ux = Math.cos(s.ang), uy = Math.sin(s.ang);
      for (var j = 0; j < cand.length && n < 4; j++) {
        var t2 = cand[j]; if (t2 === s || Math.abs(t2.ang - s.ang) > 0.05) continue;
        var dx = t2.mx - s.mx, dy = t2.my - s.my, perp = Math.abs(-uy * dx + ux * dy); if (perp > 1.4 || perp < 0.01) continue;
        var long = Math.abs(ux * dx + uy * dy); if (long < (s.l + t2.l) / 2) n++;
      }
      if (n < 4) R.murs.push(s);
    });
    return R;
  }

  // ---------- Données ----------
  function alea(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function demo() {
    var rnd = alea(11), L = [], n = 0;
    function st() { var r = rnd(); return r < 0.46 ? 'attribue' : r < 0.66 ? 'option' : 'libre'; }
    function add(o) {
      n++; o.id = 'demo-' + n; o.statut = o.statut || st();
      o.nom = o.statut === 'attribue' && VENDABLES[o.type] ? 'Exemple ' + n : '';
      o.exposant_id = o.nom ? 'demo' : null;
      if (o.kw == null && o.type === 'exposant') o.kw = o.hall === 'A' ? 3.5 : 1;
      o.libelle = o.libelle || (o.largeur + ' × ' + o.profondeur);
      L.push(o);
    }
    var i;
    for (i = 0; i < 8; i++) add({ num: 'A-F0' + (i + 1), hall: 'A', type: 'exposant', largeur: 3, profondeur: 3, x: 5.5, y: i < 4 ? 83.2 - 3 * i : 65.7 - 3 * (i - 4) });
    for (i = 0; i < 3; i++) add({ num: 'A-E0' + (i + 1), hall: 'A', type: 'exposant', largeur: 3, profondeur: 3, x: 46, y: 58.2 + 3 * i });
    add({ num: 'A-BAR', hall: 'A', type: 'bar', libelle: 'Bar', largeur: 3, profondeur: 12, x: 46, y: 73.7, statut: 'reserve' });
    for (i = 0; i < 6; i++) add({ num: 'A-L' + (i + 1), hall: 'A', type: 'loge', libelle: 'Loge', largeur: 2.5, profondeur: 4, x: i < 3 ? 12.4 + 2.5 * i : 35 + 2.5 * (i - 3), y: 40, statut: 'reserve' });
    var k = 0;
    [18.5, 30.5, 42.5].forEach(function (y0) {
      for (var c = 0; c < 13; c++) {
        add({ num: 'B-' + String(++k).padStart(2, '0'), hall: 'B', type: 'exposant', largeur: 3, profondeur: 2, x: 71 + 3 * c, y: y0 });
        add({ num: 'B-' + String(++k).padStart(2, '0'), hall: 'B', type: 'exposant', largeur: 3, profondeur: 2, x: 71 + 3 * c, y: y0 + 2 });
      }
    });
    for (i = 0; i < 3; i++) add({ num: 'B-P' + (i + 1), hall: 'B', type: 'partenaire', libelle: 'Partenaire', largeur: 3, profondeur: 5, x: 68.3, y: 53.5 + 6.5 * i });
    add({ num: 'B-ACT', hall: 'B', type: 'activation', libelle: 'Activation partenaire', largeur: 12, profondeur: 12, x: 96, y: 55, statut: 'option' });
    add({ num: 'B-BAR', hall: 'B', type: 'bar', libelle: 'Bar', largeur: 6, profondeur: 6, x: 80, y: 58, statut: 'reserve' });
    var artistes = ['Artiste exemple 1', 'Artiste exemple 2', 'Artiste exemple 3', 'Artiste exemple 4'].map(function (nom, j) {
      return { id: 'demo-art-' + j, nom: nom, statut: j < 2 ? 'contrat_signe' : j === 2 ? 'confirme' : 'option', scene: 'Scène principale',
        horaires: { arrivee: (14 + j) + ':00', balance: (16 + j % 2) + ':30', set: (19 + j) + ':00' },
        log: { loge_num: j < 3 ? 'A-L' + (j + 1) : null, loge: 'Fermant à clé, miroir', arrivee_moyen: j % 2 ? 'Train' : 'Voiture', repas: 'Repas chaud en loge', regimes: j % 2 ? 'Végétarien' : '', allergies: '', hebergement: 'Hôtel partenaire' } };
    });
    var EQ = ['Accueil', 'Bars', 'Jardin des Saveurs', 'Scène et technique', 'Propreté et tri', 'Billetterie et contrôle'];
    var ESP = ['accueil', 'bars', 'hall_a', 'scene', 'hall_b', 'accueil'];
    var PRENOMS = ['Camille', 'Alex', 'Sacha', 'Charlie', 'Noa', 'Andrea', 'Eden', 'Lou', 'Maxime', 'Robin', 'Jules', 'Ange', 'Sasha', 'Morgan', 'Dominique', 'Claude', 'Lior', 'Élie', 'Swann', 'Gabi'];
    var benevoles = PRENOMS.map(function (pr, j) { var q = j % EQ.length; return { id: 'demo-b' + j, prenom: pr, equipe: EQ[q], poste: EQ[q], espace: ESP[q] === 'bars' ? 'hall_a' : ESP[q], jour: 'samedi', debut: String(8 + (j % 4) * 3).padStart(2, '0') + ':00', fin: (11 + (j % 4) * 3) + ':00', arrive: false }; });
    var causeries = { naming: 'Partenaire exemple', places: 226, sessions: [
      { h: '12:00', t: 'Vivre sans gluten au quotidien', q: 'Intervenante exemple' }, { h: '14:00', t: 'Cuisiner pour toute la tablée', q: 'Chef exemple' },
      { h: '15:30', t: 'Intestin et stress : ce qu\'on sait', q: 'Médecin exemple' }, { h: '17:00', t: 'Questions ouvertes à nos experts', q: 'Table ronde' }] };
    return { L: L, demo: true, artistes: artistes, benevoles: benevoles, causeries: causeries };
  }
  // Loge attribuée (loge_num, migration du 20/12) ; sans la colonne, on lit le reste et l'attribution attend
  var avecLogeNum = true;
  function lireLogistique(c) {
    var col = 'artiste_id,loge,arrivee_date,arrivee_heure,arrivee_moyen,depart_date,depart_heure,repas,regimes,allergies,hebergement,accompagnants,contact_nom,besoins_tech';
    return c.from('artistes_logistique').select(col + ',loge_num').then(function (r) {
      if (!r.error) { avecLogeNum = true; return r; }
      avecLogeNum = false; return c.from('artistes_logistique').select(col);
    });
  }
  async function lire(ctx) {
    if (ctx.demo) return demo();
    var c = ctx.api && ctx.api.client;
    if (!c) throw new Error('Base indisponible');
    var r = await c.from('emplacements').select('id,num,hall,type,libelle,largeur,profondeur,surface,x,y,rotation,statut,exposant_id,eau,kw,hors_plan').in('hall', ['A', 'B']);
    if (r.error) throw r.error;
    var L = r.data || [], ids = [], noms = {};
    L.forEach(function (e) { if (e.exposant_id && ids.indexOf(e.exposant_id) < 0) ids.push(e.exposant_id); });
    if (ids.length) {
      var q = await c.from('exposants').select('id,nom_affiche,raison_sociale').in('id', ids);
      (q.data || []).forEach(function (x) { noms[x.id] = x.nom_affiche || x.raison_sociale || 'Exposant'; });
    }
    var cadP = lireCad(c);
    var extra = await Promise.all([
      c.from('artistes').select('id,nom,statut,scene,horaires,ordre,fiche_tech').neq('statut', 'annule').order('ordre'),
      lireLogistique(c),
      c.from('affectations').select('poste_id,personne_id,arrive_le'),
      c.from('postes').select('id,nom,espace,lieu,jour,debut,fin,equipe_id,mission'),
      c.from('personnes').select('id,prenom,nom,statut,equipe_id').eq('type', 'benevole'),
      c.from('equipes').select('id,nom'),
      c.from('partenaires').select('nom,formule,statut').ilike('formule', '%causerie%'),
      c.from('partenaires').select('slug,statut,annonce_publique').eq('statut', 'signe').eq('annonce_publique', true)
    ].map(function (q) { return q.then(function (r) { return r.error ? [] : (r.data || []); }, function () { return []; }); }));
    var logs = {}; extra[1].forEach(function (x) { logs[x.artiste_id] = x; });
    var artistes = extra[0].map(function (a) { a.log = logs[a.id] || {}; return a; });
    var postes = {}, pers = {}, eqs = {}; extra[3].forEach(function (x) { postes[x.id] = x; }); extra[4].forEach(function (x) { pers[x.id] = x; }); extra[5].forEach(function (x) { eqs[x.id] = x.nom; });
    // Sur le plan : seulement les profils validés (acceptés dans l'Organigramme) ; les autres sont comptés à part
    var attente = {};
    var benevoles = extra[2].map(function (af) {
      var po = postes[af.poste_id], pe = pers[af.personne_id]; if (!po || !pe) return null;
      if (pe.statut && pe.statut !== 'accepte') { attente[af.personne_id] = 1; return null; }
      return { id: af.personne_id, prenom: pe.prenom, nom: pe.nom || '', valide: true, equipe: eqs[po.equipe_id] || eqs[pe.equipe_id] || '', poste: po.nom, espace: po.espace || '', lieu: po.lieu || '', jour: po.jour || 'samedi', mission: po.mission || '', debut: String(po.debut || '').slice(0, 5), fin: String(po.fin || '').slice(0, 5), arrive: !!af.arrive_le };
    }).filter(Boolean);
    var nam = extra[6].filter(function (x) { return x.statut === 'signe'; })[0];
    var cad = await cadP;
    var causeries = { naming: nam ? nam.nom : '', places: 226, sessions: [], lieu: cad ? 'Au sud du Hall B, par la porte sud-est puis le couloir latéral' : '', plan: !!cad };
    L.forEach(function (e) {
      e.nom = e.exposant_id ? (noms[e.exposant_id] || 'Exposant') : '';
      if (!STATUTS[e.statut]) e.statut = 'libre';
      e.largeur = Number(e.largeur) || 3; e.profondeur = Number(e.profondeur) || 3; e.x = Number(e.x); e.y = Number(e.y);
    });
    var signes = (extra[7] || []).map(function (x) { return x.slug; });
    return { L: L, demo: false, artistes: artistes, benevoles: benevoles, causeries: causeries, cad: cad, signes: signes, logeNum: avecLogeNum, benevolesAttente: Object.keys(attente).length };
  }

  // ---------- Chiffres ----------
  function bilan(L) {
    var b = { total: 0, attribue: 0, option: 0, libre: 0, reserve: 0, horsPlan: 0, kwA: 0, kwB: 0, cat: {} };
    function cat(cle, nom) { return b.cat[cle] || (b.cat[cle] = { nom: nom, n: 0, ok: 0, opt: 0 }); }
    L.forEach(function (e) {
      if (e.hors_plan) { b.horsPlan++; return; }
      if (!VENDABLES[e.type]) return;
      b.total++; b[e.statut] = (b[e.statut] || 0) + 1;
      if (e.statut === 'attribue' || e.statut === 'option') { if (e.hall === 'A') b.kwA += Number(e.kw || 0); else b.kwB += Number(e.kw || 0); }
      var c = e.type === 'exposant' ? (e.hall === 'A' ? cat('jardin', 'Jardin des Saveurs') : cat('boutique', 'Boutique')) : e.type === 'partenaire' ? cat('partenaires', 'Partenaires') : cat('activations', 'Activations');
      c.n++; if (e.statut === 'attribue') c.ok++; if (e.statut === 'option') c.opt++;
    });
    return b;
  }

  // ---------- Écran ----------
  function gabarit(D) {
    var b = bilan(D.L);
    function pc(v) { return b.total ? Math.round(v / b.total * 1000) / 10 : 0; }
    var cats = ['jardin', 'boutique', 'partenaires', 'activations'].filter(function (k) { return b.cat[k]; }).map(function (k) {
      var c = b.cat[k];
      return '<li><span class="ob-hall-cat-nom">' + esc(c.nom) + '</span><b>' + c.ok + '</b><small>/ ' + c.n + '</small>' +
        '<i class="ob-hall-jauge"><i style="width:' + (c.n ? c.ok / c.n * 100 : 0) + '%"></i><i class="opt" style="width:' + (c.n ? c.opt / c.n * 100 : 0) + '%"></i></i></li>';
    }).join('');
    return '<div class="ob-hall' + (D.demo ? ' demo' : '') + '">' +
      '<section class="ob-hall-scene" aria-label="Maquette 3D des halls">' +
        '<div class="ob-hall-barre">' +
          '<div class="ob-hall-seg" role="tablist" aria-label="Choisir le hall">' +
            '<button type="button" data-hv="A" class="on">Hall A</button><button type="button" data-hv="B">Hall B</button><button type="button" data-hv="tout">Les deux</button>' +
          '</div>' +
          '<div class="ob-hall-seg"><button type="button" data-hplan aria-pressed="false" title="Vue de dessus">Plan</button><button type="button" data-hnuit aria-pressed="false" title="Ambiance du soir">Soir</button></div>' +
          '<div class="ob-hall-seg ob-hall-calques" aria-label="Afficher"><button type="button" data-hcalque="benevoles" aria-pressed="true">Bénévoles</button><button type="button" data-hcalque="public" aria-pressed="true">Public</button><button type="button" data-hcalque="circulation" aria-pressed="false" title="Entrées, sorties, issues de secours et zones réservées, en mouvement">Circulation</button><button type="button" data-hcalque="technique" aria-pressed="false" title="Lignes électriques, câbles son et lumière, passe-câbles, arrivées">Technique</button><button type="button" data-hcalque="toit" aria-pressed="false" title="Poser les toits en voûte et les façades, ou les retirer pour voir dedans">Toit</button></div>' +
          '<div class="ob-hall-seg ob-hall-lieux"><select data-hlieu aria-label="Aller à un endroit du plan"><option value="">Aller à…</option></select></div>' +
          '<div class="ob-hall-seg ob-hall-ecran"><button type="button" data-hplein aria-pressed="false" title="Plein écran (Échap pour sortir)">Plein écran</button></div>' +
        '</div>' +
        '<div class="ob-hall-bulle" hidden></div>' +
        '<div class="ob-hall-nav" aria-label="Se déplacer dans le plan">' +
          '<button type="button" data-hnav="plus" title="Zoomer (touche +)" aria-label="Zoomer"><svg viewBox="0 0 20 20"><path d="M10 4v12M4 10h12"/></svg></button>' +
          '<button type="button" data-hnav="moins" title="Dézoomer (touche −)" aria-label="Dézoomer"><svg viewBox="0 0 20 20"><path d="M4 10h12"/></svg></button>' +
          '<button type="button" data-hnav="gauche" title="Tourner à gauche (Maj + ←)" aria-label="Tourner à gauche"><svg viewBox="0 0 20 20"><path d="M15.5 12.5A6 6 0 1 1 13 5.2"/><path d="M13.6 1.8 13 5.2l3.4.7"/></svg></button>' +
          '<button type="button" data-hnav="droite" title="Tourner à droite (Maj + →)" aria-label="Tourner à droite"><svg viewBox="0 0 20 20"><path d="M4.5 12.5A6 6 0 1 0 7 5.2"/><path d="M6.4 1.8 7 5.2l-3.4.7"/></svg></button>' +
          '<button type="button" data-hnav="centre" title="Recentrer sur le hall (touche 0)" aria-label="Recentrer"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="5.5"/><path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3"/></svg></button>' +
          '<span class="ob-hall-navaide" tabindex="0" role="note" title="Glisser : se déplacer. Clic droit ou Maj + glisser : tourner. Molette ou pincement : zoomer là où pointe la souris. Double-clic : s’approcher. Clavier : flèches ou ZQSD, Maj + flèches pour tourner, + et − pour zoomer, 0 pour recentrer.">?</span>' +
        '</div>' +
        '<p class="ob-hall-aide">Glisser : se déplacer · clic droit : tourner · molette : zoomer · double-clic : s’approcher · clavier : flèches, + et −</p>' +
        '<div class="ob-hall-horloge" data-hhorloge><select data-hjour aria-label="Jour"><option value="vendredi">Vendredi 16</option><option value="samedi" selected>Samedi 17</option><option value="dimanche">Dimanche 18</option></select>' +
          '<input type="range" min="420" max="1410" step="15" value="840" data-hheure aria-label="Heure"><b data-hheuretxt>14 h 00</b><span data-hmission>Bénévoles</span></div>' +
        '<div class="ob-hall-legcircu" aria-hidden="true"><span><i style="--c:#16a34a"></i>Entrées</span><span><i style="--c:#dc2626"></i>Sorties</span><span><i style="--c:#2563eb"></i>Retour</span><span><i style="--c:#22c55e" class="hach"></i>Issues de secours, à garder libres</span><span><i style="--c:#F59E0B"></i>Réservé à l\'équipe</span></div>' +
        '<div class="ob-hall-fiche" hidden></div>' +
        '<div class="ob-hall-charge"><span></span>Montage des halls…</div>' +
      '</section>' +
      '<aside class="ob-hall-panneau">' +
        '<header><p class="ob-hall-sur">Ainterexpo, samedi 17 avril 2027</p><h2>Les halls</h2>' +
          (D.demo ? '<p class="ob-hall-demo">Démonstration : plan, statuts et noms fictifs.</p>' : '<p class="ob-hall-demo vrai">' + (D.cad ? 'Plan d\'implantation' + (D.cad.rev ? ' (version ' + esc(D.cad.rev) + (D.cad.maj ? ' du ' + esc(new Date(D.cad.maj).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })) : '') + ')' : '') + ' et emplacements en base, en direct.' : 'Plan en base, mis à jour en direct.') + '</p>') +
        '</header>' +
        '<div class="ob-hall-kpi">' +
          '<div><b data-compte="' + b.attribue + '">0</b><span>attribués</span></div>' +
          '<div><b data-compte="' + b.option + '">0</b><span>en option</span></div>' +
          '<div><b data-compte="' + b.libre + '">0</b><span>libres</span></div>' +
        '</div>' +
        '<div class="ob-hall-pile" aria-hidden="true"><i class="a" style="width:' + pc(b.attribue) + '%"></i><i class="o" style="width:' + pc(b.option) + '%"></i><i class="l" style="width:' + pc(b.libre) + '%"></i></div>' +
        '<p class="ob-hall-total"><b>' + b.total + '</b> emplacements à vendre' + (b.horsPlan ? ', <b>' + b.horsPlan + '</b> à replacer sur le plan' : '') + '</p>' +
        '<ul class="ob-hall-cats">' + cats + '</ul>' +
        '<div class="ob-hall-vie">' +
          '<button type="button" data-hva="loges"><b>' + (D.artistes || []).length + '</b><span>artistes en loge</span></button>' +
          '<button type="button" data-hva="benevoles"><b>' + nbPersonnes(D.benevoles) + '</b><span>bénévoles placés</span></button>' +
          '<button type="button" data-hva="audi"><b>' + ((D.causeries && D.causeries.sessions) || []).length + '</b><span>causeries</span></button>' +
        '</div>' +
        '<div class="ob-hall-kw"><span>Électricité engagée, Hall A</span><b>' + fmt(b.kwA) + ' kW</b><small>sur 400</small><i class="ob-hall-jauge"><i style="width:' + Math.min(100, b.kwA / 4) + '%"></i></i></div>' +
        '<label class="ob-hall-cherche"><span>Trouver un stand</span><input type="search" placeholder="Numéro ou nom" autocomplete="off" data-hcherche></label>' +
        '<div class="ob-hall-filtres" role="group" aria-label="Filtrer par statut">' +
          '<button type="button" data-hf="tout" class="on">Tous</button>' +
          ['attribue', 'option', 'libre'].map(function (s) { return '<button type="button" data-hf="' + s + '"><i style="background:' + STATUTS[s].c + '"></i>' + STATUTS[s].t + '</button>'; }).join('') +
        '</div>' +
        '<p class="ob-hall-note">Scène, régie et espace assis : position de travail, en attendant l\'implantation officielle.</p>' +
      '</aside>' +
    '</div>';
  }
  function compter(el) {
    el.querySelectorAll('[data-compte]').forEach(function (b) {
      var fin = Number(b.getAttribute('data-compte')) || 0;
      if (reduit()) { b.textContent = fin; return; }
      var t0 = performance.now();
      (function pas(t) { var k = Math.min(1, (t - t0) / 900); b.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(pas); })(t0);
    });
  }
  function ficheHTML(e, demoMode) {
    var s = STATUTS[e.statut] || STATUTS.libre;
    var surf = e.surface || Math.round(e.largeur * e.profondeur * 10) / 10;
    var qui = e.nom ? '<p class="ob-hall-qui">' + esc(e.nom) + '</p>' : (VENDABLES[e.type] ? '<p class="ob-hall-qui vide">Personne pour l\'instant</p>' : '');
    var lignes = [
      ['Taille', fmt(e.largeur) + ' × ' + fmt(e.profondeur) + ' m, ' + fmt(surf) + ' m²'],
      e.kw ? ['Électricité', fmt(e.kw) + ' kW'] : null,
      e.eau ? ['Eau', 'Point d\'eau'] : null,
      ['Hall', HALLS[e.hall] ? HALLS[e.hall].nom : e.hall]
    ].filter(Boolean).map(function (l) { return '<li><span>' + l[0] + '</span><b>' + esc(l[1]) + '</b></li>'; }).join('');
    return '<div class="ob-hall-fiche-tete"><span class="ob-hall-num">' + esc(e.num || '') + '</span><span class="ob-hall-pastille" style="--c:' + s.c + '">' + s.t + '</span>' +
      '<button type="button" class="ob-hall-x" data-hfermer aria-label="Fermer">×</button></div>' +
      '<p class="ob-hall-type">' + esc(TYPES[e.type] || 'Emplacement') + (e.libelle && !/^\d/.test(e.libelle) ? ', ' + esc(e.libelle) : '') + '</p>' + qui +
      '<ul class="ob-hall-lignes">' + lignes + '</ul>' +
      '<div class="ob-hall-actions">' +
        (e.exposant_id ? '<button type="button" class="ob-hall-btn" data-hfiche="' + esc(e.exposant_id) + '"' + (demoMode ? ' disabled title="Pas de fiche en démonstration"' : '') + '>Ouvrir la fiche</button>' : '') +
        '<button type="button" class="ob-hall-btn sec" data-hplanlien>Voir sur le plan</button>' +
      '</div>';
  }
  function tete(titre, pastille, couleur, avatar) {
    return '<div class="ob-hall-fiche-tete">' + (avatar ? '<span class="ob-hall-avatar" style="--c:' + couleur + '">' + esc(avatar) + '</span>' : '') +
      '<span class="ob-hall-num">' + esc(titre) + '</span>' + (pastille ? '<span class="ob-hall-pastille" style="--c:' + couleur + '">' + esc(pastille) + '</span>' : '') +
      '<button type="button" class="ob-hall-x" data-hfermer aria-label="Fermer">×</button></div>';
  }
  function lignesHTML(L) { return L.length ? '<ul class="ob-hall-lignes">' + L.map(function (l) { return '<li><span>' + esc(l[0]) + '</span><b>' + esc(l[1]) + '</b></li>'; }).join('') + '</ul>' : ''; }
  function court2(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/[\s,;.]+\S*$/, '') + '…' : t; }
  function ficheArtiste(a, loge, propose, D, partage) {
    var h = a.horaires || {}, lg = a.log || {};
    var L = ['arr', 'arrivee', 'inst', 'bal', 'balance', 'balances', 'soundcheck', 'check', 'set', 'concert', 'depart', 'fin'].filter(function (k) { return h[k]; }).map(function (k) { return [HOR[k], creneauFr(h[k])]; });
    var arr = [dateFr(lg.arrivee_date), heureFr(String(lg.arrivee_heure || '').slice(0, 5)), lg.arrivee_moyen].filter(Boolean).join(', ');
    var dep = [dateFr(lg.depart_date), heureFr(String(lg.depart_heure || '').slice(0, 5))].filter(Boolean).join(', ');
    if (arr) L.push(['Arrivée sur site', arr]); if (dep) L.push(['Départ', dep]);
    if (lg.repas) L.push(['Repas', court2(lg.repas, 90)]); if (lg.regimes) L.push(['Régime', lg.regimes]); if (lg.allergies) L.push(['Allergies', lg.allergies]);
    if (lg.hebergement) L.push(['Hébergement', court2(lg.hebergement, 90)]);
    if (lg.accompagnants) L.push(['Accompagnants', String(lg.accompagnants)]); if (lg.contact_nom) L.push(['Contact sur place', lg.contact_nom]);
    if (lg.loge) L.push(['Demande de loge', court2(lg.loge, 110)]);
    if (partage && partage.length) L.push(['Partage la loge avec', partage.join(', ')]);
    var T = (Array.isArray(a.fiche_tech) ? a.fiche_tech : []).filter(function (x) { return Array.isArray(x) && x[0] && x[1] && !/^sc[eè]ne$/i.test(x[0]); }).slice(0, 3).map(function (x) { return [String(x[0]), court2(x[1], 100)]; });
    if (lg.besoins_tech) T.push(['Besoins', court2(lg.besoins_tech, 140)]);
    var act = '';
    if (D && !D.demo && D.logeNum) act = propose ? '<button type="button" class="ob-hall-btn" data-hattribuer="' + esc(a.id) + '" data-hloge="' + esc(loge.num) + '">Attribuer ' + esc(loge.num) + ' à cet artiste</button>' : '<button type="button" class="ob-hall-btn sec" data-hliberer="' + esc(a.id) + '">Libérer la loge</button>';
    return tete(a.nom, ST_ART[a.statut] || a.statut, '#B9A7F5', initiales(a.nom)) +
      '<p class="ob-hall-type">' + esc(loge.num || 'Loge') + (propose ? ', loge proposée (pas encore attribuée)' : ', sa loge') + (a.scene ? ', ' + esc(a.scene) : '') + '</p>' +
      (L.length ? lignesHTML(L) : '<p class="ob-hall-qui vide">Horaires et logistique à compléter.</p>') +
      (T.length ? '<p class="ob-hall-sous">Technique</p>' + lignesHTML(T) : '') +
      (D && !D.demo && !D.logeNum ? '<p class="ob-hall-qui vide">Attribution des loges : en attente de la mise à jour de la base.</p>' : '') +
      '<p class="ob-hall-msg" data-hmsg role="status"></p>' +
      '<div class="ob-hall-actions">' + act + '<button type="button" class="ob-hall-btn sec" data-hlien="/artistes">Ouvrir les artistes</button></div>';
  }
  function ficheLogeVide(e, D) {
    var libres = ((D && D.artistes) || []).filter(function (a) { return !(a.log && a.log.loge_num); });
    var choix = D && !D.demo && D.logeNum && libres.length ? '<div class="ob-hall-attrib"><select data-hartiste aria-label="Artiste à installer dans ' + esc(e.num || 'la loge') + '"><option value="">Choisir un artiste</option>' +
      libres.map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(a.nom) + (ST_ART[a.statut] ? ' (' + esc(ST_ART[a.statut]).toLowerCase() + ')' : '') + '</option>'; }).join('') +
      '</select><button type="button" class="ob-hall-btn" data-hattribuer="" data-hchoix data-hloge="' + esc(e.num) + '">Attribuer</button></div>' : '';
    return tete(e.num || 'Loge', 'Sans artiste', '#E3E8EF') +
      '<p class="ob-hall-type">' + esc(e.libelle || 'Loge') + (e.largeur ? ', ' + String(e.largeur).replace('.', ',') + ' × ' + String(e.profondeur).replace('.', ',') + ' m' : '') + '</p>' +
      '<p class="ob-hall-qui vide">Aucun artiste n\'y est encore attribué.</p>' + choix +
      (D && !D.demo && !D.logeNum ? '<p class="ob-hall-qui vide">Attribution des loges : en attente de la mise à jour de la base.</p>' : '') +
      '<p class="ob-hall-msg" data-hmsg role="status"></p>' +
      '<div class="ob-hall-actions"><button type="button" class="ob-hall-btn sec" data-hlien="/artistes">Ouvrir les artistes</button></div>';
  }
  function ficheBenevole(b) {
    var L = [['Équipe', b.equipe || 'À définir'], ['Mission', b.poste || 'À définir'], ['Où', b.ou || ESPACES[b.espace] || 'À préciser']];
    if (b.debut) L.push(['Créneau', 'de ' + b.debut + ' à ' + (b.fin || '?')]);
    var autres = (b.missions || []).length > 1 ? '<p class="ob-hall-sous">Ses missions</p><ul class="ob-hall-lignes ob-hall-prog">' + b.missions.map(function (m) {
      return '<li' + (m === b.actuelle ? ' class="on"' : '') + '><span>' + esc((JOURS[m.jour] || m.jour || '') + ' ' + m.debut) + '</span><b>' + esc(m.poste) + '<small>jusqu\'à ' + esc(m.fin || '?') + '</small></b></li>';
    }).join('') + '</ul>' : '';
    var qui = [b.prenom, b.nom].filter(Boolean).join(' ');
    var etat = b.arrive ? 'Arrivé sur site' : b.valide ? 'Profil validé' : 'Bénévole';
    return tete(qui || 'Bénévole', etat, '#DAEF52', initiales(qui || b.prenom)) + lignesHTML(L) + autres + (b.mission ? '<p class="ob-hall-note">' + esc(b.mission) + '</p>' : '') +
      '<div class="ob-hall-actions">' + (b.valide ? '<button type="button" class="ob-hall-btn" data-hlien="#/organigramme">Ouvrir l\'Organigramme</button>' : '') +
      '<button type="button" class="ob-hall-btn sec" data-hlien="/village/benevoles">Voir son pass</button></div>';
  }
  function ficheAudi(C) {
    var ses = (C.sessions || []).map(function (x) { return '<li><span>' + esc(x.h) + '</span><b>' + esc(x.t) + '<small>' + esc(x.q || '') + '</small></b></li>'; }).join('');
    return tete('Auditorium', AUDI.places + ' places', '#9FD4F2') +
      '<p class="ob-hall-type">Les causeries' + (C.naming ? ' by ' + esc(C.naming) : '') + (C.lieu ? '. ' + esc(C.lieu) : ', entre les deux halls') + '</p>' +
      (ses ? '<ul class="ob-hall-lignes ob-hall-prog">' + ses + '</ul>' : '<p class="ob-hall-qui vide">Le programme des causeries se construit : il apparaîtra ici.</p>') +
      (C.plan ? '<p class="ob-hall-note">Salle existante d\'Ainterexpo : fauteuils fixes, estrade et régie de captation, d\'après le plan d\'implantation.</p>' : '<p class="ob-hall-note">Emplacement indicatif, à caler avec Ainterexpo.</p>');
  }
  function secours(el, D) {
    var parHall = { A: [], B: [] };
    D.L.forEach(function (e) { if (parHall[e.hall] && VENDABLES[e.type]) parHall[e.hall].push(e); });
    el.querySelector('.ob-hall-scene').innerHTML = '<div class="ob-hall-secours">' + ['A', 'B'].map(function (h) {
      return '<h3>' + HALLS[h].nom + '</h3><div>' + parHall[h].map(function (e) { return '<span style="--c:' + STATUTS[e.statut].c + '" title="' + esc(STATUTS[e.statut].t) + '">' + esc(e.num) + '</span>'; }).join('') + '</div>';
    }).join('') + '<p>La 3D demande WebGL, absent sur cet appareil.</p></div>';
  }

  // ---------- Monde 3D ----------
  async function monde(sceneEl, D, ctx, E) {
    var THREE = await import('three');
    var OC = (await import('three/addons/controls/OrbitControls.js')).OrbitControls;
    var RB = (await import('three/addons/geometries/RoundedBoxGeometry.js')).RoundedBoxGeometry;
    var GLTFLoader = (await import('three/addons/loaders/GLTFLoader.js')).GLTFLoader;
    var SU = await import('three/addons/utils/SkeletonUtils.js');
    if (E.fini) return;
    var CADP = null;
    try { CADP = D.cad ? prepCad(D.cad, D.L) : null; } catch (e) { CADP = null; if (window.Sentry && Sentry.captureException) Sentry.captureException(e); }
    // Le plan fait foi pour la géométrie (position, taille, côté ouvert) ; la base garde le statut et l'exposant
    if (CADP) D.L.forEach(function (e) {
      var sp = CADP.standsPlan[e.num]; if (!sp || e.rotation || sp.rot) return;
      e.x = sp.x; e.y = sp.y; e.largeur = sp.w; e.profondeur = sp.h; e.face = sp.face; e.walls = sp.walls; e.planLabel = sp.label;
    });
    try { await Promise.race([document.fonts.load('700 40px Inter'), new Promise(function (r) { setTimeout(r, 1500); })]); } catch (e) { /* police système */ }

    var W = sceneEl.clientWidth, H = sceneEl.clientHeight;
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = 'ob-hall-canvas';
    sceneEl.insertBefore(renderer.domElement, sceneEl.firstChild);
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(30, W / H, 1, 1500);
    var controls = new OC(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.08;
    controls.minDistance = 4; controls.maxDistance = 330; controls.maxPolarAngle = 1.36; controls.minPolarAngle = 0.02;
    controls.screenSpacePanning = false; controls.zoomToCursor = true; controls.zoomSpeed = 1.2; controls.panSpeed = 1.1;
    // Comme une carte : glisser déplace, clic droit (ou Maj + glisser) tourne ; au doigt : un doigt déplace, deux doigts zooment et tournent
    controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    E.renderer = renderer; E.controls = controls;

    // Matières
    var M = {};
    function mat(c, o) { var k = c + JSON.stringify(o || {}); return M[k] || (M[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.82, metalness: 0 }, o || {}))); }
    function plat(c, o) { var k = 'b' + c + JSON.stringify(o || {}); return M[k] || (M[k] = new THREE.MeshBasicMaterial(Object.assign({ color: c }, o || {}))); }
    var CONTOUR = new THREE.ShaderMaterial({
      uniforms: { ep: { value: 0.045 }, couleur: { value: new THREE.Color('#10233F') } },
      vertexShader: 'uniform float ep;\nvoid main(){ vec3 p = position + normalize(normal) * ep; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'uniform vec3 couleur;\nvoid main(){ gl_FragColor = vec4(couleur, 1.0);\n#include <colorspace_fragment>\n}',
      side: THREE.BackSide
    });
    function contour(obj) {
      var liste = [];
      obj.traverse(function (m) { if (m.isMesh && !m.isSkinnedMesh && !m.isInstancedMesh && !m.userData.sansContour) liste.push(m); });
      liste.forEach(function (m) { var h = new THREE.Mesh(m.geometry, CONTOUR); h.userData.sansContour = true; h.raycast = function () {}; m.add(h); });
      return obj;
    }
    function boite(w, h, d, c, r, o) {
      var g = r ? new RB(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
      var m = new THREE.Mesh(g, typeof c === 'string' ? mat(c, o) : c); m.castShadow = true; m.receiveShadow = true; return m;
    }
    function cyl(rt, rb, h, c, seg) { var m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 12), typeof c === 'string' ? mat(c) : c); m.castShadow = true; return m; }
    function P(x, y) { return new THREE.Vector3(x - CX, 0, y - CZ); }
    // Enseigne peinte (nom de l'exposant sur le lambrequin, visible seulement en direct)
    function enseigne(txt, w, h, fond, encre) {
      var c = document.createElement('canvas'), k = 160; c.width = Math.round(w * k); c.height = Math.round(h * k);
      var x = c.getContext('2d'); x.fillStyle = fond; x.fillRect(0, 0, c.width, c.height);
      var fs = c.height * 0.62, t = String(txt).length > 22 ? String(txt).slice(0, 21) + '…' : String(txt);
      x.font = '800 ' + fs + 'px Inter, system-ui, sans-serif';
      while (x.measureText(t).width > c.width * 0.92 && fs > 8) { fs -= 2; x.font = '800 ' + fs + 'px Inter, system-ui, sans-serif'; }
      x.fillStyle = encre; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, c.width / 2, c.height / 2 + 1);
      var tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); m.userData.sansContour = true; return m;
    }

    // Logos : texture repeinte dès que l'image arrive (CORS ouvert sur le CDN du site)
    var IMGS = {};
    function image(url) {
      if (!IMGS[url]) IMGS[url] = new Promise(function (ok) { var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = url; });
      return IMGS[url];
    }
    function texLogo(url, cw, ch, o) {
      o = o || {};
      var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; var x = cv.getContext('2d');
      var tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
      function peindre(im) {
        x.clearRect(0, 0, cw, ch);
        if (o.fond) { x.fillStyle = o.fond; x.fillRect(0, 0, cw, ch); }
        if (o.halo) { var gr = x.createRadialGradient(cw / 2, ch / 2, 4, cw / 2, ch / 2, Math.max(cw, ch) / 2); gr.addColorStop(0, o.halo); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, cw, ch); }
        var m = o.marge == null ? 0.12 : o.marge, hz = o.sous ? ch * 0.74 : ch;
        if (im) {
          var sw = im.naturalWidth || im.width, sh = im.naturalHeight || im.height, k = Math.min(cw * (1 - 2 * m) / sw, hz * (1 - 2 * m) / sh), lw = sw * k, lh = sh * k;
          x.globalAlpha = o.alpha || 1; x.drawImage(im, (cw - lw) / 2, (hz - lh) / 2, lw, lh); x.globalAlpha = 1;
        } else if (o.texte) {
          x.fillStyle = o.encre || '#FFFFFF'; x.font = '800 ' + Math.round(hz * 0.42) + 'px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.texte, cw / 2, hz / 2);
        }
        if (o.sous) { x.fillStyle = o.encre || '#FFFFFF'; x.font = '700 ' + Math.round(ch * 0.15) + 'px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.sous, cw / 2, ch * 0.84); }
        tx.needsUpdate = true;
      }
      peindre(null); if (url) image(url).then(function (im) { if (!E.fini) peindre(im); });
      return tx;
    }
    function panneauLogo(url, w, h, o) {
      o = o || {}; var k = o.k || 220;
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texLogo(url, Math.round(w * k), Math.round(h * k), o), transparent: !o.fond, toneMapped: false, side: o.double ? THREE.DoubleSide : THREE.FrontSide }));
      m.userData.sansContour = true; m.raycast = function () {}; return m;
    }
    // Gobo : un logo projeté au sol par la lumière (tourne doucement, plus fort le soir)
    var gobos = [], projSch = [], goboSch = [];
    function gobo(url, cx, cz, taille, o) {
      o = o || {};
      var m = new THREE.Mesh(new THREE.PlaneGeometry(taille, taille), new THREE.MeshBasicMaterial({ map: texLogo(url, 512, 512, { marge: 0.17, halo: o.halo || 'rgba(255,255,255,0.16)' }), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(cx, o.y || 0.218, cz); m.userData.sansContour = true; m.raycast = function () {}; m.userData.vit = o.vit == null ? 0.1 : o.vit; m.renderOrder = 3;
      scene.add(m); gobos.push(m); return m;
    }
    // Logo d'un partenaire signé et annoncé, d'après un nom du plan (« SCHÄR · partenaire XXL », « GUTSENSE »…)
    function logoDe(txt, variante) {
      var n = normer(txt), sg = D.signes || [];
      for (var i = 0; i < sg.length; i++) { var sl = sg[i]; if (n.indexOf(sl) >= 0 || n.replace(/-/g, '').indexOf(sl.replace(/-/g, '')) >= 0) return LOGOS_PUBLICS[sl + (variante ? '-' + variante : '')] || LOGOS_PUBLICS[sl] || null; }
      return null;
    }

    // Lumières
    var hemi = new THREE.HemisphereLight('#FFF7EA', '#B9A88E', 1.25); scene.add(hemi);
    var soleil = new THREE.DirectionalLight('#FFFFFF', 1.7);
    soleil.position.set(-60, 110, 70); soleil.castShadow = true;
    soleil.shadow.mapSize.set(2048, 2048);
    var sc = soleil.shadow.camera; sc.left = -80; sc.right = 80; sc.top = 80; sc.bottom = -80; sc.near = 10; sc.far = 320;
    soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.04;
    scene.add(soleil);

    // Sol du site
    var sol = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), mat('#EEE5D2'));
    sol.rotation.x = -Math.PI / 2; sol.position.y = -0.02; sol.receiveShadow = true; scene.add(sol);
    var herbe = new THREE.Mesh(new THREE.CircleGeometry(150, 64), mat('#CFE7B4'));
    herbe.rotation.x = -Math.PI / 2; herbe.position.y = -0.03; herbe.scale.set(1.25, 1, 1); scene.add(herbe);
    var parvis = new THREE.Mesh(new THREE.PlaneGeometry(128, 112), mat('#F3ECDD'));
    parvis.rotation.x = -Math.PI / 2; parvis.position.set(0, -0.01, -1); parvis.receiveShadow = true; scene.add(parvis);

    var cibles = [], groupes = [], sprites = [], marcheurs = [], melangeurs = [], faisceaux = [], ampoules = [], murs = [], halos = [], guirl = [];
    var siteNuit = [], toitsG = new THREE.Group(), BOXU = new THREE.BoxGeometry(1, 1, 1); toitsG.visible = false; scene.add(toitsG);
    // Halo lumineux au sol (le soir) : une flaque de lumière sans coût de calcul
    var texHalo = (function () { var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
    function halo(x, z, r, couleur, op, parent) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: texHalo, color: couleur, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.24, z); m.userData.op = op; m.userData.sansContour = true; m.raycast = function () {}; m.visible = false;
      (parent || scene).add(m); halos.push(m); return m;
    }

    // Étiquettes
    function etiquette(txt, couleur, taille) {
      var dpr = 2, fs = 30 * dpr, c = document.createElement('canvas'), x = c.getContext('2d');
      x.font = '700 ' + fs + 'px Inter, system-ui, sans-serif';
      var tw = x.measureText(txt).width, pad = 22 * dpr, dot = couleur ? 18 * dpr : 0;
      c.width = Math.ceil(tw + pad * 2 + (dot ? dot + 12 * dpr : 0)); c.height = Math.ceil(fs * 1.9);
      x.font = '700 ' + fs + 'px Inter, system-ui, sans-serif';
      var r = c.height / 2;
      x.fillStyle = 'rgba(16,35,63,0.92)';
      x.beginPath(); x.moveTo(r, 0); x.lineTo(c.width - r, 0); x.arc(c.width - r, r, r, -Math.PI / 2, Math.PI / 2); x.lineTo(r, c.height); x.arc(r, r, r, Math.PI / 2, Math.PI * 1.5); x.fill();
      var tx = pad;
      if (dot) { x.fillStyle = couleur; x.beginPath(); x.arc(pad + dot / 2, r, dot / 2, 0, Math.PI * 2); x.fill(); tx += dot + 12 * dpr; }
      x.fillStyle = '#FFFFFF'; x.textBaseline = 'middle'; x.fillText(txt, tx, r + 2);
      var tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }));
      var hh = (taille || 1.7) * 0.0118; sp.scale.set(c.width / c.height * hh, hh, 1); sp.renderOrder = 20;   // taille constante à l'écran
      return sp;
    }
    function poserEtiquette(txt, couleur, pos, y, vis) { var s = etiquette(txt, couleur, vis && vis.taille); s.position.set(pos.x, y, pos.z); s.userData.vis = vis || {}; scene.add(s); sprites.push(s); return s; }

    // Sol peint d'un hall : grille, tracés des emplacements, numéros
    function solHall(h, liste) {
      var PX = 26, cw = Math.round(h.w * PX), ch = Math.round(h.h * PX);
      var c = document.createElement('canvas'); c.width = cw; c.height = ch;
      var x = c.getContext('2d');
      var gr = x.createLinearGradient(0, 0, cw, ch); gr.addColorStop(0, '#4A5467'); gr.addColorStop(1, '#3F485A');
      x.fillStyle = gr; x.fillRect(0, 0, cw, ch);
      for (var i = 0; i <= h.w; i++) { x.fillStyle = i % 3 ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.07)'; x.fillRect(Math.round(i * PX), 0, 1, ch); }
      for (i = 0; i <= h.h; i++) { x.fillStyle = i % 3 ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.07)'; x.fillRect(0, Math.round(i * PX), cw, 1); }
      peindreCad(x, h, PX);
      x.font = '600 ' + Math.round(PX * 0.42) + 'px Inter, system-ui, sans-serif'; x.textBaseline = 'top';
      liste.forEach(function (e) {
        var rx = (e.x - h.x) * PX, ry = (e.y - h.y) * PX, rw = e.largeur * PX, rh = e.profondeur * PX;
        x.fillStyle = e.statut === 'attribue' ? 'rgba(15,99,149,0.45)' : e.statut === 'option' ? 'rgba(255,182,92,0.30)' : 'rgba(255,255,255,0.06)';
        x.fillRect(rx, ry, rw, rh);
        x.strokeStyle = e.statut === 'libre' ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.85)';
        x.lineWidth = 2; x.setLineDash(e.statut === 'libre' ? [7, 6] : []);
        x.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2); x.setLineDash([]);
        if (!(e.hall === 'B' && e.type === 'exposant')) { x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillText(e.num || '', rx + 5, ry + 4); }
      });
      var tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      return tex;
    }

    // ---------- Plan CAD : peinture au sol et objets montés ----------
    // Zones, flux et points d'eau peints sur un sol (r = rectangle du site couvert par la toile)
    function peindreCad(x, r, PX) {
      if (!CADP) return;
      function px(p) { return [(p[0] - r.x) * PX, (p[1] - r.y) * PX]; }
      function chemin(pts, ferme) { x.beginPath(); pts.forEach(function (p, i) { var q = px(p); if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); if (ferme) x.closePath(); }
      function rgba(hex, a) { var h = String(hex || '#10233F').replace('#', ''); if (h.length === 3) h = h.replace(/(.)/g, '$1$1'); var n = parseInt(h, 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
      CADP.zones.forEach(function (z) {
        var k = z.zkind || '', t = String(z.label || '');
        var issue = k === 'interdite' || /issue de secours/i.test(t);
        chemin(z.pts, true);
        if (issue) {
          x.fillStyle = 'rgba(47,163,107,0.22)'; x.fill();
          x.save(); chemin(z.pts, true); x.clip(); x.strokeStyle = 'rgba(47,163,107,0.55)'; x.lineWidth = Math.max(1, PX * 0.06);
          var bb = boiteO(z), p0 = px([bb.x, bb.y]), lw = bb.w * PX, lh = bb.h * PX;
          for (var s = -lh; s < lw; s += PX * 0.45) { x.beginPath(); x.moveTo(p0[0] + s, p0[1] + lh); x.lineTo(p0[0] + s + lh, p0[1]); x.stroke(); }
          x.restore(); chemin(z.pts, true); x.strokeStyle = 'rgba(47,163,107,0.9)'; x.lineWidth = Math.max(1, PX * 0.07); x.stroke();
          return;
        }
        if (k === 'circulation') { x.fillStyle = 'rgba(255,255,255,0.05)'; x.fill(); return; }
        if (k === 'reserve') { x.fillStyle = 'rgba(16,35,63,0.22)'; x.fill(); return; }
        if (k === 'public') { x.fillStyle = rgba(z.fill || '#9FD4F2', 0.08); x.fill(); x.strokeStyle = rgba(z.fill || '#9FD4F2', 0.4); x.lineWidth = Math.max(1, PX * 0.05); x.stroke(); return; }
        x.fillStyle = rgba(z.fill || '#F6A9C6', 0.22); x.fill(); x.strokeStyle = rgba(z.fill || '#F6A9C6', 0.7); x.lineWidth = Math.max(1, PX * 0.06); x.stroke();
      });
      CADP.eau.forEach(function (c) { var q = px([c[0] - 0.22, c[1] - 0.22]); x.fillStyle = 'rgba(74,155,209,0.85)'; x.fillRect(q[0], q[1], 0.44 * PX, 0.44 * PX); });
      // Les flèches de flux ne sont plus peintes au sol : le calque « Circulation » les montre, animées.
    }

    function planCad() {
      var R = CADP, BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 14), SPH = new THREE.SphereGeometry(0.5, 14, 10);
      var LOTS = {}, o3 = new THREE.Object3D();
      function lot(cle, geo, m) { return LOTS[cle] || (LOTS[cle] = { geo: geo, mat: m, m: [] }); }
      function poser(geo, m, x, y, z, sx, sy, sz, ry, cle) { o3.position.set(x, y, z); o3.rotation.set(0, ry || 0, 0); o3.scale.set(sx, sy, sz); o3.updateMatrix(); lot((cle || '') + geo.uuid + m.uuid, geo, m).m.push(o3.matrix.clone()); }
      function finirLots() {
        Object.keys(LOTS).forEach(function (k) {
          var L = LOTS[k], im = new THREE.InstancedMesh(L.geo, L.mat, L.m.length);
          L.m.forEach(function (m, i) { im.setMatrixAt(i, m); });
          im.castShadow = true; im.receiveShadow = true; im.raycast = function () {}; scene.add(im);
        });
      }
      function solA(x, y) { var t = 0; R.estrades.forEach(function (e) { if (dansR(x, y, e.b, -0.02)) t = Math.max(t, e.top); }); return 0.2 + t; }
      // Repère local d'un objet du plan : lx le long de sa largeur, lz le long de sa profondeur
      function loc(o, lx, lz) {
        var a = (o.rot || 0) * Math.PI / 180, c = centreO(o);
        return P(c[0] + lx * Math.cos(a) - lz * Math.sin(a), c[1] + lx * Math.sin(a) + lz * Math.cos(a));
      }
      function vers(o, px, py) { var a = -(o.rot || 0) * Math.PI / 180, c = centreO(o), dx = px - c[0], dy = py - c[1]; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; }
      function ry(o) { return -(o.rot || 0) * Math.PI / 180; }
      function B(o, lx, lz, lw, ld, y0, hy, couleur, opts, geo) {
        var p = loc(o, lx, lz); poser(geo || BOX, typeof couleur === 'string' ? mat(couleur, opts) : couleur, p.x, y0 + hy / 2, p.z, lw, hy, ld, ry(o));
      }
      var LUM = { emissive: '#FFF6D8', emissiveIntensity: 0.9 };
      // Bars FLORE : comptoir habillé de lattes de bois, plateau sombre, repose-pieds ; arrière-bar avec frigos vitrés,
      // verres, bouteilles et ardoise ; tout est placé sur les objets « comptoir », « tireuse » et « préparation » du plan
      var ZBARS = CADP ? CADP.bars || [] : [];
      function dansBar(o) { var c = centreO(o); return ZBARS.some(function (z) { return dansR(c[0], c[1], z, 0.2); }); }
      var texLattes = (function () { var cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; var x = cv.getContext('2d'); for (var i = 0; i < 16; i++) { x.fillStyle = ['#C99A66', '#B8875A', '#D4A774', '#BF9061'][i % 4]; x.fillRect(i * 16, 0, 15, 128); } var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; })();
      // Accueil : comptoirs Info festival et Accréditations, façade imprimée côté public (à l'opposé de la toile tendue)
      function comptoirAccueil(o, b, t) {
        var w = o.w, d = o.h, hz = w >= d, oc = centreO(o), toile = CADP.objets.filter(function (x) { return x.sym === 'toileTendue'; }).sort(function (p, q) { var a = centreO(p), c = centreO(q); return Math.hypot(a[0] - oc[0], a[1] - oc[1]) - Math.hypot(c[0] - oc[0], c[1] - oc[1]); })[0];
        var tc = toile ? centreO(toile) : [oc[0] - 1, oc[1]], sg = hz ? (oc[1] >= tc[1] ? 1 : -1) : (oc[0] >= tc[0] ? 1 : -1);
        B(o, 0, 0, w, d, b, 1.02, C.blanc); B(o, 0, 0, w + 0.06, d + 0.06, b + 1.02, 0.05, C.bois);
        B(o, hz ? 0 : -sg * 0.05, hz ? -sg * 0.05 : 0, hz ? w * 0.96 : 0.04, hz ? 0.04 : d * 0.96, b + 0.05, 0.02, '#DAEF52', { emissive: '#DAEF52', emissiveIntensity: 0.6 });
        var txt = /accr/i.test(t) ? 'Accréditations' : 'Info festival', L2 = (hz ? w : d) * 0.92, en = enseigne(txt, L2, 0.36, '#10233F', '#FFFFFF');
        var pe = hz ? loc(o, 0, sg * (d / 2 + 0.008)) : loc(o, sg * (w / 2 + 0.008), 0); en.position.set(pe.x, b + 0.68, pe.z);
        en.rotation.y = ry(o) + (hz ? (sg > 0 ? 0 : Math.PI) : (sg > 0 ? Math.PI / 2 : -Math.PI / 2)); scene.add(en);
        var lo = panneauLogo(LOGO_FLORE.blanc, Math.min(1.0, L2 * 0.5), 0.3, { fond: '#10233F', marge: 0.04 }); lo.position.set(pe.x, b + 0.32, pe.z); lo.rotation.y = en.rotation.y; scene.add(lo);
      }
      function comptoirBar(o, b) {
        var w = o.w, d = o.h, lg = Math.max(w, d), pr = Math.min(w, d), hz = w >= d;
        function X(u, v, su, sv, y0, hy, c, op) { if (hz) B(o, u, v, su, sv, y0, hy, c, op); else B(o, v, u, sv, su, y0, hy, c, op); }
        var face = texLattes.clone(); face.needsUpdate = true; face.repeat.set(lg / 1.2, 1);
        X(0, 0, lg, pr, b, 1.02, new THREE.MeshStandardMaterial({ map: face, roughness: 0.8 }));
        X(0, 0, lg + 0.06, pr + 0.12, b + 1.02, 0.05, '#1B2029', { roughness: 0.35 });
        X(0, 0, lg - 0.04, pr + 0.02, b + 0.04, 0.03, '#DAEF52', { emissive: '#DAEF52', emissiveIntensity: 0.7 });
        [-1, 1].forEach(function (sg) { X(0, sg * (pr / 2 + 0.16), lg * 0.96, 0.03, b + 0.22, 0.03, '#C9D0D8', { metalness: 0.85, roughness: 0.2 }); });
        for (var k = 0; k < Math.floor(lg / 0.5); k++) X(-lg / 2 + 0.25 + k * 0.5, -pr * 0.15, 0.07, 0.07, b + 1.07, 0.14, '#F4F7FB', { transparent: true, opacity: 0.55, roughness: 0.05 });
      }
      function arriereBar(o, b) {
        var w = o.w, d = o.h, lg = Math.max(w, d), pr = Math.min(w, d), hz = w >= d, k;
        function X(u, v, su, sv, y0, hy, c, op) { if (hz) B(o, u, v, su, sv, y0, hy, c, op); else B(o, v, u, sv, su, y0, hy, c, op); }
        X(0, 0, lg, pr, b + 0.86, 0.04, '#C9D0D8', { metalness: 0.7, roughness: 0.3 });
        X(-lg * 0.25, 0, lg * 0.48, pr * 0.94, b, 0.86, '#E3E8EF', { metalness: 0.4, roughness: 0.4 });
        X(-lg * 0.25, -pr * 0.48, lg * 0.44, 0.01, b + 0.08, 0.7, '#CFE9F7', { emissive: '#9FD4F2', emissiveIntensity: 0.35, transparent: true, opacity: 0.85 });
        for (k = 0; k < 6; k++) X(-lg * 0.42 + k * lg * 0.07, -pr * 0.3, 0.06, 0.06, b + 0.18 + (k % 2) * 0.3, 0.22, ['#DAEF52', '#F6A9C6', '#FFB65C'][k % 3]);
        X(lg * 0.25, 0, lg * 0.48, pr * 0.94, b, 0.86, '#2A2F3A');
        for (k = 0; k < 8; k++) X(lg * 0.06 + k * lg * 0.05, pr * 0.2, 0.06, 0.06, b + 0.9, 0.26, ['#3F7D4A', '#8A5A2B', '#E9EEF3', '#B33A3A'][k % 4], { roughness: 0.2 });
        for (k = 0; k < 10; k++) X(-lg * 0.45 + k * lg * 0.05, pr * 0.15, 0.07, 0.07, b + 0.9, 0.12, '#F4F7FB', { transparent: true, opacity: 0.5, roughness: 0.05 });
        X(0, pr / 2 + 0.03, lg * 0.6, 0.03, b + 1.25, 0.6, '#1F2A24');
        X(0, pr / 2 + 0.01, lg * 0.54, 0.006, b + 1.32, 0.46, '#E9EEF3', { emissive: '#FFFFFF', emissiveIntensity: 0.15 });
      }
      // Espace enfants : couleurs vives, mobilier à hauteur d'enfant, dessins à la craie
      var VIF = { jaune: '#FFD23F', rose: '#FF8FB1', 'bleu ciel': '#7CCBF2', vert: '#8BD17C', orange: '#FFA94D' }, VIFS = ['#FFD23F', '#FF8FB1', '#7CCBF2', '#8BD17C', '#FFA94D', '#B9A7F5'], nv2 = 0;
      function texDessins(lg) {
        var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 280; var x = cv.getContext('2d');
        x.fillStyle = '#2F5D50'; x.fillRect(0, 0, 1024, 280); x.lineCap = 'round'; x.lineJoin = 'round';
        var R0 = (function () { var a = 7; return function () { a = (a * 9301 + 49297) % 233280; return a / 233280; }; })();
        for (var i = 0; i < 16; i++) {
          var cx = 40 + i * 62 + R0() * 20, cy = 70 + R0() * 150, c = ['#FFFFFF', '#FFD23F', '#FF8FB1', '#7CCBF2', '#8BD17C', '#FFA94D'][i % 6], k = i % 5;
          x.strokeStyle = c; x.lineWidth = 5; x.beginPath();
          if (k === 0) { x.arc(cx, cy, 22, 0, 6.28); for (var r = 0; r < 8; r++) { var a = r * 0.785; x.moveTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28); x.lineTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40); } }
          else if (k === 1) { for (var f = 0; f < 5; f++) { var b = f * 1.256; x.moveTo(cx, cy); x.arc(cx + Math.cos(b) * 14, cy + Math.sin(b) * 14, 10, 0, 6.28); } x.moveTo(cx, cy + 12); x.lineTo(cx, cy + 60); }
          else if (k === 2) { x.rect(cx - 25, cy - 5, 50, 40); x.moveTo(cx - 32, cy - 3); x.lineTo(cx, cy - 32); x.lineTo(cx + 32, cy - 3); }
          else if (k === 3) { x.moveTo(cx - 30, cy); for (var q = 0; q < 6; q++) x.quadraticCurveTo(cx - 25 + q * 10, cy + (q % 2 ? -24 : 24), cx - 20 + q * 10, cy); }
          else { x.arc(cx, cy - 18, 12, 0, 6.28); x.moveTo(cx, cy - 6); x.lineTo(cx, cy + 26); x.moveTo(cx - 18, cy + 6); x.lineTo(cx + 18, cy + 6); x.moveTo(cx, cy + 26); x.lineTo(cx - 12, cy + 48); x.moveTo(cx, cy + 26); x.lineTo(cx + 12, cy + 48); }
          x.stroke();
        }
        var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
      }
      function texTapis(rond, mousse) {
        var cv = document.createElement('canvas'); cv.width = cv.height = 256; var x = cv.getContext('2d');
        if (mousse) { for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { x.fillStyle = VIFS[(i + j * 2) % 6]; x.fillRect(i * 64, j * 64, 64, 64); x.strokeStyle = 'rgba(0,0,0,0.12)'; x.strokeRect(i * 64 + 1, j * 64 + 1, 62, 62); } }
        else { x.fillStyle = '#FFF4D6'; x.fillRect(0, 0, 256, 256); for (var r = 6; r > 0; r--) { x.fillStyle = VIFS[r % 6]; x.globalAlpha = 0.55; x.beginPath(); x.arc(128, 128, r * 20, 0, 6.28); x.fill(); } x.globalAlpha = 1; }
        var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
      }
      function tapisSol(o, b, rond, mousse, h) {
        var pc = loc(o, 0, 0), m = new THREE.Mesh(rond ? new THREE.CircleGeometry(Math.min(o.w, o.h) / 2, 40) : new THREE.PlaneGeometry(o.w, o.h), new THREE.MeshStandardMaterial({ map: texTapis(rond, mousse), roughness: 1 }));
        m.rotation.x = -Math.PI / 2; m.rotation.z = ry(o); m.position.set(pc.x, b + (h || 0.012), pc.z); m.receiveShadow = true; m.userData.sansContour = true; m.raycast = function () {}; scene.add(m);
        if (mousse) for (var k = 0; k < 3; k++) B(o, -o.w / 2 + 0.45 + k * 0.6, o.h / 2 - 0.45 - (k % 2) * 0.4, 0.34, 0.34, b + 0.03, 0.34, VIFS[(k + 2) % 6]);
      }
      // Espace bien-être : palette douce (lavande, sauge, sarcelle) ; cabine en voilage ouverte côté allée
      var DOUX = ['#D9CFF7', '#5FBFCB', '#B9C9B4', '#7552E0'], nd = 0;
      function cabine(o, b, t) {
        var w = o.w, d = o.h, h = 2.3, voile = mat('#F5F1FB', { transparent: true, opacity: 0.5, side: THREE.DoubleSide, roughness: 1 });
        [-1, 1].forEach(function (k) { B(o, k * (w / 2 - 0.04), d / 2 - 0.04, 0.08, 0.08, b, h, C.bois); });
        B(o, 0, d / 2 - 0.04, w, 0.07, b + h - 0.07, 0.07, C.bois); B(o, -w / 2 + 0.02, 0, 0.05, d, b + h - 0.07, 0.07, C.bois); B(o, w / 2 - 0.02, 0, 0.05, d, b + h - 0.07, 0.07, C.bois);
        B(o, -w / 2 + 0.03, 0, 0.012, d - 0.1, b, h - 0.12, voile); B(o, w / 2 - 0.03, 0, 0.012, d - 0.1, b, h - 0.12, voile);
        B(o, -w * 0.22, d / 2 - 0.04, w * 0.55, 0.012, b, h - 0.12, voile);
        B(o, w / 2 - 0.2, d / 2 - 0.06, 0.2, 0.2, b, h - 0.25, voile, null, CYL);
        B(o, 0, 0, w - 0.1, d - 0.1, b, 0.012, '#EADFC9');
        var nom = court(t.replace(/^cabine voilage\s*·\s*/i, '')), lw = Math.min(w - 0.3, 1.7);
        var pq = enseigne(nom, lw, 0.24, '#D9BB8F', '#3A2414'), pe = loc(o, 0, d / 2 + 0.005); pq.position.set(pe.x, b + h - 0.2, pe.z); pq.rotation.y = ry(o); scene.add(pq);
        var lp = loc(o, 0, 0); halo(lp.x, lp.z, 1.5, '#FFC48A', 0.5);
      }

      // 1. Plan d'architecte au sol : murs, portes et sanitaires du bâtiment, peints sous la maquette
      var F = { x: ZONE_CAD.x0 - 1, y: ZONE_CAD.y0, w: ZONE_CAD.x1 - ZONE_CAD.x0 + 2, h: ZONE_CAD.y1 - ZONE_CAD.y0 + 1 }, PXF = 14;
      var cf = document.createElement('canvas'); cf.width = Math.round(F.w * PXF); cf.height = Math.round(F.h * PXF);
      var xf = cf.getContext('2d');
      xf.fillStyle = '#ECE5D6'; BATI.forEach(function (b) { xf.fillRect((b.x - F.x) * PXF, (b.y - F.y) * PXF, b.w * PXF, b.h * PXF); });
      if (R.audi) { xf.fillStyle = '#E7E0F5'; xf.fillRect((R.audi.x - F.x) * PXF, (R.audi.y - F.y) * PXF, R.audi.w * PXF, R.audi.h * PXF); }
      peindreCad(xf, F, PXF);
      var TEINTE = { '#2a2f3a': 'rgba(16,35,63,0.85)', '#0097a7': 'rgba(0,151,167,0.9)', '#d62828': 'rgba(214,40,40,0.85)' };
      xf.lineCap = 'round';
      R.fond.forEach(function (o) {
        xf.beginPath(); o.pts.forEach(function (p, i) { var X = (p[0] - F.x) * PXF, Y = (p[1] - F.y) * PXF; if (i) xf.lineTo(X, Y); else xf.moveTo(X, Y); });
        xf.strokeStyle = TEINTE[o.fill] || 'rgba(90,96,110,0.55)'; xf.lineWidth = Math.max(1, (o.thick || 0.04) * PXF * 1.4); xf.stroke();
      });
      [HALLS.A, HALLS.B].forEach(function (h) { xf.clearRect((h.x - F.x) * PXF - 1, (h.y - F.y) * PXF - 1, h.w * PXF + 2, h.h * PXF + 2); });
      var tf = new THREE.CanvasTexture(cf); tf.colorSpace = THREE.SRGBColorSpace; tf.anisotropy = 8;
      var planSol = new THREE.Mesh(new THREE.PlaneGeometry(F.w, F.h), new THREE.MeshStandardMaterial({ map: tf, transparent: true, alphaTest: 0.35, roughness: 0.9 }));
      var pc = P(F.x + F.w / 2, F.y + F.h / 2); planSol.rotation.x = -Math.PI / 2; planSol.position.set(pc.x, 0.204, pc.z); planSol.receiveShadow = true;
      planSol.userData.sansContour = true; planSol.raycast = function () {}; scene.add(planSol);

      // 2. Murs du bâtiment (foyer, sanitaires, auditorium) montés à 2 m en maquette coupée, coiffés de marine
      var mMur = mat('#F4EEE2', { roughness: 0.92 }), mChap = plat('#10233F');
      R.murs.forEach(function (s) {
        var a = P(s.a[0], s.a[1]), b = P(s.b[0], s.b[1]), ang = Math.atan2(b.z - a.z, b.x - a.x);
        poser(BOX, mMur, (a.x + b.x) / 2, 0.2 + 1.0, (a.z + b.z) / 2, s.l + 0.04, 2.0, 0.12, -ang);
        poser(BOX, mChap, (a.x + b.x) / 2, 0.2 + 2.02, (a.z + b.z) / 2, s.l + 0.05, 0.05, 0.16, -ang);
      });

      // 3. Treillis (tours, ponts, cerce) : un motif en croix sur des boîtes, sans géométrie lourde
      var cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; var xv = cv.getContext('2d');
      xv.strokeStyle = '#FFFFFF'; xv.lineWidth = 6; xv.strokeRect(3, -4, 58, 72); xv.lineWidth = 4; xv.beginPath(); xv.moveTo(3, 0); xv.lineTo(61, 64); xv.moveTo(61, 0); xv.lineTo(3, 64); xv.stroke();
      var tT = new THREE.CanvasTexture(cv); tT.wrapS = tT.wrapT = THREE.RepeatWrapping;
      var mTreillis = new THREE.MeshStandardMaterial({ map: tT, color: '#C9CED6', metalness: 0.45, roughness: 0.4, alphaTest: 0.5, side: THREE.DoubleSide });
      var geoT = {};
      function treillis(long, cote) {   // boîte de section « cote », longue de « long » sur l'axe y, motif répété
        var k = long.toFixed(2) + '/' + cote; if (geoT[k]) return geoT[k];
        var g = new THREE.BoxGeometry(cote, long, cote), uv = g.attributes.uv, rep = Math.max(1, Math.round(long / cote));
        for (var i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * rep);
        return (geoT[k] = g);
      }
      function hauteurPont(o) {
        var t = String(o.label || ''); if (/\bà\s+\d/.test(t)) return hauteurLib(t, 6);
        var best = null, dmin = 1.6;
        o.pts.forEach(function (p) { R.accroches.forEach(function (a) { var d = Math.hypot(a.c[0] - p[0], a.c[1] - p[1]); if (d < dmin) { dmin = d; best = a; } }); });
        if (best) return best.h - 0.15;
        return /portique/i.test(t) ? 3.2 : 6;
      }
      R.ponts.forEach(function (o) {
        var hb = hauteurPont(o); o._h = hb;
        for (var i = 0; i < o.pts.length - 1; i++) {
          var a = P(o.pts[i][0], o.pts[i][1]), b = P(o.pts[i + 1][0], o.pts[i + 1][1]), lg = Math.hypot(b.x - a.x, b.z - a.z); if (lg < 0.05) continue;
          var m = new THREE.Mesh(treillis(lg, 0.29), mTreillis); m.castShadow = true;
          m.position.set((a.x + b.x) / 2, 0.2 + hb, (a.z + b.z) / 2); m.rotation.set(0, -Math.atan2(b.z - a.z, b.x - a.x), Math.PI / 2, 'YXZ');
          m.userData.sansContour = true; m.raycast = function () {}; scene.add(m);
        }
      });
      function distPont(x, y) {   // pont le plus proche d'un point : distance et hauteur
        var best = { d: 1e9, h: 6 };
        R.ponts.forEach(function (o) {
          for (var i = 0; i < o.pts.length - 1; i++) {
            var a = o.pts[i], b = o.pts[i + 1], vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1;
            var t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / l2)), d = Math.hypot(a[0] + t * vx - x, a[1] + t * vy - y);
            if (d < best.d) best = { d: d, h: o._h || 6 };
          }
        });
        return best;
      }

      // 4. Les objets du plan, un par un
      var C = { blanc: '#FFFFFF', creme: '#F4EEE2', marine: '#10233F', noir: '#151B26', gris: '#2C3545', metal: '#C9CED6', bois: '#E8C9A2', vert: '#5FA36B' };
      var PAST = ['#F6A9C6', '#FFB65C', '#B9A7F5', '#9FD4F2'], np = 0;
      var sieges = [], toiles = [], plateau = [], scn = R.scene, audiS = R.audiScene;
      var cibleAudi = audiS ? [audiS.x + audiS.w / 2, audiS.y + audiS.h / 2] : null;
      function tableau(o, b, couleur) { B(o, 0, 0, o.w, o.h, b + 0.72, 0.04, C.blanc); B(o, 0, 0, o.w - 0.06, o.h - 0.06, b, 0.72, couleur || '#E9E3D6'); }
      function chaise(o, lx, lz, b, rot, coul) {
        var p = loc(o, lx, lz), r = ry(o) + (rot || 0);
        poser(BOX, mat(coul), p.x, b + 0.23, p.z, 0.42, 0.46, 0.42, r);
        var dx = Math.sin(r) * -0.19, dz = Math.cos(r) * -0.19;
        poser(BOX, mat(coul), p.x + dx, b + 0.7, p.z + dz, 0.42, 0.48, 0.05, r);
      }
      // Régie FOH détaillée : table habillée de noir, console son (faders, pont d'écrans, enceintes de proximité, rack),
      // console lumière (écrans, touches, faders) et mélangeur vidéo avec retours, lampes col de cygne, sièges tournés vers la scène
      function regieFoh(o, b, t) {
        var lgx = o.w >= o.h, Lg = Math.max(o.w, o.h), Pr = Math.min(o.w, o.h), oc = centreO(o);
        var cib = scn ? vers(o, scn.x + scn.w / 2, scn.y + scn.h / 2) : [0, -1];
        if (R.audi && audiS && dansR(oc[0], oc[1], R.audi, 0.5)) cib = vers(o, audiS.x + audiS.w / 2, audiS.y + audiS.h / 2);
        var sf = (lgx ? cib[1] : cib[0]) >= 0 ? 1 : -1;
        function X(u, v, su, sv, y0, hy, c, op) { if (lgx) B(o, u, v * sf, su, sv, y0, hy, c, op); else B(o, v * sf, u, sv, su, y0, hy, c, op); }
        function ecran(u, v, la, ha, y0, coul) { X(u, v, la + 0.04, 0.035, y0, ha + 0.04, '#0F141B'); X(u, v - 0.022, la, 0.01, y0 + 0.02, ha, coul, { emissive: coul, emissiveIntensity: 0.6 }); }
        var H = 0.76, yt = b + H, son = /\bson\b/i.test(t), lum = /lumi/i.test(t), vid = /vid[ée]o|captation|enregistrement/i.test(t), k, u;
        X(0, 0, Lg, Pr, b + H - 0.04, 0.04, '#1B2029');
        X(0, Pr / 2 - 0.015, Lg, 0.03, b, H - 0.04, '#0E1116');
        [-1, 1].forEach(function (sg) { X(sg * (Lg / 2 - 0.02), 0, 0.04, Pr, b, H - 0.04, '#0E1116'); });
        if (son) {
          var cw = Math.min(1.5, Lg * 0.6), cx = -Lg * 0.12;
          X(cx, -Pr * 0.08, cw, Pr * 0.52, yt, 0.06, '#2A303B');
          for (k = 0; k < 24; k++) {
            u = cx - cw / 2 + 0.06 + k * (cw - 0.12) / 23;
            X(u, -Pr * 0.14, 0.012, Pr * 0.3, yt + 0.06, 0.005, '#8E98A5');
            X(u, -Pr * 0.27 + rnd() * Pr * 0.24, 0.032, 0.022, yt + 0.065, 0.018, k % 8 === 7 ? '#E5457A' : '#EEF1F5');
          }
          X(cx, Pr * 0.18, cw, 0.08, yt, 0.36, '#151A22');
          X(cx, Pr * 0.18 - 0.045, cw * 0.9, 0.01, yt + 0.07, 0.24, '#6FC3F7', { emissive: '#4FB3F0', emissiveIntensity: 0.75 });
          [-1, 1].forEach(function (sg) { X(cx + sg * (cw / 2 + 0.13), Pr * 0.18, 0.17, 0.2, yt, 0.28, '#101318'); X(cx + sg * (cw / 2 + 0.13), Pr * 0.18 - 0.102, 0.1, 0.005, yt + 0.12, 0.1, '#2A2F3A'); });
          X(Lg / 2 - 0.32, -Pr * 0.05, 0.36, 0.26, yt, 0.02, '#3A404C');
          ecran(Lg / 2 - 0.32, Pr * 0.2, 0.42, 0.26, yt + 0.02, '#9FD4F2');
          X(Lg / 2 - 0.3, -Pr / 2 - 0.42, 0.52, 0.56, b, 1.1, '#1A1F29');
          for (k = 0; k < 5; k++) X(Lg / 2 - 0.3, -Pr / 2 - 0.42 + 0.285, 0.42, 0.01, b + 0.22 + k * 0.17, 0.04, k % 2 ? '#2BA7DF' : '#DAEF52', { emissive: k % 2 ? '#2BA7DF' : '#DAEF52', emissiveIntensity: 0.6 });
        } else if (lum) {
          var mw = Math.min(1.35, Lg * 0.56), m0 = -Lg * 0.16;
          X(m0, -Pr * 0.06, mw, Pr * 0.56, yt, 0.07, '#22262E');
          for (k = 0; k < 20; k++) X(m0 - mw * 0.42 + (k % 10) * mw * 0.093, -Pr * 0.3 + Math.floor(k / 10) * 0.08, 0.045, 0.045, yt + 0.07, 0.016, k % 4 === 0 ? '#F2C230' : '#3A404C');
          for (k = 0; k < 10; k++) X(m0 - mw * 0.42 + k * mw * 0.093, -Pr * 0.1, 0.012, 0.14, yt + 0.07, 0.005, '#8E98A5');
          [-1, 0, 1].forEach(function (j) { ecran(m0 + j * mw * 0.34, Pr * 0.2, mw * 0.3, 0.2, yt + 0.02, '#FFB65C'); });
          if (vid) {
            X(Lg / 2 - 0.42, -Pr * 0.1, 0.66, Pr * 0.42, yt, 0.05, '#2A303B');
            for (k = 0; k < 8; k++) X(Lg / 2 - 0.68 + k * 0.075, -Pr * 0.14, 0.05, 0.05, yt + 0.05, 0.015, k === 2 ? '#E5457A' : k === 5 ? '#22C55E' : '#C9CED6');
            [0, 1].forEach(function (j) { ecran(Lg / 2 - 0.62 + j * 0.42, Pr * 0.24, 0.38, 0.24, yt + 0.02, '#9FD4F2'); });
          }
        } else {
          X(-Lg * 0.15, -Pr * 0.05, Math.min(0.9, Lg * 0.5), Pr * 0.5, yt, 0.06, '#2A303B');
          for (k = 0; k < 12; k++) X(-Lg * 0.15 - Math.min(0.9, Lg * 0.5) / 2 + 0.06 + k * (Math.min(0.9, Lg * 0.5) - 0.12) / 11, -Pr * 0.1, 0.012, Pr * 0.26, yt + 0.06, 0.005, '#8E98A5');
          ecran(Lg * 0.25, Pr * 0.2, Math.min(0.5, Lg * 0.3), 0.3, yt + 0.02, '#9FD4F2');
          if (vid && Lg > 1.2) ecran(-Lg * 0.15, Pr * 0.25, 0.42, 0.26, yt + 0.02, '#9FD4F2');
        }
        [-0.32, 0.3].forEach(function (f) { X(f * Lg, Pr * 0.34, 0.02, 0.02, yt, 0.34, '#111'); X(f * Lg, Pr * 0.26, 0.07, 0.07, yt + 0.32, 0.04, '#FFE7A3', { emissive: '#FFD27A', emissiveIntensity: 1 }); });
        var nS = Lg > 1.8 ? 2 : 1;
        for (k = 0; k < nS; k++) {
          var us = nS === 2 ? (k ? 0.35 : -0.55) * Lg / 2.4 * 1.0 : 0, vs = -(Pr / 2 + 0.36);
          chaise(o, lgx ? us : vs * sf, lgx ? vs * sf : us, b, lgx ? (sf > 0 ? 0 : Math.PI) : (sf > 0 ? Math.PI / 2 : -Math.PI / 2), '#2A2F3A');
        }
      }
      function panneau(o, b, hy, couleur, opts) { var long = Math.max(o.w, o.h), ep = Math.min(o.w, o.h, 0.12); B(o, 0, 0, o.w >= o.h ? long : ep, o.w >= o.h ? ep : long, b, hy, couleur, opts); }
      var lyres = 0, surfaces = [];
      R.objets.forEach(function (o) { if (/^(comptoir|table)$/.test(o.sym || '')) surfaces.push({ b: boiteO(o), top: o.sym === 'comptoir' ? 1.05 : 0.76 }); });
      function surQuoi(x, y) { for (var i = 0; i < surfaces.length; i++) if (dansR(x, y, surfaces[i].b, -0.02)) return surfaces[i].top; return 0; }
      R.objets.forEach(function (o) {
        var s = o.sym || '', t = String(o.label || ''), lt = t.toLowerCase(), c = centreO(o), b = s === 'praticable' ? 0.2 : solA(c[0], c[1]), w = o.w, d = o.h;
        switch (s) {
          case 'table':
            if (/basse/.test(lt)) { B(o, 0, 0, w, d, b, 0.42, C.blanc); break; }
            if (/pr[ée]paration/.test(lt) && dansBar(o)) { arriereBar(o, b); break; }
            tableau(o, b, /pr[ée]paration/.test(lt) ? '#C9D1DB' : null); break;
          case 'tableChaises':
            B(o, 0, 0, 1.8, 0.8, b + 0.72, 0.04, C.bois); B(o, 0, 0, 0.12, 0.6, b, 0.72, C.marine);
            for (var k = 0; k < 6; k++) chaise(o, (k % 3 - 1) * 0.6, k < 3 ? -0.62 : 0.62, b, k < 3 ? 0 : Math.PI, PAST[(np + (k < 3 ? 0 : 1)) % 4]);
            np++; break;
          case 'chaise': chaise(o, 0, 0, b, 0, PAST[np++ % 4]); break;
          case 'comptoir':
            if (dansBar(o)) { comptoirBar(o, b); break; }
            if (/comptoir (info|accr)/.test(lt)) { comptoirAccueil(o, b, t); break; }
            B(o, 0, 0, w, d, b, 1.0, /croque/.test(lt) ? '#FFB65C' : C.blanc); B(o, 0, 0, w + 0.04, d + 0.04, b + 1.0, 0.05, C.marine); break;
          case 'brasserie':
            var lg = Math.max(w, d), pr = Math.min(w, d), long = w >= d;
            B(o, 0, 0, long ? lg : 0.62, long ? 0.62 : lg, b + 0.72, 0.05, C.bois); B(o, 0, 0, long ? lg - 0.3 : 0.1, long ? 0.1 : lg - 0.3, b, 0.72, C.marine);
            [-1, 1].forEach(function (sg) { B(o, long ? 0 : sg * (pr / 2 - 0.15), long ? sg * (pr / 2 - 0.15) : 0, long ? lg : 0.28, long ? 0.28 : lg, b, 0.45, C.bois); });
            break;
          case 'tireuse':
            // Colonne de tirage chromée : 4 becs, manettes de couleur, égouttoir
            var lgT = Math.max(w, d), hzT = w >= d, nb = /(\d+)\s*becs?/.exec(lt), nB = nb ? Math.min(6, +nb[1]) : 4, mCh = { metalness: 0.85, roughness: 0.2 };
            B(o, 0, 0, hzT ? lgT * 0.9 : 0.12, hzT ? 0.12 : lgT * 0.9, b + 1.05, 0.02, '#1B2029');
            B(o, 0, 0, hzT ? lgT * 0.8 : 0.07, hzT ? 0.07 : lgT * 0.8, b + 1.07, 0.38, '#C9D0D8', mCh);
            for (var kB = 0; kB < nB; kB++) {
              var uB = -lgT * 0.33 + kB * (lgT * 0.66) / Math.max(1, nB - 1);
              B(o, hzT ? uB : 0.06, hzT ? 0.06 : uB, 0.03, 0.03, b + 1.3, 0.12, '#C9D0D8', mCh);
              B(o, hzT ? uB : 0.06, hzT ? 0.06 : uB, 0.035, 0.035, b + 1.42, 0.16, ['#DAEF52', '#F6A9C6', '#9FD4F2', '#FFB65C', '#B9A7F5', '#FFFFFF'][kB % 6]);
            }
            break;
          case 'vestiaire':
            var lgv = Math.max(w, d), lx = w >= d;
            [-1, 1].forEach(function (sg) { B(o, lx ? sg * (lgv / 2 - 0.03) : 0, lx ? 0 : sg * (lgv / 2 - 0.03), 0.04, 0.04, b, 1.65, C.metal); });
            B(o, 0, 0, lx ? lgv : 0.03, lx ? 0.03 : lgv, b + 1.62, 0.03, C.metal);
            for (var v = 0; v < 5; v++) { var off = -lgv / 2 + 0.18 + v * (lgv - 0.36) / 4; B(o, lx ? off : 0, lx ? 0 : off, lx ? 0.1 : 0.34, lx ? 0.34 : 0.1, b + 0.7, 0.88, PAST[(v + np) % 4]); }
            np++; break;
          case 'tabouret':
            if (/pouf/.test(lt)) { B(o, 0, 0, w, d, b, 0.38, DOUX[nd++ % 3], null, CYL); break; }
            B(o, 0, 0, w, d, b + 0.66, 0.05, C.bois, null, CYL); B(o, 0, 0, 0.05, 0.05, b, 0.66, C.metal, null, CYL); break;
          case 'tableronde':
            var hT = /basse/.test(lt) ? 0.42 : 0.74;
            B(o, 0, 0, w, d, b + hT, 0.04, C.bois, null, CYL); B(o, 0, 0, 0.07, 0.07, b, hT, C.bois, null, CYL);
            if (/lampe/.test(lt)) B(o, 0, 0, 0.18, 0.18, b + hT + 0.04, 0.18, '#FFD7A3', { emissive: '#FFB36B', emissiveIntensity: 0.9 }, SPH);
            if (/naturo/.test(lt)) B(o, 0.1, 0, 0.18, 0.12, b + hT + 0.04, 0.02, C.blanc);
            break;
          case 'fauteuil':
            if (/pouf poire/.test(lt)) { B(o, 0, 0, w, d, b, 0.58, DOUX[nd++ % 3], null, SPH); break; }
            if (/fauteuil bas/.test(lt)) { var cB = DOUX[nd++ % 3]; B(o, 0, 0, w, d, b, 0.32, cB); B(o, 0, -d / 2 + 0.08, w, 0.16, b, 0.66, cB); B(o, -w / 2 + 0.07, 0, 0.14, d, b, 0.5, cB); B(o, w / 2 - 0.07, 0, 0.14, d, b, 0.5, cB); break; }
            var coulF = /plateau/.test(lt) ? '#FFB65C' : /r[ée]flexologie/.test(lt) ? '#D9CFF7' : '#B9A7F5';
            if (/plateau/.test(lt)) { var pf = loc(o, 0, 0); plateau.push(new THREE.Vector3(pf.x, b + 0.2, pf.z)); }
            B(o, 0, 0, w * 0.92, d * 0.92, b, 0.42, coulF); B(o, 0, -d / 2 + 0.12, w * 0.92, 0.2, b, 0.85, coulF); break;
          case 'plante':
            var pl = copie('mobilier/pottedPlant.glb', 2.4);
            if (pl) { var pp = loc(o, 0, 0); pl.position.set(pp.x, b, pp.z); scene.add(pl); }
            else { B(o, 0, 0, 0.45, 0.45, b, 0.45, C.bois, null, CYL); B(o, 0, 0, 0.8, 0.8, b + 0.45, 0.8, C.vert, null, SPH); }
            break;
          case 'totem':
            var ht = hauteurLib(t, 2.2);
            if (/caisson/i.test(t)) {
              var fc = o.fill || '#FFFFFF'; B(o, 0, 0, w, d, b, ht, fc, { emissive: fc, emissiveIntensity: 0.35 });
              var mv = t.match(/visuel\s+([A-Za-zÀ-ÿ'’-]{2,})/i), lgV = mv && logoDe(mv[1]);
              if (lgV) [1, -1].forEach(function (sg) { var pv = panneauLogo(lgV, w * 0.94, ht * 0.94, { fond: '#FFFFFF', marge: 0.04, k: 300 }), pe = loc(o, 0, sg * (d / 2 + 0.012)); pv.position.set(pe.x, b + ht / 2, pe.z); pv.rotation.y = ry(o) + (sg > 0 ? 0 : Math.PI); scene.add(pv); });
              else if (mv) [1, -1].forEach(function (sg) { var en = enseigne(mv[1], w * 0.86, 0.34, fc, '#FFFFFF'), pe = loc(o, 0, sg * (d / 2 + 0.012)); en.position.set(pe.x, b + ht * 0.62, pe.z); en.rotation.y = ry(o) + (sg > 0 ? 0 : Math.PI); scene.add(en); });
              break;
            }
            B(o, 0, 0, Math.max(w, 0.6), Math.min(d, 0.3), b, 0.06, '#2A2F3A');
            B(o, 0, 0, Math.max(w * 0.92, 0.5), 0.025, b + 0.06, Math.min(ht, 2.0), C.blanc);
            B(o, 0, 0.016, Math.max(w * 0.86, 0.46), 0.005, b + 0.1, Math.min(ht, 2.0) * 0.9, '#10233F'); break;
          case 'grille': panneau(o, b, 2, C.metal, { metalness: 0.4, roughness: 0.5 }); break;
          case 'banc': B(o, 0, 0, w, d, b, 0.45, C.bois); break;
          case 'mangedebout':
            B(o, 0, 0, w, d, b + 1.06, 0.04, C.blanc, null, CYL); B(o, 0, 0, 0.08, 0.08, b, 1.06, C.marine, null, CYL); B(o, 0, 0, 0.5, 0.5, b, 0.03, C.marine, null, CYL); break;
          case 'caisse':
            if (/sur le comptoir/.test(lt)) { B(o, 0, 0, 0.18, 0.26, b + 1.06, 0.05, '#1B2029'); B(o, 0, -0.06, 0.14, 0.012, b + 1.11, 0.12, '#9FD4F2', LUM); break; }
            B(o, 0, 0, w, d, b + 1.02, 0.22, C.noir); break;
          case 'borne':
            if (/sur le comptoir/.test(lt)) { B(o, 0, 0, 0.26, 0.04, b + 1.06, 0.2, '#1B2029'); B(o, 0, 0.022, 0.22, 0.006, b + 1.08, 0.16, '#DAEF52', LUM); break; }
            B(o, 0, 0, w, d, b, 1.4, C.blanc); B(o, 0, 0, w * 0.8, d + 0.02, b + 0.95, 0.35, '#9FD4F2', LUM); break;
          case 'planxxl': panneau(o, b, 2.1, C.blanc); break;
          case 'toileTendue':
            if (R.audi && dansR(c[0], c[1], R.audi, 0.5)) { toiles.push(o); break; }
            panneau(o, b, 2.6, C.blanc); break;
          case 'praticable':
            var hp = hauteurLib(t, 0.8);
            B(o, 0, 0, w, d, 0.2, hp - 0.03, C.noir); B(o, 0, 0, w - 0.04, d - 0.04, 0.2 + hp - 0.03, 0.03, C.gris); break;
          case 'escalier':
            var nm = Number((t.match(/(\d+)\s*marches/) || [])[1]) || 4, hm = hauteurLib(t, 0.8), cote = scn ? vers(o, scn.x + scn.w / 2, scn.y + scn.h / 2) : [0, -1];
            var surY = Math.abs(cote[1]) >= Math.abs(cote[0]), sg = (surY ? cote[1] : cote[0]) < 0 ? -1 : 1, prof = (surY ? d : w) / nm;
            for (var m = 0; m < nm; m++) {
              var hh = hm * (m + 1) / nm, pos = sg * (-(surY ? d : w) / 2 + prof * (m + 0.5));
              B(o, surY ? 0 : pos, surY ? pos : 0, surY ? w : prof, surY ? prof : d, 0.2, hh, C.gris);
            }
            break;
          case 'rampeCharge':
            var pr2 = loc(o, 0, 0), lr = Math.max(w, d), rp = new THREE.Mesh(BOX, mat(C.metal, { metalness: 0.4 }));
            rp.scale.set(lr, 0.06, Math.min(w, d)); rp.position.set(pr2.x, 0.2 + 0.4, pr2.z); rp.rotation.set(0, ry(o) + (w >= d ? 0 : Math.PI / 2), Math.atan(0.8 / lr), 'YXZ');
            rp.castShadow = true; scene.add(rp); break;
          case 'accroche':
            var ha = hauteurLib(t, 3);
            if (/genie|levage/i.test(t)) {
              var mC = t.match(/cerce\s+à\s+(\d+(?:[.,]\d+)?)\s*m/i), hm = mC ? parseFloat(mC[1].replace(',', '.')) : ha;
              B(o, 0, 0, w, 0.16, 0.2, 0.12, C.gris); B(o, 0, 0, 0.16, d, 0.2, 0.12, C.gris);
              [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (k) { B(o, k[0] * (w / 2 - 0.08), k[1] * (d / 2 - 0.08), 0.16, 0.16, 0.2, 0.04, '#2A2F3A'); });
              B(o, 0, 0, 0.36, 0.36, 0.32, 0.7, '#3A404C'); B(o, 0, 0, 0.26, 0.26, 0.2, hm - 0.15, '#8A94A3', { metalness: 0.5, roughness: 0.4 });
              B(o, 0, 0, 0.5, 0.12, 0.2 + hm - 0.15, 0.08, '#8A94A3', { metalness: 0.5, roughness: 0.4 }); break;
            }
            if (w >= 0.75) B(o, 0, 0, w, d, 0.2, 0.06, C.noir);
            var pa = loc(o, 0, 0), tm = new THREE.Mesh(treillis(ha, 0.29), mTreillis); tm.position.set(pa.x, 0.2 + ha / 2, pa.z); tm.rotation.y = ry(o); tm.castShadow = true; tm.userData.sansContour = true; tm.raycast = function () {}; scene.add(tm);
            break;
          case 'enceinte':
            var pend = /grappe|delay|accroch/i.test(t), yE = pend ? 0.2 + 5.2 : b;
            B(o, 0, 0, w, d, yE, pend ? 1.6 : 1.1, C.noir); break;
          case 'sub': B(o, 0, 0, w, d, b, 0.62, C.noir); break;
          case 'retour': B(o, 0, 0, w, d, b, 0.34, C.noir); break;
          case 'lyre': case 'par': case 'projo': case 'rampe':
            var dp = distPont(c[0], c[1]), yL;
            if (dp.d < 0.9) yL = 0.2 + dp.h - 0.5;
            else { var tour = R.accroches.filter(function (a) { return Math.hypot(a.c[0] - c[0], a.c[1] - c[1]) < 0.9; })[0]; yL = tour ? 0.2 + tour.h - 0.4 : (/pied|trépied|tr[ée]pied/i.test(t) ? b + 1.5 : b); }
            if (s === 'rampe') { B(o, 0, 0, w, d, yL, 0.12, C.noir); break; }
            // Vidéoprojecteurs derrière les ailes : rétroprojection du logo Schär sur la toile, par le dos (pied à 3 m)
            if (/r[ée]troprojection/i.test(t)) {
              var lpS = loc(o, 0, 0), hP = 0.2 + 2.9;
              [0, 2.094, 4.189].forEach(function (aT) { poser(CYL, mat(C.noir), lpS.x + Math.cos(aT) * 0.28, 0.2 + 0.32, lpS.z + Math.sin(aT) * 0.28, 0.03, 0.66, 0.03, 0); });
              poser(CYL, mat(C.noir), lpS.x, 0.2 + 1.5, lpS.z, 0.05, 2.8, 0.05, 0);
              var teteS = boite(0.52, 0.24, 0.46, '#2A2F3A', 0.04); teteS.position.set(lpS.x, hP + 0.12, lpS.z); scene.add(teteS);
              goboSch.push({ p: new THREE.Vector3(lpS.x, hP + 0.12, lpS.z), cote: /cour/i.test(t) ? 'cour' : 'jardin', tete: teteS });
              break;
            }
            if (s === 'lyre' && dp.d < 0.9 && lyres < 20) {
              var lp = loc(o, 0, 0), ly = new THREE.Group(); ly.position.set(lp.x, yL, lp.z);
              var corps = boite(0.42, 0.46, 0.42, C.noir, 0.06); corps.position.y = -0.2; ly.add(corps);
              var lc = yL + 1.2, COUL = ['#DAEF52', '#F6A9C6', '#9FD4F2', '#B9A7F5'];
              var fx = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 2.4, lc, 20, 1, true), new THREE.MeshBasicMaterial({ color: COUL[lyres % 4], transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
              fx.position.y = -lc / 2 - 0.3; fx.userData.sansContour = true; fx.raycast = function () {}; fx.visible = false; ly.add(fx); faisceaux.push(fx);
              ly.rotation.x = 0.45; ly.userData.ph = lyres * 1.1; scene.add(ly); spots.push(ly); lyres++;
              break;
            }
            B(o, 0, 0, Math.min(w, 0.4), Math.min(d, 0.4), yL, 0.38, s === 'projo' && /vintage/i.test(t) ? '#8A6A4A' : C.noir);
            if (/pied|trépied|tr[ée]pied/i.test(t)) B(o, 0, 0, 0.05, 0.05, b, yL - b, C.noir);
            break;
          case 'foh': regieFoh(o, b, t); break;
          case 'ecran': B(o, 0, 0, w, Math.min(d, 0.1), b + 1.0, w * 0.6, '#10233F'); [1, -1].forEach(function (sg) { var pe2 = loc(o, 0, sg * (Math.min(d, 0.1) / 2 + 0.006)), ec2 = panneauLogo(LOGO_FLORE.blanc, w * 0.96, w * 0.56, { fond: '#10233F', halo: 'rgba(218,239,82,0.35)', marge: 0.22 }); ec2.position.set(pe2.x, b + 1.0 + w * 0.3, pe2.z); ec2.rotation.y = ry(o) + (sg > 0 ? 0 : Math.PI); scene.add(ec2); }); break;
          case 'camera': B(o, 0, 0, 0.05, 0.05, b, 1.45, C.noir); B(o, 0, 0, 0.22, 0.4, b + 1.45, 0.24, C.noir); break;
          case 'lightbox': B(o, 0, 0, 0.04, 0.04, b, 1.7, C.noir); B(o, 0, 0, w, Math.min(d, 0.08), b + 1.7, 0.45, '#FFFFFF', LUM); break;
          case 'armoire': B(o, 0, 0, w, d, b, 1.9, '#B9C2CE'); break;
          case 'ria': B(o, 0, 0, w, Math.min(d, 0.22), b + 0.9, 0.7, '#D62828'); break;
          case 'ext': B(o, 0, 0, 0.2, 0.2, b, 0.55, '#D62828', null, CYL); break;
          case 'fauteuilsSalle':
            var mr = t.match(/(\d+)\s*rangs?\s*de\s*(\d+)/i), nr = mr ? Number(mr[1]) : 1, nc = mr ? Number(mr[2]) : (Number((t.match(/rang de (\d+)/i) || [])[1]) || Math.max(1, Math.round(w / 0.55)));
            var face = cibleAudi ? vers(o, cibleAudi[0], cibleAudi[1]) : [0, 1], sgF = face[1] >= 0 ? 1 : -1, pas = d / nr, larg = w / nc;
            for (var rI = 0; rI < nr; rI++) {
              var lz = sgF * (d / 2 - pas * (rI + 0.5)), ys = b + (nr > 2 ? 0.14 * rI : 0);
              if (nr > 2) B(o, 0, lz, w + 0.3, pas, 0.2, ys - 0.2 + 0.01, '#D9D2E8');
              for (var cI = 0; cI < nc; cI++) {
                var lx2 = -w / 2 + larg * (cI + 0.5), p2 = loc(o, lx2, lz), rr = ry(o) + (sgF > 0 ? 0 : Math.PI), coulS = (rI + cI) % 5 ? '#4A9BD1' : '#9FD4F2';
                poser(BOX, mat(coulS), p2.x, ys + 0.22, p2.z, larg * 0.84, 0.44, 0.46, rr);
                var bx = Math.sin(rr) * -0.24, bz = Math.cos(rr) * -0.24;
                poser(BOX, mat(coulS), p2.x + bx, ys + 0.62, p2.z + bz, larg * 0.84, 0.5, 0.07, rr);
                sieges.push({ p: new THREE.Vector3(p2.x, ys + 0.27, p2.z), r: rr });
              }
            }
            break;
          default:
            if (/adh[ée]sif|micro/i.test(lt)) break;
            // Espace enfants
            if (/table enfants/.test(lt)) {
              var cT = VIF[(lt.match(/plateau\s+(jaune|rose|bleu ciel|vert|orange)/) || [])[1]] || VIFS[nv2++ % 6];
              B(o, 0, 0, w, d, b + 0.5, 0.035, cT); [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (k) { B(o, k[0] * (w / 2 - 0.06), k[1] * (d / 2 - 0.06), 0.04, 0.04, b, 0.5, '#E9E4DA'); });
              ['#FF8FB1', '#7CCBF2', '#FFD23F', '#8BD17C'].forEach(function (cf, k) { B(o, -w * 0.3 + k * w * 0.2, (k % 2 ? 0.08 : -0.08), 0.21, 0.15, b + 0.535, 0.004, '#FFFFFF'); B(o, -w * 0.3 + k * w * 0.2 + 0.07, (k % 2 ? 0.1 : -0.06), 0.1, 0.012, b + 0.54, 0.012, cf); });
              break;
            }
            if (/chaise enfant/.test(lt)) { var cC = VIFS[nv2++ % 6]; B(o, 0, 0, 0.3, 0.3, b + 0.27, 0.03, cC); [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (k) { B(o, k[0] * 0.12, k[1] * 0.12, 0.025, 0.025, b, 0.27, cC); }); B(o, 0, 0.135, 0.3, 0.03, b + 0.3, 0.26, cC); break; }
            if (/tapis mousse/.test(lt)) { tapisSol(o, b, false, true, 0.02); break; }
            if (/tapis/.test(lt)) { tapisSol(o, b, /Ø/.test(t), false); break; }
            if (/coussin enfant/.test(lt)) { B(o, 0, 0, w, d, b, 0.16, VIFS[nv2++ % 6], null, CYL); break; }
            if (/bac à livres/.test(lt)) {
              B(o, 0, 0, w, d, b, 0.5, '#D9BB8F'); var lgL = Math.max(w, d), nL = Math.floor(lgL / 0.07), hz = w >= d;
              for (var kL = 0; kL < nL; kL++) { var uL = -lgL / 2 + 0.05 + kL * (lgL - 0.1) / Math.max(1, nL - 1); B(o, hz ? uL : 0, hz ? 0 : uL, hz ? 0.045 : 0.22, hz ? 0.22 : 0.045, b + 0.5, 0.16 + (kL % 3) * 0.04, VIFS[kL % 6]); }
              break;
            }
            if (/tipi/.test(lt)) {
              var pT = loc(o, 0, 0), cn2 = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.62, 2.1, 6, 1, true), mat('#F7EBD3', { side: THREE.DoubleSide, roughness: 1 }));
              cn2.position.set(pT.x, b + 1.05, pT.z); cn2.rotation.y = ry(o) + 0.3; cn2.castShadow = true; scene.add(cn2);
              var bd = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(w, d) * 0.62 * 0.62, Math.min(w, d) * 0.62 * 0.72, 0.18, 6, 1, true), mat('#FF8FB1', { side: THREE.DoubleSide })); bd.position.set(pT.x, b + 0.5, pT.z); bd.rotation.y = cn2.rotation.y; scene.add(bd);
              [0, 2.1, 4.2].forEach(function (aP) { var mt = new THREE.Mesh(CYL, mat(C.bois)); mt.scale.set(0.03, 2.5, 0.03); mt.position.set(pT.x + Math.cos(aP) * 0.08, b + 1.2, pT.z + Math.sin(aP) * 0.08); mt.rotation.set(Math.cos(aP) * 0.18, 0, -Math.sin(aP) * 0.18); scene.add(mt); });
              B(o, 0, 0, w * 0.7, d * 0.7, b, 0.06, '#7CCBF2', null, CYL); break;
            }
            // Bien-être : sol de la bulle collective, lampes chaudes du cocon
            if (/bulle collective|cocon calme/.test(lt)) break;
            if (/cabine voilage/.test(lt)) { cabine(o, b, t); break; }
            if (/table de massage/.test(lt)) { B(o, 0, 0, w, d, b, 0.72, '#F3EEE4'); B(o, 0, -d / 2 + 0.16, w * 0.85, 0.3, b + 0.72, 0.08, C.blanc); break; }
            if (/chaise de massage/.test(lt)) { B(o, 0, 0.1, w * 0.8, d * 0.45, b, 0.55, '#F3EEE4'); B(o, 0, -d / 4, w * 0.7, 0.14, b + 0.5, 0.55, '#F3EEE4'); break; }
            if (/fontaine/.test(lt)) { B(o, 0, 0, w, d, b, 0.8, C.bois); B(o, 0, 0, 0.28, 0.28, b + 0.8, 0.42, '#9FD3E6', { transparent: true, opacity: 0.65, roughness: 0.1 }, CYL); break; }
            if (/coussin/.test(lt)) { B(o, 0, 0, w, d, b, 0.15, /animateur/.test(lt) ? '#F3D27A' : DOUX[nd++ % 4], null, CYL); break; }
            if (/r[ée]serve/.test(lt)) { B(o, 0, 0, w, d, b, 2.3, '#E4DCF6'); break; }
            if (/casier/.test(lt)) { B(o, 0, 0, w, d, b, 1.9, '#9FD4F2'); break; }
            if (/armoire/.test(lt)) { B(o, 0, 0, w, d, b, 1.9, '#B9C2CE'); break; }
            if (/\blit\b|brancard/.test(lt)) { B(o, 0, 0, w, d, b, 0.62, C.blanc); B(o, 0, -d / 2 + 0.25, w * 0.8, 0.35, b + 0.62, 0.1, '#9FD4F2'); break; }
            if (/frigo|poubelle/.test(lt)) { B(o, 0, 0, w, d, b, 0.9, '#E3E8EF'); break; }
            if (/maquillage/.test(lt)) { tableau(o, b); B(o, 0, -d / 2 + 0.04, w * 0.8, 0.04, b + 1.05, 0.7, '#FFFFFF', { emissive: '#FFF2C4', emissiveIntensity: 0.5 }); break; }
            if (/machine à pince/.test(lt)) { B(o, 0, 0, w, d, b, 1.1, o.fill || '#F6A9C6'); B(o, 0, 0, w * 0.9, d * 0.9, b + 1.1, 0.75, '#CFE9F7', { transparent: true, opacity: 0.6 }); break; }
            if (/caisson|kak[ée]mono|totem/.test(lt)) { panneau(o, b, 2.1, C.blanc, /caisson/.test(lt) ? LUM : null); break; }
            if (/comptoir/.test(lt)) { B(o, 0, 0, w, d, b, 1.0, C.blanc); B(o, 0, 0, w + 0.04, d + 0.04, b + 1.0, 0.05, C.marine); break; }
            if (/bureau|table/.test(lt)) { tableau(o, b); break; }
            if (/bac/.test(lt)) { B(o, 0, 0, w, d, b, 0.8, '#9FD4F2'); break; }
            if (/^arche entr/i.test(t)) break;   // l'arche d'entrée FLORE est montée par abords()
            if (/arche|portique/i.test(t) && o.layer === 'structure') {
              var hA = hauteurLib(t, 3), long2 = w >= d, L2 = Math.max(w, d);
              [-1, 1].forEach(function (sg2) { B(o, long2 ? sg2 * (L2 / 2 - 0.15) : 0, long2 ? 0 : sg2 * (L2 / 2 - 0.15), 0.3, 0.3, 0.2, hA, C.blanc); });
              B(o, 0, 0, long2 ? L2 : 0.3, long2 ? 0.3 : L2, 0.2 + hA - 0.5, 0.5, /bien/i.test(t) ? '#B9A7F5' : '#9FD4F2');
              var ens = enseigne(court(t.replace(/^(arche|portique)\s*/i, '')), L2 - 0.4, 0.34, /bien/i.test(t) ? '#B9A7F5' : '#9FD4F2', '#10233F');
              var pe = loc(o, 0, 0); ens.position.set(pe.x, 0.2 + hA - 0.25, pe.z); ens.rotation.y = ry(o) + (long2 ? 0 : Math.PI / 2);
              var ens2 = ens.clone(); ens.translateZ(0.17); ens2.rotation.y += Math.PI; ens2.translateZ(0.17); scene.add(ens); scene.add(ens2);
              break;
            }
            if (/aile/i.test(t) && o.layer === 'structure') { panneau(o, 0.2, hauteurLib(t, 2.5), '#B9A7F5'); break; }
            if (o.layer === 'technique') { var sq = w * d < 0.6 ? surQuoi(c[0], c[1]) : 0; if (sq) { B(o, 0, 0, w, d, b + sq, 0.26, '#B9C2CE', { metalness: 0.5, roughness: 0.35 }); break; } if (w * d >= 0.08) B(o, 0, 0, w, d, b, 0.9, C.gris); break; }
            if (o.layer === 'fluides') { B(o, 0, 0, w, d, b, 0.9, '#D7DCE3', { metalness: 0.5, roughness: 0.35 }); break; }
            if (w * d >= 0.05) B(o, 0, 0, w, d, b, 0.8, '#E3E8EF');
        }
      });

      // 5. Les lignes : Vauban, potelets, paravents, pendrillons
      var cvV = document.createElement('canvas'); cvV.width = 64; cvV.height = 64; var xV = cvV.getContext('2d');
      xV.fillStyle = '#FFFFFF'; xV.fillRect(0, 2, 64, 5); xV.fillRect(0, 57, 64, 5); for (var bI = 0; bI < 5; bI++) xV.fillRect(4 + bI * 13, 0, 3, 64);
      var tV = new THREE.CanvasTexture(cvV); tV.wrapS = THREE.RepeatWrapping;
      var tG = texLogo(LOGO_FLORE.blanc, 1024, 512, { halo: 'rgba(218,239,82,0.5)', marge: 0.2 });
      R.lignes.forEach(function (o) {
        var st = o.lstyle || '', t = String(o.label || '');
        if (st === 'truss') return;
        for (var i = 0; i < o.pts.length - 1; i++) {
          var a = P(o.pts[i][0], o.pts[i][1]), b = P(o.pts[i + 1][0], o.pts[i + 1][1]), lg = Math.hypot(b.x - a.x, b.z - a.z); if (lg < 0.05) continue;
          var mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, an = -Math.atan2(b.z - a.z, b.x - a.x);
          if (st === 'barriere') {
            // Vraies barrières Vauban : éléments de 2,50 m (ou ce que donne le tracé), cadre en tube galvanisé Ø 35, barreaux Ø 16 tous les 13 cm, deux pieds plats
            var mVb = mat('#C3CAD3', { metalness: 0.7, roughness: 0.32 }), nE = Math.max(1, Math.round(lg / 2.5)), le = lg / nE, ux = (b.x - a.x) / lg, uz = (b.z - a.z) / lg;
            var banL = /radio scoop/i.test(t) && logoDe('Radio Scoop'), nxV = Math.sin(an), nzV = Math.cos(an);
            if (banL && scn) { var sc1 = P(scn.x + scn.w / 2, scn.y + scn.h / 2); if ((sc1.x - mx) * nxV + (sc1.z - mz) * nzV > 0) { nxV = -nxV; nzV = -nzV; } }
            for (var eV = 0; eV < nE; eV++) {
              var cxV = a.x + ux * (eV + 0.5) * le, czV = a.z + uz * (eV + 0.5) * le, LV = le - 0.1;
              [-1, 1].forEach(function (sg) {
                var px = cxV + ux * sg * LV / 2, pz = czV + uz * sg * LV / 2;
                poser(CYL, mVb, px, 0.2 + 0.58, pz, 0.036, 1.1, 0.036, 0);
                poser(BOX, mVb, px + ux * sg * 0.03, 0.2 + 0.016, pz + uz * sg * 0.03, 0.07, 0.032, 0.74, an);
              });
              poser(BOX, mVb, cxV, 0.2 + 1.12, czV, LV, 0.036, 0.036, an);
              poser(BOX, mVb, cxV, 0.2 + 0.16, czV, LV, 0.036, 0.036, an);
              var nbV = Math.max(2, Math.round(LV / 0.13));
              for (var kV = 1; kV < nbV; kV++) { var fV = -LV / 2 + kV * LV / nbV; poser(CYL, mVb, cxV + ux * fV, 0.2 + 0.64, czV + uz * fV, 0.016, 0.96, 0.016, 0); }
              if (banL && eV % 2 === 0) {
                var bn = panneauLogo(banL, LV * 0.94, 0.72, { fond: '#FFFFFF', marge: 0.08, k: 220 });
                bn.position.set(cxV + nxV * 0.03, 0.2 + 0.66, czV + nzV * 0.03); bn.rotation.y = Math.atan2(nxV, nzV); scene.add(bn);
              }
            }
          } else if (st === 'potelets') {
            [a, b].forEach(function (q) { poser(CYL, mat(C.marine), q.x, 0.2 + 0.48, q.z, 0.06, 0.96, 0.06, 0); poser(CYL, mat(C.marine), q.x, 0.21, q.z, 0.3, 0.02, 0.3, 0); });
            poser(BOX, mat('#DAEF52'), mx, 0.2 + 0.9, mz, lg, 0.05, 0.015, an);
          } else if (st === 'cloison' && /voilage/i.test(t)) {
            poser(BOX, mat('#F5F1FB', { transparent: true, opacity: 0.5, side: THREE.DoubleSide, roughness: 1 }), mx, 0.2 + 1.05, mz, lg, 2.1, 0.012, an);
            poser(BOX, mat(C.bois), mx, 0.2 + 2.12, mz, lg, 0.04, 0.04, an);
          } else if (st === 'cloison' && /mur à dessin/i.test(t)) {
            poser(BOX, mat(C.bois), mx, 0.2 + 0.85, mz, lg + 0.1, 1.7, 0.06, an);
            var tbl = new THREE.Mesh(new THREE.PlaneGeometry(lg, 1.2), new THREE.MeshStandardMaterial({ map: texDessins(lg), roughness: 0.95 }));
            var sc1 = scn ? P(scn.x, scn.y) : null, nxD = Math.sin(an), nzD = Math.cos(an), zEnf = CADP && CADP.zones.filter(function (z) { return /^espace enfants/i.test(String(z.label || '')); })[0];
            if (zEnf) { var ce = centreO(zEnf), pe2 = P(ce[0], ce[1]); if ((pe2.x - mx) * nxD + (pe2.z - mz) * nzD < 0) { nxD = -nxD; nzD = -nzD; } }
            tbl.position.set(mx + nxD * 0.035, 0.2 + 0.9, mz + nzD * 0.035); tbl.rotation.y = Math.atan2(nxD, nzD); tbl.userData.sansContour = true; tbl.raycast = function () {}; scene.add(tbl);
          } else if (st === 'cloison' && /praticiens/i.test(t)) {
            poser(BOX, mat(C.bois), mx, 0.2 + 1.125, mz, lg, 2.25, 0.1, an);
            [1, -1].forEach(function (sg) { var pnl = enseigne('Les praticiens du jour', lg * 0.9, 0.3, '#F6F1E8', '#2B1667'); pnl.position.set(mx + Math.sin(an) * 0.056 * sg, 0.2 + 1.9, mz + Math.cos(an) * 0.056 * sg); pnl.rotation.y = an + (sg > 0 ? 0 : Math.PI); scene.add(pnl); });
          } else if (st === 'cloison') {
            var noir = /noir/i.test(t), hc = /photocall/i.test(t) ? 2.4 : 1.9;
            poser(BOX, mat(noir ? C.noir : /photocall/i.test(t) ? (o.fill || C.blanc) : C.gris), mx, 0.2 + hc / 2, mz, lg, hc, Math.max(0.04, o.thick || 0.05), an);
            var lgC = /photocall/i.test(t) && logoDe(t, 'blanc');
            if (lgC) [1, -1].forEach(function (sg) {
              var pc = panneauLogo(lgC, lg * 0.96, hc * 0.92, { fond: o.fill || '#D6001C', marge: 0.2 }), ep = Math.max(0.04, o.thick || 0.05) / 2 + 0.006;
              pc.position.set(mx + Math.sin(an) * ep * sg, 0.2 + hc / 2, mz + Math.cos(an) * ep * sg); pc.rotation.y = an + (sg > 0 ? 0 : Math.PI); scene.add(pc);
            });
          } else if (st === 'rideau') {
            var hr = hauteurLib(t, 6);
            poser(BOX, mat('#0E1116', { roughness: 1 }), mx, 0.2 + hr / 2, mz, lg, hr, 0.06, an);
            if (/fond/i.test(t)) {
              var gobo = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(lg * 0.6, 7), Math.min(lg * 0.3, 3.5)), new THREE.MeshBasicMaterial({ map: tG, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
              var nx = Math.sin(an), nz = Math.cos(an), sc0 = scn ? P(scn.x + scn.w / 2, scn.y + scn.h / 2) : new THREE.Vector3(mx, 0, mz + 1);
              if ((sc0.x - mx) * nx + (sc0.z - mz) * nz < 0) { nx = -nx; nz = -nz; }
              gobo.position.set(mx + nx * 0.05, 0.2 + hr * 0.62, mz + nz * 0.05); gobo.rotation.y = Math.atan2(nx, nz); gobo.userData.sansContour = true; gobo.raycast = function () {}; scene.add(gobo);
            }
            // Ailes : toile de rétroprojection intégrée aux pendrillons, le logo Schär projeté par le dos (vidéoprojecteur derrière l'aile)
            var lgS = /aile/i.test(t) ? (logoDe('Schär') || logoDe('Schär', 'blanc')) : null;
            if (lgS) {
              var cote = /cour/i.test(t) ? 'cour' : 'jardin', srcS = goboSch.filter(function (g) { return g.cote === cote; })[0];
              var nxA = Math.sin(an), nzA = Math.cos(an), pub = scn ? P(scn.x + scn.w / 2, scn.y + scn.h + 10) : new THREE.Vector3(mx, 0, mz + 10);
              if ((pub.x - mx) * nxA + (pub.z - mz) * nzA < 0) { nxA = -nxA; nzA = -nzA; }
              var wS = Math.min(2.0, lg * 0.55), hS = wS * 0.75, cS = new THREE.Vector3(mx + nxA * 0.045, 0.2 + Math.min(3.0, hr - 1.2), mz + nzA * 0.045);
              var cadreS = boite(wS + 0.12, hS + 0.12, 0.05, '#0B0D11'); cadreS.position.copy(cS).add(new THREE.Vector3(-nxA * 0.02, 0, -nzA * 0.02)); cadreS.rotation.y = Math.atan2(nxA, nzA); scene.add(cadreS);
              var pj = new THREE.Mesh(new THREE.PlaneGeometry(wS, hS), new THREE.MeshBasicMaterial({ map: texLogo(lgS, 512, 384, { fond: '#F4F7FB', marge: 0.14 }), toneMapped: false }));
              pj.position.copy(cS); pj.rotation.y = Math.atan2(nxA, nzA); pj.userData.sansContour = true; pj.raycast = function () {}; scene.add(pj); projSch.push(pj);
              if (srcS) {
                var dos = cS.clone().add(new THREE.Vector3(-nxA * 0.1, 0, -nzA * 0.1)), Lc = srcS.p.distanceTo(dos), cg = new THREE.ConeGeometry(wS * 0.62, Lc, 4, 1, true); cg.translate(0, -Lc / 2, 0); cg.rotateY(Math.PI / 4);
                var cn = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: '#E8F1FF', transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending }));
                cn.position.copy(srcS.p); cn.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3().subVectors(dos, srcS.p).normalize());
                cn.userData.sansContour = true; cn.raycast = function () {}; cn.visible = false; scene.add(cn); faisceaux.push(cn);
                srcS.tete.lookAt(dos);
              }
            }
          }
        }
      });
      finirLots();

      // 6. Nez de scène lime et halos du soir
      if (scn) {
        var nz2 = P(scn.x + scn.w / 2, scn.y + scn.h);
        var nez = boite(scn.w, 0.14, 0.05, '#DAEF52'); nez.position.set(nz2.x, 0.2 + scn.top - 0.2, nz2.z + 0.03); scene.add(nez);
        halo(nz2.x, nz2.z + 6, 10, '#B9A7F5', 0.55); halo(nz2.x - 5, nz2.z + 3, 6, '#F6A9C6', 0.5); halo(nz2.x + 5, nz2.z + 3, 6, '#9FD4F2', 0.5);
        poserEtiquette('Scène', '#DAEF52', P(scn.x + scn.w / 2, scn.y + scn.h / 2), 9.5, { max: 160 });
      }
      if (R.regie) poserEtiquette('Régie FOH', null, P(R.regie[0], R.regie[1]), 3.4, { max: 90, taille: 1.2 });

      // 7. Noms des espaces, tirés du plan
      var vus = {};
      function nommer(t, x, y, couleur, haut, max) { var k = court(t); if (!k || k.length < 3 || vus[k.toLowerCase()]) return; vus[k.toLowerCase()] = 1; poserEtiquette(k, couleur, P(x, y), haut || 3.6, { max: max || 110, taille: 1.2 }); }
      R.zones.forEach(function (z) {
        var t = String(z.label || ''); if (!t || /issue de secours|parvis|sas|zone libre|arriv[ée]e/i.test(t)) return;
        if (z._stand) { var cs = centreO(z); nommer('Activation ' + court(t), cs[0], cs[1], z.fill || '#F6A9C6', 5.2, 150); return; }
        if (!/espace|boutique|accueil|green room|pc s|poste de secours/i.test(t)) return;
        var c = centreO(z); nommer(t, c[0], c[1], /secours|pc s/i.test(t) ? '#2FA36B' : '#F6A9C6');
      });
      R.textes.forEach(function (n) {
        if (/^(BACKSTAGE|ALLÉE DES PARTENAIRES|COULOIR INTER-HALLS|FOSSE|PLONGE EXPOSANTS)/.test(n.t)) nommer(n.t, n.x + 2, n.y, null, 2.6, 95);
      });
      return { sieges: sieges, toiles: toiles, plateau: plateau };
    }

    // Murs d'un hall (coupés devant la caméra)
    function construireHall(code, liste) {
      var h = HALLS[code], g = new THREE.Group(), c0 = P(h.x + h.w / 2, h.y + h.h / 2);
      var tex = solHall(h, liste), cote = mat('#D8CFBE');
      var dalle = new THREE.Mesh(new THREE.BoxGeometry(h.w, 0.2, h.h), [cote, cote, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.05 }), cote, cote, cote]);
      dalle.position.set(c0.x, 0.1, c0.z); dalle.receiveShadow = true; g.add(dalle);
      var HM = 3.4, EP = 0.45;
      function mur(x0, y0, x1, y1, n) {
        var long = Math.hypot(x1 - x0, y1 - y0); if (long < 0.05) return;
        var m = new THREE.Mesh(new THREE.BoxGeometry(x1 !== x0 ? long : EP, HM, x1 !== x0 ? EP : long), new THREE.MeshStandardMaterial({ color: '#F4EEE2', roughness: 0.9, transparent: true, opacity: 1 }));
        var p = P((x0 + x1) / 2, (y0 + y1) / 2); m.position.set(p.x, HM / 2 + 0.2, p.z);
        m.castShadow = true; m.receiveShadow = true; m.userData.n = n; contour(m); g.add(m); murs.push(m);
        var chap = new THREE.Mesh(new THREE.BoxGeometry(x1 !== x0 ? long + EP : EP + 0.06, 0.12, x1 !== x0 ? EP + 0.06 : long + EP), plat('#10233F'));
        chap.position.set(p.x, HM + 0.26, p.z); chap.userData.sansContour = true; m.userData.chapeau = chap; g.add(chap);
      }
      var x0 = h.x, x1 = h.x + h.w, y0 = h.y, y1 = h.y + h.h, T = h.trous || {};
      // Un mur coupé aux portes : [début, fin] le long du mur, seuil lime discret à chaque passage
      function murTrous(ax, ay, bx, by, n, trous) {
        var horiz = ay === by, a1 = horiz ? bx : by, cur = horiz ? ax : ay;
        (trous || []).slice().sort(function (p, q) { return p[0] - q[0]; }).forEach(function (t) {
          if (t[0] > cur) mur(horiz ? cur : ax, horiz ? ay : cur, horiz ? t[0] : ax, horiz ? ay : t[0], n);
          var pm = horiz ? P((t[0] + t[1]) / 2, ay) : P(ax, (t[0] + t[1]) / 2), sl = boite(horiz ? t[1] - t[0] : 0.8, 0.06, horiz ? 0.8 : t[1] - t[0], '#DAEF52'); sl.position.set(pm.x, 0.23, pm.z); g.add(sl);
          cur = Math.max(cur, t[1]);
        });
        if (cur < a1) mur(horiz ? cur : ax, horiz ? ay : cur, horiz ? a1 : ax, horiz ? ay : a1, n);
      }
      murTrous(x0, y0, x1, y0, new THREE.Vector3(0, 0, -1), [h.porte].concat(T.n || []));
      murTrous(x0, y1, x1, y1, new THREE.Vector3(0, 0, 1), T.s);
      murTrous(x0, y0, x0, y1, new THREE.Vector3(-1, 0, 0), T.o);
      murTrous(x1, y0, x1, y1, new THREE.Vector3(1, 0, 0), T.e);
      scene.add(g);
      poserEtiquette(h.nom, null, P(h.x + h.w / 2, h.y + h.h / 2), 15, { min: 165, taille: 2.3 });
      return g;
    }

    // Orientation d'un stand : le dos va vers le mur le plus proche, sinon vers le voisin collé derrière
    function dos(e, liste) {
      if (e.face && FACES[e.face]) return { x: -FACES[e.face][0], z: -FACES[e.face][1] };
      var h = HALLS[e.hall]; if (!h) return { x: 0, z: 1 };
      var d = [[e.x - h.x, -1, 0], [h.x + h.w - (e.x + e.largeur), 1, 0], [e.y - h.y, 0, -1], [h.y + h.h - (e.y + e.profondeur), 0, 1]].sort(function (a, b) { return a[0] - b[0]; });
      if (d[0][0] < 1.6) return { x: d[0][1], z: d[0][2] };
      var cx = e.x + e.largeur / 2, cy = e.y + e.profondeur / 2;
      for (var i = 0; i < liste.length; i++) {
        var t = liste[i]; if (t === e || t.hall !== e.hall) continue;
        var tx = t.x + t.largeur / 2, ty = t.y + t.profondeur / 2;
        if (Math.abs(tx - cx) < 0.6 && Math.abs(Math.abs(ty - cy) - (e.profondeur + t.profondeur) / 2) < 0.4) return { x: 0, z: ty > cy ? 1 : -1 };
        if (Math.abs(ty - cy) < 0.6 && Math.abs(Math.abs(tx - cx) - (e.largeur + t.largeur) / 2) < 0.4) return { x: tx > cx ? 1 : -1, z: 0 };
      }
      return { x: 0, z: 1 };
    }

    // Modèles Kenney
    var loader = new GLTFLoader(), modeles = {};
    function charger(nom) {
      return loader.loadAsync(R3D + nom).then(function (g) {
        // Les exports Kenney arrivent parfois métalliques : sans carte d'environnement, ils sortent noirs
        g.scene.traverse(function (m) { if (m.isMesh) (Array.isArray(m.material) ? m.material : [m.material]).forEach(function (x) { if ('metalness' in x) { x.metalness = 0; x.roughness = Math.max(0.65, x.roughness || 0); } }); });
        modeles[nom] = g; return g;
      }, function () { return null; });
    }
    var PERSOS = ['personnages/character-female-a.glb', 'personnages/character-female-c.glb', 'personnages/character-female-d.glb', 'personnages/character-female-e.glb', 'personnages/character-male-a.glb', 'personnages/character-male-c.glb', 'personnages/character-male-e.glb', 'personnages/character-female-f.glb'];
    var PLATS = ['nourriture/pizza.glb', 'nourriture/croissant.glb', 'nourriture/cake.glb', 'nourriture/cupcake.glb', 'nourriture/donut-sprinkles.glb', 'nourriture/ice-cream.glb', 'nourriture/bread.glb', 'nourriture/cocktail.glb'];
    var DECOR = ['nature/tree_default.glb', 'nature/tree_oak.glb', 'nature/tree_fat.glb', 'nature/tree_pineRoundB.glb', 'nature/plant_bushDetailed.glb', 'mobilier/pottedPlant.glb', 'vehicules/van.glb', 'vehicules/delivery.glb', 'ville/stall-stool.glb', 'nature/flower_yellowA.glb', 'nature/flower_purpleA.glb'];
    var chargement = Promise.all(PERSOS.concat(PLATS, DECOR).map(charger));
    function copie(nom, ech) {
      var g = modeles[nom]; if (!g) return null;
      var o = SU.clone(g.scene); if (ech) o.scale.setScalar(ech);
      o.traverse(function (m) { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      return o;
    }
    var rnd = alea(29);
    var tousPersos = [];
    function perso(i, anim, pos, rotY) {
      var nom = PERSOS[i % PERSOS.length], g = modeles[nom]; if (!g) return null;
      var o = copie(nom, 2.15); o.position.copy(pos); o.rotation.y = rotY || 0;
      var mx = new THREE.AnimationMixer(o), clip = THREE.AnimationClip.findByName(g.animations, anim) || THREE.AnimationClip.findByName(g.animations, 'idle');
      if (clip) { var a = mx.clipAction(clip); a.play(); a.time = rnd() * clip.duration; a.timeScale = 0.85 + rnd() * 0.3; }
      o.userData.mx = mx; o.userData.clips = g.animations; melangeurs.push(mx); scene.add(o); tousPersos.push(o);
      return o;
    }

    // Stands
    var parE = {};
    function standGroupe(e) {
      var g = new THREE.Group(), w = e.largeur, d = e.profondeur;
      var c = P(e.x + w / 2, e.y + d / 2); g.position.set(c.x, 0.2, c.z);
      if (e.rotation) g.rotation.y = -e.rotation * Math.PI / 180;
      var b = dos(e, D.L), s = STATUTS[e.statut] || STATUTS.libre;
      var fw = b.x ? d : w, fd = b.x ? w : d;          // largeur de façade, profondeur
      var inner = new THREE.Group(); g.add(inner);
      inner.rotation.y = Math.atan2(-b.x, -b.z);       // repère local : le dos vers -z... façade vers +z
      // Dans inner : x le long de la façade, z de l'arrière (-fd/2) vers l'allée (+fd/2)
      var vente = e.statut === 'attribue';
      var fidele = !!INFO && (e.type === 'activation' || e.type === 'bar' || (e.type === 'exposant' && e.hall === 'A'));
      if (fidele) {
        // Le contenu vient du plan (cerce, comptoirs, tables, chaises) : ici l'emprise cliquable, le nom et la personne au comptoir
        var dedans = CADP.objets.filter(function (o) { var oc = centreO(o); return /^(comptoir|table|tableChaises)$/.test(o.sym || '') && oc[0] > e.x && oc[0] < e.x + w && oc[1] > e.y && oc[1] < e.y + d; });
        var ec = [e.x + w / 2, e.y + d / 2], proche = null, dm = 1e9;
        dedans.forEach(function (o) { var oc = centreO(o), dd = Math.hypot(oc[0] - ec[0], oc[1] - ec[1]) - (o.sym === 'comptoir' ? 50 : 0); if (dd < dm) { dm = dd; proche = oc; } });
        if (proche && (vente || e.type !== 'exposant')) {
          var vp = P((proche[0] + ec[0]) / 2, (proche[1] + ec[1]) / 2), pc2 = P(proche[0], proche[1]);
          g.userData.vendeurP = vp; g.userData.vendeurR = Math.atan2(pc2.x - vp.x, pc2.z - vp.z);
        }
        if (vente && e.type === 'exposant') {
          var tb = dedans.filter(function (o) { return o.sym === 'table'; })[0], plt = tb && copie(PLATS[Math.floor(rnd() * PLATS.length)], 1.5);
          if (plt) { var tc = centreO(tb), tp = P(tc[0], tc[1]); plt.position.set(tp.x, 0.2 + 0.76, tp.z); scene.add(plt); }
        }
        if (e.nom) poserEtiquette(e.nom, s.c === '#FFFFFF' ? null : s.c, new THREE.Vector3(c.x, 0, c.z), 3, { max: 75, taille: 1.1 });
        if (e.type === 'bar') {
          // Enseigne suspendue double face : logo FLORE, « Bar » en citron
          var lb = Math.min(3, Math.max(fw, fd) * 0.6), sus = new THREE.Group(); sus.position.set(0, 3.7, 0); sus.rotation.y = fw >= fd ? 0 : Math.PI / 2;
          var cadre = boite(lb + 0.08, 1.06, 0.06, '#10233F', 0.02); sus.add(cadre);
          [1, -1].forEach(function (sg) { var pl = panneauLogo(LOGO_FLORE.blanc, lb, 1, { fond: '#10233F', sous: 'BAR · SANS GLUTEN', encre: '#DAEF52', marge: 0.16 }); pl.position.z = sg * 0.032; pl.rotation.y = sg > 0 ? 0 : Math.PI; sus.add(pl); });
          [-1, 1].forEach(function (sg) { var fil = cyl(0.006, 0.006, 2.4, '#8A94A3', 4); fil.position.set(sg * lb * 0.4, 1.7, 0); sus.add(fil); });
          g.add(sus);
        }
      } else if (e.type === 'exposant' && e.hall === 'A') {
        // Tente blanche 3 × 3 du Jardin des Saveurs
        var H = 2.45;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) { var p = cyl(0.05, 0.05, H, '#F2F2F2', 8); p.position.set(k[0] * (fw / 2 - 0.06), H / 2, k[1] * (fd / 2 - 0.06)); inner.add(p); });
        var toit = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT2 / 2, 1, 4, 1), mat('#FFFFFF', { roughness: 0.6 }));
        toit.rotation.y = Math.PI / 4; toit.scale.set(fw, 1.05, fd); toit.position.y = H + 0.52; toit.castShadow = true; inner.add(toit);
        var lambr = boite(fw + 0.04, 0.3, fd + 0.04, s.c === '#FFFFFF' ? '#F4F1EA' : s.c); lambr.position.y = H - 0.13; inner.add(lambr);
        if (e.nom) { var ens = enseigne(e.nom, fw - 0.12, 0.26, s.c, '#FFFFFF'); ens.position.set(0, H - 0.13, fd / 2 + 0.035); inner.add(ens); }
        var plan = boite(fw - 0.3, 0.92, 0.7, '#8A94A3', 0.04); plan.position.set(0, 0.46, -fd / 2 + 0.55); inner.add(plan);
        var inox = boite(fw - 0.28, 0.04, 0.74, '#D7DCE3', 0, { metalness: 0.5, roughness: 0.35 }); inox.position.set(0, 0.94, -fd / 2 + 0.55); inner.add(inox);
        var comptoir = boite(fw - 0.3, 0.96, 0.62, s.c === '#FFFFFF' ? '#FBF8F1' : s.c, 0.05); comptoir.position.set(0, 0.48, fd / 2 - 0.5); inner.add(comptoir);
        var dessus = boite(fw - 0.22, 0.05, 0.7, '#FFFFFF', 0.02); dessus.position.set(0, 0.99, fd / 2 - 0.5); inner.add(dessus);
        if (vente) {
          var pl = copie(PLATS[Math.floor(rnd() * PLATS.length)], 1.5); if (pl) { pl.position.set(-0.4 + rnd() * 0.8, 1.02, fd / 2 - 0.5); inner.add(pl); }
          g.userData.vendeur = { x: 0.2, z: -0.05 };
        }
      } else if (e.type === 'exposant') {
        // Boutique : un emplacement nu de 3 × 2 m (pas de cloison). Au sol : marquage et numéro ; dès qu'il est pris,
        // une table nappée côté allée et le kakémono de l'exposant derrière. Libre : la table en pointillé, pour lire le salon.
        var libre = e.statut === 'libre', tein = s.c === '#FFFFFF' ? '#F4EFE6' : s.c;
        if (!libre) { var moq = boite(fw - 0.06, 0.02, fd - 0.06, tein); moq.position.y = 0.01; moq.castShadow = false; inner.add(moq); }
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) {   // angles du marquage au sol
          [[0.5, 0.06], [0.06, 0.5]].forEach(function (dm) { var tp = boite(dm[0], 0.012, dm[1], '#10233F'); tp.castShadow = false; tp.position.set(k[0] * (fw / 2 - 0.04 - dm[0] / 2 + 0.03), 0.026, k[1] * (fd / 2 - 0.04 - dm[1] / 2 + 0.03)); inner.add(tp); });
        });
        var ns = enseigne(e.num, 0.9, 0.36, libre ? '#FFFFFF' : '#10233F', libre ? '#10233F' : '#FFFFFF'); ns.rotation.x = -Math.PI / 2; ns.position.set(0, 0.03, fd / 2 - 0.25); inner.add(ns);
        var tw = Math.min(1.8, fw - 0.6);
        if (libre) {
          var fant = boite(tw, 0.74, 0.6, mat('#FFFFFF', { transparent: true, opacity: 0.16 }), 0.02); fant.castShadow = false; fant.position.set(0, 0.37, fd / 2 - 0.85); inner.add(fant);
        } else {
          var nappe = boite(tw, 0.74, 0.6, '#FFFFFF', 0.02); nappe.position.set(0, 0.37, fd / 2 - 0.85); inner.add(nappe);
          var jupe = boite(tw + 0.02, 0.6, 0.02, tein, 0); jupe.position.set(0, 0.42, fd / 2 - 0.54); inner.add(jupe);
          if (e.nom) { var fr = enseigne(e.nom, tw - 0.1, 0.22, tein, '#FFFFFF'); fr.position.set(0, 0.56, fd / 2 - 0.528); inner.add(fr); }
          // Kakémono (roll-up 0,85 × 2 m) : pied, mât, toile à la couleur de l'exposant avec son nom
          var kx = fw / 2 - 0.62, kz = -fd / 2 + 0.3;
          var pied = boite(0.88, 0.07, 0.2, '#B9C2CE', 0.02); pied.position.set(kx, 0.035, kz); inner.add(pied);
          var toileK = boite(0.85, 2, 0.012, tein); toileK.position.set(kx, 1.07, kz); inner.add(toileK);
          var tk = enseigne(e.nom || e.num, 0.8, 0.5, tein, '#FFFFFF'); tk.position.set(kx, 1.55, kz + 0.008); inner.add(tk);
          var mat2 = cyl(0.008, 0.008, 2.05, '#B9C2CE', 4); mat2.position.set(kx, 1.05, kz - 0.02); inner.add(mat2);
        }
        if (vente) {
          var PAST = ['#F6A9C6', '#FFB65C', '#B9A7F5', '#9FD4F2', '#DAEF52', '#FFFFFF'];
          for (var i = 0; i < 5; i++) { var pr = boite(0.2 + rnd() * 0.1, 0.16 + rnd() * 0.22, 0.18, PAST[Math.floor(rnd() * PAST.length)], 0.03); pr.position.set(-tw / 2 + 0.25 + i * (tw - 0.5) / 4, 0.75 + pr.geometry.parameters.height / 2, fd / 2 - 0.85 + (rnd() - 0.5) * 0.2); inner.add(pr); }
          g.userData.vendeur = { x: -0.2, z: fd / 2 - 1.5 };
        }
      } else if (e.type === 'partenaire') {
        var estr = boite(fw, 0.12, fd, '#EFE9FB'); estr.position.y = 0.06; inner.add(estr);
        var fond = boite(fw, 2.7, 0.18, '#B9A7F5', 0.04); fond.position.set(0, 1.35, -fd / 2 + 0.09); inner.add(fond);
        var bandeau = boite(fw, 0.4, 0.22, s.c === '#FFFFFF' ? '#FFFFFF' : s.c, 0.04); bandeau.position.set(0, 2.55, -fd / 2 + 0.1); inner.add(bandeau);
        var nomP = e.nom || court(e.planLabel || e.libelle || ''), lgP = logoDe(e.planLabel || e.libelle || e.nom);
        if (nomP && !/^nd$/i.test(nomP)) { var ens2 = enseigne(nomP, fw - 0.1, 0.34, s.c === '#FFFFFF' ? '#FFFFFF' : s.c, s.c === '#FFFFFF' ? '#10233F' : '#FFFFFF'); ens2.position.set(0, 2.55, -fd / 2 + 0.215); inner.add(ens2); }
        if (lgP) { var pnP = panneauLogo(lgP, Math.min(fw - 0.5, 2.4), 1.1, { fond: '#FFFFFF', marge: 0.1 }); pnP.position.set(0, 1.55, -fd / 2 + 0.185); inner.add(pnP); }
        var cpt = boite(Math.min(fw - 0.4, 2), 1, 0.6, '#FFFFFF', 0.05); cpt.position.set(0, 0.62, fd / 2 - 1.1); inner.add(cpt);
        var plante = copie('mobilier/pottedPlant.glb', 2.6); if (plante) { plante.position.set(fw / 2 - 0.4, 0.12, -fd / 2 + 0.6); inner.add(plante); }
        if (vente) g.userData.vendeur = { x: 0, z: fd / 2 - 1.7 };
      } else if (e.type === 'activation') {
        var sol2 = boite(fw, 0.15, fd, '#FCE4EE'); sol2.position.y = 0.075; inner.add(sol2);
        [[-1, 0], [1, 0], [0, -1]].forEach(function (k) {
          var lw = k[0] ? fd : fw, m = boite(k[0] ? 0.2 : lw, 1.1, k[0] ? lw : 0.2, '#FFFFFF', 0.05);
          m.position.set(k[0] * (fw / 2 - 0.1), 0.7, k[1] * (fd / 2 - 0.1)); inner.add(m);
        });
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) { var p = cyl(0.1, 0.1, 4, '#FFFFFF'); p.position.set(k[0] * (fw / 2 - 0.3), 2.1, k[1] * (fd / 2 - 0.3)); inner.add(p); });
        var ciel = boite(fw - 0.2, 0.35, fd - 0.2, s.c === '#FFFFFF' ? '#F6A9C6' : s.c, 0.15); ciel.position.y = 4.15; inner.add(ciel);
        var rose = boite(fw * 0.5, 0.36, fd * 0.5, '#F6A9C6', 0.15); rose.position.y = 4.5; inner.add(rose);
        for (var j = 0; j < 4; j++) { var pt = copie(j % 2 ? 'mobilier/pottedPlant.glb' : 'nature/plant_bushDetailed.glb', j % 2 ? 3 : 2.6); if (pt) { pt.position.set((j < 2 ? -1 : 1) * (fw / 2 - 1.2), 0.15, (j % 2 ? -1 : 1) * (fd / 2 - 1.6)); inner.add(pt); } }
        var pouf = boite(2.4, 0.45, 1.2, '#9FD4F2', 0.2); pouf.position.set(0, 0.38, -fd / 2 + 1.6); inner.add(pouf);
      } else if (e.type === 'bar') {
        var bw = fw - 0.3;
        var cb = boite(bw, 1.1, 0.75, '#FFB65C', 0.06); cb.position.set(0, 0.55, fd / 2 - 0.6); inner.add(cb);
        var top = boite(bw + 0.1, 0.06, 0.85, '#FFFFFF', 0.02); top.position.set(0, 1.13, fd / 2 - 0.6); inner.add(top);
        var et = boite(bw, 1.8, 0.4, '#E9DCC6', 0.03); et.position.set(0, 0.9, -fd / 2 + 0.3); inner.add(et);
        var BC = ['#DAEF52', '#F6A9C6', '#9FD4F2', '#FFB65C', '#B9A7F5'];
        for (var q = 0; q < Math.floor(bw / 0.35); q++) { var bt = cyl(0.06, 0.07, 0.32, BC[q % BC.length], 8); bt.position.set(-bw / 2 + 0.2 + q * 0.35, 1.97, -fd / 2 + 0.3); inner.add(bt); }
        for (var t = 0; t < Math.max(2, Math.floor(bw / 1.2)); t++) { var tb = copie('ville/stall-stool.glb', 2.8); if (tb) { tb.position.set(-bw / 2 + 0.6 + t * (bw - 1.2) / Math.max(1, Math.floor(bw / 1.2) - 1), 0, fd / 2 + 0.25); inner.add(tb); } }
        g.userData.vendeur = { x: 0, z: 0 };
      } else if (e.type === 'loge') {
        [[-1, 0], [1, 0], [0, -1]].forEach(function (k) {
          var lw = k[0] ? fd : fw, m = boite(k[0] ? 0.1 : lw, 2.4, k[0] ? lw : 0.1, '#FFF7EA');
          m.position.set(k[0] * (fw / 2 - 0.05), 1.2, k[1] * (fd / 2 - 0.05)); inner.add(m);
        });
        var fr = boite(fw * 0.32, 2.4, 0.1, '#FFF7EA'); fr.position.set(-fw / 2 + fw * 0.16, 1.2, fd / 2 - 0.05); inner.add(fr);
        var fr2 = fr.clone(); fr2.position.x = fw / 2 - fw * 0.16; inner.add(fr2);
        [[0, -1, fw, 0.16], [-1, 0, 0.16, fd], [1, 0, 0.16, fd]].forEach(function (k) { var cp = boite(k[2], 0.1, k[3], '#F2D27A'); cp.position.set(k[0] * (fw / 2 - 0.05), 2.45, k[1] * (fd / 2 - 0.05)); inner.add(cp); });
        var miroir = boite(0.9, 0.7, 0.04, '#FFFFFF', 0, { emissive: '#FFF2C4', emissiveIntensity: 0.4 }); miroir.position.set(0, 1.5, -fd / 2 + 0.13); inner.add(miroir);
      } else {
        var bx = boite(fw - 0.2, 0.8, fd - 0.2, '#D6DCE4', 0.08); bx.position.y = 0.4; inner.add(bx);
      }
      contour(inner);
      if (e.type !== 'loge') halo(0, 0, Math.max(w, d) * 0.85, e.type === 'bar' ? '#FFB65C' : '#FFD98A', vente || e.type === 'bar' ? 0.55 : 0.22, g);
      g.userData.e = e; g.userData.inner = inner;
      inner.traverse(function (m) { if (m.isMesh && !m.userData.sansContour) { m.userData.stand = g; cibles.push(m); } });
      // Zone cliquable au sol (toute l'emprise)
      var zone = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), new THREE.MeshBasicMaterial({ visible: false }));
      zone.position.y = 0.03; zone.userData.stand = g; g.add(zone); cibles.push(zone);
      scene.add(g); groupes.push(g); parE[e.id] = g;
      return g;
    }

    // Hall A : tribune 696 places
    function tribune() {
      var T = TRIBUNE, g = new THREE.Group(), rd = T.h / T.rangs, mont = 0.42;
      for (var i = 0; i < T.rangs; i++) {
        var hr = mont * (i + 1), m = boite(T.w, hr, rd, i % 2 ? '#C3CCD8' : '#CCD4DF');
        var p = P(T.x + T.w / 2, T.y + rd * (i + 0.5)); m.position.set(p.x, 0.2 + hr / 2, p.z); g.add(m);
      }
      contour(g);
      var siege = new RB(0.46, 0.5, 0.42, 1, 0.08), inst = new THREE.InstancedMesh(siege, mat('#FFFFFF'), T.rangs * T.parRang);
      var o = new THREE.Object3D(), col = new THREE.Color(), n = 0, allee = 1.3, bloc = T.parRang / 3, pas = (T.w - 2 * allee - 1.2) / T.parRang;
      for (i = 0; i < T.rangs; i++) {
        for (var k = 0; k < T.parRang; k++) {
          var bl = Math.floor(k / bloc), xx = T.x + 0.6 + k * pas + bl * allee + pas / 2;
          var pp = P(xx, T.y + rd * i + rd * 0.55); o.position.set(pp.x, 0.2 + mont * (i + 1) + 0.25, pp.z); o.updateMatrix();
          inst.setMatrixAt(n, o.matrix); inst.setColorAt(n, col.set((i + k) % 7 === 0 ? '#1B7DB8' : '#0F6395')); n++;
        }
      }
      inst.castShadow = true; inst.receiveShadow = true; g.add(inst);
      scene.add(g);
      poserEtiquette('Tribune, 696 places', '#9FD4F2', P(T.x + T.w / 2, T.y + T.h / 2), 8, { max: 140 });
    }
    // Scène, régie, espace assis (position de travail)
    var spots = [];
    function scenePlateau() {
      var S = TRAVAIL.scene, c = P(S.x + S.w / 2, S.y + S.h / 2), g = new THREE.Group(); g.position.set(c.x, 0.2, c.z);
      var pl = boite(S.w, 1.4, S.h, '#1E2633', 0.06); pl.position.y = 0.7; g.add(pl);
      var dessus = boite(S.w - 0.1, 0.04, S.h - 0.1, '#2C3545'); dessus.position.y = 1.42; g.add(dessus);
      var jupe = boite(S.w, 0.5, 0.06, '#DAEF52'); jupe.position.set(0, 1.15, S.h / 2 + 0.02); g.add(jupe);
      var TH = 8.2, TC = '#C9CED6';
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (k) { var t = boite(0.42, TH, 0.42, TC, 0, { metalness: 0.4, roughness: 0.45 }); t.position.set(k[0] * (S.w / 2 + 0.2), TH / 2, k[1] * (S.h / 2 + 0.2)); g.add(t); });
      [[0, -1, S.w + 0.8, 0.42], [0, 1, S.w + 0.8, 0.42], [-1, 0, 0.42, S.h + 0.8], [1, 0, 0.42, S.h + 0.8]].forEach(function (k) {
        var t = boite(k[2], 0.42, k[3], TC, 0, { metalness: 0.4, roughness: 0.45 }); t.position.set(k[0] * (S.w / 2 + 0.2), TH, k[1] * (S.h / 2 + 0.2)); g.add(t);
      });
      // Mur LED
      var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; var x = cv.getContext('2d');
      var gr = x.createLinearGradient(0, 0, 1024, 512); gr.addColorStop(0, '#0F6395'); gr.addColorStop(0.55, '#B9A7F5'); gr.addColorStop(1, '#F6A9C6');
      x.fillStyle = gr; x.fillRect(0, 0, 1024, 512);
      x.fillStyle = '#FFFFFF'; x.font = '800 150px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('FLORE', 512, 236);
      x.font = '600 44px Inter, system-ui, sans-serif'; x.fillText('FESTIVAL', 512, 352);
      var tled = new THREE.CanvasTexture(cv); tled.colorSpace = THREE.SRGBColorSpace;
      var led = new THREE.Mesh(new THREE.PlaneGeometry(S.w - 1.4, (S.w - 1.4) / 2), new THREE.MeshBasicMaterial({ map: tled, toneMapped: false }));
      led.position.set(0, 1.45 + (S.w - 1.4) / 4 + 0.6, -S.h / 2 + 0.3); led.userData.sansContour = true; g.add(led); E.led = led;
      var cadreLed = boite(S.w - 1.1, (S.w - 1.4) / 2 + 0.3, 0.2, '#10233F'); cadreLed.position.set(0, led.position.y, -S.h / 2 + 0.17); g.add(cadreLed);
      [-1, 1].forEach(function (sx) {
        for (var k = 0; k < 3; k++) { var hp = boite(1.1, 1.2, 1, '#151B26', 0.08); hp.position.set(sx * (S.w / 2 + 1.3), 0.6 + k * 1.22, S.h / 2 - 1); g.add(hp); }
      });
      contour(g);
      // Lyres et faisceaux (le soir)
      var COUL = ['#DAEF52', '#F6A9C6', '#9FD4F2', '#B9A7F5'];
      for (var i = 0; i < 4; i++) {
        var lyre = new THREE.Group(); lyre.position.set(-S.w / 2 + 1.4 + i * (S.w - 2.8) / 3, TH - 0.35, S.h / 2 + 0.2);
        var corps = boite(0.45, 0.5, 0.45, '#151B26', 0.08); corps.position.y = -0.25; lyre.add(corps);
        var fx = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 3, 13, 24, 1, true), new THREE.MeshBasicMaterial({ color: COUL[i], transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        fx.position.y = -6.8; fx.userData.sansContour = true; lyre.add(fx); fx.visible = false; faisceaux.push(fx);
        lyre.rotation.x = 0.5; lyre.userData.ph = i * 1.3; g.add(lyre); spots.push(lyre);
      }
      scene.add(g);
      halo(c.x, c.z + S.h / 2 + 7, 11, '#B9A7F5', 0.55); halo(c.x - 4, c.z + S.h / 2 + 4, 6, '#F6A9C6', 0.5); halo(c.x + 4, c.z + S.h / 2 + 4, 6, '#9FD4F2', 0.5);
      poserEtiquette('Scène', '#DAEF52', c, 10.5, { max: 160 });
      // Régie
      var R = TRAVAIL.regie, rc = P(R.x + R.w / 2, R.y + R.h / 2), rg = new THREE.Group(); rg.position.set(rc.x, 0.2, rc.z);
      var est = boite(R.w, 0.3, R.h, '#2C3545'); est.position.y = 0.15; rg.add(est);
      var table = boite(R.w - 0.6, 0.9, 0.9, '#151B26', 0.05); table.position.set(0, 0.75, -0.4); rg.add(table);
      for (i = 0; i < 3; i++) { var ec = boite(0.7, 0.45, 0.05, '#9FD4F2', 0, { emissive: '#9FD4F2', emissiveIntensity: 0.5 }); ec.position.set(-1.2 + i * 1.2, 1.5, -0.75); ec.rotation.x = -0.2; rg.add(ec); }
      contour(rg); scene.add(rg);
      poserEtiquette('Régie', null, rc, 4.2, { max: 90, taille: 1.3 });
      // Espace assis : 16 tables de 6
      var A = TRAVAIL.assis, n = 0, chaises = new THREE.InstancedMesh(new RB(0.46, 0.46, 0.46, 1, 0.1), mat('#FFFFFF'), 96), tables = new THREE.InstancedMesh(new RB(1.8, 0.08, 0.8, 1, 0.03), mat('#E8C9A2'), 16), o = new THREE.Object3D(), col = new THREE.Color();
      var PAST = ['#F6A9C6', '#FFB65C', '#B9A7F5', '#9FD4F2'];
      for (var r = 0; r < 2; r++) for (var cI = 0; cI < 8; cI++) {
        var tx = A.x + 1.6 + cI * (A.w - 3.2) / 7, ty = A.y + 1.7 + r * (A.h - 3.4), tp = P(tx, ty);
        o.position.set(tp.x, 0.2 + 0.76, tp.z); o.rotation.set(0, 0, 0); o.updateMatrix(); tables.setMatrixAt(r * 8 + cI, o.matrix);
        for (var s = 0; s < 6; s++) {
          var sx = (s % 3 - 1) * 0.58, sz = s < 3 ? -0.7 : 0.7;
          o.position.set(tp.x + sx, 0.2 + 0.26, tp.z + sz); o.updateMatrix(); chaises.setMatrixAt(n, o.matrix); chaises.setColorAt(n, col.set(PAST[(r * 8 + cI) % 4])); n++;
        }
      }
      tables.castShadow = chaises.castShadow = true; tables.receiveShadow = chaises.receiveShadow = true;
      // pieds de table
      var pieds = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 0.74, 6), mat('#10233F'), 64), m4 = 0;
      for (r = 0; r < 2; r++) for (cI = 0; cI < 8; cI++) {
        tx = A.x + 1.6 + cI * (A.w - 3.2) / 7; ty = A.y + 1.7 + r * (A.h - 3.4); tp = P(tx, ty);
        [[-0.8, -0.32], [0.8, -0.32], [-0.8, 0.32], [0.8, 0.32]].forEach(function (k) { o.position.set(tp.x + k[0], 0.2 + 0.37, tp.z + k[1]); o.updateMatrix(); pieds.setMatrixAt(m4++, o.matrix); });
      }
      scene.add(tables); scene.add(chaises); scene.add(pieds);
      poserEtiquette('Espace assis, 16 tables', '#F6A9C6', P(A.x + A.w / 2, A.y + A.h / 2), 3.6, { max: 100, taille: 1.3 });
    }
    // Guirlandes guinguette
    function guirlandes(code, rangs) {
      var h = HALLS[code], geo = new THREE.SphereGeometry(0.13, 8, 6), NB = 34, inst = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#FFE7A3', toneMapped: false }), rangs.length * NB);
      var o = new THREE.Object3D(), n = 0, fil = [];
      rangs.forEach(function (yy) {
        for (var i = 0; i < NB; i++) {
          var t = i / (NB - 1), xx = h.x + 0.5 + t * (h.w - 1), hy = 7.6 - Math.sin(t * Math.PI) * 1.6, p = P(xx, yy);
          o.position.set(p.x, hy, p.z); o.updateMatrix(); inst.setMatrixAt(n++, o.matrix); fil.push(new THREE.Vector3(p.x, hy + 0.12, p.z));
          if (i < NB - 1) { var t2 = (i + 1) / (NB - 1); var p2 = P(h.x + 0.5 + t2 * (h.w - 1), yy); fil.push(new THREE.Vector3(p2.x, 7.6 - Math.sin(t2 * Math.PI) * 1.6 + 0.12, p2.z)); }
          else fil.pop();
        }
      });
      var lg = new THREE.BufferGeometry().setFromPoints(fil), lignes = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#10233F', transparent: true, opacity: 0.45 }));
      scene.add(inst); scene.add(lignes); ampoules.push(inst); guirl.push(inst, lignes);
    }
    // Abords : entrée 2, arbres, camions
    function abords() {
      // Entrée 2 : l'arche FLORE telle que le plan la place (« ARCHE ENTRÉE … », face aux doubles portes du sas) ; sans elle, pas d'arche
      var arc = CADP && CADP.objets.filter(function (o) { return /^arche entr/i.test(String(o.label || '')); })[0], i;
      if (arc) {
        var ca = centreO(arc), lgA = Math.max(arc.w, arc.h), e2 = P(ca[0], ca[1]), g = new THREE.Group(), demi = lgA / 2 - 0.3;
        g.position.copy(e2); g.rotation.y = (arc.h > arc.w ? -Math.PI / 2 : 0) - (arc.rot || 0) * Math.PI / 180;
        [-demi, demi].forEach(function (sx) { var p = boite(0.5, 3.6, 0.5, '#10233F', 0.05); p.position.set(sx, 1.8, 0); g.add(p); var pied = boite(0.62, 0.12, 0.62, '#DAEF52', 0.03); pied.position.set(sx, 0.06, 0); g.add(pied); });
        var trav = boite(lgA, 1.1, 0.34, '#10233F', 0.05); trav.position.set(0, 3.95, 0); g.add(trav);
        var filet = boite(lgA + 0.02, 0.08, 0.36, '#DAEF52', 0.02); filet.position.set(0, 3.36, 0); g.add(filet);
        [1, -1].forEach(function (sg) { var lo = panneauLogo(LOGO_FLORE.blanc, 2.3, 0.92, { marge: 0.06 }); lo.position.set(0, 3.98, sg * 0.175); lo.rotation.y = sg > 0 ? 0 : Math.PI; g.add(lo); });
        contour(g); scene.add(g);
        poserEtiquette('Entrée 2, public', '#DAEF52', e2, 5.6, { taille: 1.6 });
        // Allée de dalles : de l'arche vers l'extérieur, à l'opposé du sas
        var ent = CADP.entree || [ca[0] + 1, ca[1]], ux = ca[0] - ent[0], uy = ca[1] - ent[1], ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
        for (i = 0; i < 9; i++) {
          var dc = 1.6 + i * 2.4, dec = i % 2 ? 0.3 : -0.3, dp = P(ca[0] + ux * dc - uy * dec, ca[1] + uy * dc + ux * dec);
          var dalle = boite(2.6, 0.06, 1.4, '#FFFFFF', 0.02); dalle.position.set(dp.x, 0.03, dp.z); dalle.rotation.y = Math.atan2(-uy, ux) + Math.PI / 2; dalle.receiveShadow = true; scene.add(dalle);
        }
      }
      var arbres = ['nature/tree_default.glb', 'nature/tree_oak.glb', 'nature/tree_fat.glb', 'nature/tree_pineRoundB.glb'];
      var places = [];
      if (CADP && CADP.abords) { siteReel(CADP.abords, arbres); i = 99; }
      for (i = i === 99 ? 46 : 0; i < 46; i++) {
        var ang = i / 46 * Math.PI * 2 + rnd() * 0.08, rr = 74 + rnd() * 22;
        places.push([Math.cos(ang) * rr * 1.08, Math.sin(ang) * rr * 0.92]);
      }
      if (!(CADP && CADP.abords)) [[-8, 52], [10, 52], [-22, 50], [26, 49], [-4, -50], [8, -52]].forEach(function (p) { places.push(p); });
      places.forEach(function (p, k) {
        var a = copie(arbres[k % arbres.length], 4.2 + rnd() * 2.2); if (!a) return;
        a.position.set(p[0], 0, p[1]); a.rotation.y = rnd() * 6.28; scene.add(a);
      });
      for (i = CADP && CADP.abords ? 40 : 0; i < 40; i++) { var f = copie(i % 2 ? 'nature/flower_yellowA.glb' : 'nature/flower_purpleA.glb', 4); if (!f) break; var an = rnd() * 6.28, r2 = 66 + rnd() * 30; f.position.set(Math.cos(an) * r2, 0, Math.sin(an) * r2 * 0.85); scene.add(f); }
      var van = copie('vehicules/van.glb', 1.5); if (van) { var vp = P(84, 4); van.position.set(vp.x, 0.45, vp.z); van.rotation.y = Math.PI / 2; scene.add(van); }
      var liv = copie('vehicules/delivery.glb', 1.4); if (liv) { var lp = P(96, 3.5); liv.position.set(lp.x, 1.4, lp.z); liv.rotation.y = -Math.PI / 2; scene.add(liv); }
    }

    // Abords réels d'Ainterexpo, lus en base (OpenStreetMap et IGN BD TOPO, même repère que le plan) : voies, parkings, parvis,
    // pelouses, bâtiments voisins, arbres, clôtures, lampadaires ; le Hall C et les foyers du complexe ; les toits en voûte
    // des halls A et B et leurs façades, à poser ou retirer avec le calque « Toit » (« déconstruire le lieu »)
    function siteReel(A, modelesArbres) {
      herbe.visible = false; parvis.visible = false; sol.material.color.set('#DCE3C9'); siteNuit.push([sol.material, '#DCE3C9', '#30383F']);
      function mt(c, cn, o) { var m = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.95 }, o || {})); siteNuit.push([m, c, cn]); return m; }
      function forme(pts) { var sh = new THREE.Shape(); pts.forEach(function (q, i) { var x = q[0] - CX, y = -(q[1] - CZ); if (i) sh.lineTo(x, y); else sh.moveTo(x, y); }); return sh; }
      function fige(me) { me.userData.sansContour = true; me.raycast = function () {}; return me; }
      function nappe(pts, m, y) { var g = new THREE.ShapeGeometry(forme(pts)); g.rotateX(-Math.PI / 2); var me = fige(new THREE.Mesh(g, m)); me.position.y = y; me.receiveShadow = true; scene.add(me); return me; }
      function bloc(pts, h, mMur, mToit, parent) { var g = new THREE.ExtrudeGeometry(forme(pts), { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); var me = fige(new THREE.Mesh(g, [mToit, mMur])); me.castShadow = me.receiveShadow = true; (parent || scene).add(me); return me; }
      function ruban(pts, lw, m, y) {
        var pos = [], k, a, b, dx, dz, l, nx, nz;
        for (k = 0; k < pts.length - 1; k++) {
          a = P(pts[k][0], pts[k][1]); b = P(pts[k + 1][0], pts[k + 1][1]); dx = b.x - a.x; dz = b.z - a.z; l = Math.hypot(dx, dz); if (l < 0.01) continue;
          nx = -dz / l * lw / 2; nz = dx / l * lw / 2;
          pos.push(a.x + nx, y, a.z + nz, b.x + nx, y, b.z + nz, b.x - nx, y, b.z - nz, a.x + nx, y, a.z + nz, b.x - nx, y, b.z - nz, a.x - nx, y, a.z - nz);
        }
        for (k = 1; k < pts.length - 1; k++) { a = P(pts[k][0], pts[k][1]); for (var j = 0; j < 8; j++) { var t0 = j / 8 * 6.283, t1 = (j + 1) / 8 * 6.283; pos.push(a.x, y, a.z, a.x + Math.cos(t1) * lw / 2, y, a.z + Math.sin(t1) * lw / 2, a.x + Math.cos(t0) * lw / 2, y, a.z + Math.sin(t0) * lw / 2); } }
        if (!pos.length) return;
        var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
        var me = fige(new THREE.Mesh(g, m)); me.receiveShadow = true; scene.add(me);
      }
      // Sols : pelouses et champs, parvis et cheminements, parkings (marquage des places), voies
      var mPre = mt('#BFD8A2', '#2F4236'), mChamp = mt('#D6DCA9', '#3A4234'), mParvis = mt('#D9C9AE', '#4A4A52'), mVoie = mt('#7A7F87', '#24282F'), mTrottoir = mt('#CFC8BA', '#3C4049');
      (A.verts || []).forEach(function (v) { nappe(v.pts, /farm|champ/i.test(v.type || '') ? mChamp : mPre, -0.012); });
      (A.pietons || []).forEach(function (v) { nappe(v.pts, mParvis, -0.006); });
      var cvP = document.createElement('canvas'); cvP.width = 64; cvP.height = 410; var xP = cvP.getContext('2d');
      xP.fillStyle = '#868B93'; xP.fillRect(0, 0, 64, 410); xP.fillStyle = '#F4F6F8'; xP.fillRect(0, 0, 3, 128); xP.fillRect(0, 282, 3, 128); xP.fillRect(0, 126, 64, 3); xP.fillRect(0, 281, 64, 3);
      (A.parkings || []).forEach(function (pk) {
        var lmax = 0, ang = 0;
        for (var k = 0; k < pk.pts.length - 1; k++) { var dx = pk.pts[k + 1][0] - pk.pts[k][0], dy = pk.pts[k + 1][1] - pk.pts[k][1], l = Math.hypot(dx, dy); if (l > lmax) { lmax = l; ang = Math.atan2(-dy, dx); } }
        var tx = new THREE.CanvasTexture(cvP); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(1 / 2.5, 1 / 16); tx.rotation = -ang; tx.anisotropy = 8;
        var m = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.95 }); siteNuit.push([m, '#FFFFFF', '#55595F']);
        nappe(pk.pts, m, -0.004);
        var xs = pk.pts.map(function (q) { return q[0]; }), ys = pk.pts.map(function (q) { return q[1]; }), cxp = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, cyp = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
        if (pk.places_estimees >= 80) poserEtiquette('Parking · ≈ ' + pk.places_estimees + ' places', '#9FD4F2', P(cxp, cyp), 4, { max: 300, taille: 1.6 });
      });
      (A.voies || []).forEach(function (v) { var lw = v.largeur_m || (/primary|secondary/.test(v.type || '') ? 8 : /service|footway|path/.test(v.type || '') ? 3 : 6); ruban(v.pts, lw, /footway|path|pedestrian/.test(v.type || '') ? mTrottoir : mVoie, -0.002); });
      // Bâtiments voisins (hauteurs IGN), Ekinox, le Hall C et les foyers du complexe
      var mMurV = mt('#ECE8E0', '#3B4150'), mToitV = mt('#B9BDC3', '#2C313B'), mToitT = mt('#C9A68A', '#3A3236');
      (A.batiments || []).forEach(function (b2) {
        var h = Math.max(2, +b2.hauteur_m || 4);
        bloc(b2.pts, h, /stadium/i.test(b2.type || '') ? mt('#E3E6EA', '#3E4552') : mMurV, /deux_pans/.test(b2.toit || '') ? mToitT : mToitV);
        if (/stadium/i.test(b2.type || '')) { var xs = b2.pts.map(function (q) { return q[0]; }), ys = b2.pts.map(function (q) { return q[1]; }); poserEtiquette('Ekinox', null, P((Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2), h + 3, { max: 320, taille: 1.6 }); }
      });
      var mFac = mt('#E6E1D8', '#384052'), mGravier = mt('#A3A7AC', '#2C3139'), mVerre = mt('#56606E', '#1E2430', { roughness: 0.25, metalness: 0.3 });
      bloc([[54.63, 85.9], [81.2, 85.9], [81.2, 107.4], [95.6, 107.4], [95.6, 119.1], [21.9, 119.4], [21.9, 102.78], [49.73, 102.78], [49.73, 103.1], [54.63, 103.1]], 6.1, mFac, mVerre);
      bloc([[116.03, 71.5], [131.3, 71.5], [131.2, 85.9], [158.5, 85.9], [158.6, 88.4], [95.1, 88.4], [95.1, 85.9], [116.03, 85.9]], 4.5, mFac, mGravier);
      var tC = (A.toits || []).filter(function (t) { return t.hall === 'C'; })[0];
      if (tC) { bloc([[95.6, 88.4], [167.5, 88.4], [167.5, 133.4], [95.6, 133.4]], tC.h_egout_m, mFac, mGravier); voute(tC, { x: 95.6, y: 88.4, w: 71.9, h: 45.0 }, scene, true); poserEtiquette('Hall C (hors festival)', null, P(131.5, 111), 16, { max: 320, taille: 1.6 }); }
      var mEnt = A.entrees && A.entrees.filter(function (e) { return e.type === 'entree_principale_site'; })[0];
      if (mEnt) poserEtiquette('Entrée principale Ainterexpo', null, P(mEnt.x, mEnt.y + 4), 7.5, { max: 300, taille: 1.4 });
      var grandParvis = (A.pietons || []).filter(function (v) { return /parvis/i.test(v.nom || ''); })[0];
      if (grandParvis) { var xs2 = grandParvis.pts.map(function (q) { return q[0]; }), ys2 = grandParvis.pts.map(function (q) { return q[1]; }); poserEtiquette('Parvis', null, P((Math.min.apply(null, xs2) + Math.max.apply(null, xs2)) / 2, (Math.min.apply(null, ys2) + Math.max.apply(null, ys2)) / 2), 3, { max: 300, taille: 1.5 }); }
      // Arbres, clôtures, lampadaires
      (A.arbres || []).concat(A.arbres_deduits || []).forEach(function (q, k) { var a2 = copie(modelesArbres[k % modelesArbres.length], 4.6 + rnd() * 2); if (!a2) return; var pa = P(q[0], q[1]); a2.position.set(pa.x, 0, pa.z); a2.rotation.y = rnd() * 6.28; scene.add(a2); });
      var mClo = mt('#9AA3AD', '#4A5262', { metalness: 0.4 });
      (A.clotures || []).concat(A.haies || []).forEach(function (cl) {
        var haie = !!cl.source && /haie|hedge/i.test(cl.type || '') || (A.haies || []).indexOf(cl) >= 0;
        for (var k = 0; k < cl.pts.length - 1; k++) {
          var a = P(cl.pts[k][0], cl.pts[k][1]), b = P(cl.pts[k + 1][0], cl.pts[k + 1][1]), l = a.distanceTo(b); if (l < 0.1) continue;
          var mc = fige(new THREE.Mesh(BOXU, haie ? mPre : mClo)); mc.scale.set(l, haie ? 1.4 : 1.8, haie ? 0.9 : 0.04); mc.position.set((a.x + b.x) / 2, haie ? 0.7 : 0.9, (a.z + b.z) / 2); mc.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); scene.add(mc);
        }
      });
      (A.lampadaires || []).forEach(function (q) {
        var pl = P(q[0], q[1]), mat2 = mt('#59606B', '#59606B'), mp = fige(new THREE.Mesh(BOXU, mat2)); mp.scale.set(0.12, 6, 0.12); mp.position.set(pl.x, 3, pl.z); scene.add(mp);
        var tete = fige(new THREE.Mesh(BOXU, new THREE.MeshStandardMaterial({ color: '#FFF3CF', emissive: '#FFE08A', emissiveIntensity: 0.6 }))); tete.scale.set(0.5, 0.12, 0.25); tete.position.set(pl.x, 6.05, pl.z); scene.add(tete); ampoules.push(tete);
      });
      // Toits et façades des halls A et B (calque « Toit ») ; toit plat du bâtiment de liaison
      ['A', 'B'].forEach(function (code) {
        var t = (A.toits || []).filter(function (x) { return x.hall === code; })[0], h = HALLS[code]; if (!t || !h) return;
        voute(t, h, toitsG, false);
      });
      BATI.forEach(function (b) {
        var au0 = CADP && CADP.audi, haut = au0 && dansR(au0.x + au0.w / 2, au0.y + au0.h / 2, b) ? 6.4 : 4.1;
        var dal = fige(new THREE.Mesh(BOXU, mGravier)); dal.scale.set(b.w, 0.3, b.h); var pb = P(b.x + b.w / 2, b.y + b.h / 2); dal.position.set(pb.x, haut, pb.z); dal.castShadow = true; toitsG.add(dal);
        [[b.x, b.y, b.x + b.w, b.y], [b.x, b.y + b.h, b.x + b.w, b.y + b.h], [b.x, b.y, b.x, b.y + b.h], [b.x + b.w, b.y, b.x + b.w, b.y + b.h]].forEach(function (sgm) {
          var a = P(sgm[0], sgm[1]), c = P(sgm[2], sgm[3]), l = a.distanceTo(c), mf = fige(new THREE.Mesh(BOXU, mFac)); mf.scale.set(l, haut - 0.2, 0.25); mf.position.set((a.x + c.x) / 2, 0.2 + (haut - 0.2) / 2, (a.z + c.z) / 2); mf.rotation.y = -Math.atan2(c.z - a.z, c.x - a.x); toitsG.add(mf);
        });
      });
      function voute(t, h, parent, avecMurs) {
        var long = t.faitage === 'x', W = long ? h.h : h.w, L = long ? h.w : h.h, pr = t.profil || {}, Rr = pr.rayon_m || 55, portee = pr.portee_bords_m || W + 7, dp = pr.debord_pignons_m || 0.8;
        var hEg = t.h_egout_m || 7, base = Math.sqrt(Rr * Rr - portee * portee / 4);
        function hA(u) { return hEg + Math.sqrt(Math.max(0, Rr * Rr - u * u)) - base; }
        var N = 28, pos = [], uv = [], idx = [], k, Lt = L + 2 * dp;
        for (k = 0; k <= N; k++) { var u = -portee / 2 + k * portee / N; [-Lt / 2, Lt / 2].forEach(function (v) { pos.push(u, hA(u), v); uv.push(v / 0.6, u / 6); }); }
        for (k = 0; k < N; k++) idx.push(2 * k, 2 * k + 2, 2 * k + 1, 2 * k + 1, 2 * k + 2, 2 * k + 3);
        var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
        var cvT = document.createElement('canvas'); cvT.width = 32; cvT.height = 4; var xT = cvT.getContext('2d'); xT.fillStyle = '#A9B0B9'; xT.fillRect(0, 0, 32, 4); xT.fillStyle = 'rgba(255,255,255,0.35)'; xT.fillRect(0, 0, 2, 4); xT.fillStyle = 'rgba(0,0,0,0.18)'; xT.fillRect(2, 0, 2, 4);
        var tT = new THREE.CanvasTexture(cvT); tT.wrapS = tT.wrapT = THREE.RepeatWrapping; tT.colorSpace = THREE.SRGBColorSpace;
        var mT = new THREE.MeshStandardMaterial({ map: tT, roughness: 0.55, metalness: 0.2, side: THREE.DoubleSide }); siteNuit.push([mT, '#E6EAEE', '#5A6072']); mT.color.set('#E6EAEE');
        var grp = new THREE.Group(), c0 = P(h.x + h.w / 2, h.y + h.h / 2); grp.position.set(c0.x, 0, c0.z); if (!long) grp.rotation.y = 0; else grp.rotation.y = Math.PI / 2;
        var toit = fige(new THREE.Mesh(g, mT)); toit.castShadow = true; toit.receiveShadow = true; grp.add(toit);
        var lt = t.lanterneaux;
        if (lt && lt.nombre) { var mL = new THREE.MeshStandardMaterial({ color: lt.couleur || '#EEF1F4', emissive: '#DDE8F2', emissiveIntensity: 0.15, roughness: 0.3 }); for (k = 0; k < lt.nombre; k++) { var vL = (k - (lt.nombre - 1) / 2) * (lt.pas_m || 4), lb = fige(new THREE.Mesh(BOXU, mL)); lb.scale.set((lt.taille_m || [2, 1.2])[1], 0.35, (lt.taille_m || [2, 1.2])[0]); lb.position.set(0, hA(0) + 0.12, vL); grp.add(lb); } }
        if (!avecMurs) {
          // Façades : longs pans jusqu'à la naissance de la voûte, pignons en arc (au-dessus des murs de la maquette, 3,6 m)
          var hMur = hA(W / 2), m3 = 3.6;
          [-1, 1].forEach(function (sg) {
            var lp = fige(new THREE.Mesh(BOXU, mFac)); lp.scale.set(0.3, hMur - m3, L); lp.position.set(sg * W / 2, m3 + (hMur - m3) / 2, 0); lp.castShadow = true; grp.add(lp);
            var sh = new THREE.Shape(); sh.moveTo(-W / 2, m3); sh.lineTo(W / 2, m3); for (var q = 0; q <= 20; q++) { var uq = W / 2 - q * W / 20; sh.lineTo(uq, hA(uq)); }
            var pg = fige(new THREE.Mesh(new THREE.ShapeGeometry(sh), mFac)); pg.material = mFac; pg.position.set(0, 0, sg * L / 2); pg.scale.z = 1; grp.add(pg);
            var pg2 = pg.clone(); pg2.rotation.y = Math.PI; pg2.position.z = sg * L / 2 + 0.01 * sg; grp.add(pg2);
          });
        }
        parent.add(grp); return grp;
      }
      var cr = document.createElement('p'); cr.className = 'ob-hall-credit'; cr.textContent = A.attribution || '© contributeurs OpenStreetMap (ODbL) ; © IGN'; var bz = sceneEl.querySelector('.ob-hall-bulle'); (bz ? bz.parentNode : sceneEl).appendChild(cr);
    }

    // Toilettes publiques existantes (zones « TOILETTES » du plan) : carrelage, cloisons et portes des cabines, sanitaires,
    // tirés du plan d'architecte ; les murs porteurs sont déjà montés avec le bâtiment
    function solsBienEtre() {
      if (!CADP) return;
      CADP.zones.forEach(function (z) {
        var t = String(z.label || ''), bz = boiteO(z), pc = P(bz.x + bz.w / 2, bz.y + bz.h / 2), m;
        if (/^bulle collective/i.test(t)) {
          m = new THREE.Mesh(new THREE.CircleGeometry(Math.min(bz.w, bz.h) * 0.42, 48), new THREE.MeshStandardMaterial({ color: '#E7DDFB', roughness: 1 }));
          var anneau = new THREE.Mesh(new THREE.RingGeometry(Math.min(bz.w, bz.h) * 0.42, Math.min(bz.w, bz.h) * 0.45, 48), new THREE.MeshBasicMaterial({ color: '#B9A7F5' }));
          anneau.rotation.x = -Math.PI / 2; anneau.position.set(pc.x, 0.214, pc.z); anneau.userData.sansContour = true; anneau.raycast = function () {}; scene.add(anneau);
        } else if (/^cocon calme/i.test(t)) {
          m = new THREE.Mesh(new THREE.PlaneGeometry(bz.w - 0.4, bz.h - 0.4), new THREE.MeshStandardMaterial({ color: '#EFE3D0', roughness: 1 }));
          halo(pc.x, pc.z, Math.max(bz.w, bz.h) * 0.55, '#FFC48A', 0.35);
        } else return;
        m.rotation.x = -Math.PI / 2; m.position.set(pc.x, 0.21, pc.z); m.receiveShadow = true; m.userData.sansContour = true; m.raycast = function () {}; scene.add(m);
      });
    }
    function toilettes() {
      if (!CADP) return;
      var Z = CADP.zones.filter(function (z) { return /^toilettes/i.test(String(z.label || '')); }).map(function (z) { var b = boiteO(z); b.label = z.label; return b; });
      if (!Z.length) return;
      var cvC = document.createElement('canvas'); cvC.width = cvC.height = 64; var xc = cvC.getContext('2d');
      xc.fillStyle = '#E6EEF4'; xc.fillRect(0, 0, 64, 64); xc.strokeStyle = '#C3D0DB'; xc.lineWidth = 2; xc.strokeRect(1, 1, 62, 62);
      var tC = new THREE.CanvasTexture(cvC); tC.wrapS = tC.wrapT = THREE.RepeatWrapping; tC.colorSpace = THREE.SRGBColorSpace;
      var lots = { porc: [], plan: [], porte: [], cloison: [], reserv: [] }, o3 = new THREE.Object3D();
      function pose(cle, x, y, z, sx, sy, sz, r) { o3.position.set(x, y, z); o3.rotation.set(0, r || 0, 0); o3.scale.set(sx, sy, sz); o3.updateMatrix(); lots[cle].push(o3.matrix.clone()); }
      Z.forEach(function (b) {
        var t2 = tC.clone(); t2.needsUpdate = true; t2.repeat.set(b.w / 0.3, b.h / 0.3);
        var sol = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), new THREE.MeshStandardMaterial({ map: t2, roughness: 0.6 }));
        var pc = P(b.x + b.w / 2, b.y + b.h / 2); sol.rotation.x = -Math.PI / 2; sol.position.set(pc.x, 0.207, pc.z); sol.receiveShadow = true; sol.userData.sansContour = true; sol.raycast = function () {}; scene.add(sol);
        var dans = function (q) { return dansR(q[0], q[1], b, 0.02); };
        // Sanitaires : on regroupe les petits traits du symbole (cuvette, réservoir, vasque) en un seul objet
        var bx = [];
        (CADP.fond || []).forEach(function (o) {
          if (o.fill !== '#8a8f99' || !o.pts || !o.pts.every(dans)) return;
          var xs = o.pts.map(function (q) { return q[0]; }), ys = o.pts.map(function (q) { return q[1]; });
          var q = { x0: Math.min.apply(null, xs), y0: Math.min.apply(null, ys), x1: Math.max.apply(null, xs), y1: Math.max.apply(null, ys) }, qw = q.x1 - q.x0, qd = q.y1 - q.y0;
          var ferme = o.pts.length <= 6 && Math.hypot(o.pts[0][0] - o.pts[o.pts.length - 1][0], o.pts[0][1] - o.pts[o.pts.length - 1][1]) < 0.02;
          if (ferme && Math.min(qw, qd) > 0.08 && Math.min(qw, qd) < 0.25 && Math.max(qw, qd) > 0.3 && Math.max(qw, qd) < 0.55) {   // réservoir de chasse, contre le mur
            var cr = P((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2); pose('reserv', cr.x, 0.2 + 0.55, cr.z, Math.max(qw, 0.14), 0.5, Math.max(qd, 0.14)); return;
          }
          bx.push(q);
        });
        for (var fusion = true; fusion;) {
          fusion = false;
          for (var i = 0; i < bx.length && !fusion; i++) for (var j = i + 1; j < bx.length; j++) {
            var A = bx[i], Bq = bx[j];
            if (A.x0 <= Bq.x1 + 0.03 && Bq.x0 <= A.x1 + 0.03 && A.y0 <= Bq.y1 + 0.03 && Bq.y0 <= A.y1 + 0.03) {
              A.x0 = Math.min(A.x0, Bq.x0); A.y0 = Math.min(A.y0, Bq.y0); A.x1 = Math.max(A.x1, Bq.x1); A.y1 = Math.max(A.y1, Bq.y1); bx.splice(j, 1); fusion = true; break;
            }
          }
        }
        bx.forEach(function (q) {
          var w = q.x1 - q.x0, d = q.y1 - q.y0, m = Math.max(w, d), c = P((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2);
          if (m < 0.22 || m > 2.2) return;
          if (w * d > 0.6) pose('plan', c.x, 0.2 + 0.42, c.z, w, 0.84, d);          // plan vasque, table à langer
          else pose('porc', c.x, 0.2 + 0.2, c.z, Math.min(Math.max(w, 0.3), 0.5), 0.4, Math.min(Math.max(d, 0.3), 0.6));
        });
        // Portes des cabines (dessinées ouvertes sur le plan) et cloisons
        (CADP.fond || []).forEach(function (o) {
          if (!o.pts || o.pts.length < 2 || !o.pts.every(dans)) return;
          if (o.fill === '#d62828') {
            var xs = o.pts.map(function (q) { return q[0]; }), ys = o.pts.map(function (q) { return q[1]; }), w = Math.max.apply(null, xs) - Math.min.apply(null, xs), d = Math.max.apply(null, ys) - Math.min.apply(null, ys);
            if (Math.max(w, d) < 0.55 || Math.max(w, d) > 1.3) return;
            var c = P((Math.max.apply(null, xs) + Math.min.apply(null, xs)) / 2, (Math.max.apply(null, ys) + Math.min.apply(null, ys)) / 2);
            pose('porte', c.x, 0.2 + 1.0, c.z, Math.max(w, 0.04), 1.9, Math.max(d, 0.04));
          } else if (o.fill === '#7d828c' || o.fill === '#2a2f3a') {
            for (var k = 0; k < o.pts.length - 1; k++) {
              var a = o.pts[k], e = o.pts[k + 1], lg = Math.hypot(e[0] - a[0], e[1] - a[1]); if (lg < (o.fill === '#2a2f3a' ? 0.5 : 0.8)) continue;
              var pa = P(a[0], a[1]), pe = P(e[0], e[1]);
              pose('cloison', (pa.x + pe.x) / 2, 0.2 + 1.05, (pa.z + pe.z) / 2, lg, 1.9, 0.035, -Math.atan2(pe.z - pa.z, pe.x - pa.x));
            }
          }
        });
        poserEtiquette('Toilettes', '#9FD4F2', P(b.x + b.w / 2, b.y + b.h / 2), 3.2, { max: 110, taille: 1.2 });
      });
      var MAT = { porc: mat('#FFFFFF', { roughness: 0.25 }), reserv: mat('#F4F6F8', { roughness: 0.3 }), plan: mat('#EEF2F6', { roughness: 0.4 }), porte: mat('#7F9BB8', { roughness: 0.6 }), cloison: mat('#C9D6E2', { roughness: 0.7 }) }, geoU = new THREE.BoxGeometry(1, 1, 1), geoR = new THREE.CylinderGeometry(0.5, 0.42, 1, 16);
      Object.keys(lots).forEach(function (k) {
        if (!lots[k].length) return;
        var im = new THREE.InstancedMesh(k === 'porc' ? geoR : geoU, MAT[k], lots[k].length); lots[k].forEach(function (m4, i) { im.setMatrixAt(i, m4); });
        im.castShadow = im.receiveShadow = true; im.userData.sansContour = true; im.raycast = function () {}; scene.add(im);
      });
    }

    // Objets cliquables hors emplacements (artistes, bénévoles, auditorium) : un porteur + une boîte de visée invisible
    var porteurs = { benevoles: [], public: [] };
    // Calque Circulation : flux du plan en chevrons qui défilent, public en mouvement, issues de secours, zones réservées
    var circu = new THREE.Group(); circu.visible = false; scene.add(circu); porteurs.circulation = [circu];
    var chevrons = [], flots = [], pulses = [];
    // Calque Technique : lignes électriques et câbles du plan (couleur par usage), passe-câbles, arrivées et coffrets nommés
    var tech = new THREE.Group(); tech.visible = false; scene.add(tech); porteurs.technique = [tech];
    porteurs.toit = [toitsG];
    (function () {
      if (!CADP) return;
      function coul(t) { return /63\s*A/.test(t) ? '#F08A24' : /32\s*A/.test(t) ? '#F2C230' : /16\s*A/.test(t) && !/SON|LUM/.test(t) ? '#E5457A' : /SON|FOH|dante|multipaire/i.test(t) ? '#2BA7DF' : /LUM|DMX/i.test(t) ? '#B9A7F5' : /PMR/i.test(t) ? '#F2C230' : '#9AA4B2'; }
      function court3(t) { return String(t).split(' · ').slice(0, 2).join(' · ').replace(/\s*\(.*$/, ''); }
      var geoC = new THREE.BoxGeometry(1, 1, 1);
      CADP.cables.forEach(function (o) {
        var t = String(o.label || ''), c = coul(t), aerien = /a[ée]rien/i.test(t), y = aerien ? 6.1 : 0.235, defender = o.lstyle === 'cable';
        var m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, emissive: c, emissiveIntensity: 0.25 }), plus = null, tot = 0;
        for (var i = 0; i < o.pts.length - 1; i++) {
          var a = P(o.pts[i][0], o.pts[i][1]), b = P(o.pts[i + 1][0], o.pts[i + 1][1]), lg = Math.hypot(b.x - a.x, b.z - a.z); if (lg < 0.05) continue;
          var an = -Math.atan2(b.z - a.z, b.x - a.x), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; tot += lg;
          if (!plus || lg > plus.lg) plus = { lg: lg, x: mx, z: mz };
          if (defender) {
            // Passe-câbles : modules de 0,9 m, rampes noires et couvercle jaune
            for (var k = 0; k + 0.9 <= lg + 0.01; k += 0.92) {
              var f = (k + 0.45) / lg, px = a.x + (b.x - a.x) * f, pz = a.z + (b.z - a.z) * f;
              var base = new THREE.Mesh(geoC, mat('#22262E')); base.scale.set(0.9, 0.05, 0.5); base.position.set(px, 0.225, pz); base.rotation.y = an; tech.add(base);
              var cv = new THREE.Mesh(geoC, mat('#F2C230')); cv.scale.set(0.88, 0.03, 0.2); cv.position.set(px, 0.265, pz); cv.rotation.y = an; tech.add(cv);
            }
          } else {
            var tb = new THREE.Mesh(geoC, m); tb.scale.set(lg + 0.04, 0.04, 0.05); tb.position.set(mx, y, mz); tb.rotation.y = an; tech.add(tb);
          }
        }
        if (plus && t && (tot >= 8 || /^ligne/i.test(t) || defender)) {
          var sp = etiquette(court3(t), c, 1.0); sp.position.set(plus.x, y + 1.1, plus.z); sp.userData.vis = { max: 70 }; tech.add(sp); sprites.push(sp);
        }
      });
      CADP.armoires.forEach(function (o) {
        var cc = centreO(o), t = String(o.label || ''), pa = P(cc[0], cc[1]);
        var sp = etiquette(court3(t), coul(t), 1.05); sp.position.set(pa.x, 2.6, pa.z); sp.userData.vis = { max: 80 }; tech.add(sp); sprites.push(sp);
        var hl = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ map: texHalo, color: coul(t), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
        hl.rotation.x = -Math.PI / 2; hl.position.set(pa.x, 0.25, pa.z); tech.add(hl);
      });
    })();
    (function () {
      if (!CADP) return;
      var cvC = document.createElement('canvas'); cvC.width = 128; cvC.height = 64; var xC = cvC.getContext('2d');
      xC.fillStyle = '#FFFFFF'; xC.beginPath(); xC.moveTo(26, 8); xC.lineTo(66, 32); xC.lineTo(26, 56); xC.lineTo(46, 56); xC.lineTo(86, 32); xC.lineTo(46, 8); xC.closePath(); xC.fill();
      var geoTok = new THREE.CylinderGeometry(0.17, 0.17, 0.5, 10);
      CADP.fleches.forEach(function (o) {
        var col = o.fill || o.color || '#16a34a', pts = o.pts.map(function (q) { return P(q[0], q[1]); }), tot = 0, segs = [];
        for (var i = 0; i < pts.length - 1; i++) {
          var a = pts[i], b = pts[i + 1], lg = a.distanceTo(b); if (lg < 0.05) continue;
          segs.push({ a: a, b: b, lg: lg, d0: tot }); tot += lg;
          var tx = new THREE.CanvasTexture(cvC); tx.wrapS = THREE.RepeatWrapping; tx.repeat.set(Math.max(1, lg / 1.1), 1);
          var m = new THREE.Mesh(new THREE.PlaneGeometry(lg, 1.1), new THREE.MeshBasicMaterial({ map: tx, color: col, transparent: true, depthWrite: false, toneMapped: false }));
          m.rotation.set(-Math.PI / 2, Math.atan2(-(b.z - a.z), b.x - a.x), 0, 'YXZ'); m.position.set((a.x + b.x) / 2, 0.24, (a.z + b.z) / 2); m.renderOrder = 4;
          m.raycast = function () {}; m.userData.sansContour = true; circu.add(m); chevrons.push(tx);
        }
        if (!segs.length) return;
        var n = Math.max(4, Math.round(tot / 1.6)), inst = new THREE.InstancedMesh(geoTok, new THREE.MeshBasicMaterial({ color: col, toneMapped: false }), n);
        inst.raycast = function () {}; circu.add(inst); flots.push({ segs: segs, tot: tot, inst: inst, n: n });
        var lb = etiquette(court(o.label || '') || 'Circulation', col, 1.05); var p0 = pts[0]; lb.position.set(p0.x, 2.6, p0.z); circu.add(lb);
      });
      // Zones : public (vert tendre), issues de secours (vert, pulsé), réservé à l'équipe (orange)
      CADP.zones.forEach(function (z) {
        var k = z.zkind || '', t = String(z.label || ''), col = null, op = 0.2, pulse = false;
        if (/issue de secours|arriv[ée]e (escalier|rampe)/i.test(t)) { col = '#22C55E'; op = 0.42; pulse = true; }
        else if (k === 'public' || k === 'circulation' || k === 'enfants') { col = '#DAEF52'; op = 0.2; }
        else if (k === 'reserve' || k === 'loge' || k === 'regie' || /pc s[ée]curit[ée]|poste de secours|bureau|backstage|prépa|réserve/i.test(t)) { col = '#F59E0B'; op = 0.26; }
        if (!col || !z.pts || z.pts.length < 3) return;
        var sh = new THREE.Shape(z.pts.map(function (q) { var v = P(q[0], q[1]); return new THREE.Vector2(v.x, -v.z); }));
        var mz = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, toneMapped: false }));
        mz.rotation.x = -Math.PI / 2; mz.position.y = 0.232; mz.raycast = function () {}; mz.userData.sansContour = true; mz.renderOrder = 2; circu.add(mz);
        if (pulse) pulses.push(mz);
      });
      // Portes coupe-feu du plan d'architecte : un bloc « Sortie » vert au-dessus, seulement sur une vraie issue
      // (contre une zone « Issue de secours » du plan ; pas vers le foyer non loué ni vers une pièce sans accès public)
      var issues = CADP.zones.filter(function (z) { var t = String(z.label || ''); return /issue de secours/i.test(t) && !/non lou|pas une sortie/i.test(t); }).map(boiteO);
      function presIssue(c) { return issues.some(function (r) { return Math.max(r.x - c[0], 0, c[0] - r.x - r.w) < 0.6 && Math.max(r.y - c[1], 0, c[1] - r.y - r.h) < 0.6; }); }
      var vus = [], cvS = document.createElement('canvas'); cvS.width = 256; cvS.height = 96; var xS = cvS.getContext('2d');
      xS.fillStyle = '#14943F'; xS.fillRect(0, 0, 256, 96); xS.fillStyle = '#FFFFFF'; xS.font = '800 46px Inter, system-ui, sans-serif'; xS.textAlign = 'center'; xS.textBaseline = 'middle'; xS.fillText('SORTIE', 128, 50);
      var tS = new THREE.CanvasTexture(cvS); tS.colorSpace = THREE.SRGBColorSpace;
      (CADP.fond || []).forEach(function (o) {
        if (o.fill !== '#d62828' || !o.pts || o.pts.length < 2) return;
        var c = centreListe(o.pts); if (!c || vus.some(function (v) { return Math.hypot(v[0] - c[0], v[1] - c[1]) < 2.2; })) return;
        if (!dansR(c[0], c[1], HALLS.A, 2) && !dansR(c[0], c[1], HALLS.B, 2) && !BATI.some(function (r) { return dansR(c[0], c[1], r, 1); })) return;
        if (!presIssue(c)) return;
        vus.push(c);
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tS, toneMapped: false, depthTest: false })); var pv = P(c[0], c[1]); sp.position.set(pv.x, 3, pv.z); sp.scale.set(1.5, 0.56, 1); sp.renderOrder = 6; circu.add(sp);
      });
    })();
    function centreListe(l) { if (!l || !l.length) return null; var x = 0, y = 0; l.forEach(function (c) { x += c[0]; y += c[1]; }); return [x / l.length, y / l.length]; }
    function porteur(fiche, pos, w, h, d, bulle) {
      var g = new THREE.Group(); g.position.copy(pos); g.userData.fiche = fiche; g.userData.taille = { w: w, d: d }; g.userData.bulle = bulle;
      var vise = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); vise.position.y = h / 2; vise.userData.stand = g; g.add(vise); cibles.push(vise);
      scene.add(g); return g;
    }
    // Auditorium des causeries (emplacement indicatif) : gradins en arc, petite scène, écran
    function auditorium() {
      var A = AUDI, c = P(A.x + A.w / 2, A.y + A.h / 2), g = new THREE.Group(); g.position.set(c.x, 0, c.z);
      var dalle = boite(A.w, 0.2, A.h, '#E9DFF7'); dalle.position.y = 0.1; g.add(dalle);
      var HM = 3, EP = 0.35;
      [[0, -1, A.w, EP], [0, 1, A.w, EP], [-1, 0, EP, A.h], [1, 0, EP, A.h]].forEach(function (k) {
        var porte = k[1] === 1;
        var m = new THREE.Mesh(new THREE.BoxGeometry(porte ? A.w * 0.36 : k[2], HM, k[3]), new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.9, transparent: true, opacity: 1 }));
        m.position.set(k[0] * (A.w / 2) + (porte ? -A.w * 0.32 : 0), HM / 2 + 0.2, k[1] * (A.h / 2)); m.castShadow = true; m.userData.n = new THREE.Vector3(k[0], 0, k[1]); contour(m); g.add(m); murs.push(m);
        var chap = new THREE.Mesh(new THREE.BoxGeometry(m.geometry.parameters.width + 0.06, 0.12, m.geometry.parameters.depth + 0.06), plat('#10233F')); chap.position.set(m.position.x, HM + 0.26, m.position.z); chap.userData.sansContour = true; m.userData.chapeau = chap; g.add(chap);
        if (porte) { var m2 = m.clone(); m2.material = m.material.clone(); m2.position.x = A.w * 0.32; m2.userData = { n: m.userData.n, chapeau: chap.clone() }; m2.userData.chapeau.position.x = m2.position.x; g.add(m2.userData.chapeau); g.add(m2); murs.push(m2); }
      });
      var sc2 = boite(A.w - 3, 0.6, 2.6, '#2C3545', 0.05); sc2.position.set(0, 0.5, -A.h / 2 + 1.8); g.add(sc2);
      var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; var x = cv.getContext('2d');
      var gr = x.createLinearGradient(0, 0, 1024, 512); gr.addColorStop(0, '#9FD4F2'); gr.addColorStop(1, '#B9A7F5'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 512);
      x.fillStyle = '#10233F'; x.textAlign = 'center'; x.font = '800 120px Inter, system-ui, sans-serif'; x.fillText('Les causeries', 512, 250);
      x.font = '600 50px Inter, system-ui, sans-serif'; x.fillText(D.causeries && D.causeries.naming ? 'by ' + D.causeries.naming : 'FLORE Festival', 512, 350);
      var tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      var ecran = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.2), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); ecran.position.set(0, 3.4, -A.h / 2 + 0.6); ecran.userData.sansContour = true; g.add(ecran);
      var pupitre = boite(0.7, 1.1, 0.5, '#FFFFFF', 0.05); pupitre.position.set(A.w / 2 - 3.2, 1.35, -A.h / 2 + 2.3); g.add(pupitre);
      contour(g);
      // 226 places en 11 rangs, allée centrale
      var siege = new RB(0.46, 0.46, 0.42, 1, 0.08), inst = new THREE.InstancedMesh(siege, mat('#FFFFFF'), A.places), o = new THREE.Object3D(), col = new THREE.Color(), n = 0;
      for (var r = 0; r < 11 && n < A.places; r++) {
        var nb = r < 6 ? 20 : 21, z = -A.h / 2 + 4.6 + r * 1.05, y = 0.2 + 0.25 + r * 0.12;
        for (var k = 0; k < nb && n < A.places; k++) {
          var cote = k < nb / 2 ? -1 : 1, kk = k < nb / 2 ? k : k - Math.floor(nb / 2);
          var xx = cote * (0.7 + kk * 0.56) + (cote < 0 ? 0 : 0);
          o.position.set(cote < 0 ? -0.7 - kk * 0.56 : 0.7 + kk * 0.56, y, z + Math.abs(xx) * Math.abs(xx) * 0.012); o.rotation.y = -xx * 0.025; o.updateMatrix();
          inst.setMatrixAt(n, o.matrix); inst.setColorAt(n, col.set((r + k) % 5 ? '#4A9BD1' : '#9FD4F2')); n++;
        }
      }
      inst.count = n; inst.castShadow = true; inst.receiveShadow = true; g.add(inst);
      scene.add(g);
      var orateur = perso(2, 'idle', new THREE.Vector3(c.x + A.w / 2 - 3.2, 0.8, c.z - A.h / 2 + 2.9), 0);
      for (var i = 0; i < 7; i++) { var rr = 1 + Math.floor(rnd() * 8), sp = perso(i + 4, 'sit', new THREE.Vector3(c.x + (rnd() < 0.5 ? -1 : 1) * (0.9 + Math.floor(rnd() * 8) * 0.56), 0.2 + 0.25 + rr * 0.12 + 0.05, c.z - A.h / 2 + 4.6 + rr * 1.05 - 0.1), Math.PI); if (sp) porteurs.public.push(sp); }
      poserEtiquette('Auditorium, causeries', '#9FD4F2', c, 5.5, { max: 150 });
      var pa = porteur({ type: 'audi' }, new THREE.Vector3(c.x, 0, c.z), A.w, 3.2, A.h, '<b>Auditorium</b> <span style="--c:#9FD4F2">' + A.places + ' places</span><small>Les causeries</small>');
      return pa;
    }

    // Auditorium d'après le plan : estrade existante, fauteuils fixes, toile « Les causeries », régie de captation
    function auditoriumCad(info) {
      var A = CADP.audi, c = P(A.x + A.w / 2, A.y + A.h / 2), s = CADP.audiScene;
      if (s) { var sc = P(s.x + s.w / 2, s.y + s.h / 2), es = boite(s.w, 0.4, s.h, '#3A3F52', 0.04); es.position.set(sc.x, 0.4, sc.z); contour(es); scene.add(es); }
      var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; var x = cv.getContext('2d');
      var gr = x.createLinearGradient(0, 0, 1024, 512); gr.addColorStop(0, '#9FD4F2'); gr.addColorStop(1, '#B9A7F5'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 512);
      x.fillStyle = '#10233F'; x.textAlign = 'center'; x.font = '800 120px Inter, system-ui, sans-serif'; x.fillText('Les causeries', 512, 250);
      x.font = '600 50px Inter, system-ui, sans-serif'; x.fillText(D.causeries && D.causeries.naming ? 'by ' + D.causeries.naming : 'FLORE Festival', 512, 350);
      var tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      (info.toiles || []).forEach(function (o) {
        var oc = centreO(o), lg = Math.max(o.w, o.h), long = o.w >= o.h, a = (o.rot || 0) * Math.PI / 180 + (long ? 0 : Math.PI / 2);
        var b = 0.2 + (s && dansR(oc[0], oc[1], s, 0.1) ? 0.4 : 0), p = P(oc[0], oc[1]);
        var m = new THREE.Mesh(new THREE.PlaneGeometry(lg, lg / 2), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false, side: THREE.DoubleSide }));
        m.position.set(p.x, b + 0.35 + lg / 4, p.z); m.rotation.y = -a; m.userData.sansContour = true; m.raycast = function () {};
        var nx = Math.sin(-a), nz = Math.cos(-a); if ((c.x - p.x) * nx + (c.z - p.z) * nz < 0) m.rotation.y += Math.PI;
        scene.add(m);
        var cadreT = boite(lg + 0.12, lg / 2 + 0.12, 0.05, '#E9E3D6'); cadreT.position.copy(m.position); cadreT.rotation.y = m.rotation.y; cadreT.translateZ(-0.04); scene.add(cadreT);
      });
      // L'intervenante et sa voisine sur les fauteuils du plateau, quelques personnes dans la salle
      (info.plateau || []).forEach(function (pp, i) { perso(2 + i, i ? 'idle' : 'sit', pp, Math.atan2(c.x - pp.x, c.z - pp.z)); });
      // Portes de l'auditorium autres que l'accès : fermées (vantail plein, plaque « Porte fermée »)
      var AZ = { x: A.x, y: A.y, w: Math.max(A.x + A.w, s ? s.x + s.w : 0) - A.x, h: A.h };
      (CADP.fond || []).forEach(function (o) {
        if (o.fill !== '#0097a7' || !o.pts) return;
        for (var k = 0; k < o.pts.length - 1; k++) {
          var a = o.pts[k], e = o.pts[k + 1], lg = Math.hypot(e[0] - a[0], e[1] - a[1]), mxq = (a[0] + e[0]) / 2, myq = (a[1] + e[1]) / 2;
          if (lg < 0.5 || lg > 2.2 || !dansR(mxq, myq, AZ, 0.3)) continue;
          var pa = P(a[0], a[1]), pe = P(e[0], e[1]), ang = -Math.atan2(pe.z - pa.z, pe.x - pa.x), pm = P(mxq, myq);
          var vt = boite(lg, 2.1, 0.06, '#5B6676', 0.01); vt.position.set(pm.x, 0.2 + 1.05, pm.z); vt.rotation.y = ang; scene.add(vt);
          [1, -1].forEach(function (sg) { var pl = enseigne('Porte fermée', Math.min(lg * 0.9, 1.0), 0.2, '#D62828', '#FFFFFF'); pl.position.set(pm.x + Math.sin(ang) * 0.04 * sg, 0.2 + 1.6, pm.z + Math.cos(ang) * 0.04 * sg); pl.rotation.y = ang + (sg > 0 ? 0 : Math.PI); scene.add(pl); });
        }
      });
      // Accès : une seule porte, depuis le Hall B, panneau « entrée et sortie » au-dessus (lu sur le flux du plan)
      CADP.fleches.forEach(function (f) {
        if (!/entr[ée]e et sortie auditorium/i.test(String(f.label || ''))) return;
        var yB = HALLS.B.y + HALLS.B.h;
        for (var k = 0; k < f.pts.length - 1; k++) {
          var a = f.pts[k], e = f.pts[k + 1]; if ((a[1] - yB) * (e[1] - yB) > 0 || a[1] === e[1]) continue;
          var xq = a[0] + (e[0] - a[0]) * (yB - a[1]) / (e[1] - a[1]);
          [1, -1].forEach(function (sg) { var pn = enseigne('Auditorium · entrée et sortie', 2.9, 0.44, '#9FD4F2', '#10233F'), pq = P(xq, yB + sg * 0.32); pn.position.set(pq.x, 2.75, pq.z); pn.rotation.y = sg > 0 ? 0 : Math.PI; scene.add(pn); });
          break;
        }
      });
      var S2 = info.sieges || [];
      for (var i = 0; i < Math.min(9, S2.length); i++) { var st = S2[Math.floor(rnd() * S2.length)]; perso(i + 4, 'sit', st.p.clone(), st.r); }
      poserEtiquette('Auditorium, causeries', '#9FD4F2', c, 5.5, { max: 150 });
      return porteur({ type: 'audi' }, new THREE.Vector3(c.x, 0, c.z), A.w, 3.2, A.h, '<b>Auditorium</b> <span style="--c:#9FD4F2">' + AUDI.places + ' places</span><small>Les causeries</small>');
    }

    // Grille de circulation pour les promeneurs (cellules de 1 m)
    function grille(code, liste) {
      var h = HALLS[code], gw = Math.floor(h.w), gh = Math.floor(h.h), occ = new Uint8Array(gw * gh);
      function bloquer(x, y, w, d, marge) {
        for (var i = Math.max(0, Math.floor(x - h.x - marge)); i < Math.min(gw, Math.ceil(x + w - h.x + marge)); i++)
          for (var j = Math.max(0, Math.floor(y - h.y - marge)); j < Math.min(gh, Math.ceil(y + d - h.y + marge)); j++) occ[j * gw + i] = 1;
      }
      liste.forEach(function (e) { bloquer(e.x, e.y, e.largeur, e.profondeur, 0.2); });
      bloquer(h.x, h.y, h.w, 1, 0); bloquer(h.x, h.y + h.h - 1, h.w, 1, 0); bloquer(h.x, h.y, 1, h.h, 0); bloquer(h.x + h.w - 1, h.y, 1, h.h, 0);
      if (code === 'A') { var T = TRIBUNE; bloquer(T.x, T.y, T.w, T.h, 0.3); if (!INFO) [TRAVAIL.scene, TRAVAIL.regie, TRAVAIL.assis].forEach(function (z) { bloquer(z.x, z.y, z.w, z.h, 0.6); }); }
      if (INFO) CADP.obstacles.forEach(function (z) { bloquer(z.x, z.y, z.w, z.h, 0); });
      var libres = []; for (var k = 0; k < occ.length; k++) if (!occ[k]) libres.push(k);
      return { h: h, gw: gw, gh: gh, occ: occ, libres: libres };
    }
    function chemin(G, de, vers) {
      var prev = new Int32Array(G.gw * G.gh).fill(-1), file = [de], vu = new Uint8Array(G.gw * G.gh); vu[de] = 1;
      while (file.length) {
        var c = file.shift(); if (c === vers) break;
        var cx = c % G.gw, cy = (c / G.gw) | 0;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (v) {
          var nx = cx + v[0], ny = cy + v[1]; if (nx < 0 || ny < 0 || nx >= G.gw || ny >= G.gh) return;
          var n = ny * G.gw + nx; if (vu[n] || G.occ[n]) return; vu[n] = 1; prev[n] = c; file.push(n);
        });
      }
      if (!vu[vers]) return null;
      var ch = []; for (var p = vers; p !== -1 && p !== de; p = prev[p]) ch.unshift(p);
      return ch;
    }
    function cellule(G, k) { return P(G.h.x + (k % G.gw) + 0.5, G.h.y + ((k / G.gw) | 0) + 0.5); }

    // ---------- Montage ----------
    await chargement;
    if (E.fini) { renderer.dispose(); return; }
    var parHall = { A: [], B: [] };
    D.L.forEach(function (e) { if (!e.hors_plan && parHall[e.hall] && isFinite(e.x) && isFinite(e.y)) parHall[e.hall].push(e); });
    construireHall('A', parHall.A); construireHall('B', parHall.B);
    tribune();
    var INFO = null;
    if (CADP) { try { INFO = planCad(); } catch (e) { INFO = null; if (window.Sentry && Sentry.captureException) Sentry.captureException(e); } }
    if (!INFO) scenePlateau();
    abords();
    toilettes();
    solsBienEtre();
    parHall.A.concat(parHall.B).forEach(standGroupe);
    E.audi = INFO && CADP.audi ? auditoriumCad(INFO) : auditorium();
    poserEtiquette('Jardin des Saveurs', '#FFB65C', P(13, 70), 5.2, { max: 120 });
    poserEtiquette('Boutique', '#F6A9C6', P(90, 30), 5.2, { max: 120 });

    // Vendeurs derrière les comptoirs
    var nv = 0;
    groupes.forEach(function (g) {
      var v = g.userData.vendeur, vp = g.userData.vendeurP; if ((!v && !vp) || nv > 22) return;
      var p, rot;
      if (vp) { p = vp; rot = g.userData.vendeurR || 0; }
      else { p = new THREE.Vector3(v.x, 0, v.z); g.userData.inner.updateMatrixWorld(true); g.userData.inner.localToWorld(p); rot = g.rotation.y + g.userData.inner.rotation.y; }
      var pp = perso(nv++, g.userData.e.type === 'bar' ? 'interact-right' : 'idle', new THREE.Vector3(p.x, 0.2, p.z), rot);
      if (pp) pp.userData.stand = g;
    });
    // Public devant la scène, en tribune, et promeneurs
    var S = (INFO && CADP.scene) || TRAVAIL.scene;
    for (var i = 0; i < 18; i++) {
      var px = S.x - 4 + rnd() * (S.w + 8), py = S.y + S.h + (INFO ? 3.2 : 2) + rnd() * 9;
      perso(i + 3, rnd() < 0.35 ? 'emote-yes' : 'idle', P(px, py).setY(0.2), Math.PI + (rnd() - 0.5) * 0.6);
    }
    for (i = 0; i < 10; i++) {
      var rg = Math.floor(rnd() * 7), sx = TRIBUNE.x + 1 + rnd() * (TRIBUNE.w - 2), rdd = TRIBUNE.h / TRIBUNE.rangs;
      var tp = P(sx, TRIBUNE.y + rdd * rg + rdd * 0.55); tp.y = 0.2 + 0.42 * (rg + 1) + 0.05;
      var sp = perso(i + 1, 'sit', tp, Math.PI);
      if (sp) sp.position.z -= 0.1;
    }
    // Vie des espaces enfants et bien-être, d'après le mobilier du plan : enfants aux ateliers, histoire sur le tapis,
    // parents sur les bancs ; séance dans la bulle, repos dans le cocon, praticiens dans les cabines
    if (CADP) (function () {
      var MOB = CADP.objets.filter(function (o) { return o.layer === 'mobilier'; });
      function lab(o) { return String(o.label || ''); }
      function ctr(o) { var c = centreO(o); return P(c[0], c[1]); }
      function proche(p, re) { var best = null, dm = 1e9; MOB.forEach(function (o) { if (!re.test(lab(o))) return; var c = ctr(o), dd = c.distanceTo(p); if (dd < dm) { dm = dd; best = c; } }); return best; }
      function vers2(p, q) { return q ? Math.atan2(q.x - p.x, q.z - p.z) : 0; }
      function enfant(i, anim, pos, r) { var o = perso(i, anim, pos, r); if (o) o.scale.multiplyScalar(0.58); return o; }
      var ne = 0;
      MOB.forEach(function (o, k) {
        var t = lab(o), c;
        if (/^chaise enfant/i.test(t) && k % 3 !== 1) { c = ctr(o); enfant(11 + ne++, 'sit', c.clone().setY(0.2 + 0.3), vers2(c, proche(c, /^table enfants/i))); }
        else if (/^coussin enfant/i.test(t) && k % 2) { c = ctr(o); enfant(11 + ne++, 'sit', c.clone().setY(0.2 + 0.16), vers2(c, proche(c, /^tapis coin lecture/i))); }
        else if (/^banc parents/i.test(t)) { c = ctr(o); perso(20 + ne++, 'sit', c.clone().setY(0.2 + 0.45), vers2(c, proche(c, /^tapis coin lecture/i))); }
        else if (/^tapis coin lecture/i.test(t)) { c = ctr(o); perso(6, 'emote-yes', c.clone().setY(0.2), Math.PI); }
        else if (/^tapis mousse/i.test(t)) { c = ctr(o); enfant(11 + ne++, 'idle', c.clone().setY(0.23), 0.6); }
        else if (/^coussin de l.animateur/i.test(t)) { c = ctr(o); perso(7, 'sit', c.clone().setY(0.2 + 0.15), vers2(c, proche(c, /^chevalet programme de la bulle/i)) + Math.PI); }
        else if (/^coussin de sol/i.test(t) && k % 2 === 0) { c = ctr(o); perso(30 + ne++, 'sit', c.clone().setY(0.2 + 0.15), vers2(c, proche(c, /^coussin de l.animateur/i))); }
        else if (/^pouf poire/i.test(t) && k % 2 === 0) { c = ctr(o); perso(40 + ne++, 'sit', c.clone().setY(0.2 + 0.42), vers2(c, proche(c, /^table basse/i))); }
        else if (/^tabouret praticien/i.test(t)) { c = ctr(o); perso(50 + ne++, 'idle', c.clone().setY(0.2), vers2(c, proche(c, /^table de massage|^chaise de massage|^fauteuil de r[ée]flexo/i))); }
        else if (/^chaise de massage|^fauteuil de r[ée]flexo/i.test(t)) { c = ctr(o); perso(60 + ne++, 'sit', c.clone().setY(0.2 + 0.48), vers2(c, proche(c, /^tabouret praticien/i)) + Math.PI); }
      });
    })();
    var grilles = { A: grille('A', parHall.A), B: grille('B', parHall.B) };
    for (i = 0; i < 16; i++) {
      var G = grilles[i % 3 ? 'A' : 'B']; if (!G.libres.length) break;
      var dep = G.libres[Math.floor(rnd() * G.libres.length)];
      var mo = perso(i + 5, 'walk', cellule(G, dep).setY(0.2), 0); if (!mo) break;
      mo.userData.marche = { G: G, ici: dep, ch: [], v: 1.05 + rnd() * 0.35 };
      marcheurs.push(mo);
    }

    // Artistes dans leurs loges : la loge notée dans la logistique, sinon une loge libre proposée
    var loges = groupes.filter(function (g) { return g.userData.e.type === 'loge'; }).sort(function (a, b) { return String(a.userData.e.num).localeCompare(String(b.userData.e.num), 'fr', { numeric: true }); });
    var prises = {}, artistesPlaces = 0;
    function poserArtiste(a, g, propose) {
      prises[g.uuid] = 1; artistesPlaces++;
      g.userData.artiste = a; g.userData.propose = propose;
      var e = g.userData.e, p = new THREE.Vector3(0, 0, 0.2); g.userData.inner.updateMatrixWorld(true); g.userData.inner.localToWorld(p);
      var o = perso(artistesPlaces + 1, artistesPlaces % 2 ? 'idle' : 'emote-yes', new THREE.Vector3(p.x, 0.2, p.z), g.rotation.y + g.userData.inner.rotation.y);
      if (o) porteurs.public.push(o);
      poserEtiquette(a.nom, propose ? '#E3E8EF' : '#B9A7F5', new THREE.Vector3(g.position.x, 0, g.position.z), 3.6, { max: 80, taille: 1.15 });
    }
    (D.artistes || []).forEach(function (a) {
      var n = a.log && a.log.loge_num; if (!n) return;
      var g = loges.filter(function (l) { return l.userData.e.num === n; })[0]; if (!g) return;
      a._place = 1;
      if (prises[g.uuid]) { (g.userData.partage = g.userData.partage || []).push(a.nom); return; }
      poserArtiste(a, g, false);
    });
    (D.artistes || []).filter(function (a) { return !a._place && (a.statut === 'confirme' || a.statut === 'contrat_signe'); }).forEach(function (a) {
      var g = loges.filter(function (l) { return !prises[l.uuid]; })[0]; if (g) poserArtiste(a, g, true);
    });
    // Bénévoles à leur poste : disque lime au sol, losange au-dessus de la tête
    var losanges = [];
    function lieu(esp) {
      var G;
      if (esp === 'hall_a' || esp === 'hall_b') { G = grilles[esp === 'hall_a' ? 'A' : 'B']; if (G.libres.length) return cellule(G, G.libres[Math.floor(rnd() * G.libres.length)]); }
      if (esp === 'accueil') return INFO ? P(55.8 + rnd() * 1.4, 35.5 + rnd() * 5) : P(55.5 + rnd() * 6.5, 89 + rnd() * 5);
      if (esp === 'auditorium') { var AU = INFO && CADP.audi ? CADP.audi : AUDI; return INFO && CADP.audi ? P(AU.x + 1.2 + rnd() * 2.5, AU.y + 1.5 + rnd() * (AU.h - 3)) : P(AU.x + 2 + rnd() * (AU.w - 4), AU.y + AU.h - 1.6); }
      if (esp === 'scene') return P(rnd() < 0.5 ? S.x - 2.4 : S.x + S.w + 2.4, S.y + 1 + rnd() * Math.max(1, S.h - 2));
      if (esp === 'backstage') return P(21 + rnd() * 12, 44.8 + rnd() * 1.2);
      return P(14 + rnd() * 90, 106 + rnd() * 4);
    }
    var matLime = new THREE.MeshBasicMaterial({ color: '#DAEF52', toneMapped: false }), geoDisque = new THREE.CircleGeometry(0.6, 24), geoLos = new THREE.OctahedronGeometry(0.2);
    // Où se tient une mission : le champ « lieu » du poste, sinon son intitulé, cherchés dans le plan ; sinon l'espace du poste
    function hache(t) { var h = 2166136261; t = String(t || ''); for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
    function ancre(re) {
      if (!CADP) return null;
      var z = CADP.zones.filter(function (o) { return re.test(String(o.label || '')); })[0]; if (z) return centreO(z);
      var o2 = CADP.objets.filter(function (o) { return re.test(String(o.label || '')); })[0]; if (o2) return centreO(o2);
      var tx = CADP.textes.filter(function (o) { return re.test(o.t); })[0]; if (tx) return [tx.x, tx.y];
      return null;
    }
    function standC(num) { var e = (D.L || []).filter(function (x) { return x.num === num; })[0]; return e ? [e.x + e.largeur / 2, e.y + e.profondeur / 2] : null; }
    function typeC(f) { return centreListe((D.L || []).filter(f).map(function (e) { return [e.x + e.largeur / 2, e.y + e.profondeur / 2]; })); }
    var LIEUX = [
      [/bar hall a/i, function () { return standC('A-BAR'); }], [/bar hall b/i, function () { return standC('B-BAR'); }],
      [/contr[ôo]le des billets|orientation des files/i, function () { return CADP && CADP.entree; }],
      [/boutique officielle/i, function () { return ancre(/^boutique flore/i); }],
      [/accr[ée]ditation|point info|r[ée]gie g[ée]n[ée]rale|volants|banque d.accueil|signal[ée]tique/i, function () { return ancre(/^accueil flore/i); }],
      [/safe zone/i, function () { return ancre(/safe|poste de secours/i); }],
      [/catering/i, function () { return ancre(/catering|green room/i); }],
      [/loges/i, function () { return typeC(function (e) { return e.type === 'loge'; }); }],
      [/gradin/i, function () { return ancre(/gradin|tribune/i); }],
      [/plateau|changements/i, function () { return S ? [S.x + S.w + 1.6, S.y + S.h / 2] : null; }],
      [/jardin des saveurs/i, function () { return typeC(function (e) { return e.type === 'exposant' && e.hall === 'A'; }); }],
      [/sch[äa]r/i, function () { return typeC(function (e) { return e.type === 'activation'; }); }],
      [/partenaires/i, function () { return typeC(function (e) { return e.type === 'partenaire'; }); }],
      [/cocon|bien-[êe]tre/i, function () { return ancre(/espace bien-[êe]tre/i); }],
      [/salon/i, function () { return ancre(/salon|guinguette/i) || standC('B-BAR'); }],
      [/causeries/i, function () { var A = CADP && CADP.audi; return A ? [A.x + A.w / 2, A.y + A.h / 2] : null; }],
      [/r[ée]f[ée]rents exposants|installation des exposants/i, function () { return typeC(function (e) { return e.type === 'exposant' && e.hall === 'B'; }); }],
      [/parking/i, function () { return CADP && CADP.entree ? [CADP.entree[0] + 14, 12] : null; }],
      [/balisage|ext[ée]rieur/i, function () { var a = CADP && CADP.objets.filter(function (o) { return /^arche entr/i.test(String(o.label || '')); })[0]; if (a) { var c = centreO(a); return [c[0] - 3, c[1]]; } return CADP && CADP.entree ? [CADP.entree[0], 22] : null; }]
    ];
    var ESP_C = { hall_a: [27.3, 75], hall_b: [90.3, 45], accueil: [56.5, 38], auditorium: null, scene: null, backstage: [27, 45], parvis: [56.5, 22], parking: [70, 12] };
    var lieuxCache = {};
    function lieuMission(m) {
      var cle = (m.lieu || '') + '|' + m.poste + '|' + m.espace;
      if (lieuxCache[cle] !== undefined) return lieuxCache[cle];
      var c = null;
      if (m.lieu) c = standC(String(m.lieu).toUpperCase()) || ancre(new RegExp(String(m.lieu).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
      for (var i = 0; !c && i < LIEUX.length; i++) if (LIEUX[i][0].test(m.poste || '')) c = LIEUX[i][1]();
      if (!c) { if (m.espace === 'auditorium') { var A = INFO && CADP.audi ? CADP.audi : AUDI; c = [A.x + A.w / 2, A.y + A.h / 2]; } else if (m.espace === 'scene') c = [S.x - 2.4, S.y + S.h / 2]; else c = ESP_C[m.espace] || [56.5, 30]; }
      lieuxCache[cle] = c; return c;
    }
    function minutes(h) { var m = String(h || '').match(/(\d{1,2})[:h](\d{2})?/); return m ? Number(m[1]) * 60 + Number(m[2] || 0) : null; }
    var parPersonne = {};
    (D.benevoles || []).forEach(function (b) { var k = b.id || b.prenom; (parPersonne[k] = parPersonne[k] || []).push(b); });
    var benevolesP = [];
    Object.keys(parPersonne).slice(0, 80).forEach(function (k, i) {
      var ms = parPersonne[k].sort(function (a, b) { return (a.jour || '').localeCompare(b.jour || '') || (minutes(a.debut) || 0) - (minutes(b.debut) || 0); }), b0 = ms[0];
      var info = { prenom: b0.prenom, nom: b0.nom, valide: b0.valide, equipe: b0.equipe, arrive: ms.some(function (x) { return x.arrive; }), missions: ms };
      var h = porteur({ type: 'benevole', b: info }, new THREE.Vector3(0, 0.2, 0), 1, 2, 1, '');
      var dq = new THREE.Mesh(geoDisque, matLime); dq.rotation.x = -Math.PI / 2; dq.position.y = 0.03; dq.userData.sansContour = true; h.add(dq);
      var ls = new THREE.Mesh(geoLos, matLime); ls.position.y = 2.25; ls.userData.sansContour = true; h.add(ls); losanges.push(ls);
      // Le même personnage suit la même personne, quelle que soit sa mission
      var o = perso(Math.floor(hache(k) * 1000), 'idle', new THREE.Vector3(0, 0, 0), 0); if (o) { scene.remove(o); h.add(o); h.userData.perso = o; }
      h.userData.cle = k; h.userData.info = info; h.visible = false;
      porteurs.benevoles.push(h); benevolesP.push(h);
    });
    // L'horloge : un jour et une heure ; chacun rejoint le lieu de la mission qu'il tient à ce moment
    var jourDefaut = 'samedi', heureDefaut = 14 * 60;
    (function () { var d = new Date(), j = d.getFullYear() === 2027 && d.getMonth() === 3 ? { 16: 'vendredi', 17: 'samedi', 18: 'dimanche' }[d.getDate()] : null; if (j) { jourDefaut = j; heureDefaut = d.getHours() * 60 + d.getMinutes(); } })();
    E.horloge = { jour: jourDefaut, min: heureDefaut };
    function placerBenevoles(saut) {
      var jr = E.horloge.jour, mn = E.horloge.min, n = 0;
      benevolesP.forEach(function (h) {
        var info = h.userData.info, m = info.missions.filter(function (x) { var d0 = minutes(x.debut), f0 = minutes(x.fin); if (f0 != null && d0 != null && f0 <= d0) f0 += 24 * 60; return (x.jour || 'samedi') === jr && d0 != null && mn >= d0 && (f0 == null || mn < f0); })[0];
        info.actuelle = m || null;
        if (!m) { h.userData.cibleP = null; h.visible = false; return; }
        n++;
        var c = lieuMission(m), r = 0.7 + hache(h.userData.cle + 'r') * 1.6, a = hache(h.userData.cle + 'a') * Math.PI * 2;
        var cible = P(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r); cible.y = 0.2;
        Object.assign(info, { poste: m.poste, espace: m.espace, debut: m.debut, fin: m.fin, mission: m.mission, ou: m.lieu || '' });
        h.userData.bulle = '<b>' + esc(info.prenom) + '</b> <span style="--c:#DAEF52">' + esc(info.equipe || 'Bénévole') + '</span><small>' + esc(m.poste || '') + ', ' + esc(m.debut) + ' à ' + esc(m.fin) + '</small>';
        if (saut || !h.visible) { h.position.copy(cible); h.userData.cibleP = null; } else h.userData.cibleP = cible;
        h.visible = E.calques ? E.calques.benevoles !== false : true;
      });
      E.enMission = n;
      if (E.surHorloge) E.surHorloge(n, benevolesP.length);
    }
    E.regler = function (jour, min) { E.horloge = { jour: jour || E.horloge.jour, min: min == null ? E.horloge.min : min }; placerBenevoles(false); };
    placerBenevoles(true);
    // Calque Public : tout le monde (promeneurs, public de la scène et de l'auditorium, intervenants, vendeurs, artistes), sauf les bénévoles qui ont leur calque
    tousPersos.forEach(function (o) { if (o.parent === scene && porteurs.public.indexOf(o) < 0) porteurs.public.push(o); });

    // ---------- Lieux du plan (lus dans le plan CAD) ----------
    var LIEUX = [];
    (function () {
      function moy(objs) { if (!objs.length) return null; var v = new THREE.Vector3(); objs.forEach(function (o) { v.add(o.position); }); return v.multiplyScalar(1 / objs.length); }
      function zone(re) { var z = CADP && (CADP.zones || []).filter(function (o) { return re.test(String(o.label || '')); })[0]; if (!z) return null; var c = centreO(z); return P(c[0], c[1]); }
      var sc = CADP && CADP.scene, gB = groupes.filter(function (g) { return g.userData.e.hall === 'B' && g.userData.e.type === 'exposant'; });
      var gJ = groupes.filter(function (g) { return g.userData.e.hall === 'A' && g.userData.e.type === 'exposant'; });
      var gBar = groupes.filter(function (g) { return /bar/i.test(String(g.userData.e.type || '')); });
      [
        ['scene', 'Scène', sc ? P(sc.x + sc.w / 2, sc.y + sc.h / 2 + 3) : null, 38],
        ['regie', 'Fosse et régie FOH', CADP && CADP.regie ? P(CADP.regie[0], CADP.regie[1]) : null, 36],
        ['loges', 'Loges et backstage', moy(loges), 26],
        ['jardin', 'Jardin des Saveurs', gJ.length ? P(13, 70) : null, 34],
        ['bars', 'Bar du Hall A', moy(gBar.filter(function (g) { return g.userData.e.hall === 'A'; })), 24],
        ['barB', 'Bar du Hall B', moy(gBar.filter(function (g) { return g.userData.e.hall === 'B'; })), 22],
        ['entree', 'Entrée et accueil', zone(/^entr[ée]e public/i) || zone(/^accueil/i), 34],
        ['vestiaire', 'Vestiaire', zone(/^vestiaire/i), 24],
        ['boutique', 'Boutique (Hall B)', moy(gB), 60],
        ['schar', 'Activation Schär', zone(/partenaire xxl/i), 30],
        ['bienetre', 'Espace bien-être', zone(/^espace bien/i), 30],
        ['enfants', 'Espace enfants', zone(/^espace enfants/i), 28],
        ['audi', 'Auditorium, causeries', E.audi ? E.audi.position.clone() : null, 34],
        ['toilettes', 'Toilettes (entre les halls)', zone(/^toilettes public · bloc ouest/i), 24],
        ['accueil', 'Accueil et vestiaire', zone(/^accueil flore/i), 20],
        ['secours', 'Poste de secours, PC sécurité', zone(/poste de secours/i), 26]
      ].forEach(function (l) { if (l[2]) LIEUX.push({ cle: l[0], nom: l[1], pos: l[2], r: l[3] }); });
    })();
    E.lieux = LIEUX;
    (function () { var sl = sceneEl.querySelector('[data-hlieu]'); if (!sl) return; sl.innerHTML = '<option value="">Aller à…</option>' + LIEUX.map(function (l) { return '<option value="' + l.cle + '">' + esc(l.nom) + '</option>'; }).join(''); sl.parentNode.hidden = !LIEUX.length; })();
    E.allerLieu = function (cle) {
      var l = LIEUX.filter(function (x) { return x.cle === cle; })[0]; if (!l) return;
      var off = camera.position.clone().sub(controls.target), s0 = new THREE.Spherical().setFromVector3(off);
      voler(new THREE.Vector3(l.pos.x, 0, l.pos.z), l.r, E.plan ? 0.03 : 0.86, s0.theta, 1000);
    };

    // ---------- Caméra ----------
    var VUES = {
      A: { cible: P(27.33, 69), r: 122, phi: 0.88, theta: 0.6 },
      B: { cible: P(90.34, 40), r: 122, phi: 0.88, theta: 0.6 },
      tout: { cible: P(58.84, 56), r: 235, phi: 0.82, theta: 0.6 }
    };
    var anim = null;
    function placer(cible, sph) { var v = new THREE.Vector3().setFromSpherical(sph); camera.position.copy(cible).add(v); camera.lookAt(cible); controls.target.copy(cible); }
    function voler(cible, r, phi, theta, dur) {
      var off = camera.position.clone().sub(controls.target), s0 = new THREE.Spherical().setFromVector3(off);
      var dt = theta - s0.theta; while (dt > Math.PI) dt -= 2 * Math.PI; while (dt < -Math.PI) dt += 2 * Math.PI;
      anim = { t0: performance.now(), dur: reduit() ? 1 : (dur || 1100), c0: controls.target.clone(), c1: cible.clone(), s0: s0, r1: r, p1: phi, th1: s0.theta + dt };
      controls.enabled = false;
    }
    // Écran étroit (téléphone) : on recule la caméra pour que le hall tienne en largeur
    function recul() { var asp = camera.aspect || 1.6; return Math.min(2.2, Math.max(1, 1.35 / asp)); }
    E.voler = function (cle, dur) { var v = VUES[cle]; if (v) { E.vue = cle; voler(v.cible, v.r * recul(), E.plan ? 0.03 : v.phi, v.theta, dur); } };
    // Boutons du pavé : zoom, rotation par quart de tour, recentrage
    E.nav = function (a) {
      var off = camera.position.clone().sub(controls.target), s0 = new THREE.Spherical().setFromVector3(off);
      if (a === 'centre') { E.voler(E.vue || 'A', 900); return; }
      if (a === 'plus' || a === 'moins') { var r = Math.min(controls.maxDistance, Math.max(controls.minDistance, s0.radius * (a === 'plus' ? 0.55 : 1.8))); voler(controls.target.clone(), r, s0.phi, s0.theta, 450); return; }
      if (a === 'gauche' || a === 'droite') voler(controls.target.clone(), s0.radius, s0.phi, s0.theta + (a === 'gauche' ? 1 : -1) * Math.PI / 4, 550);
    };
    // Double-clic : on s'approche du point visé, au sol
    var rcSol = new THREE.Raycaster(), planSol = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.2), ndcSol = new THREE.Vector2();
    function surDbl(ev) {
      var r = renderer.domElement.getBoundingClientRect(); ndcSol.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      rcSol.setFromCamera(ndcSol, camera); var p = new THREE.Vector3(); if (!rcSol.ray.intersectPlane(planSol, p)) return;
      var off = camera.position.clone().sub(controls.target), s0 = new THREE.Spherical().setFromVector3(off);
      voler(p, Math.max(9, s0.radius * 0.45), E.plan ? 0.03 : Math.min(s0.phi, 0.95), s0.theta, 650);
    }
    renderer.domElement.addEventListener('dblclick', surDbl);
    E.off.push(function () { renderer.domElement.removeEventListener('dblclick', surDbl); });
    // Clavier : flèches, ZQSD ou WASD pour se déplacer, Maj + flèches pour tourner et incliner, + / − pour zoomer, 0 pour recentrer
    var navT = {};
    function cleNav(ev) {
      var t = ev.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || (t && t.isContentEditable) || ev.metaKey || ev.ctrlKey || ev.altKey) return null;
      var rc = renderer.domElement.getBoundingClientRect(); if (!rc.width || rc.bottom < innerHeight * 0.35 || rc.top > innerHeight * 0.65) return null;
      var k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
      if (ev.shiftKey && /^Arrow/.test(k)) return { ArrowLeft: 'tg', ArrowRight: 'td', ArrowUp: 'hh', ArrowDown: 'hb' }[k];
      return { ArrowUp: 'av', z: 'av', w: 'av', ArrowDown: 'ar', s: 'ar', ArrowLeft: 'ga', q: 'ga', a: 'ga', ArrowRight: 'dr', d: 'dr', '+': 'zp', '=': 'zp', '-': 'zm', '_': 'zm', '0': 'c0' }[k] || null;
    }
    function navBas(ev) { var c = cleNav(ev); if (!c) return; ev.preventDefault(); if (c === 'c0') { E.nav('centre'); return; } navT[c] = true; }
    function navHaut(ev) { var k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key; Object.keys(navT).forEach(function (n) { if (n !== 'c0') navT[n] = false; }); }
    document.addEventListener('keydown', navBas); document.addEventListener('keyup', navHaut); window.addEventListener('blur', navHaut);
    E.off.push(function () { document.removeEventListener('keydown', navBas); document.removeEventListener('keyup', navHaut); window.removeEventListener('blur', navHaut); });
    var BORNE = { x0: -CX - 10, x1: 125 - CX, z0: -CZ - 10, z1: 115 - CZ };
    function navClavier(dt) {
      if (anim || !(navT.av || navT.ar || navT.ga || navT.dr || navT.tg || navT.td || navT.hh || navT.hb || navT.zp || navT.zm)) return;
      var off = camera.position.clone().sub(controls.target), sph = new THREE.Spherical().setFromVector3(off);
      var fw = new THREE.Vector3(-off.x, 0, -off.z); if (fw.lengthSq() < 1e-6) fw.set(0, 0, -1); fw.normalize();
      var rt = new THREE.Vector3(-fw.z, 0, fw.x), mv = new THREE.Vector3();
      if (navT.av) mv.add(fw); if (navT.ar) mv.sub(fw); if (navT.dr) mv.add(rt); if (navT.ga) mv.sub(rt);
      if (mv.lengthSq()) { mv.normalize().multiplyScalar(Math.max(6, sph.radius) * 0.85 * dt); controls.target.add(mv); }
      if (navT.tg) sph.theta += 1.3 * dt; if (navT.td) sph.theta -= 1.3 * dt;
      if (navT.hh) sph.phi = Math.max(controls.minPolarAngle, sph.phi - 0.8 * dt); if (navT.hb) sph.phi = Math.min(controls.maxPolarAngle, sph.phi + 0.8 * dt);
      if (navT.zp) sph.radius = Math.max(controls.minDistance, sph.radius * (1 - 1.5 * dt)); if (navT.zm) sph.radius = Math.min(controls.maxDistance, sph.radius * (1 + 1.5 * dt));
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));
    }
    // On ne se perd pas : le point visé reste sur les halls
    function borner() {
      var t = controls.target, cx = Math.min(BORNE.x1, Math.max(BORNE.x0, t.x)), cz = Math.min(BORNE.z1, Math.max(BORNE.z0, t.z)), cy = Math.min(8, Math.max(0, t.y));
      if (cx !== t.x || cz !== t.z || cy !== t.y) { var d = new THREE.Vector3(cx - t.x, cy - t.y, cz - t.z); t.add(d); camera.position.add(d); }
    }
    placer(VUES.tout.cible, new THREE.Spherical(VUES.tout.r * 1.15, VUES.tout.phi, VUES.tout.theta));
    E.voler('A', 1800);

    // ---------- Ambiance ----------
    E.soir = function (on) {
      E.nuit = !!on;
      hemi.intensity = on ? 0.6 : 1.25; hemi.color.set(on ? '#8FA6E8' : '#FFF7EA');
      soleil.intensity = on ? 0.35 : 1.7;
      halos.forEach(function (h) { h.material.opacity = on ? h.userData.op : 0; h.visible = on; });
      faisceaux.forEach(function (f) { f.visible = on; });
      ampoules.forEach(function (a) { a.material.color.set(on ? '#FFE08A' : '#FFF3CF'); });
      sol.material.color.set(on ? '#3A3F52' : '#EEE5D2'); herbe.material.color.set(on ? '#33483F' : '#CFE7B4'); parvis.material.color.set(on ? '#454B5E' : '#F3ECDD');
      siteNuit.forEach(function (sn) { sn[0].color.set(on ? sn[2] : sn[1]); });
    };

    // ---------- Sélection, survol, filtres ----------
    var survol = null, choix = null;
    function cadre(w, d, couleur, ep) {
      var s = new THREE.Shape(); s.moveTo(-w / 2 - ep, -d / 2 - ep); s.lineTo(w / 2 + ep, -d / 2 - ep); s.lineTo(w / 2 + ep, d / 2 + ep); s.lineTo(-w / 2 - ep, d / 2 + ep); s.lineTo(-w / 2 - ep, -d / 2 - ep);
      var t = new THREE.Path(); t.moveTo(-w / 2, -d / 2); t.lineTo(-w / 2, d / 2); t.lineTo(w / 2, d / 2); t.lineTo(w / 2, -d / 2); t.lineTo(-w / 2, -d / 2); s.holes.push(t);
      var m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: couleur, toneMapped: false, depthTest: false, transparent: true }));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.06; m.renderOrder = 5; m.userData.sansContour = true; m.raycast = function () {};
      return m;
    }
    var cadreSurvol = null, cadreChoix = null;
    function marquer(g, quoi) {
      var old = quoi === 'choix' ? cadreChoix : cadreSurvol;
      if (old) { old.parent.remove(old); old.geometry.dispose(); old.material.dispose(); }
      if (!g) { if (quoi === 'choix') cadreChoix = null; else cadreSurvol = null; return; }
      var e = g.userData.e, tl = e ? { w: e.largeur, d: e.profondeur } : (g.userData.taille || { w: 1, d: 1 }), c = cadre(tl.w, tl.d, quoi === 'choix' ? '#DAEF52' : '#FFFFFF', quoi === 'choix' ? 0.32 : 0.18);
      g.add(c); if (quoi === 'choix') cadreChoix = c; else cadreSurvol = c;
    }
    var ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
    function viser(ev) {
      var r = renderer.domElement.getBoundingClientRect();
      ptr.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
      ray.setFromCamera(ptr, camera);
      var hits = ray.intersectObjects(cibles.filter(function (m) { return m.userData.stand.visible; }), false);
      return hits.length ? hits[0].object.userData.stand : null;
    }
    var bulle = sceneEl.querySelector('.ob-hall-bulle');
    function montrerBulle(g, ev) {
      if (!g) { bulle.hidden = true; return; }
      var e = g.userData.e;
      if (g.userData.artiste) bulle.innerHTML = '<b>' + esc(g.userData.artiste.nom) + '</b> <span style="--c:#B9A7F5">' + esc(ST_ART[g.userData.artiste.statut] || '') + '</span><small>' + esc(e.num) + (g.userData.propose ? ', loge proposée' : '') + '</small>';
      else if (!e) bulle.innerHTML = g.userData.bulle || '';
      else { var s = STATUTS[e.statut]; bulle.innerHTML = '<b>' + esc(e.num || '') + '</b> <span style="--c:' + s.c + '">' + s.t + '</span>' + (e.nom ? '<small>' + esc(e.nom) + '</small>' : ''); }
      var r = sceneEl.getBoundingClientRect();
      bulle.style.left = (ev.clientX - r.left + 14) + 'px'; bulle.style.top = (ev.clientY - r.top + 14) + 'px'; bulle.hidden = false;
    }
    var down = null, attente = false, dernier = null;
    function surMove(ev) {
      dernier = ev; if (attente) return; attente = true;
      requestAnimationFrame(function () {
        attente = false; if (!dernier || E.fini) return;
        var g = viser(dernier);
        if (g !== survol) { survol = g; marquer(g && g !== choix ? g : null, 'survol'); renderer.domElement.style.cursor = g ? 'pointer' : ''; }
        montrerBulle(g, dernier);
      });
    }
    function surDown(ev) { down = { x: ev.clientX, y: ev.clientY }; }
    function surUp(ev) {
      if (!down || Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 6 || ev.button !== 0) { down = null; return; }
      down = null; bulle.hidden = true; E.choisirG(viser(ev), true);
    }
    function surSortie() { survol = null; marquer(null, 'survol'); bulle.hidden = true; }
    renderer.domElement.addEventListener('pointermove', surMove);
    renderer.domElement.addEventListener('pointerdown', surDown);
    renderer.domElement.addEventListener('pointerup', surUp);
    renderer.domElement.addEventListener('pointerleave', surSortie);
    E.off.push(function () {
      renderer.domElement.removeEventListener('pointermove', surMove); renderer.domElement.removeEventListener('pointerdown', surDown);
      renderer.domElement.removeEventListener('pointerup', surUp); renderer.domElement.removeEventListener('pointerleave', surSortie);
    });
    E.choisir = function (id, voleCam) { E.choisirG(id ? parE[id] : null, voleCam); };
    E.choisirG = function (g, voleCam) {
      choix = g || null; marquer(g, 'choix'); if (g && survol === g) marquer(null, 'survol');
      E.surChoix(g || null);
      if (g && voleCam) {
        var c = g.position.clone(), off = camera.position.clone().sub(controls.target), s0 = new THREE.Spherical().setFromVector3(off);
        voler(c, Math.min(s0.radius, 46), E.plan ? 0.03 : Math.min(s0.phi, 1.0), s0.theta, 900);
      }
    };
    E.filtrer = function (statut, texte) {
      var q = (texte || '').trim().toLowerCase();
      groupes.forEach(function (g) {
        var e = g.userData.e, okS = statut === 'tout' || e.statut === statut || !VENDABLES[e.type];
        var okT = !q || String(e.num || '').toLowerCase().indexOf(q) >= 0 || String(e.nom || '').toLowerCase().indexOf(q) >= 0;
        g.visible = okS && okT;
      });
      if (q) { var un = groupes.filter(function (g) { return g.visible && VENDABLES[g.userData.e.type]; }); if (un.length === 1) E.choisir(un[0].userData.e.id, true); }
    };

    E.aller = function (cle) {
      if (cle === 'audi' && E.audi) { E.choisirG(E.audi, true); return; }
      if (cle === 'loges') { var lg = loges.filter(function (l) { return l.userData.artiste; })[0] || loges[0]; if (lg) E.choisirG(lg, true); return; }
      if (cle === 'benevoles') { var b0 = porteurs.benevoles[0]; if (b0) E.choisirG(b0, true); }
    };
    E.calques = { benevoles: true, public: true, circulation: false, technique: false };
    E.calque = function (nom, on) {
      E.calques[nom] = on;
      if (nom === 'benevoles') { placerBenevoles(true); benevolesP.forEach(function (h) { if (!on) h.visible = false; }); return; }
      (porteurs[nom] || []).forEach(function (o) { o.visible = on; });
      if (nom === 'circulation' && E.surCirculation) E.surCirculation(on);
    };
    // ---------- Boucle ----------
    var horloge = new THREE.Clock(), dirCam = new THREE.Vector3();
    function boucle() {
      if (E.fini) return;
      E.raf = requestAnimationFrame(boucle);
      var dt = Math.min(horloge.getDelta(), 0.05), t = horloge.elapsedTime;
      if (anim) {
        var k = Math.min(1, (performance.now() - anim.t0) / anim.dur), q = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        var cible = anim.c0.clone().lerp(anim.c1, q);
        placer(cible, new THREE.Spherical(anim.s0.radius + (anim.r1 - anim.s0.radius) * q, anim.s0.phi + (anim.p1 - anim.s0.phi) * q, anim.s0.theta + (anim.th1 - anim.s0.theta) * q));
        if (k >= 1) { anim = null; controls.enabled = true; }
      }
      navClavier(dt);
      controls.update(); borner();
      // De près, les guirlandes du plafond masquent les détails : on les retire
      var prs = camera.position.distanceTo(controls.target) > 42; if (guirl.length && guirl[0].visible !== prs) guirl.forEach(function (g) { g.visible = prs; });
      // Murs face à la caméra : presque transparents
      camera.getWorldDirection(dirCam);
      murs.forEach(function (m) {
        var face = m.userData.n.dot(dirCam) > 0.15;
        var cible2 = face ? 0.14 : 1; m.material.opacity += (cible2 - m.material.opacity) * 0.18;
        m.material.depthWrite = m.material.opacity > 0.9; m.children.forEach(function (h) { h.visible = m.material.opacity > 0.6; });
        m.userData.chapeau.visible = true;
      });
      // Étiquettes selon la distance
      var dist = camera.position.distanceTo(controls.target);
      sprites.forEach(function (s) { var v = s.userData.vis; s.visible = (!v.min || dist >= v.min) && (!v.max || dist <= v.max); });
      if (!reduit()) {
        melangeurs.forEach(function (mx) { mx.update(dt); });
        spots.forEach(function (l) { l.rotation.z = Math.sin(t * 0.7 + l.userData.ph) * 0.55; l.rotation.x = 0.45 + Math.sin(t * 0.5 + l.userData.ph) * 0.2; });
        if (E.led) E.led.material.color.setHSL(0, 0, E.nuit ? 0.85 + Math.sin(t * 2) * 0.15 : 1);
        marcheurs.forEach(function (o) {
          var m = o.userData.marche;
          if (!m.ch.length) { var but = m.G.libres[Math.floor(rnd() * m.G.libres.length)], ch = chemin(m.G, m.ici, but); m.ch = ch && ch.length ? ch.slice(0, 60) : []; if (!m.ch.length) return; }
          var cible3 = cellule(m.G, m.ch[0]); cible3.y = 0.2;
          var dv = cible3.clone().sub(o.position), dl = dv.length();
          if (dl < 0.08) { m.ici = m.ch.shift(); return; }
          dv.normalize(); o.position.addScaledVector(dv, Math.min(dl, m.v * dt));
          var rotC = Math.atan2(dv.x, dv.z), dr = rotC - o.rotation.y; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI;
          o.rotation.y += dr * Math.min(1, dt * 8);
        });
      }
      if (cadreChoix) cadreChoix.material.opacity = 0.75 + Math.sin(t * 4) * 0.25;
      if (!reduit()) losanges.forEach(function (l, i) { l.rotation.y = t * 2 + i; l.position.y = 2.25 + Math.sin(t * 2.4 + i) * 0.08; });
      projSch.forEach(function (pj) { var cible = (pj.geometry.type === 'CircleGeometry' ? (E.nuit ? 0.45 : 0.12) : (E.nuit ? 1 : 0.6)); pj.material.opacity += (cible - pj.material.opacity) * 0.06; });
      gobos.forEach(function (gb) { if (!reduit()) gb.rotation.z += dt * gb.userData.vit; gb.material.opacity += ((E.nuit ? 0.95 : 0.55) - gb.material.opacity) * 0.05; });
      if (circu.visible) {
        chevrons.forEach(function (tx) { tx.offset.x -= dt * (reduit() ? 0 : 0.9); });
        var o3 = new THREE.Object3D();
        flots.forEach(function (f) {
          for (var k = 0; k < f.n; k++) {
            var dd = ((reduit() ? 0 : t * 1.3) + k * f.tot / f.n) % f.tot, sg = f.segs[0];
            for (var q = 0; q < f.segs.length; q++) if (dd >= f.segs[q].d0) sg = f.segs[q];
            var u = Math.min(1, (dd - sg.d0) / sg.lg); o3.position.lerpVectors(sg.a, sg.b, u); o3.position.y = 0.46; o3.updateMatrix(); f.inst.setMatrixAt(k, o3.matrix);
          }
          f.inst.instanceMatrix.needsUpdate = true;
        });
        pulses.forEach(function (m) { m.material.opacity = 0.3 + Math.sin(t * 3) * 0.14; });
      }
      benevolesP.forEach(function (h) {
        var cb = h.userData.cibleP; if (!cb) return;
        var dv = cb.clone().sub(h.position), dl = dv.length();
        if (dl < 0.05 || reduit()) { h.position.copy(cb); h.userData.cibleP = null; return; }
        dv.normalize(); h.position.addScaledVector(dv, Math.min(dl, Math.max(6, dl * 1.6) * dt));
        if (h.userData.perso) h.userData.perso.rotation.y = Math.atan2(dv.x, dv.z);
      });
      renderer.render(scene, camera);
    }
    E.soir(E.nuitDepart);
    boucle();

    // Taille
    var ro = new ResizeObserver(function () {
      var w = sceneEl.clientWidth, h = sceneEl.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    });
    ro.observe(sceneEl); E.off.push(function () { ro.disconnect(); });
    E.off.push(function () {
      controls.dispose();
      scene.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
        var ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        ms.forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
      });
      renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    });
  }

  function webgl() { try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } }

  window.FLORE_OBJETS.hall = {
    titre: 'Les halls',
    monter: function (el, ctx) {
      ctx = ctx || {};
      var E = { fini: false, off: [], raf: 0, plan: false, nuit: false, nuitDepart: (function () { var h = new Date().getHours(); return h >= 19 || h < 7; })() };
      E.surChoix = function () {};
      el.innerHTML = '<div class="ob-hall-chargement">Lecture du plan…</div>';
      function clic(ev) {
        var b = ev.target.closest('button'); if (!b || !el.contains(b)) return;
        if (b.hasAttribute('data-hv')) { el.querySelectorAll('[data-hv]').forEach(function (x) { x.classList.toggle('on', x === b); }); if (E.voler) E.voler(b.getAttribute('data-hv')); }
        else if (b.hasAttribute('data-hplan')) { E.plan = !E.plan; b.setAttribute('aria-pressed', E.plan); var on = el.querySelector('[data-hv].on'); if (E.voler) E.voler(on ? on.getAttribute('data-hv') : 'A'); }
        else if (b.hasAttribute('data-hnuit')) { var n = !E.nuit; b.setAttribute('aria-pressed', n); el.querySelector('.ob-hall').classList.toggle('nuit', n); if (E.soir) E.soir(n); }
        else if (b.hasAttribute('data-hf')) { el.querySelectorAll('[data-hf]').forEach(function (x) { x.classList.toggle('on', x === b); }); E.statut = b.getAttribute('data-hf'); if (E.filtrer) E.filtrer(E.statut, E.texte); }
        else if (b.hasAttribute('data-hfermer')) { if (E.choisir) E.choisir(null); }
        else if (b.hasAttribute('data-hfiche')) { if (!ctx.demo && ctx.aller) ctx.aller('#/exposants/structure/' + encodeURIComponent(b.getAttribute('data-hfiche'))); }
        else if (b.hasAttribute('data-hplanlien')) { if (ctx.aller) ctx.aller('#/plan'); }
        else if (b.hasAttribute('data-hlien')) { if (ctx.aller) ctx.aller(b.getAttribute('data-hlien')); }
        else if (b.hasAttribute('data-hattribuer') || b.hasAttribute('data-hliberer')) { attribuer(b); }
        else if (b.hasAttribute('data-hplein')) { pleinEcran(); }
        else if (b.hasAttribute('data-hnav')) { if (E.nav) E.nav(b.getAttribute('data-hnav')); }
        else if (b.hasAttribute('data-hva')) {
          if (E.aller) E.aller(b.getAttribute('data-hva'));
          var sc = el.querySelector('.ob-hall-scene'); if (sc && sc.getBoundingClientRect().top < 0) sc.scrollIntoView({ behavior: reduit() ? 'auto' : 'smooth', block: 'start' });
        }
        else if (b.hasAttribute('data-hcalque')) { var on2 = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on2); if (E.calque) E.calque(b.getAttribute('data-hcalque'), on2); var hz = el.querySelector('.ob-hall'); if (hz && b.getAttribute('data-hcalque') === 'circulation') hz.classList.toggle('circu', on2); if (hz && b.getAttribute('data-hcalque') === 'benevoles') hz.classList.toggle('sans-benevoles', !on2); }
      }
      function attribuer(b) {
        var c = ctx.api && ctx.api.client; if (!c || ctx.demo) return;
        var id = b.getAttribute('data-hattribuer') || b.getAttribute('data-hliberer'), msg = el.querySelector('[data-hmsg]');
        if (b.hasAttribute('data-hchoix')) { var sel = el.querySelector('[data-hartiste]'); id = sel && sel.value; if (!id) { if (msg) msg.textContent = 'Choisissez d\'abord un artiste.'; return; } }
        var num = b.hasAttribute('data-hliberer') ? null : b.getAttribute('data-hloge');
        b.disabled = true; if (msg) msg.textContent = 'Enregistrement…';
        c.from('artistes_logistique').upsert({ artiste_id: id, loge_num: num }, { onConflict: 'artiste_id' }).then(function (r) {
          if (r.error) { b.disabled = false; if (msg) msg.textContent = /n'existe pas sur le plan/.test(r.error.message || '') ? r.error.message : 'Enregistrement refusé : ' + (r.error.message || 'droits insuffisants'); return; }
          relancer();
        }, function () { b.disabled = false; if (msg) msg.textContent = 'Réseau indisponible, rien n\'a changé.'; });
      }
      // Relit la base et reconstruit la maquette (la loge attribuée apparaît avec son artiste)
      function relancer() {
        E.fini = true; cancelAnimationFrame(E.raf);
        E.off.forEach(function (f) { try { f(); } catch (e) { /* déjà retiré */ } }); E.off = [];
        E.suivant = window.FLORE_OBJETS.hall.monter(el, ctx);
      }
      // Plein écran : la maquette seule (fiche, horloge et légende comprises) ; sans l'API (iPhone), plein cadre en CSS
      function scenePlein() { return el.querySelector('.ob-hall-scene'); }
      function enPlein() { var sc = scenePlein(), f = document.fullscreenElement || document.webkitFullscreenElement; return !!sc && (f === sc || sc.classList.contains('plein')); }
      function majPlein() {
        var on = enPlein(), b = el.querySelector('[data-hplein]'); if (!b) return;
        b.setAttribute('aria-pressed', on); b.textContent = on ? 'Quitter le plein écran' : 'Plein écran';
        document.documentElement.classList.toggle('ob-hall-fige', on && scenePlein().classList.contains('plein'));
      }
      function pleinEcran() {
        var sc = scenePlein(); if (!sc) return;
        if (enPlein()) {
          if (sc.classList.contains('plein')) sc.classList.remove('plein');
          else if (document.exitFullscreen) document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } else {
          var rq = sc.requestFullscreen || sc.webkitRequestFullscreen;
          if (rq) { try { var pr = rq.call(sc); if (pr && pr.catch) pr.catch(function () { sc.classList.add('plein'); majPlein(); }); } catch (e) { sc.classList.add('plein'); } }
          else sc.classList.add('plein');
        }
        majPlein();
      }
      document.addEventListener('fullscreenchange', majPlein); document.addEventListener('webkitfullscreenchange', majPlein);
      E.off.push(function () {
        document.removeEventListener('fullscreenchange', majPlein); document.removeEventListener('webkitfullscreenchange', majPlein);
        document.documentElement.classList.remove('ob-hall-fige');
        var sc = scenePlein(), f = document.fullscreenElement || document.webkitFullscreenElement;
        if (sc && f === sc) { if (document.exitFullscreen) document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen(); }
      });
      function heureTxt(m) { return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); }
      function horloge(ev) {
        var t = ev.target; if (!t.hasAttribute('data-hheure') && !t.hasAttribute('data-hjour')) return;
        var j = el.querySelector('[data-hjour]'), h = el.querySelector('[data-hheure]'), m = Number(h.value);
        el.querySelector('[data-hheuretxt]').textContent = heureTxt(m);
        if (E.regler) E.regler(j.value, m);
      }
      el.addEventListener('input', horloge); el.addEventListener('change', horloge);
      E.off.push(function () { el.removeEventListener('input', horloge); el.removeEventListener('change', horloge); });
      E.surHorloge = function (n, total) {
        var sp = el.querySelector('[data-hmission]'); if (!sp) return;
        sp.textContent = total ? (n ? n + (n > 1 ? ' bénévoles en mission' : ' bénévole en mission') : 'Aucun bénévole en mission à cette heure') : 'Aucune mission attribuée pour l\'instant';
        if (E.attente) sp.textContent += ' · ' + E.attente + (E.attente > 1 ? ' profils à valider' : ' profil à valider');
        var j = el.querySelector('[data-hjour]'), h = el.querySelector('[data-hheure]');
        if (E.horloge && j && h && !E.horlogeVue) { E.horlogeVue = true; j.value = E.horloge.jour; h.value = E.horloge.min; el.querySelector('[data-hheuretxt]').textContent = heureTxt(E.horloge.min); }
      };
      function saisie(ev) {
        if (ev.target.hasAttribute('data-hlieu')) { var v = ev.target.value; ev.target.value = ''; ev.target.blur(); if (v && E.allerLieu) E.allerLieu(v); return; }
        if (ev.target.hasAttribute('data-hcherche')) { E.texte = ev.target.value; if (E.filtrer) E.filtrer(E.statut || 'tout', E.texte); } }
      function touche(ev) {
        if (ev.key !== 'Escape') return;
        var sc = scenePlein(); if (sc && sc.classList.contains('plein')) { sc.classList.remove('plein'); majPlein(); return; }
        if (E.choisir) E.choisir(null);
      }
      el.addEventListener('click', clic); el.addEventListener('input', saisie); document.addEventListener('keydown', touche);
      E.off.push(function () { el.removeEventListener('click', clic); el.removeEventListener('input', saisie); document.removeEventListener('keydown', touche); });

      lire(ctx).then(function (D) {
        if (E.fini) return;
        el.innerHTML = gabarit(D);
        E.attente = D.benevolesAttente || 0;
        var racine = el.querySelector('.ob-hall'), sceneEl = el.querySelector('.ob-hall-scene'), fiche = el.querySelector('.ob-hall-fiche');
        if (E.nuitDepart) { racine.classList.add('nuit'); el.querySelector('[data-hnuit]').setAttribute('aria-pressed', 'true'); }
        compter(el);
        E.surChoix = function (g) {
          if (!g) { fiche.hidden = true; fiche.innerHTML = ''; return; }
          var u = g.userData;
          fiche.innerHTML = u.artiste ? ficheArtiste(u.artiste, u.e, u.propose, D, u.partage) : (u.e && u.e.type === 'loge') ? ficheLogeVide(u.e, D) : u.fiche ? (u.fiche.type === 'audi' ? ficheAudi(D.causeries || {}) : ficheBenevole(u.fiche.b)) : ficheHTML(u.e, D.demo);
          fiche.hidden = false; fiche.classList.remove('entre'); void fiche.offsetWidth; fiche.classList.add('entre');
        };
        if (!webgl()) { secours(el, D); return; }
        monde(sceneEl, D, ctx, E).then(function () {
          var ch = el.querySelector('.ob-hall-charge'); if (ch) ch.classList.add('fini');
        }, function (err) {
          if (window.Sentry && Sentry.captureException) Sentry.captureException(err);
          secours(el, D);
        });
      }, function (err) {
        if (E.fini) return;
        if (window.Sentry && Sentry.captureException) Sentry.captureException(err);
        el.innerHTML = '<div class="ob-hall-chargement">Le plan n\'a pas pu être lu. <small>' + esc(err && err.message || '') + '</small></div>';
      });

      return {
        detruire: function () {
          E.fini = true; cancelAnimationFrame(E.raf);
          E.off.forEach(function (f) { try { f(); } catch (e) { /* déjà retiré */ } });
          E.off = [];
          if (E.suivant) { E.suivant.detruire(); E.suivant = null; } else el.innerHTML = '';
        }
      };
    }
  };
})();
