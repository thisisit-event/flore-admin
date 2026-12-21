// FLORE 2027 · QG · Objet « L'usine des automates » (v4, 21/12 : style refait, demandé par Morgan : plus lisible, plus attractif)
// Tous les robots de FLORE comme un réseau de métro, en trois blocs :
//   - la une : combien de robots tournent, les lignes bloquées, les demandes à valider, le prochain départ ;
//   - la journée des robots : une ligne de métro dont les stations sont les heures du jour, avec chaque départ
//     (fait, bloqué, à venir) et un train « maintenant » ; les navettes (toutes les 2 min, toutes les heures) à part ;
//   - une carte par ligne, rangée selon où elle arrive (Bureau de Morgan, Dashboard, sur place), et son volet.
// Le registre des automates vit dans la base (outils_docs, outil « usine », chemin « automates ») : ce code ne
// contient aucun nom réel. Lecture seule. En démo, aucune requête et des lignes génériques. Classes ob-us-.
(function () {
  'use strict';

  window.FLORE_OBJETS = window.FLORE_OBJETS || {};

  var NS = 'http://www.w3.org/2000/svg';
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var JC = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var MC = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

  var QUAIS = {
    mac: { voie: '1', nom: 'Mac de FLORE', court: 'Mac', ou: 'Tourne sur le Mac de FLORE, même quand personne n’est devant. Le Mac doit être allumé et branché.' },
    claude: { voie: '2', nom: 'Claude, tâches planifiées', court: 'Claude', ou: 'Tâche planifiée de l’app Claude. Si le Mac dort à l’heure prévue, l’app rejoue le dernier passage manqué au réveil.' },
    session: { voie: '3', nom: 'Veilles de la session', court: 'Session', ou: 'Veille de la session de travail : elle tourne tant que la session est ouverte et repart à chaque relance.' },
    base: { voie: '4', nom: 'Base', court: 'Base', ou: 'Déclenché par la base elle-même, à chaque changement.' }
  };
  var HUBS = {
    morgan: { nom: 'Bureau de Morgan', sous: ['Feu vert, décisions', 'et points du jour'], groupe: 'Vers le bureau de Morgan' },
    dashboard: { nom: 'Dashboard', sous: ['À valider,', 'fiches à jour'], groupe: 'Vers le Dashboard' },
    '': { groupe: 'Terminus sur place' }
  };
  var ORDRE_HUBS = ['morgan', 'dashboard', ''];

  // Lignes génériques : démo, ou registre introuvable. Aucun nom réel.
  var GENERIQUES = [
    { id: 'veille-mail', lettre: 'A', nom: 'Veille mail', couleur: '#0F6395', quai: 'session', hub: 'morgan', stations: ['Boîtes mail', 'Tri', 'Brouillon', 'Feu vert de Morgan'], rythme: 'Toutes les 30 min, session ouverte', horaire: { intervalle_s: 1800, session: true }, role: 'Lit les boîtes de FLORE, trie et prépare les brouillons. Rien ne part sans le feu vert de Morgan.' },
    { id: 'envoi-mails', lettre: 'B', nom: 'Envoi des mails', couleur: '#E5457A', quai: 'mac', hub: '', suivi: 'mails_sortants', stations: ['File d’attente', 'Envoi par le Mac', 'Envoyé'], rythme: 'Toutes les 2 min', horaire: { intervalle_s: 120 }, role: 'Envoie depuis contact@ les mails écrits dans le Dashboard et en range une copie dans « Envoyés ».' },
    { id: 'demandes-acces', lettre: 'C', nom: 'Demandes d’accès', couleur: '#7B5CE0', quai: 'session', hub: 'dashboard', suivi: 'demandes_acces', lien: '#/acces', stations: ['Nouvelle demande', 'Vérification', 'À valider dans le Dashboard'], rythme: 'Toutes les 2 min, session ouverte', horaire: { intervalle_s: 120, session: true }, role: 'Repère les nouvelles demandes d’accès aux espaces et les pose dans le Dashboard pour validation.' },
    { id: 'prospection', lettre: 'D', nom: 'Prospection', couleur: '#F08A24', quai: 'claude', hub: 'morgan', stations: ['Cibles', 'Recherche', 'Premiers contacts', 'Point du jour à Morgan'], rythme: 'Tous les jours à 10 h 30 et 15 h 30', horaire: { cron: '30 10,15 * * *' }, role: 'Cherche de nouveaux partenaires et médias, prend contact, fait le point du jour.' },
    { id: 'reponses', lettre: 'E', nom: 'Réponses', couleur: '#17A07A', quai: 'claude', hub: 'dashboard', stations: ['Messages', 'Tri', 'Réponse', 'Fiche à jour'], rythme: 'Toutes les heures de 9 h à 19 h, en semaine', horaire: { cron: '0 9-19 * * 1-5' }, role: 'Lit les réponses reçues, répond quand c’est simple et met la fiche à jour.' },
    { id: 'pieces', lettre: 'F', nom: 'Pièces des exposants', couleur: '#2BA7DF', quai: 'claude', hub: 'morgan', stations: ['Pièces déposées', 'Lecture', 'Conforme ou à refaire', 'Doutes à Morgan'], rythme: 'Tous les jours à 8 h 20 et 17 h 20', horaire: { cron: '20 8,17 * * *' }, role: 'Lit les pièces déposées, valide ce qui est conforme et laisse les doutes à Morgan.' },
    { id: 'lundi', lettre: 'G', nom: 'Point du lundi', couleur: '#C9950C', quai: 'claude', hub: 'morgan', stations: ['Chiffres', 'Analyse', 'Plan de la semaine', 'Décisions de Morgan'], rythme: 'Le lundi à 7 h 30', horaire: { cron: '30 7 * * 1' }, role: 'Chaque lundi : les chiffres, l’analyse et le plan de la semaine.' },
    { id: 'publication', lettre: 'H', nom: 'Publications programmées', couleur: '#7C9A0F', quai: 'mac', hub: '', stations: ['Programmée', 'Fenêtre horaire', 'Publiée'], rythme: 'Une par jour au plus', horaire: { cron: '0 18 * * *' }, role: 'Publie le post programmé à son heure, jamais plus d’un par jour.' }
  ];

  /* ---------- outils ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function f(n) { return Math.round(n * 10) / 10; }
  function deux(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(d) { return deux(d.getHours()) + ':' + deux(d.getMinutes()); }
  function heure(d) { return d.getHours() + ' h' + (d.getMinutes() ? ' ' + deux(d.getMinutes()) : ''); }
  function mouvementReduit() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function ecartJours(d, now) {
    var a = new Date(now.getFullYear(), now.getMonth(), now.getDate()), b = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return Math.round((b - a) / 864e5);
  }
  function jourCourt(d, now) {
    var n = ecartJours(d, now);
    if (n === 0) return 'aujourd’hui';
    if (n === 1) return 'demain';
    if (n === -1) return 'hier';
    return JC[d.getDay()] + ' ' + d.getDate() + ' ' + MC[d.getMonth()];
  }
  function jourLong(d, now) {
    var n = ecartJours(d, now);
    if (n === 0) return 'aujourd’hui';
    if (n === 1) return 'demain';
    if (n === -1) return 'hier';
    return JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()];
  }
  function quand(d, now) { return jourLong(d, now) + ' à ' + heure(d); }
  function dans(ms) {
    var m = Math.max(1, Math.round(ms / 60000));
    if (m < 60) return 'dans ' + m + ' min';
    var h = Math.floor(m / 60), r = m % 60;
    if (h < 24) return 'dans ' + h + ' h' + (r ? ' ' + deux(r) : '');
    var j = Math.round(h / 24);
    return 'dans ' + j + (j > 1 ? ' jours' : ' jour');
  }
  function ilya(d, now) {
    var s = Math.max(0, Math.round((now - d) / 1000));
    if (s < 60) return 'à l’instant';
    var m = Math.round(s / 60);
    if (m < 60) return 'il y a ' + m + ' min';
    var h = Math.round(m / 60);
    if (h < 24) return 'il y a ' + h + ' h';
    return jourCourt(d, now) + ' à ' + heure(d);
  }
  function pluriel(n, un, plus) { return n + ' ' + (n > 1 ? plus : un); }

  /* ---------- horaires : cron, intervalles, dates ---------- */
  function champ(txt, min, max) {
    var ok = {};
    String(txt).split(',').forEach(function (part) {
      var m = part.split('/'), pas = m[1] ? Math.max(1, parseInt(m[1], 10)) : 1, a = min, b = max;
      if (m[0] !== '*') { var r = m[0].split('-'); a = parseInt(r[0], 10); b = r[1] != null ? parseInt(r[1], 10) : (m[1] ? max : a); }
      for (var v = a; v <= b; v += pas) ok[v] = true;
    });
    return ok;
  }
  function lireCron(expr) {
    var p = String(expr || '').trim().split(/\s+/);
    if (p.length !== 5) return null;
    var c = { mi: champ(p[0], 0, 59), h: champ(p[1], 0, 23), dm: champ(p[2], 1, 31), mo: champ(p[3], 1, 12), dw: champ(p[4].replace(/7/g, '0'), 0, 6), dmE: p[2] === '*', dwE: p[4] === '*' };
    var num = function (o) { return Object.keys(o).map(Number).sort(function (a, b) { return a - b; }); };
    c.min = num(c.mi); c.heures = num(c.h);
    return c;
  }
  function jourOk(c, d) {
    if (!c.mo[d.getMonth() + 1]) return false;
    var a = !!c.dm[d.getDate()], b = !!c.dw[d.getDay()];
    if (c.dmE && c.dwE) return true;
    if (c.dmE) return b;
    if (c.dwE) return a;
    return a || b;
  }
  function cronSuivants(expr, depuis, n, jours) {
    var c = lireCron(expr), res = [];
    if (!c) return res;
    for (var k = 0; k <= (jours || 62) && res.length < n; k++) {
      var d = new Date(depuis.getFullYear(), depuis.getMonth(), depuis.getDate() + k);
      if (!jourOk(c, d)) continue;
      for (var i = 0; i < c.heures.length && res.length < n; i++) {
        for (var m = 0; m < c.min.length && res.length < n; m++) {
          var t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), c.heures[i], c.min[m]);
          if (t > depuis) res.push(t);
        }
      }
    }
    return res;
  }
  function continu(L) { return !!(L.horaire && L.horaire.intervalle_s); }
  function frequence(L) {
    var s = L.horaire && L.horaire.intervalle_s;
    if (!s) return '';
    return s < 3600 ? 'toutes les ' + Math.round(s / 60) + ' min' : 'toutes les ' + Math.round(s / 3600) + ' h';
  }
  // Prochains départs d'une ligne : [{ date, vers, essais, fin, rattrapage }]
  function departs(L, now, n) {
    var h = L.horaire || {}, t = now.getTime(), out = [];
    if (L.actif === false) return out;
    if (h.intervalle_s) {
      var p = h.intervalle_s * 1000, d0 = Math.ceil((t + 1000) / p) * p;
      for (var i = 0; i < n; i++) out.push({ date: new Date(d0 + i * p) });
      return out;
    }
    if (h.cron) {
      out = cronSuivants(h.cron, now, n, 62).map(function (d) { return { date: d }; });
      // L'app décale chaque passage de quelques minutes : on affiche l'heure annoncée quand on la connaît
      if (L.prochain && out[0]) {
        var pr = new Date(L.prochain);
        if (pr > now && Math.abs(pr - out[0].date) < 30 * 60000) out[0] = { date: pr, vers: true };
      }
      return out;
    }
    if (h.dates) {
      var ds = h.dates.map(function (x) { return new Date(x); }).filter(function (d) { return !isNaN(d); }).sort(function (a, b) { return a - b; });
      if (h.essais) {
        // Plusieurs essais par jour : le premier qui tourne fait le travail, les suivants rattrapent un Mac endormi
        var jours = {}, cles = [];
        ds.forEach(function (d) { var k = d.toDateString(); if (!jours[k]) { jours[k] = []; cles.push(k); } jours[k].push(d); });
        cles.forEach(function (k) {
          var l = jours[k], suiv = l.filter(function (d) { return d > now; })[0];
          if (!suiv) return;
          var fait = (L.passages || []).some(function (x) { var q = new Date(x.le); return x.ok && q.toDateString() === k && q >= new Date(l[0].getTime() - 15 * 60000); });
          if (fait) return;
          out.push({ date: suiv, essais: l.length, fin: l[l.length - 1], rattrapage: suiv !== l[0] });
        });
      } else out = ds.filter(function (d) { return d > now; }).map(function (d) { return { date: d }; });
      return out.slice(0, n);
    }
    return out;
  }

  /* ---------- données ---------- */
  function normaliser(L, i) {
    var l = {};
    Object.keys(L).forEach(function (k) { l[k] = L[k]; });
    l.id = String(l.id || ('l' + i));
    l.lettre = String(l.lettre || String.fromCharCode(65 + i)).slice(0, 2);
    l.nom = String(l.nom || 'Automate');
    l.couleur = /^#[0-9a-f]{6}$/i.test(l.couleur || '') ? l.couleur : '#5D6B82';
    l.quai = QUAIS[l.quai] ? l.quai : 'claude';
    l.hub = HUBS[l.hub || ''] ? (l.hub || '') : '';
    l.stations = Array.isArray(l.stations) && l.stations.length > 1 ? l.stations.map(String).slice(0, 6) : ['Départ', 'Arrivée'];
    l.passages = Array.isArray(l.passages) ? l.passages.filter(function (p) { return p && !isNaN(new Date(p.le)); }) : [];
    l.passages.sort(function (a, b) { return new Date(b.le) - new Date(a.le); });
    l.horaire = l.horaire || {};
    return l;
  }
  function trier(lignes) {
    return lignes.slice().sort(function (a, b) {
      return (ORDRE_HUBS.indexOf(a.hub) - ORDRE_HUBS.indexOf(b.hub)) || ((a.ordre || 99) - (b.ordre || 99)) || a.lettre.localeCompare(b.lettre);
    });
  }
  function donneesDemo(now) {
    var t = now.getTime(), H = 36e5;
    var mails = [
      [0.3, 'a_envoyer', 'acces'], [2.2, 'envoye', 'acces'], [3.4, 'echec', 'presse', 'Boîte du destinataire pleine'],
      [5.1, 'envoye', 'benevole'], [9, 'envoye', 'acces'], [20, 'envoye', 'club'], [30, 'envoye', 'presse'], [47, 'envoye', 'benevole'],
      [52, 'envoye', 'acces'], [70, 'envoye', 'club'], [96, 'envoye', 'acces'], [120, 'envoye', 'benevole'], [150, 'annule', 'acces']
    ].map(function (m, i) {
      var cree = new Date(t - m[0] * H);
      return { id: 'demo-m' + i, statut: m[1], source: m[2], erreur: m[3] || null, cree_le: cree.toISOString(), envoye_le: m[1] === 'envoye' ? new Date(cree.getTime() + 2 * 60000).toISOString() : null };
    });
    var demandes = [[0.4, 'exposant'], [3, 'partenaire'], [26, 'equipe']].map(function (d, i) { return { id: 'demo-d' + i, espace: d[1], cree_le: new Date(t - d[0] * H).toISOString() }; });
    var P = function (h, ok, txt) { return { le: new Date(t - h * H).toISOString(), ok: ok, texte: txt }; };
    var pass = {
      'veille-mail': [P(0.2, true, '14 mails lus, 3 brouillons prêts'), P(0.7, true, '9 mails lus, 1 brouillon prêt')],
      prospection: [P(5, true, 'Séance terminée, point du jour envoyé'), P(10, true, 'Séance terminée, 6 contacts pris'), P(29, true, 'Séance terminée')],
      reponses: [P(1, true, '2 réponses traitées'), P(2, true, 'Aucune nouvelle réponse'), P(3, false, 'Passage manqué (Mac en veille)')],
      pieces: [P(6, true, '4 pièces conformes, 1 à refaire'), P(15, true, 'Aucune nouvelle pièce')],
      lundi: [P(80, true, 'Plan de la semaine prêt')],
      publication: [P(26, true, 'Post publié à 18 h'), P(50, true, 'Post publié à 18 h')]
    };
    var lignes = GENERIQUES.map(function (L, i) { var l = normaliser(L, i); l.passages = pass[l.id] || []; return l; });
    return { lignes: trier(lignes), mails: mails, demandes: demandes, nbDemandes: demandes.length, erreurLecture: {}, registre: 'demo' };
  }
  function chargerReel(ctx) {
    var c = ctx && ctx.api && ctx.api.client;
    if (!c) return Promise.reject(new Error('Base indisponible'));
    var depuis = new Date(Date.now() - 7 * 864e5).toISOString();
    var p0 = c.from('outils_docs').select('doc_id,donnees,maj_le,cree_le').eq('outil', 'usine').eq('chemin', 'automates').limit(60);
    var p1 = c.from('mails_sortants').select('id,source,statut,erreur,cree_le,envoye_le')
      .or('cree_le.gte."' + depuis + '",statut.in.(a_envoyer,en_cours)').order('cree_le', { ascending: false }).limit(300);
    var p2 = c.from('demandes_acces').select('id,espace,cree_le', { count: 'exact' }).eq('statut', 'nouvelle').order('cree_le', { ascending: false }).limit(20);
    var sur = function (p) { return Promise.resolve(p).then(function (r) { return r; }, function (e) { return { error: e }; }); };
    return Promise.all([sur(p0), sur(p1), sur(p2)]).then(function (r) {
      var docs = r[0].error ? [] : (r[0].data || []), maj = null;
      var lignes = docs.map(function (d, i) {
        var l = Object.assign({}, d.donnees || {}, { id: d.doc_id, ouverte_le: d.cree_le || null });
        if (!maj || d.maj_le > maj) maj = d.maj_le;
        return normaliser(l, i);
      });
      var registre = lignes.length ? 'base' : 'generique';
      if (!lignes.length) lignes = GENERIQUES.map(normaliser);
      return {
        lignes: trier(lignes), registre: registre, majRegistre: maj,
        mails: r[1].error ? [] : (r[1].data || []),
        demandes: r[2].error ? [] : (r[2].data || []),
        nbDemandes: r[2].error ? 0 : (r[2].count != null ? r[2].count : (r[2].data || []).length),
        erreurLecture: { mails: !!r[1].error, demandes: !!r[2].error, registre: !!r[0].error }
      };
    });
  }
  function resumer(d, now) {
    var sept = now.getTime() - 7 * 864e5, jour = now.getTime() - 864e5;
    var envoyes = 0, attente = 0, erreurs = 0, recents = 0;
    d.mails.forEach(function (m) {
      var c = new Date(m.cree_le).getTime();
      if (m.statut === 'a_envoyer' || m.statut === 'en_cours') attente++;
      else if (m.statut === 'envoye' && c >= sept) { envoyes++; if (new Date(m.envoye_le || m.cree_le).getTime() >= jour) recents++; }
      else if (m.statut === 'echec' && c >= sept) erreurs++;
    });
    return { envoyes: envoyes, attente: attente, erreurs: erreurs, recents: recents, demandes: d.nbDemandes };
  }

  /* ---------- la journée : départs du jour, navettes ---------- */
  // Une ligne qui part plus de 4 fois par jour (ou en continu) est une navette : elle va dans la bande « en continu »
  function navette(L) {
    if (continu(L)) return true;
    var c = L.horaire && L.horaire.cron ? lireCron(L.horaire.cron) : null;
    return !!c && c.heures.length * c.min.length > 4;
  }
  function departsDuJour(L, now) {
    var h = L.horaire || {}, debut = new Date(now.getFullYear(), now.getMonth(), now.getDate()), fin = new Date(debut.getTime() + 864e5);
    if (L.actif === false || h.intervalle_s) return [];
    // une ligne ouverte aujourd'hui ne montre pas les départs d'avant son ouverture
    var ouv = L.ouverte_le ? new Date(L.ouverte_le) : null;
    if (ouv && !isNaN(ouv) && ouv > debut) debut = new Date(ouv.getTime() - 60000);
    if (h.cron) return cronSuivants(h.cron, debut, 48, 0).filter(function (d) { return d < fin; });
    if (h.dates) {
      var ds = h.dates.map(function (x) { return new Date(x); }).filter(function (d) { return !isNaN(d) && d >= debut && d < fin; }).sort(function (a, b) { return a - b; });
      return h.essais && ds.length ? [ds[0]] : ds;
    }
    return [];
  }
  // État d'un départ du jour : fait, echec, passe (aucun compte rendu), encours, bientot, avenir
  function etatDepart(L, d, now, suivant) {
    if (d > now) return d - now < 60 * 60000 ? 'bientot' : 'avenir';
    var p = null, fin = suivant ? suivant.getTime() - 20 * 60000 : new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    for (var i = 0; i < L.passages.length; i++) {
      var q = new Date(L.passages[i].le);
      // passages triés du plus récent au plus ancien : un passage refait (ok) l'emporte sur l'échec du matin
      if (q >= new Date(d.getTime() - 20 * 60000) && q.getTime() < fin && (!p || (p.ok === false && L.passages[i].ok !== false))) { p = L.passages[i]; }
    }
    if (p) return p.ok === false ? 'echec' : 'fait';
    if (L.statut === 'en_cours' || now - d < 45 * 60000) return 'encours';
    return 'passe';
  }
  var MOTS_DEPART = { fait: 'fait', echec: 'bloqué', passe: 'passé', encours: 'en route', bientot: '', avenir: '' };

  /* ---------- le module ---------- */
  function monter(el, ctx) {
    ctx = ctx || {};
    var demo = !!ctx.demo;
    var reduit = mouvementReduit();
    var detruit = false, timers = [], intervalles = [], ecoutes = [];
    var donnees = { lignes: trier(GENERIQUES.map(normaliser)), mails: [], demandes: [], nbDemandes: 0, erreurLecture: {}, registre: 'attente' };
    var LIGNES = donnees.lignes, stats = resumer(donnees, new Date()), charge = false;
    var ligneOuverte = null;

    function plusTard(fn, ms) { var t = setTimeout(function () { var i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); if (!detruit) fn(); }, ms); timers.push(t); return t; }
    function ecouter(c, type, fn, opt) { c.addEventListener(type, fn, opt); ecoutes.push([c, type, fn, opt]); }
    function aller(lien) {
      if (typeof ctx.aller === 'function') ctx.aller(lien);
      else if (/^#\//.test(lien)) location.hash = lien.slice(1);
    }
    function ligne(id) { for (var i = 0; i < LIGNES.length; i++) if (LIGNES[i].id === id) return LIGNES[i]; return null; }
    function lu(L) { return charge && (L.suivi === 'mails_sortants' ? !donnees.erreurLecture.mails : L.suivi === 'demandes_acces' ? !donnees.erreurLecture.demandes : true); }

    var racine = document.createElement('div');
    racine.className = 'ob-us' + (reduit ? ' ob-us-calme' : '');
    racine.setAttribute('lang', 'fr');
    racine.innerHTML =
      '<header class="ob-us-une"></header>' +
      '<section class="ob-us-jour" aria-label="La journée des robots"></section>' +
      '<div class="ob-us-groupes"></div>' +
      '<p class="ob-us-note"></p>';
    el.appendChild(racine);
    // Le volet vit dans <body> : il reste à l'écran quelle que soit la position dans la page
    var voile = document.createElement('div');
    voile.className = 'ob-us-voile';
    voile.hidden = true;
    var volet = document.createElement('aside');
    volet.className = 'ob-us-volet';
    volet.hidden = true;
    volet.setAttribute('lang', 'fr');
    document.body.appendChild(voile);
    document.body.appendChild(volet);

    var $ = function (s) { return racine.querySelector(s); };
    var une = $('.ob-us-une'), jour = $('.ob-us-jour'), groupes = $('.ob-us-groupes'), note = $('.ob-us-note');

    /* ---------- état d'une ligne ---------- */
    function etat(L, now) {
      if (L.actif === false) return { k: 'pause', t: 'à l’arrêt' };
      if (L.statut === 'en_cours') return { k: 'cours', t: 'en route' };
      if (L.suivi === 'mails_sortants' && lu(L) && stats.erreurs) return { k: 'alerte', t: pluriel(stats.erreurs, 'erreur', 'erreurs') };
      var p = L.passages[0];
      if (p && p.ok === false && now - new Date(p.le) < 2 * 864e5) return { k: 'retard', t: 'bloqué' };
      if (L.horaire.session) return { k: 'session', t: 'session ouverte' };
      return { k: 'ok', t: continu(L) ? 'en service' : 'à l’heure' };
    }
    function pastilleEtat(e) { return '<em class="ob-us-e ob-us-e-' + e.k + '">' + esc(e.t) + '</em>'; }
    function rond(L, cls) { return '<i class="ob-us-rond' + (cls ? ' ' + cls : '') + '" style="--c:' + L.couleur + '">' + esc(L.lettre) + '</i>'; }
    function prochainsDeparts(now) {
      var rows = [];
      LIGNES.forEach(function (L) { if (!continu(L) && L.actif !== false) departs(L, now, 2).forEach(function (d) { rows.push({ L: L, d: d }); }); });
      rows.sort(function (a, b) { return a.d.date - b.d.date; });
      return rows;
    }
    function aRegarder(now) { return LIGNES.filter(function (L) { var k = etat(L, now).k; return k === 'alerte' || k === 'retard'; }); }

    /* ---------- la une ---------- */
    function dessinerUne(now) {
      var actives = LIGNES.filter(function (L) { return L.actif !== false; }).length;
      var duJour = 0, faits = 0;
      LIGNES.forEach(function (L) { if (navette(L)) return; var dj = departsDuJour(L, now); dj.forEach(function (d, i) { duJour++; if (etatDepart(L, d, now, dj[i + 1]) === 'fait') faits++; }); });
      var alertes = aRegarder(now), p = prochainsDeparts(now)[0], ok = charge || demo;
      var erreurs = alertes.length;
      var titre = '<b>' + actives + '</b> robots travaillent pour FLORE';
      var sous = !ok ? 'Lecture du registre…'
        : alertes.length ? pluriel(alertes.length, 'ligne à regarder', 'lignes à regarder') + ' : ' + alertes.map(function (L) { return esc(L.lettre) + ' ' + esc(L.nom); }).join(', ')
        : 'Trafic normal sur toutes les lignes';
      var tuiles =
        '<div class="ob-us-tuile"><strong>' + duJour + '</strong><span>' + (duJour > 1 ? 'départs' : 'départ') + ' aujourd’hui' + (faits ? ', ' + faits + ' fait' + (faits > 1 ? 's' : '') : '') + '</span></div>' +
        '<div class="ob-us-tuile' + (erreurs ? ' ob-us-tuile-rouge' : ' ob-us-tuile-vert') + '"><strong>' + erreurs + '</strong><span>' + (erreurs > 1 ? 'lignes bloquées' : erreurs ? 'ligne bloquée' : 'ligne bloquée') + '</span></div>' +
        '<div class="ob-us-tuile' + (stats.demandes ? ' ob-us-tuile-violet' : '') + '"><strong>' + (ok && !donnees.erreurLecture.demandes ? stats.demandes : '-') + '</strong><span>' + (stats.demandes > 1 ? 'demandes' : 'demande') + ' à valider</span></div>';
      var prochain = p
        ? '<button type="button" class="ob-us-prochain" data-ligne="' + esc(p.L.id) + '" style="--c:' + p.L.couleur + '">' +
            '<span class="ob-us-pr-sur">Prochain départ</span>' +
            '<strong class="ob-us-pr-quand">' + esc(ecartJours(p.d.date, now) === 0 ? dans(p.d.date - now) : jourCourt(p.d.date, now)) + '</strong>' +
            '<span class="ob-us-pr-heure">' + esc(ecartJours(p.d.date, now) === 0 ? 'à ' + heure(p.d.date) : 'à ' + heure(p.d.date)) + '</span>' +
            '<span class="ob-us-pr-ligne">' + rond(p.L, 'ob-us-rond-blanc') + '<span>' + esc(p.L.nom) + '</span></span>' +
            '<span class="ob-us-pr-train" aria-hidden="true">' + trainSvg() + '</span>' +
          '</button>'
        : '<div class="ob-us-prochain ob-us-prochain-vide"><span class="ob-us-pr-sur">Prochain départ</span><strong class="ob-us-pr-quand">aucun</strong></div>';
      une.innerHTML =
        '<div class="ob-us-une-g">' +
          '<p class="ob-us-sur">L’usine des automates</p>' +
          '<h2 class="ob-us-h">' + titre + '</h2>' +
          '<p class="ob-us-trafic' + (alertes.length ? ' ob-us-trafic-alerte' : '') + '"><span class="ob-us-trafic-pt" aria-hidden="true"></span>' + sous + '</p>' +
          '<div class="ob-us-tuiles">' + tuiles + '</div>' +
        '</div>' + prochain;
    }
    function trainSvg() {
      return '<svg viewBox="0 0 64 28" aria-hidden="true"><path class="ob-us-tr-c" d="M4 4h42c9 0 15 5 15 10s-6 10-15 10H4c-1.7 0-3-1.3-3-3V7c0-1.7 1.3-3 3-3z"/>' +
        '<rect class="ob-us-tr-v" x="7" y="8" width="8" height="7" rx="2"/><rect class="ob-us-tr-v" x="18" y="8" width="8" height="7" rx="2"/><rect class="ob-us-tr-v" x="29" y="8" width="8" height="7" rx="2"/>' +
        '<path class="ob-us-tr-v" d="M40 8h6c4 0 7 2.5 8 7h-14z"/><rect class="ob-us-tr-b" x="1" y="18" width="52" height="2.5"/><circle class="ob-us-tr-p" cx="56" cy="18.5" r="1.8"/></svg>';
    }

    /* ---------- la journée des robots ---------- */
    function dessinerJour(now) {
      var gares = {}, cles = [];
      LIGNES.forEach(function (L) {
        if (navette(L)) return;
        var dj = departsDuJour(L, now);
        dj.forEach(function (d, i) {
          var k = d.getHours();
          if (!gares[k]) { gares[k] = []; cles.push(k); }
          gares[k].push({ L: L, d: d, e: etatDepart(L, d, now, dj[i + 1]) });
        });
      });
      cles.sort(function (a, b) { return a - b; });
      var n = cles.length, debutJour = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      var t = function (h) { return debutJour.getTime() + h * 36e5; };
      // position du train « maintenant » sur la frise (en fractions de colonnes)
      var pos = 0, avant = 0;
      cles.forEach(function (h, i) { if (now.getTime() >= t(h)) avant = i + 1; });
      if (!n) pos = 50;
      else if (avant === 0) pos = Math.max(1.5, (0.5 / n) * 100 - 4);
      else if (avant >= n) pos = Math.min(98.5, ((n - 0.5) / n) * 100 + 4);
      else {
        var i0 = avant - 1, a = t(cles[i0]), b = t(cles[avant]), fr = Math.max(0, Math.min(1, (now - a) / (b - a)));
        pos = ((i0 + 0.5 + fr) / n) * 100;
      }
      var maintenant = '<li class="ob-us-gare-now" aria-hidden="true"><span class="ob-us-now-tr">' + trainSvg() + '</span><b>Maintenant, ' + esc(heure(now)) + '</b></li>';
      var html = cles.map(function (h, i) {
        var items = gares[h].sort(function (a, b) { return a.d - b.d; });
        var passee = now.getTime() >= t(h) + 60 * 60000 || items.every(function (x) { return x.d <= now; });
        var li = '<li class="ob-us-gare' + (passee ? ' ob-us-gare-passee' : '') + '">' +
          '<span class="ob-us-gare-h">' + h + ' h</span><span class="ob-us-gare-pt" aria-hidden="true"></span>' +
          '<ul class="ob-us-gare-l">' + items.map(function (x) {
            var mot = MOTS_DEPART[x.e], quandTxt = x.e === 'bientot' ? dans(x.d - now) : hhmm(x.d);
            return '<li><button type="button" class="ob-us-dep ob-us-dep-' + x.e + '" data-ligne="' + esc(x.L.id) + '" style="--c:' + x.L.couleur + '" title="' + esc(x.L.nom) + '">' +
              '<span class="ob-us-dep-h">' + rond(x.L) + '<small>' + esc(quandTxt) + '</small></span>' +
              '<b class="ob-us-dep-n">' + esc(x.L.nom) + '</b>' + (mot ? '<span class="ob-us-dep-mot">' + esc(mot) + '</span>' : '') + '</button></li>';
          }).join('') + '</ul></li>';
        return (i === avant ? maintenant : '') + li;
      }).join('') + (avant >= n ? maintenant : '');
      var navs = LIGNES.filter(function (L) { return navette(L) && L.actif !== false; });
      jour.innerHTML =
        '<div class="ob-us-jour-tete"><h3>La journée des robots</h3><span>' + esc(JOURS[now.getDay()] + ' ' + now.getDate() + ' ' + MOIS[now.getMonth()]) + ', ' + pluriel(cles.reduce(function (s, h) { return s + gares[h].length; }, 0), 'départ', 'départs') + ' à heure fixe</span></div>' +
        (n ? '<div class="ob-us-frise-z"><ol class="ob-us-frise" style="--n:' + n + '">' + html + '</ol>' +
          '<div class="ob-us-rail" aria-hidden="true" style="--n:' + n + '"><span class="ob-us-rail-fait" style="width:' + f(pos) + '%"></span></div>' +
          '<div class="ob-us-now" aria-hidden="true" style="left:' + f(pos) + '%"><span class="ob-us-now-tr">' + trainSvg() + '</span><span class="ob-us-now-txt">' + esc(heure(now)) + '</span></div></div>'
          : '<p class="ob-us-vide">Aucun départ à heure fixe aujourd’hui.</p>') +
        (navs.length ? '<div class="ob-us-navettes"><span class="ob-us-nav-titre">En continu</span>' + navs.map(function (L) {
          return '<button type="button" class="ob-us-nav" data-ligne="' + esc(L.id) + '" style="--c:' + L.couleur + '">' + rond(L) + '<span><b>' + esc(L.nom) + '</b><small>' + esc(continu(L) ? frequence(L) : L.rythme || '') + '</small></span><span class="ob-us-pouls" aria-hidden="true"></span></button>';
        }).join('') + '</div>' : '');
    }

    /* ---------- les lignes, en cartes ---------- */
    function dernierPassage(L, now) {
      if (L.suivi === 'mails_sortants' && lu(L)) return { ok: !stats.erreurs, t: stats.envoyes + ' mails envoyés en 7 jours' + (stats.attente ? ', ' + stats.attente + ' en attente' : '') + (stats.erreurs ? ', ' + pluriel(stats.erreurs, 'erreur', 'erreurs') : '') };
      if (L.suivi === 'demandes_acces' && lu(L)) return { ok: true, t: stats.demandes ? pluriel(stats.demandes, 'demande attend', 'demandes attendent') + ' votre clic' : 'Aucune demande en attente' };
      var p = L.passages[0];
      if (!p) return null;
      return { ok: p.ok !== false, t: p.texte || 'Passage', q: ilya(new Date(p.le), now) };
    }
    function roule(L, now) {
      if (L.actif === false) return false;
      if (continu(L) || L.statut === 'en_cours') return true;
      var dj = departsDuJour(L, now);
      return dj.some(function (d, i) { return etatDepart(L, d, now, dj[i + 1]) === 'encours'; });
    }
    function carte(L, now) {
      var e = etat(L, now), p = departs(L, now, 1)[0], dp = dernierPassage(L, now);
      var quandTxt = e.k === 'pause' ? 'à l’arrêt' : continu(L) ? frequence(L) : p ? (ecartJours(p.date, now) === 0 ? dans(p.date - now) : jourCourt(p.date, now) + ' ' + hhmm(p.date)) : 'aucun prévu';
      var dur = 9, retard = -((Date.now() / 1000) % dur);
      return '<button type="button" class="ob-us-cl' + (ligneOuverte === L.id ? ' ob-us-actif' : '') + '" data-ligne="' + esc(L.id) + '" aria-haspopup="dialog" style="--c:' + L.couleur + '">' +
        '<span class="ob-us-cl-tete">' + rond(L, 'ob-us-rond-g') + '<span class="ob-us-cl-nom"><b>' + esc(L.nom) + '</b><small>' + esc(L.rythme || frequence(L)) + '</small></span>' + pastilleEtat(e) + '</span>' +
        '<span class="ob-us-cl-rail' + (roule(L, now) && !reduit ? ' ob-us-cl-roule' : '') + '" style="--dur:' + dur + 's;--ret:' + f(retard) + 's" aria-hidden="true">' +
          L.stations.map(function (s, j) { return '<span class="ob-us-cl-st' + (j === L.stations.length - 1 ? ' ob-us-cl-term' : '') + '"></span>'; }).join('') +
        '</span>' +
        '<span class="ob-us-cl-trajet"><span>' + esc(L.stations[0]) + '</span><span>' + esc(L.stations[L.stations.length - 1]) + '</span></span>' +
        '<span class="ob-us-cl-pied"><span class="ob-us-cl-dep"><small>' + (continu(L) ? 'Passe' : 'Prochain départ') + '</small><b>' + esc(quandTxt) + '</b></span>' +
          (dp ? '<span class="ob-us-cl-der' + (dp.ok ? '' : ' ob-us-cl-der-ko') + '"><small>' + (dp.q ? 'Dernier passage' : 'En direct') + '</small><span>' + (dp.q ? '<b>' + esc(dp.q) + '</b> · ' : '') + esc(dp.t) + '</span></span>' : '<span class="ob-us-cl-der ob-us-cl-der-vide"><small>Dernier passage</small><span>pas encore de passage</span></span>') +
        '</span>' +
      '</button>';
    }
    function dessinerGroupes(now) {
      groupes.innerHTML = ORDRE_HUBS.map(function (hub) {
        var ls = LIGNES.filter(function (L) { return L.hub === hub; });
        if (!ls.length) return '';
        var H = HUBS[hub];
        return '<section class="ob-us-groupe ob-us-groupe-' + (hub || 'place') + '">' +
          '<div class="ob-us-groupe-tete"><h3>' + esc(H.groupe) + '</h3><span>' + pluriel(ls.length, 'ligne', 'lignes') + (H.sous ? ' · ' + esc(H.sous.join(' ')) : ' · le robot fait tout lui-même') + '</span></div>' +
          '<div class="ob-us-grille">' + ls.map(function (L) { return carte(L, now); }).join('') + '</div>' +
        '</section>';
      }).join('');
      var maj = donnees.majRegistre ? new Date(donnees.majRegistre) : null;
      note.innerHTML = demo
        ? 'Démo : lignes et chiffres fictifs.'
        : donnees.registre === 'base'
          ? 'Registre lu dans la base' + (maj ? ' (mis à jour ' + esc(quand(maj, now)) + ')' : '') + '. Départs calculés depuis l’horaire de chaque robot, mails et demandes en direct.'
          : donnees.registre === 'attente' ? 'Lecture du registre…' : 'Registre des automates introuvable : lignes génériques affichées.';
    }

    /* ---------- volet d'une ligne ---------- */
    function libelleStatut(s) { return { envoye: 'Envoyé', a_envoyer: 'En attente', en_cours: 'En cours d’envoi', echec: 'Erreur', annule: 'Annulé' }[s] || s; }
    function libelleSource(s) { return { acces: 'réponse à une demande d’accès', benevole: 'réponse à un bénévole', club: 'réponse au Club', presse: 'réponse à la presse' }[s] || 'mail du Dashboard'; }
    function libelleEspace(s) { return { exposant: 'espace exposant', partenaire: 'espace partenaire', equipe: 'espace équipe', benevole: 'espace bénévole', presse: 'espace presse' }[s] || 'espace'; }
    function surligner(id) {
      racine.querySelectorAll('.ob-us-cl').forEach(function (b) { b.classList.toggle('ob-us-actif', b.dataset.ligne === id); });
    }
    function ouvrirVolet(id) {
      var L = ligne(id); if (!L) return;
      ligneOuverte = id;
      surligner(id);
      var now = new Date(), e = etat(L, now), q = QUAIS[L.quai], passages = '', chiffres = '';
      if (L.suivi === 'mails_sortants' && charge) {
        if (donnees.erreurLecture.mails) passages = '<p class="ob-us-vide">Lecture impossible pour l’instant (droits ou réseau).</p>';
        else if (!donnees.mails.length) passages = '<p class="ob-us-vide">Aucun mail en 7 jours.</p>';
        else passages = '<ul class="ob-us-passages">' + donnees.mails.slice(0, 7).map(function (x) {
          var d = new Date(x.envoye_le || x.cree_le);
          return '<li class="ob-us-p-' + esc(x.statut) + '"><span class="ob-us-p-pt" aria-hidden="true"></span><div><b>' + esc(libelleStatut(x.statut)) + '</b>, ' + esc(ilya(d, now)) +
            '<small>' + esc(libelleSource(x.source)) + (x.statut === 'echec' && x.erreur ? ', ' + esc(String(x.erreur).slice(0, 120)) : '') + '</small></div></li>';
        }).join('') + '</ul>';
        if (!donnees.erreurLecture.mails) chiffres = '<div class="ob-us-v-chiffres"><span><b>' + stats.envoyes + '</b>envoyés</span><span><b>' + stats.attente + '</b>en attente</span><span class="' + (stats.erreurs ? 'ob-us-rouge' : '') + '"><b>' + stats.erreurs + '</b>' + (stats.erreurs > 1 ? 'erreurs' : 'erreur') + '</span></div>';
      } else if (L.suivi === 'demandes_acces' && charge) {
        if (donnees.erreurLecture.demandes) passages = '<p class="ob-us-vide">Lecture impossible pour l’instant (droits ou réseau).</p>';
        else if (!donnees.demandes.length) passages = '<p class="ob-us-vide">Aucune demande en attente.</p>';
        else passages = '<ul class="ob-us-passages">' + donnees.demandes.slice(0, 7).map(function (x) {
          return '<li class="ob-us-p-attente"><span class="ob-us-p-pt" aria-hidden="true"></span><div><b>Demande, ' + esc(libelleEspace(x.espace)) + '</b>, ' + esc(ilya(new Date(x.cree_le), now)) + '<small>En attente de validation</small></div></li>';
        }).join('') + '</ul>' + (stats.demandes > donnees.demandes.length ? '<p class="ob-us-vide">et ' + (stats.demandes - donnees.demandes.length) + ' de plus</p>' : '');
        if (!donnees.erreurLecture.demandes) chiffres = '<div class="ob-us-v-chiffres"><span><b>' + stats.demandes + '</b>' + (stats.demandes > 1 ? 'demandes à valider' : 'demande à valider') + '</span></div>';
      } else if (L.passages.length) {
        passages = '<ul class="ob-us-passages">' + L.passages.slice(0, 7).map(function (x) {
          return '<li class="ob-us-p-' + (x.ok === false ? 'echec' : x.ok === null ? 'annule' : 'envoye') + '"><span class="ob-us-p-pt" aria-hidden="true"></span><div><b>' + esc(x.texte || 'Passage') + '</b><small>' + esc(quand(new Date(x.le), now)) + '</small></div></li>';
        }).join('') + '</ul>';
      } else passages = '<p class="ob-us-vide">' + (charge || demo ? 'Pas encore de passage : la ligne vient d’ouvrir.' : 'Lecture en cours…') + '</p>';

      var ds = departs(L, now, continu(L) ? 3 : 6);
      var prochains = e.k === 'pause' ? '<p class="ob-us-vide">Ligne à l’arrêt.</p>' : (ds.length ? '<ul class="ob-us-v-departs">' + ds.map(function (d, i) {
        return '<li' + (i === 0 ? ' class="ob-us-v-premier"' : '') + '><b>' + hhmm(d.date) + '</b><span>' + esc(jourLong(d.date, now)) + (d.vers ? ', heure annoncée' : '') + (d.essais ? ', ' + d.essais + ' essais jusqu’à ' + heure(d.fin) : '') + '</span><em>' + esc(dans(d.date - now)) + '</em></li>';
      }).join('') + '</ul>' : '<p class="ob-us-vide">Aucun départ prévu dans les deux mois.</p>');
      var trajet = '<ol class="ob-us-trajet" style="--c:' + L.couleur + '">' + L.stations.map(function (s) { return '<li><span>' + esc(s) + '</span></li>'; }).join('') + '</ol>' +
        (L.hub ? '<p class="ob-us-v-corresp">Arrive : <b>' + esc(HUBS[L.hub].nom) + '</b></p>' : '');

      volet.innerHTML =
        '<div class="ob-us-v-tete" style="--c:' + L.couleur + '">' +
          '<span class="ob-us-v-badge">' + esc(L.lettre) + '</span>' +
          '<div><p>Ligne ' + esc(L.lettre) + ' · ' + esc(q.nom) + '</p><h3>' + esc(L.nom) + '</h3></div>' +
          '<button type="button" class="ob-us-fermer" aria-label="Fermer"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>' +
        '</div>' +
        '<div class="ob-us-v-corps">' +
          '<p class="ob-us-v-etat">' + pastilleEtat(e) + '<span>' + esc(L.rythme || frequence(L)) + '</span></p>' +
          chiffres +
          '<section><h4>Ce que fait le robot</h4><p>' + esc(L.role || '') + '</p></section>' +
          '<section><h4>Prochains départs</h4>' + prochains + '</section>' +
          '<section><h4>Derniers passages' + (demo ? ' <span class="ob-us-demo">démo</span>' : '') + '</h4>' + passages + '</section>' +
          '<section><h4>Le trajet</h4>' + trajet + '</section>' +
          '<section><h4>Où il tourne</h4><p>' + esc(q.ou) + '</p></section>' +
          (L.lien ? '<button type="button" class="ob-us-action" data-aller="' + esc(L.lien) + '">Ouvrir dans le Dashboard<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : '') +
        '</div>';
      volet.setAttribute('role', 'dialog');
      volet.setAttribute('aria-label', 'Ligne ' + L.lettre + ' : ' + L.nom);
      volet.hidden = false; voile.hidden = false;
      requestAnimationFrame(function () { if (!detruit) { volet.classList.add('ob-us-volet-on'); voile.classList.add('ob-us-voile-on'); } });
      try { volet.querySelector('.ob-us-fermer').focus({ preventScroll: true }); } catch (x) { /* rien */ }
    }
    function fermerVolet() {
      if (!ligneOuverte) return;
      var avant = ligneOuverte;
      ligneOuverte = null;
      surligner(null);
      volet.classList.remove('ob-us-volet-on'); voile.classList.remove('ob-us-voile-on');
      plusTard(function () { if (!ligneOuverte) { volet.hidden = true; voile.hidden = true; } }, reduit ? 0 : 300);
      var b = racine.querySelector('.ob-us-cl[data-ligne="' + avant + '"]');
      if (b) try { b.focus({ preventScroll: true }); } catch (x) { /* rien */ }
    }

    /* ---------- événements ---------- */
    ecouter(racine, 'click', function (e) {
      var b = e.target.closest('[data-ligne]');
      if (!b) return;
      var lid = b.dataset.ligne;
      if (ligneOuverte === lid) { fermerVolet(); return; }
      ouvrirVolet(lid);
    });
    ecouter(volet, 'click', function (e) {
      if (e.target.closest('.ob-us-fermer')) { fermerVolet(); return; }
      var act = e.target.closest('.ob-us-action');
      if (act) { var l = act.dataset.aller; fermerVolet(); aller(l); }
    });
    ecouter(voile, 'click', fermerVolet);
    ecouter(document, 'keydown', function (e) { if (e.key === 'Escape' && ligneOuverte) fermerVolet(); });

    function toutRedessiner() {
      LIGNES = donnees.lignes;
      var now = new Date();
      stats = resumer(donnees, now);
      dessinerUne(now); dessinerJour(now); dessinerGroupes(now);
      if (ligneOuverte) { if (ligne(ligneOuverte)) ouvrirVolet(ligneOuverte); else fermerVolet(); }
    }
    // la une et la journée suivent l'heure ; les cartes à chaque minute aussi (le train garde sa place)
    var minute = -1;
    function tic() {
      if (detruit) return;
      var now = new Date(), m = now.getMinutes();
      if (m === minute) return;
      minute = m;
      dessinerUne(now); dessinerJour(now); dessinerGroupes(now);
    }
    intervalles.push(setInterval(tic, 10000));

    if (demo) {
      donnees = donneesDemo(new Date()); charge = true;
      toutRedessiner();
    } else {
      toutRedessiner();
      var lire = function () {
        chargerReel(ctx).then(function (d) {
          if (detruit) return;
          donnees = d; charge = true; toutRedessiner();
        }).catch(function () {
          if (detruit) return;
          charge = true; donnees.erreurLecture = { mails: true, demandes: true, registre: true }; donnees.registre = 'generique'; toutRedessiner();
        });
      };
      lire();
      intervalles.push(setInterval(function () { if (!detruit && !document.hidden) lire(); }, 120000));
    }

    return {
      detruire: function () {
        detruit = true;
        timers.forEach(clearTimeout); timers = [];
        intervalles.forEach(clearInterval); intervalles = [];
        ecoutes.forEach(function (x) { x[0].removeEventListener(x[1], x[2], x[3]); }); ecoutes = [];
        racine.remove(); volet.remove(); voile.remove();
      }
    };
  }

  window.FLORE_OBJETS.usine = { titre: 'L’usine des automates', monter: monter };
})();
