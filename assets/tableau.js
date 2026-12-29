// FLORE 2027 · QG · Tableau de bord (« Aujourd'hui ») : une seule liste de prochaines actions et les chiffres qui comptent.
// Refait le 11/12/2026 à la demande de Morgan (« il ne faut pas que j'aie trop de listes de partout ») :
// - les actions de Morgan sont dans la table actions (admin complet seulement), elles remplacent la liste du Verdict
//   du BP et le « À faire » de Marketing ;
// - le QG y ajoute tout seul ce qu'il repère (messages d'exposants, réponses de la comptable, livrables partenaires,
//   échéances de l'association, dates des exposants, responsables d'équipe à désigner), chacun avec son lien ;
// - à droite, les chiffres lus en direct dans le socle commun. Le BP 2027 (onglet Compta) reste le budget qui fait foi.
// Aucun chiffre ni aucune donnée dans ce fichier : tout est lu dans la base, qui décide de ce que chacun voit.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD, UI = window.FLORE_UI;
  var esc = MD.echapper;
  var $ = function (s) { return document.querySelector(s); };
  var vue = { ouverte: false, desabonner: [], fait: false, reste: false, rep: {}, plis: {} };   // rep : brouillons de réponse ouverts (id → texte), gardés quand la vue se redessine ; plis : blocs ouverts ou repliés à la main (clé → vrai/faux)
  // Téléphone (24/12/2026) : d'abord ce qui attend Morgan (décisions, cases à traiter, actions), l'argent et les chiffres ensuite
  var TEL = window.matchMedia ? window.matchMedia('(max-width: 760px)') : { matches: false };
  function pli(cle, defaut) { return (Object.prototype.hasOwnProperty.call(vue.plis, cle) ? vue.plis[cle] : defaut) ? ' open' : ''; }
  var fmt = function (n) { return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(n || 0)); };
  var JOUR_J = new Date('2027-04-17T09:00:00+02:00');
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  function jourLocal(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function auj() { return jourLocal(new Date()); }
  function plus(n) { var d = new Date(); d.setDate(d.getDate() + n); return jourLocal(d); }
  function joursAvant(s) { var p = String(s).split('-'), a = new Date(); a.setHours(0, 0, 0, 0); return Math.round((new Date(+p[0], +p[1] - 1, +p[2]) - a) / 864e5); }
  function dateCourte(s) { return new Date(s + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); }
  function quand(s) {
    var n = joursAvant(s);
    if (n < -1) return 'en retard de ' + (-n) + ' j'; if (n === -1) return 'hier'; if (n === 0) return 'aujourd\'hui'; if (n === 1) return 'demain';
    return (n <= 31 ? 'dans ' + n + ' j · ' : '') + dateCourte(s);
  }
  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(r) { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === r; }); }
  function visible() { return peut('tableau') || peut('compta'); }
  function toast(m, t) { if (UI && UI.toast) UI.toast(m, { type: t }); }
  function vide() { return Promise.resolve({ data: null }); }

  async function lire() {
    var c = api.client, mois = new Date().toISOString().slice(0, 7), m = moi();
    if (m.admin) c.rpc('actions_purger').then(function () {}, function () {});   // corbeille : au-delà de 30 jours
    var dmP = window.QG_DEMANDES ? window.QG_DEMANDES.demarrer() : null;
    var r = await Promise.all([
      c.rpc('budget_reel'),
      peut('exposants') ? c.from('exposants').select('etape,facture_ticket,acces_ouvert,type_contact') : vide(),
      peut('partenaires') ? c.from('livrables').select('libelle,statut,mois,echeance,source,partenaire_id').neq('statut', 'fait').neq('statut', 'sans_objet').lte('mois', mois).order('mois') : vide(),
      c.from('partenaires').select('id,nom,slug,couleur,statut,montant_ht,echeances:donnees->echeances'),
      peut('equipes') ? Promise.all([c.from('personnes').select('id').eq('statut', 'accepte'), c.from('equipes').select('id,nom,responsable_id'),
        c.from('postes').select('id,besoin'), c.from('affectations').select('poste_id')]) : Promise.resolve(null),
      peut('exposants') ? c.from('demandes').select('id').neq('statut', 'repondue') : vide(),
      peut('association') ? c.from('association_demarches').select('titre,organisme,echeance,statut').in('statut', ['a_faire', 'en_cours']).not('echeance', 'is', null).lte('echeance', plus(30)) : vide(),
      peut('association') ? c.from('association_docs').select('titre,categorie,echeance,statut').neq('statut', 'archive').not('echeance', 'is', null).lte('echeance', plus(30)) : vide(),
      peut('exposants') ? c.from('parametres').select('date_paiement_emplacement,date_options_figees,date_fiche_figee').eq('id', true).maybeSingle() : vide(),
      m.admin ? c.from('actions').select('*').is('supprime_le', null).order('ordre').order('cree_le') : vide(),
      m.admin ? c.from('questions_compta').select('statut,repondu_le,vu_par_morgan_le') : vide(),
      peut('presse') ? c.from('presse_medias').select('nom,prochaine_le,prochaine_action').not('prochaine_le', 'is', null).lte('prochaine_le', plus(0)).not('statut', 'in', '(publie,sans_suite)') : vide()
    ]);
    try { await dmP; } catch (e) { /* la case Demandes attendra */ }
    var ok = function (x) { return x && !x.error ? x.data : null; };
    var eq = null;
    if (r[4]) { var e = r[4].map(ok); if (e.every(function (x) { return x; })) eq = { personnes: e[0], equipes: e[1], postes: e[2], aff: e[3] }; }
    return { reel: ok(r[0]), expo: ok(r[1]), liv: ok(r[2]) || [], part: ok(r[3]) || [], eq: eq, messages: ok(r[5]) ? r[5].data.length : null,
      demarches: ok(r[6]) || [], docs: ok(r[7]) || [], dates: ok(r[8]), actions: ok(r[9]), compta: ok(r[10]) || [], presse: ok(r[11]) || [] };
  }

  // ---------------------------------------------------------------- Ce qui attend une réponse (cases chiffrées en tête)
  function peutUn(L) { return L.some(peut); }
  function enEquipe(x) { return x.espace === 'equipe' || x.espace === 'benevole'; }
  function tuiles(D) {
    var T = [], moisCourant = auj().slice(0, 7), noms = {};
    D.part.forEach(function (q) { noms[q.id] = q; });
    if (window.QG_DEMANDES && peutUn(['exposants', 'partenaires', 'equipes', 'club', 'presse'])) {
      // Une candidature dans l'équipe n'est pas une demande d'accès : l'écran Demandes ne la montre plus, la case ne la compte plus (Morgan, 29/12/2026)
      var dmT = window.QG_DEMANDES.aTraiter(), cand = dmT.filter(enEquipe).length, dm = dmT.length - cand;
      T.push({ n: dm, titre: 'Demandes d\'accès', sous: dm ? 'À valider ou à refuser' : 'Aucune en attente', lien: '#/demandes', ton: dm ? 'rouge' : 'ok' });
      T.push({ n: cand, titre: cand > 1 ? 'Candidatures dans l\'équipe' : 'Candidature dans l\'équipe', sous: 'À lire dans Bénévoles', lien: '#/benevoles', ton: 'marine' });
    }
    if (D.messages != null) T.push({ n: D.messages, titre: 'Messages exposants', sous: D.messages ? 'Questions posées depuis leur espace' : 'Tous traités', lien: '#/exposants/messages', ton: D.messages ? 'orange' : 'ok' });
    if (moi().admin) {
      var lus = D.compta.filter(function (x) { return x.repondu_le && (!x.vu_par_morgan_le || x.vu_par_morgan_le < x.repondu_le) && x.statut !== 'close'; }).length;
      T.push({ n: lus, titre: 'Réponses de Clara', sous: lus ? 'Dans l\'Espace comptable' : 'Rien de nouveau', lien: '#/comptable', ton: lus ? 'marine' : 'ok' });
    }
    if (peut('partenaires')) {
      // En retard = livrable du contrat, d'un mois passé, sans rattrapage daté à venir (même règle que l'onglet Partenaires, 21/12/2026)
      var retard = D.liv.filter(function (l) { return l.source !== 'extra' && String(l.mois) < moisCourant && !(l.echeance && l.echeance >= auj()); });
      T.push({ n: retard.length, titre: 'Contenus partenaires à publier', sous: retard.length ? retard.map(function (l) { return (noms[l.partenaire_id] || {}).nom + ' : ' + l.libelle; }).join(' · ') : 'Partenaires à jour', lien: '#/partenaires/livrables', ton: retard.length ? 'orange' : 'ok' });
    }
    if (peut('presse')) T.push({ n: D.presse.length, titre: 'Relances presse', sous: D.presse.length ? 'Claude s\'en occupe : ' + D.presse.map(function (x) { return x.nom; }).join(' · ') : 'Aucune due', lien: '#/presse', ton: D.presse.length ? 'marine' : 'ok' });
    return T;
  }
  // Ce que le QG repère avec une date : rangé dans les colonnes d'actions
  function reperees(D) {
    var L = [], moisCourant = auj().slice(0, 7), noms = {};
    D.part.forEach(function (q) { noms[q.id] = q; });
    var ce = D.liv.filter(function (l) { return String(l.mois) >= moisCourant; });
    if (ce.length) { var d = new Date(), fin = jourLocal(new Date(d.getFullYear(), d.getMonth() + 1, 0));
      L.push({ titre: ce.length + (ce.length > 1 ? ' livrables partenaires prévus en ' : ' livrable partenaire prévu en ') + MOIS[d.getMonth()], detail: ce.map(function (l) { return (noms[l.partenaire_id] || {}).nom + ' : ' + l.libelle; }).join(' · '), echeance: fin, lien: '#/partenaires/livrables' }); }
    echeancesPart(D).filter(function (e) { return e.sens === 'flore' && joursAvant(e.d) <= 30; }).forEach(function (e) {
      L.push({ titre: e.nom + ' : ' + e.quoi, detail: 'Partenaire · contrat', echeance: e.d, lien: '#/partenaires/fiches/' + e.slug });
    });
    D.demarches.forEach(function (x) { L.push({ titre: x.titre, detail: x.organisme ? 'Association · ' + x.organisme : 'Association', echeance: x.echeance, lien: '#/association' }); });
    D.docs.forEach(function (x) { L.push({ titre: x.titre, detail: 'Association · document', echeance: x.echeance, lien: '#/association' }); });
    if (D.dates && window.FLORE_BILAN) {
      var T = window.FLORE_BILAN.lesDates(D.dates);
      if (T.prochaine && joursAvant(T.prochaine.jour) <= 30) L.push({ titre: 'Exposants : ' + T.prochaine.titre.toLowerCase(), detail: T.prochaine.quand, echeance: T.prochaine.jour, lien: '#/exposants/reglages' });
    }
    if (D.eq) { var sans = D.eq.equipes.filter(function (e) { return !e.responsable_id; });
      if (sans.length) L.push({ titre: 'Désigner ' + (sans.length > 1 ? 'les responsables' : 'le responsable') + ' : ' + sans.map(function (e) { return e.nom; }).join(', '), echeance: null, lien: '#/organigramme' }); }
    return L.map(function (x) { x.auto = true; return x; });
  }

  // ---------------------------------------------------------------- Rendu
  function groupe(x) { if (!x.echeance) return 'sans'; var n = joursAvant(x.echeance); return n < 0 ? 'retard' : n <= 7 ? 'semaine' : n <= 31 ? 'mois' : 'plus'; }
  var COLONNES = [['retard', 'En retard', ['retard']], ['semaine', 'Cette semaine', ['semaine']], ['plus', 'Plus tard', ['mois', 'plus', 'sans']]];
  var FLECHE = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6 3.5l4.5 4.5L6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var COCHE = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var COCHE_OK = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function ligne(x) {
    var g = groupe(x), date = x.echeance ? '<span class="tb-q tb-q-' + g + '">' + esc(quand(x.echeance)) + '</span>' : '';
    var ouvrir = x.lien ? '<a class="tb-ouvrir" href="' + esc(x.lien) + '"' + (/^https:/.test(x.lien) ? ' target="_blank" rel="noopener"' : '') + '>Ouvrir' + FLECHE + '</a>' : '';
    if (x.auto) return '<li class="tb-a tb-auto"><div class="tb-a-c"><span class="tbx-qg">Repéré par le QG</span><b>' + esc(x.titre) + '</b>' +
      (x.detail ? '<p>' + esc(x.detail) + '</p>' : '') + '<span class="tb-a-pied">' + date + ouvrir + '</span></div></li>';
    return '<li class="tb-a"><button class="tb-case" data-tb="cocher" data-id="' + x.id + '" aria-label="Marquer comme fait : ' + esc(x.titre) + '"></button>' +
      '<div class="tb-a-c"><button class="tb-a-t" data-tb="modifier" data-id="' + x.id + '">' + esc(x.titre) + '</button>' +
      (x.detail ? '<p>' + esc(x.detail) + '</p>' : '') + '<span class="tb-a-pied">' + date + ouvrir + '</span></div>' +
      '<button class="tb-jeter" data-tb="jeter" data-id="' + x.id + '" aria-label="Mettre à la corbeille : ' + esc(x.titre) + '" title="Mettre à la corbeille">×</button></li>';
  }

  function blocTuiles(T) {
    // Seulement ce qui attend vraiment : une case à zéro (« Rien de nouveau », « Aucune due ») n'apporte rien (Morgan, 20/12/2026)
    T = T.filter(function (t) { return t.n > 0; });
    if (!T.length) return '';
    return '<section class="tbx-tuiles" id="tb-s-tuiles" aria-label="À traiter">' + T.map(function (t) {
      return '<a class="tbx-tuile tbx-' + t.ton + '" href="' + t.lien + '"><span class="tbx-tuile-h"><span>' + esc(t.titre) + '</span>' + FLECHE + '</span>' +
        (t.n ? '<b>' + fmt(t.n) + '</b>' : '<b class="tbx-ok-ic">' + COCHE_OK + '</b>') + '<small>' + esc(t.sous) + '</small></a>';
    }).join('') + '</section>';
  }

  // Toutes les lignes ouvertes (actions de la table + lignes repérées par le QG), triées : l'en-tête et la liste comptent les mêmes
  // Questions pour Morgan (titre « À trancher : … ») : bloc à part en tête, il y répond en vocal et Claude applique (20/12/2026)
  // Numéro fixe = ordre de la question (celui de QUESTIONS-A-TRANCHER.md) : il ne bouge pas quand une question est cochée (21/12/2026)
  function estQuestion(x) { return /^À trancher\s*:/.test(x.titre || ''); }
  function questions(D) { return (D.actions || []).filter(function (x) { return !x.fait_le && estQuestion(x); }).sort(function (a, b) { return (a.ordre || 0) - (b.ordre || 0); }); }
  // Réponse écrite depuis le Dashboard (21/12/2026) : ajoutée à la fin du détail, « Réponse du JJ/MM à H h MM : … » ;
  // Claude relève les questions qui en ont une, applique, puis coche. Pas de colonne en plus : la table reste celle du 20/12.
  var MARQUE_REP = '\n\nRéponse du ';
  function decouper(detail) {
    var d = String(detail || ''), i = d.lastIndexOf(MARQUE_REP);
    if (i < 0) return { avis: d, rep: null };
    var m = /^(\d\d\/\d\d) à ([^:]+?) : ([\s\S]*)$/.exec(d.slice(i + MARQUE_REP.length));
    return m ? { avis: d.slice(0, i), rep: { quand: m[1] + ' à ' + m[2], texte: m[3] } } : { avis: d, rep: null };
  }
  function maintenant() { var n = new Date(); return String(n.getDate()).padStart(2, '0') + '/' + String(n.getMonth() + 1).padStart(2, '0') + ' à ' + n.getHours() + ' h ' + String(n.getMinutes()).padStart(2, '0'); }
  function formRep(x, texte) {
    return '<form class="tbx-q-form" data-tb-rep data-id="' + x.id + '"><label class="sr-only" for="tb-rep-' + x.id + '">Votre réponse</label>' +
      '<textarea id="tb-rep-' + x.id + '" name="texte" rows="3" maxlength="2000" placeholder="Votre réponse, en quelques mots (la dictée du téléphone marche aussi)">' + esc(texte || '') + '</textarea>' +
      '<div class="tbx-q-btns"><button class="ui-btn ui-btn-principal">Envoyer</button><button type="button" class="ui-btn" data-tb="rep-annuler" data-id="' + x.id + '">Annuler</button></div></form>';
  }
  // L'avis de Claude sort du paragraphe : il s'affiche en premier, avec un bouton « D'accord ». Le reste du détail devient « les faits ».
  // Reconnu : « Avis : … », « Mon avis : … », « Recommandation : … » (la dernière du texte, jusqu'à la fin de la phrase). Sans avis lisible : « Répondre », comme avant.
  function lireAvis(texte) {
    var d = String(texte || ''), re = /(^|[\s.;!?(])((?:mon |l['’]?)?avis(?: de claude)?|(?:ma )?recommandation|je recommande|je conseille)\s*:\s*/ig, m, der = null;
    while ((m = re.exec(d))) der = { debut: m.index + m[1].length, suite: re.lastIndex };
    if (!der) return { avis: '', faits: d.trim() };
    var apres = d.slice(der.suite), n = apres.length, bout = /\n|[.!?](?=\s|$)/g, f;
    while ((f = bout.exec(apres))) if (f.index && !/(^|\s)(M|MM|St|env|ex)$/.test(apres.slice(0, f.index))) { n = f.index + 1; break; }   // « M. Dupont » n'est pas une fin de phrase
    var avis = apres.slice(0, n).trim(), faits = (d.slice(0, der.debut).trim().replace(/\s*[;,:(]$/, '.') + ' ' + apres.slice(n).trim()).trim();
    return avis ? { avis: avis, faits: faits } : { avis: '', faits: d.trim() };
  }
  function majuscule(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function carteQuestion(x) {
    var t = esc(majuscule(x.titre.replace(/^À trancher\s*:\s*/, ''))), c = decouper(x.detail), v = lireAvis(c.avis), ouvert = Object.prototype.hasOwnProperty.call(vue.rep, x.id);
    var lien = x.lien ? '<a class="tb-ouvrir" href="' + esc(x.lien) + '"' + (/^https:/.test(x.lien) ? ' target="_blank" rel="noopener"' : '') + '>Ouvrir' + FLECHE + '</a>' : '';
    // Un avis qui finit par une question n'est pas une décision : pas de réponse en un geste
    var net = v.avis && !/\?\s*$/.test(v.avis);
    var pied = ouvert ? formRep(x, vue.rep[x.id])
      : c.rep ? '<div class="tbx-q-rep"><p class="tbx-q-rep-t">' + esc(c.rep.texte) + '</p><p class="tbx-q-rep-m">Réponse envoyée le ' + esc(c.rep.quand) + ' · Claude l\'applique <button class="ui-btn-lien" data-tb="repondre" data-id="' + x.id + '">Modifier</button></p></div>'
      : '<div class="tbx-q-btns tbx-q-geste">' + (net ? '<button class="ui-btn ui-btn-principal" data-tb="daccord" data-id="' + x.id + '" aria-label="D\'accord avec l\'avis : ' + esc(v.avis) + '">D\'accord</button>' : '') +
        '<button class="ui-btn" data-tb="repondre" data-id="' + x.id + '">' + (net ? 'Autre réponse' : 'Répondre') + '</button>' + lien + '</div>';
    var date = x.echeance && !c.rep ? '<em class="tb-q tb-q-' + groupe(x) + '">' + esc(quand(x.echeance)) + '</em>' : '';
    return '<li' + (x.ordre ? ' value="' + x.ordre + '"' : '') + (c.rep && !ouvert ? ' class="tbx-q-repondue"' : '') + '><b>' + t + '</b>' + date +
      (v.avis ? '<p class="tbx-q-avis"><small>Avis de Claude</small>' + esc(majuscule(v.avis)) + '</p>' : '') +
      (v.faits ? (v.avis ? '<details class="tbx-q-faits" data-tb-pli="faits-' + x.id + '"' + pli('faits-' + x.id, !TEL.matches) + '><summary>Pourquoi</summary><span>' + esc(v.faits) + '</span></details>' : '<span>' + esc(v.faits) + '</span>') : '') + pied + '</li>';
  }
  function blocQuestions(D) {
    var Q = questions(D); if (!Q.length) return '';
    // Une question répondue n'attend plus Morgan : elle passe dans « Déjà répondu ». Le numéro de chaque question ne change jamais.
    var faite = function (x) { return decouper(x.detail).rep && !Object.prototype.hasOwnProperty.call(vue.rep, x.id); };
    var A = Q.filter(function (x) { return !faite(x); }).sort(function (a, b) { var i = a.echeance || '9999', k = b.echeance || '9999'; return i < k ? -1 : i > k ? 1 : (a.ordre || 0) - (b.ordre || 0); });
    var R = Q.filter(faite), nb = TEL.matches ? 3 : 6, vus = A.length > nb + 1 ? A.slice(0, nb) : A, reste = A.slice(vus.length);
    var liste = function (L) { return '<ol class="tbx-q-liste">' + L.map(carteQuestion).join('') + '</ol>'; };
    return '<section class="tbx-q" id="tb-s-q" aria-labelledby="tb-t-q"><header class="tbx-sec-h"><h2 id="tb-t-q">À trancher' + (A.length ? ' <span>' + A.length + '</span>' : '') + '</h2>' +
      '<p class="tbx-q-aide">' + (A.length ? '« D\'accord » suit l\'avis de Claude. Sinon répondez en un mot, ou à voix haute.' : 'Tout est répondu, Claude applique.') + '</p></header>' +
      (A.length ? liste(vus) : '') +
      (reste.length ? '<details class="tbx-reste" data-tb-pli="q-reste"' + pli('q-reste', false) + '><summary><span class="tbx-r-o">Voir les ' + reste.length + ' autres questions</span><span class="tbx-r-f">Replier</span></summary>' + liste(reste) + '</details>' : '') +
      (R.length ? '<details class="tbx-q-dites" data-tb-pli="q-dites"' + pli('q-dites', false) + '><summary>Déjà répondu <span>' + R.length + '</span></summary>' + liste(R) + '</details>' : '') + '</section>';
  }
  function lignes(D) {
    var L = (D.actions || []).filter(function (x) { return !x.fait_le && !estQuestion(x); }).concat(reperees(D));
    return L.sort(function (a, b) { var x = a.echeance || '9999', y = b.echeance || '9999'; return x < y ? -1 : x > y ? 1 : ((a.auto ? 1 : 0) - (b.auto ? 1 : 0)) || ((a.ordre || 0) - (b.ordre || 0)); });
  }
  var PLUS_TARD_VUS = 8;   // « Plus tard » : les 8 plus proches, le reste derrière « Voir les N autres » (page de 13 000 px sur téléphone)

  function blocActions(D) {
    var faites = (D.actions || []).filter(function (x) { return x.fait_le; }).sort(function (a, b) { return a.fait_le < b.fait_le ? 1 : -1; });
    var L = lignes(D);
    var tel = TEL.matches, ajout = D.actions ? '<form class="tb-ajout" data-tb-form><label class="sr-only" for="tb-n-t">Nouvelle action</label><input id="tb-n-t" name="titre" maxlength="200" placeholder="Ajouter une action…" autocomplete="off" required>' +
        '<label class="sr-only" for="tb-n-d">Échéance</label><input id="tb-n-d" name="echeance" type="date" title="Échéance (facultative)"><button class="ui-btn ui-btn-marine">Ajouter</button></form>' : '';
    var h = '<section class="tbx-actions" id="tb-s-actions" aria-labelledby="tb-t-actions"><header class="tbx-sec-h"><h2 id="tb-t-actions">Actions <span>' + L.length + '</span></h2>' + (tel ? '' : ajout) + '</header>';
    // Rien en retard : la 1re colonne montre aujourd'hui et demain, au lieu de rester vide (20/12)
    var calme = !L.some(function (x) { return groupe(x) === 'retard'; });
    var cols = calme ? [['proche', 'Aujourd\'hui et demain', ['proche']], COLONNES[1], COLONNES[2]] : COLONNES;
    var g2 = function (x) { var g = groupe(x); return calme && g === 'semaine' && joursAvant(x.echeance) <= 1 ? 'proche' : g; };
    h += '<div class="tbx-cols">' + cols.map(function (C) {
      var X = L.filter(function (x) { return C[2].indexOf(g2(x)) >= 0; });
      var vus = C[0] === 'plus' && X.length > PLUS_TARD_VUS + 2 ? X.slice(0, PLUS_TARD_VUS) : X, reste = X.slice(vus.length);
      var plie = tel && C[0] === 'plus' && X.length > 0;
      return (plie ? '<details class="tbx-col tbx-col-plus tbx-col-pli" data-tb-pli="a-plus"' + pli('a-plus', false) + '><summary><h3>' + C[1] + ' <span>' + X.length + '</span></h3></summary>'
        : '<div class="tbx-col tbx-col-' + C[0] + '"><h3>' + C[1] + ' <span>' + X.length + '</span></h3>') +
        (X.length ? '<ul class="tb-liste">' + vus.map(ligne).join('') + '</ul>' : '<p class="tbx-col-vide">' + (C[0] === 'retard' ? 'Rien en retard. Bravo.' : C[0] === 'proche' ? 'Rien en retard, rien pour aujourd\'hui ni demain.' : 'Rien de prévu.') + '</p>') +
        (reste.length ? '<details class="tbx-reste"' + (vue.reste ? ' open' : '') + '><summary><span class="tbx-r-o">Voir les ' + reste.length + ' autres</span><span class="tbx-r-f">Replier</span></summary>' +
          '<ul class="tb-liste">' + reste.map(ligne).join('') + '</ul></details>' : '') + (plie ? '</details>' : '</div>');
    }).join('') + '</div>' + (tel ? ajout : '');
    if (faites.length) h += '<details class="tb-faites"' + (vue.fait ? ' open' : '') + '><summary>Faites récemment <span>' + faites.length + '</span></summary><ul class="tb-liste">' +
      faites.slice(0, 15).map(function (x) { return '<li class="tb-a tb-fait"><button class="tb-case tb-case-ok" data-tb="decocher" data-id="' + x.id + '" aria-label="Remettre à faire : ' + esc(x.titre) + '">' + COCHE + '</button>' +
        '<div class="tb-a-c"><b>' + esc(x.titre) + '</b><span class="tb-a-pied"><span class="tb-src">Fait le ' + esc(new Date(x.fait_le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })) + '</span></span></div></li>'; }).join('') + '</ul></details>';
    return h + '</section>';
  }

  function anneau(pct, couleur) {
    var r = 30, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct || 0));
    return '<svg class="tbx-anneau" viewBox="0 0 76 76" width="76" height="76" aria-hidden="true"><circle cx="38" cy="38" r="' + r + '" fill="none" stroke="#E6EAF0" stroke-width="9"/>' +
      '<circle cx="38" cy="38" r="' + r + '" fill="none" stroke="' + couleur + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + (c * p / 100).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 38 38)"/>' +
      '<text x="38" y="43" text-anchor="middle" font-size="15" font-weight="700" fill="#163657">' + Math.round(p) + '%</text></svg>';
  }
  function carteChiffre(o) {
    var tag = o.lien ? 'a' : 'div';
    return '<' + tag + ' class="tbx-ch"' + (o.lien ? ' href="' + o.lien + '"' : '') + '><span class="tbx-ch-l">' + o.titre + (o.lien ? FLECHE : '') + '</span>' +
      '<div class="tbx-ch-c"><div><b>' + o.val + '</b>' + (o.sous ? '<small>' + o.sous + '</small>' : '') + '</div>' + (o.anneau || '') + '</div>' + (o.barre || '') + '</' + tag + '>';
  }
  var ETAPES = [['prospect', 'Prospects', '#C9D2DC'], ['appele', 'Appelés', '#8FA6BE'], ['devis_envoye', 'Devis', '#5B7A9C'], ['signe', 'Signés', '#2A5C8A'], ['paye', 'Payés', '#163657'], ['fiche_recue', 'Fiches reçues', '#2F8F5B'], ['conforme', 'Conformes', '#1B6332']];
  // Place payée = facture d'emplacement payée (comme l'écran Exposants), jamais l'étape : « fiche reçue » ne veut pas dire payé (20/12)
  function placesPayees(D) {
    var actifs = (D.expo || []).filter(function (x) { return x.etape !== 'refuse' && x.etape !== 'desiste'; });
    var payees = actifs.filter(function (x) { return x.facture_ticket === 'payee'; }).length, offertes = actifs.filter(function (x) { return x.facture_ticket === 'offert'; }).length;
    var debut = D.dates && D.dates.date_paiement_emplacement, avant = debut && auj() < debut;
    return (payees ? fmt(payees) + (payees > 1 ? ' places payées' : ' place payée') : 'Aucune place payée') + (offertes ? ' · ' + fmt(offertes) + (offertes > 1 ? ' offertes' : ' offerte') : '') +
      (avant && !payees ? ' (factures dès le ' + dateCourte(debut).replace(/^1 /, '1er ') + ')' : '');
  }
  function blocChiffres(D) {
    var C = [], R = D.reel || {};
    if (D.expo) {
      var actifs = D.expo.filter(function (x) { return x.etape !== 'refuse' && x.etape !== 'desiste'; }), tot = actifs.length || 1;
      var seg = ETAPES.map(function (e) { return [e, actifs.filter(function (x) { return x.etape === e[0]; }).length]; }).filter(function (x) { return x[1]; });
      C.push(carteChiffre({ titre: 'Exposants', lien: '#/exposants', val: fmt(actifs.length) + '<small> structures</small>', sous: placesPayees(D),
        barre: '<span class="tbx-pile">' + seg.map(function (x) { return '<i style="flex:' + x[1] + ';background:' + x[0][2] + '" title="' + x[0][1] + ' : ' + x[1] + '"></i>'; }).join('') + '</span>' +
          '<span class="tbx-leg">' + seg.map(function (x) { return '<span><i style="background:' + x[0][2] + '"></i>' + x[0][1] + ' <b>' + x[1] + '</b></span>'; }).join('') + '</span>' }));
      tot = 0;
    }
    if (D.part.length) {
      var signes = D.part.filter(function (p) { return p.statut === 'signe'; }), cours = D.part.filter(function (p) { return ['negociation', 'proposition'].indexOf(p.statut) >= 0; });
      var signeHT = signes.reduce(function (s, p) { return s + (Number(p.montant_ht) || 0); }, 0), coursHT = cours.reduce(function (s, p) { return s + (Number(p.montant_ht) || 0); }, 0);
      C.push(carteChiffre({ titre: 'Partenaires', lien: peut('partenaires') ? '#/partenaires/fiches' : '', val: fmt(signeHT) + ' €<small> HT signés</small>', sous: signes.length + ' signé' + (signes.length > 1 ? 's' : '') + ' · ' + cours.length + ' en discussion (' + fmt(coursHT) + ' € HT)',
        barre: (signeHT + coursHT) ? '<span class="tbx-pile"><i style="flex:' + signeHT + ';background:#2F8F5B"></i><i style="flex:' + coursHT + ';background:#E3A008"></i></span><span class="tbx-leg"><span><i style="background:#2F8F5B"></i>Signé</span><span><i style="background:#E3A008"></i>En discussion</span></span>' : '' }));
    }
    var s = R.stands;
    if (s) C.push(carteChiffre({ titre: 'Emplacements', lien: peut('plan') ? '#/plan/emplacements' : '', val: fmt(s.payes) + '<small> / ' + fmt(s.total) + ' payés</small>', sous: fmt(s.montant_paye_ht) + ' € HT encaissés', anneau: anneau(s.total ? 100 * s.payes / s.total : 0, '#163657') }));
    if (D.eq) {
      var besoin = D.eq.postes.reduce(function (t, p) { return t + (p.besoin || 0); }, 0), tenues = D.eq.aff.length;
      C.push(carteChiffre({ titre: 'Équipe', lien: '#/organigramme', val: fmt(D.eq.personnes.length) + '<small> personnes</small>', sous: fmt(tenues) + ' / ' + fmt(besoin) + ' places tenues · ' + fmt(D.eq.postes.length) + ' missions', anneau: anneau(besoin ? 100 * tenues / besoin : 0, '#2F8F5B') }));
    }
    var a = R.artistes;
    if (a) C.push(carteChiffre({ titre: 'Artistes', lien: peut('artistes') ? '#/artistes' : '', val: fmt(a.cout_compte_ht) + ' €<small> HT</small>', sous: fmt(a.confirmes) + ' confirmé' + (a.confirmes > 1 ? 's' : '') + (a.a_chiffrer ? ' · ' + fmt(a.a_chiffrer) + ' à chiffrer' : '') }));
    if (!C.length) return '';
    return '<section class="tbx-chiffres" aria-labelledby="tb-t-ch"><header class="tbx-sec-h"><h2 id="tb-t-ch">Le festival en chiffres</h2>' +
      (peut('compta') ? '<a class="tb-bp" href="#/compta/budget">BP 2027 : billets, trésorerie, budget' + FLECHE + '</a>' : '') + '</header><div class="tbx-ch-grille">' + C.join('') + '</div></section>';
  }

  // ---------------------------------------------------------------- L'argent : synthèse du BP 2027 (calculée par le BP lui-même) et échéances des contrats
  var bp = { v: null, t: 0, enCours: false };
  try { var bs = JSON.parse(sessionStorage.getItem('qg-bp-synthese') || 'null'); if (bs && bs.v) bp = { v: bs.v, t: bs.t, enCours: false }; } catch (e) { /* rien */ }
  // Les chiffres du BP ne se lisent qu'avec le droit Compta, même s'ils sont gardés dans l'onglet
  function budget() { return peut('compta') ? bp.v : null; }
  function chargerBP(force) {
    if (!peut('compta') || !window.QG_BUDGET || bp.enCours) return;
    if (!force && bp.v && Date.now() - bp.t < 5 * 60e3) return;
    if (!force && bp.echec && Date.now() - bp.echec < 5 * 60e3) return;
    bp.enCours = true;
    // Chiffres lus en base et calculés par le BP natif (assets/budget-calcul.js), plus d'outil caché à charger
    QG_BUDGET.synthese().then(function (v) {
      bp.enCours = false;
      if (!v) { bp.echec = Date.now(); if (vue.ouverte && dernier) rendre(dernier); return; }
      bp.v = JSON.parse(JSON.stringify(v)); bp.t = Date.now();
      try { sessionStorage.setItem('qg-bp-synthese', JSON.stringify(bp)); } catch (e) { /* rien */ }
      if (vue.ouverte && dernier) rendre(dernier);
    }, function () { bp.enCours = false; });
  }
  function echeancesPart(D) {
    var L = [];
    D.part.forEach(function (p) {
      if (p.statut !== 'signe') return;
      (Array.isArray(p.echeances) ? p.echeances : []).forEach(function (e) {
        if (!e || !e.date || e.fait === true || e.fait === 'true') return;
        L.push({ d: e.date, sens: e.sens, quoi: String(e.quoi || ''), m: Number(e.montant_ht) || 0, nom: p.nom, slug: p.slug });
      });
    });
    return L.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
  }
  // Rentrées d'argent à venir : versement Weezevent annoncé (BP) et paiements prévus aux contrats
  function rentrees(D) {
    if (!peut('compta')) return [];   // une rentrée d'argent est un montant : réservée à la Compta
    var L = echeancesPart(D).filter(function (e) { return e.sens === 'encaissement' && e.m > 0; })
      .map(function (e) { return { d: e.d, qui: e.nom, m: e.m, ht: true, lien: '#/partenaires/fiches/' + e.slug }; });
    var B = budget(), w = B && B.weez;
    if (w && w.d && joursAvant(w.d) >= 0) L.push({ d: w.d, qui: 'Weezevent', quoi: 'versement de la billetterie', m: Number(w.montant) || 0, lien: '#/compta/budget' });
    return L.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
  }
  function euros(n) { return fmt(n) + ' €'; }
  function blocArgent(D) {
    if (!peut('compta')) return '';
    var B = bp.v;
    if (!B) return bp.echec ? '<section class="tbx-argent"><a class="tbx-k" href="#/compta/budget"><span class="tbx-k-l">Chiffres du BP indisponibles' + FLECHE + '</span><small>Ouvrir le BP 2027</small></a></section>'
      : '<section class="tbx-argent" aria-label="Chiffres clés">' + [0, 1, 2, 3].map(function () { return '<div class="tbx-k tbx-k-attente"><span class="tbx-k-l">Calcul du BP…</span><b>&nbsp;</b></div>'; }).join('') + '</section>';
    var PL = B.paliers || [], suivant = PL.filter(function (x) { return x.n > B.vendus; })[0], idx = PL.indexOf(suivant);
    var depuis = idx > 0 ? PL[idx - 1].n : 0, pct = suivant ? Math.max(3, Math.min(100, 100 * (B.vendus - depuis) / Math.max(1, suivant.n - depuis))) : 100;
    var R = rentrees(D), avenir = R.filter(function (x) { return joursAvant(x.d) >= 0; }), retard = R.filter(function (x) { return joursAvant(x.d) < 0; });
    var attendu = R.filter(function (x) { return x.ht; }).reduce(function (s, x) { return s + x.m; }, 0);
    var pm = B.pointMort || {}, cible = B.cible || {};
    var h = '<section class="tbx-argent" aria-label="Chiffres clés">';
    // 1. Billets
    h += '<a class="tbx-k tbx-k-nuit" href="#/compta/budget"><span class="tbx-k-l">Billets vendus' + FLECHE + '</span><b>' + fmt(B.vendus) + '</b>' +
      '<small>au ' + esc(B.majVentes || '') + ' · ' + euros(B.encaisse) + ' TTC encaissés</small>' +
      (suivant ? '<span class="tbx-k-barre"><i style="width:' + pct.toFixed(1) + '%"></i></span><small class="tbx-k-pal">Prochain palier : <b>' + esc(suivant.titre) + '</b> · encore ' + fmt(suivant.n - B.vendus) + ' billets</small>'
        : '<small class="tbx-k-pal"><b>Tous les paliers sont atteints</b></small>') + '</a>';
    // 2. Ce qui manque
    var paye = !(pm.reste > 0);
    h += '<a class="tbx-k ' + (paye ? 'tbx-k-vert' : 'tbx-k-orange') + '" href="#/compta/budget"><span class="tbx-k-l">' + (paye ? 'Point mort franchi' : 'Reste à vendre · point mort') + FLECHE + '</span>' +
      '<b>' + (paye ? 'Atteint' : euros(pm.reste)) + '</b><small>' + (paye ? 'Le festival est payé' : 'de billets TTC, soit ' + fmt(pm.billets) + ' billets') + '</small>' +
      '<small class="tbx-k-pal">Scénario cible : ' + (cible.reste > 0 ? 'encore <b>' + euros(cible.reste) + '</b> (' + fmt(cible.billets) + ' billets)' : '<b>atteint</b>') + '</small></a>';
    // 3. Banque
    h += '<a class="tbx-k" href="#/compta/budget"><span class="tbx-k-l">En banque' + FLECHE + '</span><b>' + euros(B.banque) + '</b>' +
      '<small>' + (B.banqueLe ? 'au ' + dateCourte(B.banqueLe) + ' · ' : '') + '3 comptes</small>' +
      (attendu ? '<small class="tbx-k-pal">+ <b>' + euros(attendu) + ' HT</b> attendus des partenaires</small>' : '') + '</a>';
    // 4. Prochaine rentrée
    var p1 = avenir[0];
    h += '<div class="tbx-k tbx-k-lime"><span class="tbx-k-l">Prochaine rentrée d\'argent</span>' +
      (p1 ? '<b>' + esc(dateCourte(p1.d)) + '</b><small>' + esc(quand(p1.d).split(' · ')[0]) + ' · ' + esc(p1.qui) + ' : ' + euros(p1.m) + (p1.ht ? ' HT' : '') + '</small>' : '<b>Aucune</b><small>Pas de date connue pour l\'instant</small>') +
      '<ul class="tbx-k-liste">' + retard.map(function (x) { return '<li class="tbx-k-retard"><a href="' + x.lien + '"><span>' + esc(dateCourte(x.d)) + '</span>' + esc(x.qui) + '<b>' + euros(x.m) + '</b></a></li>'; }).join('') +
      avenir.slice(1, 4).map(function (x) { return '<li><a href="' + x.lien + '"><span>' + esc(dateCourte(x.d)) + '</span>' + esc(x.qui) + '<b>' + euros(x.m) + '</b></a></li>'; }).join('') + '</ul></div>';
    return h + '</section>';
  }

  // ---------------------------------------------------------------- Fil d'actualité : ce qui bouge, en continu
  function blocFil(D, T, j) {
    var F = [], B = budget();
    var dm = window.QG_DEMANDES ? window.QG_DEMANDES.aTraiter() : [];
    var NOMS = { exposant: 'exposant', partenaire: 'partenaire', equipe: 'équipe', presse: 'presse', benevole: 'bénévole', club: 'Club Influence' };
    dm.slice(0, 4).forEach(function (x) { F.push({ t: 'Nouveau', c: 'lime', txt: (enEquipe(x) ? 'Candidature dans l\'équipe' : 'Demande d\'accès ' + (NOMS[x.espace] || x.espace)) + ' : ' + (x.structure ? x.structure + ' (' + x.nom + ')' : x.nom), lien: enEquipe(x) ? '#/benevoles' : '#/demandes' }); });
    if (D.messages) F.push({ t: 'Message', c: 'orange', txt: D.messages + (D.messages > 1 ? ' messages d\'exposants attendent une réponse' : ' message d\'exposant attend une réponse'), lien: '#/exposants/messages' });
    if (B) {
      F.push({ t: 'Billets', c: 'bleu', txt: fmt(B.vendus) + ' billets vendus au ' + B.majVentes, lien: '#/compta/budget' });
      var sv = (B.paliers || []).filter(function (x) { return x.n > B.vendus; })[0];
      if (sv) F.push({ t: 'Palier', c: 'bleu', txt: 'Encore ' + fmt(sv.n - B.vendus) + ' billets pour « ' + sv.titre + ' »', lien: '#/compta/budget' });
    }
    rentrees(D).filter(function (x) { var n = joursAvant(x.d); return n <= 45; }).forEach(function (x) {
      var n = joursAvant(x.d);
      F.push({ t: 'Argent', c: n < 0 ? 'rouge' : 'vert', txt: x.qui + (x.quoi ? ' (' + x.quoi + ')' : '') + ' : ' + euros(x.m) + (x.ht ? ' HT' : '') + (n < 0 ? ' attendus depuis le ' : ' attendus le ') + dateCourte(x.d), lien: x.lien });
    });
    echeancesPart(D).filter(function (e) { return e.sens === 'flore' && joursAvant(e.d) <= 14; }).forEach(function (e) {
      F.push({ t: 'À faire', c: joursAvant(e.d) < 0 ? 'rouge' : 'orange', txt: e.nom + ' : ' + e.quoi + ' (' + quand(e.d) + ')', lien: '#/partenaires/fiches/' + e.slug });
    });
    if (D.expo) { var pp = placesPayees(D);
      F.push({ t: 'Exposants', c: 'bleu', txt: D.expo.filter(function (x) { return x.etape !== 'refuse' && x.etape !== 'desiste'; }).length + ' exposants suivis, ' + pp.charAt(0).toLowerCase() + pp.slice(1), lien: '#/exposants' }); }
    D.presse.forEach(function (x) { F.push({ t: 'Presse', c: 'orange', txt: 'Relance due : ' + x.nom + (x.prochaine_action ? ' · ' + x.prochaine_action : ''), lien: '#/presse' }); });
    F.push({ t: 'J-' + j, c: 'lime', txt: 'avant FLORE, samedi 17 avril 2027 à Ainterexpo', lien: '' });
    if (F.length < 2) return '';
    var item = function (x) {
      var tag = x.lien ? 'a' : 'span';
      return '<' + tag + ' class="tbx-fil-i"' + (x.lien ? ' href="' + esc(x.lien) + '"' : '') + '><span class="tbx-fil-t tbx-fil-' + x.c + '">' + esc(x.t) + '</span>' + esc(x.txt) + '</' + tag + '>';
    };
    var duree = Math.max(30, F.length * 7);
    return '<section class="tbx-fil" aria-label="Fil d\'actualité"><span class="tbx-fil-direct"><i></i>En direct</span><div class="tbx-fil-fen"><div class="tbx-fil-rail" style="animation-duration:' + duree + 's">' +
      F.map(item).join('') + '<span class="tbx-fil-copie" aria-hidden="true">' + F.map(item).join('').replace(/<a /g, '<a tabindex="-1" ') + '</span></div></div></section>';
  }

  function rendre(D) {
    var z = $('#tb-vue'); if (!z) return;
    var fo = document.activeElement, garde = fo && fo.matches && fo.matches('.tbx-q-form textarea') ? { id: fo.id, a: fo.selectionStart, b: fo.selectionEnd } : null;
    var j = joursAvant('2027-04-17'); // jours de calendrier, même chiffre que le menu et le village
    var p = (window.QG && QG.profil && QG.profil()) || {}, prenom = String(p.prenom || '').trim();
    var jour = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    var T = tuiles(D), att = T.reduce(function (s, t) { return s + (t.ton !== 'ok' ? t.n : 0); }, 0);
    var ouvertes = lignes(D), enRetard = ouvertes.filter(function (x) { return groupe(x) === 'retard'; }).length, nq = questions(D).filter(function (x) { return !decouper(x.detail).rep; }).length;
    var K = [[nq, 'à trancher', 'tb-s-q'], [att, 'à traiter', 'tb-s-tuiles'], [enRetard, 'en retard', 'tb-s-actions', true]].filter(function (k) { return k[0] > 0; });
    z.innerHTML = '<section class="tbx-hero"><div><p class="tbx-sur">' + esc(jour.charAt(0).toUpperCase() + jour.slice(1)) + '</p><h1>' + (prenom ? 'Bonjour ' + esc(prenom) : 'Aujourd\'hui') + '</h1>' +
      '<p' + (K.length ? ' class="tbx-hero-p"' : '') + '>' + (att ? '<b>' + att + '</b> chose' + (att > 1 ? 's attendent' : ' attend') + ' votre réponse' : 'Tout ce qui attend une réponse est traité') + (nq ? ' · <b>' + nq + '</b> question' + (nq > 1 ? 's' : '') + ' à trancher' : '') + (enRetard ? ' · <b class="tbx-alerte">' + enRetard + ' action' + (enRetard > 1 ? 's' : '') + ' en retard</b>' : '') + '.</p></div>' +
      (K.length ? '<div class="tbx-kpis">' + K.map(function (k) { return '<button type="button" data-tb="aller" data-cible="' + k[2] + '"' + (k[3] ? ' class="tbx-k-rouge"' : '') + '><b>' + k[0] + '</b><span>' + k[1] + '</span></button>'; }).join('') + '</div>' : '') + '</section>' +
      (TEL.matches ? blocQuestions(D) + blocTuiles(T) + blocActions(D) + blocArgent(D) + blocFil(D, T, j) + blocChiffres(D)
        : blocQuestions(D) + blocFil(D, T, j) + blocArgent(D) + blocTuiles(T) + blocChiffres(D) + blocActions(D));
    if (garde) { var ta = document.getElementById(garde.id); if (ta) { ta.focus(); try { ta.setSelectionRange(garde.a, garde.b); } catch (e) { /* champ sans sélection */ } } }
    chargerBP(false);
  }

  // ---------------------------------------------------------------- Écritures (admin complet : la base refuse sinon)
  async function ecrire(id, champs, message, depuis) {
    // depuis : maj_le lu à l'ouverture de la fiche ; si quelqu'un l'a modifiée entre-temps, rien n'est écrasé
    var qy = api.client.from('actions').update(champs).eq('id', id); if (depuis) qy = qy.eq('maj_le', depuis);
    var r = await qy.select('id');
    if (r.error || !(r.data || []).length) { toast(r.error || !depuis ? 'Enregistrement refusé.' : 'Rien n\'est enregistré : quelqu\'un a modifié cette fiche entre-temps (ou vos droits ne le permettent pas). Rechargez pour voir sa version, puis refaites votre modification.', 'erreur'); await actualiser(); return false; }
    if (message) toast(message); await actualiser(); return true;
  }
  function trouver(id) { return ((dernier && dernier.actions) || []).filter(function (x) { return x.id === id; })[0]; }
  function fiche(x) {
    var el = document.createElement('div'); el.className = 'pr-fiche';
    el.innerHTML = '<form class="pr-form tb-fiche">' +
      '<div class="ui-champ pr-large"><label for="tb-f-t">Action</label><input id="tb-f-t" name="titre" maxlength="200" required value="' + esc(x.titre) + '"></div>' +
      '<div class="ui-champ pr-large"><label for="tb-f-d">Détail</label><textarea id="tb-f-d" name="detail" rows="6" maxlength="1500">' + esc(x.detail || '') + '</textarea></div>' +
      '<div class="ui-champ"><label for="tb-f-e">Échéance</label><input id="tb-f-e" name="echeance" type="date" value="' + esc(x.echeance || '') + '"></div>' +
      '<div class="ui-champ"><label for="tb-f-l">Lien</label><input id="tb-f-l" name="lien" maxlength="300" placeholder="#/compta ou https://…" value="' + esc(x.lien || '') + '"></div>' +
      '<div class="pr-actions pr-large"><button class="ui-btn ui-btn-principal">Enregistrer</button><button type="button" class="ui-btn" data-ui-p="fermer">Annuler</button></div></form>';
    UI.panneau.ouvrir({ titre: 'Action', contenu: el });
    el.querySelector('form').addEventListener('submit', async function (ev) {
      ev.preventDefault(); var f = ev.target, b = f.querySelector('button'); b.disabled = true;
      var v = { titre: f.titre.value.trim(), detail: f.detail.value.trim() || null, echeance: f.echeance.value || null, lien: f.lien.value.trim() || null };
      if (v.lien && !/^(#\/[a-z0-9_/-]{0,80}|https:\/\/\S{4,})$/.test(v.lien)) { b.disabled = false; return toast('Le lien doit commencer par #/ ou https://', 'erreur'); }
      if (await ecrire(x.id, v, 'Action enregistrée.', x.maj_le)) UI.panneau.fermer(); else b.disabled = false;
    });
  }

  document.addEventListener('click', async function (ev) {
    if (!vue.ouverte) return;
    var det = ev.target.closest('#tb-vue .tb-a-c p'); if (det && !ev.target.closest('a')) { det.classList.toggle('tb-lu'); return; }
    var b = ev.target.closest('[data-tb]'); if (!b || !b.closest('#tb-vue')) return;
    var a = b.dataset.tb, id = b.dataset.id;
    if (a === 'cocher') { b.classList.add('tb-case-ok'); b.innerHTML = COCHE; b.disabled = true; vue.fait = false; await ecrire(id, { fait_le: new Date().toISOString() }, 'Fait. Elle reste visible dans « Faites récemment ».'); }
    else if (a === 'decocher') { b.disabled = true; vue.fait = true; await ecrire(id, { fait_le: null }, 'Remise à faire.'); }
    else if (a === 'modifier') { var x = trouver(id); if (x) fiche(x); }
    else if (a === 'aller') { var cb = document.getElementById(b.dataset.cible); if (cb) cb.scrollIntoView({ behavior: window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
    else if (a === 'daccord') {
      // Même écriture que « Envoyer » : la réponse reprend l'avis mot pour mot, Claude sait donc à quoi Morgan a dit oui
      var qd = trouver(id); if (!qd) return; var cd = decouper(qd.detail), ad = lireAvis(cd.avis).avis; if (!ad) return;
      b.disabled = true;
      var fait = await ecrire(id, { detail: cd.avis + MARQUE_REP + maintenant() + ' : D\'accord avec l\'avis : ' + ad }, '', qd.maj_le);
      if (!fait) { if (dernier) rendre(dernier); return; }
      UI.toast('C\'est noté, Claude l\'applique.', { type: 'ok', annuler: async function () { var q2 = trouver(id); if (q2) await ecrire(id, { detail: qd.detail }, 'Réponse retirée.', q2.maj_le); } });
    }
    else if (a === 'repondre') {
      var q = trouver(id); if (!q) return; var c = decouper(q.detail);
      vue.rep[id] = c.rep ? c.rep.texte : ''; if (dernier) rendre(dernier);
      var ta = document.getElementById('tb-rep-' + id); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
    }
    else if (a === 'rep-annuler') { delete vue.rep[id]; if (dernier) rendre(dernier); }
    else if (a === 'jeter') {
      var y = trouver(id); if (!y) return;
      if (!(await UI.confirmer(b, { texte: 'Mettre « ' + y.titre + ' » à la corbeille ?', consequence: 'Elle sera effacée définitivement dans 30 jours.', ok: 'Mettre à la corbeille', danger: true }))) return;
      await ecrire(id, { supprime_le: new Date().toISOString() }, 'Action mise à la corbeille.');
    }
  });
  document.addEventListener('toggle', function (ev) {
    if (!vue.ouverte || !ev.target.matches) return;
    if (ev.target.matches('.tb-faites')) vue.fait = ev.target.open;
    else if (ev.target.matches('[data-tb-pli]')) vue.plis[ev.target.getAttribute('data-tb-pli')] = ev.target.open;
    else if (ev.target.matches('.tbx-reste')) vue.reste = ev.target.open;
  }, true);
  if (TEL.addEventListener) TEL.addEventListener('change', function () { if (vue.ouverte && dernier) rendre(dernier); });   // téléphone tourné, fenêtre redimensionnée
  document.addEventListener('input', function (ev) {
    var f = vue.ouverte && ev.target.closest && ev.target.closest('[data-tb-rep]'); if (f) vue.rep[f.dataset.id] = ev.target.value;
  });
  document.addEventListener('submit', async function (ev) {
    if (!vue.ouverte || !ev.target.matches('[data-tb-rep]')) return;
    ev.preventDefault();
    var f = ev.target, id = f.dataset.id, t = f.texte.value.trim(), q = trouver(id);
    if (!t) { toast('Écrivez votre réponse.'); f.texte.focus(); return; }
    if (!q) return;
    var b = f.querySelector('.ui-btn-principal'); b.disabled = true;
    var avant = vue.rep[id]; delete vue.rep[id];
    // Une seule réponse par question : la nouvelle remplace l'ancienne ; maj_le protège d'une modification faite entre-temps
    var ok = await ecrire(id, { detail: decouper(q.detail).avis + MARQUE_REP + maintenant() + ' : ' + t }, 'Réponse envoyée. Claude l\'applique.', q.maj_le);
    if (!ok) { vue.rep[id] = avant; b.disabled = false; if (dernier) rendre(dernier); }
  });
  document.addEventListener('submit', async function (ev) {
    if (!vue.ouverte || !ev.target.matches('[data-tb-form]')) return;
    ev.preventDefault(); var f = ev.target, t = f.titre.value.trim(); if (!t) return;
    var b = f.querySelector('button'); b.disabled = true;
    var r = await api.client.from('actions').insert({ titre: t, echeance: f.echeance.value || null, source: 'morgan' }).select('id');
    b.disabled = false;
    if (r.error || !(r.data || []).length) return toast('Ajout refusé.', 'erreur');
    toast('Action ajoutée.'); await actualiser(); var n = $('#tb-n-t'); if (n) n.focus();
  });

  var dernier = null;   // fluidité : dernier état lu, réaffiché tout de suite au retour sur l'onglet
  async function actualiser() { try { var D = await lire(); dernier = D; if (vue.ouverte) rendre(D); } catch (e) { var z = $('#tb-vue'); if (z) z.innerHTML = '<div class="vide">Lecture impossible pour l\'instant.</div>'; } }

  // La pastille de l'onglet Exposants a changé : on relit (nouveau message ou message traité)
  var dernierMessages = null;
  document.addEventListener('qg:messages-exposants', function (ev) {
    var n = ev.detail && ev.detail.n, change = dernierMessages !== null && n !== dernierMessages;
    dernierMessages = n;
    if (vue.ouverte && change) actualiser();
  });

  async function ouvrirVue(conteneur) {
    vue.ouverte = true;
    conteneur.innerHTML = '<div id="tb-vue"><div class="chargement">Chargement…</div></div>';
    if (dernier) { rendre(dernier); actualiser(); } else await actualiser();
    var c = api.client, m = null;
    var relire = function () { clearTimeout(m); m = setTimeout(actualiser, 600); };
    ['actions', 'demandes_acces', 'emplacements', 'partenaires', 'livrables', 'artistes_couts', 'exposants', 'personnes', 'equipes', 'affectations', 'association_demarches', 'association_docs', 'questions_compta'].forEach(function (t) {
      var ch = c.channel('qg-tb-' + t + '-' + Math.random().toString(36).slice(2)).on('postgres_changes', { event: '*', schema: 'public', table: t }, relire).subscribe();
      vue.desabonner.push(function () { try { c.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    });
  }
  function fermerVue() { vue.ouverte = false; vue.desabonner.forEach(function (d) { d(); }); vue.desabonner = []; }
  window.QG_TABLEAU = { ouvrir: ouvrirVue, quitter: fermerVue, visible: visible, reinitialiser: function () {   // déconnexion ou changement de compte : aucun chiffre du BP ne reste dans l'onglet
    fermerVue(); dernier = null; bp = { v: null, t: 0, enCours: false }; try { sessionStorage.removeItem('qg-bp-synthese'); } catch (e) { /* rien */ }
  } };
})();
