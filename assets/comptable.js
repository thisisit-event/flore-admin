// FLORE QG · Espace comptable : nos questions à l'expert-comptable, rangées par sujet, avec un état net pour chacune.
// Version « rendez-vous » (20/12/2026) :
//   en-tête « N sur M répondues », sujets avec leur avancement, pastille par question (À répondre, À confirmer,
//   Décision de Morgan, Répondue), « qui répond » écrit en clair, ce que nous savons déjà (piste et source), réponse saisie
//   dans la page (brouillon gardé sur l'ordinateur), mode réunion plein écran lisible à deux, version imprimable.
// Qui écrit quoi (fonction compta_repondre, migration 20261221090000) :
//   la comptable, connectée à son espace, répond en son nom (mode « espace ») ;
//   l'admin complet (Morgan) note ce que dit la comptable pendant le rendez-vous (mode « reunion ») ; sa saisie est marquée
//   lue, il n'a pas de pastille pour lui-même ; sa décision s'inscrit par compta_decider. Aucun e-mail ne part.
// Sans la migration 20261221090000, l'écran marche en version réduite (pas de piste, ni « à confirmer », ni décision).
// Aucune donnée dans ce fichier : questions, noms et réponses viennent de la base. Vouvoiement côté comptable.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // Texte affiché (jamais dans un champ) : espaces insécables du français avant ? : ; ! » %, après «, dans 1 300 et devant €
  function tx(s) { return esc(s).replace(/ ([?:;!»%€])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (?=\d{3}\b)/g, '$1\u00a0'); }
  function br(s) { return tx(s).replace(/\n/g, '<br>'); }
  function dateFr(d, long) {
    if (!d) return '';
    var x = new Date(String(d).length === 10 ? d + 'T12:00:00' : d);
    return x.toLocaleDateString('fr-FR', long ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short' });
  }
  function erreurTexte(e) {
    var m = (e && (e.message || e.error_description)) || '';
    if (/permission|42501|refus/i.test(m)) return 'Action non autorisée.';
    if (/fetch|network|Failed/i.test(m)) return 'Connexion impossible. Réessayez dans un instant.';
    return m && m.length < 160 && !/[{}_]{2}|violates|constraint|syntax/.test(m) ? m : 'L\'enregistrement n\'a pas abouti.';
  }
  function toast(m, type) { if (UI && UI.toast) UI.toast(m, { type: type }); }
  function ok(r) { if (r && r.error) throw r.error; return r; }
  function cssId(s) { return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/[^\w-]/g, '_'); }

  // ---------------------------------------------------------------- États
  var V2 = false;   // colonnes de la migration 20261221090000 présentes
  function etat(x) {
    if (x.regroupee_avec) return 'regroupee';
    if (x.statut === 'repondu' || x.statut === 'close') return 'repondue';
    if (x.statut === 'a_confirmer') return 'confirmer';
    if (x.statut === 'decision') return 'decision';
    if (x.statut === 'en_verification') return 'verif';
    return 'repondre';
  }
  var PASTILLE = {
    repondre: ['À répondre', 'cpt-p-rep'], verif: ['Elle vérifie', 'cpt-p-verif'], confirmer: ['À confirmer', 'cpt-p-conf'],
    decision: ['Décision de Morgan', 'cpt-p-dec'], repondue: ['Répondue', 'cpt-p-ok'], regroupee: ['Regroupée', 'cpt-p-grp']
  };
  function libelle(x) {
    var e = etat(x);
    if (e === 'regroupee') return 'Regroupée avec n° ' + x.regroupee_avec;
    if (e === 'verif') return adm() ? 'Elle vérifie' : 'Vous vérifiez';
    return PASTILLE[e][0];
  }
  function pastille(x) { return '<span class="cpt-pill ' + PASTILLE[etat(x)][1] + '">' + esc(libelle(x)) + '</span>'; }
  function active(x) { return etat(x) !== 'regroupee'; }
  function ouverte(x) { var e = etat(x); return e === 'repondre' || e === 'verif' || e === 'confirmer' || e === 'decision'; }
  function pourComptable(x) { var e = etat(x); return e === 'repondre' || e === 'verif' || e === 'confirmer'; }
  var FILTRES = [
    { id: 'tout', titre: 'Toutes', f: active },
    { id: 'repondre', titre: 'À répondre', f: function (x) { var e = etat(x); return e === 'repondre' || e === 'verif'; } },
    { id: 'confirmer', titre: 'À confirmer', f: function (x) { return etat(x) === 'confirmer'; }, v2: true },
    { id: 'decision', titre: 'Décision de Morgan', f: function (x) { return etat(x) === 'decision'; }, v2: true },
    { id: 'repondue', titre: 'Répondues', f: function (x) { return etat(x) === 'repondue'; } }
  ];
  function filtre(id) { return (FILTRES.find(function (f) { return f.id === id; }) || FILTRES[0]).f; }

  // Sujets : l'espace se lit par sujet. Ordre du rendez-vous, sous-titres au vous.
  var THEMES = {
    'TVA': 'Le passage à la TVA au 1er janvier et les factures',
    'Impôts': 'Impôt 2026 et 2027, charges, CFE',
    'Rémunération': 'La paie et la rémunération du président',
    'Partenaires': 'Contrats de partenariat',
    'Spectacle': 'Taxe CNM, SACEM, artistes',
    'Gestion': 'Organisation, justificatifs et outils',
    'Bilan': 'Clôture et immobilisations'
  };
  var ORDRE_T = Object.keys(THEMES);
  function themes() {
    var vus = {};
    S.liste.forEach(function (x) { vus[x.theme || 'Autres'] = 1; });
    return Object.keys(vus).sort(function (a, b) {
      var ia = ORDRE_T.indexOf(a), ib = ORDRE_T.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
    });
  }
  function duTheme(t) { return function (x) { return (x.theme || 'Autres') === t; }; }
  var RANG = { repondre: 0, verif: 1, confirmer: 2, decision: 3, repondue: 4, regroupee: 5 };
  function trier(l) {
    return l.slice().sort(function (a, b) {
      return (RANG[etat(a)] - RANG[etat(b)]) || ((a.priorite || 9) - (b.priorite || 9)) || ((a.ordre || 0) - (b.ordre || 0)) || (a.num - b.num);
    });
  }
  function compte(l) {
    var act = l.filter(active);
    return {
      total: act.length,
      rep: act.filter(function (x) { return etat(x) === 'repondue'; }).length,
      pourC: act.filter(pourComptable).length,
      conf: act.filter(function (x) { return etat(x) === 'confirmer'; }).length,
      dec: act.filter(function (x) { return etat(x) === 'decision'; }).length,
      urg: act.filter(function (x) { return x.priorite === 1 && ouverte(x); }).length,
      grp: l.length - act.length
    };
  }
  // Qui répond le plus souvent (prénom lu dans la base), pour les phrases de l'en-tête
  function quiPrincipal() {
    var n = {};
    S.liste.filter(pourComptable).forEach(function (x) { if (x.qui) n[x.qui] = (n[x.qui] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; })[0] || 'la comptable';
  }

  // ---------------------------------------------------------------- Données
  var S = { ouverte: false, ctx: null, liste: [], filtre: 'tout', theme: null, ouvert: null, edition: null, cherche: '', reunion: false, rTout: false, rFaits: {} };
  async function lire() {
    var r = await api.client.from('questions_compta').select('*').order('priorite').order('ordre').order('num');
    if (r.error) throw r.error;
    S.liste = r.data || [];
    if (S.liste.length) V2 = Object.prototype.hasOwnProperty.call(S.liste[0], 'qui');
  }
  function adm() { return !!(S.ctx && S.ctx.admin); }
  function peutEcrire() { return !!(S.ctx && S.ctx.ecriture) && !S.ctx.apercu; }
  // Réponse nouvelle pour Morgan : écrite par la comptable dans son espace et pas encore lue (jamais sa propre saisie)
  function nouveau(x) {
    if (!x.reponse || !x.repondu_le || x.statut === 'close' || (x.vu_par_morgan_le && x.vu_par_morgan_le >= x.repondu_le)) return false;
    if (V2) return x.reponse_mode === 'espace';
    return !!x.repondu_par && x.repondu_par.indexOf('@') > 0 && x.repondu_par !== (S.ctx && S.ctx.email);
  }
  function majPastille() {
    if (!window.QG || !QG.pastille || !S.ctx) return;
    if (adm()) {
      var n = S.liste.filter(nouveau).length;
      QG.pastille('compta', n, n > 1 ? n + ' réponses de la comptable à lire' : 'Une réponse de la comptable à lire');
      var l = document.querySelector('.qg-sous-plus a[href="/comptable"] .cpt-sous-n, .qg-sous-plus a[href="#/comptable"] .cpt-sous-n'); if (l) l.textContent = n ? String(n) : '';
      return;
    }
    var u = S.liste.filter(function (x) { return x.priorite === 1 && pourComptable(x); }).length;
    QG.pastille('comptable', u, u > 1 ? u + ' questions urgentes' : 'Une question urgente');
  }

  // Brouillons : ce qui est tapé reste sur cet ordinateur jusqu'à l'enregistrement (rechargement, coupure réseau, fermeture)
  var CLE = 'flore-cpt-brouillon-';
  function brouillon(num) { try { return localStorage.getItem(CLE + num) || ''; } catch (e) { return ''; } }
  function garder(num, v) { try { if (v && v.trim()) localStorage.setItem(CLE + num, v); else localStorage.removeItem(CLE + num); } catch (e) { /* stockage refusé */ } }
  function aBrouillon(x) { var b = brouillon(x.num).trim(); return !!b && b !== String(x.reponse || '').trim(); }

  // ---------------------------------------------------------------- Morceaux d'écran
  function attribution(x) {
    var le = x.repondu_le ? ' le ' + dateFr(x.repondu_le, true) : '', qui = x.qui || 'la comptable';
    if (V2) {
      if (x.reponse_mode === 'ecrit') return 'Réponse écrite' + (x.source ? '\u00a0: ' + tx(x.source) : '');
      if (x.reponse_mode === 'reunion') return 'Dit par ' + esc(qui) + ' en rendez-vous' + le + ', noté par Morgan';
      if (x.reponse_mode === 'decision') return 'Décision de Morgan' + le;
      if (x.reponse_mode === 'espace') return (adm() ? 'Réponse de ' + esc(qui) + ' dans son espace' : 'Votre réponse') + le;
    }
    var p = x.repondu_par || '';
    if (p && p.indexOf('@') < 0 && p !== 'claude') return 'Réponse écrite : ' + esc(p);
    if (adm() && p === (S.ctx && S.ctx.email)) return 'Noté par Morgan' + le;
    return (adm() ? 'Réponse de la comptable' : 'Votre réponse') + le;
  }
  function meta(x) {
    var m = [], e = etat(x);
    if (ouverte(x)) {
      if (e === 'decision') m.push('<span class="cpt-qui">Morgan décide</span>');
      else if (x.qui) m.push('<span class="cpt-qui">Répond : ' + esc(x.qui) + '</span>');
      if (x.priorite === 1) m.push('<span class="cpt-urg">Urgent</span>');
      if (x.echeance) m.push('<span>avant le ' + esc(dateFr(x.echeance)) + '</span>');
    } else if (e === 'repondue' && x.repondu_le) m.push('<span>' + esc(dateFr(x.repondu_le)) + '</span>');
    if (peutEcrire() && aBrouillon(x)) m.push('<span class="cpt-brouillon">Brouillon non enregistré</span>');
    return m.length ? '<span class="cpt-meta">' + m.join('') + '</span>' : '';
  }
  function blocs(x) {
    var h = '', e = etat(x);
    if (e === 'regroupee') {
      return '<div class="cpt-bloc cpt-bloc-grp"><p>Cette question est traitée avec la n° ' + esc(x.regroupee_avec) + ' : la réponse se donne là-bas.</p>' +
        '<button type="button" class="ui-btn ui-btn-petit" data-cpt="aller" data-vers="' + esc(x.regroupee_avec) + '">Aller à la question ' + esc(x.regroupee_avec) + '</button></div>';
    }
    if (x.contexte) h += '<div class="cpt-bloc"><span class="cpt-lib">' + (adm() ? 'Contexte' : 'Pourquoi nous vous le demandons') + '</span><p>' + br(x.contexte) + '</p></div>';
    if (x.enjeu) h += '<div class="cpt-bloc"><span class="cpt-lib">Enjeu</span><p>' + esc(x.enjeu) + '</p></div>';
    if (V2 && x.piste) {
      h += '<div class="cpt-bloc cpt-bloc-piste' + (e === 'confirmer' ? ' cpt-a-conf' : '') + '"><span class="cpt-lib">' +
        (e === 'confirmer' ? 'Ce que nous avons compris, à confirmer' : 'Ce que nous savons déjà') + '</span>' +
        '<p>' + br(x.piste) + '</p>' + (x.source ? '<p class="cpt-source">Source : ' + tx(x.source) + '</p>' : '') + '</div>';
    }
    if (x.reponse) h += '<div class="cpt-bloc cpt-bloc-rep"><span class="cpt-lib">' + attribution(x) + '</span><p>' + br(x.reponse) + '</p></div>';
    if (V2 && x.decision) h += '<div class="cpt-bloc cpt-bloc-dec"><span class="cpt-lib">Décision de Morgan' + (x.decide_le ? ' du ' + esc(dateFr(x.decide_le, true)) : '') + '</span><p>' + br(x.decision) + '</p></div>';
    return h;
  }
  // Zone de réponse : la comptable (dans son espace) ou Morgan (ce qu'elle dit en rendez-vous, ou sa décision)
  function formulaire(x) {
    var e = etat(x), a = adm(), qui = x.qui || 'la comptable', id = 'cpt-rep-' + x.num + (S.reunion ? '-r' : '');
    var fermer = S.reunion ? '' : '<button type="button" class="ui-btn ui-btn-lien" data-cpt="fermer">Fermer</button>';
    if (e === 'decision') {
      return '<form class="cpt-form" data-cpt-form="decider"><label for="' + id + '" class="cpt-lib">Décision de Morgan</label>' +
        '<textarea id="' + id + '" name="reponse" rows="3" maxlength="2000" data-num-b="' + x.num + '">' + esc(brouillon(x.num)) + '</textarea>' +
        '<div class="cpt-actions"><button class="ui-btn ui-btn-principal">Enregistrer la décision</button>' + fermer + '</div>' +
        '<p class="cpt-aide">La question passe en « Répondue ». Rien n\'est envoyé.</p></form>';
    }
    var modif = e === 'repondue';
    var b = '<button class="ui-btn ui-btn-principal">' + (modif ? 'Enregistrer la modification' : 'Enregistrer la réponse') + '</button>';
    if (e === 'confirmer') b += '<button type="button" class="ui-btn ui-btn-marine" data-cpt="confirme">' + (a ? 'Elle confirme : c\'est exact' : 'C\'est exact') + '</button>';
    if (e === 'repondre' || e === 'confirmer') b += '<button type="button" class="ui-btn" data-cpt="verifier">' + (a ? 'Elle vérifie et revient vers nous' : 'Je vérifie et je reviens vers vous') + '</button>';
    if (a && V2 && !modif) b += '<button type="button" class="ui-btn" data-cpt="decision">À décider par Morgan</button>';
    b += fermer;
    var aide = a ? 'Vous notez ce que dit ' + esc(qui) + ' : la réponse est enregistrée comme « dite en rendez-vous, notée par Morgan ». Aucun e-mail ne part. Tant qu\'elle n\'est pas enregistrée, la saisie reste sur cet ordinateur.'
      : 'Votre réponse est enregistrée ici et nous arrive directement, sans e-mail. Quelques mots suffisent.';
    return '<form class="cpt-form" data-cpt-form="repondre"><label for="' + id + '" class="cpt-lib">' + (a ? 'Réponse de ' + esc(qui) : 'Votre réponse') + '</label>' +
      '<textarea id="' + id + '" name="reponse" rows="' + (S.reunion ? 3 : 4) + '" maxlength="6000" data-num-b="' + x.num + '"' + (e === 'confirmer' ? ' placeholder="Rien à écrire si c\'est exact, sinon la bonne réponse"' : '') + '>' +
      esc(brouillon(x.num) || (modif ? x.reponse || '' : '')) + '</textarea>' +
      '<div class="cpt-actions">' + b + '</div><p class="cpt-aide">' + aide + '</p></form>';
  }
  // Une question reçoit une zone de réponse si l'on peut écrire et qu'elle attend quelque chose de nous
  function avecFormulaire(x) {
    if (!peutEcrire()) return false;
    var e = etat(x);
    if (e === 'regroupee') return false;
    if (e === 'decision') return adm() && V2;
    if (e === 'repondue') return S.edition === x.num && x.statut !== 'close';
    return true;
  }
  function boutonsLecture(x) {
    var b = '';
    if (peutEcrire() && etat(x) === 'repondue' && x.statut !== 'close') b += '<button type="button" class="ui-btn" data-cpt="modifier">Modifier la réponse</button>';
    if (adm() && nouveau(x)) b += '<button type="button" class="ui-btn ui-btn-principal" data-cpt="vu">Marquer comme lue</button>';
    return b ? '<div class="cpt-actions">' + b + '</div>' : '';
  }
  function detail(x) { return '<div class="cpt-detail">' + blocs(x) + (avecFormulaire(x) ? formulaire(x) : boutonsLecture(x)) + '</div>'; }
  function ligne(x) {
    var ouvert = S.ouvert === x.num, e = etat(x);
    var cta = peutEcrire() && !ouvert && (pourComptable(x) || (e === 'decision' && adm() && V2))
      ? '<span class="cpt-c-cta">' + (e === 'confirmer' ? 'Confirmer' : e === 'decision' ? 'Décider' : 'Répondre') + '</span>'
      : '<span class="cpt-c-ch" aria-hidden="true"><svg viewBox="0 0 10 6" width="10" height="6"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></span>';
    return '<div class="cpt-ligne cpt-e-' + e + (ouvert ? ' ouvert' : '') + (adm() && nouveau(x) ? ' cpt-neuf' : '') + '" data-num="' + x.num + '" id="cpt-q-' + x.num + '">' +
      '<button type="button" class="cpt-row" data-cpt="basculer" aria-expanded="' + ouvert + '">' +
      '<span class="cpt-c-num">' + x.num + '</span>' +
      '<span class="cpt-c-q"><span class="cpt-q">' + tx(x.question) + '</span>' + meta(x) + '</span>' +
      '<span class="cpt-c-st">' + pastille(x) + '</span>' + cta +
      '</button>' + (ouvert ? detail(x) : '') + '</div>';
  }

  // ---------------------------------------------------------------- Écran principal
  function enTete() {
    var c = compte(S.liste), pct = c.total ? Math.round(c.rep / c.total * 100) : 0, a = adm();
    var prenom = window.QG && QG.profil ? QG.profil().prenom : '';
    // Titre à la manière des outils du cabinet : une phrase, la partie qui compte en vert
    var pl = function (n, m) { return n + ' ' + m + (n > 1 ? 's' : ''); };
    var bj = 'Bonjour' + (prenom ? ' ' + esc(prenom) : '') + ', ';
    var titre, phrase = '', p = [];
    if (!c.total) titre = (a ? 'Espace comptable : ' : bj) + '<em>aucune question pour le moment</em>.';
    else if (c.rep === c.total) titre = a ? 'Espace comptable : <em>tous les sujets sont traités</em>.' : bj + '<em>tout est répondu</em>. Merci !';
    else if (a) titre = 'Espace comptable : <em>' + (c.pourC ? pl(c.pourC, 'question') + ' pour ' + esc(quiPrincipal()) : pl(c.dec, 'décision') + ' de Morgan') + '</em>.';
    else titre = bj + '<em>' + pl(c.pourC, 'question') + '</em> ' + (c.pourC > 1 ? 'vous attendent.' : 'vous attend.');
    if (c.total && c.rep < c.total) {
      if (c.conf && c.pourC) p.push('dont <b>' + c.conf + '</b> à confirmer d\'un mot');
      if (c.dec && c.pourC) p.push('<b>' + c.dec + '</b> à décider par Morgan');
      phrase = p.join(' · ') + (c.urg ? (p.length ? ' ' : '') + '<span class="cpt-urg">' + c.urg + ' urgente' + (c.urg > 1 ? 's' : '') + '</span>' : '');
    }
    var expl = a
      ? '« Répondre » : vous notez ce que dit la comptable pendant le rendez-vous, enregistré comme « dit en rendez-vous ». Si vous lui ouvrez l\'accès (onglet Accès, rubrique Espace comptable), elle répond elle-même ici, à son nom. Aucun e-mail ne part.'
      : 'Les questions sont rangées par sujet. Ouvrez-en une : la zone de réponse est prête.' + (V2 ? ' « À confirmer » : nous pensons connaître la réponse, un mot suffit.' : '') + ' Votre réponse nous arrive directement, sans e-mail.';
    return '<section class="cpt-tete">' +
      '<div class="cpt-tete-g"><p class="cpt-dossier">MG ENTERTAINMENT · FLORE Festival<span class="cpt-direct"><span></span>En direct</span></p><h1>' + titre + '</h1>' + (phrase ? '<p class="cpt-phrase">' + phrase + '</p>' : '') + '<p class="cpt-expl">' + expl + '</p></div>' +
      '<div class="cpt-tete-d"><p class="cpt-score"><b>' + c.rep + '</b> sur ' + c.total + '</p><p class="cpt-score-l">répondue' + (c.rep > 1 ? 's' : '') + (c.grp ? ' · ' + c.grp + ' regroupée' + (c.grp > 1 ? 's' : '') + ' avec une autre' : '') + '</p>' +
      '<div class="cpt-barre" role="img" aria-label="' + pct + ' % répondues"><span style="width:' + pct + '%"></span></div>' +
      '<div class="cpt-tete-actions"><button type="button" class="ui-btn ui-btn-principal" data-cpt-reunion>Mode réunion</button><button type="button" class="ui-btn" data-cpt-imprimer>Imprimer</button></div></div>' +
      '</section>';
  }
  function tuile(id, nom, sous, l) {
    var c = compte(l), sel = (S.theme || '') === id, fini = c.total > 0 && c.rep === c.total;
    var pct = c.total ? Math.round(c.rep / c.total * 100) : 0, reste = [];
    if (c.pourC) reste.push(c.pourC + ' pour ' + (adm() ? esc(quiPrincipal()) : 'vous'));
    if (c.dec) reste.push(c.dec + ' décision' + (c.dec > 1 ? 's' : ''));
    return '<button type="button" class="cpt-theme' + (sel ? ' sel' : '') + (fini ? ' fini' : '') + '" aria-pressed="' + sel + '" data-cpt-theme="' + esc(id) + '">' +
      '<span class="cpt-theme-h"><b>' + esc(nom) + '</b><span class="cpt-theme-n">' + c.rep + '/' + c.total + '</span></span>' +
      (sous ? '<span class="cpt-theme-s">' + esc(sous) + '</span>' : '') +
      '<span class="cpt-theme-c">' + (fini ? '<svg viewBox="0 0 12 10" width="12" height="10" aria-hidden="true"><path d="M1 5l3.5 3.5L11 1" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>Tout est traité' : reste.join(' · ')) + '</span>' +
      '<span class="cpt-barre cpt-barre-p"><span style="width:' + pct + '%"></span></span></button>';
  }
  function regroupees(t) {
    var l = S.liste.filter(function (x) { return x.regroupee_avec && (x.theme || 'Autres') === t; });
    if (!l.length || S.cherche.trim()) return '';
    return '<p class="cpt-grp">' + l.map(function (x) {
      return '<button type="button" class="ui-btn-lien" data-cpt="aller" data-vers="' + esc(x.regroupee_avec) + '" title="' + tx(x.question) + '">Question ' + x.num + ' regroupée avec la n° ' + esc(x.regroupee_avec) + '</button>';
    }).join('') + '</p>';
  }
  function rendre() {
    var z = $('#cpt-vue'); if (!z) return;
    var q = S.cherche.trim().toLowerCase(), TH = themes();
    if (S.theme && TH.indexOf(S.theme) < 0) S.theme = null;
    var h = enTete();
    h += '<div class="cpt-themes" role="group" aria-label="Sujets">' + tuile('', 'Tous les sujets', TH.length + ' sujets', S.liste) +
      TH.map(function (t) { return tuile(t, t, THEMES[t] || '', S.liste.filter(duTheme(t))); }).join('') + '</div>';
    h += '<div class="cpt-outils"><div class="cpt-filtres" role="group" aria-label="Filtrer par état">' + FILTRES.filter(function (f) { return V2 || !f.v2; }).map(function (f) {
      var n = S.liste.filter(f.f).length;
      if (!n && f.id !== 'tout' && S.filtre !== f.id) return ''; // pas d'onglet à zéro
      return '<button type="button" class="cpt-filtre' + (S.filtre === f.id ? ' sel' : '') + '" aria-pressed="' + (S.filtre === f.id) + '" data-cpt-filtre="' + f.id + '">' + f.titre + ' <span>' + n + '</span></button>';
    }).join('') + '</div>' +
      '<label class="cpt-cherche"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>' +
      '<input type="search" placeholder="Rechercher" aria-label="Rechercher une question" value="' + esc(S.cherche) + '" data-cpt-cherche></label></div>';
    var f = filtre(S.filtre), vis = S.liste.filter(function (x) {
      if (!f(x) && !(q && x.regroupee_avec)) return false;
      return !q || (x.num + ' ' + x.question + ' ' + x.theme + ' ' + (x.contexte || '') + ' ' + (x.piste || '') + ' ' + (x.reponse || '') + ' ' + (x.qui || '')).toLowerCase().indexOf(q) >= 0;
    });
    var nb = 0;
    (S.theme ? [S.theme] : TH).forEach(function (t) {
      var l = trier(vis.filter(duTheme(t))); if (!l.length) return;
      var c = compte(S.liste.filter(duTheme(t))); nb += l.length;
      h += '<section class="cpt-sec" id="cpt-sec-' + esc(t) + '"><div class="cpt-sec-t"><h2>' + esc(t) + '</h2>' + (THEMES[t] ? '<span>' + esc(THEMES[t]) + '</span>' : '') +
        '<em class="' + (c.total && c.rep === c.total ? 'fini' : '') + '">' + c.rep + ' sur ' + c.total + ' répondue' + (c.rep > 1 ? 's' : '') + '</em></div><div class="cpt-table">' + l.map(ligne).join('') + '</div>' + regroupees(t) + '</section>';
    });
    if (!nb) h += '<div class="cpt-table"><div class="cpt-vide">' + (q ? 'Aucune question ne correspond à « ' + esc(S.cherche) + ' ».' : 'Aucune question ici.') + '</div></div>';
    var focus = document.activeElement && document.activeElement.matches && document.activeElement.matches('[data-cpt-cherche]');
    z.innerHTML = h;
    if (focus) { var i = $('[data-cpt-cherche]', z); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
    majPastille();
  }
  function ouvrirLigne(num, defiler) {
    var x = num == null ? null : S.liste.find(function (y) { return y.num === num; });
    S.ouvert = x ? num : null; S.edition = null;
    if (x && S.theme && (x.theme || 'Autres') !== S.theme) S.theme = null;
    if (x && S.filtre !== 'tout' && !filtre(S.filtre)(x)) S.filtre = 'tout';
    rendre();
    var l = x && $('#cpt-vue [data-num="' + num + '"]');
    if (l && defiler !== false) { l.scrollIntoView({ block: 'start', behavior: 'smooth' }); var ta = $('textarea', l); if (ta) ta.focus({ preventScroll: true }); }
  }

  // ---------------------------------------------------------------- Mode réunion (plein écran, lisible à deux)
  // « À voir ensemble » : ce qui attend la comptable ou Morgan, plus ce qui vient d'être réglé pendant la réunion.
  function aVoir(x) { return pourComptable(x) || (etat(x) === 'decision' && adm() && V2) || !!S.rFaits[x.num] || S.edition === x.num; }
  function carteReunion(x) {
    var e = etat(x);
    return '<article class="cpt-rc cpt-e-' + e + (S.rFaits[x.num] && e === 'repondue' ? ' cpt-rc-fait' : '') + '" data-num="' + x.num + '" id="cpt-r-' + x.num + '">' +
      '<div class="cpt-rc-t"><b class="cpt-num">' + x.num + '</b>' + pastille(x) + meta(x) + '</div>' +
      '<h3>' + tx(x.question) + '</h3>' + blocs(x) + (avecFormulaire(x) ? formulaire(x) : boutonsLecture(x)) + '</article>';
  }
  function rendreReunion() {
    var o = $('#cpt-r'); if (!o) return;
    var corps = $('.cpt-r-corps', o), y = corps ? corps.scrollTop : 0;
    var c = compte(S.liste), pct = c.total ? Math.round(c.rep / c.total * 100) : 0, TH = themes();
    var nVoir = S.liste.filter(function (x) { return active(x) && aVoir(x); }).length;
    var h = '<header class="cpt-r-tete"><div class="cpt-r-titre"><small>MG ENTERTAINMENT · FLORE Festival</small><b>Rendez-vous comptable</b><span>' + esc(new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + '</span></div>' +
      '<div class="cpt-r-score"><p><b>' + c.rep + ' sur ' + c.total + '</b> répondue' + (c.rep > 1 ? 's' : '') + '</p><div class="cpt-barre"><span style="width:' + pct + '%"></span></div></div>' +
      '<div class="cpt-r-outils"><button type="button" class="ui-btn" data-cpt-imprimer>Imprimer</button><button type="button" class="ui-btn ui-btn-marine" data-cpt-quitter>Quitter</button></div></header>';
    h += '<nav class="cpt-r-nav" aria-label="Sujets"><div class="cpt-filtres"><button type="button" class="cpt-filtre' + (!S.rTout ? ' sel' : '') + '" aria-pressed="' + !S.rTout + '" data-cpt-rvue="ensemble">À voir ensemble <span>' + nVoir + '</span></button>' +
      '<button type="button" class="cpt-filtre' + (S.rTout ? ' sel' : '') + '" aria-pressed="' + S.rTout + '" data-cpt-rvue="tout">Toutes <span>' + c.total + '</span></button></div><div class="cpt-r-sujets">' +
      TH.map(function (t) {
        var k = compte(S.liste.filter(duTheme(t)));
        return '<button type="button" class="cpt-r-sujet' + (k.total && k.rep === k.total ? ' fini' : '') + '" data-cpt-rsujet="' + esc(t) + '">' + esc(t) + ' <span>' + k.rep + '/' + k.total + '</span></button>';
      }).join('') + '</div></nav>';
    h += '<main class="cpt-r-corps"><div class="cpt-r-col">';
    var nb = 0;
    TH.forEach(function (t) {
      var l = trier(S.liste.filter(duTheme(t)).filter(function (x) { return S.rTout ? active(x) : active(x) && aVoir(x); })); if (!l.length) return;
      nb += l.length;
      h += '<section class="cpt-r-sec" id="cpt-rs-' + esc(t) + '"><h2>' + esc(t) + (THEMES[t] ? '<span>' + esc(THEMES[t]) + '</span>' : '') + '</h2>' + l.map(carteReunion).join('') + '</section>';
    });
    if (!nb) h += '<div class="cpt-r-fin"><p>Tout ce qui était à voir ensemble est traité.</p><button type="button" class="ui-btn" data-cpt-rvue="tout">Revoir toutes les questions</button></div>';
    h += '</div></main>';
    o.innerHTML = h;
    var c2 = $('.cpt-r-corps', o); if (c2) c2.scrollTop = y;
  }
  function ouvrirReunion() {
    if (!$('#cpt-r')) {
      var o = document.createElement('div');
      o.id = 'cpt-r'; o.className = 'cpt-r'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Mode réunion');
      document.body.appendChild(o);
    }
    S.reunion = true; S.edition = null; S.rFaits = {}; document.documentElement.classList.add('cpt-r-ouvert');
    rendreReunion();
    var b = $('#cpt-r [data-cpt-quitter]'); if (b) b.focus({ preventScroll: true });
  }
  function fermerReunion() {
    S.reunion = false; S.edition = null;
    var o = $('#cpt-r'); if (o) o.remove();
    document.documentElement.classList.remove('cpt-r-ouvert');
    rendre();
  }
  function rafraichir() { if (S.reunion) rendreReunion(); rendre(); }
  function allerSujet(t) {
    var sel = '#cpt-rs-' + cssId(t), sec = $(sel);
    if (!sec && !S.rTout) { S.rTout = true; rendreReunion(); sec = $(sel); }
    if (sec) sec.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  // ---------------------------------------------------------------- Impression (toutes les questions, par sujet, avec des lignes pour noter)
  function impression() {
    if (!S.ouverte) return;
    var p = $('#cpt-impression');
    if (!p) { p = document.createElement('div'); p.id = 'cpt-impression'; p.setAttribute('aria-hidden', 'true'); document.body.appendChild(p); }
    var c = compte(S.liste), TH = themes();
    var h = '<header><p class="cpt-i-sur">MG Entertainment · questions à l\'expert-comptable · ' + esc(new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })) + '</p>' +
      '<h1>' + c.rep + ' sur ' + c.total + ' répondues</h1><p>' +
      (c.pourC ? c.pourC + ' pour ' + esc(quiPrincipal()) + (c.conf ? ', dont ' + c.conf + ' à confirmer d\'un mot' : '') + '. ' : '') + (c.dec ? c.dec + ' à décider par Morgan.' : '') + '</p>' +
      '<table><tbody>' + TH.map(function (t) { var k = compte(S.liste.filter(duTheme(t))); return '<tr><th>' + esc(t) + '</th><td>' + k.rep + ' sur ' + k.total + '</td></tr>'; }).join('') + '</tbody></table></header>';
    TH.forEach(function (t) {
      var l = trier(S.liste.filter(duTheme(t))); if (!l.length) return;
      h += '<section><h2>' + esc(t) + '</h2>' + l.map(function (x) {
        var e = etat(x), lignes = '';
        if (e === 'regroupee') return '<article class="cpt-i-grp"><p class="cpt-i-q"><b>' + x.num + '.</b> ' + tx(x.question) + ' <em>Regroupée avec n° ' + esc(x.regroupee_avec) + '</em></p></article>';
        if (V2 && x.piste) lignes += '<p class="cpt-i-piste"><b>' + (e === 'confirmer' ? 'À confirmer' : 'Ce que nous savons déjà') + '&nbsp;:</b> ' + br(x.piste) + (x.source ? ' <i>(Source\u00a0: ' + tx(x.source) + ')</i>' : '') + '</p>';
        if (x.reponse) lignes += '<p class="cpt-i-rep"><b>Réponse :</b> ' + br(x.reponse) + ' <i>(' + attribution(x) + ')</i></p>';
        if (V2 && x.decision) lignes += '<p class="cpt-i-rep"><b>Décision de Morgan :</b> ' + br(x.decision) + '</p>';
        if (ouverte(x)) lignes += '<div class="cpt-i-a-ecrire"><span>' + (e === 'decision' ? 'Décision' : 'Réponse') + '</span><i></i><i></i><i></i></div>';
        var m = [];
        if (ouverte(x)) { m.push(e === 'decision' ? 'Morgan décide' : x.qui ? 'Répond : ' + esc(x.qui) : ''); if (x.priorite === 1) m.push('Urgent'); if (x.echeance) m.push('avant le ' + esc(dateFr(x.echeance))); }
        return '<article><p class="cpt-i-q"><span class="cpt-i-case">' + (e === 'repondue' ? '✓' : '') + '</span><b>' + x.num + '.</b> ' + tx(x.question) + ' <em>' + esc(libelle(x)) + '</em></p>' +
          (m.filter(Boolean).length ? '<p class="cpt-i-m">' + m.filter(Boolean).join(' · ') + '</p>' : '') +
          (x.contexte && ouverte(x) ? '<p class="cpt-i-ctx">' + br(x.contexte) + '</p>' : '') + lignes + '</article>';
      }).join('') + '</section>';
    });
    p.innerHTML = h;
  }

  // ---------------------------------------------------------------- Actions
  async function enregistrer(num, action, txt, bouton) {
    var x = S.liste.find(function (y) { return y.num === num; }); if (!x) return;
    if (bouton) bouton.disabled = true;
    try {
      if (action === 'decider') {
        if (!txt) { if (bouton) bouton.disabled = false; return toast('Écrivez la décision.', 'erreur'); }
        ok(await api.client.rpc('compta_decider', { p_num: num, p_decision: txt }));
        toast('Décision enregistrée.');
      } else {
        var statut = { confirme: 'confirme', verifier: 'en_verification', decision: 'decision' }[action] || 'repondu';
        if (statut === 'repondu' && !txt) { if (bouton) bouton.disabled = false; return toast(adm() ? 'Écrivez la réponse.' : 'Écrivez votre réponse.', 'erreur'); }
        var p = { p_num: num, p_reponse: txt || null, p_statut: statut };
        if (V2 && adm()) p.p_mode = 'reunion';
        ok(await api.client.rpc('compta_repondre', p));
        toast({ en_verification: adm() ? 'Noté : elle vérifie.' : 'C\'est noté : vous vérifiez.', decision: 'Noté : à décider par Morgan.', confirme: 'Confirmé.' }[statut] || (adm() ? 'Réponse enregistrée.' : 'Réponse envoyée, merci.'));
      }
      garder(num, '');
      S.edition = null;
      if (S.reunion) S.rFaits[num] = 1; else S.ouvert = null;
      await lire(); rafraichir();
    } catch (e) { if (bouton) bouton.disabled = false; toast(erreurTexte(e), 'erreur'); }
  }
  function dans(ev, sel) { return ev.target.closest && (ev.target.closest('#cpt-vue ' + sel) || ev.target.closest('#cpt-r ' + sel)); }

  var lie = false;
  function lier() {
    if (lie) return; lie = true;
    window.addEventListener('beforeprint', impression);
    document.addEventListener('click', async function (ev) {
      if (!S.ouverte) return;
      if (dans(ev, '[data-cpt-reunion]')) return ouvrirReunion();
      if (dans(ev, '[data-cpt-quitter]')) return fermerReunion();
      if (dans(ev, '[data-cpt-imprimer]')) { impression(); return window.print(); }
      var rv = dans(ev, '[data-cpt-rvue]');
      if (rv) { S.rTout = rv.dataset.cptRvue === 'tout'; rendreReunion(); var cc = $('#cpt-r .cpt-r-corps'); if (cc) cc.scrollTop = 0; return; }
      var rs = dans(ev, '[data-cpt-rsujet]'); if (rs) return allerSujet(rs.dataset.cptRsujet);
      var th = dans(ev, '[data-cpt-theme]');
      if (th) { S.theme = th.dataset.cptTheme || null; S.ouvert = null; S.edition = null; rendre(); var s = $('#cpt-vue .cpt-sec'); if (s && S.theme) s.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
      var fi = dans(ev, '[data-cpt-filtre]');
      if (fi) { S.filtre = fi.dataset.cptFiltre; S.ouvert = null; S.edition = null; return rendre(); }
      var b = dans(ev, '[data-cpt]'); if (!b) return;
      var a = b.dataset.cpt, porte = b.closest('[data-num]'), num = porte ? Number(porte.dataset.num) : null;
      if (a === 'aller') {
        var vers = Number(b.dataset.vers);
        if (S.reunion) { S.rTout = true; rendreReunion(); var cr = $('#cpt-r-' + vers); if (cr) cr.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
        return ouvrirLigne(vers);
      }
      if (a === 'basculer') return ouvrirLigne(S.ouvert === num ? null : num, S.ouvert !== num);
      if (a === 'modifier') { S.edition = num; if (S.reunion) rendreReunion(); else rendre(); var t = $(S.reunion ? '#cpt-rep-' + num + '-r' : '#cpt-rep-' + num); if (t) t.focus(); return; }
      if (a === 'fermer') { S.edition = null; S.ouvert = null; return rendre(); }
      if (a === 'vu') {
        b.disabled = true;
        try { ok(await api.client.rpc('compta_question_vue', { p_num: num, p_close: false })); await lire(); rafraichir(); }
        catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
        return;
      }
      if (a === 'confirme' || a === 'verifier' || a === 'decision') {
        var ta = porte && $('textarea', porte);
        return enregistrer(num, a, ta ? ta.value.trim() : '', b);
      }
    });
    document.addEventListener('input', function (ev) {
      if (!S.ouverte || !ev.target.matches) return;
      if (ev.target.matches('#cpt-vue [data-cpt-cherche]')) { S.cherche = ev.target.value; S.ouvert = null; return rendre(); }
      if (ev.target.matches('textarea[data-num-b]')) garder(ev.target.dataset.numB, ev.target.value);
    });
    document.addEventListener('submit', function (ev) {
      var f = S.ouverte && ev.target.closest && (ev.target.closest('#cpt-vue [data-cpt-form]') || ev.target.closest('#cpt-r [data-cpt-form]')); if (!f) return;
      ev.preventDefault();
      var num = Number(f.closest('[data-num]').dataset.num), txt = String(new FormData(f).get('reponse') || '').trim();
      enregistrer(num, f.dataset.cptForm === 'decider' ? 'decider' : 'repondre', txt, f.querySelector('button'));
    });
    document.addEventListener('keydown', function (ev) {
      if (!S.ouverte) return;
      if (ev.key === 'Escape' && S.reunion && !(ev.target.matches && ev.target.matches('textarea'))) { ev.preventDefault(); return fermerReunion(); }
      if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey) && ev.target.matches && ev.target.matches('textarea[data-num-b]')) {
        var f = ev.target.closest('form'); if (f) { ev.preventDefault(); if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); }
      }
    });
  }

  async function ouvrir(reste, ctx) {
    S.ctx = ctx || {}; S.ouverte = true; S.edition = null; S.ouvert = null; window.scrollTo(0, 0);
    document.body.classList.add('cpt-imprimable');
    $('#vue').innerHTML = '<div id="cpt-vue" class="cpt-vue"></div>';
    lier();
    var v = $('#cpt-vue'); if (UI && UI.squelette) UI.squelette(v, 5); else v.textContent = 'Chargement…';
    try { await lire(); }
    catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire les questions. ' + erreurTexte(e), reessayer: function () { ouvrir(reste, ctx); } }); return; }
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
    quitter: function () {
      S.ouverte = false; S.edition = null;
      if (S.reunion) { S.reunion = false; var o = $('#cpt-r'); if (o) o.remove(); document.documentElement.classList.remove('cpt-r-ouvert'); }
      document.body.classList.remove('cpt-imprimable');
      var p = $('#cpt-impression'); if (p) p.remove();
    },
    reinitialiser: function () { S.ouverte = false; S.liste = []; S.filtre = 'tout'; S.theme = null; S.cherche = ''; S.reunion = false; S.rFaits = {}; }
  };
})();
