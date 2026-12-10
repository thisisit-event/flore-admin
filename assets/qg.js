// FLORE 2027 · QG · Connexion, menu et onglets (CONSIGNES_SOCLE_ADMIN.md, sections 2 et 4)
// Après connexion, la base dit ce que la personne peut voir (mes_acces, est_admin_complet) ;
// seuls ces onglets apparaissent. L'écran ne protège rien : chaque table est protégée par la base (RLS).
(function () {
  'use strict';

  var api = window.FLORE_API, MD = window.FLORE_MD;
  var $ = function (s) { return document.querySelector(s); };
  var esc = MD.echapper;
  var CONTACT = (window.FLORE_CONFIG && window.FLORE_CONFIG.contact) || 'contact@flore-festival.fr';

  // Ordre du menu. module : onglet construit ; outils : onglet rempli par les outils que la base renvoie
  // (assets/outils.js) ; un onglet d'outils encore vide garde « bientôt » et n'est visible que par l'admin.
  var ONGLETS = [
    { id: 'tableau', titre: 'Tableau de bord', rubrique: 'tableau', outils: true },
    { id: 'compta', titre: 'Compta', rubrique: 'compta', outils: true },
    { id: 'exposants', titre: 'Exposants', rubrique: 'exposants', module: 'QG_EXPOSANTS', groupe: 'festival' },
    { id: 'plan', titre: 'Plan', rubrique: 'plan', outils: true, groupe: 'festival' },
    { id: 'partenaires', titre: 'Partenaires', rubrique: 'partenaires', outils: true, groupe: 'festival' },
    // Hors menu : les activations se montrent dans la fiche de leur partenaire ; l'adresse #/activations/<outil> s'ouvre encore en grand
    { id: 'activations', titre: 'Activations', rubrique: 'activations', outils: true, horsMenu: 'partenaires' },
    { id: 'artistes', titre: 'Artistes', rubrique: 'artistes', outils: true, groupe: 'festival' },
    { id: 'technique', titre: 'Technique', rubrique: 'technique', outils: true, groupe: 'festival' },
    { id: 'equipes', titre: 'Équipes', rubrique: 'equipes', outils: true, groupe: 'organisation' },
    { id: 'invitations', titre: 'Invitations', rubrique: 'invitations', outils: true, groupe: 'organisation' },
    { id: 'association', titre: 'Association', rubrique: 'association', module: 'QG_ASSOCIATION', groupe: 'gestion' },
    { id: 'acces', titre: 'Accès', admin: true, module: 'QG_ACCES', groupe: 'gestion' },
    // Outils remplacés (assets/outils.js, ARCHIVES) : hors du menu, leurs anciennes adresses renvoient vers l'écran qui les remplace
    { id: 'archives', titre: 'Archives', outils: true, horsMenu: 'tableau' }
  ];
  // Groupes de la barre latérale, repliables (état gardé sur l'appareil)
  var GROUPES = [
    { id: 'festival', titre: 'Festival' },
    { id: 'organisation', titre: 'Organisation' },
    { id: 'gestion', titre: 'Gestion' }
  ];
  var LIBELLES = { artistes_contrats: 'Artistes : contrats et montants', artistes_logistique: 'Artistes : logistique (chargé des artistes, sans montants)' };
  ONGLETS.forEach(function (o) { if (o.rubrique) LIBELLES[o.rubrique] = o.titre; });

  var moi = { email: '', admin: false, acces: [] };
  var courant = null, courantReste = '';

  // Préférences de la barre latérale sur cet appareil : groupes repliés, sous-menus pliés, barre réduite
  var CLE_NAV = 'flore-qg-nav';
  var pref = (function () { try { return JSON.parse(localStorage.getItem(CLE_NAV)) || {}; } catch (e) { return {}; } })();
  pref.groupes = pref.groupes || {}; pref.plies = pref.plies || {};
  function garderPref() { try { localStorage.setItem(CLE_NAV, JSON.stringify(pref)); } catch (e) { /* stockage indisponible */ } }
  function groupeReplie(g) { return Object.prototype.hasOwnProperty.call(pref.groupes, g.id) ? pref.groupes[g.id] === true : !!g.replie; }

  function toast(t) { var el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = t; document.body.appendChild(el); setTimeout(function () { el.remove(); }, 2400); }
  function lignes(rubrique) { return moi.acces.filter(function (a) { return a.rubrique === rubrique; }); }
  // Écriture sur toute la rubrique (l'admin complet a tout)
  function ecriture(rubrique) { return moi.admin || lignes(rubrique).some(function (a) { return a.niveau === 'ecriture' && !a.cible; }); }
  function nbOutils(o) { return o.outils && window.QG_OUTILS ? window.QG_OUTILS.pour(o.id).length : 0; }
  function visible(o) {
    if (o.admin) return moi.admin;
    if (moi.admin) return true;
    if (o.outils) return nbOutils(o) > 0;
    return !!o.module && lignes(o.rubrique).length > 0;
  }
  function module(o) { return o && o.outils ? window.QG_OUTILS : o && o.module ? window[o.module] : null; }
  function avecSousMenu(o, m) { return m && (m.sousMenu === true || (typeof m.sousMenu === 'function' && m.sousMenu(o.id))); }

  // Pastilles de la barre latérale (nombre à traiter), posées par les onglets : QG.pastille('exposants', 3, 'titre')
  var pastilles = {};
  function htmlPastille(id) { var p = pastilles[id]; return p && p.n > 0 ? '<span class="lat-pastille" title="' + esc(p.titre || '') + '" aria-label="' + esc(p.titre || p.n + ' à traiter') + '">' + p.n + '</span>' : ''; }
  function pastille(id, n, titre) {
    pastilles[id] = { n: Number(n) || 0, titre: titre || '' };
    var a = document.querySelector('#onglets .lat-ligne > a[href="#/' + id + '"]');
    if (a) { var v = a.querySelector('.lat-pastille'); if (v) v.remove(); a.insertAdjacentHTML('beforeend', htmlPastille(id)); }
    document.body.classList.toggle('qg-a-pastille', Object.keys(pastilles).some(function (k) { return pastilles[k].n > 0; }));
  }

  // Compléments du sous-menu, posés par un onglet : QG.complementSous('partenaires', function (reste) { return html; })
  // Le HTML rendu passe en tête du sous-menu de l'onglet ouvert ; un lien des outils qui mène au même endroit est retiré.
  var complements = {};
  function majComplement() {
    if (!courant || !complements[courant.id]) return;
    var z = $('#sous-onglets');
    if (!z) { majMenu(); z = $('#sous-onglets'); if (!z) return; }
    var v = z.querySelector('.qg-sous-plus'); if (v) v.remove();
    var h = ''; try { h = complements[courant.id](courantReste) || ''; } catch (e) { h = ''; }
    if (!h) return;
    z.insertAdjacentHTML('afterbegin', '<div class="qg-sous-plus">' + h + '</div>');
    z.querySelectorAll(':scope > a').forEach(function (a) { if (z.querySelector('.qg-sous-plus a[href="' + a.getAttribute('href') + '"]')) a.remove(); });
  }
  function complementSous(id, f) { complements[id] = f; if (courant && courant.id === id) majComplement(); }

  // Partagé avec les onglets
  window.QG = {
    moi: moi, toast: toast, libelles: LIBELLES, pastille: pastille, complementSous: complementSous,
    rubriques: ['tableau', 'exposants', 'plan', 'partenaires', 'activations', 'artistes', 'artistes_contrats', 'artistes_logistique', 'technique', 'equipes', 'invitations', 'compta', 'association'],
    contexte: function (rubrique) { return { email: moi.email, admin: moi.admin, ecriture: ecriture(rubrique) }; }
  };

  // ================================================================== Menu et onglets
  // Icônes de la barre latérale : trait fin de 1,5 px, 18 px, même famille pour toutes les rubriques
  var IC = {
    tableau: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    compta: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    exposants: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9h16v1.5a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 10.5z"/><path d="M5.5 13v8h13v-8M10 21v-5h4v5"/>',
    plan: '<path d="M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
    partenaires: '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>',
    artistes: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    technique: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    equipes: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.4 3-5.3 6-5.3s5.4 1.9 6 5.3"/><path d="M15.5 5.2a3 3 0 0 1 0 5.6M17.5 14.9c1.8.7 3 2.3 3.5 5.1"/>',
    invitations: '<path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 0 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 1 0-4V6H3z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
    association: '<path d="M3 21h18M4 10h16M12 3l8 5H4z"/><path d="M6 10v8M10 10v8M14 10v8M18 10v8"/>',
    acces: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M18 5l2 2"/>',
    archives: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>'
  };
  function icone(id) { return IC[id] ? '<svg class="lat-ic" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + IC[id] + '</svg>' : ''; }
  var CHEVRON = '<svg class="chevron" viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  function item(o) {
    var ici = courant && courant.id === o.id, actif = ici || (courant && courant.horsMenu === o.id);
    var m = module(o);
    var bientot = o.outils ? nbOutils(o) === 0 : !o.module;
    var sous = ici && (avecSousMenu(o, m) || !!complements[o.id]), plie = sous && pref.plies[o.id] === true;
    return '<div class="lat-item' + (actif ? ' actif' : '') + '"><div class="lat-ligne"><a href="#/' + o.id + '"' + (actif ? ' aria-current="page"' : '') + ' title="' + esc(o.titre) + '">' + icone(o.id) + '<span class="lat-t">' + esc(o.titre) + '</span>' +
      (bientot ? '<span class="qg-bientot">bientôt</span>' : '') + htmlPastille(o.id) + '</a>' +
      (sous ? '<button type="button" class="lat-plier" data-plier="' + o.id + '" aria-controls="sous-onglets" aria-expanded="' + (plie ? 'false' : 'true') + '" title="' + (plie ? 'Déplier' : 'Replier') + '" aria-label="' + (plie ? 'Déplier' : 'Replier') + ' ' + esc(o.titre) + '">' + CHEVRON + '</button>' : '') +
      '</div>' + (sous ? '<div class="qg-sous' + (plie ? ' cache' : '') + '" id="sous-onglets"></div>' : '') + '</div>';
  }
  // Onglet « liste » (Archives) : ses outils sont posés directement dans le groupe
  function itemsListe(o) {
    var O = window.QG_OUTILS;
    if (!O) return '';
    return O.pour(o.id).map(function (t) {
      var actif = courant && courant.id === o.id && courantReste.split('/')[0] === t.id;
      return '<div class="lat-item' + (actif ? ' actif' : '') + '"><div class="lat-ligne"><a href="#/' + o.id + '/' + t.id + '"' + (actif ? ' aria-current="page"' : '') + '><span>' + esc(O.titre(t, o.id)) + '</span></a></div></div>';
    }).join('');
  }
  function majMenu() {
    var vis = ONGLETS.filter(visible).filter(function (o) { return !o.horsMenu; });
    var rendu = function (o) { return o.liste ? itemsListe(o) : item(o); };
    var h = vis.filter(function (o) { return !o.groupe; }).map(rendu).join('');
    GROUPES.forEach(function (g) {
      var dedans = vis.filter(function (o) { return o.groupe === g.id; }).map(rendu).join('');
      if (!dedans) return;
      var r = groupeReplie(g);
      h += '<div class="lat-groupe' + (r ? ' replie' : '') + '" data-g="' + g.id + '">' +
        '<button type="button" class="lat-groupe-titre" data-groupe="' + g.id + '" aria-expanded="' + (r ? 'false' : 'true') + '" aria-controls="lg-' + g.id + '">' +
        '<span>' + esc(g.titre) + '</span>' + CHEVRON + '</button>' +
        '<div class="lat-groupe-liens" id="lg-' + g.id + '">' + dedans + '</div></div>';
    });
    $('#onglets').innerHTML = h;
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

  function parDefaut() {
    var vis = ONGLETS.filter(visible);
    return vis.find(function (o) { return o.id === 'exposants'; }) || vis.find(function (o) { return o.module || nbOutils(o) > 0; }) || vis[0];
  }

  function enConstruction(o) {
    $('#vue').innerHTML = '<div class="titre-vue"><h1>' + esc(o.titre) + '</h1></div>' +
      '<section class="qg-construction"><b>En construction</b>' +
      '<p>Cet onglet arrive bientôt. Pour l\'instant, seul l\'admin le voit.</p></section>';
  }

  function router() {
    if (!moi.email) return;
    var m = location.hash.match(/^#\/?([a-z]+)?(?:\/(.*))?$/);
    var id = m && m[1], reste = (m && m[2]) || '';
    var o = ONGLETS.filter(visible).find(function (x) { return x.id === id; });
    if (!o) { var d = parDefaut(); if (d) location.replace('#/' + d.id); return; }
    if (courant && courant !== o && module(courant) && module(courant).quitter) module(courant).quitter();
    courant = o; courantReste = reste;
    document.body.classList.remove('menu-ouvert');
    $('#menu').setAttribute('aria-expanded', 'false');
    majMenu();
    var mod = module(o);
    if (mod) mod.ouvrir(reste, window.QG.contexte(o.rubrique), o);
    else { window.scrollTo(0, 0); enConstruction(o); }
    majComplement();
  }
  window.addEventListener('hashchange', router);

  // ================================================================== Connexion
  function ecranConnexion(message) {
    moi.email = ''; moi.admin = false; moi.acces = []; courant = null;
    ONGLETS.forEach(function (o) { var m = module(o); if (m && m.reinitialiser) m.reinitialiser(); });
    document.body.classList.remove('connecte', 'menu-ouvert', 'qg-sans-acces');
    $('#onglets').innerHTML = ''; $('#barre').classList.add('cache');
    var etape = 1;
    $('#vue').innerHTML = '<div class="connexion"><img class="qg-logo-connexion" src="assets/logo-flore-noir.png" alt="FLORE" width="92" height="40">' +
      '<h1>Dashboard FLORE</h1><p>Réservé à l\'équipe FLORE. Connexion par code reçu par e-mail.</p>' +
      '<form id="f-connexion" class="actions" style="flex-direction:column;align-items:stretch;gap:10px" novalidate>' +
      '<label class="sr" for="c-email">Adresse e-mail</label><input id="c-email" type="email" autocomplete="email" placeholder="vous@exemple.fr">' +
      '<label class="sr" for="c-code">Code reçu par e-mail</label><input id="c-code" class="code cache" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="Code">' +
      '<label class="case-cocher"><input type="checkbox" id="c-rester" checked> Rester connecté 30 jours sur cet appareil</label>' +
      '<button class="btn lime" type="submit" id="c-bouton" style="justify-content:center;padding:12px">Recevoir mon code</button>' +
      '<div id="c-msg">' + (message ? '<div class="msg erreur">' + esc(message) + '</div>' : '') + '</div></form></div>';
    var form = $('#f-connexion'), em = $('#c-email'), code = $('#c-code'), b = $('#c-bouton'), msg = $('#c-msg');
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault(); msg.innerHTML = ''; b.disabled = true;
      try {
        if (etape === 1) {
          var adresse = em.value.trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adresse)) throw new Error('adresse');
          await api.envoyerCode(adresse);
          etape = 2; code.classList.remove('cache'); em.disabled = true; b.textContent = 'Se connecter'; code.focus();
          msg.innerHTML = '<div class="msg info">Code envoyé. Pensez aux courriers indésirables.</div>';
        } else {
          await api.verifierCode(em.value.trim().toLowerCase(), code.value.replace(/\D/g, ''), $('#c-rester').checked);
          await demarrerSession();
        }
      } catch (e) {
        var t = etape === 1
          ? (/rate|too many|security purposes/i.test(e.message || '') ? 'Patientez une minute avant de redemander un code.' : 'Cette adresse n\'est pas reconnue.')
          : 'Ce code est incorrect ou a expiré.';
        msg.innerHTML = '<div class="msg erreur">' + esc(t) + '</div>';
      }
      b.disabled = false;
    });
    setTimeout(function () { em.focus(); }, 50);
  }

  function sansAcces() {
    document.body.classList.remove('connecte'); document.body.classList.add('qg-sans-acces');
    var prevus = Array.from(new Set(moi.acces.map(function (a) { return LIBELLES[a.rubrique] || a.rubrique; })));
    $('#vue').innerHTML = '<div class="connexion"><img class="qg-logo-connexion" src="assets/logo-flore-noir.png" alt="FLORE" width="92" height="40">' +
      '<h1>Dashboard FLORE</h1>' +
      (prevus.length
        ? '<p>Vos accès (' + esc(prevus.join(', ')) + ') apparaîtront ici dès que ces onglets seront prêts. Une question : écrivez à <a href="mailto:' + CONTACT + '">' + CONTACT + '</a>.</p>'
        : '<p class="qg-sans-acces-texte">Votre compte n\'a pas encore d\'accès. Écrivez à <a href="mailto:' + CONTACT + '">' + CONTACT + '</a>.</p>') +
      '<p class="moi">Connecté avec ' + esc(moi.email) + '</p>' +
      '<button type="button" class="btn sec" data-sortie style="justify-content:center">Se déconnecter</button></div>';
  }

  async function demarrerSession() {
    var s = await api.session();
    if (!s) return ecranConnexion();
    moi.email = ((s.user && s.user.email) || '').toLowerCase();
    $('#vue').innerHTML = '<div class="chargement">Chargement…</div>';
    try {
      var r = await Promise.all([api.estAdminComplet(), api.mesAcces()]);
      moi.admin = r[0] === true;
      moi.acces = Array.isArray(r[1]) ? r[1] : [];
      if (window.QG_OUTILS) await window.QG_OUTILS.charger();
    } catch (e) {
      var pasPrete = /mes_acces|PGRST202|could not find the function/i.test((e && (e.message || e.code)) || '');
      $('#vue').innerHTML = '<div class="vide">' + (pasPrete
        ? 'La base du Dashboard n\'est pas encore prête (migration « qg_acces » à appliquer).'
        : 'Impossible de lire vos accès. Vérifiez votre connexion.') +
        ' <button type="button" class="btn" onclick="location.reload()">Réessayer</button> <button type="button" class="btn sec" data-sortie>Se déconnecter</button></div>';
      return;
    }
    if (!ONGLETS.some(visible)) return sansAcces();
    document.body.classList.remove('qg-sans-acces'); document.body.classList.add('connecte');
    $('#barre').classList.remove('cache');
    // Bloc utilisateur : initiales, identifiant, rôle
    var ident = moi.email.split('@')[0].replace(/[._-]+/g, ' ').trim();
    var init = ident.split(' ').filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase() || '?';
    $('#moi').innerHTML = '<span class="moi-av" aria-hidden="true">' + esc(init) + '</span><span class="moi-t"><b>' + esc(ident) + '</b><small>' + esc(moi.admin ? 'Admin complet' : 'Comité') + '</small></span>';
    $('#moi').title = moi.email;
    router();
    // Onglets qui veillent en arrière-plan (pastille), même fermés
    ONGLETS.forEach(function (o) { var m = module(o); if (o.module && m && m.demarrer && visible(o)) m.demarrer(); });
  }

  // ================================================================== Actions communes
  document.addEventListener('click', async function (ev) {
    var g = ev.target.closest('[data-groupe], [data-plier], #replier-lat');
    if (g) {
      if (g.id === 'replier-lat') { pref.etroite = !(pref.etroite === true); garderPref(); majEtroite(); }
      else if (g.hasAttribute('data-groupe')) basculerGroupe(g.getAttribute('data-groupe'));
      else basculerSous(g.getAttribute('data-plier'), g);
      return;
    }
    var t = ev.target.closest('[data-sortie], #menu');
    if (!t) return;
    if (t.id === 'menu') { var ouvert = document.body.classList.toggle('menu-ouvert'); t.setAttribute('aria-expanded', ouvert ? 'true' : 'false'); return; }
    t.disabled = true;
    try { await api.deconnexion(); } catch (e) { /* session déjà fermée */ }
    t.disabled = false;
    history.replaceState(null, '', location.pathname);
    ecranConnexion();
  });
  document.getElementById('voile-menu').addEventListener('click', function () { document.body.classList.remove('menu-ouvert'); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && document.body.classList.contains('menu-ouvert')) { document.body.classList.remove('menu-ouvert'); ev.stopImmediatePropagation(); } }, true);

  var j = Math.ceil((new Date('2027-04-17T11:00:00+02:00') - Date.now()) / 864e5);
  $('#jm').innerHTML = j > 0 ? '<b>J-' + j + '</b><span>Samedi 17 avril 2027<br>Ainterexpo</span>' : '<b>Festival passé</b>';

  if (!api) {
    $('#vue').innerHTML = '<div class="vide">Le Dashboard ne peut pas joindre la base (configuration manquante).</div>';
  } else {
    // Session expirée ou fermée dans un autre onglet
    api.surChangement(function (evt) { if (evt === 'SIGNED_OUT' && moi.email) ecranConnexion('Votre session est terminée. Reconnectez-vous.'); });
    demarrerSession().catch(function () { ecranConnexion(); });
  }
})();
