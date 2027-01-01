// FLORE QG · Équipe, le socle commun (26/12/2026) : UNE personne = UNE fiche = UN pass.
// Bénévoles (décider), Organigramme (placer), Pass (faire entrer) et Régie (jour J) lisent ici la même personne et la font
// avancer avec les mêmes gestes. Lit personnes, équipes, postes, affectations, accréditations et candidatures ; écrit seulement
// par les fonctions de la base (equipe_decider, equipes_affecter, equipes_retirer, accreditation_pointer), avec un repli sur les
// fonctions déjà en ligne quand une migration n'est pas encore passée. Aucune donnée dans ce fichier, aucun message envoyé.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI, PASS = window.FLORE_PASS;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function toast(m, t, o) { if (UI && UI.toast) UI.toast(m, Object.assign({ type: t || 'ok' }, o || {})); }
  function pluriel(n, un, plusieurs) { return n + ' ' + (n > 1 ? (plusieurs || un + 's') : un); }
  function maintenant() { return window.FLORE_HORLOGE ? window.FLORE_HORLOGE() : new Date(); }

  // Les quatre services du festival : la même liste dans la candidature, la décision et l'organigramme
  var SERVICES = [
    { id: 'montage', nom: 'Vendredi, montage', court: 'Vendredi', plage: [540, 1200] },
    { id: 'jour', nom: 'Samedi, la journée', court: 'Samedi jour', plage: [1440 + 420, 1440 + 990] },
    { id: 'soir', nom: 'Samedi, la soirée', court: 'Samedi soir', plage: [1440 + 990, 1440 + 1380] },
    { id: 'demontage', nom: 'Samedi, démontage', court: 'Démontage', plage: [1440 + 1320, 2880] }
  ];
  var MISSIONS = { installation: 'Montage', accueil: 'Accueil', billetterie: 'Billets et contrôle', information: 'Point info', bars: 'Bars', jardin: 'Jardin des Saveurs', technique: 'Scène et technique', coulisses: 'Coulisses', logistique: 'Logistique', proprete: 'Propreté et tri', photo: 'Photo', demontage: 'Démontage', indifferent: 'Peu importe' };
  // Une envie mène à une ou plusieurs équipes
  var ENVIE_EQUIPE = { accueil: ['accueil'], billetterie: ['accueil'], information: ['accueil', 'exposants'], bars: ['restauration'], jardin: ['exposants'], technique: ['logistique'], coulisses: ['scene'], logistique: ['logistique'], proprete: ['proprete'], photo: [], installation: ['logistique'], demontage: ['logistique'] };
  var JOUR0 = { vendredi: 0, samedi: 1440, dimanche: 2880 };
  var CRENEAUX = { ven_installation: [0, 1440], sam_matin: [1440 + 420, 1440 + 780], sam_apres_midi: [1440 + 780, 1440 + 1080], sam_soir: [1440 + 1080, 2880] };

  var M = null, enCours = null, suite = null, ecouteurs = [], canal = null, minuteur = null;

  // ------------------------------------------------------------------ Lecture
  function donnees(r, tolere) { if (r && r.error) { if (tolere) return []; throw r.error; } return (r && r.data) || []; }
  // Une lecture déjà partie peut dater d'avant le dernier geste : on en refait une juste après, partagée par tous ceux qui attendent
  function lire() {
    if (!enCours) return lireUne();
    return suite || (suite = enCours.catch(function () { /* la suivante dira l'erreur */ }).then(function () { suite = null; return lireUne(); }));
  }
  function lireUne() {
    if (enCours) return enCours;
    enCours = (async function () {
      var c = api.client;
      var r = await Promise.all([
        c.from('personnes').select('*').order('prenom').limit(5000),
        c.from('equipes').select('*').order('ordre').limit(200),
        c.from('postes').select('*').order('ordre').limit(2000),
        c.from('affectations').select('*').limit(10000),
        c.from('accreditations').select('*').limit(10000),
        c.from('personnes_dispos').select('personne_id,jour,debut,fin').limit(20000),
        c.from('personnes_coordonnees').select('personne_id,email,telephone,ville,message').limit(5000),
        c.from('demandes_acces').select('*').eq('espace', 'equipe').order('cree_le').limit(2000),
        c.from('zones').select('code,libelle,couleur').order('ordre').limit(100)
      ]);
      var m = { personnes: donnees(r[0]), equipes: donnees(r[1]), postes: donnees(r[2]), affectations: donnees(r[3]), accreditations: donnees(r[4], true), dispos: {}, coord: {}, demandes: donnees(r[7], true), zones: donnees(r[8], true), ip: {}, ie: {}, ipo: {}, aff: {}, tenu: {}, acc: {} };
      // À l'entrée, un compte « Accueil » ne lit que la liste des pass, jamais les fiches de l'équipe
      if (!m.accreditations.length && !m.personnes.length) {
        var ac = await c.rpc('accueil_lire');
        if (!ac.error) { m.accueil = true; m.accreditations = ((ac.data || {}).personnes || []).filter(function (l) { return l.genre === 'accreditation'; }).map(function (l) { return { id: l.id, type: l.categorie, nom: l.nom, structure: l.structure, role: l.role, zones: l.zones, arrive_le: l.present_le, source: '', source_id: '', retiree_le: null }; }); }
      }
      donnees(r[5], true).forEach(function (d) { (m.dispos[d.personne_id] = m.dispos[d.personne_id] || []).push(d); });
      donnees(r[6], true).forEach(function (k) { m.coord[k.personne_id] = k; });
      m.personnes.forEach(function (p) { m.ip[p.id] = p; }); m.equipes.forEach(function (e) { m.ie[e.id] = e; }); m.postes.forEach(function (p) { m.ipo[p.id] = p; });
      m.affectations.forEach(function (a) { (m.aff[a.personne_id] = m.aff[a.personne_id] || []).push(a); (m.tenu[a.poste_id] = m.tenu[a.poste_id] || []).push(a); });
      m.accreditations.forEach(function (a) { if (a.source === 'equipes' && !a.retiree_le) m.acc[a.source_id] = a; });
      M = m; attente().forEach(marquer); pastilles(); return m;
    })();
    enCours.then(function () { enCours = null; }, function () { enCours = null; });
    return enCours;
  }
  // Temps réel : un seul canal pour tous les écrans, une relecture au plus toutes les 250 ms
  function relire() { clearTimeout(minuteur); minuteur = setTimeout(function () { lire().then(function () { ecouteurs.slice().forEach(function (f) { f(M); }); }).catch(function () { /* réseau coupé : on garde le dernier état */ }); }, 250); }
  function ecouter(fn) {
    ecouteurs.push(fn);
    if (!canal && api && api.client && api.client.channel) {
      canal = api.client.channel('qg-equipe');
      ['personnes', 'equipes', 'postes', 'affectations', 'accreditations', 'demandes_acces', 'personnes_dispos'].forEach(function (t) { canal.on('postgres_changes', { event: '*', schema: 'public', table: t }, relire); });
      canal.subscribe();
    }
    return function () { ecouteurs = ecouteurs.filter(function (f) { return f !== fn; }); if (!ecouteurs.length && canal) { api.client.removeChannel(canal); canal = null; } };
  }
  function pastilles() {
    if (!(window.QG && window.QG.pastille && M)) return;
    var n = candidatures().filter(function (c) { return c.statut === 'candidat'; }).length, s = sansPoste().length;
    window.QG.pastille('benevoles', n, pluriel(n, 'candidature') + ' à décider');
    window.QG.pastille('organigramme', s, pluriel(s, 'personne') + ' sans poste');
  }

  // ------------------------------------------------------------------ Repères
  function personne(id) { return M && M.ip[id]; }
  function poste(id) { return M && M.ipo[id]; }
  function equipe(id) { return M && M.ie[id]; }
  function nom(p) { return p ? [p.prenom, p.nom].filter(Boolean).join(' ') : ''; }
  function style(e) { return PASS.equipe(e ? e.code : ''); }
  function nomEquipe(e) { return e ? e.nom : 'Sans équipe'; }
  function min(t) { var m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? +m[1] * 60 + +m[2] : 0; }
  function plage(po) { var a = min(po.debut), b = min(po.fin); return [JOUR0[po.jour] + a, JOUR0[po.jour] + b + (b <= a ? 1440 : 0)]; }
  function croise(a, b) { return a[0] < b[1] && b[0] < a[1]; }
  function reunir(L) { var R = []; L.slice().sort(function (a, b) { return a[0] - b[0]; }).forEach(function (x) { var d = R[R.length - 1]; if (d && x[0] <= d[1]) d[1] = Math.max(d[1], x[1]); else R.push(x.slice()); }); return R; }
  function plageDispo(d) { var j = Math.round((Date.UTC(+d.jour.slice(0, 4), +d.jour.slice(5, 7) - 1, +d.jour.slice(8, 10)) - Date.UTC(2027, 3, 16)) / 864e5) * 1440, a = min(d.debut), b = min(d.fin); return [j + a, j + b + (b <= a ? 1440 : 0)]; }
  function service(po) { var x = plage(po); if (po.jour === 'vendredi') return 'montage'; if (x[0] >= 1440 + 1310) return 'demontage'; return (x[0] + x[1]) / 2 < 1440 + 990 ? 'jour' : 'soir'; }
  // Une place de bénévole ? postes.pour le dit ; tant que la colonne n'existe pas, on écarte les postes tenus par des pros
  function benevole(po) { return po.pour ? po.pour === 'benevole' : !/event manager|régie générale|pc organisation/i.test(po.nom || ''); }
  function tenus(po) { return (M.tenu[po.id] || []).filter(function (a) { return M.ip[a.personne_id]; }); }
  function libres(po) { return Math.max(0, (Number(po.besoin) || 0) - tenus(po).length); }
  function postesDe(p) { return (M.aff[p.id] || []).map(function (a) { return { a: a, po: M.ipo[a.poste_id] }; }).filter(function (x) { return x.po; }).sort(function (a, b) { return plage(a.po)[0] - plage(b.po)[0]; }); }
  function sansPoste() { return M.personnes.filter(function (p) { return p.statut === 'accepte' && p.type === 'benevole' && !(M.aff[p.id] || []).length; }); }
  function quand(po, bref) { return (bref ? { vendredi: 'ven.', samedi: 'sam.', dimanche: 'dim.' }[po.jour] : po.jour) + ' ' + PASS.plage(po); }
  function accreditation(p) { return M.acc[p.id] || null; }
  function dirige(p) { return M.equipes.filter(function (e) { return e.responsable_id === p.id; })[0] || null; }

  // Les disponibilités d'une personne ou d'une candidature, en minutes depuis le vendredi 0 h
  function dispos(c) {
    var L = (c.dispos || M.dispos[c.id] || []).filter(function (d) { return d.jour >= '2027-04-16'; }).map(plageDispo);
    if (!L.length) L = (c.creneaux || []).map(function (k) { return CRENEAUX[k]; }).filter(Boolean);
    return reunir(L);
  }
  function couvre(D, x) { return D.some(function (d) { return d[0] <= x[0] && d[1] >= x[1]; }); }
  // libre à ce moment, prise ailleurs, hors de ses disponibilités, ou on ne sait pas
  function dispo(c, po) {
    var x = plage(po), P = c.id && M.ip[c.id] ? postesDe(c) : [];
    if (P.some(function (y) { return y.po.id === po.id; })) return 'place';
    if (P.some(function (y) { return croise(plage(y.po), x); })) return 'occupe';
    var D = dispos(c); if (!D.length) return 'inconnu';
    return couvre(D, x) ? 'dispo' : 'hors';
  }
  // Durée d'une journée de bénévole, ce poste compris : 6 heures au plus le samedi (décision du 28/12/2026), 10 heures au plus le vendredi du montage (guide du ministère du Travail)
  function maxJour(po) { return po.jour === 'samedi' ? 360 : 600; }
  function duree(po) { var x = plage(po); return x[1] - x[0]; }
  function minutesJour(c, po) {
    var J = Math.floor(plage(po)[0] / 1440);
    return duree(po) + (c.id && M.ip[c.id] ? postesDe(c) : []).reduce(function (t, y) { return t + (y.po.id !== po.id && Math.floor(plage(y.po)[0] / 1440) === J ? duree(y.po) : 0); }, 0);
  }
  function tropLong(po) { return benevole(po) && duree(po) > maxJour(po); }
  function envies(c) { var e = {}; (c.missions || []).forEach(function (m) { (ENVIE_EQUIPE[m] || []).forEach(function (k) { e[k] = 1; }); }); return e; }

  // ------------------------------------------------------------------ Candidatures : une seule liste, d'où qu'elles viennent
  function candidatures() {
    if (!M) return [];
    var parMail = {}; Object.keys(M.coord).forEach(function (id) { if (M.coord[id].email) parMail[M.coord[id].email.toLowerCase()] = M.ip[id]; });
    var L = M.demandes.filter(function (d) { return d.statut === 'nouvelle'; }).map(function (d) {
      var x = d.details || {};
      return { cle: 'd-' + d.id, demande: d.id, id: null, prenom: d.prenom || String(d.email).split('@')[0], nom: d.nom, email: d.email, telephone: x.telephone, ville: x.ville, mot: d.message, dispos: x.dispos || [], creneaux: [], missions: x.missions || [], majeur: x.majeur === undefined ? null : x.majeur, experience: x.experience, le: d.cree_le, statut: 'candidat', deja: parMail[String(d.email).toLowerCase()] || null };
    });
    M.personnes.forEach(function (p) {
      if (p.statut !== 'candidat' && p.statut !== 'en_attente') return;
      var k = M.coord[p.id] || {};
      L.push({ cle: 'p-' + p.id, demande: null, id: p.id, prenom: p.prenom, nom: p.nom, email: k.email, telephone: k.telephone, ville: k.ville, mot: k.message, dispos: M.dispos[p.id] || [], creneaux: p.creneaux, missions: p.missions || [], majeur: p.majeur, experience: p.experience, le: p.cree_le, statut: p.statut, type: p.type, deja: null });
    });
    return L.sort(function (a, b) { return (a.statut === b.statut ? 0 : a.statut === 'candidat' ? -1 : 1) || String(a.le).localeCompare(String(b.le)); });
  }

  // ------------------------------------------------------------------ Le conseil : une réponse, une raison
  // Les postes possibles, le plus utile d'abord : ce qui manque, puis l'envie, puis le poste clé
  function meilleurs(c, max) {
    var E = envies(c), egal = (c.missions || []).indexOf('indifferent') >= 0 || !(c.missions || []).length;
    return M.postes.filter(function (po) { return benevole(po) && libres(po) > 0 && dispo(c, po) === 'dispo' && minutesJour(c, po) <= maxJour(po); }).map(function (po) {
      var e = equipe(po.equipe_id), n = libres(po), voulu = !!(e && E[e.code]) && !((c.missions || []).length === 1 && c.missions[0] === 'demontage' && service(po) !== 'demontage');
      return { po: po, n: n, voulu: voulu, score: n / po.besoin * 30 + Math.min(n, 4) * 6 + (voulu ? 34 : egal ? 12 : 0) + (po.cle ? 14 : 0) + (c.equipe_id && c.equipe_id === po.equipe_id ? 16 : 0) };
    }).sort(function (a, b) { return b.score - a.score; }).slice(0, max || 3);
  }
  function conseil(c) {
    if (c.deja && /^(accepte|candidat|en_attente)$/.test(c.deja.statut)) return { avis: 'deja', raison: c.deja.statut === 'accepte' ? 'Cette adresse est celle de ' + nom(c.deja) + ', qui est dans l’équipe.' : nom(c.deja) + ' a déjà une candidature avec cette adresse.', postes: [] };
    if (c.majeur === false && (!c.type || c.type === 'benevole')) return { avis: 'non', raison: 'L’équipe est réservée aux personnes majeures.', postes: [] };
    if (!dispos(c).length) return { avis: 'plus_tard', raison: 'Il manque ses disponibilités.', postes: [] };
    var P = meilleurs(c, 3);
    if (!P.length) return { avis: 'plus_tard', raison: 'Toutes les places sont prises aux moments indiqués.', postes: [] };
    if (c.majeur !== true && (!c.type || c.type === 'benevole')) return { avis: 'plus_tard', raison: 'Son âge n’est pas confirmé.', postes: P };
    var b = P[0];
    return { avis: 'oui', raison: 'Il manque ' + pluriel(b.n, 'personne') + ' à ce poste' + (b.voulu ? ', et c’est son envie.' : '.'), postes: P };
  }
  // Pour une place vide : qui convient le mieux ? Les personnes sans poste passent devant.
  function pourPoste(po) {
    var e = equipe(po.equipe_id);
    return M.personnes.filter(function (p) { return p.statut === 'accepte' && (benevole(po) ? p.type === 'benevole' : p.type !== 'benevole'); }).map(function (p) {
      var d = dispo(p, po), E = envies(p), P = postesDe(p), jour = minutesJour(p, po), trop = benevole(po) && jour > maxJour(po);
      return { p: p, d: d, voulu: !!(e && E[e.code]), sans: !P.length, trop: trop, heures: Math.round(jour / 60), score: (d === 'dispo' ? 100 : d === 'inconnu' ? 40 : 0) + (P.length ? 0 : 30) + (e && E[e.code] ? 20 : 0) + (p.equipe_id === po.equipe_id ? 15 : 0) - P.length * 8 - (trop ? 60 : 0) };
    }).filter(function (x2) { return x2.d === 'dispo' || x2.d === 'inconnu'; }).sort(function (a, b) { return b.score - a.score; });
  }

  // ------------------------------------------------------------------ Le pass et la prochaine étape
  function chefDe(p) { var e = equipe(p.equipe_id), r = e && M.ip[e.responsable_id]; if (!r || r.id === p.id) return e && e.canal ? { prenom: 'Régie', telephone: '', canal: e.canal } : null; return { prenom: r.prenom, telephone: (M.coord[r.id] || {}).telephone || '', canal: e.canal || '' }; }
  function heureDe(d) { var x = new Date(d); return x.getHours() + ' h' + (x.getMinutes() ? ' ' + String(x.getMinutes()).padStart(2, '0') : ''); }
  function pass(p) {
    var e = equipe(p.equipe_id), a = accreditation(p), L = postesDe(p);
    return { prenom: p.prenom, nom: p.nom, type: p.type === 'benevole' ? 'benevole' : 'equipe', equipe: e ? e.code : '', equipe_nom: e ? e.nom : '', poste: !L.length && dirige(p) ? 'Responsable de l’équipe' : '', services: L.map(function (x) { return { jour: x.po.jour, debut: x.po.debut, fin: x.po.fin, nom: x.po.nom, lieu: x.po.lieu }; }), zones: a && a.zones && a.zones.length ? a.zones : ['public'], code: a ? PASS.code(a.id) : '', chef: chefDe(p), urgence: (function (g) { return 'la régie' + (g && g.canal ? ', radio ' + g.canal.toLowerCase() : ''); })(M.equipes.filter(function (x) { return x.code === 'regie'; })[0]), repas: repas(L), statut: arrive(a) && (jourJ() === 'vendredi' || jourJ() === 'samedi') ? 'sur_place' : '', arrive: a && a.arrive_le ? heureDe(a.arrive_le) : '' };
  }
  function repas(L) { var d = {}; L.forEach(function (x) { d[service(x.po)] = 1; }); var R = []; if (d.montage) R.push('vendredi 12 h'); if (d.jour) R.push('samedi midi'); if (d.soir || d.demontage) R.push('samedi 18 h 30'); return R.length ? R.join(', ') + ', à l’espace bénévoles' : ''; }
  function parCode(code) { var a = M.accreditations.filter(function (x) { return PASS.code(x.id) === code; })[0]; return a || null; }
  // Un pass s'imprime quand la personne a son poste (ou dirige, ou fait partie du bureau et du comité), et de nouveau si un poste change
  function aImprimer(p) { var a = accreditation(p); if (!a || (p.type === 'benevole' && !(M.aff[p.id] || []).length)) return false; if (!a.imprime_le) return true; if (a.imprime_contenu) return a.imprime_contenu !== contenuPass(p); return (M.aff[p.id] || []).some(function (x) { return x.cree_le > a.imprime_le || (M.ipo[x.poste_id] || {}).maj_le > a.imprime_le; }); }
  // Le même texte que droits.pass_contenu dans la base : l'équipe, puis chaque poste avec son heure et son lieu
  function contenuPass(p) { return (p.equipe_id || '') + postesDe(p).map(function (x) { return x.po; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; }).map(function (po) { return ';' + [po.id, po.jour, po.debut.slice(0, 5), po.fin.slice(0, 5), po.nom, po.lieu || ''].join('|'); }).join(''); }
  // Une journée du festival finit à 5 h du matin : à minuit et demi, l'équipe qui démonte travaille encore « samedi »
  function jourDe(t) { var d = new Date(new Date(t).getTime() - 5 * 36e5), i = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); return i === '2027-04-16' ? 'vendredi' : i === '2027-04-17' ? 'samedi' : i > '2027-04-17' ? 'apres' : ''; }
  function jourJ() { return jourDe(maintenant()); }
  // Arrivé aujourd'hui ? Quelqu'un qui a monté le vendredi repasse au contrôle le samedi : son arrivée de la veille ne compte pas
  function arrive(a) { var j = jourJ(); return !a || !a.arrive_le || ((j === 'vendredi' || j === 'samedi') && jourDe(a.arrive_le) !== j) ? '' : a.arrive_le; }
  // Où en est la personne, et le geste suivant : c'est ce que fait le tour de cou quand on tire
  function etape(p) {
    var a = accreditation(p), L = postesDe(p), j = jourJ();
    if (p.statut === 'candidat' || p.statut === 'en_attente') return { cle: 'decider', etat: 'Attend ta réponse', geste: 'Décider' };
    if (p.statut !== 'accepte') return { cle: 'non', etat: 'N’est pas dans l’équipe', geste: 'Voir la fiche' };
    if (j === 'apres' && a && a.arrive_le) return { cle: 'merci', etat: 'A fait partie de l’équipe', geste: 'Dire merci' };
    if (arrive(a)) return { cle: 'present', etat: 'Sur place depuis ' + heureDe(a.arrive_le), geste: 'Ouvrir sa fiche' };
    if (!L.length && p.type === 'benevole') return { cle: 'placer', etat: 'N’a pas encore de poste', geste: 'Choisir son poste' };
    if (j === 'vendredi' || j === 'samedi') return { cle: 'pointer', etat: L.length ? 'On l’attend ' + quand((L.filter(function (x) { return x.po.jour === j; })[0] || L[0]).po) : 'On l’attend', geste: 'Noter son arrivée' };
    if (aImprimer(p)) return { cle: 'imprimer', etat: 'Pass prêt, à imprimer', geste: 'Imprimer son pass' };
    return { cle: 'pret', etat: 'Tout est prêt', geste: 'Ouvrir sa fiche' };
  }

  // ------------------------------------------------------------------ Les gestes (un seul endroit pour toutes les écritures)
  function absente(e) { return e && (e.code === 'PGRST202' || e.code === '42883' || /could not find the function/i.test(e.message || '')); }
  async function rpc(n, a) { var r = await api.client.rpc(n, a || {}); if (r.error) throw r.error; return r.data; }
  function dit(e) { var m = (e && e.message) || ''; return /fetch|network|load failed/i.test(m) ? 'Pas de connexion. Rien n’a été enregistré.' : m && m.length < 220 && !/violates|constraint|syntax|permission denied/i.test(m) ? m : 'La base a refusé. Rien n’a changé.'; }
  async function decider(c, decision, o) {
    o = o || {};
    var r;
    try { r = await rpc('equipe_decider', { p_demande: c.demande || null, p_personne: c.id || null, p_decision: decision, p_poste: o.poste || null, p_equipe: null, p_type: o.type || null, p_majeur: o.majeur === undefined ? null : o.majeur }); }
    catch (e) { if (!absente(e)) throw e; r = await parAnciennes(c, decision, o); }
    await lire(); return r;
  }
  // Tant que la migration « une seule décision » n'est pas passée : les fonctions déjà en ligne, l'une après l'autre
  async function parAnciennes(c, decision, o) {
    var id = c.id, statut = { oui: 'accepte', plus_tard: 'en_attente', non: 'refuse', annuler: 'candidat' }[decision], r = { decision: decision };
    var deja = c.demande && c.deja && c.deja.statut === 'accepte';
    if (deja && decision !== 'ranger' && decision !== 'oui') throw new Error('Cette personne est déjà dans l’équipe : range sa demande, ou retire-la depuis sa fiche.');
    if (c.demande && decision === 'non') { await rpc('espace_acces_refuser', { p_demande: c.demande }); return r; }
    if (decision === 'ranger' || deja) { r.personne = (await rpc('espace_acces_valider', { p_demande: c.demande, p_cible: null, p_type: null })).cible; return r; }
    if (c.demande) {
      id = (await rpc('espace_acces_valider', { p_demande: c.demande, p_cible: null, p_type: o.type || 'benevole' })).cible;
      var u = await api.client.from('personnes').update({ majeur: o.majeur === undefined ? c.majeur : o.majeur, missions: c.missions || [] }).eq('id', id); if (u.error) throw u.error;
      if ((c.dispos || []).length) { var i = await api.client.from('personnes_dispos').insert(c.dispos.map(function (d) { return { personne_id: id, jour: d.jour, debut: d.debut, fin: d.fin }; })); if (i.error) throw i.error; }
    }
    else if (o.majeur === true) { var v = await api.client.from('personnes').update({ majeur: true }).eq('id', id); if (v.error) throw v.error; }
    await rpc('benevole_decider', { p_personne: id, p_statut: statut }); r.personne = id;
    if (decision === 'oui' && o.poste) r.affectation = await rpc('equipes_affecter', { p_poste: o.poste, p_personne: id });
    return r;
  }
  async function placer(poId, pId) { var r = await rpc('equipes_affecter', { p_poste: poId, p_personne: pId }); await lire(); return r; }
  // Un poste trop long devient deux postes qui se suivent ; les personnes déjà placées gardent la première moitié
  async function couper(poId) {
    var po = M.ipo[poId], x = plage(po), r, mi = Math.round((x[0] + (x[1] - x[0]) / 2) / 30) * 30 % 1440, h = String(Math.floor(mi / 60)).padStart(2, '0') + ':' + String(mi % 60).padStart(2, '0') + ':00', c = api.client;
    try { r = await rpc('poste_couper', { p_poste: poId, p_heure: h }); await lire(); return r; } catch (e) { if (!absente(e)) throw e; }
    // Fonction pas encore en base : deux écritures, et la seconde ratée annule la première
    var neuf = {}; ['equipe_id', 'espace', 'lieu', 'jour', 'fin', 'besoin', 'cle', 'mission', 'materiel', 'ordre', 'pour'].forEach(function (k) { if (po[k] !== undefined) neuf[k] = po[k]; });
    r = await c.from('postes').insert(Object.assign(neuf, { nom: po.nom + ', deuxième moitié', debut: h })).select('id').single(); if (r.error) throw r.error;
    var u = await c.from('postes').update({ fin: h }).eq('id', poId).select('id');
    if (u.error || !(u.data || []).length) { await c.from('postes').delete().eq('id', r.data.id); throw u.error || new Error('Ce poste n’a pas pu être coupé. Rien n’a changé.'); }
    await lire(); return r.data;
  }
  async function retirer(affId) { var r = await rpc('equipes_retirer', { p_affectation: affId }); await lire(); return r; }
  // Le scan : présent pour tous ses postes du jour. Sans réseau, l'arrivée est gardée sur cet appareil et part au retour d'internet.
  // Sans la migration « scan = présence », on pointe aussi chaque poste d'ici.
  var FILE = 'flore-pass-attente', videEnCours = false;
  function attente() { try { return JSON.parse(localStorage.getItem(FILE)) || []; } catch (e) { return []; } }
  function garder(L) { try { if (L.length) localStorage.setItem(FILE, JSON.stringify(L)); else localStorage.removeItem(FILE); } catch (e) { /* stockage refusé */ } }
  function coupure(e) { return navigator.onLine === false || /fetch|network|load failed|connexion/i.test((e && e.message) || ''); }
  // Un vrai refus de la base (pass inconnu, personne retirée). Une connexion expirée ou une panne du serveur n'en est pas un : le geste reste gardé.
  function refusee(e) { return !!e && /^(P0001|P0002|22023|23514)$/.test(e.code || ''); }
  function marquer(g) {
    var j = g.p_le ? jourDe(g.p_le) : jourJ();
    M.accreditations.forEach(function (a) { if (a.id !== g.p_id) return; a.arrive_le = g.p_arrive ? g.p_le : null; (M.aff[a.source_id] || []).forEach(function (x) { if ((M.ipo[x.poste_id] || {}).jour === j) x.arrive_le = a.arrive_le; }); });
  }
  // Un réseau qui traîne ne bloque jamais l'entrée : après 6 secondes, le geste est gardé ici et repart avec le même identifiant
  function delai(p, ms) { return Promise.race([p, new Promise(function (_, non) { setTimeout(function () { non(new Error('network timeout')); }, ms || 6000); })]); }
  async function pointerPostes(accId, oui) {
    var a = M.accreditations.filter(function (x) { return x.id === accId; })[0], j = jourJ();
    if (!a || a.source !== 'equipes') return;
    var L = (M.aff[a.source_id] || []).filter(function (x) { var po = M.ipo[x.poste_id]; return po && po.jour === j && !x.arrive_le === oui; });
    for (var i = 0; i < L.length; i++) await rpc('benevole_pointer', { p_affectation: L[i].id, p_arrive: oui });
  }
  async function pointer(accId, oui) {
    var g = { p_id: accId, p_arrive: oui !== false, p_pointage: crypto.randomUUID(), p_le: oui !== false ? maintenant().toISOString() : null }, r;
    // Des gestes attendent déjà : celui-ci passe après eux, l'ordre reste juste
    if (attente().length) { garder(attente().concat(g)); marquer(g); vider(); return { hors_ligne: true }; }
    try { r = await delai(rpc('accreditation_pointer', g)); if (!(r && r.postes)) await pointerPostes(accId, g.p_arrive); }
    catch (e) { if (!coupure(e)) throw e; garder(attente().concat(g)); marquer(g); return { hors_ligne: true }; }
    marquer(g); relire(); return r;
  }
  async function vider() {
    if (videEnCours || !attente().length) return; videEnCours = true;
    try {
      while (attente().length) {
        var g = attente()[0], r = { postes: [] };
        try { r = await delai(rpc('accreditation_pointer', g)); } catch (e) { if (!refusee(e)) throw e; toast('Une arrivée a été refusée : ' + dit(e), 'erreur'); }
        garder(attente().slice(1)); if (!(r && r.postes)) { await lire(); await pointerPostes(g.p_id, g.p_arrive); }
      }
      await lire(); toast('Les arrivées gardées ici sont enregistrées.'); ecouteurs.slice().forEach(function (f) { f(M); });
    } catch (e) { /* encore coupé : on réessaiera */ }
    videEnCours = false;
  }
  window.addEventListener('online', vider); setInterval(function () { if (navigator.onLine !== false) vider(); }, 20000);
  // Les informations partent à la date promise (dates écrites dans la base, equipe_effacer). Demandé une fois par jour par qui gère
  // l'équipe ; sans la fonction, rien ne se passe et rien ne s'affiche.
  async function effacer() {
    var j = maintenant().toISOString().slice(0, 10); try { if (localStorage.getItem('flore-equipe-efface') === j) return; } catch (e) { return; }
    try {
      var r = await rpc('equipe_effacer', {}), L = (r && r.photos) || []; localStorage.setItem('flore-equipe-efface', j);
      if (L.length) await api.client.storage.from('personnes').remove(L);
      if (r && r.refus + r.equipe + r.demandes + r.sante > 0) relire();
    } catch (e) { /* fonction absente ou réseau coupé : on redemande à la prochaine ouverture */ }
  }
  async function revient(id, oui) { var r = await api.client.from('personnes').update({ revient: oui }).eq('id', id).select('id'); if (r.error) throw r.error; await lire(); }
  async function imprimes(ids) { try { await rpc('pass_imprime', { p_ids: ids }); } catch (e) { if (!absente(e)) throw e; } await lire(); }

  // ------------------------------------------------------------------ La réponse, écrite d'avance, jamais envoyée d'ici
  function bonjour(p) { var h = maintenant().getHours(); return (h >= 18 ? 'Bonsoir ' : 'Bonjour ') + p + ','; }
  function reponse(c, decision, po) {
    var S = '\n\nL’équipe FLORE Festival';
    if (decision === 'oui') return { objet: 'Tu fais partie de l’équipe FLORE', texte: bonjour(c.prenom) + '\n\nC’est oui : on t’attend dans l’équipe du festival.\n\n' + (po ? 'Ton poste : ' + po.nom + ', ' + (PASS.jour(po.jour) || '').toLowerCase() + ', de ' + PASS.plage(po) + '.\n' : 'On te propose un poste très vite.\n') + 'Ton espace : https://espace.flore-festival.fr/benevole/\nEntre ton adresse e-mail, tu reçois un code. Tu y trouves ton pass, tes horaires et la personne à contacter.\n\nSi ce poste ou cet horaire ne te va pas, réponds simplement à ce mail.\n\nÀ très vite,' + S };
    if (decision === 'plus_tard') return { objet: 'Ta candidature pour FLORE', texte: bonjour(c.prenom) + '\n\nMerci pour ta candidature, elle est bien arrivée.\n\n' + (!dispos(c).length ? 'Pour te proposer un poste, il nous manque une chose : quand peux-tu venir ? Le vendredi 16 avril pour le montage, le samedi en journée, le samedi soir, ou le démontage de 22 h à minuit.' : c.majeur !== true ? 'Une question avant de te répondre : auras-tu 18 ans ou plus le 17 avril 2027 ? L’équipe bénévole est réservée aux personnes majeures.' : 'On prépare les équipes et on revient vers toi dès qu’on a un poste à te proposer.') + '\n\nÀ bientôt,' + S };
    return { objet: 'Ta candidature pour FLORE', texte: bonjour(c.prenom) + '\n\nMerci d’avoir voulu nous aider, ça nous touche.\n\n' + (c.majeur === false ? 'L’équipe bénévole est réservée aux personnes majeures, donc on ne peut pas te proposer de poste cette année.' : 'On ne peut pas te proposer de poste cette année.') + ' On serait heureux de te voir au festival, le samedi 17 avril.\n\nÀ bientôt,' + S };
  }
  function lienMail(c, r) { return c.email ? 'mailto:' + encodeURIComponent(c.email) + '?subject=' + encodeURIComponent(r.objet) + '&body=' + encodeURIComponent(r.texte) : ''; }
  async function copier(t) { try { await navigator.clipboard.writeText(t); toast('Texte copié.'); } catch (e) { toast('La copie est bloquée : sélectionne le texte.', 'erreur'); } }

  // ------------------------------------------------------------------ La fiche commune : la même depuis les quatre écrans
  function aller(u) { if (window.FLORE_ROUTE && window.FLORE_ROUTE.aller) window.FLORE_ROUTE.aller(u); else location.hash = u.replace(/^\//, '#/'); }
  var ficheOuverte = null;
  function htmlFiche(p) {
    var e = equipe(p.equipe_id), L = postesDe(p), k = M.coord[p.id] || {}, s = etape(p), X = p.statut === 'accepte' && p.type === 'benevole' ? meilleurs(p, 3) : [], t = pass(p);
    return '<div class="eq-fiche" data-p="' + esc(p.id) + '"><div class="eq-fiche-h"><button type="button" class="eq-fiche-pass" data-eqf="retourner" aria-label="Retourner le pass">' + PASS.html(t, { trou: false }) + '</button><div><p class="eq-fiche-eq"><i style="background:' + style(e).couleur + '"></i>' + esc(nomEquipe(e)) + '</p><p class="eq-fiche-etat">' + esc(s.etat) + '</p>' +
      (s.cle === 'pret' || s.cle === 'present' || s.cle === 'non' ? '' : '<button type="button" class="ui-btn ui-btn-principal" data-eqf="etape">' + esc(s.geste) + '</button>') +
      (s.cle === 'present' ? '<button type="button" class="ui-btn" data-eqf="depart">Annuler son arrivée</button>' : '') +
      '<p class="eq-fiche-tel">' + (k.telephone ? '<a href="tel:' + esc(k.telephone.replace(/\s/g, '')) + '">' + esc(k.telephone) + '</a>' : '') + (k.email ? '<a href="mailto:' + esc(k.email) + '">' + esc(k.email) + '</a>' : '') + '</p></div></div>' +
      '<section><h3>Ses postes</h3>' + (L.length ? '<ul class="eq-fiche-postes">' + L.map(function (x) { return '<li><span><b>' + esc(x.po.nom) + '</b>' + esc(quand(x.po)) + (x.po.lieu ? '<small>' + esc(x.po.lieu) + '</small>' : '') + '</span><button type="button" class="ui-btn" data-eqf="retirer" data-a="' + esc(x.a.id) + '">Retirer</button></li>'; }).join('') + '</ul>' : '<p class="eq-vide">Aucun poste pour l’instant.</p>') + '</section>' +
      (X.length ? '<section><h3>' + (L.length ? 'Peut aussi faire' : 'Les postes qui lui vont') + '</h3><ul class="eq-fiche-postes">' + X.map(function (x) { return '<li><span><b>' + esc(x.po.nom) + '</b>' + esc(quand(x.po)) + '<small>Il manque ' + pluriel(x.n, 'personne') + (x.voulu ? ', c’est son envie' : '') + '</small></span><button type="button" class="ui-btn" data-eqf="placer" data-po="' + esc(x.po.id) + '">Placer</button></li>'; }).join('') + '</ul></section>' : '') +
      '<p class="eq-fiche-plus"><button type="button" class="eq-lien" data-eqf="complete">Fiche complète : disponibilités, convention, photo</button></p></div>';
  }
  function fiche(id, o) {
    var p = personne(id); if (!p) return;
    ficheOuverte = id;
    var corps = UI.panneau.ouvrir({ titre: nom(p), contenu: htmlFiche(p), fermer: function () { ficheOuverte = null; } });
    var z = corps.querySelector('.eq-fiche'); if (z) lierFiche(z, id, o || {});
  }
  function lierFiche(z, id, o) {
    var verso = false;
    z.addEventListener('click', async function (ev) {
      var b = ev.target.closest('[data-eqf]'); if (!b) return;
      var p = personne(id), k = b.dataset.eqf;
      if (k === 'retourner') { verso = !verso; b.innerHTML = PASS.html(pass(p), { trou: false, face: verso ? 'verso' : 'recto' }); return; }
      if (k === 'complete') { UI.panneau.fermer(); aller('/organigramme/equipes/' + id); return; }
      if (k === 'etape') { UI.panneau.fermer(); return avancer(p); }
      b.disabled = true;
      try {
        if (k === 'placer') { var r = await placer(b.dataset.po, id); toast(nom(p) + ' : ' + poste(b.dataset.po).nom + '.', 'ok', { annuler: function () { retirer(r.id).then(function () { fiche(id, o); }); } }); }
        if (k === 'retirer') { var a = b.dataset.a, x = (M.aff[id] || []).filter(function (y) { return y.id === a; })[0], po = x && x.poste_id; await retirer(a); toast('Poste retiré.', 'ok', { annuler: function () { placer(po, id).then(function () { fiche(id, o); }); } }); }
        if (k === 'depart') { await pointer(accreditation(p).id, false); toast('Arrivée annulée.'); }
        if (ficheOuverte === id) fiche(id, o);
        ecouteurs.slice().forEach(function (f) { f(M); });
      } catch (e) { b.disabled = false; toast(dit(e), 'erreur'); }
    });
  }
  // Le geste suivant, depuis n'importe où : le bouton de la fiche et le tour de cou font la même chose
  async function avancer(p) {
    var s = etape(p);
    if (s.cle === 'decider') return aller('/benevoles/p-' + p.id);
    if (s.cle === 'placer') return aller('/organigramme/postes/' + p.id);
    if (s.cle === 'imprimer') return aller('/pass/imprimer/' + PASS.code(accreditation(p).id));
    if (s.cle === 'merci') return aller('/benevoles/merci');
    if (s.cle === 'pointer') {
      var a = accreditation(p);
      try { await pointer(a.id, true); toast(nom(p) + ' est sur place.', 'ok', { annuler: function () { pointer(a.id, false).then(function () { ecouteurs.slice().forEach(function (f) { f(M); }); }); } }); ecouteurs.slice().forEach(function (f) { f(M); }); } catch (e) { toast(dit(e), 'erreur'); }
      return;
    }
    return fiche(p.id);
  }

  window.FLORE_EQUIPE = {
    lire: lire, relire: relire, ecouter: ecouter, modele: function () { return M; }, maintenant: maintenant, jourJ: jourJ, jourDe: jourDe, arrive: arrive, attente: attente, delai: delai, effacer: effacer, revient: revient,
    esc: esc, norm: norm, toast: toast, pluriel: pluriel, dit: dit, copier: copier, aller: aller,
    SERVICES: SERVICES, MISSIONS: MISSIONS, service: service, plage: plage, croise: croise,
    personne: personne, poste: poste, equipe: equipe, nom: nom, style: style, nomEquipe: nomEquipe, quand: quand, heureDe: heureDe,
    benevole: benevole, tenus: tenus, libres: libres, tropLong: tropLong, maxJour: maxJour, duree: duree, postesDe: postesDe, sansPoste: sansPoste, dispos: dispos, couvre: couvre, dispo: dispo, envies: envies,
    candidatures: candidatures, conseil: conseil, meilleurs: meilleurs, pourPoste: pourPoste,
    accreditation: accreditation, dirige: dirige, pass: pass, parCode: parCode, aImprimer: aImprimer, etape: etape, avancer: avancer,
    decider: decider, placer: placer, couper: couper, retirer: retirer, pointer: pointer, imprimes: imprimes, reponse: reponse, lienMail: lienMail, fiche: fiche
  };
})();
