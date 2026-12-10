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
    { id: 'exposants', titre: 'Exposants', rubrique: 'exposants', module: 'QG_EXPOSANTS' },
    { id: 'plan', titre: 'Plan', rubrique: 'plan', outils: true },
    { id: 'partenaires', titre: 'Partenaires', rubrique: 'partenaires', outils: true },
    { id: 'activations', titre: 'Activations', rubrique: 'activations', outils: true },
    { id: 'artistes', titre: 'Artistes', rubrique: 'artistes', outils: true },
    { id: 'technique', titre: 'Technique', rubrique: 'technique', outils: true },
    { id: 'equipes', titre: 'Équipes', rubrique: 'equipes', outils: true },
    { id: 'invitations', titre: 'Invitations', rubrique: 'invitations', outils: true },
    { id: 'compta', titre: 'Compta', rubrique: 'compta', outils: true },
    { id: 'association', titre: 'Association', rubrique: 'association', outils: true },
    { id: 'acces', titre: 'Accès', admin: true, module: 'QG_ACCES' }
  ];
  var LIBELLES = { artistes_contrats: 'Artistes : contrats et montants' };
  ONGLETS.forEach(function (o) { if (o.rubrique) LIBELLES[o.rubrique] = o.titre; });

  var moi = { email: '', admin: false, acces: [] };
  var courant = null;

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

  // Partagé avec les onglets
  window.QG = {
    moi: moi, toast: toast, libelles: LIBELLES,
    rubriques: ['tableau', 'exposants', 'plan', 'partenaires', 'activations', 'artistes', 'artistes_contrats', 'technique', 'equipes', 'invitations', 'compta', 'association'],
    contexte: function (rubrique) { return { email: moi.email, admin: moi.admin, ecriture: ecriture(rubrique) }; }
  };

  // ================================================================== Menu et onglets
  function majMenu() {
    var vis = ONGLETS.filter(visible);
    $('#onglets').innerHTML = vis.map(function (o) {
      var actif = courant && courant.id === o.id;
      var m = module(o);
      var bientot = o.outils ? nbOutils(o) === 0 : !o.module;
      return '<a href="#/' + o.id + '"' + (actif ? ' aria-current="page"' : '') + '><span>' + esc(o.titre) + '</span>' +
        (bientot ? '<span class="qg-bientot">bientôt</span>' : '') + '</a>' +
        (actif && avecSousMenu(o, m) ? '<div class="qg-sous" id="sous-onglets"></div>' : '');
    }).join('');
  }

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
    courant = o;
    document.body.classList.remove('menu-ouvert');
    $('#menu').setAttribute('aria-expanded', 'false');
    majMenu();
    var mod = module(o);
    if (mod) mod.ouvrir(reste, window.QG.contexte(o.rubrique), o);
    else { window.scrollTo(0, 0); enConstruction(o); }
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
    $('#moi').textContent = moi.email + (moi.admin ? ' · admin' : '');
    router();
  }

  // ================================================================== Actions communes
  document.addEventListener('click', async function (ev) {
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
  $('#jm').textContent = j > 0 ? 'J-' + j + ' · samedi 17 avril 2027' : 'Festival passé';

  if (!api) {
    $('#vue').innerHTML = '<div class="vide">Le Dashboard ne peut pas joindre la base (configuration manquante).</div>';
  } else {
    // Session expirée ou fermée dans un autre onglet
    api.surChangement(function (evt) { if (evt === 'SIGNED_OUT' && moi.email) ecranConnexion('Votre session est terminée. Reconnectez-vous.'); });
    demarrerSession().catch(function () { ecranConnexion(); });
  }
})();
