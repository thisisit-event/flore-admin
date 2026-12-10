// FLORE 2027 · QG · Exposants · Documents à signer et signatures (migration signatures_documents de flore-exposants)
//   Réglages      les documents que FLORE fait signer : ajouter, modifier le texte ou le PDF, proposer ou retirer, obligatoire ou non,
//                 supprimer (corbeille, confirmation dans la page) tant que personne ne l'a signé.
//   Fiche         l'état des signatures de la structure : signé (date, version, signataire, PDF) ou à signer.
//   Liste         le filtre « Documents à signer » (structures suivies à qui il manque au moins une signature).
// Modifier le texte d'une version déjà signée crée la version suivante (la base s'en charge) : à signer de nouveau,
// les signatures précédentes restent dans l'historique. Une signature est inaltérable : rien ne la modifie ni ne la supprime ici.
// Droits vérifiés par la base : écriture sur toute la rubrique exposants pour les documents ; lecture pour tout voir.
// Le PDF signé est recomposé dans le navigateur (assets/signature-pdf.js, identique à celui de l'espace exposant).
window.QG_SIGNATURES = (function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD, esc = MD.echapper;
  var db = api && api.client;
  var BUCKET = 'signatures';
  var S = null;                 // { documents, signatures } ; null tant que la migration n'est pas appliquée
  var ctx = null;               // fourni par exposants.js : peutEcrire, actif, rafraichir, toast, nomExposant
  var edition = null;           // document en cours de modification (ou nouveau)

  function brancher(o) { ctx = o; }
  async function charger() {
    if (!db) { S = null; return null; }
    try {
      var r = await Promise.all([
        db.from('documents_a_signer').select('*').order('ordre').order('titre'),
        db.from('signatures').select('id,exposant_id,document_id,version,titre,signe_le,signataire_nom,signataire_fonction,email,signature_chemin,empreinte,user_agent').order('signe_le', { ascending: false })
      ]);
      if (r[0].error) throw r[0].error;
      if (r[1].error) throw r[1].error;
      S = { documents: r[0].data || [], signatures: r[1].data || [] };
    } catch (e) { S = null; }
    return S;
  }
  function disponible() { return !!S; }
  function actifs() { return S ? S.documents.filter(function (d) { return d.actif; }) : []; }
  function signatureDe(exId, d) { return S.signatures.find(function (s) { return s.exposant_id === exId && s.document_id === d.id && s.version === d.version; }) || null; }
  function aSigner(exId) { return S ? actifs().filter(function (d) { return !signatureDe(exId, d); }) : []; }
  function nbSignatures(d, version) { return S.signatures.filter(function (s) { return s.document_id === d.id && (version === undefined || s.version === version); }).length; }

  // ------------------------------------------------------------------ Outils
  var dateC = function (iso) { return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Paris' }).format(new Date(iso)); };
  var dateH = function (iso) { return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(iso)).replace(', ', ' à ').replace(':', 'h'); };
  var pluriel = function (n, mot, motP) { return n + ' ' + (n > 1 ? (motP || mot + 's') : mot); };
  function toast(t) { if (ctx && ctx.toast) ctx.toast(t); }
  function $(s) { return document.querySelector(s); }
  function val(id) { var el = document.getElementById(id); return el ? el.value : ''; }
  function coche(id) { var el = document.getElementById(id); return !!(el && el.checked); }
  function normaliser(t) { return String(t || '').replace(/\r\n/g, '\n').replace(/^\s+|\s+$/g, ''); }
  function slug(t, sep) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, sep).replace(new RegExp('^' + sep + '+|' + sep + '+$', 'g'), '').slice(0, 30); }
  function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); })); }
  function erreurTexte(e) {
    var m = (e && (e.message || e.details)) || '';
    if (/duplicate key.*code/i.test(m)) return 'Un document porte déjà ce code.';
    if (/documents_a_signer_actif_rempli/.test(m)) return 'Un document vide ne peut pas être proposé : rédigez le texte ou joignez le PDF.';
    if (/[àâéèêîôûç]/i.test(m)) return m;
    if (/permission|row-level|42501/i.test(m + ' ' + (e && e.code))) return 'Action non autorisée pour votre compte.';
    if (/fetch|network/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau.';
    return 'Opération impossible pour l\'instant.';
  }
  function blobVersData(blob) { return new Promise(function (ok, ko) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = ko; r.readAsDataURL(blob); }); }
  async function lireFichier(chemin) { var r = await db.storage.from(BUCKET).download(chemin); if (r.error) throw r.error; return r.data; }
  var CORBEILLE = '<svg viewBox="0 0 14 14" width="13" height="13" aria-hidden="true"><path d="M2 3.5h10M5.5 3.5V2h3v1.5M3.5 3.5l.6 8.5h5.8l.6-8.5M6 6v4M8 6v4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';
  var INALTERABLE = 'Une signature est inaltérable : elle ne se modifie pas et ne se supprime pas.';

  // ------------------------------------------------------------------ PDF d'une signature
  async function pdfSignature(sigId, bouton) {
    var s = S.signatures.find(function (x) { return x.id === sigId; });
    if (!s) return;
    var texte = bouton.textContent; bouton.disabled = true; bouton.textContent = 'PDF…';
    try {
      var r = await db.from('documents_a_signer_versions').select('titre,contenu,pdf_chemin,empreinte,publie_le').eq('document_id', s.document_id).eq('version', s.version).maybeSingle();
      if (r.error) throw r.error;
      if (!r.data) throw new Error('Version signée introuvable.');
      var v = r.data, image = await blobVersData(await lireFichier(s.signature_chemin));
      var pdf = v.pdf_chemin ? await (await lireFichier(v.pdf_chemin)).arrayBuffer() : null;
      var o = { titre: s.titre, version: s.version, publie_le: v.publie_le, contenu: v.contenu, pdf: pdf, structure: ctx.nomExposant(s.exposant_id), image: image, signature: s };
      var P = window.FLORE_SIGNATURE_PDF;
      P.telecharger(await P.generer(o), P.nomFichier(o));
    } catch (e) { toast(erreurTexte(e)); }
    bouton.disabled = false; bouton.textContent = texte;
  }

  // ------------------------------------------------------------------ Fiche d'une structure
  function ligneSignature(s, d) {
    return '<span class="sig-qui">' + esc('Signé le ' + dateH(s.signe_le) + ' par ' + s.signataire_nom + (s.signataire_fonction ? ', ' + s.signataire_fonction : '')) +
      '<small class="doux">' + esc('version ' + s.version + ' · ' + s.email) + '</small></span>' +
      '<button type="button" class="btn sec petit" data-sig-pdf="' + s.id + '" title="Document signé, avec la signature, la date et l\'empreinte">PDF</button>';
  }
  function blocFiche(e) {
    if (!S) return '';
    var docs = actifs(), manquants = aSigner(e.id), oblig = manquants.filter(function (d) { return d.obligatoire; }).length;
    var sigs = S.signatures.filter(function (s) { return s.exposant_id === e.id; });
    var parId = {}; docs.forEach(function (d) { parId[d.id] = d; });
    var anciennes = sigs.filter(function (s) { var d = parId[s.document_id]; return !d || s.version !== d.version; });
    var resume = !docs.length ? 'aucun document proposé' : (docs.length - manquants.length) + ' signé' + (docs.length - manquants.length > 1 ? 's' : '') + ' sur ' + docs.length + (oblig ? ' · ' + pluriel(oblig, 'obligatoire') + ' à signer' : '');
    var lignes = docs.map(function (d) {
      var s = signatureDe(e.id, d), avant = sigs.find(function (x) { return x.document_id === d.id && x.version < d.version; });
      return '<li class="sig-ligne"><span class="sig-doc"><b>' + esc(d.titre) + '</b><small class="doux">' + esc('version ' + d.version + ' · ' + (d.obligatoire ? 'obligatoire' : 'facultatif')) + '</small></span>' +
        (s ? '<span class="tag vert">Signé</span>' + ligneSignature(s, d)
          : '<span class="tag ' + (d.obligatoire ? 'rouge' : 'manque') + '">À signer</span><span class="sig-qui doux">' + (avant ? esc('a signé la version ' + avant.version + ' le ' + dateC(avant.signe_le) + ', pas encore la version ' + d.version) : 'pas encore signé') + '</span>') +
        '</li>';
    }).join('');
    var histo = anciennes.length ? '<details class="sig-histo"><summary class="lien">Historique : ' + pluriel(anciennes.length, 'signature') + ' de versions précédentes ou de documents retirés</summary><ul class="sig-liste">' +
      anciennes.map(function (s) { return '<li class="sig-ligne"><span class="sig-doc"><b>' + esc(s.titre) + '</b></span><span class="tag">Version ' + s.version + '</span>' + ligneSignature(s, null) + '</li>'; }).join('') + '</ul></details>' : '';
    return '<section class="bloc sig-fiche" id="signatures-fiche"><h3>Documents à signer <small>' + esc(resume) + '</small></h3>' +
      (docs.length ? '<ul class="sig-liste">' + lignes + '</ul>' : '<p class="histo" style="margin:0">Aucun document proposé aux exposants pour le moment. Ils se préparent dans <a href="#/exposants/reglages#sig-reglages">Réglages</a>.</p>') +
      histo + '<p class="histo sig-note">' + esc(INALTERABLE) + ' L\'exposant signe lui-même, depuis « À signer » dans son espace.</p></section>';
  }

  // ------------------------------------------------------------------ Réglages : les documents à signer
  function blocReglages() {
    if (!S) return '<section class="bloc" id="sig-reglages" style="margin-bottom:12px"><h3>Documents à signer</h3><p class="histo" style="margin:0">Disponible après la mise à jour de la base (migration signatures_documents).</p></section>';
    var ecrit = ctx.peutEcrire();
    var docs = S.documents;
    return '<section class="bloc" id="sig-reglages" style="margin-bottom:12px"><h3>Documents à signer <small>' +
      esc(docs.length ? pluriel(actifs().length, 'proposé') + ' aux exposants sur ' + docs.length : 'aucun document') + '</small></h3>' +
      '<p class="histo" style="margin:0 0 10px">Les exposants les lisent et les signent dans « À signer » de leur espace. Modifier le texte d\'un document déjà signé crée une nouvelle version, à signer de nouveau. ' + esc(INALTERABLE) + '</p>' +
      (docs.length ? '<ul class="sig-docs">' + docs.map(function (d) { return ligneDoc(d, ecrit); }).join('') + '</ul>' : '') +
      (edition && !edition.id ? editeur(null) : '') +
      (ecrit && !(edition && !edition.id) ? '<div class="actions" style="margin-top:10px"><button type="button" class="btn sec" data-sig-ajouter>Ajouter un document</button></div>' : '') +
      (ecrit ? '' : '<p class="histo" style="margin:8px 0 0">Lecture seule : gérer les documents demande l\'accès en écriture aux exposants.</p>') +
      '</section>';
  }
  function ligneDoc(d, ecrit) {
    var n = nbSignatures(d), nv = nbSignatures(d, d.version), vide = !d.empreinte;
    var type = d.pdf_chemin ? 'PDF' : 'Texte';
    var infos = [
      d.actif ? '<span class="tag vert">Proposé aux exposants</span>' : '<span class="tag">Non proposé</span>',
      vide ? '<span class="tag manque">' + (d.pdf_chemin ? 'PDF manquant' : 'Texte à rédiger') + '</span>' : '<span class="tag type">' + type + '</span>',
      '<span class="doux">' + esc('version ' + d.version + (d.publie_le ? ', du ' + dateC(d.publie_le) : '')) + '</span>',
      '<span class="doux">' + (n ? esc(pluriel(n, 'signature') + (n !== nv ? ' dont ' + nv + ' sur la version ' + d.version : '')) : 'aucune signature') + '</span>'
    ];
    var suppr = !ecrit ? '' : n
      ? '<button type="button" class="btn sec petit sig-corbeille" disabled title="Signé : il ne se supprime pas. Retirez-le des exposants avec l\'interrupteur." aria-label="Supprimer (impossible : document signé)">' + CORBEILLE + '</button>'
      : '<button type="button" class="btn sec petit sig-corbeille" data-sig-suppr="' + d.id + '" title="Supprimer ce document" aria-label="Supprimer ' + esc(d.titre) + '">' + CORBEILLE + '</button>';
    return '<li class="sig-doc-ligne' + (edition && edition.id === d.id ? ' en-edition' : '') + '">' +
      '<div class="sig-doc-tete"><b>' + esc(d.titre) + '</b><span class="mono doux">' + esc(d.code) + '</span></div>' +
      '<div class="sig-doc-infos">' + infos.join('') + '</div>' +
      '<div class="sig-doc-actions">' +
        '<label class="dos-inter' + (!ecrit || vide ? ' inactif' : '') + '" title="' + esc(vide ? 'Rédigez le texte ou joignez le PDF avant de le proposer' : d.actif ? 'Visible dans « À signer » de chaque exposant' : 'Invisible pour les exposants') + '">' +
          '<input type="checkbox" data-sig-actif="' + d.id + '"' + (d.actif ? ' checked' : '') + (!ecrit || (vide && !d.actif) ? ' disabled' : '') + '><span class="dos-rail" aria-hidden="true"></span><span>Proposé aux exposants</span></label>' +
        '<label class="case-cocher petite"><input type="checkbox" data-sig-oblig="' + d.id + '"' + (d.obligatoire ? ' checked' : '') + (ecrit ? '' : ' disabled') + '> Obligatoire</label>' +
        (ecrit ? '<button type="button" class="btn sec petit" data-sig-modifier="' + d.id + '">' + (vide ? 'Rédiger' : 'Modifier') + '</button>' : '') +
        suppr +
      '</div>' +
      (edition && edition.id === d.id ? editeur(d) : '') +
    '</li>';
  }
  function editeur(d) {
    var E = edition, signes = d ? nbSignatures(d, d.version) : 0;
    var texte = E.type === 'texte';
    return '<div class="sig-editeur" id="sig-editeur">' +
      '<div class="form">' +
        '<div class="champ large"><label for="sig-titre">Titre (vu par l\'exposant)</label><input id="sig-titre" maxlength="200" value="' + esc(E.titre) + '" placeholder="Conditions générales de vente exposants"></div>' +
        '<div class="champ large"><span class="sig-lib">Forme du document</span><div class="sig-types" role="radiogroup" aria-label="Forme du document">' +
          '<label class="case-cocher"><input type="radio" name="sig-type" value="texte"' + (texte ? ' checked' : '') + '> Texte écrit ici</label>' +
          '<label class="case-cocher"><input type="radio" name="sig-type" value="pdf"' + (!texte ? ' checked' : '') + '> Fichier PDF</label></div></div>' +
        (texte
          ? '<div class="champ large"><span class="sig-pad-tete"><label for="sig-contenu">Texte du document</label><button type="button" class="lien" data-sig-apercu>' + (E.apercu ? 'Revenir au texte' : 'Aperçu') + '</button></span>' +
              (E.apercu ? '<div class="md sig-apercu">' + MD.rendre(E.contenu) + '</div>'
                : '<textarea id="sig-contenu" class="sig-contenu" rows="16" maxlength="200000" placeholder="# Titre&#10;&#10;## Article 1&#10;Texte de l\'article.">' + esc(E.contenu) + '</textarea>') +
              '<small class="doux">Mise en forme : # titre, ## sous-titre, **gras**, - liste, 1. liste numérotée.</small></div>'
          : '<div class="champ large"><label for="sig-fichier">Fichier PDF (10 Mo au plus)</label><input type="file" id="sig-fichier" accept="application/pdf,.pdf">' +
              '<small class="doux">' + esc(E.fichier ? 'Choisi : ' + E.fichier.name : d && d.pdf_chemin ? 'Actuel : ' + d.pdf_chemin.split('/').pop() : 'Aucun fichier pour le moment.') + '</small></div>') +
      '</div>' +
      '<div class="sig-cases"><label class="case-cocher"><input type="checkbox" id="sig-oblig"' + (E.obligatoire ? ' checked' : '') + '> Obligatoire</label>' +
        '<label class="case-cocher"><input type="checkbox" id="sig-actif"' + (E.actif ? ' checked' : '') + '> Proposé aux exposants</label></div>' +
      (signes ? '<p class="sig-version">' + esc('Signé par ' + pluriel(signes, 'exposant') + ' en version ' + d.version + ' : enregistrer un texte modifié crée la version ' + (d.version + 1) + ', à signer de nouveau. Les signatures de la version ' + d.version + ' restent dans l\'historique.') + '</p>' : '') +
      '<div class="actions"><button type="button" class="btn lime" data-sig-enregistrer>' + (d ? 'Enregistrer' : 'Créer le document') + '</button><button type="button" class="lien" data-sig-annuler>Annuler</button><span class="histo" id="sig-msg" aria-live="polite"></span></div>' +
    '</div>';
  }
  function redessiner() {
    var z = document.getElementById('sig-reglages');
    if (z) z.outerHTML = blocReglages();
    var t = document.getElementById('sig-titre'); if (t && !t.value) t.focus();
  }
  // Garde ce qui est saisi avant de redessiner (changement de forme, aperçu)
  function memoriser() {
    if (!edition) return;
    if (document.getElementById('sig-titre')) edition.titre = val('sig-titre');
    if (document.getElementById('sig-contenu')) edition.contenu = val('sig-contenu');
    if (document.getElementById('sig-oblig')) edition.obligatoire = coche('sig-oblig');
    if (document.getElementById('sig-actif')) edition.actif = coche('sig-actif');
  }
  function message(t, erreur) { var m = document.getElementById('sig-msg'); if (m) { m.textContent = t; m.classList.toggle('sig-erreur', !!erreur); } }

  async function enregistrer(bouton, confirme) {
    memoriser();
    var E = edition, d = E.id ? S.documents.find(function (x) { return x.id === E.id; }) : null;
    var titre = E.titre.trim();
    if (titre.length < 2) { message('Indiquez un titre.', true); return; }
    var patch = { titre: titre, obligatoire: E.obligatoire, actif: E.actif };
    var id = d ? d.id : uuid(), change = false;
    if (E.type === 'texte') {
      patch.contenu = normaliser(E.contenu) || null; patch.pdf_chemin = null; patch.pdf_empreinte = null;
      change = !d || !!d.pdf_chemin || normaliser(d.contenu) !== normaliser(E.contenu);
      if (E.actif && !patch.contenu) { message('Un document vide ne peut pas être proposé : rédigez le texte, ou décochez « Proposé aux exposants ».', true); return; }
    } else {
      if (E.fichier) {
        if (!/pdf$/i.test(E.fichier.type) && !/\.pdf$/i.test(E.fichier.name)) { message('Choisissez un fichier PDF.', true); return; }
        if (E.fichier.size > 10485760) { message('Ce fichier dépasse 10 Mo.', true); return; }
        change = true;
      } else if (!(d && d.pdf_chemin)) {
        if (E.actif) { message('Choisissez le fichier PDF, ou décochez « Proposé aux exposants ».', true); return; }
        patch.contenu = null; patch.pdf_chemin = null; patch.pdf_empreinte = null; change = !!(d && d.empreinte);
      }
    }
    // Texte d'une version signée modifié : confirmation dans la page, la base crée la version suivante
    if (d && change && nbSignatures(d, d.version) && !confirme) {
      var zone = document.createElement('span'); zone.className = 'confirmer';
      zone.innerHTML = '<span>' + esc('Créer la version ' + (d.version + 1) + ' ? Les ' + pluriel(nbSignatures(d, d.version), 'exposant') + ' qui ont signé devront signer de nouveau.') + '</span><button type="button" class="btn rouge petit">Créer la version ' + (d.version + 1) + '</button><button type="button" class="lien">Annuler</button>';
      var annulerEd = bouton.parentNode && bouton.parentNode.querySelector('[data-sig-annuler]');
      bouton.replaceWith(zone); if (annulerEd) annulerEd.hidden = true;
      var retour = function () { zone.replaceWith(bouton); if (annulerEd) annulerEd.hidden = false; };
      zone.querySelector('.btn').addEventListener('click', function (ev) { ev.stopPropagation(); retour(); enregistrer(bouton, true); });
      zone.querySelector('.lien').addEventListener('click', function (ev) { ev.stopPropagation(); retour(); });
      return;
    }
    bouton.disabled = true; message('Enregistrement…');
    try {
      if (E.type === 'pdf' && E.fichier) {
        var octets = await E.fichier.arrayBuffer();
        var chemin = 'documents/' + id + '/' + (slug(titre, '-') || 'document') + '-' + Date.now().toString(36) + '.pdf';
        var up = await db.storage.from(BUCKET).upload(chemin, new Blob([octets], { type: 'application/pdf' }), { contentType: 'application/pdf', upsert: false });
        if (up.error) throw up.error;
        patch.pdf_chemin = chemin; patch.pdf_empreinte = await window.FLORE_SIGNATURE_PDF.empreinte(octets); patch.contenu = null;
      }
      var r;
      if (d) r = await db.from('documents_a_signer').update(patch).eq('id', d.id).select('id,version');
      else {
        var codes = S.documents.map(function (x) { return x.code; }), base = slug(titre, '_') || 'document', code = base, i = 2;
        while (codes.indexOf(code) >= 0) code = base.slice(0, 26) + '_' + (i++);
        patch.id = id; patch.code = code; patch.ordre = S.documents.reduce(function (m, x) { return Math.max(m, x.ordre || 0); }, 0) + 1;
        r = await db.from('documents_a_signer').insert(patch).select('id,version');
      }
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw { code: '42501' };
      var v = r.data[0].version;
      edition = null;
      toast(!d ? 'Document créé' : d && v > d.version ? 'Version ' + v + ' publiée : à signer de nouveau' : 'Document enregistré');
      await ctx.rafraichir();
    } catch (e) { bouton.disabled = false; message(erreurTexte(e), true); }
  }

  async function basculer(id, champ, valeur, input) {
    var d = S.documents.find(function (x) { return x.id === id; });
    if (champ === 'actif' && valeur && !d.empreinte) { input.checked = false; toast('Rédigez le texte ou joignez le PDF avant de le proposer.'); return; }
    var patch = {}; patch[champ] = valeur;
    try {
      var r = await db.from('documents_a_signer').update(patch).eq('id', id).select('id');
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw { code: '42501' };
      d[champ] = valeur;
      toast(champ === 'actif' ? (valeur ? 'Proposé aux exposants' : 'Retiré des exposants (les signatures restent)') : (valeur ? 'Document obligatoire' : 'Document facultatif'));
      redessiner();
    } catch (e) { input.checked = !valeur; toast(erreurTexte(e)); }
  }

  function supprimer(bouton, id) {
    var d = S.documents.find(function (x) { return x.id === id; });
    var zone = document.createElement('span'); zone.className = 'confirmer sig-confirmer';
    zone.innerHTML = '<span>' + esc('Supprimer « ' + d.titre + ' » ? Personne ne l\'a signé.') + '</span><button type="button" class="btn rouge petit">Supprimer</button><button type="button" class="lien">Annuler</button>';
    bouton.replaceWith(zone);
    zone.querySelector('.lien').addEventListener('click', function (ev) { ev.stopPropagation(); zone.replaceWith(bouton); });
    zone.querySelector('.btn').addEventListener('click', async function (ev) {
      ev.stopPropagation(); ev.target.disabled = true;
      try {
        var r = await db.from('documents_a_signer').delete().eq('id', id).select('id');
        if (r.error) throw r.error;
        if (!r.data || !r.data.length) throw { code: '42501' };
        // Ses PDF (jamais signés) quittent aussi le bucket
        try {
          var l = await db.storage.from(BUCKET).list('documents/' + id);
          var noms = ((l && l.data) || []).map(function (f) { return 'documents/' + id + '/' + f.name; });
          if (noms.length) await db.storage.from(BUCKET).remove(noms);
        } catch (er) { /* fichiers déjà retirés */ }
        if (edition && edition.id === id) edition = null;
        toast('Document supprimé');
        await ctx.rafraichir();
      } catch (e) { toast(erreurTexte(e)); zone.replaceWith(bouton); }
    });
  }

  // ------------------------------------------------------------------ Événements (onglet Exposants affiché seulement)
  document.addEventListener('click', function (ev) {
    if (!ctx || !ctx.actif() || !S) return;
    var t = ev.target.closest('button, a'); if (!t) return;
    var ds = t.dataset;
    if (ds.sigPdf) { pdfSignature(ds.sigPdf, t); return; }
    if (ds.sigAjouter !== undefined) { edition = { id: null, titre: '', type: 'texte', contenu: '', obligatoire: true, actif: false, fichier: null, apercu: false }; redessiner(); return; }
    if (ds.sigModifier) {
      var d = S.documents.find(function (x) { return x.id === ds.sigModifier; });
      edition = { id: d.id, titre: d.titre, type: d.pdf_chemin ? 'pdf' : 'texte', contenu: d.contenu || '', obligatoire: d.obligatoire, actif: d.actif, fichier: null, apercu: false };
      redessiner(); var c = document.getElementById('sig-contenu'); if (c) c.focus(); return;
    }
    if (ds.sigAnnuler !== undefined) { edition = null; redessiner(); return; }
    if (ds.sigApercu !== undefined) { memoriser(); edition.apercu = !edition.apercu; redessiner(); return; }
    if (ds.sigEnregistrer !== undefined) { enregistrer(t, false); return; }
    if (ds.sigSuppr) { supprimer(t, ds.sigSuppr); return; }
  });
  document.addEventListener('change', function (ev) {
    if (!ctx || !ctx.actif() || !S) return;
    var t = ev.target, ds = t.dataset || {};
    if (ds.sigActif) { basculer(ds.sigActif, 'actif', t.checked, t); return; }
    if (ds.sigOblig) { basculer(ds.sigOblig, 'obligatoire', t.checked, t); return; }
    if (t.name === 'sig-type' && edition) { memoriser(); edition.type = t.value; edition.apercu = false; redessiner(); return; }
    if (t.id === 'sig-fichier' && edition) { memoriser(); edition.fichier = t.files && t.files[0] || null; redessiner(); }
  });

  return { brancher: brancher, charger: charger, disponible: disponible, actifs: actifs, aSigner: aSigner, blocFiche: blocFiche, blocReglages: blocReglages,
    reinitialiser: function () { S = null; edition = null; } };
})();
