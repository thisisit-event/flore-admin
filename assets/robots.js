// FLORE QG · L'équipe des robots : l'organigramme des automatisations, du patron aux robots (demande de Morgan, 01/01/2027).
// Aucun nom, rôle ni horaire dans ce fichier public : tout vient d'UN document en base (outils_docs, outil bp2027, chemin robots,
// doc courant), calculé hors dépôt par equipe_robots.py à partir du planning réel. Lecture seule, administrateur complet seulement.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI, VIEUX = 30 * 36e5, ouverte = false;
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tx(s) { return esc(s).replace(/ ([?:;!»%€])/g, '\u00a0$1').replace(/(\d) h(?: (\d\d))?(?!\w)/g, function (m, a, b) { return a + '\u00a0h' + (b ? '\u00a0' + b : ''); }); }
  function liste(x) { return Array.isArray(x) ? x : []; }
  function jourDe(d) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d); }
  function heure(d) { return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: 'numeric', minute: '2-digit' }).format(d).replace(':', ' h ').replace(/ h 00$/, ' h'); }
  function quand(iso) {
    var d = new Date(iso); if (!iso || isNaN(d)) return '';
    var j = Math.round((Date.parse(jourDe(new Date())) - Date.parse(jourDe(d))) / 864e5);
    return j === 0 ? 'aujourd\'hui à ' + heure(d) : j === 1 ? 'hier à ' + heure(d) : 'le ' + new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long' }).format(d).replace(/^1 /, '1er ');
  }
  function jourLong(iso) { return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso)).replace(/ 1 /, ' 1er ') + ' à ' + heure(new Date(iso)); }

  function robot(r, vieux) {
    var tard = r.retard && !vieux, etat = vieux || tard ? '' : r.passe ? 'Passé ' + tx(quand(r.passe)) : 'Pas encore passé';
    return '<li><details class="ro-r"' + (large() ? ' open' : '') + '><summary><h3>' + tx(r.nom) + '</h3><p>' + tx(r.role) + '</p>' +
      (tard ? '<small class="ro-tard">En retard, dernier passage ' + tx(quand(r.passe)) + '</small>' : '') + '</summary><small>' + [tx(r.rythme), etat].filter(Boolean).join('<br>') + '</small></details></li>';
  }
  // Téléphone : le nom et le rôle, l'horaire et le dernier passage au toucher. Ordinateur : tout est ouvert.
  function large() { return window.matchMedia('(min-width: 761px)').matches; }
  function paire(t, l) { return l.length ? '<section class="ro-bas"><h2>' + t + '</h2><ul>' + l.join('') + '</ul></section>' : ''; }
  function rendre(d) {
    var eq = liste(d.equipes), n = eq.reduce(function (s, e) { return s + liste(e.robots).length; }, 0);
    var vieux = !(Date.now() - Date.parse(d.calcule_le) < VIEUX), p = liste(d.patron), g = liste(d.directeur);
    $('#ro-vue').innerHTML = '<header class="ro-tete"><h1>L\'équipe des robots</h1><p>' + n + ' robots au travail, dans ' + eq.length + ' équipes.' +
      (large() ? '' : ' Touche un robot pour voir quand il passe.') +
      (vieux ? ' <b>Les derniers passages ne sont plus à jour.</b>' : '') + '</p></header>' +
      '<div class="ro-haut"><div class="ro-patron"><h2>' + tx(p[0]) + '</h2><p>' + tx(p[1]) + '</p></div>' +
      '<div class="ro-dg"><h2>' + tx(g[0]) + '</h2><p>' + tx(g[1]) + '</p><div class="ro-conseil"><p>' + tx(d.conseil) + '</p><ul>' +
      liste(d.conseillers).map(function (c) { return '<li><h3>' + tx(c[0]) + '</h3><p>' + tx(c[1]) + '</p></li>'; }).join('') + '</ul>' + (d.essai ? '<small>' + tx(d.essai) + '</small>' : '') + '</div></div></div>' +
      '<div class="ro-equipes">' + eq.map(function (e) {
        return '<section class="ro-eq"><header><h2>' + tx(e.nom) + '</h2><p>' + tx(e.role) + '</p>' + (e.chat ? '<small>' + tx(e.chat) + '</small>' : '') + '</header>' +
          (liste(e.robots).length ? '<ul>' + e.robots.map(function (r) { return robot(r, vieux); }).join('') + '</ul>' : '') + '</section>';
      }).join('') + '</div><div class="ro-pied">' +
      paire('Missions à date fixe', liste(d.missions).filter(function (m) { return Date.parse(m.le) > Date.now(); }).map(function (m) { return '<li><h3>' + tx(m.nom) + '</h3><p>' + tx(jourLong(m.le)) + '</p></li>'; })) +
      paire('À créer, pas encore décidé', liste(d.a_creer).map(function (a) { return '<li><h3>' + tx(a[0]) + '</h3><p>' + tx(a[1]) + '</p></li>'; })) +
      paire('En coulisses, sur le Mac', liste(d.coulisses).map(function (a) { return '<li><p>' + tx(a) + '</p></li>'; })) + '</div>';
  }
  // Démonstration locale (?demo-robots) : tout est inventé
  function demo() {
    var r = function (n, t) { return { nom: 'Robot ' + n, role: 'Exemple de rôle, en une phrase inventée', rythme: 'Chaque jour à 10 h 30', passe: new Date(Date.now() - n * 36e5).toISOString(), retard: !!t }; };
    return { calcule_le: new Date().toISOString(), patron: ['Camille', 'Exemple'], directeur: ['Direction', 'Exemple de rôle'], conseil: 'Deux avis inventés', conseillers: [['Avis A', 'Exemple'], ['Avis B', 'Exemple']],
      equipes: [{ nom: 'Équipe A', chat: 'Chat A', role: 'Exemple', robots: [r(1), r(30, true)] }, { nom: 'Équipe B', chat: 'Chat B', role: 'Exemple', robots: [] }], missions: [], a_creer: [['Exemple', 'Inventé']], coulisses: ['Exemple'] };
  }
  async function ouvrir(reste, ctx) {
    var q = window.QG.moi; ouverte = true;
    if (!q.admin && !q.demo) { $('#vue').innerHTML = '<div class="vide">Cet écran est réservé à l\'administrateur.</div>'; return; }
    $('#vue').innerHTML = '<div id="ro-vue" class="ro-vue"></div>'; window.scrollTo(0, 0);
    if (q.demo) return rendre(demo());
    var v = $('#ro-vue'); UI.squelette(v, 5);
    try {
      var r = await api.client.from('outils_docs').select('donnees').eq('outil', 'bp2027').eq('chemin', 'robots').eq('doc_id', 'courant').maybeSingle();
      if (!ouverte || !v.isConnected) return;
      if (r.error) throw r.error;
      if (!r.data || !liste((r.data.donnees || {}).equipes).length) throw new Error('vide');
      rendre(r.data.donnees);
    } catch (e) {
      if (ouverte && v.isConnected) UI.erreurBloc(v, { texte: 'L\'équipe est illisible pour l\'instant.', reessayer: function () { ouvrir(reste, ctx); } });
    }
  }
  window.QG_ROBOTS = { ouvrir: ouvrir, quitter: function () { ouverte = false; } };
})();
