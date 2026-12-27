// FLORE QG · Régie du jour J · Le moteur
// Une fonction pure : etat(donnees, maintenant, seuils) rend les cinq états, les alertes, la suite et les postes.
// Rien n'est lu ni écrit ici, aucune heure n'est prise à l'horloge : les écrans, l'exercice, la feuille à imprimer et
// les essais (essai-moteur.mjs, avec node) passent tous par la même fonction. Aucune donnée dans ce fichier.
(function (racine, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique();
  else racine.FLORE_REGIE_MOTEUR = fabrique();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var MIN = 60000, HEURE = 3600000;

  // ================================================================== Seuils de départ
  // parametres.regie_seuils les remplace un par un. La raison de chacun est écrite dans textes.js (tiroir « Seuils »).
  var SEUILS = {
    poste_avant: 10,            // un poste vide se voit 10 minutes avant le début (jaune) ; à l'heure pile il est rouge
    poste_cle_avant: 20,        // un poste clé, 20 minutes avant
    file_jaune: 10,             // minutes d'attente à l'entrée
    file_rouge: 20,
    file_validite: 20,          // une mesure de la file plus vieille ne s'affiche plus
    exposants_jaune: '08:30',
    exposants_rouge: '09:00',
    scene_jaune: 10,            // minutes de retard
    scene_rouge: 20,
    public_jaune: 80,           // % de la limite d'un hall
    public_rouge: 95,
    limites: { hall_a: null, hall_b: null, auditorium: null },   // à confirmer par le chargé de sécurité ; vide : le nombre seul
    incident_prise: 3,          // minutes sans personne avant le rouge
    incidents_rouges: ['malaise', 'enfant'],
    fraicheur: 2,               // minutes sans nouvelles de la base avant d'écrire « Dernier état »
    releve_jaune: 20,           // minutes sans nouveau relevé des entrées Weezevent, quand il est fait à la main
    releve_rouge: 40,
    releve_auto_jaune: 5,       // la même chose quand la base lit Weezevent toute seule
    releve_auto_rouge: 15,
    fin_scan: '21:00',
    ouverture: '11:00',
    fermeture: '22:00'
  };
  function completer(s) {
    var r = {}, k; for (k in SEUILS) r[k] = SEUILS[k];
    if (s) for (k in s) if (s[k] !== undefined && s[k] !== null && s[k] !== '' && k !== 'limites') r[k] = s[k];
    r.limites = {}; for (k in SEUILS.limites) r.limites[k] = s && s.limites && Number(s.limites[k]) > 0 ? Number(s.limites[k]) : null;
    return r;
  }

  // ================================================================== Le temps
  var JOURS = { vendredi: [2027, 3, 16], samedi: [2027, 3, 17], dimanche: [2027, 3, 18] };
  function base(jour) { var j = JOURS[jour] || JOURS.samedi; return new Date(j[0], j[1], j[2]).getTime(); }
  function enMinutes(h) { var p = String(h || '').split(':'); return (Number(p[0]) || 0) * 60 + (Number(p[1]) || 0); }
  function instant(jour, h) { return base(jour) + enMinutes(h) * MIN; }
  // Une journée va de 5 h à 5 h : à minuit et demi, on est encore au jour J
  function jourDe(t) {
    for (var j in JOURS) { var b = base(j); if (t >= b + 5 * HEURE && t < b + 29 * HEURE) return j; }
    return null;
  }
  function temps(v) { if (v == null || v === '') return null; var t = typeof v === 'number' ? v : new Date(v).getTime(); return isNaN(t) ? null : t; }
  function deux(n) { return (n < 10 ? '0' : '') + n; }
  function horloge(t) { var d = new Date(t); return deux(d.getHours()) + ':' + deux(d.getMinutes()); }
  function heure(t) { var d = new Date(t), m = d.getMinutes(), h = d.getHours(); return h === 0 && !m ? 'minuit' : h + '\u00a0h' + (m ? '\u00a0' + deux(m) : ''); }
  function nombre(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f'); }
  function pluriel(n, un, des) { return n > 1 ? (des || un + 's') : un; }

  // ================================================================== Les lieux : un repère par lieu sur le plan (mètres du plan public)
  // zone : la forme du plan à allumer. hall : où compter le lieu.
  var LIEUX = [
    { code: 'portail', nom: 'Portail', x: 38.7, y: 31, hall: 'accueil' },
    { code: 'entree', nom: 'Entrée', x: 53.6, y: 28.6, hall: 'accueil', zone: 'entree' },
    { code: 'accueil', nom: 'Accueil FLORE', x: 63.2, y: 39.6, hall: 'accueil', zone: 'accueil' },
    { code: 'toilettes', nom: 'Toilettes', x: 55.5, y: 63.2, hall: 'accueil', zone: 'toilettes' },
    { code: 'scene', nom: 'Scène Schär', x: 27.5, y: 50.4, hall: 'hall_a', zone: 'scene' },
    { code: 'loges', nom: 'Loges', x: 10.4, y: 43.4, hall: 'hall_a' },
    { code: 'equipe', nom: 'Repas de l\'équipe', x: 43.4, y: 43.4, hall: 'hall_a' },
    { code: 'jardin', nom: 'Le Jardin des Saveurs', x: 20.4, y: 62.4, hall: 'hall_a', zone: 'jardin' },
    { code: 'bar_a', nom: 'Bar du Hall A', x: 42.8, y: 70.4, hall: 'hall_a', zone: 'bar-a' },
    { code: 'repas', nom: 'Espace repas', x: 27.2, y: 77.4, hall: 'hall_a', zone: 'repas' },
    { code: 'gradins', nom: 'Gradins', x: 27.3, y: 93.6, hall: 'hall_a', zone: 'gradins' },
    { code: 'boutique', nom: 'La Boutique', x: 80, y: 30.4, hall: 'hall_b', zone: 'boutique' },
    { code: 'partenaires', nom: 'Espace Schär et partenaires', x: 90.3, y: 39, hall: 'hall_b', zone: 'partenaires' },
    { code: 'bar_b', nom: 'Bar du Hall B', x: 90.3, y: 53.4, hall: 'hall_b', zone: 'bar-b' },
    { code: 'guinguette', nom: 'Guinguette', x: 80, y: 53.4, hall: 'hall_b', zone: 'guinguette' },
    { code: 'cocon', nom: 'Le Cocon Flore', x: 88.8, y: 12.8, hall: 'hall_b', zone: 'bien-etre' },
    { code: 'enfants', nom: 'Espace enfants', x: 72.4, y: 12.8, hall: 'hall_b', zone: 'enfants' },
    { code: 'secours', nom: 'Poste de secours', x: 110, y: 12.7, hall: 'hall_b', zone: 'secours' },
    { code: 'regie', nom: 'Régie', x: 104.4, y: 24, hall: 'hall_b' },
    { code: 'causeries', nom: 'Les Causeries de Flore', x: 92.95, y: 76, hall: 'auditorium', zone: 'causeries' },
    { code: 'dehors', nom: 'Dehors', x: 58, y: 14, hall: 'exterieur' }
  ];
  var PAR_CODE = {}; LIEUX.forEach(function (l) { PAR_CODE[l.code] = l; });
  function lieu(code) { return PAR_CODE[code] || null; }
  function sansAccent(t) { t = String(t == null ? '' : t).toLowerCase(); return t.normalize ? t.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : t; }
  // Du nom d'un poste à son lieu : la première règle qui parle gagne, sinon l'espace choisi dans la fiche du poste
  var REGLES = [
    [/volant|renfort/, 'regie'], [/secours/, 'secours'], [/espace repas/, 'repas'], [/repas|catering/, 'equipe'], [/portail|tenue de la file/, 'portail'],
    [/scan|billet/, 'entree'], [/accreditation|accueil flore|point info/, 'accueil'], [/gradin/, 'gradins'],
    [/loge|runner|artiste|coulisse|backstage/, 'loges'], [/causerie|auditorium/, 'causeries'], [/plateau|scene/, 'scene'],
    [/\bbar\b.*\bb\b/, 'bar_b'], [/\bbar\b/, 'bar_a'], [/controle des stands|hygiene|jardin/, 'jardin'],
    [/cocon|bien[- ]etre|safe zone|ecoute/, 'cocon'], [/enfant/, 'enfants'], [/partenaire|schar|activation/, 'partenaires'],
    [/boutique|referents? (des )?exposants/, 'boutique'], [/regie|\bpc\b/, 'regie'], [/parking|balisage|quai/, 'dehors']
  ];
  var ESPACES = { hall_a: 'repas', hall_b: 'guinguette', accueil: 'accueil', auditorium: 'causeries', scene: 'scene', backstage: 'loges', parvis: 'portail', parking: 'dehors', exterieur: 'dehors' };
  function lieuDuPoste(p) {
    var t = sansAccent((p.nom || '') + ' ' + (p.lieu || ''));
    for (var i = 0; i < REGLES.length; i++) if (REGLES[i][0].test(t)) return REGLES[i][1];
    return ESPACES[p.espace] || 'regie';
  }

  // « Bar Hall A · journée » : le moment est déjà dit par l'heure, on garde le nom
  function joli(nom) { return String(nom || '').replace(/\s*[·,:(]\s*(journée|soir|matin|ouverture|relève|après-midi( et soir)?|jour J)\)?\s*$/i, ''); }

  // Canaux radio de départ, quand la fiche de l'équipe n'en a pas (classeur du jour J)
  var CANAUX = { regie: 1, accueil: 2, scene: 3, restauration: 4, exposants: 5, causeries: 6, hygiene: 7, prevention: 7, logistique: 8, proprete: 8, benevoles: 8, catering: 8 };
  function canalDe(e, code) {
    var n = e && e.canal && String(e.canal).match(/\d+/);
    return n ? Number(n[0]) : CANAUX[(e && e.code) || code] || 1;
  }

  // ================================================================== Outils de lecture
  function indexer(l, k) { var r = {}; (l || []).forEach(function (x) { r[x[k || 'id']] = x; }); return r; }
  function parLe(a, b) { return a.t - b.t; }
  function nomCourt(p) { return p ? String(p.prenom || '').trim() + (p.nom ? ' ' + String(p.nom).trim().charAt(0) + '.' : '') : 'Une personne'; }
  function journalTrie(D, maintenant) {
    return (D.regie_journal || []).map(function (l) { return { l: l, t: temps(l.le) }; })
      .filter(function (x) { return x.t != null && x.t <= maintenant + MIN; }).sort(parLe);
  }

  // ================================================================== L'état
  function etat(donnees, maintenant, seuils) {
    var D = donnees || {}, S = completer(seuils), jour = D.jour || jourDe(maintenant) || 'samedi', J = journalTrie(D, maintenant);
    var alertes = [], ouvre = instant(jour, S.ouverture), ferme = instant(jour, S.fermeture), jourJ = jour === 'samedi';
    var equipes = indexer(D.equipes), personnes = indexer(D.personnes);

    // Le premier geste fait sur une alerte depuis son début ; niveau : le geste doit avoir été fait à ce niveau au moins
    function geste(genre, cle, depuis, niveau) {
      for (var i = 0; i < J.length; i++) {
        var x = J[i]; if (x.l.genre === genre && x.l.cible === cle && x.t >= depuis - 1000 && (niveau == null || (Number(x.l.niveau) || 2) >= niveau)) return x;
      }
      return null;
    }
    // a : { cle, etat, niveau, depuis, depuisNiveau, titre, ou, lieu, fiche, equipe, … }
    // Une alerte prise en charge redevient calme mais reste comptée. Si elle passe au rouge après, elle se rallume une fois.
    function ajouter(a, o) {
      o = o || {};
      var regle = geste('regle', a.cle, a.depuis, o.regleAuNiveau ? a.niveau : null);
      if (regle) { a.regle = { t: regle.t, qui: regle.l.qui || '' }; return a; }
      var pris = geste('prise', a.cle, a.depuis, o.unSeulNiveau ? null : a.niveau);
      a.prise = pris ? { t: pris.t, qui: pris.l.qui || '' } : null;
      a.vif = a.prise ? 0 : a.niveau;     // ce que montrent les écrans : 0 calme, 1 à regarder, 2 maintenant
      alertes.push(a); return a;
    }

    // Une arrivée ne vaut que pour sa journée : qui a monté le vendredi n'est pas encore là le samedi
    function arrivee(v) { var t = temps(v); return t != null && t <= maintenant && jourDe(t) === jour ? t : null; }

    // ---------------- 1. Les postes. Tenu = la personne est pointée sur ce poste (le scan du pass les pointe tous d'un coup).
    var exposants = {}, pass = 0;
    (D.accreditations || []).forEach(function (a) {
      if (a.retiree_le) return;
      var t = arrivee(a.arrive_le); if (t != null) pass++;
      if (a.type === 'exposant') {
        var k = String(a.source === 'exposants' && a.source_id ? a.source_id : a.structure || a.nom), x = exposants[k] = exposants[k] || { cle: k, nom: a.structure || a.nom, stand: '', arrive: null, ids: [] };
        if (!x.stand && a.role && /stand|\d/i.test(a.role)) x.stand = /^\d/.test(a.role) ? 'Stand ' + a.role : a.role;
        x.ids.push(a.id); if (t != null && (x.arrive == null || t < x.arrive)) x.arrive = t;
      }
    });
    var absences = {}, sansNom = {}, renforts = {}, ailleurs = [], partis = {};
    J.forEach(function (x) {
      var l = x.l, k = l.poste_id + '/' + l.personne_id;
      if (l.genre === 'absent' && l.poste_id) { if (l.personne_id) absences[k] = x.t; else (sansNom[l.poste_id] = sansNom[l.poste_id] || []).push(x.t); }
      else if (l.genre === 'present' && l.poste_id && l.personne_id) delete absences[k];
      else if (l.genre === 'renfort' && l.personne_id) { if (l.poste_id) (renforts[l.poste_id] = renforts[l.poste_id] || []).push({ t: x.t, personne: l.personne_id }); else ailleurs.push({ t: x.t, personne: l.personne_id, lieu: l.lieu }); }
      else if (l.genre === 'renfort_fin' && l.personne_id) partis[l.personne_id] = x.t;
    });
    function reste(r) { return !(partis[r.personne] != null && partis[r.personne] >= r.t); }
    var parPoste = {}; (D.affectations || []).forEach(function (a) { (parPoste[a.poste_id] = parPoste[a.poste_id] || []).push(a); });
    var postes = (D.postes || []).filter(function (p) { return p.jour === jour; }).map(function (p) {
      var d = instant(jour, p.debut), f = instant(jour, p.fin); if (f <= d) f += 24 * HEURE;
      var code = lieuDuPoste(p), avant = (p.cle ? S.poste_cle_avant : S.poste_avant) * MIN, e = equipes[p.equipe_id] || null;
      var gens = (parPoste[p.id] || []).map(function (a) {
        var q = personnes[a.personne_id], t = arrivee(a.arrive_le), ab = absences[p.id + '/' + a.personne_id];
        return { affectation: a.id, personne: a.personne_id, nom: nomCourt(q), prenom: q ? q.prenom : '', la: t != null && ab == null, arrive: t, absent: ab || null };
      });
      // Un renfort compte dès qu'il est envoyé, jusqu'à la fin du poste ou jusqu'à son départ
      (renforts[p.id] || []).forEach(function (r) {
        var q = personnes[r.personne];
        if (r.t < f && reste(r)) gens.push({ renfort: true, personne: r.personne, nom: nomCourt(q), prenom: q ? q.prenom : '', la: true, arrive: r.t });
      });
      var besoin = Number(p.besoin) || 1, tenus = gens.filter(function (g) { return g.la; }).length, trou = 0;
      gens.forEach(function (g) { if (g.absent) trou = Math.max(trou, g.absent); });
      // Absence notée sans nom : une place de moins, sauf si un renfort est parti depuis
      var trous = (sansNom[p.id] || []).filter(function (t) { return t < f && !(renforts[p.id] || []).some(function (r) { return r.t >= t; }); });
      if (trous.length) { tenus = Math.max(0, Math.min(tenus, besoin) - trous.length); trou = Math.max(trou, trous[trous.length - 1]); }
      return { id: p.id, nom: joli(p.nom), lieu: code, ou: (lieu(code) || {}).nom || '', precis: p.lieu || '', debut: d, fin: f, avant: avant, besoin: besoin, tenus: Math.min(tenus, besoin), manque: Math.max(0, besoin - tenus), gens: gens, cle: !!p.cle,
        volant: /volant|renfort/.test(sansAccent(p.nom)), equipe: e, code: e ? e.code : '', canal: canalDe(e), actif: maintenant >= d && maintenant < f, bientot: maintenant >= d - avant && maintenant < d, fini: maintenant >= f, trou: trou };
    }).sort(function (a, b) { return a.debut - b.debut || (a.nom < b.nom ? -1 : 1); });
    postes.forEach(function (p) {
      if (!p.manque || !(p.actif || p.bientot)) return;
      var depuis = Math.max(p.debut - p.avant, p.trou), vide = Math.max(p.debut, p.trou);
      var a = ajouter({ cle: 'poste:' + p.id, etat: 'postes', niveau: p.actif ? 2 : 1, depuis: depuis, depuisNiveau: p.actif ? vide : depuis, poste: p.id, manque: p.manque, commence: p.actif ? null : p.debut,
        titre: 'Il manque ' + p.manque + ' ' + pluriel(p.manque, 'personne'), ou: p.nom, lieu: p.lieu, fiche: 'absent', equipe: 'benevoles', renfort: true, absents: p.gens.filter(function (g) { return !g.la; }) });
      if (a.regle) { p.manque = 0; p.tenus = p.besoin; p.confirme = a.regle.qui; } else p.alerte = a;
    });
    var enCours = postes.filter(function (p) { return p.actif; }), besoinTotal = 0, tenusTotal = 0;
    enCours.forEach(function (p) { besoinTotal += p.besoin; tenusTotal += p.tenus; });

    // Les volants : qui est là, qui est libre, où sont partis les autres
    var occupe = {}, volants = [];
    postes.forEach(function (p) { if (!p.fini) p.gens.forEach(function (g) { if (g.renfort) occupe[g.personne] = p.nom; }); });
    ailleurs.forEach(function (r) { if (reste(r) && maintenant - r.t < HEURE) occupe[r.personne] = (lieu(r.lieu) || {}).nom || 'Ailleurs'; });
    postes.forEach(function (p) {
      if (!p.volant || !p.actif) return;
      p.gens.forEach(function (g) { if (g.la && !g.renfort) volants.push({ personne: g.personne, nom: g.nom, prenom: g.prenom, libre: !occupe[g.personne], sur: occupe[g.personne] || '', fin: p.fin }); });
    });

    // Sur place et sans poste en ce moment : la réserve quand il n'y a plus de volant
    var auPoste = {}, reserve = [], dejaVu = {};
    postes.forEach(function (p) { if (p.actif || p.bientot) p.gens.forEach(function (g) { auPoste[g.personne] = true; }); });
    postes.forEach(function (p) { p.gens.forEach(function (g) { if (!p.fini && !p.actif && !p.bientot && g.la && !auPoste[g.personne] && !occupe[g.personne] && !dejaVu[g.personne]) { dejaVu[g.personne] = true; reserve.push({ personne: g.personne, nom: g.nom, libre: true, sur: '', ensuite: p.nom, a: p.debut }); } }); });

    // ---------------- 2. L'entrée : les exposants le matin, puis la file
    function numero(x) { var n = String(x.stand).match(/\d+/); return n ? Number(n[0]) : 9999; }
    var listeExpo = Object.keys(exposants).map(function (k) { return exposants[k]; }).sort(function (a, b) { return numero(a) - numero(b) || (a.nom < b.nom ? -1 : 1); });
    var absentsExpo = listeExpo.filter(function (x) { return x.arrive == null; }), hj = instant(jour, S.exposants_jaune), hr = instant(jour, S.exposants_rouge);
    if (jourJ && absentsExpo.length && maintenant >= hj && maintenant < ferme) {
      var re = maintenant >= hr, n0 = absentsExpo.length;
      ajouter({ cle: 'exposants', etat: 'entree', niveau: re ? 2 : 1, depuis: hj, depuisNiveau: re ? hr : hj, nombre: n0, titre: n0 + ' ' + pluriel(n0, 'exposant pas arrivé', 'exposants pas arrivés'),
        ou: absentsExpo.slice(0, 3).map(function (x) { return (x.stand ? x.stand + ', ' : '') + x.nom; }).join(' ; ') + (n0 > 3 ? ' et ' + (n0 - 3) + ' ' + pluriel(n0 - 3, 'autre') : ''), lieu: 'boutique', fiche: 'exposant', equipe: 'exposants' });
    }
    // La file : après « C'est réglé », seules les nouvelles mesures comptent
    var fileReglee = 0; J.forEach(function (x) { if (x.l.genre === 'regle' && x.l.cible === 'file') fileReglee = x.t; });
    var files = J.filter(function (x) { return x.l.genre === 'file' && x.l.valeur != null; }), derniere = files[files.length - 1] || null, i;
    if (derniere && derniere.t > fileReglee && Number(derniere.l.valeur) >= S.file_jaune) {
      var df = derniere.t, dr = null, attente = Number(derniere.l.valeur), rf = attente >= S.file_rouge;
      for (i = files.length - 1; i >= 0 && files[i].t > fileReglee && Number(files[i].l.valeur) >= S.file_jaune; i--) { df = files[i].t; if (Number(files[i].l.valeur) >= S.file_rouge) dr = files[i].t; }
      ajouter({ cle: 'file', etat: 'entree', niveau: rf ? 2 : 1, depuis: df, depuisNiveau: rf ? dr : df, nombre: attente, titre: attente + ' minutes d\'attente', ou: 'Entrée', lieu: lieu(derniere.l.lieu) ? derniere.l.lieu : 'portail', fiche: 'file', equipe: 'accueil', renfort: true });
    }

    // ---------------- 3. La conduite et la scène
    var conduite = (D.regie_conduite || []).filter(function (c) { return c.jour === jour; }).map(function (c) {
      var prevu = instant(jour, c.debut), duree = c.fin ? instant(jour, c.fin) - prevu : 15 * MIN; if (duree <= 0) duree += 24 * HEURE;
      var fait = temps(c.fait_le); if (fait != null && fait > maintenant) fait = null;
      var sc = c.genre === 'scene', d = fait != null && sc ? fait : prevu + (Number(c.decalage) || 0) * MIN;
      return { id: c.id, titre: c.titre, genre: c.genre || 'equipe', lieu: c.lieu || '', ou: (lieu(c.lieu) || {}).nom || '', qui: c.qui || '', prevu: prevu, debut: d, fin: d + duree, decalage: Number(c.decalage) || 0, fait: fait,
        enCours: maintenant >= d && maintenant < d + duree && (!sc || fait != null || maintenant - d < S.scene_jaune * MIN), passe: maintenant >= d + duree };
    }).sort(function (a, b) { return a.debut - b.debut || a.prevu - b.prevu; });
    var scene = conduite.filter(function (c) { return c.genre === 'scene'; }), retard = null, attendu = null;
    scene.forEach(function (c) {
      if (c.fait != null || maintenant < c.debut || maintenant >= c.fin + 2 * HEURE) return;
      if (scene.some(function (x) { return x.fait != null && x.prevu > c.prevu; })) return;   // le suivant a commencé : la ligne n'a pas été cochée, c'est tout
      attendu = attendu || c; var r = maintenant - c.debut; if (r < S.scene_jaune * MIN) return;
      var rs = r >= S.scene_rouge * MIN, m = Math.floor((maintenant - c.prevu) / MIN);
      var a = ajouter({ cle: 'scene:' + c.id, etat: 'scene', niveau: rs ? 2 : 1, depuis: c.debut + S.scene_jaune * MIN, depuisNiveau: c.debut + (rs ? S.scene_rouge : S.scene_jaune) * MIN, nombre: m,
        titre: c.titre + ' : ' + m + ' minutes de retard', ou: c.ou || 'Scène Schär', lieu: c.lieu || 'scene', fiche: 'artiste', equipe: 'scene', conduite: c.id });
      if (!a.regle) { c.alerte = a; retard = { c: c, min: m }; }
    });
    var surScene = scene.filter(function (c) { return c.enCours && c.fait != null; })[0] || null, prochaineScene = scene.filter(function (c) { return c.debut > maintenant; })[0] || null;

    // ---------------- 4. Le public
    // Weezevent compte les billets entrés, jamais les personnes présentes : présents = billets scannés + retours − sorties.
    //   source weezevent : lu par la base ; weezevent_main : recopié du téléphone de la régie ; compteur : la porte (entrees = les
    //   retours, sorties = les sorties, en total par appareil) ; manuel : un nombre de personnes compté dans un hall.
    var comptes = {}, NOMS = { site: 'Sur place', hall_a: 'Hall A', hall_b: 'Hall B', auditorium: 'Auditorium' };
    (D.regie_comptes || []).forEach(function (c) {
      var t = temps(c.le); if (t == null || t > maintenant + MIN || jourDe(t) !== jour) return;
      (comptes[c.lieu] = comptes[c.lieu] || []).push({ t: t, e: Number(c.entrees) || 0, s: Number(c.sorties) || 0, source: c.source || 'manuel', appareil: c.appareil || '' });
    });
    function serie(k) {     // le nombre de présents après chaque ligne ; un comptage à la main remet la jauge d'aplomb
      var billets = 0, porte = {}, bilan = 0, main = null, repere = 0;
      return (comptes[k] || []).sort(parLe).map(function (c) {
        if (/^weezevent/.test(c.source)) billets = c.e;
        else if (c.source === 'compteur') { bilan += (c.e - c.s) - (porte[c.appareil] || 0); porte[c.appareil] = c.e - c.s; }
        else { main = c.e - c.s; repere = billets + bilan; }
        return { t: c.t, n: Math.max(0, main == null ? billets + bilan : main + billets + bilan - repere) };
      });
    }
    var halls = ['hall_a', 'hall_b', 'auditorium'].map(function (k) {
      var L = serie(k), der = L[L.length - 1] || null, lim = S.limites[k];
      var h = { code: k, nom: NOMS[k], presents: der ? der.n : null, t: der ? der.t : null, limite: lim, part: der && lim ? Math.floor(der.n / lim * 100) : null, niveau: 0, alerte: null };
      if (h.part != null && h.part >= S.public_jaune) {
        var dj = der.t, dr = der.t, rouge = h.part >= S.public_rouge, i;
        for (i = L.length - 1; i >= 0 && Math.floor(L[i].n / lim * 100) >= S.public_jaune; i--) { dj = L[i].t; if (Math.floor(L[i].n / lim * 100) >= S.public_rouge) dr = L[i].t; }
        var a = ajouter({ cle: 'public:' + k, etat: 'public', niveau: rouge ? 2 : 1, depuis: dj, depuisNiveau: rouge ? dr : dj, nombre: h.part, titre: h.nom + (rouge ? ' presque plein' : ' se remplit') + ' : ' + h.part + '\u00a0%',
          ou: nombre(h.presents) + ' personnes, limite ' + nombre(lim), hall: k, lieu: k, fiche: rouge ? 'hall_plein' : 'hall', equipe: 'regie' }, { regleAuNiveau: true });
        if (!a.regle) { h.alerte = a; h.niveau = a.vif; }
      }
      return h;
    });
    var LS = serie('site'), somme = 0, compte = false;
    halls.forEach(function (h) { if (h.presents != null) { somme += h.presents; compte = true; } });
    var surPlace = LS.length ? LS[LS.length - 1].n : compte ? somme : null;
    // Les relevés Weezevent : le débit entre les deux derniers, et l'alerte quand plus personne ne relève
    var W = (comptes.site || []).filter(function (c) { return /^weezevent/.test(c.source); }), w1 = W[W.length - 1] || null, w0 = null, debit = null, porte = {}, sorties = 0, retours = 0;
    if (w1) for (i = W.length - 2; i >= 0 && !w0; i--) if (w1.t - W[i].t >= 4 * MIN) w0 = W[i];
    if (w0 && maintenant - w1.t < 30 * MIN) debit = Math.max(0, w1.e - w0.e) / ((w1.t - w0.t) / MIN);
    (comptes.site || []).forEach(function (c) { if (c.source === 'compteur') porte[c.appareil] = c; });
    for (i in porte) { sorties += porte[i].s; retours += porte[i].e; }
    var auto = !!w1 && w1.source === 'weezevent', ref = Math.max(ouvre, w1 ? w1.t : 0), sj = auto ? S.releve_auto_jaune : S.releve_jaune, sr = auto ? S.releve_auto_rouge : S.releve_rouge;
    if (jourJ && maintenant >= ouvre && maintenant < instant(jour, S.fin_scan) && maintenant - ref >= sj * MIN) {
      var rr = maintenant - ref >= sr * MIN, mn = Math.floor((maintenant - ref) / MIN);
      ajouter({ cle: 'releve', etat: 'public', niveau: rr ? 2 : 1, depuis: ref + sj * MIN, depuisNiveau: ref + (rr ? sr : sj) * MIN, nombre: mn, titre: 'Entrées pas relevées depuis ' + mn + ' min', ou: w1 ? 'Dernier relevé à ' + heure(w1.t) : 'Aucun relevé depuis l\'ouverture', lieu: 'entree', fiche: 'releve', equipe: 'accueil' });
    }

    // ---------------- 5. Les incidents notés à la main
    var incidents = [];
    J.forEach(function (x) {
      if (x.l.genre !== 'incident') return;
      var grave = S.incidents_rouges.indexOf(x.l.type) >= 0, seul = maintenant - x.t >= S.incident_prise * MIN, L = lieu(x.l.lieu);
      var a = ajouter({ cle: 'incident:' + x.l.id, etat: 'incidents', niveau: grave || seul ? 2 : 1, depuis: x.t, depuisNiveau: grave || !seul ? x.t : x.t + S.incident_prise * MIN, type: x.l.type || 'autre', titre: '', texte: x.l.texte || '',
        ou: L ? L.nom : NOMS[x.l.lieu] || '', lieu: x.l.lieu || '', fiche: x.l.type || 'autre', equipe: '', noteur: x.l.qui || '', grave: grave }, { unSeulNiveau: true });
      if (!a.regle) incidents.push(a);
    });

    // ================================================================ Les alertes, dans l'ordre où il faut les prendre
    alertes.sort(function (a, b) { return (b.vif - a.vif) || ((b.grave ? 1 : 0) - (a.grave ? 1 : 0)) || a.depuisNiveau - b.depuisNiveau; });
    var aFaire = alertes.filter(function (a) { return a.vif > 0; }), prises = alertes.filter(function (a) { return a.vif === 0; });
    function dresser(cle, nom, calme, vif) {
      var L = alertes.filter(function (a) { return a.etat === cle; }), F = L.filter(function (a) { return a.vif > 0; }), n = 0, r;
      F.forEach(function (a) { n = Math.max(n, a.vif); });
      r = n ? vif(F) : calme(L); r.cle = cle; r.nom = nom; r.niveau = n; r.encours = L.length - F.length; r.depuis = n ? F[0].depuisNiveau : null; r.commence = n && F[0].commence || null; return r;
    }
    var arrives = listeExpo.length - absentsExpo.length, tot = instant(jour, '06:00');
    var etats = [
      dresser('entree', 'Entrée', function () {
        if (jourJ && listeExpo.length && maintenant >= tot && maintenant < Math.min(ouvre, hr + 30 * MIN)) return { valeur: arrives + '\u00a0/\u00a0' + listeExpo.length, detail: 'exposants arrivés' };
        if (maintenant < ouvre) return { valeur: jourJ ? heure(ouvre) : 'Fermée', detail: jourJ ? 'ouverture des portes' : '' };
        if (maintenant >= ferme) return { valeur: 'Fermée', detail: '' };
        if (derniere && maintenant - derniere.t <= S.file_validite * MIN) return { valeur: Number(derniere.l.valeur) + '\u00a0min', detail: 'd\'attente' };
        if (debit != null && debit >= .5) return { valeur: String(Math.round(debit)), detail: 'par minute', court: Math.round(debit) + ' par min' };
        return { valeur: 'Ouverte', detail: '' };
      }, function (F) { var a = F[0]; return a.cle === 'file' ? { valeur: a.nombre + '\u00a0min', detail: 'd\'attente' } : { valeur: String(a.nombre), detail: pluriel(a.nombre, 'exposant pas arrivé', 'exposants pas arrivés'), court: a.nombre + ' ' + pluriel(a.nombre, 'attendu') }; }),
      dresser('postes', 'Postes', function () {
        return enCours.length ? { valeur: tenusTotal + '\u00a0/\u00a0' + besoinTotal, detail: 'tenus' } : { valeur: 'Aucun', detail: 'à tenir' };
      }, function (F) { var n = 0; F.forEach(function (a) { n += a.manque; }); return { valeur: String(n), detail: pluriel(n, 'personne manque', 'personnes manquent'), court: n + ' ' + pluriel(n, 'manque', 'manquent') }; }),
      dresser('scene', 'Scène', function () {
        if (!scene.length) return { valeur: 'Rien', detail: 'au programme' };
        var c = surScene || attendu || prochaineScene; if (!c) return { valeur: 'Finie', detail: '' };
        var r = Math.round((c.debut - c.prevu) / MIN);
        return { valeur: r >= 5 ? '+\u00a0' + r + '\u00a0min' : 'À l\'heure', detail: c.titre + (c.debut > maintenant ? ' à ' + heure(c.debut) : '') };
      }, function () { return { valeur: '+\u00a0' + retard.min + '\u00a0min', detail: retard.c.titre + ' attendu' }; }),
      dresser('public', 'Public', function () {
        if (surPlace > 0) return { valeur: nombre(surPlace), detail: LS.length ? 'sur place' : 'comptés à la main' };
        if (surPlace === 0) return { valeur: 'Sorti', detail: '' };
        return maintenant < ouvre ? { valeur: heure(ouvre), detail: 'arrivée' } : { valeur: '', detail: 'pas encore compté' };
      }, function (F) { var a = F[0]; return a.cle === 'releve' ? { valeur: 'À relever', detail: 'entrées Weezevent' } : { valeur: a.nombre + '\u00a0%', detail: NOMS[a.hall], court: NOMS[a.hall] + ' ' + a.nombre + '\u00a0%' }; }),
      dresser('incidents', 'Incidents', function (L) { return L.length ? { valeur: String(L.length), detail: 'en cours', court: L.length + ' en cours' } : { valeur: 'Aucun', detail: '' }; },
        function (F) { return { valeur: String(F.length), detail: '', type: F[0].type, ou: F[0].ou, court: F.length + ' à prendre' }; })
    ];

    // Les lieux du plan : ce qui est tenu, ce qui manque, ce qui s'y passe
    var zones = LIEUX.map(function (l) {
      var z = { code: l.code, nom: l.nom, x: l.x, y: l.y, hall: l.hall, zone: l.zone || '', besoin: 0, tenus: 0, manque: 0, niveau: 0, pris: false, incident: null, file: null };
      postes.forEach(function (p) {
        if (p.lieu !== l.code || !(p.actif || (p.bientot && p.manque))) return;
        z.besoin += p.besoin; z.tenus += p.tenus; z.manque += p.manque;
        if (p.alerte) { z.niveau = Math.max(z.niveau, p.alerte.vif); if (p.alerte.prise) z.pris = true; }
      });
      incidents.forEach(function (a) { if (a.lieu === l.code && (!z.incident || a.vif > z.incident.vif)) z.incident = a; });
      alertes.forEach(function (a) { if (a.cle === 'file' && a.lieu === l.code) z.file = a; });
      return z;
    });
    var vides = postes.filter(function (p) { return p.alerte; }).sort(function (a, b) { return b.alerte.vif - a.alerte.vif || a.debut - b.debut; });

    // En ce moment, et la suite
    var POIDS = { scene: 0, causeries: 1, public: 2, exposants: 3, equipe: 4, technique: 5 };
    function poids(c) { return POIDS[c.genre] == null ? 6 : POIDS[c.genre]; }
    var ici = conduite.filter(function (c) { return c.enCours; }).sort(function (a, b) { return poids(a) - poids(b) || b.debut - a.debut; });
    var suite = conduite.filter(function (c) { return c.debut > maintenant; }), lu = temps(D.lu_le);
    // Les canaux radio, équipe par équipe, tels qu'écrits dans la table des équipes
    var canaux = {}, k0; for (k0 in CANAUX) canaux[k0] = CANAUX[k0]; (D.equipes || []).forEach(function (x) { canaux[x.code] = canalDe(x); });
    return {
      canaux: canaux, jour: jour, maintenant: maintenant, seuils: S, etats: etats, alertes: alertes, aFaire: aFaire, prises: prises, niveau: aFaire.length ? aFaire[0].vif : 0,
      postes: postes, vides: vides, volants: volants, reserve: reserve, exposants: listeExpo, conduite: conduite, enCeMoment: ici,
      prochains: suite.filter(function (c) { return c.debut - maintenant <= 30 * MIN; }), ensuite: suite[0] || null,
      halls: halls, surPlace: surPlace, pass: pass, releve: { entrees: w1 ? w1.e : null, t: w1 ? w1.t : null, auto: auto, retours: retours, sorties: sorties, debit: debit }, zones: zones, incidents: incidents, attente: derniere ? { min: Number(derniere.l.valeur), t: derniere.t } : null,
      perime: lu != null && maintenant - lu >= S.fraicheur * MIN ? lu : null
    };
  }

  // ================================================================== La journée jusqu'à une heure donnée
  // Tout ce qui porte une heure plus tardive est retiré : sert à l'exercice et au bilan.
  function jusqua(D, t) {
    function apres(v) { var x = temps(v); return x != null && x > t; }
    function sans(champ) { return function (a) { if (!apres(a[champ])) return a; var r = {}; for (var k in a) r[k] = a[k]; r[champ] = null; return r; }; }
    var r = {}; for (var k in D) r[k] = D[k];
    r.accreditations = (D.accreditations || []).map(sans('arrive_le'));
    r.affectations = (D.affectations || []).map(sans('arrive_le'));
    r.regie_journal = (D.regie_journal || []).filter(function (l) { return !apres(l.le); });
    r.regie_comptes = (D.regie_comptes || []).filter(function (l) { return !apres(l.le); });
    r.regie_conduite = (D.regie_conduite || []).map(function (c) {
      if (!apres(c.decale_le) && !apres(c.fait_le)) return c;
      var x = {}; for (var k in c) x[k] = c[k];
      if (apres(c.decale_le)) x.decalage = 0; if (apres(c.fait_le)) x.fait_le = null; return x;
    });
    return r;
  }

  // Le bilan : la journée relue minute par minute avec le même moteur
  function bilan(D, de, a, seuils) {
    var vues = {}, ordre = [], pic = { t: null, n: 0, p: 0 };
    for (var t = de; t <= a; t += MIN) {
      var e = etat(jusqua(D, t), t, seuils), p = 0, la = {};
      e.alertes.forEach(function (x) {
        var k = x.cle + '@' + x.depuis, v = vues[k]; la[k] = true;
        if (!v) { v = vues[k] = { cle: x.cle, debut: x.depuis, rouge: false, fin: null, ou: x.ou }; ordre.push(k); }
        if (x.vif === 2) v.rouge = true;
        if (x.prise && v.fin == null) v.fin = x.prise.t;
        p += x.vif;
      });
      ordre.forEach(function (k) { if (vues[k].fin == null && !la[k]) vues[k].fin = t; });
      if (e.aFaire.length > pic.n || (e.aFaire.length === pic.n && p > pic.p)) pic = { t: t, n: e.aFaire.length, p: p };
    }
    var L = ordre.map(function (k) { return vues[k]; }), F = L.filter(function (v) { return v.fin != null; }), s = 0;
    F.forEach(function (v) { s += Math.max(0, v.fin - v.debut); });
    return { alertes: L.length, rouges: L.filter(function (v) { return v.rouge; }).length, delai: F.length ? s / F.length : null, pic: pic, liste: L };
  }

  // ================================================================== Les gestes, posés sur les données sans attendre la base
  // Un geste : { id, table, op: 'ajout' | 'valeurs' | 'retrait', ligne | ids + valeurs }. Le même calcul sert à l'écran (réponse
  // immédiate), à la file d'attente sans réseau et à l'exercice. Rejouer un geste deux fois ne change rien.
  function appliquer(D, gestes) {
    if (!gestes || !gestes.length) return D;
    var r = {}; for (var k in D) r[k] = D[k];
    gestes.forEach(function (g) {
      var L = r[g.table] || [];
      if (g.op === 'ajout') { if (!L.some(function (l) { return l.id === g.ligne.id; })) r[g.table] = L.concat([g.ligne]); return; }
      if (g.op === 'retrait') { r[g.table] = L.filter(function (l) { return g.ids.indexOf(l.id) < 0; }); return; }
      r[g.table] = L.map(function (l) { if (g.ids.indexOf(l.id) < 0) return l; var x = {}, k; for (k in l) x[k] = l[k]; for (k in g.valeurs) x[k] = g.valeurs[k]; return x; });
    });
    return r;
  }

  return { etat: etat, jusqua: jusqua, bilan: bilan, appliquer: appliquer, completer: completer, SEUILS: SEUILS, LIEUX: LIEUX, JOURS: JOURS, lieu: lieu, lieuDuPoste: lieuDuPoste, canalDe: canalDe, CANAUX: CANAUX,
    instant: instant, base: base, jourDe: jourDe, enMinutes: enMinutes, temps: temps, horloge: horloge, heure: heure, nombre: nombre, pluriel: pluriel, nomCourt: nomCourt, MIN: MIN, HEURE: HEURE };
});
