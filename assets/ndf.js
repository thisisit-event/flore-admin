// FLORE 2027 · QG · Compta · Notes de frais (vue native, #/compta/notes-de-frais)
//   Registre       toutes les notes (filtres par étape et par année, corbeille sur les brouillons, export Pennylane groupé)
//   Nouvelle note  numéro suivant (prochain_numero_ndf), pré-remplie avec les réglages, enregistrée en direct
//   Fiche          dépenses, trajets, justificatifs J1, J2…, « Signer et valider », paiement, documents, aperçu du PDF
//   Importer       une note déjà signée (PDF) pour classer les anciennes
//   Réglages       en-tête du PDF, demandeur et validateur par défaut, barème, les deux signatures
// Tables notes_de_frais et notes_de_frais_reglages, bucket privé « compta » (migrations qg_notes_de_frais et ndf_verrou, dépôt flore-exposants).
// Verrou (décidé par la base, l'écran ne fait que suivre) : seule une note au brouillon se supprime ; une note validée se
// corrige en repassant en brouillon ; une note payée, archivée ou exportée vers Pennylane ne revient plus en arrière.
// Une fois la note signée, les justificatifs ne font que s'ajouter (ni retrait, ni déplacement).
// Signatures d'office : celles du demandeur et de la validation sont rangées une fois pour toutes dans
// reglages/signature-demandeur.png et reglages/signature-validation.png ; « Signer et valider » les copie dans le dossier
// de la note (ndf/<id>/) et date la note du jour. Aucune signature ni aucun nom dans ce dépôt : tout vient de la base.
// RÈGLE ABSOLUE : l'IBAN du demandeur ne quitte jamais cet appareil (localStorage). Il n'apparaît que sur le PDF
// « avec IBAN complet » généré ici ; la base ne reçoit que sa forme masquée (FR76 •••• 0000) et refuse l'IBAN en entier.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var $ = function (s) { return document.querySelector(s); };

  var BUCKET = 'compta';
  var BASE = '#/compta/notes-de-frais';
  var LIBS = {
    jspdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
    autotable: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js',
    pdflib: 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'
  };
  var PROJETS = ['FLORE', 'Association', 'AINTERCOM'];
  var CATS = ['Repas et réception', 'Transport (train, parking, péage)', 'Carburant', 'Achats et fournitures', 'Abonnements et logiciels', 'Formation', 'Billetterie et entrées', 'Autre'];
  // Barème kilométrique officiel (service-public.gouv.fr, barème 2026 identique à 2025), tranche jusqu'à 5 000 km par an
  var IK = { 3: 0.529, 4: 0.606, 5: 0.636, 6: 0.665, 7: 0.697 };
  // Parcours : brouillon, puis « Signer et valider » (validée), payée, archivée.
  // « À signer » et « Signée » restent connues de la base (anciennes notes) mais ne sont plus des étapes.
  var ETAPES = ['brouillon', 'validee', 'payee', 'archivee'];
  var ANCIENNES = ['a_signer', 'signee'];
  var STATUTS = {
    brouillon: { t: 'Brouillon', c: 'gris' }, a_signer: { t: 'À signer', c: 'orange' }, signee: { t: 'Signée', c: 'bleu' },
    validee: { t: 'Validée', c: 'bleu' }, payee: { t: 'Payée', c: 'vert' }, archivee: { t: 'Archivée', c: 'gris' }
  };
  var FIGEES = ['signee', 'validee', 'payee', 'archivee'];
  var CLE_IBAN = 'flore-ndf-iban';
  var SIGS = { demandeur: 'reglages/signature-demandeur.png', validation: 'reglages/signature-validation.png' };
  var RE_IBAN = /FR\d{2}(?:[ . -]?[0-9A-Z]){23}/i;
  var BORDEAUX = [92, 11, 51];
  var PENNYLANE = 'Pennylane : glisser le PDF complet dans les notes de frais ; le CSV garde le détail des lignes.';
  var CORBEILLE = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M2.5 4.2h11M6.2 4.2V2.6h3.6v1.6M4.1 4.2l.7 9.2h6.4l.7-9.2M6.6 6.6v4.6M9.4 6.6v4.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // Champs que l'écran envoie à la base (liste fermée : jamais l'IBAN)
  var CHAMPS = ['numero', 'etablie_le', 'demandeur_nom', 'demandeur_fonction', 'demandeur_adresse', 'demandeur_email', 'validateur',
    'iban_masque', 'periode', 'explication', 'lignes', 'trajets', 'ik_cv', 'ik_electrique', 'tva', 'total_ttc', 'part_flore', 'part_asso'];

  // confirmer : 'supprimer' ou 'brouillon' (fiche) ; supprimer : id de la note à confirmer dans le registre ;
  // justifArme : rang du justificatif dont la corbeille attend sa confirmation
  var vue = { ouverte: false, filtre: 'tous', annee: String(new Date().getFullYear()), choix: {}, confirmer: null, supprimer: null, justifArme: null, apercuOuvert: null };
  var D = { notes: [], reglages: {}, pret: false };
  var courante = null;                   // note ouverte (copie modifiée à l'écran)
  var fichiersNote = [];                 // noms des fichiers de la note dans le bucket (signatures, PDF)
  var sigNote = { id: null, demandeur: null, validation: null };   // signatures de la note ouverte (data URL), le temps de l'écran
  var sigReg = {};                       // signatures des réglages : { demandeur: data URL | false, validation: … }
  var envoi = { minuterie: null, promesse: null, attente: false, echec: false };
  var apercu = { minuterie: null, url: null, jeton: 0 };
  var logo = { chemin: null, data: null };
  var listes = {};                       // fichiers des notes non ouvertes (le temps d'un export)

  // ================================================================== Outils
  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function droits() {
    var m = moi();
    if (m.admin) return { lecture: true, ecriture: true, admin: true };
    var l = (m.acces || []).filter(function (a) { return a.rubrique === 'compta' && !a.cible; });
    return { lecture: l.length > 0, ecriture: l.some(function (a) { return a.niveau === 'ecriture'; }), admin: false };
  }
  function visible() { return droits().lecture; }
  function toast(t) { if (window.QG && window.QG.toast) window.QG.toast(t); }
  var eurF = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  function eur(n) { return eurF.format(Number(n) || 0); }
  function centimes(n) { return Math.round((Number(n) || 0) * 100); }
  function aujourdhui() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function fd(d) { return d ? String(d).slice(8, 10) + '/' + String(d).slice(5, 7) + '/' + String(d).slice(0, 4) : ''; }
  function lireLocal(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function ecrireLocal(k, v) { try { if (v === null || v === '') localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } }
  function ibanLocal() { return (lireLocal(CLE_IBAN) || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); }
  function ibanGroupes(i) { return i.replace(/(.{4})/g, '$1 ').trim(); }
  function masquer(i) { i = (i || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); return /^[A-Z]{2}\d{2}[0-9A-Z]{4,}$/.test(i) ? i.slice(0, 4) + ' •••• ' + i.slice(-4) : null; }
  function erreurTexte(e) {
    var m = (e && e.message) || '', c = e && e.code;
    if (/sans_iban|iban/i.test(m)) return 'Un IBAN ne s\'enregistre pas dans la base : il reste sur cet appareil, dans le champ IBAN.';
    if (c === '23505' || /duplicate|unique/i.test(m)) return 'Ce numéro de note existe déjà.';
    if (/notes_de_frais_parts/.test(m)) return 'Part FLORE et part association doivent faire le total.';
    if (/signée|brouillon|Justificatif|justificatif|dossier de cette note|payée|exportée|Pennylane/.test(m)) return m;
    if (c === '42501' || /row-level security|permission|Accès refusé/i.test(m)) return 'Modification refusée : accès en lecture seule.';
    if (/fetch|network|load failed/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau et réessayez.';
    return 'Opération impossible pour l\'instant.';
  }
  function basePasPrete(e) { return /notes_de_frais|PGRST205|PGRST202|42P01|does not exist|could not find/i.test(((e && (e.message || '')) + ' ' + (e && e.code || ''))); }
  // Texte accepté par les polices standard des PDF (Latin-1, guillemets, apostrophes, euro)
  var SP = new RegExp('[' + String.fromCharCode(0x202f, 0xa0) + ']', 'g');
  function plain(x) {
    return String(x == null ? '' : x).replace(SP, ' ').replace(/→/g, '->').replace(/•/g, '*')
      .replace(/[^\x20-\x7e\xa0-\xffŒœ‘’“”…€]/g, '');
  }
  // Empreintes : si le fichier extérieur change d'un seul octet, le navigateur le refuse
  var EMPREINTES = { 'jspdf.umd.min.js': 'sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk', 'jspdf.plugin.autotable.min.js': 'sha384-fCAW/rDWORTbQXSiB7mOg0QtQ5c+r0f544y6XoKjuVva0nMBlCpNUjiFeG5iMdS3', 'pdf-lib.min.js': 'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI' };
  function chargerScript(src) {
    chargerScript.cache = chargerScript.cache || {};
    if (!chargerScript.cache[src]) chargerScript.cache[src] = new Promise(function (ok, ko) {
      var s = document.createElement('script'); s.src = src; s.integrity = EMPREINTES[src.split('/').pop()] || ''; s.crossOrigin = 'anonymous'; s.onload = ok;
      s.onerror = function () { delete chargerScript.cache[src]; ko(new Error('Bibliothèque PDF indisponible. Vérifiez votre connexion.')); };
      document.head.appendChild(s);
    });
    return chargerScript.cache[src];
  }
  async function bibliothequesPdf() { await chargerScript(LIBS.jspdf); await chargerScript(LIBS.autotable); }
  function lienNote(n) { return BASE + '/' + encodeURIComponent(n.numero); }
  function telecharger(blob, nom) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  function blobVersData(blob) { return new Promise(function (ok, ko) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = ko; r.readAsDataURL(blob); }); }

  // ================================================================== Base et fichiers
  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('notes_de_frais').select('*').order('etablie_le', { ascending: false }).order('numero', { ascending: false }),
      c.from('notes_de_frais_reglages').select('*').maybeSingle()
    ]);
    r.forEach(function (x) { if (x.error) throw x.error; });
    D.notes = r[0].data || []; D.reglages = r[1].data || {}; D.pret = true;
  }
  function remplacer(n) {
    var i = D.notes.findIndex(function (x) { return x.id === n.id; });
    if (i >= 0) D.notes[i] = n; else D.notes.unshift(n);
  }
  async function maj(id, champs) {
    var r = await api.client.from('notes_de_frais').update(champs).eq('id', id).select('*');
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) throw { code: '42501' };
    remplacer(r.data[0]);
    return r.data[0];
  }
  async function envoyerFichier(chemin, blob, type, remplacer) {
    var r = await api.client.storage.from(BUCKET).upload(chemin, blob, { contentType: type, upsert: !!remplacer });
    if (r.error) throw r.error;
  }
  async function lireFichier(chemin) {
    var r = await api.client.storage.from(BUCKET).download(chemin);
    if (r.error) throw r.error;
    return r.data;
  }
  async function listerFichiers(id) {
    var r = await api.client.storage.from(BUCKET).list('ndf/' + id, { limit: 200 });
    if (r.error) return [];
    return (r.data || []).map(function (f) { return f.name; });
  }
  async function supprimerFichiers(chemins) {
    if (!chemins.length) return;
    var r = await api.client.storage.from(BUCKET).remove(chemins);
    if (r.error) throw r.error;
  }
  async function urlSignee(chemin) {
    var r = await api.client.storage.from(BUCKET).createSignedUrl(chemin, 300);
    if (r.error) throw r.error;
    return r.data.signedUrl;
  }
  async function logoData() {
    var ch = D.reglages.logo_chemin || null;
    if (!ch) return null;
    if (logo.chemin === ch && logo.data) return logo.data;
    try { logo.data = await blobVersData(await lireFichier(ch)); logo.chemin = ch; } catch (e) { logo.data = null; }
    return logo.data;
  }
  // Signature rangée avec la note (copiée des réglages au moment de « Signer et valider »)
  async function signatureDeLaNote(n, qui) {
    var ouverte = courante && courante.id === n.id;
    if (ouverte && sigNote.id === n.id && sigNote[qui]) return sigNote[qui];
    var nom = 'signature-' + qui + '.png';
    var noms = ouverte ? fichiersNote : (listes[n.id] = listes[n.id] || await listerFichiers(n.id));
    if (noms.indexOf(nom) < 0) return null;
    try {
      var d = await blobVersData(await lireFichier('ndf/' + n.id + '/' + nom));
      if (ouverte) { if (sigNote.id !== n.id) sigNote = { id: n.id, demandeur: null, validation: null }; sigNote[qui] = d; }
      return d;
    } catch (e) { return null; }
  }
  // Signature des réglages (data URL), false si elle n'est pas déposée
  async function signatureReglages(qui, forcer) {
    if (!forcer && sigReg[qui] !== undefined) return sigReg[qui];
    try { sigReg[qui] = await blobVersData(await lireFichier(SIGS[qui])); } catch (e) { sigReg[qui] = false; }
    return sigReg[qui];
  }

  // ================================================================== Calculs
  function taux(n) { return (IK[n.ik_cv] || IK[5]) * (n.ik_electrique ? 1.2 : 1); }
  function ikDe(n, t) { return Math.round((Number(t.km) || 0) * taux(n) * 100) / 100; }
  function totaux(n) {
    var lignes = n.lignes || [], trajets = n.trajets || [];
    var frais = 0, tva = 0, km = 0, ik = 0, par = {};
    lignes.forEach(function (l) { var c = centimes(l.ttc); frais += c; tva += centimes(l.tva); par[l.projet] = (par[l.projet] || 0) + c; });
    trajets.forEach(function (t) { var c = centimes(ikDe(n, t)); km += Number(t.km) || 0; ik += c; par[t.projet] = (par[t.projet] || 0) + c; });
    var total = frais + ik, flore = par.FLORE || 0;
    return { frais: frais / 100, tva: tva / 100, km: km, ik: ik / 100, total: total / 100, flore: flore / 100, asso: (total - flore) / 100,
             par: Object.keys(par).reduce(function (o, k) { o[k] = par[k] / 100; return o; }, {}) };
  }
  // Note importée sans détail : les montants saisis font foi
  function montants(n) {
    if (n.origine === 'importee' && !(n.lignes || []).length && !(n.trajets || []).length) {
      return { frais: Number(n.total_ttc) || 0, tva: 0, km: 0, ik: 0, total: Number(n.total_ttc) || 0, flore: Number(n.part_flore) || 0, asso: Number(n.part_asso) || 0, par: {} };
    }
    return totaux(n);
  }
  function figee(n) { return n.origine === 'creee' && FIGEES.indexOf(n.statut) >= 0; }
  // Payée, archivée ou exportée : ni brouillon, ni suppression (trigger droits.ndf_avant, migration ndf_verrou)
  function verrouillee(n) { return n.statut === 'payee' || n.statut === 'archivee' || !!n.pennylane_exporte_le; }
  // Signée (ou plus loin) : les justificatifs ne font que s'ajouter
  function signee(n) { return n.statut !== 'brouillon' && n.statut !== 'a_signer'; }
  function exportable(n) { return signee(n); }
  function modifiable(n) { return droits().ecriture && !figee(n); }
  function pdfFourni(n) { return !!(n.pdf_chemin && /\/note-signee\.pdf$/.test(n.pdf_chemin)); }

  // ================================================================== PDF de la note (rendu de l'outil d'origine)
  // opts : { iban: texte imprimé, sigDem, sigVal (images), logo }
  function construirePdf(n, opts) {
    var jsPDF = window.jspdf.jsPDF, doc = new jsPDF({ unit: 'mm', format: 'a4' }), t = montants(n), R = D.reglages || {};
    var W = 210, M = 14, y = 16, asso = R.association_nom || 'Association';
    if (opts.logo) { try { doc.addImage(opts.logo, M, 10, 30, 15.4); } catch (e) { /* logo illisible */ } }
    var xa = opts.logo ? M + 34 : M;
    doc.setTextColor.apply(doc, BORDEAUX); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text(plain(asso), xa, y);
    doc.setTextColor(60); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
    doc.text([R.association_mentions, R.association_adresse, R.association_email].filter(Boolean).map(plain), xa, y + 4.5);
    doc.setTextColor(20); doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.text('NOTE DE FRAIS', W - M, y, { align: 'right' });
    doc.setFontSize(10); doc.text('N° ' + plain(n.numero), W - M, y + 6, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.text('Établie le ' + fd(n.etablie_le), W - M, y + 11, { align: 'right' });
    y += 22;
    var dem = (n.demandeur_nom || '') + (n.demandeur_fonction ? ', ' + n.demandeur_fonction : '');
    doc.autoTable({ startY: y, theme: 'plain', margin: { left: M, right: M }, styles: { fontSize: 9, cellPadding: 1.2 }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 42 } },
      body: [['Demandeur', plain(dem)], ['Adresse', plain(n.demandeur_adresse)], ['E-mail', plain(n.demandeur_email)], ['IBAN', plain(opts.iban)], ['Période / événement', plain(n.periode)]] });
    y = doc.lastAutoTable.finalY + 4;
    var lignes = n.lignes || [], trajets = n.trajets || [];
    if (lignes.length || !(n.origine === 'importee')) {
      var head = ['Justif.', 'Date', 'Fournisseur', 'Motif', 'Projet', 'Catégorie'].concat(n.tva ? ['TVA'] : []).concat(['Montant TTC']);
      var body = lignes.map(function (l, k) { return ['J' + (k + 1), fd(l.date), plain(l.four), plain(l.motif), plain(l.projet), plain(l.cat)].concat(n.tva ? [plain(eur(l.tva))] : []).concat([plain(eur(l.ttc))]); });
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text('Dépenses sur justificatifs', M, y + 4);
      doc.autoTable({ startY: y + 6, head: [head], body: body.length ? body : [['', '', 'Aucune dépense', '', '', ''].concat(n.tva ? [''] : []).concat([''])],
        margin: { left: M, right: M }, styles: { fontSize: 8.5, cellPadding: 1.8 }, headStyles: { fillColor: BORDEAUX }, columnStyles: { [head.length - 1]: { halign: 'right' } } });
      y = doc.lastAutoTable.finalY + 4;
    }
    if (trajets.length) {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
      doc.text('Indemnités kilométriques - barème ' + n.ik_cv + ' CV' + (n.ik_electrique ? ' électrique' : '') + ' : ' + taux(n).toFixed(3).replace('.', ',') + ' €/km', M, y + 4);
      doc.autoTable({ startY: y + 6, head: [['Date', 'Trajet', 'Motif', 'Projet', 'Km', 'Indemnité']],
        body: trajets.map(function (x) { return [fd(x.date), plain(x.trajet), plain(x.motif), plain(x.projet), String(x.km || 0), plain(eur(ikDe(n, x)))]; }),
        margin: { left: M, right: M }, styles: { fontSize: 8.5, cellPadding: 1.8 }, headStyles: { fillColor: BORDEAUX }, columnStyles: { 4: { halign: 'right' }, 5: { halign: 'right' } } });
      y = doc.lastAutoTable.finalY + 4;
    }
    var tot = [['Dépenses sur justificatifs', plain(eur(t.frais))]];
    if (n.tva) tot.push(['dont TVA récupérable', plain(eur(t.tva))]);
    if (trajets.length) tot.push(['Indemnités kilométriques (' + t.km + ' km)', plain(eur(t.ik))]);
    var parts = Object.keys(t.par).length ? PROJETS.filter(function (p) { return t.par[p]; }).map(function (p) { return ['Part ' + p, t.par[p]]; })
      : [['Part FLORE', t.flore], ['Part Association', t.asso]];
    parts.forEach(function (p) { tot.push([p[0], plain(eur(p[1]))]); });
    tot.push(['TOTAL À REMBOURSER', plain(eur(t.total))]);
    doc.autoTable({ startY: y + 2, body: tot, theme: 'grid', margin: { left: W - M - 95, right: M }, styles: { fontSize: 9, cellPadding: 1.8 }, columnStyles: { 1: { halign: 'right', cellWidth: 32 } },
      didParseCell: function (d) { if (d.row.index === tot.length - 1) { d.cell.styles.fontStyle = 'bold'; d.cell.styles.fillColor = [246, 233, 238]; } } });
    y = doc.lastAutoTable.finalY + 6;
    if (n.explication) {
      var L = doc.splitTextToSize(plain(n.explication), W - 2 * M);
      if (y + 6 + L.length * 4 > 280) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('Explication', M, y);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(L, M, y + 5); y += 6 + L.length * 4;
    }
    if (y > 235) { doc.addPage(); y = 20; }
    doc.setFontSize(8.5); doc.setTextColor(70);
    var c = doc.splitTextToSize('Je certifie que ces dépenses ont été engagées pour le compte de l\'association, qu\'elles n\'ont pas déjà été remboursées et que chaque justificatif est joint et numéroté.', W - 2 * M);
    doc.text(c, M, y); y += c.length * 4 + 3;
    var bw = (W - 2 * M - 8) / 3;
    var boxes = [
      ['Le demandeur', dem, 'Signée le : ' + fd(n.signe_le), opts.sigDem],
      ['Validation par l\'association', n.validateur || '', 'Validée le : ' + fd(n.valide_le), opts.sigVal],
      ['Remboursement', 'Virement le : ' + fd(n.paye_le), 'Référence : ' + (n.reference_virement || ''), null]
    ];
    boxes.forEach(function (b, i) {
      var x = M + i * (bw + 4);
      doc.setDrawColor(180); doc.roundedRect(x, y, bw, 38, 2, 2);
      doc.setTextColor(20); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text(plain(b[0]), x + 3, y + 6);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
      doc.text(doc.splitTextToSize(plain(b[1]), bw - 6).slice(0, 2), x + 3, y + 11); doc.text(plain(b[2]), x + 3, y + 19.5);
      if (b[3]) {
        // Signature (PNG transparent) dans le bas du cadre, proportions gardées
        try {
          var pr = doc.getImageProperties(b[3]), lw = bw - 6, lh = 14, s = Math.min(lw / pr.width, lh / pr.height);
          doc.addImage(b[3], 'PNG', x + 3, y + 21.5 + (lh - pr.height * s) / 2, pr.width * s, pr.height * s);
        } catch (e) { /* image illisible */ }
      }
    });
    var pages = doc.getNumberOfPages();
    for (var i = 1; i <= pages; i++) {
      doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(120);
      doc.text(plain(asso.toUpperCase() + ' - note de frais ' + n.numero + ' - justificatifs joints dans l\'ordre J1, J2, J3...  -  page ' + i + '/' + pages), W / 2, 290, { align: 'center' });
    }
    return doc;
  }
  // IBAN imprimé : complet seulement sur le PDF « avec IBAN complet », généré ici
  // L'IBAN de cet appareil n'est utilisé que s'il est celui de la note (même forme masquée) :
  // une autre personne qui ouvre la note sur son appareil n'y met jamais son propre IBAN.
  function ibanDeLaNote(n) { var l = ibanLocal(); return l && (!n.iban_masque || n.iban_masque === masquer(l)) ? l : ''; }
  function ibanPour(n, complet) {
    var l = ibanDeLaNote(n);
    if (complet && l) return ibanGroupes(l);
    return n.iban_masque || (l ? masquer(l) : 'Communiqué séparément');
  }
  async function pdfNote(n, complet) {
    await bibliothequesPdf();
    // Signatures : seulement sur une note signée (un brouillon n'en porte jamais, même s'il en reste dans son dossier)
    var signee = n.statut !== 'brouillon' && n.statut !== 'a_signer';
    var r = await Promise.all([logoData(), signee && n.signe_le ? signatureDeLaNote(n, 'demandeur') : null,
      signee && n.valide_le ? signatureDeLaNote(n, 'validation') : null]);
    return construirePdf(n, { iban: ibanPour(n, complet), logo: r[0], sigDem: r[1], sigVal: r[2] }).output('blob');
  }
  // La note telle qu'archivée : PDF déposé (importé ou signé ailleurs) ou PDF généré, IBAN masqué
  async function pdfArchive(n) {
    if (pdfFourni(n)) return lireFichier(n.pdf_chemin);
    return pdfNote(n, false);
  }
  // Range le PDF archivé (IBAN masqué) dans le dossier de la note
  async function archiverPdf(n) {
    if (pdfFourni(n)) return n;
    var b = await pdfNote(n, false), ch = 'ndf/' + n.id + '/note.pdf';
    await envoyerFichier(ch, b, 'application/pdf', true);
    if (fichiersNote.indexOf('note.pdf') < 0) fichiersNote.push('note.pdf');
    return n.pdf_chemin === ch ? n : maj(n.id, { pdf_chemin: ch });
  }

  // PDF pour Pennylane (un seul fichier, celui de l'export) : la note signée (IBAN masqué), puis chaque justificatif dans
  // l'ordre J1, J2…, sous un bandeau « NDF-AAAA-NNN | Justificatif Jn | … » ; un PDF est repris page par page, une photo
  // est mise à l'échelle d'une page A4. Rien n'est enregistré : le fichier est recomposé à chaque fois, justificatifs
  // ajoutés après le paiement compris.
  function nomPennylane(n) { return n.numero + '_pennylane.pdf'; }
  async function pdfComplet(n) {
    await chargerScript(LIBS.pdflib);
    var PL = window.PDFLib, out = await PL.PDFDocument.create();
    var police = await out.embedFont(PL.StandardFonts.Helvetica);
    var note = await PL.PDFDocument.load(await (await pdfArchive(n)).arrayBuffer(), { ignoreEncryption: true });
    (await out.copyPages(note, note.getPageIndices())).forEach(function (p) { out.addPage(p); });
    var H = 22, bord = PL.rgb(BORDEAUX[0] / 255, BORDEAUX[1] / 255, BORDEAUX[2] / 255);
    var bandeau = function (page, texte) {
      var w = page.getWidth(), h = page.getHeight();
      page.drawRectangle({ x: 0, y: h - H, width: w, height: H, color: bord });
      page.drawText(plain(texte).replace(/[^\x20-\x7e\xa0-\xff€]/g, ''), { x: 12, y: h - 15, size: 9, font: police, color: PL.rgb(1, 1, 1), maxWidth: w - 24 });
    };
    var js = n.justificatifs || [];
    for (var k = 0; k < js.length; k++) {
      var j = js[k], titre = n.numero + ' | Justificatif ' + j.code + ' | ' + (j.titre || '');
      var octets = await (await lireFichier(j.chemin)).arrayBuffer();
      if (j.type_mime === 'application/pdf') {
        var src = await PL.PDFDocument.load(octets, { ignoreEncryption: true });
        var pages = await out.embedPages(src.getPages());
        pages.forEach(function (e, i) {
          var p = out.addPage([e.width, e.height + H]);
          p.drawPage(e, { x: 0, y: 0 });
          bandeau(p, titre + (pages.length > 1 ? ' | page ' + (i + 1) + '/' + pages.length : ''));
        });
      } else {
        var img = j.type_mime === 'image/png' ? await out.embedPng(octets) : await out.embedJpg(octets);
        var p2 = out.addPage([595.28, 841.89]), mx = 28, haut = 841.89 - H - 2 * mx, larg = 595.28 - 2 * mx;
        var s = Math.min(larg / img.width, haut / img.height);
        p2.drawImage(img, { x: (595.28 - img.width * s) / 2, y: mx + (haut - img.height * s) / 2, width: img.width * s, height: img.height * s });
        bandeau(p2, titre);
      }
    }
    return new Blob([await out.save()], { type: 'application/pdf' });
  }

  // CSV des lignes pour la comptable (séparateur point-virgule, virgule décimale, UTF-8 avec BOM)
  function lignesCsv(n) {
    var nb = function (x) { return (Math.round((Number(x) || 0) * 100) / 100).toFixed(2).replace('.', ','); };
    var rows = (n.lignes || []).map(function (l, k) {
      return [fd(l.date), l.four, l.motif, l.cat, l.projet, nb(l.ttc), n.tva ? nb(l.tva) : '', n.numero, 'J' + (k + 1)];
    });
    (n.trajets || []).forEach(function (t) {
      rows.push([fd(t.date), 'Indemnités kilométriques', (t.trajet || '') + (t.motif ? ' : ' + t.motif : '') + ' (' + (t.km || 0) + ' km)', 'Indemnités kilométriques', t.projet, nb(ikDe(n, t)), '', n.numero, '']);
    });
    if (!rows.length) rows.push([fd(n.paye_le || n.etablie_le), n.demandeur_nom || '', 'Note de frais ' + n.numero + (n.periode ? ' : ' + n.periode : ''), '', '', nb(n.total_ttc), '', n.numero, 'PDF de la note']);
    return rows;
  }
  function csv(rows) {
    var cell = function (v) { v = String(v == null ? '' : v); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var tete = ['Date', 'Fournisseur', 'Libellé', 'Catégorie', 'Projet', 'Montant TTC', 'TVA', 'Numéro de note', 'Justificatif'];
    return new Blob(['﻿' + [tete].concat(rows).map(function (r) { return r.map(cell).join(';'); }).join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  }
  async function exporterPennylane(notes, b) {
    notes = notes.filter(exportable);
    if (!notes.length) return;
    if (b) b.disabled = true;
    toast('Préparation de l\'export Pennylane…');
    try {
      if (courante && notes.some(function (n) { return n.id === courante.id; })) await vider();
      var rows = [];
      for (var i = 0; i < notes.length; i++) {
        var n = notes[i];
        telecharger(await pdfComplet(n), nomPennylane(n));
        rows = rows.concat(lignesCsv(n));
        if (i < notes.length - 1) await new Promise(function (ok) { setTimeout(ok, 500); });
      }
      telecharger(csv(rows), notes.length === 1 ? notes[0].numero + '_lignes.csv' : 'notes-de-frais_pennylane_' + aujourdhui() + '.csv');
      if (droits().ecriture) {
        var quand = new Date().toISOString();
        for (var k = 0; k < notes.length; k++) {
          var m = await maj(notes[k].id, { pennylane_exporte_le: quand });
          if (courante && courante.id === m.id) courante.pennylane_exporte_le = m.pennylane_exporte_le;
        }
        toast(notes.length > 1 ? notes.length + ' notes exportées pour Pennylane' : 'Note exportée pour Pennylane');
      } else {
        toast('Fichiers téléchargés (lecture seule : l\'export n\'est pas noté)');
      }
      vue.choix = {}; listes = {};
      rendre();
    } catch (e) { toast(e && e.message && /PDF|Bibliothèque/.test(e.message) ? e.message : erreurTexte(e)); }
    if (b) b.disabled = false;
  }

  // ================================================================== Rendu
  function route() {
    var m = FLORE_ROUTE.hash().match(/^#\/compta\/notes-de-frais\/?([^/?]*)/);
    return m ? decodeURIComponent(m[1] || '') : null;
  }
  function pastille(s) { var x = STATUTS[s] || { t: s, c: 'gris' }; return '<span class="ndf-statut ndf-' + x.c + '"><i></i>' + esc(x.t) + '</span>'; }
  function rendre() {
    if (!vue.ouverte) return;
    var z = $('#ndf-vue'); if (!z) return;
    var r = route();
    if (r === null) return;
    if (courante && r !== courante.numero) { vider(); fermerNote(); }
    if (!r) z.innerHTML = registre();
    else if (r === 'importer') z.innerHTML = vueImport();
    else if (r === 'reglages') z.innerHTML = vueReglages();
    else {
      var n = D.notes.find(function (x) { return x.numero === r; });
      if (!n) { z.innerHTML = '<div class="titre-vue"><h1>Notes de frais</h1></div><div class="vide">Cette note n\'existe pas ou n\'est pas visible avec vos accès. <a href="' + BASE + '">Retour au registre</a></div>'; return; }
      ouvrirNote(n);
    }
    window.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------- Registre
  function annees() {
    var a = {}; a[String(new Date().getFullYear())] = 1;
    D.notes.forEach(function (n) { if (n.etablie_le) a[String(n.etablie_le).slice(0, 4)] = 1; });
    return Object.keys(a).sort().reverse();
  }
  function anneeDe(n) { return String(n.etablie_le || '').slice(0, 4); }
  // Seul un brouillon se supprime, admin compris (trigger notes_de_frais_suppression)
  function peutSupprimer(n) { return droits().ecriture && n.statut === 'brouillon' && !n.pennylane_exporte_le; }
  function boutonCorbeille(attr, label) {
    return '<button type="button" class="ndf-corb" ' + attr + ' aria-label="' + esc(label) + '" title="' + esc(label) + '">' + CORBEILLE + '</button>';
  }
  function registre() {
    var d = droits(), an = vue.annee;
    var delAnnee = D.notes.filter(function (n) { return an === 'toutes' || anneeDe(n) === an; });
    var payees = D.notes.filter(function (n) { return (n.statut === 'payee' || n.statut === 'archivee') && (an === 'toutes' || String(n.paye_le || n.etablie_le || '').slice(0, 4) === an); });
    var somme = function (l, k) { return l.reduce(function (a, n) { return a + centimes(n[k]); }, 0) / 100; };
    var enCours = delAnnee.filter(function (n) { return ['a_signer', 'signee', 'validee'].indexOf(n.statut) >= 0; });
    var liste = delAnnee.filter(function (n) { return vue.filtre === 'tous' || n.statut === vue.filtre; });
    var nbChoix = D.notes.filter(function (n) { return vue.choix[n.id] && exportable(n); }).length;
    var compte = function (s) { return delAnnee.filter(function (n) { return s === 'tous' || n.statut === s; }).length; };
    // Les anciennes étapes n'apparaissent que si une note y est encore
    var puces = ['tous'].concat(ETAPES).concat(ANCIENNES.filter(function (s) { return compte(s) > 0 || vue.filtre === s; }));
    var corb = D.notes.some(peutSupprimer);
    var h = '<div class="titre-vue"><h1>Notes de frais</h1></div>';
    h += '<div class="compteurs ndf-compteurs">' +
      '<div class="cpt"><b class="chiffre">' + esc(eur(somme(payees, 'total_ttc'))) + '</b><span>remboursé' + (an === 'toutes' ? '' : ' en ' + esc(an)) + '</span></div>' +
      '<div class="cpt"><b class="chiffre">' + esc(eur(somme(payees, 'part_flore'))) + '</b><span>dont part FLORE</span></div>' +
      '<div class="cpt"><b class="chiffre">' + esc(eur(somme(enCours, 'total_ttc'))) + '</b><span>à payer</span></div>' +
      '<div class="cpt"><b class="chiffre">' + delAnnee.length + '</b><span>note' + (delAnnee.length > 1 ? 's' : '') + (an === 'toutes' ? '' : ' en ' + esc(an)) + '</span></div>' +
      '</div>';
    h += '<div class="ndf-barre">' +
      '<div class="puces" role="group" aria-label="Filtrer par étape">' +
        puces.map(function (s) {
          return '<button type="button" class="puce' + (vue.filtre === s ? ' on' : '') + '" data-ndf-filtre="' + s + '" aria-pressed="' + (vue.filtre === s) + '">' +
            (s === 'tous' ? 'Toutes' : esc(STATUTS[s].t)) + ' <span class="mono">' + compte(s) + '</span></button>';
        }).join('') + '</div>' +
      '<div class="filtres ndf-filtres"><label class="sr" for="ndf-annee">Année</label><select id="ndf-annee">' +
        annees().concat(['toutes']).map(function (a) { return '<option value="' + a + '"' + (a === an ? ' selected' : '') + '>' + (a === 'toutes' ? 'Toutes les années' : a) + '</option>'; }).join('') + '</select>' +
        (nbChoix ? '<button type="button" class="btn sec" data-ndf="export-choix" title="' + esc(PENNYLANE) + '">Export Pennylane (' + nbChoix + ')</button>' : '') +
        '<a class="btn sec" href="' + BASE + '/reglages">Réglages</a>' +
        (d.ecriture ? '<a class="btn sec" href="' + BASE + '/importer">Importer une note signée</a><button type="button" class="btn lime" data-ndf="nouvelle">Nouvelle note</button>' : '') +
      '</div></div>';
    if (!d.ecriture) h += '<p class="msg info ndf-lecture">Lecture seule.</p>';
    if (!liste.length) {
      h += '<div class="vide">' + (D.notes.length ? 'Aucune note pour ce filtre.' : 'Aucune note de frais.') + '</div>';
    } else {
      var nbCol = corb ? 10 : 9;
      h += '<div class="tb"><table class="ndf-registre' + (corb ? ' ndf-avec-corb' : '') + '"><thead><tr>' +
        '<th class="ndf-c"><span class="sr">Choisir</span></th><th>Numéro</th><th>Établie le</th><th class="ndf-x">Période</th><th class="num">Total</th><th class="num ndf-x">Part FLORE</th><th>Étape</th><th class="ndf-x">Payée le</th><th class="ndf-x">Pennylane</th>' +
        (corb ? '<th class="ndf-corb-c"><span class="sr">Supprimer</span></th>' : '') +
        '</tr></thead><tbody>' + liste.map(function (n) {
          var conf = vue.supprimer === n.id;
          return '<tr class="cl' + (conf ? ' ndf-a-suppr' : '') + '" data-ndf-note="' + esc(n.numero) + '">' +
            '<td class="ndf-c">' + (exportable(n) ? '<input type="checkbox" data-ndf-choix="' + n.id + '"' + (vue.choix[n.id] ? ' checked' : '') + ' aria-label="Choisir ' + esc(n.numero) + ' pour l\'export">' : '') + '</td>' +
            '<td class="ndf-num"><b class="mono">' + esc(n.numero) + '</b>' + (n.origine === 'importee' ? ' <span class="tag">importée</span>' : '') + '<small class="ndf-tel doux">' + esc(n.periode || '') + '</small></td>' +
            '<td class="mono">' + esc(fd(n.etablie_le)) + '</td>' +
            '<td class="ndf-x ndf-periode">' + esc(n.periode || '') + '</td>' +
            '<td class="num">' + esc(eur(n.total_ttc)) + '</td>' +
            '<td class="num ndf-x">' + esc(eur(n.part_flore)) + '</td>' +
            '<td>' + pastille(n.statut) + '</td>' +
            '<td class="mono ndf-x">' + esc(fd(n.paye_le)) + '</td>' +
            '<td class="ndf-x">' + (n.pennylane_exporte_le ? '<span class="tag vert">exportée le ' + esc(fd(String(n.pennylane_exporte_le).slice(0, 10))) + '</span>' : exportable(n) ? '<span class="doux">à exporter</span>' : '') + '</td>' +
            (corb ? '<td class="ndf-corb-c">' + (peutSupprimer(n) ? boutonCorbeille('data-ndf-corbeille="' + n.id + '"', 'Supprimer ' + n.numero) : '') + '</td>' : '') +
            '</tr>' +
            (conf ? '<tr class="ndf-conf-ligne"><td colspan="' + nbCol + '"><div class="confirmer" role="alert">Supprimer ' + esc(n.numero) + ' et ses fichiers ?' +
              '<button type="button" class="btn rouge petit" data-ndf-suppr-ok="' + n.id + '">Supprimer</button><button type="button" class="btn sec petit" data-ndf="annuler-suppr">Annuler</button></div></td></tr>' : '');
        }).join('') + '</tbody></table></div>';
    }
    return h;
  }

  async function nouvelle(b) {
    if (b) b.disabled = true;
    try {
      var R = D.reglages || {}, an = new Date().getFullYear(), n = null;
      for (var essai = 0; essai < 3 && !n; essai++) {
        var num = await api.rpc('prochain_numero_ndf', { annee: an });
        var r = await api.client.from('notes_de_frais').insert({
          numero: num, etablie_le: aujourdhui(), demandeur_nom: R.demandeur_nom || null, demandeur_fonction: R.demandeur_fonction || null,
          demandeur_adresse: R.demandeur_adresse || null, demandeur_email: R.demandeur_email || null, validateur: R.validateur || null,
          iban_masque: masquer(ibanLocal()), ik_cv: R.ik_cv || 5, ik_electrique: !!R.ik_electrique, lignes: [], trajets: []
        }).select('*');
        if (r.error && r.error.code === '23505') continue;
        if (r.error) throw r.error;
        n = r.data[0];
      }
      if (!n) throw { code: '23505' };
      remplacer(n);
      location.hash = lienNote(n);
    } catch (e) { toast(erreurTexte(e)); if (b) b.disabled = false; }
  }

  // ---------------------------------------------------------------- Fiche d'une note
  async function ouvrirNote(n) {
    var meme = courante && courante.id === n.id;
    if (!meme) {
      courante = JSON.parse(JSON.stringify(n));
      courante.lignes = courante.lignes || []; courante.trajets = courante.trajets || []; courante.justificatifs = courante.justificatifs || [];
      sigNote = { id: n.id, demandeur: null, validation: null }; fichiersNote = []; vue.confirmer = null; vue.justifArme = null;
    }
    $('#ndf-vue').innerHTML = fiche();
    brancherFiche();
    if (!meme) {
      fichiersNote = await listerFichiers(n.id);
      if (!courante || courante.id !== n.id) return;
      majActions();
    }
    planifierApercu(0);
  }
  function fermerNote() {
    courante = null; sigNote = { id: null, demandeur: null, validation: null }; fichiersNote = []; vue.justifArme = null;
    clearTimeout(apercu.minuterie); if (apercu.url) { URL.revokeObjectURL(apercu.url); apercu.url = null; }
  }
  function champ(id, lib, valeur, attrs, large) {
    return '<div class="champ' + (large ? ' large' : '') + '"><label for="' + id + '">' + lib + '</label><input id="' + id + '" value="' + esc(valeur == null ? '' : valeur) + '"' + (attrs || '') + '></div>';
  }
  function options(liste, val) {
    var l = liste.indexOf(val) < 0 && val ? liste.concat([val]) : liste;
    return l.map(function (v) { return '<option' + (v === val ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('');
  }
  function fiche() {
    var n = courante, d = droits(), mod = modifiable(n), ro = mod ? '' : ' disabled';
    var idx = Math.max(0, ETAPES.indexOf(n.statut));
    var h = '<div class="st-tete ndf-tete">' +
      '<a class="lien st-retour" href="' + BASE + '">← Registre</a>' +
      '<div class="ndf-tete-l"><h1 class="mono">' + esc(n.numero) + '</h1>' + pastille(n.statut) + (n.origine === 'importee' ? '<span class="tag">importée</span>' : '') +
      '<span class="ndf-etat doux" id="ndf-etat" role="status">' + (d.ecriture ? (figee(n) ? 'Contenu figé' : '') : 'Lecture seule') + '</span>' +
      (peutSupprimer(n) ? '<button type="button" class="btn sec petit ndf-suppr-note" data-ndf="demande-supprimer">' + CORBEILLE + 'Supprimer</button>' : '') + '</div>' +
      '<div id="ndf-tete-conf">' + teteConf() + '</div>' +
      '<ol class="ndf-etapes" aria-label="Étapes">' + ETAPES.map(function (s, i) {
        return '<li class="' + (i < idx ? 'fait' : i === idx ? 'ici' : '') + '"' + (i === idx ? ' aria-current="step"' : '') + '>' + esc(STATUTS[s].t) + '</li>';
      }).join('') + '</ol></div>';
    h += '<div class="ndf-fiche"><div class="ndf-form">';
    // Étape en cours et documents : en haut, l'action principale toujours visible
    h += '<div class="bloc ndf-actions-bloc" id="ndf-actions">' + blocActions() + '</div>';
    h += '<div class="bloc"><h3>Note</h3><div class="form">' +
      champ('ndf-numero', 'Numéro', n.numero, ' data-f="numero" autocomplete="off"' + (mod && n.statut === 'brouillon' ? '' : ' disabled')) +
      champ('ndf-etablie', 'Établie le', n.etablie_le, ' type="date" data-f="etablie_le"' + ro) +
      champ('ndf-periode', 'Période ou événement', n.periode, ' data-f="periode" placeholder="Ex. : novembre 2026"' + ro, true) +
      '</div></div>';
    var ibanAilleurs = n.iban_masque && !ibanDeLaNote(n);
    h += '<div class="bloc"><h3>Demandeur</h3><div class="form">' +
      champ('ndf-dnom', 'Nom et prénom', n.demandeur_nom, ' data-f="demandeur_nom"' + ro) +
      champ('ndf-dfonction', 'Fonction', n.demandeur_fonction, ' data-f="demandeur_fonction"' + ro) +
      champ('ndf-dadresse', 'Adresse', n.demandeur_adresse, ' data-f="demandeur_adresse"' + ro) +
      champ('ndf-demail', 'E-mail', n.demandeur_email, ' type="email" data-f="demandeur_email"' + ro) +
      '<div class="champ"><label for="ndf-iban">IBAN <small class="doux">reste sur cet appareil</small></label><input id="ndf-iban" autocomplete="off" spellcheck="false" placeholder="' + esc(ibanAilleurs ? n.iban_masque : 'FR76 …') + '" value="' + esc(ibanGroupes(ibanDeLaNote(n))) + '"' + (mod ? '' : ' disabled') + '>' +
        (ibanAilleurs ? '<small class="ndf-note-champ">Note enregistrée avec <span class="mono">' + esc(n.iban_masque) + '</span>, absent de cet appareil.</small>' : '') + '</div>' +
      champ('ndf-valid', 'Validation par', n.validateur, ' data-f="validateur"' + ro) +
      '</div></div>';
    h += '<div class="bloc"><h3>Dépenses <small>une ligne par justificatif</small></h3>' +
      '<div id="ndf-lignes">' + tableLignes() + '</div>' +
      (mod ? '<div class="actions ndf-sous-actions"><button type="button" class="btn sec petit" data-ndf="ajout-ligne">Ajouter une dépense</button>' +
        '<label class="case-cocher"><input type="checkbox" data-f="tva"' + (n.tva ? ' checked' : '') + '> Afficher la TVA</label></div>' : '') +
      '</div>';
    h += '<div class="bloc"><h3>Trajets en voiture <small id="ndf-taux"></small></h3>' +
      '<div class="form ndf-bareme"><div class="champ"><label for="ndf-cv">Puissance fiscale</label><select id="ndf-cv" data-f="ik_cv"' + ro + '>' +
        [3, 4, 5, 6, 7].map(function (v) { return '<option value="' + v + '"' + (Number(n.ik_cv) === v ? ' selected' : '') + '>' + (v === 3 ? '3 CV et moins' : v === 7 ? '7 CV et plus' : v + ' CV') + '</option>'; }).join('') + '</select></div>' +
        '<label class="case-cocher ndf-elec"><input type="checkbox" data-f="ik_electrique"' + (n.ik_electrique ? ' checked' : '') + ro + '> Électrique (+20 %)</label></div>' +
      '<div id="ndf-trajets">' + tableTrajets() + '</div>' +
      (mod ? '<div class="actions ndf-sous-actions"><button type="button" class="btn sec petit" data-ndf="ajout-trajet">Ajouter un trajet</button></div>' : '') +
      '</div>';
    h += '<div class="bloc"><h3>Total</h3><div id="ndf-totaux"></div></div>';
    h += '<div class="bloc"><h3><label for="ndf-explication">Explication</label></h3><div class="champ">' +
      '<textarea id="ndf-explication" data-f="explication" rows="3" placeholder="Ex. : rendez-vous partenaires pour FLORE 2027"' + ro + '>' + esc(n.explication || '') + '</textarea></div></div>';
    h += '<div class="bloc" id="ndf-justifs">' + blocJustificatifs() + '</div>';
    h += '</div>';
    h += '<aside class="ndf-apercu" aria-label="Aperçu du PDF"><div class="part-barre"><b>Aperçu du PDF</b><span class="doux">IBAN masqué</span>' +
      '<button type="button" class="lien ndf-apercu-ouvrir" data-ndf="apercu-onglet">Voir en grand</button>' +
      '<button type="button" class="btn sec petit ndf-apercu-bascule" data-ndf="apercu-bascule" aria-expanded="' + (apercuOuvert() ? 'true' : 'false') + '">' + (apercuOuvert() ? 'Masquer' : 'Afficher') + '</button></div>' +
      '<div class="ndf-apercu-corps' + (apercuOuvert() ? '' : ' cache') + '"><iframe id="ndf-cadre" class="ndf-cadre" title="Aperçu du PDF de la note"></iframe></div></aside>';
    h += '</div>';
    return h;
  }
  function teteConf() {
    if (vue.confirmer !== 'supprimer' || !courante) return '';
    return '<div class="confirmer ndf-tete-conf" role="alert">Supprimer ' + esc(courante.numero) + ' et ses fichiers ?' +
      '<button type="button" class="btn rouge petit" data-ndf="supprimer">Supprimer</button><button type="button" class="btn sec petit" data-ndf="annuler">Annuler</button></div>';
  }
  function majTeteConf() { var z = $('#ndf-tete-conf'); if (z) z.innerHTML = teteConf(); }
  function apercuOuvert() { return vue.apercuOuvert !== null ? vue.apercuOuvert : window.innerWidth >= 1200; }
  function tableLignes() {
    var n = courante, mod = modifiable(n), ro = mod ? '' : ' disabled';
    if (!n.lignes.length) return '<div class="vide ndf-vide">Aucune dépense.</div>';
    return '<div class="tb"><table class="ndf-lignes' + (n.tva ? ' ndf-avec-tva' : '') + '"><thead><tr><th>Justif.</th><th>Date</th><th>Fournisseur</th><th>Motif pour l\'association</th><th>Projet</th><th>Catégorie</th>' +
      (n.tva ? '<th class="num">TVA</th>' : '') + '<th class="num">Montant TTC</th>' + (mod ? '<th class="ndf-suppr"><span class="sr">Supprimer</span></th>' : '') + '</tr></thead><tbody>' +
      n.lignes.map(function (l, k) {
        var j = (n.justificatifs || [])[k];
        return '<tr>' +
          '<td class="ndf-j" data-lib="Justif."><b>J' + (k + 1) + '</b>' + (j ? '<i class="ndf-pt ok" title="Justificatif joint"></i>' : '<i class="ndf-pt" title="Justificatif manquant"></i>') + '</td>' +
          '<td data-lib="Date" class="ndf-c-date"><input type="date" data-l="' + k + ':date" value="' + esc(l.date || '') + '" aria-label="Date de J' + (k + 1) + '"' + ro + '></td>' +
          '<td data-lib="Fournisseur" class="ndf-c-four"><input data-l="' + k + ':four" value="' + esc(l.four || '') + '" placeholder="Ex. : SNCF" aria-label="Fournisseur de J' + (k + 1) + '"' + ro + '></td>' +
          '<td data-lib="Motif" class="ndf-motif ndf-c-motif"><input data-l="' + k + ':motif" value="' + esc(l.motif || '') + '" placeholder="Pourquoi pour l\'association ?" aria-label="Motif de J' + (k + 1) + '"' + ro + '></td>' +
          '<td data-lib="Projet" class="ndf-c-projet"><select data-l="' + k + ':projet" aria-label="Projet de J' + (k + 1) + '"' + ro + '>' + options(PROJETS, l.projet) + '</select></td>' +
          '<td data-lib="Catégorie" class="ndf-c-cat"><select data-l="' + k + ':cat" aria-label="Catégorie de J' + (k + 1) + '"' + ro + '>' + options(CATS, l.cat) + '</select></td>' +
          (n.tva ? '<td data-lib="TVA" class="num ndf-c-tva"><input type="number" step="0.01" min="0" inputmode="decimal" data-l="' + k + ':tva" value="' + (l.tva || '') + '" placeholder="0,00" aria-label="TVA de J' + (k + 1) + '"' + ro + '></td>' : '') +
          '<td data-lib="Montant TTC" class="num ndf-c-ttc"><input type="number" step="0.01" min="0" inputmode="decimal" data-l="' + k + ':ttc" value="' + (l.ttc || '') + '" placeholder="0,00" aria-label="Montant TTC de J' + (k + 1) + '"' + ro + '></td>' +
          (mod ? '<td class="ndf-suppr">' + boutonCorbeille('data-ndf-suppr-ligne="' + k + '"', 'Supprimer la dépense J' + (k + 1)) + '</td>' : '') +
          '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function tableTrajets() {
    var n = courante, mod = modifiable(n), ro = mod ? '' : ' disabled';
    if (!n.trajets.length) return '<div class="vide ndf-vide">Aucun trajet.</div>';
    return '<div class="tb"><table class="ndf-lignes ndf-trajets"><thead><tr><th>Date</th><th>Trajet aller-retour</th><th>Motif</th><th>Projet</th><th class="num">Km</th><th class="num">Indemnité</th>' + (mod ? '<th class="ndf-suppr"><span class="sr">Supprimer</span></th>' : '') + '</tr></thead><tbody>' +
      n.trajets.map(function (t, k) {
        return '<tr>' +
          '<td data-lib="Date" class="ndf-c-date"><input type="date" data-t="' + k + ':date" value="' + esc(t.date || '') + '" aria-label="Date du trajet"' + ro + '></td>' +
          '<td data-lib="Trajet" class="ndf-c-trajet"><input data-t="' + k + ':trajet" value="' + esc(t.trajet || '') + '" placeholder="Ville A vers ville B" aria-label="Trajet"' + ro + '></td>' +
          '<td data-lib="Motif" class="ndf-motif ndf-c-motif"><input data-t="' + k + ':motif" value="' + esc(t.motif || '') + '" aria-label="Motif du trajet"' + ro + '></td>' +
          '<td data-lib="Projet" class="ndf-c-projet"><select data-t="' + k + ':projet" aria-label="Projet du trajet"' + ro + '>' + options(PROJETS, t.projet) + '</select></td>' +
          '<td data-lib="Km" class="num ndf-c-km"><input type="number" step="1" min="0" inputmode="numeric" data-t="' + k + ':km" value="' + (t.km || '') + '" aria-label="Kilomètres"' + ro + '></td>' +
          '<td data-lib="Indemnité" class="num mono ndf-c-ik" data-ik="' + k + '">' + esc(eur(ikDe(n, t))) + '</td>' +
          (mod ? '<td class="ndf-suppr">' + boutonCorbeille('data-ndf-suppr-trajet="' + k + '"', 'Supprimer le trajet') + '</td>' : '') +
          '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function majTotaux() {
    var n = courante, t = montants(n);
    var z = $('#ndf-totaux'); if (!z) return;
    var l = [['Dépenses (' + n.lignes.length + ')', t.frais]];
    if (n.tva) l.push(['dont TVA récupérable', t.tva]);
    if (n.trajets.length) l.push(['Indemnités kilométriques (' + t.km + ' km)', t.ik]);
    if (n.origine === 'importee' && !n.lignes.length && !n.trajets.length) l = [];
    z.innerHTML = '<dl class="ndf-tot">' + l.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd class="mono">' + esc(eur(x[1])) + '</dd></div>'; }).join('') +
      '<div><dt>Part FLORE</dt><dd class="mono">' + esc(eur(t.flore)) + '</dd></div>' +
      '<div><dt>Part association</dt><dd class="mono">' + esc(eur(t.asso)) + '</dd></div>' +
      '<div class="ndf-total"><dt>Total à rembourser</dt><dd class="mono">' + esc(eur(t.total)) + '</dd></div></dl>' +
      (Object.keys(t.par).length > 1 ? '<div class="ndf-parts">' + PROJETS.filter(function (p) { return t.par[p]; }).map(function (p) { return '<span class="tag">' + esc(p) + ' : ' + esc(eur(t.par[p])) + '</span>'; }).join('') + '</div>' : '');
    var tx = $('#ndf-taux');
    if (tx) tx.textContent = taux(n).toFixed(3).replace('.', ',') + ' € par km';
    var rs = $('#ndf-resume-total'); if (rs) rs.textContent = eur(t.total);
    document.querySelectorAll('[data-ik]').forEach(function (e) { var tr = n.trajets[Number(e.getAttribute('data-ik'))]; if (tr) e.textContent = eur(ikDe(n, tr)); });
  }
  function blocJustificatifs() {
    var n = courante, ecr = droits().ecriture, js = n.justificatifs || [], fixes = signee(n);
    var manque = n.lignes.length - js.length;
    return '<h3>Justificatifs <small>' + (fixes ? 'la note signée ne change pas, on ajoute à la suite' : 'dans l\'ordre des dépenses') + '</small></h3>' +
      (js.length ? '<ol class="ndf-justifs">' + js.map(function (j, k) {
        var arme = vue.justifArme === k;
        return '<li><b class="mono">' + esc(j.code) + '</b><span class="ndf-jt">' + esc(j.titre || '') + ' <small class="doux">' + (j.type_mime === 'application/pdf' ? 'PDF' : 'photo') + (n.lignes[k] ? ' · ' + esc(n.lignes[k].four || n.lignes[k].motif || '') : '') + '</small></span>' +
          '<span class="ndf-ja"><button type="button" class="btn sec petit" data-ndf-voir="' + k + '">Voir</button>' +
          (ecr && !fixes ? '<button type="button" class="btn sec petit" data-ndf-monter="' + k + '"' + (k === 0 ? ' disabled' : '') + ' aria-label="Monter ' + esc(j.code) + '" title="Monter">↑</button>' +
            (arme ? '<button type="button" class="btn rouge petit" data-ndf-retirer="' + k + '">Supprimer ' + esc(j.code) + '</button>'
              : boutonCorbeille('data-ndf-armer="' + k + '"', 'Supprimer ' + j.code)) : '') + '</span></li>';
      }).join('') + '</ol>' : '<div class="vide ndf-vide">Aucun justificatif.</div>') +
      (manque > 0 ? '<p class="ndf-alerte">' + manque + ' dépense' + (manque > 1 ? 's' : '') + ' sans justificatif.</p>' : manque < 0 && !fixes ? '<p class="ndf-alerte">Plus de justificatifs que de dépenses.</p>' : '') +
      (ecr ? '<div class="actions ndf-sous-actions"><label class="btn sec petit ndf-fichier">Ajouter des justificatifs<input type="file" id="ndf-ajout-justif" accept="application/pdf,image/jpeg,image/png,image/heic,image/heif,.pdf,.jpg,.jpeg,.png,.heic,.heif" multiple></label><span class="doux" id="ndf-justif-etat" role="status"></span></div>' : '');
  }
  // Vignettes des signatures : data-ndf-sig (celles de la note) ou data-ndf-sigreg (celles des réglages)
  function figureSig(attr, qui, legende) {
    return '<figure><img alt="Signature ' + (qui === 'demandeur' ? 'du demandeur' : 'de la validation') + '" ' + attr + '="' + qui + '"><figcaption>' + legende + '</figcaption></figure>';
  }
  function blocActions() {
    var n = courante, d = droits(), h = '', t = montants(n);
    var aSigner = n.origine === 'creee' && ['brouillon', 'a_signer', 'signee'].indexOf(n.statut) >= 0;
    var aExporter = (n.statut === 'payee' || n.statut === 'archivee') && !n.pennylane_exporte_le;
    var limeExport = d.ecriture && n.statut === 'payee' && !n.pennylane_exporte_le;
    h += '<div class="ndf-etape ndf-etape-principale">';
    if (aSigner) {
      var manque = n.lignes.length - (n.justificatifs || []).length;
      h += '<div class="ndf-resume"><span>À rembourser</span><b class="mono" id="ndf-resume-total">' + esc(eur(t.total)) + '</b></div>' +
        '<div class="ndf-sigs">' + figureSig('data-ndf-sigreg', 'demandeur', esc(n.demandeur_nom || 'Demandeur')) +
        figureSig('data-ndf-sigreg', 'validation', esc(n.validateur || 'Validation')) + '</div>';
      if (d.ecriture) {
        h += '<div class="actions ndf-action-p">' + (manque > 0 ? '<span class="ndf-alerte">' + manque + ' sans justificatif</span>' : '') +
          '<button type="button" class="btn lime" data-ndf="signer-valider">Signer et valider</button></div>';
      }
    } else if (n.statut === 'validee') {
      h += '<div class="ndf-resume"><span>À rembourser</span><b class="mono">' + esc(eur(t.total)) + '</b></div>' + sigsDeLaNote(n);
      if (d.ecriture) {
        h += '<div class="actions ndf-action-p"><label class="champ ndf-date"><span>Payée le</span><input type="date" id="ndf-paye-le" value="' + aujourdhui() + '"></label>' +
          '<label class="champ ndf-ref"><span>Référence du virement</span><input id="ndf-ref" value="' + esc(n.reference_virement || n.numero) + '"></label>' +
          '<button type="button" class="btn lime" data-ndf="payee">Marquer payée</button></div>';
      }
    } else {
      h += '<div class="ndf-resume"><span>' + (n.statut === 'payee' || n.statut === 'archivee' ? 'Remboursé' : 'Total') + '</span><b class="mono">' + esc(eur(t.total)) + '</b>' +
        (n.paye_le ? '<span class="doux">le ' + esc(fd(n.paye_le)) + (n.reference_virement ? ', réf. <span class="mono">' + esc(n.reference_virement) + '</span>' : '') + '</span>' : '') + '</div>' +
        (n.origine === 'creee' ? sigsDeLaNote(n) : '');
      if (d.ecriture && n.origine === 'importee') {
        h += '<div class="actions ndf-action-p"><a class="btn sec" href="' + BASE + '/importer?numero=' + encodeURIComponent(n.numero) + '">Compléter la fiche</a>' +
          (n.statut === 'payee' ? '<button type="button" class="btn sec" data-ndf="archivee">Archiver</button>' : '') + '</div>';
      } else if (d.ecriture && n.statut === 'payee') {
        h += '<div class="actions ndf-action-p"><button type="button" class="btn sec" data-ndf="archivee">Archiver</button></div>';
      }
    }
    h += '</div>';
    // Documents
    h += '<div class="ndf-etape ndf-docs"><div class="actions">' +
      '<button type="button" class="btn sec petit" data-ndf="pdf-archive">PDF de la note</button>' +
      (exportable(n) ? '<button type="button" class="btn sec petit" data-ndf="pdf-complet">PDF pour Pennylane (note + justificatifs)</button>' : '') +
      (ibanDeLaNote(n) ? '<button type="button" class="btn sec petit" data-ndf="pdf-iban">PDF avec IBAN complet (cet appareil)</button>' : '') +
      (exportable(n) ? '<button type="button" class="btn ' + (limeExport ? 'lime' : 'sec petit') + '" data-ndf="pennylane" title="' + esc(PENNYLANE) + '">Export Pennylane</button>' : '') +
      (n.pennylane_exporte_le ? '<span class="tag vert">exportée le ' + esc(fd(String(n.pennylane_exporte_le).slice(0, 10))) + '</span>' : aExporter ? '<span class="doux">à exporter</span>' : '') +
      '</div></div>';
    // Correction d'une note signée
    // Validée pas encore payée ni exportée : seul chemin pour la corriger ou la supprimer
    var peutRouvrir = d.ecriture && n.origine === 'creee' && (n.statut === 'signee' || n.statut === 'validee') && !verrouillee(n);
    if (peutRouvrir) {
      h += '<div class="ndf-etape ndf-rouvrir">' + (vue.confirmer === 'brouillon'
        ? '<div class="confirmer" role="alert">Repasser en brouillon retire les signatures et les dates. <button type="button" class="btn rouge petit" data-ndf="brouillon">Repasser en brouillon</button><button type="button" class="btn sec petit" data-ndf="annuler">Annuler</button></div>'
        : '<button type="button" class="lien" data-ndf="demande-brouillon">Corriger la note (repasser en brouillon)</button>') + '</div>';
    }
    return h;
  }
  function sigsDeLaNote(n) {
    var a = fichiersNote.indexOf('signature-demandeur.png') >= 0, b = fichiersNote.indexOf('signature-validation.png') >= 0;
    if (!a && !b) return '';
    return '<div class="ndf-sigs">' +
      (a ? figureSig('data-ndf-sig', 'demandeur', esc(n.demandeur_nom || 'Demandeur') + ' · ' + esc(fd(n.signe_le))) : '') +
      (b ? figureSig('data-ndf-sig', 'validation', esc(n.validateur || 'Validation') + ' · ' + esc(fd(n.valide_le))) : '') + '</div>';
  }
  function majActions() { var z = $('#ndf-actions'); if (z) { z.innerHTML = blocActions(); chargerVignettes(); } }
  function majJustifs() { var z = $('#ndf-justifs'); if (z) z.innerHTML = blocJustificatifs(); var l = $('#ndf-lignes'); if (l) l.innerHTML = tableLignes(); majActions(); }
  function chargerVignettes() {
    document.querySelectorAll('img[data-ndf-sig], img[data-ndf-sigreg]').forEach(function (img) {
      if (img.dataset.pret) return; img.dataset.pret = '1';
      var qui = img.getAttribute('data-ndf-sig') || img.getAttribute('data-ndf-sigreg');
      var p = img.hasAttribute('data-ndf-sig') ? (courante ? signatureDeLaNote(courante, qui) : Promise.resolve(null)) : signatureReglages(qui);
      p.then(function (d) {
        if (d) { img.src = d; return; }
        var f = img.closest('figure'); if (f) f.classList.add('ndf-sig-manque');
        img.alt = '';
        if (img.hasAttribute('data-ndf-sigreg')) img.insertAdjacentHTML('afterend', '<span class="ndf-alerte">Absente des <a href="' + BASE + '/reglages">réglages</a></span>');
      });
    });
  }
  function brancherFiche() { majTotaux(); chargerVignettes(); }

  // ---------------------------------------------------------------- Enregistrement automatique
  function charge(n) {
    var t = totaux(n), o = {};
    if (!(n.origine === 'importee' && !n.lignes.length && !n.trajets.length)) { n.total_ttc = t.total; n.part_flore = t.flore; n.part_asso = t.asso; }
    CHAMPS.forEach(function (k) { o[k] = n[k] === '' ? null : n[k]; });
    o.ik_cv = Number(o.ik_cv) || 5;
    return o;
  }
  function etat(t) { var e = $('#ndf-etat'); if (e) e.textContent = t; }
  function planifier() {
    if (!courante || !modifiable(courante)) return;
    envoi.attente = true; etat('Modifications en cours…');
    clearTimeout(envoi.minuterie);
    envoi.minuterie = setTimeout(vider, 700);
    planifierApercu();
  }
  async function vider() {
    clearTimeout(envoi.minuterie);
    var n = courante;
    if (envoi.promesse) await envoi.promesse;
    if (!envoi.attente || !n || !modifiable(n)) return;
    envoi.attente = false;
    var corps = charge(n);
    if (RE_IBAN.test(JSON.stringify(corps))) { envoi.echec = true; etat('Non enregistré : un IBAN ne s\'écrit que dans le champ IBAN.'); return; }
    envoi.promesse = (async function () {
      try {
        var r = await api.client.from('notes_de_frais').update(corps).eq('id', n.id).select('*');
        if (r.error) throw r.error;
        if (!r.data || !r.data.length) throw { code: '42501' };
        var neuf = r.data[0]; remplacer(neuf);
        if (courante && courante.id === neuf.id) {
          courante.maj_le = neuf.maj_le;
          if (neuf.numero !== route() && route() !== null) history.replaceState(null, '', FLORE_ROUTE.lien(lienNote(neuf)));
        }
        envoi.echec = false;
        etat('Enregistré à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
      } catch (e) { envoi.echec = true; etat('Non enregistré : ' + erreurTexte(e)); }
    })();
    await envoi.promesse; envoi.promesse = null;
  }

  // ---------------------------------------------------------------- Aperçu
  function planifierApercu(delai) {
    clearTimeout(apercu.minuterie);
    if (!courante || !apercuOuvert()) return;
    apercu.minuterie = setTimeout(rafraichirApercu, delai == null ? 1200 : delai);
  }
  async function rafraichirApercu() {
    var cadre = $('#ndf-cadre'); if (!cadre || !courante) return;
    var j = ++apercu.jeton;
    try {
      var b = (courante.origine === 'importee' && pdfFourni(courante)) ? await lireFichier(courante.pdf_chemin) : await pdfNote(courante, false);
      if (j !== apercu.jeton || !$('#ndf-cadre')) return;
      if (apercu.url) URL.revokeObjectURL(apercu.url);
      apercu.url = URL.createObjectURL(b);
      $('#ndf-cadre').src = apercu.url + '#toolbar=0&navpanes=0&view=FitH';
    } catch (e) { /* aperçu indisponible (hors ligne) : le formulaire reste utilisable */ }
  }

  // ---------------------------------------------------------------- Étapes
  // « Signer et valider » : copie les deux signatures des réglages dans le dossier de la note, date la note du jour
  // (signe_le et valide_le) et la passe en validée. Le trigger droits.ndf_avant n'impose aucun ordre d'étapes : un brouillon
  // passe en validée d'une seule mise à jour (son contenu n'est figé qu'à partir de « signee »).
  async function signerEtValider(b) {
    var n = courante;
    if (!(montants(n).total > 0)) { toast('Ajoutez au moins une dépense ou un trajet.'); return; }
    b.disabled = true;
    try {
      await vider();
      if (envoi.echec) throw new Error('La note n\'est pas enregistrée : corrigez-la avant de la signer.');
      var quis = ['demandeur', 'validation'];
      var blobs = await Promise.all(quis.map(function (q) { return lireFichier(SIGS[q]).catch(function () { return null; }); }));
      if (!blobs[0] || !blobs[1]) throw new Error('Signature ' + (blobs[0] ? 'de la validation' : 'du demandeur') + ' absente des réglages.');
      for (var i = 0; i < quis.length; i++) {
        var nom = 'signature-' + quis[i] + '.png';
        await envoyerFichier('ndf/' + n.id + '/' + nom, blobs[i], 'image/png', true);
        if (fichiersNote.indexOf(nom) < 0) fichiersNote.push(nom);
      }
      sigNote = { id: n.id, demandeur: await blobVersData(blobs[0]), validation: await blobVersData(blobs[1]) };
      var jour = aujourdhui();
      var m = await maj(n.id, { statut: 'validee', signe_le: jour, valide_le: jour });
      m = await archiverPdf(m);
      apres(m, n.numero + ' signée et validée.');
    } catch (e) { toast(e && e.message && !e.code ? e.message : erreurTexte(e)); b.disabled = false; }
  }
  async function etapePayee(b) {
    var n = courante; b.disabled = true;
    try {
      var m = await maj(n.id, { statut: 'payee', paye_le: ($('#ndf-paye-le') || {}).value || aujourdhui(), reference_virement: ($('#ndf-ref') || {}).value || n.numero });
      m = await archiverPdf(m);
      apres(m, n.numero + ' payée.');
    } catch (e) { toast(erreurTexte(e)); b.disabled = false; }
  }
  async function etapeSimple(b, champs, message) {
    b.disabled = true;
    try { await vider(); apres(await maj(courante.id, champs), message); }
    catch (e) { toast(erreurTexte(e)); b.disabled = false; }
  }
  // Retour en brouillon : le trigger efface les dates ; les signatures et le PDF archivé de la note sont retirés
  async function repasserBrouillon(b) {
    var n = courante; b.disabled = true;
    try {
      var champs = { statut: 'brouillon' };
      if (!pdfFourni(n)) champs.pdf_chemin = null;
      var m = await maj(n.id, champs);
      var anciens = fichiersNote.filter(function (x) { return /^(signature-(demandeur|validation)\.png|note\.pdf)$/.test(x); });
      await supprimerFichiers(anciens.map(function (x) { return 'ndf/' + n.id + '/' + x; })).catch(function () {});
      fichiersNote = fichiersNote.filter(function (x) { return anciens.indexOf(x) < 0; });
      sigNote = { id: n.id, demandeur: null, validation: null };
      apres(m, n.numero + ' repassée en brouillon.');
    } catch (e) { toast(erreurTexte(e)); b.disabled = false; }
  }
  function apres(m, message) {
    courante = Object.assign(courante, m);
    vue.confirmer = null;
    $('#ndf-vue').innerHTML = fiche(); brancherFiche(); planifierApercu(0);
    if (message) toast(message);
  }
  // Supprime la note et tout son dossier ndf/<id>/ (signatures, PDF, justificatifs)
  async function supprimerNote(id, b) {
    var n = D.notes.find(function (x) { return x.id === id; }) || (courante && courante.id === id ? courante : null);
    if (!n) return;
    if (b) b.disabled = true;
    try {
      var noms = await listerFichiers(n.id);
      var r = await api.client.from('notes_de_frais').delete().eq('id', n.id).select('id');
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw { code: '42501' };
      await supprimerFichiers(noms.map(function (x) { return 'ndf/' + n.id + '/' + x; })).catch(function () {});
      D.notes = D.notes.filter(function (x) { return x.id !== n.id; });
      delete vue.choix[n.id]; delete listes[n.id];
      vue.supprimer = null; vue.confirmer = null;
      toast(n.numero + ' supprimée');
      if (courante && courante.id === n.id) { envoi.attente = false; fermerNote(); location.hash = BASE; }
      else rendre();
    } catch (e) { toast(erreurTexte(e)); if (b) b.disabled = false; }
  }
  // Recherche grossière d'un IBAN en clair dans un PDF (texte non compressé) ; la case à cocher reste la vraie garde
  async function contientIban(blob) {
    try { var t = await blob.slice(0, 4 * 1048576).text(); return RE_IBAN.test(t.replace(/\s+/g, ' ')); } catch (e) { return false; }
  }

  // ---------------------------------------------------------------- Justificatifs
  // Photo HEIC que heic2any n'a pas convertie : le navigateur la lit peut-être lui-même (Safari) ; JPEG par un canevas
  async function heicParLeNavigateur(blob) {
    try {
      var bmp = await createImageBitmap(blob), cote = 2000, r = Math.min(1, cote / Math.max(bmp.width, bmp.height));
      var c = document.createElement('canvas'); c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      var j = await new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', 0.88); });
      return j ? { blob: j, type: 'image/jpeg', ext: 'jpg' } : null;
    } catch (e) { return null; }
  }
  async function ajouterJustificatifs(input) {
    var fichiers = Array.from(input.files || []), n = courante, e = $('#ndf-justif-etat');
    input.value = '';
    for (var i = 0; i < fichiers.length; i++) {
      var f = fichiers[i];
      if (e) e.textContent = 'Préparation de ' + f.name + '…';
      try {
        var p = await window.FLORE_FICHIERS.preparer(f, 'justificatif');
        if (p.type === 'image/heic') p = (await heicParLeNavigateur(p.blob)) || p;
        if (['application/pdf', 'image/jpeg', 'image/png'].indexOf(p.type) < 0) throw new Error(p.type === 'image/heic' ? 'Photo HEIC illisible sur ce navigateur : envoyez-la en JPEG.' : 'Format non accepté. Envoyez un PDF ou une photo (JPG, PNG ou HEIC).');
        var ch = 'ndf/' + n.id + '/' + window.FLORE_FICHIERS.nomFichier(f.name, p.ext);
        if (e) e.textContent = 'Envoi de ' + f.name + '…';
        await envoyerFichier(ch, p.blob, p.type, false);
        var liste = (courante.justificatifs || []).concat([{ code: 'J' + ((courante.justificatifs || []).length + 1), titre: String(f.name || 'Justificatif').replace(/\.[^.]+$/, '').slice(0, 200), chemin: ch, type_mime: p.type }]);
        try { var m = await maj(n.id, { justificatifs: liste }); courante.justificatifs = m.justificatifs; }
        catch (x) { await supprimerFichiers([ch]).catch(function () {}); throw x; }
      } catch (x) { toast(x && x.message && !x.code ? x.message : erreurTexte(x)); }
    }
    if (e) e.textContent = '';
    majJustifs();
  }
  function renumeroter(liste) { return liste.map(function (j, k) { return { code: 'J' + (k + 1), titre: j.titre, chemin: j.chemin, type_mime: j.type_mime }; }); }
  async function changerJustifs(liste, retire) {
    try {
      var m = await maj(courante.id, { justificatifs: renumeroter(liste) });
      courante.justificatifs = m.justificatifs;
      if (retire) await supprimerFichiers([retire]).catch(function () {});
      majJustifs();
    } catch (x) { toast(erreurTexte(x)); }
  }

  // ---------------------------------------------------------------- Importer une note signée
  function paramsHash() { var q = FLORE_ROUTE.hash().split('?')[1] || ''; var o = {}; q.split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) o[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); }); return o; }
  function vueImport() {
    var d = droits(), R = D.reglages || {}, p = paramsHash();
    var ex = p.numero ? D.notes.find(function (n) { return n.numero === p.numero; }) : null;
    if (!d.ecriture) return '<div class="titre-vue"><h1>Importer une note signée</h1></div><div class="vide">Lecture seule : l\'import demande l\'écriture en compta. <a href="' + BASE + '">Retour au registre</a></div>';
    var v = function (k, def) { return ex && ex[k] != null ? ex[k] : (def == null ? '' : def); };
    return '<div class="titre-vue"><h1>Importer une note signée</h1><p><a href="' + BASE + '">← Registre</a></p></div>' +
      '<form class="bloc ndf-import" id="ndf-import" novalidate><h3>La note</h3><div class="form">' +
      champ('imp-numero', 'Numéro (NDF-AAAA-NNN)', v('numero'), ' required placeholder="NDF-2026-001" autocomplete="off" list="ndf-numeros"') +
      '<datalist id="ndf-numeros">' + D.notes.map(function (n) { return '<option value="' + esc(n.numero) + '">'; }).join('') + '</datalist>' +
      champ('imp-etablie', 'Établie le', v('etablie_le', aujourdhui()), ' type="date"') +
      champ('imp-periode', 'Période ou événement', v('periode'), '', true) +
      champ('imp-nom', 'Demandeur', v('demandeur_nom', R.demandeur_nom), '') +
      champ('imp-fonction', 'Fonction', v('demandeur_fonction', R.demandeur_fonction), '') +
      champ('imp-total', 'Total TTC remboursé (€)', v('total_ttc'), ' type="number" step="0.01" min="0" inputmode="decimal" required') +
      champ('imp-flore', 'dont part FLORE (€)', v('part_flore', 0), ' type="number" step="0.01" min="0" inputmode="decimal"') +
      '<div class="champ"><label for="imp-statut">Étape</label><select id="imp-statut">' + ['signee', 'validee', 'payee', 'archivee'].map(function (s) { return '<option value="' + s + '"' + (v('statut', 'payee') === s ? ' selected' : '') + '>' + STATUTS[s].t + '</option>'; }).join('') + '</select></div>' +
      champ('imp-signe', 'Signée le', v('signe_le'), ' type="date"') +
      champ('imp-valide', 'Validée le', v('valide_le'), ' type="date"') +
      champ('imp-paye', 'Payée le', v('paye_le'), ' type="date"') +
      champ('imp-ref', 'Référence du virement', v('reference_virement'), '') +
      '<div class="champ large"><label for="imp-expl">Explication</label><textarea id="imp-expl" rows="3">' + esc(v('explication')) + '</textarea></div>' +
      '<div class="champ large"><label for="imp-pdf">PDF signé' + (ex && ex.pdf_chemin ? ' (déjà déposé)' : '') + '</label><input type="file" id="imp-pdf" accept="application/pdf"></div>' +
      '<label class="case-cocher large"><input type="checkbox" id="imp-masque"> Ce PDF ne montre pas l\'IBAN en entier</label>' +
      '</div>' +
      '<div class="actions"><button type="submit" class="btn lime" id="imp-ok">Importer</button><a class="btn sec" href="' + BASE + '">Annuler</a><span id="imp-msg" role="status"></span></div></form>';
  }
  async function importer(ev) {
    ev.preventDefault();
    var g = function (id) { var e = $('#' + id); return e ? e.value.trim() : ''; };
    var msg = $('#imp-msg'), b = $('#imp-ok'), f = ($('#imp-pdf').files || [])[0];
    var dire = function (t, ok) { msg.innerHTML = '<span class="msg ' + (ok ? 'ok' : 'erreur') + '">' + esc(t) + '</span>'; };
    var num = g('imp-numero').toUpperCase();
    if (!/^NDF-\d{4}-\d{3,4}$/.test(num)) return dire('Numéro attendu : NDF-AAAA-NNN.');
    var total = Math.round((Number(g('imp-total').replace(',', '.')) || 0) * 100) / 100, flore = Math.round((Number(g('imp-flore').replace(',', '.')) || 0) * 100) / 100;
    if (flore > total) return dire('La part FLORE dépasse le total.');
    var ex = D.notes.find(function (n) { return n.numero === num; });
    if (!f && !(ex && ex.pdf_chemin)) return dire('Choisissez le PDF signé.');
    if (f && !$('#imp-masque').checked) return dire('Cochez la case : le PDF ne doit pas montrer l\'IBAN en entier.');
    var champs = {
      numero: num, etablie_le: g('imp-etablie') || aujourdhui(), periode: g('imp-periode') || null, demandeur_nom: g('imp-nom') || null,
      demandeur_fonction: g('imp-fonction') || null, statut: g('imp-statut'), signe_le: g('imp-signe') || null, valide_le: g('imp-valide') || null,
      paye_le: g('imp-paye') || null, reference_virement: g('imp-ref') || null, explication: g('imp-expl') || null
    };
    if (!ex || ex.origine === 'importee' || ex.statut === 'brouillon') { champs.total_ttc = total; champs.part_flore = flore; champs.part_asso = Math.round((total - flore) * 100) / 100; }
    if (RE_IBAN.test(JSON.stringify(champs))) return dire('Un IBAN ne s\'écrit pas ici.');
    b.disabled = true; dire('Import en cours…', true);
    try {
      var blob = null;
      if (f) {
        var p = await window.FLORE_FICHIERS.preparer(f, 'justificatif');
        if (p.type !== 'application/pdf') throw new Error('Déposez un PDF.');
        if (await contientIban(p.blob)) throw new Error('Ce PDF semble contenir un IBAN en entier : déposez la version à l\'IBAN masqué.');
        blob = p.blob;
      }
      var n;
      if (ex) {
        if (ex.origine === 'creee' && FIGEES.indexOf(ex.statut) >= 0) ['numero', 'etablie_le', 'periode', 'demandeur_nom', 'demandeur_fonction', 'explication'].forEach(function (k) { delete champs[k]; });
        n = await maj(ex.id, champs);
      } else {
        var r = await api.client.from('notes_de_frais').insert(Object.assign({ origine: 'importee', lignes: [], trajets: [] }, champs)).select('*');
        if (r.error) throw r.error;
        n = r.data[0]; remplacer(n);
      }
      if (blob) {
        var ch = 'ndf/' + n.id + '/note-signee.pdf';
        await envoyerFichier(ch, blob, 'application/pdf', true);
        n = await maj(n.id, { pdf_chemin: ch });
      }
      toast(num + (ex ? ' complétée' : ' importée'));
      location.hash = lienNote(n);
    } catch (e) { dire(e && e.message && !e.code ? e.message : erreurTexte(e)); b.disabled = false; }
  }

  // ---------------------------------------------------------------- Réglages
  function vueReglages() {
    var R = D.reglages || {}, ecr = droits().ecriture, ro = ecr ? '' : ' disabled';
    var sigReglage = function (qui, nom) {
      return '<figure class="ndf-sig-reg"><div class="ndf-sig-cadre"><img id="r-sig-' + qui + '" alt="Signature ' + (qui === 'demandeur' ? 'du demandeur' : 'de la validation') + '" class="cache"><span class="doux" id="r-sig-vide-' + qui + '">Chargement…</span></div>' +
        '<figcaption><b>' + (qui === 'demandeur' ? 'Demandeur' : 'Validation') + '</b>' + (nom ? '<span class="doux">' + esc(nom) + '</span>' : '') +
        (ecr ? '<label class="btn sec petit ndf-fichier">Remplacer<input type="file" accept="image/png" data-ndf-sig-remplacer="' + qui + '" aria-label="Remplacer la signature ' + (qui === 'demandeur' ? 'du demandeur' : 'de la validation') + ' (PNG)"></label>' : '') +
        '</figcaption></figure>';
    };
    return '<div class="titre-vue"><h1>Réglages des notes de frais</h1><p><a href="' + BASE + '">← Registre</a></p></div>' +
      '<form class="ndf-reglages" id="ndf-reglages" novalidate>' +
      '<div class="bloc"><h3>Signatures <small>PNG transparent, apposé par « Signer et valider »</small></h3><div class="ndf-sigs-reg">' +
        sigReglage('demandeur', R.demandeur_nom) + sigReglage('validation', R.validateur) + '</div></div>' +
      '<div class="bloc"><h3>En-tête du PDF</h3><div class="form">' +
      champ('r-anom', 'Nom de l\'association', R.association_nom, ' data-r="association_nom"' + ro) +
      champ('r-amentions', 'Mentions (forme, SIREN)', R.association_mentions, ' data-r="association_mentions"' + ro) +
      champ('r-aadresse', 'Adresse', R.association_adresse, ' data-r="association_adresse"' + ro) +
      champ('r-aemail', 'E-mail', R.association_email, ' type="email" data-r="association_email"' + ro) +
      '<div class="champ large"><label for="r-logo">Logo (PNG ou JPEG)</label>' +
        '<div class="ndf-logo"><img id="r-logo-img" alt="" class="' + (R.logo_chemin ? '' : 'cache') + '">' + (ecr ? '<input type="file" id="r-logo" accept="image/png,image/jpeg">' : '') + '</div></div>' +
      '</div></div>' +
      '<div class="bloc"><h3>Nouvelle note <small>valeurs par défaut</small></h3><div class="form">' +
      champ('r-dnom', 'Demandeur', R.demandeur_nom, ' data-r="demandeur_nom"' + ro) +
      champ('r-dfonction', 'Fonction', R.demandeur_fonction, ' data-r="demandeur_fonction"' + ro) +
      champ('r-dadresse', 'Adresse', R.demandeur_adresse, ' data-r="demandeur_adresse"' + ro) +
      champ('r-demail', 'E-mail', R.demandeur_email, ' type="email" data-r="demandeur_email"' + ro) +
      champ('r-valid', 'Validation par', R.validateur, ' data-r="validateur"' + ro) +
      '<div class="champ"><label for="r-cv">Puissance fiscale</label><select id="r-cv" data-r="ik_cv"' + ro + '>' + [3, 4, 5, 6, 7].map(function (v) { return '<option value="' + v + '"' + (Number(R.ik_cv || 5) === v ? ' selected' : '') + '>' + v + ' CV</option>'; }).join('') + '</select></div>' +
      '<label class="case-cocher"><input type="checkbox" data-r="ik_electrique"' + (R.ik_electrique ? ' checked' : '') + ro + '> Voiture électrique</label>' +
      '</div></div>' +
      (ecr ? '<div class="actions"><button type="submit" class="btn lime" id="r-ok">Enregistrer</button><span id="r-msg" role="status"></span></div>' : '') +
      '</form>';
  }
  async function afficherLogo() {
    var img = $('#r-logo-img'); if (!img) return;
    var d = await logoData(); if (d && $('#r-logo-img')) { img.src = d; img.classList.remove('cache'); }
  }
  function afficherSignaturesReglages() {
    ['demandeur', 'validation'].forEach(function (qui) {
      signatureReglages(qui).then(function (d) {
        var img = $('#r-sig-' + qui), vide = $('#r-sig-vide-' + qui); if (!img) return;
        if (d) { img.src = d; img.classList.remove('cache'); if (vide) vide.classList.add('cache'); }
        else { img.classList.add('cache'); if (vide) { vide.textContent = 'Aucune signature'; vide.classList.remove('cache'); } }
      });
    });
  }
  async function remplacerSignature(input) {
    var f = input.files && input.files[0], qui = input.getAttribute('data-ndf-sig-remplacer'); input.value = '';
    if (!f || !SIGS[qui]) return;
    try {
      if (f.type !== 'image/png') throw new Error('Signature : un PNG transparent.');
      if (f.size > 2 * 1048576) throw new Error('Signature : 2 Mo au plus.');
      await envoyerFichier(SIGS[qui], f, 'image/png', true);
      await signatureReglages(qui, true);
      afficherSignaturesReglages();
      toast('Signature ' + (qui === 'demandeur' ? 'du demandeur' : 'de la validation') + ' remplacée.');
    } catch (e) { toast(e && e.message && !e.code ? e.message : erreurTexte(e)); }
  }
  async function enregistrerReglages(ev) {
    ev.preventDefault();
    var o = {}, msg = $('#r-msg'), b = $('#r-ok');
    document.querySelectorAll('[data-r]').forEach(function (e) {
      var k = e.getAttribute('data-r');
      o[k] = e.type === 'checkbox' ? e.checked : (k === 'ik_cv' ? Number(e.value) : (e.value.trim() || null));
    });
    if (RE_IBAN.test(JSON.stringify(o))) { msg.innerHTML = '<span class="msg erreur">Un IBAN ne s\'écrit pas ici.</span>'; return; }
    b.disabled = true;
    try {
      var f = ($('#r-logo') && $('#r-logo').files[0]) || null;
      if (f) {
        if (!/^image\/(png|jpeg)$/.test(f.type)) throw new Error('Logo : PNG ou JPEG.');
        if (f.size > 2 * 1048576) throw new Error('Logo : 2 Mo au plus.');
        var ch = 'reglages/logo-' + Date.now().toString(36) + (f.type === 'image/png' ? '.png' : '.jpg');
        await envoyerFichier(ch, f, f.type, false);
        o.logo_chemin = ch;
      }
      var r = await api.client.from('notes_de_frais_reglages').update(o).eq('id', true).select('*');
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw { code: '42501' };
      var ancien = D.reglages.logo_chemin;
      D.reglages = r.data[0];
      if (f && ancien && ancien !== o.logo_chemin) supprimerFichiers([ancien]).catch(function () {});
      msg.innerHTML = '<span class="msg ok">Enregistré.</span>';
      afficherLogo();
    } catch (e) { msg.innerHTML = '<span class="msg erreur">' + esc(e && e.message && !e.code ? e.message : erreurTexte(e)) + '</span>'; }
    b.disabled = false;
  }

  // ================================================================== Événements
  function dansVue(ev) { return vue.ouverte && ev.target.closest && ev.target.closest('#ndf-vue'); }
  function rendreRegistre() { var z = $('#ndf-vue'), y = window.scrollY; if (z && route() === '') { z.innerHTML = registre(); window.scrollTo(0, y); } }
  function annulerConfirmations() {
    var avant = vue.confirmer || vue.supprimer || vue.justifArme !== null;
    vue.confirmer = null; vue.supprimer = null; vue.justifArme = null;
    if (!avant) return;
    if (courante) { majTeteConf(); majActions(); majJustifs(); } else rendreRegistre();
  }
  var armeMinuterie = null;
  document.addEventListener('click', async function (ev) {
    if (!dansVue(ev)) return;
    var t = ev.target;
    var ch = t.closest('[data-ndf-choix]');
    if (ch) { ev.stopPropagation(); return; }
    var f = t.closest('[data-ndf-filtre]');
    if (f) { vue.filtre = f.getAttribute('data-ndf-filtre'); vue.supprimer = null; rendre(); return; }
    var cb = t.closest('[data-ndf-corbeille]');
    if (cb) { vue.supprimer = cb.getAttribute('data-ndf-corbeille'); rendreRegistre(); var ok = document.querySelector('[data-ndf-suppr-ok]'); if (ok) ok.focus(); return; }
    var so = t.closest('[data-ndf-suppr-ok]');
    if (so) return supprimerNote(so.getAttribute('data-ndf-suppr-ok'), so);
    var tr = t.closest('tr[data-ndf-note]');
    if (tr && !t.closest('input, label, button, a, .ndf-c')) { location.hash = BASE + '/' + encodeURIComponent(tr.getAttribute('data-ndf-note')); return; }
    var sl = t.closest('[data-ndf-suppr-ligne]');
    if (sl && courante) { courante.lignes.splice(Number(sl.getAttribute('data-ndf-suppr-ligne')), 1); $('#ndf-lignes').innerHTML = tableLignes(); majTotaux(); majActions(); planifier(); return; }
    var st = t.closest('[data-ndf-suppr-trajet]');
    if (st && courante) { courante.trajets.splice(Number(st.getAttribute('data-ndf-suppr-trajet')), 1); $('#ndf-trajets').innerHTML = tableTrajets(); majTotaux(); planifier(); return; }
    var vj = t.closest('[data-ndf-voir]');
    if (vj && courante) {
      // Visionneuse (20/12/2026) : tous les justificatifs de la note, en grand dans la page, flèches pour le suivant
      var JS = courante.justificatifs.filter(function (j) { return j && j.chemin; }), jv = courante.justificatifs[Number(vj.getAttribute('data-ndf-voir'))];
      if (window.FLORE_UI && FLORE_UI.visionneuse) {
        FLORE_UI.visionneuse.ouvrir({ titre: 'Justificatifs de ' + (courante.numero || 'la note'), index: Math.max(0, JS.indexOf(jv)), elements: JS.map(function (j, k) {
          var l = courante.lignes[courante.justificatifs.indexOf(j)];
          return { titre: (j.code ? j.code + ' · ' : '') + (j.titre || 'Justificatif'), sous: l ? [l.four || l.motif, l.date ? String(l.date).slice(0, 10).split('-').reverse().join('/') : '', l.ttc ? eur(l.ttc) : ''].filter(Boolean).join(' · ') : '',
            format: j.type_mime || '', nom: (courante.numero ? courante.numero + '-' : '') + (j.code || 'justificatif') + (j.type_mime === 'application/pdf' ? '.pdf' : '.jpg'),
            url: function () { return urlSignee(j.chemin); } };
        }) });
        return;
      }
      var w = window.open('', '_blank');
      try { var u = await urlSignee(jv.chemin); if (w) w.location = u; else location.href = u; } catch (x) { if (w) w.close(); toast(erreurTexte(x)); }
      return;
    }
    var mo = t.closest('[data-ndf-monter]');
    if (mo && courante && !signee(courante)) { var k = Number(mo.getAttribute('data-ndf-monter')), l = courante.justificatifs.slice(); l.splice(k - 1, 0, l.splice(k, 1)[0]); vue.justifArme = null; changerJustifs(l); return; }
    // Justificatif : la corbeille se change en « Supprimer Jn » (confirmation sur place, 5 secondes)
    var ar = t.closest('[data-ndf-armer]');
    if (ar && courante && !signee(courante)) {
      vue.justifArme = Number(ar.getAttribute('data-ndf-armer')); majJustifs();
      var c = document.querySelector('[data-ndf-retirer="' + vue.justifArme + '"]'); if (c) c.focus();
      clearTimeout(armeMinuterie); armeMinuterie = setTimeout(function () { if (vue.justifArme !== null && courante) { vue.justifArme = null; majJustifs(); } }, 5000);
      return;
    }
    var re = t.closest('[data-ndf-retirer]');
    if (re && courante && !signee(courante)) { var k2 = Number(re.getAttribute('data-ndf-retirer')), l2 = courante.justificatifs.slice(), parti = l2.splice(k2, 1)[0]; vue.justifArme = null; changerJustifs(l2, parti.chemin); return; }
    var b = t.closest('[data-ndf]');
    if (!b) return;
    var a = b.getAttribute('data-ndf');
    if (a === 'nouvelle') return nouvelle(b);
    if (a === 'export-choix') return exporterPennylane(D.notes.filter(function (n) { return vue.choix[n.id] && exportable(n); }), b);
    if (a === 'annuler-suppr') { vue.supprimer = null; rendreRegistre(); return; }
    if (!courante) return;
    if (a === 'ajout-ligne') {
      courante.lignes.push({ date: aujourdhui(), four: '', motif: '', projet: 'FLORE', cat: CATS[0], tva: 0, ttc: 0 });
      $('#ndf-lignes').innerHTML = tableLignes(); majTotaux(); majActions(); planifier();
      var der = document.querySelector('#ndf-lignes tbody tr:last-child input[data-l$=":four"]'); if (der) der.focus();
      return;
    }
    if (a === 'ajout-trajet') { courante.trajets.push({ date: aujourdhui(), trajet: '', motif: '', projet: 'FLORE', km: 0 }); $('#ndf-trajets').innerHTML = tableTrajets(); majTotaux(); planifier(); return; }
    if (a === 'apercu-bascule') {
      vue.apercuOuvert = !apercuOuvert();
      b.setAttribute('aria-expanded', vue.apercuOuvert ? 'true' : 'false'); b.textContent = vue.apercuOuvert ? 'Masquer' : 'Afficher';
      document.querySelector('.ndf-apercu-corps').classList.toggle('cache', !vue.apercuOuvert);
      if (vue.apercuOuvert) planifierApercu(0);
      return;
    }
    if (a === 'apercu-onglet') {
      if (window.FLORE_UI && FLORE_UI.visionneuse) {
        var nG = courante;
        FLORE_UI.visionneuse.ouvrir({ titre: 'Note ' + (nG.numero || ''), elements: [{ titre: 'Note de frais ' + (nG.numero || ''), sous: 'Aperçu du PDF tel qu\'il sera archivé', format: 'application/pdf', nom: (nG.numero || 'note-de-frais') + '.pdf',
          url: async function () { await vider(); return URL.createObjectURL(await pdfArchive(nG)); } }] });
        return;
      }
      var w2 = window.open('', '_blank');
      try { await vider(); var bl = await pdfArchive(courante); var u2 = URL.createObjectURL(bl); if (w2) w2.location = u2; else telecharger(bl, courante.numero + '.pdf'); }
      catch (x) { if (w2) w2.close(); toast(x && x.message && !x.code ? x.message : erreurTexte(x)); }
      return;
    }
    if (a === 'signer-valider') return signerEtValider(b);
    if (a === 'payee') return etapePayee(b);
    if (a === 'archivee') return etapeSimple(b, { statut: 'archivee' }, courante.numero + ' archivée.');
    if (a === 'demande-brouillon') { vue.confirmer = 'brouillon'; majTeteConf(); majActions(); return; }
    if (a === 'demande-supprimer') { vue.confirmer = 'supprimer'; majTeteConf(); majActions(); var o = document.querySelector('#ndf-tete-conf [data-ndf="supprimer"]'); if (o) o.focus(); return; }
    if (a === 'annuler') { vue.confirmer = null; majTeteConf(); majActions(); return; }
    if (a === 'brouillon') return repasserBrouillon(b);
    if (a === 'supprimer') return supprimerNote(courante.id, b);
    if (a === 'pdf-archive') { b.disabled = true; try { await vider(); telecharger(await pdfArchive(courante), courante.numero + '.pdf'); } catch (x) { toast(x && x.message && !x.code ? x.message : erreurTexte(x)); } b.disabled = false; return; }
    if (a === 'pdf-iban') { b.disabled = true; try { await vider(); telecharger(await pdfNote(courante, true), courante.numero + '_iban-complet.pdf'); } catch (x) { toast(x && x.message && !x.code ? x.message : erreurTexte(x)); } b.disabled = false; return; }
    if (a === 'pdf-complet') { b.disabled = true; try { await vider(); telecharger(await pdfComplet(courante), nomPennylane(courante)); } catch (x) { toast(x && x.message && !x.code ? x.message : erreurTexte(x)); } b.disabled = false; return; }
    if (a === 'pennylane') return exporterPennylane([D.notes.find(function (n) { return n.id === courante.id; }) || courante], b);
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && dansVue(ev)) annulerConfirmations(); });
  function saisie(ev) {
    if (!dansVue(ev)) return;
    var t = ev.target;
    if (t.id === 'ndf-iban') {
      var brut = t.value.toUpperCase().replace(/[^0-9A-Z]/g, '');
      ecrireLocal(CLE_IBAN, brut || null);
      if (courante && modifiable(courante)) { courante.iban_masque = masquer(brut); planifier(); }
      return;
    }
    if (!courante) return;
    var f = t.getAttribute('data-f'), l = t.getAttribute('data-l'), tj = t.getAttribute('data-t');
    if (f) {
      courante[f] = t.type === 'checkbox' ? t.checked : (f === 'ik_cv' ? Number(t.value) : t.value);
      if (f === 'numero') courante.numero = t.value.trim().toUpperCase();
      if (f === 'tva') { $('#ndf-lignes').innerHTML = tableLignes(); }
      if (f === 'numero' && !/^NDF-\d{4}-\d{3,4}$/.test(courante.numero)) { etat('Numéro attendu : NDF-AAAA-NNN.'); return; }
      majTotaux(); planifier(); return;
    }
    if (l || tj) {
      var p = (l || tj).split(':'), liste = l ? courante.lignes : courante.trajets, o = liste[Number(p[0])];
      if (!o) return;
      o[p[1]] = (p[1] === 'ttc' || p[1] === 'tva' || p[1] === 'km') ? (Number(String(t.value).replace(',', '.')) || 0) : t.value;
      majTotaux(); planifier();
    }
  }
  document.addEventListener('input', saisie);
  document.addEventListener('change', function (ev) {
    if (!dansVue(ev)) return;
    var t = ev.target;
    if (t.id === 'ndf-annee') { vue.annee = t.value; vue.supprimer = null; rendre(); return; }
    if (t.hasAttribute('data-ndf-choix')) { vue.choix[t.getAttribute('data-ndf-choix')] = t.checked; rendreRegistre(); return; }
    if (t.id === 'ndf-ajout-justif') return ajouterJustificatifs(t);
    if (t.hasAttribute('data-ndf-sig-remplacer')) return remplacerSignature(t);
    if (t.tagName === 'SELECT' || t.type === 'checkbox' || t.type === 'date') saisie(ev);
  });
  document.addEventListener('submit', function (ev) {
    if (!dansVue(ev)) return;
    if (ev.target.id === 'ndf-import') return importer(ev);
    if (ev.target.id === 'ndf-reglages') return enregistrerReglages(ev);
  });
  function apresRendu() { if (route() === 'reglages') { afficherLogo(); afficherSignaturesReglages(); } }
  window.addEventListener('hashchange', function () {
    if (!vue.ouverte || FLORE_ROUTE.hash().indexOf(BASE) !== 0) return;
    vue.supprimer = null;
    rendre();
    apresRendu();
  });
  window.addEventListener('pagehide', function () { if (envoi.attente) vider(); });

  // ================================================================== Interface avec outils.js (NATIVES)
  async function ouvrirVue(conteneur) {
    vue.ouverte = true; vue.choix = {};
    conteneur.innerHTML = '<div id="ndf-vue" class="ndf"><div class="chargement">Chargement…</div></div>';
    try { await lire(); }
    catch (e) {
      var z = $('#ndf-vue');
      if (z) z.innerHTML = '<div class="titre-vue"><h1>Notes de frais</h1></div><div class="vide">' + (basePasPrete(e)
        ? 'La base des notes de frais n\'est pas encore prête (migration « qg_notes_de_frais » à appliquer).'
        : 'Impossible de lire les notes de frais. ' + esc(erreurTexte(e))) + '</div>';
      return;
    }
    if (!vue.ouverte) return;
    rendre();
    apresRendu();
  }
  function fermerVue() {
    if (envoi.attente) vider();
    vue.ouverte = false; vue.confirmer = null; vue.supprimer = null;
    fermerNote();
  }
  window.QG_NDF = { ouvrir: ouvrirVue, quitter: fermerVue, visible: visible };
})();
