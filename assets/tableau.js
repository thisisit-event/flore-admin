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
  var vue = { ouverte: false, desabonner: [], fait: false };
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
    var r = await Promise.all([
      c.rpc('budget_reel'),
      peut('exposants') ? c.from('exposants').select('etape,facture_ticket,acces_ouvert,type_contact') : vide(),
      peut('partenaires') ? c.from('livrables').select('libelle,statut,mois,partenaire_id').neq('statut', 'fait').neq('statut', 'sans_objet').lte('mois', mois).order('mois') : vide(),
      c.from('partenaires').select('id,nom,slug,couleur,statut,montant_ht'),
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
    var ok = function (x) { return x && !x.error ? x.data : null; };
    var eq = null;
    if (r[4]) { var e = r[4].map(ok); if (e.every(function (x) { return x; })) eq = { personnes: e[0], equipes: e[1], postes: e[2], aff: e[3] }; }
    return { reel: ok(r[0]), expo: ok(r[1]), liv: ok(r[2]) || [], part: ok(r[3]) || [], eq: eq, messages: ok(r[5]) ? r[5].data.length : null,
      demarches: ok(r[6]) || [], docs: ok(r[7]) || [], dates: ok(r[8]), actions: ok(r[9]), compta: ok(r[10]) || [], presse: ok(r[11]) || [] };
  }

  // ---------------------------------------------------------------- Les actions repérées par le QG
  function reperees(D) {
    var L = [], a = auj(), moisCourant = a.slice(0, 7);
    var noms = {}; D.part.forEach(function (q) { noms[q.id] = q; });
    if (D.messages) L.push({ titre: D.messages + (D.messages > 1 ? ' messages d\'exposants à traiter' : ' message d\'exposant à traiter'), echeance: a, lien: '#/exposants/messages' });
    var lus = D.compta.filter(function (x) { return x.repondu_le && (!x.vu_par_morgan_le || x.vu_par_morgan_le < x.repondu_le) && x.statut !== 'close'; }).length;
    if (lus) L.push({ titre: lus + (lus > 1 ? ' réponses de Clara à lire' : ' réponse de Clara à lire'), detail: 'Dans l\'Espace comptable.', echeance: a, lien: '#/comptable' });
    var retard = D.liv.filter(function (l) { return String(l.mois) < moisCourant; }), ce = D.liv.filter(function (l) { return String(l.mois) >= moisCourant; });
    var liste = function (X) { return X.map(function (l) { return (noms[l.partenaire_id] || {}).nom + ' : ' + l.libelle; }).join(' · '); };
    if (retard.length) L.push({ titre: retard.length + (retard.length > 1 ? ' livrables partenaires en retard' : ' livrable partenaire en retard'), detail: liste(retard), echeance: plus(-1), lien: '#/partenaires/livrables' });
    if (ce.length) { var d = new Date(), fin = jourLocal(new Date(d.getFullYear(), d.getMonth() + 1, 0));
      L.push({ titre: ce.length + (ce.length > 1 ? ' livrables partenaires prévus en ' : ' livrable partenaire prévu en ') + MOIS[d.getMonth()], detail: liste(ce), echeance: fin, lien: '#/partenaires/livrables' }); }
    if (D.presse && D.presse.length) L.push({ titre: D.presse.length + (D.presse.length > 1 ? ' relances presse dues' : ' relance presse due'), detail: D.presse.map(function (x) { return x.nom; }).join(' · '), echeance: D.presse.reduce(function (m, x) { return x.prochaine_le < m ? x.prochaine_le : m; }, a), lien: '#/presse' });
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
  var GROUPES = [['retard', 'En retard'], ['semaine', 'Cette semaine'], ['mois', 'Dans le mois'], ['plus', 'Plus tard'], ['sans', 'Sans date']];
  function groupe(x) { if (!x.echeance) return 'sans'; var n = joursAvant(x.echeance); return n < 0 ? 'retard' : n <= 7 ? 'semaine' : n <= 31 ? 'mois' : 'plus'; }
  var FLECHE = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6 3.5l4.5 4.5L6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var COCHE = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function ligne(x) {
    var g = groupe(x), date = x.echeance ? '<span class="tb-q tb-q-' + g + '">' + esc(quand(x.echeance)) + '</span>' : '';
    var ouvrir = x.lien ? '<a class="tb-ouvrir" href="' + esc(x.lien) + '"' + (/^https:/.test(x.lien) ? ' target="_blank" rel="noopener"' : '') + '>Ouvrir' + FLECHE + '</a>' : '';
    if (x.auto) return '<li class="tb-a tb-auto"><span class="tb-rond" aria-hidden="true"></span><div class="tb-a-c"><b>' + esc(x.titre) + '</b>' +
      (x.detail ? '<p>' + esc(x.detail) + '</p>' : '') + '<span class="tb-a-pied">' + date + '<span class="tb-src">Repéré par le QG</span></span></div><span class="tb-a-fin">' + ouvrir + '</span></li>';
    return '<li class="tb-a"><button class="tb-case" data-tb="cocher" data-id="' + x.id + '" aria-label="Marquer comme fait : ' + esc(x.titre) + '"></button>' +
      '<div class="tb-a-c"><button class="tb-a-t" data-tb="modifier" data-id="' + x.id + '">' + esc(x.titre) + '</button>' +
      (x.detail ? '<p>' + esc(x.detail) + '</p>' : '') + (date ? '<span class="tb-a-pied">' + date + '</span>' : '') + '</div>' +
      '<span class="tb-a-fin">' + ouvrir + '<button class="tb-jeter" data-tb="jeter" data-id="' + x.id + '" aria-label="Mettre à la corbeille : ' + esc(x.titre) + '" title="Mettre à la corbeille">×</button></span></li>';
  }

  function blocActions(D) {
    var miennes = (D.actions || []).filter(function (x) { return !x.fait_le; }), faites = (D.actions || []).filter(function (x) { return x.fait_le; })
      .sort(function (a, b) { return a.fait_le < b.fait_le ? 1 : -1; });
    var L = miennes.concat(reperees(D));
    L.sort(function (a, b) { var x = a.echeance || '9999', y = b.echeance || '9999'; return x < y ? -1 : x > y ? 1 : ((a.auto ? 1 : 0) - (b.auto ? 1 : 0)) || ((a.ordre || 0) - (b.ordre || 0)); });
    var h = '<section class="tb-actions" aria-labelledby="tb-t-actions"><header><h2 id="tb-t-actions">Prochaines actions <span>' + L.length + '</span></h2>' +
      '<p>Une seule liste : vos actions, et ce que le QG repère tout seul dans les onglets.</p></header>';
    if (!L.length) h += '<p class="tb-rien">Rien à faire pour l\'instant.</p>';
    GROUPES.forEach(function (G) {
      var X = L.filter(function (x) { return groupe(x) === G[0]; }); if (!X.length) return;
      h += '<h3 class="tb-g tb-g-' + G[0] + '">' + G[1] + ' <span>' + X.length + '</span></h3><ul class="tb-liste">' + X.map(ligne).join('') + '</ul>';
    });
    if (D.actions) {
      h += '<form class="tb-ajout" data-tb-form><label class="sr-only" for="tb-n-t">Nouvelle action</label><input id="tb-n-t" name="titre" maxlength="200" placeholder="Ajouter une action" autocomplete="off" required>' +
        '<label class="sr-only" for="tb-n-d">Échéance</label><input id="tb-n-d" name="echeance" type="date" title="Échéance (facultative)"><button class="ui-btn ui-btn-marine">Ajouter</button></form>';
      if (faites.length) h += '<details class="tb-faites"' + (vue.fait ? ' open' : '') + '><summary>Faites récemment <span>' + faites.length + '</span></summary><ul class="tb-liste">' +
        faites.slice(0, 15).map(function (x) { return '<li class="tb-a tb-fait"><button class="tb-case tb-case-ok" data-tb="decocher" data-id="' + x.id + '" aria-label="Remettre à faire : ' + esc(x.titre) + '">' + COCHE + '</button>' +
          '<div class="tb-a-c"><b>' + esc(x.titre) + '</b><span class="tb-a-pied"><span class="tb-src">Fait le ' + esc(new Date(x.fait_le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })) + '</span></span></div></li>'; }).join('') + '</ul></details>';
    }
    return h + '</section>';
  }

  function chiffre(lib, val, sous, lien, barre) {
    var tag = lien ? 'a' : 'div';
    return '<' + tag + ' class="tb-ch"' + (lien ? ' href="' + lien + '"' : '') + '><span class="tb-ch-l">' + lib + (lien ? FLECHE : '') + '</span><b>' + val + '</b>' +
      (barre != null ? '<span class="tb-ch-b" aria-hidden="true"><i style="width:' + Math.max(0, Math.min(100, barre)).toFixed(1) + '%"></i></span>' : '') +
      (sous ? '<small>' + sous + '</small>' : '') + '</' + tag + '>';
  }
  function blocChiffres(D) {
    var C = [], R = D.reel || {};
    var signes = D.part.filter(function (p) { return p.statut === 'signe'; }), cours = D.part.filter(function (p) { return ['negociation', 'proposition'].indexOf(p.statut) >= 0; });
    var signeHT = signes.reduce(function (s, p) { return s + (Number(p.montant_ht) || 0); }, 0);
    if (D.part.length) C.push(chiffre('Partenaires signés', fmt(signeHT) + ' €<small> HT</small>', signes.length + ' signés · ' + cours.length + ' en discussion', peut('partenaires') ? '#/partenaires/fiches' : ''));
    var s = R.stands;
    if (s) C.push(chiffre('Emplacements payés', fmt(s.payes) + '<small> / ' + fmt(s.total) + '</small>', fmt(s.montant_paye_ht) + ' € HT encaissés, comptés au BP une fois payés', peut('plan') ? '#/plan/emplacements' : '', s.total ? 100 * s.payes / s.total : 0));
    if (D.expo) {
      var e = D.expo, n = function (f) { return e.filter(f).length; };
      var fiches = n(function (x) { return x.etape === 'fiche_recue'; }), contact = n(function (x) { return ['appele', 'devis_envoye'].indexOf(x.etape) >= 0; }), ouverts = n(function (x) { return x.acces_ouvert; });
      C.push(chiffre('Exposants', fmt(fiches) + '<small> fiches reçues</small>', fmt(contact) + ' en contact · ' + fmt(ouverts) + ' espace' + (ouverts > 1 ? 's' : '') + ' ouvert' + (ouverts > 1 ? 's' : '') + ' · ' + fmt(n(function (x) { return x.etape === 'prospect'; })) + ' prospects', '#/exposants'));
    }
    if (D.eq) {
      var besoin = D.eq.postes.reduce(function (t, p) { return t + (p.besoin || 0); }, 0), tenues = D.eq.aff.length;
      C.push(chiffre('Équipe', fmt(D.eq.personnes.length) + '<small> personnes</small>', fmt(tenues) + ' / ' + fmt(besoin) + ' places tenues sur ' + fmt(D.eq.postes.length) + ' missions', '#/organigramme', besoin ? 100 * tenues / besoin : 0));
    }
    var a = R.artistes;
    if (a) C.push(chiffre('Artistes', fmt(a.cout_compte_ht) + ' €<small> HT</small>', fmt(a.confirmes) + ' confirmé' + (a.confirmes > 1 ? 's' : '') + (a.a_chiffrer ? ' · ' + fmt(a.a_chiffrer) + ' ligne' + (a.a_chiffrer > 1 ? 's' : '') + ' à chiffrer' : ''), peut('artistes') ? '#/artistes' : ''));
    if (!C.length) return '';
    return '<aside class="tb-chiffres" aria-labelledby="tb-t-ch"><h2 id="tb-t-ch">Les chiffres</h2>' + C.join('') +
      (peut('compta') ? '<a class="tb-bp" href="#/compta/bp2027">Billets, trésorerie et budget : le BP 2027' + FLECHE + '</a>' : '') + '</aside>';
  }

  function rendre(D) {
    var z = $('#tb-vue'); if (!z) return;
    var j = Math.ceil((JOUR_J - new Date()) / 86400000);
    var p = (window.QG && QG.profil && QG.profil()) || {}, prenom = String(p.prenom || '').trim();
    var jour = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    z.innerHTML = '<div class="titre-vue tb-titre"><h1>' + (prenom ? 'Bonjour ' + esc(prenom) : 'Aujourd\'hui') + '</h1><p>' + esc(jour.charAt(0).toUpperCase() + jour.slice(1)) + ' · J-' + j + ' avant FLORE</p></div>' +
      '<div class="tb-2">' + blocActions(D) + blocChiffres(D) + '</div>';
  }

  // ---------------------------------------------------------------- Écritures (admin complet : la base refuse sinon)
  async function ecrire(id, champs, message) {
    var r = await api.client.from('actions').update(champs).eq('id', id).select('id');
    if (r.error || !(r.data || []).length) { toast('Enregistrement refusé.', 'erreur'); await actualiser(); return false; }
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
      '<div class="pr-actions pr-large"><button class="ui-btn ui-btn-principal">Enregistrer</button></div></form>';
    UI.panneau.ouvrir({ titre: 'Action', contenu: el });
    el.querySelector('form').addEventListener('submit', async function (ev) {
      ev.preventDefault(); var f = ev.target, b = f.querySelector('button'); b.disabled = true;
      var v = { titre: f.titre.value.trim(), detail: f.detail.value.trim() || null, echeance: f.echeance.value || null, lien: f.lien.value.trim() || null };
      if (v.lien && !/^(#\/[a-z0-9_/-]{0,80}|https:\/\/\S{4,})$/.test(v.lien)) { b.disabled = false; return toast('Le lien doit commencer par #/ ou https://', 'erreur'); }
      if (await ecrire(x.id, v, 'Action enregistrée.')) UI.panneau.fermer(); else b.disabled = false;
    });
  }

  document.addEventListener('click', async function (ev) {
    if (!vue.ouverte) return;
    var b = ev.target.closest('[data-tb]'); if (!b || !b.closest('#tb-vue')) return;
    var a = b.dataset.tb, id = b.dataset.id;
    if (a === 'cocher') { b.classList.add('tb-case-ok'); b.innerHTML = COCHE; b.disabled = true; vue.fait = false; await ecrire(id, { fait_le: new Date().toISOString() }, 'Fait. Elle reste visible dans « Faites récemment ».'); }
    else if (a === 'decocher') { b.disabled = true; vue.fait = true; await ecrire(id, { fait_le: null }, 'Remise à faire.'); }
    else if (a === 'modifier') { var x = trouver(id); if (x) fiche(x); }
    else if (a === 'jeter') {
      var y = trouver(id); if (!y) return;
      if (!(await UI.confirmer(b, { texte: 'Mettre « ' + y.titre + ' » à la corbeille ?', consequence: 'Elle sera effacée définitivement dans 30 jours.', ok: 'Mettre à la corbeille', danger: true }))) return;
      await ecrire(id, { supprime_le: new Date().toISOString() }, 'Action mise à la corbeille.');
    }
  });
  document.addEventListener('toggle', function (ev) { if (vue.ouverte && ev.target.matches && ev.target.matches('.tb-faites')) vue.fait = ev.target.open; }, true);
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
    ['actions', 'emplacements', 'partenaires', 'livrables', 'artistes_couts', 'exposants', 'personnes', 'equipes', 'affectations', 'association_demarches', 'association_docs', 'questions_compta'].forEach(function (t) {
      var ch = c.channel('qg-tb-' + t + '-' + Math.random().toString(36).slice(2)).on('postgres_changes', { event: '*', schema: 'public', table: t }, relire).subscribe();
      vue.desabonner.push(function () { try { c.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    });
  }
  function fermerVue() { vue.ouverte = false; vue.desabonner.forEach(function (d) { d(); }); vue.desabonner = []; }
  window.QG_TABLEAU = { ouvrir: ouvrirVue, quitter: fermerVue, visible: visible, reinitialiser: function () { fermerVue(); dernier = null; } };
})();
