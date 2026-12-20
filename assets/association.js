// FLORE 2027 · QG · Association (vue native) : identité, démarches administratives, documents officiels en aperçu.
// Tout vient de la base (tables association_infos, association_demarches, association_docs, bucket privé « association »).
// La base décide (RLS, rubrique association) : l'écran cache les boutons d'écriture en lecture seule, il ne protège rien.
// Aucune donnée ici (dépôt public).
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD, DOCS = window.FLORE_DOCS;
  var esc = MD.echapper;
  var $ = function (s) { return document.querySelector(s); };

  var ST_DEM = { a_faire: 'À faire', en_cours: 'En cours', fait: 'Fait', sans_objet: 'Sans objet' };
  var TAG_DEM = { a_faire: 'manque', en_cours: 'type', fait: 'vert', sans_objet: '' };
  var TAG_DOC = { valide: 'vert', depose: 'type', en_instruction: 'type', a_faire: 'manque', expire: 'rouge', archive: '' };
  var ORDRE_CAT = ['statuts', 'licence', 'marque', 'assurance', 'contrat', 'fiscal', 'logo', 'autre'];
  var SEUIL = 30;   // jours : échéance proche

  var vue = { ouverte: false, ecriture: false, desabonner: [], edition: null, doc: null, ajoutDoc: false, toutes: false, confirmer: null, enAttente: false };
  var D = { infos: null, docs: [], dem: [], partenaires: [], rib: [], urls: {} };

  // ================================================================== Outils
  function toast(t) { if (window.QG && window.QG.toast) window.QG.toast(t); }
  function messageErreur(e) { return (DOCS.erreur(e) || {}).message || 'Opération impossible pour l\'instant.'; }
  function aujourdhui() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function enDate(s) { if (!s) return null; var p = String(s).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function jours(s) { var d = enDate(s); return d ? Math.round((d - aujourdhui()) / 864e5) : null; }
  function dateLongue(s) { var d = enDate(s); return d ? d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; }
  function dateCourte(s) { var d = enDate(s); return d ? d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
  function relatif(n) { return n === 0 ? 'aujourd\'hui' : n === 1 ? 'demain' : n > 0 ? 'dans ' + n + ' j' : 'en retard de ' + (-n) + ' j'; }
  function echeance(s, close) {
    var n = jours(s);
    if (n === null) return '<span class="as-pale">Aucune</span>';
    var t = close ? '' : (n < 0 ? 'rouge' : n <= SEUIL ? 'manque' : '');
    return '<span class="as-ech"><span class="chiffre">' + esc(dateCourte(s)) + '</span>' + (close ? '' : '<span class="tag ' + t + '">' + esc(relatif(n)) + '</span>') + '</span>';
  }
  function siretLisible(s) { return s ? String(s).replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, '$1 $2 $3 $4') : ''; }
  function nomPartenaire(id) { var p = D.partenaires.find(function (x) { return x.id === id; }); return p ? p.nom : ''; }
  function ouverte(d) { return d.statut === 'a_faire' || d.statut === 'en_cours'; }
  function docSuivi(d) { return d.statut !== 'archive' && !!d.echeance; }
  function options(liste, actuel, vide) {
    return (vide ? '<option value="">' + esc(vide) + '</option>' : '') + Object.keys(liste).map(function (k) {
      return '<option value="' + k + '"' + (k === actuel ? ' selected' : '') + '>' + esc(liste[k]) + '</option>';
    }).join('');
  }

  // ================================================================== Lecture
  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('association_infos').select('*').limit(1),
      c.from('association_demarches').select('*').order('echeance', { ascending: true, nullsFirst: false }).order('ordre'),
      DOCS.lister(),
      c.from('partenaires').select('id,nom,slug').order('nom'),
      c.from('association_rib').select('*').eq('actif', true).order('ordre')
    ]);
    if (r[0].error) throw r[0].error;
    if (r[1].error) throw r[1].error;
    D.infos = (r[0].data || [])[0] || {};
    D.dem = r[1].data || [];
    D.docs = r[2];
    D.partenaires = r[3].error ? [] : (r[3].data || []);
    D.rib = r[4].error ? [] : (r[4].data || []);   // RLS : vide sauf pour un admin complet
    if (vue.doc && !D.docs.some(function (d) { return d.id === vue.doc; })) vue.doc = null;
    var images = D.docs.filter(function (d) { return d.chemin && DOCS.estImage(d); }).map(function (d) { return d.chemin; });
    try { D.urls = images.length ? await DOCS.urlsApercu(images) : {}; } catch (e) { D.urls = {}; }
  }
  function ecouter() {
    var c = api.client, m = null;
    var relire = function () {
      clearTimeout(m);
      m = setTimeout(function () {
        if (vue.edition || vue.ajoutDoc || vue.confirmer) { vue.enAttente = true; return; }
        lire().then(rendre).catch(function () {});
      }, 500);
    };
    ['association_infos', 'association_demarches', 'association_docs'].forEach(function (t) {
      var ch = c.channel('qg-asso-' + t + '-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: t }, relire).subscribe();
      vue.desabonner.push(function () { try { c.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    });
  }
  async function relireEtRendre() { try { await lire(); } catch (e) { /* on garde l'affichage */ } rendre(); }

  // ================================================================== Rendu
  function rendre() {
    var z = $('#as-vue'); if (!z || !vue.ouverte) return;
    vue.enAttente = false;
    var I = D.infos || {};
    z.innerHTML =
      '<div class="titre-vue"><h1>Association</h1><p>Identité, démarches et documents officiels' + (vue.ecriture ? '' : ' · <span class="tag">Lecture seule</span>') + '</p></div>' +
      bandeau() + identite(I) + demarches() + documents();
    afficherApercu();
  }

  function prochaines() {
    var l = D.dem.filter(function (d) { return ouverte(d) && d.echeance; }).map(function (d) { return { type: 'Démarche', titre: d.titre, echeance: d.echeance, id: d.id }; })
      .concat(D.docs.filter(docSuivi).map(function (d) { return { type: 'Document', titre: d.titre, echeance: d.echeance, id: d.id }; }));
    return l.sort(function (a, b) { return a.echeance < b.echeance ? -1 : a.echeance > b.echeance ? 1 : 0; });
  }
  function bandeau() {
    var p = prochaines(), suiv = p[0];
    var proches = p.filter(function (x) { return jours(x.echeance) <= SEUIL; }).length;
    var retard = p.filter(function (x) { return jours(x.echeance) < 0; }).length;
    var nOuv = D.dem.filter(ouverte).length;
    var nDocs = D.docs.filter(function (d) { return d.statut !== 'archive'; }).length;
    var n = suiv ? jours(suiv.echeance) : null;
    return '<section class="as-bandeau">' +
      '<div class="as-prochaine' + (suiv && n <= SEUIL ? ' alerte' : '') + '">' +
        '<span class="as-lib">Prochaine échéance</span>' +
        (suiv ? '<b class="as-val chiffre">' + esc(dateLongue(suiv.echeance)) + '</b><span class="as-sous">' + esc(suiv.type) + ' · ' + esc(suiv.titre) + ' · ' + esc(relatif(n)) + '</span>'
              : '<b class="as-val">Aucune</b><span class="as-sous">Rien à surveiller pour l\'instant</span>') +
      '</div>' +
      '<div class="as-cpt"><span class="as-lib">Démarches ouvertes</span><b class="as-val chiffre">' + nOuv + '</b><span class="as-sous">sur ' + D.dem.length + ' au registre</span></div>' +
      '<div class="as-cpt' + (proches ? ' alerte' : '') + '"><span class="as-lib">À moins de ' + SEUIL + ' jours</span><b class="as-val chiffre">' + proches + '</b><span class="as-sous">' + (retard ? retard + ' en retard' : 'aucune en retard') + '</span></div>' +
      '<div class="as-cpt"><span class="as-lib">Documents</span><b class="as-val chiffre">' + nDocs + '</b><span class="as-sous">hors archives</span></div>' +
      '</section>';
  }

  // ---------------------------------------------------------------- Identité
  function logoDoc() {
    var l = D.docs.filter(function (d) { return d.categorie === 'logo' && d.chemin && DOCS.estImage(d) && d.statut !== 'archive'; });
    return l[0] || null;
  }
  function champ(lib, val, classe) {
    return '<div class="as-champ' + (classe ? ' ' + classe : '') + '"><dt>' + esc(lib) + '</dt><dd>' + (val ? val : '<span class="as-pale">À renseigner</span>') + '</dd></div>';
  }
  // RIB à copier (admins complets seulement : la base ne renvoie rien aux autres)
  function ibanLisible(i) { return String(i || '').replace(/(.{4})/g, '$1 ').trim(); }
  function ribTexte(r) {
    var adr = (D.infos && D.infos.siege) ? '\nAdresse : ' + D.infos.siege : '';
    return 'Titulaire : ' + r.titulaire + adr + '\nBanque : ' + r.banque + '\nIBAN : ' + ibanLisible(r.iban) + (r.bic ? '\nBIC : ' + r.bic : '');
  }
  function ribs() {
    if (!D.rib.length) return '';
    return '<div class="as-rib-liste">' + D.rib.map(function (r, i) {
      return '<div class="as-rib">' +
        '<div class="as-rib-tete"><b>' + esc(r.libelle) + '</b><span>' + esc(r.banque) + ' · ' + esc(r.titulaire) + '</span></div>' +
        '<div class="as-rib-ligne"><span class="as-rib-lib">IBAN</span><span class="chiffre as-rib-val">' + esc(ibanLisible(r.iban)) + '</span>' +
          '<button type="button" class="btn sec petit" data-as="rib-copier" data-i="' + i + '" data-quoi="iban">Copier</button></div>' +
        (r.bic ? '<div class="as-rib-ligne"><span class="as-rib-lib">BIC</span><span class="chiffre as-rib-val">' + esc(r.bic) + '</span>' +
          '<button type="button" class="btn sec petit" data-as="rib-copier" data-i="' + i + '" data-quoi="bic">Copier</button></div>' : '') +
        '<button type="button" class="btn ' + (r.principal ? 'lime' : 'sec') + ' petit as-rib-tout" data-as="rib-copier" data-i="' + i + '" data-quoi="tout">Copier le RIB complet</button>' +
      '</div>';
    }).join('') + '</div>';
  }
  function identite(I) {
    if (vue.edition === 'identite') return identiteForm(I);
    var lg = logoDoc(), url = lg && D.urls[lg.chemin];
    var comptes = Array.isArray(I.comptes) ? I.comptes : [];
    return '<section class="as-carte as-identite" aria-labelledby="as-id-titre">' +
      '<div class="as-id-tete">' +
        '<div class="as-logo">' + (url ? '<img src="' + esc(url) + '" alt="Logo de l\'association">' : '<span>Logo</span>') + '</div>' +
        '<div class="as-id-nom"><span class="as-lib">Identité</span><h2 id="as-id-titre">' + (I.denomination ? esc(I.denomination) : '<span class="as-pale">Dénomination à renseigner</span>') + '</h2>' +
          (I.forme ? '<p>' + esc(I.forme) + '</p>' : '') + '</div>' +
        (vue.ecriture ? '<button type="button" class="btn sec petit" data-as="modifier-identite">Modifier</button>' : '') +
      '</div>' +
      '<dl class="as-champs">' +
        champ('SIRET', I.siret ? '<span class="chiffre">' + esc(siretLisible(I.siret)) + '</span>' : '') +
        champ('RNA', I.rna ? '<span class="chiffre">' + esc(I.rna) + '</span>' : '') +
        champ('Code NAF', I.code_naf ? '<span class="chiffre">' + esc(I.code_naf) + '</span>' : '') +
        champ('Création', I.date_creation ? esc(dateLongue(I.date_creation)) : '') +
        champ('Siège', I.siege ? esc(I.siege) : '', 'large') +
        champ('Président', I.president ? esc(I.president) : '') +
        champ('Dernière AG', I.derniere_ag_date || I.derniere_ag_intitule ? esc(dateLongue(I.derniere_ag_date)) + (I.derniere_ag_intitule ? '<small>' + esc(I.derniere_ag_intitule) + '</small>' : '') : '') +
        champ('Comptes bancaires', comptes.length ? '<ul class="as-comptes">' + comptes.map(function (c) {
          return '<li><b>' + esc(c.libelle || 'Compte') + '</b>' + (c.banque ? ' · ' + esc(c.banque) : '') + (c.fin ? ' <span class="chiffre as-pale">•••• ' + esc(c.fin) + '</span>' : '') + '</li>';
        }).join('') + '</ul>' : '', 'large') +
        (D.rib.length ? champ('RIB', ribs(), 'large') : '') +
      '</dl>' +
      (I.objet_social ? '<details class="as-objet"><summary>Objet social</summary><p>' + esc(I.objet_social) + '</p></details>' : '') +
      '</section>';
  }
  function input(nom, lib, val, attrs, classe) {
    return '<div class="champ' + (classe ? ' ' + classe : '') + '"><label for="as-f-' + nom + '">' + esc(lib) + '</label><input id="as-f-' + nom + '" name="' + nom + '" value="' + esc(val == null ? '' : val) + '"' + (attrs || '') + '></div>';
  }
  function identiteForm(I) {
    var comptes = Array.isArray(I.comptes) && I.comptes.length ? I.comptes : [{}];
    return '<section class="as-carte as-identite as-edition"><form id="as-form-identite" novalidate>' +
      '<div class="as-form-tete"><h2>Modifier l\'identité</h2><span class="as-pale">Jamais d\'IBAN complet : 4 derniers caractères au plus.</span></div>' +
      '<div class="form">' +
        input('denomination', 'Dénomination', I.denomination, ' maxlength="200"', 'large') +
        input('forme', 'Forme', I.forme, ' maxlength="120" placeholder="Association loi 1901"') +
        input('president', 'Président', I.president, ' maxlength="160"') +
        input('siret', 'SIRET (14 chiffres)', siretLisible(I.siret), ' inputmode="numeric" maxlength="20"') +
        input('rna', 'RNA (W et 9 caractères)', I.rna, ' maxlength="12"') +
        input('code_naf', 'Code NAF', I.code_naf, ' maxlength="7" placeholder="00.00A"') +
        input('date_creation', 'Date de création', I.date_creation, ' type="date"') +
        input('siege', 'Siège', I.siege, ' maxlength="400"', 'large') +
        input('derniere_ag_date', 'Dernière AG : date', I.derniere_ag_date, ' type="date"') +
        input('derniere_ag_intitule', 'Dernière AG : intitulé', I.derniere_ag_intitule, ' maxlength="300"') +
        '<div class="champ large"><label for="as-f-objet_social">Objet social</label><textarea id="as-f-objet_social" name="objet_social" maxlength="8000" rows="4">' + esc(I.objet_social || '') + '</textarea></div>' +
        '<fieldset class="large as-comptes-edit"><legend>Comptes bancaires</legend>' +
          comptes.map(function (c, i) { return ligneCompte(c, i); }).join('') +
          '<button type="button" class="lien" data-as="compte-plus">Ajouter un compte</button></fieldset>' +
      '</div>' +
      '<div class="actions as-form-actions"><button type="submit" class="btn lime">Enregistrer</button><button type="button" class="btn sec" data-as="annuler">Annuler</button><span class="as-msg" role="status"></span></div>' +
      '</form></section>';
  }
  function ligneCompte(c, i) {
    return '<div class="as-compte" data-compte>' +
      '<input aria-label="Libellé du compte" data-c="libelle" maxlength="120" placeholder="Libellé" value="' + esc(c.libelle || '') + '">' +
      '<input aria-label="Banque" data-c="banque" maxlength="120" placeholder="Banque" value="' + esc(c.banque || '') + '">' +
      '<input aria-label="4 derniers caractères" data-c="fin" maxlength="4" placeholder="4 derniers" class="chiffre" value="' + esc(c.fin || '') + '">' +
      '<button type="button" class="btn sec petit" data-as="compte-moins" aria-label="Retirer ce compte">Retirer</button></div>';
  }

  // ---------------------------------------------------------------- Démarches
  function demarches() {
    var ouv = D.dem.filter(ouverte), fermees = D.dem.filter(function (d) { return !ouverte(d); });
    var tri = function (a, b) { return (a.echeance || '9999') < (b.echeance || '9999') ? -1 : (a.echeance || '9999') > (b.echeance || '9999') ? 1 : (a.ordre - b.ordre); };
    ouv.sort(tri); fermees.sort(tri);
    var prochaine = ouv.find(function (d) { return d.echeance; });
    var form = vue.edition && vue.edition.indexOf('dem:') === 0 ? demForm(vue.edition.slice(4)) : '';
    var lignes = ouv.map(function (d) { return ligneDem(d, prochaine && d.id === prochaine.id); }).join('') +
      (fermees.length ? '<tr class="as-sep"><td colspan="5"><button type="button" class="lien" data-as="toutes" aria-expanded="' + (vue.toutes ? 'true' : 'false') + '">' +
        (vue.toutes ? 'Masquer' : 'Afficher') + ' les démarches faites ou sans objet (' + fermees.length + ')</button></td></tr>' : '') +
      (vue.toutes ? fermees.map(function (d) { return ligneDem(d, false); }).join('') : '');
    return '<section class="as-carte" aria-labelledby="as-dem-titre">' +
      '<header class="as-carte-tete"><div><h2 id="as-dem-titre">Démarches administratives</h2><p>Triées par échéance · ' + ouv.length + ' ouverte' + (ouv.length > 1 ? 's' : '') + '</p></div>' +
        (vue.ecriture && vue.edition !== 'dem:nouvelle' ? '<button type="button" class="btn lime petit" data-as="dem-ajouter">Ajouter une démarche</button>' : '') + '</header>' +
      form +
      (D.dem.length ? '<div class="as-tb"><table class="as-dem"><thead><tr><th>Statut</th><th>Démarche</th><th class="as-x">Référence</th><th>Échéance</th><th class="as-x"></th></tr></thead><tbody>' + lignes + '</tbody></table></div>'
                    : '<div class="as-vide">Aucune démarche au registre.' + (vue.ecriture ? ' Ajoutez la première.' : '') + '</div>') +
      '</section>';
  }
  function pastille(d) {
    if (!vue.ecriture) return '<span class="tag ' + (TAG_DEM[d.statut] || '') + '">' + esc(ST_DEM[d.statut]) + '</span>';
    return '<select class="as-pastille t-' + d.statut + '" data-as-statut="' + d.id + '" aria-label="Statut de « ' + esc(d.titre) + ' »">' + options(ST_DEM, d.statut) + '</select>';
  }
  function ligneDem(d, prochaine) {
    var close = !ouverte(d);
    return '<tr class="' + (prochaine ? 'as-prochaine-ligne' : '') + (close ? ' as-close' : '') + '">' +
      '<td class="as-st">' + pastille(d) + '</td>' +
      '<td class="as-titre"><b>' + esc(d.titre) + '</b>' + (prochaine ? ' <span class="tag lime">Prochaine</span>' : '') +
        (d.organisme ? '<small>' + esc(d.organisme) + '</small>' : '') + (d.note ? '<small class="as-note">' + esc(d.note) + '</small>' : '') +
        (d.reference ? '<small class="as-ref-tel chiffre">' + esc(d.reference) + '</small>' : '') + '</td>' +
      '<td class="as-x chiffre as-ref">' + esc(d.reference || '') + '</td>' +
      '<td class="as-e">' + echeance(d.echeance, close) + '</td>' +
      '<td class="as-x as-act">' + (vue.ecriture ? '<button type="button" class="btn sec petit" data-as-dem="' + d.id + '">Modifier</button>' : '') + '</td></tr>';
  }
  function demForm(id) {
    var d = id === 'nouvelle' ? { statut: 'a_faire' } : (D.dem.find(function (x) { return x.id === id; }) || {});
    var conf = vue.confirmer === 'dem:' + d.id;
    return '<form class="as-panneau" id="as-form-dem" data-id="' + esc(id) + '" novalidate>' +
      '<div class="form">' +
        input('titre', 'Démarche', d.titre, ' maxlength="300" required', 'large') +
        input('organisme', 'Organisme', d.organisme, ' maxlength="200" placeholder="Préfecture, INPI, URSSAF…"') +
        '<div class="champ"><label for="as-f-statut">Statut</label><select id="as-f-statut" name="statut">' + options(ST_DEM, d.statut) + '</select></div>' +
        input('echeance', 'Échéance', d.echeance, ' type="date"') +
        input('reference', 'Référence', d.reference, ' maxlength="200" placeholder="Numéro de dossier, de récépissé…"') +
        '<div class="champ large"><label for="as-f-note">Note</label><textarea id="as-f-note" name="note" maxlength="4000" rows="2">' + esc(d.note || '') + '</textarea></div>' +
      '</div>' +
      '<div class="actions as-form-actions"><button type="submit" class="btn lime">' + (id === 'nouvelle' ? 'Ajouter' : 'Enregistrer') + '</button>' +
        '<button type="button" class="btn sec" data-as="annuler">Annuler</button>' +
        (id !== 'nouvelle' && !conf ? '<button type="button" class="btn rouge petit as-suppr" data-as="dem-supprimer">Supprimer</button>' : '') +
        '<span class="as-msg" role="status"></span></div>' +
      (conf ? '<div class="confirmer">Supprimer « ' + esc(d.titre) + ' » du registre ? <button type="button" class="btn rouge petit" data-as="dem-supprimer-oui">Supprimer définitivement</button><button type="button" class="btn sec petit" data-as="confirmer-non">Annuler</button></div>' : '') +
      '</form>';
  }

  // ---------------------------------------------------------------- Documents
  function documents() {
    var docs = D.docs;
    if (!vue.doc && docs.length) {
      var premier = ORDRE_CAT.map(function (c) { return docs.find(function (d) { return d.categorie === c; }); }).filter(Boolean)[0];
      vue.doc = premier ? premier.id : docs[0].id;
    }
    var liste = ORDRE_CAT.map(function (c) {
      var l = docs.filter(function (d) { return d.categorie === c; });
      if (!l.length) return '';
      return '<div class="as-cat"><h3>' + esc(DOCS.CATEGORIES[c]) + ' <small>' + l.length + '</small></h3>' + l.map(itemDoc).join('') + '</div>';
    }).join('');
    return '<section class="as-carte" aria-labelledby="as-doc-titre">' +
      '<header class="as-carte-tete"><div><h2 id="as-doc-titre">Documents officiels</h2><p>Aperçu dans la page · groupés par catégorie</p></div>' +
        (vue.ecriture && !vue.ajoutDoc ? '<button type="button" class="btn lime petit" data-as="doc-ajouter">Ajouter un document</button>' : '') + '</header>' +
      (vue.ajoutDoc ? docAjout() : '') +
      (docs.length ? '<div class="as-docs"><nav class="as-doc-liste" aria-label="Documents">' + liste + '</nav><div class="as-apercu" id="as-apercu">' + panneauDoc() + '</div></div>'
                   : '<div class="as-vide">Aucun document.' + (vue.ecriture ? ' Ajoutez les statuts, la licence, l\'assurance…' : '') + '</div>') +
      '</section>';
  }
  function vignette(d) {
    if (!d.chemin) return '<span class="as-vg as-vg-vide" aria-hidden="true">À joindre</span>';
    if (DOCS.estImage(d) && D.urls[d.chemin]) return '<span class="as-vg"><img src="' + esc(D.urls[d.chemin]) + '" alt="" loading="lazy"></span>';
    return '<span class="as-vg as-vg-pdf" aria-hidden="true">PDF</span>';
  }
  function itemDoc(d) {
    var n = docSuivi(d) ? jours(d.echeance) : null;
    var part = d.partenaire_id ? nomPartenaire(d.partenaire_id) : '';
    return '<button type="button" class="as-doc' + (d.id === vue.doc ? ' actif' : '') + '" data-as-doc="' + d.id + '"' + (d.id === vue.doc ? ' aria-current="true"' : '') + '>' +
      vignette(d) +
      '<span class="as-doc-txt"><b>' + esc(d.titre) + '</b>' +
        (d.categorie === 'contrat' || part ? '<small class="as-part">' + (part ? esc(part) : d.partenaire_id ? 'Partenaire lié' : 'Aucun partenaire lié') + '</small>' : '') +
        '<small><span class="tag ' + (TAG_DOC[d.statut] || '') + '">' + esc(DOCS.STATUTS[d.statut] || d.statut) + '</span>' +
        (d.date_doc ? ' <span class="chiffre">' + esc(dateCourte(d.date_doc)) + '</span>' : '') +
        (n !== null && n <= SEUIL ? ' <span class="tag ' + (n < 0 ? 'rouge' : 'manque') + '">' + esc(relatif(n)) + '</span>' : '') + '</small></span></button>';
  }
  function docAjout() {
    return '<form class="as-panneau" id="as-form-ajout" novalidate>' +
      '<div class="form">' +
        '<div class="champ large"><label for="as-f-fichier">Fichier (PDF, JPG, PNG, HEIC ou logo SVG, 10 Mo au plus)</label><input id="as-f-fichier" name="fichier" type="file" accept="application/pdf,image/jpeg,image/png,image/heic,image/heif,image/svg+xml,.pdf,.jpg,.jpeg,.png,.heic,.heif,.svg"></div>' +
        champsDoc({ categorie: 'statuts', statut: 'valide' }) +
      '</div>' +
      '<div class="actions as-form-actions"><button type="submit" class="btn lime">Envoyer</button><button type="button" class="btn sec" data-as="annuler">Annuler</button><span class="as-msg" role="status"></span></div>' +
      '</form>';
  }
  function champsDoc(d) {
    return input('titre', 'Titre', d.titre, ' maxlength="200" placeholder="Repris du nom du fichier si vide"', 'large') +
      '<div class="champ"><label for="as-f-categorie">Catégorie</label><select id="as-f-categorie" name="categorie">' +
        ORDRE_CAT.map(function (c) { return '<option value="' + c + '"' + (c === d.categorie ? ' selected' : '') + '>' + esc(DOCS.CATEGORIES[c]) + '</option>'; }).join('') + '</select></div>' +
      '<div class="champ"><label for="as-f-statut">Statut</label><select id="as-f-statut" name="statut">' + options(DOCS.STATUTS, d.statut) + '</select></div>' +
      input('date_doc', 'Date du document', d.date_doc, ' type="date"') +
      input('echeance', 'Échéance (renouvellement)', d.echeance, ' type="date"') +
      (D.partenaires.length ? '<div class="champ large"><label for="as-f-partenaire">Partenaire lié (le document apparaît aussi dans sa fiche)</label><select id="as-f-partenaire" name="partenaire_id"><option value="">Aucun</option>' +
        D.partenaires.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === d.partenaire_id ? ' selected' : '') + '>' + esc(p.nom) + '</option>'; }).join('') + '</select></div>' : '') +
      '<div class="champ large"><label for="as-f-note">Note</label><textarea id="as-f-note" name="note" maxlength="4000" rows="2">' + esc(d.note || '') + '</textarea></div>';
  }
  function panneauDoc() {
    var d = D.docs.find(function (x) { return x.id === vue.doc; });
    if (!d) return '<div class="as-vide">Choisissez un document.</div>';
    var edit = vue.edition === 'doc:' + d.id, conf = vue.confirmer === 'doc:' + d.id;
    var part = d.partenaire_id ? nomPartenaire(d.partenaire_id) : '';
    var n = docSuivi(d) ? jours(d.echeance) : null;
    var barre = '<div class="as-ap-barre">' +
      '<div class="as-ap-titre"><b>' + esc(d.titre) + '</b><span class="as-pale">' + esc(DOCS.CATEGORIES[d.categorie] || '') + (part ? ' · ' + esc(part) : '') +
        (d.date_doc ? ' · ' + esc(dateLongue(d.date_doc)) : '') + '</span></div>' +
      '<div class="as-ap-actions">' +
        (vue.ecriture ? '<select class="as-pastille t-' + d.statut + '" data-as-docstatut="' + d.id + '" aria-label="Statut du document">' + options(DOCS.STATUTS, d.statut) + '</select>' : '<span class="tag ' + (TAG_DOC[d.statut] || '') + '">' + esc(DOCS.STATUTS[d.statut]) + '</span>') +
        (d.chemin ? '<button type="button" class="btn sec petit" data-as="doc-ouvrir">Ouvrir en grand</button>' : '') +
        (vue.ecriture && !edit ? '<button type="button" class="btn sec petit" data-as="doc-modifier">Modifier</button>' : '') +
        (vue.ecriture && d.chemin ? '<label class="btn sec petit as-fichier">Remplacer le fichier<input type="file" data-as-joindre="' + d.id + '" accept="application/pdf,image/jpeg,image/png,image/heic,image/heif,image/svg+xml,.pdf,.jpg,.jpeg,.png,.heic,.heif,.svg"></label>' : '') +
        (vue.ecriture && !conf ? '<button type="button" class="btn rouge petit" data-as="doc-supprimer">Supprimer</button>' : '') +
      '</div></div>' +
      (n !== null ? '<div class="as-ap-info' + (n <= SEUIL ? ' alerte' : '') + '">Échéance : ' + esc(dateLongue(d.echeance)) + ' (' + esc(relatif(n)) + ')</div>' : '') +
      (d.note && !edit ? '<div class="as-ap-note">' + esc(d.note) + '</div>' : '') +
      (conf ? '<div class="confirmer as-ap-conf">Supprimer « ' + esc(d.titre) + ' »' + (d.chemin ? ' et son fichier' : '') + ' ? <button type="button" class="btn rouge petit" data-as="doc-supprimer-oui">Supprimer définitivement</button><button type="button" class="btn sec petit" data-as="confirmer-non">Annuler</button></div>' : '');
    if (edit) {
      barre += '<form class="as-panneau as-panneau-doc" id="as-form-doc" data-id="' + d.id + '" novalidate><div class="form">' + champsDoc(d) + '</div>' +
        '<div class="actions as-form-actions"><button type="submit" class="btn lime">Enregistrer</button><button type="button" class="btn sec" data-as="annuler">Annuler</button><span class="as-msg" role="status"></span></div></form>';
    }
    var corps;
    if (!d.chemin) {
      corps = '<div class="as-ap-vide"><p>Pas encore de fichier pour ce document.</p>' +
        (vue.ecriture ? '<label class="btn lime as-fichier">Joindre le fichier<input type="file" data-as-joindre="' + d.id + '" accept="application/pdf,image/jpeg,image/png,image/heic,image/heif,image/svg+xml,.pdf,.jpg,.jpeg,.png,.heic,.heif,.svg"></label>' : '') + '</div>';
    } else {
      corps = '<div class="as-ap-cadre" id="as-cadre" data-chemin="' + esc(d.chemin) + '"><div class="chargement">Chargement de l\'aperçu…</div></div>';
    }
    return barre + corps;
  }
  async function afficherApercu() {
    var z = $('#as-cadre'); if (!z) return;
    var d = D.docs.find(function (x) { return x.id === vue.doc; }); if (!d || !d.chemin) return;
    try {
      var url = await DOCS.urlApercu(d.chemin);
      if ($('#as-cadre') !== z || z.getAttribute('data-chemin') !== d.chemin) return;
      z.innerHTML = DOCS.estPdf(d)
        ? '<iframe class="as-pdf" title="Aperçu : ' + esc(d.titre) + '" src="' + esc(url) + '#view=FitH&navpanes=0"></iframe>'
        : '<div class="as-image"><img src="' + esc(url) + '" alt="' + esc(d.titre) + '"></div>';
    } catch (e) { z.innerHTML = '<div class="as-vide">' + esc(messageErreur(e)) + '</div>'; }
  }

  // ================================================================== Actions
  function valeurs(form) {
    var o = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.type === 'file') return;
      var v = el.value.trim();
      o[el.name] = v === '' ? null : v;
    });
    return o;
  }
  function msg(form, t) { var m = form.querySelector('.as-msg'); if (m) m.textContent = t || ''; }
  function fermerEdition() { vue.edition = null; vue.ajoutDoc = false; vue.confirmer = null; if (vue.enAttente) relireEtRendre(); else rendre(); }

  async function enregistrerIdentite(form) {
    var v = valeurs(form);
    v.comptes = Array.prototype.map.call(form.querySelectorAll('[data-compte]'), function (l) {
      var c = {};
      l.querySelectorAll('[data-c]').forEach(function (i) { var x = i.value.trim(); if (x) c[i.getAttribute('data-c')] = i.getAttribute('data-c') === 'fin' ? x.replace(/\s/g, '').slice(-4) : x; });
      return c;
    }).filter(function (c) { return c.libelle || c.banque || c.fin; });
    if (v.siret) v.siret = v.siret.replace(/\D/g, '');
    if (v.siret && v.siret.length !== 14) return msg(form, 'Le SIRET compte 14 chiffres.');
    v.id = true;
    var r = await api.client.from('association_infos').upsert(v).select('*');
    if (r.error || !r.data || !r.data.length) return msg(form, messageErreur(r.error || { code: '42501' }));
    D.infos = r.data[0];
    toast('Identité enregistrée');
    fermerEdition();
  }
  async function enregistrerDemarche(form) {
    var id = form.getAttribute('data-id'), v = valeurs(form);
    if (!v.titre) return msg(form, 'Donnez un intitulé à la démarche.');
    var c = api.client.from('association_demarches');
    var r = id === 'nouvelle' ? await c.insert(v).select('*') : await c.update(v).eq('id', id).select('*');
    if (r.error || !r.data || !r.data.length) return msg(form, messageErreur(r.error || { code: '42501' }));
    if (id === 'nouvelle') D.dem.push(r.data[0]); else D.dem = D.dem.map(function (x) { return x.id === id ? r.data[0] : x; });
    toast(id === 'nouvelle' ? 'Démarche ajoutée' : 'Démarche enregistrée');
    fermerEdition();
  }
  async function envoyerDoc(form) {
    var f = form.querySelector('input[type=file]').files[0];
    if (!f) return msg(form, 'Choisissez un fichier.');
    var v = valeurs(form);
    msg(form, 'Préparation et envoi…');
    form.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    try {
      var d = await DOCS.envoyer(f, v);
      D.docs.push(d); vue.doc = d.id;
      await rafraichirVignettes();
      toast('Document ajouté');
      fermerEdition();
    } catch (e) {
      msg(form, messageErreur(e));
      form.querySelectorAll('button').forEach(function (b) { b.disabled = false; });
    }
  }
  async function enregistrerDoc(form) {
    var v = valeurs(form);
    if (!v.titre) return msg(form, 'Donnez un titre au document.');
    try {
      var d = await DOCS.modifier(form.getAttribute('data-id'), v);
      D.docs = D.docs.map(function (x) { return x.id === d.id ? d : x; });
      toast('Document enregistré');
      fermerEdition();
    } catch (e) { msg(form, messageErreur(e)); }
  }
  async function joindre(input) {
    var f = input.files[0], id = input.getAttribute('data-as-joindre');
    if (!f) return;
    var d = D.docs.find(function (x) { return x.id === id; });
    toast('Envoi du fichier…');
    try {
      var n = await DOCS.envoyer(f, { id: id, categorie: d.categorie, titre: d.titre, partenaire_id: d.partenaire_id });
      D.docs = D.docs.map(function (x) { return x.id === id ? n : x; });
      await rafraichirVignettes();
      toast('Fichier enregistré');
      rendre();
    } catch (e) { toast(messageErreur(e)); input.value = ''; }
  }
  async function rafraichirVignettes() {
    var images = D.docs.filter(function (d) { return d.chemin && DOCS.estImage(d); }).map(function (d) { return d.chemin; });
    try { D.urls = images.length ? await DOCS.urlsApercu(images) : {}; } catch (e) { /* vignettes absentes */ }
  }

  document.addEventListener('click', async function (ev) {
    if (!vue.ouverte) return;
    var docB = ev.target.closest('[data-as-doc]');
    if (docB) {
      var id = docB.getAttribute('data-as-doc');
      if (vue.doc !== id) { vue.doc = id; if (vue.edition && vue.edition.indexOf('doc:') === 0) vue.edition = null; vue.confirmer = null; rendre(); }
      if (window.matchMedia('(max-width: 760px)').matches) { var ap = $('#as-apercu'); if (ap) ap.scrollIntoView({ block: 'start' }); }
      return;
    }
    var dem = ev.target.closest('[data-as-dem]');
    if (dem) { vue.edition = 'dem:' + dem.getAttribute('data-as-dem'); vue.confirmer = null; vue.ajoutDoc = false; rendre(); var f = $('#as-form-dem'); if (f) { f.scrollIntoView({ block: 'nearest' }); f.querySelector('input').focus(); } return; }
    var b = ev.target.closest('[data-as]');
    if (!b) return;
    var a = b.getAttribute('data-as');
    if (a === 'modifier-identite') { vue.edition = 'identite'; vue.ajoutDoc = false; vue.confirmer = null; rendre(); var fi = $('#as-form-identite'); if (fi) fi.querySelector('input').focus(); }
    else if (a === 'annuler') fermerEdition();
    else if (a === 'confirmer-non') { vue.confirmer = null; rendre(); }
    else if (a === 'compte-plus') { var fs = b.closest('fieldset'); b.insertAdjacentHTML('beforebegin', ligneCompte({}, fs.querySelectorAll('[data-compte]').length)); }
    else if (a === 'compte-moins') { var l = b.closest('[data-compte]'); if (l) l.remove(); }
    else if (a === 'toutes') { vue.toutes = !vue.toutes; rendre(); }
    else if (a === 'rib-copier') {
      var rb = D.rib[+b.getAttribute('data-i')], q = b.getAttribute('data-quoi');
      if (!rb) return;
      var txt = q === 'iban' ? ibanLisible(rb.iban) : q === 'bic' ? rb.bic : ribTexte(rb);
      navigator.clipboard.writeText(txt).then(function () { toast(q === 'iban' ? 'IBAN copié' : q === 'bic' ? 'BIC copié' : 'RIB complet copié'); }, function () { toast('Copie impossible : sélectionnez le texte.'); });
    }
    else if (a === 'dem-ajouter') { vue.edition = 'dem:nouvelle'; vue.confirmer = null; vue.ajoutDoc = false; rendre(); var fd = $('#as-form-dem'); if (fd) fd.querySelector('input').focus(); }
    else if (a === 'dem-supprimer') { vue.confirmer = 'dem:' + $('#as-form-dem').getAttribute('data-id'); rendre(); }
    else if (a === 'dem-supprimer-oui') {
      var idd = vue.confirmer.slice(4); b.disabled = true;
      var r = await api.client.from('association_demarches').delete().eq('id', idd).select('id');
      if (r.error || !r.data || !r.data.length) { toast(messageErreur(r.error || { code: '42501' })); b.disabled = false; return; }
      D.dem = D.dem.filter(function (x) { return x.id !== idd; });
      toast('Démarche supprimée'); fermerEdition();
    }
    else if (a === 'doc-ajouter') { vue.ajoutDoc = true; vue.edition = null; vue.confirmer = null; rendre(); }
    else if (a === 'doc-modifier') { vue.edition = 'doc:' + vue.doc; vue.confirmer = null; vue.ajoutDoc = false; rendre(); }
    else if (a === 'doc-supprimer') { vue.confirmer = 'doc:' + vue.doc; rendre(); }
    else if (a === 'doc-supprimer-oui') {
      var d = D.docs.find(function (x) { return x.id === vue.doc; }); if (!d) return;
      b.disabled = true;
      try { await DOCS.supprimer(d); D.docs = D.docs.filter(function (x) { return x.id !== d.id; }); vue.doc = null; toast('Document supprimé'); fermerEdition(); }
      catch (e) { toast(messageErreur(e)); b.disabled = false; }
    }
    else if (a === 'doc-ouvrir') {
      var dd = D.docs.find(function (x) { return x.id === vue.doc; }); if (!dd || !dd.chemin) return;
      if (window.FLORE_UI && FLORE_UI.visionneuse) {
        var LD = D.docs.filter(function (x) { return x.chemin; });
        FLORE_UI.visionneuse.ouvrir({ titre: 'Documents de l\'association', index: Math.max(0, LD.indexOf(dd)), elements: LD.map(function (x) {
          return { titre: x.titre || 'Document', sous: [x.date_doc ? 'daté du ' + x.date_doc.split('-').reverse().join('/') : '', x.note || ''].filter(Boolean).join(' · '), format: x.type_mime || '', nom: String(x.chemin).split('/').pop(),
            url: function () { return DOCS.urlApercu(x.chemin); } };
        }) });
        return;
      }
      var w = window.open('', '_blank');
      try { var u = await DOCS.urlApercu(dd.chemin); if (w) { w.opener = null; w.location = u; } else location.href = u; }
      catch (e) { if (w) w.close(); toast(messageErreur(e)); }
    }
  });
  document.addEventListener('submit', function (ev) {
    if (!vue.ouverte) return;
    var f = ev.target;
    var fn = { 'as-form-identite': enregistrerIdentite, 'as-form-dem': enregistrerDemarche, 'as-form-ajout': envoyerDoc, 'as-form-doc': enregistrerDoc }[f.id];
    if (!fn) return;
    ev.preventDefault();
    var s = f.querySelector('[type=submit]'); if (s) s.disabled = true;
    Promise.resolve(fn(f)).catch(function (e) { msg(f, messageErreur(e)); }).then(function () { if (s && document.body.contains(s)) s.disabled = false; });
  });
  document.addEventListener('change', async function (ev) {
    if (!vue.ouverte) return;
    var t = ev.target;
    if (t.hasAttribute('data-as-joindre')) return joindre(t);
    if (t.id === 'as-f-fichier' && t.files[0]) {
      var ti = t.form.querySelector('[name=titre]');
      if (ti && !ti.value) ti.value = t.files[0].name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 200);
      if (/\.svg$/i.test(t.files[0].name)) { var ca = t.form.querySelector('[name=categorie]'); if (ca) ca.value = 'logo'; }
      return;
    }
    var idS = t.getAttribute('data-as-statut');
    if (idS) {
      t.disabled = true;
      var r = await api.client.from('association_demarches').update({ statut: t.value }).eq('id', idS).select('*');
      if (r.error || !r.data || !r.data.length) { toast(messageErreur(r.error || { code: '42501' })); t.disabled = false; return rendre(); }
      D.dem = D.dem.map(function (x) { return x.id === idS ? r.data[0] : x; });
      toast('Statut : ' + ST_DEM[t.value]); rendre(); return;
    }
    var idD = t.getAttribute('data-as-docstatut');
    if (idD) {
      t.disabled = true;
      try { var n = await DOCS.modifier(idD, { statut: t.value }); D.docs = D.docs.map(function (x) { return x.id === idD ? n : x; }); toast('Statut : ' + DOCS.STATUTS[t.value]); }
      catch (e) { toast(messageErreur(e)); }
      rendre();
    }
  });

  // ================================================================== Interface avec qg.js
  async function ouvrir(reste, ctx) {
    var z = $('#vue');
    window.scrollTo(0, 0);
    if (vue.ouverte) { vue.ecriture = !!(ctx && ctx.ecriture); return rendre(); }
    vue.ouverte = true; vue.ecriture = !!(ctx && ctx.ecriture);
    vue.edition = null; vue.ajoutDoc = false; vue.confirmer = null;
    z.innerHTML = '<div id="as-vue" class="as-vue"><div class="chargement">Chargement…</div></div>';
    // Fluidité : déjà lu une fois, on réaffiche tout de suite et on relit en arrière-plan
    if (D.infos) { ecouter(); rendre(); lire().then(function () { if (vue.ouverte) rendre(); }, function () {}); return; }
    try { await lire(); }
    catch (e) { var y = $('#as-vue'); if (y) y.innerHTML = '<div class="titre-vue"><h1>Association</h1></div><div class="vide">Impossible de lire l\'association. ' + esc(messageErreur(e)) + '</div>'; return; }
    if (!vue.ouverte) return;
    ecouter(); rendre();
  }
  function quitter() { vue.ouverte = false; vue.desabonner.forEach(function (d) { d(); }); vue.desabonner = []; }
  window.QG_ASSOCIATION = { prechauffer: function () { if (!D.infos) lire().catch(function () {}); }, ouvrir: ouvrir, quitter: quitter, reinitialiser: function () { quitter(); vue.doc = null; D = { infos: null, docs: [], dem: [], partenaires: [], rib: [], urls: {} }; } };
})();
