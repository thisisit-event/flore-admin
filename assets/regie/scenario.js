// FLORE QG · Régie du jour J · L'exercice : une journée inventée, de 7 h à minuit
// Personnes, stands et heures sont inventés (nom de famille = fleur ou arbre, « Concert 1 » à « Concert 6 »). Rien n'est lu ni
// enregistré dans la base. Le moteur est le même que pour le vrai jour : seul ce fichier change.
(function (racine, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique(require('./moteur.js'));
  else { racine.FLORE_REGIE_SCENARIO_FABRIQUE = fabrique; racine.FLORE_REGIE_SCENARIO = racine.FLORE_REGIE_MOTEUR ? fabrique(racine.FLORE_REGIE_MOTEUR) : null; }   // chargé avant le moteur : regie.js le fabrique
})(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';
  var JOUR = 'samedi';
  function le(h) { return new Date(M.instant(JOUR, h)).toISOString(); }
  function hhmm(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }

  // ================================================================== Les équipes et les gens
  var EQUIPES = [['regie', 'Direction et régie', 1], ['accueil', 'Accueil et public', 2], ['scene', 'Artistes', 3], ['restauration', 'Bars', 4], ['exposants', 'Exposants et partenaires', 5],
    ['hygiene', 'Hygiène et contrôles', 7], ['proprete', 'Propreté', 8], ['logistique', 'Technique, logistique et déco', 8], ['benevoles', 'Bénévoles et repas', 8]];
  var PRENOMS = 'Inès Hugo Nora Basile Salomé Anouk Théo Malo Camille Élias Jeanne Gaspard Lila Octave Romane Noé Zélie Armand Mila Côme Apolline Victor Nina Félix Louise Arthur Clémence Jules Suzanne Marius Agathe Simon Adèle Paul Elsa Oscar Manon Tom Alice Rayan Judith Samuel Margot Nino Pauline Yanis Célia Bastien Ambre Loïc Diane Rémi Assia Gabin Lucie Ismaël Noémie Tristan Lina Quentin Jade Ruben Maud Axel'.split(' ');
  var NOMS = 'Tulipe Tilleul Pâquerette Érable Lavande Bleuet Chêne Frêne Pivoine Bouleau Jonquille Hêtre Coquelicot Peuplier Glycine Saule Muguet Cèdre Primevère Charme Violette Mélèze Anémone Orme Dahlia Aulne Hortensia Sapin Lilas Cormier Marguerite Figuier Myosotis Platane Capucine Acacia Jasmin Séquoia Camélia Laurier Bégonia Merisier Azalée Noyer Zinnia Sureau Crocus Amandier Géranium Cyprès Narcisse Sorbier Verveine Alisier Pervenche Pommier Iris Cerisier Mimosa Noisetier Jacinthe Olivier Arnica Prunier'.split(' ');

  // [nom, équipe, espace, début, fin, besoin, clé, retards éventuels { rang : heure d'arrivée ou null }]
  var POSTES = [
    ['Régie générale', 'regie', 'accueil', '07:00', '16:00', 1, 1], ['Régie générale', 'regie', 'accueil', '16:00', '23:59', 1, 1],
    ['Accueil FLORE', 'accueil', 'accueil', '08:00', '16:30', 2, 0], ['Accueil FLORE', 'accueil', 'accueil', '16:30', '22:00', 2, 0],
    ['Portail et file', 'accueil', 'parvis', '10:30', '14:00', 2, 0], ['Portail et file', 'accueil', 'parvis', '17:45', '20:00', 2, 0],
    ['Scan des billets', 'accueil', 'accueil', '10:00', '16:30', 3, 1, { 2: '10:36' }], ['Scan des billets', 'accueil', 'accueil', '16:30', '21:00', 2, 1],
    ['Loges et accueil artistes', 'scene', 'backstage', '10:00', '22:30', 1, 0], ['Plateau', 'scene', 'scene', '10:00', '16:30', 2, 1], ['Plateau', 'scene', 'scene', '16:30', '23:00', 2, 1],
    ['Bar Hall A', 'restauration', 'hall_a', '10:30', '16:30', 4, 0], ['Bar Hall A', 'restauration', 'hall_a', '16:30', '23:00', 6, 0, { 4: '16:44', 5: null }],
    ['Bar Hall B', 'restauration', 'hall_b', '10:30', '16:30', 2, 0], ['Bar Hall B', 'restauration', 'hall_b', '16:30', '23:00', 2, 0],
    ['Référent Jardin des Saveurs', 'exposants', 'hall_a', '07:30', '15:00', 1, 1], ['Référent Jardin des Saveurs', 'exposants', 'hall_a', '15:00', '23:00', 1, 1],
    ['Référent Boutique', 'exposants', 'hall_b', '07:30', '15:00', 1, 1], ['Référent Boutique', 'exposants', 'hall_b', '15:00', '23:00', 1, 1],
    ['Accueil des partenaires', 'exposants', 'hall_b', '10:00', '16:30', 1, 0], ['Espace enfants', 'exposants', 'hall_b', '11:00', '17:00', 1, 0], ['Accueil des Causeries', 'exposants', 'auditorium', '13:00', '19:00', 2, 0],
    ['Cocon Flore', 'exposants', 'hall_b', '11:00', '19:00', 1, 0], ['Contrôle des stands', 'hygiene', 'hall_a', '09:00', '20:00', 2, 0],
    ['Propreté des halls', 'proprete', 'hall_a', '10:30', '16:30', 3, 0], ['Propreté des halls', 'proprete', 'hall_a', '16:30', '22:30', 4, 0, { 3: '16:41' }],
    ['Volant technique', 'logistique', 'hall_a', '08:00', '15:00', 3, 0], ['Volants', 'benevoles', 'accueil', '10:00', '16:30', 3, 0], ['Volants', 'benevoles', 'accueil', '16:30', '22:30', 3, 0],
    ['Repas de l\'équipe', 'benevoles', 'hall_a', '10:00', '15:00', 2, 0], ['Repas de l\'équipe', 'benevoles', 'hall_a', '16:30', '21:00', 1, 0],
    ['Démontage du Hall A', 'logistique', 'hall_a', '22:00', '23:59', 6, 0], ['Démontage du Hall B', 'logistique', 'hall_b', '22:00', '23:59', 4, 0]
  ];
  var STANDS = 'Maison Pâquerette,Fournil du Tilleul,Biscuits Bleuet,Atelier Lavande,Crêpes du Saule,Verger Cerisier,Pâtes Coquelicot,Glaces Jasmin,Moulin du Chêne,Douceurs Pivoine,Cantine Capucine,Gaufres Mimosa,Pains du Hêtre,Atelier Noisetier,Tartes Pommier,Sirops Violette,Épicerie Olivier,Chocolats Dahlia,Cookies Muguet,Galettes Érable,Traiteur Glycine,Granolas Figuier,Confitures Sureau,Soupes Ortie'.split(',');

  // ================================================================== La conduite : [début, fin, titre, genre, lieu, début réel, décalage, décalé à]
  var CONDUITE = [
    ['07:00', '07:30', 'Ouverture du site, premier tour', 'technique', 'regie'], ['07:00', '09:00', 'Installation des exposants', 'exposants', 'boutique'],
    ['08:00', '10:00', 'Accréditations des équipes', 'equipe', 'accueil'], ['08:15', '10:15', 'Balances', 'technique', 'scene'], ['09:00', '10:15', 'Contrôle des stands', 'exposants', 'jardin'],
    ['10:00', '10:15', 'Fonds de caisse remis aux bars', 'equipe', 'bar_a'], ['10:15', '10:30', 'Briefing de toute l\'équipe', 'equipe', 'repas'], ['10:45', '10:55', 'Tour de table au talkie', 'equipe', 'regie'],
    ['11:00', '14:00', 'Première vague du public', 'public', 'entree'], ['12:00', '14:00', 'Repas des bénévoles, par moitié', 'equipe', 'equipe'],
    ['12:20', '12:55', 'Concert 1', 'scene', 'scene', '12:21'], ['13:20', '14:00', 'Causerie 1', 'causeries', 'causeries'], ['14:05', '14:40', 'Concert 2', 'scene', 'scene', '14:06'],
    ['15:00', '15:15', 'Relève des référents', 'exposants', 'jardin'], ['15:10', '15:50', 'Concert 3', 'scene', 'scene', '15:27', 15, '15:24'], ['15:45', '16:25', 'Causerie 2', 'causeries', 'causeries'],
    ['16:10', '16:25', 'Briefing de l\'équipe du soir', 'equipe', 'repas'], ['16:30', '16:45', 'Relève générale', 'equipe', 'regie'], ['16:55', '17:35', 'Concert 4', 'scene', 'scene', '17:11', 15, '15:24'],
    ['17:20', '18:00', 'Causerie 3', 'causeries', 'causeries'], ['17:45', '18:00', 'Le portail reprend', 'equipe', 'portail'], ['18:00', '19:30', 'Entrée du soir', 'public', 'entree'], ['18:35', '19:15', 'Concert 5', 'scene', 'scene', '18:36'],
    ['19:00', '19:15', 'Températures des frigos', 'exposants', 'jardin'], ['20:05', '21:15', 'Concert 6', 'scene', 'scene', '20:06'], ['21:00', '21:10', 'Fin du scan, rappel aux exposants', 'equipe', 'entree'],
    ['21:45', '22:00', 'Dernier service aux bars', 'equipe', 'bar_a'], ['21:55', '22:00', 'Équipe de démontage réunie', 'equipe', 'regie'], ['22:00', '22:25', 'Fin du festival, sortie du public', 'public', 'entree'],
    ['22:25', '23:59', 'Démontage et départ des exposants', 'exposants', 'boutique'], ['22:30', '23:00', 'Bars et caisses fermés', 'equipe', 'bar_a'], ['23:45', '23:59', 'Dernier tour du site', 'technique', 'regie']
  ];

  // ================================================================== Le public, aux points de passage ; entre deux points, une droite
  var PUBLIC = {
    scans: [['10:59', 0], ['11:15', 260], ['11:30', 560], ['12:00', 1010], ['13:00', 1480], ['14:00', 1710], ['16:00', 1890], ['17:45', 1960], ['18:15', 2230], ['18:45', 2690], ['19:30', 3060], ['21:00', 3260], ['23:59', 3260]],
    site: [['10:59', 0], ['11:15', 250], ['11:30', 520], ['12:00', 860], ['13:00', 1180], ['14:00', 1330], ['15:00', 1290], ['16:00', 1190], ['17:00', 1160], ['18:00', 1230], ['18:30', 1540], ['19:00', 1830], ['20:00', 2080], ['21:00', 2120], ['21:45', 1960], ['22:00', 1640], ['22:10', 820], ['22:20', 190], ['22:30', 0], ['23:59', 0]],
    hall_a: [['10:59', 0], ['11:30', 210], ['12:00', 400], ['12:30', 660], ['13:00', 600], ['14:15', 720], ['15:00', 560], ['15:40', 690], ['16:30', 520], ['17:20', 700], ['18:00', 560], ['19:00', 930], ['20:00', 1120], ['20:12', 1216], ['20:36', 1420], ['20:39', 1434], ['20:51', 1438], ['21:03', 1400], ['21:15', 1230], ['21:30', 1010], ['22:00', 700], ['22:12', 180], ['22:20', 0], ['23:59', 0]],
    auditorium: [['13:05', 0], ['13:20', 96], ['14:00', 104], ['14:10', 0], ['15:35', 0], ['15:45', 121], ['16:25', 118], ['16:35', 0], ['17:10', 0], ['17:20', 132], ['18:00', 126], ['18:10', 0], ['23:59', 0]]
  };
  function lirePublic(k, m) {
    var L = PUBLIC[k], i; if (m <= M.enMinutes(L[0][0])) return 0;
    for (i = 1; i < L.length; i++) { var a = M.enMinutes(L[i - 1][0]), b = M.enMinutes(L[i][0]); if (m <= b) return Math.round(L[i - 1][1] + (L[i][1] - L[i - 1][1]) * (m - a) / (b - a)); }
    return 0;
  }

  function fabriquer() {
    var D = { jour: JOUR, equipes: [], personnes: [], postes: [], affectations: [], accreditations: [], regie_conduite: [], regie_journal: [], regie_comptes: [] }, n = 0;
    EQUIPES.forEach(function (e, i) { D.equipes.push({ id: 'eq-' + e[0], code: e[0], nom: e[1], canal: 'Canal ' + e[2], ordre: (i + 1) * 10, responsable_id: null }); });
    // Le démontage reprend des personnes dont le poste est fini : elles sont déjà sur place
    var suite = [];
    POSTES.forEach(function (p, i) {
      var id = 'po-' + (i + 1), d = M.enMinutes(p[3]), r = p[7] || {}, k, pers;
      D.postes.push({ id: id, nom: p[0], equipe_id: 'eq-' + p[1], espace: p[2], lieu: null, jour: JOUR, debut: p[3], fin: p[4], besoin: p[5], cle: !!p[6] });
      for (k = 0; k < p[5]; k++) {
        if (/^Démontage/.test(p[0])) pers = suite.shift();
        else {
          pers = 'pe-' + (++n);
          D.personnes.push({ id: pers, prenom: PRENOMS[(n - 1) % PRENOMS.length], nom: NOMS[(n - 1) % NOMS.length], type: 'benevole', statut: 'accepte', equipe_id: 'eq-' + p[1] });
          var la = r[k] !== undefined ? r[k] : hhmm(Math.max(405, d - 27 - (n * 7) % 24));
          D.accreditations.push({ id: 'ac-' + n, type: 'benevole', nom: PRENOMS[(n - 1) % PRENOMS.length] + ' ' + NOMS[(n - 1) % NOMS.length], source: 'equipes', source_id: pers, source_cle: 'personne', arrive_le: la ? le(la) : null, retiree_le: null });
          if (/^(Volant technique|Accueil FLORE|Portail|Scan)/.test(p[0]) && (d >= 960 || /^Volant tech/.test(p[0]))) suite.push(pers);
          if (/^Repas/.test(p[0]) && d >= 960) suite.push(pers);
        }
        D.affectations.push({ id: 'af-' + D.affectations.length, poste_id: id, personne_id: pers, arrive_le: null });
      }
    });
    // Le scan du pass pointe la personne sur tous ses postes du jour
    var la = {}; D.accreditations.forEach(function (a) { la[a.source_id] = a.arrive_le; }); D.affectations.forEach(function (a) { a.arrive_le = la[a.personne_id]; });
    STANDS.forEach(function (nom, i) {
      D.accreditations.push({ id: 'ex-' + (i + 1), type: 'exposant', nom: nom, structure: nom, role: 'Stand ' + (i + 1), source: 'exposants', source_id: 'stand-' + (i + 1), arrive_le: le(i === 13 ? '08:52' : hhmm(424 + (i * 37) % 78)), retiree_le: null });
    });
    CONDUITE.forEach(function (c, i) {
      D.regie_conduite.push({ id: 'co-' + (i + 1), jour: JOUR, debut: c[0], fin: c[1], titre: c[2], genre: c[3], lieu: c[4], fait_le: c[5] ? le(c[5]) : null, decalage: c[6] || 0, decale_le: c[7] ? le(c[7]) : null });
    });
    // Le public : les entrées Weezevent relevées au quart d'heure, la porte de sortie comptée au téléphone, les halls comptés à la main
    function compte(m, lieu, entrees, sorties, source) { D.regie_comptes.push({ id: 'cp-' + D.regie_comptes.length, le: le(hhmm(m)), lieu: lieu, entrees: entrees, sorties: sorties, source: source, appareil: source === 'compteur' ? 'porte' : null }); }
    for (var m = 660; m <= 1380; m += (m >= 1200 && m < 1290) ? 3 : 5) {
      var s = lirePublic('site', m), a = lirePublic('hall_a', m), u = lirePublic('auditorium', m), q = 660 + Math.floor((m - 660) / 15) * 15, venus = lirePublic('scans', q), retours = Math.round(venus * .09);
      if (m === q && m <= 1260) compte(m, 'site', venus, 0, 'weezevent_main');
      compte(m, 'site', retours, Math.max(0, venus + retours - s), 'compteur'); compte(m, 'hall_a', a, 0, 'manuel'); compte(m, 'auditorium', u, 0, 'manuel'); compte(m, 'hall_b', Math.max(0, s - a - u - Math.round(s * .06)), 0, 'manuel');
    }

    // ================================================================ La main courante : ce qui se passe, et qui s'en occupe
    function poste(nom, debut) { return D.postes.filter(function (p) { return p.nom === nom && p.debut === debut; })[0]; }
    function gens(p) { return D.affectations.filter(function (x) { return x.poste_id === p.id; }).map(function (x) { return x.personne_id; }); }
    function j(h, genre, qui, o) { var l = { id: 'jo-' + (D.regie_journal.length + 1), le: le(h), genre: genre, qui: qui }; for (var k in o || {}) l[k] = o[k]; D.regie_journal.push(l); return l.id; }
    function conduite(titre) { return D.regie_conduite.filter(function (c) { return c.titre === titre; })[0].id; }
    var scan = poste('Scan des billets', '10:00'), barS = poste('Bar Hall A', '16:30'), propre = poste('Propreté des halls', '16:30'), vJ = gens(poste('Volants', '10:00')), vS = gens(poste('Volants', '16:30')), i;

    j('07:06', 'note', 'Malo', { texte: 'Site ouvert, talkies essayés' });
    j('08:34', 'prise', 'Salomé', { cible: 'exposants', niveau: 1 }); j('08:36', 'note', 'Salomé', { texte: 'Stand 14 arrive à 8 h 50' });
    j('09:44', 'prise', 'Théo', { cible: 'poste:' + scan.id, niveau: 1 }); j('09:45', 'note', 'Théo', { texte: 'Personne du scan appelée, pas de réponse' });
    j('10:04', 'renfort', 'Théo', { poste_id: scan.id, personne_id: vJ[0] }); j('10:38', 'renfort_fin', 'Théo', { personne_id: vJ[0], poste_id: scan.id });
    j('10:12', 'note', 'Anouk', { texte: 'Tous les stands sont contrôlés' }); j('10:56', 'note', 'Inès', { texte: 'Feu vert : on ouvre à 11 h' });
    j('11:06', 'file', 'Hugo', { valeur: 4, lieu: 'portail' }); j('11:13', 'file', 'Hugo', { valeur: 8, lieu: 'portail' }); j('11:20', 'file', 'Hugo', { valeur: 14, lieu: 'portail' });
    j('11:24', 'prise', 'Hugo', { cible: 'file', niveau: 1 }); j('11:29', 'file', 'Hugo', { valeur: 21, lieu: 'portail' });
    j('11:31', 'renfort', 'Inès', { personne_id: vJ[1], lieu: 'portail' }); j('11:31', 'prise', 'Inès', { cible: 'file', niveau: 2 });
    j('11:41', 'file', 'Hugo', { valeur: 12, lieu: 'portail' }); j('11:50', 'file', 'Hugo', { valeur: 7, lieu: 'portail' }); j('12:06', 'file', 'Hugo', { valeur: 3, lieu: 'portail' });
    i = j('12:41', 'incident', 'Salomé', { type: 'produit', lieu: 'jardin', texte: 'Étiquette illisible sur une sauce' }); j('12:43', 'prise', 'Anouk', { cible: 'incident:' + i, niveau: 2 }); j('13:04', 'regle', 'Anouk', { cible: 'incident:' + i });
    i = j('14:22', 'incident', 'Camille', { type: 'enfant', lieu: 'repas', texte: '6 ans, pull jaune' }); j('14:24', 'prise', 'Hugo', { cible: 'incident:' + i, niveau: 2 }); j('14:28', 'regle', 'Hugo', { cible: 'incident:' + i });
    j('15:12', 'note', 'Anouk', { texte: 'Frigos relevés : tout est bon' });
    j('15:23', 'prise', 'Nora', { cible: 'scene:' + conduite('Concert 3'), niveau: 1 }); j('15:24', 'decale', 'Nora', { valeur: 15, cible: conduite('Concert 3') });
    j('16:24', 'prise', 'Théo', { cible: 'poste:' + barS.id, niveau: 1 }); j('16:25', 'prise', 'Théo', { cible: 'poste:' + propre.id, niveau: 1 });
    j('16:33', 'renfort', 'Théo', { poste_id: barS.id, personne_id: vS[0] }); j('16:35', 'renfort', 'Théo', { poste_id: barS.id, personne_id: vS[1] }); j('16:36', 'prise', 'Théo', { cible: 'poste:' + propre.id, niveau: 2 });
    j('16:46', 'renfort_fin', 'Théo', { personne_id: vS[1], poste_id: barS.id }); j('16:48', 'note', 'Inès', { texte: 'Caisses de la journée comptées' });
    j('17:28', 'note', 'Malo', { texte: 'Internet est revenu' });
    j('18:04', 'file', 'Hugo', { valeur: 6, lieu: 'portail' }); j('18:12', 'file', 'Hugo', { valeur: 12, lieu: 'portail' }); j('18:16', 'prise', 'Hugo', { cible: 'file', niveau: 1 }); j('18:26', 'file', 'Hugo', { valeur: 7, lieu: 'portail' }); j('18:45', 'file', 'Hugo', { valeur: 2, lieu: 'portail' });
    j('20:16', 'prise', 'Inès', { cible: 'public:hall_a', niveau: 1 }); j('20:41', 'prise', 'Inès', { cible: 'public:hall_a', niveau: 2 }); j('20:42', 'note', 'Inès', { texte: 'Accès au Hall A fermé, public dirigé vers le Hall B' });
    i = j('20:52', 'incident', 'Judith', { type: 'malaise', lieu: 'gradins', texte: 'Une personne assise, consciente' }); j('20:54', 'prise', 'Inès', { cible: 'incident:' + i, niveau: 2 });
    j('21:09', 'note', 'Inès', { texte: 'Accès au Hall A rouvert' }); j('21:17', 'regle', 'Inès', { cible: 'incident:' + i });
    j('22:24', 'note', 'Inès', { texte: 'Halls vides : feu vert du démontage' }); j('23:52', 'note', 'Malo', { texte: 'Dernier tour fait' });
    D.regie_journal.sort(function (x, y) { return x.le < y.le ? -1 : x.le > y.le ? 1 : 0; });
    return D;
  }

  return {
    JOUR: JOUR, DEBUT: M.instant(JOUR, '07:00'), FIN: M.instant(JOUR, '24:00'), DUREE: 180, fabriquer: fabriquer,
    // Limites inventées pour l'exercice : la vraie limite de chaque hall vient du chargé de sécurité
    SEUILS: { limites: { hall_a: 1500, hall_b: 1600, auditorium: 200 } },
    COUPURES: [[M.instant(JOUR, '17:20'), M.instant(JOUR, '17:27')]]
  };
});
