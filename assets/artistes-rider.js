// FLORE 2027 · Dashboard · Rider technique global (vue native, onglets Artistes et Technique)
// Remplace l'ancien outil « Artistes Flore 2027 » gardé dans Technique, qui lisait des horaires périmés.
// Planning de production, synthèse plateau et contacts : construits depuis les tables à jour (artistes_liste(),
// fiche_tech des artistes, artistes_logistique, artistes_docs) selon les droits de la personne connectée.
// Informations générales, principes, matériel et devis GL Events, patchs, points ouverts : document de la direction
// technique (outils_docs « technique-rider », rubrique technique). Aucun montant d'artiste ; l'enveloppe scène
// (budget technique) peut figurer dans les informations générales. Le modèle et le PDF : assets/artistes-pdf.js.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var V = { ouverte: false, M: null, desabonner: [], minuterie: null };

  function X() { return window.FLORE_ART_PDF; }
  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(rubrique, niveau) {
    var m = moi();
    if (m.admin) return true;
    return (m.acces || []).some(function (a) { return a.rubrique === rubrique && !a.cible && (a.niveau === 'ecriture' || niveau !== 'ecriture'); });
  }
  function onglet() { return /^#\/technique\//.test(FLORE_ROUTE.hash()) ? 'technique' : 'artistes'; }
  function contenu(v) {
    var x = X().valeur(v);
    return esc(X().texte(x == null ? '' : x)).replace(/\n/g, '<br>');
  }
  function cellule(v, tag) { return '<' + tag + (tag === 'th' ? ' scope="row"' : '') + (X().aValider(v) ? ' class="rd-valider"' : '') + '>' + contenu(v) + '</' + tag + '>'; }
  function tableau(tete, lignes, classe, cle) {
    var n = tete ? tete.length : 2;
    return '<div class="ar-table rd-table' + (classe ? ' ' + classe : '') + '"><table>' +
      (tete ? '<thead><tr>' + tete.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') + '</tr></thead>' : '') +
      '<tbody>' + lignes.map(function (r) {
        if (r.jour) return '<tr class="rd-jour"><th colspan="' + n + '" scope="colgroup">' + esc(r.jour) + '</th></tr>';
        var cl = r.k === 2 ? ' class="rd-fort"' : r.k === 3 ? ' class="rd-gris"' : r.k === 'fort' ? ' class="rd-marque"' : '';
        return '<tr' + cl + '>' + r.map(function (v, i) { return cellule(v, i === 0 && cle ? 'th' : 'td'); }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function carte(titre, corps, actions) {
    return '<section class="ar-carte"><div class="ar-carte-tete"><h2>' + esc(titre) + '</h2>' + (actions || '') + '</div>' + corps + '</section>';
  }

  function rendre() {
    var z = document.getElementById('rd-vue'); if (!z || !V.ouverte || !V.M) return;
    var M = V.M, art = onglet() === 'artistes';
    var lineup = art && window.QG_ARTISTES && window.QG_ARTISTES.visible();
    z.innerHTML = '<div class="titre-vue ar-titre"><h1>Rider technique global</h1><p>' + esc(X().texte('Scène, plateau et matériel' + (M.version ? ' · ' + M.version : ''))) + '</p>' +
        '<div class="ar-titre-act">' + (lineup ? '<a class="btn sec" href="#/artistes/lineup">Line-up</a>' : '') +
        '<button type="button" class="btn lime" data-rd="pdf">Télécharger en PDF</button></div></div>' +
      '<p class="ar-note rd-source">Horaires, synthèse plateau et contacts : lus dans les fiches des artistes, à jour. ' +
        (M.technique ? 'Matériel, patchs et points ouverts : document de la direction technique.' : 'Matériel, patchs et points ouverts : réservés à la rubrique Technique.') +
        ' Surligné : à valider ou à recevoir. Aucun montant d\'artiste ici.</p>' +
      '<div class="ar-grille rd-grille">' +
        carte('Informations générales', tableau(null, M.info.map(function (r) { return r[2] ? [r[0], [r[1], 1]] : [r[0], r[1]]; }), 'rd-cle', true)) +
        carte('Contacts', tableau(['Rôle', 'Nom', 'Téléphone', 'E-mail'], M.contacts)) +
      '</div>' +
      (M.regles.length ? carte('Principes', tableau(null, M.regles.map(function (r) { return [r[0], r[1]]; }), 'rd-cle', true)) : '') +
      carte('Planning de production', tableau(['Horaire', 'Durée', 'Plateau', 'Remarques'], M.planning, 'rd-planning') +
        '<p class="ar-note">Sur fond marine : les concerts. En gris : changements, battements et repères. Horaires provisoires, à confirmer avec chaque artiste.</p>') +
      carte('Synthèse plateau, dans l\'ordre de passage', tableau(X().COL_PLATEAU, M.plateau.map(function (p) { return p.c; }), 'rd-plateau', true) +
        (M.textes.matrice ? '<p class="ar-note">' + esc(X().texte(M.textes.matrice)) + '</p>' : '') +
        (M.artistes.length ? '<div class="rd-fiches"><span>Fiche technique de chaque artiste :</span>' + M.artistes.map(function (a) {
          return '<button type="button" class="btn sec petit" data-rd="fiche" data-id="' + esc(a.id) + '">' + esc(a.nom) + ' (PDF)</button>';
        }).join('') + '</div>' : '')) +
      (M.besoins.length ? carte('Besoins plateau saisis dans la logistique', tableau(null, M.besoins, 'rd-cle', true)) : '') +
      (M.materiel ? carte('Matériel et devis GL Events', tableau(['Poste', 'Besoin maximum', 'Demandé par', 'Devis GL Events', 'Statut'], M.materiel, '', true) +
        (M.textes.materiel ? '<p class="ar-note">' + esc(X().texte(M.textes.materiel)) + '</p>' : '')) : '') +
      (M.patchs && M.patchs.length ? carte('Patchs', '<div class="rd-patchs">' + M.patchs.map(function (x) {
        return '<div><h3>' + esc(X().texte(x[0])) + '</h3>' + tableau(null, x[1].map(function (r) { return r[2] ? [r[0], [r[1], 1]] : [r[0], r[1]]; }), 'rd-cle', true) + '</div>';
      }).join('') + '</div>') : '') +
      (M.actions && M.actions.length ? carte('Points ouverts', tableau(['Point', 'Artiste', 'Action', 'Échéance'], M.actions, '', true)) : '');
  }

  async function lire() {
    V.M = await X().modeleRider();
    rendre();
  }
  function relire() {
    clearTimeout(V.minuterie);
    V.minuterie = setTimeout(function () { if (V.ouverte) lire().catch(function () { /* on garde l'affichage */ }); }, 600);
  }
  function clic(ev) {
    var b = ev.target.closest('[data-rd]'); if (!b || !V.ouverte) return;
    var a = b.getAttribute('data-rd');
    if (a === 'pdf') X().avecBouton(b, function () { return X().rider(V.M); });
    else if (a === 'fiche') X().avecBouton(b, function () { return X().ficheTechnique(b.getAttribute('data-id')); });
  }
  async function ouvrir(conteneur) {
    V.ouverte = true;
    conteneur.innerHTML = '<div class="ar rd" id="rd-vue"><div class="chargement">Chargement…</div></div>';
    document.getElementById('rd-vue').addEventListener('click', clic);
    try { await lire(); } catch (e) {
      var z = document.getElementById('rd-vue');
      if (V.ouverte && z) z.innerHTML = '<div class="vide">Lecture impossible pour l\'instant. Vérifiez votre connexion.</div>';
      return;
    }
    if (!V.ouverte) return;
    var c = api.client;
    ['artistes', 'artistes_logistique', 'artistes_docs'].forEach(function (t) {
      var ch = c.channel('qg-rider-' + t + '-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: t }, relire).subscribe();
      V.desabonner.push(function () { try { c.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    });
  }
  function quitter() {
    V.ouverte = false; clearTimeout(V.minuterie);
    V.desabonner.forEach(function (f) { f(); }); V.desabonner = [];
  }
  window.QG_ARTISTES_RIDER = {
    ouvrir: ouvrir, quitter: quitter,
    visible: function () { return !!api && !!window.FLORE_ART_PDF && (peut('artistes', 'lecture') || peut('technique', 'lecture')); }
  };
})();
