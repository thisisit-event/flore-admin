// FLORE 2027 · QG · Objet « L'usine des automates » (v3, 21/12 : retour au grand plan de métro de la v1, demandé par Morgan)
// Tous les robots de FLORE comme un réseau de métro :
//   - le tableau des départs (prochains passages de chaque automate, calculés depuis son horaire) et des arrivées
//     (derniers passages réels), avec l'info trafic qui défile ;
//   - le plan du réseau : une ligne par automate, une station par étape ; les lignes qui finissent chez Morgan
//     ou dans le Dashboard se rejoignent en correspondance ; un train roule quand l'automate passe ;
//   - le volet d'une ligne (rôle, prochains départs, trajet, derniers passages, où il tourne).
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
    var p0 = c.from('outils_docs').select('doc_id,donnees,maj_le').eq('outil', 'usine').eq('chemin', 'automates').limit(60);
    var p1 = c.from('mails_sortants').select('id,source,statut,erreur,cree_le,envoye_le')
      .or('cree_le.gte."' + depuis + '",statut.in.(a_envoyer,en_cours)').order('cree_le', { ascending: false }).limit(300);
    var p2 = c.from('demandes_acces').select('id,espace,cree_le', { count: 'exact' }).eq('statut', 'nouvelle').order('cree_le', { ascending: false }).limit(20);
    var sur = function (p) { return Promise.resolve(p).then(function (r) { return r; }, function (e) { return { error: e }; }); };
    return Promise.all([sur(p0), sur(p1), sur(p2)]).then(function (r) {
      var docs = r[0].error ? [] : (r[0].data || []), maj = null;
      var lignes = docs.map(function (d, i) {
        var l = Object.assign({}, d.donnees || {}, { id: d.doc_id });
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

  /* ---------- le module ---------- */
  function monter(el, ctx) {
    ctx = ctx || {};
    var demo = !!ctx.demo;
    var reduit = mouvementReduit();
    var detruit = false, timers = [], intervalles = [], ecoutes = [], raf = 0;
    var donnees = { lignes: trier(GENERIQUES.map(normaliser)), mails: [], demandes: [], nbDemandes: 0, erreurLecture: {}, registre: 'attente' };
    var LIGNES = donnees.lignes, stats = resumer(donnees, new Date()), charge = false;
    var vue = null, trains = [], prochainTrain = {}, ligneOuverte = null, largeurVue = 0, onglet = 'departs';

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
      '<div class="ob-us-tableau" role="group" aria-label="Départs des automates">' +
        '<div class="ob-us-tete">' +
          '<span class="ob-us-titre-pan"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="2.5" width="12" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 9.5h12M7.5 17.5l1.5-3M12.5 17.5l-1.5-3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="7.5" cy="12" r="1" fill="currentColor"/><circle cx="12.5" cy="12" r="1" fill="currentColor"/></svg>Départs des automates</span>' +
          '<span class="ob-us-horloge" aria-label="Heure"></span>' +
        '</div>' +
        '<div class="ob-us-compteurs">' +
          '<div class="ob-us-cpt" data-k="lignes"><span class="ob-us-flaps"></span><span class="ob-us-cpt-txt">automates en service</span></div>' +
          '<div class="ob-us-cpt" data-k="jour"><span class="ob-us-flaps"></span><span class="ob-us-cpt-txt">départs d’ici minuit</span></div>' +
          '<div class="ob-us-cpt ob-us-cpt-alerte" data-k="erreurs"><span class="ob-us-flaps"></span><span class="ob-us-cpt-txt">erreurs à regarder</span></div>' +
          '<div class="ob-us-cpt" data-k="demandes"><span class="ob-us-flaps"></span><span class="ob-us-cpt-txt">demandes à valider</span></div>' +
        '</div>' +
        '<div class="ob-us-defile" aria-hidden="true"><div class="ob-us-piste"></div></div>' +
      '</div>' +
      '<div class="ob-us-scene">' +
        '<div class="ob-us-carte"></div>' +
        '<aside class="ob-us-volet" hidden></aside>' +
      '</div>' +
      '<ul class="ob-us-legende"></ul>' +
      '<p class="ob-us-note"></p>';
    el.appendChild(racine);

    var $ = function (s) { return racine.querySelector(s); };
    var carte = $('.ob-us-carte'), volet = $('.ob-us-volet'), legende = $('.ob-us-legende'), note = $('.ob-us-note');
    var horloge = $('.ob-us-horloge'), piste = $('.ob-us-piste'), quai = $('.ob-us-quai'), bandeau = $('.ob-us-continu');

    /* ---------- palettes ---------- */
    var CAR = '0123456789';
    function palettes(cible, valeur, largeur) {
      var txt = String(valeur);
      while (txt.length < largeur) txt = ' ' + txt;
      var cases = cible.children;
      if (cases.length !== txt.length) {
        cible.innerHTML = txt.split('').map(function () { return '<span class="ob-us-flap"><b> </b></span>'; }).join('');
        cases = cible.children;
      }
      txt.split('').forEach(function (ch, i) {
        var c = cases[i], b = c.firstChild;
        if (c._cible === ch || (!c._jeton && b.textContent === ch)) return;
        c._cible = ch;
        if (reduit) { c._jeton = null; b.textContent = ch; return; }
        var tours = 4 + i * 2 + Math.floor(Math.random() * 3), n = 0, jeton = {};
        c._jeton = jeton;
        (function tourner() {
          if (detruit || c._jeton !== jeton) return;
          c.classList.remove('ob-us-bascule'); void c.offsetWidth; c.classList.add('ob-us-bascule');
          if (n++ < tours) { b.textContent = CAR.charAt(Math.floor(Math.random() * 10)); plusTard(tourner, 55); }
          else { b.textContent = ch; c._jeton = null; }
        })();
      });
      cible.setAttribute('aria-label', String(valeur));
    }
    function palettesTexte(cible, t, cls) {
      if (cible.children.length !== t.length) cible.innerHTML = t.split('').map(function (ch) { return ch === ':' ? '<i>:</i>' : '<span class="ob-us-flap ' + (cls || 'ob-us-flap-p') + '"><b> </b></span>'; }).join('');
      t.split('').forEach(function (ch, i) {
        var c = cible.children[i];
        if (ch === ':' || !c.firstChild) return;
        if (c.firstChild.textContent !== ch) {
          c.firstChild.textContent = ch;
          if (!reduit) { c.classList.remove('ob-us-bascule'); void c.offsetWidth; c.classList.add('ob-us-bascule'); }
        }
      });
    }
    function majHorloge() {
      var t = hhmm(new Date());
      if (horloge.dataset.t === t) return;
      horloge.dataset.t = t;
      palettesTexte(horloge, t);
    }

    /* ---------- état d'une ligne ---------- */
    function etat(L, now) {
      if (L.actif === false) return { k: 'pause', t: 'à l’arrêt' };
      if (L.statut === 'en_cours') return { k: 'cours', t: 'en cours' };
      if (L.suivi === 'mails_sortants' && lu(L) && stats.erreurs) return { k: 'alerte', t: pluriel(stats.erreurs, 'erreur', 'erreurs') };
      var p = L.passages[0];
      if (p && p.ok === false && now - new Date(p.le) < 2 * 864e5) return { k: 'retard', t: 'passage manqué' };
      if (L.horaire.session) return { k: 'session', t: 'session ouverte' };
      return { k: 'ok', t: continu(L) ? 'en service' : 'à l’heure' };
    }
    function pastilleEtat(e) { return '<em class="ob-us-e ob-us-e-' + e.k + '">' + esc(e.t) + '</em>'; }

    /* ---------- tableau des départs et des arrivées ---------- */
    function departsTableau(now) {
      var rows = [];
      LIGNES.forEach(function (L) { if (!continu(L)) departs(L, now, 3).forEach(function (d) { rows.push({ L: L, d: d }); }); });
      rows.sort(function (a, b) { return a.d.date - b.d.date; });
      return rows;
    }
    function arrivees(now) {
      var rows = [];
      LIGNES.forEach(function (L) {
        if (L.suivi === 'mails_sortants' && lu(L)) {
          donnees.mails.forEach(function (m) {
            if (m.statut === 'envoye') rows.push({ L: L, le: new Date(m.envoye_le || m.cree_le), ok: true, texte: 'Mail envoyé, ' + libelleSource(m.source) });
            else if (m.statut === 'echec') rows.push({ L: L, le: new Date(m.cree_le), ok: false, texte: 'Erreur d’envoi, ' + libelleSource(m.source) });
          });
        } else if (L.suivi === 'demandes_acces' && lu(L)) {
          donnees.demandes.forEach(function (x) { rows.push({ L: L, le: new Date(x.cree_le), ok: null, texte: 'Nouvelle demande, ' + libelleEspace(x.espace) }); });
        }
        L.passages.forEach(function (p) { rows.push({ L: L, le: new Date(p.le), ok: p.ok, texte: p.texte || 'Passage' }); });
      });
      return rows.filter(function (r) { return r.le <= now; }).sort(function (a, b) { return b.le - a.le; });
    }
    function infoDepart(r, now) {
      var d = r.d, e = etat(r.L, now), ms = d.date - now, n = ecartJours(d.date, now), t, k = 'ok';
      if (e.k === 'pause') { t = 'supprimé'; k = 'pause'; }
      else if (ms < 60 * 60000) { t = (d.vers ? 'vers ' : '') + dans(ms); k = 'proche'; }
      else if (n === 0) t = 'à l’heure';
      else t = jourCourt(d.date, now);
      if (d.rattrapage) t += ', rattrapage';
      if (e.k === 'retard' && k !== 'pause') k = 'retard';
      return { t: t, k: k };
    }
    function rangeeDepart(r, now) {
      var L = r.L, q = QUAIS[L.quai], i = infoDepart(r, now), dest = L.stations[L.stations.length - 1];
      return '<div class="ob-us-r" role="row" data-ligne="' + esc(L.id) + '" tabindex="0" style="--c:' + L.couleur + '">' +
        '<span class="ob-us-r-h" role="cell" data-heure="' + hhmm(r.d.date) + '"></span>' +
        '<span class="ob-us-r-l" role="cell"><i>' + esc(L.lettre) + '</i></span>' +
        '<span class="ob-us-r-d" role="cell"><b>' + esc(dest) + '</b><small>' + esc(L.nom) + (r.d.essais ? ', ' + r.d.essais + ' essais jusqu’à ' + heure(r.d.fin) : '') + '</small></span>' +
        '<span class="ob-us-r-v" role="cell" title="' + esc(q.nom) + '"><b>' + q.voie + '</b><small>' + esc(q.court) + '</small></span>' +
        '<span class="ob-us-r-i ob-us-i-' + i.k + '" role="cell">' + esc(i.t) + '</span>' +
      '</div>';
    }
    function rangeeArrivee(r, now) {
      var L = r.L, n = ecartJours(r.le, now), k = r.ok === false ? 'retard' : r.ok === null ? 'info' : 'ok';
      return '<div class="ob-us-r" role="row" data-ligne="' + esc(L.id) + '" tabindex="0" style="--c:' + L.couleur + '">' +
        '<span class="ob-us-r-h" role="cell" data-heure="' + hhmm(r.le) + '"><small>' + (n === 0 ? '' : esc(jourCourt(r.le, now))) + '</small></span>' +
        '<span class="ob-us-r-l" role="cell"><i>' + esc(L.lettre) + '</i></span>' +
        '<span class="ob-us-r-d" role="cell"><b>' + esc(r.texte) + '</b><small>' + esc(L.nom) + '</small></span>' +
        '<span class="ob-us-r-v" role="cell" title="' + esc(QUAIS[L.quai].nom) + '"><b>' + QUAIS[L.quai].voie + '</b><small>' + esc(QUAIS[L.quai].court) + '</small></span>' +
        '<span class="ob-us-r-i ob-us-i-' + k + '" role="cell">' + (k === 'ok' ? 'arrivé' : k === 'info' ? 'à valider' : 'incident') + '</span>' +
      '</div>';
    }
    var signatureQuai = '';
    function majQuai() { /* v3 : plus de grille des départs, le plan et le défilé suffisent */ }
    function majTableau() {
      var now = new Date(), minuit = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      var jour = 0;
      LIGNES.forEach(function (L) {
        if (continu(L) || L.actif === false) return;
        departs(L, now, 30).forEach(function (d) { if (d.date < minuit) jour++; });
      });
      var vals = { lignes: LIGNES.filter(function (L) { return L.actif !== false; }).length, jour: jour, envoyes: stats.envoyes, attente: stats.attente, erreurs: stats.erreurs, demandes: stats.demandes };
      racine.querySelectorAll('.ob-us-cpt').forEach(function (c) {
        var k = c.dataset.k, v = vals[k], ok = charge || demo;
        if (k === 'envoyes' || k === 'attente' || k === 'erreurs') ok = ok && !donnees.erreurLecture.mails;
        if (k === 'demandes') ok = ok && !donnees.erreurLecture.demandes;
        palettes(c.querySelector('.ob-us-flaps'), ok ? v : '-', 2);
        var txt = c.querySelector('.ob-us-cpt-txt');
        if (k === 'erreurs') { c.classList.toggle('ob-us-cpt-rouge', v > 0); txt.textContent = v === 1 ? 'erreur à regarder' : 'erreurs à regarder'; }
        if (k === 'envoyes') txt.textContent = (v === 1 ? 'mail parti' : 'mails partis') + ' en 7 jours';
        if (k === 'demandes') txt.textContent = v === 1 ? 'demande à valider' : 'demandes à valider';
        if (k === 'lignes') txt.textContent = v === 1 ? 'automate en service' : 'automates en service';
        if (k === 'jour') txt.textContent = v === 1 ? 'départ d’ici minuit' : 'départs d’ici minuit';
      });
    }
    function majDefile() {
      var now = new Date(), items = [];
      var alertes = LIGNES.map(function (L) { return { L: L, e: etat(L, now) }; }).filter(function (x) { return x.e.k === 'alerte' || x.e.k === 'retard'; });
      if (!alertes.length) items.push('<span class="ob-us-dep ob-us-dep-ok"><b>Trafic normal</b> sur l’ensemble du réseau</span>');
      alertes.forEach(function (x) {
        var p = x.L.passages[0];
        items.push('<span class="ob-us-dep ob-us-dep-alerte"><i style="--c:' + x.L.couleur + '">' + esc(x.L.lettre) + '</i>' + esc(x.L.nom) + ' : <b>' + esc(x.e.k === 'alerte' ? x.e.t + ' à regarder' : (p && p.texte ? p.texte : 'passage manqué')) + '</b></span>');
      });
      if (stats.demandes && charge) items.push('<span class="ob-us-dep">Demandes d’accès : <b>' + pluriel(stats.demandes, 'demande attend', 'demandes attendent') + '</b> votre clic</span>');
      var prochain = departsTableau(now)[0];
      if (prochain) items.push('<span class="ob-us-dep">Prochain départ <b>' + esc(quand(prochain.d.date, now)) + '</b><i style="--c:' + prochain.L.couleur + '">' + esc(prochain.L.lettre) + '</i>' + esc(prochain.L.stations[prochain.L.stations.length - 1]) + '</span>');
      var sess = LIGNES.filter(function (L) { return L.horaire.session; });
      if (sess.length) items.push('<span class="ob-us-dep ob-us-dep-gris">Lignes ' + sess.map(function (L) { return esc(L.lettre); }).join(' et ') + ' : en service tant que la session de travail est ouverte</span>');
      var prochains = departsTableau(now).slice(0, 6).map(function (r) {
        return '<span class="ob-us-dep"><i style="--c:' + r.L.couleur + '">' + esc(r.L.lettre) + '</i>' + esc(r.L.nom) + ' <b>' + esc(ecartJours(r.d.date, now) === 0 ? dans(r.d.date - now) : jourCourt(r.d.date, now) + ' ' + hhmm(r.d.date)) + '</b></span>';
      });
      var bloc = '<span class="ob-us-dep-tete">Info trafic</span>' + items.join('') + (prochains.length ? '<span class="ob-us-dep-tete">Prochains passages</span>' + prochains.join('') : '');
      piste.innerHTML = '<div class="ob-us-boucle">' + bloc + '</div><div class="ob-us-boucle">' + bloc + '</div>';
    }

    /* ---------- le plan du réseau ---------- */
    var G = null, uid = Math.floor(Math.random() * 1e6);
    var etatsCourants = {};
    function etatStations() {
      var e = {};
      LIGNES.forEach(function (L) {
        if (L.suivi === 'mails_sortants' && lu(L)) {
          if (stats.attente) e[L.id + ':0'] = { pastille: stats.attente + ' en attente' };
          if (stats.erreurs) e[L.id + ':1'] = { erreur: stats.erreurs };
          e[L.id + ':' + (L.stations.length - 1)] = { pastille: stats.envoyes + ' en 7 j' };
        }
        if (L.suivi === 'demandes_acces' && lu(L) && stats.demandes) e[L.id + ':' + (L.stations.length - 1)] = { pastille: stats.demandes + ' à valider' };
      });
      return e;
    }
    function couper(texte, max) {
      var mots = String(texte).split(/\s+/), lignes = [], cour = '';
      mots.forEach(function (m) {
        if (!cour) cour = m;
        else if ((cour + ' ' + m).length <= max) cour += ' ' + m;
        else { lignes.push(cour); cour = m; }
      });
      if (cour) lignes.push(cour);
      if (lignes.length > 2) lignes = [lignes[0], lignes.slice(1).join(' ')];
      if (lignes[1] && lignes[1].length > max + 2) lignes[1] = lignes[1].slice(0, max + 1) + '…';
      return lignes;
    }
    function geometrie(W) {
      // Plan large : chaque ligne traverse la carte, son nom au-dessus, ses stations dessous ;
      // les lignes d'un même terminus finissent dans la même grande station (correspondance).
      return { W: W, badge: 34, x0: 124, xHub: W - 196, xFin: W - 40, pas: 118, entete: 66, haut: 86 };
    }
    function mise() {
      var y = G.haut, rangs = [], groupes = [];
      ORDRE_HUBS.forEach(function (h) {
        var ls = LIGNES.filter(function (L) { return L.hub === h; });
        if (!ls.length) return;
        var g = { hub: h, titreY: y, lignes: [] }; y += G.entete;
        ls.forEach(function (L) {
          var n = L.stations.length, xe = h ? G.xHub : G.xFin, st = [];
          for (var j = 0; j < n; j++) st.push(G.x0 + (xe - G.x0) * j / Math.max(1, n - 1));
          var r = { L: L, y: y, st: st, xe: xe, xDepot: G.x0 - 40 }; rangs.push(r); g.lignes.push(r); y += G.pas;
        });
        g.y0 = g.lignes[0].y; g.y1 = g.lignes[g.lignes.length - 1].y; groupes.push(g); y += 18;
      });
      return { rangs: rangs, groupes: groupes, h: y + 6 };
    }
    function svgCarte(M, etats, now) {
      var W = G.W, H = M.h, nbSt = 0;
      LIGNES.forEach(function (L) { nbSt += L.stations.length; });
      var s = '<svg class="ob-us-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Plan du réseau des automates : ' + LIGNES.length + ' lignes">';
      s += '<defs><pattern id="ob-us-grille-' + uid + '" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="rgba(16,35,63,.05)" stroke-width="1"/></pattern></defs>';
      s += '<rect class="ob-us-fond" width="' + W + '" height="' + H + '" fill="url(#ob-us-grille-' + uid + ')"/>';
      // la rivière, en fond, comme sur un vrai plan de métro
      var yr = Math.round(H * 0.56);
      s += '<path class="ob-us-riviere" d="M-20 ' + (yr + 30) + ' C' + f(W * 0.16) + ' ' + (yr - 20) + ' ' + f(W * 0.3) + ' ' + (yr + 60) + ' ' + f(W * 0.48) + ' ' + (yr + 18) + ' S' + f(W * 0.78) + ' ' + (yr - 40) + ' ' + (W + 20) + ' ' + (yr + 10) + '"/>';
      // (pas d'étiquette sur la rivière : elle gênait les noms des terminus)
      s += '<g class="ob-us-cartouche"><rect x="16" y="14" width="' + Math.min(330, W - 32) + '" height="56" rx="12"/><text class="ob-us-cart-t" x="34" y="39">Réseau des automates</text><text class="ob-us-cart-s ob-us-cart-maj" x="34" y="58"></text></g>';
      M.groupes.forEach(function (g) {
        var Hb = HUBS[g.hub];
        s += '<text class="ob-us-gtitre" x="18" y="' + (g.titreY + 16) + '">' + esc(Hb.groupe.toUpperCase()) + '</text><path class="ob-us-gfil" d="M18 ' + (g.titreY + 24) + ' H' + (W - 18) + '"/>';
        if (g.hub) {
          var yc = (g.y0 + g.y1) / 2;
          s += '<g class="ob-us-capsule"><rect x="' + (G.xHub - 19) + '" y="' + (g.y0 - 22) + '" width="38" height="' + (g.y1 - g.y0 + 44) + '" rx="19"/>' +
            (g.y1 > g.y0 ? '<path class="ob-us-capsule-lien" d="M' + G.xHub + ' ' + (g.y0 + 14) + ' V' + (g.y1 - 14) + '"/>' : '') + '</g>';
          s += '<g class="ob-us-hubnom"><text class="ob-us-hub-t" x="' + (G.xHub + 34) + '" y="' + (yc - 8) + '">' + esc(Hb.nom) + '</text>' +
            Hb.sous.map(function (t, i) { return '<text class="ob-us-hub-s" x="' + (G.xHub + 34) + '" y="' + (yc + 10 + i * 15) + '">' + esc(t) + '</text>'; }).join('') + '</g>';
        }
      });
      var traits = '', ombres = '', stations = '', etiq = '', badges = '', extras = '';
      M.rangs.forEach(function (r) {
        var L = r.L, e = etat(L, now), y = r.y, cid = esc(L.id), sty = ' style="--c:' + L.couleur + '"';
        var d = 'M' + r.xDepot + ' ' + y + ' H' + r.xe;
        ombres += '<path class="ob-us-ombre" d="M' + G.x0 + ' ' + y + ' H' + r.xe + '" transform="translate(3 4)"/>';
        traits += '<path class="ob-us-voie" d="M' + r.xDepot + ' ' + y + ' H' + G.x0 + '" data-ligne="' + cid + '"/>' +
          '<path class="ob-us-trait' + (e.k === 'pause' ? ' ob-us-trait-pause' : '') + '" data-ligne="' + cid + '"' + sty + ' d="M' + G.x0 + ' ' + y + ' H' + r.xe + '"/>' +
          '<path class="ob-us-zone" data-ligne="' + cid + '" d="' + d + '"/>';
        if (L.horaire.session) traits += '<path class="ob-us-creux" data-ligne="' + cid + '" d="M' + G.x0 + ' ' + y + ' H' + r.xe + '"/>';
        // pastille de ligne, nom au-dessus, rythme et état à droite
        badges += '<g class="ob-us-badge" data-ligne="' + cid + '"' + sty + '><circle cx="' + G.badge + '" cy="' + y + '" r="16"/><text x="' + G.badge + '" y="' + (y + 5.5) + '" text-anchor="middle">' + esc(L.lettre) + '</text></g>';
        var nom = L.nom.length > 46 ? L.nom.slice(0, 45) + '…' : L.nom;
        badges += '<text class="ob-us-btitre" x="' + (G.x0 - 12) + '" y="' + (y - 26) + '" data-ligne="' + cid + '">' + esc(nom) + '</text>';
        var pe = e.t, pw = pe.length * 6.6 + 18, px = G.x0 - 12 + nom.length * 8.4 + 14;
        if (px + pw < r.xe - 160) extras += '<g class="ob-us-etat ob-us-etat-' + e.k + '" data-ligne="' + cid + '"><rect x="' + f(px) + '" y="' + (y - 40) + '" width="' + f(pw) + '" height="19" rx="9.5"/><text x="' + f(px + pw / 2) + '" y="' + (y - 26.5) + '" text-anchor="middle">' + esc(pe) + '</text></g>';
        badges += '<text class="ob-us-brythme" x="' + (r.xe - (L.hub ? 30 : 4)) + '" y="' + (y - 26) + '" text-anchor="end" data-ligne="' + cid + '">' + esc(L.rythme || frequence(L)) + '</text>';
        // ticket du prochain départ, sous la pastille
        var p = departs(L, now, 1)[0];
        var tk = e.k === 'pause' ? 'arrêt' : continu(L) ? frequence(L).replace('toutes les ', '') : (p ? (ecartJours(p.date, now) === 0 ? hhmm(p.date) : JC[p.date.getDay()].replace('.', '') + ' ' + hhmm(p.date)) : 'aucun');
        var tw = Math.max(44, tk.length * 6.8 + 16);
        var tx = Math.max(6, G.badge - tw / 2);
        extras += '<g class="ob-us-ticket ob-us-ticket-' + e.k + '" data-ligne="' + cid + '"' + sty + '><rect x="' + f(tx) + '" y="' + (y + 22) + '" width="' + f(tw) + '" height="18" rx="9"/><text x="' + f(tx + tw / 2) + '" y="' + (y + 35) + '" text-anchor="middle">' + esc(tk) + '</text></g>';
        var n = r.st.length, esp = n > 1 ? (r.st[1] - r.st[0]) : 200;
        r.st.forEach(function (x, j) {
          var dernier = j === n - 1, es = etats[L.id + ':' + j] || {}, err = es.erreur ? ' ob-us-st-erreur' : '';
          if (dernier && L.hub) stations += '<circle class="ob-us-hubpoint' + err + '" data-ligne="' + cid + '"' + sty + ' cx="' + f(x) + '" cy="' + y + '" r="6.5"/>';
          else stations += '<circle class="ob-us-station' + (dernier ? ' ob-us-st-term' : '') + err + '" data-ligne="' + cid + '"' + sty + ' cx="' + f(x) + '" cy="' + y + '" r="' + (dernier ? 10 : 8) + '"/>';
          if (es.erreur) {
            var bt = pluriel(es.erreur, 'erreur', 'erreurs'), bw = bt.length * 7 + 22;
            extras += '<circle class="ob-us-alarme" cx="' + f(x) + '" cy="' + y + '" r="12"/>' +
              '<g class="ob-us-bulle" data-ligne="' + cid + '"><rect x="' + f(x - bw / 2) + '" y="' + (y - 64) + '" width="' + f(bw) + '" height="22" rx="11"/><text x="' + f(x) + '" y="' + (y - 49) + '" text-anchor="middle">' + esc(bt) + '</text></g>';
          } else if (es.pastille) {
            // sous l'étiquette de la station, pour ne jamais couvrir le nom de la ligne ni le titre du groupe
            var ppw = es.pastille.length * 6.6 + 18, ax = dernier ? x - ppw + (L.hub ? -16 : 10) : (j === 0 ? x - 10 : x - ppw / 2);
            extras += '<g class="ob-us-pastille" data-ligne="' + cid + '"' + sty + '><rect x="' + f(ax) + '" y="' + (y + 50) + '" width="' + f(ppw) + '" height="19" rx="9.5"/><text x="' + f(ax + ppw / 2) + '" y="' + (y + 63.5) + '" text-anchor="middle">' + esc(es.pastille) + '</text></g>';
          }
          var nomSt = L.stations[j];
          if (dernier && L.hub) {
            var lt = couper(nomSt, Math.max(9, Math.min(22, Math.floor((esp - 26) * 0.52 / 6.9))));
            etiq += '<text class="ob-us-etiq ob-us-etiq-fin" data-ligne="' + cid + '" x="' + f(x - 26) + '" y="' + (y + 26) + '" text-anchor="end">' + lt.map(function (t, i) { return '<tspan x="' + f(x - 26) + '" dy="' + (i ? 14 : 0) + '">' + esc(t) + '</tspan>'; }).join('') + '</text>';
            return;
          }
          var part = n === 2 ? 0.8 : ((j === 0 || dernier) ? 0.66 : 0.58);
          var lignesTxt = couper(nomSt, Math.max(8, Math.floor(esp * part / 6.9)));
          var anc = j === 0 ? 'start' : (dernier ? 'end' : 'middle'), ex = j === 0 ? x - 8 : (dernier ? x + 9 : x);
          etiq += '<text class="ob-us-etiq" data-ligne="' + cid + '" x="' + f(ex) + '" y="' + (y + 28) + '" text-anchor="' + anc + '">' +
            lignesTxt.map(function (t, i) { return '<tspan x="' + f(ex) + '" dy="' + (i ? 14 : 0) + '">' + esc(t) + '</tspan>'; }).join('') + '</text>';
        });
      });
      s += '<g class="ob-us-ombres">' + ombres + '</g>' + traits + stations + badges + etiq + extras +
        '<g class="ob-us-anneaux"></g><g class="ob-us-trains"></g></svg>';
      return s;
    }
    function listeMobile(now, etats) {
      var h = '';
      ORDRE_HUBS.forEach(function (hub) {
        var ls = LIGNES.filter(function (L) { return L.hub === hub; });
        if (!ls.length) return;
        h += '<h4 class="ob-us-m-titre">' + esc(HUBS[hub].groupe) + '</h4>';
        ls.forEach(function (L) {
          var e = etat(L, now), p = departs(L, now, 1)[0];
          var tk = e.k === 'pause' ? 'à l’arrêt' : continu(L) ? frequence(L) : (p ? jourCourt(p.date, now) + ' ' + hhmm(p.date) : 'aucun départ');
          h += '<button type="button" class="ob-us-m" data-ligne="' + esc(L.id) + '" style="--c:' + L.couleur + '">' +
            '<span class="ob-us-m-haut"><i>' + esc(L.lettre) + '</i><span><b>' + esc(L.nom) + '</b><small>' + esc(L.rythme || frequence(L)) + '</small></span>' + pastilleEtat(e) + '</span>' +
            '<span class="ob-us-m-trajet">' + L.stations.map(function (s, j) {
              var es = etats[L.id + ':' + j] || {};
              return '<span class="ob-us-m-st' + (es.erreur ? ' ob-us-m-err' : '') + '" title="' + esc(s) + '"></span>';
            }).join('') + '</span>' +
            '<span class="ob-us-m-bas"><span>' + esc(L.stations[0]) + '</span><span>' + esc(L.stations[L.stations.length - 1]) + '</span></span>' +
            '<span class="ob-us-m-tk">Prochain départ : <b>' + esc(tk) + '</b></span>' +
          '</button>';
        });
      });
      return '<div class="ob-us-mobile">' + h + '</div>';
    }
    function dessinerCarte() {
      var W = carte.clientWidth || 900, now = new Date(), etats = etatStations();
      arreterTrains();
      etatsCourants = etats;
      if (W < 560) {
        vue = null;
        carte.classList.add('ob-us-carte-bande');
        carte.innerHTML = listeMobile(now, etats);
        return;
      }
      carte.classList.remove('ob-us-carte-bande');
      G = geometrie(Math.max(560, Math.round(W)));
      var M = mise();
      carte.innerHTML = svgCarte(M, etats, now);
      var svg = carte.querySelector('svg'), maj = svg.querySelector('.ob-us-cart-maj');
      var nbS = 0; LIGNES.forEach(function (L) { nbS += L.stations.length; });
      if (maj) maj.textContent = (demo ? 'Démonstration, ' : '') + LIGNES.length + ' lignes, ' + nbS + ' stations' + (demo ? '' : !charge ? ', lecture en cours' : ', lu à ' + heure(now) + (donnees.registre === 'base' ? '' : ', lignes génériques'));
      vue = { svg: svg, M: M, lignes: {} };
      M.rangs.forEach(function (r) { vue.lignes[r.L.id] = { r: r, arrets: r.st.map(function (x) { return x - r.xDepot; }) }; });
      if (ligneOuverte) surligner(ligneOuverte);
      demarrerTrains();
    }

    /* ---------- les trains ---------- */
    // Continu : un train à chaque passage (rythme visuel accéléré). Planifié : le train attend au dépôt, s'allume à
    // l'approche du départ et roule juste après l'heure prévue (ou tant que l'automate est en cours).
    function modeTrain(L, now) {
      var e = etat(L, now);
      if (e.k === 'pause') return 'aucun';
      if (continu(L)) return 'continu';
      if (L.statut === 'en_cours') return 'route';
      var dernier = L.horaire.cron ? cronSuivants(L.horaire.cron, new Date(now.getTime() - 25 * 60000), 1, 1)[0] : null;
      if (dernier && dernier <= now && !L.passages.some(function (x) { return new Date(x.le) >= new Date(dernier.getTime() - 10 * 60000); })) return 'route';
      var p = departs(L, now, 1)[0];
      if (p && p.date - now < 3 * 60000) return 'pret';
      return 'depot';
    }
    function intervalle(L) {
      if (L.suivi === 'mails_sortants') return stats.attente ? 20000 : (stats.recents ? 35000 : 60000);
      if (L.suivi === 'demandes_acces') return stats.demandes ? 30000 : 60000;
      var s = (L.horaire && L.horaire.intervalle_s) || 600;
      return s <= 300 ? 50000 : 75000;
    }
    function corpsTrain(L, cls) {
      var g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'ob-us-train' + (cls ? ' ' + cls : ''));
      g.setAttribute('style', '--c:' + L.couleur);
      g.setAttribute('data-ligne', L.id);
      g.innerHTML = '<g transform="scale(.95)"><rect class="ob-us-train-ombre" x="-18" y="-6" width="40" height="17" rx="8"/>' +
        '<path class="ob-us-train-corps" d="M-20 -8.5 H12 Q21 -8.5 21 0 Q21 8.5 12 8.5 H-20 Q-22 8.5 -22 6.5 V-6.5 Q-22 -8.5 -20 -8.5Z"/>' +
        '<rect class="ob-us-train-bande" x="-22" y="2.5" width="40" height="3"/>' +
        '<rect class="ob-us-vitre" x="-17" y="-5" width="6" height="5.5" rx="1.5"/><rect class="ob-us-vitre" x="-9" y="-5" width="6" height="5.5" rx="1.5"/><rect class="ob-us-vitre" x="-1" y="-5" width="6" height="5.5" rx="1.5"/>' +
        '<path class="ob-us-vitre ob-us-vitre-av" d="M8 -5 H12.5 Q17 -5 17.5 0.5 H8Z"/>' +
        '<circle class="ob-us-phare" cx="18.6" cy="4" r="1.6"/></g>';
      vue.svg.querySelector('.ob-us-trains').appendChild(g);
      return g;
    }
    function creerTrain(L, lent) {
      if (!vue || detruit || !vue.lignes[L.id]) return null;
      var t = { L: L, el: corpsTrain(L), info: vue.lignes[L.id], seg: 0, phase: 'roule', t0: null, attente: 0, pos: 0, fini: false, opacite: 0, lent: !!lent };
      trains.push(t);
      return t;
    }
    function poser(t, l) { t.el.setAttribute('transform', 'translate(' + f(t.info.r.xDepot + l) + ' ' + t.info.r.y + ')'); }
    function anneau(x, y, coul, rouge) {
      if (!vue || reduit) return;
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 9);
      c.setAttribute('class', 'ob-us-anneau' + (rouge ? ' ob-us-anneau-rouge' : ''));
      c.setAttribute('style', '--c:' + coul);
      vue.svg.querySelector('.ob-us-anneaux').appendChild(c);
      plusTard(function () { c.remove(); }, 1000);
    }
    function avancer(t, now) {
      var arr = [0].concat(t.info.arrets), L = t.L, V = t.lent ? 60 : 130;
      if (t.t0 === null) { t.t0 = now; t.depart = arr[0]; t.vers = arr[1]; t.seg = 0; }
      if (t.phase === 'roule') {
        var dist = t.vers - t.depart, dur = Math.max(450, Math.abs(dist) / V * 1000);
        var k = Math.min(1, (now - t.t0) / dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        t.pos = t.depart + dist * e; t.opacite = Math.min(1, t.opacite + 0.08);
        if (k >= 1) {
          t.seg++;
          var j = t.seg - 1, x = t.info.r.st[j], es = etatsCourants[L.id + ':' + j], err = es && es.erreur;
          anneau(x, t.info.r.y, L.couleur, err);
          if (err) t.el.classList.add('ob-us-train-alerte');
          if (t.seg >= arr.length - 1) { t.phase = 'sortie'; t.t0 = now; }
          else { t.phase = 'arret'; t.t0 = now; t.attente = err ? 1500 : (t.lent ? 1200 : 600); }
        }
      } else if (t.phase === 'arret') {
        if (now - t.t0 >= t.attente) { t.el.classList.remove('ob-us-train-alerte'); t.phase = 'roule'; t.t0 = now; t.depart = arr[t.seg]; t.vers = arr[t.seg + 1]; }
      } else if (t.phase === 'sortie') {
        t.opacite = Math.max(0, 1 - (now - t.t0) / 700);
        if (t.opacite <= 0) { t.fini = true; t.el.remove(); return; }
      }
      poser(t, t.pos);
      t.el.style.opacity = t.opacite;
    }
    var modes = {}, gares = [];
    function boucle(now) {
      raf = 0;
      if (detruit || !vue) return;
      if (!document.hidden) {
        LIGNES.forEach(function (L) {
          var m = modes[L.id];
          if ((m !== 'continu' && m !== 'route') || prochainTrain[L.id] == null) return;
          if (now >= prochainTrain[L.id]) {
            var actifs = trains.filter(function (t) { return t.L === L && !t.fini; }).length;
            if (actifs < 2) creerTrain(L, m === 'route');
            prochainTrain[L.id] = now + (m === 'route' ? 26000 : intervalle(L)) * (0.85 + Math.random() * 0.3);
          }
        });
        trains.forEach(function (t) { if (!t.fini) avancer(t, now); });
        trains = trains.filter(function (t) { return !t.fini; });
      }
      raf = requestAnimationFrame(boucle);
    }
    function demarrerTrains() {
      var now = new Date(), p = performance.now();
      gares = [];
      LIGNES.forEach(function (L, i) {
        var m = modeTrain(L, now); modes[L.id] = m;
        if (!vue.lignes[L.id] || m === 'aucun') return;
        if (m === 'depot' || m === 'pret' || reduit) {
          // train garé au dépôt, phare allumé à l'approche du départ
          var g = corpsTrain(L, 'ob-us-train-gare' + (m === 'pret' ? ' ob-us-train-pret' : ''));
          g.setAttribute('transform', 'translate(' + vue.lignes[L.id].r.xDepot + ' ' + vue.lignes[L.id].r.y + ')');
          gares.push(g);
          return;
        }
        if (prochainTrain[L.id] == null || prochainTrain[L.id] < p) prochainTrain[L.id] = p + 300 + i * 700 + Math.random() * 600;
      });
      if (!reduit && !raf) raf = requestAnimationFrame(boucle);
    }
    function arreterTrains() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      trains.forEach(function (t) { t.el.remove(); }); trains = [];
      gares.forEach(function (g) { g.remove(); }); gares = [];
    }

    /* ---------- surlignage et volet ---------- */
    function surligner(id) {
      if (vue) {
        vue.svg.classList.toggle('ob-us-focus', !!id);
        vue.svg.querySelectorAll('[data-ligne]').forEach(function (n) { n.classList.toggle('ob-us-actif', n.getAttribute('data-ligne') === id); });
      }
      legende.querySelectorAll('.ob-us-leg').forEach(function (b) { b.classList.toggle('ob-us-actif', b.dataset.ligne === id); b.setAttribute('aria-expanded', b.dataset.ligne === id ? 'true' : 'false'); });
    }
    function libelleStatut(s) { return { envoye: 'Envoyé', a_envoyer: 'En attente', en_cours: 'En cours d’envoi', echec: 'Erreur', annule: 'Annulé' }[s] || s; }
    function libelleSource(s) { return { acces: 'réponse à une demande d’accès', benevole: 'réponse à un bénévole', club: 'réponse au Club', presse: 'réponse à la presse' }[s] || 'mail du Dashboard'; }
    function libelleEspace(s) { return { exposant: 'espace exposant', partenaire: 'espace partenaire', equipe: 'espace équipe', benevole: 'espace bénévole', presse: 'espace presse' }[s] || 'espace'; }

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
        }).join('') + '</ul>' + (L.releve_le && !demo ? '<p class="ob-us-vide">Relevé ' + esc(quand(new Date(L.releve_le), now)) + '.</p>' : '');
      } else passages = '<p class="ob-us-vide">' + (charge || demo ? 'Pas encore de passage : la ligne vient d’ouvrir.' : 'Lecture en cours…') + '</p>';

      var ds = departs(L, now, continu(L) ? 3 : 6);
      var prochains = e.k === 'pause' ? '<p class="ob-us-vide">Ligne à l’arrêt.</p>' : (ds.length ? '<ul class="ob-us-v-departs">' + ds.map(function (d, i) {
        return '<li' + (i === 0 ? ' class="ob-us-v-premier"' : '') + '><b>' + hhmm(d.date) + '</b><span>' + esc(jourLong(d.date, now)) + (d.vers ? ', heure annoncée' : '') + (d.essais ? ', ' + d.essais + ' essais jusqu’à ' + heure(d.fin) : '') + '</span><em>' + esc(dans(d.date - now)) + '</em></li>';
      }).join('') + '</ul>' : '<p class="ob-us-vide">Aucun départ prévu dans les deux mois.</p>');

      var trajet = '<ol class="ob-us-trajet" style="--c:' + L.couleur + '">' + L.stations.map(function (s, j) {
        var es = etatsCourants[L.id + ':' + j] || {};
        return '<li class="' + (es.erreur ? 'ob-us-t-erreur' : '') + '"><span>' + esc(s) + '</span>' + (es.erreur ? '<em>' + pluriel(es.erreur, 'erreur', 'erreurs') + '</em>' : (es.pastille ? '<em class="ob-us-t-info">' + esc(es.pastille) + '</em>' : '')) + '</li>';
      }).join('') + '</ol>' + (L.hub ? '<p class="ob-us-v-corresp">Correspondance : <b>' + esc(HUBS[L.hub].nom) + '</b></p>' : '');

      volet.innerHTML =
        '<div class="ob-us-v-tete" style="--c:' + L.couleur + '">' +
          '<span class="ob-us-v-badge">' + esc(L.lettre) + '</span>' +
          '<div><p>Ligne ' + esc(L.lettre) + ' · voie ' + q.voie + ', ' + esc(q.court) + '</p><h3>' + esc(L.nom) + '</h3></div>' +
          '<button type="button" class="ob-us-fermer" aria-label="Fermer"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>' +
        '</div>' +
        '<div class="ob-us-v-corps">' +
          '<p class="ob-us-v-etat">' + pastilleEtat(e) + '<span>' + esc(L.rythme || frequence(L)) + '</span></p>' +
          chiffres +
          '<section><h4>Ce que fait le robot</h4><p>' + esc(L.role || '') + '</p></section>' +
          '<section><h4>Prochains départs</h4>' + prochains + '</section>' +
          '<section><h4>Le trajet</h4>' + trajet + '</section>' +
          '<section><h4>Derniers passages' + (demo ? ' <span class="ob-us-demo">démo</span>' : '') + '</h4>' + passages + '</section>' +
          '<section><h4>Où il tourne</h4><p>' + esc(q.ou) + '</p></section>' +
          (L.lien ? '<button type="button" class="ob-us-action" data-aller="' + esc(L.lien) + '">Ouvrir dans le Dashboard<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : '') +
        '</div>';
      volet.setAttribute('role', 'dialog');
      volet.setAttribute('aria-label', 'Ligne ' + L.lettre + ' : ' + L.nom);
      volet.hidden = false;
      racine.classList.add('ob-us-volet-ouvert');
      requestAnimationFrame(function () { if (!detruit) volet.classList.add('ob-us-volet-on'); });
      try { volet.querySelector('.ob-us-fermer').focus({ preventScroll: true }); } catch (x) { /* rien */ }
    }
    function fermerVolet() {
      if (!ligneOuverte) return;
      ligneOuverte = null;
      surligner(null);
      volet.classList.remove('ob-us-volet-on');
      racine.classList.remove('ob-us-volet-ouvert');
      plusTard(function () { if (!ligneOuverte) volet.hidden = true; }, reduit ? 0 : 320);
    }

    /* ---------- légende ---------- */
    function dessinerLegende() {
      var now = new Date();
      legende.innerHTML = LIGNES.map(function (L) {
        return '<li><button type="button" class="ob-us-leg" data-ligne="' + esc(L.id) + '" aria-expanded="false" style="--c:' + L.couleur + '">' +
          '<i>' + esc(L.lettre) + '</i><span><b>' + esc(L.nom) + '</b><small>' + esc(L.rythme || frequence(L)) + '</small></span>' + pastilleEtat(etat(L, now)) + '</button></li>';
      }).join('');
      var maj = donnees.majRegistre ? new Date(donnees.majRegistre) : null;
      note.innerHTML = demo
        ? 'Démo : lignes et chiffres fictifs.'
        : donnees.registre === 'base'
          ? 'Registre des automates lu dans la base' + (maj ? ' (mis à jour ' + esc(quand(maj, now)) + ')' : '') + '. Départs calculés depuis l’horaire de chaque automate ; envois de mails et demandes d’accès en direct.'
          : donnees.registre === 'attente' ? 'Lecture du registre…' : 'Registre des automates introuvable : lignes génériques affichées.';
    }

    /* ---------- événements ---------- */
    ecouter(racine, 'click', function (e) {
      var t = e.target;
      if (t.closest('.ob-us-fermer')) { fermerVolet(); return; }
      var og = t.closest('[data-onglet]');
      if (og) { onglet = og.dataset.onglet; racine.querySelectorAll('[data-onglet]').forEach(function (b) { b.setAttribute('aria-selected', b === og ? 'true' : 'false'); }); signatureQuai = ''; majQuai(); return; }
      var act = t.closest('.ob-us-action');
      if (act) { aller(act.dataset.aller); return; }
      var leg = t.closest('.ob-us-leg, .ob-us-r[data-ligne], .ob-us-c, .ob-us-m');
      if (leg) {
        var lid = leg.dataset.ligne;
        if (ligneOuverte === lid) { fermerVolet(); return; }
        ouvrirVolet(lid);
        // depuis le tableau ou la légende, on amène le plan (et son volet) à l'écran
        var sc = $('.ob-us-scene');
        if (!carte.contains(leg) && sc && sc.scrollIntoView) { var rc = sc.getBoundingClientRect(); if (rc.top > window.innerHeight * 0.55 || rc.bottom < 80) sc.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' }); }
        return;
      }
      if (t.closest('.ob-us-volet')) return;
      var n = t.closest('[data-ligne]');
      if (n && carte.contains(n)) { ouvrirVolet(n.getAttribute('data-ligne')); return; }
      if (t.closest('.ob-us-carte') && ligneOuverte) fermerVolet();
    });
    ecouter(racine, 'keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('ob-us-r') && e.target.dataset.ligne) { e.preventDefault(); ouvrirVolet(e.target.dataset.ligne); }
    });
    ecouter(carte, 'pointerover', function (e) {
      var n = e.target.closest && e.target.closest('[data-ligne]');
      if (!vue || ligneOuverte) return;
      if (n) surligner(n.getAttribute('data-ligne'));
    });
    ecouter(carte, 'pointerleave', function () { if (!ligneOuverte) surligner(null); });
    ecouter(document, 'keydown', function (e) { if (e.key === 'Escape' && ligneOuverte) fermerVolet(); });

    var ro = window.ResizeObserver ? new ResizeObserver(function () {
      var W = Math.round(carte.clientWidth);
      if (!W || Math.abs(W - largeurVue) < 2) return;
      var avant = largeurVue < 560, apres = W < 560;
      largeurVue = W;
      if (!vue || avant !== apres || Math.abs(W - (G ? G.W : 0)) > 24) { dessinerCarte(); }
    }) : null;

    function toutRedessiner() {
      LIGNES = donnees.lignes;
      stats = resumer(donnees, new Date());
      majTableau(); majQuai(); majDefile(); dessinerLegende(); dessinerCarte();
      if (ligneOuverte) { if (ligne(ligneOuverte)) ouvrirVolet(ligneOuverte); else fermerVolet(); }
    }
    // horloge, tableau et trains suivent l'heure
    var minute = -1;
    function tic() {
      if (detruit) return;
      majHorloge();
      var m = new Date().getMinutes();
      if (m !== minute) {
        minute = m; majQuai(); majTableau();
        if (vue) { var now = new Date(), change = LIGNES.some(function (L) { return modes[L.id] !== modeTrain(L, now); }); if (change) dessinerCarte(); }
      }
    }
    majHorloge();
    intervalles.push(setInterval(tic, 5000));
    intervalles.push(setInterval(function () { if (!detruit) majDefile(); }, 60000));

    largeurVue = Math.round(carte.clientWidth);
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
    if (ro) ro.observe(carte);

    return {
      detruire: function () {
        detruit = true;
        arreterTrains();
        timers.forEach(clearTimeout); timers = [];
        intervalles.forEach(clearInterval); intervalles = [];
        ecoutes.forEach(function (x) { x[0].removeEventListener(x[1], x[2], x[3]); }); ecoutes = [];
        if (ro) ro.disconnect();
        racine.remove();
      }
    };
  }

  window.FLORE_OBJETS.usine = { titre: 'L’usine des automates', monter: monter };
})();
