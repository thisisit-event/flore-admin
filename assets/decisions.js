// FLORE QG · Ce qui est décidé : tout ce que Morgan et l'équipe ont tranché, rangé par sujet, avec une recherche.
// Deux lectures, tenues par la base et jamais par l'écran :
//   l'admin complet lit le registre entier (outils_docs, outil bp2027, chemin decisions) ;
//   un membre de l'équipe reçoit seulement les lignes écrites pour ses rubriques (fonction decisions_pour_moi).
// Lecture seule : une décision se change dans une conversation avec Claude. Aucune donnée dans ce fichier public.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // Espaces insécables du français, et jamais de tiret long à l'écran
  function tx(s) { return esc(String(s == null ? '' : s).replace(/ ?[\u2013\u2014] ?/g, ', ')).replace(/ ([?:;!»%€])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (?=\d{3}\b)/g, '$1\u00a0'); }
  function plat(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[’']/g, ' ').toLowerCase(); }
  function dateFr(d) { return d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; }
  function erreurTexte(e) {
    var m = (e && e.message) || '';
    return /permission|42501|refus/i.test(m) ? 'Accès non autorisé.' : /fetch|network|Failed/i.test(m) ? 'Connexion impossible. Réessaie dans un instant.' : 'La lecture n\'a pas abouti.';
  }

  // Sujets, dans l'ordre d'affichage. Un sujet inconnu s'affiche à la fin sous son propre nom.
  var SUJETS = [
    ['commun', 'Pour toute l\'équipe'], ['produit', 'Le festival'], ['lieu', 'Le lieu'], ['billetterie', 'La billetterie'], ['exposants', 'Les exposants'],
    ['partenaires', 'Les partenaires'], ['artistes', 'Les artistes'], ['technique', 'La technique'], ['equipe', 'L\'équipe'], ['communication', 'La communication'],
    ['design', 'Le style FLORE'], ['site', 'Le site'], ['presse', 'La presse'], ['prospection', 'La prospection'], ['sejour', 'Le week-end sur place'],
    ['argent', 'L\'argent'], ['methode', 'Notre façon de travailler']
  ];
  var RUB = { exposants: 'exposants', plan: 'lieu', technique: 'technique', equipes: 'equipe', artistes: 'artistes', artistes_logistique: 'artistes', presse: 'presse', partenaires: 'partenaires', activations: 'partenaires', club: 'communication' };
  var ETATS = [['decide', 'Décidé'], ['ouvert', 'À trancher'], ['abandonne', 'Abandonné']];
  function vide() { return { admin: false, liste: [], etat: 'decide', cherche: '', ouverts: {}, ouverte: false }; }
  var S = vide();
  function titre(d) { var x = SUJETS.find(function (s) { return s[0] === d; }); return x ? x[1] : d.charAt(0).toUpperCase() + d.slice(1); }
  function rang(d) { var i = SUJETS.findIndex(function (s) { return s[0] === d; }); return i < 0 ? 99 : i; }
  function preparer(x) { x.plat = plat([x.question, x.decision, x.mots, titre(x.domaine)].join(' ')); return x; }

  async function lire() {
    var c = api.client, comme = window.QG && QG.apercu ? QG.apercu() : null, r;
    if (S.admin && !comme) {
      r = await c.from('outils_docs').select('doc_id,donnees').eq('outil', 'bp2027').eq('chemin', 'decisions').order('doc_id').range(0, 999);
      if (r.error) throw r.error;
      var tout = r.data || [];
      for (var de = 1000; r.data && r.data.length === 1000; de += 1000) {   // au-delà de 1 000 lignes, la base coupe : on lit la suite
        r = await c.from('outils_docs').select('doc_id,donnees').eq('outil', 'bp2027').eq('chemin', 'decisions').order('doc_id').range(de, de + 999);
        if (r.error) throw r.error;
        tout = tout.concat(r.data || []);
      }
      S.liste = tout.map(function (l) { var d = l.donnees || {}; return preparer({ id: l.doc_id, domaine: d.domaine || 'methode', question: d.question || l.doc_id, decision: d.decision || '', mots: d.mots, date: d.date || '', etat: d.etat || 'decide' }); });
    } else {
      r = await c.rpc('decisions_pour_moi', { p_comme: comme ? comme.email : null });
      if (r.error) throw r.error;
      S.liste = (r.data || []).map(function (l, i) {
        var rub = l.rubriques || [], d = rub.indexOf('commun') >= 0 ? 'commun' : rub.map(function (x) { return RUB[x]; }).filter(Boolean)[0] || 'commun';
        return preparer({ id: l.sujet, domaine: d, question: l.question, decision: l.decision, date: l.date, etat: 'decide', ordre: i });
      });
    }
  }

  function carte(x, avecSujet) {
    return '<li class="dec-l"><h3>' + tx(x.question) + '</h3><p>' + tx(x.decision) + '</p>' +
      '<small>' + (avecSujet ? esc(titre(x.domaine)) + ', ' : '') + (x.date ? esc(dateFr(x.date)) : 'sans date') + '</small></li>';
  }
  function parDate(a, b) { return a.ordre != null ? a.ordre - b.ordre : String(b.date || '').localeCompare(String(a.date || '')) || a.question.localeCompare(b.question, 'fr'); }
  function corps() {
    var mots = plat(S.cherche).split(/\s+/).filter(Boolean);
    if (mots.length) {   // la recherche regarde partout, décidé ou non, et dit l'état
      var t = S.liste.filter(function (x) { return mots.every(function (m) { return x.plat.indexOf(m) >= 0; }); }).sort(parDate);
      if (!t.length) return '<div class="ui-etat"><b>Rien sur « ' + tx(S.cherche) + ' »</b><p>Essaie un mot plus court, ou un autre mot.</p></div>';
      return ETATS.map(function (e) {
        var l = t.filter(function (x) { return x.etat === e[0]; });
        return l.length ? '<h2 class="dec-t">' + e[1] + ' <span>' + l.length + '</span></h2><ul class="dec-ul">' + l.map(function (x) { return carte(x, true); }).join('') + '</ul>' : '';
      }).join('');
    }
    var liste = S.liste.filter(function (x) { return x.etat === S.etat; }), g = {};
    if (!liste.length) return '<div class="ui-etat"><b>Rien ici pour le moment</b></div>';
    liste.forEach(function (x) { (g[x.domaine] = g[x.domaine] || []).push(x); });
    return Object.keys(g).sort(function (a, b) { return rang(a) - rang(b) || a.localeCompare(b); }).map(function (d) {
      return '<details class="dec-g" data-sujet="' + esc(d) + '"' + (S.ouverts[d] ? ' open' : '') + '><summary><span>' + esc(titre(d)) + '</span><b>' + g[d].length + '</b></summary><ul class="dec-ul">' +
        g[d].sort(parDate).map(function (x) { return carte(x); }).join('') + '</ul></details>';
    }).join('');
  }
  function majCorps() {
    var c = $('#dec-corps'); if (!c) return;
    c.innerHTML = corps();
    var o = $('#dec-etats'); if (o) o.hidden = !!S.cherche.trim();
  }
  function rendre() {
    var v = $('#dec-vue'); if (!v) return;
    var n = {}; S.liste.forEach(function (x) { n[x.etat] = (n[x.etat] || 0) + 1; });
    var complet = S.liste.some(function (x) { return x.etat !== 'decide'; });
    v.innerHTML = '<header class="dec-tete"><h1>Ce qui est décidé</h1><p>' + (S.admin ? 'Tout ce que nous avons tranché, au même endroit.' : 'Les règles de FLORE utiles à ton travail. Une question en plus ? Demande à Morgan.') + '</p>' +
      '<input type="search" id="dec-cherche" aria-label="Chercher une décision" placeholder="Chercher un mot" autocomplete="off" value="' + esc(S.cherche) + '"></header>' +
      (complet ? '<div class="dec-etats" id="dec-etats" role="group" aria-label="État des décisions">' + ETATS.map(function (e) {
        return '<button type="button" data-etat="' + e[0] + '" aria-pressed="' + (S.etat === e[0]) + '">' + e[1] + ' <span>' + (n[e[0]] || 0) + '</span></button>';
      }).join('') + '</div>' : '') + '<div id="dec-corps" aria-live="polite"></div>';
    majCorps();
  }
  function lier() {
    var v = $('#dec-vue');
    v.addEventListener('input', function (e) { if (e.target.id === 'dec-cherche') { S.cherche = e.target.value; majCorps(); } });
    v.addEventListener('click', function (e) {
      var b = e.target.closest('[data-etat]'); if (!b) return;
      S.etat = b.dataset.etat;
      v.querySelectorAll('[data-etat]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      majCorps();
    });
    v.addEventListener('toggle', function (e) { var d = e.target; if (d.matches && d.matches('details[data-sujet]')) S.ouverts[d.dataset.sujet] = d.open; }, true);
  }

  async function ouvrir(reste, ctx) {
    ctx = ctx || (window.QG ? QG.contexte() : {});
    S.admin = !!ctx.admin; S.ouverte = true; window.scrollTo(0, 0);
    $('#vue').innerHTML = '<div id="dec-vue" class="dec-vue"></div>'; lier();
    var v = $('#dec-vue'); if (UI && UI.squelette) UI.squelette(v, 5); else v.textContent = 'Chargement…';
    try { await lire(); }
    catch (e) {
      if (!S.ouverte || !v.isConnected) return;
      if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: erreurTexte(e), reessayer: function () { ouvrir(reste, ctx); } }); else v.textContent = erreurTexte(e);
      return;
    }
    if (!S.ouverte || !v.isConnected) return;
    if (!S.admin) S.liste.forEach(function (x) { S.ouverts[x.domaine] = true; });   // peu de lignes : tout est déplié
    rendre();
  }
  window.QG_DECISIONS = {
    ouvrir: ouvrir,
    quitter: function () { S.ouverte = false; },
    reinitialiser: function () { S = vide(); }
  };
})();
