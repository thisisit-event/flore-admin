// FLORE 2027 · QG · Lanceur d'outils (CONSIGNES_OUTILS_QG.md, section 2)
// Chaque onglet affiche les outils que la base renvoie pour la personne connectée (table outils, RLS).
// Le code d'un outil est lu dans la base au moment de l'ouvrir, puis affiché dans un cadre de même origine,
// précédé de la couche de compatibilité (assets/claude-compat.js). Aucun outil ni aucune donnée dans ce dépôt.
(function () {
  'use strict';

  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var $ = function (s) { return document.querySelector(s); };
  var VERSION_COMPAT = '20261213c';
  var VERSION_THEME = '20261219br';   // assets/outils-theme.css : thème FLORE commun injecté dans chaque outil
  // Outils laissés sans thème commun : la note de frais est refaite en écran natif (assets/ndf.js), on n'y touche plus
  var SANS_THEME = ['note-de-frais'];

  // Libellé et place d'un outil quand il s'ouvre depuis un autre onglet (colonne « aussi »)
  var AUSSI = {
    'scene@technique': { ordre: 2 },
    // Marketing : le même BP 2027 que Compta, ouvert sur son onglet « Budget Meta » (une seule source, donc synchronisé)
    'bp2027@marketing': { titre: 'Budget et campagnes', ordre: 1, sousOnglet: 'meta', garde: true, bande: 'marketing' },   // bande « Pub Meta du mois » (assets/marketing.js)
    'bp2027@archives': { titre: 'Ancien BP 2027 (vérification)', archive: 'Ancien outil du BP, remplacé le 13/12 par l\'écran BP 2027 de Compta (mêmes calculs, au centime). Gardé pour vérification ; le budget Meta reste dans Marketing.',
      lien: { href: '#/compta/budget', texte: 'Ouvrir le BP 2027' } },
    'pilotage@archives': { titre: 'Pilotage du 22/10', archive: 'Ancien pilotage du 22/10, remplacé par le BP 2027. Gardé en lecture pour mémoire.',
      lien: { href: '#/compta/budget', texte: 'Ouvrir le BP 2027' } },
    'note-de-frais@archives': { titre: 'Note de frais MGE (ancien outil)', archive: 'Ancien outil de note de frais (un seul brouillon), remplacé par Compta, Notes de frais. Gardé en lecture pour mémoire.',
      lien: { href: '#/compta/notes-de-frais', texte: 'Ouvrir les notes de frais' } },
    'schar@archives': { titre: 'Schär partenariat (ancien document de travail)', archive: 'Ancien document de travail Schär, remplacé par la fiche Schär de l\'onglet Partenaires (contrat, échéances, activation, livrables, documents). Gardé en lecture pour mémoire.',
      lien: { href: '#/partenaires/fiches/schar/synthese', texte: 'Ouvrir la fiche Schär' } },
    'livrables@archives': { titre: 'Livrables partenaires (ancien outil)', archive: 'Ancien outil des livrables, remplacé par l\'onglet Livrables de chaque fiche partenaire (mêmes données, table des livrables). Gardé en lecture pour mémoire.',
      lien: { href: '#/partenaires/fiches', texte: 'Ouvrir les partenaires' } },
    'artistes@archives': { titre: 'Artistes Flore 2027 (ancien outil)', archive: 'Ancien outil des artistes (feuilles de route, budget), remplacé par l\'onglet Artistes : line-up, fiche de chaque artiste, Jour J et mode chargé des artistes (mêmes artistes, tables communes). Gardé en lecture pour mémoire.',
      lien: { href: '#/artistes/lineup', texte: 'Ouvrir le line-up' } },
    'invitations@archives': { titre: 'Invitations et accréditations (ancien outil)', archive: 'Ancien outil des invitations, remplacé par Invitations (grand public, partenaire avec quota, média) et Accréditations (zones d\'accès). Mêmes invitations, table commune. Gardé en lecture pour mémoire.',
      lien: { href: '#/invitations/liste', texte: 'Ouvrir les invitations' } },
    'open-space@archives': { titre: 'Open space (réunion du 11/11)', archive: 'Photo figée de la réunion n° 1 du 11 novembre 2026 (7 bureaux simulés, actions jusqu\'au 15/02). Ne lit pas la base : les sujets vivants sont dans Artistes, Technique, le BP 2027 et les Livrables. Gardé en lecture pour mémoire.',
      lien: { href: '#/tableau/aujourdhui', texte: 'Ouvrir Aujourd\'hui' } }
  };
  // Outils remplacés : rangés dans l'onglet « Archives » (groupe replié en bas du menu) au lieu de leur onglet d'origine.
  // Leur rubrique de droits ne change pas ; aucune donnée n'est supprimée.
  // Outils montrés aussi dans un onglet du QG absent de la colonne « aussi » de la base (Marketing, onglet admin)
  var EN_PLUS = { bp2027: ['marketing'] };
  var ARCHIVES = ['bp2027', 'pilotage', 'note-de-frais', 'schar', 'livrables', 'artistes', 'invitations', 'open-space'];

  // Vues du QG lui-même rangées parmi les outils d'un onglet
  var NATIVES = [
    { id: 'budget', titre: 'BP 2027', onglet: 'compta', ordre: -1, natif: 'QG_BUDGET',
      visible: function () { return !!(window.QG_BUDGET && window.QG_BUDGET.visible()); } },
    { id: 'emplacements', titre: 'Emplacements', onglet: 'plan', ordre: 4, natif: 'QG_EMPLACEMENTS',
      visible: function () { return !!(window.FLORE_EMPL && window.FLORE_EMPL.droits().lecture && peut('plan', 'lecture', null)); } },
    { id: 'aujourdhui', titre: 'Aujourd\'hui', onglet: 'tableau', ordre: -1, natif: 'QG_TABLEAU',
      visible: function () { return !!(window.QG_TABLEAU && window.QG_TABLEAU.visible()); } },
    { id: 'fiches', titre: 'Fiches partenaires', onglet: 'partenaires', ordre: -1, natif: 'QG_PARTENAIRES',
      visible: function () { return !!(window.QG_PARTENAIRES && window.QG_PARTENAIRES.visible()); } },
    { id: 'liste', titre: 'Invitations', onglet: 'invitations', ordre: -2, natif: 'QG_INVITATIONS',
      visible: function () { return !!(window.QG_INVITATIONS && window.QG_INVITATIONS.visible()); } },
    { id: 'accreditations', titre: 'Accréditations', onglet: 'invitations', ordre: -1, natif: 'QG_ACCREDITATIONS',
      visible: function () { return !!(window.QG_ACCREDITATIONS && window.QG_ACCREDITATIONS.visible()); } },
    { id: 'accueil', titre: 'Mode accueil', onglet: 'invitations', ordre: 90, natif: 'QG_ACCUEIL',
      visible: function () { return !!(window.QG_ACCUEIL && window.QG_ACCUEIL.visible()); } },
    { id: 'notes-de-frais', titre: 'Notes de frais', onglet: 'compta', ordre: 2, natif: 'QG_NDF',
      visible: function () { return !!(window.QG_NDF && window.QG_NDF.visible()); } },
    { id: 'lineup', titre: 'Line-up', onglet: 'artistes', ordre: -1, natif: 'QG_ARTISTES',
      visible: function () { return !!(window.QG_ARTISTES && window.QG_ARTISTES.visible()); } },
    { id: 'jour-j', titre: 'Jour J', onglet: 'artistes', ordre: 50, natif: 'QG_ARTISTES_JOURJ',
      visible: function () { return !!(window.QG_ARTISTES_JOURJ && window.QG_ARTISTES_JOURJ.visible()); } },
    { id: 'logistique', titre: 'Mode chargé des artistes', onglet: 'artistes', ordre: 90, natif: 'QG_ARTISTES_LOGISTIQUE',
      visible: function () { return !!(window.QG_ARTISTES_LOGISTIQUE && window.QG_ARTISTES_LOGISTIQUE.visible()); } },
    // Rider technique global (assets/artistes-rider.js) : remplace l'ancien outil Artistes gardé dans Technique (horaires périmés)
    { id: 'rider', titre: 'Rider technique global', onglet: 'artistes', ordre: 60, natif: 'QG_ARTISTES_RIDER',
      visible: function () { return !!(window.QG_ARTISTES_RIDER && window.QG_ARTISTES_RIDER.visible() && peut('artistes', 'lecture', null)); } },
    { id: 'rider', titre: 'Rider technique global', onglet: 'technique', ordre: 1, natif: 'QG_ARTISTES_RIDER',
      visible: function () { return !!(window.QG_ARTISTES_RIDER && window.QG_ARTISTES_RIDER.visible() && peut('technique', 'lecture', null)); } }
  ];

  var liste = [];          // outils lisibles par la personne connectée (la base filtre)
  var cacheHtml = {};      // id -> { maj: maj_le, html }

  // Tests en local (127.0.0.1 ou localhost) : si outils-locaux/<id>.html existe dans le dossier servi, il remplace le HTML
  // rangé en base, avec un bandeau « Version locale ». Ce dossier est dans .gitignore : ce HTML n'entre jamais dans le dépôt.
  // La présence des fichiers est lue une fois dans la liste du dossier (python3 -m http.server la fournit).
  var LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  var locaux = null;       // null : pas encore lu ; sinon { id: true }
  function lireLocaux() {
    if (!LOCAL) return Promise.resolve({});
    if (locaux) return Promise.resolve(locaux);
    return fetch('outils-locaux/', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }, function () { return ''; }).then(function (t) {
      locaux = {};
      (t.match(/href="[^"]+\.html"/g) || []).forEach(function (h) { locaux[decodeURIComponent(h.slice(6, -6)).split('/').pop()] = true; });
      return locaux;
    });
  }
  async function htmlLocal(id) {
    var l = await lireLocaux();
    if (!l[id]) return null;
    var r = await fetch('outils-locaux/' + encodeURIComponent(id) + '.html', { cache: 'no-store' });
    return r.ok ? r.text() : null;
  }
  var ouvert = null;       // { id, onglet, seul, cadre, dernierGeste }
  var jeton = 0;           // ouverture en cours (une ouverture plus récente annule la précédente)

  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  // Même règle que droits.peut dans la base (ici seulement pour l'affichage : la base décide)
  function peut(rubrique, niveau, cible) {
    var m = moi();
    if (m.admin) return true;
    return (m.acces || []).some(function (a) {
      return a.rubrique === rubrique && (a.niveau === 'ecriture' || niveau !== 'ecriture') &&
        (!a.cible || (cible != null && a.cible === String(cible).trim().toLowerCase()));
    });
  }
  function regle(o, onglet) { return AUSSI[o.id + '@' + onglet] || {}; }
  function titre(o, onglet) { return regle(o, onglet).titre || o.titre; }
  function ordre(o, onglet) { var r = regle(o, onglet); return r.ordre != null ? r.ordre : o.ordre; }
  function dansOnglet(o, onglet) {
    if (!o.page) return false;
    if (ARCHIVES.indexOf(o.id) >= 0 && !regle(o, onglet).garde) return onglet === 'archives' && peut(o.rubrique, 'lecture', o.cible);
    if (onglet === 'archives') return false;
    if (o.onglet === onglet && peut(o.rubrique, 'lecture', o.cible)) return true;
    if ((EN_PLUS[o.id] || []).indexOf(onglet) >= 0) return peut(o.rubrique, 'lecture', o.cible);
    return (o.aussi || []).indexOf(onglet) >= 0 && peut(onglet, 'lecture', null);
  }
  function pour(onglet) {
    var natives = NATIVES.filter(function (n) { return n.onglet === onglet && window[n.natif] && n.visible(); });
    return liste.filter(function (o) { return dansOnglet(o, onglet); }).concat(natives)
      .sort(function (a, b) { return (ordre(a, onglet) - ordre(b, onglet)) || a.titre.localeCompare(b.titre, 'fr'); });
  }

  async function charger() {
    var r = await api.client.from('outils').select('id,titre,onglet,rubrique,cible,aussi,ordre,page').order('ordre');
    if (r.error) {
      // Base pas encore prête (migration qg_outils absente) : les onglets restent « bientôt »
      if (/outils|PGRST205|does not exist/i.test(r.error.message || r.error.code || '')) { liste = []; return; }
      throw r.error;
    }
    liste = r.data || [];
    prechargerHtml();
  }

  // Fluidité (10/12) : un outil déjà lu s'ouvre tout de suite depuis le cache ; sa version est contrôlée ensuite (verifierVersion).
  async function lireHtml(id) {
    if (LOCAL) { var loc = await htmlLocal(id); if (loc != null) return loc; }
    var c = cacheHtml[id];
    if (c) return c.html;
    var t = await api.client.from('outils').select('maj_le').eq('id', id).maybeSingle();
    if (t.error) throw t.error;
    if (!t.data) return null;
    if (c && c.maj === t.data.maj_le) return c.html;
    var r = await api.client.from('outils').select('html,maj_le').eq('id', id).maybeSingle();
    if (r.error) throw r.error;
    if (!r.data) return null;
    cacheHtml[id] = { maj: r.data.maj_le, html: r.data.html };
    return r.data.html;
  }

  async function verifierVersion(id) {
    var c = cacheHtml[id];
    if (!c || (locaux && locaux[id])) return false;
    var t = await api.client.from('outils').select('html,maj_le').eq('id', id).neq('maj_le', c.maj).maybeSingle();
    if (t.error || !t.data) return false;
    cacheHtml[id] = { maj: t.data.maj_le, html: t.data.html };
    return true;
  }
  // Préchargement discret des outils légers après la connexion (les gros, 3D et ImplantCAD, se chargent à la demande)
  function prechargerHtml() {
    var ids = liste.filter(function (o) { return o.page && !cacheHtml[o.id] && ARCHIVES.indexOf(o.id) < 0 && ['plan', 'activations'].indexOf(o.rubrique) < 0; })
      .map(function (o) { return o.id; });
    var go = function () {
      ids.forEach(function (id, i) {
        setTimeout(function () {
          if (cacheHtml[id]) return;
          api.client.from('outils').select('html,maj_le').eq('id', id).maybeSingle().then(function (h) {
            if (!h.error && h.data && h.data.html && !cacheHtml[id]) cacheHtml[id] = { maj: h.data.maj_le, html: h.data.html };
          });
        }, 300 * i);
      });
    };
    // Données des vues natives lues une fois en arrière-plan : le premier clic s'affiche tout de suite
    var natives = function () {
      ['QG_PARTENAIRES', 'QG_ASSOCIATION'].forEach(function (m, i) {
        setTimeout(function () { try { if (window[m] && window[m].prechauffer && peut(m === 'QG_PARTENAIRES' ? 'partenaires' : 'association', 'lecture', null)) window[m].prechauffer(); } catch (e) { /* sans droit : rien */ } }, 800 * (i + 1));
      });
    };
    if (window.requestIdleCallback) requestIdleCallback(natives, { timeout: 2500 }); else setTimeout(natives, 1200);
    if (ids.length) { if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 3000 }); else setTimeout(go, 1500); }
  }

  // Cadres gardés en vie : revenir sur un outil déjà ouvert est instantané (pas de rechargement).
  // Les cadres vivent dans un calque fixe placé exactement sur la zone de l'outil (#o-cadre) ; un cadre déplacé dans la page se rechargerait.
  var reserve = null, cadres = {}, ordreCadres = [], MAX_CADRES = 5, suivi = 0;
  function calque() {
    if (reserve) return reserve;
    reserve = document.createElement('div');
    reserve.id = 'o-reserve';
    reserve.style.cssText = 'position:fixed;display:none;z-index:10;background:#fff';
    document.body.appendChild(reserve);
    return reserve;
  }
  function placer() {
    if (!ouvert || ouvert.natif || !reserve) return;
    var z = document.getElementById('o-cadre');
    if (!z) { reserve.style.display = 'none'; return; }
    var r = z.getBoundingClientRect();
    reserve.style.left = r.left + 'px'; reserve.style.top = r.top + 'px';
    reserve.style.width = r.width + 'px'; reserve.style.height = r.height + 'px';
    reserve.style.zIndex = document.body.classList.contains('qg-plein') ? '101' : '10';
    reserve.style.display = 'block';
    suivi = requestAnimationFrame(placer);
  }
  function montrer(cle) {
    Object.keys(cadres).forEach(function (k) { cadres[k].style.display = k === cle ? 'block' : 'none'; });
    ordreCadres = ordreCadres.filter(function (k) { return k !== cle; }); ordreCadres.push(cle);
    while (ordreCadres.length > MAX_CADRES) jeter(ordreCadres.shift());
    cancelAnimationFrame(suivi); placer();
  }
  function jeter(cle) {
    var f = cadres[cle];
    if (!f) return;
    try { if (f.contentWindow && f.contentWindow.FLORE_COMPAT) f.contentWindow.FLORE_COMPAT.fermer(); } catch (e) { /* cadre déjà parti */ }
    f.remove(); delete cadres[cle];
    ordreCadres = ordreCadres.filter(function (k) { return k !== cle; });
  }
  function toutJeter() { Object.keys(cadres).forEach(jeter); if (reserve) reserve.style.display = 'none'; }

  // Réglages de l'outil, rangés en tête de son code : <!--flore-outil {"sync":[…],"prive":{…},"refus":"…"}-->
  function reglages(html) {
    var m = /^\s*<!--flore-outil (\{[\s\S]*?\})-->/.exec(html || '');
    if (!m) return {};
    try { return JSON.parse(m[1]); } catch (e) { return {}; }
  }

  async function preparer(o, onglet, html) {
    var conf = reglages(html);
    var local = {}, fichiers = [];
    var attente = [api.client.from('outils_docs').select('doc_id').eq('outil', o.id).eq('chemin', '_fichiers')];
    if (conf.sync && conf.sync.length) attente.push(api.client.from('outils_docs').select('doc_id,donnees,version').eq('outil', o.id).eq('chemin', '_local'));
    // Données communes préchargées pour l'outil (réglage « lier ») : lues avec la session, donc avec ses droits
    var LIER = { budget_lignes: function () { return api.client.from('budget_lignes').select('*').order('ordre'); },
                 budget_reel: function () { return api.client.rpc('budget_reel'); },
                 partenaires: function () { return api.client.from('partenaires').select('*').order('ordre'); },
                 livrables: function () { return api.client.from('livrables').select('*').order('ordre'); },
                 artistes: function () { return api.client.from('artistes').select('*').order('ordre'); },
                 artistes_couts: function () { return api.client.from('artistes_couts').select('*').order('ordre'); },
                 invites: function () { return api.client.from('invites').select('*').order('cree_le'); } };
    var lier = (conf.lier || []).filter(function (k) { return LIER[k]; });
    var lus = await Promise.all(lier.map(function (k) { return LIER[k]().then(function (x) { return x.error ? null : x.data; }, function () { return null; }); }));
    var basePre = {};
    lier.forEach(function (k, i) { basePre[k] = lus[i]; });
    var r = await Promise.all(attente);
    if (r[0].data) fichiers = r[0].data.map(function (x) { return x.doc_id; });
    if (r[1] && r[1].data) r[1].data.forEach(function (x) {
      var d = x.donnees || {}, v = Object.prototype.hasOwnProperty.call(d, 'valeur') ? JSON.stringify(d.valeur) : (typeof d.texte === 'string' ? d.texte : null);
      if (v !== null) local[x.doc_id] = { v: v, version: x.version };
    });
    var droits = {};
    liste.forEach(function (x) { droits[x.id] = { lecture: peut(x.rubrique, 'lecture', x.cible), ecriture: peut(x.rubrique, 'ecriture', x.cible) }; });
    var s = await api.session();
    var base = new URL('outils-assets/' + o.id + '/', document.baseURI).href;
    var cfg = {
      id: o.id, titre: titre(o, onglet), onglet: onglet, rubrique: o.rubrique, cible: o.cible,
      ecriture: droits[o.id].ecriture, uid: s && s.user ? s.user.id : null,
      base: base, droits: droits, outils: liste.map(function (x) { return x.id; }),
      sync: conf.sync || [], prive: conf.prive || {}, refus: conf.refus || 'not_granted',
      local: local, fichiers: fichiers, commun: basePre
    };
    var tete = '<base href="' + esc(base) + '">' +
      '<script>window.FLORE_OUTIL=' + JSON.stringify(cfg).replace(/</g, '\\u003c') + ';<\/script>' +
      '<script src="' + esc(new URL('assets/claude-compat.js?v=' + VERSION_COMPAT, document.baseURI).href) + '"><\/script>' +
      (SANS_THEME.indexOf(o.id) >= 0 ? '' : '<link rel="stylesheet" href="' + esc(new URL('assets/outils-theme.css?v=' + VERSION_THEME, document.baseURI).href) + '">');
    html = html.replace(/^\s*<!--flore-outil \{[\s\S]*?\}-->/, '');
    var m = /<head(\s[^>]*)?>/i.exec(html);
    if (m) return html.slice(0, m.index + m[0].length) + tete + html.slice(m.index + m[0].length);
    m = /<html(\s[^>]*)?>/i.exec(html);
    if (m) return html.slice(0, m.index + m[0].length) + '<head>' + tete + '</head>' + html.slice(m.index + m[0].length);
    m = /<!doctype[^>]*>/i.exec(html);
    if (m) return html.slice(0, m.index + m[0].length) + tete + html.slice(m.index + m[0].length);
    return tete + html;
  }

  // ================================================================== Affichage
  function sousMenu(onglet, outils, actif) {
    var zone = $('#sous-onglets');
    if (!zone) return;
    zone.innerHTML = outils.map(function (o) {
      return '<a href="#/' + onglet + '/' + o.id + '"' + (o.id === actif ? ' aria-current="page"' : '') + '><span>' + esc(titre(o, onglet)) + '</span></a>';
    }).join('');
  }

  function vide(ongletTitre) {
    $('#vue').innerHTML = '<div class="titre-vue"><h1>' + esc(ongletTitre) + '</h1></div>' +
      '<section class="qg-construction"><b>Bientôt</b><p>Les documents de cet onglet arrivent bientôt.</p></section>';
  }

  function fermer() {
    jeton++;
    if (!ouvert) return;
    if (ouvert.natif) { if (ouvert.natif.quitter) ouvert.natif.quitter(); ouvert = null; return; }
    var f = ouvert.cadre;
    try { if (f && f.contentWindow && f.contentWindow.FLORE_COMPAT) f.contentWindow.FLORE_COMPAT.vider(); } catch (e) { /* cadre déjà parti */ }
    cancelAnimationFrame(suivi);
    if (reserve) reserve.style.display = 'none';
    ouvert = null;
    document.body.classList.remove('qg-mode-outil', 'qg-seul');
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
  }

  function etat(texte, bouton) {
    var el = $('#o-etat');
    if (!el) return;
    el.innerHTML = texte ? esc(texte) + (bouton ? ' <button type="button" class="btn sec petit" data-o="recharger">' + esc(bouton) + '</button>' : '') : '';
  }

  async function afficher(o, onglet, seul) {
    var n = ++jeton;
    var ecr = peut(o.rubrique, 'ecriture', o.cible);
    var archive = regle(o, onglet).archive;
    document.body.classList.add('qg-mode-outil');
    document.body.classList.toggle('qg-seul', !!seul);
    $('#vue').innerHTML = '<div class="qg-outil" id="o-zone">' +
      '<div class="qg-outil-tete"><h1>' + esc(titre(o, onglet)) + '</h1>' + (archive ? '<span class="tag">Archive</span>' : '') +
      (LOCAL ? '<span class="qg-outil-local cache" id="o-local" title="Fichier outils-locaux/' + esc(o.id) + '.html, à la place du HTML rangé en base">Version locale</span>' : '') +
      '<span class="qg-outil-etat" id="o-etat" role="status">' + (ecr ? '' : 'Lecture seule') + '</span>' +
      '<div class="qg-outil-actions">' +
      (onglet === 'invitations' && pour('invitations').some(function (x) { return x.id === 'accueil'; })
        ? '<a class="btn lime petit" href="#/invitations/accueil">Mode accueil</a>' : '') +
      (seul ? '<a class="btn sec petit" href="#/' + onglet + '/' + o.id + '">Retour au Dashboard</a>' : '') +
      '<button type="button" class="btn sec petit" data-o="plein" aria-pressed="false">Plein écran</button>' +
      (seul ? '' : '<a class="btn sec petit" href="#/' + onglet + '/' + o.id + '/seul" target="_blank" rel="opener">Ouvrir dans un nouvel onglet</a>') +
      '</div></div>' +
      (archive ? '<p class="qg-outil-archive">' + esc(archive) +
        (regle(o, onglet).lien ? ' <a href="' + esc(regle(o, onglet).lien.href) + '">' + esc(regle(o, onglet).lien.texte) + '</a>'
          : peut('compta', 'lecture', null) ? ' <a href="#/compta/budget">Ouvrir le BP 2027</a>' : '') + '</p>' : '') +
      (onglet === 'plan' && window.FLORE_PLAN ? '<div class="plan-bande" id="o-plan-bande"></div>' : '') +
      (regle(o, onglet).bande === 'marketing' && window.QG_MARKETING ? '<div class="mk-bande" id="o-mk-bande"></div>' : '') +
      '<div class="qg-outil-cadre" id="o-cadre"><div class="chargement">Chargement…</div></div></div>';
    if (onglet === 'plan' && window.FLORE_PLAN) window.FLORE_PLAN.bande($('#o-plan-bande'), o.id);   // même implantation dans les 4 vues (assets/plan.js)
    if ($('#o-mk-bande')) window.QG_MARKETING.bande($('#o-mk-bande'));   // résumé du budget communication (assets/marketing.js)
    var cle = o.id + '@' + onglet + (seul ? '|seul' : '');
    if (cadres[cle]) {
      $('#o-cadre').innerHTML = '';
      ouvert = { id: o.id, onglet: onglet, seul: !!seul, cadre: cadres[cle], outil: o, dernierGeste: 0, cle: cle };
      montrer(cle);
      marquerLocal(o.id);
      verifierVersion(o.id).then(function (neuf) { if (neuf && ouvert && ouvert.cle === cle) signal(o.id, 'maj-distante'); });
      return;
    }
    try {
      var html = await lireHtml(o.id);
      if (n !== jeton) return;
      if (!html) { $('#o-cadre').innerHTML = '<div class="vide">Cet outil n\'est plus disponible.</div>'; return; }
      var doc = await preparer(o, onglet, html);
      if (n !== jeton) return;
      var f = document.createElement('iframe');
      f.className = 'qg-outil-iframe';
      f.title = titre(o, onglet);
      f.setAttribute('allow', 'fullscreen; clipboard-read; clipboard-write');
      f.addEventListener('load', function () {
        try {
          var d = f.contentDocument, marquer = function () { if (ouvert) ouvert.dernierGeste = Date.now(); };
          ['input', 'keydown', 'pointerdown', 'change'].forEach(function (t) { d.addEventListener(t, marquer, true); });
          var so = regle(o, onglet).sousOnglet;
          if (so) {
            // Ouvre l'outil sur un de ses onglets internes et n'affiche que celui-là ; l'onglet retenu par Compta reste inchangé
            var w = f.contentWindow, avant = null;
            try { avant = w.localStorage.getItem('flore-tab'); } catch (e) { /* stockage indisponible */ }
            // Un seul onglet : ni le titre de l'outil ni sa barre d'onglets (l'en-tête du QG nomme déjà l'écran)
            d.head.insertAdjacentHTML('beforeend', '<style>[role=tablist] [role=tab]:not(#tb-' + so + '){display:none}.wrap>header,.tabbar{display:none!important}</style>');
            var b = d.getElementById('tb-' + so); if (b) b.click();
            try { if (avant != null) w.localStorage.setItem('flore-tab', avant); else w.localStorage.removeItem('flore-tab'); } catch (e) { /* rien */ }
          }
        } catch (e) { /* cadre fermé */ }
      });
      f.style.display = 'none';
      calque().appendChild(f);
      f.srcdoc = doc;
      cadres[cle] = f;
      $('#o-cadre').innerHTML = '';
      ouvert = { id: o.id, onglet: onglet, seul: !!seul, cadre: f, outil: o, dernierGeste: 0, cle: cle };
      montrer(cle);
      marquerLocal(o.id);
    } catch (e) {
      if (n !== jeton) return;
      $('#o-cadre').innerHTML = '<div class="vide">Impossible d\'ouvrir cet outil. Vérifiez votre connexion. <button type="button" class="btn" data-o="recharger">Réessayer</button></div>';
    }
  }

  function marquerLocal(id) { var b = $('#o-local'); if (b) b.classList.toggle('cache', !(locaux && locaux[id])); }

  // Signaux envoyés par la couche de compatibilité depuis l'outil
  function signal(id, type, detail) {
    if (!ouvert || ouvert.id !== id) return;
    if (type === 'lecture-seule') etat('Lecture seule : vos modifications ne sont pas enregistrées.');
    else if (type === 'echec') etat('Enregistrement impossible pour l\'instant.' + (detail ? ' ' + detail : ''));
    else if (type === 'enregistre') etat('Enregistré à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
    else if (type === 'conflit') { etat('Un collègue a enregistré en même temps : sa version est affichée, la vôtre est gardée de côté dans la base (rien n\'est perdu).', 'Recharger'); }
    else if (type === 'maj-distante') {
      var compat = null;
      try { compat = ouvert.cadre.contentWindow.FLORE_COMPAT; } catch (e) { compat = null; }
      var calme = Date.now() - (ouvert.dernierGeste || 0) > 5000 && !(compat && compat.enAttente());
      if (calme) recharger(); else etat('Une version plus récente a été enregistrée.', 'Recharger');
    }
  }

  function recharger() {
    if (!ouvert) return;
    var o = ouvert.outil, onglet = ouvert.onglet, seul = ouvert.seul, cle = ouvert.cle;
    fermer();
    jeter(cle);
    afficher(o, onglet, seul);
  }

  async function pleinEcran(b) {
    var z = ouvert && ouvert.cadre ? ouvert.cadre : $('#o-zone');
    if (!z) return;
    if (z.requestFullscreen && !document.body.classList.contains('qg-plein')) {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await z.requestFullscreen().catch(function () { document.body.classList.add('qg-plein'); });
    } else {
      document.body.classList.toggle('qg-plein');
    }
    majPlein();
  }
  function majPlein() {
    var b = document.querySelector('[data-o="plein"]');
    if (!b) return;
    var actif = !!document.fullscreenElement || document.body.classList.contains('qg-plein');
    b.textContent = actif ? 'Quitter le plein écran' : 'Plein écran';
    b.setAttribute('aria-pressed', actif ? 'true' : 'false');
  }
  document.addEventListener('fullscreenchange', majPlein);
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest('[data-o]');
    if (!t) return;
    var a = t.getAttribute('data-o');
    if (a === 'plein') pleinEcran(t);
    else if (a === 'recharger') recharger();
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && document.body.classList.contains('qg-plein')) { document.body.classList.remove('qg-plein'); majPlein(); }
  });
  // Fermeture du QG : envoyer ce qui attend encore
  window.addEventListener('pagehide', function () {
    try { if (ouvert && ouvert.cadre.contentWindow.FLORE_COMPAT) ouvert.cadre.contentWindow.FLORE_COMPAT.vider(); } catch (e) { /* rien */ }
  });

  // ================================================================== Interface avec qg.js
  window.QG_OUTILS = {
    charger: charger,
    pour: pour,
    titre: titre,
    signal: signal,
    sousMenu: function (onglet) { return pour(onglet).length > 1; },
    peindreSous: function (onglet) { sousMenu(onglet, pour(onglet), null); },
    ouvrir: function (reste, ctx, onglet) {
      var outils = pour(onglet.id);
      if (!outils.length) { fermer(); window.scrollTo(0, 0); return vide(onglet.titre); }
      var p = String(reste || '').split('/');
      // Outils remplacés (décision du 10/12 : plus d'Archives dans le menu) : renvoi direct vers l'écran qui les remplace.
      // Leur contenu reste en base, rien n'est supprimé.
      // Ancienne adresse de l'outil Artistes dans Technique (#/technique/artistes/<slug>) : vers le rider technique global natif
      if (onglet.id === 'technique' && p[0] === 'artistes') { fermer(); FLORE_ROUTE.aller('#/technique/rider', true); return; }
      if ((ARCHIVES.indexOf(p[0]) >= 0 && !regle({ id: p[0] }, onglet.id).garde) || (onglet.id === 'archives' && !p[0])) {
        var rg = AUSSI[(p[0] || ARCHIVES[0]) + '@archives'];
        // Ancienne fiche d'un artiste (#/artistes/artistes/<slug>) : vers sa nouvelle fiche
        var suite = p[0] === 'artistes' && /^[a-z0-9-]+$/.test(p[1] || '') && p[1] !== 'seul' ? '/' + p[1] : '';
        fermer(); FLORE_ROUTE.aller(rg && rg.lien ? rg.lien.href + suite : '#/', true); return;
      }
      var o = outils.find(function (x) { return x.id === p[0]; });
      if (!o) {
        // Plan en lecture seule : on arrive sur le plan FLORE 2027, pas dans l'outil de dessin
        var defaut = onglet.id === 'plan' && !p[0] && !peut('plan', 'ecriture') && outils.find(function (x) { return x.id === 'plan-flore'; });
        fermer(); FLORE_ROUTE.aller('#/' + onglet.id + '/' + (defaut || outils[0]).id, true); return;
      }
      var seul = p[1] === 'seul';
      sousMenu(onglet.id, outils, o.id);
      if (o.natif) {
        if (ouvert && ouvert.id === o.id && ouvert.onglet === onglet.id) return;
        fermer();
        window.scrollTo(0, 0);
        ouvert = { id: o.id, onglet: onglet.id, natif: window[o.natif] };
        return ouvert.natif.ouvrir($('#vue'));
      }
      if (ouvert && ouvert.id === o.id && ouvert.onglet === onglet.id && ouvert.seul === seul) return;
      fermer();
      window.scrollTo(0, 0);
      afficher(o, onglet.id, seul);
    },
    // Chiffres calculés par un outil (Tableau de bord : synthèse du BP 2027, une seule source de vérité).
    // Si l'outil est déjà ouvert, on le questionne ; sinon il tourne un instant dans un cadre caché, puis le cadre est retiré.
    calculer: async function (id, fonction) {
      var o = liste.find(function (x) { return x.id === id; });
      if (!o || !peut(o.rubrique, 'lecture', o.cible)) return null;
      for (var k in cadres) if (k.indexOf(id + '@') === 0) {
        try { var w0 = cadres[k].contentWindow; if (w0 && typeof w0[fonction] === 'function') { var v0 = w0[fonction](); if (v0) return v0; } } catch (e) { /* cadre en cours */ }
      }
      var html = await lireHtml(id); if (!html) return null;
      var doc = await preparer(o, o.onglet, html);
      return new Promise(function (ok) {
        var f = document.createElement('iframe'), fini = false, essais = 0;
        f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.title = 'Calcul';
        f.style.cssText = 'position:fixed;left:-12000px;top:0;width:1280px;height:900px;border:0;visibility:hidden;pointer-events:none';
        var finir = function (v) {
          if (fini) return; fini = true; ok(v);
          setTimeout(function () { try { if (f.contentWindow && f.contentWindow.FLORE_COMPAT) f.contentWindow.FLORE_COMPAT.fermer(); } catch (e) { /* rien */ } f.remove(); }, 0);
        };
        var tenter = function () {
          try { var w = f.contentWindow; if (w && typeof w[fonction] === 'function') { var v = w[fonction](); if (v) return finir(v); } } catch (e) { /* pas encore prêt */ }
          if (++essais > 60) return finir(null);
          setTimeout(tenter, 250);
        };
        f.addEventListener('load', tenter);
        document.body.appendChild(f);
        f.srcdoc = doc;
      });
    },
    quitter: fermer,
    reinitialiser: function () {
      fermer(); toutJeter(); liste = []; cacheHtml = {}; locaux = null;
      NATIVES.forEach(function (n) { var m = window[n.natif]; if (m && m.reinitialiser) m.reinitialiser(); });
    }
  };
})();
