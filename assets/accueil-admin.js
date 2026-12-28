// FLORE QG · Accueil (admin complet) : un seul écran à regarder, téléphone d'abord (croquis validé par Morgan le 28/12/2026).
// Quatre objectifs, huit sujets et leur couleur, trois décisions, trois dates, une alerte de paiement.
// Aucun chiffre ni aucun nom dans ce fichier public : tout vient d'UN document en base (outils_docs, outil bp2027, chemin
// accueil, doc courant), calculé hors dépôt par accueil_dashboard.py. L'écran n'invente aucune couleur : document de plus de
// 30 heures, les huit sujets passent en gris ; document absent ou illisible, il le dit et montre la liste des actions.
// La liste complète (cocher, ajouter, répondre) garde son adresse : #/tableau/aujourdhui (assets/tableau.js).
// Un membre n'a pas cet onglet et ce fichier ne lit rien pour lui ; la base décide de toute façon.
(function () {
  'use strict';
  var api = window.FLORE_API, esc = window.FLORE_MD.echapper;
  var $ = function (s) { return document.querySelector(s); };
  var ACTIONS = '#/tableau/aujourdhui', FESTIVAL = '2027-04-17', VIEUX = 30 * 36e5, RELIRE = 10 * 6e4;
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var MC = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var FL = '<svg class="aa-fl" viewBox="0 0 10 16" width="9" height="14" aria-hidden="true"><path d="M2 2l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';
  var S = { ouvert: false, doc: null, ouvertes: null, lu: 0, n: 0, secours: false };

  var N = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  function auj() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()); }
  function jour(iso) { var p = iso.split('-'); return new Date(Date.UTC(+p[0], p[1] - 1, +p[2])); }
  function ecart(iso) { return Math.round((jour(iso) - jour(auj())) / 864e5); }
  function nj(d) { return d.getUTCDate() === 1 ? '1er' : String(d.getUTCDate()); }
  function maj(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function estDate(x) { return /^\d{4}-\d\d-\d\d$/.test(x || ''); }
  function jm(iso) { return iso.slice(8) + '/' + iso.slice(5, 7); }
  function lien(x) { return /^#\/[a-z0-9_/-]{1,80}$/.test(x || '') ? x : ACTIONS; }
  function txt(x) { return esc(String(x == null ? '' : x).replace(/ (?=[?!:;%€»])/g, '\u00a0')); }   // pas de « ? » seul en début de ligne
  function liste(x) { return Array.isArray(x) ? x : []; }
  function lisible(d) { return !!d && !isNaN(Date.parse(d.calcule_le)) && liste(d.objectifs).length > 0 && liste(d.sujets).length > 0; }

  // Une action cochée ou jetée depuis le calcul disparaît tout de suite d'ici (et l'alerte avec elle)
  function encore(id) { return !id || !S.ouvertes || S.ouvertes.indexOf(id) >= 0; }
  function delai(iso) {
    if (!estDate(iso)) return ['Sans date', 0];
    var k = ecart(iso), d = jour(iso);
    return k < 0 ? ['En retard de ' + -k + ' jour' + (k < -1 ? 's' : ''), 1] : [k === 0 ? 'Aujourd\'hui' : k === 1 ? 'Demain' : 'Avant le ' + nj(d) + ' ' + MOIS[d.getUTCMonth()], 0];
  }

  // ------------------------------------------------------------------ Démonstration locale (?demo-accueil) : tout est inventé
  function demo() {
    var mode = (/[?&]demo-accueil=([a-z]+)/.exec(location.search) || [])[1] || '';
    if (mode === 'absent') return null;
    function plus(n) { var d = jour(auj()); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
    function sujet(nom, l, couleur, mot, raison) { return { nom: nom, lien: '#/' + l, couleur: couleur, mot: mot, raison: raison, donnee_le: plus(0) }; }
    return { demo: true, calcule_le: new Date(Date.now() - (mode === 'vieux' ? 40 : 2) * 36e5).toISOString(), billets_au: plus(-1),
      objectifs: [{ nom: 'billets', valeur: 111, objectif: 1000, unite: '' }, { nom: 'sponsors', valeur: 2222, objectif: 10000, unite: '€', avant: 'nouveaux, ' }, { nom: 'médias', valeur: null, objectif: 10, unite: '' }, { nom: 'abonnés', valeur: 3333, objectif: 5000, unite: '' }],
      note: 'Montant inventé : 1 234 € HT',
      sujets: [sujet('Billets et pubs', 'marketing', 'gris', 'En pause', 'Exemple de pause'), sujet('Budget', 'compta', 'vert', 'Ça roule', 'Exemple : rien à signaler'), sujet('Communication', 'com', 'orange', 'Surveiller', 'Exemple : 2 jours sans post prévu'), sujet('Exposants', 'exposants', 'vert', 'Ça roule', 'Exemple : 5 espaces ouverts'),
        sujet('Artistes', 'artistes', 'orange', 'Surveiller', 'Exemple : 1 contrat sur 3'), sujet('Lieu et technique', 'technique', 'rouge', 'Agir', 'Exemple : paiement en retard'), sujet('Partenaires et presse', 'partenaires', 'vert', 'Ça roule', 'Exemple : 4 en discussion'), sujet('Équipe', 'benevoles', 'gris', 'Pas mesuré', 'Exemple : pas de date limite')],
      decisions: [{ titre: 'Exemple : accepter la proposition A ?', echeance: plus(-2) }, { titre: 'Exemple : choisir entre deux visuels inventés pour la page d\'essai ?', echeance: plus(0) }, { titre: 'Exemple : garder la date B ?', echeance: plus(5) }],
      arrive: [{ date: plus(1), titre: 'Exemple de rendez-vous', detail: 'Détail inventé' }, { date: plus(3), titre: 'Exemple de publication', detail: '' }, { date: plus(9), titre: 'Exemple de paiement', detail: '12,34 €' }],
      alerte: mode === 'alerte' ? { titre: 'Exemple de paiement, 12,34 €', echeance: plus(0) } : null, actions_ouvertes: 7 };
  }

  // ------------------------------------------------------------------ Lecture
  async function lire() {
    if (window.QG.moi.demo) { S.doc = demo(); S.ouvertes = null; S.lu = Date.now(); return; }
    var c = api.client, r = await Promise.all([
      c.from('outils_docs').select('donnees').eq('outil', 'bp2027').eq('chemin', 'accueil').eq('doc_id', 'courant').maybeSingle(),
      c.from('actions').select('id').is('fait_le', null).is('supprime_le', null)
    ]);
    if (r[0].error) throw r[0].error;
    S.doc = r[0].data ? r[0].data.donnees : null;
    S.ouvertes = r[1].error || !r[1].data ? null : r[1].data.map(function (x) { return x.id; });
    S.lu = Date.now();
  }

  // ------------------------------------------------------------------ Écran
  function jauge(o) {
    var v = typeof o.valeur === 'number' ? o.valeur : null, u = o.unite ? '\u00a0' + o.unite : '', p = v === null || !(o.objectif > 0) ? 0 : Math.max(0, Math.min(100, 100 * v / o.objectif));
    return '<li><p class="aa-v"><b>' + (v === null ? '?' : N.format(v) + esc(u)) + '</b> ' + esc(o.nom) + '</p>' +
      '<div class="aa-barre" role="img" aria-label="' + (v === null ? 'Chiffre illisible' : Math.round(p) + ' % de l\'objectif') + '"><i style="width:' + p.toFixed(1) + '%"></i></div>' +
      '<p class="aa-o">' + (v === null ? 'illisible' : esc(o.avant || '') + 'sur ' + N.format(o.objectif) + esc(u)) + '</p></li>';
  }
  function sujet(x, vieux) {
    var c = !vieux && ['vert', 'orange', 'rouge'].indexOf(x.couleur) >= 0 ? x.couleur : 'gris';
    return '<li><a href="' + lien(x.lien) + '"><span class="aa-t"><b>' + esc(x.nom) + '</b><span>' + txt(x.raison) + '</span></span>' +
      (estDate(x.donnee_le) ? '<span class="aa-le">au ' + jm(x.donnee_le) + '</span>' : '') + '<span class="aa-p aa-' + c + '">' + (vieux ? 'Pas à jour' : esc(x.mot)) + '</span>' + FL + '</a></li>';
  }
  function decision(x) {
    var q = delai(x.echeance);
    return '<li><a href="' + lien(x.lien) + '"><span class="aa-t"><b>' + txt(x.titre) + '</b><span' + (q[1] ? ' class="aa-ret"' : '') + '>' + q[0] + '</span></span>' + FL + '</a></li>';
  }
  function date(x) {
    var d = jour(x.date);
    return '<li><a href="' + lien(x.lien) + '"><span class="aa-quand">' + d.getUTCDate() + '<small>' + MC[d.getUTCMonth()] + '</small></span><span class="aa-t"><b>' + txt(x.titre) + '</b>' + (x.detail ? '<span>' + txt(x.detail) + '</span>' : '') + '</span>' + FL + '</a></li>';
  }
  function bloc(titre, cl, lignes, vide) { return '<section class="' + cl + '"><h2>' + titre + '</h2>' + (lignes.length ? '<ul class="aa-l">' + lignes.join('') + '</ul>' : '<p class="aa-vide">' + vide + '</p>') + '</section>'; }

  function rendre() {
    var v = $('#aa-vue'); if (!v || !S.ouvert) return;
    var D = S.doc; if (!lisible(D)) return secours(D ? 'illisible' : 'absent');
    quitterSecours();
    var t = new Date(D.calcule_le), vieux = Date.now() - t > VIEUX, a = jour(auj()), reste = ecart(FESTIVAL), al = D.alerte;
    var calcul = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(t).replace(':', ' h ');
    var nb = S.ouvertes ? S.ouvertes.length : D.actions_ouvertes;
    var dec = liste(D.decisions).filter(function (x) { return encore(x.id); }).slice(0, 3), arr = liste(D.arrive).filter(function (x) { return estDate(x.date) && ecart(x.date) >= 0 && encore(x.action_id); });
    v.innerHTML = (al && estDate(al.echeance) && ecart(al.echeance) <= 0 && encore(al.id) ? '<a class="aa-alerte" role="alert" href="' + lien(al.lien) + '"><span>' + esc(al.titre) + (ecart(al.echeance) === 0 ? ' aujourd\'hui' : ', en retard') + '</span>' + FL + '</a>' : '') +
      '<header class="aa-tete"><div>' +
      '<div class="aa-titre"><h1>' + (reste > 0 ? 'J-' + reste : reste === 0 ? 'Jour J' : 'Accueil') + '</h1><p><b>' + maj(JOURS[a.getUTCDay()]) + ' ' + nj(a) + ' ' + MOIS[a.getUTCMonth()] + '</b>' + (estDate(D.billets_au) ? 'Billets comptés au ' + jm(D.billets_au) : '') + '</p></div>' +
      '<ul class="aa-jauges">' + D.objectifs.map(jauge).join('') + '</ul>' + (D.note ? '<p class="aa-o aa-note">' + esc(D.note) + '</p>' : '') + '</div></header>' +
      (D.demo ? '<p class="aa-bandeau">Démonstration : tous les chiffres sont inventés.</p>' : '') +
      (vieux ? '<p class="aa-bandeau" role="status">Chiffres du ' + esc(calcul) + '.</p>' : '') +
      '<div class="aa-corps">' + bloc('Tes 8 sujets', 'aa-sujets', D.sujets.map(function (x) { return sujet(x, vieux); }), '') +
      '<div class="aa-cote">' + bloc('À toi de décider', 'aa-decider', dec.map(decision), D.decisions ? 'Rien n\'attend ta décision.' : 'Liste illisible au dernier calcul.') +
      bloc('Ce qui arrive', 'aa-arrive', arr.map(date), D.arrive ? 'Aucune date à venir.' : 'Liste illisible au dernier calcul.') +
      '<a class="aa-tout" href="' + ACTIONS + '">Voir toutes les actions' + (typeof nb === 'number' ? ' (' + nb + ')' : '') + '</a></div></div>';
  }

  // Document absent ou illisible : on le dit, puis la liste des actions avec toutes ses fonctions (assets/tableau.js)
  function secours(cas) {
    var v = $('#aa-vue'); if (!v) return;
    var texte = { absent: 'Les chiffres de l\'accueil ne sont pas encore calculés.', illisible: 'Les chiffres de l\'accueil sont illisibles.', lecture: 'Impossible de lire les chiffres de l\'accueil pour l\'instant.' }[cas];
    var h = '<b>' + texte + '</b> Voici tes actions en attendant. <button type="button" class="aa-relire">Réessayer</button>';
    if (S.secours && $('#aa-secours')) { $('#aa-secours').innerHTML = h; return; }
    v.innerHTML = '<p class="aa-bandeau" id="aa-secours" role="status">' + h + '</p>';
    S.secours = true;
    if (window.QG.moi.demo || !window.QG_TABLEAU) { v.insertAdjacentHTML('beforeend', '<div class="aa-corps"><a class="aa-tout" href="' + ACTIONS + '">Voir toutes les actions</a></div>'); return; }
    window.QG_TABLEAU.ouvrir($('#aa-actions'));   // à côté de #aa-vue, pour garder son propre style
  }
  function quitterSecours() { if (S.secours && window.QG_TABLEAU && !window.QG.moi.demo) { window.QG_TABLEAU.quitter(); var z = $('#aa-actions'); if (z) z.innerHTML = ''; } S.secours = false; }

  async function actualiser() {
    var n = ++S.n;
    try { await lire(); if (n === S.n && S.ouvert) rendre(); }
    catch (e) { if (n === S.n && S.ouvert) { if (S.doc && !S.secours) rendre(); else secours('lecture'); } }
  }
  document.addEventListener('click', function (ev) { if (S.ouvert && ev.target.closest('.aa-relire')) actualiser(); });
  document.addEventListener('visibilitychange', function () { if (S.ouvert && !document.hidden && Date.now() - S.lu > RELIRE) actualiser(); });

  function quitter() { quitterSecours(); S.ouvert = false; S.n++; document.body.classList.remove('qg-controle'); }
  window.QG_ACCUEIL_ADMIN = {
    ouvrir: function () {
      var m = window.QG.moi;
      if (!m.admin && !m.demo) { $('#vue').innerHTML = '<div class="vide">Cet écran est réservé à l\'administrateur.</div>'; return; }   // déjà refusé par qg.js
      quitterSecours(); S.ouvert = true; document.body.classList.add('qg-controle'); window.scrollTo(0, 0);
      $('#vue').innerHTML = '<div id="aa-vue"><div class="chargement">Chargement…</div></div><div class="aa-actions" id="aa-actions"></div>';
      if (S.doc) rendre();
      return actualiser();
    },
    quitter: quitter,
    reinitialiser: function () { quitter(); S.doc = null; S.ouvertes = null; S.lu = 0; }   // déconnexion, « Voir comme » : aucun chiffre ne reste
  };
})();
