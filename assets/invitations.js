// FLORE 2027 · Dashboard · Invitations et accréditations (vues natives de l'onglet Invitations)
// Décision de Morgan du 10/12/2026 : « 3 invitations + accréditations zonées ».
//   Invitations (#/invitations/liste[/<partenaire>]) : grand public, partenaire (quota du contrat, « utilisées / quota »), média.
//   Accréditations (#/invitations/accreditations) : artiste, bénévole, équipe ou prestataire, exposant ; chacune ouvre des zones
//   (table zones, dessinées dans ImplantCAD). Elles viennent toutes seules des onglets Artistes, Équipes et Exposants
//   (déclencheurs de la base) ; seules les personnes hors de ces onglets (prestataires…) s'ajoutent ici.
// Liste d'entrée (20/12/2026) : un nom par personne. Les personnes d'une invitation à plusieurs places sont rangées dans
//   invites.note, ligne « Personnes : Prénom Nom ; Prénom Nom » (le reste de la note reste libre). Sans cette ligne, seul le
//   nom de l'invitation compte comme personne nommée ; avec, la ligne fait foi (un lot « Invités de… » n'a aucun nom au départ).
//   Les places sans nom restent « à nommer ». Impression A4 triée par nom de famille, une ligne par personne.
// Tables : invites, accreditations, accreditations_regles, zones ; fonctions invitations_partenaires() (sans montant) et
// accreditations_synchroniser(). Migration 20261211004000_invitations_accreditations de flore-exposants.
// La base décide des droits (rubrique invitations) ; l'écran ne protège rien. Aucune donnée dans ce fichier.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var JOUR_J = '2027-04-17';

  var TYPES = [['grand_public', 'Grand public', 'Grand public'], ['partenaire', 'Partenaire', 'Partenaires'], ['media', 'Média', 'Médias']];
  var TYPE = {}; TYPES.forEach(function (t) { TYPE[t[0]] = t[1]; });
  var ACC_TYPES = [['artiste', 'Artiste', 'Artistes'], ['benevole', 'Bénévole', 'Bénévoles'], ['equipe', 'Équipe ou prestataire', 'Équipe et prestataires', 'Équipe'], ['exposant', 'Exposant', 'Exposants']];
  var ACC_TYPE = {}; ACC_TYPES.forEach(function (t) { ACC_TYPE[t[0]] = t[1]; });
  var SOURCES = { artistes: ['Artistes', '#/artistes/lineup', 'artistes'], equipes: ['Équipes', '#/equipes', 'equipes'], exposants: ['Exposants', '#/exposants', 'exposants'], manuel: ['Ajout ici', null, null] };
  var PALIERS = { majeur: 'Majeur', officiel: 'Officiel', digital: 'Digital', media: 'Média', caution: 'Caution', institution: 'Institution', autre: 'Autre' };

  // ================================================================== Outils communs
  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(rubrique, niveau) {
    var m = moi();
    if (m.admin) return true;
    return (m.acces || []).some(function (a) { return a.rubrique === rubrique && !a.cible && (a.niveau === 'ecriture' || niveau !== 'ecriture'); });
  }
  function ecriture() { var c = window.QG && window.QG.contexte ? window.QG.contexte('invitations') : null; return peut('invitations', 'ecriture') && !(c && c.apercu); }
  function toast(t) { if (window.QG && window.QG.toast) window.QG.toast(t); }
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function fmt(n) { return new Intl.NumberFormat('fr-FR').format(n || 0); }
  function pl(n, un, plusieurs) { return n > 1 ? plusieurs : un; }
  function places(i) { var n = parseInt(i.places, 10); return n > 0 ? n : 1; }
  function deux(n) { return String(n).padStart(2, '0'); }
  function heure(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.getHours() + 'h' + deux(d.getMinutes()); }
  function auj() { var d = new Date(); return d.getFullYear() + '-' + deux(d.getMonth() + 1) + '-' + deux(d.getDate()); }
  function jourJ() { return auj() >= JOUR_J; }
  function maintenant() { var d = new Date(); return deux(d.getDate()) + '/' + deux(d.getMonth() + 1) + '/' + d.getFullYear() + ' à ' + d.getHours() + 'h' + deux(d.getMinutes()); }
  function erreur(e) {
    var m = (e && (e.message || e.error_description)) || '';
    if (/Quota atteint|Choisissez le partenaire|modifiez-la là-bas|Zone inconnue|source/i.test(m)) return m.replace(/\.$/, '') + '.';
    if (/row-level security|permission|Accès refusé|42501/i.test(m) || (e && e.code === '42501')) return 'Action refusée : vos accès ne le permettent pas.';
    if (/fetch|network|load failed/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau et réessayez.';
    return 'Enregistrement impossible pour l\'instant.';
  }
  // Base pas encore à jour (migration absente) : on le dit clairement
  function migrationAbsente(e) { return !!e && /PGRST20[25]|42703|42P01|does not exist|Could not find/i.test((e.code || '') + ' ' + (e.message || '')); }
  // Lecture facultative (ce qui manque) : une table refusée par les droits ne bloque pas l'écran
  function facultatif(p) { return Promise.resolve(p).then(function (r) { return r && !r.error ? (r.data || []) : null; }, function () { return null; }); }
  var ICO = {
    coche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    croix: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    fleche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    impr: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3h10v6M7 17H4v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6h-3M7 14h10v7H7z"/></svg>'
  };

  // ================================================================== Noms : personnes d'une invitation, tri par nom de famille
  var RE_PERS = /^[ \t]*Personnes[ \t]*:(.*)$/im;
  function propre(nom) { return String(nom || '').replace(/[;\r\n]+/g, ',').replace(/\s+/g, ' ').trim().slice(0, 160); }
  /** Personnes nommées d'une invitation. titulaire : le nom de l'invitation est l'une d'elles (faux pour un lot « Invités de… »). */
  function personnesDe(i) {
    var n = places(i), m = RE_PERS.exec(i.note || ''), noms;
    noms = m ? m[1].split(';').map(propre).filter(Boolean) : [propre(i.nom)].filter(Boolean);
    var t = norm(i.nom);
    return { noms: noms, titulaire: noms.some(function (x) { return norm(x) === t; }), places: n,
      aNommer: Math.max(0, n - noms.length), enTrop: Math.max(0, noms.length - n), explicite: !!m };
  }
  function noteLibre(note) { return String(note || '').replace(/^[ \t]*Personnes[ \t]*:.*(\r?\n)?/im, '').trim(); }
  function composerNote(libre, noms) {
    var l = 'Personnes : ' + noms.map(propre).filter(Boolean).join(' ; ');
    return (libre ? l + '\n' + libre : l).slice(0, 2000);
  }
  var PARTICULES = { de: 1, du: 1, des: 1, d: 1, le: 1, la: 1, les: 1, van: 1, von: 1, der: 1, den: 1, di: 1, da: 1, del: 1, della: 1, dos: 1, das: 1, mac: 1, mc: 1, saint: 1, ben: 1, el: 1, al: 1 };
  /** Prénom et nom de famille (le dernier mot, avec ses particules : « Jeanne De Sousa » : De Sousa). Un seul mot : nom de scène. */
  function decouper(nom) {
    var mots = propre(nom).split(' ').filter(Boolean);
    if (mots.length < 2) return { prenom: '', famille: mots.join(' ') };
    var k = mots.length - 1;
    while (k - 1 >= 1 && PARTICULES[norm(mots[k - 1]).replace(/['’]$/, '')]) k--;
    return { prenom: mots.slice(0, k).join(' '), famille: mots.slice(k).join(' ') };
  }
  function cleTri(nom) { var d = decouper(nom); return norm(d.famille + ' ' + d.prenom); }
  function trierNoms(a, b) { return cleTri(a).localeCompare(cleTri(b), 'fr', { sensitivity: 'base' }); }
  /** Nom affiché avec le nom de famille en gras, sans jamais changer l'orthographe ni la casse. */
  function nomAffiche(nom) { var d = decouper(nom); return '<span class="iv-n">' + (d.prenom ? esc(d.prenom) + ' ' : '') + '<b>' + esc(d.famille) + '</b></span>'; }
  window.FLORE_INV = { personnes: personnesDe, cleTri: cleTri, nomAffiche: nomAffiche, norm: norm };

  // ================================================================== Zones (partagées avec le mode accueil)
  var Z = { liste: [], par: {} };
  async function lireZones() {
    var r = await api.client.from('zones').select('code,libelle,couleur,ordre').order('ordre');
    if (r.error) throw r.error;
    Z.liste = r.data || []; Z.par = {};
    Z.liste.forEach(function (z) { Z.par[z.code] = z; });
    return Z.liste;
  }
  // Texte lisible sur la couleur d'une zone (blanc sur les couleurs sombres, encre sur les claires)
  function texteSur(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    if (!m) return '#FFFFFF';
    var c = [m[1], m[2], m[3]].map(function (x) { x = parseInt(x, 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    var L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return L > 0.2 ? '#12263D' : '#FFFFFF';
  }
  function zone(code) { return Z.par[code] || { code: code, libelle: code, couleur: '#7D8B99' }; }
  function trierZones(codes) { return (codes || []).slice().sort(function (a, b) { return (zone(a).ordre || 999) - (zone(b).ordre || 999); }); }
  /** Puces des zones (dans l'ordre du plan). classe : '' (liste), 'plein' (couleur pleine, accueil). */
  function puces(codes, classe) {
    var L = trierZones(codes);
    if (!L.length) return '<span class="zn vide">Aucune zone</span>';
    return L.map(function (c) {
      var z = zone(c);
      return '<span class="zn' + (classe ? ' ' + classe : '') + '" style="--z:' + esc(z.couleur) + ';--zt:' + texteSur(z.couleur) + '"><i></i>' + esc(z.libelle) + '</span>';
    }).join('');
  }
  window.FLORE_ZONES = { lire: lireZones, puces: puces, zone: zone, liste: function () { return Z.liste; }, texteSur: texteSur };

  // ================================================================== Doublons entre invitations et accréditations
  function doublons(invites, accs) {
    var actives = (accs || []).filter(function (a) { return !a.retiree_le; }), parNom = {};
    actives.forEach(function (a) { var k = norm(a.nom); (parNom[k] = parNom[k] || []).push(a); });
    var L = [];
    (invites || []).forEach(function (i) {
      personnesDe(i).noms.forEach(function (n) { var a = parNom[norm(n)]; if (a) L.push({ nom: n, invitation: i, acc: a[0], k: 'inv' }); });
    });
    Object.keys(parNom).forEach(function (k) { if (parNom[k].length > 1) L.push({ nom: parNom[k][0].nom, accs: parNom[k], k: 'acc' }); });
    return L;
  }

  // ================================================================== Feuille A4 (aperçu, puis impression : ni onglet ni téléchargement)
  var IMP = null;
  function apercuImpression(titre, html) {
    fermerImpression();
    var d = document.createElement('div');
    d.className = 'iv-imp';
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', titre);
    d.innerHTML = '<div class="iv-imp-barre"><div><b>' + esc(titre) + '</b><span>Aperçu A4, tel qu\'il sortira de l\'imprimante</span></div>' +
      '<button type="button" class="btn lime" data-imp="imprimer">' + ICO.impr + 'Imprimer</button>' +
      '<button type="button" class="btn sec" data-imp="fermer">Fermer</button></div>' +
      '<div class="iv-imp-scene"><article class="iv-a4">' + html + '</article></div>';
    d.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-imp]');
      if (!b) { if (ev.target.classList.contains('iv-imp-scene')) fermerImpression(); return; }
      if (b.getAttribute('data-imp') === 'imprimer') window.print(); else fermerImpression();
    });
    IMP = { el: d, retour: document.activeElement, clavier: function (ev) { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); fermerImpression(); } } };
    window.addEventListener('keydown', IMP.clavier, true);
    document.body.appendChild(d);
    document.documentElement.classList.add('iv-impression');
    d.querySelector('[data-imp="imprimer"]').focus({ preventScroll: true });
  }
  function fermerImpression() {
    if (!IMP) return;
    window.removeEventListener('keydown', IMP.clavier, true);
    IMP.el.remove(); document.documentElement.classList.remove('iv-impression');
    try { if (IMP.retour && IMP.retour.focus) IMP.retour.focus({ preventScroll: true }); } catch (e) { /* élément disparu */ }
    IMP = null;
  }
  window.addEventListener('hashchange', fermerImpression);
  function enteteFeuille(titre, sous, chiffres) {
    return '<header class="ivf-tete"><div><p class="ivf-sur">FLORE Festival · Samedi 17 avril 2027 · Ainterexpo, Bourg-en-Bresse</p><h1>' + esc(titre) + '</h1>' +
      '<p class="ivf-sous">' + sous + '</p></div><p class="ivf-chiffres">' + chiffres + '</p></header>';
  }
  function lettreDe(nom) { var c = cleTri(nom).charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; }

  // ================================================================== Invitations
  var V = null;

  async function lireInvitations() {
    var c = api.client;
    var r = await Promise.all([
      c.from('invites').select('id,nom,structure,type,places,confirme,partenaire_id,note,arrives,present_le,cree_le').order('nom'),
      c.rpc('invitations_partenaires'),
      facultatif(c.from('accreditations').select('id,nom,type,retiree_le'))
    ]);
    if (r[0].error) throw r[0].error;
    if (r[1].error) throw r[1].error;
    return { invites: r[0].data || [], parts: r[1].data || [], accs: r[2] || [] };
  }
  async function actualiserInv() {
    if (!V) return;
    var n = ++V.lecture;
    try {
      var d = await lireInvitations();
      if (!V || n !== V.lecture) return;
      V.invites = d.invites; V.parts = d.parts; V.accs = d.accs; V.charge = true; V.erreur = null;
    } catch (e) {
      if (!V || n !== V.lecture) return;
      V.erreur = e;
    }
    rendreInv();
  }
  function partDe(id) { return V.parts.find(function (p) { return p.id === id; }); }
  function partSlug(slug) { return V.parts.find(function (p) { return p.slug === slug; }); }
  function depuisHashInv() {
    var m = /^#\/invitations\/liste\/([a-z0-9-]+)/.exec(FLORE_ROUTE.hash());
    V.focus = m ? m[1] : null;
  }
  function viaDe(i) { var p = i.partenaire_id && partDe(i.partenaire_id); return i.type === 'partenaire' ? (p ? p.nom : 'Partenaire') : (i.structure || ''); }

  function kpi(lib, val, sous, classe, attrs) {
    return '<div class="iv-kpi' + (classe ? ' ' + classe : '') + '"' + (attrs || '') + '><span class="iv-kpi-lib">' + esc(lib) + '</span><b class="chiffre">' + val + '</b>' + (sous ? '<small>' + sous + '</small>' : '') + '</div>';
  }
  function jauge(n, q) {
    if (q == null) return '';
    var p = q ? Math.min(100, Math.round(n / q * 100)) : 100;
    return '<span class="iv-jauge' + (n > q ? ' trop' : n === q ? ' plein' : '') + '" aria-hidden="true"><i style="width:' + p + '%"></i></span>';
  }

  function stats() {
    var par = {}; TYPES.forEach(function (t) { par[t[0]] = { inv: 0, places: 0, noms: 0 }; });
    var S = { par: par, places: 0, noms: 0, aNommer: 0, arr: 0, aConfirmer: [], sansNom: [], enTrop: [] };
    V.invites.forEach(function (i) {
      var P = personnesDe(i), s = par[i.type] || par.grand_public, nn = Math.min(P.noms.length, P.places);
      s.inv++; s.places += P.places; s.noms += nn;
      S.places += P.places; S.noms += nn; S.aNommer += P.aNommer; S.arr += i.arrives || 0;
      if (!i.confirme) S.aConfirmer.push(i);
      if (P.aNommer) S.sansNom.push({ i: i, n: P.aNommer });
      if (P.enTrop) S.enTrop.push({ i: i, n: P.enTrop });
    });
    S.quotas = V.parts.filter(function (p) { return p.quota != null; });
    S.quotaTot = S.quotas.reduce(function (a, p) { return a + p.quota; }, 0);
    S.quotaUtil = S.quotas.reduce(function (a, p) { return a + Math.min(p.places, p.quota); }, 0);
    S.aRenseigner = V.parts.filter(function (p) { return p.quota == null && p.statut === 'signe'; });
    S.libres = S.quotas.filter(function (p) { return p.places < p.quota; });
    S.audela = S.quotas.filter(function (p) { return p.places > p.quota; });
    S.doublons = doublons(V.invites, V.accs).filter(function (d) { return d.k === 'inv'; });
    return S;
  }

  function rendreInv() {
    if (!V) return;
    var z = document.getElementById('iv-vue'); if (!z) return;
    if (!V.charge) {
      z.innerHTML = V.erreur ? '<div class="vide">' + (migrationAbsente(V.erreur) ? 'La base n\'est pas encore à jour pour les trois types d\'invitation (migration invitations_accreditations à appliquer).' : 'Lecture impossible pour l\'instant. <button type="button" class="lien" data-iv="relire">Réessayer</button>') + '</div>' : '<div class="chargement">Chargement…</div>';
      return;
    }
    var garde = memoriserFocus(z);
    depuisHashInv();
    var ecr = ecriture(), S = stats(), foc = V.focus && partSlug(V.focus), jour = jourJ() || S.arr > 0;
    var P = S.par;
    var h = '<div class="titre-vue iv-titre"><div class="iv-titre-t"><h1>Invitations</h1><p>Liste d\'entrée du samedi 17 avril 2027 · ' + fmt(V.invites.length) + ' ' + pl(V.invites.length, 'invitation', 'invitations') + ', ' + fmt(S.places) + ' ' + pl(S.places, 'place', 'places') + '</p></div>' +
        '<div class="iv-titre-act"><button type="button" class="btn sec" data-iv="imprimer">' + ICO.impr + 'Liste d\'entrée A4</button>' +
        (ecr ? '<button type="button" class="btn lime" data-iv="ajouter">Ajouter une invitation</button>' : '') + '</div></div>' +
      '<div class="iv-kpis' + (jour ? ' cinq' : '') + '">' +
        kpi('Grand public', fmt(P.grand_public.places), fmt(P.grand_public.inv) + ' ' + pl(P.grand_public.inv, 'invitation', 'invitations')) +
        kpi('Partenaires', fmt(P.partenaire.places) + (S.quotas.length ? '<small> / ' + fmt(S.quotaTot) + '</small>' : ''),
          S.quotas.length ? 'places saisies sur les quotas des contrats' : 'quotas des contrats à renseigner') +
        kpi('Médias', fmt(P.media.places), fmt(P.media.inv) + ' ' + pl(P.media.inv, 'invitation', 'invitations')) +
        kpi('Nommées', fmt(S.noms) + '<small> / ' + fmt(S.places) + '</small>', S.aNommer ? '<span class="iv-orange">' + fmt(S.aNommer) + ' ' + pl(S.aNommer, 'place', 'places') + ' à nommer</span>' : 'chaque place a un nom', S.aNommer ? 'manque' : 'ok') +
        (jour ? kpi('Arrivés', fmt(S.arr) + '<small> / ' + fmt(S.places) + '</small>', 'pointés à l\'accueil', 'jour') : '') +
      '</div>' +
      '<div class="iv-deux">' + blocManqueInv(S) + blocQuotas(foc, S) + '</div>' +
      blocListe(foc, ecr, S, jour);
    z.innerHTML = h;
    restaurerFocus(z, garde);
  }

  // Ce qui manque : chaque ligne est cliquable (filtre la liste, ou ouvre le partenaire)
  function ligneManque(n, titre, detail, attrs, ton) {
    return '<li><button type="button" class="iv-m' + (ton ? ' ' + ton : '') + '" ' + attrs + '><b class="iv-m-n chiffre">' + fmt(n) + '</b><span class="iv-m-t"><strong>' + titre + '</strong>' + (detail ? '<small>' + detail + '</small>' : '') + '</span>' + ICO.fleche + '</button></li>';
  }
  function resume(L, f, max) {
    max = max || 4;
    var t = L.slice(0, max).map(f).join(' · ');
    return L.length > max ? t + ' · et ' + (L.length - max) + ' ' + pl(L.length - max, 'autre', 'autres') : t;
  }
  function blocManqueInv(S) {
    var L = [];
    if (S.aNommer) L.push(ligneManque(S.aNommer, pl(S.aNommer, 'place sans nom', 'places sans nom'), resume(S.sansNom, function (x) { return esc(x.i.nom) + ' ' + x.n; }), 'data-iv="filtre" data-f="a_nommer"', 'orange'));
    if (S.aConfirmer.length) L.push(ligneManque(S.aConfirmer.length, pl(S.aConfirmer.length, 'invitation à confirmer', 'invitations à confirmer'), resume(S.aConfirmer, function (i) { return esc(i.nom); }), 'data-iv="filtre" data-f="a_confirmer"', 'orange'));
    if (S.libres.length) {
      var reste = S.libres.reduce(function (a, p) { return a + p.quota - p.places; }, 0);
      L.push(ligneManque(reste, pl(reste, 'place partenaire pas encore attribuée', 'places partenaires pas encore attribuées'), resume(S.libres, function (p) { return esc(p.nom) + ' ' + p.places + ' / ' + p.quota; }, 5) + '. Les noms viennent des partenaires.', 'data-iv="filtre" data-f="partenaire"'));
    }
    if (S.aRenseigner.length) L.push(ligneManque(S.aRenseigner.length, pl(S.aRenseigner.length, 'quota partenaire à renseigner', 'quotas partenaires à renseigner'), resume(S.aRenseigner, function (p) { return esc(p.nom); }) + ' : lire le contrat.', 'data-iv="quota" data-id="' + esc(S.aRenseigner[0].id) + '"'));
    if (S.audela.length) L.push(ligneManque(S.audela.length, 'au-delà du quota du contrat', resume(S.audela, function (p) { return esc(p.nom) + ' ' + p.places + ' / ' + p.quota; }), 'data-iv="filtre" data-f="partenaire"', 'rouge'));
    if (S.enTrop.length) L.push(ligneManque(S.enTrop.length, 'plus de noms que de places', resume(S.enTrop, function (x) { return esc(x.i.nom); }), 'data-iv="ouvrir" data-id="' + esc(S.enTrop[0].i.id) + '"', 'rouge'));
    if (S.doublons.length) L.push(ligneManque(S.doublons.length, pl(S.doublons.length, 'personne invitée et accréditée', 'personnes invitées et accréditées'), resume(S.doublons, function (d) { return esc(d.nom) + ' (' + esc(ACC_TYPE[d.acc.type] || '') + ')'; }) + ' : l\'accréditation suffit, retirer le nom de l\'invitation.', 'data-iv="ouvrir" data-id="' + esc(S.doublons[0].invitation.id) + '"', 'rouge'));
    return '<section class="iv-carte iv-manque"><h2>Ce qui manque</h2>' +
      (L.length ? '<ul class="iv-m-l">' + L.join('') + '</ul>' : '<p class="iv-ok">' + ICO.coche + 'Rien ne manque : chaque place a un nom et chaque invitation est confirmée.</p>') + '</section>';
  }

  function blocQuotas(foc, S) {
    var L = V.parts;
    var ecrQ = peut('partenaires', 'ecriture') && ecriture();
    if (!L.length) return '<section class="iv-carte iv-quotas"><h2>Quotas des partenaires</h2><p class="iv-pale">Aucun partenaire signé pour le moment.</p></section>';
    return '<section class="iv-carte iv-quotas"><h2>Quotas des partenaires <small>' + (S.quotas.length ? fmt(S.quotaUtil) + ' / ' + fmt(S.quotaTot) + ' places attribuées' : 'places attribuées / quota du contrat') + '</small></h2>' +
      '<ul class="iv-q">' + L.map(function (p) {
        var val = p.quota == null ? '<span class="iv-q-txt"><b class="chiffre">' + fmt(p.places) + '</b> <span class="iv-orange">quota à renseigner</span></span>'
          : '<span class="iv-q-txt">' + (p.places > p.quota ? '<span class="tag rouge">Au-delà</span> ' : p.places === p.quota ? '<span class="tag vert">Complet</span> ' : '') +
            '<b class="chiffre">' + fmt(p.places) + '</b><span class="chiffre iv-pale"> / ' + fmt(p.quota) + '</span></span>';
        return '<li class="' + (foc && foc.id === p.id ? 'on' : '') + '"><a class="iv-q-nom" href="#/invitations/liste/' + esc(p.slug) + '">' + esc(p.nom) + '<small>' + esc(PALIERS[p.palier] || '') + '</small></a>' +
          '<span class="iv-q-val">' + val + jauge(p.places, p.quota) + '</span>' +
          (ecrQ ? '<label class="iv-q-edit"><span class="sr">Quota du contrat de ' + esc(p.nom) + '</span><input type="number" min="0" max="500" inputmode="numeric" data-iv-quota="' + esc(p.id) + '" value="' + (p.quota == null ? '' : p.quota) + '" placeholder="Quota"></label>' : '') +
          '</li>';
      }).join('') + '</ul>' +
      (ecrQ ? '<p class="iv-note">Le quota vient du contrat de chaque partenaire. Au-delà, la base refuse l\'invitation.</p>' : '') + '</section>';
  }

  var FILTRES = [['tous', 'Toutes'], ['grand_public', 'Grand public'], ['partenaire', 'Partenaires'], ['media', 'Médias'], ['a_nommer', 'À nommer'], ['a_confirmer', 'À confirmer']];
  function passeFiltre(i, f) {
    if (f === 'tous') return true;
    if (f === 'a_nommer') return personnesDe(i).aNommer > 0;
    if (f === 'a_confirmer') return !i.confirme;
    return i.type === f;
  }
  function visibles(foc) {
    var q = norm(V.q), mots = q ? q.split(' ') : [];
    return V.invites.filter(function (i) {
      if (foc && i.partenaire_id !== foc.id) return false;
      if (!foc && !passeFiltre(i, V.filtre)) return false;
      var t = norm(i.nom + ' ' + viaDe(i) + ' ' + personnesDe(i).noms.join(' '));
      return mots.every(function (m) { return t.indexOf(m) >= 0; });
    }).sort(function (a, b) { return cleInv(a).localeCompare(cleInv(b), 'fr', { sensitivity: 'base' }); });
  }
  // Tri de la liste : nom de famille du titulaire ; un lot « Invités de… » se range à son intitulé
  function cleInv(i) { var P = personnesDe(i); return P.explicite && !P.titulaire ? norm(i.nom) : cleTri(i.nom); }

  function blocListe(foc, ecr, S, jour) {
    var L = visibles(foc);
    var filtres = foc ? '<span class="puce on">Partenaire : ' + esc(foc.nom) + ' <a class="iv-retirer" href="#/invitations/liste" aria-label="Voir toutes les invitations">' + ICO.croix + '</a></span>'
      : FILTRES.map(function (f) {
          var n = V.invites.filter(function (i) { return passeFiltre(i, f[0]); }).length;
          if ((f[0] === 'a_nommer' || f[0] === 'a_confirmer') && !n && V.filtre !== f[0]) return '';
          return '<button type="button" class="puce' + (V.filtre === f[0] ? ' on' : '') + (f[0] === 'a_nommer' || f[0] === 'a_confirmer' ? ' iv-puce-manque' : '') + '" data-iv="filtre" data-f="' + f[0] + '" aria-pressed="' + (V.filtre === f[0]) + '">' +
            (TYPE[f[0]] ? '<i class="iv-pt iv-t-' + f[0] + '"></i>' : '') + esc(f[1]) + ' <span class="chiffre">' + n + '</span></button>';
        }).join('');
    var corps = !L.length ? '<div class="vide">' + (!V.invites.length ? 'Aucune invitation pour le moment.' + (ecr ? ' <button type="button" class="lien" data-iv="ajouter">Ajouter la première</button>' : '') : 'Aucune invitation ne correspond.') + '</div>'
      : '<div class="tb iv-tb"><table class="iv-table"><thead><tr><th class="iv-c-ok"><span class="sr">Confirmée</span></th><th>Invitation et personnes</th><th>Type</th><th>Invité par</th><th class="num">Noms</th>' + (jour ? '<th class="num">Arrivés</th>' : '') + '</tr></thead><tbody>' +
        L.map(function (i) { return ligneInv(i, ecr, jour); }).join('') + '</tbody></table></div>';
    return '<section class="iv-liste"><div class="filtres iv-filtres"><div class="puces">' + filtres + '</div>' +
      '<input type="search" id="iv-q" placeholder="Chercher un nom, une structure" value="' + esc(V.q) + '" aria-label="Rechercher une invitation"></div>' + corps + '</section>';
  }

  /** Les personnes sous le nom de l'invitation : « avec Camille Martin », « + 1 à nommer », ou « 10 places sans nom » pour un lot. */
  function lignePersonnes(i, P) {
    var autres = P.noms.filter(function (n) { return norm(n) !== norm(i.nom); }), h = [];
    if (autres.length) h.push('<span class="iv-avec">' + (P.titulaire ? 'avec ' : '') + autres.map(function (n) { return '<span>' + esc(n) + '</span>'; }).join(', ') + '</span>');
    if (P.aNommer) h.push('<span class="iv-anommer">' + (P.noms.length ? '+ ' + P.aNommer + ' à nommer' : P.aNommer + ' ' + pl(P.aNommer, 'place sans nom', 'places sans nom')) + '</span>');
    if (P.enTrop) h.push('<span class="iv-entrop">' + P.enTrop + ' ' + pl(P.enTrop, 'nom', 'noms') + ' de trop</span>');
    return h.length ? '<span class="iv-pers">' + h.join('') + '</span>' : '';
  }

  function ligneInv(i, ecr, jour) {
    var P = personnesDe(i), via = viaDe(i), p = i.partenaire_id && partDe(i.partenaire_id), nn = Math.min(P.noms.length, P.places);
    var noms = '<span class="iv-noms' + (P.aNommer ? ' manque' : ' ok') + '"><b class="chiffre">' + nn + '</b> / ' + P.places + '</span>';
    return '<tr data-id="' + esc(i.id) + '" class="cl' + (i.confirme ? ' ok' : '') + '" data-iv="ouvrir" tabindex="0">' +
      '<td class="iv-c-ok">' + (ecr ? '<button type="button" class="iv-coche" data-iv="confirme" aria-pressed="' + !!i.confirme + '" aria-label="' + (i.confirme ? 'Confirmée. Retirer la confirmation' : 'Marquer comme confirmée') + '" title="' + (i.confirme ? 'Confirmée' : 'À confirmer') + '">' + ICO.coche + '</button>'
        : '<span class="iv-coche" aria-pressed="' + !!i.confirme + '" title="' + (i.confirme ? 'Confirmée' : 'À confirmer') + '">' + ICO.coche + '</span>') + '</td>' +
      '<th scope="row" class="iv-c-nom"><span class="iv-nom">' + (P.titulaire || !P.explicite ? nomAffiche(i.nom) : '<b>' + esc(i.nom) + '</b>') + (i.confirme ? '' : '<span class="tag manque iv-tag-conf">À confirmer</span>') + '</span>' + lignePersonnes(i, P) + '</th>' +
      '<td class="iv-c-type"><span class="tag iv-tag iv-t-' + esc(i.type) + '">' + esc(TYPE[i.type] || i.type) + '</span></td>' +
      '<td class="iv-c-struct">' + (i.type === 'partenaire' && p ? '<a href="#/invitations/liste/' + esc(p.slug) + '">' + esc(p.nom) + '</a>' : esc(via) || '<span class="iv-pale">Non précisé</span>') + '</td>' +
      '<td class="num iv-c-noms">' + noms + '</td>' +
      (jour ? '<td class="num iv-c-arr">' + (i.arrives ? '<span class="tag vert">' + i.arrives + ' / ' + P.places + '</span>' : '<span class="iv-pale">0</span>') + '</td>' : '') + '</tr>';
  }

  // Garder la saisie en cours pendant un nouveau rendu (temps réel)
  function memoriserFocus(z) {
    var a = document.activeElement;
    if (!a || !z.contains(a)) return null;
    var tr = a.closest('tr[data-id]');
    return { id: a.id || null, tr: tr ? tr.getAttribute('data-id') : null, f: a.getAttribute('data-f'), q: a.getAttribute('data-iv-quota'), debut: a.selectionStart, fin: a.selectionEnd, valeur: a.value };
  }
  function restaurerFocus(z, g) {
    if (!g) return;
    var el = g.id ? document.getElementById(g.id) : g.q ? z.querySelector('[data-iv-quota="' + g.q + '"]') : g.tr ? z.querySelector('tr[data-id="' + g.tr + '"] [data-f="' + g.f + '"]') : null;
    if (!el) return;
    if (g.q && el.value !== g.valeur) el.value = g.valeur;
    el.focus({ preventScroll: true });
    try { if (g.debut != null) el.setSelectionRange(g.debut, g.fin); } catch (e) { /* champ nombre */ }
  }

  // ------------------------------------------------------------------ Fiche d'une invitation (ajout et modification)
  function feuilleInv(i) {
    var nouveau = !i, ecr = ecriture(), foc = V.focus && partSlug(V.focus);
    i = i || { type: foc ? 'partenaire' : 'grand_public', nom: '', structure: '', places: 1, confirme: false, partenaire_id: foc ? foc.id : (V.partChoisi || null), note: '' };
    var P = personnesDe(i);
    V.fiche = { id: i.id || null, type: i.type, noms: nouveau ? [] : P.noms.slice(), places: places(i), lie: nouveau || (P.titulaire && norm(P.noms[0]) === norm(i.nom)) };
    var d = document.getElementById('iv-feuille');
    var choix = V.parts.filter(function (p) { return p.statut === 'signe' || p.quota != null || p.id === i.partenaire_id; });
    d.innerHTML = '<form class="ac-form iv-fiche" id="iv-fiche" method="dialog" novalidate data-id="' + esc(i.id || '') + '">' +
      '<div class="ac-form-tete"><h2>' + (nouveau ? 'Ajouter une invitation' : esc(i.nom)) + '</h2><button type="button" class="fermer" data-ivf="fermer" aria-label="Fermer">×</button></div>' +
      '<div class="iv-seg" role="radiogroup" aria-label="Type d\'invitation">' + TYPES.map(function (x) {
        return '<button type="button" role="radio" class="iv-t-' + x[0] + '" data-ivf="type" data-t="' + x[0] + '" aria-checked="' + (x[0] === i.type) + '"' + (ecr ? '' : ' disabled') + '>' + esc(x[1]) + '</button>';
      }).join('') + '</div>' +
      '<div class="form iv-fiche-champs">' +
        '<div class="champ large"><label for="ivf-nom">Au nom de <span class="iv-pale">la personne qui reçoit l\'invitation, ou « Invités de… » pour un lot</span></label><input id="ivf-nom" maxlength="160" autocomplete="off" value="' + esc(i.nom) + '"' + (ecr ? '' : ' disabled') + '></div>' +
        '<div class="champ large" id="ivf-part-champ"' + (i.type === 'partenaire' ? '' : ' hidden') + '><label for="ivf-part">Partenaire</label><select id="ivf-part"' + (ecr ? '' : ' disabled') + '><option value="">Choisir le partenaire</option>' + choix.map(function (p) {
          var libre = p.quota == null ? 'quota à renseigner' : (p.places + ' / ' + p.quota);
          return '<option value="' + esc(p.id) + '"' + (p.id === i.partenaire_id ? ' selected' : '') + '>' + esc(p.nom) + ' · ' + libre + '</option>';
        }).join('') + '</select></div>' +
        '<div class="champ large" id="ivf-struct-champ"' + (i.type === 'partenaire' ? ' hidden' : '') + '><label for="ivf-struct" id="ivf-struct-lib">' + (i.type === 'media' ? 'Média' : 'Invité par ou à quel titre') + ' <span class="iv-pale">facultatif</span></label><input id="ivf-struct" maxlength="200" autocomplete="off" value="' + esc(i.structure || '') + '"' + (ecr ? '' : ' disabled') + '></div>' +
        '<div class="champ iv-fiche-places"><label for="ivf-places">Places</label><input id="ivf-places" type="number" inputmode="numeric" min="1" max="99" value="' + places(i) + '"' + (ecr ? '' : ' disabled') + '></div>' +
        '<label class="iv-fiche-conf"><input type="checkbox" id="ivf-conf"' + (i.confirme ? ' checked' : '') + (ecr ? '' : ' disabled') + '><span>Confirmée</span></label>' +
      '</div>' +
      '<fieldset class="ac-zfs iv-fiche-pers"><legend>Personnes sur la liste d\'entrée</legend><ol id="ivf-pers"></ol>' +
        '<p class="iv-note">Une ligne par place. Une place vide reste « à nommer » ; elle apparaît à part sur la liste d\'entrée.</p></fieldset>' +
      '<div class="champ"><label for="ivf-note">Note <span class="iv-pale">source, échange, précision</span></label><textarea id="ivf-note" rows="2" maxlength="1500"' + (ecr ? '' : ' disabled') + '>' + esc(noteLibre(i.note)) + '</textarea></div>' +
      '<p class="iv-msg" id="ivf-msg" role="alert"></p>' +
      '<div class="ac-form-actions">' +
        (!nouveau && ecr ? '<button type="button" class="btn rouge" data-ivf="supprimer">Supprimer</button>' : '<span></span>') +
        '<div class="actions"><button type="button" class="btn sec" data-ivf="fermer">' + (ecr ? 'Annuler' : 'Fermer') + '</button>' + (ecr ? '<button type="submit" class="btn lime" id="ivf-ok">' + (nouveau ? 'Ajouter' : 'Enregistrer') + '</button>' : '') + '</div></div></form>';
    rendrePersonnes();
    if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
    setTimeout(function () { var n = document.getElementById(nouveau ? 'ivf-nom' : 'ivf-places'); if (n && nouveau) n.focus(); }, 50);
  }
  function lireNomsFiche() {
    var L = document.querySelectorAll('#ivf-pers input');
    if (!L.length || !V.fiche) return;
    V.fiche.noms = Array.prototype.map.call(L, function (x) { return x.value; });
  }
  function rendrePersonnes() {
    var ol = document.getElementById('ivf-pers'); if (!ol || !V.fiche) return;
    var F = V.fiche, ecr = ecriture(), n = Math.max(1, Math.min(99, F.places)), nom = (document.getElementById('ivf-nom') || {}).value || '';
    var h = '';
    for (var k = 0; k < n; k++) {
      var v = F.noms[k] != null ? F.noms[k] : (k === 0 && F.lie ? nom : '');
      h += '<li><label class="sr" for="ivf-p' + k + '">Personne ' + (k + 1) + '</label><span class="iv-fiche-num chiffre">' + (k + 1) + '</span>' +
        '<input id="ivf-p' + k + '" data-k="' + k + '" maxlength="160" autocomplete="off" value="' + esc(v) + '" placeholder="' + (k === 0 ? 'Prénom Nom' : 'À nommer') + '"' + (ecr ? '' : ' disabled') + '></li>';
    }
    var trop = F.noms.slice(n).map(propre).filter(Boolean);
    if (trop.length) h += '<li class="iv-fiche-trop">Au-delà des places : ' + trop.map(esc).join(', ') + ' (sera retiré à l\'enregistrement, ou ajoutez des places)</li>';
    ol.innerHTML = h;
  }
  function changerTypeFiche(t) {
    if (!V.fiche) return;
    V.fiche.type = t;
    document.querySelectorAll('#iv-fiche [data-ivf="type"]').forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-t') === t)); });
    document.getElementById('ivf-part-champ').hidden = t !== 'partenaire';
    document.getElementById('ivf-struct-champ').hidden = t === 'partenaire';
    var lib = document.getElementById('ivf-struct-lib'); if (lib) lib.innerHTML = (t === 'media' ? 'Média' : 'Invité par ou à quel titre') + ' <span class="iv-pale">facultatif</span>';
  }
  function fermerFeuilleInv() { var d = document.getElementById('iv-feuille'); if (d && d.open) { if (d.close) d.close(); else d.removeAttribute('open'); } if (V) V.fiche = null; }

  async function enregistrerInv() {
    var F = V.fiche, msg = document.getElementById('ivf-msg'); if (!F) return;
    lireNomsFiche();
    var nom = propre(document.getElementById('ivf-nom').value), nb = Math.min(99, Math.max(1, parseInt(document.getElementById('ivf-places').value, 10) || 1));
    if (!nom) { msg.textContent = 'Indiquez au nom de qui est l\'invitation.'; document.getElementById('ivf-nom').focus(); return; }
    var noms = F.noms.slice(0, nb).map(propre).filter(Boolean);
    var libre = noteLibre(document.getElementById('ivf-note').value).replace(/^[ \t]*Personnes[ \t]*:.*$/gim, '').trim();
    var ligne = { nom: nom, type: F.type, places: nb, confirme: document.getElementById('ivf-conf').checked, note: composerNote(libre, noms) };
    if (F.type === 'partenaire') {
      ligne.partenaire_id = document.getElementById('ivf-part').value || null;
      if (!ligne.partenaire_id) { msg.textContent = 'Choisissez le partenaire.'; document.getElementById('ivf-part').focus(); return; }
      ligne.structure = null;
    } else { ligne.partenaire_id = null; ligne.structure = propre(document.getElementById('ivf-struct').value) || null; }
    var b = document.getElementById('ivf-ok'); if (b) b.disabled = true;
    var r = F.id ? await api.client.from('invites').update(ligne).eq('id', F.id).select('id') : await api.client.from('invites').insert(ligne).select('id');
    if (b) b.disabled = false;
    if (r.error || !r.data || !r.data.length) { msg.textContent = r.error ? erreur(r.error) : 'Action refusée : vos accès ne le permettent pas.'; return; }
    if (ligne.partenaire_id) V.partChoisi = ligne.partenaire_id;
    var nouveau = !F.id;
    fermerFeuilleInv();
    toast(nouveau ? nom + ' ajouté' + (noms.length < nb ? ', ' + (nb - noms.length) + ' à nommer' : '') : 'Invitation enregistrée');
    actualiserInv();
  }

  async function modifierInv(id, champs) {
    var i = V.invites.find(function (x) { return x.id === id; }); if (!i) return;
    var avant = Object.assign({}, i);
    Object.assign(i, champs); rendreInv();
    var r = await api.client.from('invites').update(champs).eq('id', id).select('id');
    if (r.error || !r.data || !r.data.length) {
      Object.assign(i, avant); rendreInv();
      toast(r.error ? erreur(r.error) : 'Action refusée : vos accès ne le permettent pas.');
    }
  }

  // ------------------------------------------------------------------ Liste d'entrée A4
  function imprimerInv() {
    var gens = [], lots = [], nonConf = 0;
    V.invites.forEach(function (i) {
      var P = personnesDe(i), via = viaDe(i);
      P.noms.slice(0, P.places).forEach(function (n) {
        // Titulaire (invitation à son nom), accompagnant (« Avec Paul Martin »), ou personne d'un lot (« Invités d'… »)
        var rel = norm(n) === norm(i.nom) ? (P.places > 1 ? 'Titulaire, ' + P.places + ' places' : '') : P.titulaire ? 'Avec ' + i.nom : i.nom;
        gens.push({ nom: n, type: TYPE[i.type] || i.type, via: via, rel: rel, conf: !!i.confirme });
        if (!i.confirme) nonConf++;
      });
      if (P.aNommer) lots.push({ i: i, n: P.aNommer, via: via, titre: P.titulaire ? 'Avec ' + i.nom : i.nom });
    });
    gens.sort(function (a, b) { return trierNoms(a.nom, b.nom); });
    var sansNom = lots.reduce(function (a, l) { return a + l.n; }, 0);
    var h = enteteFeuille('Liste d\'entrée des invités', 'Arrêtée le ' + maintenant() + '. Triée par nom de famille. Une ligne par personne : cochez à l\'arrivée.',
      '<b>' + fmt(gens.length) + '</b> ' + pl(gens.length, 'personne nommée', 'personnes nommées') + (sansNom ? '<br><b>' + fmt(sansNom) + '</b> ' + pl(sansNom, 'place sans nom', 'places sans nom') : ''));
    if (!gens.length) h += '<p class="ivf-vide">Aucune personne nommée pour le moment.</p>';
    else {
      var lettre = '';
      h += '<table class="ivf-t"><thead><tr><th class="ivf-case"><span class="sr">Arrivé</span></th><th>Nom</th><th>Invitation</th><th>Invité par</th></tr></thead><tbody>' +
        gens.map(function (g) {
          var l = lettreDe(g.nom), sep = l !== lettre ? '<tr class="ivf-lettre"><td colspan="4">' + l + '</td></tr>' : '';
          lettre = l;
          return sep + '<tr><td class="ivf-case"><i></i></td><td class="ivf-nom">' + nomAffiche(g.nom) + (g.conf ? '' : ' <span class="ivf-nc">non confirmée</span>') + '</td>' +
            '<td>' + esc(g.type) + (g.rel ? '<small>' + esc(g.rel) + '</small>' : '') + '</td><td>' + esc(g.via) + '</td></tr>';
        }).join('') + '</tbody></table>';
    }
    if (lots.length) {
      h += '<h2 class="ivf-h2">Places sans nom</h2><p class="ivf-aide">Le nom n\'est pas encore connu. À l\'accueil : demander de la part de qui, écrire le nom, cocher une case par personne.</p>' +
        '<table class="ivf-t ivf-lots"><thead><tr><th>Invitation</th><th>Invité par</th><th>Places</th></tr></thead><tbody>' +
        lots.sort(function (a, b) { return cleInv(a.i).localeCompare(cleInv(b.i), 'fr', { sensitivity: 'base' }); }).map(function (l) {
          var cases = ''; for (var k = 0; k < l.n; k++) cases += '<i></i>';
          return '<tr><td class="ivf-nom"><b>' + esc(l.titre) + '</b><small>' + esc(TYPE[l.i.type] || '') + '</small></td><td>' + esc(l.via) + '</td><td class="ivf-cases"><span>' + cases + '</span><small>' + l.n + ' ' + pl(l.n, 'place', 'places') + '</small></td></tr>';
        }).join('') + '</tbody></table>';
    }
    if (nonConf) h += '<p class="ivf-pied">' + nonConf + ' ' + pl(nonConf, 'personne d\'une invitation non confirmée', 'personnes d\'invitations non confirmées') + ' : laisser entrer si le nom figure sur la liste.</p>';
    h += '<p class="ivf-pied">Invitation : accès aux espaces ouverts au public (bracelet Public). Les accréditations ont leur propre liste.</p>';
    apercuImpression('Liste d\'entrée des invités', h);
  }

  // ------------------------------------------------------------------ Évènements
  function clicInv(ev) {
    var t = ev.target.closest('[data-iv]'); if (!t || !V) return;
    if (ev.target.closest('a')) return;
    var a = t.getAttribute('data-iv'), tr = t.closest('tr[data-id]'), id = t.getAttribute('data-id') || (tr && tr.getAttribute('data-id'));
    var i = id && V.invites.find(function (x) { return x.id === id; });
    if (a === 'filtre') {
      if (V.focus) { V.filtre = t.getAttribute('data-f'); location.hash = '#/invitations/liste'; return; }
      V.filtre = V.filtre === t.getAttribute('data-f') && t.closest('.iv-manque') ? 'tous' : t.getAttribute('data-f'); rendreInv();
      if (t.closest('.iv-manque')) { var l = document.querySelector('.iv-liste'); if (l) l.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }
    else if (a === 'confirme') { ev.stopPropagation(); if (i) modifierInv(id, { confirme: !i.confirme }); }
    else if (a === 'ouvrir') { if (i) feuilleInv(i); }
    else if (a === 'ajouter') feuilleInv(null);
    else if (a === 'imprimer') imprimerInv();
    else if (a === 'quota') { var q = document.querySelector('[data-iv-quota="' + id + '"]'); if (q) { q.scrollIntoView({ behavior: 'smooth', block: 'center' }); q.focus({ preventScroll: true }); } }
    else if (a === 'relire') { V.erreur = null; rendreInv(); actualiserInv(); }
  }
  function clavierInv(ev) {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('tr[data-iv="ouvrir"]')) { ev.preventDefault(); var i = V.invites.find(function (x) { return x.id === ev.target.getAttribute('data-id'); }); if (i) feuilleInv(i); }
  }
  function clicFeuilleInv(ev) {
    var d = ev.currentTarget;
    if (ev.target === d) { fermerFeuilleInv(); return; }
    var t = ev.target.closest('[data-ivf]'); if (!t) return;
    var a = t.getAttribute('data-ivf');
    if (a === 'fermer') fermerFeuilleInv();
    else if (a === 'type') changerTypeFiche(t.getAttribute('data-t'));
    else if (a === 'supprimer') {
      var F = V.fiche; if (!F || !F.id) return;
      if (t.getAttribute('data-arme') !== '1') { t.setAttribute('data-arme', '1'); t.textContent = 'Supprimer définitivement ?'; return; }
      api.client.from('invites').delete().eq('id', F.id).select('id').then(function (r) {
        if (r.error || !r.data || !r.data.length) { document.getElementById('ivf-msg').textContent = r.error ? erreur(r.error) : 'Action refusée : vos accès ne le permettent pas.'; return; }
        fermerFeuilleInv(); toast('Invitation supprimée'); actualiserInv();
      });
    }
  }
  function saisieFeuilleInv(ev) {
    var t = ev.target; if (!V || !V.fiche) return;
    if (t.id === 'ivf-places') { lireNomsFiche(); V.fiche.places = Math.min(99, Math.max(1, parseInt(t.value, 10) || 1)); rendrePersonnes(); }
    else if (t.id === 'ivf-nom' && V.fiche.lie) { var p = document.getElementById('ivf-p0'); if (p) p.value = t.value; lireNomsFiche(); }
    else if (t.id === 'ivf-p0') { V.fiche.lie = false; lireNomsFiche(); }
    else if (t.closest && t.closest('#ivf-pers')) lireNomsFiche();
  }
  function changeInv(ev) {
    var t = ev.target; if (!V) return;
    if (t.hasAttribute('data-iv-quota')) {
      var id = t.getAttribute('data-iv-quota'), v = t.value === '' ? null : Math.min(500, Math.max(0, parseInt(t.value, 10) || 0));
      api.client.from('partenaires').update({ invitations_quota: v }).eq('id', id).select('id').then(function (r) {
        if (r.error || !r.data || !r.data.length) { toast(r.error ? erreur(r.error) : 'Action refusée : vos accès ne le permettent pas.'); actualiserInv(); return; }
        toast('Quota enregistré'); actualiserInv();
      });
    }
  }
  function saisieInv(ev) { if (ev.target.id === 'iv-q') { V.q = ev.target.value; rendreInv(); } }

  function ecouter(etat, tables, relire) {
    tables.forEach(function (t) {
      var ch = api.client.channel('qg-' + t + '-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: t }, function () { clearTimeout(etat.minuterie); etat.minuterie = setTimeout(relire, 300); })
        .subscribe();
      etat.canaux.push(ch);
    });
  }
  function fermerCanaux(etat) {
    clearTimeout(etat.minuterie);
    etat.canaux.forEach(function (ch) { try { api.client.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
  }
  function hashInv() { if (V && FLORE_ROUTE.hash().indexOf('#/invitations/liste') === 0) { rendreInv(); window.scrollTo(0, 0); } }

  async function ouvrirInv(conteneur) {
    if (V) quitterInv();
    V = { invites: [], parts: [], accs: [], charge: false, erreur: null, lecture: 0, filtre: 'tous', q: '', partChoisi: '', fiche: null, canaux: [], minuterie: null };
    conteneur.innerHTML = '<div class="iv" id="iv-vue"><div class="chargement">Chargement…</div></div><dialog class="ac-feuille iv-feuille" id="iv-feuille"></dialog>';
    var z = document.getElementById('iv-vue');
    z.addEventListener('click', clicInv);
    z.addEventListener('keydown', clavierInv);
    z.addEventListener('change', changeInv);
    z.addEventListener('input', saisieInv);
    var d = document.getElementById('iv-feuille');
    d.addEventListener('click', clicFeuilleInv);
    d.addEventListener('input', saisieFeuilleInv);
    d.addEventListener('submit', function (ev) { ev.preventDefault(); enregistrerInv(); });
    d.addEventListener('close', function () { if (V) V.fiche = null; });
    window.addEventListener('hashchange', hashInv);
    await actualiserInv();
    if (V) ecouter(V, ['invites', 'partenaires', 'accreditations'], actualiserInv);
  }
  function quitterInv() {
    if (!V) return;
    fermerCanaux(V); fermerImpression(); window.removeEventListener('hashchange', hashInv); V = null;
  }
  window.QG_INVITATIONS = { ouvrir: ouvrirInv, quitter: quitterInv, visible: function () { return !!api && peut('invitations', 'lecture'); } };

  // ================================================================== Accréditations
  var A = null;

  async function lireAcc() {
    var c = api.client;
    var r = await Promise.all([
      c.from('accreditations').select('id,type,nom,structure,role,zones,zones_manuelles,source,source_id,source_cle,retiree_le,arrive_le,note').order('nom'),
      c.from('accreditations_regles').select('cle,libelle,zones,ordre').order('ordre'),
      lireZones(),
      // Ce qui manque : lectures facultatives, chacune selon les droits de la personne connectée
      facultatif(c.from('artistes').select('id,slug,nom,statut')),
      facultatif(c.from('artistes_logistique').select('artiste_id,accompagnants,accompagnants_liste')),
      facultatif(c.from('exposants').select('id,etape,facture_ticket,type_contact,equipe,fiche_test')),
      facultatif(c.from('presse_demandes').select('id,statut,prenom,nom,media,objets,invite_id')),
      facultatif(c.from('invites').select('id,nom,type,places,note'))
    ]);
    if (r[0].error) throw r[0].error;
    return { acc: r[0].data || [], regles: r[1].error ? [] : (r[1].data || []), artistes: r[3], logi: r[4], exposants: r[5], presse: r[6], invites: r[7] };
  }
  async function actualiserAcc() {
    if (!A) return;
    var n = ++A.lecture;
    try {
      var d = await lireAcc();
      if (!A || n !== A.lecture) return;
      Object.assign(A, d); A.charge = true; A.erreur = null;
    } catch (e) {
      if (!A || n !== A.lecture) return;
      A.erreur = e;
    }
    rendreAcc();
  }

  function visiblesAcc() {
    var q = norm(A.q), mots = q ? q.split(' ') : [];
    return A.acc.filter(function (x) {
      if (A.retirees !== !!x.retiree_le) return false;
      if (A.filtre !== 'tous' && x.type !== A.filtre) return false;
      if (A.zone && (x.zones || []).indexOf(A.zone) < 0) return false;
      var t = norm(x.nom + ' ' + (x.structure || '') + ' ' + (x.role || ''));
      return mots.every(function (m) { return t.indexOf(m) >= 0; });
    }).sort(function (a, b) { return trierNoms(a.nom, b.nom); });
  }

  // Ce qui manque côté accréditations, calculé depuis les onglets d'origine
  function manquesAcc(actives) {
    var L = [];
    // Artistes confirmés : l'artiste et chaque accompagnant annoncé doivent avoir leur accréditation
    if (A.artistes) {
      var logi = {}; (A.logi || []).forEach(function (l) { logi[l.artiste_id] = l; });
      var accArt = {}; actives.forEach(function (x) { if (x.source === 'artistes') accArt[x.source_id + '|' + x.source_cle] = x; });
      var sansAcc = [], accomp = [];
      A.artistes.filter(function (a) { return a.statut === 'confirme' || a.statut === 'contrat_signe'; }).forEach(function (a) {
        if (!accArt[a.id + '|artiste']) sansAcc.push(a);
        var l = logi[a.id]; if (!l) return;
        var noms = (Array.isArray(l.accompagnants_liste) ? l.accompagnants_liste : []).filter(function (p) { return p && typeof p === 'object' && String(p.nom || '').trim(); });
        var annonces = parseInt(l.accompagnants, 10) || 0;
        if (annonces > noms.length) accomp.push({ a: a, n: annonces - noms.length, annonces: annonces });
      });
      if (sansAcc.length) L.push({ n: sansAcc.length, t: pl(sansAcc.length, 'artiste confirmé sans accréditation', 'artistes confirmés sans accréditation'), d: resume(sansAcc, function (a) { return esc(a.nom); }) + ' : cliquer « Mettre à jour ».', attrs: 'data-ac="synchro"', ton: 'rouge' });
      if (accomp.length) {
        var tot = accomp.reduce(function (s, x) { return s + x.n; }, 0);
        L.push({ n: tot, t: pl(tot, 'accompagnant d\'artiste sans nom, donc sans accréditation', 'accompagnants d\'artiste sans nom, donc sans accréditation'),
          d: resume(accomp, function (x) { return esc(x.a.nom) + ' ' + x.n + (x.n < x.annonces ? ' sur ' + x.annonces : ''); }) + '. Le nom se saisit dans la fiche de l\'artiste (Logistique).',
          href: peut('artistes', 'lecture') ? '#/artistes/lineup/' + (accomp[0].a.slug || '') : null, ton: 'orange' });
      }
    }
    // Accréditations sans zone
    var sansZone = actives.filter(function (x) { return !(x.zones || []).length; });
    if (sansZone.length) L.push({ n: sansZone.length, t: pl(sansZone.length, 'personne sans aucune zone', 'personnes sans aucune zone'), d: resume(sansZone, function (x) { return esc(x.nom); }), attrs: 'data-ac="ouvrir" data-id="' + esc(sansZone[0].id) + '"', ton: 'rouge' });
    // Exposants : générés quand l'emplacement est payé
    if (A.exposants) {
      var eng = A.exposants.filter(function (e) { return e.type_contact === 'exposant' && !e.fiche_test && ['prospect', 'refuse', 'desiste'].indexOf(e.etape) < 0; });
      var gens = function (e) { return (Array.isArray(e.equipe) ? e.equipe : []).filter(function (p) { return p && typeof p === 'object' && String((p.prenom || '') + (p.nom || '')).trim(); }).length; };
      var payes = eng.filter(function (e) { return e.facture_ticket === 'payee'; }), offerts = eng.filter(function (e) { return e.facture_ticket === 'offert' && gens(e); });
      var declares = eng.reduce(function (s, e) { return s + gens(e); }, 0), nExpAcc = actives.filter(function (x) { return x.type === 'exposant'; }).length;
      var payesVides = payes.filter(function (e) { return !gens(e); });
      if (!nExpAcc && eng.length) L.push({ n: declares, t: pl(declares, 'personne d\'exposant déclarée, pas encore accréditée', 'personnes d\'exposants déclarées, pas encore accréditées'),
        d: eng.filter(function (e) { return gens(e); }).length + ' dossiers sur ' + eng.length + ' déclarent leur équipe. L\'accréditation se crée quand l\'emplacement est payé (' + (payes.length ? payes.length + ' payés' : 'aucun payé ; factures à partir du 1er janvier') + ').',
        href: peut('exposants', 'lecture') ? '#/exposants' : null });
      if (payesVides.length) L.push({ n: payesVides.length, t: pl(payesVides.length, 'exposant payé sans personne déclarée', 'exposants payés sans personne déclarée'), d: 'Pas de badge possible tant que l\'équipe du stand n\'est pas remplie dans l\'espace exposant.', href: peut('exposants', 'lecture') ? '#/exposants' : null, ton: 'orange' });
      if (offerts.length) L.push({ n: offerts.length, t: pl(offerts.length, 'place offerte : équipe pas accréditée automatiquement', 'places offertes : équipes pas accréditées automatiquement'), d: 'La base ne crée les accréditations exposant que pour un emplacement payé. Ajouter ces personnes ici.', attrs: 'data-ac="ajouter"', ton: 'orange' });
    }
    // Presse acceptée avec une demande d'accréditation, pas encore rangée dans les invitations média
    if (A.presse) {
      var pr = A.presse.filter(function (d) { return d.statut === 'acceptee' && (d.objets || []).indexOf('accreditation') >= 0 && !d.invite_id; });
      if (pr.length) L.push({ n: pr.length, t: pl(pr.length, 'demande presse acceptée à basculer en invitation média', 'demandes presse acceptées à basculer en invitations média'), d: resume(pr, function (d) { return esc((d.prenom || '') + ' ' + (d.nom || '')) + ' (' + esc(d.media || '') + ')'; }), href: peut('presse', 'lecture') ? '#/presse' : null, ton: 'orange' });
    }
    // Doublons : invitation et accréditation pour la même personne, ou deux accréditations
    if (A.invites) {
      var D = doublons(A.invites, actives);
      var di = D.filter(function (d) { return d.k === 'inv'; }), da = D.filter(function (d) { return d.k === 'acc'; });
      if (di.length) L.push({ n: di.length, t: pl(di.length, 'personne invitée et accréditée', 'personnes invitées et accréditées'), d: resume(di, function (d) { return esc(d.nom); }) + ' : l\'accréditation suffit, retirer le nom de l\'invitation.', href: '#/invitations/liste', ton: 'rouge' });
      if (da.length) L.push({ n: da.length, t: pl(da.length, 'personne accréditée deux fois', 'personnes accréditées deux fois'), d: resume(da, function (d) { return esc(d.nom) + ' (' + d.accs.map(function (x) { return ACC_TYPE[x.type] || x.type; }).join(', ') + ')'; }), attrs: 'data-ac="chercher" data-q="' + esc(da[0].nom) + '"', ton: 'rouge' });
    }
    return L;
  }
  function blocManqueAcc(actives) {
    var L = manquesAcc(actives);
    return '<section class="iv-carte iv-manque"><h2>Ce qui manque</h2>' + (L.length ? '<ul class="iv-m-l">' + L.map(function (m) {
      var corps = '<b class="iv-m-n chiffre">' + fmt(m.n) + '</b><span class="iv-m-t"><strong>' + m.t + '</strong>' + (m.d ? '<small>' + m.d + '</small>' : '') + '</span>' + ICO.fleche;
      var cl = 'iv-m' + (m.ton ? ' ' + m.ton : '');
      return '<li>' + (m.href ? '<a class="' + cl + '" href="' + esc(m.href) + '">' + corps + '</a>' : m.attrs ? '<button type="button" class="' + cl + '" ' + m.attrs + '>' + corps + '</button>' : '<div class="' + cl + ' fixe">' + corps.replace(ICO.fleche, '') + '</div>') + '</li>';
    }).join('') + '</ul>' : '<p class="iv-ok">' + ICO.coche + 'Rien ne manque : chaque artiste, accompagnant, bénévole et membre de l\'équipe a son accréditation et ses zones.</p>') + '</section>';
  }

  // Qui accède à quoi : une ligne par type, une colonne par zone ; chaque case filtre la liste
  function blocMatrice(actives) {
    var par = {}; ACC_TYPES.forEach(function (t) { par[t[0]] = { n: 0, z: {} }; });
    var tot = {};
    actives.forEach(function (x) { var s = par[x.type]; if (!s) return; s.n++; (x.zones || []).forEach(function (c) { s.z[c] = (s.z[c] || 0) + 1; tot[c] = (tot[c] || 0) + 1; }); });
    var plan = peut('plan', 'lecture');
    return '<section class="iv-carte ac-mat"><h2>Qui accède à quoi <small>nombre de personnes par zone</small></h2>' +
      '<div class="ac-mat-tb"><table class="ac-mat-t"><thead><tr><th scope="col"><span class="sr">Type</span></th>' + Z.liste.map(function (z) {
        var on = A.zone === z.code && A.filtre === 'tous';
        return '<th scope="col"><button type="button" class="ac-mat-z' + (on ? ' on' : '') + '" data-ac="zone" data-z="' + esc(z.code) + '" aria-pressed="' + on + '" style="--z:' + esc(z.couleur) + '"><i></i><span>' + esc(z.libelle) + '</span></button></th>';
      }).join('') + '</tr></thead><tbody>' + ACC_TYPES.map(function (t) {
        var s = par[t[0]];
        return '<tr class="' + (s.n ? '' : 'vide') + '"><th scope="row"><button type="button" class="ac-mat-type" data-ac="filtre" data-f="' + t[0] + '"><span class="tag iv-tag ac-t-' + t[0] + '">' + (t[3] ? '<span class="ac-mat-long">' + esc(t[2]) + '</span><span class="ac-mat-court">' + esc(t[3]) + '</span>' : esc(t[2])) + '</span><b class="chiffre">' + fmt(s.n) + '</b></button></th>' + Z.liste.map(function (z) {
          var n = s.z[z.code] || 0, on = A.zone === z.code && A.filtre === t[0];
          return '<td>' + (n ? '<button type="button" class="ac-mat-c' + (on ? ' on' : '') + '" data-ac="case" data-f="' + t[0] + '" data-z="' + esc(z.code) + '" style="--z:' + esc(z.couleur) + '" aria-label="' + esc(t[2] + ', ' + z.libelle + ' : ' + n) + '"><b class="chiffre">' + fmt(n) + '</b></button>' : '<span class="ac-mat-0" aria-label="aucun">0</span>') + '</td>';
        }).join('') + '</tr>';
      }).join('') + '<tr class="ac-mat-tot"><th scope="row">Total</th>' + Z.liste.map(function (z) { return '<td><b class="chiffre">' + fmt(tot[z.code] || 0) + '</b></td>'; }).join('') + '</tr></tbody></table></div>' +
      (plan ? '<a class="ac-plan" href="#/plan/plan-flore">Voir les zones sur le plan</a>' : '') + '</section>';
  }

  function rendreAcc() {
    if (!A) return;
    var z = document.getElementById('ac-vue'); if (!z) return;
    if (!A.charge) {
      z.innerHTML = A.erreur ? '<div class="vide">' + (migrationAbsente(A.erreur) ? 'La base n\'est pas encore à jour pour les accréditations (migration invitations_accreditations à appliquer).' : 'Lecture impossible pour l\'instant. <button type="button" class="lien" data-ac="relire">Réessayer</button>') + '</div>' : '<div class="chargement">Chargement…</div>';
      return;
    }
    var garde = memoriserFocus(z);
    var ecr = ecriture();
    var actives = A.acc.filter(function (x) { return !x.retiree_le; }), ret = A.acc.length - actives.length;
    var par = {}; ACC_TYPES.forEach(function (t) { par[t[0]] = { n: 0, arr: 0 }; });
    actives.forEach(function (x) { var s = par[x.type]; if (s) { s.n++; if (x.arrive_le) s.arr++; } });
    var arr = actives.filter(function (x) { return x.arrive_le; }).length, jour = jourJ() || arr > 0;
    var L = visiblesAcc();
    var filtreZ = A.zone ? zone(A.zone) : null;
    var h = '<div class="titre-vue iv-titre"><div class="iv-titre-t"><h1>Accréditations</h1><p>Qui accède à quoi le samedi 17 avril 2027 · ' + fmt(actives.length) + ' ' + pl(actives.length, 'personne', 'personnes') + '</p></div><div class="iv-titre-act">' +
        (ecr ? '<button type="button" class="btn sec" data-ac="synchro" title="Recalcule depuis Artistes, Équipes et Exposants">Mettre à jour</button>' : '') +
        '<button type="button" class="btn sec" data-ac="imprimer">' + ICO.impr + 'Liste d\'accès A4</button>' +
        (ecr ? '<button type="button" class="btn lime" data-ac="ajouter">Ajouter une accréditation</button>' : '') + '</div></div>' +
      '<div class="iv-kpis' + (jour ? ' cinq' : '') + '">' + ACC_TYPES.map(function (t) {
        return kpi(t[2], fmt(par[t[0]].n), jour ? fmt(par[t[0]].arr) + ' ' + pl(par[t[0]].arr, 'arrivé', 'arrivés') : sourceDe(t[0]), par[t[0]].n ? '' : 'zero');
      }).join('') + (jour ? kpi('Arrivés', fmt(arr) + '<small> / ' + fmt(actives.length) + '</small>', 'pointés à l\'accueil', 'jour') : '') + '</div>' +
      '<div class="iv-deux ac-deux">' + blocMatrice(actives) + blocManqueAcc(actives) + '</div>' +
      '<section class="iv-liste" id="ac-liste"><div class="filtres iv-filtres"><div class="puces">' +
        [['tous', 'Toutes', actives.length]].concat(ACC_TYPES.map(function (t) { return [t[0], t[2], par[t[0]].n]; })).map(function (f) {
          return '<button type="button" class="puce' + (A.filtre === f[0] && !A.retirees ? ' on' : '') + '" data-ac="filtre" data-f="' + f[0] + '" aria-pressed="' + (A.filtre === f[0] && !A.retirees) + '">' + esc(f[1]) + ' <span class="chiffre">' + f[2] + '</span></button>';
        }).join('') +
        (filtreZ ? '<span class="puce on ac-puce-z" style="--z:' + esc(filtreZ.couleur) + '"><i></i>' + esc(filtreZ.libelle) + ' <button type="button" class="iv-retirer" data-ac="sans-zone" aria-label="Retirer le filtre de zone">' + ICO.croix + '</button></span>' : '') +
        (ret ? '<button type="button" class="puce' + (A.retirees ? ' on' : '') + '" data-ac="retirees">Retirées <span class="chiffre">' + ret + '</span></button>' : '') +
      '</div><input type="search" id="ac-q" placeholder="Chercher un nom, une structure, un rôle" value="' + esc(A.q) + '" aria-label="Rechercher une accréditation"></div>' +
      (A.retirees ? '<p class="iv-note">Personnes qui ne sont plus dans leur onglet d\'origine mais déjà pointées le jour J : gardées pour mémoire.</p>' : '') +
      (!L.length ? '<div class="vide">' + (!A.acc.length ? 'Aucune accréditation pour le moment. Elles arrivent d\'elles-mêmes depuis les onglets Artistes, Équipes et Exposants.' : 'Aucune accréditation ne correspond.') + '</div>'
        : '<div class="tb iv-tb"><table class="iv-table ac-table"><thead><tr><th>Nom</th><th>Type</th><th>Zones</th><th>Vient de</th>' + (jour ? '<th>Arrivée</th>' : '') + '</tr></thead><tbody>' +
          L.map(function (x) { return ligneAcc(x, jour); }).join('') + '</tbody></table></div>') +
      '</section>' + blocRegles(ecr);
    z.innerHTML = h;
    restaurerFocus(z, garde);
  }
  function sourceDe(type) { return type === 'artiste' ? 'depuis Artistes' : type === 'exposant' ? 'depuis Exposants' : 'depuis Équipes'; }

  function ligneAcc(x, jour) {
    var s = SOURCES[x.source] || SOURCES.manuel;
    var lienSrc = s[1] && peut(s[2], 'lecture') ? '<a href="' + esc(x.source === 'exposants' && x.source_id ? '#/exposants/structure/' + x.source_id : s[1]) + '">' + esc(s[0]) + '</a>' : esc(s[0]);
    var detail = [x.structure, x.role].filter(Boolean).map(esc).join(' · ');
    return '<tr data-id="' + esc(x.id) + '" class="cl' + (x.retiree_le ? ' ac-retiree' : '') + '" data-ac="ouvrir" tabindex="0">' +
      '<th scope="row" class="ac-c-nom"><span class="iv-nom">' + nomAffiche(x.nom) + '</span>' + (detail ? '<small>' + detail + '</small>' : '') + '</th>' +
      '<td class="ac-c-type"><span class="tag iv-tag ac-t-' + esc(x.type) + '">' + esc(ACC_TYPE[x.type] || x.type) + '</span></td>' +
      '<td class="ac-c-zones"><span class="zns">' + puces(x.zones) + '</span>' + (x.zones_manuelles ? '<small class="ac-main">choisies à la main</small>' : '') + '</td>' +
      '<td class="ac-c-src">' + lienSrc + '</td>' +
      (jour ? '<td class="ac-c-arr">' + (x.arrive_le ? '<span class="tag vert">Arrivé à ' + esc(heure(x.arrive_le)) + '</span>' : '<span class="iv-pale">Pas encore</span>') + '</td>' : '') + '</tr>';
  }

  function blocRegles(ecr) {
    if (!A.regles.length) return '';
    return '<details class="iv-carte ac-regles"' + (A.reglesOuvertes ? ' open' : '') + '><summary><h2>Zones par défaut</h2><small>appliquées à chaque nouvelle accréditation et tenues à jour (sauf zones choisies à la main)</small></summary>' +
      '<div class="tb"><table class="ac-regles-t"><thead><tr><th>Qui</th><th>Zones ouvertes</th></tr></thead><tbody>' + A.regles.map(function (r) {
        return '<tr data-cle="' + esc(r.cle) + '"><th scope="row">' + esc(r.libelle || r.cle) + '</th><td><div class="ac-choix">' + Z.liste.map(function (zz) {
          var on = (r.zones || []).indexOf(zz.code) >= 0;
          return ecr ? '<label class="ac-case" style="--z:' + esc(zz.couleur) + '"><input type="checkbox" data-ac-regle="' + esc(zz.code) + '"' + (on ? ' checked' : '') + '><i></i>' + esc(zz.libelle) + '</label>'
            : (on ? puces([zz.code]) : '');
        }).join('') + '</div></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="iv-note">Les zones d\'une personne réunissent toutes les règles qui la concernent : son type, son équipe et ses postes (Équipes), son statut, la zone choisie pour un accompagnant (Artistes).</p></details>';
  }

  // Fiche d'une accréditation : zones (toujours), identité (seulement pour un ajout fait ici)
  function feuilleAcc(x) {
    var nouveau = !x, ecr = ecriture();
    x = x || { type: 'equipe', nom: '', structure: '', role: '', zones: [], source: 'manuel', note: '' };
    var manuel = x.source === 'manuel', s = SOURCES[x.source] || SOURCES.manuel;
    var zonesDef = nouveau ? regleZones('type:' + x.type) : x.zones;
    var d = document.getElementById('ac-feuille');
    d.innerHTML = '<form class="ac-form" id="ac-form" method="dialog" novalidate data-id="' + esc(x.id || '') + '">' +
      '<div class="ac-form-tete"><h2>' + (nouveau ? 'Ajouter une accréditation' : esc(x.nom)) + '</h2><button type="button" class="fermer" data-ac="fermer" aria-label="Fermer">×</button></div>' +
      (manuel ? '<div class="form">' +
          '<div class="champ large"><label for="ac-nom">Nom et prénom</label><input id="ac-nom" maxlength="160" value="' + esc(x.nom) + '" autocomplete="off"' + (ecr ? '' : ' disabled') + '></div>' +
          '<div class="champ"><label for="ac-type">Type</label><select id="ac-type"' + (ecr ? '' : ' disabled') + '>' + ACC_TYPES.map(function (t) { return '<option value="' + t[0] + '"' + (t[0] === x.type ? ' selected' : '') + '>' + esc(t[1]) + '</option>'; }).join('') + '</select></div>' +
          '<div class="champ"><label for="ac-role">Rôle</label><input id="ac-role" maxlength="120" value="' + esc(x.role || '') + '" placeholder="Prestataire son, sécurité…"' + (ecr ? '' : ' disabled') + '></div>' +
          '<div class="champ large"><label for="ac-struct">Structure <span class="iv-pale">facultatif</span></label><input id="ac-struct" maxlength="200" value="' + esc(x.structure || '') + '"' + (ecr ? '' : ' disabled') + '></div></div>'
        : '<p class="ac-src">' + esc([ACC_TYPE[x.type], x.structure, x.role].filter(Boolean).join(' · ')) + '<br><span class="iv-pale">Vient de l\'onglet ' + esc(s[0]) + ' : le nom et le rôle se modifient là-bas.' +
          (s[1] && peut(s[2], 'lecture') ? ' <a href="' + esc(x.source === 'exposants' && x.source_id ? '#/exposants/structure/' + x.source_id : s[1]) + '">Ouvrir ' + esc(s[0]) + '</a>' : '') + '</span></p>') +
      '<fieldset class="ac-zfs"><legend>Zones d\'accès</legend><div class="ac-choix grand">' + Z.liste.map(function (zz) {
        return '<label class="ac-case" style="--z:' + esc(zz.couleur) + '"><input type="checkbox" name="zone" value="' + esc(zz.code) + '"' + (zonesDef.indexOf(zz.code) >= 0 ? ' checked' : '') + (ecr ? '' : ' disabled') + '><i></i>' + esc(zz.libelle) + '</label>';
      }).join('') + '</div>' +
      (!manuel && x.zones_manuelles && ecr ? '<p class="ac-main-l">Zones choisies à la main. <button type="button" class="lien" data-ac="defaut">Revenir aux zones par défaut</button></p>' : '') + '</fieldset>' +
      (x.arrive_le ? '<p class="ac-src">Arrivé à ' + esc(heure(x.arrive_le)) + ' (pointé à l\'accueil)</p>' : '') +
      '<div class="champ"><label for="ac-note">Note <span class="iv-pale">facultatif</span></label><input id="ac-note" maxlength="1000" value="' + esc(x.note || '') + '"' + (ecr ? '' : ' disabled') + '></div>' +
      '<p class="iv-msg" id="ac-msg" role="alert"></p>' +
      '<div class="ac-form-actions">' +
        (!nouveau && ecr && (manuel || x.retiree_le) ? '<button type="button" class="btn rouge" data-ac="supprimer">Supprimer</button>' : '<span></span>') +
        '<div class="actions"><button type="button" class="btn sec" data-ac="fermer">' + (ecr ? 'Annuler' : 'Fermer') + '</button>' + (ecr ? '<button type="submit" class="btn lime">' + (nouveau ? 'Ajouter' : 'Enregistrer') + '</button>' : '') + '</div></div></form>';
    if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
    var f = document.getElementById('ac-form');
    f.addEventListener('submit', function (ev) { ev.preventDefault(); enregistrerAcc(f, x, nouveau); });
    var ty = document.getElementById('ac-type');
    if (ty && nouveau) ty.addEventListener('change', function () {
      var def = regleZones('type:' + ty.value);
      f.querySelectorAll('input[name="zone"]').forEach(function (c) { c.checked = def.indexOf(c.value) >= 0; });
    });
    setTimeout(function () { var n = document.getElementById('ac-nom'); if (n && nouveau) n.focus(); }, 50);
  }
  function regleZones(cle) { var r = A.regles.find(function (x) { return x.cle === cle; }); return r ? r.zones.slice() : []; }
  function fermerFeuille() { var d = document.getElementById('ac-feuille'); if (d && d.open) { if (d.close) d.close(); else d.removeAttribute('open'); } }

  async function enregistrerAcc(f, x, nouveau) {
    var msg = document.getElementById('ac-msg');
    var zones = Array.prototype.filter.call(f.querySelectorAll('input[name="zone"]'), function (c) { return c.checked; }).map(function (c) { return c.value; });
    var o = { zones: zones, note: document.getElementById('ac-note').value.trim() || null };
    if (x.source === 'manuel') {
      o.nom = document.getElementById('ac-nom').value.trim();
      o.type = document.getElementById('ac-type').value;
      o.role = document.getElementById('ac-role').value.trim() || null;
      o.structure = document.getElementById('ac-struct').value.trim() || null;
      if (!o.nom) { msg.textContent = 'Indiquez un nom.'; document.getElementById('ac-nom').focus(); return; }
    } else if (zones.join() === (x.zones || []).join()) delete o.zones;
    if (!zones.length) { msg.textContent = 'Choisissez au moins une zone.'; return; }
    var r = nouveau ? await api.client.from('accreditations').insert(o).select('id')
      : await api.client.from('accreditations').update(o).eq('id', x.id).select('id');
    if (r.error || !r.data || !r.data.length) { msg.textContent = r.error ? erreur(r.error) : 'Action refusée : vos accès ne le permettent pas.'; return; }
    fermerFeuille(); toast(nouveau ? 'Accréditation ajoutée' : 'Enregistré'); actualiserAcc();
  }

  async function synchro() {
    var r = await api.client.rpc('accreditations_synchroniser');
    if (r.error) { toast(erreur(r.error)); return; }
    var t = { a: 0, m: 0, s: 0 };
    (r.data || []).forEach(function (x) { t.a += x.ajoutees || 0; t.m += x.modifiees || 0; t.s += (x.supprimees || 0) + (x.retirees || 0); });
    toast(!t.a && !t.m && !t.s ? 'Déjà à jour' : 'À jour : ' + [t.a ? t.a + ' ' + pl(t.a, 'ajoutée', 'ajoutées') : '', t.m ? t.m + ' ' + pl(t.m, 'modifiée', 'modifiées') : '', t.s ? t.s + ' ' + pl(t.s, 'retirée', 'retirées') : ''].filter(Boolean).join(', '));
    actualiserAcc();
  }

  // Liste d'accès A4 : une ligne par personne, zones en clair et en couleur
  function imprimerAcc() {
    var L = A.acc.filter(function (x) { return !x.retiree_le; }).sort(function (a, b) { return trierNoms(a.nom, b.nom); });
    var lettre = '';
    var legende = Z.liste.map(function (z) { return '<span class="ivf-z" style="--z:' + esc(z.couleur) + '"><i></i>' + esc(z.libelle) + '</span>'; }).join('');
    var h = enteteFeuille('Liste d\'accès des accrédités', 'Arrêtée le ' + maintenant() + '. Triée par nom de famille. Remettre le bracelet de chaque zone indiquée, puis cocher.',
      '<b>' + fmt(L.length) + '</b> ' + pl(L.length, 'personne', 'personnes')) +
      '<p class="ivf-legende">' + legende + '</p>';
    h += !L.length ? '<p class="ivf-vide">Aucune accréditation pour le moment.</p>' :
      '<table class="ivf-t"><thead><tr><th class="ivf-case"><span class="sr">Arrivé</span></th><th>Nom</th><th>Type et rôle</th><th>Zones</th></tr></thead><tbody>' + L.map(function (x) {
        var l = lettreDe(x.nom), sep = l !== lettre ? '<tr class="ivf-lettre"><td colspan="4">' + l + '</td></tr>' : '';
        lettre = l;
        return sep + '<tr><td class="ivf-case"><i></i></td><td class="ivf-nom">' + nomAffiche(x.nom) + '</td><td>' + esc(ACC_TYPE[x.type] || x.type) + '<small>' + esc([x.structure, x.role].filter(Boolean).join(' · ')) + '</small></td>' +
          '<td class="ivf-zones">' + (trierZones(x.zones).map(function (c) { var z = zone(c); return '<span class="ivf-z" style="--z:' + esc(z.couleur) + '"><i></i>' + esc(z.libelle) + '</span>'; }).join('') || '<b>Aucune zone</b>') + '</td></tr>';
      }).join('') + '</tbody></table>';
    apercuImpression('Liste d\'accès des accrédités', h);
  }

  function clicAcc(ev) {
    if (!A) return;
    var t = ev.target.closest('[data-ac]'); if (!t) return;
    if (ev.target.closest('a')) return;
    var a = t.getAttribute('data-ac'), tr = t.closest('tr[data-id]'), id = t.getAttribute('data-id') || (tr && tr.getAttribute('data-id'));
    var x = id && A.acc.find(function (y) { return y.id === id; });
    var versListe = function () { var l = document.getElementById('ac-liste'); if (l && t.closest('.ac-mat, .iv-manque')) l.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    if (a === 'ouvrir' && x) feuilleAcc(x);
    else if (a === 'ajouter') feuilleAcc(null);
    else if (a === 'filtre') { A.filtre = t.getAttribute('data-f'); A.retirees = false; if (t.closest('.ac-mat')) A.zone = null; rendreAcc(); versListe(); }
    else if (a === 'retirees') { A.retirees = !A.retirees; A.filtre = 'tous'; rendreAcc(); }
    else if (a === 'zone') { var c = t.getAttribute('data-z'); A.zone = A.zone === c && A.filtre === 'tous' ? null : c; if (t.closest('.ac-mat')) A.filtre = 'tous'; A.retirees = false; rendreAcc(); versListe(); }
    else if (a === 'sans-zone') { A.zone = null; rendreAcc(); }
    else if (a === 'case') { A.filtre = t.getAttribute('data-f'); A.zone = t.getAttribute('data-z'); A.retirees = false; rendreAcc(); versListe(); }
    else if (a === 'chercher') { A.q = t.getAttribute('data-q') || ''; A.filtre = 'tous'; A.zone = null; rendreAcc(); versListe(); }
    else if (a === 'synchro') { t.disabled = true; synchro().then(function () { t.disabled = false; }); }
    else if (a === 'imprimer') imprimerAcc();
    else if (a === 'relire') { A.erreur = null; rendreAcc(); actualiserAcc(); }
  }
  function clavierAcc(ev) {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('tr[data-ac="ouvrir"]')) { ev.preventDefault(); var x = A.acc.find(function (y) { return y.id === ev.target.getAttribute('data-id'); }); if (x) feuilleAcc(x); }
  }
  function clicFeuille(ev) {
    var d = ev.currentTarget;
    if (ev.target === d) { fermerFeuille(); return; }
    var t = ev.target.closest('[data-ac]'); if (!t) return;
    var a = t.getAttribute('data-ac'), f = document.getElementById('ac-form'), id = f && f.getAttribute('data-id');
    if (a === 'fermer') fermerFeuille();
    else if (a === 'defaut') {
      api.client.from('accreditations').update({ zones_manuelles: false }).eq('id', id).select('id').then(function (r) {
        if (r.error || !r.data || !r.data.length) { document.getElementById('ac-msg').textContent = r.error ? erreur(r.error) : 'Action refusée.'; return; }
        fermerFeuille(); toast('Zones par défaut rétablies'); actualiserAcc();
      });
    } else if (a === 'supprimer') {
      if (t.getAttribute('data-arme') !== '1') { t.setAttribute('data-arme', '1'); t.textContent = 'Supprimer définitivement ?'; return; }
      api.client.from('accreditations').delete().eq('id', id).select('id').then(function (r) {
        if (r.error || !r.data || !r.data.length) { document.getElementById('ac-msg').textContent = r.error ? erreur(r.error) : 'Action refusée.'; return; }
        fermerFeuille(); toast('Accréditation supprimée'); actualiserAcc();
      });
    }
  }
  function changeAcc(ev) {
    var t = ev.target; if (!A) return;
    if (t.hasAttribute('data-ac-regle')) {
      var tr = t.closest('tr[data-cle]'), cle = tr.getAttribute('data-cle');
      var zones = Array.prototype.filter.call(tr.querySelectorAll('[data-ac-regle]'), function (c) { return c.checked; }).map(function (c) { return c.getAttribute('data-ac-regle'); });
      A.reglesOuvertes = true;
      api.client.from('accreditations_regles').update({ zones: zones }).eq('cle', cle).select('cle').then(function (r) {
        if (r.error || !r.data || !r.data.length) { toast(r.error ? erreur(r.error) : 'Action refusée : vos accès ne le permettent pas.'); }
        else toast('Zones par défaut enregistrées, accréditations mises à jour');
        actualiserAcc();
      });
    }
  }
  function saisieAcc(ev) { if (ev.target.id === 'ac-q') { A.q = ev.target.value; rendreAcc(); } }

  async function ouvrirAcc(conteneur) {
    if (A) quitterAcc();
    A = { acc: [], regles: [], charge: false, erreur: null, lecture: 0, filtre: 'tous', zone: null, q: '', retirees: false, reglesOuvertes: false, canaux: [], minuterie: null };
    conteneur.innerHTML = '<div class="iv" id="ac-vue"><div class="chargement">Chargement…</div></div><dialog class="ac-feuille" id="ac-feuille"></dialog>';
    var z = document.getElementById('ac-vue');
    z.addEventListener('click', clicAcc);
    z.addEventListener('keydown', clavierAcc);
    z.addEventListener('change', changeAcc);
    z.addEventListener('input', saisieAcc);
    z.addEventListener('toggle', function (ev) { if (ev.target.classList && ev.target.classList.contains('ac-regles') && A) A.reglesOuvertes = ev.target.open; }, true);
    document.getElementById('ac-feuille').addEventListener('click', clicFeuille);
    await actualiserAcc();
    if (A) ecouter(A, ['accreditations', 'accreditations_regles', 'zones', 'invites'], actualiserAcc);
  }
  function quitterAcc() { if (!A) return; fermerCanaux(A); fermerImpression(); A = null; }
  window.QG_ACCREDITATIONS = { ouvrir: ouvrirAcc, quitter: quitterAcc, visible: function () { return !!api && peut('invitations', 'lecture'); } };
})();
