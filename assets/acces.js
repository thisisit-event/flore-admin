// FLORE 2027 · QG · Onglet Accès (admin complet seulement ; CONSIGNES_SOCLE_ADMIN.md, section 4)
// Membres (nom, e-mail, fonction, actif) et, pour chacun, une grille : une ligne par rubrique, Lecture et Écriture.
// Tables membres et acces : lecture et écriture réservées à l'admin complet par la base (RLS).
// Ajouter une personne n'envoie rien : elle se connecte elle-même avec son adresse.
// Admins complets (table admins, rôle admin) : ajout et retrait ici ; la base garde toujours au moins un admin complet
// (trigger admins_garder_un de la migration dossier_sans_envoi) et note chaque changement au journal.
window.QG_ACCES = (function () {
  'use strict';

  var api = window.FLORE_API, MD = window.FLORE_MD;
  var db = api && api.client;
  var $ = function (s) { return document.querySelector(s); };
  var esc = MD.echapper;
  var dateH = function (iso) { return iso ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(iso)) : ''; };

  var actif = false, D = null, ouverte = null, moi = '';
  async function q(p) { var r = await p; if (r.error) throw r.error; return r.data; }
  function toast(t) { window.QG.toast(t); }
  function erreurTexte(e) {
    var m = (e && (e.message || e.details)) || '';
    if (/admins_pkey/i.test(m)) return 'Cette adresse est déjà admin.';
    if (/duplicate key|membres_pkey/i.test(m)) return 'Cette personne est déjà dans la liste.';
    if (/admins_email_check/i.test(m)) return 'Adresse e-mail invalide.';
    if (/membres_email_check/i.test(m)) return 'Adresse e-mail invalide.';
    if (/[àâéèêîôûç]/i.test(m)) return m;
    if (/permission|row-level|42501/i.test(m)) return 'Action réservée à l\'admin.';
    if (/fetch|network/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau.';
    return 'Erreur : ' + m;
  }
  // Espaces publics (exposant, partenaire, club, équipe, presse) où une adresse a encore un accès (15/12) :
  // la désactivation d'un membre ne coupe que le Dashboard, ces accès se coupent à part.
  var ESPACES_LIB = { exposant: 'Exposant', partenaire: 'Partenaire', club: 'Club Influence', equipe: 'Équipe', presse: 'Presse' };
  async function espacesDe(email) { try { return (await api.rpc('acces_espaces_de', { p_email: email })) || []; } catch (e) { return null; } }
  function listeEspaces(L) {
    return L.map(function (e) { return '<li><b>' + esc(ESPACES_LIB[e.espace] || e.espace) + '</b> · ' + esc(e.nom || '') + (e.ouvert ? '' : ' <span class="histo">(espace fermé pour tous pour l\'instant)</span>') + '</li>'; }).join('');
  }
  async function peindreEspaces(email) {
    var z = $('#a-espaces'); if (!z) return;
    var L = await espacesDe(email);
    if (!actif || ouverte !== email || !$('#a-espaces')) return;
    z.innerHTML = L === null ? '<p class="histo">Lecture impossible pour le moment.</p>'
      : !L.length ? '<p class="histo" style="margin:0">Son adresse n\'ouvre aucun espace public.</p>'
      : '<p class="histo" style="margin:0 0 8px">Son adresse ouvre encore :</p><ul style="margin:0 0 10px;padding-left:18px">' + listeEspaces(L) + '</ul>' +
        '<div><button type="button" class="btn rouge" data-a-action="espaces-couper">Couper ces accès</button></div>';
  }
  async function couperEspaces(email) {
    var r = await api.rpc('acces_couper_espaces', { p_email: email });
    var err = (r && r.erreurs) || [];
    return err.length ? 'Pas coupé : ' + err.map(function (e) { return (ESPACES_LIB[e.espace] || e.espace) + ' (' + e.message + ')'; }).join(', ') : '';
  }

  function rubriques() { return window.QG.rubriques; }
  function libelle(r) { return window.QG.libelles[r] || r; }
  var lien = function (email) { return '#/acces' + (email ? '/' + encodeURIComponent(email) : ''); };

  async function charger() {
    var r = await Promise.all([
      q(db.from('membres').select('*').order('nom', { nullsFirst: false }).order('email')),
      q(db.from('acces').select('*').order('rubrique')),
      q(db.from('admins').select('email,nom,role').eq('role', 'admin').order('email')),
      // 22/12/2026 : dernière connexion (fonction membres_connexions, admin complet) ; sans elle, la colonne reste vide
      api.rpc('membres_connexions', {}).catch(function () { return null; })
    ]);
    var cx = null;
    if (Array.isArray(r[3])) { cx = {}; r[3].forEach(function (x) { cx[String(x.email || '').toLowerCase()] = x.derniere_connexion; }); }
    D = { membres: r[0], acces: r[1], admins: r[2], connexions: cx };
  }
  // « Aujourd'hui à 17 h 30 », « Hier à 9 h 05 », « 3 janv. à 14 h », « Jamais »
  function derniere(email) {
    if (!D.connexions) return '<span class="histo">…</span>';
    var v = D.connexions[String(email || '').toLowerCase()];
    if (!v) return '<span class="histo">Jamais</span>';
    var d = new Date(v), j = new Date(); j.setHours(0, 0, 0, 0);
    var h = d.getHours() + ' h ' + String(d.getMinutes()).padStart(2, '0');
    var jour = d >= j ? 'Aujourd\'hui' : d >= new Date(j.getTime() - 864e5) ? 'Hier'
      : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: d.getFullYear() === j.getFullYear() ? undefined : 'numeric' });
    return '<span title="' + esc(d.toLocaleString('fr-FR')) + '">' + esc(jour + ' à ' + h) + '</span>';
  }
  function accesDe(email) { return D.acces.filter(function (a) { return a.email === email; }); }

  // « Exposants (lecture), Activations : schar (écriture) »
  function resume(email) {
    var L = accesDe(email);
    if (!L.length) return '';
    var parRub = {};
    L.forEach(function (a) { (parRub[a.rubrique] = parRub[a.rubrique] || []).push(a); });
    return rubriques().filter(function (r) { return parRub[r]; }).map(function (r) {
      var G = parRub[r], ecr = G.some(function (a) { return a.niveau === 'ecriture'; });
      var cibles = G.filter(function (a) { return a.cible; }).map(function (a) { return a.cible; });
      return libelle(r) + (cibles.length && !G.some(function (a) { return !a.cible; }) ? ' : ' + cibles.join(', ') : '') + ' (' + (ecr ? 'écriture' : 'lecture') + ')';
    }).join(', ');
  }

  // ================================================================== Liste
  function vueListe() {
    var rappel = '<div class="qg-rappel" role="note">Ajouter une personne n\'envoie rien. Elle se connecte elle-même avec son e-mail.</div>';
    var actifs = D.membres.filter(function (m) { return m.actif; }).length;
    var anciens = D.membres.filter(function (m) { return !m.actif; });
    $('#vue').innerHTML = '<div class="titre-vue"><h1>Accès</h1><p>' + actifs + ' membre' + (actifs > 1 ? 's' : '') + ' actif' + (actifs > 1 ? 's' : '') + '</p></div>' + rappel +
      '<section class="bloc" style="margin:12px 0"><h3>Ajouter une personne</h3>' +
        '<form id="a-ajout" class="form qg-ajout" novalidate>' +
          '<div class="champ"><label for="a-email">E-mail</label><input id="a-email" type="email" autocomplete="off" required></div>' +
          '<div class="champ"><label for="a-nom">Nom</label><input id="a-nom" maxlength="120" required></div>' +
          '<div class="champ"><label for="a-fonction">Fonction</label><input id="a-fonction" maxlength="200" placeholder="ex. Directeur technique"></div>' +
          '<div class="champ qg-ajout-bouton"><button type="submit" class="btn lime">Ajouter</button></div>' +
        '</form></section>' +
      '<div class="section"><h2>Membres</h2><span class="n">' + actifs + '</span></div>' +
      (actifs ? tableMembres(D.membres.filter(function (m) { return m.actif; }))
        : '<div class="vide">Personne pour le moment. Ajoutez la première personne ci-dessus.</div>') +
      (anciens.length ? '<details class="qg-anciens"><summary>Anciens membres <span class="n">' + anciens.length + '</span><small>accès coupés, historique conservé</small></summary>' + tableMembres(anciens) + '</details>' : '') +
      blocAdmins();
  }
  // Une personne qui quitte l'équipe est désactivée, jamais effacée : ses accès sont coupés, son nom reste dans l'historique
  function tableMembres(L) {
    return '<div class="tb"><table><thead><tr><th>Nom</th><th>E-mail</th><th>Fonction</th><th>Actif</th><th>Accès</th><th>Dernière connexion</th></tr></thead><tbody>' +
          L.map(function (m) {
            var r = resume(m.email);
            return '<tr class="cl' + (m.actif ? '' : ' qg-inactif') + '" data-membre="' + esc(m.email) + '"><td><b>' + esc(m.nom || '') + '</b></td><td>' + esc(m.email) + '</td><td>' + esc(m.fonction || '') + '</td>' +
              '<td>' + (m.actif ? '<span class="tag vert">Actif</span>' : '<span class="tag">Désactivé</span>') + '</td>' +
              '<td class="qg-resume">' + (m.actif ? (r ? esc(r) : '<span class="histo">Aucun accès</span>') : '<span class="histo">Aucun accès (désactivé)</span>') + '</td>' +
              '<td class="qg-cx">' + derniere(m.email) + '</td></tr>';
          }).join('') + '</tbody></table></div>';
  }

  // Admins complets : voient et modifient tout, y compris cet onglet et les réglages
  function blocAdmins() {
    var seul = D.admins.length <= 1;
    return '<div class="section" style="margin-top:22px"><h2>Admins complets</h2><span class="n">' + D.admins.length + '</span></div>' +
      '<p class="histo" style="margin:0 0 10px">Un admin complet voit et modifie tout, y compris cet onglet et les réglages. Il reste toujours au moins un admin complet : la base refuse de retirer le dernier.</p>' +
      '<div class="tb"><table><thead><tr><th>Nom</th><th>E-mail</th><th>Dernière connexion</th><th></th></tr></thead><tbody>' +
        D.admins.map(function (a) {
          var c = a.email === moi;
          return '<tr><td><b>' + esc(a.nom || '') + '</b>' + (c ? ' <span class="tag">vous</span>' : '') + '</td><td>' + esc(a.email) + '</td><td class="qg-cx">' + derniere(a.email) + '</td>' +
            '<td style="text-align:right"><span data-zone-admin="' + esc(a.email) + '">' + (seul ? '<span class="histo">dernier admin</span>'
              : '<button type="button" class="btn sec petit" data-a-action="admin-retirer" data-admin="' + esc(a.email) + '">Retirer</button>') + '</span></td></tr>';
        }).join('') + '</tbody></table></div>' +
      '<section class="bloc" style="margin-top:12px"><h3>Ajouter un admin complet</h3>' +
        '<form id="a-admin" class="form qg-ajout" novalidate>' +
          '<div class="champ"><label for="a-ad-email">E-mail</label><input id="a-ad-email" type="email" autocomplete="off" required></div>' +
          '<div class="champ"><label for="a-ad-nom">Nom</label><input id="a-ad-nom" maxlength="120" required></div>' +
          '<div class="champ qg-ajout-bouton"><button type="submit" class="btn sec">Ajouter comme admin</button></div>' +
        '</form><p class="histo" style="margin:8px 0 0">Rien n\'est envoyé : la personne se connecte elle-même avec son adresse.</p></section>';
  }

  // ================================================================== Une personne
  function vuePersonne(email) {
    var m = D.membres.find(function (x) { return x.email === email; });
    if (!m) { $('#vue').innerHTML = '<div class="vide">Cette personne n\'est pas dans la liste. <a href="' + lien() + '">Retour aux accès</a></div>'; return; }
    var L = accesDe(email);
    var ligne = function (r) {
      var G = L.filter(function (a) { return a.rubrique === r; });
      var lect = G.length > 0, ecr = G.some(function (a) { return a.niveau === 'ecriture'; });
      var cibles = G.some(function (a) { return !a.cible; }) ? '' : G.map(function (a) { return a.cible; }).filter(Boolean).join(', ');
      return '<tr data-rubrique="' + r + '"><th scope="row">' + esc(libelle(r)) + '</th>' +
        '<td class="qg-case"><input type="checkbox" data-niveau="lecture" aria-label="' + esc(libelle(r)) + ' : lecture"' + (lect ? ' checked' : '') + '></td>' +
        '<td class="qg-case"><input type="checkbox" data-niveau="ecriture" aria-label="' + esc(libelle(r)) + ' : écriture"' + (ecr ? ' checked' : '') + '></td>' +
        '<td>' + (r === 'activations'
          ? '<input class="qg-cibles" id="a-cibles" value="' + esc(cibles) + '" placeholder="Vide : toutes les activations ; sinon une ou plusieurs, ex. schar" aria-label="Activations concernées">'
          : '') + '</td></tr>';
    };
    var histo = (D.journal || []).map(function (j) { return '<div><b>' + esc(dateH(j.le)) + '</b> · ' + esc(j.qui) + ' · ' + esc(j.action) + ' · ' + esc(j.section === 'acces' ? libelle(j.details.rubrique) + (j.details.cible ? ' : ' + j.details.cible : '') + (j.details.niveau ? ' (' + j.details.niveau + ')' : '') : Object.keys(j.details).filter(function (k) { return k !== 'email' && k !== 'cree_le' && k !== 'maj_le'; }).map(function (k) { return k + ' : ' + j.details[k]; }).join(', ')) + '</div>'; }).join('');
    $('#vue').innerHTML = '<div class="structure">' +
      '<div class="st-tete qg-tete-membre"><a class="lien st-retour" href="' + lien() + '">← Accès</a>' +
        '<h1>' + esc(m.nom || m.email) + '</h1>' +
        '<div class="etat">' + esc(m.email) + (m.fonction ? ' · ' + esc(m.fonction) : '') + ' · ' + (m.actif ? '<span class="tag vert">Actif</span>' : '<span class="tag">Désactivé</span>') + '</div>' +
        '<div style="height:16px"></div></div>' +
      '<div class="qg-rappel" role="note">Ajouter une personne n\'envoie rien. Elle se connecte elle-même avec son e-mail.</div>' +
      (m.actif ? '' : '<div class="msg info"><b>Désactivé :</b> aucun accès tant que la personne n\'est pas réactivée. La grille ci-dessous est conservée.</div>') +
      '<section class="bloc"><h3>Accès par rubrique <small>l\'écriture comprend la lecture</small></h3>' +
        '<div class="tb"><table class="qg-grille"><thead><tr><th>Rubrique</th><th class="qg-case">Lecture</th><th class="qg-case">Écriture</th><th>Cibles</th></tr></thead><tbody>' +
          rubriques().map(ligne).join('') + '</tbody></table></div>' +
        '<div class="actions" style="margin-top:12px"><button type="button" class="btn lime" data-a-action="grille">Enregistrer les accès</button><span class="histo" id="a-msg"></span></div>' +
      '</section>' +
      '<section class="bloc"><h3>Nom et fonction</h3><div class="form">' +
        '<div class="champ"><label for="a-m-nom">Nom</label><input id="a-m-nom" maxlength="120" value="' + esc(m.nom || '') + '"></div>' +
        '<div class="champ"><label for="a-m-fonction">Fonction</label><input id="a-m-fonction" maxlength="200" value="' + esc(m.fonction || '') + '"></div></div>' +
        '<div class="actions" style="margin-top:10px"><button type="button" class="btn sec" data-a-action="identite">Enregistrer</button></div></section>' +
      '<section class="bloc"><h3>' + (m.actif ? 'Désactiver' : 'Réactiver') + '</h3>' +
        '<p class="histo" style="margin:0 0 10px">' + (m.actif ? 'Coupe tous ses accès tout de suite, sans effacer l\'historique ni la grille.' : 'Rend les accès de la grille ci-dessus.') + '</p>' +
        '<div id="a-zone-actif"><button type="button" class="btn ' + (m.actif ? 'rouge' : 'lime') + '" data-a-action="' + (m.actif ? 'desactiver' : 'reactiver') + '">' + (m.actif ? 'Désactiver' : 'Réactiver') + '</button></div></section>' +
      '<section class="bloc"><h3>Espaces publics</h3><p class="histo" style="margin:0 0 10px">Exposant, partenaire, club, équipe, presse : ces accès ne dépendent pas du Dashboard.</p><div id="a-espaces"><p class="histo">Lecture…</p></div></section>' +
      '<details class="bloc"><summary class="lien">Historique</summary><div class="histo" style="margin-top:10px">' + (histo || 'Rien pour le moment.') + '</div></details>' +
      '</div>';
  }

  // La grille, telle que la base l'attend : [{ rubrique, cible, niveau }]
  function lireGrille() {
    var liste = [];
    document.querySelectorAll('.qg-grille tr[data-rubrique]').forEach(function (tr) {
      var r = tr.dataset.rubrique;
      var lect = tr.querySelector('[data-niveau="lecture"]').checked, ecr = tr.querySelector('[data-niveau="ecriture"]').checked;
      if (!lect && !ecr) return;
      var niveau = ecr ? 'ecriture' : 'lecture';
      var cibles = r === 'activations' ? ($('#a-cibles').value || '').split(/[,;\s]+/).map(function (c) { return c.trim().toLowerCase(); }).filter(Boolean) : [];
      if (cibles.length) cibles.forEach(function (c) { liste.push({ rubrique: r, cible: c, niveau: niveau }); });
      else liste.push({ rubrique: r, cible: null, niveau: niveau });
    });
    return liste;
  }

  async function rendre() {
    if (!actif) return;
    if (ouverte) {
      try { D.journal = await q(db.from('journal').select('le,qui,action,section,details').in('section', ['membres', 'acces']).eq('details->>email', ouverte).order('le', { ascending: false }).limit(60)); }
      catch (e) { D.journal = []; }
      if (!actif) return;
      vuePersonne(ouverte);
      peindreEspaces(ouverte);
    } else vueListe();
  }
  async function recharger(msg) { await charger(); if (msg) toast(msg); await rendre(); }

  // ================================================================== Actions
  document.addEventListener('submit', async function (ev) {
    if (!actif || ev.target.id !== 'a-admin') return;
    ev.preventDefault();
    var email = $('#a-ad-email').value.trim().toLowerCase(), nom = $('#a-ad-nom').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('Adresse e-mail invalide.'); return; }
    if (!nom) { toast('Indiquez le nom.'); return; }
    if (D.admins.some(function (a) { return a.email === email; })) { toast('Cette adresse est déjà admin.'); return; }
    var b = ev.target.querySelector('button'); b.disabled = true;
    // Une ancienne ligne « comite » pour la même adresse passe en admin
    try { await q(db.from('admins').upsert({ email: email, nom: nom, role: 'admin' }, { onConflict: 'email' }).select('email')); await recharger('Admin complet ajouté'); }
    catch (e) { toast(erreurTexte(e)); b.disabled = false; }
  });

  document.addEventListener('submit', async function (ev) {
    if (!actif || ev.target.id !== 'a-ajout') return;
    ev.preventDefault();
    var email = $('#a-email').value.trim().toLowerCase(), nom = $('#a-nom').value.trim(), fonction = $('#a-fonction').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('Adresse e-mail invalide.'); return; }
    if (!nom) { toast('Indiquez le nom.'); return; }
    var b = ev.target.querySelector('button'); b.disabled = true;
    try {
      await q(db.from('membres').insert({ email: email, nom: nom, fonction: fonction || null }));
      await charger();
      toast('Personne ajoutée. Cochez maintenant ses accès.');
      location.hash = lien(email);
    } catch (e) { toast(erreurTexte(e)); b.disabled = false; }
  });

  document.addEventListener('change', function (ev) {
    if (!actif) return;
    var c = ev.target;
    if (!c.dataset || !c.dataset.niveau) return;
    var tr = c.closest('tr');
    // L'écriture comprend la lecture
    if (c.dataset.niveau === 'ecriture' && c.checked) tr.querySelector('[data-niveau="lecture"]').checked = true;
    if (c.dataset.niveau === 'lecture' && !c.checked) tr.querySelector('[data-niveau="ecriture"]').checked = false;
  });

  document.addEventListener('click', async function (ev) {
    if (!actif) return;
    var t = ev.target.closest('[data-membre], [data-a-action]');
    if (!t) return;
    if (t.dataset.membre) { location.hash = lien(t.dataset.membre); return; }
    var a = t.dataset.aAction, email = ouverte;
    if (a === 'admin-retirer') {
      var ad = t.dataset.admin, z = t.closest('[data-zone-admin]');
      z.innerHTML = '<span class="confirmer"><span>' + esc(ad === moi ? 'Retirer votre propre accès admin ?' : 'Retirer ' + ad + ' des admins ?') + '</span>' +
        '<button type="button" class="btn rouge petit" data-a-action="admin-retirer-ok" data-admin="' + esc(ad) + '">Confirmer</button><button type="button" class="lien" data-a-action="annuler">Annuler</button></span>';
      return;
    }
    if (a === 'admin-retirer-ok') {
      t.disabled = true;
      try {
        var r = await q(db.from('admins').delete().eq('email', t.dataset.admin).eq('role', 'admin').select('email'));
        if (!r.length) throw new Error('Retrait refusé par la base.');
        if (t.dataset.admin === moi) { toast('Accès admin retiré'); location.reload(); return; }
        await recharger('Admin retiré');
      } catch (e) { toast(erreurTexte(e)); await rendre(); }
      return;
    }
    if (a === 'grille') {
      t.disabled = true;
      try {
        var n = await api.rpc('acces_definir', { p_email: email, p_acces: lireGrille() });
        await recharger(n ? 'Accès enregistrés' : 'Aucun changement');
      } catch (e) { toast(erreurTexte(e)); t.disabled = false; }
      return;
    }
    if (a === 'identite') {
      try { await q(db.from('membres').update({ nom: $('#a-m-nom').value.trim() || null, fonction: $('#a-m-fonction').value.trim() || null }).eq('email', email).select('email')); await recharger('Enregistré'); }
      catch (e) { toast(erreurTexte(e)); }
      return;
    }
    if (a === 'desactiver' || a === 'reactiver') {
      var actifVoulu = a === 'reactiver';
      if (!actifVoulu) {
        // Confirmation dans la page
        var zone = $('#a-zone-actif');
        t.disabled = true;
        var L = await espacesDe(email);
        if (!actif || ouverte !== email) return;
        // Les espaces publics ne suivent pas le Dashboard : les nommer, et proposer de les couper du même geste
        zone.innerHTML = '<div class="confirmer"><span>Couper tous les accès de ' + esc(email) + ' au Dashboard ?</span>' +
          (L && L.length ? '<span style="flex-basis:100%;font-weight:400">Son adresse ouvre encore ces espaces publics, que la désactivation seule ne coupe pas :</span><ul style="flex-basis:100%;margin:0;padding-left:18px;font-weight:400">' + listeEspaces(L) + '</ul>'
            + '<button type="button" class="btn rouge petit" data-a-action="desactiver-tout">Désactiver et couper les espaces</button><button type="button" class="btn sec petit" data-a-action="desactiver-ok">Dashboard seulement</button>'
            : (L === null ? '<span style="flex-basis:100%;font-weight:400">Ses accès aux espaces publics n\'ont pas pu être lus : vérifiez-les ensuite dans « Espaces publics ».</span>' : '') + '<button type="button" class="btn rouge petit" data-a-action="desactiver-ok">Confirmer</button>') +
          '<button type="button" class="lien" data-a-action="annuler">Annuler</button></div>';
        return;
      }
      try { await q(db.from('membres').update({ actif: true }).eq('email', email).select('email')); await recharger('Accès rendus'); }
      catch (e) { toast(erreurTexte(e)); }
      return;
    }
    if (a === 'desactiver-ok') {
      t.disabled = true;
      try { await q(db.from('membres').update({ actif: false }).eq('email', email).select('email')); await recharger('Personne désactivée'); }
      catch (e) { toast(erreurTexte(e)); t.disabled = false; }
      return;
    }
    if (a === 'desactiver-tout') {
      t.disabled = true;
      try {
        await q(db.from('membres').update({ actif: false }).eq('email', email).select('email'));
        var pas = await couperEspaces(email);
        await recharger(pas ? 'Personne désactivée. ' + pas : 'Personne désactivée, espaces publics coupés');
      } catch (e) { toast(erreurTexte(e)); await rendre(); }
      return;
    }
    if (a === 'espaces-couper') {
      var ok = await window.FLORE_UI.confirmer(t, { texte: 'Couper ses accès aux espaces publics ?', consequence: 'Ces espaces se ferment pour ' + email + ' tout de suite, sans aucun e-mail ; chacun se rend ensuite depuis son onglet.', danger: true, ok: 'Couper' });
      if (!ok) return;
      t.disabled = true;
      try { var pas2 = await couperEspaces(email); toast(pas2 || 'Espaces publics coupés'); } catch (e) { toast(erreurTexte(e)); }
      peindreEspaces(email);
      return;
    }
    if (a === 'annuler') { rendre(); }
  });

  // ================================================================== Ouverture par le QG
  return {
    ouvrir: async function (reste, ctx) {
      var dejaLa = actif;
      actif = true; moi = String(ctx.email || '').toLowerCase();
      if (!ctx.admin) { $('#vue').innerHTML = '<div class="vide">Onglet réservé à l\'admin.</div>'; return; }
      ouverte = reste ? decodeURIComponent(reste).toLowerCase() : null;
      window.scrollTo(0, 0);
      // Données relues à chaque arrivée sur l'onglet (un autre admin a pu changer quelque chose)
      if (!D || !dejaLa) {
        $('#vue').innerHTML = '<div class="chargement">Chargement des accès…</div>';
        try { await charger(); }
        catch (e) { $('#vue').innerHTML = '<div class="vide">' + esc(erreurTexte(e)) + ' <button type="button" class="btn" onclick="location.reload()">Réessayer</button></div>'; return; }
      }
      rendre();
    },
    quitter: function () { actif = false; },
    reinitialiser: function () { actif = false; D = null; ouverte = null; }
  };
})();
