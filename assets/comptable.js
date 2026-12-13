// FLORE QG · Espace comptable : les questions de FLORE à l'expert-comptable, triées par échéance.
// Présentation proche des outils que la comptable utilise déjà (cartes de chiffres, onglets à compteur, tableau,
// statuts en pastilles), sans aucune marque tierce. Vouvoiement.
// Côté comptable : « Répondre » ou « Je vérifie », rien d'autre (fonction compta_repondre).
// Côté admin complet : en plus « Marquer comme lue » et « Clore » (fonction compta_question_vue).
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dateFr(d, long) {
    if (!d) return '';
    var x = new Date(String(d).length === 10 ? d + 'T12:00:00' : d);
    return x.toLocaleDateString('fr-FR', long ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function erreurTexte(e) {
    var m = (e && (e.message || e.error_description)) || '';
    if (/permission|42501|refus/i.test(m)) return 'Action non autorisée.';
    if (/fetch|network|Failed/i.test(m)) return 'Connexion impossible. Réessayez dans un instant.';
    return m && m.length < 160 && !/[{}_]{2}|violates|constraint|syntax/.test(m) ? m : 'L\'enregistrement n\'a pas abouti.';
  }
  function toast(m, type) { if (UI && UI.toast) UI.toast(m, { type: type }); }
  function ok(r) { if (r && r.error) throw r.error; return r; }

  var STATUT = { a_traiter: ['À traiter', 'cpt-p-a'], en_verification: ['En vérification', 'cpt-p-v'], repondu: ['Répondue', 'cpt-p-r'], close: ['Close', 'cpt-p-c'] };
  function ouverte(x) { return x.statut === 'a_traiter' || x.statut === 'en_verification'; }
  var ONGLETS = [
    { id: 'traiter', titre: 'À traiter', f: ouverte },
    { id: 'urgentes', titre: 'Urgentes', f: function (x) { return x.priorite === 1 && ouverte(x); } },
    { id: 'repondues', titre: 'Répondues', f: function (x) { return !ouverte(x); } },
    { id: 'tout', titre: 'Tout', f: function () { return true; } }
  ];

  var S = { ouverte: false, ctx: null, liste: [], onglet: null, ouvert: null, edition: null, cherche: '' };
  async function lire() {
    var r = await api.client.from('questions_compta').select('*').order('priorite').order('ordre').order('num');
    if (r.error) throw r.error; S.liste = r.data || [];
  }
  function nouveau(x) { return !!x.repondu_le && (!x.vu_par_morgan_le || x.vu_par_morgan_le < x.repondu_le) && x.statut !== 'close'; }
  function majPastille() {
    if (!window.QG || !QG.pastille || !S.ctx) return;
    var n = S.ctx.admin ? S.liste.filter(nouveau).length : S.liste.filter(ONGLETS[1].f).length;
    if (S.ctx.admin) { // l'espace est rangé dans Compta : pastille sur Compta et sur le lien du sous-menu
      QG.pastille('compta', n, n > 1 ? n + ' réponses de la comptable à lire' : 'Une réponse de la comptable à lire');
      var l = document.querySelector('.qg-sous-plus a[href="/comptable"] .cpt-sous-n, .qg-sous-plus a[href="#/comptable"] .cpt-sous-n'); if (l) l.textContent = n ? String(n) : '';
      return;
    }
    QG.pastille('comptable', n, S.ctx.admin ? (n > 1 ? n + ' réponses à lire' : 'Une réponse à lire') : (n > 1 ? n + ' questions urgentes' : 'Une question urgente'));
  }

  function detail(x, w, adm) {
    var h = '<div class="cpt-detail">';
    if (x.contexte) h += '<div class="cpt-bloc"><span class="cpt-lib">Pourquoi nous vous le demandons</span><p>' + esc(x.contexte).replace(/\n/g, '<br>') + '</p></div>';
    if (x.enjeu) h += '<div class="cpt-bloc"><span class="cpt-lib">Enjeu</span><p>' + esc(x.enjeu) + '</p></div>';
    if (x.reponse) h += '<div class="cpt-bloc cpt-bloc-rep"><span class="cpt-lib">' + (adm ? 'Réponse de la comptable' : 'Votre réponse') + (x.repondu_le ? ' du ' + esc(dateFr(x.repondu_le, true)) : '') + '</span><p>' + esc(x.reponse).replace(/\n/g, '<br>') + '</p></div>';
    if (w && S.edition === x.num) {
      return h + '<form class="cpt-form" data-cpt-form><label for="cpt-rep-' + x.num + '" class="cpt-lib">Votre réponse</label>' +
        '<textarea id="cpt-rep-' + x.num + '" name="reponse" rows="5" maxlength="6000" required>' + esc(x.reponse || '') + '</textarea>' +
        '<div class="cpt-actions"><button class="cpt-btn cpt-btn-p">Envoyer la réponse</button>' +
        (x.statut === 'a_traiter' ? '<button type="button" class="cpt-btn" data-cpt="verifier">Je vérifie et je reviens vers vous</button>' : '') +
        '<button type="button" class="cpt-btn cpt-btn-l" data-cpt="annuler">Fermer</button></div></form></div>';
    }
    var b = '';
    if (w && x.statut !== 'close') {
      b += '<button class="cpt-btn cpt-btn-p" data-cpt="repondre">' + (x.reponse ? 'Modifier la réponse' : 'Répondre') + '</button>';
      if (x.statut === 'a_traiter') b += '<button class="cpt-btn" data-cpt="verifier">Je vérifie et je reviens vers vous</button>';
    }
    if (adm && nouveau(x)) b += '<button class="cpt-btn cpt-btn-p" data-cpt="vu">Marquer comme lue</button>';
    if (adm && x.statut !== 'close' && x.reponse) b += '<button class="cpt-btn" data-cpt="clore">Clore la question</button>';
    return h + (b ? '<div class="cpt-actions">' + b + '</div>' : '') + '</div>';
  }

  function ligne(x, w, adm) {
    var st = STATUT[x.statut] || STATUT.a_traiter, ouvert = S.ouvert === x.num;
    var ech = x.echeance && ouverte(x) ? dateFr(x.echeance) : '';
    return '<div class="cpt-ligne' + (ouvert ? ' ouvert' : '') + (adm && nouveau(x) ? ' cpt-neuf' : '') + '" data-num="' + x.num + '">' +
      '<button type="button" class="cpt-row" data-cpt="basculer" aria-expanded="' + ouvert + '">' +
      '<span class="cpt-c-st"><span class="cpt-pill ' + st[1] + '">' + st[0] + '</span></span>' +
      '<span class="cpt-c-ech">' + (ech ? esc(ech) : '<span class="cpt-gris">' + (ouverte(x) ? 'Sans date' : dateFr(x.repondu_le) || '') + '</span>') + '</span>' +
      '<span class="cpt-c-q"><small>' + esc(x.theme) + (x.priorite === 1 && ouverte(x) ? ' · urgent' : '') + '</small><span>' + esc(x.question) + '</span></span>' +
      (w && ouverte(x) && !ouvert ? '<span class="cpt-c-cta">' + (x.statut === 'en_verification' ? 'Compléter' : 'Répondre') + '</span>'
        : '<span class="cpt-c-ch" aria-hidden="true"><svg viewBox="0 0 10 6" width="10" height="6"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></span>') +
      '</button>' + (ouvert ? detail(x, w, adm) : '') + '</div>';
  }

  function rendre() {
    var z = $('#cpt-vue'); if (!z) return;
    var adm = !!(S.ctx && S.ctx.admin), w = !!(S.ctx && S.ctx.ecriture) && !S.ctx.apercu;
    var total = S.liste.length;
    var nT = S.liste.filter(ONGLETS[0].f).length, nU = S.liste.filter(ONGLETS[1].f).length, nR = S.liste.filter(ONGLETS[2].f).length;
    var prenom = window.QG && QG.profil ? QG.profil().prenom : '';
    var og = ONGLETS.find(function (o) { return o.id === S.onglet; }) || ONGLETS[0];
    var q = S.cherche.trim().toLowerCase();
    var vis = S.liste.filter(og.f).filter(function (x) { return !q || (x.question + ' ' + x.theme + ' ' + (x.contexte || '') + ' ' + (x.reponse || '')).toLowerCase().indexOf(q) >= 0; });
    var nN = S.liste.filter(nouveau).length, pct = total ? Math.round(nR / total * 100) : 0;
    var titre, texte, cta = '';
    if (adm) {
      titre = 'Espace comptable : ' + (nN ? '<em>' + nN + ' réponse' + (nN > 1 ? 's' : '') + ' à lire</em>.' : '<em>aucune réponse nouvelle</em>.');
      texte = 'Ce que voit la comptable, au vous. Une réponse nouvelle est marquée d\'un trait vert\u00a0: «\u00a0Marquer comme lue\u00a0», puis «\u00a0Clore\u00a0» quand le sujet est réglé.';
    } else {
      var bj = 'Bonjour' + (prenom ? ' ' + esc(prenom) : '') + ', ';
      titre = nU ? bj + '<em>' + nU + ' question' + (nU > 1 ? 's urgentes' : ' urgente') + '</em> ' + (nU > 1 ? 'vous attendent.' : 'vous attend.')
        : nT ? bj + '<em>' + nT + ' question' + (nT > 1 ? 's restent' : ' reste') + '</em> ouverte' + (nT > 1 ? 's.' : '.')
        : bj + '<em>tout est répondu.</em> Merci\u00a0!';
      texte = nT ? (nU ? 'Elles sont à régler avant le 31 décembre. ' : '') + 'Cliquez sur une question\u00a0: la zone de réponse s\'ouvre, quelques mots suffisent. Si vous avez besoin de temps, «\u00a0Je vérifie\u00a0» nous prévient. Votre réponse nous arrive directement, sans e-mail.'
        : 'Vos réponses sont toutes arrivées. Nous reviendrons ici si une nouvelle question se pose.';
      if (w && nT) cta = '<button type="button" class="cpt-btn cpt-btn-p cpt-btn-grand" data-cpt-go>' + (nU ? 'Répondre aux urgentes' : 'Répondre aux questions') + ' <span aria-hidden="true">→</span></button>';
    }
    var h = '<section class="cpt-hero"><div class="cpt-hero-t"><p class="cpt-dossier">MG ENTERTAINMENT · FLORE Festival<span class="cpt-direct"><span></span>En direct</span></p>' +
      '<h1>' + titre + '</h1><p class="cpt-intro">' + texte + '</p>' +
      '<div class="cpt-hero-bas">' + cta + '<div class="cpt-prog"><b>' + nR + ' / ' + total + '</b> réponse' + (nR > 1 ? 's' : '') + ' reçue' + (nR > 1 ? 's' : '') + '<div class="cpt-barre"><span style="width:' + pct + '%"></span></div></div></div></div></section>';
    h += '<div class="cpt-outils"><label class="cpt-cherche"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>' +
      '<input type="search" placeholder="Rechercher une question…" aria-label="Rechercher une question" value="' + esc(S.cherche) + '" data-cpt-cherche></label></div>';
    h += '<div class="cpt-onglets" role="tablist">' + ONGLETS.map(function (o) {
      var n = S.liste.filter(o.f).length;
      return '<button type="button" role="tab" aria-selected="' + (o.id === og.id) + '" data-cpt-onglet="' + o.id + '">' + o.titre + ' <span class="cpt-n' + (o.id === 'urgentes' && n ? ' cpt-n-rouge' : '') + '">' + n + '</span></button>';
    }).join('') + '</div>';
    h += '<div class="cpt-table"><div class="cpt-tete-t" aria-hidden="true"><span>Statut</span><span>' + (og.id === 'repondues' ? 'Répondue le' : 'Échéance') + '</span><span>Question</span><span></span></div>';
    h += vis.length ? vis.map(function (x) { return ligne(x, w, adm); }).join('')
      : '<div class="cpt-vide">' + (q ? 'Aucune question ne correspond à «\u00a0' + esc(S.cherche) + '\u00a0».' : og.id === 'traiter' ? 'Tout est répondu. Merci !' : 'Aucune question ici.') + '</div>';
    h += '</div><p class="cpt-pied">' + vis.length + ' question' + (vis.length > 1 ? 's' : '') + (vis.length !== total ? ' sur ' + total : '') + '</p>';
    var focus = document.activeElement && document.activeElement.matches && document.activeElement.matches('[data-cpt-cherche]');
    z.innerHTML = h;
    if (focus) { var i = $('[data-cpt-cherche]', z); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
    majPastille();
  }

  // Ouvre une ligne ; pour une question ouverte et un compte qui peut répondre, la zone de réponse est prête
  function ouvrirLigne(num) {
    var x = S.liste.find(function (y) { return y.num === num; });
    var w = !!(S.ctx && S.ctx.ecriture) && !S.ctx.apercu;
    S.ouvert = num; S.edition = x && w && ouverte(x) ? num : null;
    rendre();
    var l = num != null && $('#cpt-vue [data-num="' + num + '"]');
    if (l) { l.scrollIntoView({ block: 'start', behavior: 'smooth' }); var ta = $('textarea', l); if (ta) ta.focus({ preventScroll: true }); }
  }

  var lie = false;
  function lier() {
    if (lie) return; lie = true;
    document.addEventListener('click', async function (ev) {
      if (!S.ouverte) return;
      if (ev.target.closest('#cpt-vue [data-cpt-go]')) {
        S.onglet = S.liste.some(ONGLETS[1].f) ? 'urgentes' : 'traiter'; S.cherche = '';
        var prem = S.liste.filter(ONGLETS.find(function (o) { return o.id === S.onglet; }).f)[0];
        return ouvrirLigne(prem ? prem.num : null);
      }
      var t = ev.target.closest('#cpt-vue [data-cpt-onglet]');
      if (t) { S.onglet = t.dataset.cptOnglet; S.ouvert = null; S.edition = null; return rendre(); }
      var b = ev.target.closest('#cpt-vue [data-cpt]'); if (!b) return;
      var num = Number(b.closest('[data-num]').dataset.num), a = b.dataset.cpt;
      if (a === 'basculer') { return ouvrirLigne(S.ouvert === num ? null : num); }
      if (a === 'repondre') { S.edition = num; rendre(); var ta = $('#cpt-rep-' + num); if (ta) ta.focus(); return; }
      if (a === 'annuler') { S.edition = null; S.ouvert = null; return rendre(); }
      b.disabled = true;
      try {
        if (a === 'verifier') { ok(await api.client.rpc('compta_repondre', { p_num: num, p_reponse: null, p_statut: 'en_verification' })); toast('C\'est noté : vous vérifiez.'); }
        if (a === 'vu') ok(await api.client.rpc('compta_question_vue', { p_num: num, p_close: false }));
        if (a === 'clore') { ok(await api.client.rpc('compta_question_vue', { p_num: num, p_close: true })); toast('Question close.'); }
        await lire(); rendre();
      } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
    });
    document.addEventListener('input', function (ev) {
      if (S.ouverte && ev.target.matches && ev.target.matches('#cpt-vue [data-cpt-cherche]')) { S.cherche = ev.target.value; S.ouvert = null; rendre(); }
    });
    document.addEventListener('submit', async function (ev) {
      var f = S.ouverte && ev.target.closest('#cpt-vue [data-cpt-form]'); if (!f) return;
      ev.preventDefault();
      var txt = String(new FormData(f).get('reponse') || '').trim();
      if (!txt) return toast('Écrivez votre réponse.', 'erreur');
      var btn = f.querySelector('button'); btn.disabled = true;
      try {
        ok(await api.client.rpc('compta_repondre', { p_num: Number(f.closest('[data-num]').dataset.num), p_reponse: txt, p_statut: 'repondu' }));
        S.edition = null; S.ouvert = null; toast('Réponse envoyée, merci.'); await lire(); rendre();
      } catch (e) { btn.disabled = false; toast(erreurTexte(e), 'erreur'); }
    });
  }

  async function ouvrir(reste, ctx) {
    S.ctx = ctx || {}; S.ouverte = true; S.edition = null; S.ouvert = null; window.scrollTo(0, 0);
    $('#vue').innerHTML = '<div id="cpt-vue" class="cpt-vue"></div>';
    lier();
    var v = $('#cpt-vue'); if (UI && UI.squelette) UI.squelette(v, 5); else v.textContent = 'Chargement…';
    try { await lire(); }
    catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire les questions. ' + erreurTexte(e), reessayer: function () { ouvrir(reste, ctx); } }); return; }
    if (!S.onglet) S.onglet = S.ctx.admin && S.liste.some(nouveau) ? 'repondues' : 'traiter';
    if (S.ouverte) rendre();
  }
  // Pastille de la barre latérale, même onglet fermé
  async function demarrer() {
    if (!window.QG) return;
    S.ctx = QG.contexte('comptable');
    if (S.ctx.admin && QG.complementSous) QG.complementSous('compta', function () {
      var n = S.liste.filter(nouveau).length;
      return '<a href="#/comptable"><span>Espace comptable</span><small class="cpt-sous-n">' + (n || '') + '</small></a>';
    }, { fin: true });
    try { await lire(); majPastille(); } catch (e) { /* la pastille attendra l'ouverture */ }
  }

  window.QG_COMPTABLE = {
    ouvrir: ouvrir, demarrer: demarrer,
    quitter: function () { S.ouverte = false; S.edition = null; },
    reinitialiser: function () { S.ouverte = false; S.liste = []; S.onglet = null; S.cherche = ''; }
  };
})();
