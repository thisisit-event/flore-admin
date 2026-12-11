// FLORE 2027 · QG · Page interne « Composants » (#/composants, admin complet seulement, hors menu)
// Un exemple vivant de chaque composant commun (assets/ui.css, assets/ui.js) avec son code d'appel,
// pour vérifier le rendu d'un coup d'œil avant une livraison. Données fictives uniquement.
(function () {
  'use strict';
  var UI = window.FLORE_UI;
  var esc = function (t) { return UI ? UI.esc(t) : String(t); };
  var $ = function (s) { return document.querySelector(s); };

  // Chaque section : titre, explication, rendu (HTML), code d'appel, et branchement éventuel des boutons
  var SECTIONS = [
    { id: 'boutons', titre: 'Boutons', texte: 'Un seul bouton principal (lime) par écran. Secondaire par défaut, marine pour une action forte non principale, danger pour l\'irréversible, lien pour une action discrète. 32 px sur ordinateur, 44 px au téléphone.',
      rendu: '<div class="ui-actions"><button type="button" class="ui-btn ui-btn-principal">Enregistrer</button><button type="button" class="ui-btn">Annuler</button><button type="button" class="ui-btn ui-btn-marine">Exporter</button><button type="button" class="ui-btn ui-btn-danger">Supprimer</button><button type="button" class="ui-btn ui-btn-lien">Voir le détail</button><button type="button" class="ui-btn ui-btn-petit">Petit</button><button type="button" class="ui-btn ui-btn-icone" aria-label="Rechercher">' + (UI ? UI.icones.loupe : '') + '</button><button type="button" class="ui-btn" disabled>Désactivé</button></div>',
      code: '<button class="ui-btn ui-btn-principal">Enregistrer</button>\n<button class="ui-btn">Annuler</button>\n<button class="ui-btn ui-btn-marine">Exporter</button>\n<button class="ui-btn ui-btn-danger">Supprimer</button>\n<button class="ui-btn ui-btn-lien">Voir le détail</button>\n<button class="ui-btn ui-btn-petit">Petit</button>\n<button class="ui-btn ui-btn-icone" aria-label="Rechercher">…svg…</button>' },
    { id: 'badges', titre: 'Badges d\'état', texte: 'Toujours un libellé en texte : la couleur ne fait que le doubler. Six états communs, plus info et neutre. La pastille lime compte ce qui est à traiter.',
      rendu: '<div class="ui-actions"><span class="ui-badge ui-badge-a-faire">À faire</span><span class="ui-badge ui-badge-en-cours">En cours</span><span class="ui-badge ui-badge-en-attente">En attente</span><span class="ui-badge ui-badge-valide">Validé</span><span class="ui-badge ui-badge-refuse">Refusé</span><span class="ui-badge ui-badge-en-retard">En retard</span><span class="ui-badge ui-badge-info">Info</span><span class="ui-badge ui-badge-neutre">Neutre</span><span class="ui-pastille" aria-label="3 à traiter">3</span></div>',
      code: '<span class="ui-badge ui-badge-a-faire">À faire</span>\n<span class="ui-badge ui-badge-en-cours">En cours</span>\n<span class="ui-badge ui-badge-en-attente">En attente</span>\n<span class="ui-badge ui-badge-valide">Validé</span>\n<span class="ui-badge ui-badge-refuse">Refusé</span>\n<span class="ui-badge ui-badge-en-retard">En retard</span>\n<span class="ui-pastille">3</span>' },
    { id: 'champs', titre: 'Champs', texte: 'Libellé au-dessus, contour à 3:1, aide en dessous. 16 px au téléphone (pas de zoom sur iPhone).',
      rendu: '<div class="ui-cz-grille"><div class="ui-champ"><label for="cz-nom">Nom de la structure</label><input id="cz-nom" value="Structure d\'essai"><span class="ui-aide">Tel qu\'il apparaîtra sur le plan.</span></div>' +
        '<div class="ui-champ"><label for="cz-etat">État</label><select id="cz-etat"><option>À faire</option><option>En cours</option></select></div>' +
        '<div class="ui-champ ui-erreur"><label for="cz-mail">E-mail</label><input id="cz-mail" value="adresse@incomplete"><span class="ui-aide">Adresse incomplète.</span></div></div>',
      code: '<div class="ui-champ">\n  <label for="nom">Nom de la structure</label>\n  <input id="nom">\n  <span class="ui-aide">Tel qu\'il apparaîtra sur le plan.</span>\n</div>\n<div class="ui-champ ui-erreur">…</div>' },
    { id: 'table', titre: 'Tableau dense', texte: 'En-tête collant, chiffres à droite en tabular-nums, intertitres de groupe, lignes cliquables au clavier (Tab puis Entrée). Sous 640 px, chaque ligne devient une carte (data-cartes, data-label sur chaque cellule).',
      rendu: '<div class="ui-table-cadre"><table class="ui-table" data-cartes><thead><tr><th>Structure</th><th>État</th><th class="ui-num">Stands</th><th class="ui-num">Montant HT</th></tr></thead><tbody>' +
        '<tr class="ui-groupe"><td colspan="4">Jardin des Saveurs</td></tr>' +
        '<tr data-ui-lien="#/composants/table"><td class="ui-nom" data-label="Structure">Exemple A</td><td data-label="État"><span class="ui-badge ui-badge-valide">Validé</span></td><td class="ui-num" data-label="Stands">2</td><td class="ui-num" data-label="Montant HT">198 €</td></tr>' +
        '<tr data-ui-lien="#/composants/table"><td class="ui-nom" data-label="Structure">Exemple B</td><td data-label="État"><span class="ui-badge ui-badge-en-attente">En attente</span></td><td class="ui-num" data-label="Stands">1</td><td class="ui-num" data-label="Montant HT">99 €</td></tr>' +
        '<tr class="ui-groupe"><td colspan="4">Boutique</td></tr>' +
        '<tr data-ui-lien="#/composants/table"><td class="ui-nom" data-label="Structure">Exemple C</td><td data-label="État"><span class="ui-badge ui-badge-en-retard">En retard</span></td><td class="ui-num" data-label="Stands">1</td><td class="ui-num" data-label="Montant HT">99 €</td></tr>' +
        '</tbody></table></div>',
      code: '<div class="ui-table-cadre"><table class="ui-table" data-cartes>\n  <thead><tr><th>Structure</th><th class="ui-num">Montant HT</th></tr></thead>\n  <tbody>\n    <tr class="ui-groupe"><td colspan="2">Jardin des Saveurs</td></tr>\n    <tr data-ui-lien="#/exposants/structure/12">\n      <td class="ui-nom" data-label="Structure">Exemple A</td>\n      <td class="ui-num" data-label="Montant HT">198 €</td></tr>\n  </tbody></table></div>\nFLORE_UI.lignes(conteneur);   // rend les lignes data-ui-lien atteignables au clavier',
      brancher: function (z) { UI.lignes(z); } },
    { id: 'cles', titre: 'Chiffres clés', texte: 'Libellé en 12 px sans capitales, chiffre en 20 px marine. Une cellule peut mener à sa liste ; une alerte prend un liseré lime.',
      rendu: '<div class="ui-cles"><a class="ui-cle" href="#/composants/cles"><span class="ui-cle-lib">Stands attribués</span><span class="ui-cle-val">18 / 40</span><span class="ui-cle-sous">45 %</span></a><div class="ui-cle"><span class="ui-cle-lib">Places à confirmer</span><span class="ui-cle-val">6</span></div><div class="ui-cle ui-alerte"><span class="ui-cle-lib">Messages à traiter</span><span class="ui-cle-val">2</span><span class="ui-cle-sous">Le plus ancien : 3 jours</span></div></div>',
      code: '<div class="ui-cles">\n  <a class="ui-cle" href="#/…"><span class="ui-cle-lib">Stands attribués</span><span class="ui-cle-val">18 / 40</span></a>\n  <div class="ui-cle ui-alerte">…</div>\n</div>' },
    { id: 'onglets', titre: 'Onglets internes et fil d\'Ariane', texte: 'Une seule barre de sous-vues pour toutes les fiches. Le fil d\'Ariane situe une fiche dans sa liste.',
      rendu: '<nav class="ui-ariane" aria-label="Fil d\'Ariane"><ol><li><a href="#/composants">Exposants</a></li><li><a href="#/composants">Jardin des Saveurs</a></li><li aria-current="page">Exemple A</li></ol></nav>' +
        '<nav class="ui-onglets ui-cz-espace" aria-label="Sous-vues"><a href="#/composants/onglets" aria-current="page">Résumé</a><a href="#/composants/onglets">Dossier</a><a href="#/composants/onglets">Messages <span class="ui-pastille">2</span></a><a href="#/composants/onglets">Historique</a></nav>',
      code: '<nav class="ui-ariane" aria-label="Fil d\'Ariane"><ol>\n  <li><a href="#/exposants">Exposants</a></li>\n  <li aria-current="page">Exemple A</li></ol></nav>\n<nav class="ui-onglets" aria-label="Sous-vues">\n  <a href="#/…/resume" aria-current="page">Résumé</a>\n  <a href="#/…/dossier">Dossier</a>\n</nav>' },
    { id: 'rebours', titre: 'Compte à rebours', texte: 'Jours restants avant une date. En rouge à 7 jours ou moins (option proche).',
      rendu: '<div class="ui-actions"><span id="cz-r1"></span><span id="cz-r2"></span></div>',
      code: 'FLORE_UI.rebours(el, { date: \'2027-03-31\', libelle: \'Dernier jour pour la fiche\' });\nFLORE_UI.rebours(el, { date: dateLimite, libelle: \'Paiement des emplacements\', proche: 14 });\n// Le J- du festival (barre latérale, Aujourd\'hui) compte jusqu\'à l\'ouverture, arrondi au-dessus : ne pas le refaire ici.',
      brancher: function () {
        var jour = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
        UI.rebours($('#cz-r1'), { date: jour(40), libelle: 'Date limite d\'exemple' });
        UI.rebours($('#cz-r2'), { date: jour(5), libelle: 'Échéance proche d\'exemple' });
      } },
    { id: 'toasts', titre: 'Toasts et erreurs', texte: 'Pour le réversible : l\'écran change tout de suite, le toast propose Annuler pendant 6 s (option apres pour une écriture différée). Les erreurs restent affichées jusqu\'à ce qu\'on les ferme. QG.toast(texte) passe par le même composant.',
      rendu: '<div class="ui-actions"><button type="button" class="ui-btn" data-cz="toast">Toast simple</button><button type="button" class="ui-btn" data-cz="annuler">Toast avec Annuler</button><button type="button" class="ui-btn ui-btn-danger" data-cz="erreur">Erreur qui reste</button></div><p class="ui-cz-sortie" id="cz-sortie-toast" aria-live="polite"></p>',
      code: 'FLORE_UI.toast(\'Ligne ajoutée\');\nFLORE_UI.toast(\'Statut passé à Validé\', { annuler: function () { remettre(); }, apres: function () { ecrireEnBase(); } });\nFLORE_UI.erreur(\'Enregistrement impossible : droits insuffisants.\', { reessayer: function () { enregistrer(); } });' },
    { id: 'confirmer', titre: 'Confirmation dans la page', texte: 'Seulement pour l\'irréversible. Le bouton est remplacé sur place par une bande qui dit la conséquence ; avec danger, le focus va sur Annuler. Jamais window.confirm.',
      rendu: '<div class="ui-actions"><button type="button" class="ui-btn ui-btn-danger" data-cz="confirmer">Supprimer la note d\'exemple</button><button type="button" class="ui-btn" data-cz="confirmer-simple">Clôturer l\'exemple</button></div><p class="ui-cz-sortie" id="cz-sortie-confirmer" aria-live="polite"></p>',
      code: 'const ok = await FLORE_UI.confirmer(bouton, {\n  texte: \'Supprimer cette note ?\',\n  consequence: \'La note et ses 3 justificatifs seront supprimés. Cette action est définitive.\',\n  ok: \'Supprimer la note\', danger: true\n});\nif (ok) supprimer();' },
    { id: 'etats', titre: 'États : vide, erreur, chargement', texte: 'Un écran vide dit quoi faire ; une erreur propose Réessayer ; le chargement montre un squelette au lieu d\'un texte qui fait sauter la page.',
      rendu: '<div class="ui-cz-grille"><div id="cz-vide"></div><div id="cz-erreur"></div><div id="cz-squelette"></div></div>',
      code: 'FLORE_UI.vide(el, { titre: \'Aucune note de frais\', texte: \'Créez la première pour la faire signer.\', action: { libelle: \'Nouvelle note\', fn: creer } });\nFLORE_UI.erreurBloc(el, { texte: \'Les livrables n\'ont pas pu être lus.\', reessayer: relire });\nFLORE_UI.squelette(el, 4);',
      brancher: function () {
        UI.vide($('#cz-vide'), { titre: 'Aucun élément', texte: 'Créez le premier pour commencer.', action: { libelle: 'Créer un exemple', fn: function () { UI.toast('Exemple seulement : rien n\'est créé.'); } } });
        UI.erreurBloc($('#cz-erreur'), { texte: 'Les données d\'exemple n\'ont pas pu être lues.', reessayer: function () { UI.toast('Nouvelle lecture (exemple).'); } });
        UI.squelette($('#cz-squelette'), 4);
      } },
    { id: 'panneau', titre: 'Panneau latéral de fiche', texte: 'S\'ouvre à droite (plein écran au téléphone), Échap ou le voile le ferment, le focus revient au bouton. Précédent et suivant parcourent la liste (Alt + flèches).',
      rendu: '<div class="ui-actions"><button type="button" class="ui-btn ui-btn-marine" data-cz="panneau">Ouvrir la fiche d\'exemple</button></div>',
      code: 'const corps = FLORE_UI.panneau.ouvrir({\n  titre: \'Exemple A\',\n  contenu: html,              // texte HTML ou élément\n  pied: \'<button class="ui-btn ui-btn-principal">Enregistrer</button>\',\n  precedent: () => ouvrir(i - 1), suivant: () => ouvrir(i + 1),\n  fermer: () => location.hash = \'#/exposants\'\n});\nFLORE_UI.panneau.fermer();' },
    { id: 'menu', titre: 'Menu d\'actions', texte: 'Regroupe les actions d\'une ligne ou d\'une fiche derrière un bouton. Flèches, Entrée, Échap.',
      rendu: '<div class="ui-actions"><button type="button" class="ui-btn" data-cz="menu" aria-label="Actions sur l\'exemple">Actions</button></div><p class="ui-cz-sortie" id="cz-sortie-menu" aria-live="polite"></p>',
      code: 'bouton.addEventListener(\'click\', () => FLORE_UI.menuActions(bouton, [\n  { libelle: \'Dupliquer\', fn: dupliquer },\n  { libelle: \'Exporter en PDF\', sous: \'A4\', fn: exporter },\n  \'-\',\n  { libelle: \'Supprimer\', danger: true, fn: supprimer }\n]));' },
    { id: 'journal', titre: 'Journal', texte: 'Qui, quoi, quand, du plus récent au plus ancien. Date complète au survol.',
      rendu: '<div id="cz-journal-rendu"></div>',
      code: 'FLORE_UI.journal(el, [\n  { qui: \'Personne A\', quoi: \'a passé le statut à Validé\', quand: \'2026-12-11T09:12:00\' },\n  { qui: \'Personne B\', quoi: \'a ajouté un justificatif\', quand: date }\n]);',
      brancher: function () {
        var maintenant = Date.now();
        UI.journal($('#cz-journal-rendu'), [
          { qui: 'Personne A', quoi: 'a passé le statut à Validé', quand: new Date(maintenant - 4 * 60000) },
          { qui: 'Personne B', quoi: 'a ajouté un justificatif', quand: new Date(maintenant - 26 * 3600000) },
          { qui: 'Personne A', quoi: 'a créé la fiche', quand: new Date(maintenant - 9 * 86400000) }
        ]);
      } },
    { id: 'palette', titre: 'Palette de recherche (Cmd+K ou Ctrl+K)', texte: 'Chaque onglet enregistre ses fiches et ses actions. Accents et petites fautes tolérés. Aucune action d\'envoi (e-mail, code, message) dans la palette.',
      rendu: '<div class="ui-actions"><button type="button" class="ui-btn" data-cz="palette">Ouvrir la palette</button><button type="button" class="ui-btn" data-cz="raccourcis">Liste des raccourcis (?)</button></div>',
      code: 'FLORE_UI.palette.source(\'exposants\', function (requete) {\n  return structures.map(s => ({ titre: s.nom, sous: s.espace, groupe: \'Exposants\', aller: \'#/exposants/structure/\' + s.id }));\n});\nFLORE_UI.palette.source(\'exposants-actions\', () => [{ titre: \'Nouvelle structure\', groupe: \'Actions\', action: creer }]);\nFLORE_UI.raccourcis.ajouter({ touches: [\'/\'], libelle: \'Rechercher dans la liste\', groupe: \'Exposants\' });\nFLORE_UI.normaliser(\'Équipes\');   // « equipes »',
      brancher: function () {
        UI.palette.source('composants-exemple', function () {
          return [{ titre: 'Exemple de fiche (Composants)', sous: 'Page interne', groupe: 'Exemples', aller: '#/composants/palette' }];
        });
      } }
  ];

  function rendre(reste) {
    var vue = $('#vue');
    vue.innerHTML = '<div class="titre-vue"><h1>Composants</h1><p>Système de design du Dashboard : assets/ui.css et assets/ui.js (window.FLORE_UI). Exemples fictifs, rien n\'est écrit en base.</p></div>' +
      '<nav class="ui-onglets ui-cz-sommaire" aria-label="Composants">' + SECTIONS.map(function (s) { return '<a href="#/composants/' + s.id + '">' + esc(s.titre) + '</a>'; }).join('') + '</nav>' +
      '<div class="ui-cz">' + SECTIONS.map(function (s) {
        return '<section class="bloc ui-cz-section" id="cz-' + s.id + '"><h3>' + esc(s.titre) + '</h3><p class="ui-cz-texte">' + esc(s.texte) + '</p>' +
          '<div class="ui-cz-rendu">' + s.rendu + '</div><details class="ui-cz-code"><summary>Code d\'appel</summary><pre><code>' + esc(s.code) + '</code></pre></details></section>';
      }).join('') + '</div>';
    SECTIONS.forEach(function (s) { if (s.brancher) { try { s.brancher($('#cz-' + s.id)); } catch (e) { /* exemple facultatif */ } } });
    var cible = String(reste || '').split('/')[0];
    if (cible && $('#cz-' + cible)) $('#cz-' + cible).scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
  }

  function sortie(id, t) { var z = $('#cz-sortie-' + id); if (z) z.textContent = t; }
  document.addEventListener('click', async function (ev) {
    var b = ev.target.closest('[data-cz]');
    if (!b || !UI) return;
    var a = b.getAttribute('data-cz');
    if (a === 'toast') UI.toast('Ligne d\'exemple ajoutée');
    else if (a === 'annuler') {
      sortie('toast', 'Statut d\'exemple : Validé (écriture dans 6 s, sauf Annuler)');
      UI.toast('Statut passé à Validé', { annuler: function () { sortie('toast', 'Annulé : rien n\'a été écrit.'); }, apres: function () { sortie('toast', 'Écriture différée faite (exemple, rien en base).'); } });
    }
    else if (a === 'erreur') UI.erreur('Enregistrement impossible : exemple d\'erreur.', { reessayer: function () { UI.toast('Nouvel essai (exemple).'); } });
    else if (a === 'confirmer' || a === 'confirmer-simple') {
      var danger = a === 'confirmer';
      var ok = await UI.confirmer(b, danger
        ? { texte: 'Supprimer la note d\'exemple ?', consequence: 'La note et ses 3 justificatifs seraient supprimés. Cette action est définitive.', ok: 'Supprimer la note', danger: true }
        : { texte: 'Clôturer l\'exemple ?', consequence: 'Il passera en lecture seule.', ok: 'Clôturer' });
      sortie('confirmer', ok ? 'Confirmé (exemple, rien n\'est supprimé).' : 'Annulé.');
    }
    else if (a === 'panneau') ouvrirFiche(0);
    else if (a === 'menu') {
      UI.menuActions(b, [
        { libelle: 'Dupliquer', fn: function () { sortie('menu', 'Dupliquer (exemple)'); } },
        { libelle: 'Exporter en PDF', sous: 'A4', fn: function () { sortie('menu', 'Exporter (exemple)'); } },
        '-',
        { libelle: 'Supprimer', danger: true, fn: function () { sortie('menu', 'Supprimer (exemple) : passerait par une confirmation.'); } }
      ]);
    }
    else if (a === 'palette') UI.palette.ouvrir('exemple');
    else if (a === 'raccourcis') UI.raccourcis.ouvrir();
  });
  var FICHES = ['Exemple A', 'Exemple B', 'Exemple C'];
  function ouvrirFiche(i) {
    UI.panneau.ouvrir({
      titre: FICHES[i],
      contenu: '<nav class="ui-onglets" aria-label="Sous-vues"><a href="#/composants/panneau" aria-current="page">Résumé</a><a href="#/composants/panneau">Historique</a></nav>' +
        '<div class="bloc"><h3>Résumé</h3><dl class="lignes"><dt>État</dt><dd><span class="ui-badge ui-badge-en-cours">En cours</span></dd><dt>Stands</dt><dd>' + (i + 1) + '</dd><dt>Montant HT</dt><dd>' + (99 * (i + 1)) + ' €</dd></dl></div>' +
        '<div class="bloc"><h3>Historique</h3><div id="cz-p-journal"></div></div>',
      pied: '<button type="button" class="ui-btn" data-ui-p="fermer">Fermer</button><button type="button" class="ui-btn ui-btn-principal" data-ui-p="fermer">Enregistrer</button>',
      precedent: i > 0 ? function () { ouvrirFiche(i - 1); } : null,
      suivant: i < FICHES.length - 1 ? function () { ouvrirFiche(i + 1); } : null
    });
    UI.journal($('#cz-p-journal'), [{ qui: 'Personne A', quoi: 'a ouvert la fiche d\'exemple', quand: new Date() }]);
  }

  window.QG_COMPOSANTS = {
    ouvrir: function (reste) { rendre(reste); },
    quitter: function () { if (UI) { UI.panneau.fermer(); UI.palette.retirer('composants-exemple'); } }
  };
})();
