// FLORE 2027 · QG · Coque : connexion, droits, menu, routeur, point d'entrée par rôle, aperçu « Voir comme », palette
// Après connexion, la base dit ce que la personne peut voir (mes_acces, est_admin_complet) ;
// seuls ces onglets apparaissent. L'écran ne protège rien : chaque table est protégée par la base (RLS).
// Composants communs (toasts, confirmation, panneau, palette…) : window.FLORE_UI (assets/ui.js).
(function () {
  'use strict';

  var api = window.FLORE_API, MD = window.FLORE_MD, UI = window.FLORE_UI;
  var $ = function (s) { return document.querySelector(s); };
  var esc = MD.echapper;
  var CONTACT = (window.FLORE_CONFIG && window.FLORE_CONFIG.contact) || 'contact@flore-festival.fr';

  // Les onglets sont chargés après la coque (index.html) : on attend la fin du chargement de la page avant d'en ouvrir un.
  // L'écran de connexion, lui, s'affiche sans les attendre.
  var pret = new Promise(function (ok) {
    if (document.readyState === 'complete') ok();
    else document.addEventListener('DOMContentLoaded', function () { ok(); }, { once: true });
  });

  // Ordre du menu. module : onglet construit ; outils : onglet rempli par les outils que la base renvoie
  // (assets/outils.js) ; un onglet d'outils encore vide garde « bientôt » et n'est visible que par l'admin.
  // Onglet à module : tant que son module (window[module]) n'est pas livré, l'admin voit « En construction » et un membre ne le voit pas.
  var ONGLETS = [
    // Accueil de l'administrateur (assets/accueil-admin.js) : un seul écran à regarder, téléphone d'abord (Morgan, 28/12/2026).
    // La liste des actions reste dans le Tableau de bord, à son adresse.
    { id: 'accueil', titre: 'Accueil', admin: true, module: 'QG_ACCUEIL_ADMIN' },
    // Le village (assets/village.js) : le Dashboard en petit monde 3D, un bâtiment par rubrique avec ses vrais chiffres (20/12/2026).
    // Admin complet seulement (il montre la banque et les billets).
    // sous : les établissements qui ont leur propre vue (/village/<id>, OBJETS de village.js) et aucun onglet du menu (Morgan, 21/12/2026).
    // Ceux qui renvoient vers un onglet existant (banque, partenaires, presse, mairie, scène, poste) n'y sont pas.
    { id: 'village', titre: 'Le village', admin: true, module: 'QG_VILLAGE', sous: [
      { id: 'calendrier', titre: 'Le calendrier' },
      { id: 'hall', titre: 'Le parc Ainterexpo' },
      { id: 'usine', titre: 'Les automates' },
      { id: 'billetterie', titre: 'Les billets' }
    ] },
    { id: 'tableau', titre: 'Tableau de bord', rubrique: 'tableau', outils: true },
    // Demandes d'accès (assets/demandes.js) : une boîte pour tous les espaces, valider = ouvrir l'accès + envoyer le code (13/12/2026)
    // Ce qui est décidé (30/12/2026) : le registre des décisions. L'admin lit tout ; l'équipe, seulement ce que decisions_pour_moi lui rend.
    // Jamais ouvert à Ainterexpo ni au cabinet comptable (absents de la liste, et refusés par la base).
    { id: 'decisions', titre: 'Ce qui est décidé', rubriques: ['tableau', 'exposants', 'plan', 'partenaires', 'activations', 'artistes', 'artistes_contrats', 'artistes_logistique', 'technique', 'equipes', 'invitations', 'compta', 'association', 'presse', 'club'], module: 'QG_DECISIONS' },
    // L'équipe des robots (assets/robots.js) : l'organigramme des automatisations (Morgan, 01/01/2027). Admin complet seulement.
    { id: 'robots', titre: 'Équipe des robots', admin: true, module: 'QG_ROBOTS' },
    { id: 'demandes', titre: 'Demandes d\'accès', rubriques: ['exposants', 'partenaires', 'equipes', 'club', 'presse'], module: 'QG_DEMANDES' },
    { id: 'compta', titre: 'Compta', rubrique: 'compta', outils: true },
    // Espace comptable (assets/comptable.js) : nos questions à l'expert-comptable, ses réponses en direct (rubrique « comptable »)
    // Rangé dans Compta (lien du sous-menu) ; seul onglet du menu pour un compte qui n'a que l'espace comptable
    { id: 'comptable', titre: 'Espace comptable', rubrique: 'comptable', module: 'QG_COMPTABLE' },
    // Communication (assets/com.js) : le calendrier vivant de la com, publications, accords et livrables des partenaires (26/12/2026)
    { id: 'com', titre: 'Communication', admin: true, module: 'QG_COM' },
    { id: 'marketing', titre: 'Marketing', admin: true, outils: true },
    { id: 'exposants', titre: 'Exposants', rubrique: 'exposants', module: 'QG_EXPOSANTS', groupe: 'festival' },
    { id: 'plan', titre: 'Plan', rubrique: 'plan', outils: true, groupe: 'festival' },
    { id: 'partenaires', titre: 'Partenaires', rubrique: 'partenaires', outils: true, groupe: 'festival', veille: 'QG_PARTENAIRES' },
    // Hors menu : les activations se montrent dans la fiche de leur partenaire ; l'adresse #/activations/<outil> s'ouvre encore en grand
    { id: 'activations', titre: 'Activations', rubrique: 'activations', outils: true, horsMenu: 'partenaires' },
    { id: 'artistes', titre: 'Artistes', rubrique: 'artistes', outils: true, groupe: 'festival' },
    { id: 'technique', titre: 'Technique', rubrique: 'technique', outils: true, groupe: 'festival' },
    { id: 'presse', titre: 'Relations presse', rubrique: 'presse', module: 'QG_PRESSE', groupe: 'festival' },
    // Club Influence (assets/club.js) : candidatures des créatrices et créateurs de contenu, Accepter / Refuser (13/12/2026)
    { id: 'club', titre: 'Club Influence', rubrique: 'club', module: 'QG_CLUB', groupe: 'festival' },
    // Médiathèque (assets/mediatheque.js) : logos, affiche, dossiers, photos, gabarits, charte, rangés une fois et
    // affichés tout seuls dans les espaces cochés (15/12/2026). Admin complet seulement : le comité ne la voit pas.
    { id: 'mediatheque', titre: 'Médiathèque', admin: true, module: 'QG_MEDIATHEQUE', groupe: 'festival' },
    // Affiche officielle (assets/affiche.js) : l'affiche FLORE 2027 composée par le code dans tous les formats, partenaires
    // annoncés lus en base (15/12/2026). Admin complet seulement.
    { id: 'affiche', titre: 'Affiche officielle', admin: true, module: 'QG_AFFICHE', groupe: 'festival' },
    // La chaîne de l'équipe (26/12/2026) : une question par onglet, une seule fiche par personne (assets/equipe-commun.js)
    // Bénévoles : qui vient ? Décider en trois gestes, recruter, dire merci
    { id: 'benevoles', titre: 'Bénévoles', rubrique: 'equipes', module: 'QG_BENEVOLES', groupe: 'organisation' },
    // Organigramme : qui fait quoi, et où il manque du monde (postes, équipes, zones)
    { id: 'organigramme', titre: 'Organigramme', rubrique: 'equipes', module: 'QG_ORGANIGRAMME', groupe: 'organisation' },
    // Pass : qui entre ? Le tour de cou, le scan, l'impression ; #/p/<code> est l'adresse écrite dans le QR
    { id: 'pass', titre: 'Pass', rubriques: ['invitations', 'equipes'], module: 'QG_PASS', groupe: 'organisation' },
    { id: 'p', titre: 'Pass', rubriques: ['invitations', 'equipes'], module: 'QG_PASS', groupe: 'organisation', horsMenu: 'pass' },
    // Régie : qu'est-ce qui se passe maintenant ? Trois écrans pour le jour J (assets/regie.js)
    { id: 'regie', titre: 'Régie', rubrique: 'equipes', module: 'QG_REGIE', groupe: 'organisation' },
    { id: 'invitations', titre: 'Invitations', rubrique: 'invitations', outils: true, groupe: 'organisation' },
    // Espace Ainterexpo (gestionnaire du site) : options et leurs prix, questions, plan de masse (rubrique « ainterexpo »)
    // « Options » et jamais « Boutique » (Morgan, 11/12) : on veut les prix de tout ce qu'Ainterexpo propose.
    // 22/12/2026 (Morgan) : un accueil à 4 grosses tuiles, premier écran du site
    { id: 'bienvenue', titre: 'Accueil', rubrique: 'ainterexpo', module: 'QG_AINTEREXPO_ACCUEIL', groupe: 'ainterexpo' },
    { id: 'options', titre: 'Options', rubrique: 'ainterexpo', module: 'QG_AINTEREXPO_OPTIONS', groupe: 'ainterexpo' },
    { id: 'questions', titre: 'Questions', rubrique: 'ainterexpo', module: 'QG_AINTEREXPO_QUESTIONS', groupe: 'ainterexpo' },
    { id: 'exploitation', titre: 'Plan de masse', rubrique: 'ainterexpo', module: 'QG_AINTEREXPO_PLAN', groupe: 'ainterexpo' },
    { id: 'contrat', titre: 'Documents', rubrique: 'ainterexpo', module: 'QG_AINTEREXPO_DOCUMENTS', groupe: 'ainterexpo' },
    { id: 'association', titre: 'Association', rubrique: 'association', module: 'QG_ASSOCIATION', groupe: 'gestion' },
    { id: 'acces', titre: 'Accès', admin: true, module: 'QG_ACCES', groupe: 'gestion' },
    // Secours (assets/secours.js) : quoi faire sans Claude, et le mode manuel, coupé et verrouillé par défaut (29/12/2026)
    { id: 'secours', titre: 'Secours', admin: true, module: 'QG_SECOURS', groupe: 'gestion' },
    // Hors menu (admin) : la page des composants communs, ouverte par la recherche ou le bloc utilisateur
    { id: 'composants', titre: 'Composants', admin: true, module: 'QG_COMPOSANTS', horsMenu: 'acces' },
    // Outils remplacés (assets/outils.js, ARCHIVES) : hors du menu, leurs anciennes adresses renvoient vers l'écran qui les remplace
    { id: 'archives', titre: 'Archives', outils: true, horsMenu: 'tableau' }
  ];
  // Groupes de la barre latérale, repliables (état gardé sur l'appareil)
  var GROUPES = [
    { id: 'festival', titre: 'Festival' },
    { id: 'organisation', titre: 'Organisation' },
    { id: 'ainterexpo', titre: 'Ainterexpo' },
    { id: 'gestion', titre: 'Gestion' }
  ];
  var LIBELLES = { presse: 'Relations presse', artistes_contrats: 'Artistes : contrats et montants', artistes_logistique: 'Artistes : logistique (chargé des artistes, sans montants)' };
  ONGLETS.forEach(function (o) { if (o.rubrique) LIBELLES[o.rubrique] = o.titre; });
  LIBELLES.equipes = 'Équipe (bénévoles, organigramme, pass, régie)';
  Object.defineProperty(ONGLETS.find(function (o) { return o.id === 'comptable'; }), 'horsMenu', { get: function () { return comptableSeul() ? undefined : 'compta'; } });
  LIBELLES.ainterexpo = 'Espace Ainterexpo (options, questions, plan)';
  LIBELLES.comptable = 'Espace comptable (nos questions, ses réponses)';

  var moi = { email: '', admin: false, acces: [], apercu: null };
  var profil = { nom: '', fonction: '', prenom: '' };
  var reel = null;            // pendant un aperçu « Voir comme » : { admin, acces, profil, retour }
  var courant = null, courantReste = '';

  // Préférences de la barre latérale sur cet appareil : groupes repliés, sous-menus pliés, barre réduite
  var CLE_NAV = 'flore-qg-nav';
  var pref = (function () { try { return JSON.parse(localStorage.getItem(CLE_NAV)) || {}; } catch (e) { return {}; } })();
  pref.groupes = pref.groupes || {}; pref.plies = pref.plies || {};
  function garderPref() { try { localStorage.setItem(CLE_NAV, JSON.stringify(pref)); } catch (e) { /* stockage indisponible */ } }
  function groupeReplie(g) { return Object.prototype.hasOwnProperty.call(pref.groupes, g.id) ? pref.groupes[g.id] === true : !!g.replie; }

  // QG.toast(texte, options) : passe par FLORE_UI.toast (empilés, Annuler possible). Un message d'échec reste affiché.
  var ECHEC = /^(impossible|erreur|échec|echec|enregistrement impossible|lecture impossible|refus|accès refusé|connexion impossible)|permission denied|violates|not allowed|refusé par la base/i;
  function toast(t, o) {
    if (UI) return ECHEC.test(String(t || '')) && !(o && o.type) ? UI.erreur(t) : UI.toast(t, o);
    var el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = t; document.body.appendChild(el); setTimeout(function () { el.remove(); }, 3200);
  }
  function lignes(rubrique) { return moi.acces.filter(function (a) { return a.rubrique === rubrique; }); }
  // Écriture sur toute la rubrique (l'admin complet a tout ; un aperçu « Voir comme » est toujours en lecture seule)
  function ecriture(rubrique) { if (moi.apercu && !moi.apercu.exact) return false; return moi.admin || lignes(rubrique).some(function (a) { return a.niveau === 'ecriture' && !a.cible; }); }
  function nbOutils(o) { return o.outils && window.QG_OUTILS ? window.QG_OUTILS.pour(o.id).length : 0; }
  function visible(o) {
    if (moi.demo) return o.id === (moi.demoOnglet || 'exposants');
    if (o.admin) return moi.admin;
    if (moi.admin) return true;
    if (o.outils) return nbOutils(o) > 0;
    return !!o.module && !!window[o.module] && (o.rubriques ? o.rubriques.some(function (r) { return lignes(r).length > 0; }) : lignes(o.rubrique).length > 0);
  }
  function module(o) { return o && o.outils ? window.QG_OUTILS : o && o.module ? window[o.module] : null; }
  function avecSousMenu(o, m) { return !!o.sous || (m && (m.sousMenu === true || (typeof m.sousMenu === 'function' && m.sousMenu(o.id)))); }
  // Sous-onglets fixes d'une entrée de ONGLETS (sous : [{ id, titre }]) : liens vers #/<onglet>/<id>, celui de l'adresse ouverte surligné
  function htmlSousFixe(o) {
    var ici = courant && courant.id === o.id ? String(courantReste || '').split(/[/?]/)[0] : '';
    return o.sous.map(function (s) {
      return '<a href="#/' + o.id + '/' + s.id + '"' + (s.id === ici ? ' aria-current="page"' : '') + '><span>' + esc(s.titre) + '</span></a>';
    }).join('');
  }
  // Membre qui n'a que l'espace Ainterexpo : menu réduit à ses trois onglets, accueil en tutoiement
  function ainterexpoSeul() { return !moi.admin && moi.acces.length > 0 && moi.acces.every(function (a) { return a.rubrique === 'ainterexpo'; }); }
  // Membre qui n'a que l'espace comptable (l'expert-comptable) : vouvoiement, barre latérale aux couleurs de l'espace
  function comptableSeul() { return !moi.admin && moi.acces.length > 0 && moi.acces.every(function (a) { return a.rubrique === 'comptable'; }); }

  // Point d'entrée par rôle : l'admin sur l'Accueil (Morgan, 28/12/2026 ; le Tableau de bord et le village restent à un clic) ; la technique pour qui a la technique ; les exposants pour le comité ;
  // les options pour l'espace Ainterexpo ; sinon la première rubrique visible.
  function accueil() {
    var vis = ONGLETS.filter(visible).filter(function (o) { return !o.horsMenu; });
    var par = function (id) { return vis.find(function (o) { return o.id === id; }); };
    if (moi.admin) return (window.QG_ACCUEIL_ADMIN && par('accueil')) || par('tableau') || par('village') || vis[0];
    if (lignes('technique').length && par('technique')) return par('technique');
    if (lignes('exposants').length && par('exposants')) return par('exposants');
    if (ainterexpoSeul()) return vis.find(function (o) { return o.groupe === 'ainterexpo'; }) || vis[0];
    if (comptableSeul()) return par('comptable') || vis[0];
    return vis.find(function (o) { return o.id !== 'decisions'; }) || vis[0];   // les règles se consultent, on n'arrive pas dessus
  }
  function lienAccueil() { var a = accueil(); return a ? '#/' + a.id : '#/'; }

  // Pastilles de la barre latérale (nombre à traiter), posées par les onglets : QG.pastille('exposants', 3, 'titre')
  var pastilles = {};
  function htmlPastille(id) { var p = pastilles[id]; return p && p.n > 0 ? '<span class="lat-pastille" title="' + esc(p.titre || '') + '" aria-label="' + esc(p.titre || p.n + ' à traiter') + '">' + p.n + '</span>' : ''; }
  function pastille(id, n, titre) {
    pastilles[id] = { n: Number(n) || 0, titre: titre || '' };
    // routes.js réécrit « #/demandes » en « /demandes » : sans les deux formes, la pastille ne se posait qu'au prochain menu (20/12/2026)
    var a = document.querySelector('#onglets .lat-ligne > a[href="#/' + id + '"], #onglets .lat-ligne > a[href="/' + id + '"]');
    if (a) { var v = a.querySelector('.lat-pastille'); if (v) v.remove(); a.insertAdjacentHTML('beforeend', htmlPastille(id)); }
    document.body.classList.toggle('qg-a-pastille', Object.keys(pastilles).some(function (k) { return pastilles[k].n > 0; }));
    majTitre();
  }
  // Total des pastilles des onglets visibles : « (4) » devant le titre de l'onglet du navigateur, et sur l'icône de l'app si installée
  function totalPastilles() {
    return Object.keys(pastilles).reduce(function (t, k) {
      var o = ONGLETS.filter(function (x) { return x.id === k; })[0];
      return t + (pastilles[k].n > 0 && (!o || visible(o)) ? pastilles[k].n : 0);
    }, 0);
  }

  // Compléments du sous-menu, posés par un onglet : QG.complementSous('partenaires', function (reste) { return html; })
  // Le HTML rendu passe en tête du sous-menu de l'onglet ouvert ; un lien des outils qui mène au même endroit est retiré.
  var complements = {};
  function cleComplement() { return !courant ? null : complements[courant.id] ? courant.id : courant.horsMenu && complements[courant.horsMenu] ? courant.horsMenu : null; }
  function majComplement() {
    var cle = cleComplement(); if (!cle) return;
    var z = $('#sous-onglets');
    if (!z) { majMenu(); z = $('#sous-onglets'); if (!z) return; }
    var v = z.querySelector('.qg-sous-plus'); if (v) v.remove();
    var C = complements[cle], h = ''; try { h = C.f(cle === courant.id ? courantReste : '') || ''; } catch (e) { h = ''; }
    if (!h) return;
    // fin : le complément se range après les sous-onglets, comme un sous-onglet de plus (Espace comptable dans Compta)
    z.insertAdjacentHTML(C.fin ? 'beforeend' : 'afterbegin', '<div class="qg-sous-plus' + (C.fin ? ' qg-sous-fin' : '') + '">' + h + '</div>');
    z.querySelectorAll(':scope > a').forEach(function (a) { if (z.querySelector('.qg-sous-plus a[href="' + a.getAttribute('href') + '"]')) a.remove(); });
    if (cle !== courant.id) z.querySelectorAll('.qg-sous-plus a[href^="#/' + courant.id + '"]').forEach(function (a) { a.setAttribute('aria-current', 'page'); });
  }
  function complementSous(id, f, opts) { complements[id] = { f: f, fin: !!(opts && opts.fin) }; if (courant && (courant.id === id || courant.horsMenu === id)) { if (!$('#sous-onglets')) majMenu(); peindreSousParent(); majComplement(); } }

  // Partagé avec les onglets
  window.QG = {
    moi: moi, toast: toast, libelles: LIBELLES, pastille: pastille, complementSous: complementSous,
    rubriques: ['tableau', 'exposants', 'plan', 'partenaires', 'activations', 'artistes', 'artistes_contrats', 'artistes_logistique', 'technique', 'equipes', 'invitations', 'compta', 'association', 'ainterexpo', 'presse', 'comptable', 'club'],
    contexte: function (rubrique) { return { email: moi.email, admin: moi.admin, ecriture: ecriture(rubrique), apercu: !!moi.apercu && !moi.apercu.exact }; },
    // Profil de la personne connectée (ou de la personne vue en aperçu) : { nom, fonction, prenom }
    profil: function () { return { nom: profil.nom, fonction: profil.fonction, prenom: profil.prenom }; },
    tutoiement: function () { return ainterexpoSeul(); },
    accueil: function () { return lienAccueil(); },
    voirComme: function (email) { return voirComme(email); },
    quitterApercu: function () { return quitterApercu(); },
    apercu: function () { return moi.apercu ? { email: moi.apercu.email, nom: moi.apercu.nom } : null; },
    palette: UI ? UI.palette : null
  };

  // ================================================================== Menu et onglets
  // Icônes de la barre latérale : trait fin de 1,5 px, 18 px, même famille pour toutes les rubriques
  var IC = {
    accueil: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h4.5v-6h4v6h4.5V9.5"/>',
    village: '<path d="M2.5 21h19"/><path d="M4 21v-8.5L9 8.5l5 4V21"/><path d="M14 21v-6.5l3.5-3 3.5 3V21"/><path d="M7.8 21v-4h2.4v4"/><path d="M9 8.5V3.5h3.5l-1 1.2 1 1.2H9"/>',
    demandes: '<path d="M4 6h16v12H4z"/><path d="M4 7l8 6 8-6"/><path d="M15.5 17.5l1.8 1.8 3.2-3.4"/>',
    tableau: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    com: '<rect x="3.5" y="5" width="17" height="15.5" rx="1.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M12 18s-3-1.9-3-4a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 2.1-3 4-3 4z"/>',
    marketing: '<path d="M4 10v4h3l6 4V6l-6 4z"/><path d="M16.5 9a4 4 0 0 1 0 6"/>',
    robots: '<rect x="9" y="3.5" width="6" height="5" rx="1"/><rect x="3" y="15.5" width="6" height="5" rx="1"/><rect x="15" y="15.5" width="6" height="5" rx="1"/><path d="M12 8.5V12M6 15.5V12h12v3.5"/>',
    decisions: '<rect x="5" y="4" width="14" height="16" rx="1.5"/><path d="M8.5 10l1.5 1.5 3-3M8.5 16h7M15 10h1"/>',
    club: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M9.5 10.5l1.8 1.8 3.4-3.6"/>',
    presse: '<path d="M5 4h11v16H6a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1z"/><path d="M16 8h3a1 1 0 0 1 1 1v9a2 2 0 0 1-4 0M8 8h5M8 12h5M8 16h3"/>',
    compta: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    comptable: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M8 7h8M8 11h2M12 11h2M16 11h0M8 14h2M12 14h2M8 17h2M12 17h4"/>',
    exposants: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v1.5a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 10.5z"/><path d="M5.5 13v8h13v-8M10 21v-5h4v5"/>',
    plan: '<path d="M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
    partenaires: '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>',
    artistes: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    technique: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    pass: '<path d="M8.5 2.5 12 8l3.5-5.5"/><rect x="5.5" y="8" width="13" height="13.5" rx="1.5"/><circle cx="12" cy="13" r="2"/><path d="M8.8 18.3c.6-1.6 1.8-2.3 3.2-2.3s2.6.7 3.2 2.3"/>',
    regie: '<rect x="2.5" y="4" width="8.5" height="6.5" rx="1"/><rect x="13" y="4" width="8.5" height="6.5" rx="1"/><rect x="6.5" y="13.5" width="11" height="6" rx="1"/><path d="M4 21h16"/>',
    organigramme: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/>',
    invitations: '<path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 0 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 1 0-4V6H3z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
    bienvenue: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h4.5v-6h4v6h4.5V9.5"/>',
    options: '<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8-9 9z"/><circle cx="8" cy="8" r="1.5"/>',
    questions: '<path d="M4 5h16v11H9l-4 4v-4H4z"/><path d="M10 9a2 2 0 1 1 2.6 1.9c-.4.1-.6.5-.6.9v.4M12 14h0"/>',
    benevoles: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    exploitation: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 10h7v10M10 14h11M15 4v6"/>',
    contrat: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    association: '<path d="M3 21h18M4 10h16M12 3l8 5H4z"/><path d="M6 10v8M10 10v8M14 10v8M18 10v8"/>',
    acces: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M18 5l2 2"/>',
    mediatheque: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><circle cx="9" cy="10" r="1.8"/><path d="M3 17l5-4.5 4 3.5 3-2.5 6 5"/>',
    affiche: '<rect x="5" y="2.5" width="14" height="19" rx="1"/><path d="M8 7h8M8 10.5h5M8 17h8"/>',
    archives: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>'
  };
  function icone(id) { return IC[id] ? '<svg class="lat-ic" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + IC[id] + '</svg>' : ''; }
  var CHEVRON = '<svg class="chevron" viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  function item(o) {
    var ici = courant && courant.id === o.id, actif = ici || (courant && courant.horsMenu === o.id);
    var m = module(o);
    var bientot = o.outils ? nbOutils(o) === 0 : !(o.module && window[o.module]);
    // Écran rangé sous cet onglet (Espace comptable sous Compta, Activations sous Partenaires…) : le sous-menu du parent reste ouvert
    var parent = !ici && courant && courant.horsMenu === o.id && o.outils;
    var aSous = avecSousMenu(o, m) || !!complements[o.id], sous = (ici || parent) && aSous, plie = sous && pref.plies[o.id] === true;
    return '<div class="lat-item' + (actif ? ' actif' : '') + '"><div class="lat-ligne"><a href="#/' + o.id + '"' + (actif ? ' aria-current="page"' : '') + ' title="' + esc(o.titre) + '">' + icone(o.id) + '<span class="lat-t">' + esc(o.titre) + '</span>' +
      (bientot ? '<span class="qg-bientot">bientôt</span>' : '') + htmlPastille(o.id) + (aSous && !sous ? '<span class="lat-fleche" title="Contient des sous-onglets">' + CHEVRON + '</span>' : '') + '</a>' +
      (sous ? '<button type="button" class="lat-plier" data-plier="' + o.id + '" aria-controls="sous-onglets" aria-expanded="' + (plie ? 'false' : 'true') + '" title="' + (plie ? 'Déplier' : 'Replier') + '" aria-label="' + (plie ? 'Déplier' : 'Replier') + ' ' + esc(o.titre) + '">' + CHEVRON + '</button>' : '') +
      '</div>' + (sous ? '<div class="qg-sous' + (plie ? ' cache' : '') + '" id="sous-onglets">' + (o.sous ? htmlSousFixe(o) : '') + '</div>' : '') + '</div>';
  }
  function majMenu() {
    var vis = ONGLETS.filter(visible).filter(function (o) { return !o.horsMenu; });
    var h = vis.filter(function (o) { return !o.groupe; }).map(item).join('');
    // Un seul groupe (membre de l'espace Ainterexpo) : pas de titre de groupe repliable
    var groupes = GROUPES.filter(function (g) { return vis.some(function (o) { return o.groupe === g.id; }); });
    groupes.forEach(function (g) {
      var dedans = vis.filter(function (o) { return o.groupe === g.id; }).map(item).join('');
      if (groupes.length === 1 && !h) { h += '<div class="lat-groupe" data-g="' + g.id + '"><div class="lat-groupe-liens">' + dedans + '</div></div>'; return; }
      var r = groupeReplie(g);
      h += '<div class="lat-groupe' + (r ? ' replie' : '') + '" data-g="' + g.id + '">' +
        '<button type="button" class="lat-groupe-titre" data-groupe="' + g.id + '" aria-expanded="' + (r ? 'false' : 'true') + '" aria-controls="lg-' + g.id + '">' +
        '<span>' + esc(g.titre) + '</span>' + CHEVRON + '</button>' +
        '<div class="lat-groupe-liens" id="lg-' + g.id + '">' + dedans + '</div></div>';
    });
    $('#onglets').innerHTML = h;
    var marque = $('#qg-marque'); if (marque) marque.setAttribute('href', lienAccueil());
  }
  function basculerGroupe(id) {
    var g = GROUPES.find(function (x) { return x.id === id; });
    if (!g) return;
    pref.groupes[id] = !groupeReplie(g); garderPref();
    var el = document.querySelector('.lat-groupe[data-g="' + id + '"]'), r = pref.groupes[id];
    if (el) { el.classList.toggle('replie', r); el.querySelector('[data-groupe]').setAttribute('aria-expanded', r ? 'false' : 'true'); }
  }
  function basculerSous(id, b) {
    pref.plies[id] = !(pref.plies[id] === true); garderPref();
    var z = $('#sous-onglets'), p = pref.plies[id];
    if (z) z.classList.toggle('cache', p);
    var nom = (ONGLETS.find(function (o) { return o.id === id; }) || {}).titre || '';
    b.setAttribute('aria-expanded', p ? 'false' : 'true');
    b.title = p ? 'Déplier' : 'Replier'; b.setAttribute('aria-label', (p ? 'Déplier ' : 'Replier ') + nom);
  }
  // Barre latérale réduite (ordinateur) : un rail étroit, le contenu prend toute la largeur
  function majEtroite() {
    var e = pref.etroite === true, b = $('#replier-lat');
    document.body.classList.toggle('lat-etroite', e);
    if (b) { b.setAttribute('aria-expanded', e ? 'false' : 'true'); b.title = e ? 'Déployer le menu' : 'Réduire le menu'; b.setAttribute('aria-label', b.title); }
  }
  majEtroite();

  // ================================================================== Titre de l'écran (onglet du navigateur, en-tête téléphone)
  var titreEnAttente = 0;
  function majTitre() {
    titreEnAttente = 0;
    if (!document.body.classList.contains('connecte')) { document.title = ($('#f-connexion') ? 'Connexion · ' : '') + 'Dashboard FLORE'; return; }
    var h = null;
    document.querySelectorAll('#vue h1').forEach(function (x) { if (!h && x.offsetParent !== null) h = x; });
    var t = (h && h.textContent.trim()) || (courant ? courant.titre : '') || 'Dashboard';
    var n = totalPastilles();
    var doc = (n ? '(' + n + ') ' : '') + t + ' · Dashboard FLORE';
    if (document.title !== doc) document.title = doc;
    try { if (navigator.setAppBadge) { if (n) navigator.setAppBadge(n); else navigator.clearAppBadge(); } } catch (e) { /* pas d'icône d'app */ }
    var mt = $('#mt-titre'); if (mt && mt.textContent !== t) mt.textContent = t;
  }
  new MutationObserver(function () { if (!titreEnAttente) titreEnAttente = requestAnimationFrame(majTitre); }).observe($('#vue'), { childList: true, subtree: true });

  // ================================================================== Écrans de la coque
  function enConstruction(o) {
    $('#vue').innerHTML = '<div class="titre-vue"><h1>' + esc(o.titre) + '</h1></div>' +
      '<section class="qg-construction"><b>En construction</b>' +
      '<p>Cet onglet arrive bientôt. Pour l\'instant, seul l\'admin le voit.</p></section>';
  }
  // Adresse refusée ou inconnue : on le dit, avec un bouton vers l'accueil (plus de renvoi muet)
  function ecranRefus(titre, texte) {
    if (courant && module(courant) && module(courant).quitter) module(courant).quitter();
    courant = null; courantReste = '';
    document.body.classList.remove('qg-mode-outil', 'qg-seul');
    majMenu(); majBienvenue();
    var a = accueil();
    $('#vue').innerHTML = '<div class="titre-vue"><h1>' + esc(titre) + '</h1></div>' +
      '<div class="ui-etat qg-refus"><p>' + esc(texte) + '</p>' +
      (a ? '<a class="ui-btn ui-btn-principal" href="#/' + a.id + '">Revenir à l\'accueil (' + esc(a.titre) + ')</a>' : '') + '</div>';
    window.scrollTo(0, 0);
  }

  // Raccourcis vers les outils extérieurs (messagerie, compta, statistiques…), rangés en base (table raccourcis) :
  // le dépôt est public et ces adresses portent les identifiants des comptes. La base décide qui les voit.
  var RAC = null, racEnCours = false;
  // Logo et couleur de chaque outil, d'après l'adresse (logos rangés dans outils-assets/raccourcis/)
  var MARQUES = [
    ['infomaniak.com', 'infomaniak.png', '#0098FF'], ['pennylane.com', 'pennylane.png', '#00B386'], ['web3forms.com', 'web3forms.png', '#5B5BD6'],
    ['analytics.google.com', 'analytics.svg', '#E37400'], ['search.google.com', 'search-console.png', '#4285F4'], ['bunny.net', 'bunny.png', '#FF7854'],
    ['qonto.com', 'qonto.png', '#1D1D1B'], ['facebook.com', 'meta.png', '#0866FF'], ['hellosign.com', 'hellosign.png', '#1E1E1E'],
    ['notion.com', 'notion.png', '#1E1E1E'], ['notion.so', 'notion.png', '#1E1E1E'], ['ainterexpo.com', 'ainterexpo.png', '#E3B500'],
    ['matmut.fr', 'matmut.png', '#E2001A'], ['brevo.com', 'brevo.png', '#0B996E'],
    ['weezevent.com', 'weezevent.png', '#2B44F0'], ['inpi.fr', 'inpi.png', '#0E2A47'], ['rydge.fr', 'rydge.png', '#1A3A34'],
    ['drschaer-my.sharepoint.com', 'schar.png', '#E2001A'], ['drive.google.com', 'drive.png', '#1FA463'], ['instagram.com', 'instagram.png', '#D62976'], ['credit-agricole.fr', 'credit-agricole.png', '#009597'], ['laposte.fr', 'laposte.png', '#FFC300'], ['calendly.com', 'calendly.png', '#006BFF'], ['pinterest.com', 'pinterest.png', '#E60023'], ['vectorization.org', 'vectorization.png', '#1E1E1E'], ['bonnespattesdelain.fr', 'bonnespattes.png', '#3A7D44'], ['dropbox.com', 'dropbox.png', '#0061FE'], ['aoecs.org', 'aoecs.png', '#1E4F9C'], ['thetrainline.com', 'trainline.png', '#00A88F'], ['booking.com', 'booking.png', '#003B95'], ['canva.com', 'canva.png', '#7D2AE8'], ['docusign.com', 'docusign.png', '#4C00FF'], ['docusign.net', 'docusign.png', '#4C00FF'], ['sign.dropbox.com', 'hellosign.png', '#1E1E1E']
  ];
  function marque(url) {
    var h = ''; try { h = new URL(url).hostname; } catch (e) { return null; }
    for (var i = 0; i < MARQUES.length; i++) { var m = MARQUES[i]; if (h === m[0] || h.slice(-(m[0].length + 1)) === '.' + m[0]) return m; }
    return null;
  }
  function majRaccourcis(o) {
    var nav = document.getElementById('raccourcis');
    if (!nav) return;
    // Démonstrations locales : aucune lecture en base, donc pas de raccourcis
    if (RAC === null && moi.demo) RAC = [];
    if (RAC === null) {
      nav.hidden = true;
      if (!racEnCours) {
        racEnCours = true;
        // Admin : la corbeille de plus de 30 jours est purgée avant la lecture (raccourcis_purger, migration 20261213220000)
        var purge = moi.admin && !moi.apercu ? api.client.rpc('raccourcis_purger').then(function () {}, function () {}) : Promise.resolve();
        purge.then(function () { return api.client.from('raccourcis').select('id,onglet,cible,libelle,url,admin_seul,ordre,supprime_le').order('ordre'); }).then(function (r) {
          racEnCours = false; RAC = r.error ? [] : (r.data || []);
          if (courant) majRaccourcis(courant);
        }, function () { racEnCours = false; RAC = []; });
      }
      return;
    }
    var segs = String(courantReste || '').split('/');
    var tous = RAC.filter(function (x) { return !x.supprime_le && !(moi.apercu && x.admin_seul); });
    var corbeille = moi.admin && !moi.apercu ? RAC.filter(function (x) { return x.supprime_le; }) : [];
    var l = tous.filter(function (x) { return o && x.onglet === o.id && (!x.cible || segs.indexOf(x.cible) >= 0); });
    nav.hidden = !l.length;
    APPS = { ici: l, tous: tous, corbeille: corbeille, vue: 'ici', titre: o ? o.titre : '' };
    nav.innerHTML = l.length ? '<button type="button" class="qg-apps-btn" aria-expanded="false" aria-controls="qg-apps">' +
      '<span class="qg-apps-logos" aria-hidden="true">' + logosUniques(l).slice(0, 5).map(function (x) { return tuileLogo(x, 'mini'); }).join('') + '</span>' +
      '<span>Applications</span><b>' + l.length + '</b><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>' +
      '<div class="qg-apps" id="qg-apps" hidden></div>' : '';
  }
  // Lanceur d'applications (à la manière d'Odoo) : une grille d'icônes, celles de l'onglet ou toutes, rangées par onglet
  var APPS = null;
  function logosUniques(l) {   // une marque une seule fois dans l'aperçu du bouton
    var vus = {}; return l.filter(function (x) { var m = marque(x.url), k = m ? m[1] : x.libelle.charAt(0); if (vus[k]) return false; vus[k] = 1; return true; });
  }
  function tuileLogo(x, cls) {
    var m = marque(x.url);
    return m ? '<img class="' + cls + '" src="outils-assets/raccourcis/' + m[1] + '" alt="" width="40" height="40" loading="lazy">'
      : '<i class="' + cls + ' qg-apps-lettre">' + esc(String(x.libelle).trim().charAt(0).toUpperCase()) + '</i>';
  }
  function tuile(x) {
    var m = marque(x.url), jeter = moi.admin && !moi.apercu && x.id;
    return '<div class="qg-app-w"><a class="qg-app" href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(x.libelle) + '"' + (m ? ' style="--rac-c:' + m[2] + '"' : '') + '>' +
      '<span class="qg-app-icone">' + tuileLogo(x, '') + '</span><span class="qg-app-nom">' + esc(x.libelle) + '</span></a>' +
      (jeter ? '<button type="button" class="qg-app-x" data-rac-jeter="' + esc(x.id) + '" title="Mettre à la corbeille" aria-label="Mettre « ' + esc(x.libelle) + ' » à la corbeille">×</button>' : '') + '</div>';
  }
  function joursRestants(x) { return Math.max(0, 30 - Math.floor((Date.now() - new Date(x.supprime_le).getTime()) / 864e5)); }
  function rendreApps() {
    var z = document.getElementById('qg-apps'); if (!z || !APPS) return;
    var h = '<div class="qg-apps-tete"><div class="qg-apps-choix" role="tablist">' +
      '<button role="tab" data-apps="ici" aria-selected="' + (APPS.vue === 'ici') + '">' + esc(APPS.titre) + ' <span>' + APPS.ici.length + '</span></button>' +
      '<button role="tab" data-apps="tous" aria-selected="' + (APPS.vue === 'tous') + '">Toutes <span>' + APPS.tous.length + '</span></button>' +
      (APPS.corbeille.length ? '<button role="tab" data-apps="corbeille" aria-selected="' + (APPS.vue === 'corbeille') + '">Corbeille <span>' + APPS.corbeille.length + '</span></button>' : '') + '</div>' +
      '<button type="button" class="qg-apps-fermer" data-apps="fermer" aria-label="Fermer">×</button></div>';
    if (APPS.vue === 'corbeille') h += '<p class="qg-apps-note">Effacées définitivement 30 jours après leur mise à la corbeille.</p><ul class="qg-apps-corbeille">' + APPS.corbeille.map(function (x) {
      var og = ONGLETS.find(function (o) { return o.id === x.onglet; });
      return '<li><span class="qg-app-icone">' + tuileLogo(x, '') + '</span><span class="qg-apps-c-t"><b>' + esc(x.libelle) + '</b><small>' + esc(og ? og.titre : x.onglet) + ' · effacée dans ' + joursRestants(x) + ' j</small></span>' +
        '<button type="button" class="ui-btn ui-btn-petit" data-rac-restaurer="' + esc(x.id) + '">Restaurer</button></li>';
    }).join('') + '</ul>';
    else if (APPS.vue === 'ici') h += '<div class="qg-apps-grille">' + APPS.ici.map(tuile).join('') + '</div>';
    else ONGLETS.forEach(function (og) {
      var L = APPS.tous.filter(function (x) { return x.onglet === og.id; }); if (!L.length) return;
      h += '<section><h3>' + esc(og.titre) + '</h3><div class="qg-apps-grille">' + L.map(tuile).join('') + '</div></section>';
    });
    z.innerHTML = h;
  }
  // Corbeille des applications (admin) : la croix demande confirmation, la ligne reste 30 jours restaurable
  async function corbeilleRaccourci(id, jeter) {
    var x = (RAC || []).find(function (r) { return r.id === id; }); if (!x) return;
    var vue = APPS ? APPS.vue : 'ici';
    if (jeter && UI && UI.confirmer) {
      var ok = await UI.confirmer(null, { texte: 'Mettre « ' + x.libelle + ' » à la corbeille ?', consequence: 'Elle disparaît des applications pour tout le monde. Vous pouvez la restaurer pendant 30 jours ; ensuite elle est effacée définitivement.', ok: 'Mettre à la corbeille', danger: true });
      if (!ok) return;
    }
    var quand = jeter ? new Date().toISOString() : null;
    var r = await api.client.from('raccourcis').update({ supprime_le: quand }).eq('id', id).select('id');
    if (r.error || !r.data || !r.data.length) { toast('L\'application n\'a pas pu être ' + (jeter ? 'mise à la corbeille.' : 'restaurée.'), { type: 'erreur' }); return; }
    x.supprime_le = quand;
    majRaccourcis(courant);
    if (APPS) { APPS.vue = vue === 'corbeille' && !APPS.corbeille.length ? 'ici' : vue; basculerApps(true); APPS.vue = vue === 'corbeille' && !APPS.corbeille.length ? 'ici' : vue; rendreApps(); }
    toast(jeter ? '« ' + x.libelle + ' » est dans la corbeille (30 jours).' : '« ' + x.libelle + ' » est restaurée.');
  }
  function basculerApps(ouvrir) {
    var z = document.getElementById('qg-apps'), b = document.querySelector('.qg-apps-btn'); if (!z || !b) return;
    if (ouvrir === undefined) ouvrir = z.hidden;
    if (ouvrir) { APPS.vue = 'ici'; rendreApps(); }
    z.hidden = !ouvrir; b.setAttribute('aria-expanded', String(ouvrir));
    if (ouvrir) { var f = z.querySelector('.qg-app'); if (f) f.focus(); } else if (document.activeElement && z.contains(document.activeElement)) b.focus();
  }
  document.addEventListener('click', function (ev) {
    if (ev.target.closest('.qg-apps-btn')) return basculerApps();
    var jt = ev.target.closest('[data-rac-jeter]'), rs = ev.target.closest('[data-rac-restaurer]');
    if (jt || rs) { ev.preventDefault(); ev.stopPropagation(); return corbeilleRaccourci(jt ? jt.dataset.racJeter : rs.dataset.racRestaurer, !!jt); }
    var a = ev.target.closest('[data-apps]');
    if (a) { if (a.dataset.apps === 'fermer') return basculerApps(false); APPS.vue = a.dataset.apps; return rendreApps(); }
    if (ev.target.closest('.qg-app')) return basculerApps(false);
    var z = document.getElementById('qg-apps'); if (z && !z.hidden && !ev.target.closest('#qg-apps')) basculerApps(false);
  });
  document.addEventListener('keydown', function (ev) { var z = document.getElementById('qg-apps'); if (ev.key === 'Escape' && z && !z.hidden) basculerApps(false); });

  function router() {
    if (!moi.email || !moiPret) return;
    var h = FLORE_ROUTE.hash() || '';
    // Une ancre interne d'un écran (#bloc-…) n'est pas une adresse du Dashboard
    if (h && h !== '#' && !/^#\//.test(h)) return;
    var m = (h || '#').match(/^#\/?([a-z]+)?(?:\/(.*)|(\?.*))?$/);
    if (!m) return ecranRefus('Cet écran n\'existe pas', 'L\'adresse demandée ne correspond à aucun écran du Dashboard.');
    var id = m[1], reste = m[2] || m[3] || '';
    // Anciennes adresses de l'équipe (26/12/2026) : elles mènent à l'écran qui les remplace
    var neuve = { recrutement: 'benevoles/recruter', equipes: 'organigramme/equipes', operations: 'organigramme' }[id] || (id === 'village' && /^benevoles/.test(reste) ? 'pass' : '');
    if (neuve) return FLORE_ROUTE.aller('#/' + neuve, true);
    if (!id) { var d = accueil(); if (d) FLORE_ROUTE.aller('#/' + d.id, true); return; }
    var o = ONGLETS.find(function (x) { return x.id === id; });
    if (!o) return ecranRefus('Cet écran n\'existe pas', 'L\'adresse demandée ne correspond à aucun écran du Dashboard. Le lien est peut-être ancien ou incomplet.');
    if (!visible(o)) return ecranRefus('Vous n\'avez pas accès à cet écran', moi.apercu
      ? 'La personne vue en aperçu n\'a pas accès à cet écran.'
      : 'Votre compte n\'a pas accès à cet écran. Pour l\'obtenir, écrivez à ' + CONTACT + '.');
    if (courant && courant !== o && module(courant) && module(courant).quitter) module(courant).quitter();
    courant = o; courantReste = reste;
    fermerTiroir(false);
    majMenu(); majBienvenue(); majRaccourcis(o);
    var mod = module(o);
    if (mod) mod.ouvrir(reste, window.QG.contexte(o.rubrique), o);
    else { window.scrollTo(0, 0); enConstruction(o); }
    peindreSousParent();
    majComplement();
    majTitre();
    var rt = $('#qg-retour'); if (rt) rt.hidden = !retourPossible();
  }
  // Sous-onglets du parent d'un écran rangé hors menu (les outils de Compta autour de l'Espace comptable)
  function peindreSousParent() {
    if (!courant || !courant.horsMenu || !window.QG_OUTILS || !QG_OUTILS.peindreSous) return;
    var P = ONGLETS.find(function (x) { return x.id === courant.horsMenu; });
    if (P && P.outils) QG_OUTILS.peindreSous(P.id);
  }
  window.addEventListener('hashchange', router);

  // ================================================================== Téléphone : retour à l'accueil (flèche sous le menu, ou glisser le doigt vers la droite)
  function retourPossible() { var a = accueil(); return !!(moi.admin && !moi.apercu && a && a.id === 'accueil' && courant && courant !== a); }
  (function () {
    var d = null;
    // Le doigt sert déjà à autre chose : tableau ou onglets qui défilent, plan, signature, champ, fenêtre ouverte
    function pris(n) {
      for (; n && n.nodeType === 1 && n !== document.body; n = n.parentElement) {
        if (/^(canvas|input|textarea|select|video|audio|iframe|dialog)$/i.test(n.tagName) || n.isContentEditable || n.draggable && n.tagName !== 'A' && n.tagName !== 'IMG' || n.getAttribute('role') === 'dialog' || n.id === 'laterale') return true;
        var s = getComputedStyle(n);
        if (n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(s.overflowX)) return true;
        if (/none|pan-y|pinch/.test(s.touchAction)) return true;
      }
      return false;
    }
    document.addEventListener('touchstart', function (ev) {
      var t = ev.touches[0]; d = null;
      // Les 28 premiers points à gauche restent au retour d'iOS, pour ne pas reculer deux fois
      if (ev.touches.length !== 1 || t.clientX < 28 || innerWidth > 899 || document.body.classList.contains('menu-ouvert') || !retourPossible() || pris(ev.target)) return;
      d = { x: t.clientX, y: t.clientY, le: Date.now() };
    }, { passive: true });
    document.addEventListener('touchmove', function (ev) { if (d && (ev.touches.length !== 1 || Math.abs(ev.touches[0].clientY - d.y) > 45)) d = null; }, { passive: true });
    document.addEventListener('touchcancel', function () { d = null; }, { passive: true });
    document.addEventListener('touchend', function (ev) {
      var g = d, t = ev.changedTouches[0]; d = null;
      if (g && t.clientX - g.x > 90 && Date.now() - g.le < 700 && String(getSelection()) === '' && retourPossible()) FLORE_ROUTE.aller('#/accueil');
    }, { passive: true });
  })();

  // ================================================================== Téléphone : tiroir de menu
  function ouvrirTiroir() {
    document.body.classList.add('menu-ouvert');
    $('#menu').setAttribute('aria-expanded', 'true');
    var p = $('.principal'); if (p) p.inert = true;
    var cible = $('#onglets a[aria-current="page"]') || $('#fermer-menu');
    setTimeout(function () { if (cible) cible.focus(); }, 30);
  }
  function fermerTiroir(rendreFocus) {
    if (!document.body.classList.contains('menu-ouvert')) return;
    var dedans = $('#laterale').contains(document.activeElement);
    document.body.classList.remove('menu-ouvert');
    $('#menu').setAttribute('aria-expanded', 'false');
    var p = $('.principal'); if (p) p.inert = false;
    if (rendreFocus) $('#menu').focus();
    else if (dedans) $('#vue').focus({ preventScroll: true });
  }
  window.addEventListener('resize', function () { if (window.innerWidth >= 900) fermerTiroir(false); });

  // ================================================================== Connexion
  function ecranConnexion(message) {
    moi.email = ''; moi.admin = false; moi.acces = []; moi.apercu = null; reel = null; moiPret = false; courant = null;
    profil = { nom: '', fonction: '', prenom: '' };
    majBandeau(); majBienvenue();
    if (UI) { UI.palette.retirer('coque'); UI.palette.retirer('coque-apercu'); }
    RAC = null; ONGLETS.forEach(function (o) { var m = module(o); if (m && m.reinitialiser) m.reinitialiser(); });
    document.body.classList.remove('connecte', 'menu-ouvert', 'qg-sans-acces', 'qg-espace-compta');
    $('#onglets').innerHTML = ''; $('#barre').classList.add('cache');
    var etape = 1, attente = null;
    $('#vue').innerHTML = '<div class="connexion"><img class="qg-logo-connexion" src="assets/logo-flore-noir.png" alt="FLORE" width="92" height="40">' +
      '<h1>Dashboard FLORE</h1><p>Réservé à l\'équipe FLORE. Connexion par code reçu par e-mail.</p>' +
      '<form id="f-connexion" novalidate>' +
      '<label class="sr" for="c-email">Adresse e-mail</label><input id="c-email" type="email" autocomplete="email" placeholder="vous@exemple.fr">' +
      '<label class="sr" for="c-code">Code reçu par e-mail</label><input id="c-code" class="code cache" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="Code">' +
      '<label class="case-cocher"><input type="checkbox" id="c-rester" checked> Rester connecté sur cet appareil</label>' +
      '<button class="btn lime" type="submit" id="c-bouton">Recevoir mon code</button>' +
      '<div class="qg-connexion-liens cache" id="c-liens"><button type="button" class="lien" id="c-changer">Changer d\'adresse</button><button type="button" class="lien" id="c-renvoyer" disabled>Renvoyer le code</button></div>' +
      '<div id="c-msg" aria-live="polite">' + (message ? '<div class="msg erreur">' + esc(message) + '</div>' : '') + '</div></form></div>';
    var form = $('#f-connexion'), em = $('#c-email'), code = $('#c-code'), b = $('#c-bouton'), msg = $('#c-msg');
    var renvoyer = $('#c-renvoyer');
    function compteRebours() {
      clearInterval(attente);
      var s = 60;
      renvoyer.disabled = true; renvoyer.textContent = 'Renvoyer le code (' + s + ' s)';
      attente = setInterval(function () {
        s--; if (!renvoyer.isConnected) { clearInterval(attente); return; }
        if (s <= 0) { clearInterval(attente); renvoyer.disabled = false; renvoyer.textContent = 'Renvoyer le code'; }
        else renvoyer.textContent = 'Renvoyer le code (' + s + ' s)';
      }, 1000);
    }
    function texteErreur(e) {
      var t = (e && (e.message || e.code)) || '';
      if (e && e.message === 'adresse') return 'Adresse e-mail incomplète. Vérifiez-la.';
      if (/fetch|network|load failed|connexion impossible/i.test(t) || !navigator.onLine) return 'Pas de réseau pour l\'instant. Vérifiez votre connexion et réessayez.';
      if (/rate|too many|security purposes/i.test(t)) return 'Patientez une minute avant de redemander un code.';
      return etape === 1 ? 'Cette adresse n\'est pas reconnue.' : 'Ce code est incorrect ou a expiré.';
    }
    async function demanderCode() {
      var adresse = em.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adresse)) throw new Error('adresse');
      await api.envoyerCode(adresse);
      etape = 2; code.classList.remove('cache'); em.disabled = true; b.textContent = 'Se connecter'; code.focus();
      $('#c-liens').classList.remove('cache'); compteRebours();
      msg.innerHTML = '<div class="msg info">Code envoyé à ' + esc(adresse) + '. Pensez aux courriers indésirables.</div>';
    }
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault(); msg.innerHTML = ''; b.disabled = true;
      try {
        if (etape === 1) await demanderCode();
        else {
          await api.verifierCode(em.value.trim().toLowerCase(), code.value.replace(/\D/g, ''), $('#c-rester').checked);
          clearInterval(attente);
          await demarrerSession();
        }
      } catch (e) {
        msg.innerHTML = '<div class="msg erreur">' + esc(texteErreur(e)) + '</div>';
      }
      b.disabled = false;
    });
    $('#c-changer').addEventListener('click', function () {
      etape = 1; clearInterval(attente); em.disabled = false; code.value = ''; code.classList.add('cache');
      $('#c-liens').classList.add('cache'); b.textContent = 'Recevoir mon code'; msg.innerHTML = ''; em.focus();
    });
    renvoyer.addEventListener('click', async function () {
      renvoyer.disabled = true; msg.innerHTML = '';
      try { etape = 1; await demanderCode(); } catch (e) { etape = 2; msg.innerHTML = '<div class="msg erreur">' + esc(texteErreur(e)) + '</div>'; renvoyer.disabled = false; }
    });
    setTimeout(function () { em.focus(); }, 50);
  }

  function sansAcces() {
    document.body.classList.remove('connecte'); document.body.classList.add('qg-sans-acces');
    var prevus = Array.from(new Set(moi.acces.map(function (a) { return LIBELLES[a.rubrique] || a.rubrique; })));
    var tu = ainterexpoSeul(), prenom = profil.prenom;
    $('#vue').innerHTML = '<div class="connexion"><img class="qg-logo-connexion" src="assets/logo-flore-noir.png" alt="FLORE" width="92" height="40">' +
      '<h1>' + (tu && prenom ? 'Salut ' + esc(prenom) + '.' : 'Dashboard FLORE') + '</h1>' +
      (tu
        ? '<p>Ton espace Ainterexpo arrive très vite : nos options et leurs prix, nos questions et le plan. Une question : écris à <a href="mailto:' + CONTACT + '">' + CONTACT + '</a>.</p>'
        : prevus.length
          ? '<p>Vos accès (' + esc(prevus.join(', ')) + ') apparaîtront ici dès que ces onglets seront prêts. Une question : écrivez à <a href="mailto:' + CONTACT + '">' + CONTACT + '</a>.</p>'
          : '<p class="qg-sans-acces-texte">Votre compte n\'a pas encore d\'accès. Écrivez à <a href="mailto:' + CONTACT + '">' + CONTACT + '</a>.</p>') +
      '<p class="moi">Connecté avec ' + esc(moi.email) + '</p>' +
      '<button type="button" class="btn sec" data-sortie>Se déconnecter</button></div>';
  }

  // ================================================================== Profil (nom, fonction) : mon_profil() si la base l'a, sinon membres, sinon l'adresse
  function prenomDe(nom, email) {
    var n = String(nom || '').replace(/^\s*\[[^\]]*\]\s*/, '').trim();
    var p = n.split(/\s+/)[0] || '';
    if (!p) {
      p = String(email || '').split('@')[0].split(/[._+-]+/)[0] || '';
      // une boîte partagée (contact@, info@…) n'est pas un prénom : « Bonjour Contact » n'a pas de sens (20/12/2026)
      if (/^(contact|info|infos|admin|hello|bonjour|team|equipe|festival|flore|noreply|no)$/i.test(p)) p = '';
    }
    // « MORGAN » ou « morgan » s'écrit « Morgan » (prénoms composés compris)
    if (p === p.toUpperCase() || p === p.toLowerCase()) p = p.toLowerCase().replace(/(^|[-'])(\S)/g, function (m, a, c) { return a + c.toUpperCase(); });
    return p;
  }
  async function lireProfil() {
    var p = null;
    // mon_profil() (migration du lot exposants) : tant qu'elle n'est pas en base, la réponse 404 est mémorisée
    // pour la session, la lecture passe par membres puis par l'e-mail
    var CLE_SANS = 'flore-qg-sans-mon-profil';
    var sans = false; try { sans = sessionStorage.getItem(CLE_SANS) === '1'; } catch (e) { /* stockage indisponible */ }
    if (!sans) {
      try {
        var r = await api.client.rpc('mon_profil');
        if (!r.error && r.data) p = Array.isArray(r.data) ? r.data[0] : r.data;
        else if (r.error && (r.status === 404 || r.error.code === 'PGRST202')) { try { sessionStorage.setItem(CLE_SANS, '1'); } catch (e) { /* idem */ } }
      } catch (e) { p = null; }
    }
    if (!p) {
      try {
        var m = await api.client.from('membres').select('nom,fonction').eq('email', moi.email).maybeSingle();
        if (!m.error && m.data) p = m.data;
      } catch (e) { p = null; }
    }
    p = p || {};
    return { nom: (p.nom || '').trim(), fonction: (p.fonction || '').trim(), prenom: prenomDe(p.nom, moi.email) };
  }
  function majMoi() {
    var ident = profil.nom ? profil.nom.replace(/^\s*\[[^\]]*\]\s*/, '') : moi.email.split('@')[0].replace(/[._-]+/g, ' ').trim();
    var init = ident.split(' ').filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase() || '?';
    var tu = ainterexpoSeul();
    var nom = tu && profil.prenom ? 'Salut ' + profil.prenom : ident;
    var role = moi.apercu && !moi.apercu.exact ? 'Lecture seule' : tu ? 'Espace Ainterexpo' : comptableSeul() ? 'Expert-comptable' : profil.fonction || (moi.admin ? 'Admin complet' : 'Membre');
    document.body.classList.toggle('qg-espace-compta', comptableSeul());
    var cab = $('#qg-cabinet'); if (cab) cab.hidden = !comptableSeul();
    var b = $('#moi');
    b.innerHTML = '<span class="moi-av" aria-hidden="true">' + esc(init) + '</span><span class="moi-t"><b>' + esc(nom) + '</b><small>' + esc(role) + '</small></span>';
    b.title = (moi.apercu ? 'Aperçu comme ' + moi.apercu.email : moi.email) + ' : options du compte';
    b.setAttribute('aria-label', nom + ', ' + role + '. Options du compte');
    b.setAttribute('aria-haspopup', 'menu');
  }
  // Accueil de l'espace Ainterexpo (tutoiement), en tête de l'écran d'arrivée
  function majBienvenue() {
    var z = $('#qg-bienvenue');
    if (!z) return;
    var a = accueil();
    // 22/12/2026 : l'accueil « bienvenue » de l'espace Ainterexpo remplace ce bandeau
    var montrer = !!(moi.email && ainterexpoSeul() && courant && a && courant.id === a.id && a.id !== 'bienvenue');
    z.hidden = !montrer;
    // 22/12/2026 (Morgan) : accueil avec le logo d'Ainterexpo
    z.innerHTML = montrer ? '<p class="qg-bv"><span class="qg-bv-logo"><img src="outils-assets/raccourcis/ainterexpo.png" alt="Ainterexpo" width="24" height="24"></span>' +
      '<span><b>Salut ' + esc(profil.prenom || '') + ', bienvenue dans ton espace FLORE × Ainterexpo.</b> Ici tu retrouves nos questions, ce qu\'on a déjà noté de nos échanges (un OK suffit), nos options et leurs prix, et le plan à jour. Tout ce que tu remplis nous arrive en direct.</span></p>' : '';
  }

  var moiPret = false;
  async function demarrerSession() {
    var s = await api.session();
    if (!s) return ecranConnexion();
    $('#vue').innerHTML = '<div class="chargement">Chargement…</div>';
    await pret;
    UI = window.FLORE_UI || UI;
    moi.email = ((s.user && s.user.email) || '').toLowerCase();
    try {
      var r = await Promise.all([api.estAdminComplet(), api.mesAcces(), lireProfil()]);
      moi.admin = r[0] === true;
      moi.acces = Array.isArray(r[1]) ? r[1] : [];
      profil = r[2];
      if (window.QG_OUTILS) await window.QG_OUTILS.charger();
    } catch (e) {
      var pasPrete = /mes_acces|PGRST202|could not find the function/i.test((e && (e.message || e.code)) || '');
      document.body.classList.remove('connecte');
      $('#vue').innerHTML = '<div class="connexion" role="alert"><img class="qg-logo-connexion" src="assets/logo-flore-noir.png" alt="FLORE" width="92" height="40">' +
        '<h1>Dashboard FLORE</h1><p>' + (pasPrete
          ? 'La base du Dashboard n\'est pas encore prête (migration « qg_acces » à appliquer).'
          : 'Impossible de lire vos accès. Vérifiez votre connexion et réessayez.') + '</p>' +
        '<div class="actions"><button type="button" class="btn lime" data-recharger>Réessayer</button><button type="button" class="btn sec" data-sortie>Se déconnecter</button></div></div>';
      return;
    }
    moiPret = true;
    if (api.dureeSession) api.dureeSession(comptableSeul() ? 365 : 30);
    if (!ONGLETS.some(visible)) return sansAcces();
    document.body.classList.remove('qg-sans-acces'); document.body.classList.add('connecte');
    $('#barre').classList.remove('cache');
    majMoi();
    paletteDeBase();
    router();
    demarrerVeilles();
    var vx = demandeExact(); if (admReel() && vx) { try { sessionStorage.removeItem('qg-voir-exact'); } catch (e) { /* rien */ } voirExact(vx).catch(erreurApercu); }
  }
  // 22/12/2026 (Morgan : « je veux exactement ce qu'il va voir ») : ?voir=ainterexpo&prenom=… montre l'espace Ainterexpo
  // tel que le site le verra, boutons d'écriture compris, sans qu'aucun clic n'écrive en base (garde sur le client)
  // La demande survit à l'écran de connexion (le lien peut être ouvert avant de se connecter)
  function demandeExact() {
    var q = new URLSearchParams(location.search);
    if (/^ainterexpo$/.test(q.get('voir') || '')) return q.get('prenom') || 'le site';
    try { return sessionStorage.getItem('qg-voir-exact'); } catch (e) { return null; }
  }
  try { var q0 = new URLSearchParams(location.search); if (q0.get('voir') === 'ainterexpo') sessionStorage.setItem('qg-voir-exact', q0.get('prenom') || 'le site'); } catch (e) { /* rien */ }
  var ECRIT_RPC = /^ainterexpo_(article_ajouter|article_maj|article_retirer|article_texte|question_piece|question_repondre|reserve_maj|valider)$/, garde = null;
  function exact() { return !!(moi.apercu && moi.apercu.exact); }
  function bloque() { return Promise.reject(new Error('Aperçu : rien n\'est enregistré.')); }
  function chaine() { var p = { then: function (ok, ko) { return bloque().then(ok, ko); } }; ['eq', 'neq', 'in', 'is', 'match', 'select', 'single', 'maybeSingle', 'order', 'limit'].forEach(function (m) { p[m] = function () { return p; }; }); return p; }
  function poserGarde() {
    var c = api.client; if (garde || !c) return;
    garde = { rpc: c.rpc, from: c.from };
    c.rpc = function (nom, args) { if (exact() && ECRIT_RPC.test(nom) && !(args && args.p_code === '')) return bloque(); return garde.rpc.apply(c, arguments); };
    c.from = function () { var b = garde.from.apply(c, arguments); if (exact()) ['insert', 'update', 'upsert', 'delete'].forEach(function (m) { b[m] = chaine; }); return b; };
    function stockage(st) { var f = st.from; st.from = function () { var b = f.apply(st, arguments); if (exact()) { b.upload = bloque; b.remove = bloque; } return b; }; return st; }
    var d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(c), 'storage');
    if (d && d.get) Object.defineProperty(c, 'storage', { configurable: true, get: function () { return stockage(d.get.call(c)); } }); else if (c.storage) stockage(c.storage);
  }
  async function voirExact(prenom) {
    poserGarde();
    if (!reel) reel = { admin: moi.admin, acces: moi.acces, profil: profil, retour: FLORE_ROUTE.hash() || lienAccueil() };
    prenom = String(prenom).slice(0, 40);
    moi.admin = false; moi.acces = [{ rubrique: 'ainterexpo', cible: null, niveau: 'ecriture' }];
    moi.apercu = { email: '', nom: prenom, fonction: '', actif: true, exact: true };
    profil = { nom: prenom, fonction: '', prenom: prenom };
    await rebatir();
    var dest = lienAccueil();
    if (FLORE_ROUTE.hash() === dest) router(); else location.hash = dest;
  }
  // Onglets qui veillent en arrière-plan (pastille), même fermés
  function demarrerVeilles() {
    var vus = [];
    ONGLETS.forEach(function (o) { var m = veilleur(o); if (m && m.demarrer && visible(o) && vus.indexOf(m) < 0) { vus.push(m); m.demarrer(); } });
    if (!relire.minuterie) {
      relire.minuterie = setInterval(relire, 60000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) relire(); });
      window.addEventListener('focus', relire);
    }
  }
  // Pastilles vivantes (20/12/2026, Morgan : « il faut des vraies notifs ») : avant, chaque onglet ne comptait qu'une
  // fois, à la connexion. Les onglets qui ont leur propre veille (veillePropre) et l'écran ouvert ne sont pas relus ici.
  // Module qui veille pour un onglet : le sien, ou celui nommé par « veille » (Partenaires est un onglet d'outils)
  function veilleur(o) { return o.veille ? window[o.veille] : o.module ? module(o) : null; }
  function relire() {
    if (document.hidden || !document.body.classList.contains('connecte') || Date.now() - (relire.le || 0) < 20000) return;
    relire.le = Date.now();
    var vus = [], ouvert = courant && module(courant);
    ONGLETS.forEach(function (o) {
      var m = veilleur(o);
      if (!m || !m.demarrer || m.veillePropre || m === ouvert || !visible(o) || vus.indexOf(m) >= 0) return;
      vus.push(m);
      try { var p = m.demarrer(); if (p && p.catch) p.catch(function () { /* la prochaine relecture réessaiera */ }); } catch (e) { /* idem */ }
    });
  }

  // ================================================================== Aperçu « Voir comme » (admin complet)
  // Recalcule le menu et l'accueil avec les accès d'un membre (lus dans la table acces) et force la lecture seule.
  // Rien ne change en base ; les données restent celles de l'admin (la base lit avec la session de l'admin).
  function admReel() { return reel ? reel.admin : moi.admin; }
  async function rebatir() {
    if (courant && module(courant) && module(courant).quitter) module(courant).quitter();
    courant = null; courantReste = '';
    var vus = [];
    ONGLETS.forEach(function (o) { var m = module(o); if (m && m.reinitialiser && vus.indexOf(m) < 0) { vus.push(m); m.reinitialiser(); } });
    if (window.QG_OUTILS) await window.QG_OUTILS.charger();
    majBandeau(); majMoi();
    if (!ONGLETS.some(visible)) {
      majMenu(); majBienvenue();
      $('#vue').innerHTML = '<div class="titre-vue"><h1>Aucun écran</h1></div><div class="ui-etat"><p>Cette personne n\'a encore accès à aucun écran prêt. Elle verrait seulement le message « Votre compte n\'a pas encore d\'accès ».</p></div>';
      majTitre();
      return;
    }
    demarrerVeilles();
  }
  async function voirComme(email) {
    if (!admReel()) throw new Error('Réservé à l\'admin complet.');
    email = String(email || '').trim().toLowerCase();
    var c = api.client;
    var r = await Promise.all([
      c.from('membres').select('email,nom,fonction,actif').eq('email', email).maybeSingle(),
      c.from('acces').select('rubrique,cible,niveau').eq('email', email)
    ]);
    if (r[0].error) throw r[0].error;
    if (r[1].error) throw r[1].error;
    if (!r[0].data) throw new Error('Cette adresse n\'est pas dans les membres.');
    if (!reel) reel = { admin: moi.admin, acces: moi.acces, profil: profil, retour: FLORE_ROUTE.hash() || lienAccueil() };
    var mb = r[0].data, actif = mb.actif !== false;
    moi.admin = false;
    // Lecture seule : chaque accès est ramené à la lecture, la cible est gardée
    moi.acces = actif ? (r[1].data || []).map(function (a) { return { rubrique: a.rubrique, cible: a.cible, niveau: 'lecture' }; }) : [];
    moi.apercu = { email: email, nom: mb.nom || email, fonction: mb.fonction || '', actif: actif };
    profil = { nom: mb.nom || '', fonction: mb.fonction || '', prenom: prenomDe(mb.nom, email) };
    await rebatir();
    var dest = lienAccueil();
    if (FLORE_ROUTE.hash() === dest) router(); else location.hash = dest;
  }
  async function quitterApercu() {
    if (!reel) return;
    var retour = reel.retour;
    moi.admin = reel.admin; moi.acces = reel.acces; profil = reel.profil; moi.apercu = null; reel = null;
    await rebatir();
    if (FLORE_ROUTE.hash() === retour) router(); else location.hash = retour;
  }
  function majBandeau() {
    var z = $('#qg-apercu');
    if (!z) return;
    var a = moi.apercu;
    document.body.classList.toggle('qg-en-apercu', !!a);
    z.hidden = !a;
    if (a && a.exact) { z.innerHTML = '<span>Aperçu exact de l\'écran de <b>' + esc(a.nom) + '</b> (espace Ainterexpo). <small>Les boutons sont ceux qu\'il aura ; tes clics ne sont pas enregistrés.</small></span><button type="button" data-quitter-apercu>Quitter l\'aperçu</button>'; return; }
    z.innerHTML = a ? '<span>Aperçu comme <b>' + esc(a.nom) + '</b> (lecture seule)' + (a.actif ? '' : ', compte désactivé') + '. <small>Les données restent celles de l\'admin.</small></span><button type="button" data-quitter-apercu>Quitter l\'aperçu</button>' : '';
  }

  // Membres actifs (pour « Voir comme »), lus à la demande et gardés une minute
  var membres = { liste: null, lu: 0 };
  async function lireMembres() {
    if (membres.liste && Date.now() - membres.lu < 60000) return membres.liste;
    var r = await api.client.from('membres').select('email,nom,fonction,actif').eq('actif', true).order('nom');
    membres.liste = r.error ? [] : (r.data || []).filter(function (x) { return x.email !== (reel ? '' : moi.email); });
    membres.lu = Date.now();
    return membres.liste;
  }
  function erreurApercu(e) { toast('Aperçu impossible : ' + ((e && e.message) || 'erreur inconnue'), { type: 'erreur' }); }

  // ================================================================== Bloc utilisateur : options du compte
  async function menuCompte(b) {
    var items = [
      { libelle: 'Rechercher', sous: /Mac|iPhone|iPad/.test(navigator.platform || '') ? 'Cmd K' : 'Ctrl K', fn: function () { UI.palette.ouvrir(''); } },
      { libelle: 'Raccourcis clavier', sous: '?', fn: function () { UI.raccourcis.ouvrir(); } }
    ];
    if (admReel()) {
      var liste = [];
      try { liste = await lireMembres(); } catch (e) { liste = []; }
      items.push('-', { titre: 'Voir comme (lecture seule)' });
      if (moi.apercu) items.push({ libelle: 'Quitter l\'aperçu', fn: function () { quitterApercu().catch(erreurApercu); } });
      liste.forEach(function (x) {
        if (moi.apercu && moi.apercu.email === x.email) return;
        items.push({ libelle: (x.nom || x.email).replace(/^\s*\[[^\]]*\]\s*/, ''), sous: x.fonction || '', fn: function () { voirComme(x.email).catch(erreurApercu); } });
      });
      if (!liste.length) items.push({ libelle: 'Aucun membre actif', desactive: true });
      items.push('-', { libelle: 'Composants du Dashboard', fn: function () { location.hash = '#/composants'; } });
    }
    items.push('-', { libelle: 'Se déconnecter', fn: sortir });
    UI.menuActions(b, items);
  }

  // ================================================================== Palette : source de base (écrans visibles, actions de la coque)
  function paletteDeBase() {
    if (!UI) return;
    UI.palette.source('coque', function (q) {
      var r = [];
      ONGLETS.filter(visible).forEach(function (o) {
        if (o.id === 'archives' || o.id === 'activations') return;
        var groupe = o.groupe ? (GROUPES.find(function (g) { return g.id === o.groupe; }) || {}).titre : '';
        r.push({ titre: o.titre, sous: groupe || (o.horsMenu ? 'Gestion' : ''), groupe: 'Écrans', aller: '#/' + o.id });
        if (o.outils && window.QG_OUTILS) {
          var outils = window.QG_OUTILS.pour(o.id);
          if (outils.length > 1) outils.forEach(function (t) { r.push({ titre: window.QG_OUTILS.titre(t, o.id), sous: o.titre, groupe: 'Écrans', aller: '#/' + o.id + '/' + t.id }); });
        }
        if (o.sous) o.sous.forEach(function (s) { r.push({ titre: s.titre, sous: o.titre, groupe: 'Écrans', aller: '#/' + o.id + '/' + s.id }); });
      });
      // Sous-vues que l'onglet ouvert affiche dans son sous-menu (Exposants : Suivi, Argent, Réglages…)
      document.querySelectorAll('#sous-onglets a[href^="#/"]').forEach(function (a) {
        var t = a.textContent.trim(), href = a.getAttribute('href');
        if (t && !r.some(function (x) { return x.aller === href; })) r.push({ titre: t, sous: courant ? courant.titre : '', groupe: 'Écrans', aller: href });
      });
      var actions = [];
      if (moi.apercu) actions.push({ titre: 'Quitter l\'aperçu', groupe: 'Actions', action: function () { quitterApercu().catch(erreurApercu); } });
      actions.push({ titre: 'Accueil', sous: (accueil() || {}).titre || '', groupe: 'Actions', aller: lienAccueil() });
      actions.push({ titre: 'Raccourcis clavier', groupe: 'Actions', action: function () { UI.raccourcis.ouvrir(); } });
      if (window.innerWidth >= 900) actions.push({ titre: pref.etroite ? 'Déployer le menu' : 'Réduire le menu', groupe: 'Actions', action: function () { pref.etroite = !(pref.etroite === true); garderPref(); majEtroite(); } });
      actions.push({ titre: 'Se déconnecter', groupe: 'Actions', action: sortir });
      return r.concat(actions);
    });
    // Voir comme : seulement pour l'admin complet et quand on tape (la liste des membres est lue à la demande,
    // dans une source à part : les écrans s'affichent sans l'attendre)
    UI.palette.source('coque-apercu', function (q) {
      if (!admReel() || !q) return [];
      return lireMembres().then(function (l) {
        return l.map(function (x) {
          return { titre: 'Voir comme ' + (x.nom || x.email).replace(/^\s*\[[^\]]*\]\s*/, ''), sous: x.fonction || x.email, groupe: 'Aperçu (lecture seule)', mots: 'apercu voir comme ' + x.email, action: function () { voirComme(x.email).catch(erreurApercu); } };
        });
      }, function () { return []; });
    });
  }

  // ================================================================== Actions communes
  async function sortir() {
    try { await api.deconnexion(); } catch (e) { /* session déjà fermée */ }
    history.replaceState(null, '', location.pathname);
    ecranConnexion();
  }
  document.addEventListener('click', async function (ev) {
    var g = ev.target.closest('[data-groupe], [data-plier], #replier-lat');
    if (g) {
      if (g.id === 'replier-lat') { pref.etroite = !(pref.etroite === true); garderPref(); majEtroite(); }
      else if (g.hasAttribute('data-groupe')) basculerGroupe(g.getAttribute('data-groupe'));
      else basculerSous(g.getAttribute('data-plier'), g);
      return;
    }
    if (ev.target.closest('[data-evitement]')) { ev.preventDefault(); $('#vue').focus(); return; }
    if (ev.target.closest('[data-quitter-apercu]')) { quitterApercu().catch(erreurApercu); return; }
    if (ev.target.closest('[data-recharger]')) { location.reload(); return; }
    if (ev.target.closest('#chercher')) { if (UI) UI.palette.ouvrir(''); return; }
    if (ev.target.closest('#fermer-menu')) { fermerTiroir(true); return; }
    var mb = ev.target.closest('#moi');
    if (mb) { if (UI) menuCompte(mb); return; }
    var t = ev.target.closest('[data-sortie], #menu');
    if (!t) return;
    if (t.id === 'menu') { if (document.body.classList.contains('menu-ouvert')) fermerTiroir(true); else ouvrirTiroir(); return; }
    t.disabled = true;
    await sortir();
    t.disabled = false;
  });
  document.getElementById('voile-menu').addEventListener('click', function () { fermerTiroir(true); });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && document.body.classList.contains('menu-ouvert')) { fermerTiroir(true); ev.stopImmediatePropagation(); }
  }, true);

  // Jours de calendrier, comme le village : même chiffre toute la journée
  var aj = new Date(); aj.setHours(0, 0, 0, 0);
  var j = Math.round((new Date(2027, 3, 17) - aj) / 864e5);
  $('#jm').innerHTML = j > 0 ? '<b>J-' + j + '</b><span>Samedi 17 avril 2027<br>Ainterexpo</span>' : j === 0 ? '<b>Jour J</b><span>Samedi 17 avril 2027<br>Ainterexpo</span>' : '<b>Festival passé</b>';
  $('#jm').setAttribute('aria-label', j > 0 ? 'Festival dans ' + j + ' jours, samedi 17 avril 2027 à Ainterexpo' : j === 0 ? 'Festival aujourd\'hui, Ainterexpo' : 'Festival');

  // Démo locale de la vue comité (assets/exposants.js) : seulement sur 127.0.0.1 ou localhost ET avec ?demo-comite.
  // Pas de connexion, pas de session : un faux compte comité en mémoire, l'onglet Exposants seul, données fictives, aucune écriture.
  var DEMO_COMITE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]demo-(comite|admin)(?:[=&]|$)/.test(location.search);
  var DEMO_ADMIN_EXPO = DEMO_COMITE && /[?&]demo-admin(?:[=&]|$)/.test(location.search);
  // Démo locale de la Médiathèque (assets/mediatheque.js) : même garde (127.0.0.1 ou localhost ET ?demo-mediatheque),
  // l'onglet Médiathèque seul, données fictives en mémoire, aucune écriture ni lecture en base.
  var DEMO_MEDIATHEQUE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]demo-mediatheque(?:[=&]|$)/.test(location.search);
  // Démo locale de l'Affiche officielle (assets/affiche.js) : même garde (127.0.0.1 ou localhost ET ?demo-affiche),
  // l'onglet Affiche officielle seul, partenaires fictifs en mémoire, aucune lecture ni écriture en base.
  var DEMO_AFFICHE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]demo-affiche(?:[=&]|$)/.test(location.search);
  // Démo locale du village (assets/village.js) : même garde (127.0.0.1 ou localhost ET ?demo-village), chiffres fictifs, aucune lecture en base.
  var DEMO_VILLAGE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]demo-village(?:[=&]|$)/.test(location.search);
  // Démo locale de l'Accueil (assets/accueil-admin.js) : même garde (127.0.0.1 ou localhost ET ?demo-accueil, =vieux, =absent ou =alerte),
  // chiffres inventés et signalés à l'écran, aucune lecture en base.
  var DEMO_ACCUEIL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]demo-accueil(?:[=&]|$)/.test(location.search);
  async function demarrerDemoMediatheque(onglet) {
    onglet = onglet || 'mediatheque';
    await pret;
    UI = window.FLORE_UI || UI;
    if (!window[{ affiche: 'QG_AFFICHE', village: 'QG_VILLAGE', accueil: 'QG_ACCUEIL_ADMIN', secours: 'QG_SECOURS', robots: 'QG_ROBOTS' }[onglet] || 'QG_MEDIATHEQUE']) return ecranConnexion();
    moi.email = 'morgan.demo@exemple.invalid'; moi.admin = false; moi.demo = true; moi.demoOnglet = onglet;
    moi.acces = [];
    profil = { nom: 'Admin Démo', fonction: 'Démonstration', prenom: 'Admin' };
    moiPret = true;
    document.body.classList.remove('qg-sans-acces'); document.body.classList.add('connecte');
    $('#barre').classList.remove('cache');
    majMoi();
    if (location.pathname.indexOf('/' + onglet) !== 0) history.replaceState(null, '', '/' + onglet + location.search);
    router();
  }
  async function demarrerDemo() {
    await pret;
    UI = window.FLORE_UI || UI;
    if (!window.QG_EXPOSANTS) return ecranConnexion();
    moi.email = DEMO_ADMIN_EXPO ? 'morgan.demo@exemple.invalid' : 'camille.demo@exemple.fr'; moi.admin = DEMO_ADMIN_EXPO; moi.demo = true;
    moi.acces = [{ rubrique: 'exposants', cible: null, niveau: 'ecriture' }];
    profil = DEMO_ADMIN_EXPO ? { nom: 'Morgan Démo', fonction: 'Démonstration', prenom: 'Morgan' } : { nom: 'Camille Démo', fonction: 'Comité', prenom: 'Camille' };
    moiPret = true;
    document.body.classList.remove('qg-sans-acces'); document.body.classList.add('connecte');
    $('#barre').classList.remove('cache');
    majMoi();
    var dest = DEMO_ADMIN_EXPO ? '/exposants/afaire' : '/exposants/comite';
    if (location.pathname.indexOf(dest) !== 0) history.replaceState(null, '', dest + location.search);
    router();
  }

  // Démo locale de Secours (?demo-secours, =ouvert) : même garde, rien n'est lu ni écrit en base.
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]demo-secours(?:[=&]|$)/.test(location.search) && api) {
    demarrerDemoMediatheque('secours');
  } else if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]demo-robots(?:[=&]|$)/.test(location.search) && api) {
    demarrerDemoMediatheque('robots');   // L'équipe des robots : exemple inventé, rien n'est lu en base
  } else if (DEMO_ACCUEIL && api) {
    demarrerDemoMediatheque('accueil');
  } else if (DEMO_VILLAGE && api) {
    demarrerDemoMediatheque('village');
  } else if (DEMO_AFFICHE && api) {
    demarrerDemoMediatheque('affiche');
  } else if (DEMO_MEDIATHEQUE && api) {
    demarrerDemoMediatheque();
  } else if (DEMO_COMITE && api) {
    demarrerDemo();
  } else if (!api) {
    $('#vue').innerHTML = '<div class="vide">Le Dashboard ne peut pas joindre la base (configuration manquante).</div>';
  } else {
    // Session expirée ou fermée dans un autre onglet
    api.surChangement(function (evt) { if (evt === 'SIGNED_OUT' && moi.email) ecranConnexion('Votre session est terminée. Reconnectez-vous.'); });
    demarrerSession().catch(function () { ecranConnexion(); });
  }
})();
