// FLORE QG · Bénévoles (rubrique « equipes ») : la boîte des candidatures qui arrivent du site (page /benevoles/,
// fonction benevole_candidater), en colonnes À traiter, En attente, Acceptés, Refusés, avec Accepter / Refuser en un clic.
// Demande de Morgan du 13/12/2026 (« l'onglet bénévole avec les demandes entrantes via le site »). Aucun e-mail n'est
// envoyé. L'interrupteur des candidatures du site (parametres.benevoles_candidatures_ouvertes) se règle ici par l'admin
// complet ; la base décide des droits (coordonnées lues seulement avec l'écriture). Aucune donnée dans ce fichier.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t) { if (UI && UI.toast) UI.toast(m, { type: t }); }
  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(niv) { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === 'equipes' && (niv !== 'ecriture' || a.niveau === 'ecriture'); }); }
  function ecriture() { return peut('ecriture') && !moi().apercu; }
  function dCourte(d) { try { return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); } catch (e) { return ''; } }
  function nomP(p) { return [p.prenom, p.nom].filter(Boolean).join(' '); }

  var CRENEAUX = { ven_installation: 'Ven. montage', sam_matin: 'Sam. matin', sam_apres_midi: 'Sam. après-midi', sam_soir: 'Sam. soir', dim_demontage: 'Dim. démontage' };
  var MISSIONS = { installation: 'Montage', accueil: 'Accueil', billetterie: 'Billetterie et contrôle', information: 'Point info', bars: 'Bars', jardin: 'Jardin des Saveurs', technique: 'Scène et technique', coulisses: 'Coulisses', logistique: 'Logistique', proprete: 'Propreté et tri', photo: 'Presse et photo', demontage: 'Démontage', indifferent: 'Peu importe' };
  var COLS = [['candidat', 'À traiter', 'bv-c-neuf'], ['en_attente', 'En attente', 'bv-c-att'], ['accepte', 'Acceptés', 'bv-c-ok'], ['refuse', 'Refusés et retirés', 'bv-c-non']];
  // La colonne « Refusés » reçoit aussi les retirés de l'équipe (15/12), avec « Remettre dans l'équipe »
  function dansCol(p, col) { return p.statut === col || (col === 'refuse' && p.statut === 'retire'); }
  var S = { ouverte: false, pers: [], coord: {}, ouvertes: false, postes: [], aff: [], vue: 'site', q: '', onglet: 'candidatures', pass: null };

  // Pass et présence (20/12/2026, demande de Morgan) : l'objet « pass bénévoles » du village (assets/objets/pass.js),
  // monté ici dans un second onglet : pass à retourner (QR = simple référence), présence du jour J, équipes, indisponibilités.
  // Lecture seule, comme dans le village ; chargé seulement quand on ouvre l'onglet.
  var VPASS = '20261220o3', chargePass = null;
  function chargerPass() {
    if (window.FLORE_OBJETS && window.FLORE_OBJETS.pass) return Promise.resolve(window.FLORE_OBJETS.pass);
    if (chargePass) return chargePass;
    return (chargePass = new Promise(function (ok, ko) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/assets/objets/pass.css?v=' + VPASS; document.head.appendChild(l);
      var sc = document.createElement('script'); sc.src = '/assets/objets/pass.js?v=' + VPASS;
      sc.onload = function () { if (window.FLORE_OBJETS && window.FLORE_OBJETS.pass) ok(window.FLORE_OBJETS.pass); else { chargePass = null; ko(new Error('Pass absent')); } };
      sc.onerror = function () { chargePass = null; ko(new Error('Pass introuvable')); };
      document.head.appendChild(sc);
    }));
  }
  function fermerPass() { if (S.pass) { try { S.pass.detruire(); } catch (e) { /* déjà détruit */ } S.pass = null; } var z = $('#bv-pass'); if (z) z.innerHTML = ''; }
  async function montrerPass() {
    var z = $('#bv-pass'); if (!z) return;
    if (S.pass) return;
    z.innerHTML = '<p class="bv-charge">Préparation des pass…</p>';
    try {
      var O = await chargerPass();
      if (!S.ouverte || S.onglet !== 'pass') return;
      z.innerHTML = '';
      S.pass = O.monter(z, { demo: !!moi().demo, api: api, aller: function (u) {
        if (u === '#/benevoles') return changerOnglet('candidatures');
        if (window.FLORE_ROUTE && window.FLORE_ROUTE.aller) window.FLORE_ROUTE.aller(u); else location.hash = u;
      } });
    } catch (e) { z.innerHTML = '<p class="bv-vide">Les pass ne se chargent pas. Rechargez la page.</p>'; }
  }
  function entete() {
    var n = aTraiter().length;
    var o = function (k, lib, nb) { var on = S.onglet === k; return '<button type="button" role="tab" class="bv-onglet' + (on ? ' on' : '') + '" data-bv="onglet" data-v="' + k + '" aria-selected="' + on + '">' + lib + (nb ? ' <span>' + nb + '</span>' : '') + '</button>'; };
    return '<div class="titre-vue"><h1>Bénévoles</h1><p>' + (S.onglet === 'pass' ? 'Le pass de chaque bénévole, sa présence le jour J, les équipes et les indisponibilités. Tirez un pass pour le faire bouger, cliquez pour le retourner.'
      : 'Les candidatures qui arrivent de la page bénévoles du site. Accepter ou refuser n\'envoie aucun e-mail.') + '</p></div>' +
      '<div class="bv-onglets" role="tablist" aria-label="Bénévoles">' + o('candidatures', 'Candidatures', n) + o('pass', 'Pass et présence', 0) + '</div>';
  }
  function changerOnglet(k) {
    S.onglet = k;
    var e = $('#bv-entete'); if (e) e.innerHTML = entete();
    var v = $('#bv-vue'), z = $('#bv-pass');
    if (v) v.hidden = k !== 'candidatures';
    if (z) z.hidden = k !== 'pass';
    if (k === 'pass') montrerPass(); else { fermerPass(); rendre(); }
  }

  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('personnes').select('id,prenom,nom,type,statut,statut_le,creneaux,missions,experience,majeur,source,cree_le').eq('type', 'benevole').order('cree_le', { ascending: false }).limit(5000),
      c.from('parametres').select('benevoles_candidatures_ouvertes').maybeSingle(),
      c.from('postes').select('id,nom,besoin').limit(2000),
      c.from('affectations').select('poste_id').limit(10000)
    ]);
    if (r[0].error) throw r[0].error;
    S.pers = r[0].data || []; S.ouvertes = !!(r[1].data && r[1].data.benevoles_candidatures_ouvertes);
    S.postes = r[2].data || []; S.aff = r[3].data || [];
    S.coord = {};
    if (ecriture()) {
      var k = await c.from('personnes_coordonnees').select('personne_id,email,telephone,ville,message').limit(5000);
      (k.data || []).forEach(function (x) { S.coord[x.personne_id] = x; });
    }
    if (window.QG && window.QG.pastille) window.QG.pastille('benevoles', aTraiter().length, 'candidatures bénévoles à traiter');
  }
  function aTraiter() { return S.pers.filter(function (p) { return p.statut === 'candidat'; }); }
  function manquants() {
    return S.postes.reduce(function (t, p) { var n = S.aff.filter(function (a) { return a.poste_id === p.id; }).length; return t + Math.max(0, (Number(p.besoin) || 0) - n); }, 0);
  }

  function carte(p) {
    var k = S.coord[p.id] || {}, ec = ecriture();
    var puces = function (L, D) { return (L || []).map(function (x) { return '<span>' + esc(D[x] || x) + '</span>'; }).join(''); };
    return '<li class="bv-carte" data-id="' + esc(p.id) + '"><div class="bv-carte-t"><span class="bv-av">' + esc((p.prenom || '?').charAt(0).toUpperCase()) + '</span><div><b>' + esc(nomP(p)) + '</b>' +
      '<small>' + (p.source === 'candidature' ? 'Via le site' : 'Ajouté au QG') + ' · ' + esc(dCourte(p.cree_le)) + (k.ville ? ' · ' + esc(k.ville) : '') + '</small></div>' +
      (p.majeur === false ? '<span class="bv-alerte">Mineur le jour J</span>' : '') + (p.statut === 'retire' ? '<span class="bv-alerte">Retiré</span>' : '') + '</div>' +
      ((p.creneaux || []).length ? '<div class="bv-l"><em>Dispo</em><div class="bv-puces bv-p-dispo">' + puces(p.creneaux, CRENEAUX) + '</div></div>' : '') +
      ((p.missions || []).length ? '<div class="bv-l"><em>Envie</em><div class="bv-puces">' + puces(p.missions, MISSIONS) + '</div></div>' : '') +
      '<div class="bv-l"><em>Expérience</em><span>' + (p.experience === true ? 'Déjà bénévole' : p.experience === false ? 'Première fois' : 'Non précisé') + '</span></div>' +
      (k.message ? '<p class="bv-mot">« ' + esc(k.message) + ' »</p>' : '') +
      (k.email || k.telephone ? '<p class="bv-contact">' + [k.email ? '<a href="mailto:' + esc(k.email) + '">' + esc(k.email) + '</a>' : '', k.telephone ? '<a href="tel:' + esc(k.telephone) + '">' + esc(k.telephone) + '</a>' : ''].filter(Boolean).join('<span class="bv-sep"> · </span>') + '</p>' : '') +
      (ec && p.statut === 'retire' ? '<div class="bv-act"><button type="button" class="bv-b bv-b-oui" data-bv="remettre">Remettre dans l\'équipe</button></div>' : '') +
      (ec && p.statut !== 'accepte' && p.statut !== 'retire' ? '<div class="bv-act">' +
        (p.statut !== 'refuse' ? '<button type="button" class="bv-b bv-b-non" data-bv="statut" data-v="refuse">Refuser</button>' : '') +
        (p.statut === 'candidat' ? '<button type="button" class="bv-b" data-bv="statut" data-v="en_attente">En attente</button>' : '') +
        '<button type="button" class="bv-b bv-b-oui" data-bv="statut" data-v="accepte">Accepter</button></div>' : '') + '</li>';
  }

  function rendre() {
    var z = $('#bv-vue'); if (!z) return;
    var q = S.q.toLowerCase(), adm = moi().admin && !moi().apercu, n = aTraiter().length;
    var P = S.pers.filter(function (p) { var k = S.coord[p.id] || {}; return !q || [p.prenom, p.nom, k.ville, k.email].join(' ').toLowerCase().indexOf(q) >= 0; });
    var cpt = function (st) { return S.pers.filter(function (p) { return p.statut === st; }).length; };
    var en = $('#bv-entete'); if (en) en.innerHTML = entete();
    var h = '';
    h += '<section class="bv-site ' + (S.ouvertes ? 'bv-site-on' : 'bv-site-off') + '"><div class="bv-site-ico" aria-hidden="true">' + (S.ouvertes ? '●' : '○') + '</div><div><b>Candidatures du site : ' + (S.ouvertes ? 'ouvertes' : 'fermées') + '</b>' +
      '<p>' + (S.ouvertes ? 'Le formulaire de flore-festival.fr/benevoles enregistre chaque candidature ici, dans « À traiter ».' : 'Fermées : le formulaire du site répond « Les candidatures ouvriront bientôt » et rien n\'arrive. Ouvrez-les le jour où la page bénévoles est en ligne.') + '</p></div>' +
      (adm ? '<button type="button" class="bv-b ' + (S.ouvertes ? '' : 'bv-b-oui') + '" data-bv="interrupteur">' + (S.ouvertes ? 'Fermer les candidatures' : 'Ouvrir les candidatures') + '</button>' : '') + '</section>';
    h += '<section class="bv-kpis"><div class="bv-k ' + (n ? 'bv-k-neuf' : '') + '"><b>' + n + '</b><span>à traiter</span></div><div class="bv-k"><b>' + cpt('en_attente') + '</b><span>en attente</span></div>' +
      '<div class="bv-k bv-k-ok"><b>' + cpt('accepte') + '</b><span>bénévoles acceptés</span></div><a class="bv-k bv-k-lien" href="#/recrutement"><b>' + manquants() + '</b><span>places à pourvoir sur les postes →</span></a></section>';
    h += '<div class="bv-barre"><input type="search" class="bv-q" placeholder="Chercher un nom, une ville" value="' + esc(S.q) + '" aria-label="Chercher un bénévole">' +
      '<a class="bv-lien" href="#/recrutement">Visuels de recrutement</a><a class="bv-lien" href="#/organigramme">Organigramme et équipes</a></div>';
    h += '<div class="bv-cols">' + COLS.map(function (c) {
      var L = P.filter(function (p) { return dansCol(p, c[0]); });
      return '<section class="bv-col ' + c[2] + '"><h2>' + c[1] + ' <span>' + L.length + '</span></h2>' +
        (L.length ? '<ul>' + L.slice(0, c[0] === 'accepte' || c[0] === 'refuse' ? 30 : 500).map(carte).join('') + '</ul>' + (L.length > 30 && (c[0] === 'accepte' || c[0] === 'refuse') ? '<p class="bv-plus">et ' + (L.length - 30) + ' de plus : voir l\'Organigramme</p>' : '')
          : '<p class="bv-vide">' + (c[0] === 'candidat' ? (S.ouvertes ? 'Aucune nouvelle candidature.' : 'Rien pour l\'instant : les candidatures du site sont fermées.') : 'Personne.') + '</p>') + '</section>';
    }).join('') + '</div>';
    z.innerHTML = h;
  }

  async function recharger() { try { await lire(); if (S.ouverte) rendre(); } catch (e) { toast('Lecture impossible.', 'erreur'); } }

  async function clic(ev) {
    var b = ev.target.closest('[data-bv]'); if (!b || !S.ouverte || !b.closest('#bv-vue, #bv-entete')) return;
    var a = b.dataset.bv;
    if (a === 'onglet') { if (b.dataset.v !== S.onglet) changerOnglet(b.dataset.v); return; }
    if (a === 'interrupteur') {
      var o = !S.ouvertes;
      var ok = await UI.confirmer(b, { texte: o ? 'Ouvrir les candidatures du site ?' : 'Fermer les candidatures du site ?', consequence: o ? 'Le formulaire de la page bénévoles enregistrera chaque candidature ici. Aucun e-mail n\'est envoyé.' : 'Le formulaire répondra « Les candidatures ouvriront bientôt ».', ok: o ? 'Ouvrir' : 'Fermer' });
      if (!ok) return;
      var r = await api.client.from('parametres').update({ benevoles_candidatures_ouvertes: o }).eq('id', true).select('benevoles_candidatures_ouvertes');
      if (r.error || !(r.data || []).length) return toast('Refusé par la base.', 'erreur');
      toast(o ? 'Candidatures ouvertes.' : 'Candidatures fermées.', 'ok'); return recharger();
    }
    if (a === 'remettre') {
      var idr = b.closest('[data-id]').dataset.id, pr = S.pers.filter(function (x) { return x.id === idr; })[0]; if (!pr) return;
      if (!(await UI.confirmer(b, { texte: 'Remettre ' + nomP(pr) + ' dans l\'équipe ?', consequence: 'Son accès revient, mais ses créneaux et son rôle de responsable sont à réattribuer.', ok: 'Remettre' }))) return;
      b.disabled = true;
      var r3 = await api.client.rpc('benevole_decider', { p_personne: idr, p_statut: 'accepte' });
      if (r3.error || !r3.data) { b.disabled = false; return toast((r3.error && r3.error.message) || 'Refusé par la base.', 'erreur'); }
      toast(nomP(pr) + ' est de nouveau dans l\'équipe : placez-le dans l\'Organigramme.', 'ok');
      return recharger();
    }
    if (a === 'statut') {
      var id = b.closest('[data-id]').dataset.id, v = b.dataset.v, p = S.pers.filter(function (x) { return x.id === id; })[0]; if (!p) return;
      if (v === 'refuse' && !(await UI.confirmer(b, { texte: 'Refuser la candidature de ' + nomP(p) + ' ?', consequence: 'Aucun e-mail n\'est envoyé.', danger: true, ok: 'Refuser' }))) return;
      b.disabled = true;
      // Même règle que Demandes d'accès et l'Organigramme : la base retire les créneaux d'une personne refusée et vérifie la majorité
      var r2 = await api.client.rpc('benevole_decider', { p_personne: id, p_statut: v });
      if (r2.error || !r2.data) { b.disabled = false; return toast((r2.error && r2.error.message) || 'Refusé par la base.', 'erreur'); }
      toast(v === 'accepte' ? nomP(p) + ' rejoint l\'équipe : placez-le dans l\'Organigramme.' : v === 'refuse' ? 'Candidature refusée.' : 'Mise en attente.', 'ok');
      recharger();
    }
  }
  function saisie(ev) {
    var t = ev.target; if (!S.ouverte || !t.matches || !t.matches('#bv-vue .bv-q')) return;
    clearTimeout(t._m); t._m = setTimeout(function () { S.q = t.value; rendre(); var n = $('#bv-vue .bv-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200);
  }
  var lie = false;
  async function ouvrir(conteneur) {
    var vue = conteneur && conteneur.nodeType ? conteneur : $('#vue');
    S.ouverte = true;
    if (!lie) { lie = true; document.addEventListener('click', clic); document.addEventListener('input', saisie); }
    fermerPass();
    vue.innerHTML = '<div id="bv-entete" class="bv-entete"></div><div id="bv-vue" class="bv-vue"' + (S.onglet === 'pass' ? ' hidden' : '') + '></div><div id="bv-pass" class="bv-pass"' + (S.onglet === 'pass' ? '' : ' hidden') + '></div>';
    $('#bv-entete').innerHTML = entete();
    if (S.onglet === 'pass') montrerPass();
    if (UI && UI.squelette) UI.squelette($('#bv-vue'), 4);
    try { await lire(); if (S.ouverte) { if (S.onglet === 'pass') { $('#bv-entete').innerHTML = entete(); } else rendre(); } }
    catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc($('#bv-vue'), { texte: 'Impossible de lire les candidatures.', reessayer: function () { ouvrir(vue); } }); }
  }
  window.QG_BENEVOLES = {
    ouvrir: function () { return ouvrir($('#vue')); },
    quitter: function () { S.ouverte = false; fermerPass(); },
    demarrer: function () { lire().catch(function () { /* pastille seulement */ }); },
    visible: function () { return peut(); },
    reinitialiser: function () { S.ouverte = false; fermerPass(); S.pers = []; S.onglet = 'candidatures'; }
  };
})();
