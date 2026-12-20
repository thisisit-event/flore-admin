// FLORE 2027 · Dashboard · Onglet Exposants (l'outil du comité)
// Cinq entrées (décision de Morgan du 10/12/2026) : Suivi, Qui vend quoi, Argent, Exports, Réglages. Les anciennes adresses
// (Accueil, Relances, Messages, Textes, Contacts) mènent à Suivi avec le bon filtre, ou à Réglages pour les textes.
// Fiche exposant : « Ce qui manque » (côté exposant et côté FLORE) en tête, puis les blocs dans l'ordre de l'espace exposant,
// avec les mêmes titres, le suivi interne et l'historique ; à droite, un seul fil « Échanges » (messages de l'exposant et réponses,
// demandes de complément, questions posées à côté d'un champ, relances par e-mail, échanges notés : appel, rendez-vous, SMS).
// Un seul « Enregistrer », dans une barre qui n'apparaît que si un champ a changé.
// Droits (vérifiés par la base, RLS) : admin complet = tout ; écriture sur la rubrique exposants = modifier les structures,
// relances, échanges, demandes et textes ; lecture = tout voir, rien modifier. L'écran masque seulement ce qui serait refusé.
// Calcul du dossier identique à l'espace exposant (assets/bilan-dossier.js). Aucun e-mail n'est envoyé d'ici : les avis
// « nouveau message » partent de la fonction notifier-exposants, seulement si Réglages > Avis par e-mail est activé.
// Tables récentes (migration exposants_echanges de flore-exposants) : echanges, relances.champ, parametres.notifications_actives.
// Tant qu'elle n'est pas appliquée, l'écran fonctionne sans elles (fonctions concernées masquées).
window.QG_EXPOSANTS = (function () {
  'use strict';

  var C = window.FLORE_CONFIG, api = window.FLORE_API, MD = window.FLORE_MD;
  var db = api && api.client;
  var $ = function (s) { return document.querySelector(s); };
  var esc = MD.echapper;
  var eur = function (n) { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0); };
  var dateC = function (iso) { return iso ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' }).format(new Date(iso)) : ''; };
  var dateH = function (iso) { return iso ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(iso)) : ''; };
  var jours = function (iso) { return iso ? Math.floor((Date.now() - new Date(iso)) / 864e5) : null; };
  var pluriel = function (n, mot, motP) { return n + ' ' + (n > 1 ? (motP || mot + 's') : mot); };
  var SANS_NOUVELLES = 10;

  var ESPACES = { jardin: 'Jardin des Saveurs', boutique: 'Boutique Flore', foodtruck: 'Food truck', cocon: 'Cocon Flore', nd: 'Espace à définir' };
  var ESPACES_CHOIX = { jardin: ESPACES.jardin, boutique: ESPACES.boutique, foodtruck: ESPACES.foodtruck, cocon: ESPACES.cocon };
  var ETAPES = { prospect: 'Prospect', appele: 'En contact', devis_envoye: 'Devis envoyé', signe: 'Signé', paye: 'Payé', fiche_recue: 'Fiche reçue', conforme: 'Conforme', refuse: 'Refusé', desiste: 'Désisté' };
  var TYPES = { exposant: 'Exposant', partenaire: 'Partenaire', association: 'Association', intervenant: 'Intervenant', presse: 'Presse', prestataire: 'Prestataire', autre: 'Autre' };
  // Glossaire (audit 4.9) : emplacement payé, devis envoyé, à facturer
  var EMPLACEMENT = { a_faire: 'À facturer', envoyee: 'Facture envoyée', payee: 'Payé' };
  // Le Cocon Flore est gratuit (décision de Morgan du 19/12/2026) : pas de facture ; FLORE confirme la place (« offert »)
  var EMPLACEMENT_COCON = { a_faire: 'Place à confirmer', offert: 'Place confirmée (gratuite)' };
  function gratuit(x) { return x.espace === 'cocon'; }
  function placeOk(x) { return x.facture_ticket === 'payee' || x.facture_ticket === 'offert'; }
  // Parcours exposant en 5 temps : calculé, jamais choisi à la main (seuls Prospect, Refusé et Désisté se choisissent)
  var TEMPS = { 1: 'Inscrit', 2: 'Place réservée', 3: 'Validé, en ligne', 4: 'Prêt pour le jour J', 5: 'Jour J' };
  var FILTRE_TEMPS = { t1: '1 · Inscrit', t2: '2 · Place réservée', t3: '3 · Validé, en ligne', t4: '4 · Prêt pour le jour J', t5: '5 · Jour J', prospect: 'Prospect', refuse: 'Refusé', desiste: 'Désisté' };
  var STATUT_EXPO = { en_cours: 'Dans le parcours', prospect: 'Prospect', refuse: 'Refusé', desiste: 'Désisté' };
  var DEBUT_FACTURES = '2027-01-01', JOUR_J = '2027-04-17';
  var PAGES_VALIDATION = ['produits', 'documents', 'communication', 'engagements'];
  var FACT_OPTIONS = { a_faire: 'À facturer', envoyee: 'Facture envoyée', payee: 'Payée' };
  var COULEURS = { vert: 'Vert', orange: 'Orange', rouge: 'Rouge' };
  var ETATS_DOC = { recu: 'Reçu', valide: 'Validé', a_refaire: 'À refaire' };
  var DOCS = { assurance: 'Assurance responsabilité civile', kbis: 'Justificatif d\'existence', hygiene: 'Attestation d\'hygiène', certification: 'Analyse ou certification', logo: 'Logo', photo: 'Photo', etiquette: 'Étiquette', presentoir: 'Présentoir', autre: 'Autre document' };
  var SOURCES = { certifie_afdiag: 'Certifié AFDIAG', emballe_mention: 'Emballé avec mention', fait_maison: 'Fait maison' };
  var ARRIVEES = { vendredi_14_18: 'Vendredi 14h-18h', samedi_7_9: 'Samedi 7h-9h' };
  var MOTIFS = { sans_nouvelles: 'Sans nouvelles', pieces_manquantes: 'Pièces manquantes', ticket_non_paye: 'Emplacement non payé', invitation: 'Invitation', autre: 'Autre' };
  var TYPES_ECHANGE = { appel: 'Appel', rendez_vous: 'Rendez-vous', sms: 'SMS', email: 'E-mail', autre: 'Autre' };
  var STATUTS_TEXTE = { reference: 'Référence v1', brouillon: 'Brouillon', publie: 'Publié' };
  var CATEGORIES = ['Restauration (plats sur place)', 'Traiteur et plats à emporter', 'Snacks salés et apéritif', 'Pâtisserie et douceurs', 'Biscuiterie', 'Boulangerie et pains', 'Glaces et desserts frais', 'Épicerie salée', 'Épicerie sucrée', 'Boissons', 'Bien-être et santé', 'Livres, ateliers et services', 'Autre'];
  var SALE = ['Restauration (plats sur place)', 'Traiteur et plats à emporter', 'Snacks salés et apéritif'];
  var PRISES = ['signe', 'paye', 'fiche_recue', 'conforme'];
  var BILAN = window.FLORE_BILAN;
  // Allergènes (sortis de la fiche pour servir aussi la vue comité)
  var NOMS_ALLERGENES = { gluten: 'Gluten', crustaces: 'Crustacés', oeufs: 'Œufs', poissons: 'Poissons', arachides: 'Arachides', soja: 'Soja', lait: 'Lait',
    fruits_a_coque: 'Fruits à coque', celeri: 'Céleri', moutarde: 'Moutarde', sesame: 'Sésame', sulfites: 'Sulfites', lupin: 'Lupin', mollusques: 'Mollusques' };
  // Allergènes écrits dans la composition mais non cochés par l'exposant : repère à vérifier (jamais corrigé tout seul)
  var MOTS_ALLERG = {
    oeufs: "œufs?|oeufs?|albumine",
    fruits_a_coque: "noix de (?:cajou|p[ée]can|macadamia)|amandes?|noisettes?|noix(?! de (?:coco|muscade))|cajou|pistaches?|p[ée]cans?|macadamias?|pralin[ée]",
    arachides: "arachides?|cacahu?[èe]tes?", soja: "soja", sesame: "s[ée]sames?|tahin[ié]?", moutarde: "moutardes?", celeri: "c[ée]leri", lupin: "lupin",
    sulfites: "(?:m[ée]ta)?bisulfites?|sulfites?", poissons: "poissons?|anchois|thon|saumon|cabillaud|sardines?",
    crustaces: "crevettes?|crabes?|homards?|langoustines?|crustac[ée]s", mollusques: "moules?|calmars?|poulpes?|hu[iî]tres?|seiches?|escargots?|mollusques?",
    gluten: "bl[ée]|seigle|orge|[ée]peautre|kamut",
    lait: "lait(?! (?:de (?:coco|riz|soja|amande|noisette|avoine|ch[aâ]taigne)|d'(?:avoine|amande)|v[ée]g[ée]tal))|beurre(?! (?:v[ée]g[ée]tal|de cacao|de cacahu))|cr[èe]me fra[iî]che|fromage|lactos[ée]rum"
  };
  function allergenesOublies(p) {
    if (p.emballe) return [];
    var t = ((p.composition || '') + ', ' + (p.ingredients || []).map(function (g) { return g.nom || ''; }).join(', ')).toLowerCase().replace(/[’']/g, "'");
    return Object.keys(MOTS_ALLERG).filter(function (k) {
      return (p.allergenes || []).indexOf(k) < 0 && new RegExp("(?<![\\wÀ-ÿ])(?:" + MOTS_ALLERG[k] + ")(?![\\wÀ-ÿ])", 'i').test(t);
    });
  }
  var PLACES = { a_confirmer: 'Place à confirmer', confirmee: 'Place confirmée', publication: 'Fiche publique modifiée depuis la publication' };
  // Section d'une demande de complément (relances.section) : l'étape de l'espace où elle s'affiche
  var SECTIONS = { general: 'Général', coordonnees: 'Mon profil', stand: 'Mon stand et mes options', produits: 'Mes produits',
    communication: 'Ma communication', documents: 'Mes documents', logistique: 'Ma logistique' };
  var SECTION_DE_PAGE = { coordonnees: 'coordonnees', stand: 'stand', produits: 'produits', communication: 'communication', documents: 'documents', logistique: 'logistique', engagements: 'general' };
  var TITRES_PAGE = { coordonnees: 'Mon profil', stand: 'Mon stand et mes options', produits: 'Mes produits', communication: 'Ma communication', documents: 'Mes documents', logistique: 'Ma logistique', engagements: 'Mes engagements' };
  var ORDRE_PAGES = ['coordonnees', 'stand', 'produits', 'communication', 'documents', 'logistique', 'engagements'];
  var CORBEILLE = '<svg viewBox="0 0 14 14" width="13" height="13" aria-hidden="true"><path d="M2 3.5h10M5.5 3.5V2h3v1.5M3.5 3.5l.6 8.5h5.8l.6-8.5M6 6v4M8 6v4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';

  var moi = { email: '', role: '' };   // role : 'admin', 'ecriture' ou 'lecture'
  // Démo locale de la vue comité : seulement sur 127.0.0.1 ou localhost ET avec ?demo-comite dans l'adresse (jamais en production)
  var DEMO_ICI = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // Démo locale de la vue admin « À faire » : même garde, avec ?demo-admin (faux compte admin, rien n'est écrit)
  var DEMO_ADMIN = DEMO_ICI && /[?&]demo-admin(?:[=&]|$)/.test(location.search);
  var DEMO = DEMO_ADMIN || (DEMO_ICI && /[?&]demo-comite(?:[=&]|$)/.test(location.search));
  var actif = false;
  var BASE = '#/exposants';
  var lien = function (v) { return BASE + (v && v !== 'suivi' ? '/' + v : ''); };
  var D = null, E = [], PAR_ID = {};
  var CAP = { echanges: false, champ: false, notifications: false };
  var contenus = null;
  var etat = { vue: 'suivi', fiche: null, mode: null, retour: 'suivi', filtre: '', recherche: '', espace: '', etape: '', type: '', acces: '', membre: '', place: '', inactifs: false, onglet: 'exposants', qui: '',
    plusOuvert: false, ancre: null, texte: null, ech: null, histoTout: false, filTout: false };

  var SIG = window.QG_SIGNATURES || null;
  var estAdmin = function () { return moi.role === 'admin'; };
  var peutEcrire = function () { return moi.role === 'admin' || moi.role === 'ecriture'; };
  var droitCompta = function () { var m = window.QG && window.QG.moi; return !!(m && (m.admin || (m.acces || []).some(function (a) { return a.rubrique === 'compta'; }))); };
  async function q(p) { var r = await p; if (r.error) throw r.error; return r.data; }
  // Écriture qui doit toucher au moins une ligne : un filtre de droits (RLS) renvoie 0 ligne sans erreur, on le dit.
  async function q1(p) { var d = await q(p); if (!d || !d.length) throw { message: 'Rien n\'a été enregistré : élément introuvable ou droits insuffisants.' }; return d; }
  function toast(t) { var el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = t; document.body.appendChild(el); setTimeout(function () { el.remove(); }, 2400); }
  // Toast avec une action (Annuler), 10 secondes
  function toastAction(t, libelle, action) {
    document.querySelectorAll('.toast.avec-action').forEach(function (x) { x.remove(); });
    var el = document.createElement('div'); el.className = 'toast avec-action'; el.setAttribute('role', 'status');
    el.innerHTML = '<span>' + esc(t) + '</span><button type="button">' + esc(libelle) + '</button>';
    document.body.appendChild(el);
    var fin = setTimeout(function () { el.remove(); }, 10000);
    el.querySelector('button').addEventListener('click', async function (ev) { ev.stopPropagation(); clearTimeout(fin); el.remove(); await action(); });
  }
  function erreurTexte(e) {
    var m = (e && (e.message || e.details)) || '';
    if (/duplicate key.*slug/i.test(m)) return 'Cet identifiant existe déjà.';
    if (/duplicate key.*cle/i.test(m)) return 'Un texte porte déjà cette clé.';
    if (/duplicate key.*code_promo/i.test(m)) return 'Ce code promo est déjà attribué à une autre structure.';
    if (/[àâéèêîôûç]/i.test(m)) return m;
    if (/permission|row-level/i.test(m)) return 'Action non autorisée pour votre compte.';
    if (/fetch|network/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau.';
    return 'Erreur : ' + m;
  }
  async function copier(texte, msg) {
    try { await navigator.clipboard.writeText(texte); toast(msg || 'Copié'); }
    catch (e) { var t = document.createElement('textarea'); t.value = texte; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); toast(msg || 'Copié'); } catch (e2) { toast('Sélectionnez et copiez le texte'); } t.remove(); }
  }
  function mailto(to, objet, corps) {
    return 'mailto:' + encodeURIComponent(to || '').replace(/%40/g, '@').replace(/%2C/g, ',') + '?subject=' + encodeURIComponent(objet || '') + '&body=' + encodeURIComponent(corps || '');
  }
  function csv(nom, lignes) {
    if (!lignes.length) { toast('Rien à exporter pour le moment.'); return; }
    var cell = function (v) { if (v === null || v === undefined) return ''; var s = typeof v === 'object' ? JSON.stringify(v) : String(v); return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var cols = Object.keys(lignes[0]);
    var texte = '﻿' + [cols.join(';')].concat(lignes.map(function (l) { return cols.map(function (c) { return cell(l[c]); }).join(';'); })).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texte], { type: 'text/csv;charset=utf-8' }));
    a.download = nom + '-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }
  function val(id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; }
  function coche(id) { var el = document.getElementById(id); return !!(el && el.checked); }
  function options(obj, actuelle, vide) {
    return (vide !== undefined ? '<option value="">' + esc(vide) + '</option>' : '') +
      Object.keys(obj).map(function (k) { return '<option value="' + esc(k) + '"' + (k === actuelle ? ' selected' : '') + '>' + esc(obj[k]) + '</option>'; }).join('');
  }
  var adresses = function (L) { return Array.from(new Set(L.map(function (e) { return e.mail; }).filter(function (m) { return m && m.indexOf('@') > 0; }))); };

  // ================================================================== Code promo de billetterie (Weezevent)
  var CODE_PROMO = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;
  var codePromoNorm = function (v) { return String(v || '').trim().toUpperCase(); };
  var sansCodePromo = function (e) { return e.exposant && !e.prospect && !e.inactif && !(e.x.code_promo && e.x.code_promo_cree_le); };
  // Code promo : décidé ici, puis créé dans Weezevent à l'identique (réglages communs à tous les exposants)
  var WEEZ = { pct: 10, tarifs: 'Billet Journée · Classique', note: '10 % sur le billet Journée Classique', fin: '17/04/2027 à 22h00' };
  var MOTS_VIDES = ['LA', 'LE', 'LES', 'L', 'DE', 'DU', 'DES', 'D', 'ET', 'AU', 'AUX', 'CHEZ', 'BY', 'THE', 'A'];
  function proposerCode(e) {
    var mots = String(e.x.nom_affiche || e.x.raison_sociale || e.nom || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
      .replace(/[^A-Z0-9]+/g, ' ').trim().split(' ').filter(function (m) { return m && MOTS_VIDES.indexOf(m) < 0; });
    var base = mots[0] || 'FLORE'; if (base.length > 12) base = base.slice(0, 10);
    if (base.length < 4 && mots[1]) base = (base + mots[1]).slice(0, 10);
    var pris = function (c) { return E.some(function (o) { return o.id !== e.id && o.x.code_promo === c; }); };
    var c = base + WEEZ.pct, k = 1;
    while (pris(c) && mots[k]) { base = (base + mots[k][0]).slice(0, 11); c = base + WEEZ.pct; k++; }
    var n = 2; while (pris(c)) c = base + n++ + WEEZ.pct;
    return c;
  }

  // ================================================================== Données
  async function charger() {
    if (DEMO) {
      if (!D) { D = donneesDemo(); D.entree = [{ id: 'demo-entree', espace: 'boutique', cree_le: new Date().toISOString() }]; CAP = { vus: false, echanges: false, champ: false, paiements: false, notifications: false }; }
      calculer(); calculerNouveautes(); return;
    }
    var r = await Promise.all([
      q(db.from('exposants').select('*')),
      q(db.from('produits').select('id,exposant_id,nom,sans_gluten,sans_lactose,vegan,source,allergenes,frais,ordre,composition,ingredients,emballe,etiquettes,fabrication,conservation,format_mini,prix_public,a_confirmer,modifie_flore_le,modifie_flore_par').order('ordre')),
      q(db.from('documents').select('*').order('cree_le')),
      q(db.from('exposant_options').select('*')),
      q(db.from('options_catalogue').select('*').order('ordre')),
      q(db.from('demandes').select('*').order('cree_le', { ascending: false })),
      q(db.from('relances').select('*').order('le')),
      q(db.from('admins').select('email,nom,role').order('email')),
      q(db.from('parametres').select('*').eq('id', true).single()),
      q(db.from('membres').select('email,nom,actif').order('nom')).catch(function () { return []; }),
      q(db.from('contenus').select('cle,titre').eq('cle', 'cgv').eq('statut', 'publie').eq('visible_exposant', true)).catch(function () { return []; }),
      // Migration exposants_echanges : absente tant qu'elle n'est pas appliquée
      q(db.from('echanges').select('*').order('le')).catch(function () { return null; }),
      q(db.from('relances').select('champ').limit(1)).then(function () { return true; }, function () { return false; }),
      // Migration renforts_logistique : une personne ou un véhicule de plus, demandé avec une raison
      q(db.from('renforts').select('*').order('cree_le', { ascending: false })).catch(function () { return []; }),
      // Migration paiements (20261214070000)
      q(db.from('paiements').select('*').order('cree_le')).catch(function () { return null; }),
      // Nouveautés (20261214100000) : ce que les exposants ont fait ces 60 derniers jours, et ce que j'ai déjà vu
      q(db.from('journal').select('exposant_id,le,action,section').eq('qui', 'exposant').gte('le', new Date(Date.now() - 60 * 864e5).toISOString()).order('le', { ascending: false }).limit(3000)).catch(function () { return []; }),
      q(db.from('exposants_vus').select('exposant_id,vu_le')).catch(function () { return null; }),
      // Avis de Claude sur les pièces (20261215220000_documents_avis) : table à part, jamais lue par l'exposant
      q(db.from('documents_avis').select('document_id,verdict,avis')).catch(function () { return []; }),
      // Le hall : les demandes de stand qui attendent à l'entrée (admin seulement, sinon liste vide)
      q(db.from('demandes_acces').select('id,espace,cree_le').eq('statut', 'nouvelle')).catch(function () { return []; })
    ]);
    var AV = {}; (Array.isArray(r[17]) ? r[17] : []).forEach(function (a) { AV[a.document_id] = a; });
    (r[2] || []).forEach(function (d) { var a = AV[d.id]; if (a) { d.avis_claude = a.avis; d.avis_verdict = a.verdict; } });
    var modifiees = null;
    try { modifiees = await api.rpc('fiches_publiques_modifiees'); } catch (e) { modifiees = null; }
    D = { exposants: r[0], produits: r[1], documents: r[2], options: r[3], catalogue: r[4], demandes: r[5], relances: r[6], admins: r[7], p: r[8], membres: r[9], cgv: r[10],
      echanges: Array.isArray(r[11]) ? r[11] : [], modifiees: Array.isArray(modifiees) ? modifiees : null, renforts: Array.isArray(r[13]) ? r[13] : [], paiements: Array.isArray(r[14]) ? r[14] : [], activite: Array.isArray(r[15]) ? r[15] : [], vus: Array.isArray(r[16]) ? r[16] : [] };
    D.entree = Array.isArray(r[18]) ? r[18] : [];
    CAP = { vus: Array.isArray(r[16]), echanges: Array.isArray(r[11]), champ: r[12] === true, paiements: Array.isArray(r[14]), notifications: Object.prototype.hasOwnProperty.call(r[8] || {}, 'notifications_actives') };
    if (SIG) await SIG.charger();
    calculer();
    calculerNouveautes();
    publier(D.demandes.filter(nonTraite).length);
  }
  // Nouveautés : ce que l'exposant a fait depuis MA dernière visite de sa fiche (jamais vue : les 7 derniers jours)
  function calculerNouveautes() {
    var vus = {}; (D.vus || []).forEach(function (v) { vus[v.exposant_id] = v.vu_le; });
    var depuisDefaut = new Date(Date.now() - 7 * 864e5).toISOString();
    E.forEach(function (e) { e.vuLe = vus[e.id] || null; e.nouv = []; });
    (D.activite || []).forEach(function (j) {
      var e = PAR_ID[j.exposant_id]; if (!e) return;
      if (j.le > (e.vuLe || depuisDefaut)) e.nouv.push({ le: j.le, qui: 'exposant', action: j.action, section: j.section });
    });
  }
  async function marquerVu(e) {
    if (!CAP.vus || !e) return;
    try { await q(db.from('exposants_vus').upsert({ exposant_id: e.id }, { onConflict: 'email,exposant_id' })); } catch (er) { return; }
    var maintenant = new Date().toISOString();
    D.vus = (D.vus || []).filter(function (v) { return v.exposant_id !== e.id; }).concat([{ exposant_id: e.id, vu_le: maintenant }]);
  }
  // Visuels : logo, photos, présentoir, à télécharger un par un ou tous d'un coup (nom de fichier propre)
  var TYPES_VISUELS = ['logo', 'photo', 'presentoir'];
  function nomFichier(e, d, k) {
    var ext = (String(d.chemin).match(/\.([a-z0-9]{2,5})$/i) || [, 'jpg'])[1].toLowerCase();
    var base = String(e.x.slug || e.nom).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return base + '-' + d.type + (k ? '-' + (k + 1) : '') + '.' + ext;
  }
  function blocVisuels(e) {
    if (!e.exposant) return '';
    var V = (e.docs || []).filter(function (d) { return TYPES_VISUELS.indexOf(d.type) >= 0; });
    var parType = {};
    return '<section class="bloc vis-bloc" id="visuels"><h3>Visuels <small>' + (V.length ? pluriel(V.length, 'fichier') : 'rien pour l\'instant') + '</small></h3>' +
      (V.length ? '<div class="vis-grille">' + V.map(function (d) {
        var k = parType[d.type] = (parType[d.type] === undefined ? 0 : parType[d.type] + 1);
        return '<figure class="vis"><button type="button" class="vg" data-voir="' + esc(d.chemin) + '" data-vignette="' + esc(d.chemin) + '" data-format="' + esc(d.format || '') + '" aria-label="Voir ' + esc(DOCS[d.type]) + '"></button>' +
          '<figcaption>' + esc(DOCS[d.type]) + '<button type="button" class="vis-dl" data-telecharger="' + esc(d.chemin) + '" data-nom="' + esc(nomFichier(e, d, k)) + '" title="Télécharger" aria-label="Télécharger ' + esc(DOCS[d.type]) + '">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg></button></figcaption></figure>';
      }).join('') + '</div><button type="button" class="btn sec petit vis-tout" data-telecharger-tout="' + e.id + '">Tout télécharger (' + V.length + ')</button>'
      : '<p class="doux">Le logo et les photos arrivent ici dès que l\'exposant les dépose dans « Ma communication ».</p>') + '</section>';
  }
  async function telecharger(chemin, nom) {
    var r = await db.storage.from('exposants').createSignedUrl(chemin, 300, { download: nom });
    if (r.error) throw r.error;
    var a = document.createElement('a'); a.href = r.data.signedUrl; a.download = nom; document.body.appendChild(a); a.click(); a.remove();
  }
  // Visionneuse (20/12/2026, Morgan : « au lieu de pouvoir voir rapidement ») : une pièce s'ouvre en grand dans la
  // page, avec toutes les pièces du même exposant (flèches) et ses actions (Valider, À refaire) juste dessous.
  function piecesDe(chemin) {
    for (var i = 0; i < E.length; i++) {
      var docs = E[i].docs || [];
      if (!docs.some(function (d) { return d.chemin === chemin; })) continue;
      var vus = {}, L = docs.filter(function (d) { if (!d.chemin || vus[d.chemin]) return false; vus[d.chemin] = 1; return true; });
      return { e: E[i], L: L };
    }
    return null;
  }
  function verdictTexte(v) { return v === 'conforme' ? 'pièce valide' : v === 'a_refaire' ? 'à refaire' : 'à regarder'; }
  function elementPiece(e, d) {
    var k = e ? (e.docs || []).filter(function (z) { return z.type === d.type && z.chemin !== d.chemin && z.cree_le < d.cree_le; }).length : 0;
    var ecrit = !!(e && d.id && peutEcrire()), A = [];
    if (ecrit && d.etat === 'recu') A.push({ libelle: 'Valider', ton: 'lime', suivant: true, fn: async function () {
      var r = await q(db.from('documents').update({ etat: 'valide', commentaire_flore: null }).eq('id', d.id).select('id'));
      if (!r.length) throw new Error('Vous ne pouvez modifier que les structures qui vous sont attribuées.');
      d.etat = 'valide'; d.commentaire_flore = null; toast('Document validé'); rafraichir().catch(function () { /* relu au prochain passage */ }); return elementPiece(e, d);
    } });
    if (ecrit && d.etat !== 'a_refaire') A.push({ libelle: 'À refaire', ton: 'sec', suivant: true, saisie: { label: 'Ce qu\'il doit corriger (visible par l\'exposant)', ok: 'Demander à refaire' }, fn: async function (com) {
      var r = await q(db.from('documents').update({ etat: 'a_refaire', commentaire_flore: com }).eq('id', d.id).select('id'));
      if (!r.length) throw new Error('Vous ne pouvez modifier que les structures qui vous sont attribuées.');
      d.etat = 'a_refaire'; d.commentaire_flore = com; toast('Document à refaire : l\'exposant le voit dans son espace'); rafraichir().catch(function () { /* relu au prochain passage */ }); return elementPiece(e, d);
    } });
    return {
      titre: d.type ? (DOCS[d.type] || d.type) : (d.nom_original || 'Pièce'),
      sous: [e && e.nom, d.nom_original, d.cree_le ? 'reçu le ' + dateC(d.cree_le) : ''].filter(Boolean).join(' · '),
      format: d.format || '', nom: e && d.type ? nomFichier(e, d, k) : (d.nom_original || String(d.chemin).split('/').pop()),
      url: function () { return api.urlSignee(d.chemin); },
      etat: d.etat ? { texte: ETATS_DOC[d.etat] || d.etat, ton: d.etat === 'valide' ? 'ok' : d.etat === 'a_refaire' ? 'ko' : '' } : null,
      note: d.avis_claude ? 'Avis de Claude, ' + verdictTexte(d.avis_verdict) + ' : ' + d.avis_claude : '',
      remarque: d.etat === 'a_refaire' && d.commentaire_flore ? 'Demandé à l\'exposant : ' + d.commentaire_flore : '',
      actions: A
    };
  }
  function ouvrirPiece(chemin, format) {
    if (!window.FLORE_UI || !FLORE_UI.visionneuse) { api.urlSignee(chemin).then(function (u) { window.open(u, '_blank', 'noopener'); }).catch(function (er) { toast(erreurTexte(er)); }); return; }
    var t = piecesDe(chemin);
    var L = t ? t.L : [{ chemin: chemin, format: format || '' }];
    FLORE_UI.visionneuse.ouvrir({
      titre: t ? 'Pièces de ' + t.e.nom : 'Pièce',
      index: Math.max(0, L.findIndex(function (d) { return d.chemin === chemin; })),
      elements: L.map(function (d) { return elementPiece(t && t.e, d); })
    });
  }
  // Décision : accepter (accès ouvert, il remplit son dossier) ou refuser, en deux clics, sans e-mail automatique
  function blocDecision(e, lecture) {
    var x = e.x;
    if (lecture || !e.exposant || !estAdmin()) return '';
    if (x.etape === 'refuse') return '<section class="bloc dec-bloc dec-refuse" id="decision"><h3>Décision <small>refusée</small></h3><p class="doux">Accès fermé. Rien n\'a été envoyé à l\'exposant.</p>' +
      '<button type="button" class="lien" data-decision="revenir">Revenir sur le refus</button></section>';
    if (x.acces_ouvert && x.etape !== 'prospect') return '';
    return '<section class="bloc dec-bloc" id="decision"><h3>Décision <small>candidature à trier</small></h3>' +
      '<p class="doux">SIRET actif, activité à sa place à FLORE ? Aucun e-mail ne part : vous prévenez l\'exposant vous-même.</p>' +
      '<div class="dec-boutons"><button type="button" class="btn dec-oui" data-decision="accepter">Accepter</button><button type="button" class="btn sec dec-non" data-decision="refuser">Refuser</button></div></section>';
  }
  // À vérifier : documents reçus, produits, demandes, fiche modifiée ; Valider ou À refaire sans quitter la fiche
  function blocVerif(e, lecture) {
    if (!e.engage) return '';
    var V = e.verif || [];
    if (!V.length) return '<section class="bloc verif-bloc verif-ok" id="a-verifier"><h3>À vérifier <small>rien</small></h3><p class="doux">Tout ce que l\'exposant a déposé est vérifié.</p></section>';
    var ico = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
    return '<section class="bloc verif-bloc" id="a-verifier"><h3>À vérifier <small>' + V.length + '</small></h3><ul class="verif-liste">' + V.map(function (v) {
      if (v.k === 'doc') {
        var d = v.doc;
        return '<li class="verif-ligne" id="vdoc-' + d.id + '"><button type="button" class="vg verif-vg" data-voir="' + esc(d.chemin) + '" data-vignette="' + esc(d.chemin) + '" data-format="' + esc(d.format || '') + '" aria-label="Ouvrir ' + esc(DOCS[d.type] || d.type) + '">' + (/pdf/.test(d.format || '') ? 'PDF' : '') + '</button>' +
          '<span class="verif-txt"><b>' + esc(DOCS[d.type] || d.type) + '</b><small>Reçu ' + esc(d.cree_le ? dateC(d.cree_le) : '') + '</small></span>' +
          (lecture ? '' : '<span class="verif-btns"><button type="button" class="btn petit verif-oui" data-doc="valide" data-id="' + d.id + '">Valider</button><button type="button" class="btn petit sec verif-non" data-doc-refaire="' + d.id + '" data-ou="v">À refaire</button></span>') + '</li>';
      }
      if (v.k === 'produits') return '<li class="verif-ligne"><span class="verif-ico">' + ico('M4 7h16l-1 13H5zM9 7V5a3 3 0 0 1 6 0v2') + '</span>' +
        '<span class="verif-txt"><b>' + esc(pluriel(v.n, 'produit')) + '</b><small><a class="lien" href="#bloc-produits" data-ancre="bloc-produits">Relire ingrédients et étiquettes</a></small></span>' +
        (lecture ? '' : '<span class="verif-btns"><button type="button" class="btn petit verif-oui" data-action="produits-verifies" data-v="1">Vérifiés</button></span>') + '</li>';
      return '<li class="verif-ligne"><span class="verif-ico">' + ico('M12 8v5M12 16v.5M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z') + '</span>' +
        '<span class="verif-txt"><b>' + esc(v.t) + '</b></span><span class="verif-btns"><a class="btn petit sec" href="#' + v.ancre + '" data-ancre="' + v.ancre + '">' + esc(v.bouton || 'Répondre') + '</a></span></li>';
    }).join('') + '</ul></section>';
  }
  function blocNouveautes(e) {
    if (!e.nouv || !e.nouv.length) return '';
    var vu = {}, L = [];
    e.nouv.forEach(function (j) { var t = phraseJournal(j); if (!vu[t]) { vu[t] = 1; L.push({ t: t, le: j.le }); } });
    return '<section class="bloc nouv-bloc" id="nouveautes"><h3>Nouveau <small>' + esc(e.vuLe ? 'depuis votre visite du ' + dateC(e.vuLe) : 'ces 7 derniers jours') + '</small></h3>' +
      '<ul class="nouv-liste">' + L.slice(0, 8).map(function (x) { return '<li><span>' + esc(x.t) + '</span><small>' + esc(dateH(x.le)) + '</small></li>'; }).join('') + '</ul></section>';
  }
  // Code promo : 1. choisir (proposé depuis le nom), 2. créer dans Weezevent avec la fiche à recopier, 3. cocher « Créé ».
  // Tant que ce n'est pas coché, l'exposant ne le voit pas (la base le retire de sa fiche).
  function ligneWeez(lib, val, copie, aide) {
    return '<div class="wz-l"><span class="wz-lib">' + esc(lib) + '</span><span class="wz-val">' + (copie ? '<b class="mono">' + esc(val) + '</b><button type="button" class="btn petit sec" data-copier="' + esc(val) + '" data-msg="Copié">Copier</button>' : '<b>' + esc(val) + '</b>') + '</span>' + (aide ? '<small class="wz-aide">' + esc(aide) + '</small>' : '') + '</div>';
  }
  function blocCodePromo(e, lecture, suivantes) {
    var x = e.x, code = x.code_promo || '', cree = !!x.code_promo_cree_le;
    var suite = suivantes.length ? '<p class="histo" style="margin:8px 0 0"><a class="lien" href="' + lien('structure/' + suivantes[0].id) + '" data-promo-suivante>Suivante sans code promo actif : ' + esc(suivantes[0].nom) + '</a> <span class="doux">(' + suivantes.length + ' restante' + (suivantes.length > 1 ? 's' : '') + ')</span></p>' : '';
    var etapes = '<ol class="wz-etapes"><li class="' + (code ? 'fait' : 'ici') + '">Choisir le code</li><li class="' + (cree ? 'fait' : code ? 'ici' : '') + '">Le créer dans Weezevent</li><li class="' + (cree ? 'fait' : '') + '">L\'exposant le voit</li></ol>';
    var h = '<h4 class="sous-titre">Code promo billetterie</h4>' + etapes;
    if (!code) {
      return h + (lecture ? '<p class="doux">Pas encore de code.</p>' : '<div class="wz-choix"><label for="wz-code">Code proposé, modifiable : court, en capitales, sans accent</label><div class="code-ligne"><input id="wz-code" class="mono code-saisie" value="' + esc(proposerCode(e)) + '" maxlength="30" autocomplete="off" spellcheck="false" autocapitalize="characters"><button type="button" class="btn" data-wz="choisir">Choisir ce code</button></div>' +
        '<small class="doux">L\'exposant ne le verra qu\'une fois créé dans Weezevent.</small></div>') + suite;
    }
    var fiche = '<div class="wz-fiche"><div class="wz-tete"><b>À saisir dans Weezevent</b><small>Codes promo, puis « Ajouter un code de promotion »</small></div>' +
      ligneWeez('Création', 'Manuelle') +
      ligneWeez('Code à saisir', code, true) +
      ligneWeez('Nombre d\'utilisations', '0 (illimité)') +
      ligneWeez('Nom du code', 'Exposant · ' + e.nom, true, 'Pour retrouver ses ventes dans les statistiques Weezevent') +
      ligneWeez('Type de réduction', 'Pourcentage, ' + WEEZ.pct + ' %') +
      '<div class="wz-sep">Afficher les options avancées</div>' +
      ligneWeez('Période de validité', 'Oui, de maintenant au ' + WEEZ.fin) +
      ligneWeez('Limiter à certains tarifs', 'Oui : ' + WEEZ.tarifs, false, 'Jamais sur la Prévente, le Duo ou le Groupe, déjà réduits') +
      ligneWeez('Tous vos événements', 'Non') + '</div>';
    if (cree) {
      return h + '<div class="wz-ok"><span class="mono wz-code">' + esc(code) + '</span><span>Créé dans Weezevent le ' + esc(dateC(x.code_promo_cree_le)) + ' · visible par l\'exposant' + (x.code_promo_note ? ' · ' + esc(x.code_promo_note) : '') + '</span>' +
        '<button type="button" class="btn petit sec" data-copier="' + esc(code) + '" data-msg="Code copié">Copier</button></div>' +
        '<details class="wz-revoir"><summary class="lien">Revoir la fiche Weezevent</summary>' + fiche + '</details>' +
        (lecture ? '' : '<p class="histo" style="margin:6px 0 0"><button type="button" class="lien" data-wz="changer">Changer de code</button> <span class="doux">(il faudra le recréer dans Weezevent)</span></p>') + suite;
    }
    return h + fiche + (lecture ? '' : '<div class="wz-actions"><button type="button" class="btn wz-cree" data-wz="cree">Créé dans Weezevent</button><button type="button" class="lien" data-wz="changer">Changer de code</button></div>' +
      '<p class="doux wz-note">Tant que ce n\'est pas coché, l\'exposant ne voit pas son code : il ne marcherait pas encore.</p>') + suite;
  }
  // Demande de changement d'espace : FLORE accepte (l'espace change) ou refuse
  function blocEspaceDemande(x, lecture) {
    var st = x.espace_demande_statut;
    if (!st) return '';
    var vers = ESPACES[x.espace_demande] || x.espace_demande;
    if (st !== 'en_attente') return '<p class="histo" style="margin:0 0 8px">Demande d\'espace (' + esc(vers) + ') ' + (st === 'accorde' ? 'acceptée' : 'refusée') + (x.espace_demande_reponse ? ' : ' + esc(x.espace_demande_reponse) : '') + '.</p>';
    return '<div class="renfort attente" style="margin-bottom:10px"><div class="renfort-tete"><b>Demande à passer : ' + esc(ESPACES[x.espace] || 'sans espace') + ' → ' + esc(vers) + '</b><span class="histo">' + esc(String(x.espace_demande_le || '').slice(0, 10).split('-').reverse().join('/')) + '</span></div>' +
      (x.espace_demande_motif ? '<p class="renfort-motif">« ' + esc(x.espace_demande_motif) + ' »</p>' : '') +
      (lecture ? '' : '<label class="histo" for="esp-rep">Réponse visible par l\'exposant (facultatif)</label><input class="edit" id="esp-rep" maxlength="500">' +
        '<div class="actions"><button type="button" class="btn petit" data-espace-ok="1">Accepter : ' + esc(vers) + '</button><button type="button" class="btn sec petit" data-espace-ok="0">Refuser</button></div>') + '</div>';
  }
  // Demandes d'une personne ou d'un véhicule de plus : FLORE accorde (le plafond monte) ou refuse
  function blocRenforts(x) {
    var L = (D.renforts || []).filter(function (r) { return r.exposant_id === x.id; });
    var plafond = '<p class="histo" style="margin:6px 0 0">Autorisés : ' + (x.equipe_max || 2) + ' personne(s), ' + (x.vehicules_max === 0 ? 0 : (x.vehicules_max || 1)) + ' véhicule(s).</p>';
    if (!L.length) return plafond;
    return plafond + '<div class="renforts">' + L.map(function (r) {
      var quoi = r.nombre + ' ' + (r.objet === 'equipe' ? 'personne' : 'véhicule') + (r.nombre > 1 ? 's' : '') + ' de plus';
      var tete = '<div class="renfort-tete"><b>' + esc(quoi) + '</b><span class="histo">' + esc(String(r.cree_le || '').slice(0, 10).split('-').reverse().join('/')) + '</span></div>' +
        '<p class="renfort-motif">« ' + esc(r.motif) + ' »</p>';
      if (r.statut !== 'en_attente') return '<div class="renfort ' + r.statut + '">' + tete + '<p class="histo" style="margin:0">' + (r.statut === 'accorde' ? 'Accordé' : 'Refusé') +
        (r.traite_par ? ' par ' + esc(quiRepond(r.traite_par)) : '') + (r.reponse ? ' : ' + esc(r.reponse) : '') + '</p></div>';
      return '<div class="renfort attente">' + tete +
        '<label class="histo" for="rf-rep-' + r.id + '">Réponse visible par l\'exposant (facultatif)</label><input class="edit" id="rf-rep-' + r.id + '" maxlength="500">' +
        '<div class="actions"><button type="button" class="btn petit" data-renfort="' + r.id + '" data-renfort-ok="1">Accorder</button>' +
        '<button type="button" class="btn sec petit" data-renfort="' + r.id + '" data-renfort-ok="0">Refuser</button></div></div>';
    }).join('') + '</div>';
  }
  // Qui a répondu, en nom (l'exposant ne le voit jamais : la base retire repondu_par de sa fiche)
  function quiRepond(email) {
    if (!email) return '';
    if (email === 'claude') return 'Claude';
    var a = (D.admins || []).filter(function (x) { return x.email === email; })[0] || (D.membres || []).filter(function (x) { return x.email === email; })[0];
    return (a && a.nom) || email;
  }
  function equipe(courant) {
    var m = {};
    D.admins.filter(function (a) { return a.role === 'comite'; }).forEach(function (a) { m[a.email] = a.nom || a.email; });
    (D.membres || []).filter(function (x) { return x.actif; }).forEach(function (x) { m[x.email] = x.nom || x.email; });
    if (courant && !m[courant]) m[courant] = courant;
    return m;
  }
  var dates = function () { return BILAN.lesDates(D ? D.p : {}); };
  var verrouille = function () { return !!D && dates().ficheFigee; };
  var jourL = function (j) { return BILAN.jourLong(j); };
  var dateFiche = function () { return jourL(D.p.date_fiche_figee || '2027-03-31'); };
  var prixOption = function (o) { var c = D.catalogue.find(function (x) { return x.code === o.option_code; }) || {}; return o.prix_ht_fige !== null && o.prix_ht_fige !== undefined ? Number(o.prix_ht_fige) : Number(c.prix_ht || 0); };
  var nonTraite = function (d) { return d.statut !== 'repondue'; };

  var TYPE_Q = {};
  function calculer() {
    TYPE_Q = {}; BILAN.formulaire({ parametres: D.p }).forEach(function (x) { TYPE_Q['q:' + x.id] = x.type; });
    var g = {};
    D.exposants.forEach(function (x) { g[x.id] = { produits: [], documents: [], options: [], demandes: [], relances: [], echanges: [] }; });
    ['produits', 'documents', 'options', 'demandes', 'relances', 'echanges'].forEach(function (k) {
      D[k].forEach(function (l) { if (g[l.exposant_id]) g[l.exposant_id][k].push(l); });
    });
    E = D.exposants.map(function (x) { return element(x, g[x.id]); });
    PAR_ID = {}; E.forEach(function (e) { PAR_ID[e.id] = e; });
  }

  // Ce qui manque, en un seul compte : côté exposant (le dossier, comme dans son espace, et les documents obligatoires à signer
  // sous « Mes engagements ») et côté FLORE (emplacement, accès, N° d'emplacement, code promo, fiche publique, messages)
  function auj() { return new Date().toISOString().slice(0, 10); }
  function libTemps(e) { return e.temps ? e.temps + ' · ' + TEMPS[e.temps] : ETAPES[e.x.etape]; }
  // Une seule prochaine action FLORE par exposant, dans l'ordre où le comité doit les faire
  function prochaineAction(x, nMes, nDocs, nProds, pubModifiee, bloquants) {
    if (nMes) return { t: 'Répondre à ' + pluriel(nMes, 'message'), ancre: 'echanges' };
    if (x.espace_demande_statut === 'en_attente') return { t: 'Répondre à la demande d\'espace', ancre: 'bloc-stand' };
    if ((D.renforts || []).some(function (r) { return r.exposant_id === x.id && r.statut === 'en_attente'; })) return { t: 'Répondre à la demande de renfort', ancre: 'bloc-logistique' };
    if (!x.acces_ouvert) return { t: 'Ouvrir l\'accès à l\'espace exposant', ancre: 'bloc-suivi', k: 'acces' };
    if (!gratuit(x) && x.facture_ticket !== 'payee' && auj() >= DEBUT_FACTURES) return x.facture_ticket === 'envoyee' ? { t: 'Pointer le paiement de l\'emplacement', ancre: 'bloc-suivi' } : { t: 'Envoyer la facture de l\'emplacement', ancre: 'bloc-suivi' };
    if (nDocs) return { t: 'Vérifier ' + pluriel(nDocs, 'document'), ancre: 'bloc-documents' };
    if (gratuit(x) && !placeOk(x)) return { t: 'Confirmer la place (gratuite)', ancre: 'bloc-suivi' };
    if (nProds && !x.produits_verifies_le) return { t: 'Vérifier les produits', ancre: 'bloc-produits' };
    if (pubModifiee) return { t: 'Mettre à jour la fiche publique', ancre: 'bloc-communication' };
    if (!x.fiche_site_active && !bloquants.length) return { t: 'Valider et mettre en ligne', ancre: 'bloc-communication' };
    if (placeOk(x) && !x.numero_emplacement) return { t: 'Attribuer l\'emplacement', ancre: 'bloc-stand' };
    if (!x.code_promo) return { t: 'Choisir le code promo', ancre: 'bloc-communication' };
    if (!x.code_promo_cree_le) return { t: 'Créer le code dans Weezevent', ancre: 'bloc-communication' };
    return null;
  }
  function element(x, g) {
    var esp = ESPACES[x.espace] && x.espace !== 'nd' ? x.espace : 'nd';
    var inactif = x.etape === 'refuse' || x.etape === 'desiste';
    var prospect = x.etape === 'prospect';
    var exposant = x.type_contact === 'exposant';
    var engage = exposant && !prospect && !inactif;
    var dossier = placeOk(x) ? 'confirmee' : 'a_confirmer';
    var suivi = engage && (x.acces_ouvert || dossier === 'confirmee');
    var bilan = BILAN && exposant ? BILAN.bilan({ exposant: x, documents: g.documents, produits: g.produits, parametres: D.p, contenus: D.cgv || [] }) : null;
    // Les CGV se signent dans « Mes engagements » (document « cgv ») : la case cgv_acceptees ne compte pas en double
    var cgvASigner = !!(SIG && SIG.disponible() && SIG.actifs().some(function (d) { return d.code === 'cgv'; }));
    var aSigner = engage && SIG && SIG.disponible() ? SIG.aSigner(x.id).filter(function (d) { return d.obligatoire; }) : [];
    var manqExp = !engage ? [] : (bilan ? bilan.reste.filter(function (m) { return !(cgvASigner && m.champ === 'cgv_acceptees'); }) : [])
      .concat(aSigner.map(function (d) { return { texte: 'Signer « ' + d.titre + ' »', page: 'engagements', champ: 'sig:' + d.code, signature: true }; }));
    var pubModifiee = !!(x.fiche_site_active && D.modifiees && D.modifiees.indexOf(x.id) >= 0);
    var demOuvertes = g.demandes.filter(nonTraite);
    var aVerifier = g.documents.filter(function (d) { return d.etat === 'recu'; });
    var manqFlore = [];
    if (demOuvertes.length) manqFlore.push({ k: 'messages', t: pluriel(demOuvertes.length, 'message') + ' à traiter' });
    if (x.espace_demande_statut === 'en_attente') manqFlore.push({ k: 'espace', t: 'Demande d\'espace à traiter : ' + (ESPACES[x.espace_demande] || 'autre espace') });
    var renfAtt = (D.renforts || []).filter(function (r) { return r.exposant_id === x.id && r.statut === 'en_attente'; }).length;
    if (renfAtt) manqFlore.push({ k: 'renfort', t: pluriel(renfAtt, 'demande', 'demandes') + ' de personne ou de véhicule en plus à traiter' });
    if (engage) {
      if (gratuit(x)) { if (!placeOk(x)) manqFlore.push({ k: 'paiement', t: 'Place gratuite à confirmer (Cocon)' }); }
      else if (x.facture_ticket !== 'payee') manqFlore.push({ k: 'paiement', t: x.facture_ticket === 'envoyee' ? 'Emplacement : facture envoyée, pas encore payée' : 'Emplacement à facturer' + (auj() < DEBUT_FACTURES ? ' (à partir du 1er janvier)' : '') });
      if (!x.acces_ouvert) manqFlore.push({ k: 'acces', t: 'Accès fermé : l\'exposant ne peut pas remplir son dossier' });
      if (placeOk(x) && !x.numero_emplacement) manqFlore.push({ k: 'numero', t: 'N° d\'emplacement à attribuer' });
      if (!x.code_promo) manqFlore.push({ k: 'promo', t: 'Code promo à choisir' });
      else if (!x.code_promo_cree_le) manqFlore.push({ k: 'promo', t: 'Code promo à créer dans Weezevent' });
      if (pubModifiee) manqFlore.push({ k: 'site', t: 'Fiche publique à mettre à jour' });
      if (aVerifier.length) manqFlore.push({ k: 'docs', t: pluriel(aVerifier.length, 'document reçu', 'documents reçus') + ' à vérifier' });
      if (g.produits.length && !x.produits_verifies_le) manqFlore.push({ k: 'produits', t: 'Produits à vérifier' });
    }
    var refaire = g.documents.some(function (d) { return d.etat === 'a_refaire'; });
    // À vérifier par le comité : chaque point se règle d'un clic dans la case « À vérifier » de la fiche
    var verif = [];
    if (engage) {
      aVerifier.forEach(function (d) { verif.push({ k: 'doc', doc: d }); });
      if (g.produits.length && !x.produits_verifies_le) verif.push({ k: 'produits', n: g.produits.length });
      if (x.espace_demande_statut === 'en_attente') verif.push({ k: 'lien', t: 'Demande d\'espace : ' + (ESPACES[x.espace_demande] || 'autre espace'), ancre: 'bloc-stand' });
      if (renfAtt) verif.push({ k: 'lien', t: pluriel(renfAtt, 'demande') + ' de personne ou de véhicule en plus', ancre: 'bloc-logistique' });
      if (pubModifiee) verif.push({ k: 'lien', t: 'Fiche publique modifiée par l\'exposant', ancre: 'bloc-communication', bouton: 'Relire' });
    }
    // Ce qui empêche de valider le dossier et de mettre la fiche en ligne
    var bloquants = [];
    if (engage) {
      if (!gratuit(x) && x.facture_ticket !== 'payee') bloquants.push('l\'emplacement n\'est pas payé');
      if (aVerifier.length) bloquants.push(pluriel(aVerifier.length, 'document') + ' à vérifier');
      if (refaire) bloquants.push('un document est à refaire');
      if (gratuit(x)) { /* le Cocon n'a pas de produits */ }
      else if (!g.produits.length) bloquants.push('aucun produit déclaré');
      else if (!x.produits_verifies_le) bloquants.push('les produits ne sont pas vérifiés');
      var manqVal = manqExp.filter(function (m) { return PAGES_VALIDATION.indexOf(m.page) >= 0; });
      if (manqVal.length) bloquants.push(pluriel(manqVal.length, 'information manquante', 'informations manquantes') + ' côté exposant');
    }
    var temps = !engage ? null : x.fiche_site_active ? (!manqExp.length && x.numero_emplacement ? 4 : 3) : placeOk(x) ? 2 : 1;
    if (temps >= 3 && auj() >= JOUR_J) temps = 5;
    var prochaine = !engage ? null : prochaineAction(x, demOuvertes.length, aVerifier.length, g.produits.length, pubModifiee, bloquants);
    var dts = [x.cree_le, x.maj_le, x.derniere_connexion].concat(g.relances.map(function (r) { return r.le; }), g.demandes.map(function (d) { return d.cree_le; }), g.echanges.map(function (c) { return c.le; })).filter(Boolean).sort();
    var derniere = dts[dts.length - 1] || null;
    var age = jours(derniere);
    var point, raison;
    if (inactif) { point = 'gris'; raison = ETAPES[x.etape]; }
    else if (prospect) { point = 'gris'; raison = 'Prospect'; }
    else if (!exposant) { point = PRISES.indexOf(x.etape) >= 0 ? 'vert' : 'orange'; raison = ETAPES[x.etape]; }
    else if (x.etape === 'conforme' || (suivi && !manqExp.length && placeOk(x))) { point = 'vert'; raison = x.etape === 'conforme' ? 'Conforme' : 'Complet'; }
    else if (refaire) { point = 'rouge'; raison = 'Document à refaire'; }
    else if (age !== null && age > SANS_NOUVELLES) { point = 'rouge'; raison = 'Sans nouvelles depuis ' + age + ' jours'; }
    else if (verrouille() && manqExp.length) { point = 'rouge'; raison = 'Fiche figée et incomplète'; }
    else { point = 'orange'; raison = !x.acces_ouvert ? 'Accès fermé' : manqExp.length ? pluriel(manqExp.length, 'information manquante', 'informations manquantes') : !placeOk(x) ? (gratuit(x) ? 'Place à confirmer' : 'Emplacement à payer') : 'En cours'; }
    var nom = x.nom_affiche || x.raison_sociale || x.slug;
    return {
      x: x, id: x.id, nom: nom, esp: esp, point: point, raison: raison, age: age, derniere: derniere, temps: temps, prochaine: prochaine, bloquants: bloquants,
      codeTemps: inactif || prospect ? x.etape : temps ? 't' + temps : '',
      verif: verif, dossier: dossier, bilan: bilan, suivi: suivi, engage: engage, pubModifiee: pubModifiee, manqExp: manqExp, manqFlore: manqFlore, aSigner: aSigner,
      rel: g.relances, relOuvertes: g.relances.filter(function (r) { return r.message && !r.traitee_le; }),
      derniereRelance: g.relances.length ? g.relances[g.relances.length - 1].le : null,
      prods: g.produits, docs: g.documents, opts: g.options, dem: g.demandes, ech: g.echanges, demOuvertes: demOuvertes.length,
      tel: x.telephone || x.tel_jour_j || '', mail: x.email || (x.emails_acces || [])[0] || '', inactif: inactif, prospect: prospect, exposant: exposant,
      rech: [nom, x.raison_sociale, x.responsable, x.email, (x.emails_acces || []).join(' '), x.telephone, x.tel_jour_j, x.ville, x.slug, x.categorie_offre, x.activite, x.code_promo].join(' ').toLowerCase(),
      chiffres: [x.telephone, x.tel_jour_j].join(' ').replace(/\D/g, '')
    };
  }

  // ================================================================== Relances par e-mail (vouvoiement, sans téléphone de FLORE)
  function prenom(x) { var r = (x.responsable || '').trim().split(/\s+/).filter(function (m) { return m && m !== m.toUpperCase(); }); return r[0] || ''; }
  function relanceDe(e) {
    var x = e.x, p = prenom(x), bj = 'Bonjour' + (p ? ' ' + p : '') + ',\n\n', sig = '\n\nL\'équipe FLORE';
    if (!x.acces_ouvert || e.prospect) {
      return { motif: 'sans_nouvelles', objet: 'FLORE 2027 · Votre participation au festival', corps: bj +
        'Nous revenons vers vous au sujet de FLORE, le premier festival sans gluten et sans lactose, le samedi 17 avril 2027 à Ainterexpo, Bourg-en-Bresse.\n\n' +
        'Souhaitez-vous y participer ? Répondez simplement à ce mail : nous vous expliquons tout et nous vous ouvrons votre espace exposant.\n\nAu plaisir de vous lire,' + sig };
    }
    var lignes = ORDRE_PAGES.map(function (pg) {
      var L = e.manqExp.filter(function (m) { return m.page === pg; });
      return L.length ? '- ' + TITRES_PAGE[pg] + ' : ' + L.map(function (m) { return m.texte; }).join(', ') : '';
    }).filter(Boolean);
    if (x.facture_ticket === 'envoyee') lignes.push('- Le paiement de votre emplacement, dans Mes paiements de votre espace : c\'est lui qui confirme votre place');
    if (lignes.length) {
      return { motif: e.manqExp.length ? 'pieces_manquantes' : 'ticket_non_paye', objet: 'FLORE 2027 · Votre dossier exposant, il manque quelques éléments', corps: bj +
        'Merci pour votre participation à FLORE. Pour finaliser votre dossier, il nous manque encore :\n\n' + lignes.join('\n') +
        '\n\nTout se complète dans votre espace exposant : https://espace.flore-festival.fr, avec l\'adresse ' + ((x.emails_acces || [])[0] || e.mail) +
        '. Votre fiche reste modifiable jusqu\'au ' + dateFiche() + ' inclus.\n\nUne question ? Répondez simplement à ce mail.\n\nBelle journée,' + sig };
    }
    return { motif: 'sans_nouvelles', objet: 'FLORE 2027 · Des nouvelles de votre côté ?', corps: bj +
      'Nous prenons de vos nouvelles avant FLORE. Tout se passe bien de votre côté ? Une question, répondez simplement à ce mail.\n\nBelle journée,' + sig };
  }
  function invitationDe(e) {
    var x = e.x, p = prenom(x);
    return { motif: 'invitation', objet: 'FLORE 2027 · Votre espace exposant est ouvert', corps: 'Bonjour' + (p ? ' ' + p : '') + ',\n\n' +
      'Votre espace exposant FLORE est ouvert. Vous y renseignez tout ce qu\'il faut pour le festival : coordonnées, communication, produits, documents et logistique.\n\n' +
      'Pour vous connecter : https://espace.flore-festival.fr avec l\'adresse ' + (x.emails_acces || []).join(' ou ') + '. Vous recevrez un code par e-mail, sans mot de passe.\n\n' +
      'Tout s\'enregistre au fur et à mesure, il n\'y a rien à envoyer : vous pouvez compléter votre fiche jusqu\'au ' + dateFiche() + ' inclus. Votre place est confirmée par le paiement de l\'emplacement, sur devis, par virement, à partir du ' + jourL(D.p.date_paiement_emplacement || '2027-01-01') + '.\n\nAu plaisir de vous accueillir,\n\nL\'équipe FLORE' };
  }
  var GROUPES = {
    sans_nouvelles: { titre: 'Sans nouvelles depuis plus de ' + SANS_NOUVELLES + ' jours', objet: 'FLORE 2027 · Des nouvelles de votre côté ?',
      corps: function () { return 'Bonjour,\n\nNous revenons vers vous au sujet de FLORE, le samedi 17 avril 2027 à Ainterexpo, Bourg-en-Bresse. Où en êtes-vous ? Une question, répondez simplement à ce mail.\n\nBelle journée,\n\nL\'équipe FLORE'; } },
    pieces_manquantes: { titre: 'Dossier incomplet', objet: 'FLORE 2027 · Votre dossier exposant n\'est pas encore complet',
      corps: function () { return 'Bonjour,\n\nVotre dossier exposant FLORE n\'est pas encore complet. Connectez-vous sur https://espace.flore-festival.fr avec votre adresse habituelle : la page d\'accueil de votre espace vous indique ce qu\'il reste à faire, jusqu\'au ' + dateFiche() + ' inclus.\n\nUne question ? Répondez simplement à ce mail.\n\nBelle journée,\n\nL\'équipe FLORE'; } },
    ticket_non_paye: { titre: 'Emplacement non payé (devis envoyé)', objet: 'FLORE 2027 · Votre devis d\'emplacement',
      corps: function () { return 'Bonjour,\n\nVotre devis d\'emplacement vous a été envoyé par e-mail. Son règlement par virement confirme votre place à FLORE. Si vous ne le retrouvez pas, répondez simplement à ce mail et nous vous le renvoyons.\n\nBelle journée,\n\nL\'équipe FLORE'; } }
  };
  var ORDRE_GROUPES = ['sans_nouvelles', 'pieces_manquantes', 'ticket_non_paye'];
  function dansGroupe(e, k) {
    if (e.inactif || e.prospect) return false;
    if (k === 'sans_nouvelles') return e.age !== null && e.age > SANS_NOUVELLES && e.point === 'rouge';
    if (k === 'pieces_manquantes') return !!(e.x.acces_ouvert && e.manqExp.length);
    return e.x.facture_ticket === 'envoyee';
  }
  var aRelancer = function (e) { return ORDRE_GROUPES.some(function (k) { return dansGroupe(e, k); }); };
  function membresGroupe(k) { return E.filter(function (e) { return dansGroupe(e, k); }); }

  // ================================================================== Écritures
  async function ecrire(fn, ok) {
    try { await fn(); if (ok) toast(ok); await rafraichir(); return true; }
    catch (e) { toast(erreurTexte(e)); return false; }
  }
  async function majStructure(id, patch, ok, depuis) {
    return ecrire(async function () {
      // depuis : maj_le lu à l'ouverture de la fiche ; si quelqu'un l'a modifiée entre-temps, rien n'est écrasé
      var qy = db.from('exposants').update(patch).eq('id', id); if (depuis) qy = qy.eq('maj_le', depuis);
      var r = await q(qy.select('id'));
      if (!r.length) throw new Error(depuis ? 'Rien n\'est enregistré : quelqu\'un a modifié cette fiche entre-temps (ou vos droits ne le permettent pas). Rechargez pour voir sa version, puis refaites votre modification.' : 'Vous ne pouvez modifier que les structures qui vous sont attribuées.');
    }, ok || 'Enregistré');
  }
  // Relance par e-mail : notée au clic, annulable 10 secondes (la base permet à l'auteur de la retirer pendant une heure)
  async function noterRelance(ids, motif, objet, groupee) {
    var lignes = ids.map(function (id) { return { exposant_id: id, motif: motif, objet: objet || null, groupee: !!groupee }; });
    try {
      var r = await q(db.from('relances').insert(lignes).select('id'));
      var faits = (r || []).map(function (x) { return x.id; });
      await rafraichir();
      var t = ids.length > 1 ? pluriel(ids.length, 'relance notée', 'relances notées') : 'Relance notée';
      if (CAP.echanges && faits.length) toastAction(t, 'Annuler', async function () {
        try { await q1(db.from('relances').delete().in('id', faits).select('id')); toast('Relance retirée'); await rafraichir(); } catch (e) { toast(erreurTexte(e)); }
      });
      else toast(t);
    } catch (e) { toast(erreurTexte(e)); }
  }
  async function majMessage(id, patch, ok) {
    return ecrire(async function () {
      var r = await q(db.from('demandes').update(patch).eq('id', id).select('id'));
      if (!r.length) throw new Error('Vous ne pouvez pas modifier ce message.');
    }, ok);
  }
  async function rafraichir() {
    var py = window.scrollY;
    await charger();
    if (!actif) return;
    if (etat.vue === 'structure' && etat.mode === 'exposant') {
      majOnglets();
      var fr = document.getElementById('vue-exposant');
      if (fr && rafraichir.espace) { rafraichir.espace = false; fr.src = fr.src.replace(/&v=[^#&]*/, '&v=' + Date.now().toString(36)); }
      return;
    }
    await rendre(true);
    window.scrollTo(0, py);
  }

  // ================================================================== Modifications non enregistrées (une seule barre « Enregistrer »)
  function champsSuivis() { return Array.prototype.slice.call(document.querySelectorAll('#vue [data-f], #vue [data-r], #vue [data-o]')); }
  function valeurChamp(el) { return el.type === 'checkbox' ? String(el.checked) : el.value; }
  function memoriserChamps() { champsSuivis().forEach(function (el) { el.dataset.init = valeurChamp(el); }); majBarre(); }
  function champsModifies() { return champsSuivis().filter(function (el) { return el.dataset.init !== undefined && valeurChamp(el) !== el.dataset.init; }); }
  var sale = function () { return actif && !!document.getElementById('enr-barre') && champsModifies().length > 0; };
  function majBarre() {
    var b = document.getElementById('enr-barre'); if (!b) return;
    var n = champsModifies().length;
    b.hidden = !n;
    b.classList.remove('alerte');
    var m = b.querySelector('.enr-texte'); if (m) m.textContent = n ? pluriel(n, 'modification non enregistrée', 'modifications non enregistrées') : '';
    // Un seul bouton lime à l'écran : « Écrire » cède la place à « Enregistrer »
    var w = document.getElementById('btn-ecrire'); if (w) w.classList.toggle('lime', !n);
  }
  function barreEnregistrer() {
    return '<div class="enr-barre" id="enr-barre" hidden role="region" aria-label="Modifications non enregistrées"><span class="enr-texte"></span>' +
      '<button type="button" class="lien" data-action="enr-annuler">Annuler les modifications</button>' +
      '<button type="button" class="btn lime" data-action="enr">Enregistrer</button></div>';
  }
  // Quitter la fiche ou les réglages avec des modifications : la navigation est retenue et la barre le signale
  window.addEventListener('hashchange', function (ev) {
    if (!sale()) return;
    var avant = ev.oldURL ? ev.oldURL.slice(ev.oldURL.indexOf('#')) : '';
    if (!avant || avant === FLORE_ROUTE.hash()) return;
    ev.stopImmediatePropagation();
    history.replaceState(null, '', FLORE_ROUTE.lien(avant));
    var b = document.getElementById('enr-barre');
    if (b) { b.classList.add('alerte'); b.querySelector('.enr-texte').textContent = 'Enregistrez ou annulez vos modifications avant de quitter cette page.'; b.scrollIntoView({ block: 'nearest' }); }
  });
  window.addEventListener('beforeunload', function (ev) { if (sale()) { ev.preventDefault(); ev.returnValue = ''; } });

  // ================================================================== Navigation
  // Cinq entrées ; « structure » et « nouvelle » s'ouvrent depuis Suivi, Qui vend quoi ou Argent (lien retour)
  var VUES = [['suivi', 'Suivi'], ['offre', 'Qui vend quoi'], ['argent', 'Argent'], ['cartes', 'Cartes de stand'], ['exports', 'Exports'], ['reglages', 'Réglages']];
  var RETOURS = { afaire: 'Le hall', comite: 'Ma file', suivi: 'Exposants', offre: 'Qui vend quoi', argent: 'Argent' };
  var FILTRES = { 'a-verifier': 'À vérifier', nouveautes: 'Nouveautés', 'a-relancer': 'À relancer', messages: 'Messages à traiter', 'sans-promo': 'Sans code promo', prospects: 'Prospects', 'a-signer': 'Documents à signer' };
  var vuesVisibles = function () {
    if (DEMO_ADMIN) return [['afaire', 'Le hall'], ['comite', 'Vue comité']];
    if (DEMO) return [['comite', 'Ma file']];
    var L = VUES.filter(function (v) { return v[0] !== 'reglages' || peutEcrire(); });
    // Admin : « À faire » en premier, une carte par exposant qui attend FLORE (15/12/2026)
    // Admin (20/12/2026) : « Qui vend quoi » est fondu dans le hall (jauges et manques par espace), « Suivi » devient « La liste »
    if (estAdmin()) L = [['afaire', 'Le hall']].concat(L.filter(function (v) { return v[0] !== 'offre'; }).map(function (v) { return v[0] === 'suivi' ? ['suivi', 'La liste'] : v; }));
    // Comité : ni chiffres ni argent (règle de Morgan du 15/12)
    return D && estComite() ? [['comite', 'Ma file']].concat(L.filter(function (v) { return v[0] !== 'argent'; })) : L;
  };
  // Anciennes adresses : remplacées sans entrée d'historique
  var ANCIENNES = { accueil: 'suivi', relances: 'suivi/a-relancer', messages: 'suivi/messages', demandes: 'suivi/messages', contacts: 'suivi', textes: 'reglages' };
  function lireHash(reste) {
    var partie = String(reste || '').split('#')[0].split('?')[0], m = partie.split('/').filter(Boolean), v = m[0] || 'suivi';
    etat.racine = !m[0];
    if (DEMO_ADMIN && v !== 'comite') { etat.fiche = null; etat.mode = null; etat.vue = 'afaire'; etat.retour = 'afaire'; return true; }
    if (v === 'afaire') { if (!estAdmin()) { FLORE_ROUTE.aller(lien('suivi'), true); return false; } etat.fiche = null; etat.mode = null; etat.vue = 'afaire'; etat.retour = 'afaire'; return true; }
    if (DEMO || v === 'comite') { etat.fiche = null; etat.mode = null; etat.vue = 'comite'; etat.retour = 'comite'; return true; }
    if (/^[0-9a-f-]{36}$/.test(m[1] || '') && v !== 'structure') { FLORE_ROUTE.aller(lien('structure/' + m[1]), true); return false; }
    if (ANCIENNES[v]) { FLORE_ROUTE.aller(lien(ANCIENNES[v]), true); return false; }
    if (v === 'structure' && /^[0-9a-f-]{36}$/.test(m[1] || '')) {
      etat.vue = 'structure'; etat.mode = m[2] === 'exposant' ? 'exposant' : null;
      if (etat.fiche !== m[1]) { etat.histoTout = false; etat.filTout = false; etat.ech = null; etat.plis = {}; }
      etat.fiche = m[1]; return true;
    }
    etat.fiche = null; etat.mode = null;
    if (v === 'nouvelle') { etat.vue = 'nouvelle'; return true; }
    if (v === 'reglages' && !peutEcrire()) { FLORE_ROUTE.aller(lien('suivi'), true); return false; }
    etat.vue = VUES.some(function (x) { return x[0] === v; }) ? v : 'suivi';
    if (etat.vue === 'suivi') etat.filtre = FILTRES[m[1]] ? m[1] : '';
    if (RETOURS[etat.vue]) etat.retour = etat.vue;
    return true;
  }
  function majOnglets() {
    var zone = document.getElementById('sous-onglets');
    if (!zone) return;
    var nbDem = D ? D.demandes.filter(nonTraite).length : 0;
    var ici = etat.vue === 'structure' ? etat.retour : etat.vue === 'nouvelle' ? 'suivi' : etat.vue;
    var liens = vuesVisibles().map(function (v) {
      var nb = v[0] === 'suivi' ? nbDem : 0;
      return '<a href="' + lien(v[0]) + '"' + (ici === v[0] ? ' aria-current="page"' : '') + '><span>' + esc(v[1]) + '</span>' + (nb ? '<span class="nb" title="' + esc(pluriel(nb, 'message') + ' à traiter') + '">' + nb + '</span>' : '') + '</a>';
    }).join('') + '<a class="qg-externe" href="https://espace.flore-festival.fr" target="_blank" rel="noopener"><span>Espace exposant</span><span aria-hidden="true">↗</span></a>';
    var champ = document.getElementById('expo-cherche');
    if (champ && zone.contains(champ)) { zone.querySelectorAll(':scope > a').forEach(function (a) { a.remove(); }); zone.insertAdjacentHTML('beforeend', liens); return; }
    zone.innerHTML = '<div class="expo-cherche" role="search"><input type="search" id="expo-cherche" placeholder="Trouver un exposant" aria-label="Trouver un exposant (raccourci : /)" autocomplete="off">' +
      '<div class="expo-resultats" id="expo-resultats" hidden></div></div>' + liens;
  }
  function chercher(t) {
    t = String(t || '').trim().toLowerCase();
    var chif = t.replace(/\D/g, '');
    if (!t) return [];
    return E.filter(function (e) { return e.rech.indexOf(t) >= 0 || (chif.length >= 4 && e.chiffres.indexOf(chif) >= 0); })
      .sort(function (a, b) { return (b.nom.toLowerCase().indexOf(t) === 0) - (a.nom.toLowerCase().indexOf(t) === 0) || a.nom.localeCompare(b.nom, 'fr'); });
  }
  function majResultats() {
    var champ = document.getElementById('expo-cherche'), z = document.getElementById('expo-resultats');
    if (!champ || !z) return;
    var L = chercher(champ.value);
    if (!champ.value.trim()) { z.hidden = true; z.innerHTML = ''; return; }
    z.hidden = false;
    z.innerHTML = L.length ? L.slice(0, 8).map(function (e, i) {
      return '<button type="button" class="expo-res' + (i === 0 ? ' premier' : '') + '" data-fiche="' + e.id + '"><i class="pt p-' + e.point + '"></i><span><b>' + esc(e.nom) + '</b><small>' + esc([e.esp !== 'nd' ? ESPACES[e.esp] : '', libTemps(e)].filter(Boolean).join(' · ')) + '</small></span></button>';
    }).join('') + (L.length > 8 ? '<a class="expo-res-tous" href="' + lien('suivi') + '" data-chercher-tout>' + esc('Voir les ' + L.length + ' résultats') + '</a>' : '')
      : '<p class="expo-res-vide">Aucun exposant ne correspond.</p>';
  }
  function rendre(silencieux) {
    if (!D) return;
    majOnglets();
    document.body.classList.remove('menu-ouvert');
    if (etat.vue === 'argent' && estComite()) etat.vue = 'comite';
    if (etat.vue === 'afaire' && !estAdmin()) etat.vue = 'suivi';
    var f = { afaire: vueAFaire, comite: vueComite, suivi: vueSuivi, offre: vueOffre, argent: vueArgent, cartes: vueCartes, exports: vueExports, reglages: vueReglages, nouvelle: vueNouvelle, structure: vueStructure }[etat.vue] || vueSuivi;
    if (!silencieux) window.scrollTo(0, 0);
    var r = f();
    if (r && r.then) return r.catch(function (e) { $('#vue').innerHTML = '<div class="vide">' + esc(erreurTexte(e)) + '</div>'; });
    return r;
  }

  // ================================================================== Suivi : la liste
  function filtrer(sansRecherche) {
    var t = sansRecherche ? '' : etat.recherche.trim().toLowerCase(), chif = t.replace(/\D/g, '');
    var f = etat.filtre;
    return E.filter(function (e) {
      if (f === 'a-relancer' && !aRelancer(e)) return false;
      if (f === 'messages' && !e.demOuvertes) return false;
      if (f === 'nouveautes' && !(e.nouv && e.nouv.length)) return false;
      if (f === 'a-verifier' && !(e.verif && e.verif.length)) return false;
      if (f === 'sans-promo' && !sansCodePromo(e)) return false;
      if (f === 'prospects' && !e.prospect) return false;
      if (f === 'a-signer' && !(e.suivi && SIG && SIG.aSigner(e.id).length)) return false;
      if (!etat.inactifs && e.inactif && etat.etape !== e.codeTemps) return false;
      if (etat.espace && e.esp !== etat.espace) return false;
      if (etat.etape && e.codeTemps !== etat.etape) return false;
      if (etat.type && e.x.type_contact !== etat.type) return false;
      if (etat.acces && String(!!e.x.acces_ouvert) !== etat.acces) return false;
      if (etat.membre && (e.x.membre_comite || '') !== etat.membre) return false;
      if (etat.place === 'publication' ? !e.pubModifiee : etat.place && !(e.suivi && e.dossier === etat.place)) return false;
      if (t && e.rech.indexOf(t) < 0 && !(chif.length >= 4 && e.chiffres.indexOf(chif) >= 0)) return false;
      return true;
    });
  }
  function compteFiltre(k) { var avant = etat.filtre; etat.filtre = k; var n = filtrer(true).length; etat.filtre = avant; return n; }
  function avancement(e) {
    var b = e.bilan; if (!b) return '';
    var n = e.manqExp.length, complet = n === 0;
    return '<span class="dos-av' + (complet ? ' complet' : '') + '" title="' + esc(complet ? 'Rien ne manque côté exposant' : pluriel(n, 'information manquante', 'informations manquantes')) + '">' +
      '<span class="dos-barre" aria-hidden="true"><i style="width:' + b.pourcent + '%"></i></span>' +
      '<b class="mono">' + (complet ? 'Complet' : b.pourcent + ' %') + '</b></span>';
  }
  function sansPrix(o) {
    if (o.prix_ht_fige !== null && o.prix_ht_fige !== undefined) return false;
    var c = (D.catalogue || []).find(function (z) { return z.code === o.option_code; }) || {};
    return c.prix_ht === null || c.prix_ht === undefined || c.prix_ht === '';
  }
  // Historique : des mots, pas des noms de tables
  var JOURNAL_MOTS = { identite: 'son profil', dossier: 'son dossier', options: 'ses options', logistique: 'sa logistique', communication: 'sa communication',
    produits: 'ses produits', engagements: 'ses engagements', demandes: 'un message', document_ajouter: 'un document', document_retirer: 'un document' };
  var JOURNAL_ACTIONS = { enregistrement: 'a enregistré', demande: 'a écrit', ajout: 'a ajouté', modification: 'a modifié', suppression: 'a supprimé' };
  function phraseJournal(j) {
    var qui = j.qui === 'exposant' ? 'L\'exposant' : (j.qui || '');
    var sec = j.section || '', act = j.action || '';
    if (sec === 'document_ajouter') return qui + ' a déposé un document';
    if (sec === 'document_retirer') return qui + ' a retiré un document';
    return [qui, JOURNAL_ACTIONS[act] || act, JOURNAL_MOTS[sec] || sec.replace(/_/g, ' ')].filter(Boolean).join(' ');
  }

  // ================================================================== La liste (refaite le 20/12/2026)
  // Morgan : « la page liste exposant est toujours aussi galère à comprendre ». Avant : 159 lignes mêlées (exposants, prospects,
  // partenaires), cinq compteurs à zéro, une colonne « Parcours » identique pour tous. Maintenant : trois onglets (Exposants,
  // Prospects, Autres contacts) ; les exposants rangés par espace, comme dans le hall ; pour chacun quatre faits en mots simples :
  // son dossier, son emplacement, qui doit agir maintenant (toi ou l'exposant), son dernier signe. Les filtres rapides
  // (À vérifier, À relancer…) restent dans « Plus de filtres » et aux mêmes adresses.
  var ONGLETS_L = [['exposants', 'Exposants'], ['prospects', 'Prospects'], ['contacts', 'Autres contacts']];
  var ORDRE_ESP = ['jardin', 'boutique', 'cocon', 'foodtruck', 'nd'];
  var MINEURES = /^(Choisir le code promo|Créer le code dans Weezevent)$/;
  // Lire les pièces et les étiquettes, c'est Claude (décision de Morgan du 20/12/2026) : ces actions ne comptent pas « à toi »
  var LECTURE_CLAUDE = /^(Vérifier \d+ documents?|Vérifier les produits)$/;
  function ongletDe(e) { return e.prospect ? 'prospects' : e.exposant ? 'exposants' : 'contacts'; }
  // Qui doit agir maintenant : FLORE d'abord (messages, accès, documents…), sinon l'exposant (son dossier), sinon le code promo
  function quiAgit(e) {
    if (!e.engage) return { qui: 'rien', t: e.inactif ? ETAPES[e.x.etape] : '' };
    var p = e.prochaine, n = e.manqExp.length;
    if (p && LECTURE_CLAUDE.test(p.t)) return { qui: 'claude', t: p.t.replace(/^Vérifier (\d+) documents?$/, function (m, k) { return 'Lit ' + pluriel(+k, 'document reçu', 'documents reçus'); }).replace(/^Vérifier les produits$/, 'Lit ses produits et ses étiquettes'), p: p,
      puis: n ? 'Puis l\'exposant : ' + pluriel(n, 'info à remplir', 'infos à remplir') : '' };
    if (p && !MINEURES.test(p.t)) return { qui: 'toi', t: p.k === 'acces' ? 'Ouvrir son accès' : p.t, p: p };
    if (n) return { qui: 'lui', t: pluriel(n, 'info à remplir', 'infos à remplir'), puis: p ? p.t : '' };
    if (p) return { qui: 'toi', t: p.t, p: p };
    return { qui: 'rien', t: 'Rien à faire' };
  }
  function avecArobase(s) { return /@/.test(s || ''); }
  function celNom(e) {
    var x = e.x, nouv = e.nouv && e.nouv.length ? ' <span class="nouv-pastille" title="' + esc(pluriel(e.nouv.length, 'nouveauté') + ' depuis votre dernière visite') + '">' + e.nouv.length + ' nouv.</span>' : '';
    if (avecArobase(e.nom)) return '<b class="ex-sans-nom">Nom à venir' + nouv + '</b><small>' + esc(e.nom) + '</small>';
    return '<b>' + esc(e.nom) + nouv + '</b>' + (x.responsable ? '<small>' + esc(x.responsable) + '</small>' : '');
  }
  function celDossier(e) {
    var x = e.x;
    if (e.inactif) return '<span class="ex-doux">' + esc(ETAPES[x.etape]) + '</span>';
    if (!x.acces_ouvert && !placeOk(x)) return '<span class="ex-doux">Pas encore d\'accès</span>';
    if (x.fiche_site_active) return '<span class="ex-ok">En ligne sur le site</span>';
    var b = e.bilan; if (!b) return '';
    var n = e.manqExp.length;
    return '<span class="ex-dos' + (n ? '' : ' complet') + '"><span class="dos-barre" aria-hidden="true"><i style="width:' + (n ? b.pourcent : 100) + '%"></i></span><b>' + (n ? b.pourcent + ' %' : 'Complet') + '</b></span>';
  }
  function celPlace(e) {
    var x = e.x;
    if (!e.engage) return '';
    var num = x.numero_emplacement ? ' <span class="ex-num mono">' + esc(x.numero_emplacement) + '</span>' : '';
    if (gratuit(x)) return placeOk(x) ? '<span class="ex-ok">Gratuite, confirmée</span>' + num : '<span class="ex-doux">Gratuite, à confirmer</span>';
    if (x.facture_ticket === 'payee') return '<span class="ex-ok">Payé</span>' + num;
    if (x.facture_ticket === 'envoyee') return '<span>Facture envoyée</span>';
    return auj() < DEBUT_FACTURES ? '' : '<span class="ex-doux">À facturer</span>';
  }
  function celQui(e) {
    var q = quiAgit(e), x = e.x;
    if (q.qui === 'toi') {
      var bouton = q.p && q.p.k === 'acces' && estAdmin() && (x.emails_acces || []).length
        ? '<button type="button" class="btn petit acces-1clic" data-acces-liste="' + e.id + '" title="Ouvre son espace exposant. Aucun e-mail ne part : prévenez-le vous-même.">Ouvrir l\'accès</button>' : '';
      return '<span class="ex-qui toi"><span class="ex-pill">À toi</span><span class="ex-quoi">' + esc(q.t) + '</span>' + bouton + '</span>';
    }
    if (q.qui === 'claude') return '<span class="ex-qui claude"><span class="ex-pill">Claude</span><span class="ex-quoi">' + esc(q.t) + '</span>' + (q.puis ? '<small>' + esc(q.puis) + '</small>' : '') + '</span>';
    if (q.qui === 'lui') return '<span class="ex-qui lui"><span class="ex-pill">L\'exposant</span><span class="ex-quoi">' + esc(q.t) + '</span>' +
      (q.puis ? '<small>Puis à toi : ' + esc(q.puis.charAt(0).toLowerCase() + q.puis.slice(1)) + '</small>' : '') + '</span>';
    return q.t ? '<span class="ex-qui rien">' + (e.engage ? '<span class="ex-ok">' + esc(q.t) + '</span>' : '<span class="ex-doux">' + esc(q.t) + '</span>') + '</span>' : '';
  }
  function celSigne(e) {
    if (!e.derniere) return '<span class="qg-zero">·</span>';
    return '<span title="' + esc(dateC(e.derniere)) + '">' + (e.age === null ? esc(dateC(e.derniere)) : e.age === 0 ? 'aujourd\'hui' : e.age === 1 ? 'hier' : 'il y a ' + e.age + ' j') + '</span>';
  }
  function ligneHtml(e, sansPlace) {
    return '<tr class="cl ex-l esp-' + e.esp + '" data-fiche="' + e.id + '" tabindex="0" aria-label="' + esc(e.nom) + '">' +
      '<td class="ex-nom">' + celNom(e) + '</td><td class="ex-c-dos">' + celDossier(e) + '</td>' + (sansPlace === true ? '' : '<td class="ex-c-place">' + celPlace(e) + '</td>') +
      '<td class="ex-c-qui">' + celQui(e) + '</td><td class="ex-c-signe">' + celSigne(e) + '</td></tr>';
  }
  // Prospects et autres contacts : une ligne courte (qui, quoi, dernier signe)
  function ligneCourte(e) {
    var x = e.x, quoi = e.exposant ? (e.esp !== 'nd' ? ESPACES[e.esp] : 'Exposant') : TYPES[x.type_contact] || 'Contact';
    if (!e.prospect && !e.exposant) quoi += ' · ' + (ETAPES[x.etape] || '');
    if (e.inactif) quoi += ' · ' + ETAPES[x.etape];
    return '<tr class="cl ex-l ex-court esp-' + e.esp + '" data-fiche="' + e.id + '" tabindex="0" aria-label="' + esc(e.nom) + '">' +
      '<td class="ex-nom">' + (avecArobase(e.nom) ? '<b class="ex-sans-nom">' + esc(e.nom) + '</b>' : '<b>' + esc(e.nom) + '</b>') + '</td>' +
      '<td class="ex-c-quoi">' + esc(quoi) + '</td><td class="ex-c-signe">' + celSigne(e) + '</td></tr>';
  }
  function entete(sansPlace) { return '<thead><tr><th>Exposant</th><th>Son dossier</th>' + (sansPlace ? '' : '<th>Emplacement</th>') + '<th>Maintenant</th><th class="ex-c-signe">Dernier signe</th></tr></thead>'; }
  var ENTETE_C = '<thead><tr><th>Nom</th><th>Quoi</th><th class="ex-c-signe">Dernier signe</th></tr></thead>';
  function groupeHtml(titre, n, aide, lignes, esp, cols) {
    return '<tr class="qg-groupe ex-groupe"><td colspan="' + (cols || 5) + '">' + (esp ? '<span class="esp-carre esp-' + esp + '"></span>' : '') + '<b>' + esc(titre) + '</b><span class="mono">' + n + '</span>' + (aide ? '<em>' + esc(aide) + '</em>' : '') + '</td></tr>' + lignes;
  }
  var parNom = function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); };
  // Dans un espace : d'abord ce qui t'attend, puis ce qui attend l'exposant (le plus avancé d'abord), puis ce qui est prêt
  var RANG_QUI = { toi: 0, claude: 1, lui: 2, rien: 3 };
  function triExposants(a, b) {
    var qa = quiAgit(a), qb = quiAgit(b);
    return (RANG_QUI[qa.qui] - RANG_QUI[qb.qui]) || (b.demOuvertes - a.demOuvertes) ||
      ((b.bilan ? b.bilan.pourcent : 0) - (a.bilan ? a.bilan.pourcent : 0)) || parNom(a, b);
  }
  function tableExposants(F) {
    // Avant le 1er janvier, personne ne paie : la colonne Emplacement n'apparaît que si une ligne a quelque chose à dire
    var sansPlace = !F.some(function (e) { return celPlace(e); });
    var corps = ORDRE_ESP.map(function (k) {
      var G = F.filter(function (e) { return e.esp === k; }).sort(triExposants);
      if (!G.length) return '';
      var nToi = G.filter(function (e) { return quiAgit(e).qui === 'toi'; }).length;
      return groupeHtml(ESPACES[k], G.length, nToi ? nToi + ' à toi' : '', G.map(function (e) { return ligneHtml(e, sansPlace); }).join(''), k, sansPlace ? 4 : 5);
    }).join('');
    return '<div class="tb"><table class="qg-liste ex-liste' + (sansPlace ? ' sans-place' : '') + '">' + entete(sansPlace) + '<tbody>' + corps + '</tbody></table></div>';
  }
  function tableCourte(F, tri) {
    return '<div class="tb"><table class="qg-liste ex-liste ex-liste-c">' + ENTETE_C + '<tbody>' + F.slice().sort(tri || parNom).map(ligneCourte).join('') + '</tbody></table></div>';
  }
  var parRecent = function (a, b) { return String(b.derniere || '').localeCompare(String(a.derniere || '')) || parNom(a, b); };
  function listeHtml(F) {
    if (!E.length) return '<div class="vide">Aucune structure pour le moment.' + (estAdmin() ? ' <a href="' + lien('nouvelle') + '">Créer la première</a>.' : '') + '</div>';
    if (!F.length) return '<div class="vide">' + (etat.recherche ? 'Aucune structure ne correspond à « ' + esc(etat.recherche) + ' ».' : etat.filtre === 'messages' ? 'Aucun message à traiter. Tout est à jour.' : etat.qui === 'toi' ? 'Rien ne t\'attend. Tout est à jour.' : 'Aucune structure ne correspond à ces filtres.') + '</div>';
    // Recherche : tous les onglets à la fois, les exposants d'abord
    if (etat.recherche.trim()) {
      var X = F.filter(function (e) { return ongletDe(e) === 'exposants'; }), A = F.filter(function (e) { return ongletDe(e) !== 'exposants'; });
      return (X.length ? tableExposants(X) : '') + (A.length ? '<h2 class="ex-sous">Prospects et autres contacts <span class="mono">' + A.length + '</span></h2>' + tableCourte(A) : '');
    }
    var sp = !F.some(function (e) { return celPlace(e); }), tableau = function (corps) { return '<div class="tb"><table class="qg-liste ex-liste' + (sp ? ' sans-place' : '') + '">' + entete(sp) + '<tbody>' + corps + '</tbody></table></div>'; };
    if (etat.filtre === 'a-relancer') {
      var vus = {};
      return tableau(ORDRE_GROUPES.map(function (k) {
        var G = F.filter(function (e) { if (vus[e.id] || !dansGroupe(e, k)) return false; vus[e.id] = true; return true; }).sort(parNom);
        return G.length ? groupeHtml(GROUPES[k].titre, G.length, '', G.map(function (e) { return e.engage ? ligneHtml(e, sp) : ligneCourte(e).replace(/<\/tr>$/, sp ? '<td></td></tr>' : '<td></td><td></td></tr>'); }).join(''), '', sp ? 4 : 5) : '';
      }).join(''));
    }
    if (etat.filtre === 'messages') {
      var plusVieux = function (e) { return e.dem.filter(nonTraite).map(function (d) { return d.cree_le; }).sort()[0] || ''; };
      return tableau(F.slice().sort(function (a, b) { return String(plusVieux(a)).localeCompare(String(plusVieux(b))); }).map(function (e) { return ligneHtml(e, sp); }).join(''));
    }
    if (etat.filtre === 'prospects' || etat.onglet === 'prospects') return tableCourte(F, parRecent);
    if (etat.onglet === 'contacts' && !etat.filtre) return tableCourte(F);
    var Xs = F.filter(function (e) { return e.exposant && !e.prospect; }), As = F.filter(function (e) { return !(e.exposant && !e.prospect); });
    return (Xs.length ? tableExposants(Xs) : '') + (As.length ? tableCourte(As) : '');
  }
  // Ce que montre la liste : l'onglet choisi (sauf filtre rapide ou recherche, qui cherchent partout), puis « à toi » ou « l'exposant »
  function listeVisible() {
    var F = filtrer();
    if (etat.recherche.trim() || etat.filtre) return F;
    F = F.filter(function (e) { return ongletDe(e) === etat.onglet; });
    if (etat.onglet === 'exposants' && etat.qui) F = F.filter(function (e) { return quiAgit(e).qui === etat.qui; });
    return F;
  }
  // Relance groupée : adresses en Cci, texte commun, puis « Noter la relance groupée »
  function blocRelances() {
    return '<div class="rel-groupes">' + ORDRE_GROUPES.map(function (k) {
      var G = membresGroupe(k), gr = GROUPES[k], mails = adresses(G);
      if (!G.length) return '';
      return '<div class="rel-groupe"><div class="rel-titre"><b>' + esc(gr.titre) + '</b><span class="mono doux">' + G.length + '</span></div>' +
        '<div class="actions"><button type="button" class="btn sec petit" data-copier="' + esc(mails.join(', ')) + '" data-msg="' + mails.length + ' adresses copiées (à coller en Cci)">Copier les ' + mails.length + ' adresses</button>' +
        '<button type="button" class="btn sec petit" data-copier="' + esc('Objet : ' + gr.objet + '\n\n' + gr.corps()) + '">Copier le texte</button>' +
        (peutEcrire() ? '<button type="button" class="btn petit" data-groupe="' + k + '">Noter la relance groupée</button>' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  function vueSuivi() {
    var tous = E.filter(function (e) { return etat.inactifs || !e.inactif; });
    var par = function (k) { return tous.filter(function (e) { return ongletDe(e) === k; }); };
    var X = par('exposants').filter(function (e) { return e.engage; });
    var nQui = function (k) { return X.filter(function (e) { return quiAgit(e).qui === k; }).length; };
    var nToi = nQui('toi'), nLui = nQui('lui'), nClaude = nQui('claude');
    var nPayes = X.filter(function (e) { return placeOk(e.x); }).length;
    var F = listeVisible();
    var mails = adresses(F);
    var membres = equipe();
    var cherche = !!etat.recherche.trim(), filtreActif = !!etat.filtre;
    var puce = function (k) {
      var nb = compteFiltre(k), on = etat.filtre === k;
      if (k === 'a-signer' && !(SIG && SIG.disponible())) return '';
      if (k === 'prospects') return '';
      return '<a class="puce' + (on ? ' on' : '') + '" href="' + lien(on ? 'suivi' : 'suivi/' + k) + '" aria-current="' + (on ? 'true' : 'false') + '">' + esc(FILTRES[k]) + ' <span class="mono">' + nb + '</span></a>';
    };
    var nbPlus = ['espace', 'etape', 'type', 'acces', 'membre', 'place'].filter(function (k) { return etat[k]; }).length + (etat.inactifs ? 1 : 0);
    var D3 = dates();
    var onglets = '<div class="ex-onglets" role="tablist" aria-label="Qui voir">' + ONGLETS_L.map(function (o) {
      var on = !cherche && !filtreActif && etat.onglet === o[0], n = o[0] === 'exposants' ? par('exposants').length : par(o[0]).length;
      return '<button type="button" role="tab" class="ex-onglet' + (on ? ' on' : '') + '" data-ex-onglet="' + o[0] + '" aria-selected="' + on + '">' + esc(o[1]) + ' <span class="mono">' + n + '</span></button>';
    }).join('') + '</div>';
    var chiffre = function (k, n, lib, aide) {
      var on = etat.qui === k;
      return '<button type="button" class="ex-chiffre ex-' + k + (on ? ' on' : '') + '" data-ex-qui="' + k + '" aria-pressed="' + on + '" title="' + esc(aide) + '"><b class="mono">' + n + '</b><span>' + esc(lib) + '</span></button>';
    };
    var resume = etat.onglet === 'exposants' && !cherche && !filtreActif
      ? '<div class="ex-resume">' + chiffre('toi', nToi, nToi > 1 ? 'attendent ton action' : 'attend ton action', 'Un clic : seulement ceux qui t\'attendent') +
        chiffre('claude', nClaude, nClaude > 1 ? 'dossiers à lire par Claude' : 'dossier à lire par Claude', 'Pièces et étiquettes reçues : Claude les lit et tranche, toi tu gardes les vrais doutes') +
        chiffre('lui', nLui, nLui > 1 ? 'remplissent leur dossier' : 'remplit son dossier', 'Un clic : seulement ceux qui doivent compléter leur dossier') +
        '<div class="ex-chiffre fixe"><b class="mono">' + nPayes + '/' + X.length + '</b><span>emplacements payés' + (auj() < DEBUT_FACTURES ? '<small>paiement dès le 1er janvier</small>' : '') + '</span></div></div>' : '';
    var bandeFiltre = filtreActif ? '<p class="ex-filtre-actif">Filtre : <b>' + esc(FILTRES[etat.filtre] || etat.filtre) + '</b> <a class="lien" href="' + lien('suivi') + '">Revenir à la liste</a></p>' : '';
    $('#vue').innerHTML =
      '<div class="titre-vue expo-tete"><h1>Exposants</h1>' +
        (D3.prochaine ? '<p class="expo-stats"><span title="Les trois dates se règlent dans Réglages">Prochaine date : ' + esc(D3.prochaine.quand.replace(/^À partir du /, '').replace(/ \d{4}$/, '')) + ', ' + esc(D3.prochaine.titre.toLowerCase()) + '</span></p>' : '') +
        '<div class="expo-tete-actions">' +
          '<button type="button" class="btn sec" id="copier-adresses" data-copier="' + esc(mails.join(', ')) + '" data-msg="' + mails.length + ' adresses copiées"' + (mails.length ? '' : ' disabled') + '>Copier les adresses (' + mails.length + ')</button>' +
          (estComite() ? '' : '<a class="btn sec" href="' + lien('comite') + '" title="La file de cartes que voit un membre du comité">Vue comité</a>') +
          (estAdmin() ? '<a class="btn lime" href="' + lien('nouvelle') + '">Nouvelle structure</a>' : '') +
        '</div></div>' +
      onglets + resume + bandeFiltre +
      '<div class="filtres expo-filtres ex-filtres">' +
        '<input type="search" id="recherche" placeholder="Chercher : nom, e-mail, téléphone, ville" value="' + esc(etat.recherche) + '" aria-label="Rechercher dans toutes les structures">' +
        '<details class="plus-filtres"' + (etat.plusOuvert || nbPlus ? ' open' : '') + '><summary class="lien">Plus de filtres' + (nbPlus ? ' (' + nbPlus + ')' : '') + '</summary>' +
          '<div class="puces expo-puces" role="group" aria-label="Filtres rapides">' + Object.keys(FILTRES).map(puce).join('') + '</div><div class="filtres">' +
          '<select data-filtre="espace" aria-label="Espace">' + options(ESPACES, etat.espace, 'Tous les espaces') + '</select>' +
          '<select data-filtre="etape" aria-label="Temps du parcours">' + options(FILTRE_TEMPS, etat.etape, 'Tous les temps') + '</select>' +
          '<select data-filtre="type" aria-label="Type">' + options(TYPES, etat.type, 'Tous les types') + '</select>' +
          '<select data-filtre="acces" aria-label="Accès">' + options({ 'true': 'Accès ouvert', 'false': 'Accès fermé' }, etat.acces, 'Accès ouvert ou fermé') + '</select>' +
          '<select data-filtre="place" aria-label="Place">' + options(PLACES, etat.place, 'Toutes les places') + '</select>' +
          (Object.keys(membres).length ? '<select data-filtre="membre" aria-label="Comité">' + options(membres, etat.membre, 'Tout le comité') + '</select>' : '') +
          '<label class="case-cocher"><input type="checkbox" id="inactifs"' + (etat.inactifs ? ' checked' : '') + '> Refusés et désistés</label>' +
          (nbPlus ? '<button type="button" class="lien" data-action="filtres-effacer">Effacer ces filtres</button>' : '') +
        '</div></details>' +
      '</div>' +
      (etat.filtre === 'a-relancer' ? blocRelances() : '') +
      '<div id="suivi-liste">' + listeHtml(F) + '</div>';
    var r = $('#recherche');
    r.addEventListener('input', function () {
      var avant = !!etat.recherche.trim();
      etat.recherche = r.value;
      // Entrer ou sortir d'une recherche change les onglets et le résumé : l'écran se redessine, le curseur reste dans le champ
      if (avant !== !!etat.recherche.trim()) { var pos = r.selectionStart; vueSuivi(); var r2 = $('#recherche'); r2.focus(); r2.setSelectionRange(pos, pos); return; }
      var F2 = listeVisible(), m2 = adresses(F2), b = document.getElementById('copier-adresses');
      document.getElementById('suivi-liste').innerHTML = listeHtml(F2);
      if (b) { b.dataset.copier = m2.join(', '); b.dataset.msg = m2.length + ' adresses copiées'; b.textContent = 'Copier les adresses (' + m2.length + ')'; b.disabled = !m2.length; }
    });
    $('.plus-filtres').addEventListener('toggle', function (ev) { etat.plusOuvert = ev.target.open; });
  }

  // ================================================================== Vue comité : une file de cartes, un dossier à la fois (15/12/2026)
  // Pour le comité (vérifier la conformité des dossiers) : accueil personnel, progression, file triée par urgence,
  // et les MÊMES actions que la case « À vérifier » de la fiche (data-doc, data-doc-refaire, produits-verifies, data-decision).
  // Aucune écriture nouvelle : les boutons passent par les gestionnaires existants plus bas.
  var FILTRES_C = { moi: 'À moi', tous: 'Tous', corriger: 'À corriger', faits: 'Faits' };
  var dejaAccueilli = false;
  function estComite() {
    if (estAdmin()) return false;
    var em = (moi.email || '').toLowerCase(), Q = window.QG || {};
    if (D && (D.admins || []).some(function (a) { return a.role === 'comite' && String(a.email || '').toLowerCase() === em; })) return true;
    var pf = Q.profil ? Q.profil() : {};
    if (/comit/i.test(pf.fonction || '')) return true;
    var ac = (Q.moi && Q.moi.acces) || [];
    return ac.length > 0 && ac.every(function (a) { return a.rubrique === 'exposants'; });
  }
  function prenomMoi() {
    var pf = window.QG && window.QG.profil ? window.QG.profil() : {};
    return pf.prenom || (pf.nom || '').split(' ')[0] || '';
  }
  // Où en est un dossier, vu du comité
  function etatComite(e) {
    if (!e.exposant || e.inactif) return null;
    if (e.prospect) return estAdmin() && (e.x.emails_acces || []).length ? 'decider' : null;
    if (!e.engage) return null;
    if (verifComite(e).length) return 'verifier';
    if (e.docs.some(function (d) { return d.etat === 'a_refaire' && TYPES_SGSL.indexOf(d.type) >= 0; })) return 'corriger';
    if (e.x.produits_verifies_le || e.docs.some(function (d) { return d.etat === 'valide'; })) return 'fait';
    return null;   // rien déposé pour l'instant
  }
  // Le comité ne voit que les doutes sur le sans gluten et le sans lactose (décision de Morgan du 15/12/2026) :
  // étiquettes et certifications sans avis « conforme » de Claude, et produits avec un signal rouge.
  // L'administratif (assurance, Kbis, logo, photos, présentoir, hygiène, autres) reste dans « À faire » de l'admin.
  var TYPES_SGSL = ['etiquette', 'certification'];
  function produitsDoute(e) {
    return (e.prods || []).some(function (p) { return !p.sans_gluten || (!p.sans_lactose && !p.emballe) || allergenesOublies(p).length; });
  }
  function verifComite(e) {
    return (e.verif || []).filter(function (v) {
      if (v.k === 'doc') return TYPES_SGSL.indexOf(v.doc.type) >= 0 && v.doc.avis_verdict !== 'conforme';
      if (v.k === 'produits') return produitsDoute(e);
      return false;
    });
  }
  function attenteDepuis(e) {
    var d = e.docs.filter(function (z) { return z.etat === 'recu'; }).map(function (z) { return z.cree_le; }).concat([e.x.maj_le, e.x.cree_le]).filter(Boolean).sort();
    return d[0] || '';
  }
  function qui(e) { return String(e.x.membre_comite || '').toLowerCase(); }
  function fileComite(filtre) {
    var em = (moi.email || '').toLowerCase();
    var L = E.map(function (e) { return { e: e, s: etatComite(e) }; }).filter(function (c) { return c.s; });
    var rang = function (c) { return qui(c.e) === em ? 0 : !qui(c.e) ? 1 : 2; };
    var parUrgence = function (a, b) { return rang(a) - rang(b) || String(attenteDepuis(a.e)).localeCompare(String(attenteDepuis(b.e))) || a.e.nom.localeCompare(b.e.nom, 'fr'); };
    if (filtre === 'faits') return L.filter(function (c) { return c.s === 'fait'; }).sort(function (a, b) { return a.e.nom.localeCompare(b.e.nom, 'fr'); });
    if (filtre === 'corriger') return L.filter(function (c) { return c.s === 'corriger'; }).sort(parUrgence);
    var Q = L.filter(function (c) { return c.s === 'verifier' || c.s === 'decider'; });
    if (filtre === 'moi') Q = Q.filter(function (c) { return qui(c.e) === em; });
    return Q.sort(parUrgence);
  }
  // Ce qui est à vérifier, en 2 à 4 puces claires (rouge : à regarder de près ; vert : rien à signaler)
  function pucesComite(e, V) {
    var P = [], prods = e.prods || [];
    var aRelire = V.some(function (v) { return v.k === 'produits'; });
    if (aRelire) {
      var sg = prods.filter(function (p) { return !p.sans_gluten; }).length;
      var sl = prods.filter(function (p) { return !p.sans_lactose && !p.emballe; }).length;
      P.push(sg ? { c: 'rouge', t: pluriel(sg, 'produit') + ' sans la case « sans gluten »' } : { c: 'vert', t: 'Sans gluten coché partout (' + pluriel(prods.length, 'produit') + ')' });
      if (sl) P.push({ c: 'rouge', t: pluriel(sl, 'produit') + ' non emballé' + (sl > 1 ? 's' : '') + ' avec lactose' });
      else P.push({ c: 'vert', t: 'Sans lactose : rien à signaler' });
      var oubl = {}, nO = 0;
      prods.forEach(function (p) { var o = allergenesOublies(p); if (o.length) nO++; o.forEach(function (k) { oubl[NOMS_ALLERGENES[k] || k] = 1; }); });
      P.push(nO ? { c: 'rouge', t: 'Allergènes à vérifier : ' + Object.keys(oubl).slice(0, 3).join(', ').toLowerCase() } : { c: 'vert', t: 'Allergènes : cohérents avec les recettes' });
    }
    var docs = V.filter(function (v) { return v.k === 'doc'; }).map(function (v) { return v.doc; });
    var vis = docs.filter(function (d) { return TYPES_VISUELS.indexOf(d.type) >= 0; }).length, autres = docs.length - vis;
    if (vis) P.push({ c: 'orange', t: vis > 1 ? vis + ' photos ou logo à regarder' : (DOCS[docs.filter(function (d) { return TYPES_VISUELS.indexOf(d.type) >= 0; })[0].type] || 'Visuel') + ' à regarder' });
    if (autres) P.push({ c: 'orange', t: pluriel(autres, 'document') + ' à valider' });
    V.filter(function (v) { return v.k === 'lien'; }).forEach(function (v) { P.push({ c: 'orange', t: v.t }); });
    return P.slice(0, 4);
  }
  function initiales(n) { return String(n || '?').replace(/[^A-Za-zÀ-ÿ0-9 ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map(function (m) { return m[0]; }).join('').toUpperCase() || '?'; }
  function badgeQui(e) {
    var em = (moi.email || '').toLowerCase(), q = qui(e);
    if (q === em) return '<span class="cm-qui moi">Pour vous</span>';
    if (!q) return '<span class="cm-qui libre">Non attribué</span>';
    return '<span class="cm-qui">' + esc(quiRepond(e.x.membre_comite)) + '</span>';
  }
  var ICO = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  var ICO_OK = 'M5 12.5l4.5 4.5L19 7.5', ICO_ATT = 'M12 8v5M12 16v.5';
  function carteComite(c, i, lecture) {
    var e = c.e, x = e.x, esp = ['jardin', 'boutique', 'cocon'].indexOf(e.esp) >= 0 ? e.esp : 'nd';
    var tete = '<div class="cm-tete"><span class="cm-logo esp-' + esp + '" aria-hidden="true">' + esc(initiales(e.nom)) + '</span>' +
      '<span class="cm-nom"><b>' + esc(e.nom) + '</b><span class="cm-sous"><span class="cm-esp esp-' + esp + '">' + esc(esp === 'nd' ? 'Espace à définir' : ESPACES[esp]) + '</span>' + badgeQui(e) + '</span></span>' +
      (i === 0 && (c.s === 'verifier' || c.s === 'decider') ? '<span class="cm-prio">En premier</span>' : '') + '</div>';
    var ouvrir = '<button type="button" class="btn sec cm-gros" data-fiche="' + e.id + '">Ouvrir la fiche complète</button>';
    if (c.s === 'decider') {
      return '<article class="cm-carte cm-decider" data-carte="' + e.id + '">' + tete +
        '<ul class="cm-puces"><li class="orange">' + ICO(ICO_ATT) + 'Nouvelle demande de stand à trier</li><li class="gris">' + ICO(ICO_ATT) + 'SIRET actif, activité à sa place à FLORE ?</li></ul>' +
        (lecture ? '' : '<div class="cm-actions"><button type="button" class="btn lime cm-gros" data-decision="accepter" data-pour="' + e.id + '">Accepter</button><button type="button" class="btn sec cm-gros" data-decision="refuser" data-pour="' + e.id + '">Refuser</button></div>') +
        '<div class="cm-pied">' + ouvrir + '</div></article>';
    }
    if (c.s === 'fait') {
      return '<article class="cm-carte cm-fait" data-carte="' + e.id + '">' + tete +
        '<p class="cm-ok">' + ICO(ICO_OK) + 'Vérifié' + (x.produits_verifies_le ? ' le ' + esc(dateC(x.produits_verifies_le)) : '') + '</p><div class="cm-pied">' + ouvrir + '</div></article>';
    }
    if (c.s === 'corriger') {
      var R = e.docs.filter(function (d) { return d.etat === 'a_refaire'; });
      return '<article class="cm-carte cm-corriger" data-carte="' + e.id + '">' + tete +
        '<ul class="cm-puces">' + R.slice(0, 3).map(function (d) { return '<li class="rouge">' + ICO(ICO_ATT) + '<span><b>' + esc(DOCS[d.type] || d.type) + '</b>' + (d.commentaire_flore ? ' : « ' + esc(d.commentaire_flore) + ' »' : '') + '</span></li>'; }).join('') +
        '<li class="gris">' + ICO(ICO_ATT) + 'En attente de l\'exposant</li></ul><div class="cm-pied">' + ouvrir + '</div></article>';
    }
    // V : ce que cette carte montre (comité : les seuls doutes sans gluten / sans lactose ; admin : tout ce qui est à vérifier)
    var V = c.V || verifComite(e);
    var puces = pucesComite(e, V);
    var docs = V.filter(function (v) { return v.k === 'doc'; }).map(function (v) { return v.doc; });
    var prod = V.some(function (v) { return v.k === 'produits'; });
    var liens = V.filter(function (v) { return v.k === 'lien'; });
    var lignes = docs.map(function (d) {
      return '<li class="cm-doc" id="vdoc-' + d.id + '"><div class="cm-doc-l"><button type="button" class="vg cm-vg" data-voir="' + esc(d.chemin) + '" data-vignette="' + esc(d.chemin) + '" data-format="' + esc(d.format || '') + '" aria-label="Ouvrir ' + esc(DOCS[d.type] || d.type) + '">' + (/pdf/.test(d.format || '') ? 'PDF' : '') + '</button>' +
        '<span class="cm-doc-t"><button type="button" class="lien cm-doc-ouvrir" data-voir="' + esc(d.chemin) + '"><b>' + esc(DOCS[d.type] || d.type) + '</b></button><small>Reçu ' + esc(dateC(d.cree_le)) + ' · cliquez pour l\'ouvrir</small>' +
        // Avis de Claude sur la pièce (colonnes avis_claude / avis_verdict, remplies quand Claude lit le document) : une aide, la décision reste au bouton
        (d.avis_claude ? '<span class="cm-avis cm-avis-' + esc(d.avis_verdict || 'doute') + '"><b>Avis de Claude : ' + esc(d.avis_verdict === 'conforme' ? 'pièce valide' : d.avis_verdict === 'a_refaire' ? 'à refaire' : 'à regarder') + '</b> ' + esc(d.avis_claude) + '</span>' : '') + '</span>' +
        (lecture ? '' : '<span class="cm-doc-b"><button type="button" class="btn lime cm-gros" data-doc="valide" data-id="' + d.id + '">Valider</button><button type="button" class="btn sec cm-gros" data-doc-refaire="' + d.id + '" data-ou="v">À refaire</button></span>') + '</div></li>';
    }).join('');
    if (prod) lignes += '<li class="cm-doc"><div class="cm-doc-l"><span class="cm-vg cm-ico">' + ICO('M4 7h16l-1 13H5zM9 7V5a3 3 0 0 1 6 0v2') + '</span>' +
      '<span class="cm-doc-t"><b>' + esc(pluriel(e.prods.length, 'produit')) + '</b><button type="button" class="lien" data-fiche="' + e.id + '" data-vers="bloc-produits">Lire les recettes</button></span>' +
      (lecture ? '' : '<span class="cm-doc-b"><button type="button" class="btn lime cm-gros" data-action="produits-verifies" data-v="1" data-pour="' + e.id + '">Produits conformes</button></span>') + '</div></li>';
    lignes += liens.map(function (v) {
      return '<li class="cm-doc"><div class="cm-doc-l"><span class="cm-vg cm-ico">' + ICO(ICO_ATT) + '</span><span class="cm-doc-t"><b>' + esc(v.t) + '</b></span>' +
        '<span class="cm-doc-b"><button type="button" class="btn sec cm-gros" data-fiche="' + e.id + '" data-vers="' + esc(v.ancre) + '">' + esc(v.bouton || 'Répondre') + '</button></span></div></li>';
    }).join('');
    return '<article class="cm-carte' + (i === 0 ? ' cm-premiere' : '') + '" data-carte="' + e.id + '">' + tete +
      '<ul class="cm-puces">' + puces.map(function (p) { return '<li class="' + p.c + '">' + ICO(p.c === 'vert' ? ICO_OK : ICO_ATT) + '<span>' + esc(p.t) + '</span></li>'; }).join('') + '</ul>' +
      '<ul class="cm-docs">' + lignes + '</ul>' +
      '<div class="cm-pied">' + ouvrir + '<button type="button" class="lien" data-fiche="' + e.id + '" data-vers="echanges">Poser une question à l\'exposant</button></div></article>';
  }
  function anneau(fait, total, libelle) {
    var p = total ? fait / total : 0, R = 34, L = 2 * Math.PI * R;
    return '<svg class="cm-anneau" viewBox="0 0 84 84" role="img" aria-label="' + fait + ' dossiers ' + esc(libelle || 'vérifiés') + ' sur ' + total + '">' +
      '<circle cx="42" cy="42" r="' + R + '" class="fond"/><circle cx="42" cy="42" r="' + R + '" class="plein" stroke-dasharray="' + L.toFixed(1) + '" stroke-dashoffset="' + (L * (1 - p)).toFixed(1) + '" transform="rotate(-90 42 42)"/>' +
      '<text x="42" y="40" text-anchor="middle" class="pc">' + Math.round(p * 100) + ' %</text><text x="42" y="55" text-anchor="middle" class="lib">' + esc(libelle || 'vérifiés') + '</text></svg>';
  }
  function vueComite() {
    var em = (moi.email || '').toLowerCase(), lecture = !peutEcrire();
    var tous = fileComite('tous'), aMoi = tous.filter(function (c) { return qui(c.e) === em; }), libres = tous.filter(function (c) { return !qui(c.e); });
    var nFaits = fileComite('faits').length, nCorr = fileComite('corriger').length, total = nFaits + nCorr + tous.filter(function (c) { return c.s === 'verifier'; }).length;
    if (!etat.cFiltre) etat.cFiltre = aMoi.length ? 'moi' : 'tous';
    var F = fileComite(etat.cFiltre);
    var fige = (D.p && D.p.date_fiche_figee) || '2027-03-31', jF = Math.ceil((new Date(fige + 'T23:59:00+01:00') - Date.now()) / 864e5);
    var prenomM = prenomMoi();
    var gros = aMoi.length || libres.length, quoi = aMoi.length ? (aMoi.length > 1 ? 'dossiers vous attendent' : 'dossier vous attend') : (libres.length > 1 ? 'dossiers sans personne' : 'dossier sans personne');
    var sousTitre = aMoi.length ? (libres.length ? 'Et ' + pluriel(libres.length, 'dossier') + ' sans personne attribuée.' : 'Rien d\'autre en attente.') : libres.length ? 'Aucun ne vous est attribué : prenez ceux-là.' : 'Rien à vérifier pour l\'instant.';
    // Retour d'action : le dossier qu'on vient de traiter
    var celeb = '', dernier = etat.cDernier && PAR_ID[etat.cDernier]; etat.cDernier = null;
    var encore = dernier && F.some(function (c) { return c.e.id === dernier.id; });
    if (dernier && !encore) {
      var s = etatComite(dernier);
      celeb = '<div class="cm-celeb" role="status">' + ICO(ICO_OK) + '<span><b>' + esc(dernier.nom) + '</b> ' + (s === 'corriger' ? 'passe dans « À corriger » : l\'exposant voit la demande.' : s === 'fait' ? ': tout est vérifié. Merci !' : ': c\'est noté.') + '</span></div>';
    }
    var pastille = function (k) {
      var n = k === 'moi' ? aMoi.length : k === 'tous' ? tous.length : k === 'corriger' ? nCorr : nFaits, on = etat.cFiltre === k;
      return '<button type="button" class="puce cm-filtre' + (on ? ' on' : '') + '" data-cfiltre="' + k + '" aria-pressed="' + on + '">' + esc(FILTRES_C[k]) + ' <b class="mono">' + n + '</b></button>';
    };
    var vide = '';
    if (!F.length) {
      vide = etat.cFiltre === 'moi' || etat.cFiltre === 'tous'
        ? '<div class="cm-vide"><span class="cm-vide-ico">' + ICO(ICO_OK) + '</span><h2>' + (etat.cFiltre === 'moi' ? 'Vos dossiers sont vérifiés' : 'Tout est vérifié') + (prenomM ? ', bravo ' + esc(prenomM) : '') + ' !</h2><p>' + (etat.cFiltre === 'moi' && libres.length ? 'Il reste ' + pluriel(libres.length, 'dossier') + ' sans personne.' : 'Un dossier arrive ici seulement s\'il y a un doute sur le sans gluten ou le sans lactose.') + '</p>' +
          (etat.cFiltre === 'moi' && libres.length ? '<button type="button" class="btn lime cm-gros" data-cfiltre="tous">Voir tous les dossiers</button>' : '') + '</div>'
        : '<div class="cm-vide petit"><p>' + (etat.cFiltre === 'corriger' ? 'Aucun dossier en attente de correction.' : 'Aucun dossier vérifié pour l\'instant.') + '</p></div>';
    }
    $('#vue').innerHTML = (DEMO ? '<p class="cm-demo">Démo locale : données fictives, rien n\'est enregistré.</p>' : '') +
      '<section class="cm-accueil">' +
        '<div class="cm-bonjour"><p class="cm-salut">Bonjour' + (prenomM ? ' ' + esc(prenomM) : '') + '</p>' +
          '<p class="cm-chiffre"><b class="mono">' + gros + '</b><span>' + esc(quoi) + '</span></p><p class="cm-sous-t">' + esc(sousTitre) + '</p></div>' +
        '<div class="cm-prog">' + anneau(nFaits, total) + '<p class="cm-butoir"><b>' + (jF > 0 ? 'J-' + jF : 'Fiches figées') + '</b><span>Fiches figées le ' + esc(jourL(fige)) + '</span></p></div>' +
      '</section>' +
      (estAdmin() ? '<p class="cm-retour"><a class="lien" href="' + lien('suivi') + '">Revenir au suivi complet</a></p>' : '') +
      '<div class="puces cm-filtres" role="group" aria-label="Filtrer la file">' + Object.keys(FILTRES_C).map(pastille).join('') + '</div>' +
      celeb +
      (vide || '<div class="cm-file">' + F.map(function (c, i) { return carteComite(c, i, lecture); }).join('') + '</div>');
    if (celeb && F.length) { var c1 = document.querySelector('.cm-file .cm-carte'); if (c1) c1.classList.add('cm-arrive'); }
    else if (encore) { var cE = document.querySelector('.cm-carte[data-carte="' + dernier.id + '"]'); if (cE) cE.classList.add('cm-note'); }
    if (!DEMO) chargerVignettes();
  }
  // ================================================================== Vue admin « À faire » : une carte par exposant qui attend FLORE (15/12/2026)
  // Même style que « Ma file » du comité. Chaque carte = la prochaine action de FLORE et son bouton, rien d'autre.
  // Les boutons passent par les gestionnaires existants (data-acces-liste, data-code-envoyer, data-relancer, data-fiche, data-doc…).
  var FILTRES_A = { tout: 'À faire', ouvrir: 'Accès à ouvrir', verifier: 'À vérifier', messages: 'Messages', adresse: 'Sans adresse' };
  function invite(e) { return (e.rel || []).some(function (r) { return r.motif === 'invitation'; }) || !!e.x.derniere_connexion; }
  // La tâche FLORE d'un exposant, vue de l'admin (null : rien à faire de notre côté)
  function tacheAdmin(e) {
    if (e.inactif || e.prospect || !e.engage) return null;
    var x = e.x, mails = (x.emails_acces || []).length;
    if (e.demOuvertes) return { k: 'messages', ordre: 0 };
    if (!x.acces_ouvert) return mails ? { k: 'ouvrir', ordre: 1 } : { k: 'adresse', ordre: 5 };
    if (!invite(e)) return { k: 'prevenir', ordre: 2 };
    if ((e.verif || []).length) return { k: 'verifier', ordre: 3 };
    if (e.prochaine) return { k: 'autre', ordre: 4 };
    return null;
  }
  function fileAdmin(filtre) {
    var L = E.map(function (e) { return { e: e, t: tacheAdmin(e) }; }).filter(function (c) { return c.t; });
    if (filtre === 'ouvrir') L = L.filter(function (c) { return c.t.k === 'ouvrir' || c.t.k === 'prevenir'; });
    else if (filtre === 'verifier') L = L.filter(function (c) { return c.t.k === 'verifier'; });
    else if (filtre === 'messages') L = L.filter(function (c) { return c.t.k === 'messages'; });
    else if (filtre === 'adresse') L = L.filter(function (c) { return c.t.k === 'adresse'; });
    else L = L.filter(function (c) { return c.t.k !== 'adresse'; });
    return L.sort(function (a, b) { return a.t.ordre - b.t.ordre || String(attenteDepuis(a.e)).localeCompare(String(attenteDepuis(b.e))) || a.e.nom.localeCompare(b.e.nom, 'fr'); });
  }
  function payeTag(x) {
    if (x.facture_ticket === 'payee') return '<span class="cm-qui moi">Emplacement payé</span>';
    if (x.facture_ticket === 'offert') return '<span class="cm-qui moi">Place offerte</span>';
    if (gratuit(x)) return '<span class="cm-qui libre">Place à confirmer</span>';
    if (x.facture_ticket === 'envoyee') return '<span class="cm-qui">Facture envoyée</span>';
    return '<span class="cm-qui libre">Pas encore payé</span>';
  }
  function carteAdmin(c, i) {
    var e = c.e, x = e.x, k = c.t.k;
    if (k === 'verifier') return carteComite({ e: e, s: 'verifier', V: e.verif }, i, false);
    var esp = ['jardin', 'boutique', 'cocon'].indexOf(e.esp) >= 0 ? e.esp : 'nd';
    var tete = '<div class="cm-tete"><span class="cm-logo esp-' + esp + '" aria-hidden="true">' + esc(initiales(e.nom)) + '</span>' +
      '<span class="cm-nom"><b>' + esc(e.nom) + '</b><span class="cm-sous"><span class="cm-esp esp-' + esp + '">' + esc(esp === 'nd' ? 'Espace à définir' : ESPACES[esp]) + '</span>' + badgeQui(e) + payeTag(x) + '</span></span>' +
      (i === 0 ? '<span class="cm-prio">En premier</span>' : '') + '</div>';
    var mail = (x.emails_acces || [])[0] || '';
    var P = [], A = '';
    if (k === 'messages') {
      P.push({ c: 'rouge', t: pluriel(e.demOuvertes, 'message') + ' sans réponse' });
      A = '<button type="button" class="btn lime cm-gros" data-fiche="' + e.id + '" data-vers="echanges">Répondre</button>';
    } else if (k === 'ouvrir') {
      P.push({ c: 'orange', t: 'Fiche reçue, accès encore fermé' }); P.push({ c: 'gris', t: 'Connexion : ' + mail });
      A = '<button type="button" class="btn lime cm-gros" data-acces-liste="' + e.id + '" title="Ouvre son espace. Aucun e-mail ne part.">Ouvrir l\'accès</button>';
    } else if (k === 'prevenir') {
      var I = invitationDe(e);
      P.push({ c: 'vert', t: 'Accès ouvert' }); P.push({ c: 'orange', t: 'L\'exposant n\'est pas encore prévenu' });
      A = '<button type="button" class="btn lime cm-gros" data-code-envoyer="' + e.id + '" title="Supabase envoie le code et le lien de connexion depuis contact@">Envoyer le code de connexion</button>' +
        '<a class="btn sec cm-gros" href="' + esc(mailto((x.emails_acces || []).join(','), I.objet, I.corps)) + '" data-relancer="' + e.id + '" data-motif="invitation" data-objet="' + esc(I.objet) + '">Écrire l\'invitation</a>';
    } else if (k === 'adresse') {
      P.push({ c: 'orange', t: 'Pas d\'adresse de connexion : impossible d\'ouvrir son espace' });
      if (e.tel) P.push({ c: 'gris', t: 'Téléphone : ' + e.tel });
      A = '<button type="button" class="btn lime cm-gros" data-fiche="' + e.id + '" data-vers="bloc-coordonnees">Ajouter son adresse</button>';
    } else {
      P.push({ c: 'orange', t: e.prochaine.t });
      A = '<button type="button" class="btn lime cm-gros" data-fiche="' + e.id + '" data-vers="' + esc(e.prochaine.ancre || '') + '">' + esc(e.prochaine.t) + '</button>';
    }
    return '<article class="cm-carte' + (i === 0 ? ' cm-premiere' : '') + '" data-carte="' + e.id + '">' + tete +
      '<ul class="cm-puces">' + P.map(function (p) { return '<li class="' + p.c + '">' + ICO(p.c === 'vert' ? ICO_OK : ICO_ATT) + '<span>' + esc(p.t) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="cm-actions">' + A + '</div>' +
      '<div class="cm-pied"><button type="button" class="btn sec cm-gros" data-fiche="' + e.id + '">Ouvrir la fiche complète</button></div></article>';
  }
  // ================================================================== Le hall (19/12/2026, demande de Morgan)
  // « Voir tout en même temps, ce n'est pas possible » : une image du festival d'abord (un stand dessiné par exposant,
  // rangé dans son espace, avec une pastille : il t'attend / on attend l'exposant / prêt), puis UN stand à la fois.
  // Le stand ouvert montre seulement ce qui t'attend (la carte « À faire » existante, mêmes boutons) et ce qu'on attend
  // de l'exposant. Même vue que « À faire » (etat.vue = 'afaire') : tous les gestionnaires de clic existants s'appliquent.
  var HL_ESP = [['jardin', 'Jardin des Saveurs'], ['boutique', 'Boutique Flore'], ['cocon', 'Le Cocon'], ['nd', 'Espace à choisir']];
  var HL_LUI = { coordonnees: 'Son profil', stand: 'Son stand', produits: 'Ses produits', communication: 'Sa communication', documents: 'Ses documents', logistique: 'Sa logistique', engagements: 'Ses engagements' };
  var HL_COUL = { jardin: '#3E9A4D', boutique: '#C24D8E', cocon: '#7D57C1', nd: '#8A9AAB' };
  function hlPourMoi(e) {
    var t = tacheAdmin(e); if (!t) return 0;
    return Math.max(1, (e.demOuvertes || 0) + (e.verif || []).length + (t.k === 'messages' || t.k === 'verifier' ? 0 : 1));
  }
  function hlEtat(e) { return hlPourMoi(e) ? 'attend' : e.point === 'vert' ? 'pret' : 'expo'; }
  // À l'entrée : ceux qui ne sont pas encore dans leur espace (accès fermé, pas prévenus, pas d'adresse)
  function hlDehors(e) { var t = tacheAdmin(e); return !!t && (t.k === 'ouvrir' || t.k === 'prevenir' || t.k === 'adresse'); }
  function hlStandSvg(c, grand, nom) {
    var w = grand ? 440 : 120, fest = '', n = grand ? 10 : 6, pas = grand ? 34 : 15, x0 = grand ? 40 : 14, y = grand ? 96 : 30, h = grand ? 20 : 9;
    for (var i = 0; i < n; i++) fest += '<path d="M' + (x0 + i * pas) + ' ' + y + ' q' + (pas / 2) + ' ' + h + ' ' + pas + ' 0" fill="' + (i % 2 ? '#fff' : c) + '" stroke="' + c + '" stroke-width="' + (grand ? 2 : 1.5) + '"/>';
    if (!grand) return '<svg class="hl-dessin" viewBox="0 0 120 88" aria-hidden="true"><path d="M10 30 L22 10 H98 L110 30 Z" fill="' + c + '"/>' + fest +
      '<rect x="18" y="36" width="4" height="40" fill="#8a7d6a"/><rect x="98" y="36" width="4" height="40" fill="#8a7d6a"/>' +
      '<rect x="14" y="58" width="92" height="24" rx="3" fill="#fff" stroke="#D8D1C2" stroke-width="2"/>' +
      '<rect x="26" y="50" width="12" height="8" rx="1.5" fill="' + c + '" opacity=".6"/><rect x="44" y="47" width="10" height="11" rx="1.5" fill="' + c + '" opacity=".35"/><rect x="60" y="50" width="14" height="8" rx="1.5" fill="' + c + '" opacity=".6"/><rect x="80" y="48" width="10" height="10" rx="1.5" fill="' + c + '" opacity=".35"/></svg>';
    return '<svg class="hl-dessin" viewBox="0 0 ' + w + ' 250" aria-hidden="true"><path d="M30 96 L66 34 H374 L410 96 Z" fill="' + c + '"/>' + fest +
      '<rect x="110" y="44" width="220" height="34" rx="6" fill="#fff"/><text x="220" y="67" text-anchor="middle" font-size="17" font-weight="700" fill="#14181D">' + esc(String(nom || '').slice(0, 24)) + '</text>' +
      '<rect x="56" y="104" width="8" height="130" fill="#8a7d6a"/><rect x="376" y="104" width="8" height="130" fill="#8a7d6a"/>' +
      '<rect x="50" y="170" width="340" height="66" rx="8" fill="#fff" stroke="#D8D1C2" stroke-width="3"/>' +
      '<rect x="84" y="146" width="40" height="24" rx="4" fill="' + c + '" opacity=".55"/><rect x="138" y="138" width="30" height="32" rx="4" fill="' + c + '" opacity=".3"/><rect x="182" y="146" width="44" height="24" rx="4" fill="' + c + '" opacity=".55"/><rect x="246" y="140" width="34" height="30" rx="4" fill="' + c + '" opacity=".3"/><rect x="296" y="146" width="44" height="24" rx="4" fill="' + c + '" opacity=".55"/></svg>';
  }
  function hlLegende() {
    return '<p class="hl-legende"><span><i class="hl-pt attend"></i>Il t\'attend</span><span><i class="hl-pt expo"></i>On attend l\'exposant</span><span><i class="hl-pt pret"></i>Prêt pour le festival</span></p>';
  }
  function hlBascule() {
    return '<div class="hl-bascule" role="group" aria-label="Affichage"><button type="button" class="on" data-hl-mode="hall" aria-pressed="true">Le hall</button><button type="button" data-hl-mode="liste" aria-pressed="false">La liste</button></div>';
  }
  // Le hall, 20/12/2026 (Morgan : « j'ai besoin d'être visuel ») : un petit magasin par exposant engagé, rangé dans son
  // espace avec la jauge des places et ce qui manque (l'ancien « Qui vend quoi » fondu ici). Un clic ouvre un panneau
  // sur le côté, sans quitter le hall : où il en est, ce qui t'attend (mêmes boutons qu'avant), l'avis de Claude sur
  // ses pièces, ce qu'il vend, ce qu'on attend de lui, ses coordonnées, puis sa fiche complète.
  var HL_ETATS = [['tous', 'Tous'], ['attend', 'Il t\'attend'], ['expo', 'On attend l\'exposant'], ['pret', 'Prêts']];
  function hlEspace(e) { return ['jardin', 'boutique', 'cocon'].indexOf(e.esp) >= 0 ? e.esp : 'nd'; }
  function hlEtapes(e) { var x = e.x; return [['Accès', x.acces_ouvert && invite(e)], ['Dossier', !e.manqExp.length], ['Place', placeOk(x)], ['En ligne', !!x.fiche_site_active], ['Jour J', false]]; }
  function hlLogo(e, grand) {
    var d = (e.docs || []).filter(function (z) { return z.type === 'logo' && /image\/(jpeg|png)/.test(z.format || ''); })[0];
    return d ? '<span class="hs-logo' + (grand ? ' hs-logo-g' : '') + '" data-vignette="' + esc(d.chemin) + '" data-format="' + esc(d.format) + '" aria-hidden="true"></span>'
      : '<span class="hs-logo hs-ini' + (grand ? ' hs-logo-g' : '') + '" aria-hidden="true">' + esc(initiales(e.nom)) + '</span>';
  }
  function hlVend(e) {
    var c = e.x.categorie_offre, n = (e.prods || []).length;
    if (c) return c + (n ? ', ' + pluriel(n, 'produit') : '');
    if (n) return (e.prods || []).slice(0, 2).map(function (p) { return p.nom; }).join(', ') + (n > 2 ? ' et ' + (n - 2) + ' autre' + (n > 3 ? 's' : '') : '');
    return 'Offre pas encore décrite';
  }
  // Avis de Claude sur les pièces : une étiquette envoyée plusieurs fois ne compte qu'une fois
  function hlAvis(e) {
    var vus = {}, r = { conforme: 0, a_refaire: [], doute: [], sans: 0, envois: 0, uniques: 0 };
    (e.docs || []).forEach(function (d) {
      r.envois++;
      var k = (d.type || '') + '|' + (d.nom_original || d.chemin) + '|' + (d.taille || '');
      if (vus[k]) return; vus[k] = 1; r.uniques++;
      if (d.avis_verdict === 'conforme') r.conforme++;
      else if (d.avis_verdict === 'a_refaire') r.a_refaire.push(d);
      else if (d.avis_verdict === 'doute') r.doute.push(d);
      else r.sans++;
    });
    return r;
  }
  function hlMagasin(e) {
    var s = hlEtat(e), k = hlPourMoi(e), esp = hlEspace(e), x = e.x;
    var pas = hlEtapes(e), ici = pas.findIndex(function (p) { return !p[1]; });
    var pill = s === 'attend' ? '<span class="hs-pill hs-p-attend"><b>' + k + '</b> pour toi</span>' : s === 'pret' ? '<span class="hs-pill hs-p-pret">Prêt</span>' : '<span class="hs-pill hs-p-expo">On attend l\'exposant</span>';
    return '<button type="button" class="hs-mag hs-' + esp + (etat.stand === e.id ? ' on' : '') + '" data-hl-stand="' + e.id + '" title="' + esc(e.nom) + '">' +
      '<span class="hs-store" aria-hidden="true"></span>' +
      (x.numero_emplacement ? '<span class="hs-num">' + esc(x.numero_emplacement) + '</span>' : '') +
      (e.demOuvertes ? '<span class="hs-msg" title="' + esc(pluriel(e.demOuvertes, 'message') + ' sans réponse') + '">' + ICO('M5 6h14v9H10l-5 4z') + e.demOuvertes + '</span>' : '') +
      '<span class="hs-corps">' + hlLogo(e) + '<b class="hs-nom">' + esc(e.nom) + '</b><span class="hs-vend">' + esc(hlVend(e)) + '</span>' + pill +
        '<span class="hs-pas" aria-label="' + esc('Étape : ' + (ici < 0 ? 'tout est fait' : pas[ici][0])) + '">' + pas.map(function (p, i) { return '<i class="' + (p[1] ? 'ok' : i === ici ? 'ici' : '') + '" title="' + esc(p[0]) + '"></i>'; }).join('') + '</span>' +
      '</span></button>';
  }
  function hlZone(z, L) {
    var k = z[0], c = Number(D.p['capacite_' + k]) || 0;
    var prises = L.filter(function (e) { return placeOk(e.x) || PRISES.indexOf(e.x.etape) >= 0; }).length;
    var cats = {}; L.forEach(function (e) { if (e.x.categorie_offre) cats[e.x.categorie_offre] = 1; });
    var attendues = k === 'jardin' ? SALE.concat(['Pâtisserie et douceurs', 'Glaces et desserts frais']) : [];
    var manque = attendues.filter(function (cc) { return !cats[cc]; });
    var jauge = k === 'nd' ? '' : '<div class="hs-jauge" title="' + esc(prises + ' place' + (prises > 1 ? 's' : '') + ' prise' + (prises > 1 ? 's' : '') + (c ? ' sur ' + c : '')) + '"><i style="width:' + (c ? Math.min(100, prises / c * 100) : L.length ? prises / L.length * 100 : 0).toFixed(1) + '%"></i></div>' +
      '<span class="hs-places"><b>' + prises + '</b>' + (c ? ' / ' + c : '') + ' place' + (prises > 1 ? 's' : '') + ' prise' + (prises > 1 ? 's' : '') + '</span>';
    return '<section class="hs-zone hs-z-' + k + '"><header class="hs-zt"><h2>' + esc(z[1]) + '</h2>' + jauge + '</header>' +
      (manque.length ? '<p class="hs-manque"><b>Il manque</b>' + manque.map(function (m) { return '<span>' + esc(m) + '</span>'; }).join('') + '</p>' : '') +
      '<div class="hs-grille">' + L.map(hlMagasin).join('') + '</div></section>';
  }
  function hlListe() {
    var G = E.filter(function (e) { return e.engage && !e.inactif && !hlDehors(e); });
    var f = etat.hFiltre || 'tous';
    var o = { attend: 0, expo: 1, pret: 2 };
    return G.filter(function (e) { return f === 'tous' || hlEtat(e) === f; })
      .sort(function (a, b) { return HL_ESP.findIndex(function (z) { return z[0] === hlEspace(a); }) - HL_ESP.findIndex(function (z) { return z[0] === hlEspace(b); }) || o[hlEtat(a)] - o[hlEtat(b)] || a.nom.localeCompare(b.nom, 'fr'); });
  }
  function vueHall() {
    var G = E.filter(function (e) { return e.engage && !e.inactif; });
    var dedans = G.filter(function (e) { return !hlDehors(e); }), dehors = G.filter(hlDehors);
    var nb = { tous: dedans.length, attend: 0, expo: 0, pret: 0 };
    dedans.forEach(function (e) { nb[hlEtat(e)]++; });
    var f = etat.hFiltre || 'tous', demandes = (D.entree || []).length, msgs = dedans.reduce(function (t, e) { return t + (e.demOuvertes || 0); }, 0);
    var tuiles = '<div class="hs-tuiles" role="group" aria-label="Montrer">' + HL_ETATS.map(function (t) {
      return '<button type="button" class="hs-tuile hs-t-' + t[0] + (f === t[0] ? ' on' : '') + '" data-hl-filtre="' + t[0] + '" aria-pressed="' + (f === t[0]) + '"><b class="mono">' + nb[t[0]] + '</b><span>' + esc(t[1]) + '</span></button>';
    }).join('') + '</div>';
    var personne = function (e) {
      var t = tacheAdmin(e);
      return '<button type="button" class="hs-perso" data-hl-stand="' + e.id + '">' + hlLogo(e) + '<span><b>' + esc(e.nom) + '</b><small>' + esc(t.k === 'ouvrir' ? 'Accès à ouvrir' : t.k === 'prevenir' ? 'À prévenir' : 'Sans adresse e-mail') + '</small></span></button>';
    };
    var entree = demandes || dehors.length ? '<section class="hs-entree"><h2>À l\'entrée <small>pas encore dans leur espace</small></h2><div class="hs-file">' +
      (demandes ? '<a class="hs-perso hs-dem" href="#/demandes"><span class="hs-logo hs-ini" aria-hidden="true">+</span><span><b>' + pluriel(demandes, 'demande') + ' de stand</b><small>À accueillir ou non</small></span></a>' : '') +
      dehors.sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); }).map(personne).join('') + '</div></section>' : '';
    var L = hlListe();
    var zones = HL_ESP.map(function (z) { var Z = L.filter(function (e) { return hlEspace(e) === z[0]; }); return Z.length ? hlZone(z, Z) : ''; }).join('');
    var st = etat.stand && PAR_ID[etat.stand];
    $('#vue').innerHTML = (DEMO ? '<p class="cm-demo">Démo locale : données fictives, rien n\'est enregistré.</p>' : '') +
      '<section class="hs-tete"><div><h1>Le hall</h1><p class="hs-phrase">' + (nb.attend ? '<b>' + pluriel(nb.attend, 'magasin') + ' t\'attend' + (nb.attend > 1 ? 'ent' : '') + '.</b>' : '<b>Rien ne t\'attend.</b>') +
        (msgs ? ' Dont ' + pluriel(msgs, 'message') + ' sans réponse.' : '') + ' Clique sur un magasin pour t\'en occuper.</p></div>' + tuiles + '</section>' +
      entree + (zones || '<div class="cm-vide"><h2>' + (dedans.length ? 'Personne dans ce filtre.' : 'Aucun exposant engagé pour l\'instant.') + '</h2></div>') +
      (st ? panneauStand(st) : '');
    if (!DEMO) chargerVignettes();
    if (st) { var p = document.querySelector('.hs-panneau'); if (p) p.focus({ preventScroll: true }); }
  }
  // Le panneau d'un magasin : tout pour s'en occuper sans quitter le hall
  function panneauStand(e) {
    var x = e.x, esp = hlEspace(e), t = tacheAdmin(e), k = hlPourMoi(e);
    var L = hlListe(), i = L.findIndex(function (z) { return z.id === e.id; });
    var prec = i > 0 ? L[i - 1] : null, suiv = i >= 0 && i < L.length - 1 ? L[i + 1] : null;
    var pas = hlEtapes(e), ici = pas.findIndex(function (p) { return !p[1]; });
    var VERS_PAS = ['bloc-coordonnees', 'ce-qui-manque', 'bloc-stand', 'bloc-communication', 'bloc-logistique'];
    var parcours = '<ol class="hs-parcours">' + pas.map(function (p, j) { return '<li class="' + (p[1] ? 'ok' : j === ici ? 'ici' : '') + '"><button type="button" data-fiche="' + e.id + '" data-vers="' + VERS_PAS[j] + '" title="' + esc(p[0] + ' : ouvrir cette partie de sa fiche') + '"><i>' + (p[1] ? '✓' : j + 1) + '</i>' + esc(p[0]) + '</button></li>'; }).join('') + '</ol>';
    var attend = t ? '<div class="hl-carte">' + carteAdmin({ e: e, t: t }, 1) + '</div>' : '<div class="hl-rien">' + ICO(ICO_OK) + '<span>Rien ne t\'attend ici.</span></div>';
    // Avis de Claude
    var A = hlAvis(e), vu = A.conforme + A.a_refaire.length + A.doute.length;
    var ligneDoc = function (d) { return '<li class="hs-av-' + d.avis_verdict + '"><button type="button" data-voir="' + esc(d.chemin) + '" data-format="' + esc(d.format || '') + '"><b>' + esc(DOCS[d.type] || d.type) + '</b> ' + esc(d.avis_claude || '') + '<span class="hs-voir">Voir</span></button></li>'; };
    var vusP = {}, PJ = (e.docs || []).filter(function (d) { if (!d.chemin || vusP[d.chemin]) return false; vusP[d.chemin] = 1; return true; });
    var pieces = PJ.length ? '<div class="hs-pieces">' + PJ.slice(0, 12).map(function (d) {
      var img = /image\/(jpeg|png)/.test(d.format || '');
      return '<button type="button" class="hs-pj hs-pj-' + esc(d.etat || 'recu') + '" data-voir="' + esc(d.chemin) + '" data-format="' + esc(d.format || '') + '"' + (img ? ' data-vignette="' + esc(d.chemin) + '"' : '') + ' title="' + esc((DOCS[d.type] || d.type) + ' · ' + (ETATS_DOC[d.etat] || '')) + '">' +
        (img ? '' : '<span class="hs-pj-f">' + (/pdf/.test(d.format || '') ? 'PDF' : 'Fichier') + '</span>') + '<span class="hs-pj-t">' + esc(DOCS[d.type] || d.type) + '</span></button>';
    }).join('') + (PJ.length > 12 ? '<button type="button" class="hs-pj hs-pj-plus" data-voir="' + esc(PJ[12].chemin) + '"><span class="hs-pj-f">+' + (PJ.length - 12) + '</span><span class="hs-pj-t">les autres</span></button>' : '') + '</div>' : '';
    var avis = !A.uniques ? '<p class="hs-gris">Aucune pièce déposée pour l\'instant.</p>'
      : '<p class="hs-av-resume">' + (vu ? '<span class="hs-av-n ok"><b>' + A.conforme + '</b> conforme' + (A.conforme > 1 ? 's' : '') + '</span>' + (A.a_refaire.length ? '<span class="hs-av-n ko"><b>' + A.a_refaire.length + '</b> à refaire</span>' : '') + (A.doute.length ? '<span class="hs-av-n doute"><b>' + A.doute.length + '</b> à regarder</span>' : '') : '') +
          (A.sans ? '<span class="hs-av-n">' + (vu ? '<b>' + A.sans + '</b> pas encore lue' + (A.sans > 1 ? 's' : '') : 'Pas encore lu par Claude') + '</span>' : '') + '</p>' +
        (A.envois > A.uniques ? '<p class="hs-gris">' + A.envois + ' fichiers envoyés, dont ' + A.uniques + ' différents (les doublons ne comptent qu\'une fois).</p>' : '') +
        (A.a_refaire.length + A.doute.length ? '<ul class="hs-av-l">' + A.a_refaire.concat(A.doute).slice(0, 6).map(ligneDoc).join('') + '</ul>' : '') + pieces;
    // Ce qu'il vend
    var P = e.prods || [];
    var oui = function (v, t) { return '<span class="hs-b ' + (v ? 'ok' : 'non') + '">' + (v ? '' : 'pas ') + t + '</span>'; };
    var vend = P.length ? '<ul class="hs-prods">' + P.slice(0, 8).map(function (p) {
      return '<li><button type="button" data-fiche="' + e.id + '" data-vers="bloc-produits" title="Voir ses produits dans sa fiche"><span class="hs-pn">' + esc(p.nom || 'Sans nom') + '</span>' + (p.prix_public ? '<span class="hs-px mono">' + esc(String(p.prix_public).replace('.', ',')) + ' €</span>' : '') +
        '<span class="hs-bs">' + oui(p.sans_gluten, 'sans gluten') + oui(p.sans_lactose, 'sans lactose') + (p.emballe ? '<span class="hs-b neutre">emballé</span>' : '') + '</span></button></li>';
    }).join('') + '</ul>' + (P.length > 8 ? '<p class="hs-gris">et ' + (P.length - 8) + ' autre' + (P.length > 9 ? 's' : '') + ' dans sa fiche.</p>' : '') : '<p class="hs-gris">Aucun produit saisi pour l\'instant.</p>';
    // Ce qu'on attend de lui (une ligne par partie du dossier)
    var M = e.manqExp || [];
    var groupes = ORDRE_PAGES.map(function (pg) { return { pg: pg, L: M.filter(function (m) { return m.page === pg; }) }; }).filter(function (g) { return g.L.length; });
    var court = function (s) { s = String(s || '').split(' :')[0].replace(/^./, function (c) { return c.toLowerCase(); }); return s.length > 42 ? s.slice(0, 40).replace(/\s+\S*$/, '') + '…' : s; };
    var dits = function (G) { var n = G.map(function (m) { return court(m.texte); }); return n.length > 2 ? n.slice(0, 2).join(', ') + ' et ' + (n.length - 2) + ' autre' + (n.length > 3 ? 's' : '') : n.join(', '); };
    var rel = (e.rel || []).filter(function (r) { return r.motif !== 'invitation'; }).slice(-1)[0];
    var R = x.acces_ouvert && M.length ? relanceDe(e) : null;
    var lui = !x.acces_ouvert ? '<p class="hs-gris">Son espace n\'est pas encore ouvert.</p>'
      : groupes.length ? '<ul class="hl-lui">' + groupes.map(function (g) { return '<li><button type="button" data-fiche="' + e.id + '" data-vers="bloc-' + esc(g.pg) + '"><b>' + esc(HL_LUI[g.pg] || TITRES_PAGE[g.pg] || g.pg) + '</b> · ' + esc(dits(g.L)) + '</button></li>'; }).join('') + '</ul>' +
        (R ? '<p class="hl-relance"><a class="btn sec" href="' + esc(mailto((x.emails_acces || []).join(','), R.objet, R.corps)) + '" data-relancer="' + e.id + '" data-motif="' + R.motif + '" data-objet="' + esc(R.objet) + '">Lui rappeler ce qui manque</a>' +
          (rel ? '<span>Dernier rappel le ' + esc(dateC(rel.le)) + '</span>' : '') + '</p>' : '')
      : '<p class="hs-gris">Tout est rempli de son côté.</p>';
    var resp = x.responsable || [x.responsable_prenom, x.responsable_nom].filter(Boolean).join(' ');
    var contact = '<ul class="hs-contact">' + (resp ? '<li>' + esc(resp) + '</li>' : '') + (e.mail ? '<li><a class="lien" href="mailto:' + esc(e.mail) + '">' + esc(e.mail) + '</a></li>' : '') + (e.tel ? '<li><a class="lien" href="tel:' + esc(String(e.tel).replace(/\s+/g, '')) + '">' + esc(e.tel) + '</a></li>' : '') + '</ul>';
    var bloc = function (titre, corps) { return '<section class="hs-bloc"><h3>' + titre + '</h3>' + corps + '</section>'; };
    return '<div class="hs-voile" data-hl-hall></div>' +
      '<aside class="hs-panneau hs-' + esp + '" role="dialog" aria-modal="true" aria-label="' + esc(e.nom) + '" tabindex="-1">' +
        '<header class="hs-pt"><span class="hs-store" aria-hidden="true"></span>' +
          '<div class="hs-pt-l">' + hlLogo(e, true) + '<div><h2>' + esc(e.nom) + '</h2><p>' + esc(esp === 'nd' ? 'Espace à choisir' : ESPACES[esp]) + (x.numero_emplacement ? ' · stand ' + esc(x.numero_emplacement) : '') + '</p></div></div>' +
          '<div class="hs-pt-b">' + (prec ? '<button type="button" class="hs-rond" data-hl-stand="' + prec.id + '" title="Précédent : ' + esc(prec.nom) + '" aria-label="Précédent">‹</button>' : '') +
            (suiv ? '<button type="button" class="hs-rond" data-hl-stand="' + suiv.id + '" title="Suivant : ' + esc(suiv.nom) + '" aria-label="Suivant">›</button>' : '') +
            '<button type="button" class="hs-rond" data-hl-hall title="Fermer (Échap)" aria-label="Fermer">×</button></div>' +
        '</header>' +
        '<div class="hs-pc">' + parcours +
          bloc(k ? 'Ce qui t\'attend <span class="hl-badge hl-attend">' + k + '</span>' : 'Ce qui t\'attend', attend) +
          bloc('L\'avis de Claude sur ses pièces', avis) +
          bloc('Ce qu\'il vend', vend) +
          bloc('Ce qu\'on attend de lui', lui) +
          bloc('Contact', contact) +
        '</div>' +
        '<footer class="hs-pf"><button type="button" class="btn sec" data-fiche="' + e.id + '">Ouvrir sa fiche complète</button>' +
          (x.numero_emplacement ? '<a class="lien" href="#/plan/plan-flore" data-plan-aller="plan-flore" data-plan-num="' + esc(x.numero_emplacement) + '">Voir sur le plan</a>' : '') + '</footer>' +
      '</aside>';
  }
  document.addEventListener('click', function (ev) {
    if (!actif || etat.vue !== 'afaire') return;
    var b = ev.target.closest && ev.target.closest('[data-hl-stand],[data-hl-hall],[data-hl-mode],[data-hl-filtre]');
    if (!b) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    var haut = false;
    if (b.dataset.hlMode) { etat.aMode = b.dataset.hlMode; etat.stand = null; if (b.dataset.hlFiltre) etat.aFiltre = b.dataset.hlFiltre; haut = true; }
    else if (b.dataset.hlFiltre) { etat.hFiltre = b.dataset.hlFiltre; etat.stand = null; }
    else if (b.hasAttribute('data-hl-hall')) etat.stand = null;
    else etat.stand = b.dataset.hlStand;
    var y = window.scrollY;
    vueAFaire(); window.scrollTo(0, haut ? 0 : y);
  }, true);
  // Clavier dans le panneau : Échap ferme, flèches gauche et droite pour le précédent et le suivant
  document.addEventListener('keydown', function (ev) {
    if (!actif || etat.vue !== 'afaire' || !etat.stand) return;
    var el = document.activeElement; if (el && /INPUT|TEXTAREA|SELECT/.test(el.tagName)) return;
    var dest = null;
    if (ev.key === 'Escape') dest = '';
    else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      var L = hlListe(), i = L.findIndex(function (z) { return z.id === etat.stand; }), j = i + (ev.key === 'ArrowRight' ? 1 : -1);
      if (i >= 0 && L[j]) dest = L[j].id;
    }
    if (dest === null) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    var y = window.scrollY; etat.stand = dest || null; vueAFaire(); window.scrollTo(0, y);
  }, true);
  function vueAFaire() {
    if ((etat.aMode || 'hall') === 'hall') {
      if (etat.stand && !PAR_ID[etat.stand]) etat.stand = null;
      return vueHall();
    }
    if (!etat.aFiltre) etat.aFiltre = 'tout';
    var tout = fileAdmin('tout'), F = fileAdmin(etat.aFiltre);
    var n = function (k) { return fileAdmin(k).length; };
    var engages = E.filter(function (e) { return e.engage; }), complets = engages.filter(function (e) { return e.point === 'vert'; }).length;
    var prenomM = prenomMoi();
    var detail = [[n('messages'), 'message sans réponse', 'messages sans réponse'], [n('ouvrir'), 'accès à ouvrir ou à prévenir', 'accès à ouvrir ou à prévenir'], [n('verifier'), 'dossier à vérifier', 'dossiers à vérifier'], [n('adresse'), 'exposant sans adresse', 'exposants sans adresse']]
      .filter(function (d) { return d[0]; }).map(function (d) { return d[0] + ' ' + (d[0] > 1 ? d[2] : d[1]); }).join(' · ');
    var pastille = function (k) {
      var nb = k === 'tout' ? tout.length : n(k), on = etat.aFiltre === k;
      if (!nb && !on && k !== 'tout') return '';
      return '<button type="button" class="puce cm-filtre' + (on ? ' on' : '') + '" data-afiltre="' + k + '" aria-pressed="' + on + '">' + esc(FILTRES_A[k]) + ' <b class="mono">' + nb + '</b></button>';
    };
    var celeb = '', dernier = etat.cDernier && PAR_ID[etat.cDernier]; etat.cDernier = null;
    if (dernier && !F.some(function (c) { return c.e.id === dernier.id; })) celeb = '<div class="cm-celeb" role="status">' + ICO(ICO_OK) + '<span><b>' + esc(dernier.nom) + '</b> : c\'est fait.</span></div>';
    var vide = F.length ? '' : '<div class="cm-vide"><span class="cm-vide-ico">' + ICO(ICO_OK) + '</span><h2>Rien ne vous attend' + (prenomM ? ', ' + esc(prenomM) : '') + ' !</h2><p>Les exposants arrivent ici dès qu\'ils attendent quelque chose de FLORE.</p></div>';
    $('#vue').innerHTML = (DEMO ? '<p class="cm-demo">Démo locale : données fictives, rien n\'est enregistré.</p>' : '') +
      '<section class="cm-accueil">' +
        '<div class="cm-bonjour"><p class="cm-salut">Bonjour' + (prenomM ? ' ' + esc(prenomM) : '') + '</p>' +
          '<p class="cm-chiffre"><b class="mono">' + tout.length + '</b><span>' + (tout.length > 1 ? 'exposants attendent FLORE' : 'exposant attend FLORE') + '</span></p><p class="cm-sous-t">' + esc(detail || 'Tout est à jour.') + '</p></div>' +
        '<div class="cm-prog">' + anneau(complets, engages.length, 'complets') + '<p class="cm-butoir"><b class="mono">' + engages.length + '</b><span>exposants engagés</span></p></div>' +
      '</section>' +
      '<p class="cm-retour"><a class="lien" href="' + lien('suivi') + '">Voir la liste complète (Suivi)</a> · <button type="button" class="lien" data-hl-mode="hall">Revenir au hall</button></p>' +
      '<div class="puces cm-filtres" role="group" aria-label="Filtrer">' + Object.keys(FILTRES_A).map(pastille).join('') + '</div>' +
      celeb + (vide || '<div class="cm-file">' + F.map(function (c, i) { return carteAdmin(c, i); }).join('') + '</div>');
    if (!DEMO) chargerVignettes();
  }
  document.addEventListener('click', function (ev) {
    if (!actif || etat.vue !== 'afaire') return;
    var c = ev.target.closest && ev.target.closest('[data-carte]'), b = ev.target.closest && ev.target.closest('button, a');
    if (c && b && (b.dataset.doc || b.dataset.docRefaireOk || b.dataset.action || b.dataset.accesListe || b.dataset.relancer || b.closest('.confirmer'))) etat.cDernier = c.dataset.carte;
    if (b && b.dataset.afiltre) { etat.aFiltre = b.dataset.afiltre; etat.cDernier = null; vueAFaire(); }
  }, true);

  // Données fictives du mode démo local (127.0.0.1 ou localhost, avec ?demo-comite) : en mémoire, rien n'est lu ni écrit en base
  function donneesDemo() {
    var id = function (n) { return '00000000-0000-4000-8000-0000000000' + (n < 10 ? '0' : '') + n; };
    var il = function (j) { return new Date(Date.now() - j * 864e5).toISOString(); };
    var moiE = (moi.email || '').toLowerCase();
    var X = [
      [1, 'La Fournée des Sans', 'boutique', moiE], [2, 'Saveurs d\'Antan', 'jardin', moiE], [3, 'Pizzeria Bianca', 'jardin', ''],
      [4, 'Biscuiterie Lune', 'boutique', ''], [5, 'Thé et Racines', 'boutique', 'lea.demo@exemple.fr'], [6, 'Glaces Mira', 'jardin', moiE],
      [7, 'Épicerie Douce', 'boutique', moiE], [8, 'Crêperie Iris', 'jardin', '']
    ].concat(DEMO_ADMIN ? [[9, 'Wibon Démo', 'boutique', '', 'ferme'], [10, 'Vieille Graine Démo', 'boutique', '', 'ferme'], [11, 'Listo Démo', 'jardin', '', 'ouvert'], [12, 'Croquis Démo', 'boutique', '', 'sansmail'], [13, 'Cocon Démo', 'cocon', '', 'ouvert']] : []).map(function (a) {
      if (a[4]) return { id: id(a[0]), slug: 'demo-' + a[0], nom_affiche: a[1], raison_sociale: a[1], type_contact: 'exposant', etape: 'fiche_recue', espace: a[2], acces_ouvert: a[4] === 'ouvert',
        facture_ticket: null, membre_comite: null, cree_le: il(5), maj_le: il(5), emails_acces: a[4] === 'sansmail' ? [] : ['demo' + a[0] + '@exemple.fr'], telephone: a[4] === 'sansmail' ? '06 00 00 00 00' : '', responsable: 'Démo' };
      return { id: id(a[0]), slug: 'demo-' + a[0], nom_affiche: a[1], raison_sociale: a[1], type_contact: 'exposant', etape: 'paye', espace: a[2], acces_ouvert: true,
        facture_ticket: 'payee', membre_comite: a[3] || null, produits_verifies_le: a[0] >= 7 ? il(3) : null, cree_le: il(30 - a[0]), maj_le: il(9 - a[0]), emails_acces: ['demo' + a[0] + '@exemple.fr'], responsable: 'Démo' };
    });
    var P = function (n, ex, nom, sg, sl, all, compo, emb) { return { id: id(40 + n), exposant_id: id(ex), nom: nom, sans_gluten: sg, sans_lactose: sl, allergenes: all, composition: compo, emballe: !!emb, ordre: n }; };
    var Pr = [
      P(1, 1, 'Pain de riz', true, true, [], 'farine de riz, eau, sel'), P(2, 1, 'Brioche', true, false, ['oeufs'], 'farine de riz, œufs, beurre, sucre'), P(3, 1, 'Cookies', true, true, [], 'farine de sarrasin, noisettes, sucre', true),
      P(4, 2, 'Gratin de légumes', true, true, [], 'pommes de terre, courgettes, crème d\'avoine'), P(5, 2, 'Tarte aux pommes', true, true, [], 'farine de riz, pommes, sucre'),
      P(6, 3, 'Pizza margherita', true, true, [], 'pâte sans gluten, tomate, basilic'), P(7, 3, 'Pizza du moment', false, true, [], 'pâte maison, légumes'),
      P(8, 5, 'Thé vert', true, true, [], 'thé vert', true), P(9, 5, 'Biscuit sésame', true, true, [], 'farine de riz, sésame, sucre'),
      P(10, 7, 'Confiture', true, true, [], 'fruits, sucre', true), P(11, 8, 'Galette complète', true, true, ['oeufs'], 'sarrasin, œufs, jambon')
    ];
    var Dc = function (n, ex, type, et, j, com) { return { id: id(70 + n), exposant_id: id(ex), type: type, etat: et, chemin: 'demo/' + n, format: 'application/pdf', cree_le: il(j), commentaire_flore: com || null }; };
    var Dd = [
      Dc(1, 1, 'assurance', 'recu', 6), Dc(2, 1, 'logo', 'recu', 6), Dc(3, 2, 'photo', 'recu', 2), Dc(4, 4, 'hygiene', 'recu', 4),
      Dc(5, 6, 'assurance', 'a_refaire', 8, 'L\'attestation date de 2025, merci d\'envoyer celle de 2027.'), Dc(6, 7, 'assurance', 'valide', 12), Dc(7, 8, 'hygiene', 'valide', 10), Dc(8, 2, 'etiquette', 'recu', 3), Dc(9, 5, 'certification', 'recu', 2)
    ];
    return { exposants: X, produits: Pr, documents: Dd, options: [], catalogue: [], demandes: DEMO_ADMIN ? [{ id: id(90), exposant_id: id(3), texte: 'Peut-on avoir une prise 32 A ?', statut: 'nouvelle', cree_le: il(1) }] : [], relances: DEMO_ADMIN ? [1, 2, 3, 4, 5, 6, 7, 8].map(function (k) { return { id: id(60 + k), exposant_id: id(k), motif: 'invitation', le: il(20) }; }) : [], admins: [{ email: moiE, nom: 'Camille Démo', role: 'comite' }, { email: 'lea.demo@exemple.fr', nom: 'Léa', role: 'comite' }],
      p: { date_fiche_figee: '2027-03-31' }, membres: [], cgv: [], echanges: [], modifiees: [], renforts: [], paiements: [], activite: [], vus: [] };
  }
  // Démo : les boutons de la carte agissent sur les données en mémoire, jamais sur la base
  function actionDemo(ev) {
    if (!actif) return;
    var t = ev.target.closest && ev.target.closest('button, a, tr.cl'); if (!t || !t.closest('#vue, #sous-onglets')) return;
    var ds = t.dataset, msg = null;
    var doc = function (idD) { return D.documents.filter(function (d) { return d.id === idD; })[0]; };
    if (ds.doc && ds.id && doc(ds.id)) { doc(ds.id).etat = ds.doc; doc(ds.id).commentaire_flore = null; msg = 'Document validé'; }
    else if (ds.docRefaireOk && doc(ds.docRefaireOk)) {
      var com = val('rf-' + ds.docRefaireOk); if (!com) { ev.stopImmediatePropagation(); toast('Indiquez ce qu\'il faut refaire.'); return; }
      doc(ds.docRefaireOk).etat = 'a_refaire'; doc(ds.docRefaireOk).commentaire_flore = com; msg = 'Document à refaire : l\'exposant le voit dans son espace';
    }
    else if (ds.action === 'produits-verifies' && ds.pour && PAR_ID[ds.pour]) { PAR_ID[ds.pour].x.produits_verifies_le = new Date().toISOString(); msg = 'Produits vérifiés'; }
    else if (ds.accesListe && PAR_ID[ds.accesListe]) { PAR_ID[ds.accesListe].x.acces_ouvert = true; msg = 'Accès ouvert'; }
    else if (ds.codeEnvoyer || ds.relancer) { ev.preventDefault(); ev.stopImmediatePropagation(); if (ds.relancer) { D.relances.push({ id: 'r' + Date.now(), exposant_id: ds.relancer, motif: 'invitation', le: new Date().toISOString() }); calculer(); rendre(true); } toast('Démo : aucun e-mail ne part.'); return; }
    else if (ds.fiche || ds.voir || ds.telecharger || ds.decision) { ev.preventDefault(); ev.stopImmediatePropagation(); toast('Démo : la fiche complète s\'ouvre avec un vrai compte.'); return; }
    else return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    calculer(); toast(msg + ' (démo)'); rendre(true);
  }
  // Mémorise le dossier sur lequel on vient d'agir, pour afficher « fait » et faire arriver le suivant
  document.addEventListener('click', function (ev) {
    if (!actif || etat.vue !== 'comite') return;
    var c = ev.target.closest && ev.target.closest('[data-carte]'), b = ev.target.closest && ev.target.closest('button');
    if (c && b && (b.dataset.doc || b.dataset.docRefaireOk || b.dataset.action || b.closest('.confirmer'))) etat.cDernier = c.dataset.carte;
    if (b && b.dataset.cfiltre) { etat.cFiltre = b.dataset.cfiltre; etat.cDernier = null; vueComite(); }
  }, true);
  if (DEMO) document.addEventListener('click', actionDemo, true);

  // ================================================================== Fiche exposant
  // Frise des 5 temps : passés en marine, temps actuel en lime
  function parcoursHtml(t) {
    return '<ol class="parcours" aria-label="Parcours : temps ' + t + ' sur 5, ' + esc(TEMPS[t]) + '">' + [1, 2, 3, 4, 5].map(function (k) {
      return '<li class="' + (k < t ? 'fait' : k === t ? 'ici' : '') + '"' + (k === t ? ' aria-current="step"' : '') + '><b>' + k + '</b><span>' + esc(TEMPS[k]) + '</span></li>';
    }).join('') + '</ol>';
  }
  var MODES = function (id, mode) {
    return '<div class="bascule" role="tablist">' +
      '<a role="tab" href="' + lien('structure/' + id) + '"' + (mode !== 'exposant' ? ' aria-current="page"' : '') + '>Dossier</a>' +
      '<a role="tab" href="' + lien('structure/' + id + '/exposant') + '"' + (mode === 'exposant' ? ' aria-current="page"' : '') + '>Voir comme l\'exposant</a></div>';
  };
  function teteFiche(e, mode) {
    var x = e.x;
    return '<div class="st-tete esp-' + e.esp + '">' +
      '<a class="lien st-retour" href="' + lien(etat.retour || 'suivi') + '">← ' + esc(RETOURS[etat.retour] || 'Exposants') + '</a>' +
      '<div class="st-ligne"><h1>' + esc(e.nom) + '</h1>' +
        '<div class="st-actions">' +
          (peutEcrire() && mode !== 'exposant' ? '<button type="button" class="btn lime" id="btn-ecrire" data-action="ecrire">Écrire</button>' : '') +
          (estAdmin() ? '<button type="button" class="btn rouge petit st-suppr" data-action="supprimer-demande" title="Supprimer cette structure">' + CORBEILLE + '<span>Supprimer</span></button>' : '') +
        '</div></div>' +
      '<div class="etat"><i class="p-' + e.point + '"></i>' + esc(e.raison) + (e.temps ? '' : ' · ' + esc(libTemps(e))) + ' · ' + esc(ESPACES[e.esp]) +
        (e.exposant ? '' : ' · ' + esc(TYPES[x.type_contact])) + ' · ' + (x.acces_ouvert ? '<span class="tag lime">Accès ouvert</span>' : '<span class="tag">Accès fermé</span>') + '</div>' +
      (e.engage ? '<div class="prochaine-flore">' + parcoursHtml(e.temps) + (e.prochaine
        ? '<span>À faire par FLORE : <a class="lien" href="#' + e.prochaine.ancre + '" data-ancre="' + e.prochaine.ancre + '">' + esc(e.prochaine.t) + '</a></span>'
        : '<span class="doux">Rien à faire côté FLORE pour l\'instant</span>') + '</div>' : '') +
      '<div class="coord">' +
        (e.tel ? '<button type="button" class="cbtn" data-copier="' + esc(e.tel) + '" title="Copier le téléphone"><small>Tél.</small>' + esc(e.tel) + '</button>' : '<span class="cbtn manque"><small>Tél.</small>à récupérer</span>') +
        (e.mail ? '<button type="button" class="cbtn" data-copier="' + esc(e.mail) + '" title="Copier l\'e-mail"><small>E-mail</small>' + esc(e.mail) + '</button>' : '<span class="cbtn manque"><small>E-mail</small>à récupérer</span>') +
      '</div>' + MODES(e.id, mode) + '</div>';
  }

  // Fiche en sommaire : chaque partie est une barre (icône, titre, état) qui s'ouvre au clic, comme dans l'espace exposant
  var ICO_SECTION = {
    'bloc-coordonnees': 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',
    'bloc-stand': 'M3 10l2-6h14l2 6M3 10h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM5 14v7h14v-7',
    'bloc-produits': 'M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2',
    'bloc-communication': 'M4 10v4h3l6 4V6L7 10zM17 9a4 4 0 0 1 0 6',
    'bloc-documents': 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
    'bloc-logistique': 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    'bloc-engagements': 'M9 12l2 2 4-4M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    'bloc-paiements': 'M3 6h18v12H3zM3 10h18M7 15h4',
    'bloc-suivi': 'M4 6h16M4 12h10M4 18h7',
    'historique': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2'
  };
  var CHEVRON = '<svg class="pli-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  function plierSections() {
    etat.plis = etat.plis || {};
    document.querySelectorAll('.fiche-blocs > section.bloc').forEach(function (sec) {
      var h = sec.querySelector(':scope > h3'); if (!h || !sec.id) return;
      sec.classList.add('pli');
      var ico = ICO_SECTION[sec.id];
      h.insertAdjacentHTML('afterbegin', ico ? '<svg class="pli-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ico + '"/></svg>' : '');
      h.insertAdjacentHTML('beforeend', CHEVRON);
      h.setAttribute('role', 'button'); h.tabIndex = 0;
      basculerSection(sec, !!etat.plis[sec.id]);
    });
  }
  function basculerSection(sec, ouvert) {
    sec.classList.toggle('ferme', !ouvert);
    var h = sec.querySelector(':scope > h3'); if (h) h.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
    etat.plis = etat.plis || {}; etat.plis[sec.id] = ouvert;
  }
  function ouvrirSection(el) { var sec = el && el.closest && el.closest('section.pli'); if (sec && sec.classList.contains('ferme')) basculerSection(sec, true); }

  function vueStructure() {
    var id = etat.fiche, e = PAR_ID[id];
    if (!e) { $('#vue').innerHTML = '<div class="vide">Cette structure n\'existe plus. <a href="' + lien('suivi') + '">Retour à la liste</a></div>'; return; }
    var x = e.x;
    if (etat.mode === 'exposant') {
      $('#vue').innerHTML = '<div class="structure">' + teteFiche(e, 'exposant') +
        '<p class="histo st-note">Son espace, exactement comme l\'exposant le voit, en lecture seule. Au téléphone, guidez-le avec les mêmes intitulés.' + (x.acces_ouvert ? '' : ' Son accès est fermé : il ne peut pas encore s\'y connecter.') + '</p>' +
        '<p class="st-grand"><a class="btn sec petit" href="apercu/?apercu=' + id + '#/accueil" target="_blank" rel="noopener">Ouvrir en grand, dans un nouvel onglet</a></p>' +
        '<iframe class="vue-exposant" id="vue-exposant" src="apercu/?apercu=' + id + '&v=' + Date.now().toString(36) + '#/accueil" title="Espace de ' + esc(e.nom) + ', vu comme l\'exposant"></iframe></div>';
      return;
    }
    var lecture = !peutEcrire();
    $('#vue').innerHTML = '<div class="structure">' + teteFiche(e, null) +
      '<div class="fiche-grille">' +
        '<div class="fiche-manque">' + blocManque(e, lecture) + '</div>' +
        '<aside class="fiche-ech">' + blocDecision(e, lecture) + blocVerif(e, lecture) + blocNouveautes(e) + blocEchanges(e, lecture) + blocVisuels(e) + '</aside>' +
        '<div class="fiche-blocs">' + blocsDossier(e, lecture) + blocPaiements(e, lecture) + blocSuiviInterne(e, lecture) +
          '<section class="bloc" id="historique"><h3>Historique</h3><div class="histo" id="historique-l">Chargement…</div></section>' +
        '</div>' +
      '</div>' + barreEnregistrer() + '</div>' +
      '<datalist id="liste-categories">' + CATEGORIES.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>';
    plierSections();
    if (e.nouv && e.nouv.length) setTimeout(function () { marquerVu(e).then(function () { e.vuLe = new Date().toISOString(); e.nouv = []; }); }, 1500); else marquerVu(e);
    memoriserChamps();
    chargerVignettes();
    chargerHistorique(e);
    var zoneEmpl = document.getElementById('empl-fiche');
    if (zoneEmpl && window.FLORE_EMPL) window.FLORE_EMPL.blocFiche(zoneEmpl, { id: id, nom: e.nom }, !lecture, function (nums) { x.numero_emplacement = nums || null; });
    if (etat.ancre) {
      var a = document.getElementById(etat.ancre); etat.ancre = null;
      if (a) {
        ouvrirSection(a);
        a.scrollIntoView({ block: 'start' });
        var foc = a.id === 'bloc-communication' ? document.getElementById('f-code_promo') : a.id === 'echanges' ? a.querySelector('.ech-message.ouvert textarea') : null;
        if (foc && !foc.readOnly) foc.focus({ preventScroll: true });
      }
    }
  }

  // ------------------------------------------------------------------ « Ce qui manque » (un seul compte, deux colonnes)
  function questionOuverte(e, champ) { return champ ? e.rel.find(function (r) { return r.message && !r.traitee_le && r.champ === champ; }) : null; }
  function blocManque(e, lecture) {
    var x = e.x;
    if (!e.exposant) return '<section class="bloc manque-bloc"><h3>Ce qui manque <small>suivi d\'un contact (' + esc(TYPES[x.type_contact].toLowerCase()) + ')</small></h3><p class="histo" style="margin:0">Pas de dossier exposant pour ce type de structure.</p></section>';
    if (!e.engage) return '<section class="bloc manque-bloc"><h3>Ce qui manque <small>' + esc(ETAPES[x.etape]) + '</small></h3><p class="histo" style="margin:0">' + (e.prospect ? 'Candidature : pas encore de dossier. Acceptez-la ou refusez-la dans « Décision », à droite.' : 'Structure ' + esc(ETAPES[x.etape].toLowerCase()) + ' : plus rien à suivre.') + '</p></section>';
    var nE = e.manqExp.length, nF = e.manqFlore.length;
    var exp;
    if (!x.acces_ouvert) exp = '<p class="manque-rien">Son accès est fermé : il ne peut pas encore remplir son dossier.</p>';
    else if (!nE) exp = '<p class="manque-rien ok">Rien ne manque.</p>';
    else exp = '<div class="manque-tuiles">' + ORDRE_PAGES.map(function (pg) {
      var L = e.manqExp.filter(function (m) { return m.page === pg; });
      var et = e.bilan ? e.bilan.etapes.find(function (t) { return t.id === pg; }) : null;
      var num = (BILAN.ETAPES.find(function (p) { return p.id === pg; }) || {}).num || '';
      if (!L.length) return '<a class="manque-tuile ok" href="#bloc-' + pg + '" data-ancre="bloc-' + pg + '"><span class="manque-num">' + num + '</span><b>' + esc(TITRES_PAGE[pg]) + '</b>' +
        '<span class="manque-etat">' + (et && et.sans ? 'sans objet' : 'complet') + '</span></a>';
      var pc = et && et.total ? Math.round(100 * et.ok / et.total) : 0;
      // Les engagements à cocher (longues phrases) : une pastille qui se déplie, le compte reste le même que dans l'espace
      var cases = pg === 'engagements' ? L.filter(function (m) { return TYPE_Q[m.champ] === 'case'; }) : [];
      var groupe = cases.length > 1 ? '<li class="manque-li manque-groupe"><details class="manque-cases"><summary>' + esc(pluriel(cases.length, 'engagement à cocher', 'engagements à cocher')) + '</summary><ul>' +
        cases.map(function (m) { return '<li>' + esc(m.texte) + '</li>'; }).join('') + '</ul></details>' +
        (lecture ? '' : '<button type="button" class="manque-q" data-question="' + e.manqExp.indexOf(cases[0]) + '" data-groupe-eng="' + cases.length + '" title="Poser une question" aria-label="Poser une question sur les engagements à cocher">?</button>') + '</li>' : '';
      if (groupe) L = L.filter(function (m) { return cases.indexOf(m) < 0; });
      var n = e.manqExp.filter(function (m) { return m.page === pg; }).length;
      return '<div class="manque-tuile"><div class="manque-tuile-tete"><span class="manque-num">' + num + '</span>' +
        '<a href="#bloc-' + pg + '" data-ancre="bloc-' + pg + '"><b>' + esc(TITRES_PAGE[pg]) + '</b></a><span class="manque-nb">' + n + '</span></div>' +
        '<div class="manque-jauge" aria-hidden="true"><span style="width:' + pc + '%"></span></div>' +
        '<ul class="manque-puces">' + groupe + L.map(function (m) {
          var i = e.manqExp.indexOf(m), qo = questionOuverte(e, m.champ);
          return '<li class="manque-li' + (qo ? ' questionne' : '') + '" id="manque-' + i + '"><span class="manque-t">' + esc(m.texte) + '</span>' +
            (qo ? '<span class="manque-posee" title="' + esc(qo.message) + '">question du ' + esc(dateC(qo.le)) + '</span>'
              : lecture ? '' : '<button type="button" class="manque-q" data-question="' + i + '" title="Poser une question" aria-label="Poser une question sur ' + esc(m.texte) + '">?</button>') + '</li>';
        }).join('') + '</ul></div>';
    }).join('') + '</div>';
    var actionFlore = function (m) {
      if (lecture) return '';
      if (m.k === 'acces') return !estAdmin() ? '' : (x.emails_acces || []).length ? '<button type="button" class="lien" data-acces="ouvrir">Ouvrir l\'accès</button>' : '<a class="lien" href="#bloc-coordonnees" data-ancre="bloc-coordonnees">Ajouter une adresse de connexion</a>';
      if (m.k === 'site') return '<button type="button" class="lien" data-action="fiche-maj">Mettre à jour</button>';
      if (m.k === 'messages') return '<a class="lien" href="#echanges" data-ancre="echanges">Répondre</a>';
      if (m.k === 'espace') return '<a class="lien" href="#bloc-stand" data-ancre="bloc-stand">Répondre</a>';
      if (m.k === 'renfort') return '<a class="lien" href="#bloc-logistique" data-ancre="bloc-logistique">Répondre</a>';
      if (m.k === 'promo') return '<a class="lien" href="#bloc-communication" data-ancre="bloc-communication">Saisir le code</a>';
      if (m.k === 'numero') return '<a class="lien" href="#bloc-stand" data-ancre="bloc-stand">Choisir</a>';
      if (m.k === 'docs') return '<a class="lien" href="#bloc-documents" data-ancre="bloc-documents">Voir</a>';
      if (m.k === 'produits') return '<a class="lien" href="#bloc-produits" data-ancre="bloc-produits">Voir</a>';
      if (m.k === 'paiement') return '<a class="lien" href="#bloc-suivi" data-ancre="bloc-suivi">Mettre à jour</a>';
      return '';
    };
    var flore = nF ? '<ul class="manque-flore">' + e.manqFlore.map(function (m) { return '<li><span class="manque-t">' + esc(m.t) + '</span>' + actionFlore(m) + '</li>'; }).join('') + '</ul>'
      : '<p class="manque-rien ok">Rien à faire côté FLORE.</p>';
    return '<section class="bloc manque-bloc" id="ce-qui-manque"><h3>Ce qui manque <small>' + esc(nE + nF ? pluriel(nE + nF, 'point') + ' : ' + nE + ' côté exposant, ' + nF + ' côté FLORE' : 'rien, tout est à jour') + '</small>' +
        (e.bilan ? '<span class="manque-av">' + avancement(e) + '</span>' : '') + '</h3>' +
      '<div class="manque-zone-flore"><h4>À faire par FLORE <span class="mono">' + nF + '</span></h4>' + flore + '</div>' +
      '<div class="manque-zone-expo"><h4>À compléter par l\'exposant <span class="mono">' + nE + '</span></h4>' + exp + '</div>' +
      (verrouille() ? '<p class="histo" style="margin:10px 0 0">Fiche figée depuis le ' + esc(dateFiche()) + ' : vous complétez à sa place.</p>' : '') + '</section>';
  }
  function formQuestion(i, groupe) {
    var e = PAR_ID[etat.fiche], m = e && e.manqExp[+i], li = groupe ? document.querySelector('[data-groupe-eng]').closest('li') : document.getElementById('manque-' + i);
    if (m && groupe) m = { texte: 'vos engagements à cocher', page: 'engagements', champ: null };
    if (!m || !li) return;
    var hote = li.closest('.manque-tuile') || li;
    var deja = hote.querySelector('.q-form'); if (deja && deja.dataset.pour === String(i)) { deja.remove(); return; }
    document.querySelectorAll('.q-form').forEach(function (z) { z.remove(); });
    hote.insertAdjacentHTML('beforeend', '<div class="q-form" data-pour="' + i + '"><label class="sr" for="q-texte">Votre question, visible par l\'exposant</label>' +
      '<textarea id="q-texte" class="edit" maxlength="2000" rows="2">' + esc('Pouvez-vous compléter : ' + m.texte.replace(/^Signer /, 'la signature de ') + ' ?') + '</textarea>' +
      '<div class="actions"><button type="button" class="btn petit" data-question-envoyer="' + i + '"' + (groupe ? ' data-groupe="1"' : '') + '>Envoyer la question</button><button type="button" class="lien" data-question-annuler>Annuler</button>' +
      '<span class="histo">Affichée à côté de « ' + esc(m.texte) + ' » dans son espace (' + esc(TITRES_PAGE[m.page]) + ') et dans Mes messages.' + avisTexte() + '</span></div></div>');
    var t = document.getElementById('q-texte'); t.focus(); t.setSelectionRange(t.value.length, t.value.length);
  }
  var avisTexte = function () { return CAP.notifications && D.p.notifications_actives ? ' Un e-mail l\'avertit, sans le contenu.' : ' Aucun e-mail n\'est envoyé.'; };

  // ------------------------------------------------------------------ Blocs dans l'ordre de l'espace exposant, mêmes titres
  function blocsDossier(e, lecture) {
    var x = e.x, b = e.bilan;
    var ro = lecture ? ' readonly' : '', dis = lecture ? ' disabled' : '';
    var champ = function (col, lab, v, o) {
      o = o || {}; var idc = 'f-' + col + (o.i !== undefined ? '-' + o.i : '');
      var attrs = ' id="' + idc + '" data-f="' + col + '"' + (o.i !== undefined ? ' data-i="' + o.i + '"' : '') + ro;
      return '<div class="champ' + (o.large ? ' large' : '') + '"><label for="' + idc + '">' + esc(lab) + '</label>' +
        (o.multi ? '<textarea' + attrs + ' style="min-height:56px">' + esc(v || '') + '</textarea>'
          : '<input' + attrs + ' value="' + esc(v === null || v === undefined ? '' : v) + '"' + (o.type ? ' type="' + o.type + '"' : '') + (o.liste ? ' list="' + o.liste + '"' : '') + (o.extra || '') + '>') + '</div>';
    };
    var dl = function (paires) { var P = paires.filter(function (p) { return p[1]; }); return P.length ? '<dl class="lignes">' + P.map(function (p) { return '<dt>' + esc(p[0]) + '</dt><dd>' + esc(p[1]) + '</dd>'; }).join('') + '</dl>' : ''; };
    var etape = function (pg) { return b ? b.etapes.find(function (t) { return t.id === pg; }) : null; };
    var tete = function (pg, extra) {
      var t = etape(pg), n = e.manqExp.filter(function (m) { return m.page === pg; }).length;
      var info = !t ? '' : t.sans ? 'sans objet pour cet espace' : n ? n + ' à compléter' : 'Complet';
      return '<h3><span class="bloc-num mono">' + (BILAN.ETAPES.find(function (p) { return p.id === pg; }) || {}).num + '</span>' + esc(TITRES_PAGE[pg]) +
        ' <small class="' + (n ? 'bloc-manque' : t && !t.sans ? 'bloc-ok' : '') + '">' + esc(info) + '</small>' + (extra || '') + '</h3>';
    };
    var reponses = function (section) { return dl(reponsesDe(e, section)); };
    var totalOpt = e.opts.reduce(function (t, o) { return t + o.quantite * prixOption(o); }, 0);

    var profil = '<section class="bloc" id="bloc-coordonnees">' + tete('coordonnees') +
      '<h4 class="sous-titre">Contact</h4><div class="form">' +
        champ('responsable', 'Prénom et nom du responsable', x.responsable) + champ('telephone', 'Téléphone', x.telephone, { type: 'tel' }) +
        champ('email', 'E-mail de contact', x.email, { type: 'email' }) + '</div>' +
      '<h4 class="sous-titre">Facturation</h4><div class="form">' +
        champ('raison_sociale', 'Raison sociale', x.raison_sociale) + champ('statut_juridique', 'Forme juridique', x.statut_juridique) +
        champ('siret', 'SIRET', x.siret) + champ('tva_intra', 'TVA intracommunautaire', x.tva_intra) +
        champ('adresse_facturation', 'Adresse de facturation', x.adresse_facturation, { multi: true }) + champ('ville', 'Code postal et ville', x.ville) + '</div>' +
      '<h4 class="sous-titre">Adresses de connexion</h4>' +
      '<div class="interrupteur ' + (x.acces_ouvert ? 'ouvert' : 'ferme') + '"><b>' + (x.acces_ouvert ? 'Accès ouvert' : 'Accès fermé') + '</b>' +
        (lecture ? '' : !estAdmin() ? '<span class="histo">Ouvrir ou fermer l\'accès et changer ces adresses : réservé à l\'administrateur.</span>' : '<span class="actions">' + (x.acces_ouvert ? (function () { var I = invitationDe(e); return '<button type="button" class="btn petit" data-code-envoyer="' + e.id + '" title="Supabase envoie le code et le lien de connexion depuis contact@flore-festival.fr">Envoyer le code de connexion</button>' +
          '<a class="btn sec petit" href="' + esc(mailto((x.emails_acces || []).join(','), I.objet, I.corps)) + '" data-relancer="' + e.id + '" data-motif="invitation" data-objet="' + esc(I.objet) + '">Prévenir l\'exposant</a>'; })() : '') +
          '<button type="button" class="btn sec petit" data-acces="' + (x.acces_ouvert ? 'fermer' : 'ouvrir') + '">' + (x.acces_ouvert ? 'Fermer l\'accès' : 'Ouvrir l\'accès') + '</button></span>') + '</div>' +
      '<div class="form" style="margin-top:10px">' + [0, 1, 2].map(function (i) { return champ('emails_acces', 'Adresse ' + (i + 1), (x.emails_acces || [])[i], { type: 'email', i: i, extra: estAdmin() || lecture ? '' : ' readonly' }); }).join('') + '</div></section>';

    var stand = '<section class="bloc" id="bloc-stand">' + tete('stand') + blocEspaceDemande(x, lecture) +
      '<div class="form"><div class="champ"><label for="f-espace">Espace</label><select id="f-espace" data-f="espace"' + dis + '>' + options(ESPACES_CHOIX, x.espace || '', 'Non défini') + '</select></div>' +
        '<div class="champ"><label>N° d\'emplacement</label><input value="' + esc(x.numero_emplacement || '') + '" readonly placeholder="à attribuer ci-dessous"></div></div>' +
      (window.FLORE_EMPL ? '<h4 class="sous-titre">Votre emplacement <small class="doux">plan en vigueur, mis à jour en direct</small></h4><div id="empl-fiche"></div>' : '') +
      '<h4 class="sous-titre">Mes options <small class="doux">' + (e.opts.length ? esc(eur(totalOpt)) + ' HT' + (e.opts.some(sansPrix) ? ' + prix à confirmer' : '') : 'aucune') + '</small></h4>' +
      (e.opts.length ? dl(e.opts.map(function (o) { var c = D.catalogue.find(function (z) { return z.code === o.option_code; }) || {}; return [c.libelle || o.option_code, o.quantite + ' × ' + (sansPrix(o) ? 'prix à confirmer' : eur(prixOption(o)) + ' HT' + (o.prix_ht_fige !== null && o.prix_ht_fige !== undefined ? ' (figé)' : ''))]; })) : '') +
      reponses('stand') + '</section>';

    var produits = '<section class="bloc" id="bloc-produits">' + tete('produits') +
      dl([['Atelier partagé', x.atelier_partage === null || x.atelier_partage === undefined ? '' : x.atelier_partage ? 'Oui' : 'Non'],
        ['Analyse ou certification', x.analyse_ou_certification ? 'Oui' : ''],
        ['Déclaration sur l\'honneur', x.declaration_honneur ? 'Oui, le ' + dateC(x.declaration_le) : '']]) +
      (e.prods.length ? '<div class="prod">' + e.prods.map(function (p) {
        return '<div><b>' + esc(p.nom) + '</b>' + (p.sans_gluten ? '<span class="tag vert">Sans gluten</span>' : '<span class="tag rouge">Gluten</span>') + (p.sans_lactose ? '<span class="tag vert">Sans lactose</span>' : '<span class="tag manque">Lactose</span>') +
          (p.vegan ? '<span class="tag">Vegan</span>' : '') + (p.format_mini ? '<span class="tag">Format mini' + (p.prix_public !== null && p.prix_public !== undefined ? ' · ' + esc(String(p.prix_public).replace('.', ',')) + ' €' : '') + '</span>' : '') +
          (p.conservation ? '<span class="tag">' + ({ ambiant: 'Ambiant', frais: 'Frais', surgele: 'Surgelé' })[p.conservation] + '</span>' : p.frais ? '<span class="tag">Froid</span>' : '') +
          (p.fabrication ? '<span class="tag type">' + ({ atelier: 'Fait à l\'atelier', laboratoire: 'Laboratoire', sur_place: 'Fait sur le stand', fournisseur: 'Fabricant' })[p.fabrication] + '</span>' : '') +
          (p.source ? '<span class="tag type">' + esc(SOURCES[p.source]) + '</span>' : '') +
          (p.a_confirmer ? '<span class="tag manque" title="Modifié par ' + esc(p.modifie_flore_par || 'FLORE') + '">Modifié par FLORE, à confirmer par l\'exposant</span>' : '') +
          ((p.allergenes || []).length ? '<span class="doux">Allergènes : ' + esc(p.allergenes.map(function (c) { return NOMS_ALLERGENES[c] || c; }).join(', ')) + '</span>' : '') +
          (function () { var o = allergenesOublies(p); return o.length ? '<span class="tag rouge" title="Écrit dans la composition mais non coché dans les allergènes : à vérifier avec l\'exposant">À vérifier : ' + esc(o.map(function (c) { return NOMS_ALLERGENES[c] || c; }).join(', ')) + ' écrit' + (o.length > 1 ? 's' : '') + ' dans la composition, non coché' + (o.length > 1 ? 's' : '') + '</span>' : ''; })() +
          (p.emballe ? '<span class="prod-ingr"><span class="tag">Produit emballé</span>' + (p.etiquettes || []).map(function (c, k) {
            var d = e.docs.find(function (z) { return z.chemin === c; });
            return '<span class="ingr-qg"><button type="button" class="vg" data-voir="' + esc(c) + '" data-vignette="' + esc(c) + '" data-format="' + esc((d && d.format) || 'image/jpeg') + '" aria-label="Voir l\'étiquette ' + (k + 1) + '"></button></span>';
          }).join('') + ((p.etiquettes || []).length ? '' : '<small class="doux">aucune photo d\'étiquette</small>') + '</span>' : '') +
          (!p.emballe && p.composition ? '<span class="prod-compo">' + esc(p.composition) + '</span>' : '') +
          ((p.ingredients || []).length ? '<span class="prod-ingr">' + p.ingredients.map(function (g) {
            var d = g.etiquette ? e.docs.find(function (z) { return z.chemin === g.etiquette; }) : null;
            return '<span class="ingr-qg">' + (g.etiquette
              ? '<button type="button" class="vg" data-voir="' + esc(g.etiquette) + '" data-vignette="' + esc(g.etiquette) + '" data-format="' + esc((d && d.format) || 'image/jpeg') + '" aria-label="Voir l\'étiquette : ' + esc(g.nom) + '"></button>'
              : '<span class="vg vide" title="Pas de photo d\'étiquette">?</span>') +
              '<span>' + esc(g.nom) + (g.marque ? ' <small class="doux">' + esc(g.marque) + '</small>' : '') + '</span></span>';
          }).join('') + '<small class="doux">' + p.ingredients.filter(function (g) { return g.etiquette; }).length + ' étiquette(s) sur ' + p.ingredients.length + '</small></span>' : '') + '</div>';
      }).join('') + '</div>' : '<p class="histo">Aucun produit déclaré.</p>') + reponses('produits') +
      (e.prods.length ? '<div class="prod-verif' + (x.produits_verifies_le ? ' ok' : '') + '">' + (x.produits_verifies_le
        ? '<span>Produits vérifiés le ' + esc(dateC(x.produits_verifies_le)) + (x.produits_verifies_par ? ' par ' + esc(equipe()[x.produits_verifies_par] || x.produits_verifies_par) : '') + '. Une modification de l\'exposant retire ce repère.</span>' + (lecture ? '' : '<button type="button" class="lien" data-action="produits-verifies" data-v="0">Annuler</button>')
        : '<span>Relisez chaque produit, ses ingrédients et ses étiquettes avec la charte.</span>' + (lecture ? '' : '<button type="button" class="btn sec petit" data-action="produits-verifies" data-v="1">Produits vérifiés</button>')) + '</div>' : '') + '</section>';

    var code = x.code_promo || '';
    var suivantes = E.filter(function (o) { return o.id !== e.id && sansCodePromo(o); }).sort(function (a, c) { return a.nom.localeCompare(c.nom, 'fr'); });
    var communication = '<section class="bloc" id="bloc-communication">' + tete('communication') +
      '<div class="form">' + champ('nom_affiche', 'Nom affiché', x.nom_affiche) + champ('site', 'Site', x.site) + champ('instagram', 'Instagram', x.instagram) + champ('facebook', 'Facebook', x.facebook) + '</div>' +
      dl([['Texte de présentation', x.texte_long || x.texte_court], ['Autorisation visuels', x.autorisation_visuels ? 'Oui' : '']]) +
      blocCodePromo(e, lecture, suivantes) +
      '<div class="site-ligne">' + blocSite(e, lecture) + '</div></section>';

    var documents = '<section class="bloc" id="bloc-documents">' + tete('documents') +
      (e.docs.length ? '<div class="docs">' + e.docs.map(function (d) {
        return '<div class="doc" id="doc-' + d.id + '"><button type="button" class="vg" data-voir="' + esc(d.chemin) + '" data-vignette="' + esc(d.chemin) + '" data-format="' + esc(d.format || '') + '" aria-label="Ouvrir ' + esc(DOCS[d.type] || d.type) + '">' + (/pdf/.test(d.format || '') ? 'PDF' : '') + '</button>' +
          '<span class="nomdoc">' + esc(DOCS[d.type] || d.type) + ' · ' + esc(d.nom_original || '') + '</span>' +
          '<span class="tag ' + (d.etat === 'valide' ? 'vert' : d.etat === 'a_refaire' ? 'rouge' : '') + '" style="align-self:flex-start">' + esc(ETATS_DOC[d.etat]) + '</span>' +
          (d.commentaire_flore ? '<span class="com">' + esc(d.commentaire_flore) + '</span>' : '') +
          (lecture ? '' : '<div class="actions">' + (d.etat === 'recu' ? '<button type="button" class="btn petit sec" data-doc="valide" data-id="' + d.id + '">Valider</button>' : '') +
            (d.etat !== 'a_refaire' ? '<button type="button" class="lien" data-doc-refaire="' + d.id + '">À refaire</button>' : '') + '</div>') + '</div>';
      }).join('') + '</div>' : '<p class="histo">Aucun document reçu.</p>') +
      (estAdmin() ? '<details class="doc-ajout"><summary class="lien">Ajouter une pièce pour cet exposant</summary><div class="form" style="margin-top:8px"><div class="champ"><label for="f-doc-type">Type</label><select id="f-doc-type">' +
          options(DOCS, 'autre') + '</select></div>' +
          '<div class="champ"><label for="f-doc-fichier">Fichier (PDF, JPG, PNG ou HEIC)</label><input type="file" id="f-doc-fichier" accept="application/pdf,image/jpeg,image/png,image/heic,image/heif,.heic,.heif"></div></div>' +
          '<div class="actions" style="margin-top:8px"><button type="button" class="btn sec petit" data-action="doc-ajouter">Envoyer (allégé automatiquement)</button><span class="histo" id="f-doc-msg"></span></div></details>' : '') +
      '</section>';

    var logistique = '<section class="bloc" id="bloc-logistique">' + tete('logistique') + dl([
      ['Votre équipe sur place', (x.equipe || []).map(function (p) { return [p.prenom, p.nom].filter(Boolean).join(' '); }).filter(Boolean).join('\n')],
      ['Vos véhicules', (x.vehicules || []).map(function (v) { return [v.type, v.plaque].filter(Boolean).join(' · '); }).filter(Boolean).join('\n')],
      ['Créneau de montage', (ARRIVEES[x.arrivee] || '') + (x.heure_arrivee_precise ? ', ' + x.heure_arrivee_precise : '')],
      ['Matériel', x.materiel_apporte], ['Téléphone du jour J', x.tel_jour_j]
    ]) + blocRenforts(x) + reponses('logistique') + (!(x.equipe || []).length && !(x.vehicules || []).length && !x.arrivee && !x.materiel_apporte && !x.tel_jour_j ? '<p class="histo" style="margin:0">Rien de renseigné pour le moment.</p>' : '') + '</section>';

    var tEng = etape('engagements');
    var engagements = '<section class="bloc" id="bloc-engagements">' + tete('engagements') +
      (tEng ? '<p class="histo" style="margin:0 0 8px">' + esc(tEng.ok + ' sur ' + tEng.total + ' engagements obligatoires cochés') + (x.cgv_acceptees ? ' · conditions générales de vente acceptées' : '') + '</p>' : '') +
      (SIG && SIG.disponible() ? '<h4 class="sous-titre">Signatures</h4>' + SIG.lignesFiche(e) : '') +
      (function () { var R = reponsesDe(e, 'engagements'); return R.length ? '<details class="eng-rep"><summary class="lien">Voir ses réponses (' + R.length + ')</summary>' + dl(R) + '</details>' : ''; })() + '</section>';

    return profil + stand + produits + communication + documents + logistique + engagements;
  }
  // Réponses du formulaire d'une étape (questions réglées dans parametres.formulaire)
  function reponsesDe(e, section) {
    var rep = e.x.dossier || {}, Q = BILAN.formulaire({ parametres: D.p });
    return Q.filter(function (q) { return q.section === section; }).map(function (q) {
      var v = rep[q.id], lib = function (k) { var o = (q.options || []).find(function (z) { return z[0] === k; }); return o ? o[1] : String(k); };
      if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return null;
      var t = q.type === 'case' ? (v === true ? 'Oui' : '') : q.type === 'oui_non' ? (v ? 'Oui' : 'Non') : q.type === 'cases' ? v.map(lib).join(', ')
        : q.type === 'choix' ? lib(v) : q.type === 'appareils' ? v.filter(function (a) { return a && a.nom; }).map(function (a) { return a.nom + ' (' + a.w + ' W' + (a.n > 1 ? ' × ' + a.n : '') + ')'; }).join('\n')
        : String(v) + (q.unite ? ' ' + q.unite : '');
      return t ? [q.libelle.replace(/ \(.*\)$/, ''), t] : null;
    }).filter(Boolean);
  }
  function blocSite(e, lecture) {
    var x = e.x;
    // Valider et mettre en ligne : seulement quand plus rien ne bloque (retirer la fiche reste toujours possible)
    var bloque = !x.fiche_site_active && e.bloquants.length;
    var inter = '<label class="dos-inter' + (lecture || bloque ? ' inactif' : '') + '" title="' + esc(x.fiche_site_active ? 'Instantané du ' + dateH(x.fiche_publique_le) : 'La fiche n\'est pas sur le site FLORE') + '">' +
      '<input type="checkbox" data-fiche-site="' + e.id + '"' + (x.fiche_site_active ? ' checked' : '') + (lecture || bloque ? ' disabled' : '') + '><span class="dos-rail" aria-hidden="true"></span><span>' + (x.fiche_site_active ? 'Validé, fiche sur le site FLORE' : 'Valider et mettre en ligne') + '</span></label>' +
      (bloque ? '<span class="doux site-bloque">Pas encore possible : ' + esc(e.bloquants.join(', ')) + '.</span>' : '');
    var etatPub = !x.fiche_site_active ? '' : e.pubModifiee ? '<span class="tag manque">Modifiée depuis la publication</span>' : '<span class="doux">' + (x.fiche_publique_le ? 'publiée le ' + esc(dateC(x.fiche_publique_le)) : 'publiée') + '</span>';
    return '<div class="actions">' + inter + etatPub + (!lecture && x.fiche_site_active && e.pubModifiee ? '<button type="button" class="btn sec petit" data-action="fiche-maj">Mettre à jour la fiche publique</button>' : '') + '</div>';
  }
  function blocSuiviInterne(e, lecture) {
    var x = e.x, dis = lecture ? ' disabled' : '', ro = lecture ? ' readonly' : '';
    var sel = function (col, lab, obj, v, vide) { return '<div class="champ"><label for="f-' + col + '">' + esc(lab) + '</label><select id="f-' + col + '" data-f="' + col + '"' + dis + '>' + options(obj, v, vide) + '</select></div>'; };
    return '<section class="bloc bloc-interne" id="bloc-suivi"><h3>Suivi interne <small>jamais visible par l\'exposant</small></h3><div class="form">' +
      (e.exposant ? sel('etape', 'Statut (le temps du parcours se calcule seul)', STATUT_EXPO, STATUT_EXPO[x.etape] && x.etape !== 'en_cours' ? x.etape : 'en_cours') : sel('etape', 'Étape', ETAPES, x.etape)) + sel('type_contact', 'Type', TYPES, x.type_contact) +
      (gratuit(x) ? sel('facture_ticket', 'Place au Cocon (gratuite, confirmée par FLORE)', EMPLACEMENT_COCON, x.facture_ticket === 'offert' ? 'offert' : 'a_faire') :
      CAP.paiements && paiementObjet(e.id, 'emplacement') ? '<div class="champ"><label>Paiement de l\'emplacement</label><p class="doux">' + esc(EMPLACEMENT[x.facture_ticket] || x.facture_ticket) + ', suivi dans Paiements</p></div>' : sel('facture_ticket', 'Paiement de l\'emplacement (payé = place confirmée)', EMPLACEMENT, x.facture_ticket)) +
      (CAP.paiements && paiementObjet(e.id, 'options') ? '<div class="champ"><label>Facture des options</label><p class="doux">' + esc(FACT_OPTIONS[x.facture_options] || x.facture_options) + ', suivi dans Paiements</p></div>' : sel('facture_options', 'Facture des options', FACT_OPTIONS, x.facture_options)) +
      sel('membre_comite', 'Membre du comité', equipe(x.membre_comite), x.membre_comite || '', 'Personne') +
      '<div class="champ"><label for="f-couleur">Couleur de conformité</label><select id="f-couleur" data-f="couleur"' + dis + '>' + options(COULEURS, x.couleur_forcee ? x.couleur_conformite : '', 'Automatique' + (x.couleur_conformite && !x.couleur_forcee ? ' (' + COULEURS[x.couleur_conformite] + ')' : '')) + '</select></div>' +
      '<div class="champ"><label for="f-categorie_offre">Catégorie d\'offre</label><input id="f-categorie_offre" data-f="categorie_offre" list="liste-categories" value="' + esc(x.categorie_offre || '') + '"' + ro + '></div>' +
      '<div class="champ"><label for="f-activite">Activité (une phrase)</label><input id="f-activite" data-f="activite" value="' + esc(x.activite || '') + '"' + ro + '></div>' +
      '<div class="champ large"><label for="f-note_interne">Note interne</label><textarea id="f-note_interne" data-f="note_interne"' + ro + '>' + esc(x.note_interne || '') + '</textarea></div>' +
      '</div>' + (x.place_confirmee_le ? '<p class="histo" style="margin:8px 0 0">Emplacement payé le ' + esc(dateC(x.place_confirmee_le)) + '.</p>' : '') + '</section>';
  }
  async function chargerHistorique(e) {
    var z = document.getElementById('historique-l'); if (!z) return;
    var journal = [];
    try { journal = await q(db.from('journal').select('le,qui,action,section').eq('exposant_id', e.id).order('le', { ascending: false }).limit(60)); } catch (er) { journal = []; }
    z = document.getElementById('historique-l'); if (!z || etat.fiche !== e.id) return;
    var L = journal.map(function (j) { return '<div><b>' + esc(dateH(j.le)) + '</b> · ' + esc(phraseJournal(j)) + '</div>'; });
    var dc = e.x.derniere_connexion ? '<div class="doux">Dernière connexion de l\'exposant : ' + esc(dateH(e.x.derniere_connexion)) + '</div>' : '';
    z.innerHTML = (L.length ? L.slice(0, etat.histoTout ? 60 : 5).join('') : '<div>Rien pour le moment.</div>') + dc +
      (L.length > 5 && !etat.histoTout ? '<button type="button" class="lien" data-action="histo-tout">Tout voir (' + L.length + ')</button>' : '');
  }

  // ------------------------------------------------------------------ Fil « Échanges »
  function filDe(e) {
    var L = [];
    e.dem.forEach(function (d) { L.push({ le: d.cree_le, k: 'message', d: d, ouvert: nonTraite(d) }); });
    e.rel.forEach(function (r) { L.push({ le: r.le, k: r.message ? 'demande' : 'relance', r: r, ouvert: false }); });
    e.ech.forEach(function (c) { L.push({ le: c.le, k: 'echange', c: c, ouvert: false }); });
    if (e.x.message_flore) L.push({ le: e.x.message_flore_le, k: 'mflore', ouvert: false });
    return L.sort(function (a, b) { return (b.ouvert - a.ouvert) || (a.ouvert ? String(a.le).localeCompare(String(b.le)) : String(b.le).localeCompare(String(a.le))); });
  }
  function libelleChamp(champ) {
    if (!champ) return '';
    if (/^sig:/.test(champ)) { var d = SIG && SIG.disponible() ? SIG.actifs().find(function (x) { return 'sig:' + x.code === champ; }) : null; return d ? d.titre : 'Signature'; }
    var e = PAR_ID[etat.fiche], m = e && e.manqExp.find(function (x) { return x.champ === champ; });
    return m ? m.texte : '';
  }
  function itemFil(it, e, lecture) {
    var x = e.x, moiEmail = (moi.email || '').toLowerCase();
    var tete = function (lib, cls, extra) { return '<div class="ech-tete"><span class="ech-type ' + (cls || '') + '">' + esc(lib) + '</span><span class="doux">' + esc(dateH(it.le)) + '</span>' + (extra || '') + '</div>'; };
    if (it.k === 'message') {
      var d = it.d, ouvert = nonTraite(d);
      var rep = d.reponse ? '<div class="msg-reponse"><b>Réponse de FLORE</b><span class="doux"> · ' + esc(dateH(d.repondu_le)) + (d.repondu_par ? ' · par ' + esc(quiRepond(d.repondu_par)) : '') + '</span><p>' + esc(d.reponse) + '</p></div>' : '';
      var act = lecture ? '' : ouvert
        ? (d.reponse ? '<div class="actions"><button type="button" class="btn petit" data-traite="' + d.id + '">Clore</button></div>'
          : '<label class="sr" for="rep-' + d.id + '">Votre réponse</label><textarea class="edit" id="rep-' + d.id + '" maxlength="5000" rows="3" placeholder="Votre réponse, affichée dans Mes messages de son espace"></textarea>' +
            '<div class="actions"><button type="button" class="btn petit" data-repondre="' + d.id + '">Répondre</button><span class="histo">Un message se clôt par une réponse écrite.' + avisTexte() + '</span></div>')
        : '<details class="msg-modifier"><summary class="lien">Modifier la réponse</summary><textarea class="edit" id="rep-' + d.id + '" maxlength="5000" rows="3">' + esc(d.reponse || '') + '</textarea>' +
          '<div class="actions"><button type="button" class="btn sec petit" data-repondre="' + d.id + '">Enregistrer la réponse</button><button type="button" class="lien" data-rouvrir="' + d.id + '">Remettre à traiter</button></div></details>';
      return '<li class="ech-item ech-message' + (ouvert ? ' ouvert' : '') + '" id="msg-' + d.id + '">' + tete('Message de l\'exposant', '', '<span class="tag ' + (ouvert ? 'rouge' : 'vert') + '">' + (ouvert ? 'À traiter' : 'Répondu') + '</span>') +
        '<p class="msg-texte">' + esc(d.texte) + '</p>' + rep + act + '</li>';
    }
    if (it.k === 'demande') {
      var r = it.r, ouv = !r.traitee_le, lc = libelleChamp(r.champ);
      return '<li class="ech-item ech-demande">' + tete(r.champ ? 'Question de FLORE' : 'Demande de complément', 'flore', '<span class="tag ' + (ouv ? 'manque' : 'vert') + '">' + (ouv ? 'Ouverte' : 'Traitée') + '</span>') +
        '<p class="ech-ou doux">' + esc((SECTIONS[r.section] || 'Général') + (lc ? ' · ' + lc : '') + (r.par ? ' · ' + r.par : '') + (r.traitee_le ? ' · traitée le ' + dateC(r.traitee_le) : '')) + '</p>' +
        '<p class="msg-texte">' + esc(r.message) + '</p>' + (ouv && !lecture ? '<div class="actions"><button type="button" class="lien" data-clore="' + r.id + '" title="La demande disparaît de son espace">Clore</button></div>' : '') + '</li>';
    }
    if (it.k === 'relance') {
      var rl = it.r, annulable = !lecture && CAP.echanges && rl.par && rl.par.toLowerCase() === moiEmail && Date.now() - new Date(rl.le) < 3600e3;
      return '<li class="ech-item">' + tete('Relance par e-mail' + (rl.groupee ? ' groupée' : ''), 'flore', annulable ? '<button type="button" class="lien ech-annuler" data-relance-annuler="' + rl.id + '">Annuler</button>' : '') +
        '<p class="ech-ou doux">' + esc([MOTIFS[rl.motif] || rl.motif, rl.objet, rl.par].filter(Boolean).join(' · ')) + '</p></li>';
    }
    if (it.k === 'echange') {
      var c = it.c, peut = !lecture && (estAdmin() || (c.par && c.par.toLowerCase() === moiEmail));
      return '<li class="ech-item" id="ech-' + c.id + '">' + tete(TYPES_ECHANGE[c.type] || 'Échange', 'note', peut ? '<button type="button" class="ech-suppr" data-ech-suppr="' + c.id + '" title="Supprimer cet échange" aria-label="Supprimer cet échange">' + CORBEILLE + '</button>' : '') +
        (c.texte ? '<p class="msg-texte">' + esc(c.texte) + '</p>' : '') + (c.par ? '<p class="ech-ou doux">' + esc(c.par) + '</p>' : '') + '</li>';
    }
    return '<li class="ech-item">' + tete('Message en haut de son espace', 'flore', lecture ? '' : '<button type="button" class="lien" data-action="message-effacer">Effacer</button>') +
      '<p class="msg-texte">' + esc(x.message_flore) + '</p>' + (x.message_flore_par ? '<p class="ech-ou doux">Écrit par ' + esc(quiRepond(x.message_flore_par)) + '</p>' : '') + '</li>';
  }
  var ECRIRE = { demande: 'Demande de complément', message: 'Message en haut de son espace', relance: 'E-mail de relance', echange: 'Noter un échange' };
  function formEcrire(e) {
    var x = e.x, k = etat.ech;
    if (!k) return '';
    if (k === 'demande') return '<div class="form ech-form"><div class="champ"><label for="ec-section">Où l\'afficher dans son espace</label><select id="ec-section">' + options(SECTIONS, 'general') + '</select></div>' +
      '<div class="champ large"><label for="ec-texte">Votre demande</label><textarea id="ec-texte" maxlength="2000" rows="3" placeholder="Par exemple : pouvez-vous ajouter la composition complète de vos cookies ?"></textarea></div>' +
      '<div class="actions large"><button type="button" class="btn" data-action="ec-demande">Envoyer la demande</button><span class="histo">Visible dans Mes messages et en haut de l\'étape choisie.' + avisTexte() + '</span></div></div>';
    if (k === 'message') return '<div class="form ech-form"><div class="champ large"><label for="ec-texte">Message affiché en haut de son accueil</label><textarea id="ec-texte" maxlength="1000" rows="3">' + esc(x.message_flore || '') + '</textarea></div>' +
      '<div class="actions large"><button type="button" class="btn" data-action="ec-message">' + (x.message_flore ? 'Remplacer le message' : 'Afficher le message') + '</button><span class="histo">Un seul message à la fois.' + avisTexte() + '</span></div></div>';
    if (k === 'relance') {
      if (!e.mail) return '<p class="histo ech-form">Ajoutez un e-mail de contact (Mon profil) pour le relancer par e-mail.</p>';
      var R = relanceDe(e);
      return '<div class="form ech-form"><div class="champ large"><label for="ec-objet">Objet</label><input id="ec-objet" value="' + esc(R.objet) + '"></div>' +
        '<div class="champ large"><label for="ec-texte">Texte</label><textarea id="ec-texte" rows="7">' + esc(R.corps) + '</textarea></div>' +
        '<div class="actions large"><a class="btn" href="' + esc(mailto(e.mail, R.objet, R.corps)) + '" id="ec-mail" data-relance-mail="' + e.id + '" data-motif="' + R.motif + '">Ouvrir dans ma messagerie</a>' +
        '<button type="button" class="btn sec" data-action="ec-copier">Copier le texte</button><span class="histo">La relance est notée au clic, annulable pendant 10 secondes.</span></div></div>';
    }
    if (!CAP.echanges) return '<p class="histo ech-form">Disponible après la mise à jour de la base (migration exposants_echanges).</p>';
    var maintenant = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    return '<div class="form ech-form"><div class="champ"><label for="ec-type">Type</label><select id="ec-type">' + options(TYPES_ECHANGE, 'appel') + '</select></div>' +
      '<div class="champ"><label for="ec-le">Quand</label><input id="ec-le" type="datetime-local" value="' + maintenant + '"></div>' +
      '<div class="champ large"><label for="ec-texte">Ce qui s\'est dit</label><textarea id="ec-texte" maxlength="1000" rows="3" placeholder="Par exemple : rappeler lundi, il envoie son Kbis cette semaine"></textarea></div>' +
      '<div class="actions large"><button type="button" class="btn" data-action="ec-echange">Noter l\'échange</button><span class="histo">Interne : jamais visible par l\'exposant.</span></div></div>';
  }
  function blocEchanges(e, lecture) {
    var fil = filDe(e), nOuv = fil.filter(function (it) { return it.ouvert; }).length;
    var max = etat.filTout ? fil.length : Math.max(8, nOuv);
    return '<section class="bloc ech" id="echanges"><h3>Échanges <small>' + (nOuv ? pluriel(nOuv, 'message') + ' à traiter' : fil.length ? pluriel(fil.length, 'élément') : 'rien pour le moment') + '</small></h3>' +
      (lecture ? '' : '<div class="ech-ecrire" id="ech-ecrire"><div class="puces" role="tablist" aria-label="Écrire ou noter">' + Object.keys(ECRIRE).map(function (k) {
          return '<button type="button" class="puce' + (etat.ech === k ? ' on' : '') + '" role="tab" aria-selected="' + (etat.ech === k) + '" data-ech="' + k + '">' + esc(ECRIRE[k]) + '</button>';
        }).join('') + '</div><div id="ech-zone">' + formEcrire(e) + '</div></div>') +
      (fil.length ? '<ol class="ech-fil">' + fil.slice(0, max).map(function (it) { return itemFil(it, e, lecture); }).join('') + '</ol>' +
        (fil.length > max ? '<button type="button" class="lien ech-tout" data-action="fil-tout">Tout voir (' + fil.length + ')</button>' : '')
        : '<p class="histo" style="margin:10px 0 0">Aucun échange. L\'exposant écrit depuis « Mes messages » dans son espace.</p>') + '</section>';
  }

  // ================================================================== Qui vend quoi
  function vueOffre() {
    // Une grande carte par espace : ce qui est pris, ce qu'on y trouvera, ce qui manque. Aéré pour voir d'un coup d'œil
    // ce qu'il va se passer dans chaque espace (demande de Morgan du 13/12). Food truck masqué s'il est vide (pas de food truck en 2027).
    var actifs = E.filter(function (e) { return !e.inactif; });
    var A = actifs.filter(function (e) { return !e.prospect && e.exposant; });
    var ICONES = { jardin: 'picto-jardin', boutique: 'picto-boutique', foodtruck: 'picto-sur-place', cocon: 'picto-cocon', nd: 'picto-lieu' };
    var RESUME = { jardin: 'Le food court : plats, douceurs et boissons à déguster sur place.', boutique: 'Les produits emballés à emporter, dégustation possible.',
      foodtruck: 'Cuisine de rue sur le parvis.', cocon: 'Le coin bien-être : soins, ateliers et pauses au calme.', nd: 'Exposants engagés dont l\'espace reste à choisir.' };
    var nTot = 0, nPris = 0;
    var cartes = ['jardin', 'boutique', 'cocon', 'foodtruck', 'nd'].map(function (k) {
      var G = A.filter(function (e) { return e.esp === k; });
      if (!G.length && (k === 'nd' || k === 'foodtruck')) return '';
      var prises = G.filter(function (e) { return placeOk(e.x) || PRISES.indexOf(e.x.etape) >= 0; }).length, encours = G.length - prises, c = Number(D.p['capacite_' + k]) || 0;
      nTot += G.length; nPris += prises;
      var w = function (v) { return c ? Math.min(100, v / c * 100) : (G.length ? v / G.length * 100 : 0); };
      var prods = G.reduce(function (t, e) { return t + e.prods.length; }, 0);
      var cats = {}; G.forEach(function (e) { var cc = e.x.categorie_offre || ''; (cats[cc] = cats[cc] || []).push(e); });
      var attendues = k === 'jardin' || k === 'foodtruck' ? SALE.concat(['Pâtisserie et douceurs', 'Glaces et desserts frais']) : [];
      var manque = attendues.filter(function (cc) { return !cats[cc]; });
      var nonClasses = cats[''] || []; delete cats[''];
      var nom = function (e) { return '<button type="button" class="qv-nom" data-fiche="' + e.id + '" data-vers="bloc-stand" title="Ouvrir la fiche' + (e.x.numero_emplacement ? ', emplacement ' + esc(e.x.numero_emplacement) : '') + '"><i class="pt p-' + e.point + '"></i>' + esc(e.nom) + (e.x.numero_emplacement ? '<span>' + esc(e.x.numero_emplacement) + '</span>' : '') + '</button>'; };
      var lignes = Object.keys(cats).sort(function (x, y) { return cats[y].length - cats[x].length || x.localeCompare(y, 'fr'); }).map(function (cc) {
        var L = cats[cc], double = L.length >= 2 && k !== 'boutique';
        return '<li class="qv-cat' + (double ? ' qv-double' : '') + '"><div class="qv-cat-t"><b>' + esc(cc) + '</b><span class="qv-n">' + L.length + '</span>' + (double ? '<span class="qv-tag">Doublon possible</span>' : '') + '</div><div class="qv-noms">' + L.map(nom).join('') + '</div></li>';
      }).join('');
      return '<section class="qv-esp esp-' + k + '">' +
        '<header class="qv-tete"><img src="https://enjoylife.b-cdn.net/Flore/web/' + ICONES[k] + '-flore-festival.webp" alt="" loading="lazy"><div><h2>' + esc(ESPACES[k]) + '</h2><p>' + esc(RESUME[k]) + '</p></div>' +
          '<div class="qv-chiffres"><div><b>' + prises + (c ? '<small> / ' + c + '</small>' : '') + '</b><span>place' + (prises > 1 ? 's' : '') + ' prise' + (prises > 1 ? 's' : '') + '</span></div><div><b>' + encours + '</b><span>en cours</span></div><div><b>' + prods + '</b><span>produit' + (prods > 1 ? 's' : '') + '</span></div></div></header>' +
        '<div class="qv-jauge" title="' + prises + ' prises, ' + encours + ' en cours' + (c ? ' sur ' + c : '') + '"><i class="qv-j-ok" style="width:' + w(prises).toFixed(1) + '%"></i><i class="qv-j-cours" style="width:' + w(encours).toFixed(1) + '%"></i></div>' +
        (c ? '' : '<p class="qv-cap">Capacité à définir dans Réglages.</p>') +
        (G.length ? (lignes ? '<ul class="qv-cats">' + lignes + '</ul>' : '') : '<p class="qv-vide">Personne pour l\'instant.</p>') +
        (nonClasses.length ? '<div class="qv-alerte qv-a-classer"><b>À classer</b><span>Catégorie à choisir dans la fiche (Suivi interne)</span><div class="qv-noms">' + nonClasses.map(nom).join('') + '</div></div>' : '') +
        (manque.length ? '<div class="qv-alerte qv-manque"><b>Il manque</b><div class="qv-puces">' + manque.map(function (cc) { return '<span>' + esc(cc) + '</span>'; }).join('') + '</div></div>' : '') +
        '</section>';
    }).join('');
    $('#vue').innerHTML = '<div class="titre-vue qv-titre"><h1>Qui vend quoi</h1><p>' + (nTot ? pluriel(nTot, 'exposant') + ' engagé' + (nTot > 1 ? 's' : '') + ', dont ' + nPris + ' place' + (nPris > 1 ? 's' : '') + ' prise' + (nPris > 1 ? 's' : '') + '. ' : '') + 'Un nom ouvre la fiche et l\'emplacement.</p></div>' +
      '<div class="qv-legende"><span><i class="qv-l-ok"></i>Place prise</span><span><i class="qv-l-cours"></i>En cours</span><span><i class="qv-l-double"></i>Doublon possible</span></div>' +
      (A.length ? '<div class="qv-grille">' + cartes + '</div>' : '<div class="vide">Aucun exposant engagé pour le moment. La catégorie d\'offre se règle dans la fiche (Suivi interne).</div>');
  }

  // ================================================================== Paiements (emplacement, options) : facture Pennylane déposée, lien, « Payé »
  // Les factures sont créées dans Pennylane ; ici : autoriser, déposer la facture et le lien, pointer le paiement.
  // « Payé » confirme la place toute seule (la base reporte l'état sur la fiche).
  var PAIE_ETAT = { autorise: 'Facture à créer', a_regler: 'À régler', paye: 'Payé', rembourse: 'Remboursé' };
  function paiementsDe(id) { return (D.paiements || []).filter(function (p) { return p.exposant_id === id && p.statut !== 'annule'; }); }
  function paiementObjet(id, objet) { return paiementsDe(id).filter(function (p) { return p.objet === objet; })[0] || null; }
  function lignesEmplacement(e) {
    var pu = Number(D.p.prix_ticket_ht) || 99;
    return [{ libelle: 'Emplacement exposant 3 × 2 m' + (e.x.numero_emplacement ? ', n° ' + e.x.numero_emplacement : '') + ', FLORE Festival, samedi 17 avril 2027, Ainterexpo (Bourg-en-Bresse). Comprend la communication de l\'exposant : fiche sur le site, publication collaborative, QR code.', quantite: 1, prix_ht: pu }];
  }
  function lignesOptions(e) {
    return e.opts.filter(function (o) { return o.quantite > 0; }).map(function (o) {
      var c = D.catalogue.find(function (z) { return z.code === o.option_code; }) || {};
      return { libelle: (c.libelle || o.option_code) + (e.x.numero_emplacement ? ', stand ' + e.x.numero_emplacement : ''), quantite: o.quantite, prix_ht: prixOption(o) };
    });
  }
  var totalHT = function (L) { return Math.round(L.reduce(function (t, l) { return t + (Number(l.prix_ht) || 0) * (Number(l.quantite) || 1); }, 0) * 100) / 100; };
  function paiementOuvrable(e, objet) {
    var test = e.x.slug === 'test-expo';
    if (objet === 'emplacement') return test || auj() >= DEBUT_FACTURES ? '' : 'À partir du 1er janvier, avec le n° de TVA actif et les CGV activées' + (test ? '' : '');
    if (!lignesOptions(e).length) return 'Aucune option dans le panier';
    return test || auj() > (D.p.date_options_figees || '2027-03-15') ? '' : 'Après le ' + esc(dateC(D.p.date_options_figees || '2027-03-15')) + ', quand le panier est figé';
  }
  function carteCopie(lab, v) { return v ? '<button type="button" class="cbtn" data-copier="' + esc(v) + '" title="Copier"><small>' + esc(lab) + '</small>' + esc(v) + '</button>' : '<span class="cbtn manque"><small>' + esc(lab) + '</small>à récupérer</span>'; }
  function blocPaiementObjet(e, objet, lecture) {
    var x = e.x, p = paiementObjet(e.id, objet), emp = objet === 'emplacement';
    if (emp && gratuit(x)) return '<div class="paie-qg"><div class="paie-qg-tete"><b>1 · Place au Cocon</b><span class="tag' + (placeOk(x) ? ' ok">Confirmée' : '">À confirmer') + '</span></div><p class="doux">Gratuite : pas de facture. En échange, le prestataire propose ses services librement aux festivaliers. Se confirme dans le suivi, après relecture du dossier.</p></div>';
    var titre = emp ? '1 · Emplacement' : '2 · Options';
    var tete = '<div class="paie-qg-tete"><b>' + titre + '</b>' + (p ? '<span class="tag' + (p.statut === 'paye' ? ' ok' : p.statut === 'a_regler' ? ' manque' : '') + '">' + esc(PAIE_ETAT[p.statut] || p.statut) + '</span>' : '<span class="doux">Pas encore autorisé</span>') + '</div>';
    if (!p) {
      var bloque = paiementOuvrable(e, objet);
      var L = emp ? lignesEmplacement(e) : lignesOptions(e);
      return '<div class="paie-qg">' + tete + '<p class="doux">' + esc(emp ? 'Après le tri (SIRET actif, activité à sa place à FLORE) : la facture apparaît dans « Factures à créer ».' : (L.length ? 'Une facture pour tout le panier figé : ' + pluriel(L.length, 'option', 'options') + ', ' + eur(totalHT(L)) + ' HT.' : 'Aucune option dans le panier pour l\'instant.')) + '</p>' +
        (lecture || (!emp && !L.length) ? '' : '<div class="actions"><button type="button" class="btn' + (emp ? '' : ' sec') + ' petit" data-paie-autoriser="' + objet + '"' + (bloque ? ' disabled' : '') + '>' + (emp ? 'Autoriser le paiement' : 'Préparer la facture d\'options') + '</button>' + (bloque ? '<span class="doux">' + esc(bloque) + '</span>' : '') + '</div>') + '</div>';
    }
    var lignes = '<ul class="paie-qg-lignes">' + (p.lignes || []).map(function (l) {
      return '<li><span>' + esc((l.quantite > 1 ? l.quantite + ' × ' : '') + l.libelle) + '</span><b>' + esc(eur((Number(l.prix_ht) || 0) * (Number(l.quantite) || 1))) + ' HT</b> <button type="button" class="lien" data-copier="' + esc(l.libelle) + '" data-msg="Libellé copié">copier</button></li>';
    }).join('') + '</ul><p class="doux">Total ' + esc(eur(p.montant_ht)) + ' HT · TVA ' + esc(Math.round(Number(p.tva) * 100)) + ' %</p>';
    var corps = '';
    if (p.statut === 'autorise') {
      corps = '<div class="paie-qg-etape"><b>Dans Pennylane</b> : Ventes, Factures clients, nouvelle facture pour ce client, avec ces lignes ; cochez « Associer le lien à une facture », validité la plus longue.</div>' +
        '<div class="actions">' + carteCopie('Client', x.raison_sociale || x.nom_affiche) + carteCopie('SIRET', x.siret) + carteCopie('TVA', x.tva_intra) + carteCopie('Adresse', [x.adresse_facturation, x.ville].filter(Boolean).join(', ')) + carteCopie('E-mail', x.email || (x.emails_acces || [])[0]) + '</div>' + lignes +
        (lecture ? '' : '<div class="form paie-qg-depot">' +
          '<div class="champ"><label for="pq-num-' + objet + '">N° de facture</label><input id="pq-num-' + objet + '" maxlength="60" placeholder="F-2027-001"></div>' +
          '<div class="champ"><label for="pq-pdf-' + objet + '">Facture PDF</label><input id="pq-pdf-' + objet + '" type="file" accept="application/pdf"></div>' +
          '<div class="champ large"><label for="pq-lien-' + objet + '">Lien de paiement Pennylane</label><input id="pq-lien-' + objet + '" type="url" maxlength="500" placeholder="https://…"></div>' +
          '<div class="champ"><label for="pq-exp-' + objet + '">Lien valable jusqu\'au</label><input id="pq-exp-' + objet + '" type="date"></div>' +
          '</div><div class="actions"><button type="button" class="btn petit" data-paie-deposer="' + p.id + '" data-objet="' + objet + '">Déposer : l\'exposant voit sa facture et peut payer</button>' +
          '<button type="button" class="btn sec petit" data-paie-statut="annule" data-id="' + p.id + '">Annuler</button></div>');
    } else if (p.statut === 'a_regler') {
      corps = lignes + '<p class="doux">Facture ' + esc(p.facture_numero || 'sans numéro') + ' déposée le ' + esc(dateC(p.envoye_le)) + (p.lien_paiement ? ' · <a href="' + esc(p.lien_paiement) + '" target="_blank" rel="noopener">lien de paiement</a>' + (p.lien_expire_le ? ' (valable jusqu\'au ' + esc(dateC(p.lien_expire_le)) + ')' : '') : ' · sans lien (virement)') + '</p>' +
        (lecture ? '' : '<div class="actions"><span class="doux">Payée dans Pennylane ?</span><button type="button" class="btn petit" data-paie-statut="paye" data-moyen="carte" data-id="' + p.id + '">Payé par carte</button><button type="button" class="btn sec petit" data-paie-statut="paye" data-moyen="virement" data-id="' + p.id + '">Payé par virement</button>' +
          '<button type="button" class="btn sec petit" data-paie-lien="' + p.id + '">Nouveau lien</button><button type="button" class="lien" data-paie-statut="annule" data-id="' + p.id + '">Annuler</button></div>');
    } else if (p.statut === 'paye') {
      corps = lignes + '<p class="doux">Payé le ' + esc(dateC(p.paye_le)) + (p.moyen ? ' par ' + esc(p.moyen) : '') + (p.paye_par ? ', pointé par ' + esc(quiRepond(p.paye_par)) : '') + (emp ? ' · place confirmée' : ' · options commandées') + '</p>' +
        (lecture ? '' : '<div class="actions"><button type="button" class="lien" data-paie-statut="rembourse" data-id="' + p.id + '" data-confirmer="Marquer comme remboursé ? À faire après le remboursement dans Pennylane (même moyen de paiement).' + (emp ? ' La place ne sera plus confirmée.' : '') + '">Remboursé…</button></div>');
    } else if (p.statut === 'rembourse') {
      corps = lignes + '<p class="doux">Remboursé le ' + esc(dateC(p.rembourse_le)) + '.</p>';
    }
    return '<div class="paie-qg paie-qg-' + p.statut + '">' + tete + corps + (p.facture_chemin ? '<div class="actions"><button type="button" class="lien" data-voir="' + esc(p.facture_chemin) + '">Voir la facture PDF</button></div>' : '') + '</div>';
  }
  function blocPaiements(e, lecture) {
    if (!CAP.paiements || !e.exposant) return '';
    return '<section class="bloc" id="bloc-paiements"><h3>Paiements <small>la facture se crée dans Pennylane</small></h3>' +
      blocPaiementObjet(e, 'emplacement', lecture) + blocPaiementObjet(e, 'options', lecture) + '</section>';
  }
  // Vue Argent : ce qui attend un geste de FLORE
  function listePaiementsAFaire() {
    if (!CAP.paiements) return '';
    var aCreer = (D.paiements || []).filter(function (p) { return p.statut === 'autorise'; });
    var aRegler = (D.paiements || []).filter(function (p) { return p.statut === 'a_regler'; });
    var ligne = function (p) { var e = PAR_ID[p.exposant_id]; if (!e) return ''; return '<li><button type="button" data-fiche="' + e.id + '" data-vers="bloc-paiements"><b>' + esc(e.nom) + '</b><span>' + esc(p.objet === 'emplacement' ? 'Emplacement' : 'Options') + ' · ' + esc(eur(p.montant_ht)) + ' HT</span><span class="doux">' + esc(p.statut === 'autorise' ? 'autorisé le ' + dateC(p.autorise_le) : 'déposée le ' + dateC(p.envoye_le)) + '</span></button></li>'; };
    var bloc = function (titre, L, vide) { return '<div class="paie-af"><h3>' + esc(titre) + ' <small>' + L.length + '</small></h3>' + (L.length ? '<ul>' + L.map(ligne).join('') + '</ul>' : '<p class="doux">' + esc(vide) + '</p>') + '</div>'; };
    if (!aCreer.length && !aRegler.length) return '';
    return '<div class="paie-a-faire">' + bloc('Factures à créer dans Pennylane', aCreer, 'Rien à créer.') + bloc('En attente de paiement', aRegler, 'Aucune facture en attente.') + '</div>';
  }

  // ================================================================== Argent : seulement l'argent encaissé
  function vueArgent() {
    var prix = Number(D.p.prix_ticket_ht) || 0;
    var T = E.filter(function (e) { return e.engage; });
    var payes = T.filter(function (e) { return e.x.facture_ticket === 'payee'; }), devis = T.filter(function (e) { return e.x.facture_ticket === 'envoyee'; });
    var aFacturer = T.length - payes.length - devis.length;
    var optPayees = function (e) { return e.x.facture_options === 'payee' ? e.opts.reduce(function (t, o) { return t + o.quantite * prixOption(o); }, 0) : 0; };
    var places = payes.length * prix, opts = T.reduce(function (t, e) { return t + optPayees(e); }, 0), total = places + opts;
    var lignes = T.filter(function (e) { return e.x.facture_ticket === 'payee' || optPayees(e) > 0; }).sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); });
    $('#vue').innerHTML = '<div class="titre-vue expo-tete"><h1>Argent</h1><p>Seulement l\'argent encaissé, en HT.</p>' +
        (droitCompta() ? '<div class="expo-tete-actions"><a class="btn sec" href="#/compta/budget">Ouvrir dans le BP</a></div>' : '') + '</div>' +
      '<div class="kpis">' +
        '<div class="kpi"><b>' + esc(eur(places)) + '</b><span>' + esc(pluriel(payes.length, 'emplacement payé', 'emplacements payés') + ' × ' + eur(prix) + ' HT') + '</span></div>' +
        '<div class="kpi"><b>' + esc(eur(opts)) + '</b><span>Options payées HT</span></div>' +
        '<div class="kpi fort"><b>' + esc(eur(total)) + '</b><span>Encaissé HT</span></div>' +
      '</div>' +
      listePaiementsAFaire() +
      '<p class="expo-stats">' + esc(payes.length + ' payé' + (payes.length > 1 ? 's' : '') + ' · ' + devis.length + ' facture' + (devis.length > 1 ? 's' : '') + ' à régler · ' + aFacturer + ' à facturer') +
        (CAP.echanges ? ' · la ligne « emplacements » du BP reprend ce montant toute seule' : '') + '</p>' +
      (lignes.length ? '<div class="tb"><table class="qg-liste"><thead><tr><th></th><th>Exposant</th><th class="num">Emplacement HT</th><th class="num">Options HT</th><th class="num">Total HT</th></tr></thead><tbody>' +
        lignes.map(function (e) {
          var pl = e.x.facture_ticket === 'payee' ? prix : 0, o = optPayees(e);
          return '<tr class="cl" data-fiche="' + e.id + '" tabindex="0"><td class="qg-pt"><i class="pt p-' + e.point + '"></i></td><td class="qg-nom"><b>' + esc(e.nom) + '</b></td><td class="num qg-x">' + esc(eur(pl)) + '</td><td class="num qg-x">' + esc(eur(o)) + '</td><td class="num qg-m">' + esc(eur(pl + o)) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<div class="vide">Aucun encaissement pour le moment. Un emplacement compte ici quand son paiement est « Payé » dans la fiche (bloc Paiements).</div>');
  }

  // ================================================================== Cartes de stand (assets/cartes-stand.js)
  function vueCartes() {
    if (!window.FLORE_CARTES) { $('#vue').innerHTML = '<div class="vide">Le module des cartes de stand ne s\'est pas chargé. Rechargez la page.</div>'; return; }
    return window.FLORE_CARTES.rendre($('#vue'), E);
  }

  // ================================================================== Exports
  function vueExports() {
    var bloc = function (k, titre, aide) { return '<div class="bloc"><h3>' + esc(titre) + '</h3><p class="histo" style="margin:0 0 10px">' + esc(aide) + '</p><button type="button" class="btn sec" data-export="' + k + '">Télécharger le CSV</button></div>'; };
    $('#vue').innerHTML = '<div class="titre-vue"><h1>Exports</h1><p>Fichiers CSV pour Excel, Numbers ou Pennylane.</p></div><div class="cats">' +
      bloc('options-ainterexpo', 'Options pour Ainterexpo', 'Commande groupée : total par option, puis le détail par exposant.') +
      bloc('pennylane-tickets', 'Pennylane : emplacements', 'Une ligne par exposant engagé, avec l\'état du paiement.') +
      bloc('pennylane-options', 'Pennylane : options', 'Après les options figées : une ligne par option commandée.') +
      bloc('badges', 'Badges', 'Une ligne par personne de l\'équipe de chaque exposant.') +
      bloc('parking', 'Parking', 'Véhicules, plaques et créneaux de montage.') +
      bloc('codes-promo', 'Codes promo Weezevent', 'Nom de l\'exposant et son code, pour vérifier dans Weezevent.') +
      bloc('complet', 'Liste complète', 'Toutes les structures et toutes leurs informations.') + '</div>';
  }
  function exporter(k) {
    var engages = E.filter(function (e) { return e.engage; });
    var client = function (x) { return { client: x.raison_sociale || x.nom_affiche, siret: x.siret || '', tva_intracommunautaire: x.tva_intra || '', adresse: x.adresse_facturation || '', ville: x.ville || '', email: x.email || (x.emails_acces || [])[0] || '' }; };
    var tva = Number(D.p.tva) * 100;
    if (k === 'pennylane-tickets') return csv('flore-pennylane-emplacements', engages.filter(function (e) { return !gratuit(e.x); }).map(function (e) { return Object.assign(client(e.x), { libelle: 'FLORE 2027 · Emplacement exposant ' + ESPACES[e.esp], quantite: 1, prix_unitaire_ht: D.p.prix_ticket_ht, taux_tva: tva, total_ht: D.p.prix_ticket_ht, paiement: EMPLACEMENT[e.x.facture_ticket] }); }));
    if (k === 'pennylane-options') { var l = []; engages.forEach(function (e) { e.opts.forEach(function (o) { var c = D.catalogue.find(function (z) { return z.code === o.option_code; }) || {}; l.push(Object.assign(client(e.x), { libelle: 'FLORE 2027 · ' + (c.libelle || o.option_code), quantite: o.quantite, prix_unitaire_ht: prixOption(o), taux_tva: tva, total_ht: o.quantite * prixOption(o), prix_fige: o.prix_ht_fige !== null ? 'oui' : 'non', facture: FACT_OPTIONS[e.x.facture_options] })); }); }); return csv('flore-pennylane-options', l); }
    if (k === 'options-ainterexpo') {
      var tot = {}, det = [];
      D.options.forEach(function (o) { var e = PAR_ID[o.exposant_id]; if (!e || e.inactif) return; var c = D.catalogue.find(function (z) { return z.code === o.option_code; }) || {};
        tot[o.option_code] = tot[o.option_code] || { exposant: 'TOTAL', emplacement: '', option: c.libelle || o.option_code, quantite: 0 }; tot[o.option_code].quantite += o.quantite;
        det.push({ exposant: e.nom, emplacement: e.x.numero_emplacement || '', option: c.libelle || o.option_code, quantite: o.quantite }); });
      return csv('flore-options-ainterexpo', Object.keys(tot).map(function (c) { return tot[c]; }).concat(det.sort(function (a, b) { return a.exposant.localeCompare(b.exposant, 'fr'); })));
    }
    if (k === 'badges') { var b = []; engages.forEach(function (e) { (e.x.equipe || []).forEach(function (p) { b.push({ exposant: e.nom, prenom: p.prenom || '', nom: p.nom || '' }); }); }); return csv('flore-badges', b); }
    if (k === 'parking') { var pk = []; engages.forEach(function (e) { (e.x.vehicules || []).forEach(function (v) { pk.push({ exposant: e.nom, vehicule: v.type, plaque: v.plaque, creneau: ARRIVEES[e.x.arrivee] || '', heure_prevue: e.x.heure_arrivee_precise || '', tel_jour_j: e.x.tel_jour_j || '' }); }); }); return csv('flore-parking', pk); }
    if (k === 'codes-promo') return csv('flore-codes-promo', E.filter(function (e) { return e.x.code_promo; }).sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); }).map(function (e) { return { exposant: e.nom, code: e.x.code_promo }; }));
    if (k === 'complet') return csv('flore-structures', E.map(function (e) { var x = Object.assign({}, e.x); x.emails_acces = (x.emails_acces || []).join(', '); x.etat = e.raison; x.temps = e.temps ? libTemps(e) : ''; x.prochaine_action = e.prochaine ? e.prochaine.t : ''; x.derniere_relance = e.derniereRelance || ''; return x; }));
  }

  // ================================================================== Réglages (dont les textes et les documents à signer)
  function vueReglages() {
    var p = D.p, admin = estAdmin(), ro = admin ? '' : ' disabled';
    var num = function (col, lab, v, aide, extra) { return '<div class="champ"><label for="r-' + col + '">' + esc(lab) + '</label><input id="r-' + col + '" data-r="' + col + '" type="number" min="0" step="any" value="' + esc(v === null || v === undefined ? '' : v) + '"' + ro + (aide ? ' placeholder="' + esc(aide) + '"' : '') + (extra || '') + '></div>'; };
    var tvaPct = p.tva === null || p.tva === undefined ? '' : Math.round(Number(p.tva) * 10000) / 100;
    var notif = !CAP.notifications ? '' : '<section class="bloc reg-bloc" id="reg-avis"><h3>Avis par e-mail <small>' + (p.notifications_actives ? 'activés' : 'désactivés') + '</small></h3>' +
      '<p class="histo" style="margin:0 0 10px">Quand FLORE répond, pose une question ou affiche un message, l\'exposant reçoit un e-mail de contact@flore-festival.fr : « Vous avez un nouveau message dans votre espace exposant », avec un bouton vers son espace. Jamais le contenu du message. Au plus un e-mail toutes les 30 minutes par exposant.</p>' +
      '<div class="interrupteur ' + (p.notifications_actives ? 'ouvert' : 'ferme') + '"><b>' + (p.notifications_actives ? 'Avis activés' : 'Avis désactivés') + '</b>' +
        (admin ? '<span id="zone-avis"><button type="button" class="btn sec petit" data-action="avis-' + (p.notifications_actives ? 'couper' : 'activer') + '">' + (p.notifications_actives ? 'Désactiver' : 'Activer les avis') + '</button></span>' : '') + '</div></section>';
    $('#vue').innerHTML = '<div class="titre-vue"><h1>Réglages</h1>' + (admin ? '' : '<p>Les réglages du festival sont modifiables par un admin. Vous gérez les textes et les documents à signer.</p>') + '</div>' +
      '<div class="reglages">' +
      '<section class="bloc reg-bloc"><h3>Annonce pour tous les exposants <small>' + (p.annonce ? 'en ligne depuis le ' + esc(dateH(p.annonce_le)) : 'aucune annonce') + '</small></h3>' +
        '<textarea class="edit" id="r-annonce" maxlength="500"' + ro + ' placeholder="Affichée en haut de l\'espace de tous les exposants">' + esc(p.annonce || '') + '</textarea>' +
        (admin ? '<div class="actions" style="margin-top:8px"><button type="button" class="btn" data-action="annonce">' + (p.annonce ? 'Remplacer l\'annonce' : 'Publier l\'annonce') + '</button>' + (p.annonce ? '<button type="button" class="lien" data-action="annonce-effacer">Effacer l\'annonce</button>' : '') + '</div>' : '') + '</section>' +
      '<section class="bloc reg-bloc"><h3>Les trois dates <small>heure de Paris, dans l\'ordre</small></h3>' +
        '<p class="histo" style="margin:0 0 10px">La place est confirmée par le paiement de l\'emplacement. L\'équipe modifie toujours, à toute date ; Mes messages reste ouvert.</p><div class="form">' +
        '<div class="champ"><label for="r-d1">1. Paiement de l\'emplacement, à partir du</label><input id="r-d1" data-r="date_paiement_emplacement" type="date" value="' + esc(p.date_paiement_emplacement || '2027-01-01') + '"' + ro + '></div>' +
        '<div class="champ"><label for="r-d2">2. Options et stand définitif figés le</label><input id="r-d2" data-r="date_options_figees" type="date" value="' + esc(p.date_options_figees || '2027-03-15') + '"' + ro + '></div>' +
        '<div class="champ"><label for="r-d3">3. Fiche modifiable par l\'exposant jusqu\'au (inclus)</label><input id="r-d3" data-r="date_fiche_figee" type="date" value="' + esc(p.date_fiche_figee || '2027-03-31') + '"' + ro + '></div>' +
      '</div></section>' +
      '<section class="bloc reg-bloc"><h3>Festival</h3><div class="form">' +
        num('prix_ticket_ht', 'Prix de l\'emplacement HT (€)', p.prix_ticket_ht) + num('tva', 'TVA (%)', tvaPct, '20', ' max="100"') +
        '<div class="champ"><label for="r-cgv_url">Lien des CGV exposant</label><input id="r-cgv_url" data-r="cgv_url" type="url" value="' + esc(p.cgv_url || '') + '"' + ro + '></div>' +
        num('capacite_jardin', 'Places Jardin des Saveurs', p.capacite_jardin, 'à définir') + num('capacite_boutique', 'Places Boutique Flore', p.capacite_boutique, 'à définir') +
        num('capacite_foodtruck', 'Places food trucks', p.capacite_foodtruck, 'à définir') + num('capacite_cocon', 'Places Cocon Flore', p.capacite_cocon, 'à définir') +
        '<div class="champ large"><label for="r-texte_infos_pratiques">Infos pratiques (horaires, installation)</label><textarea id="r-texte_infos_pratiques" data-r="texte_infos_pratiques"' + ro + '>' + esc(p.texte_infos_pratiques || '') + '</textarea></div>' +
      '</div><label class="case-cocher" style="margin-top:10px"><input type="checkbox" id="r-panneau_inclus" data-r="panneau_inclus"' + (p.panneau_inclus ? ' checked' : '') + ro + '> Panneau au nom de l\'exposant fourni par FLORE</label></section>' +
      notif +
      (SIG ? SIG.blocReglages() : '') +
      '<section class="bloc reg-bloc" id="reglages-textes"><h3>Textes <small>publiés et visibles : affichés dans les Infos pratiques des exposants</small></h3><div id="textes-zone"><p class="histo">Chargement des textes…</p></div></section>' +
      '<section class="bloc reg-bloc"><h3>Options exposant <small>une option sans prix reste invisible pour les exposants</small></h3><div class="tb"><table class="reg-options"><thead><tr><th>Option</th><th class="num">Prix HT</th><th class="num">Coût HT</th><th>Unité</th><th class="num">Max</th><th>Active</th></tr></thead><tbody>' +
        D.catalogue.map(function (c) {
          return '<tr><td><input aria-label="Libellé" data-o="' + esc(c.code) + ':libelle" value="' + esc(c.libelle) + '"' + ro + ' class="reg-in large"></td>' +
            '<td class="num"><input aria-label="Prix HT" data-o="' + esc(c.code) + ':prix_ht" type="number" step="0.01" min="0" value="' + (c.prix_ht === null ? '' : c.prix_ht) + '" placeholder="à fixer"' + ro + ' class="reg-in"></td>' +
            '<td class="num">' + (c.cout_ht === null ? '·' : esc(eur(c.cout_ht))) + '</td><td>' + esc(c.unite) + '</td>' +
            '<td class="num"><input aria-label="Quantité maximale" data-o="' + esc(c.code) + ':quantite_max" type="number" min="1" max="50" value="' + c.quantite_max + '"' + ro + ' class="reg-in court"></td>' +
            '<td><input aria-label="Active" data-o="' + esc(c.code) + ':actif" type="checkbox"' + (c.actif ? ' checked' : '') + ro + '></td></tr>';
        }).join('') + '</tbody></table></div></section>' +
      '<section class="bloc reg-bloc"><h3>Équipe</h3><p class="histo" style="margin:0">Qui voit quoi se règle dans l\'onglet ' + (admin ? '<a href="#/acces">Accès</a>' : 'Accès (admin)') + ', rubrique par rubrique.</p></section>' +
      (admin ? '<section class="bloc reg-bloc"><h3>Après les options figées</h3><p class="histo" style="margin:0 0 10px">Fige le prix de chaque option commandée, pour la facture des options. À faire une fois, après le ' + esc(jourL(p.date_options_figees || '2027-03-15')) + '.</p><div id="zone-figer"><button type="button" class="btn sec" data-action="figer-demande">Figer les prix des options</button></div></section>' : '') +
      '</div>' + barreEnregistrer();
    memoriserChamps();
    majTextes();
    if (/sig-reglages/.test(FLORE_ROUTE.hash())) { var s = document.getElementById('sig-reglages'); if (s) s.scrollIntoView({ block: 'start' }); }
  }
  async function enregistrerReglages() {
    var mod = champsModifies(); if (!mod.length) return;
    var patch = {}, opts = {};
    mod.forEach(function (el) {
      if (el.dataset.r) {
        var c = el.dataset.r, v = el.type === 'checkbox' ? el.checked : el.value.trim();
        if (c === 'tva') v = v === '' ? null : Number(String(v).replace(',', '.')) / 100;
        else if (el.type === 'number') v = v === '' ? null : Number(v);
        else if (el.type !== 'checkbox') v = v || null;
        patch[c] = v;
      } else if (el.dataset.o) {
        var p2 = el.dataset.o.split(':'), code = p2[0], col = p2[1];
        var w = el.type === 'checkbox' ? el.checked : el.value.trim();
        if (col === 'prix_ht') w = w === '' ? null : Number(w);
        if (col === 'quantite_max') w = Number(w) || 1;
        (opts[code] = opts[code] || {})[col] = w;
      }
    });
    var d1 = val('r-d1'), d2 = val('r-d2'), d3 = val('r-d3');
    if (('date_paiement_emplacement' in patch || 'date_options_figees' in patch || 'date_fiche_figee' in patch) && !(d1 && d2 && d3 && d1 <= d2 && d2 <= d3)) { toast('Les trois dates doivent se suivre : paiement, puis options figées, puis fiche figée.'); return; }
    if ('prix_ticket_ht' in patch && !(patch.prix_ticket_ht >= 0)) { toast('Indiquez le prix de l\'emplacement.'); return; }
    if ('tva' in patch && !(patch.tva >= 0 && patch.tva <= 1)) { toast('TVA : un pourcentage entre 0 et 100.'); return; }
    await ecrire(async function () {
      if (Object.keys(patch).length) await q(db.from('parametres').update(patch).eq('id', true).select('id'));
      for (var code in opts) await q(db.from('options_catalogue').update(opts[code]).eq('code', code).select('code'));
    }, 'Réglages enregistrés');
  }

  // Textes (contenus) dans Réglages
  async function majTextes() {
    var z = document.getElementById('textes-zone'); if (!z) return;
    if (!contenus) { try { contenus = await q(db.from('contenus').select('*').order('titre')); } catch (e) { z.innerHTML = '<p class="histo">' + esc(erreurTexte(e)) + '</p>'; return; } }
    z = document.getElementById('textes-zone'); if (!z) return;
    var refs = contenus.filter(function (t) { return t.statut === 'reference'; }), nos = contenus.filter(function (t) { return t.statut !== 'reference'; });
    if (!peutEcrire()) etat.texte = null;
    var edite = etat.texte === 'nouveau' ? { id: 'nouveau', cle: '', titre: '', texte: '', statut: 'brouillon', visible_exposant: false, version: 0 } : contenus.find(function (t) { return t.id === etat.texte; });
    var ligne = function (t) {
      return '<tr><td><b>' + esc(t.titre) + '</b><div class="histo">' + esc(t.cle) + ' · version ' + t.version + ' · ' + esc(dateH(t.maj_le)) + '</div></td>' +
        '<td><span class="statut ' + t.statut + '">' + esc(STATUTS_TEXTE[t.statut]) + '</span>' + (t.statut === 'publie' ? (t.visible_exposant ? ' <span class="tag vert">Visible exposants</span>' : ' <span class="tag">Masqué</span>') : '') + '</td>' +
        '<td class="actions">' + (!peutEcrire() || t.statut === 'reference'
          ? '<button type="button" class="btn petit sec" data-texte-voir="' + t.id + '">Lire</button>' + (peutEcrire() ? '<button type="button" class="btn petit sec" data-texte-copie="' + t.id + '">Partir de ce texte</button>' : '')
          : '<button type="button" class="btn petit sec" data-texte-editer="' + t.id + '">Modifier</button>') + '</td></tr>';
    };
    z.innerHTML = (edite ? editeurTexte(edite) : '') +
      '<div class="section" style="margin-top:0"><h2>Nos textes</h2><span class="n">' + nos.length + '</span>' + (peutEcrire() && !edite ? '<button type="button" class="btn sec petit" data-texte-editer="nouveau">Nouveau texte</button>' : '') + '</div>' +
      (nos.length ? '<div class="tb"><table class="reg-textes"><tbody>' + nos.map(ligne).join('') + '</tbody></table></div>' : '<div class="vide">Aucun texte pour le moment.</div>') +
      (refs.length ? '<details style="margin-top:10px"><summary class="lien">Références v1 (' + refs.length + ', jamais montrées aux exposants)</summary><div class="tb" style="margin-top:8px"><table class="reg-textes"><tbody>' + refs.map(ligne).join('') + '</tbody></table></div></details>' : '') +
      '<div id="lecture-ref"></div>';
    var zone = document.getElementById('t-texte');
    if (zone) zone.addEventListener('input', function () { document.getElementById('t-apercu').innerHTML = MD.rendre(zone.value); });
  }
  function editeurTexte(t) {
    var nouveau = t.id === 'nouveau', lecture = !peutEcrire();
    return '<div class="texte-edit"><h4 class="sous-titre">' + (nouveau ? 'Nouveau texte' : 'Modifier « ' + esc(t.titre) + ' »') + ' <small class="doux">' + (nouveau ? '' : esc(STATUTS_TEXTE[t.statut]) + ' · version ' + t.version) + '</small></h4>' +
      '<div class="form"><div class="champ"><label for="t-titre">Titre</label><input id="t-titre" value="' + esc(t.titre) + '"></div>' +
      '<div class="champ"><label for="t-cle">Clé (minuscules, chiffres et _)</label><input id="t-cle" value="' + esc(t.cle) + '"' + (nouveau ? '' : ' disabled') + ' placeholder="regles_vente"></div></div>' +
      '<div class="editeur" style="margin-top:10px"><div class="champ"><label for="t-texte">Texte (# titre, **gras**, - liste, [lien](https://…))</label><textarea id="t-texte" class="edit code">' + esc(t.texte) + '</textarea></div>' +
      '<div class="champ"><label>Aperçu</label><div class="apercu-md md" id="t-apercu">' + MD.rendre(t.texte) + '</div></div></div>' +
      '<label class="case-cocher" style="margin-top:10px"><input type="checkbox" id="t-visible"' + (t.visible_exposant ? ' checked' : '') + '> Visible par les exposants (une fois publié)</label>' +
      (lecture ? '' : '<div class="actions" style="margin-top:12px"><button type="button" class="btn sec" data-texte-sauver="brouillon">Enregistrer en brouillon</button><button type="button" class="btn" data-texte-sauver="publie">Publier</button>' +
        '<button type="button" class="lien" data-texte-fermer>Fermer</button>' + (nouveau || !estAdmin() ? '' : '<span id="zone-suppr-texte"><button type="button" class="btn rouge petit" data-texte-suppr="' + t.id + '">' + CORBEILLE + ' Supprimer</button></span>') + '</div>') +
      '</div>';
  }
  async function sauverTexte(statut) {
    var titre = val('t-titre'), cle = val('t-cle'), texte = document.getElementById('t-texte').value, visible = coche('t-visible');
    if (!titre) { toast('Donnez un titre au texte.'); return; }
    try {
      if (etat.texte === 'nouveau') {
        if (!/^[a-z0-9]+(_[a-z0-9]+)*$/.test(cle)) { toast('Clé invalide : minuscules, chiffres et _ uniquement.'); return; }
        var r = await q(db.from('contenus').insert({ cle: cle, titre: titre, texte: texte, statut: statut, visible_exposant: visible }).select('id').single());
        etat.texte = r.id;
      } else {
        await q(db.from('contenus').update({ titre: titre, texte: texte, statut: statut, visible_exposant: visible }).eq('id', etat.texte).select('id'));
      }
      toast(statut === 'publie' ? 'Texte publié' : 'Brouillon enregistré');
      contenus = null; majTextes();
    } catch (e) { toast(erreurTexte(e)); }
  }

  // ================================================================== Nouvelle structure
  function vueNouvelle() {
    if (!estAdmin()) { $('#vue').innerHTML = '<div class="vide">Seul un admin peut créer une structure.</div>'; return; }
    var champ = function (id, lab, type) { return '<div class="champ"><label for="' + id + '">' + esc(lab) + '</label><input id="' + id + '"' + (type ? ' type="' + type + '"' : '') + (id === 'n-cat' ? ' list="liste-categories-n"' : '') + '></div>'; };
    $('#vue').innerHTML = '<a class="lien st-retour" href="' + lien('suivi') + '">← Exposants</a><div class="titre-vue"><h1>Nouvelle structure</h1><p>L\'accès à l\'espace exposant reste fermé : vous l\'ouvrirez depuis la fiche, au bon moment.</p></div>' +
      '<section class="bloc"><div class="form">' + champ('n-nom', 'Nom (structure ou stand)') +
        '<div class="champ"><label for="n-type">Type</label><select id="n-type">' + options(TYPES, 'exposant') + '</select></div>' +
        '<div class="champ"><label for="n-espace">Espace</label><select id="n-espace">' + options(ESPACES_CHOIX, '', 'Non défini') + '</select></div>' +
        '<div class="champ"><label for="n-etape">Étape</label><select id="n-etape">' + options(ETAPES, 'prospect') + '</select></div>' +
        champ('n-resp', 'Responsable') + champ('n-email', 'E-mail', 'email') + champ('n-tel', 'Téléphone', 'tel') + champ('n-ville', 'Ville') +
        champ('n-cat', 'Catégorie d\'offre') + champ('n-activite', 'Activité (une phrase)') +
        '<div class="champ large"><label for="n-note">Note interne</label><textarea id="n-note"></textarea></div></div>' +
        '<div class="actions" style="margin-top:12px"><button type="button" class="btn lime" data-action="creer">Créer la structure</button><a class="lien" href="' + lien('suivi') + '">Annuler</a></div></section>' +
      '<datalist id="liste-categories-n">' + CATEGORIES.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>';
  }
  function slugDe(nom) {
    var base = String(nom || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24).replace(/-+$/, '');
    return (base || 'structure') + '-' + Math.random().toString(36).slice(2, 7);
  }

  // ================================================================== Enregistrer la fiche (un seul bouton)
  async function enregistrerFiche() {
    var f = PAR_ID[etat.fiche]; if (!f) return;
    var mod = champsModifies(); if (!mod.length) return;
    var patch = {};
    mod.forEach(function (el) {
      var c = el.dataset.f, v = el.value.trim();
      if (c === 'emails_acces') { if (estAdmin()) patch.emails_acces = Array.prototype.slice.call(document.querySelectorAll('[data-f="emails_acces"]')).map(function (z) { return z.value.trim().toLowerCase(); }).filter(Boolean); }
      else if (c === 'couleur') { patch.couleur_forcee = !!v; patch.couleur_conformite = v || null; }
      else if (c === 'code_promo') patch.code_promo = codePromoNorm(v) || null;
      else if (c === 'etape' && v === 'en_cours') patch.etape = ['prospect', 'refuse', 'desiste'].indexOf(f.x.etape) >= 0 ? 'appele' : f.x.etape;
      else if (c === 'etape' || c === 'type_contact' || c === 'facture_ticket' || c === 'facture_options') patch[c] = v;
      else patch[c] = v || null;
    });
    var code = 'code_promo' in patch ? patch.code_promo : f.x.code_promo, note = 'code_promo_note' in patch ? patch.code_promo_note : f.x.code_promo_note;
    if ('code_promo' in patch && code && !(CODE_PROMO.test(code) && code.length >= 3 && code.length <= 30)) { toast('Code promo invalide : lettres sans accent, chiffres et tiret, de 3 à 30 caractères.'); return; }
    if ('code_promo' in patch && code && E.some(function (o) { return o.id !== f.id && o.x.code_promo === code; })) { toast('Ce code promo est déjà attribué à une autre structure.'); return; }
    if (!code && note) { toast('Indiquez le code promo, ou videz aussi sa note.'); return; }
    if (patch.emails_acces && f.x.acces_ouvert && !patch.emails_acces.length) { toast('Gardez au moins une adresse de connexion, ou fermez d\'abord l\'accès.'); return; }
    var b = document.querySelector('[data-action="enr"]'); if (b) b.disabled = true;
    var ok = await majStructure(f.id, patch, 'Fiche enregistrée', f.x.maj_le);
    if (!ok && b) b.disabled = false;
  }

  // ================================================================== Actions
  // Ouvrir ou fermer une partie de la fiche (clic ou Entrée sur sa barre, hors boutons et liens qu'elle contient)
  function clicPli(ev) {
    var h = ev.target.closest && ev.target.closest('section.pli > h3'); if (!h || !actif) return false;
    if (ev.target.closest('button, a, input, select, label') && ev.target.closest('button, a, input, select, label') !== h) return false;
    var sec = h.parentNode; basculerSection(sec, sec.classList.contains('ferme')); return true;
  }
  document.addEventListener('click', function (ev) { clicPli(ev); });
  document.addEventListener('keydown', function (ev) { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('section.pli > h3')) { ev.preventDefault(); clicPli(ev); } });
  document.addEventListener('click', async function (ev) {
    if (!actif) return;
    var t = ev.target.closest('button, a, tr.cl, label');
    if (!t) {
      var z = document.getElementById('expo-resultats'); if (z && !ev.target.closest('.expo-cherche')) z.hidden = true;
      return;
    }
    var ds = t.dataset;

    if (ds.copier !== undefined) { copier(ds.copier, ds.msg); return; }
    if (ds.wz) {
      var fw = PAR_ID[etat.fiche]; if (!fw) return;
      if (ds.wz === 'choisir') {
        var cw = codePromoNorm(val('wz-code'));
        if (!(cw && CODE_PROMO.test(cw) && cw.length >= 3 && cw.length <= 30)) { toast('Code invalide : lettres sans accent, chiffres et tiret, de 3 à 30 caractères.'); return; }
        if (E.some(function (o) { return o.id !== fw.id && o.x.code_promo === cw; })) { toast('Ce code est déjà attribué à une autre structure.'); return; }
        t.disabled = true;
        if (!(await majStructure(fw.id, { code_promo: cw, code_promo_note: fw.x.code_promo_note || WEEZ.note }, 'Code choisi : créez-le dans Weezevent'))) t.disabled = false;
        return;
      }
      if (ds.wz === 'cree') { t.disabled = true; if (!(await majStructure(fw.id, { code_promo_cree_le: new Date().toISOString() }, 'Code actif : l\'exposant le voit dans son espace'))) t.disabled = false; return; }
      if (ds.wz === 'changer') {
        confirmerDansPage(t, 'Changer de code ? L\'ancien reste à désactiver dans Weezevent.', async function () { await majStructure(fw.id, { code_promo: null, code_promo_note: null }, 'Code retiré : choisissez-en un autre'); });
        return;
      }
    }
    if (ds.accesListe) { t.disabled = true; if (!(await majStructure(ds.accesListe, { acces_ouvert: true }, 'Accès ouvert : prévenez l\'exposant'))) t.disabled = false; return; }
    if (ds.temps) { etat.etape = etat.etape === ds.temps ? '' : ds.temps; etat.plusOuvert = false; vueSuivi(); return; }
    if (ds.exOnglet) { etat.onglet = ds.exOnglet; etat.qui = ''; etat.recherche = ''; if (etat.filtre) { etat.filtre = ''; location.hash = lien('suivi'); return; } vueSuivi(); return; }
    if (ds.exQui) { etat.qui = etat.qui === ds.exQui ? '' : ds.exQui; vueSuivi(); return; }
    // Paiements : la base vérifie tout (droits, chemin de la facture, états), l'écran ne fait que proposer
    if (ds.paieAutoriser) {
      var eA = PAR_ID[etat.fiche]; if (!eA) return;
      var LA = ds.paieAutoriser === 'emplacement' ? lignesEmplacement(eA) : lignesOptions(eA);
      t.disabled = true;
      ecrire(async function () { await q(db.from('paiements').insert({ exposant_id: eA.id, objet: ds.paieAutoriser, libelle: ds.paieAutoriser === 'emplacement' ? 'Emplacement exposant FLORE 2027' : 'Options du stand FLORE 2027', montant_ht: totalHT(LA), lignes: LA })); }, 'Paiement autorisé : la facture est à créer dans Pennylane');
      return;
    }
    if (ds.paieDeposer) {
      var ob = ds.objet, num = (val('pq-num-' + ob) || '').trim(), lienP = (val('pq-lien-' + ob) || '').trim(), exp = val('pq-exp-' + ob) || null;
      var fic = (document.getElementById('pq-pdf-' + ob) || {}).files; fic = fic && fic[0];
      if (!num) { toast('Le n° de facture Pennylane, d\'abord'); return; }
      if (!fic && !lienP) { toast('Déposez au moins la facture PDF ou le lien de paiement'); return; }
      if (lienP && !/^https:\/\/\S+$/.test(lienP)) { toast('Le lien doit commencer par https://'); return; }
      if (fic && fic.type !== 'application/pdf') { toast('La facture doit être un PDF'); return; }
      var pD = (D.paiements || []).find(function (z) { return z.id === ds.paieDeposer; }); if (!pD) return;
      t.disabled = true; t.textContent = 'Envoi…';
      var ok = await ecrire(async function () {
        var chemin = null;
        if (fic) { chemin = pD.exposant_id + '/facture/' + num.replace(/[^A-Za-z0-9._-]+/g, '-') + '-' + Date.now().toString(36) + '.pdf'; await api.envoyerFichier(chemin, fic, 'application/pdf'); }
        await q1(db.from('paiements').update({ statut: 'a_regler', facture_numero: num, facture_chemin: chemin, lien_paiement: lienP || null, lien_expire_le: exp }).eq('id', pD.id).select('id'));
      }, 'Déposé : l\'exposant voit sa facture et le bouton Payer');
      if (!ok) { t.disabled = false; t.textContent = 'Réessayer'; }
      return;
    }
    if (ds.paieLien) {
      var pL = (D.paiements || []).find(function (z) { return z.id === ds.paieLien; }); if (!pL) return;
      var zoneL = document.createElement('div'); zoneL.className = 'confirmer';
      zoneL.innerHTML = '<input type="url" maxlength="500" placeholder="Nouveau lien https://…" aria-label="Nouveau lien de paiement"><input type="date" aria-label="Valable jusqu\'au"><button type="button" class="btn petit">Remplacer</button><button type="button" class="lien">Annuler</button>';
      t.replaceWith(zoneL);
      zoneL.querySelector('.btn').addEventListener('click', function (ev) {
        ev.stopPropagation(); var u = zoneL.querySelectorAll('input')[0].value.trim(), d = zoneL.querySelectorAll('input')[1].value || null;
        if (!/^https:\/\/\S+$/.test(u)) { toast('Le lien doit commencer par https://'); return; }
        ecrire(async function () { await q1(db.from('paiements').update({ lien_paiement: u, lien_expire_le: d }).eq('id', pL.id).select('id')); }, 'Lien remplacé');
      });
      zoneL.querySelector('.lien').addEventListener('click', function (ev) { ev.stopPropagation(); zoneL.replaceWith(t); });
      return;
    }
    if (ds.paieStatut) {
      var patchP = { statut: ds.paieStatut }; if (ds.moyen) patchP.moyen = ds.moyen;
      var msgP = { paye: 'Payé : ' + (ds.moyen === 'carte' ? 'place confirmée' : 'place confirmée'), annule: 'Annulé', rembourse: 'Noté remboursé' }[ds.paieStatut];
      var faire = function () { return ecrire(async function () { await q1(db.from('paiements').update(patchP).eq('id', ds.id).select('id')); }, msgP); };
      if (ds.paieStatut === 'annule' || ds.confirmer) { confirmerDansPage(t, ds.confirmer || 'Annuler ce paiement ? La facture Pennylane, elle, reste à annuler par un avoir si elle a été émise.', faire); return; }
      t.disabled = true; faire(); return;
    }
    if (ds.relancer) { var ids = [ds.relancer]; setTimeout(function () { noterRelance(ids, ds.motif || 'autre', ds.objet); }, 50); return; }
    if (ds.relanceMail) {
      var objM = val('ec-objet'), corpsM = (document.getElementById('ec-texte') || {}).value || '', em = PAR_ID[ds.relanceMail];
      t.href = mailto(em ? em.mail : '', objM, corpsM);
      var idsM = [ds.relanceMail], motifM = ds.motif || 'autre';
      setTimeout(function () { noterRelance(idsM, motifM, objM); }, 50); return;
    }
    if (ds.fiche) {
      ev.preventDefault();
      var champR = document.getElementById('expo-cherche'); if (champR && t.closest('.expo-resultats')) { champR.value = ''; majResultats(); }
      if (ds.vers) etat.ancre = ds.vers;
      else if (etat.vue === 'suivi' && etat.filtre === 'sans-promo') etat.ancre = 'bloc-communication';
      else if (etat.vue === 'suivi' && etat.filtre === 'messages') etat.ancre = 'echanges';
      location.hash = lien('structure/' + ds.fiche); return;
    }
    if (ds.chercherTout !== undefined) { var cR = document.getElementById('expo-cherche'); etat.recherche = cR ? cR.value : ''; etat.filtre = ''; if (cR) { cR.value = ''; majResultats(); } if (etat.vue === 'suivi') rendre(); return; }
    if (ds.ancre) { ev.preventDefault(); var cible = document.getElementById(ds.ancre); ouvrirSection(cible); if (cible) cible.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (ds.promoSuivante !== undefined) { etat.ancre = 'bloc-communication'; return; }
    if (ds.export) { exporter(ds.export); return; }
    if (ds.groupe) {
      var G = membresGroupe(ds.groupe); if (!G.length) return;
      noterRelance(G.map(function (e) { return e.id; }), ds.groupe, GROUPES[ds.groupe].objet, true); return;
    }
    if (ds.question !== undefined) { formQuestion(ds.question, ds.groupeEng); return; }
    if (ds.questionAnnuler !== undefined) { var qf = t.closest('.q-form'); if (qf) qf.remove(); return; }
    if (ds.questionEnvoyer !== undefined) {
      var fq = PAR_ID[etat.fiche], mq = fq && fq.manqExp[+ds.questionEnvoyer], tq = val('q-texte');
      if (mq && t.dataset.groupe) mq = { page: 'engagements', champ: null };
      if (!mq) return;
      if (!tq) { toast('Écrivez la question.'); return; }
      var ligneQ = { exposant_id: fq.id, motif: 'autre', section: SECTION_DE_PAGE[mq.page] || 'general', message: tq, objet: tq.slice(0, 300) };
      if (CAP.champ && mq.champ && /^[a-z0-9_:.-]{1,80}$/.test(mq.champ)) ligneQ.champ = mq.champ;
      t.disabled = true;
      if (!(await ecrire(function () { return q(db.from('relances').insert(ligneQ)); }, 'Question envoyée, visible dans son espace'))) t.disabled = false;
      return;
    }
    if (ds.ech) { etat.ech = etat.ech === ds.ech ? null : ds.ech; var zE = document.getElementById('ech-zone'), fE = PAR_ID[etat.fiche]; if (zE && fE) { zE.innerHTML = formEcrire(fE); document.querySelectorAll('[data-ech]').forEach(function (b) { var on = b.dataset.ech === etat.ech; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); var te = document.getElementById('ec-texte'); if (te && etat.ech !== 'relance') te.focus(); } return; }
    if (ds.repondre) {
      var rep = val('rep-' + ds.repondre); if (!rep) { toast('Écrivez une réponse.'); return; }
      majMessage(ds.repondre, { reponse: rep }, 'Réponse envoyée, visible dans son espace'); return;
    }
    if (ds.traite) {
      var dm = D.demandes.find(function (x) { return x.id === ds.traite; });
      if (!dm || !String(dm.reponse || '').trim()) { toast('Écrivez une réponse avant de clore ce message.'); return; }
      majMessage(ds.traite, { statut: 'repondue' }, 'Message clos'); return;
    }
    if (ds.espaceOk) {
      var okE = ds.espaceOk === '1', repE = val('esp-rep') || null, fE2 = PAR_ID[etat.fiche];
      if (!fE2) return;
      t.disabled = true;
      if (!(await ecrire(function () { return api.rpc('espace_demande_traiter', { p_exposant_id: fE2.id, p_accorde: okE, p_reponse: repE }); }, okE ? 'Espace changé, visible dans son espace' : 'Refusé, réponse visible dans son espace'))) t.disabled = false;
      return;
    }
    if (ds.renfort) {
      var okR = ds.renfortOk === '1', repR = val('rf-rep-' + ds.renfort) || null;
      t.disabled = true;
      if (!(await ecrire(function () { return api.rpc('renfort_traiter', { p_id: ds.renfort, p_accorde: okR, p_reponse: repR }); }, okR ? 'Accordé : la place est débloquée dans son espace' : 'Refusé, réponse visible dans son espace'))) t.disabled = false;
      return;
    }
    if (ds.rouvrir) { majMessage(ds.rouvrir, { statut: 'recue' }, 'Message remis à traiter'); return; }
    if (ds.clore) {
      ecrire(async function () { var r = await q(db.from('relances').update({ traitee_le: new Date().toISOString() }).eq('id', ds.clore).select('id')); if (!r.length) throw new Error('Vous ne pouvez pas modifier cet exposant.'); }, 'Demande close'); return;
    }
    if (ds.relanceAnnuler) { ecrire(function () { return q1(db.from('relances').delete().eq('id', ds.relanceAnnuler).select('id')); }, 'Relance retirée'); return; }
    if (ds.echSuppr) {
      var idE = ds.echSuppr;
      confirmerDansPage(t, 'Supprimer cet échange ?', async function () { await q1(db.from('echanges').delete().eq('id', idE).select('id')); toast('Échange supprimé'); await rafraichir(); }); return;
    }
    if (ds.doc) {
      ecrire(async function () { var r = await q(db.from('documents').update({ etat: ds.doc, commentaire_flore: null }).eq('id', ds.id).select('id')); if (!r.length) throw new Error('Vous ne pouvez modifier que les structures qui vous sont attribuées.'); }, 'Document validé'); return;
    }
    if (ds.docRefaire) {
      var zd = document.getElementById((ds.ou === 'v' ? 'vdoc-' : 'doc-') + ds.docRefaire); if (!zd || document.getElementById('rf-' + ds.docRefaire)) return;
      zd.insertAdjacentHTML('beforeend', '<div class="q-form"><label for="rf-' + ds.docRefaire + '">Ce qu\'il doit corriger (visible par l\'exposant)</label><textarea class="edit" id="rf-' + ds.docRefaire + '" rows="2" maxlength="500"></textarea>' +
        '<div class="actions"><button type="button" class="btn petit" data-doc-refaire-ok="' + ds.docRefaire + '">Demander à refaire</button><button type="button" class="lien" data-question-annuler>Annuler</button></div></div>');
      document.getElementById('rf-' + ds.docRefaire).focus(); return;
    }
    if (ds.docRefaireOk) {
      var com = val('rf-' + ds.docRefaireOk); if (!com) { toast('Indiquez ce qu\'il faut refaire.'); return; }
      ecrire(async function () { var r = await q(db.from('documents').update({ etat: 'a_refaire', commentaire_flore: com }).eq('id', ds.docRefaireOk).select('id')); if (!r.length) throw new Error('Vous ne pouvez modifier que les structures qui vous sont attribuées.'); }, 'Document à refaire : l\'exposant le voit dans son espace'); return;
    }
    if (ds.telecharger) { try { await telecharger(ds.telecharger, ds.nom); } catch (er) { toast(erreurTexte(er)); } return; }
    if (ds.telechargerTout) {
      var eT = PAR_ID[ds.telechargerTout]; if (!eT) return;
      var VT = eT.docs.filter(function (d) { return TYPES_VISUELS.indexOf(d.type) >= 0; }), cpt = {};
      t.disabled = true;
      for (var iT = 0; iT < VT.length; iT++) {
        var kT = cpt[VT[iT].type] = (cpt[VT[iT].type] === undefined ? 0 : cpt[VT[iT].type] + 1);
        try { await telecharger(VT[iT].chemin, nomFichier(eT, VT[iT], kT)); } catch (er) { toast(erreurTexte(er)); break; }
        await new Promise(function (ok) { setTimeout(ok, 450); });
      }
      t.disabled = false; toast(pluriel(VT.length, 'visuel téléchargé', 'visuels téléchargés')); return;
    }
    if (ds.decision) {
      var eD = PAR_ID[ds.pour || etat.fiche]; if (!eD) return;
      if (ds.decision === 'accepter') {
        if (!(eD.x.emails_acces || []).length) { toast('Ajoutez d\'abord une adresse de connexion (Mon profil), puis enregistrez.'); return; }
        confirmerDansPage(t, 'Accepter ' + eD.nom + ' ? Son accès s\'ouvre : il pourra se connecter et remplir son dossier.', function () {
          return majStructure(eD.id, { acces_ouvert: true, etape: eD.x.etape === 'prospect' ? 'appele' : eD.x.etape }, 'Accepté : accès ouvert, prévenez l\'exposant');
        }); return;
      }
      if (ds.decision === 'refuser') {
        confirmerDansPage(t, 'Refuser ' + eD.nom + ' ? Il passe en Refusé et son accès est fermé.', function () {
          return majStructure(eD.id, { acces_ouvert: false, etape: 'refuse' }, 'Refusé : accès fermé');
        }); return;
      }
      if (ds.decision === 'revenir') { majStructure(eD.id, { etape: 'prospect' }, 'Remis en candidature'); return; }
    }
    if (ds.voir) { ouvrirPiece(ds.voir, ds.format); return; }
    // Code de connexion envoyé au clic (jamais tout seul) : Supabase l'envoie depuis contact@ (SMTP Infomaniak), une adresse à la fois
    if (ds.codeEnvoyer) {
      var ec = PAR_ID[ds.codeEnvoyer]; if (!ec || !window.FLORE_CODE) return;
      var adr = (ec.x.emails_acces || [])[0]; if (!adr) { toast('Aucune adresse de connexion.'); return; }
      confirmerDansPage(t, 'Envoyer le code de connexion à ' + adr + ' ? L\'e-mail part tout de suite depuis contact@.', async function () {
        try { await window.FLORE_CODE.envoyer(adr); toast('Code envoyé à ' + adr + '.'); }
        catch (er) { toast(er.message || 'Envoi impossible.'); }
      });
      return;
    }
    if (ds.acces) {
      var e = PAR_ID[etat.fiche]; if (!e) return;
      if (!estAdmin()) { toast('Réservé à l\'administrateur.'); return; }
      if (ds.acces === 'ouvrir' && !(e.x.emails_acces || []).length) { toast('Ajoutez d\'abord une adresse de connexion, puis enregistrez.'); return; }
      majStructure(e.id, { acces_ouvert: ds.acces === 'ouvrir' }, ds.acces === 'ouvrir' ? 'Accès ouvert : prévenez l\'exposant' : 'Accès fermé'); return;
    }
    if (ds.texteEditer) { etat.texte = ds.texteEditer; majTextes().then(function () { var z2 = document.getElementById('reglages-textes'); if (z2) z2.scrollIntoView({ block: 'start' }); }); return; }
    if (ds.texteFermer !== undefined) { etat.texte = null; majTextes(); return; }
    if (ds.texteSauver) { sauverTexte(ds.texteSauver); return; }
    if (ds.texteVoir) { var tv = contenus.find(function (x) { return x.id === ds.texteVoir; }); document.getElementById('lecture-ref').innerHTML = '<div class="texte-lu"><h4 class="sous-titre">' + esc(tv.titre) + ' <small class="doux">' + (tv.statut === 'reference' ? 'référence v1, ' : '') + 'lecture seule</small></h4><div class="md">' + MD.rendre(tv.texte) + '</div></div>'; document.getElementById('lecture-ref').scrollIntoView({ behavior: 'smooth' }); return; }
    if (ds.texteCopie) {
      var ref = contenus.find(function (x) { return x.id === ds.texteCopie; });
      var cle = ref.cle.replace(/_(v1|ref|reference)$/, ''); if (cle === ref.cle) cle = ref.cle + '_2027';
      if (contenus.some(function (x) { return x.cle === cle; })) cle = cle + '_' + Math.random().toString(36).slice(2, 5);
      try { var rc = await q(db.from('contenus').insert({ cle: cle, titre: ref.titre.replace(/\s*\(v1\)\s*$/i, ''), texte: ref.texte, statut: 'brouillon', visible_exposant: false }).select('id').single()); contenus = null; etat.texte = rc.id; toast('Brouillon créé'); majTextes(); }
      catch (er) { toast(erreurTexte(er)); } return;
    }
    if (ds.texteSuppr) { confirmerDansPage(t, 'Supprimer ce texte ? Cette action est définitive.', async function () { await q1(db.from('contenus').delete().eq('id', ds.texteSuppr).select('id')); contenus = null; etat.texte = null; toast('Texte supprimé'); majTextes(); }); return; }

    var a = ds.action; if (!a) return;
    var f = PAR_ID[ds.pour || etat.fiche];
    if (a === 'enr') { if (etat.vue === 'reglages') enregistrerReglages(); else enregistrerFiche(); return; }
    if (a === 'enr-annuler') { champsModifies().forEach(function (el) { if (el.type === 'checkbox') el.checked = el.dataset.init === 'true'; else el.value = el.dataset.init; }); majBarre(); return; }
    if (a === 'ecrire') {
      var zone = document.getElementById('ech-ecrire'); if (!zone) return;
      if (!etat.ech) { var pd = zone.querySelector('[data-ech="demande"]'); if (pd) pd.click(); }
      zone.scrollIntoView({ block: 'start', behavior: 'smooth' });
      var tx = document.getElementById('ec-texte'); if (tx) setTimeout(function () { tx.focus({ preventScroll: true }); }, 250);
      return;
    }
    if (a === 'histo-tout') { etat.histoTout = true; if (f) chargerHistorique(f); return; }
    if (a === 'fil-tout') { etat.filTout = true; rendre(true); return; }
    if (a === 'filtres-effacer') { ['espace', 'etape', 'type', 'acces', 'membre', 'place'].forEach(function (k) { etat[k] = ''; }); etat.inactifs = false; vueSuivi(); return; }
    if (a === 'produits-verifies') {
      t.disabled = true;
      if (!(await majStructure(f.id, { produits_verifies_le: t.dataset.v === '1' ? new Date().toISOString() : null }, t.dataset.v === '1' ? 'Produits vérifiés' : 'Vérification annulée'))) t.disabled = false;
      return;
    }
    if (a === 'fiche-maj') {
      t.disabled = true; rafraichir.espace = true;
      if (!(await ecrire(function () { return api.rpc('fiche_publique_publier', { p_exposant_id: f.id }); }, 'Fiche publique mise à jour'))) t.disabled = false;
      return;
    }
    if (a === 'ec-demande') {
      var mes = val('ec-texte'), sec = val('ec-section') || 'general';
      if (!mes) { toast('Écrivez la demande.'); return; }
      t.disabled = true;
      if (!(await ecrire(function () { return q(db.from('relances').insert({ exposant_id: f.id, motif: 'autre', section: sec, message: mes, objet: mes.slice(0, 300) })); }, 'Demande envoyée, visible dans son espace'))) t.disabled = false;
      return;
    }
    if (a === 'ec-message') {
      var mf = val('ec-texte'); if (!mf) { toast('Écrivez le message.'); return; }
      majStructure(f.id, { message_flore: mf }, 'Message affiché en haut de son espace'); return;
    }
    if (a === 'message-effacer') { confirmerDansPage(t, 'Effacer le message de son espace ?', async function () { await majStructure(f.id, { message_flore: null }, 'Message effacé'); }); return; }
    if (a === 'ec-copier') { copier('Objet : ' + val('ec-objet') + '\n\n' + ((document.getElementById('ec-texte') || {}).value || '')); return; }
    if (a === 'ec-echange') {
      var typ = val('ec-type') || 'appel', quand = val('ec-le'), txt = val('ec-texte');
      if (!txt) { toast('Notez en une phrase ce qui s\'est dit.'); return; }
      var leE = quand ? new Date(quand).toISOString() : new Date().toISOString();
      t.disabled = true;
      if (!(await ecrire(function () { return q(db.from('echanges').insert({ exposant_id: f.id, type: typ, le: leE, texte: txt })); }, TYPES_ECHANGE[typ] + ' noté'))) t.disabled = false;
      return;
    }
    if (a === 'doc-ajouter') {
      var inp = document.getElementById('f-doc-fichier'), fic = inp && inp.files && inp.files[0], typeDoc = val('f-doc-type'), zm = document.getElementById('f-doc-msg');
      if (!fic) { toast('Choisissez d\'abord un fichier.'); return; }
      t.disabled = true;
      var chemin = null;
      try {
        zm.textContent = 'Préparation…';
        var prep = await window.FLORE_FICHIERS.preparer(fic, typeDoc);
        chemin = f.id + '/' + typeDoc + '/' + window.FLORE_FICHIERS.nomFichier(fic.name, prep.ext);
        await api.envoyerFichier(chemin, prep.blob, prep.type, function (x) { zm.textContent = 'Envoi : ' + Math.round(x * 100) + ' %'; });
        await q(db.from('documents').insert({ exposant_id: f.id, type: typeDoc, chemin: chemin, nom_original: fic.name, taille: prep.blob.size, format: prep.type, etat: 'recu' }));
        toast('Pièce envoyée');
        await rafraichir();
      } catch (er) {
        if (chemin) { try { await api.supprimerFichier(chemin); } catch (e3) { /* rien */ } }
        toast(erreurTexte(er)); t.disabled = false; zm.textContent = '';
      }
      return;
    }
    if (a === 'supprimer-demande') {
      var bt = t;
      confirmerDansPage(bt, 'Supprimer ' + f.nom + ' ? Cette action est définitive.', async function () {
        // La fiche d'abord : si la base refuse, les fichiers restent intacts
        var chemins = f.docs.map(function (d) { return d.chemin; });
        await q1(db.from('exposants').delete().eq('id', f.id).select('id'));
        if (chemins.length) { try { await db.storage.from(C.bucket).remove(chemins); } catch (er) { /* fichiers déjà retirés */ } }
        toast('Structure supprimée'); await charger(); location.hash = lien(etat.retour || 'suivi');
      }); return;
    }
    if (a === 'annonce') { ecrire(function () { return q(db.from('parametres').update({ annonce: val('r-annonce') || null }).eq('id', true).select('id')); }, 'Annonce publiée'); return; }
    if (a === 'annonce-effacer') { confirmerDansPage(t, 'Effacer l\'annonce de tous les espaces ?', async function () { await ecrire(function () { return q(db.from('parametres').update({ annonce: null }).eq('id', true).select('id')); }, 'Annonce effacée'); }); return; }
    if (a === 'avis-activer' || a === 'avis-couper') {
      var on = a === 'avis-activer';
      confirmerDansPage(t, on ? 'Activer les avis par e-mail pour tous les exposants ?' : 'Désactiver les avis par e-mail ?', async function () {
        await ecrire(function () { return q(db.from('parametres').update({ notifications_actives: on }).eq('id', true).select('id')); }, on ? 'Avis par e-mail activés' : 'Avis par e-mail désactivés');
      }); return;
    }
    if (a === 'figer-demande') { confirmerDansPage(t, 'Figer maintenant le prix de toutes les options commandées ?', async function () { var n = await api.rpc('figer_prix_options'); toast(n + ' option(s) figée(s)'); await rafraichir(); }); return; }
    if (a === 'creer') {
      var nom = val('n-nom'); if (!nom) { toast('Indiquez au moins un nom.'); return; }
      try {
        var r2 = await q(db.from('exposants').insert({ slug: slugDe(nom), nom_affiche: nom, type_contact: val('n-type'), espace: val('n-espace') || null, etape: val('n-etape'),
          responsable: val('n-resp') || null, email: val('n-email') || null, telephone: val('n-tel') || null, ville: val('n-ville') || null,
          categorie_offre: val('n-cat') || null, activite: val('n-activite') || null, note_interne: val('n-note') || null }).select('id').single());
        toast('Structure créée'); await charger(); location.hash = lien('structure/' + r2.id);
      } catch (er) { toast(erreurTexte(er)); }
    }
  });
  document.addEventListener('input', function (ev) {
    if (!actif) return;
    var t = ev.target;
    if (t.id === 'expo-cherche') { majResultats(); return; }
    if (t.dataset && (t.dataset.f || t.dataset.r || t.dataset.o)) majBarre();
  });
  document.addEventListener('change', function (ev) {
    if (!actif) return;
    var t = ev.target;
    if (t.dataset && (t.dataset.f || t.dataset.r || t.dataset.o)) { majBarre(); return; }
    if (t.dataset && t.dataset.filtre) { etat[t.dataset.filtre] = t.value; vueSuivi(); return; }
    if (t.id === 'inactifs') { etat.inactifs = t.checked; vueSuivi(); return; }
    if (t.dataset && t.dataset.ficheSite) {
      var on = t.checked, idF = t.dataset.ficheSite; rafraichir.espace = true;
      ecrire(function () { return api.rpc(on ? 'fiche_publique_publier' : 'fiche_publique_retirer', { p_exposant_id: idF }); },
        on ? 'Fiche publiée sur le site FLORE' : 'Fiche retirée du site FLORE').then(function (ok) { if (!ok) t.checked = !on; });
    }
  });
  document.addEventListener('keydown', function (ev) {
    if (!actif) return;
    var dansChamp = /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '');
    if (ev.target && ev.target.id === 'expo-cherche') {
      if (ev.key === 'Enter') { var p = document.querySelector('#expo-resultats .expo-res'); if (p) { ev.preventDefault(); p.click(); } }
      if (ev.key === 'Escape') { ev.target.value = ''; majResultats(); ev.target.blur(); }
      return;
    }
    if (ev.key === '/' && !dansChamp && !ev.metaKey && !ev.ctrlKey) { var c = document.getElementById('expo-cherche'); if (c) { ev.preventDefault(); if (window.innerWidth < 900) document.body.classList.add('menu-ouvert'); c.focus(); } return; }
    if (ev.key === 'Enter' && ev.target.matches && ev.target.matches('tr.cl[data-fiche]')) { ev.target.click(); return; }
    if (ev.key === 'Escape' && etat.vue === 'structure' && !dansChamp) location.hash = lien(etat.retour || 'suivi');
  });

  // Confirmation dans la page (jamais confirm())
  function confirmerDansPage(bouton, question, action) {
    var zone = document.createElement('div'); zone.className = 'confirmer';
    zone.innerHTML = '<span>' + esc(question) + '</span><button type="button" class="btn rouge petit">Confirmer</button><button type="button" class="lien">Annuler</button>';
    bouton.replaceWith(zone);
    zone.querySelector('.btn').addEventListener('click', async function (ev) { ev.stopPropagation(); ev.target.disabled = true; try { await action(); } catch (er) { toast(erreurTexte(er)); zone.replaceWith(bouton); } });
    zone.querySelector('.lien').addEventListener('click', function (ev) { ev.stopPropagation(); zone.replaceWith(bouton); });
    return true;
  }
  async function chargerVignettes() {
    var boutons = document.querySelectorAll('[data-vignette]');
    for (var i = 0; i < boutons.length; i++) {
      var b = boutons[i], f = b.dataset.format || '';
      if (!/image\/(jpeg|png)/.test(f)) continue;
      try { var u = await api.urlSignee(b.dataset.vignette); b.style.backgroundImage = 'url("' + u + '")'; } catch (e) { /* aperçu facultatif */ }
    }
  }

  // ================================================================== Pastille : messages à traiter
  // Relecture toutes les 60 s, au retour sur la page, et abonnement temps réel prêt (si la table est publiée).
  var veille = { n: null, minuterie: null, canal: null, delai: null };
  function publier(n) {
    var avant = veille.n;
    veille.n = n;
    if (window.QG && window.QG.pastille) window.QG.pastille('exposants', n, n ? pluriel(n, 'message', 'messages') + ' d\'exposant à traiter' : '');
    try { document.dispatchEvent(new CustomEvent('qg:messages-exposants', { detail: { n: n } })); } catch (e) { /* navigateur ancien */ }
    if (actif && D && avant !== null && n !== avant && n !== D.demandes.filter(nonTraite).length) {
      var el = document.activeElement, ecrit = el && /INPUT|TEXTAREA|SELECT/.test(el.tagName);
      if (ecrit || sale()) toast('Nouveau message d\'exposant : il apparaîtra à la prochaine actualisation.');
      else rafraichir();
    }
  }
  async function compterMessages() {
    if (!db || document.hidden) return;
    try {
      // Même périmètre que la liste : rien pour un exposant refusé ou désisté (invisible dans le suivi)
      var r = await db.from('demandes').select('id,exposants(etape)').neq('statut', 'repondue');
      if (r.error) r = await db.from('demandes').select('id').neq('statut', 'repondue');
      if (!r.error && Array.isArray(r.data)) publier(r.data.filter(function (d) { var x = d.exposants || {}; return x.etape !== 'refuse' && x.etape !== 'desiste'; }).length);
    } catch (e) { /* réseau : prochain essai dans 60 s */ }
  }
  function surVisibilite() { if (!document.hidden && veille.minuterie) compterMessages(); }
  function demarrerVeille() {
    arreterVeille();
    compterMessages();
    veille.minuterie = setInterval(compterMessages, 60000);
    document.addEventListener('visibilitychange', surVisibilite);
    try {
      veille.canal = db.channel('qg-messages-exposants-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'demandes' }, function () { clearTimeout(veille.delai); veille.delai = setTimeout(compterMessages, 800); })
        .subscribe();
    } catch (e) { veille.canal = null; }
  }
  function arreterVeille() {
    clearInterval(veille.minuterie); clearTimeout(veille.delai); veille.minuterie = null;
    document.removeEventListener('visibilitychange', surVisibilite);
    if (veille.canal) { try { db.removeChannel(veille.canal); } catch (e) { /* déjà fermé */ } veille.canal = null; }
  }

  // ================================================================== Documents à signer (assets/signatures.js)
  if (SIG) SIG.brancher({ peutEcrire: peutEcrire, actif: function () { return actif; }, rafraichir: rafraichir, toast: toast,
    nomExposant: function (id) { return PAR_ID[id] ? PAR_ID[id].nom : ''; } });

  // ================================================================== Ouverture par le QG
  var ETAT_INITIAL = JSON.stringify(etat);
  return {
    sousMenu: true,
    ouvrir: async function (reste, ctx) {
      moi = { email: ctx.email, role: ctx.admin ? 'admin' : ctx.ecriture ? 'ecriture' : 'lecture' };
      actif = true;
      if (!lireHash(reste)) return;
      if (!D) {
        majOnglets();
        $('#vue').innerHTML = '<div class="chargement">Chargement des exposants…</div>';
        try { await charger(); }
        catch (e) { $('#vue').innerHTML = '<div class="vide">' + esc(erreurTexte(e)) + ' <button type="button" class="btn" onclick="location.reload()">Réessayer</button></div>'; return; }
        if (!actif) return;
      }
      // Compte comité : la première ouverture de l'onglet arrive sur sa file de cartes
      // Admin : la première ouverture arrive sur « À faire » ; « Suivi » reste la liste complète
      if (!dejaAccueilli) { dejaAccueilli = true; if (etat.racine && estComite()) { FLORE_ROUTE.aller(lien('comite'), true); return; } if (etat.racine && estAdmin()) { FLORE_ROUTE.aller(lien('afaire'), true); return; } }
      rendre();
    },
    quitter: function () { actif = false; },
    demarrer: function () { if (db) demarrerVeille(); },
    veillePropre: true,   // relue toutes les 60 s et en temps réel par demarrerVeille : le QG ne la relance pas
    messagesATraiter: function () { return veille.n; },
    reinitialiser: function () {
      arreterVeille(); veille.n = null;
      if (window.QG && window.QG.pastille) window.QG.pastille('exposants', 0, '');
      actif = false; D = null; E = []; PAR_ID = {}; contenus = null; etat = JSON.parse(ETAT_INITIAL); dejaAccueilli = false;
      if (SIG) SIG.reinitialiser();
    }
  };
})();
