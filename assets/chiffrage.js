// FLORE 2027 · QG · Chiffrage des espaces et activations partenaires (onglet « Chiffrage » de la fiche partenaire)
// Demande de Morgan (21/12/2026) : chiffrer un espace à partir du plan et de prix sourcés, sans tout refaire à la main.
// Le moteur (window.FLORE_CHIFFRAGE, fonctions pures) lit la zone du plan maître ImplantCAD (outils_docs implantcad/projects,
// même règle que l'espace Ainterexpo : le plan de travail le plus récent) et recalcule les quantités des lignes selon leur
// règle : surface de la zone, paravents posés sur la zone, objets comptés par libellé, surface, longueur ou périmètre
// d'objets, pourcentage des autres coûts (aléas). Chaque ligne garde sa quantité, son coût unitaire HT, sa source et sa date.
// Trois montants distincts : le coût réel pour FLORE, le prix proposé à la marque (coût × coefficient, ou prix imposé),
// la marge. Tout est HT. Les tables (migration 20261221170000, dépôt flore-exposants) : chiffrages, chiffrage_lignes,
// chiffrage_prix ; la base décide (RLS : rubrique partenaires sans cible ; la marque ne voit rien).
// Aucun nom de partenaire, aucun prix, aucun fournisseur dans ce fichier : tout vient de la base.
// Rien n'est envoyé : les PDF s'ouvrent en aperçu dans la visionneuse du QG. La version pour la marque porte « Projet non
// validé » tant que le chiffrage n'est pas validé par un admin complet.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;

  var POSTES = [['structure', 'Structure et cloisons'], ['sol', 'Sol'], ['mobilier', 'Mobilier'], ['decor', 'Décor et végétal'],
    ['plv', 'PLV et impression'], ['lumiere_son', 'Lumière et son'], ['electricite', 'Électricité'], ['main_oeuvre', 'Main-d\'œuvre'],
    ['transport', 'Transport et logistique'], ['divers', 'Divers']];
  var NOM_POSTE = {}; POSTES.forEach(function (x) { NOM_POSTE[x[0]] = x[1]; });
  var UNITES = { piece: 'pièce', m2: 'm²', ml: 'ml', forfait: 'forfait', jour: 'jour', heure: 'h', lot: 'lot' };
  var PLURIELS = { piece: 'pièces', forfait: 'forfaits', jour: 'jours', lot: 'lots' };
  var NATURES = { devis: ['Devis', 'vert'], grille: ['Grille du site', 'type'], public: ['Prix public', 'type'], estime: ['Estimé', 'manque'], interne: ['Équipe FLORE', ''] };
  var STATUTS = { brouillon: ['Brouillon', ''], a_valider: ['À valider', 'manque'], valide: ['Validé', 'vert'], envoye: ['Envoyé', 'type'], archive: ['Archivé', ''] };
  var REGLES = [['fixe', 'Saisie à la main'], ['surface', 'Surface de la zone'], ['paravents', 'Paravents posés sur la zone (ml)'],
    ['compte', 'Objets du plan comptés'], ['surface_de', 'Surface d\'objets du plan'], ['longueur', 'Longueur d\'objets du plan'],
    ['perimetre', 'Périmètre d\'objets du plan'], ['pourcent', 'Pourcentage des autres coûts']];
  var TOL = 0.35;           // m : un objet posé sur le bord de la zone en fait partie
  var ENTIERS = { piece: 1, lot: 1, forfait: 1, jour: 1, heure: 1 };
  var LIBS = {
    jspdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
    autotable: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js'
  };
  var VERSION_POLICES = '20261215r';

  // ================================================================== Outils
  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function apercu() { return !!(moi().apercu); }
  function lecture() { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === 'partenaires' && !a.cible; }); }
  // Un chiffrage validé ou envoyé est gelé (la base le garantit) : seuls son statut et ses notes internes changent
  function gele(ch) { return !!ch && (ch.statut === 'valide' || ch.statut === 'envoye'); }
  function modifiable(pid) { return ecriture() && !gele(courant(etat(pid))); }
  function ecriture() { var m = moi(); if (m.apercu) return false; return m.admin || (m.acces || []).some(function (a) { return a.rubrique === 'partenaires' && !a.cible && a.niveau === 'ecriture'; }); }
  function adminComplet() { return !!moi().admin && !apercu(); }
  function num(x) { var n = Number(x); return isFinite(n) ? n : 0; }
  function r2(n) { return Math.round((num(n) + Number.EPSILON) * 100) / 100; }
  function grouper(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function nf(n, d) { var s = Math.abs(num(n)).toFixed(d || 0).split('.'); return (num(n) < 0 && Math.abs(num(n)) >= Math.pow(10, -(d || 0)) / 2 ? '-' : '') + grouper(s[0]) + (s[1] ? ',' + s[1] : ''); }
  function eur(n, d) { return nf(n, d) + ' €'; }
  function eurL(n) { return eur(n, Math.abs(num(n) - Math.round(num(n))) < 0.005 ? 0 : 2); }
  function qte(n) { n = num(n); return Math.abs(n - Math.round(n)) < 0.005 ? nf(n, 0) : nf(n, Math.abs(n * 10 - Math.round(n * 10)) < 0.05 ? 1 : 2); }
  function qteU(n, u) { return qte(n) + '\u00a0' + (num(n) >= 2 && PLURIELS[u] ? PLURIELS[u] : (UNITES[u] || u)); }
  function pct(a, b) { return b > 0 ? Math.round(a / b * 100) : 0; }
  function norm(x) { return String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function dateFr(s) { if (!s) return ''; var d = new Date(String(s).length === 10 ? s + 'T12:00:00' : s); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function aujourdhui() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function toast(t) { if (window.FLORE_UI && window.FLORE_UI.toast) window.FLORE_UI.toast(t); else if (window.QG) window.QG.toast(t); }
  function erreurTexte(e) {
    var m = (e && e.message) || '';
    if (absente(e)) return 'Le chiffrage n\'est pas encore ouvert dans la base.';
    if (/row-level security|permission|42501/i.test(m) || (e && e.code === '42501')) return 'Modification refusée : accès en lecture seule.';
    if (/fetch|network|load failed/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau et réessayez.';
    if (e && e.code === '23514') return 'Valeur refusée par la base (vérifiez les montants, le lien en https et les champs obligatoires).';
    return m ? 'Opération impossible : ' + m : 'Opération impossible pour l\'instant.';
  }
  function absente(e) { return !!e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202' || /does not exist|schema cache|Could not find the (table|function)/i.test(e.message || '')); }

  // ================================================================== Moteur (pur, sans accès à la base)
  function aire(pts) {
    var s = 0; if (!pts || pts.length < 3) return 0;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) s += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
    return Math.abs(s) / 2;
  }
  function perimetrePts(pts, ferme) {
    var s = 0; if (!pts || pts.length < 2) return 0;
    for (var i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (ferme && pts.length > 2) s += Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]);
    return s;
  }
  function dansPoly(pt, pts) {
    var x = pt[0], y = pt[1], dedans = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-12) + xi)) dedans = !dedans;
    }
    return dedans;
  }
  function distSeg(p, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    var t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
  }
  function proche(pt, pts, tol) {
    if (dansPoly(pt, pts)) return true;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) if (distSeg(pt, pts[j], pts[i]) <= tol) return true;
    return false;
  }
  function centre(o) {
    if (o.type === 'rect' || o.type === 'text' || o.type === 'mark') return [num(o.x) + num(o.w) / 2, num(o.y) + num(o.h) / 2];
    var P = o.pts || []; if (!P.length) return [num(o.x), num(o.y)];
    var sx = 0, sy = 0; P.forEach(function (p) { sx += p[0]; sy += p[1]; }); return [sx / P.length, sy / P.length];
  }
  function surfaceObj(o) { return o.type === 'zone' ? aire(o.pts) : o.type === 'rect' ? num(o.w) * num(o.h) : 0; }
  function longueurObj(o) {
    if (o.type === 'line') return perimetrePts(o.pts, false);
    if (o.type === 'rect') return Math.max(num(o.w), num(o.h));
    if (o.type === 'zone') { var xs = o.pts.map(function (p) { return p[0]; }), ys = o.pts.map(function (p) { return p[1]; }); return Math.max(Math.max.apply(null, xs) - Math.min.apply(null, xs), Math.max.apply(null, ys) - Math.min.apply(null, ys)); }
    return 0;
  }
  function perimetreObj(o) { return o.type === 'zone' ? perimetrePts(o.pts, true) : o.type === 'rect' ? 2 * (num(o.w) + num(o.h)) : o.type === 'line' ? perimetrePts(o.pts, false) : 0; }
  function zonesDuPlan(plan) {
    return ((plan && plan.objets) || []).filter(function (o) { return o.type === 'zone' && o.label && (o.pts || []).length > 2 && aire(o.pts) >= 4; })
      .map(function (o) { return { id: o.id, label: String(o.label), surface: aire(o.pts), pts: o.pts }; })
      .sort(function (a, b) { return a.label.localeCompare(b.label, 'fr'); });
  }
  function trouverZone(plan, espace) {
    if (!plan || !espace) return null;
    var Z = (plan.objets || []).filter(function (o) { return o.type === 'zone' && (o.pts || []).length > 2; });
    return Z.find(function (o) { return espace.zone_id && o.id === espace.zone_id; }) ||
      Z.find(function (o) { return espace.zone && norm(o.label) === norm(espace.zone); }) || null;
  }
  function decoderRegle(r) {
    var m = /^([a-z_]+)(?::(.+))?$/.exec(String(r || 'fixe'));
    return m ? { type: m[1], motif: (m[2] || '').trim() } : { type: 'fixe', motif: '' };
  }
  // Objets du plan retenus par une règle (pour la quantité et pour les surligner sur le plan)
  function objetsRegle(regle, plan, zone) {
    var R = decoderRegle(regle), O = (plan && plan.objets) || [];
    if (!zone || !zone.pts) return [];
    if (R.type === 'paravents') return O.filter(function (o) { return o.type === 'line' && /paravent/i.test(o.label || '') && (o.pts || []).every(function (p) { return proche(p, zone.pts, TOL); }); });
    if (['compte', 'surface_de', 'longueur', 'perimetre'].indexOf(R.type) < 0 || R.motif.length < 2) return [];
    // « =Pouf » : libellé exact (sinon « Pouf » retient aussi « Pouf poire ») ; sinon le libellé contient le motif
    var exact = R.motif.charAt(0) === '=', m = norm(exact ? R.motif.slice(1) : R.motif);
    var cand = O.filter(function (o) { return o.id !== zone.id && o.type !== 'text' && (exact ? norm(o.label) === m : norm(o.label).indexOf(m) >= 0); });
    var dedans = cand.filter(function (o) { return proche(centre(o), zone.pts, 0.5); });
    // Une surface, une longueur ou un périmètre peut se trouver hors de la zone (un parvis devant l'entrée) : tout le plan
    return dedans.length || R.type === 'compte' ? dedans : cand;
  }
  // Quantité donnée par le plan pour une règle (avant arrondi), ou null si la règle ne lit pas le plan
  function mesure(regle, plan, zone) {
    var R = decoderRegle(regle);
    if (!zone || !zone.pts) return null;
    if (R.type === 'surface') return { brut: aire(zone.pts), objets: [] };
    var L = objetsRegle(regle, plan, zone);
    if (R.type === 'paravents') return { brut: L.reduce(function (a, o) { return a + perimetrePts(o.pts, false); }, 0), objets: L };
    if (R.type === 'compte') return { brut: L.length, objets: L };
    if (R.type === 'surface_de') return { brut: L.reduce(function (a, o) { return a + surfaceObj(o); }, 0), objets: L };
    if (R.type === 'longueur') return { brut: L.reduce(function (a, o) { return a + longueurObj(o); }, 0), objets: L };
    if (R.type === 'perimetre') return { brut: L.reduce(function (a, o) { return a + perimetreObj(o); }, 0), objets: L };
    return null;
  }
  function arrondir(q, unite) { return ENTIERS[unite] ? Math.ceil(q - 1e-6) : Math.round(q * 10) / 10; }
  function quantitePlan(ligne, plan, zone) {
    var m = mesure(ligne.regle, plan, zone);
    if (!m) return null;
    return { quantite: arrondir(m.brut * num(ligne.facteur || 1), ligne.unite), brut: m.brut, objets: m.objets };
  }
  // Prix et totaux : mêmes formules que la vue chiffrage_totaux
  function compte(l) { return !l.optionnel || l.inclus; }
  function prixUnitaire(l, ch) { return l.prix_unitaire_ht !== null && l.prix_unitaire_ht !== undefined && l.prix_unitaire_ht !== '' ? num(l.prix_unitaire_ht) : r2(num(l.cout_unitaire_ht) * (l.coef !== null && l.coef !== undefined && l.coef !== '' ? num(l.coef) : num(ch.coef_defaut || 1))); }
  function coutLigne(l) { return r2(num(l.quantite) * num(l.cout_unitaire_ht)); }
  function prixLigne(l, ch) { return r2(num(l.quantite) * prixUnitaire(l, ch)); }
  function totaux(ch, lignes) {
    var T = { cout_base: 0, prix_base: 0, cout_options: 0, prix_options: 0, cout: 0, prix: 0, marge: 0, estime: 0, source: 0, parPoste: {}, options: 0 };
    (lignes || []).forEach(function (l) {
      var c = coutLigne(l), p = prixLigne(l, ch);
      if (l.optionnel) { T.options++; if (l.inclus) { T.cout_options += c; T.prix_options += p; } }
      else { T.cout_base += c; T.prix_base += p; }
      if (!compte(l)) return;
      T.cout += c; T.prix += p;
      if (l.nature === 'estime') T.estime += c; else T.source += c;
      var q = T.parPoste[l.poste] = T.parPoste[l.poste] || { cout: 0, prix: 0, n: 0 };
      q.cout += c; q.prix += p; q.n++;
    });
    ['cout_base', 'prix_base', 'cout_options', 'prix_options', 'cout', 'prix', 'estime', 'source'].forEach(function (k) { T[k] = r2(T[k]); });
    T.marge = r2(T.prix - T.cout);
    return T;
  }
  // Lignes « pourcent:n » : coût = n % des autres coûts de base (hors options et hors autres pourcentages)
  function coutPourcent(ligne, lignes) {
    var R = decoderRegle(ligne.regle); if (R.type !== 'pourcent') return null;
    var base = (lignes || []).filter(function (l) { return l !== ligne && (ligne.id === undefined || ligne.id === null || l.id !== ligne.id) && !l.optionnel && decoderRegle(l.regle).type !== 'pourcent'; })
      .reduce(function (a, l) { return a + coutLigne(l); }, 0);
    return r2(base * num(R.motif) / 100);
  }
  window.FLORE_CHIFFRAGE = { aire: aire, dansPoly: dansPoly, proche: proche, mesure: mesure, objetsRegle: objetsRegle, quantitePlan: quantitePlan,
    arrondir: arrondir, totaux: totaux, prixUnitaire: prixUnitaire, coutLigne: coutLigne, prixLigne: prixLigne, coutPourcent: coutPourcent,
    zonesDuPlan: zonesDuPlan, trouverZone: trouverZone, decoderRegle: decoderRegle };

  // ================================================================== Lecture
  var S = {};                // par partenaire : { etat, p, ch: [], cur, lignes, err }
  var CAT = { prix: [], lu: false };
  var PLAN = { promesse: null, plan: null, err: null };
  function etat(pid) { return S[pid] = S[pid] || { etat: 'vide', ch: [], cur: null, lignes: [], survol: null }; }
  function courant(s) { return s.ch.find(function (c) { return c.id === s.cur; }) || null; }

  async function charger(pid) {
    var s = etat(pid), c = api.client;
    s.etat = s.etat === 'pret' ? 'pret' : 'charge';
    var r = await Promise.all([
      c.from('chiffrages').select('*').eq('partenaire_id', pid).order('version', { ascending: false }),
      c.from('chiffrage_prix').select('*').order('poste').order('libelle')
    ]);
    if (r[0].error) { s.etat = absente(r[0].error) ? 'absent' : 'erreur'; s.err = r[0].error; return; }
    s.ch = r[0].data || [];
    if (!r[1].error) { CAT.prix = r[1].data || []; CAT.lu = true; }
    if (!s.ch.some(function (x) { return x.id === s.cur; })) s.cur = (s.ch.find(function (x) { return x.statut !== 'archive'; }) || s.ch[0] || {}).id || null;
    if (s.cur) {
      var l = await c.from('chiffrage_lignes').select('*').eq('chiffrage_id', s.cur).order('ordre').order('cree_le');
      if (l.error) { s.etat = 'erreur'; s.err = l.error; return; }
      s.lignes = l.data || [];
    } else s.lignes = [];
    s.etat = 'pret';
  }
  async function degz(b64) {
    var bin = atob(b64), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
  // Plan de travail ImplantCAD : le plus récent qui n'est ni une sauvegarde, ni une copie, ni une proposition (comme l'espace Ainterexpo)
  function lirePlan(force) {
    if (PLAN.promesse && !force) return PLAN.promesse;
    PLAN.promesse = (async function () {
      if (typeof DecompressionStream === 'undefined') throw new Error('Navigateur trop ancien pour lire le plan.');
      var c = api.client;
      var r = await c.from('outils_docs').select('doc_id,maj_le,nom:donnees->>name').eq('outil', 'implantcad').eq('chemin', 'projects').order('maj_le', { ascending: false }).limit(12);
      if (r.error) throw r.error;
      var liste = r.data || [];
      var p = liste.filter(function (x) { return !/sauvegarde|copie|proposition|backup|essai/i.test(x.nom || ''); })[0] || liste[0];
      if (!p) return null;
      var q = await c.from('outils_docs').select('donnees').eq('outil', 'implantcad').eq('chemin', 'projects').eq('doc_id', p.doc_id).limit(1);
      if (q.error) throw q.error;
      var dn = q.data && q.data[0] && q.data[0].donnees; if (!dn) return null;
      var plan = dn.dataz ? await degz(dn.dataz) : (typeof dn.data === 'string' ? JSON.parse(dn.data) : dn.data);
      if (!plan || !plan.objects) return null;
      return { doc: p.doc_id, nom: plan.name || dn.name || '', rev: String(dn.rev || plan.cloudRev || ''), maj: p.maj_le, objets: plan.objects };
    })();
    PLAN.promesse.then(function (pl) { PLAN.plan = pl; PLAN.err = null; }, function (e) { PLAN.err = e; PLAN.promesse = null; });
    return PLAN.promesse;
  }

  // ================================================================== Rendu
  function tag(t, cls) { return '<span class="tag' + (cls ? ' ' + cls : '') + '">' + esc(t) + '</span>'; }
  function nature(n) { var x = NATURES[n] || NATURES.estime; return tag(x[0], x[1]); }
  function zoneCourante(s) { var ch = courant(s); return ch && PLAN.plan ? trouverZone(PLAN.plan, ch.espace || {}) : null; }
  function vueHtml(pid) {
    var s = etat(pid);
    if (s.etat === 'vide' || s.etat === 'charge') return '<div class="chargement">Chargement du chiffrage…</div>';
    if (s.etat === 'absent') return '<div class="chf-attente"><h2>Chiffrage</h2><p>Le chiffrage des espaces et des activations arrive avec la migration <b>20261221170000</b>, prête et testée, en attente du oui de Morgan pour la production.</p><p>Une fois appliquée : catalogue de prix sourcés et datés, quantités recalculées depuis le plan, coût pour FLORE, prix proposé et marge, aperçus PDF interne et marque.</p></div>';
    if (s.etat === 'erreur') return '<div class="msg erreur">Impossible de lire le chiffrage. ' + esc(erreurTexte(s.err)) + '</div>';
    var ch = courant(s);
    if (!ch) return videHtml(s);
    var T = totaux(ch, s.lignes), w = ecriture(), st = STATUTS[ch.statut] || STATUTS.brouillon;
    var zone = zoneCourante(s), E = ch.espace || {};
    var sous = [tag(st[0], st[1]), '<span>Version ' + ch.version + '</span>'];
    if (E.zone) sous.push('<span>' + esc(E.zone) + (E.surface_m2 ? ' · ' + nf(E.surface_m2, 1) + ' m²' : '') + '</span>');
    sous.push('<span>Mis à jour le ' + esc(dateFr(ch.maj_le)) + '</span>');
    if (ch.statut === 'valide' && ch.valide_le) sous.push('<span>Validé le ' + esc(dateFr(ch.valide_le)) + '</span>');
    var versions = s.ch.length > 1 ? '<label class="chf-version"><span class="vh">Version</span><select data-chf-version aria-label="Version du chiffrage">' + s.ch.map(function (x) {
      return '<option value="' + esc(x.id) + '"' + (x.id === ch.id ? ' selected' : '') + '>V' + x.version + ' · ' + esc((STATUTS[x.statut] || STATUTS.brouillon)[0]) + '</option>';
    }).join('') + '</select></label>' : '';
    var h = '<div class="chf-tete"><div class="chf-titre"><h2>' + esc(ch.titre) + '</h2><p class="chf-sous">' + sous.join('') + '</p></div>' +
      '<div class="chf-actions">' + versions +
      '<button type="button" class="ui-btn ui-btn-petit" data-chf="pdf-marque" title="Aperçu seulement : rien n\'est envoyé">Aperçu marque</button>' +
      '<button type="button" class="ui-btn ui-btn-petit" data-chf="pdf-interne">Aperçu interne</button>' +
      (w ? '<button type="button" class="ui-btn ui-btn-petit" data-chf="menu" aria-label="Autres actions">Actions</button>' +
        (gele(ch) ? '' : '<button type="button" class="ui-btn ui-btn-petit ui-btn-principal" data-chf="ligne-nouvelle">Ajouter une ligne</button>') : '') +
      '</div></div>';
    // Trois montants distincts, puis la fiabilité (part du coût appuyée sur un devis, une grille ou un prix public)
    var fiab = pct(T.source, T.cout);
    h += '<div class="chf-kpi">' +
      '<div class="chf-k"><span>Coût pour FLORE</span><b>' + eur(T.cout) + '</b><small>HT' + (T.cout_options ? ', dont ' + eur(T.cout_options) + ' d\'options retenues' : '') + '</small></div>' +
      '<div class="chf-k chf-k-prix"><span>Prix proposé à la marque</span><b>' + eur(T.prix) + '</b><small>HT, coefficient ' + nf(ch.coef_defaut, 2) + ' par défaut</small></div>' +
      '<div class="chf-k"><span>Marge</span><b>' + eur(T.marge) + '</b><small>' + pct(T.marge, T.prix) + ' % du prix proposé</small></div>' +
      '<div class="chf-k"><span>Coût sourcé</span><b>' + fiab + ' %</b><small>' + (T.estime ? eur(T.estime) + ' encore estimés' : 'tout est appuyé sur une source') + '</small><i class="chf-jauge" aria-hidden="true"><i style="width:' + fiab + '%"></i></i></div>' +
      '</div>';
    if (!gele(ch)) h += '<p class="chf-garde">Projet : aucun prix ne part vers la marque sans le oui de Morgan. Les aperçus ne s\'envoient pas.</p>';
    else h += '<p class="chf-gel">' + (ch.statut === 'envoye' ? 'Envoyé' : 'Validé') + (ch.valide_le ? ' le ' + esc(dateFr(ch.valide_le)) : '') + (ch.valide_par ? ' par ' + esc(ch.valide_par) : '') + ' : chiffrage figé. Pour le changer, dupliquez-le en nouvelle version (menu Actions).</p>';
    h += '<div class="chf-duo">' + planHtml(s, ch, zone) + postesHtml(T) + '</div>';
    h += tableHtml(s, ch, false) + tableHtml(s, ch, true);
    h += textesHtml(ch, w);
    h += catalogueHtml(w);
    return h;
  }
  function videHtml(s) {
    var w = ecriture();
    return '<div class="chf-vide"><h2>Aucun chiffrage pour ce partenaire</h2><p>Un chiffrage part d\'une zone du plan maître : les quantités (moquette, paravents, mobilier, PLV) se recalculent depuis le plan, chaque prix garde sa source et sa date.</p>' +
      (w ? '<div class="chf-vide-actions"><button type="button" class="ui-btn ui-btn-principal" data-chf="creer">Créer un chiffrage</button></div>' : '<p class="chf-pale">Lecture seule : la création demande l\'écriture sur les partenaires.</p>') + '</div>';
  }
  // Mini-plan de la zone : contour, objets posés, objets retenus par la ligne survolée en surbrillance
  function planHtml(s, ch, zone) {
    var E = ch.espace || {};
    var tete = '<div class="chf-carte-t"><h3>Espace du plan</h3>' + (ecriture() && !gele(ch) ? '<button type="button" class="ui-btn ui-btn-petit" data-chf="recalculer">Recalculer depuis le plan</button>' : '') + '</div>';
    if (!PLAN.plan) {
      var msg = PLAN.err ? 'Plan illisible : ' + esc(erreurTexte(PLAN.err)) : 'Lecture du plan maître…';
      return '<section class="chf-carte chf-plan">' + tete + '<p class="chf-pale">' + msg + '</p>' + (E.zone ? '<p>' + esc(E.zone) + (E.surface_m2 ? ' · ' + nf(E.surface_m2, 1) + ' m²' : '') + '</p>' : '') + '</section>';
    }
    if (!zone) return '<section class="chf-carte chf-plan">' + tete + '<p class="chf-pale">' + (E.zone ? 'La zone « ' + esc(E.zone) + ' » n\'est plus dans le plan.' : 'Aucune zone du plan choisie.') + '</p>' +
      (ecriture() && !gele(ch) ? '<button type="button" class="ui-btn ui-btn-petit" data-chf="zone">Choisir la zone</button>' : '') + '</section>';
    var xs = zone.pts.map(function (p) { return p[0]; }), ys = zone.pts.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs) - 1.5, x1 = Math.max.apply(null, xs) + 1.5, y0 = Math.min.apply(null, ys) - 1.5, y1 = Math.max.apply(null, ys) + 6;
    var hl = {};
    var lg = s.survol && s.lignes.find(function (l) { return l.id === s.survol; });
    if (lg) objetsRegle(lg.regle, PLAN.plan, zone).forEach(function (o) { hl[o.id] = 1; });
    var pts = function (P) { return P.map(function (p) { return r2(p[0]) + ',' + r2(p[1]); }).join(' '); };
    var svg = '<polygon class="chf-z" points="' + pts(zone.pts) + '"/>';
    PLAN.plan.objets.forEach(function (o) {
      if (o.id === zone.id || o.type === 'text' || o.type === 'dim' || o.type === 'legend' || o.type === 'mark') return;
      // Cadres de mise en page, règles et repères : pas sur le mini-plan (ils couvriraient la zone)
      if (/^(miseenpage|regles|reperes|notes)$/.test(o.layer || '') || (o.type === 'rect' && num(o.w) * num(o.h) > 20)) return;
      var c = centre(o); if (c[0] < x0 || c[0] > x1 || c[1] < y0 || c[1] > y1) return;
      var t = '<title>' + esc(String(o.label || '').slice(0, 140)) + '</title>', k = hl[o.id] ? ' chf-hl' : '';
      if (o.type === 'rect') svg += '<rect class="chf-o' + k + '" x="' + r2(o.x) + '" y="' + r2(o.y) + '" width="' + r2(o.w) + '" height="' + r2(o.h) + '">' + t + '</rect>';
      else if (o.type === 'line') svg += '<polyline class="chf-l' + k + '" points="' + pts(o.pts || []) + '">' + t + '</polyline>';
      else if (o.type === 'zone') svg += '<polygon class="chf-sz' + k + '" points="' + pts(o.pts || []) + '">' + t + '</polygon>';
    });
    var change = E.rev && PLAN.plan.rev && String(E.rev) !== String(PLAN.plan.rev);
    return '<section class="chf-carte chf-plan">' + tete +
      '<svg class="chf-svg" viewBox="' + r2(x0) + ' ' + r2(y0) + ' ' + r2(x1 - x0) + ' ' + r2(y1 - y0) + '" role="img" aria-label="Zone ' + esc(zone.label) + ' sur le plan">' + svg + '</svg>' +
      '<p class="chf-plan-id"><b>' + esc(zone.label) + '</b> · ' + nf(aire(zone.pts), 1) + ' m² · plan « ' + esc(PLAN.plan.nom) + ' », révision ' + esc(PLAN.plan.rev) + '</p>' +
      (change ? '<p class="chf-plan-alerte">Le plan a changé depuis le dernier calcul (révision ' + esc(E.rev) + '). Recalculez pour reprendre les quantités.</p>' : (E.calcule_le ? '<p class="chf-pale">Quantités calculées le ' + esc(dateFr(E.calcule_le)) + '. Survolez une ligne pour voir ce qu\'elle compte.</p>' : '')) +
      '</section>';
  }
  function postesHtml(T) {
    var L = POSTES.filter(function (p) { return T.parPoste[p[0]]; }).map(function (p) { return { id: p[0], nom: p[1], v: T.parPoste[p[0]] }; })
      .sort(function (a, b) { return b.v.cout - a.v.cout; });
    var max = L.reduce(function (a, x) { return Math.max(a, x.v.cout); }, 0) || 1;
    return '<section class="chf-carte chf-repart"><div class="chf-carte-t"><h3>Coût par poste</h3><span class="chf-pale">HT, options retenues comprises</span></div>' +
      (L.length ? '<ol class="chf-barres">' + L.map(function (x) {
        return '<li><span class="chf-b-nom">' + esc(x.nom) + '</span><span class="chf-b-v">' + eur(x.v.cout) + '</span><i class="chf-b" aria-hidden="true"><i style="width:' + Math.max(2, Math.round(x.v.cout / max * 100)) + '%"></i></i></li>';
      }).join('') + '</ol>' : '<p class="chf-pale">Aucune ligne pour l\'instant.</p>') + '</section>';
  }
  function tableHtml(s, ch, options) {
    var L = s.lignes.filter(function (l) { return !!l.optionnel === options; });
    if (options && !L.length) return '';
    var w = ecriture() && !gele(ch), zone = zoneCourante(s);
    var tete = '<div class="chf-r chf-th" role="row"><span role="columnheader">Désignation</span><span role="columnheader">Quantité</span><span role="columnheader">Coût unitaire</span><span role="columnheader">Coût FLORE</span><span role="columnheader">Coef.</span><span role="columnheader">Prix proposé</span><span role="columnheader">Source</span></div>';
    var corps = '';
    POSTES.forEach(function (p) {
      var G = L.filter(function (l) { return l.poste === p[0]; }); if (!G.length) return;
      var sc = 0, sp = 0; G.forEach(function (l) { if (compte(l)) { sc += coutLigne(l); sp += prixLigne(l, ch); } });
      corps += '<div class="chf-r chf-g" role="row"><span role="cell">' + esc(p[1]) + '</span><span role="cell" class="chf-g-t">' + eur(sc) + ' <small>coût</small> · ' + eur(sp) + ' <small>proposé</small></span></div>';
      G.forEach(function (l) { corps += ligneHtml(l, ch, w, zone, options); });
    });
    if (!L.length) corps = '<p class="chf-pale chf-pad">Aucune ligne. ' + (w ? 'Ajoutez une ligne depuis le catalogue ou à la main.' : '') + '</p>';
    var T = totaux(ch, s.lignes);
    var pied = options ? '<div class="chf-r chf-tot" role="row"><span role="cell">Options retenues</span><span role="cell"></span><span role="cell"></span><span role="cell">' + eur(T.cout_options) + '</span><span role="cell"></span><span role="cell">' + eur(T.prix_options) + '</span><span role="cell"></span></div>'
      : '<div class="chf-r chf-tot" role="row"><span role="cell">Total de base</span><span role="cell"></span><span role="cell"></span><span role="cell">' + eur(T.cout_base) + '</span><span role="cell"></span><span role="cell">' + eur(T.prix_base) + '</span><span role="cell"></span></div>';
    return '<section class="chf-tableau' + (options ? ' chf-opt' : '') + '"><div class="chf-carte-t"><h3>' + (options ? 'Options' : 'Détail ligne par ligne') + '</h3>' +
      (options ? '<span class="chf-pale">Comptées seulement si elles sont retenues</span>' : '<span class="chf-pale">Montants HT</span>') + '</div>' +
      '<div class="chf-table" role="table">' + tete + corps + pied + '</div></section>';
  }
  function ligneHtml(l, ch, w, zone, options) {
    var R = decoderRegle(l.regle), plan = R.type !== 'fixe' && R.type !== 'pourcent';
    var qp = plan && PLAN.plan && zone ? quantitePlan(l, PLAN.plan, zone) : null;
    var ecart = qp && Math.abs(qp.quantite - num(l.quantite)) > 0.05;
    var coef = l.prix_unitaire_ht !== null && l.prix_unitaire_ht !== undefined ? 'prix' : nf(l.coef !== null && l.coef !== undefined ? l.coef : ch.coef_defaut, 2);
    var src = [nature(l.nature)];
    var pr = l.prix_id && CAT.prix.find(function (x) { return x.id === l.prix_id; });
    var four = pr && pr.fournisseur ? pr.fournisseur : '';
    var lib = [four, l.date_prix ? dateFr(l.date_prix) : ''].filter(Boolean).join(' · ');
    if (lib) src.push('<small>' + esc(lib) + '</small>');
    if (l.lien) src.push('<a href="' + esc(l.lien) + '" target="_blank" rel="noopener noreferrer" class="chf-lien" title="' + esc(l.source || 'Source') + '">voir la source</a>');
    var opt = options ? '<label class="chf-ret"><input type="checkbox" data-chf-inclus="' + esc(l.id) + '"' + (l.inclus ? ' checked' : '') + (w ? '' : ' disabled') + '> retenue</label>' : '';
    return '<div class="chf-r chf-ligne' + (compte(l) ? '' : ' chf-ecartee') + '" role="row" data-chf-ligne="' + esc(l.id) + '"' + (w ? ' tabindex="0"' : '') + '>' +
      '<span role="cell" class="chf-des"><b>' + esc(l.designation) + '</b>' + (l.detail ? '<small>' + esc(l.detail) + '</small>' : '') +
        ((l.zone || plan || l.fige) ? '<span class="chf-mini">' + (l.zone ? tag(l.zone) : '') + (plan ? '<span class="tag chf-tag-plan" title="Quantité lue sur le plan">plan</span>' : '') + (l.fige ? '<span class="tag" title="Coût gardé à l\'actualisation des prix">figé</span>' : '') + '</span>' : '') + opt + '</span>' +
      '<span role="cell" class="chf-q" data-lib="Quantité">' + esc(qteU(l.quantite, l.unite)) + (ecart ? '<small class="chf-ecart">plan : ' + qte(qp.quantite) + '</small>' : '') + '</span>' +
      '<span role="cell" data-lib="Coût unitaire">' + eurL(l.cout_unitaire_ht) + '</span>' +
      '<span role="cell" data-lib="Coût FLORE" class="chf-c">' + eur(coutLigne(l)) + '</span>' +
      '<span role="cell" data-lib="Coef.">' + coef + '</span>' +
      '<span role="cell" data-lib="Prix proposé" class="chf-p">' + eur(prixLigne(l, ch)) + '</span>' +
      '<span role="cell" class="chf-src">' + src.join(' ') + '</span></div>';
  }
  function textesHtml(ch, w) {
    var ro = w ? '' : ' readonly', roH = w && !gele(ch) ? '' : ' readonly';
    return '<section class="chf-textes"><div class="ui-champ"><label for="chf-hyp">Hypothèses, montrées à la marque (une par ligne)</label><textarea id="chf-hyp" rows="5" maxlength="4000"' + roH + '>' + esc(ch.hypotheses || '') + '</textarea></div>' +
      '<div class="ui-champ"><label for="chf-notes">Notes internes, jamais montrées</label><textarea id="chf-notes" rows="5" maxlength="4000"' + ro + '>' + esc(ch.notes || '') + '</textarea></div>' +
      (w ? '<div class="chf-textes-pied"><button type="button" class="ui-btn ui-btn-petit ui-btn-principal" data-chf="textes">Enregistrer les textes</button></div>' : '') + '</section>';
  }
  function catalogueHtml(w) {
    if (!CAT.lu) return '';
    var L = CAT.prix;
    return '<details class="chf-cat"><summary>Catalogue des prix <span class="chf-pale">' + L.length + ' article' + (L.length > 1 ? 's' : '') + ', chacun avec sa source et sa date</span></summary>' +
      (w ? '<div class="chf-cat-actions"><button type="button" class="ui-btn ui-btn-petit" data-chf="prix-nouveau">Ajouter un prix</button></div>' : '') +
      '<div class="chf-cat-liste">' + POSTES.map(function (p) {
        var G = L.filter(function (x) { return x.poste === p[0]; }); if (!G.length) return '';
        return '<h4>' + esc(p[1]) + '</h4>' + G.map(function (x) {
          return '<div class="chf-cat-l' + (x.actif ? '' : ' chf-ecartee') + '"' + (w ? ' data-chf-prix="' + esc(x.id) + '" tabindex="0"' : '') + '><span class="chf-des"><b>' + esc(x.libelle) + '</b><small>' + esc([x.fournisseur, x.date_prix ? dateFr(x.date_prix) : '', x.achat ? 'achat' : 'location'].filter(Boolean).join(' · ')) + '</small></span>' +
            '<span class="chf-cat-p">' + (x.prix_ht === null ? '<span class="chf-pale">à chiffrer</span>' : eurL(x.prix_ht) + ' / ' + esc(UNITES[x.unite] || x.unite)) + '</span>' +
            '<span class="chf-src">' + nature(x.nature) + (x.lien ? ' <a href="' + esc(x.lien) + '" target="_blank" rel="noopener noreferrer" class="chf-lien">voir</a>' : '') + '</span></div>';
        }).join('');
      }).join('') + '</div></details>';
  }

  // ================================================================== Peinture
  function peindre(pid) {
    var z = document.querySelector('.chf[data-pid="' + pid + '"]'); if (!z) return;
    var ouvert = z.querySelector('.chf-cat') && z.querySelector('.chf-cat').open;
    var hyp = z.querySelector('#chf-hyp'), notes = z.querySelector('#chf-notes');
    var brouillon = hyp && (hyp.value !== (courant(etat(pid)) || {}).hypotheses || '') ? { h: hyp.value, n: notes.value } : null;
    z.innerHTML = vueHtml(pid);
    if (ouvert && z.querySelector('.chf-cat')) z.querySelector('.chf-cat').open = true;
    if (brouillon && z.querySelector('#chf-hyp')) { z.querySelector('#chf-hyp').value = brouillon.h; z.querySelector('#chf-notes').value = brouillon.n; }
  }
  async function relire(pid) {
    try { await charger(pid); } catch (e) { var s = etat(pid); s.etat = 'erreur'; s.err = e; }
    peindre(pid);
  }
  function corps(p) {
    var s = etat(p.id); s.p = { id: p.id, nom: p.nom, slug: p.slug };
    return '<section class="chf" data-pid="' + esc(p.id) + '" aria-label="Chiffrage">' + vueHtml(p.id) + '</section>';
  }
  function apres(p) {
    var s = etat(p.id);
    if (s.etat === 'vide') { s.etat = 'charge'; relire(p.id); }
    if (!PLAN.plan && !PLAN.err) lirePlan().then(function () { peindre(p.id); }, function () { peindre(p.id); });
  }

  // ================================================================== Actions
  function pidDe(el) { var z = el && el.closest('.chf[data-pid]'); return z ? z.getAttribute('data-pid') : null; }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('.chf [data-chf]');
    if (b) { ev.preventDefault(); agir(pidDe(b), b.getAttribute('data-chf'), b); return; }
    if (ev.target.closest('.chf a, .chf input, .chf label, .chf select, .chf textarea, .chf summary')) return;
    var l = ev.target.closest('.chf [data-chf-ligne]');
    if (l && modifiable(pidDe(l))) { panneauLigne(pidDe(l), l.getAttribute('data-chf-ligne')); return; }
    var x = ev.target.closest('.chf [data-chf-prix]');
    if (x && ecriture()) panneauPrix(pidDe(x), x.getAttribute('data-chf-prix'));
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    var l = ev.target.closest && ev.target.closest('.chf [data-chf-ligne], .chf [data-chf-prix]');
    if (!l || l !== ev.target || !ecriture() || (l.hasAttribute('data-chf-ligne') && !modifiable(pidDe(l)))) return;
    ev.preventDefault();
    if (l.hasAttribute('data-chf-ligne')) panneauLigne(pidDe(l), l.getAttribute('data-chf-ligne')); else panneauPrix(pidDe(l), l.getAttribute('data-chf-prix'));
  });
  document.addEventListener('change', async function (ev) {
    var v = ev.target.closest && ev.target.closest('.chf [data-chf-version]');
    if (v) { var s = etat(pidDe(v)); s.cur = v.value; s.etat = 'charge'; peindre(pidDe(v)); relire(pidDe(v)); return; }
    var i = ev.target.closest && ev.target.closest('.chf [data-chf-inclus]');
    if (i && modifiable(pidDe(i))) {
      var pid = pidDe(i), id = i.getAttribute('data-chf-inclus');
      var r = await api.client.from('chiffrage_lignes').update({ inclus: i.checked }).eq('id', id).select('id');
      if (r.error || !r.data.length) { toast(erreurTexte(r.error || { code: '42501' })); i.checked = !i.checked; return; }
      toast(i.checked ? 'Option retenue' : 'Option écartée'); relire(pid);
    }
  });
  var survolT = null;
  document.addEventListener('mouseover', function (ev) {
    var l = ev.target.closest && ev.target.closest('.chf [data-chf-ligne]');
    var pid = l ? pidDe(l) : null, id = l ? l.getAttribute('data-chf-ligne') : null;
    clearTimeout(survolT);
    survolT = setTimeout(function () {
      Object.keys(S).forEach(function (k) {
        var s = S[k], cible = k === pid ? id : null;
        if (s.survol !== cible) { s.survol = cible; repeindrePlan(k); }
      });
    }, 60);
  });
  function repeindrePlan(pid) {
    var z = document.querySelector('.chf[data-pid="' + pid + '"] .chf-plan'); if (!z) return;
    var s = etat(pid), ch = courant(s); if (!ch) return;
    var tmp = document.createElement('div'); tmp.innerHTML = planHtml(s, ch, zoneCourante(s));
    z.replaceWith(tmp.firstChild);
  }

  async function agir(pid, act, b) {
    var s = etat(pid), ch = courant(s), c = api.client;
    if (act === 'pdf-interne' || act === 'pdf-marque') return apercuPdf(pid, act === 'pdf-marque' ? 'marque' : 'interne', b);
    if (!ecriture()) { toast('Lecture seule : modification impossible.'); return; }
    if (gele(ch) && ['ligne-nouvelle', 'recalculer', 'zone'].indexOf(act) >= 0) { toast('Chiffrage validé : dupliquez-le en nouvelle version pour le changer.'); return; }
    if (act === 'creer') return creer(pid, b);
    if (act === 'ligne-nouvelle') return panneauLigne(pid, null);
    if (act === 'prix-nouveau') return panneauPrix(pid, null);
    if (act === 'zone') return panneauZone(pid);
    if (act === 'recalculer') return recalculer(pid, b);
    if (act === 'textes') {
      var z = b.closest('.chf');
      var maj = { notes: z.querySelector('#chf-notes').value.trim() || null };
      if (!gele(ch)) maj.hypotheses = z.querySelector('#chf-hyp').value.trim() || null;
      var r = await c.from('chiffrages').update(maj).eq('id', ch.id).select('id');
      if (r.error || !r.data.length) { toast(erreurTexte(r.error || { code: '42501' })); return; }
      toast('Textes enregistrés'); ch.hypotheses = z.querySelector('#chf-hyp').value.trim(); relire(pid); return;
    }
    if (act === 'menu') {
      var items = gele(ch) ? [] : [
        { libelle: 'Actualiser les prix', sous: 'Reprend le catalogue et les Options Ainterexpo (lignes non figées)', fn: function () { actualiser(pid); } },
        { libelle: 'Recalculer depuis le plan', sous: 'Quantités des lignes reliées au plan', fn: function () { recalculer(pid); } },
        { libelle: 'Changer la zone du plan', fn: function () { panneauZone(pid); } },
        { libelle: 'Modifier l\'en-tête', sous: 'Titre et coefficient par défaut', fn: function () { panneauEntete(pid); } },
        '-'];
      items = items.concat([
        { libelle: 'Dupliquer en nouvelle version', fn: function () { dupliquer(pid); } },
        { libelle: 'Nouveau chiffrage', fn: function () { creer(pid); } },
        '-'
      ]);
      if (ch.statut === 'brouillon') items.push({ libelle: 'Passer à valider', sous: 'Prêt pour le oui de Morgan', fn: function () { statut(pid, 'a_valider'); } });
      if (ch.statut === 'a_valider' || ch.statut === 'brouillon') items.push({ libelle: 'Valider le chiffrage', sous: adminComplet() ? 'Le prix proposé peut partir, sur votre décision' : 'Réservé à l\'admin complet', desactive: !adminComplet(), fn: function () { statut(pid, 'valide'); } });
      if (ch.statut === 'valide') items.push({ libelle: 'Noter comme envoyé', sous: 'À faire après l\'envoi par Morgan', desactive: !adminComplet(), fn: function () { statut(pid, 'envoye'); } });
      if (ch.statut !== 'brouillon') items.push({ libelle: 'Repasser en brouillon', fn: function () { statut(pid, 'brouillon'); } });
      if (ch.statut !== 'archive') items.push({ libelle: 'Archiver', fn: function () { statut(pid, 'archive'); } });
      window.FLORE_UI.menuActions(b, items);
    }
  }
  async function creer(pid, b) {
    var s = etat(pid);
    var r = await api.client.from('chiffrages').insert({ partenaire_id: pid, titre: 'Chiffrage de l\'espace', version: (s.ch.reduce(function (a, x) { return Math.max(a, x.version); }, 0) || 0) + 1 }).select('id').single();
    if (r.error) { toast(erreurTexte(r.error)); return; }
    s.cur = r.data.id; toast('Chiffrage créé'); await relire(pid); panneauZone(pid);
  }
  async function dupliquer(pid) {
    var s = etat(pid), ch = courant(s);
    var r = await api.client.rpc('chiffrage_dupliquer', { p_chiffrage: ch.id });
    if (r.error) { toast(erreurTexte(r.error)); return; }
    s.cur = r.data; toast('Nouvelle version créée en brouillon'); relire(pid);
  }
  async function actualiser(pid) {
    var ch = courant(etat(pid));
    var r = await api.client.rpc('chiffrage_actualiser', { p_chiffrage: ch.id });
    if (r.error) { toast(erreurTexte(r.error)); return; }
    var n = Number(r.data) || 0;
    toast(n ? n + ' ligne' + (n > 1 ? 's' : '') + ' mise' + (n > 1 ? 's' : '') + ' à jour' : 'Prix déjà à jour'); relire(pid);
  }
  async function statut(pid, st) {
    var ch = courant(etat(pid)), m = moi();
    var maj = { statut: st };
    if (st === 'valide') {
      var T = totaux(ch, etat(pid).lignes);
      if (!(await window.FLORE_UI.confirmer(null, { texte: 'Valider ce chiffrage à ' + eur(T.prix) + ' HT ?', consequence: 'Le prix proposé pourra être présenté à la marque. Rien ne part automatiquement : l\'envoi reste votre geste.', ok: 'Valider' }))) return;
      maj.valide_par = m.email || null; maj.valide_le = new Date().toISOString();
    }
    if (st === 'brouillon') { maj.valide_par = null; maj.valide_le = null; }
    var r = await api.client.from('chiffrages').update(maj).eq('id', ch.id).select('id');
    if (r.error || !r.data.length) { toast(erreurTexte(r.error || { code: '42501' })); return; }
    toast('Statut : ' + STATUTS[st][0]); relire(pid);
  }
  // Recalcule les quantités des lignes reliées au plan (et les pourcentages), puis note la zone et la révision
  async function recalculer(pid, b) {
    var s = etat(pid), ch = courant(s), c = api.client;
    if (b) b.disabled = true;
    try {
      var plan = await lirePlan(true);
      var zone = plan && trouverZone(plan, ch.espace || {});
      if (!zone) { toast('Choisissez d\'abord la zone du plan.'); panneauZone(pid); return; }
      var maj = [];
      s.lignes.forEach(function (l) {
        var qp = quantitePlan(l, plan, zone);
        if (qp && Math.abs(qp.quantite - num(l.quantite)) > 0.004) { maj.push({ id: l.id, quantite: qp.quantite }); l.quantite = qp.quantite; }
      });
      s.lignes.forEach(function (l) {
        var cp = coutPourcent(l, s.lignes);
        if (cp !== null && (Math.abs(cp - num(l.cout_unitaire_ht)) > 0.004 || num(l.quantite) !== 1)) { maj.push({ id: l.id, cout_unitaire_ht: cp, quantite: 1 }); l.cout_unitaire_ht = cp; l.quantite = 1; }
      });
      for (var i = 0; i < maj.length; i++) {
        var u = Object.assign({}, maj[i]); delete u.id;
        var r = await c.from('chiffrage_lignes').update(u).eq('id', maj[i].id).select('id');
        if (r.error || !r.data.length) throw (r.error || { code: '42501' });
      }
      var mes = {};
      s.lignes.forEach(function (l) { var m = mesure(l.regle, plan, zone); if (m) mes[l.regle] = r2(m.brut); });
      var E = Object.assign({}, ch.espace || {}, { projet: plan.doc, projet_nom: plan.nom, rev: plan.rev, zone_id: zone.id, zone: String(zone.label), surface_m2: r2(aire(zone.pts)), calcule_le: new Date().toISOString(), mesures: mes });
      var re = await c.from('chiffrages').update({ espace: E }).eq('id', ch.id).select('id');
      if (re.error) throw re.error;
      toast(maj.length ? maj.length + ' quantité' + (maj.length > 1 ? 's' : '') + ' reprise' + (maj.length > 1 ? 's' : '') + ' du plan' : 'Quantités déjà à jour avec le plan');
    } catch (e) { toast(erreurTexte(e)); }
    finally { if (b) b.disabled = false; relire(pid); }
  }

  // ================================================================== Panneaux de saisie
  function champ(id, lib, html, aide) { return '<div class="ui-champ"><label for="' + id + '">' + lib + '</label>' + html + (aide ? '<span class="ui-aide">' + aide + '</span>' : '') + '</div>'; }
  function opts(L, v) { return L.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(v) ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); }
  function val(f, n) { var e = f.elements[n]; if (!e) return null; if (e.type === 'checkbox') return e.checked; var v = String(e.value || '').trim(); return v === '' ? null : v; }
  function nombre(v) { if (v === null || v === undefined || v === '') return null; var n = Number(String(v).replace(/\s| /g, '').replace(',', '.')); return isFinite(n) ? n : NaN; }

  function panneauLigne(pid, id) {
    var s = etat(pid), ch = courant(s); if (!ch) return;
    var l = id ? s.lignes.find(function (x) { return x.id === id; }) : null;
    var n = l || { poste: 'mobilier', unite: 'piece', quantite: 1, facteur: 1, nature: 'estime', inclus: true, optionnel: false, fige: false, regle: 'fixe', cout_unitaire_ht: 0 };
    var R = decoderRegle(n.regle);
    var catOpts = '<option value="">Saisie libre (sans catalogue)</option>' + POSTES.map(function (p) {
      var G = CAT.prix.filter(function (x) { return x.poste === p[0] && (x.actif || x.id === n.prix_id); }); if (!G.length) return '';
      return '<optgroup label="' + esc(p[1]) + '">' + G.map(function (x) {
        return '<option value="' + esc(x.id) + '"' + (x.id === n.prix_id ? ' selected' : '') + '>' + esc(x.libelle) + (x.prix_ht !== null ? ' · ' + eurL(x.prix_ht) + '/' + (UNITES[x.unite] || x.unite) : ' · à chiffrer') + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
    var h = '<form class="chf-form" novalidate>' +
      champ('chf-f-prix', 'Article du catalogue', '<select id="chf-f-prix" name="prix_id">' + catOpts + '</select>', 'Remplit le coût, l\'unité, la source, le lien et la date.') +
      champ('chf-f-des', 'Désignation', '<input id="chf-f-des" name="designation" required maxlength="200" value="' + esc(n.designation || '') + '">') +
      champ('chf-f-det', 'Détail', '<input id="chf-f-det" name="detail" maxlength="600" value="' + esc(n.detail || '') + '">') +
      '<div class="chf-f2">' + champ('chf-f-poste', 'Poste', '<select id="chf-f-poste" name="poste">' + opts(POSTES, n.poste) + '</select>') +
      champ('chf-f-zone', 'Sous-espace', '<input id="chf-f-zone" name="zone" maxlength="80" value="' + esc(n.zone || '') + '" placeholder="Accueil, cabines…">') + '</div>' +
      '<fieldset class="chf-fs"><legend>Quantité</legend>' +
      '<div class="chf-f2">' + champ('chf-f-regle', 'Calcul', '<select id="chf-f-regle" name="regle_type">' + opts(REGLES, R.type) + '</select>') +
      champ('chf-f-motif', 'Libellé cherché sur le plan (=Libellé : exact), ou %', '<input id="chf-f-motif" name="regle_motif" maxlength="60" value="' + esc(R.motif) + '" placeholder="Cabine voilage">') + '</div>' +
      '<div class="chf-f3">' + champ('chf-f-fac', 'Facteur', '<input id="chf-f-fac" name="facteur" inputmode="decimal" value="' + esc(nf(n.facteur, 3).replace(/,?0+$/, '')) + '">') +
      champ('chf-f-q', 'Quantité', '<input id="chf-f-q" name="quantite" inputmode="decimal" value="' + esc(qte(n.quantite).replace(/ /g, '')) + '">') +
      champ('chf-f-u', 'Unité', '<select id="chf-f-u" name="unite">' + opts(Object.keys(UNITES).map(function (k) { return [k, UNITES[k]]; }), n.unite) + '</select>') + '</div>' +
      '<p class="chf-apercu-q" aria-live="polite"></p></fieldset>' +
      '<fieldset class="chf-fs"><legend>Coût pour FLORE</legend>' +
      '<div class="chf-f2">' + champ('chf-f-cu', 'Coût unitaire HT (€)', '<input id="chf-f-cu" name="cout_unitaire_ht" inputmode="decimal" value="' + esc(String(num(n.cout_unitaire_ht)).replace('.', ',')) + '">') +
      champ('chf-f-nat', 'Nature du prix', '<select id="chf-f-nat" name="nature">' + opts(Object.keys(NATURES).map(function (k) { return [k, NATURES[k][0]]; }), n.nature) + '</select>') + '</div>' +
      champ('chf-f-src', 'Source', '<input id="chf-f-src" name="source" maxlength="300" value="' + esc(n.source || '') + '" placeholder="Devis n°, page, catalogue…">') +
      '<div class="chf-f2">' + champ('chf-f-lien', 'Lien (https)', '<input id="chf-f-lien" name="lien" type="url" maxlength="600" value="' + esc(n.lien || '') + '">') +
      champ('chf-f-date', 'Date du prix', '<input id="chf-f-date" name="date_prix" type="date" value="' + esc(n.date_prix || '') + '">') + '</div>' +
      '<label class="chf-coche"><input type="checkbox" name="fige"' + (n.fige ? ' checked' : '') + '> Garder ce coût à l\'actualisation des prix</label></fieldset>' +
      '<fieldset class="chf-fs"><legend>Prix proposé à la marque</legend>' +
      '<div class="chf-f2">' + champ('chf-f-coef', 'Coefficient', '<input id="chf-f-coef" name="coef" inputmode="decimal" value="' + (n.coef !== null && n.coef !== undefined ? esc(String(n.coef).replace('.', ',')) : '') + '" placeholder="' + esc(nf(ch.coef_defaut, 2)) + ' (défaut)">', 'Vide : celui du chiffrage. 0 : offert.') +
      champ('chf-f-pu', 'Ou prix unitaire imposé HT (€)', '<input id="chf-f-pu" name="prix_unitaire_ht" inputmode="decimal" value="' + (n.prix_unitaire_ht !== null && n.prix_unitaire_ht !== undefined ? esc(String(n.prix_unitaire_ht).replace('.', ',')) : '') + '">') + '</div>' +
      '<label class="chf-coche"><input type="checkbox" name="optionnel"' + (n.optionnel ? ' checked' : '') + '> En option</label>' +
      '<label class="chf-coche"><input type="checkbox" name="inclus"' + (n.inclus ? ' checked' : '') + '> Option retenue (comptée dans le total)</label></fieldset>' +
      champ('chf-f-note', 'Note interne', '<textarea id="chf-f-note" name="note" rows="3" maxlength="1000">' + esc(n.note || '') + '</textarea>') +
      '<p class="chf-f-err msg erreur" hidden></p></form>';
    var pied = '<div class="chf-pied">' + (l ? '<button type="button" class="ui-btn ui-btn-danger" data-chf-suppr>Supprimer</button>' : '<span></span>') +
      '<span class="chf-pied-d"><button type="button" class="ui-btn" data-chf-annuler>Annuler</button><button type="button" class="ui-btn ui-btn-principal" data-chf-ok>' + (l ? 'Enregistrer' : 'Ajouter la ligne') + '</button></span></div>';
    var corpsP = window.FLORE_UI.panneau.ouvrir({ titre: l ? 'Ligne de chiffrage' : 'Nouvelle ligne', contenu: h, pied: pied });
    var f = corpsP.querySelector('form'), aside = corpsP.closest('aside') || document;
    var majApercu = function () {
      var t = f.elements.regle_type.value, ap = f.querySelector('.chf-apercu-q');
      f.elements.regle_motif.disabled = ['compte', 'surface_de', 'longueur', 'perimetre', 'pourcent'].indexOf(t) < 0;
      var zone = PLAN.plan ? trouverZone(PLAN.plan, ch.espace || {}) : null;
      if (t === 'fixe') { ap.textContent = ''; return; }
      if (t === 'pourcent') { var p = nombre(f.elements.regle_motif.value); ap.textContent = isFinite(p) && p !== null ? 'Coût = ' + nf(p, 1) + ' % des autres coûts de base, soit ' + eur(coutPourcent({ id: n.id, regle: 'pourcent:' + p }, s.lignes)) + ' aujourd\'hui.' : 'Indiquez le pourcentage.'; return; }
      if (!zone) { ap.textContent = PLAN.err ? 'Plan illisible : la quantité restera celle saisie.' : 'Choisissez la zone du plan pour calculer la quantité.'; return; }
      var regle = t + (f.elements.regle_motif.disabled ? '' : ':' + f.elements.regle_motif.value.trim());
      var m = mesure(regle, PLAN.plan, zone);
      if (!m) { ap.textContent = 'Indiquez le libellé à chercher (2 caractères au moins).'; return; }
      var fac = nombre(f.elements.facteur.value); fac = isFinite(fac) && fac !== null ? fac : 1;
      var q = arrondir(m.brut * fac, f.elements.unite.value);
      ap.textContent = 'Le plan donne ' + nf(m.brut, 2) + (t === 'compte' ? ' objet' + (m.brut > 1 ? 's' : '') : '') + (fac !== 1 ? ' × ' + nf(fac, 3).replace(/,?0+$/, '') : '') + ' = ' + qteU(q, f.elements.unite.value) + '.';
      f.elements.quantite.value = qte(q).replace(/ /g, '');
    };
    ['regle_type', 'regle_motif', 'facteur', 'unite'].forEach(function (k) { f.elements[k].addEventListener('input', majApercu); f.elements[k].addEventListener('change', majApercu); });
    f.elements.prix_id.addEventListener('change', function () {
      var x = CAT.prix.find(function (p) { return p.id === f.elements.prix_id.value; }); if (!x) return;
      if (!f.elements.designation.value.trim()) f.elements.designation.value = x.libelle;
      if (x.detail && !f.elements.detail.value.trim()) f.elements.detail.value = x.detail;
      f.elements.poste.value = x.poste; f.elements.unite.value = x.unite;
      if (x.prix_ht !== null) f.elements.cout_unitaire_ht.value = String(x.prix_ht).replace('.', ',');
      f.elements.nature.value = x.nature; f.elements.source.value = x.source || ''; f.elements.lien.value = x.lien || ''; f.elements.date_prix.value = x.date_prix || '';
      majApercu();
    });
    majApercu();
    var pd = aside.querySelector('.ui-panneau-pied') || corpsP.parentNode;
    pd.querySelector('[data-chf-annuler]').addEventListener('click', function () { window.FLORE_UI.panneau.fermer(); });
    if (l) pd.querySelector('[data-chf-suppr]').addEventListener('click', async function (ev) {
      if (!(await window.FLORE_UI.confirmer(ev.currentTarget, { texte: 'Supprimer « ' + l.designation + ' » ?', consequence: 'La ligne sort du chiffrage. Le catalogue n\'est pas touché.', ok: 'Supprimer' }))) return;
      var r = await api.client.from('chiffrage_lignes').delete().eq('id', l.id).select('id');
      if (r.error || !r.data.length) { toast(erreurTexte(r.error || { code: '42501' })); return; }
      window.FLORE_UI.panneau.fermer(); toast('Ligne supprimée'); apresModif(pid);
    });
    pd.querySelector('[data-chf-ok]').addEventListener('click', async function (ev) {
      var bt = ev.currentTarget, err = f.querySelector('.chf-f-err');
      var t = f.elements.regle_type.value, motif = (f.elements.regle_motif.value || '').trim();
      var row = {
        prix_id: val(f, 'prix_id'), designation: val(f, 'designation'), detail: val(f, 'detail'), poste: val(f, 'poste'), zone: val(f, 'zone'),
        regle: t === 'fixe' ? 'fixe' : t === 'surface' || t === 'paravents' ? t : t + ':' + motif,
        facteur: nombre(f.elements.facteur.value), quantite: nombre(f.elements.quantite.value), unite: val(f, 'unite'),
        cout_unitaire_ht: nombre(f.elements.cout_unitaire_ht.value), nature: val(f, 'nature'), source: val(f, 'source'), lien: val(f, 'lien'), date_prix: val(f, 'date_prix'),
        fige: val(f, 'fige'), coef: nombre(f.elements.coef.value), prix_unitaire_ht: nombre(f.elements.prix_unitaire_ht.value),
        optionnel: val(f, 'optionnel'), inclus: val(f, 'inclus'), note: val(f, 'note')
      };
      var pb = [];
      if (!row.designation || row.designation.length < 2) pb.push('la désignation');
      ['facteur', 'quantite', 'cout_unitaire_ht', 'coef', 'prix_unitaire_ht'].forEach(function (k) { if (Number.isNaN(row[k]) || (row[k] !== null && row[k] < 0)) pb.push(k === 'cout_unitaire_ht' ? 'le coût unitaire' : k === 'prix_unitaire_ht' ? 'le prix imposé' : 'le ' + k.replace('_', ' ')); });
      if (row.lien && !/^https:\/\//.test(row.lien)) pb.push('le lien (https seulement)');
      if (['compte', 'surface_de', 'longueur', 'perimetre'].indexOf(t) >= 0 && motif.length < 2) pb.push('le libellé cherché sur le plan');
      if (t === 'pourcent' && !/^[0-9]{1,2}(\.[0-9])?$/.test(motif.replace(',', '.'))) pb.push('le pourcentage (0 à 99,9)');
      if (pb.length) { err.hidden = false; err.textContent = 'À corriger : ' + pb.join(', ') + '.'; return; }
      if (t === 'pourcent') { row.regle = 'pourcent:' + motif.replace(',', '.'); row.quantite = 1; row.cout_unitaire_ht = coutPourcent({ id: l && l.id, regle: row.regle }, s.lignes); }
      if (row.facteur === null) row.facteur = 1;
      if (row.quantite === null) row.quantite = 0;
      if (row.cout_unitaire_ht === null) row.cout_unitaire_ht = 0;
      bt.disabled = true;
      var r = l ? await api.client.from('chiffrage_lignes').update(row).eq('id', l.id).select('id')
        : await api.client.from('chiffrage_lignes').insert(Object.assign({ chiffrage_id: ch.id, ordre: (s.lignes.reduce(function (a, x) { return Math.max(a, x.ordre || 0); }, 0) || 0) + 10 }, row)).select('id');
      bt.disabled = false;
      if (r.error || !r.data.length) { err.hidden = false; err.textContent = erreurTexte(r.error || { code: '42501' }); return; }
      window.FLORE_UI.panneau.fermer(); toast(l ? 'Ligne enregistrée' : 'Ligne ajoutée'); apresModif(pid);
    });
  }
  // Après une modification : les lignes « pourcent » suivent les autres coûts
  async function apresModif(pid) {
    await charger(pid).catch(function () {});
    var s = etat(pid);
    for (var i = 0; i < s.lignes.length; i++) {
      var l = s.lignes[i], cp = coutPourcent(l, s.lignes);
      if (cp !== null && Math.abs(cp - num(l.cout_unitaire_ht)) > 0.004) await api.client.from('chiffrage_lignes').update({ cout_unitaire_ht: cp, quantite: 1 }).eq('id', l.id);
    }
    relire(pid);
  }
  function panneauZone(pid) {
    var s = etat(pid), ch = courant(s); if (!ch) return;
    var corpsP = window.FLORE_UI.panneau.ouvrir({ titre: 'Zone du plan', contenu: '<p class="chf-pale">Lecture du plan maître…</p>' });
    lirePlan().then(function (plan) {
      var Z = zonesDuPlan(plan), E = ch.espace || {};
      corpsP.innerHTML = '<p>Plan « ' + esc(plan.nom) + ' », révision ' + esc(plan.rev) + '. La zone donne la surface et délimite les objets comptés.</p>' +
        '<div class="ui-champ"><label for="chf-zq">Chercher une zone</label><input id="chf-zq" type="search" placeholder="Bien-être, Schär, scène…" autocomplete="off"></div>' +
        '<ul class="chf-zones">' + Z.map(function (z) {
          return '<li><button type="button" class="chf-zone' + (z.id === E.zone_id ? ' chf-zone-on' : '') + '" data-z="' + esc(z.id) + '" data-n="' + esc(norm(z.label)) + '"><b>' + esc(z.label.slice(0, 90)) + '</b><small>' + nf(z.surface, 1) + ' m²</small></button></li>';
        }).join('') + '</ul>';
      corpsP.querySelector('#chf-zq').addEventListener('input', function (ev) {
        var q = norm(ev.target.value);
        corpsP.querySelectorAll('[data-z]').forEach(function (b) { b.parentNode.hidden = q && b.getAttribute('data-n').indexOf(q) < 0; });
      });
      corpsP.addEventListener('click', async function (ev) {
        var b = ev.target.closest('[data-z]'); if (!b) return;
        var z = Z.find(function (x) { return x.id === b.getAttribute('data-z'); });
        var nv = Object.assign({}, E, { projet: plan.doc, projet_nom: plan.nom, rev: plan.rev, zone_id: z.id, zone: z.label, surface_m2: r2(z.surface) });
        var r = await api.client.from('chiffrages').update({ espace: nv }).eq('id', ch.id).select('id');
        if (r.error || !r.data.length) { toast(erreurTexte(r.error || { code: '42501' })); return; }
        window.FLORE_UI.panneau.fermer(); toast('Zone choisie : ' + z.label.slice(0, 60)); ch.espace = nv; recalculer(pid);
      });
    }, function (e) { corpsP.innerHTML = '<p class="msg erreur">Plan illisible. ' + esc(erreurTexte(e)) + '</p>'; });
  }
  function panneauEntete(pid) {
    var ch = courant(etat(pid)); if (!ch) return;
    var h = '<form class="chf-form" novalidate>' + champ('chf-e-t', 'Titre', '<input id="chf-e-t" name="titre" maxlength="160" value="' + esc(ch.titre) + '">') +
      champ('chf-e-c', 'Coefficient par défaut', '<input id="chf-e-c" name="coef" inputmode="decimal" value="' + esc(String(ch.coef_defaut).replace('.', ',')) + '">', 'Prix proposé = coût × coefficient (entre 1 et 5). 1,25 : marge de 20 % du prix.') +
      '<p class="chf-f-err msg erreur" hidden></p></form>';
    var corpsP = window.FLORE_UI.panneau.ouvrir({ titre: 'En-tête du chiffrage', contenu: h, pied: '<div class="chf-pied"><span></span><span class="chf-pied-d"><button type="button" class="ui-btn" data-chf-annuler>Annuler</button><button type="button" class="ui-btn ui-btn-principal" data-chf-ok>Enregistrer</button></span></div>' });
    var f = corpsP.querySelector('form'), pd = (corpsP.closest('aside') || document).querySelector('.ui-panneau-pied');
    pd.querySelector('[data-chf-annuler]').addEventListener('click', function () { window.FLORE_UI.panneau.fermer(); });
    pd.querySelector('[data-chf-ok]').addEventListener('click', async function () {
      var t = val(f, 'titre'), c = nombre(f.elements.coef.value), err = f.querySelector('.chf-f-err');
      if (!t || t.length < 2 || !isFinite(c) || c === null || c < 1 || c > 5) { err.hidden = false; err.textContent = 'Titre de 2 caractères au moins, coefficient entre 1 et 5.'; return; }
      var r = await api.client.from('chiffrages').update({ titre: t, coef_defaut: c }).eq('id', ch.id).select('id');
      if (r.error || !r.data.length) { err.hidden = false; err.textContent = erreurTexte(r.error || { code: '42501' }); return; }
      window.FLORE_UI.panneau.fermer(); toast('En-tête enregistré'); relire(pid);
    });
  }
  function codeDe(t) { return norm(t).replace(/ /g, '_').slice(0, 48) + '_' + Date.now().toString(36).slice(-4); }
  function panneauPrix(pid, id) {
    var x = id ? CAT.prix.find(function (p) { return p.id === id; }) : null;
    var n = x || { poste: 'mobilier', unite: 'piece', nature: 'public', actif: true, achat: false };
    var h = '<form class="chf-form" novalidate>' + champ('chf-p-l', 'Article', '<input id="chf-p-l" name="libelle" maxlength="200" value="' + esc(n.libelle || '') + '">') +
      champ('chf-p-d', 'Détail (dimensions, matière, norme)', '<input id="chf-p-d" name="detail" maxlength="600" value="' + esc(n.detail || '') + '">') +
      '<div class="chf-f3">' + champ('chf-p-po', 'Poste', '<select id="chf-p-po" name="poste">' + opts(POSTES, n.poste) + '</select>') +
      champ('chf-p-px', 'Prix HT (€)', '<input id="chf-p-px" name="prix_ht" inputmode="decimal" value="' + (n.prix_ht !== null && n.prix_ht !== undefined ? esc(String(n.prix_ht).replace('.', ',')) : '') + '">') +
      champ('chf-p-u', 'Par', '<select id="chf-p-u" name="unite">' + opts(Object.keys(UNITES).map(function (k) { return [k, UNITES[k]]; }), n.unite) + '</select>') + '</div>' +
      '<div class="chf-f2">' + champ('chf-p-f', 'Fournisseur', '<input id="chf-p-f" name="fournisseur" maxlength="120" value="' + esc(n.fournisseur || '') + '">') +
      champ('chf-p-n', 'Nature', '<select id="chf-p-n" name="nature">' + opts([['devis', 'Devis'], ['grille', 'Grille du site'], ['public', 'Prix public'], ['estime', 'Estimé']], n.nature) + '</select>') + '</div>' +
      champ('chf-p-s', 'Source', '<input id="chf-p-s" name="source" maxlength="300" value="' + esc(n.source || '') + '">') +
      '<div class="chf-f2">' + champ('chf-p-li', 'Lien (https)', '<input id="chf-p-li" name="lien" type="url" maxlength="600" value="' + esc(n.lien || '') + '">') +
      champ('chf-p-da', 'Date du prix', '<input id="chf-p-da" name="date_prix" type="date" value="' + esc(n.date_prix || aujourdhui()) + '">') + '</div>' +
      '<label class="chf-coche"><input type="checkbox" name="achat"' + (n.achat ? ' checked' : '') + '> Achat (reste après le festival), sinon location</label>' +
      '<label class="chf-coche"><input type="checkbox" name="actif"' + (n.actif ? ' checked' : '') + '> Proposé dans les lignes</label>' +
      champ('chf-p-no', 'Note', '<textarea id="chf-p-no" name="note" rows="3" maxlength="1000">' + esc(n.note || '') + '</textarea>') +
      (n.ainterexpo_code ? '<p class="chf-pale">Relié à l\'option Ainterexpo « ' + esc(n.ainterexpo_code) + ' » : le prix suit le site à chaque actualisation.</p>' : '') +
      '<p class="chf-f-err msg erreur" hidden></p></form>';
    var corpsP = window.FLORE_UI.panneau.ouvrir({ titre: x ? 'Prix du catalogue' : 'Nouveau prix', contenu: h, pied: '<div class="chf-pied"><span></span><span class="chf-pied-d"><button type="button" class="ui-btn" data-chf-annuler>Annuler</button><button type="button" class="ui-btn ui-btn-principal" data-chf-ok>Enregistrer</button></span></div>' });
    var f = corpsP.querySelector('form'), pd = (corpsP.closest('aside') || document).querySelector('.ui-panneau-pied');
    pd.querySelector('[data-chf-annuler]').addEventListener('click', function () { window.FLORE_UI.panneau.fermer(); });
    pd.querySelector('[data-chf-ok]').addEventListener('click', async function () {
      var err = f.querySelector('.chf-f-err');
      var row = { libelle: val(f, 'libelle'), detail: val(f, 'detail'), poste: val(f, 'poste'), prix_ht: nombre(f.elements.prix_ht.value), unite: val(f, 'unite'),
        fournisseur: val(f, 'fournisseur'), nature: val(f, 'nature'), source: val(f, 'source'), lien: val(f, 'lien'), date_prix: val(f, 'date_prix'),
        achat: val(f, 'achat'), actif: val(f, 'actif'), note: val(f, 'note') };
      if (!row.libelle || row.libelle.length < 2 || Number.isNaN(row.prix_ht) || (row.prix_ht !== null && row.prix_ht < 0) || (row.lien && !/^https:\/\//.test(row.lien))) {
        err.hidden = false; err.textContent = 'Article de 2 caractères au moins, prix positif, lien en https.'; return;
      }
      var r = x ? await api.client.from('chiffrage_prix').update(row).eq('id', x.id).select('id')
        : await api.client.from('chiffrage_prix').insert(Object.assign({ code: codeDe(row.libelle) }, row)).select('id');
      if (r.error || !r.data.length) { err.hidden = false; err.textContent = erreurTexte(r.error || { code: '42501' }); return; }
      window.FLORE_UI.panneau.fermer(); toast('Prix enregistré. « Actualiser les prix » le reporte dans les lignes reliées.'); relire(pid);
    });
  }

  // ================================================================== PDF (aperçu dans la visionneuse, jamais envoyé)
  // Empreintes : si le fichier extérieur change d'un seul octet, le navigateur le refuse
  var EMPREINTES = { 'jspdf.umd.min.js': 'sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk', 'jspdf.plugin.autotable.min.js': 'sha384-fCAW/rDWORTbQXSiB7mOg0QtQ5c+r0f544y6XoKjuVva0nMBlCpNUjiFeG5iMdS3' };
  function chargerScript(src) {
    chargerScript.cache = chargerScript.cache || {};
    if (!chargerScript.cache[src]) chargerScript.cache[src] = new Promise(function (ok, ko) {
      var s = document.createElement('script'); s.src = src; s.integrity = EMPREINTES[src.split('/').pop()] || ''; s.crossOrigin = 'anonymous'; s.onload = ok;
      s.onerror = function () { delete chargerScript.cache[src]; ko(new Error('Bibliothèque PDF indisponible. Vérifiez votre connexion.')); };
      document.head.appendChild(s);
    });
    return chargerScript.cache[src];
  }
  function enBase64(buf) { var o = new Uint8Array(buf), s = '', pas = 0x8000; for (var i = 0; i < o.length; i += pas) s += String.fromCharCode.apply(null, o.subarray(i, i + pas)); return btoa(s); }
  var ressources = null;
  function preparer() {
    if (ressources) return ressources;
    var lire = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error('Police indisponible'); return r.arrayBuffer(); }); };
    ressources = Promise.all([
      chargerScript(LIBS.jspdf).then(function () { return chargerScript(LIBS.autotable); }),
      lire('assets/fonts/Inter-Regular.ttf?v=' + VERSION_POLICES).then(enBase64),
      lire('assets/fonts/Inter-Bold.ttf?v=' + VERSION_POLICES).then(enBase64),
      fetch('assets/logo-flore-blanc.png').then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) {
        return b ? new Promise(function (ok) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = function () { ok(null); }; f.readAsDataURL(b); }) : null;
      }).catch(function () { return null; })
    ]).then(function (r) { return { regulier: r[1], gras: r[2], logo: r[3] }; });
    ressources.catch(function () { ressources = null; });
    return ressources;
  }
  function txt(s) {
    s = String(s == null ? '' : s).normalize('NFC').replace(/[  ]/g, ' ').replace(/[‘’]/g, '\'').replace(/\s[–—]\s/g, ', ').replace(/[–—]/g, '-');
    return s.replace(/[^\n\x20-\x7e\xa0-ſ“”…€•²]/g, '');
  }
  var MARINE = [22, 54, 87], TEXTE = [20, 24, 29], DOUX = [74, 82, 92], TRAIT = [226, 226, 220], ZONE = [238, 243, 248], PAPIER_G = [248, 248, 246];
  async function apercuPdf(pid, mode, b) {
    var s = etat(pid), ch = courant(s); if (!ch) return;
    if (b) b.disabled = true;
    try {
      var R = await preparer();
      var blob = construirePdf(R, s, ch, mode);
      var nom = 'chiffrage-' + (s.p && s.p.slug ? s.p.slug : 'partenaire') + '-v' + ch.version + (mode === 'marque' ? '-marque' : '-interne') + '.pdf';
      var u = URL.createObjectURL(blob);
      window.FLORE_UI.visionneuse.ouvrir({ titre: nom, elements: [{ titre: (mode === 'marque' ? 'Version pour la marque' : 'Version interne') + ' · ' + ch.titre,
        sous: mode === 'marque' ? (ch.statut === 'valide' || ch.statut === 'envoye' ? 'Validé, rien n\'est envoyé d\'ici' : 'Projet non validé, rien n\'est envoyé') : 'Coûts, sources et marge : ne jamais transmettre',
        format: 'application/pdf', nom: nom, url: async function () { return u; } }] });
      setTimeout(function () { try { URL.revokeObjectURL(u); } catch (e) { /* rien */ } }, 30 * 60000);
    } catch (e) { toast(e && e.message ? e.message : 'Aperçu impossible.'); }
    finally { if (b) b.disabled = false; }
  }
  function construirePdf(R, s, ch, mode) {
    var jsPDF = window.jspdf.jsPDF, d = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'p' });
    d.addFileToVFS('Inter-Regular.ttf', R.regulier); d.addFont('Inter-Regular.ttf', 'Inter', 'normal');
    d.addFileToVFS('Inter-Bold.ttf', R.gras); d.addFont('Inter-Bold.ttf', 'Inter', 'bold');
    var marque = mode === 'marque', valide = ch.statut === 'valide' || ch.statut === 'envoye';
    var W = 210, M = 14, T = totaux(ch, s.lignes), E = ch.espace || {}, nomP = (s.p && s.p.nom) || '';
    // Bandeau marine
    d.setFillColor.apply(d, MARINE); d.rect(0, 0, W, 26, 'F');
    if (R.logo) try { d.addImage(R.logo, 'PNG', M, 8.5, 23, 10); } catch (e) { /* sans logo */ }
    d.setFont('Inter', 'bold'); d.setFontSize(9); d.setTextColor(255, 255, 255);
    d.text(txt(marque ? 'PROPOSITION DE CHIFFRAGE' : 'CHIFFRAGE INTERNE'), W - M, 12, { align: 'right' });
    d.setFont('Inter', 'normal'); d.setFontSize(8);
    d.text(txt('FLORE 2027 · samedi 17 avril 2027 · Ainterexpo, Bourg-en-Bresse'), W - M, 17.5, { align: 'right' });
    var y = 38;
    d.setTextColor.apply(d, TEXTE); d.setFont('Inter', 'bold'); d.setFontSize(17);
    d.text(txt(ch.titre), M, y);
    y += 6.5; d.setFont('Inter', 'normal'); d.setFontSize(9.5); d.setTextColor.apply(d, DOUX);
    var sous = [nomP ? (marque ? 'Pour ' : '') + nomP : '', 'version ' + ch.version, 'établi le ' + dateFr(ch.maj_le)].filter(Boolean).join(' · ');
    d.text(txt(sous), M, y);
    if (E.zone) { y += 5; d.text(txt('Espace : ' + E.zone + (E.surface_m2 ? ' · ' + nf(E.surface_m2, 1) + ' m² au plan' : '')), M, y); }
    y += 7;
    // Cartouches de montants
    var cases = marque ? [['Total HT', eur(T.prix)], T.options ? ['Dont options retenues', eur(T.prix_options)] : null, ['Montants', 'hors taxes']].filter(Boolean)
      : [['Coût pour FLORE', eur(T.cout)], ['Prix proposé', eur(T.prix)], ['Marge', eur(T.marge) + ' · ' + pct(T.marge, T.prix) + ' %'], ['Coût sourcé', pct(T.source, T.cout) + ' %']];
    var cw = (W - 2 * M - (cases.length - 1) * 4) / cases.length;
    cases.forEach(function (c, i) {
      var x = M + i * (cw + 4);
      d.setDrawColor.apply(d, TRAIT); d.setFillColor.apply(d, i === (marque ? 0 : 1) ? ZONE : PAPIER_G); d.roundedRect(x, y, cw, 17, 1.5, 1.5, 'FD');
      d.setFont('Inter', 'normal'); d.setFontSize(7.5); d.setTextColor.apply(d, DOUX); d.text(txt(c[0].toUpperCase()), x + 4, y + 6);
      d.setFont('Inter', 'bold'); d.setFontSize(12.5); d.setTextColor.apply(d, i === (marque ? 0 : 1) ? MARINE : TEXTE); d.text(txt(c[1]), x + 4, y + 13);
    });
    y += 24;
    var lignesTable = function (options) {
      var body = [];
      POSTES.forEach(function (p) {
        var G = s.lignes.filter(function (l) { return l.poste === p[0] && !!l.optionnel === options && (!marque || compte(l) || options); }); if (!G.length) return;
        var sc = 0, sp = 0; G.forEach(function (l) { if (compte(l)) { sc += coutLigne(l); sp += prixLigne(l, ch); } });
        body.push(marque ? [{ content: txt(p[1]), colSpan: 3, styles: { fontStyle: 'bold', fillColor: ZONE, textColor: MARINE } }, { content: txt(options ? '' : eur(sp)), styles: { fontStyle: 'bold', fillColor: ZONE, textColor: MARINE, halign: 'right' } }]
          : [{ content: txt(p[1]), colSpan: 3, styles: { fontStyle: 'bold', fillColor: ZONE, textColor: MARINE } }, { content: txt(eur(sc)), styles: { fontStyle: 'bold', fillColor: ZONE, textColor: MARINE, halign: 'right' } }, { content: '', styles: { fillColor: ZONE } }, { content: txt(eur(sp)), styles: { fontStyle: 'bold', fillColor: ZONE, textColor: MARINE, halign: 'right' } }, { content: '', styles: { fillColor: ZONE } }]);
        G.forEach(function (l) {
          var des = txt(l.designation + (l.detail ? '\n' + l.detail : '') + (options && !l.inclus ? '\n(non retenue)' : options ? '\n(retenue)' : ''));
          var q = txt(qteU(l.quantite, l.unite));
          if (marque) body.push([des, q, txt(eurL(prixUnitaire(l, ch))), txt(eur(prixLigne(l, ch)))]);
          else {
            var pr = l.prix_id && CAT.prix.find(function (x) { return x.id === l.prix_id; });
            var src = [(NATURES[l.nature] || NATURES.estime)[0], pr && pr.fournisseur, l.date_prix ? dateFr(l.date_prix) : ''].filter(Boolean).join(' · ');
            body.push([des, q, txt(eurL(l.cout_unitaire_ht)), txt(eur(coutLigne(l))), txt(l.prix_unitaire_ht !== null && l.prix_unitaire_ht !== undefined ? 'prix' : nf(l.coef !== null && l.coef !== undefined ? l.coef : ch.coef_defaut, 2)), txt(eur(prixLigne(l, ch))), txt(src)]);
          }
        });
      });
      return body;
    };
    var table = function (titre, options) {
      var body = lignesTable(options); if (!body.length) return;
      if (y > 250) { d.addPage(); y = 20; }
      d.setFont('Inter', 'bold'); d.setFontSize(10.5); d.setTextColor.apply(d, TEXTE); d.text(txt(titre), M, y); y += 2.5;
      var head = marque ? [['Prestation', 'Quantité', 'Prix unitaire HT', 'Total HT']] : [['Désignation', 'Qté', 'Coût u. HT', 'Coût HT', 'Coef.', 'Prix HT', 'Source']];
      var foot = options ? null : marque ? [[{ content: 'Total HT', colSpan: 3 }, { content: txt(eur(T.prix_base)), styles: { halign: 'right' } }]]
        : [[{ content: 'Total de base', colSpan: 3 }, { content: txt(eur(T.cout_base)), styles: { halign: 'right' } }, '', { content: txt(eur(T.prix_base)), styles: { halign: 'right' } }, '']];
      d.autoTable({
        startY: y, head: head, body: body, foot: foot || undefined, showFoot: 'lastPage', margin: { left: M, right: M, top: 18, bottom: 18 },
        theme: 'grid', styles: { font: 'Inter', fontSize: 8.2, cellPadding: 1.8, textColor: TEXTE, lineColor: TRAIT, lineWidth: 0.2, valign: 'top' },
        headStyles: { font: 'Inter', fontStyle: 'bold', fillColor: MARINE, textColor: [255, 255, 255], fontSize: 7.8 },
        footStyles: { font: 'Inter', fontStyle: 'bold', fillColor: [255, 255, 255], textColor: MARINE, fontSize: 9 },
        columnStyles: marque ? { 0: { cellWidth: 104 }, 1: { cellWidth: 22, halign: 'right' }, 2: { cellWidth: 28, halign: 'right' }, 3: { cellWidth: 28, halign: 'right' } }
          : { 0: { cellWidth: 53 }, 1: { cellWidth: 20, halign: 'right' }, 2: { cellWidth: 19, halign: 'right' }, 3: { cellWidth: 19, halign: 'right' }, 4: { cellWidth: 11, halign: 'right' }, 5: { cellWidth: 20, halign: 'right' }, 6: { cellWidth: 40, fontSize: 7, textColor: DOUX } }
      });
      y = d.lastAutoTable.finalY + 8;
    };
    table(marque ? 'Détail de la proposition' : 'Détail ligne par ligne', false);
    if (T.options) table(marque ? 'Options (comptées si retenues)' : 'Options', true);
    if (T.options && T.prix_options) {
      d.setFont('Inter', 'bold'); d.setFontSize(10); d.setTextColor.apply(d, MARINE);
      d.text(txt((marque ? 'Total HT avec les options retenues : ' + eur(T.prix) : 'Total avec options retenues : coût ' + eur(T.cout) + ', prix ' + eur(T.prix))), M, y); y += 8;
    }
    var bloc = function (titre, texte) {
      var L = String(texte || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean); if (!L.length) return;
      if (y > 255) { d.addPage(); y = 20; }
      d.setFont('Inter', 'bold'); d.setFontSize(10.5); d.setTextColor.apply(d, TEXTE); d.text(txt(titre), M, y); y += 5;
      d.setFont('Inter', 'normal'); d.setFontSize(8.6); d.setTextColor.apply(d, DOUX);
      L.forEach(function (x) {
        var w = d.splitTextToSize(txt(x), W - 2 * M - 5);
        if (y + w.length * 4 > 280) { d.addPage(); y = 20; }
        d.text('•', M, y); d.text(w, M + 4, y); y += w.length * 4 + 1.2;
      });
      y += 4;
    };
    bloc('Hypothèses', ch.hypotheses);
    if (!marque) {
      bloc('Notes internes', ch.notes);
      var sources = [];
      s.lignes.forEach(function (l) { if (l.source || l.lien) { var k = (l.source || '') + '|' + (l.lien || ''); if (sources.indexOf(k) < 0) sources.push(k); } });
      if (sources.length) bloc('Sources des prix', sources.map(function (k) { var x = k.split('|'); return x[0] + (x[1] ? ' : ' + x[1] : ''); }).join('\n'));
    }
    // Pied de page et filigrane
    var n = d.getNumberOfPages();
    for (var i = 1; i <= n; i++) {
      d.setPage(i);
      if (marque && !valide) {
        // Filigrane transparent : le texte du tableau reste lisible dessous
        var gs = d.GState ? new d.GState({ opacity: 0.13 }) : null;
        if (gs) d.setGState(gs);
        d.setTextColor(176, 74, 32); d.setFont('Inter', 'bold'); d.setFontSize(46);
        d.text('PROJET NON VALIDÉ', W / 2, 170, { align: 'center', angle: 35 });
        if (gs) d.setGState(new d.GState({ opacity: 1 }));
      }
      d.setDrawColor.apply(d, TRAIT); d.line(M, 284, W - M, 284);
      d.setFont('Inter', 'normal'); d.setFontSize(7.2); d.setTextColor.apply(d, DOUX);
      d.text(txt(marque ? 'Montants hors taxes, TVA en sus au taux en vigueur à la facturation.' : 'Document interne : coûts, sources et marge. Ne jamais transmettre à la marque.'), M, 287);
      if (marque) d.text(txt('Estimation à confirmer sur devis définitifs.'), M, 291);
      d.text(txt('Association MG Entertainment · FLORE 2027 · page ' + i + ' sur ' + n), W - M, 287, { align: 'right' });
    }
    return d.output('blob');
  }

  // ================================================================== Interface avec la fiche partenaire
  window.QG_CHIFFRAGE = {
    visible: function () { return lecture(); },
    titre: function () { return 'Chiffrage'; },
    corps: corps,
    apres: apres,
    relire: function (pid) { return relire(pid); }
  };
})();
