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
// Dossiers à valider (21/12/2026, migration 20261221140000, table compta_dossiers) : carte « Formulaire M0 à valider »
//   sous l'en-tête et en tête du mode réunion ; champs par cadre, Enregistrer, « Je valide le M0 », contacts, échanges
//   ouverts dans la visionneuse (bucket privé comptable). Sans la table, la carte n'apparaît pas.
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
    // 22/12/2026 (Morgan) : « En cours » ne montre plus ce qui est déjà répondu ; les réponses restent dans « Répondues ».
    { id: 'tout', titre: 'En cours', f: function (x) { return active(x) && etat(x) !== 'repondue'; } },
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
  var S = { ouverte: false, ctx: null, liste: [], gardees: {}, filtre: 'tout', theme: null, ouvert: null, edition: null, cherche: '', reunion: false, rTout: false, rFaits: {},
    dossiers: [], dOuvert: {}, dOnglet: {}, dBr: {}, dAttente: {} };
  // Dossiers à valider (table compta_dossiers, migration 20261221140000) : sans la table, l'écran reste celui des questions
  async function lireDossiers() {
    try {
      var r = await api.client.from('compta_dossiers').select('*').order('ordre').order('cree_le');
      S.dossiers = r.error ? [] : (r.data || []);
    } catch (e) { S.dossiers = []; }
    S.dossiers.forEach(function (d) { if (!S.dBr[d.code]) S.dBr[d.code] = dLire(d.code); });
  }
  async function lire(sansDossiers) {
    var rs = await Promise.all([api.client.from('questions_compta').select('*').order('priorite').order('ordre').order('num'), sansDossiers ? null : lireDossiers()]);
    var r = rs[0];
    if (r.error) throw r.error;
    S.liste = r.data || [];
    if (S.liste.length) V2 = Object.prototype.hasOwnProperty.call(S.liste[0], 'qui');
    // 22/12/2026 (Morgan) : ce qui est déjà répondu ou regroupé sort de l'espace de la comptable (Morgan le garde dans « Répondues »).
    // Une réponse donnée pendant la visite reste affichée jusqu'à la prochaine ouverture.
    if (!adm()) S.liste = S.liste.filter(function (x) { return S.gardees[x.num] || (!x.regroupee_avec && etat(x) !== 'repondue'); });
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
    S.dossiers.filter(function (d) { return d.question_num === x.num; }).forEach(function (d) {
      h += '<div class="cpt-bloc cpt-bloc-dossier"><div><span class="cpt-lib">Dossier lié</span><p>' + tx(d.titre) + ' · ' + (d.valide_le ? 'validé' : 'à valider') + '</p></div>' +
        '<button type="button" class="ui-btn ui-btn-petit" data-d="aller" data-d-code="' + esc(d.code) + '">Ouvrir le dossier</button></div>';
    });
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

  // ---------------------------------------------------------------- Dossiers à valider (formulaire M0, 21/12/2026)
  // Le formulaire (cadres et champs), les valeurs, les contacts et l'historique viennent de la base (compta_dossiers) :
  // rien de réel dans ce fichier. « Enregistrer » envoie seulement les champs changés (compta_dossier_enregistrer) ;
  // Claude refait alors le PDF à partir des valeurs (outil iCloud FLORE/outils/compta_dossier_m0.py) et le remet en
  // aperçu : le PDF ne se corrige jamais à la main. Un changement après validation retire la validation.
  // Saisie non enregistrée : gardée sur cet ordinateur (comme les réponses), jusqu'à « Enregistrer ».
  var DCLE = 'flore-cpt-dossier-';
  function dLire(code) { try { var o = JSON.parse(localStorage.getItem(DCLE + code) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function dGarder(code, o) { try { if (o && Object.keys(o).length) localStorage.setItem(DCLE + code, JSON.stringify(o)); else localStorage.removeItem(DCLE + code); } catch (e) { /* stockage refusé */ } }
  function dossier(code) { return S.dossiers.find(function (d) { return d.code === code; }); }
  function aCle(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function dChamps(d) { var l = []; (d.formulaire || []).forEach(function (c) { (c.champs || []).forEach(function (f) { l.push(f); }); }); return l; }
  function dChamp(d, cle) { return dChamps(d).find(function (f) { return f.cle === cle; }); }
  function dateHeure(v) {
    if (!v) return '';
    var x = new Date(v);
    return x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) + ' à ' + x.getHours() + ' h ' + String(x.getMinutes()).padStart(2, '0');
  }
  // Valeur en base -> texte du champ ; saisie -> valeur en base (null : champ vidé)
  function dAffiche(f, v) {
    if (v == null) return '';
    var s = String(v);
    return f.format === 'date8' && /^\d{8}$/.test(s) ? s.slice(0, 2) + '/' + s.slice(2, 4) + '/' + s.slice(4) : s;
  }
  function dNorm(f, v) {
    if (f.type === 'case') return !!v;
    if (f.type === 'choix') return v || null;
    var s = String(v == null ? '' : v).trim();
    if (!s) return null;
    if (f.format === 'date8') return s.replace(/\D/g, '');
    if (f.format === 'code') return s.replace(/[\s./-]/g, '');
    return s;
  }
  function dEgal(f, a, b) {
    if (f.type === 'case') return !!a === !!b;
    return (a == null || a === '' ? null : a) === (b == null || b === '' ? null : b);
  }
  function dVal(d, f) { var b = S.dBr[d.code]; return aCle(b, f.cle) ? b[f.cle] : (d.valeurs || {})[f.cle]; }
  function dModifie(d, f) { var b = S.dBr[d.code]; return aCle(b, f.cle) && !dEgal(f, dNorm(f, b[f.cle]), (d.valeurs || {})[f.cle]); }
  function dChangements(d) {
    var out = {}, n = 0;
    dChamps(d).forEach(function (f) { if (!f.lecture_seule && dModifie(d, f)) { out[f.cle] = dNorm(f, S.dBr[d.code][f.cle]); n++; } });
    return { valeurs: out, n: n };
  }
  function dFaute(f, v) {
    if (v == null || f.type === 'case' || f.type === 'choix') return '';
    if (f.format === 'date8') {
      if (!/^\d{8}$/.test(v)) return 'date à écrire JJ/MM/AAAA';
      var j = +v.slice(0, 2), m = +v.slice(2, 4), a = +v.slice(4), t = new Date(a, m - 1, j);
      if (t.getFullYear() !== a || t.getMonth() !== m - 1 || t.getDate() !== j) return 'cette date n\'existe pas';
    }
    if (v.length > (f.max || (f.type === 'long' ? 1200 : 300))) return 'texte trop long';
    return '';
  }
  function dQui(courriel, nom) {
    if (!adm() && courriel && S.ctx && courriel === S.ctx.email) return 'vous';
    return esc(nom || courriel || '');
  }
  function dEtat(d) {
    var h = d.valide_le
      ? '<span class="cpt-pill cpt-p-ok">Validé</span><span>par ' + dQui(d.valide_par, d.valide_par_nom) + ' le ' + esc(dateHeure(d.valide_le)) + '</span>'
      : '<span class="cpt-pill cpt-p-verif">À valider</span>' + (d.modifie_le ? '<span>Modifié par ' + dQui(d.modifie_par, d.modifie_par_nom) + ' le ' + esc(dateHeure(d.modifie_le)) + '</span>' : '');
    if (!d.pdf_path) h += '<span class="cpt-d-pdf att">PDF en préparation</span>';
    else if (d.a_regenerer) h += '<span class="cpt-d-pdf att">PDF en cours de mise à jour, quelques minutes</span>';
    else h += '<span class="cpt-d-pdf">PDF à jour' + (d.pdf_genere_le ? ' du ' + esc(dateHeure(d.pdf_genere_le)) : '') + '</span>';
    return h;
  }
  function dChampHtml(d, f, id) {
    var v = dVal(d, f), dis = !peutEcrire() || f.lecture_seule ? ' disabled' : '', m = dModifie(d, f) ? ' modif' : '';
    var attr = ' data-d-code="' + esc(d.code) + '" data-d-cle="' + esc(f.cle) + '"';
    var aide = f.aide ? '<small class="cpt-d-aide">' + tx(f.aide) + '</small>' : '';
    if (f.type === 'case') return '<label class="cpt-d-case' + m + '"><input type="checkbox"' + attr + (v ? ' checked' : '') + dis + '><span>' + tx(f.libelle) + '</span></label>';
    if (f.type === 'choix') {
      return '<fieldset class="cpt-d-choix' + m + '"><legend>' + tx(f.libelle) + '</legend><div>' + (f.options || []).map(function (o) {
        return '<label><input type="radio" name="' + id + '" value="' + esc(o.valeur) + '"' + attr + (v === o.valeur ? ' checked' : '') + dis + '><span>' + tx(o.libelle) + '</span></label>';
      }).join('') + '</div>' + aide + '</fieldset>';
    }
    var b = S.dBr[d.code], brut = aCle(b, f.cle) ? String(b[f.cle] == null ? '' : b[f.cle]) : dAffiche(f, v);
    var max = f.format === 'date8' ? 10 : (f.max || (f.type === 'long' ? 1200 : 300));
    if (f.type === 'long') {
      return '<label class="cpt-d-champ cpt-d-long' + m + '"><span>' + tx(f.libelle) + '</span><textarea rows="3" maxlength="' + max + '"' + attr + dis + '>' + esc(brut) + '</textarea>' +
        '<small class="cpt-d-compte">' + brut.length + ' / ' + max + '</small>' + aide + '</label>';
    }
    var court = f.format === 'date8' || f.format === 'code' || max <= 12;
    return '<label class="cpt-d-champ' + (court ? ' cpt-d-court' : '') + m + '"><span>' + tx(f.libelle) + '</span><input type="text" maxlength="' + max + '" value="' + esc(brut) + '"' + attr + dis +
      (f.format === 'date8' ? ' placeholder="JJ/MM/AAAA" inputmode="numeric"' : '') + (court ? ' spellcheck="false"' : '') + ' autocomplete="off">' + aide + '</label>';
  }
  function dFormulaire(d, suf) {
    var k = 0, ch = dChangements(d);
    var h = '<div class="cpt-d-cadres">' + (d.formulaire || []).map(function (c) {
      return '<fieldset class="cpt-d-cadre"><legend><b>Cadre ' + esc(c.cadre) + '</b>' + tx(c.titre) + '</legend>' + (c.aide ? '<p class="cpt-d-cadre-aide">' + tx(c.aide) + '</p>' : '') +
        '<div class="cpt-d-grille">' + (c.champs || []).map(function (f) { return dChampHtml(d, f, 'cpt-d-' + d.code + suf + '-' + (k++)); }).join('') + '</div></fieldset>';
    }).join('') + '</div>';
    var j = (d.journal || []).slice(-3).reverse().map(function (e) {
      var n = e.champs ? e.champs.length : 0;
      return '<li>' + (e.action === 'valide' ? 'Validé' : 'Modifié (' + n + ' champ' + (n > 1 ? 's' : '') + ')') + ' par ' + dQui(e.par, e.nom) + ' le ' + esc(dateHeure(e.le)) + '</li>';
    }).join('');
    if (j) h += '<div class="cpt-d-suivi"><span class="cpt-lib">Derniers changements</span><ul>' + j + '</ul></div>';
    if (peutEcrire()) h += '<div class="cpt-d-barre">' + dBarre(d, ch) + '</div>';
    return h;
  }
  function dBoutonValider(d, n) {
    if (!peutEcrire() || d.valide_le) return '';
    var a = adm(), nom = quiPrincipal();
    return '<button type="button" class="ui-btn ui-btn-principal" data-d="valider"' + (n ? ' disabled title="Enregistrez d\'abord vos modifications"' : '') + '>' +
      (a ? (nom === 'la comptable' ? 'Elle valide' : esc(nom) + ' valide') + ' le M0' : 'Je valide le M0') + '</button>';
  }
  function dBarre(d, ch) {
    var n = ch.n, a = adm();
    var msg = n ? '<b>' + n + ' modification' + (n > 1 ? 's' : '') + '</b> pas encore enregistrée' + (n > 1 ? 's' : '') + '.'
      : (a ? 'Vous notez les corrections de la comptable : le PDF est refait par Claude à partir des valeurs. Rien n\'est envoyé.'
        : 'Corrigez directement les champs : le PDF est refait automatiquement à partir de vos valeurs. Rien n\'est envoyé sans votre validation.');
    return '<p class="cpt-d-n">' + msg + '</p><div class="cpt-actions">' +
      '<button type="button" class="ui-btn' + (n ? ' ui-btn-marine' : '') + '" data-d="enregistrer"' + (n ? '' : ' disabled') + '>Enregistrer</button>' +
      (n ? '<button type="button" class="ui-btn ui-btn-lien" data-d="annuler">Annuler les modifications</button>' : '') + dBoutonValider(d, n) + '</div>';
  }
  function dJour(v) {
    var x = new Date(String(v).length === 10 ? v + 'T12:00:00' : v), o = { day: 'numeric', month: 'long' };
    if (x.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
    return x.toLocaleDateString('fr-FR', o);
  }
  function dHeure(h) { var m = /^(\d{1,2}):(\d{2})/.exec(String(h || '')); return m ? Number(m[1]) + '\u00a0h\u00a0' + m[2] : ''; }
  function dTel(t) { var c = String(t).replace(/[^\d+]/g, ''); return c.charAt(0) === '0' ? '+33' + c.slice(1) : c; }
  function dContacts(d) {
    var l = d.contacts || [];
    if (!l.length) return '<p class="cpt-d-vide">Aucun contact enregistré.</p>';
    return '<div class="cpt-d-contacts">' + l.map(function (c) {
      return '<article class="cpt-d-contact"><h3>' + tx(c.nom) + '</h3>' + (c.role ? '<p class="cpt-d-role">' + tx(c.role) + '</p>' : '') +
        (c.adresse ? '<p>' + tx(c.adresse) + '</p>' : '') +
        (c.email ? '<p class="cpt-d-mail"><a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a><button type="button" class="ui-btn ui-btn-lien" data-d="copier" data-texte="' + esc(c.email) + '">Copier</button></p>' : '') +
        ((c.tels || []).length ? '<p class="cpt-d-tels">' + (c.note ? '<span>' + tx(c.note) + '</span>' : '') + c.tels.map(function (t) { return '<a href="tel:' + esc(dTel(t)) + '">' + esc(t) + '</a>'; }).join('') + '</p>' : '') +
        '</article>';
    }).join('') + '</div>';
  }
  var SENS = { recu: 'Reçu', envoye: 'Envoyé', appel: 'Appel', document: 'Document', pret: 'Prêt, pas envoyé' };
  function dEchanges(d) {
    var l = d.echanges || [], p = 0;
    if (!l.length) return '<p class="cpt-d-vide">Aucun échange enregistré.</p>';
    return '<ol class="cpt-d-fil">' + l.map(function (e) {
      var s = SENS[e.sens] ? e.sens : 'document', voir = e.piece ? '<button type="button" class="ui-btn ui-btn-petit" data-d="piece" data-i="' + (p++) + '">Voir</button>' : '';
      return '<li class="cpt-d-e cpt-d-e-' + s + '"><span class="cpt-d-e-date">' + esc(dJour(e.le)) + (dHeure(e.heure) ? '<small>' + esc(dHeure(e.heure)) + '</small>' : '') + '</span>' +
        '<div class="cpt-d-e-txt"><span class="cpt-d-e-sens">' + SENS[s] + '</span><b>' + tx(e.titre) + '</b>' + (e.resume ? '<p>' + tx(e.resume) + '</p>' : '') + '</div>' + voir + '</li>';
    }).join('') + '</ol>';
  }
  function dCarte(d, suf) {
    var ouvert = !!S.dOuvert[d.code], o = S.dOnglet[d.code] || 'formulaire', id = 'cpt-d-' + d.code + suf, n = dChangements(d).n;
    var ong = [['formulaire', 'Formulaire', ''], ['contacts', 'Contacts', (d.contacts || []).length], ['echanges', 'Échanges', (d.echanges || []).length]];
    var h = '<section class="cpt-dos' + (ouvert ? ' ouvert' : '') + (d.valide_le ? ' valide' : '') + '" id="' + esc(id) + '" data-d-carte="' + esc(d.code) + '">' +
      '<div class="cpt-dos-tete"><div class="cpt-dos-g"><p class="cpt-dos-sur">' + (d.valide_le ? 'Dossier validé' : 'Dossier à valider') + (d.question_num ? ' · <button type="button" class="ui-btn-lien" data-cpt="aller" data-vers="' + esc(d.question_num) + '">question ' + esc(d.question_num) + '</button>' : '') + '</p>' +
      '<h2>' + tx(d.titre) + (d.valide_le ? ' <em>validé</em>' : ' à valider') + '</h2>' + (d.sous_titre ? '<p class="cpt-dos-sous">' + tx(d.sous_titre) + '</p>' : '') +
      '<p class="cpt-d-etat">' + dEtat(d) + '</p>' + (n && !ouvert ? '<p class="cpt-d-attente"><span class="cpt-brouillon">' + n + ' modification' + (n > 1 ? 's' : '') + ' pas encore enregistrée' + (n > 1 ? 's' : '') + '</span></p>' : '') + '</div>' +
      '<div class="cpt-dos-d"><button type="button" class="ui-btn" data-d="voir"' + (d.pdf_path ? '' : ' disabled title="PDF en préparation"') + '>Voir le formulaire</button>' +
      '<button type="button" class="ui-btn" data-d="basculer" aria-expanded="' + ouvert + '"' + (ouvert ? ' aria-controls="' + esc(id) + '-corps"' : '') + '>' + (ouvert ? 'Replier le dossier' : 'Ouvrir le dossier') + '</button>' +
      (ouvert ? '' : dBoutonValider(d, n)) + '</div></div>';
    if (ouvert) {
      h += '<div class="cpt-dos-ong" role="tablist">' + ong.map(function (x) {
        return '<button type="button" role="tab" class="cpt-filtre' + (o === x[0] ? ' sel' : '') + '" aria-selected="' + (o === x[0]) + '" data-d="onglet" data-o="' + x[0] + '">' + x[1] + (x[2] !== '' ? ' <span>' + x[2] + '</span>' : '') + '</button>';
      }).join('') + '</div><div class="cpt-dos-corps" id="' + esc(id) + '-corps" role="tabpanel">' +
        (o === 'contacts' ? dContacts(d) : o === 'echanges' ? dEchanges(d) : dFormulaire(d, suf)) + '</div>';
    }
    return h + '</section>';
  }
  function dossiersHtml(suf) {
    return S.dossiers.filter(function (d) { return suf !== '-r' || S.rTout || !d.valide_le || S.rFaits['d-' + d.code]; })
      .map(function (d) { return dCarte(d, suf); }).join('');
  }
  // Redessine une carte sur place (écran et réunion), sans toucher au reste
  function dRedessiner(code) {
    var d = dossier(code); if (!d) return;
    document.querySelectorAll('[data-d-carte="' + cssId(code) + '"]').forEach(function (el) {
      var suf = el.closest('#cpt-r') ? '-r' : '', t = document.createElement('div');
      t.innerHTML = dCarte(d, suf); el.replaceWith(t.firstChild);
    });
  }
  function dMaj(n) {
    var i = S.dossiers.findIndex(function (d) { return d.code === n.code; });
    if (i >= 0) S.dossiers[i] = n; else S.dossiers.push(n);
  }
  function dSaisie(el) {
    var code = el.dataset.dCode, d = dossier(code), f = d && dChamp(d, el.dataset.dCle); if (!f) return;
    var v = f.type === 'case' ? el.checked : f.type === 'choix' ? (el.checked ? el.value : undefined) : el.value;
    if (v === undefined) return;
    var b = S.dBr[code] || (S.dBr[code] = {});
    b[f.cle] = v;
    if (dEgal(f, dNorm(f, v), (d.valeurs || {})[f.cle])) delete b[f.cle];
    dGarder(code, b);
    var lab = el.closest('.cpt-d-champ, .cpt-d-case, .cpt-d-choix'); if (lab) lab.classList.toggle('modif', aCle(b, f.cle));
    if (f.type === 'long' && lab) { var c = $('.cpt-d-compte', lab); if (c) c.textContent = el.value.length + ' / ' + el.maxLength; }
    var ch = dChangements(d);
    document.querySelectorAll('[data-d-carte="' + cssId(code) + '"] .cpt-d-barre').forEach(function (z) { z.innerHTML = dBarre(d, ch); });
  }
  async function dUrl(chemin) {
    var r = await api.client.storage.from('comptable').createSignedUrl(chemin, 600);
    if (r.error) throw r.error;
    return r.data.signedUrl;
  }
  function dNom(chemin) { return String(chemin).split('/').pop(); }
  function dVoir(d) {
    if (!d.pdf_path || !UI || !UI.visionneuse) return toast('Le PDF est en préparation.', 'erreur');
    var chemin = d.pdf_path;
    UI.visionneuse.ouvrir({ titre: d.titre, elements: [{
      titre: d.titre, format: 'application/pdf', nom: dNom(chemin), url: function () { return dUrl(chemin); },
      sous: d.a_regenerer ? 'Version précédente : la mise à jour arrive dans quelques minutes' : 'Version à jour' + (d.pdf_genere_le ? ' du ' + dateHeure(d.pdf_genere_le) : '')
    }] });
  }
  function dPiece(d, i) {
    var l = (d.echanges || []).filter(function (e) { return e.piece; });
    if (!l.length || !UI || !UI.visionneuse) return;
    UI.visionneuse.ouvrir({ titre: 'Échanges', index: i, elements: l.map(function (e) {
      return { titre: e.titre, sous: dJour(e.le) + (dHeure(e.heure) ? ' à ' + dHeure(e.heure) : '') + ' · ' + (SENS[e.sens] || 'Document'),
        format: 'application/pdf', nom: dNom(e.piece), url: function () { return dUrl(e.piece); } };
    }) });
  }
  async function dEnregistrer(code, bouton) {
    var d = dossier(code); if (!d) return;
    var ch = dChangements(d);
    if (!ch.n) return toast('Aucune modification à enregistrer.');
    var faute = '';
    dChamps(d).some(function (f) { if (aCle(ch.valeurs, f.cle)) faute = dFaute(f, ch.valeurs[f.cle]) ? f.libelle + ' : ' + dFaute(f, ch.valeurs[f.cle]) : ''; return !!faute; });
    if (faute) return toast(faute + '.', 'erreur');
    bouton.disabled = true;
    try {
      var r = ok(await api.client.rpc('compta_dossier_enregistrer', { p_code: code, p_valeurs: ch.valeurs }));
      if (r.data && r.data.code) dMaj(r.data);
      S.dBr[code] = {}; dGarder(code, null); S.dAttente[code] = true;
      toast((ch.n > 1 ? ch.n + ' modifications enregistrées' : 'Modification enregistrée') + '. Le PDF se met à jour dans quelques minutes.');
      dRedessiner(code); dSuivre();
    } catch (e) { bouton.disabled = false; toast(erreurTexte(e), 'erreur'); }
  }
  async function dValider(code, bouton) {
    var d = dossier(code); if (!d) return;
    if (dChangements(d).n) return toast('Enregistrez d\'abord vos modifications.', 'erreur');
    var a = adm(), nom = quiPrincipal();
    var oui = UI && UI.confirmer ? await UI.confirmer(bouton, a
      ? { texte: 'Noter que ' + nom + ' valide le M0 ?', consequence: 'Enregistré comme « validé en rendez-vous », noté par vous. Rien n\'est envoyé.', ok: 'Noter la validation' }
      : { texte: 'Valider le M0 tel qu\'il est ?', consequence: 'Morgan l\'envoie ensuite au service des impôts, avec vous en copie. Si un champ change ensuite, la validation est retirée.', ok: 'Je valide' }) : true;
    if (!oui) return;
    var b = document.querySelector('[data-d-carte="' + cssId(code) + '"] [data-d="valider"]'); if (b) b.disabled = true;
    try {
      var p = { p_code: code }; if (a) p.p_pour = nom;
      var r = ok(await api.client.rpc('compta_dossier_valider', p));
      if (r.data && r.data.code) dMaj(r.data);
      if (S.reunion) S.rFaits['d-' + code] = 1;
      toast(a ? 'Validation notée.' : 'Merci, le M0 est validé.');
      dRedessiner(code);
    } catch (e) { if (b) b.disabled = false; toast(erreurTexte(e), 'erreur'); }
  }
  // PDF en cours de mise à jour : l'état se relit toutes les 20 secondes, sans redessiner la saisie
  var dMinuterie = null;
  function dSuivre() {
    clearTimeout(dMinuterie);
    if (!S.ouverte || !S.dossiers.some(function (d) { return d.a_regenerer || !d.pdf_path; })) return;
    dMinuterie = setTimeout(async function () {
      if (!S.ouverte) return;
      try {
        var r = await api.client.from('compta_dossiers').select('code,pdf_path,pdf_genere_le,a_regenerer');
        (r.data || []).forEach(function (n) {
          var d = dossier(n.code); if (!d) return;
          var pret = d.a_regenerer && !n.a_regenerer;
          d.pdf_path = n.pdf_path; d.pdf_genere_le = n.pdf_genere_le; d.a_regenerer = n.a_regenerer;
          document.querySelectorAll('[data-d-carte="' + cssId(d.code) + '"]').forEach(function (el) {
            var e = $('.cpt-d-etat', el); if (e) e.innerHTML = dEtat(d);
            var v = $('[data-d="voir"]', el); if (v) { v.disabled = !d.pdf_path; v.removeAttribute('title'); }
          });
          if (pret && S.dAttente[d.code]) { S.dAttente[d.code] = false; toast('Le PDF est à jour : « Voir le formulaire ».'); }
        });
      } catch (e) { /* réessai au prochain tour */ }
      dSuivre();
    }, 20000);
  }
  async function dAction(b) {
    var carte = b.closest('[data-d-carte]'), code = carte ? carte.dataset.dCarte : b.dataset.dCode, d = dossier(code), a = b.dataset.d;
    if (!d) return;
    if (a === 'aller') {
      S.dOuvert[code] = true;
      if (S.reunion) { S.rFaits['d-' + code] = 1; rendreReunion(); var r = $('#cpt-d-' + cssId(code) + '-r'); if (r) r.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
      dRedessiner(code); var c = $('#cpt-d-' + cssId(code)); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); return;
    }
    if (a === 'basculer') { S.dOuvert[code] = !S.dOuvert[code]; dRedessiner(code); var t = $('[data-d-carte="' + cssId(code) + '"] [data-d="basculer"]', b.closest('#cpt-r') || $('#cpt-vue')); if (t) t.focus({ preventScroll: true }); return; }
    if (a === 'onglet') { S.dOnglet[code] = b.dataset.o; dRedessiner(code); return; }
    if (a === 'voir') return dVoir(d);
    if (a === 'piece') return dPiece(d, Number(b.dataset.i) || 0);
    if (a === 'enregistrer') return dEnregistrer(code, b);
    if (a === 'valider') return dValider(code, b);
    if (a === 'annuler') { S.dBr[code] = {}; dGarder(code, null); dRedessiner(code); return toast('Modifications annulées.'); }
    if (a === 'copier') {
      try { await navigator.clipboard.writeText(b.dataset.texte); toast('Adresse copiée.'); } catch (e) { toast('Copie impossible : sélectionnez l\'adresse.', 'erreur'); }
    }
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
    var h = enTete() + dossiersHtml('');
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
    if (x && !filtre(S.filtre)(x)) S.filtre = filtre('tout')(x) ? 'tout' : 'repondue';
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
    var nVoir = S.liste.filter(function (x) { return active(x) && aVoir(x); }).length + S.dossiers.filter(function (d) { return !d.valide_le || S.rFaits['d-' + d.code]; }).length;
    var h = '<header class="cpt-r-tete"><div class="cpt-r-titre"><small>MG ENTERTAINMENT · FLORE Festival</small><b>Rendez-vous comptable</b><span>' + esc(new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + '</span></div>' +
      '<div class="cpt-r-score"><p><b>' + c.rep + ' sur ' + c.total + '</b> répondue' + (c.rep > 1 ? 's' : '') + '</p><div class="cpt-barre"><span style="width:' + pct + '%"></span></div></div>' +
      '<div class="cpt-r-outils"><button type="button" class="ui-btn" data-cpt-imprimer>Imprimer</button><button type="button" class="ui-btn ui-btn-marine" data-cpt-quitter>Quitter</button></div></header>';
    h += '<nav class="cpt-r-nav" aria-label="Sujets"><div class="cpt-filtres"><button type="button" class="cpt-filtre' + (!S.rTout ? ' sel' : '') + '" aria-pressed="' + !S.rTout + '" data-cpt-rvue="ensemble">À voir ensemble <span>' + nVoir + '</span></button>' +
      '<button type="button" class="cpt-filtre' + (S.rTout ? ' sel' : '') + '" aria-pressed="' + S.rTout + '" data-cpt-rvue="tout">Toutes <span>' + c.total + '</span></button></div><div class="cpt-r-sujets">' +
      TH.map(function (t) {
        var k = compte(S.liste.filter(duTheme(t)));
        return '<button type="button" class="cpt-r-sujet' + (k.total && k.rep === k.total ? ' fini' : '') + '" data-cpt-rsujet="' + esc(t) + '">' + esc(t) + ' <span>' + k.rep + '/' + k.total + '</span></button>';
      }).join('') + '</div></nav>';
    h += '<main class="cpt-r-corps"><div class="cpt-r-col">' + dossiersHtml('-r');
    var nb = S.dossiers.filter(function (d) { return S.rTout || !d.valide_le || S.rFaits['d-' + d.code]; }).length;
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
      if (!adm()) S.gardees[num] = 1;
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
      var dd = dans(ev, '[data-d]'); if (dd) return dAction(dd);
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
      if (ev.target.matches('[data-d-cle]')) dSaisie(ev.target);
    });
    document.addEventListener('change', function (ev) {
      if (S.ouverte && ev.target.matches && ev.target.matches('input[type="checkbox"][data-d-cle], input[type="radio"][data-d-cle]')) dSaisie(ev.target);
    });
    document.addEventListener('submit', function (ev) {
      var f = S.ouverte && ev.target.closest && (ev.target.closest('#cpt-vue [data-cpt-form]') || ev.target.closest('#cpt-r [data-cpt-form]')); if (!f) return;
      ev.preventDefault();
      var num = Number(f.closest('[data-num]').dataset.num), txt = String(new FormData(f).get('reponse') || '').trim();
      enregistrer(num, f.dataset.cptForm === 'decider' ? 'decider' : 'repondre', txt, f.querySelector('button'));
    });
    document.addEventListener('keydown', function (ev) {
      if (!S.ouverte) return;
      if (ev.key === 'Escape' && S.reunion && !(ev.target.matches && ev.target.matches('textarea, input'))) { ev.preventDefault(); return fermerReunion(); }
      if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey) && ev.target.matches && ev.target.matches('textarea[data-num-b]')) {
        var f = ev.target.closest('form'); if (f) { ev.preventDefault(); if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); }
      }
    });
  }

  async function ouvrir(reste, ctx) {
    S.ctx = ctx || {}; S.ouverte = true; S.edition = null; S.ouvert = null; S.gardees = {}; window.scrollTo(0, 0);
    document.body.classList.add('cpt-imprimable');
    $('#vue').innerHTML = '<div id="cpt-vue" class="cpt-vue"></div>';
    lier();
    var v = $('#cpt-vue'); if (UI && UI.squelette) UI.squelette(v, 5); else v.textContent = 'Chargement…';
    try { await lire(); }
    catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire les questions. ' + erreurTexte(e), reessayer: function () { ouvrir(reste, ctx); } }); return; }
    if (S.ouverte) { rendre(); dSuivre(); }
  }
  // Pastille de la barre latérale, même onglet fermé
  async function demarrer() {
    if (!window.QG) return;
    S.ctx = QG.contexte('comptable');
    if (S.ctx.admin && QG.complementSous) QG.complementSous('compta', function () {
      var n = S.liste.filter(nouveau).length;
      return '<a href="#/comptable"><span>Espace comptable</span><small class="cpt-sous-n">' + (n || '') + '</small></a>';
    }, { fin: true });
    try { await lire(true); majPastille(); } catch (e) { /* la pastille attendra l'ouverture */ }
  }

  window.QG_COMPTABLE = {
    ouvrir: ouvrir, demarrer: demarrer,
    quitter: function () {
      S.ouverte = false; S.edition = null; clearTimeout(dMinuterie);
      if (S.reunion) { S.reunion = false; var o = $('#cpt-r'); if (o) o.remove(); document.documentElement.classList.remove('cpt-r-ouvert'); }
      document.body.classList.remove('cpt-imprimable');
      var p = $('#cpt-impression'); if (p) p.remove();
    },
    reinitialiser: function () { S.ouverte = false; S.liste = []; S.filtre = 'tout'; S.theme = null; S.cherche = ''; S.reunion = false; S.rFaits = {}; S.dossiers = []; S.dOuvert = {}; S.dOnglet = {}; S.dBr = {}; S.dAttente = {}; clearTimeout(dMinuterie); }
  };
})();
