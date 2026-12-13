// FLORE 2027 · QG · Implantation en vigueur : une seule source pour les 4 vues de l'onglet Plan
// ImplantCAD est la source. Le projet désigné « plan en vigueur » est publié à chaque enregistrement dans la table
// implantation (objets du plan) et, dans la même transaction, dans emplacements (implantation_publier, migration
// qg_implantation de flore-exposants). Plan FLORE 2027, Scène 3D et Emplacements lisent cette source et suivent
// ses changements en direct. Ce module donne aussi la légende commune, la bande « même implantation » en tête
// de chaque vue et les liens d'une vue à l'autre (et vers la fiche de la structure dans l'onglet Exposants).
// Zones d'accès (accréditations) : dessinées dans ImplantCAD (zones « Accès · … », code stable), publiées avec le plan
// dans la table zones (code, libellé, couleur, géométrie), lue aussi par Invitations et accréditations.
// La base décide des droits (RLS) ; ce fichier ne contient aucune donnée.
(function () {
  'use strict';

  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;

  // ================================================================== Légende commune
  var TYPES = {
    exposant: { titre: 'Exposant', couleur: '#2E7FB8' },
    partenaire: { titre: 'Partenaire', couleur: '#7D57C1' },
    activation: { titre: 'Activation', couleur: '#C24D8E' },
    loge: { titre: 'Loge', couleur: '#A8861B' },
    bar: { titre: 'Bar', couleur: '#E07A1F' },
    autre: { titre: 'Autre', couleur: '#7D8B99' }
  };
  // Remplissage selon le statut (même règle partout) ; hors plan = contour rouge
  var STATUTS = {
    libre: { titre: 'Libre', opacite: 0.10 },
    option: { titre: 'En option', opacite: 0.40 },
    attribue: { titre: 'Attribué', opacite: 0.85 },
    reserve: { titre: 'Réservé', opacite: 0.10, hachure: true },
    hors_plan: { titre: 'Hors plan, à replacer', couleur: '#C0392E' }
  };
  var VUES = [
    { id: 'implantcad', titre: 'ImplantCAD', note: 'source' },
    { id: 'plan-flore', titre: 'Plan FLORE 2027' },
    { id: 'scene', titre: 'Scène 3D' },
    { id: 'emplacements', titre: 'Emplacements' }
  ];
  var LEGENDE = { types: TYPES, statuts: STATUTS, vues: VUES };
  // Zones d'accès de base, si la table zones n'est pas encore là (mêmes codes et couleurs que la migration)
  var ZONES_BASE = [
    { code: 'public', libelle: 'Public', description: 'Espaces ouverts au public', couleur: '#3A8F5C', ordre: 10, geometrie: [] },
    { code: 'backstage', libelle: 'Backstage et loges', description: 'Loges, catering artistes, coulisses', couleur: '#9B3D5A', ordre: 20, geometrie: [] },
    { code: 'scene', libelle: 'Scène et régie', description: 'Plateau, régie son et lumière', couleur: '#C9971C', ordre: 30, geometrie: [] },
    { code: 'montage', libelle: 'Montage et exposants', description: 'Accès exposants et montage, dès 8 h', couleur: '#5A6B7B', ordre: 40, geometrie: [] }
  ];

  function droits() {
    var m = (window.QG && window.QG.moi) || { admin: false, acces: [] };
    var a = function (r, n) { return m.admin || (m.acces || []).some(function (x) { return x.rubrique === r && !x.cible && (n !== 'ecriture' || x.niveau === 'ecriture'); }); };
    var expo = m.admin || (m.acces || []).some(function (x) { return x.rubrique === 'exposants'; });
    return { lecture: a('plan') || a('technique') || expo, publier: a('plan', 'ecriture'), noms: expo, exposants: expo };
  }

  // ================================================================== Lecture et temps réel
  var ENTETE = 'projet,nom,rev,indice,publie_le,publie_par,bilan';
  var entete = null;          // dernière ligne lue (sans les objets)
  var complet = null;         // { rev, projet, site, calques, objets }
  var etat = 'inconnu';       // 'pret' | 'vide' (aucun plan publié) | 'absente' (migration à appliquer) | 'refus'
  var ecouteurs = [], canal = null, enDirect = false, minuteur = null;

  function absente(e) { return /implantation|PGRST205|PGRST202|42P01|does not exist|schema cache/i.test((e && (e.message || '')) + ' ' + (e && e.code || '')); }

  async function lireEntete() {
    var r = await api.client.from('implantation').select(ENTETE).eq('id', 'vigueur').maybeSingle();
    if (r.error) { etat = absente(r.error) ? 'absente' : 'refus'; entete = null; return null; }
    entete = r.data || null; etat = entete ? 'pret' : 'vide';
    return entete;
  }
  async function lireComplet() {
    var e = await lireEntete();
    if (!e) { complet = null; return null; }
    if (complet && complet.rev === e.rev && complet.projet === e.projet && complet.publie_le === e.publie_le) return complet;
    var r = await api.client.from('implantation').select('projet,nom,rev,indice,publie_le,publie_par,site,calques,objets').eq('id', 'vigueur').maybeSingle();
    if (r.error || !r.data) return null;
    complet = r.data;
    return complet;
  }
  function prevenir() {
    clearTimeout(minuteur);
    minuteur = setTimeout(async function () {
      var avant = entete ? entete.projet + ':' + entete.rev + ':' + entete.publie_le : '';
      try { await lireEntete(); } catch (e) { return; }
      var apres = entete ? entete.projet + ':' + entete.rev + ':' + entete.publie_le : '';
      ecouteurs.slice().forEach(function (f) { try { f(entete, avant !== apres); } catch (er) { /* vue fermée */ } });
    }, 200);
  }
  function ecouter(fn) {
    ecouteurs.push(fn);
    if (!canal && api && api.client) {
      try {
        canal = api.client.channel('flore-implantation-' + Math.random().toString(36).slice(2, 10))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'implantation' }, prevenir)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'zones' }, prevenirZones)
          .subscribe(function (s) { enDirect = s === 'SUBSCRIBED'; });
      } catch (e) { canal = null; }
    }
    return function () { ecouteurs = ecouteurs.filter(function (x) { return x !== fn; }); };
  }
  // Zones d'accès : la table zones (code, libellé, couleur, géométrie) ; à défaut, les 4 zones de base sans géométrie
  var zonesEcouteurs = [], zonesEtat = 'inconnu', minuteurZones = null;
  async function lireZones() {
    var r = await api.client.from('zones').select('code,libelle,description,couleur,geometrie,surface,ordre').order('ordre').order('code');
    if (r.error) { zonesEtat = absente({ message: 'zones ' + (r.error.message || ''), code: r.error.code }) ? 'absente' : 'refus'; return ZONES_BASE.map(function (z) { return Object.assign({}, z); }); }
    zonesEtat = 'pret';
    return r.data || [];
  }
  function prevenirZones() {
    clearTimeout(minuteurZones);
    minuteurZones = setTimeout(function () { zonesEcouteurs.slice().forEach(function (f) { try { f(); } catch (e) { /* vue fermée */ } }); }, 250);
  }
  function ecouterZones(fn) {
    zonesEcouteurs.push(fn);
    var d = ecouter(function () {});   // ouvre le canal commun (implantation + zones)
    return function () { zonesEcouteurs = zonesEcouteurs.filter(function (x) { return x !== fn; }); d(); };
  }
  async function ajouterZone(z) {
    var code = String(z && z.code || '').trim().toLowerCase();
    if (!/^[a-z][a-z0-9_-]{0,31}$/.test(code)) throw new Error('Code de zone : lettres minuscules, chiffres, tiret, 32 caractères au plus, sans espace.');
    var ligne = { code: code, libelle: String(z.libelle || code).trim().slice(0, 80), couleur: /^#[0-9A-Fa-f]{6}$/.test(z.couleur || '') ? z.couleur : '#7D8B99' };
    if (z.description) ligne.description = String(z.description).slice(0, 300);
    var r = await api.client.from('zones').insert(ligne);
    if (r.error) throw new Error(/duplicate|23505/i.test(r.error.message + r.error.code) ? 'Ce code de zone existe déjà.' : absente(r.error) ? 'La base n\'a pas encore les zones d\'accès (migration qg_implantation à appliquer).' : 'Ajout impossible (' + (r.error.message || r.error.code) + ').');
    prevenirZones();
    return ligne;
  }
  // Zones d'accès dessinées dans ImplantCAD : objets « zone » (polygone) ou rectangles portant un code d'accès
  // (o.acces, ou zkind « acces:<code> »). Regroupées par code : [{ code, geometrie: [{ pts }], surface }]
  function codeAcces(o) {
    var c = o && (o.acces || (typeof o.zkind === 'string' && o.zkind.indexOf('acces:') === 0 ? o.zkind.slice(6) : ''));
    c = String(c || '').trim().toLowerCase();
    return /^[a-z][a-z0-9_-]{0,31}$/.test(c) ? c : '';
  }
  function coinsRect(o) {
    var cx = o.x + o.w / 2, cy = o.y + o.h / 2, a = (o.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return [[-o.w / 2, -o.h / 2], [o.w / 2, -o.h / 2], [o.w / 2, o.h / 2], [-o.w / 2, o.h / 2]].map(function (p) { return [cx + p[0] * c - p[1] * s, cy + p[0] * s + p[1] * c]; });
  }
  function aire(pts) { var a = 0; for (var i = 0; i < pts.length; i++) { var p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; }
  function zonesDepuisObjets(objets) {
    var par = {};
    (objets || []).forEach(function (o) {
      var code = codeAcces(o); if (!code) return;
      var pts = o.type === 'zone' && Array.isArray(o.pts) ? o.pts : o.type === 'rect' && isFinite(o.w) && isFinite(o.h) ? coinsRect(o) : null;
      if (!pts || pts.length < 3) return;
      pts = pts.map(function (p) { return [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]; });
      var z = par[code] || (par[code] = { code: code, geometrie: [], surface: 0 });
      z.geometrie.push({ pts: pts });
      z.surface += aire(pts);
    });
    return Object.keys(par).sort().map(function (k) { par[k].surface = Math.round(par[k].surface * 100) / 100; return par[k]; });
  }

  setInterval(function () { if (ecouteurs.length && !enDirect && document.visibilityState === 'visible') { prevenir(); if (zonesEcouteurs.length) prevenirZones(); } }, 20000);
  document.addEventListener('visibilitychange', function () { if (ecouteurs.length && document.visibilityState === 'visible') prevenir(); });

  // ================================================================== Publication (depuis ImplantCAD)
  // plan : { projet, nom, rev, indice, site, calques, objets } (le plan enregistré) ; simuler : bilan seulement
  async function publier(plan, simuler) {
    if (!window.FLORE_EMPL) throw new Error('Emplacements indisponibles');
    var objets = (plan.objets || []).filter(function (o) { return o && !o.ref; });
    var derives = window.FLORE_EMPL.deriver(objets);
    var p = { projet: String(plan.projet || ''), nom: plan.nom || null, rev: Number(plan.rev) || 0, indice: plan.indice || null,
      site: plan.site || {}, calques: (plan.calques || []).map(function (c) { return { id: c.id, name: c.name, color: c.color, visible: c.visible !== false }; }), objets: objets };
    var r = await api.client.rpc('implantation_publier', { p_plan: p, p_emplacements: derives, p_simuler: !!simuler, p_zones: zonesDepuisObjets(objets) });
    if (r.error) {
      var e = new Error(absente(r.error) ? 'La base n\'a pas encore la publication du plan (migration qg_implantation à appliquer).'
        : r.error.code === '40001' ? r.error.message
        : /42501|réservée/i.test((r.error.code || '') + r.error.message) ? 'Publication réservée aux personnes qui peuvent modifier le plan.'
        : 'Publication impossible pour l\'instant (' + (r.error.message || r.error.code || 'erreur') + ').');
      e.code = r.error.code; throw e;
    }
    if (!simuler) { prevenir(); prevenirZones(); if (window.FLORE_EMPL.rafraichir) window.FLORE_EMPL.rafraichir(); }
    return r.data;
  }

  // ================================================================== Liens d'une vue à l'autre
  var focus = null, focusEcouteurs = [];
  function prendreFocus(vue) { if (focus && focus.vue === vue && Date.now() - focus.le < 60000) { var n = focus.num; focus = null; return n; } return null; }
  function surFocus(fn) { focusEcouteurs.push(fn); return function () { focusEcouteurs = focusEcouteurs.filter(function (x) { return x !== fn; }); }; }
  function visibles() {
    var O = window.QG_OUTILS;
    var ids = O ? O.pour('plan').map(function (x) { return x.id; }) : [];
    return VUES.filter(function (v) { return ids.indexOf(v.id) >= 0; });
  }
  function aller(vue, num) {
    if (num) focus = { vue: vue, num: String(num).toUpperCase(), le: Date.now() };
    var seul = /\/seul$/.test(FLORE_ROUTE.hash());
    var cible = '#/plan/' + vue + (seul && vue !== 'emplacements' ? '/seul' : '');
    if (FLORE_ROUTE.hash() === cible) {
      if (focus && focus.vue === vue) { var n = focus.num; focus = null; focusEcouteurs.slice().forEach(function (f) { try { f(vue, n); } catch (e) { /* vue fermée */ } }); }
    } else {
      location.hash = cible;
      // Les vues déjà ouvertes restent en vie (outils.js) : on leur transmet aussi le stand visé ; une vue neuve le prend à son chargement
      setTimeout(function () { if (focus && focus.vue === vue) { var n = focus.num; focusEcouteurs.slice().forEach(function (f) { try { f(vue, n); } catch (e) { /* vue fermée */ } }); } }, 250);
    }
  }
  function lienExposant(id) { return '#/exposants/structure/' + encodeURIComponent(id); }
  function ouvrirExposant(id) { if (id && droits().exposants) location.hash = lienExposant(id); }

  // ================================================================== Bande « même implantation » (tête de chaque vue du Plan)
  function date(t) { try { return new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(' ', ' à '); } catch (e) { return ''; } }
  function pastille(couleur, opacite, contour, hachure) {
    return '<i class="plan-pt" style="--c:' + couleur + ';--o:' + opacite + (contour ? ';--b:' + contour : '') + '"' + (hachure ? ' data-hachure' : '') + ' aria-hidden="true"></i>';
  }
  function legendeHtml() {
    return '<span class="plan-leg" role="list" aria-label="Légende commune">' +
      Object.keys(TYPES).filter(function (k) { return k !== 'autre'; }).map(function (k) { return '<span role="listitem">' + pastille(TYPES[k].couleur, 0.85) + esc(TYPES[k].titre) + '</span>'; }).join('') +
      '<span class="plan-leg-sep" aria-hidden="true"></span>' +
      ['libre', 'option', 'attribue'].map(function (k) { return '<span role="listitem">' + pastille('#15395B', STATUTS[k].opacite) + esc(STATUTS[k].titre) + '</span>'; }).join('') +
      '<span role="listitem">' + pastille('#15395B', 0.1, STATUTS.hors_plan.couleur) + esc(STATUTS.hors_plan.titre) + '</span></span>';
  }
  function horsPlan() {
    var E = window.FLORE_EMPL;
    var l = E && E.lignesCourantes ? E.lignesCourantes() : [];
    return l.filter(function (x) { return x.hors_plan && x.statut !== 'retire'; });
  }
  function rendreBande(el, vue) {
    var vis = visibles(), D = droits();
    var src;
    if (etat === 'absente') src = '<span class="plan-bande-tag">Implantation</span><span>Lien permanent avec ImplantCAD en attente : la migration « qg_implantation » doit être appliquée.</span>';
    else if (etat === 'vide') src = '<span class="plan-bande-tag">Implantation</span><span>Aucun plan en vigueur publié.' + (D.publier ? ' Ouvrez ImplantCAD, menu Projet, « Publier ce plan comme plan en vigueur ».' : '') + '</span>';
    else if (etat === 'refus') src = '<span class="plan-bande-tag">Implantation</span><span>Lecture du plan en vigueur impossible pour l\'instant.</span>';
    else if (!entete) src = '<span class="plan-bande-tag">Implantation</span><span>Chargement…</span>';
    else src = '<span class="plan-bande-tag">Implantation en vigueur</span><span><b>' + esc(entete.nom || entete.projet) + '</b>' +
      (entete.indice ? ' · indice ' + esc(entete.indice) : '') + ' · <span class="mono">rév. ' + esc(entete.rev) + '</span> · publiée le ' + esc(date(entete.publie_le)) +
      (entete.publie_par ? ' par ' + esc(entete.publie_par) : '') + '</span>';
    var hp = horsPlan();
    el.innerHTML = '<div class="plan-bande-ligne"><div class="plan-bande-source">' + src + '</div>' +
      (vis.length > 1 ? '<nav class="plan-bande-vues" aria-label="Les 4 vues de la même implantation">' + vis.map(function (v) {
        return '<a href="#/plan/' + v.id + '" data-plan-vue="' + v.id + '"' + (v.id === vue ? ' aria-current="page"' : '') + '>' + esc(v.titre) + (v.note ? '<small>' + esc(v.note) + '</small>' : '') + '</a>';
      }).join('') + '</nav>' : '') + '</div>' +
      '<div class="plan-bande-ligne">' + legendeHtml() + '</div>' +
      (hp.length ? '<div class="plan-bande-alerte" role="alert"><b>' + hp.length + ' emplacement' + (hp.length > 1 ? 's' : '') + ' hors plan</b> : supprimé' + (hp.length > 1 ? 's' : '') + ' dans ImplantCAD alors qu\'une structure y est attribuée. Rien n\'a été effacé, à replacer : ' +
        hp.map(function (l) { return '<a href="#/plan/emplacements" data-plan-aller="emplacements" data-plan-num="' + esc(l.num) + '">' + esc(l.num) + '</a>'; }).join(', ') + '.</div>' : '');
  }
  var bandes = [];   // { el, vue }
  function bande(el, vue) {
    if (!el) return;
    bandes = bandes.filter(function (b) { return document.body.contains(b.el) && b.el !== el; });
    bandes.push({ el: el, vue: vue });
    abonnerBandes();
    rendreBande(el, vue);
    lireEntete().then(function () { rendreBande(el, vue); }, function () { /* réseau */ });
    if (window.FLORE_EMPL && window.FLORE_EMPL.lignesCourantes && !window.FLORE_EMPL.lignesCourantes().length) window.FLORE_EMPL.lire().then(function () { rendreBande(el, vue); }, function () {});
  }
  function majBandes() {
    bandes = bandes.filter(function (b) { return document.body.contains(b.el); });
    bandes.forEach(function (b) { rendreBande(b.el, b.vue); });
  }
  var abonne = false;
  function abonnerBandes() {
    if (abonne) return;
    abonne = true;
    ecouter(majBandes);
    if (window.FLORE_EMPL && window.FLORE_EMPL.ecouter) window.FLORE_EMPL.ecouter(function () { if (bandes.length) majBandes(); });
  }
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest('[data-plan-aller]');
    if (!a) return;
    ev.preventDefault();
    aller(a.getAttribute('data-plan-aller'), a.getAttribute('data-plan-num'));
  });

  // ================================================================== Pour les outils (par la couche de compatibilité)
  function pourOutil(idOutil) {
    var D = droits();
    if (!D.lecture) return null;
    var E = window.FLORE_EMPL;
    return {
      legende: LEGENDE,
      droits: function () { return droits(); },
      etat: function () { return etat; },
      entete: function () { return lireEntete(); },
      lire: function () { return lireComplet(); },
      emplacements: function () { return E && E.droits().lecture ? E.lire() : Promise.resolve([]); },
      noms: function () { return E && droits().noms ? E.lireNoms().then(function (m) { var r = {}; Object.keys(m).forEach(function (k) { r[k] = m[k].nom; }); return r; }) : Promise.resolve({}); },
      ecouter: function (fn) {
        var d1 = ecouter(function (e, change) { fn({ quoi: 'implantation', change: change }); });
        var d2 = E && E.ecouter ? E.ecouter(function () { fn({ quoi: 'emplacements' }); }) : function () {};
        var d3 = ecouterZones(function () { fn({ quoi: 'zones' }); });
        return function () { d1(); d2(); d3(); };
      },
      zones: function () { return lireZones(); },
      zonesEtat: function () { return zonesEtat; },
      zonesDepuisObjets: zonesDepuisObjets,
      ajouterZone: function (z) { if (!droits().publier) return Promise.reject(new Error('Réservé aux personnes qui peuvent modifier le plan.')); return ajouterZone(z); },
      publier: publier,
      deriver: function (objets) { return E ? E.deriver(objets) : {}; },
      focus: function () { return prendreFocus(idOutil); },
      surFocus: function (fn) { return surFocus(function (vue, num) { if (vue === idOutil) fn(num); }); },
      aller: aller,
      vues: function () { return visibles().map(function (v) { return v.id; }); },
      ouvrirExposant: ouvrirExposant
    };
  }

  window.FLORE_PLAN = {
    TYPES: TYPES, STATUTS: STATUTS, VUES: VUES, legende: LEGENDE, legendeHtml: legendeHtml,
    droits: droits, etat: function () { return etat; }, entete: function () { return entete; },
    lireEntete: lireEntete, lireComplet: lireComplet, ecouter: ecouter, publier: publier,
    aller: aller, prendreFocus: prendreFocus, surFocus: surFocus, lienExposant: lienExposant, ouvrirExposant: ouvrirExposant,
    bande: bande, pourOutil: pourOutil,
    lireZones: lireZones, ecouterZones: ecouterZones, ajouterZone: ajouterZone, zonesDepuisObjets: zonesDepuisObjets, ZONES_BASE: ZONES_BASE
  };
})();
