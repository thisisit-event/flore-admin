// FLORE 2027 · QG · Onglet Exposants
// Le tableau d'administration de exposants.flore-festival.fr/admin (assets/admin.js de flore-exposants,
// CONSIGNES.md sections 10, 16, 17 et 18), à l'identique, monté dans le QG : sous-menu dans la barre
// latérale, adresses #/exposants/…
// Droits (vérifiés par la base, RLS) : admin complet = tout ; écriture sur la rubrique exposants = modifier
// les structures, relances, demandes et textes ; lecture = tout voir, rien modifier.
// L'écran masque seulement les boutons qui seraient refusés.
// Dossier sans envoi (migration dossier_sans_envoi de flore-exposants, décision du 10/12/2026) : plus d'envoi ni de
// validation ; la place est confirmée par le paiement de l'emplacement ; trois dates réglables (paiement, options figées,
// fiche figée). Avancement et informations manquantes calculés comme dans l'espace exposant (assets/bilan-dossier.js),
// demandes de complément (relances.message), fiche publique par instantané (fiche_publique_publier).
// Messages des exposants (table demandes) : vue Messages et pastille ; jamais clos sans réponse écrite.
// Aucun e-mail n'est envoyé d'ici : les réponses s'affichent dans l'espace de l'exposant.
window.QG_EXPOSANTS = (function () {
  'use strict';

  var C = window.FLORE_CONFIG, api = window.FLORE_API, MD = window.FLORE_MD;
  var db = api && api.client;
  var $ = function (s) { return document.querySelector(s); };
  var esc = MD.echapper;
  var eur = function (n) { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0); };
  var dateC = function (iso) { return iso ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' }).format(new Date(iso)) : ''; };
  var dateH = function (iso) { return iso ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(iso)) : ''; };
  var dateL = function (iso) { return iso ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }).format(new Date(iso)) : ''; };
  var jours = function (iso) { return iso ? Math.floor((Date.now() - new Date(iso)) / 864e5) : null; };
  var pluriel = function (n, mot, motP) { return n + ' ' + (n > 1 ? (motP || mot + 's') : mot); };
  var SANS_NOUVELLES = 10;

  var ESPACES = { jardin: 'Jardin des Saveurs', boutique: 'Boutique Flore', foodtruck: 'Food truck', cocon: 'Cocon Flore', nd: 'Espace à définir' };
  var ETAPES = { prospect: 'Prospect', appele: 'En contact', devis_envoye: 'Devis envoyé', signe: 'Signé', paye: 'Payé', fiche_recue: 'Fiche reçue', conforme: 'Conforme', refuse: 'Refusé', desiste: 'Désisté' };
  var TYPES = { exposant: 'Exposant', partenaire: 'Partenaire', association: 'Association', intervenant: 'Intervenant', presse: 'Presse', prestataire: 'Prestataire', autre: 'Autre' };
  var POINTS = { rouge: 'Bloqué ou sans nouvelles', orange: 'En cours', vert: 'Complet ou validé', gris: 'Prospect' };
  var FACTURES = { a_faire: 'À faire', envoyee: 'Envoyée', payee: 'Payée' };
  var COULEURS = { vert: 'Vert', orange: 'Orange', rouge: 'Rouge' };
  var ETATS_DOC = { recu: 'Reçu', valide: 'Validé', a_refaire: 'À refaire' };
  var STATUTS = { recue: 'Reçue', en_cours: 'En cours', repondue: 'Répondue' };
  var DOCS = { assurance: 'Assurance RC', kbis: 'Kbis', hygiene: 'Attestation d\'hygiène', certification: 'Certification', logo: 'Logo', photo: 'Photo', etiquette: 'Étiquette', presentoir: 'Présentoir', autre: 'Autre document' };
  var DOCS_EXP = { assurance: 'votre attestation d\'assurance responsabilité civile, valable le 17 avril 2027', kbis: 'votre extrait Kbis de moins de 6 mois', hygiene: 'votre attestation de formation à l\'hygiène alimentaire' };
  var SOURCES = { certifie_afdiag: 'Certifié AFDIAG', emballe_mention: 'Emballé avec mention', fait_maison: 'Fait maison' };
  var ARRIVEES = { vendredi_14_18: 'Vendredi 14h-18h', samedi_7_9: 'Samedi 7h-9h' };
  var MOTIFS = { sans_nouvelles: 'Sans nouvelles', pieces_manquantes: 'Pièces manquantes', ticket_non_paye: 'Emplacement non réglé', invitation: 'Invitation', autre: 'Autre' };
  var STATUTS_TEXTE = { reference: 'Référence v1', brouillon: 'Brouillon', publie: 'Publié' };
  var CATEGORIES = ['Restauration (plats sur place)', 'Traiteur et plats à emporter', 'Snacks salés et apéritif', 'Pâtisserie et douceurs', 'Biscuiterie', 'Boulangerie et pains', 'Glaces et desserts frais', 'Épicerie salée', 'Épicerie sucrée', 'Boissons', 'Bien-être et santé', 'Livres, ateliers et services', 'Autre'];
  var SALE = ['Restauration (plats sur place)', 'Traiteur et plats à emporter', 'Snacks salés et apéritif'];
  var PRISES = ['signe', 'paye', 'fiche_recue', 'conforme'];
  var CUISINE = ['jardin', 'foodtruck'];
  // Place de l'exposant : confirmée par le paiement de l'emplacement (facture_ticket = 'payee'), dans l'ordre des filtres rapides
  var BILAN = window.FLORE_BILAN;
  var DOSSIERS = {
    a_confirmer: { titre: 'Place à confirmer', court: 'À confirmer', filtre: 'À confirmer' },
    confirmee: { titre: 'Place confirmée', court: 'Confirmée', filtre: 'Places confirmées' },
    publication: { titre: 'Fiche publique à mettre à jour', court: 'Fiche à mettre à jour', filtre: 'Fiche modifiée depuis la publication' }
  };
  var ORDRE_DOSSIERS = ['a_confirmer', 'confirmee', 'publication'];
  // Sections d'une demande de FLORE (relances.section) : l'étape de l'espace où elle s'affiche
  var SECTIONS = { general: 'Général (Mes engagements)', coordonnees: 'Mon profil', stand: 'Mon stand et mes options', produits: 'Mes produits',
    communication: 'Ma communication', documents: 'Mes documents', logistique: 'Ma logistique' };
  var SECTIONS_COURT = { general: 'Général', coordonnees: 'Mon profil', stand: 'Mon stand', produits: 'Mes produits', communication: 'Ma communication',
    documents: 'Mes documents', logistique: 'Ma logistique', options: 'Options' };

  var moi = { email: '', role: '' };   // role : 'admin', 'ecriture' ou 'lecture'
  var actif = false;                    // vrai quand l'onglet est affiché
  var BASE = '#/exposants';
  var lien = function (v) { return BASE + (v && v !== 'accueil' ? '/' + v : ''); };
  var D = null, E = [], PAR_ID = {};
  var contenus = null;
  var etat = { vue: 'accueil', fiche: null, recherche: '', point: '', espace: '', etape: '', type: '', acces: '', membre: '', inactifs: false, cpt: '', dossier: '', promo: '', signer: '', contactsEtape: '', texte: null, messages: 'a_traiter' };

  var SIG = window.QG_SIGNATURES || null;
  var estAdmin = function () { return moi.role === 'admin'; };
  var peutEcrire = function () { return moi.role === 'admin' || moi.role === 'ecriture'; };
  async function q(p) { var r = await p; if (r.error) throw r.error; return r.data; }
  function toast(t) { var el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = t; document.body.appendChild(el); setTimeout(function () { el.remove(); }, 2400); }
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

  // ================================================================== Code promo de billetterie (Weezevent)
  // Créé par Morgan dans Weezevent, recopié ici (exposants.code_promo et code_promo_note, migration exposants_code_promo de
  // flore-exposants) ; l'exposant le voit dans « Ma communication ». La base normalise et vérifie (format, doublon, droits).
  var CODE_PROMO = /^[A-Z0-9]+(-[A-Z0-9]+)*$/;
  var codePromoNorm = function (v) { return String(v || '').trim().toUpperCase(); };
  // Structures à qui créer un code : exposants engagés (ni prospects, ni refusés ou désistés), sans code
  var sansCodePromo = function (e) { return e.exposant && !e.prospect && !e.inactif && !e.x.code_promo; };

  // ================================================================== Données
  async function charger() {
    var r = await Promise.all([
      q(db.from('exposants').select('*')),
      q(db.from('produits').select('id,exposant_id,nom,sans_gluten,sans_lactose,vegan,source,allergenes,frais,ordre,composition').order('ordre')),
      q(db.from('documents').select('*').order('cree_le')),
      q(db.from('exposant_options').select('*')),
      q(db.from('options_catalogue').select('*').order('ordre')),
      q(db.from('demandes').select('*').order('cree_le', { ascending: false })),
      q(db.from('relances').select('*').order('le')),
      q(db.from('admins').select('email,nom,role').order('email')),
      q(db.from('parametres').select('*').eq('id', true).single()),
      q(db.from('membres').select('email,nom,actif').order('nom')).catch(function () { return []; }),
      // CGV publiées et visibles : comptées dans le bilan comme dans l'espace exposant (texteCgv)
      q(db.from('contenus').select('cle,titre').eq('cle', 'cgv').eq('statut', 'publie').eq('visible_exposant', true)).catch(function () { return []; })
    ]);
    // Fiches publiées dont le contenu a changé depuis l'instantané (null si la fonction n'existe pas encore)
    var modifiees = null;
    try { modifiees = await api.rpc('fiches_publiques_modifiees'); } catch (e) { modifiees = null; }
    D = { exposants: r[0], produits: r[1], documents: r[2], options: r[3], catalogue: r[4], demandes: r[5], relances: r[6], admins: r[7], p: r[8], membres: r[9], cgv: r[10],
      modifiees: Array.isArray(modifiees) ? modifiees : null };
    // Documents à signer et signatures (assets/signatures.js) : absents tant que la migration n'est pas appliquée
    if (SIG) await SIG.charger();
    calculer();
    publier(D.demandes.filter(function (d) { return d.statut !== 'repondue'; }).length);
  }
  // Personnes de l'équipe à qui confier une structure : anciens comptes « comité » et membres actifs du QG
  function equipe(courant) {
    var m = {};
    D.admins.filter(function (a) { return a.role === 'comite'; }).forEach(function (a) { m[a.email] = a.nom || a.email; });
    (D.membres || []).filter(function (x) { return x.actif; }).forEach(function (x) { m[x.email] = x.nom || x.email; });
    if (courant && !m[courant]) m[courant] = courant;
    return m;
  }
  // Les trois dates (paiement, options figées, fiche figée), calculées comme dans l'espace exposant
  var dates = function () { return BILAN.lesDates(D ? D.p : {}); };
  var verrouille = function () { return !!D && dates().ficheFigee; };
  var jourL = function (j) { return BILAN.jourLong(j); };
  var dateFiche = function () { return jourL(D.p.date_fiche_figee || '2027-03-31'); };
  var prixOption = function (o) { var c = D.catalogue.find(function (x) { return x.code === o.option_code; }) || {}; return o.prix_ht_fige !== null && o.prix_ht_fige !== undefined ? Number(o.prix_ht_fige) : Number(c.prix_ht || 0); };

  function calculer() {
    var g = {};
    D.exposants.forEach(function (x) { g[x.id] = { produits: [], documents: [], options: [], demandes: [], relances: [] }; });
    ['produits', 'documents', 'options', 'demandes', 'relances'].forEach(function (k) {
      D[k].forEach(function (l) { if (g[l.exposant_id]) g[l.exposant_id][k].push(l); });
    });
    E = D.exposants.map(function (x) { return element(x, g[x.id]); });
    PAR_ID = {}; E.forEach(function (e) { PAR_ID[e.id] = e; });
  }

  function manques(x, prods, docs, opts) {
    var m = [];
    var ok = function (t) { return docs.some(function (d) { return d.type === t && d.etat !== 'a_refaire'; }); };
    var aRefaire = function (t) { return !ok(t) && docs.some(function (d) { return d.type === t && d.etat === 'a_refaire'; }); };
    if (x.facture_ticket !== 'payee') m.push({ k: 'ticket', t: x.facture_ticket === 'envoyee' ? 'Emplacement : devis envoyé, pas encore réglé' : 'Emplacement : devis à envoyer', exp: x.facture_ticket === 'envoyee' ? 'le règlement par virement de votre devis d\'emplacement, envoyé par e-mail : c\'est lui qui confirme votre place' : null });
    if (!(x.raison_sociale && x.siret && x.adresse_facturation)) m.push({ k: 'facturation', t: 'Coordonnées de facturation', exp: 'vos coordonnées de facturation (raison sociale, SIRET, adresse)' });
    var logo = docs.some(function (d) { return d.type === 'logo' && d.etat !== 'a_refaire'; });
    if (!(x.nom_affiche && x.texte_court && logo)) m.push({ k: 'communication', t: 'Communication (nom, texte court, logo)', exp: 'votre communication : nom du stand, texte court et logo' });
    if (x.espace !== 'cocon') {
      if (!prods.length) m.push({ k: 'produits', t: 'Produits', exp: 'la liste de vos produits, avec leurs allergènes' });
      if (!x.declaration_honneur) m.push({ k: 'declaration', t: 'Déclaration sur l\'honneur', exp: 'la déclaration sur l\'honneur, dans Mes produits' });
    }
    ['assurance', 'kbis'].concat(CUISINE.indexOf(x.espace) >= 0 ? ['hygiene'] : []).forEach(function (t) {
      if (!ok(t)) m.push({ k: t, t: (aRefaire(t) ? 'À refaire : ' : '') + DOCS[t], exp: (aRefaire(t) ? 'une nouvelle version de ' : '') + DOCS_EXP[t], rouge: aRefaire(t) });
    });
    var equipe = (x.equipe || []).filter(function (p) { return p.prenom && p.nom; }).length;
    if (!(equipe >= 2 && (x.vehicules || []).length >= 1 && x.arrivee && x.tel_jour_j)) m.push({ k: 'logistique', t: 'Logistique (équipe, véhicule, arrivée)', exp: 'votre logistique : équipe, véhicule et créneau d\'arrivée' });
    if (D.catalogue.some(function (c) { return c.actif && c.prix_ht !== null; }) && !opts.length) m.push({ k: 'options', t: 'Options : aucune choisie', exp: 'vos options (électricité, mobilier…), si vous en avez besoin' });
    return m;
  }

  function element(x, g) {
    var esp = ESPACES[x.espace] && x.espace !== 'nd' ? x.espace : 'nd';
    var inactif = x.etape === 'refuse' || x.etape === 'desiste';
    var prospect = x.etape === 'prospect';
    var exposant = x.type_contact === 'exposant';
    var manq = exposant && !prospect && !inactif ? manques(x, g.produits, g.documents, g.options) : [];
    var refaire = g.documents.some(function (d) { return d.etat === 'a_refaire'; });
    var dates = [x.cree_le, x.maj_le, x.derniere_connexion].concat(g.relances.map(function (r) { return r.le; }), g.demandes.map(function (d) { return d.cree_le; })).filter(Boolean).sort();
    var derniere = dates[dates.length - 1] || null;
    var age = jours(derniere);
    var point, raison;
    if (inactif) { point = 'gris'; raison = ETAPES[x.etape]; }
    else if (prospect) { point = 'gris'; raison = 'Prospect'; }
    else if (x.etape === 'conforme' || (exposant ? manq.length === 0 : PRISES.indexOf(x.etape) >= 0)) { point = 'vert'; raison = x.etape === 'conforme' ? 'Conforme' : 'Complet'; }
    else if (refaire) { point = 'rouge'; raison = 'Document à refaire'; }
    else if (age !== null && age > SANS_NOUVELLES) { point = 'rouge'; raison = 'Sans nouvelles depuis ' + age + ' jours'; }
    else if (verrouille() && manq.length) { point = 'rouge'; raison = 'Fiche figée et incomplète'; }
    else { point = 'orange'; raison = manq.length ? pluriel(manq.length, 'point à relancer', 'points à relancer') : 'En cours'; }
    var tel = x.telephone || x.tel_jour_j || '';
    var mail = x.email || (x.emails_acces || [])[0] || '';
    var nom = x.nom_affiche || x.raison_sociale || x.slug;
    var chiffres = [x.telephone, x.tel_jour_j].join(' ').replace(/\D/g, '');
    // Même calcul que l'espace exposant ; la place est confirmée par le paiement de l'emplacement ; suivi dès que l'espace est ouvert ou la place réglée
    var dossier = x.facture_ticket === 'payee' ? 'confirmee' : 'a_confirmer';
    var bilan = BILAN ? BILAN.bilan({ exposant: x, documents: g.documents, produits: g.produits, parametres: D.p, contenus: D.cgv || [] }) : null;
    var suivi = exposant && !inactif && (x.acces_ouvert || dossier === 'confirmee');
    var pubModifiee = !!(x.fiche_site_active && D.modifiees && D.modifiees.indexOf(x.id) >= 0);
    var relOuvertes = g.relances.filter(function (r) { return r.message && !r.traitee_le; });
    return {
      dossier: dossier, bilan: bilan, suivi: suivi, relOuvertes: relOuvertes, pubModifiee: pubModifiee,
      x: x, id: x.id, nom: nom, esp: esp, point: point, raison: raison, manq: manq, age: age, derniere: derniere,
      rel: g.relances, derniereRelance: g.relances.length ? g.relances[g.relances.length - 1].le : null,
      prods: g.produits, docs: g.documents, opts: g.options, dem: g.demandes,
      demOuvertes: g.demandes.filter(function (d) { return d.statut !== 'repondue'; }).length,
      tel: tel, mail: mail, inactif: inactif, prospect: prospect, exposant: exposant,
      rech: [nom, x.raison_sociale, x.responsable, x.email, (x.emails_acces || []).join(' '), x.telephone, x.tel_jour_j, x.ville, x.slug, x.categorie_offre, x.activite].join(' ').toLowerCase(),
      chiffres: chiffres
    };
  }

  // ================================================================== Messages prêts (vouvoiement, sans téléphone de FLORE)
  function prenom(x) { var r = (x.responsable || '').trim().split(/\s+/).filter(function (m) { return m && m !== m.toUpperCase(); }); return r[0] || ''; }
  function relanceDe(e) {
    var x = e.x, p = prenom(x), bj = 'Bonjour' + (p ? ' ' + p : '') + ',\n\n', sig = '\n\nL\'équipe FLORE';
    var items = e.manq.filter(function (m) { return m.exp; });
    if (!x.acces_ouvert || e.prospect) {
      return { motif: 'sans_nouvelles', objet: 'FLORE 2027 · Votre participation au festival', corps: bj +
        'Nous revenons vers vous au sujet de FLORE, le premier festival sans gluten et sans lactose, le samedi 17 avril 2027 à Ainterexpo, Bourg-en-Bresse.\n\n' +
        'Souhaitez-vous y participer ? Répondez simplement à ce mail : nous vous expliquons tout et nous vous ouvrons votre espace exposant.\n\nAu plaisir de vous lire,' + sig };
    }
    if (items.length) {
      return { motif: items.every(function (i) { return i.k === 'ticket'; }) ? 'ticket_non_paye' : 'pieces_manquantes',
        objet: 'FLORE 2027 · Votre dossier exposant, il manque quelques éléments', corps: bj +
        'Merci pour votre participation à FLORE. Pour finaliser votre dossier, il nous manque encore :\n\n' +
        items.map(function (i, n) { return (n + 1) + '. ' + i.exp; }).join('\n') +
        '\n\nTout se complète dans votre espace exposant : https://exposants.flore-festival.fr, avec l\'adresse ' + ((x.emails_acces || [])[0] || e.mail) +
        '. Votre fiche reste modifiable jusqu\'au ' + dateFiche() + ' inclus.\n\nUne question ? Répondez simplement à ce mail.\n\nBelle journée,' + sig };
    }
    return { motif: 'sans_nouvelles', objet: 'FLORE 2027 · Des nouvelles de votre côté ?', corps: bj +
      'Nous prenons de vos nouvelles avant FLORE. Tout se passe bien de votre côté ? Une question, répondez simplement à ce mail.\n\nBelle journée,' + sig };
  }
  function invitationDe(e) {
    var x = e.x, p = prenom(x);
    return { motif: 'invitation', objet: 'FLORE 2027 · Votre espace exposant est ouvert', corps: 'Bonjour' + (p ? ' ' + p : '') + ',\n\n' +
      'Votre espace exposant FLORE est ouvert. Vous y renseignez tout ce qu\'il faut pour le festival : coordonnées, communication, produits, documents et logistique.\n\n' +
      'Pour vous connecter : https://exposants.flore-festival.fr avec l\'adresse ' + (x.emails_acces || []).join(' ou ') + '. Vous recevrez un code par e-mail, sans mot de passe.\n\n' +
      'Tout s\'enregistre au fur et à mesure, il n\'y a rien à envoyer : vous pouvez compléter votre fiche jusqu\'au ' + dateFiche() + ' inclus. Votre place est confirmée par le paiement de l\'emplacement, sur devis, par virement, à partir du ' + jourL(D.p.date_paiement_emplacement || '2027-01-01') + '.\n\nAu plaisir de vous accueillir,\n\nL\'équipe FLORE' };
  }
  var GROUPES = {
    sans_nouvelles: { titre: 'Sans nouvelles depuis plus de ' + SANS_NOUVELLES + ' jours', objet: 'FLORE 2027 · Des nouvelles de votre côté ?',
      corps: function () { return 'Bonjour,\n\nNous revenons vers vous au sujet de FLORE, le samedi 17 avril 2027 à Ainterexpo, Bourg-en-Bresse. Où en êtes-vous ? Une question, répondez simplement à ce mail.\n\nBelle journée,\n\nL\'équipe FLORE'; } },
    pieces_manquantes: { titre: 'Pièces ou informations manquantes', objet: 'FLORE 2027 · Votre dossier exposant n\'est pas encore complet',
      corps: function () { return 'Bonjour,\n\nVotre dossier exposant FLORE n\'est pas encore complet. Connectez-vous sur https://exposants.flore-festival.fr avec votre adresse habituelle : la page d\'accueil de votre espace vous indique ce qu\'il reste à faire, jusqu\'au ' + dateFiche() + ' inclus.\n\nUne question ? Répondez simplement à ce mail.\n\nBelle journée,\n\nL\'équipe FLORE'; } },
    ticket_non_paye: { titre: 'Emplacement non réglé (devis envoyé)', objet: 'FLORE 2027 · Votre devis d\'emplacement',
      corps: function () { return 'Bonjour,\n\nVotre devis d\'emplacement vous a été envoyé par e-mail. Son règlement par virement confirme votre place à FLORE. Si vous ne le retrouvez pas, répondez simplement à ce mail et nous vous le renvoyons.\n\nBelle journée,\n\nL\'équipe FLORE'; } }
  };
  function membresGroupe(k) {
    var actifs = E.filter(function (e) { return !e.inactif && !e.prospect; });
    if (k === 'sans_nouvelles') return actifs.filter(function (e) { return e.point === 'rouge' && e.age > SANS_NOUVELLES; });
    if (k === 'pieces_manquantes') return actifs.filter(function (e) { return e.x.acces_ouvert && e.manq.some(function (m) { return m.exp && m.k !== 'ticket'; }); });
    return actifs.filter(function (e) { return e.x.facture_ticket === 'envoyee'; });
  }

  // ================================================================== Écritures
  async function ecrire(fn, ok) {
    try { await fn(); if (ok) toast(ok); await rafraichir(); return true; }
    catch (e) { toast(erreurTexte(e)); return false; }
  }
  async function majStructure(id, patch, ok) {
    return ecrire(async function () {
      var r = await q(db.from('exposants').update(patch).eq('id', id).select('id'));
      if (!r.length) throw new Error('Vous ne pouvez modifier que les structures qui vous sont attribuées.');
    }, ok || 'Enregistré');
  }
  async function noterRelance(ids, motif, objet, groupee) {
    var lignes = ids.map(function (id) { return { exposant_id: id, motif: motif, objet: objet || null, groupee: !!groupee }; });
    return ecrire(function () { return q(db.from('relances').insert(lignes)); }, ids.length > 1 ? pluriel(ids.length, 'relance notée', 'relances notées') : 'Relance notée');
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
    // Vue exposant : on garde l'espace affiché, seul le bandeau du dossier est redessiné ; l'espace est rechargé
    // après une action de l'équipe (demande de complément, fiche sur le site) pour montrer la même chose que le bandeau
    if (etat.vue === 'structure' && etat.mode === 'exposant') {
      majOnglets();
      var ex = PAR_ID[etat.fiche], ban = document.getElementById('dos-bandeau');
      if (ex && ban) ban.outerHTML = bandeauDossier(ex);
      var fr = document.getElementById('vue-exposant');
      if (fr && rafraichir.espace) { rafraichir.espace = false; fr.src = fr.src.replace(/&v=[^#&]*/, '&v=' + Date.now().toString(36)); }
      return;
    }
    await rendre(true);
    window.scrollTo(0, py);
  }

  // ================================================================== Navigation
  var VUES = [
    ['accueil', 'Accueil'], ['relances', 'Relances'], ['argent', 'Argent'], ['contacts', 'Contacts'], ['offre', 'Offre'],
    ['messages', 'Messages'], ['textes', 'Textes'], ['exports', 'Exports'], ['reglages', 'Réglages']
  ];
  function lireHash(reste) {
    var m = ('#/' + (reste || 'accueil')).match(/^#\/?([a-z]+)(?:\/([0-9a-f-]{36}))?(?:\/([a-z]+))?/);
    var v = m && m[1];
    if (v === 'demandes') v = 'messages';   // ancienne adresse #/exposants/demandes
    if (v === 'structure' && m[2]) { etat.vue = 'structure'; etat.fiche = m[2]; etat.mode = m[3] === 'suivi' || m[3] === 'exposant' ? m[3] : null; return; }
    // Anciennes adresses #/accueil/<id> : ouvrent la structure
    if (m && m[2]) { etat.vue = 'structure'; etat.fiche = m[2]; etat.mode = null; return; }
    etat.vue = VUES.some(function (x) { return x[0] === v; }) ? v : (v === 'nouvelle' ? 'nouvelle' : 'accueil');
    etat.fiche = null; etat.mode = null;
    if (etat.vue !== 'nouvelle') etat.retour = etat.vue;
  }
  function majOnglets() {
    var nbDem = D ? D.demandes.filter(function (d) { return d.statut !== 'repondue'; }).length : 0;
    var nbRel = D ? ['sans_nouvelles', 'pieces_manquantes', 'ticket_non_paye'].reduce(function (t, k) { return t + membresGroupe(k).length; }, 0) : 0;
    var zone = document.getElementById('sous-onglets');
    if (!zone) return;
    zone.innerHTML = VUES.map(function (v) {
      var nb = v[0] === 'messages' ? nbDem : v[0] === 'relances' ? nbRel : 0;
      var ici = etat.vue === v[0] || (etat.vue === 'structure' && (etat.retour || 'accueil') === v[0]);
      return '<a href="' + lien(v[0]) + '"' + (ici ? ' aria-current="page"' : '') + '><span>' + esc(v[1]) + '</span>' + (nb ? '<span class="nb">' + nb + '</span>' : '') + '</a>';
    }).join('') + '<a class="qg-externe" href="https://exposants.flore-festival.fr" target="_blank" rel="noopener"><span>Espace exposant</span><span aria-hidden="true">↗</span></a>';
  }
  function rendre(silencieux) {
    if (!D) return;
    majOnglets();
    document.body.classList.remove('menu-ouvert');
    var f = { accueil: vueAccueil, relances: vueRelances, argent: vueArgent, contacts: vueContacts, offre: vueOffre, messages: vueMessages, textes: vueTextes, exports: vueExports, reglages: vueReglages, nouvelle: vueNouvelle, structure: vueStructure }[etat.vue] || vueAccueil;
    if (!silencieux) window.scrollTo(0, 0);
    var r = f();
    if (r && r.then) return r.catch(function (e) { $('#vue').innerHTML = '<div class="vide">' + esc(erreurTexte(e)) + '</div>'; });
    return r;
  }

  // ================================================================== Accueil : la grille
  function filtrer() {
    var t = etat.recherche.trim().toLowerCase(), chif = t.replace(/\D/g, '');
    return E.filter(function (e) {
      if (!etat.inactifs && e.inactif && etat.etape !== e.x.etape) return false;
      if (etat.point && e.point !== etat.point) return false;
      if (etat.espace && e.esp !== etat.espace) return false;
      if (etat.etape && e.x.etape !== etat.etape) return false;
      if (etat.type && e.x.type_contact !== etat.type) return false;
      if (etat.acces && String(e.x.acces_ouvert) !== etat.acces) return false;
      if (etat.membre && (e.x.membre_comite || '') !== etat.membre) return false;
      if (etat.cpt === 'contact' && !['appele', 'devis_envoye'].includes(e.x.etape)) return false;
      if (etat.cpt === 'ticket' && e.x.facture_ticket !== 'payee') return false;
      if (etat.cpt === 'complets' && !(e.exposant && e.point === 'vert')) return false;
      if (etat.dossier === 'publication' ? !e.pubModifiee : etat.dossier && !(e.suivi && e.dossier === etat.dossier)) return false;
      if (etat.promo === 'sans' && !sansCodePromo(e)) return false;
      if (etat.promo === 'avec' && !e.x.code_promo) return false;
      if (etat.signer === 'a_signer' && !(e.suivi && SIG && SIG.aSigner(e.id).length)) return false;
      if (etat.signer === 'signes' && !(e.suivi && SIG && SIG.actifs().length && !SIG.aSigner(e.id).length)) return false;
      if (t && e.rech.indexOf(t) < 0 && !(chif.length >= 4 && e.chiffres.indexOf(chif) >= 0)) return false;
      return true;
    });
  }
  function ligneHtml(e) {
    var x = e.x, tags = [], actif = e.exposant && !e.prospect && !e.inactif;
    if (!e.exposant) tags.push('<span class="tag type">' + esc(TYPES[x.type_contact]) + '</span>');
    if (x.acces_ouvert) tags.push('<span class="tag lime">Fiche ouverte</span>');
    if (e.demOuvertes) tags.push('<span class="tag rouge">' + pluriel(e.demOuvertes, 'message') + ' à traiter</span>');
    if (e.relOuvertes.length) tags.push('<span class="tag manque" title="Demandes de FLORE pas encore traitées par l\'exposant">' + pluriel(e.relOuvertes.length, 'demande') + ' FLORE</span>');
    if (etat.signer === 'a_signer' && SIG) { var nSig = SIG.aSigner(e.id).length; if (nSig) tags.push('<span class="tag manque" title="Documents proposés pas encore signés dans sa version actuelle">' + pluriel(nSig, 'document') + ' à signer</span>'); }
    if (x.code_promo) tags.push('<span class="tag promo" title="Code promo Weezevent' + (x.code_promo_note ? ' : ' + esc(x.code_promo_note) : '') + '"><span class="sr">Code promo </span><b class="mono">' + esc(x.code_promo) + '</b></span>');
    if (x.fiche_site_active) tags.push(e.pubModifiee ? '<span class="tag manque" title="Le contenu a changé depuis la publication">Site : à mettre à jour</span>' : '<span class="tag vert">Sur le site</span>');
    if (e.point === 'rouge') tags.push('<span class="tag rouge">' + esc(e.age > SANS_NOUVELLES ? e.age + ' j sans nouvelles' : e.raison) + '</span>');
    var espace = e.esp !== 'nd' ? ESPACES[e.esp] : (e.exposant ? 'Espace à définir' : '');
    var bureau = [x.categorie_offre || x.activite, x.ville].filter(Boolean).join(' · ');
    var tel = [espace, ETAPES[x.etape]].filter(Boolean).join(' · ');
    return '<tr class="cl esp-' + e.esp + '" data-fiche="' + e.id + '" aria-label="' + esc(e.nom + ', ' + POINTS[e.point]) + '">' +
      '<td class="qg-pt"><i class="pt p-' + e.point + '" title="' + esc(e.raison) + '"></i></td>' +
      '<td class="qg-nom"><b>' + esc(e.nom) + '</b><small class="qg-sous-bureau">' + esc(bureau) + '</small><small class="qg-sous-tel">' + esc(tel) + '</small></td>' +
      '<td class="qg-x">' + (espace ? '<i class="esp-carre"></i>' + esc(espace) : '<span class="qg-zero">·</span>') + '</td>' +
      '<td class="qg-x">' + esc(ETAPES[x.etape]) + '</td>' +
      '<td class="qg-x">' + (actif ? esc(FACTURES[x.facture_ticket] || '') : '<span class="qg-zero">·</span>') + '</td>' +
      '<td class="qg-m qg-dos">' + celluleDossier(e) + '</td>' +
      '<td class="qg-tags-c"><span class="qg-tags">' + tags.join('') + '</span></td>' +
      '<td class="qg-x num">' + (e.derniere ? esc(dateC(e.derniere)) + (e.age !== null ? ' <span class="doux">' + e.age + ' j</span>' : '') : '<span class="qg-zero">·</span>') + '</td></tr>';
  }
  // ================================================================== Place et dossier : étiquette, avancement
  function etiquetteDossier(st, court) {
    return '<span class="dos-tag d-' + st + '">' + esc(court ? DOSSIERS[st].court : DOSSIERS[st].titre) + '</span>';
  }
  function avancement(b) {
    if (!b) return '';
    var complet = b.nbManque === 0;
    return '<span class="dos-av' + (complet ? ' complet' : '') + '" title="' + esc(complet ? 'Toutes les informations obligatoires sont remplies' : b.pourcent + ' % des informations obligatoires') + '">' +
      '<span class="dos-barre" aria-hidden="true"><i style="width:' + b.pourcent + '%"></i></span>' +
      '<b class="mono">' + (complet ? 'Complet' : b.pourcent + '\u00a0%') + '</b></span>';
  }
  // Les engagements sont de longues phrases : on garde le début (le texte entier reste au survol)
  function court(t) {
    t = String(t || ''); if (t.length <= 72) return t;
    var c = t.slice(0, 72), i = Math.max(c.lastIndexOf(' : '), c.lastIndexOf(', '), c.lastIndexOf('. '));
    if (i < 24) i = c.lastIndexOf(' ');
    return c.slice(0, i).replace(/[\s,.:;]+$/, '') + '…';
  }
  function manquantes(b) { return b ? (b.nbManque ? pluriel(b.nbManque, 'information manquante', 'informations manquantes') : 'rien ne manque') : ''; }
  function celluleDossier(e) {
    if (!e.exposant || e.inactif) return '<span class="qg-zero">·</span>';
    if (!e.suivi) return '<span class="dos-ferme">Espace fermé</span>';
    var b = e.bilan;
    return '<span class="dos-cel">' + etiquetteDossier(e.dossier, true) +
      '<span class="dos-ligne">' + avancement(b) +
        (b && b.nbManque ? '<small title="' + esc(b.reste.map(function (m) { return court(m.texte); }).join(', ')) + '">' + b.nbManque + ' manquante' + (b.nbManque > 1 ? 's' : '') + '</small>' : '') + '</span></span>';
  }
  function filtresDossier() {
    var S = E.filter(function (e) { return e.suivi; });
    var D3 = dates();
    return '<div class="dos-filtres" role="group" aria-label="Filtrer les places exposants"><span class="dos-filtres-lib">Places</span>' +
      ORDRE_DOSSIERS.map(function (k) {
        var n = k === 'publication' ? E.filter(function (e) { return e.pubModifiee; }).length : S.filter(function (e) { return e.dossier === k; }).length, on = etat.dossier === k;
        if (k === 'publication' && !n && !on) return '';
        return '<button type="button" class="dos-puce d-' + k + (on ? ' on' : '') + (k !== 'confirmee' && n ? ' attente' : '') + '" data-dossier="' + k + '" aria-pressed="' + on + '">' +
          '<i aria-hidden="true"></i>' + esc(DOSSIERS[k].filtre) + '<b class="mono">' + n + '</b></button>';
      }).join('') +
      (D3.prochaine ? '<span class="dos-echeance" title="Les trois dates se règlent dans Réglages">Prochaine échéance : <b>' + esc(D3.prochaine.quand) + '</b>, ' + esc(D3.prochaine.titre.toLowerCase()) + '</span>'
        : '<span class="dos-echeance">Fiches figées depuis le ' + esc(dateFiche()) + '</span>') + '</div>';
  }

  function vueAccueil() {
    var actifs = E.filter(function (e) { return !e.inactif; });
    var n = function (f) { return actifs.filter(f).length; };
    var cpts = [
      ['prospect', n(function (e) { return e.prospect; }), 'prospects'],
      ['contact', n(function (e) { return ['appele', 'devis_envoye'].includes(e.x.etape); }), 'en contact'],
      ['ouvertes', n(function (e) { return e.x.acces_ouvert; }), 'fiches ouvertes'],
      ['ticket', n(function (e) { return e.x.facture_ticket === 'payee'; }), 'places confirmées'],
      ['complets', n(function (e) { return e.exposant && e.point === 'vert'; }), 'complets']
    ];
    var cap = function (k) { return D.p['capacite_' + k]; };
    var caps = ['jardin', 'boutique', 'foodtruck', 'cocon'].map(function (k) {
      var ex = actifs.filter(function (e) { return e.exposant && e.esp === k && !e.prospect; });
      var prises = ex.filter(function (e) { return PRISES.indexOf(e.x.etape) >= 0; }).length, encours = ex.length - prises, c = cap(k);
      var w = function (v) { return c ? Math.min(100, v / c * 100) : 0; };
      return '<div class="cap"><h3><i style="background:var(--' + k + ')"></i>' + esc(ESPACES[k]) + '</h3>' +
        '<div class="barre"><i style="width:' + w(prises) + '%;background:var(--vert)"></i><i style="width:' + w(encours) + '%;background:var(--orange)"></i></div>' +
        '<p><b>' + prises + '</b>' + (c ? ' / ' + c : '') + ' prises · <b>' + encours + '</b> en cours' + (c ? '' : '<span class="cap-def"> · capacité à définir</span>') + '</p></div>';
    }).join('');
    var membres = equipe();
    var F = filtrer();
    var tri = function (a, b) { return (b.demOuvertes - a.demOuvertes) || ((b.age || 0) - (a.age || 0)) || a.nom.localeCompare(b.nom, 'fr'); };
    var groupes = [['rouge', 'À traiter', 'bloqués ou sans nouvelles'], ['orange', 'En cours', 'il manque des éléments'], ['vert', 'Complets ou validés', ''], ['gris', 'Prospects', etat.inactifs ? 'et refusés ou désistés' : '']];
    // Filtre place : une seule liste ; à confirmer : devis envoyés d'abord, puis du plus avancé au moins avancé
    var triDossier = function (a, b) {
      if (etat.dossier === 'a_confirmer') return ((b.x.facture_ticket === 'envoyee') - (a.x.facture_ticket === 'envoyee')) || ((b.bilan ? b.bilan.pourcent : 0) - (a.bilan ? a.bilan.pourcent : 0)) || a.nom.localeCompare(b.nom, 'fr');
      if (etat.dossier === 'confirmee') return ((a.bilan ? a.bilan.pourcent : 0) - (b.bilan ? b.bilan.pourcent : 0)) || a.nom.localeCompare(b.nom, 'fr');
      return a.nom.localeCompare(b.nom, 'fr');
    };
    var aideDossier = { a_confirmer: 'devis envoyés d\'abord, puis du plus avancé au moins avancé', confirmee: 'du moins avancé au plus avancé', publication: 'contenu changé depuis la publication sur le site' };
    $('#vue').innerHTML =
      '<div class="compteurs">' + cpts.map(function (c) {
        var on = c[0] === 'prospect' ? etat.etape === 'prospect' : c[0] === 'ouvertes' ? etat.acces === 'true' : etat.cpt === c[0];
        return '<button type="button" class="cpt' + (on ? ' on' : '') + '" data-cpt="' + c[0] + '"><b>' + c[1] + '</b><span>' + c[2] + '</span></button>';
      }).join('') + '</div>' +
      '<div class="capacites">' + caps + '</div>' +
      filtresDossier() +
      '<div class="filtres">' +
        '<input type="search" id="recherche" placeholder="Nom, e-mail ou téléphone" value="' + esc(etat.recherche) + '" aria-label="Rechercher">' +
        '<select data-filtre="espace" aria-label="Espace">' + options(ESPACES, etat.espace, 'Tous les espaces') + '</select>' +
        '<select data-filtre="point" aria-label="Point d\'état">' + options(POINTS, etat.point, 'Tous les états') + '</select>' +
        '<select data-filtre="etape" aria-label="Étape">' + options(ETAPES, etat.etape, 'Toutes les étapes') + '</select>' +
        '<select data-filtre="type" aria-label="Type">' + options(TYPES, etat.type, 'Tous les types') + '</select>' +
        '<select data-filtre="acces" aria-label="Accès">' + options({ 'true': 'Accès ouvert', 'false': 'Accès fermé' }, etat.acces, 'Accès ouvert ou fermé') + '</select>' +
        (Object.keys(membres).length ? '<select data-filtre="membre" aria-label="Comité">' + options(membres, etat.membre, 'Tout le comité') + '</select>' : '') +
        '<select data-filtre="promo" aria-label="Code promo">' + options({ sans: 'Sans code promo (' + E.filter(sansCodePromo).length + ')', avec: 'Avec code promo (' + E.filter(function (e) { return !!e.x.code_promo; }).length + ')' }, etat.promo, 'Code promo : tous') + '</select>' +
        (SIG && SIG.disponible() && SIG.actifs().length ? '<select data-filtre="signer" aria-label="Signatures">' + options({ a_signer: 'Documents à signer (' + E.filter(function (e) { return e.suivi && SIG.aSigner(e.id).length; }).length + ')', signes: 'Tout signé (' + E.filter(function (e) { return e.suivi && !SIG.aSigner(e.id).length; }).length + ')' }, etat.signer, 'Signatures : toutes') + '</select>' : '') +
        '<label class="case-cocher"><input type="checkbox" id="inactifs"' + (etat.inactifs ? ' checked' : '') + '> Refusés et désistés</label>' +
        (estAdmin() ? '<a class="btn lime" href="' + lien('nouvelle') + '">Nouvelle structure</a>' : '') +
      '</div>' +
      '<div class="legende"><span><i class="p-rouge"></i>Bloqué ou sans nouvelles depuis plus de ' + SANS_NOUVELLES + ' jours</span><span><i class="p-orange"></i>En cours</span><span><i class="p-vert"></i>Complet ou validé</span><span><i class="p-gris"></i>Prospect</span></div>' +
      (E.length ? (function () {
        var corps = etat.dossier ? (function () {
          var G = F.slice().sort(triDossier);
          return G.length ? '<tr class="qg-groupe"><td colspan="8"><b>' + esc(DOSSIERS[etat.dossier].filtre) + '</b><span class="mono">' + G.length + '</span>' + (aideDossier[etat.dossier] ? ' · ' + esc(aideDossier[etat.dossier]) : '') + '</td></tr>' + G.map(ligneHtml).join('') : '';
        })() : groupes.map(function (g) {
          var G = F.filter(function (e) { return e.point === g[0]; }).sort(tri);
          if (!G.length) return '';
          return '<tr class="qg-groupe"><td colspan="8"><b>' + esc(g[1]) + '</b><span class="mono">' + G.length + '</span>' + (g[2] ? ' · ' + esc(g[2]) : '') + '</td></tr>' + G.map(ligneHtml).join('');
        }).join('');
        return corps ? '<div class="tb"><table class="qg-liste"><thead><tr><th></th><th>Structure</th><th class="qg-x">Espace</th><th class="qg-x">Étape</th><th class="qg-x">Emplacement</th><th>Place et dossier</th><th>Signaux</th><th class="qg-x num">Dernière nouvelle</th></tr></thead><tbody>' + corps + '</tbody></table></div>'
          : '<div class="vide">' + (etat.dossier ? 'Aucune structure « ' + esc(DOSSIERS[etat.dossier].filtre.toLowerCase()) + ' » pour le moment.' : 'Aucune structure ne correspond à ces filtres.') + '</div>';
      })()
      : '<div class="vide">Aucune structure pour le moment.' + (estAdmin() ? ' <a href="' + lien('nouvelle') + '">Créer la première</a>.' : '') + '</div>');
    var r = $('#recherche');
    r.addEventListener('input', function () { etat.recherche = r.value; var pos = r.selectionStart; vueAccueil(); var r2 = $('#recherche'); r2.focus(); try { r2.setSelectionRange(pos, pos); } catch (e) { /* rien */ } });
  }

  // ================================================================== Structure : Vue exposant ou Suivi FLORE
  async function vueStructure() {
    var id = etat.fiche, e = PAR_ID[id];
    if (!e) { $('#vue').innerHTML = '<div class="vide">Cette structure n\'existe plus. <a href="' + lien('accueil') + '">Retour au tableau de bord</a></div>'; return; }
    var x = e.x, R = relanceDe(e);
    var mode = etat.mode || (e.exposant ? 'exposant' : 'suivi');
    var tete = '<div class="st-tete esp-' + e.esp + '">' +
      '<a class="lien st-retour" href="' + lien(etat.retour || 'accueil') + '">← Tableau de bord</a>' +
      '<h1>' + esc(e.nom) + '</h1>' +
      '<div class="etat"><i class="p-' + e.point + '"></i>' + esc(e.raison) + ' · ' + esc(ETAPES[x.etape]) + ' · ' + esc(ESPACES[e.esp]) + ' · ' + esc(TYPES[x.type_contact]) + (x.acces_ouvert ? ' · <span class="tag lime">Fiche ouverte</span>' : ' · <span class="tag">Accès fermé</span>') + '</div>' +
      '<div class="coord">' +
        (e.tel ? '<button type="button" class="cbtn" data-copier="' + esc(e.tel) + '"><small>Tél.</small>' + esc(e.tel) + '</button>' : '<span class="cbtn manque"><small>Tél.</small>à récupérer</span>') +
        (e.mail ? '<button type="button" class="cbtn" data-copier="' + esc(e.mail) + '"><small>E-mail</small>' + esc(e.mail) + '</button>' : '<span class="cbtn manque"><small>E-mail</small>à récupérer</span>') +
        (e.mail && peutEcrire() ? '<a class="btn lime" href="' + esc(mailto(e.mail, R.objet, R.corps)) + '" data-relancer="' + e.id + '" data-motif="' + R.motif + '" data-objet="' + esc(R.objet) + '">Relancer</a>' : '') +
      '</div>' +
      bandeauDossier(e) +
      '<div class="bascule" role="tablist">' +
        '<a role="tab" href="' + lien('structure/' + id + '/exposant') + '"' + (mode === 'exposant' ? ' aria-current="page"' : '') + '>Vue exposant</a>' +
        '<a role="tab" href="' + lien('structure/' + id + '/suivi') + '"' + (mode === 'suivi' ? ' aria-current="page"' : '') + '>Suivi FLORE' + (e.manq.length ? ' <span class="nb">' + e.manq.length + '</span>' : '') + '</a>' +
      '</div></div>';
    if (mode === 'exposant') {
      $('#vue').innerHTML = '<div class="structure">' + tete +
        '<p class="histo st-note">L\'espace de cette structure, exactement comme l\'exposant le voit, en lecture seule. Au téléphone, guidez-le avec les mêmes intitulés.' + (x.acces_ouvert ? '' : ' Son accès est fermé : il ne peut pas encore s\'y connecter.') + '</p>' +
        '<iframe class="vue-exposant" id="vue-exposant" src="apercu/?apercu=' + id + '&v=' + Date.now().toString(36) + '#/accueil" title="Espace de ' + esc(e.nom) + ', vu comme l\'exposant"></iframe></div>';
      return;
    }
    var journal = [];
    try { journal = await q(db.from('journal').select('le,qui,action,section').eq('exposant_id', id).order('le', { ascending: false }).limit(40)); } catch (er) { /* historique facultatif */ }
    if (etat.fiche !== id || etat.vue !== 'structure') return;
    var lecture = !peutEcrire();
    var membres = equipe(x.membre_comite);
    var champ = function (id2, lab, v, attrs) { return '<div class="champ' + (attrs && attrs.large ? ' large' : '') + '"><label for="' + id2 + '">' + esc(lab) + '</label><input id="' + id2 + '" value="' + esc(v || '') + '"' + (attrs && attrs.type ? ' type="' + attrs.type + '"' : '') + (attrs && attrs.liste ? ' list="' + attrs.liste + '"' : '') + '></div>'; };
    var dl = function (paires) { return '<dl class="lignes">' + paires.filter(function (p) { return p[1]; }).map(function (p) { return '<dt>' + esc(p[0]) + '</dt><dd>' + esc(p[1]) + '</dd>'; }).join('') + '</dl>'; };
    var totalOpt = e.opts.reduce(function (t, o) { return t + o.quantite * prixOption(o); }, 0);
    var histo = e.rel.map(function (r) { return { le: r.le, t: 'Relance' + (r.groupee ? ' groupée' : '') + ' · ' + MOTIFS[r.motif] + (r.par ? ' · ' + r.par : '') }; })
      .concat(journal.map(function (j) { return { le: j.le, t: j.qui + ' · ' + j.action + (j.section ? ' · ' + j.section : '') }; }))
      .sort(function (a, b) { return String(b.le).localeCompare(String(a.le)); }).slice(0, 40);

    $('#vue').innerHTML = '<div class="structure">' + tete +
      '<div class="corps">' +

      // Dossier v2 : étapes, informations manquantes, demandes de FLORE
      blocDossier(e) +

      // Ce qui manque pour la relance (suivi commercial : ticket, facturation, pièces)
      '<section class="bloc manques"><h3>Relance <small>' + (e.manq.length ? pluriel(e.manq.length, 'élément') : (e.exposant && !e.prospect && !e.inactif ? 'rien, tout est complet' : 'suivi d\'un contact')) + '</small></h3>' +
        (e.manq.length ? '<ul class="liste">' + e.manq.map(function (m) { return '<li class="' + (m.rouge ? 'rouge' : '') + '">' + esc(m.t) + '</li>'; }).join('') + '</ul>' : '') +
        '<p class="histo" style="margin:10px 0 0">' + (e.rel.length ? 'Relancé ' + e.rel.length + ' fois, la dernière le ' + esc(dateC(e.derniereRelance)) + '.' : 'Jamais relancé.') + (e.derniere ? ' Dernière nouvelle le ' + esc(dateC(e.derniere)) + '.' : '') + '</p>' +
        '<details style="margin-top:10px"><summary class="lien">Voir le mail de relance</summary><div class="objet" style="margin-top:8px">' + esc(R.objet) + '</div><div class="mailbox">' + esc(R.corps) + '</div></details>' +
        '<div class="actions" style="margin-top:10px">' +
          (!peutEcrire() ? '' : e.mail ? '<a class="btn lime" href="' + esc(mailto(e.mail, R.objet, R.corps)) + '" data-relancer="' + e.id + '" data-motif="' + R.motif + '" data-objet="' + esc(R.objet) + '">Relancer</a>' : '<span class="msg erreur">Ajoutez un e-mail pour relancer.</span>') +
          '<button type="button" class="btn sec" data-copier="' + esc('Objet : ' + R.objet + '\n\n' + R.corps) + '">Copier le mail</button>' +
        '</div></section>' +

      // Accès
      '<section class="bloc"><h3>Accès à l\'espace exposant</h3>' +
        '<div class="interrupteur ' + (x.acces_ouvert ? 'ouvert' : 'ferme') + '"><b>' + (x.acces_ouvert ? 'Accès ouvert' : 'Accès fermé') + '</b>' +
          (lecture ? '' : '<button type="button" class="btn ' + (x.acces_ouvert ? 'sec' : 'lime') + ' petit" data-acces="' + (x.acces_ouvert ? 'fermer' : 'ouvrir') + '">' + (x.acces_ouvert ? 'Fermer l\'accès' : 'Ouvrir l\'accès') + '</button>') + '</div>' +
        '<div class="form" style="margin-top:10px">' + [0, 1, 2].map(function (i) { return champ('f-mail' + i, 'Adresse de connexion ' + (i + 1), (x.emails_acces || [])[i], { type: 'email' }); }).join('') + '</div>' +
        (lecture ? '' : '<div class="actions" style="margin-top:10px"><button type="button" class="btn sec petit" data-action="adresses">Enregistrer les adresses</button>' +
          (x.acces_ouvert ? (function () { var I = invitationDe(e); return '<a class="btn petit" href="' + esc(mailto((x.emails_acces || []).join(','), I.objet, I.corps)) + '" data-relancer="' + e.id + '" data-motif="invitation" data-objet="' + esc(I.objet) + '">Prévenir l\'exposant</a>'; })() : '') + '</div>') +
      '</section>' +

      // Suivi FLORE
      '<section class="bloc"><h3>Suivi FLORE</h3><div class="form">' +
        '<div class="champ"><label for="f-etape">Étape</label><select id="f-etape">' + options(ETAPES, x.etape) + '</select></div>' +
        '<div class="champ"><label for="f-type">Type</label><select id="f-type">' + options(TYPES, x.type_contact) + '</select></div>' +
        '<div class="champ"><label for="f-espace">Espace</label><select id="f-espace">' + options({ jardin: ESPACES.jardin, boutique: ESPACES.boutique, foodtruck: ESPACES.foodtruck, cocon: ESPACES.cocon }, x.espace || '', 'Non défini') + '</select></div>' +
        '<div class="champ"><label for="f-comite">Membre du comité</label><select id="f-comite">' + options(membres, x.membre_comite || '', 'Personne') + '</select></div>' +
        '<div class="champ"><label for="f-ticket">Emplacement (payée = place confirmée)</label><select id="f-ticket">' + options(FACTURES, x.facture_ticket) + '</select></div>' +
        '<div class="champ"><label for="f-fopt">Facture options</label><select id="f-fopt">' + options(FACTURES, x.facture_options) + '</select></div>' +
        '<div class="champ"><label for="f-couleur">Couleur de conformité</label><select id="f-couleur">' + options(COULEURS, x.couleur_forcee ? x.couleur_conformite : '', 'Automatique' + (x.couleur_conformite && !x.couleur_forcee ? ' (' + COULEURS[x.couleur_conformite] + ')' : '')) + '</select></div>' +
        '<div class="champ"><label for="f-empl">N° d\'emplacement</label><input id="f-empl" value="' + esc(x.numero_emplacement || '') + '" readonly title="Choisi dans le bloc Emplacements ci-dessous"></div>' +
        champ('f-cat', 'Catégorie d\'offre', x.categorie_offre, { liste: 'liste-categories' }) +
        champ('f-activite', 'Activité (une phrase)', x.activite) +
        '<div class="champ large"><label for="f-note">Note interne (jamais visible par l\'exposant)</label><textarea id="f-note">' + esc(x.note_interne || '') + '</textarea></div>' +
      '</div>' + (lecture ? '' : '<div class="actions" style="margin-top:10px"><button type="button" class="btn" data-action="suivi">Enregistrer le suivi</button></div>') + '</section>' +

      // Emplacements du plan (table emplacements : la base recopie les numéros sur la fiche)
      (window.FLORE_EMPL ? '<section class="bloc"><h3>Emplacements <small>plan en vigueur, mis à jour en direct</small></h3><div id="empl-fiche"></div></section>' : '') +

      // Coordonnées
      '<section class="bloc"><h3>Coordonnées et facturation</h3><div class="form">' +
        champ('f-nom', 'Nom affiché', x.nom_affiche) + champ('f-resp', 'Responsable', x.responsable) +
        champ('f-email', 'E-mail de contact', x.email, { type: 'email' }) + champ('f-tel', 'Téléphone', x.telephone, { type: 'tel' }) +
        champ('f-ville', 'Ville', x.ville) + champ('f-site', 'Site', x.site) + champ('f-insta', 'Instagram', x.instagram) +
        champ('f-rs', 'Raison sociale', x.raison_sociale) + champ('f-siret', 'SIRET', x.siret) + champ('f-tva', 'TVA intracommunautaire', x.tva_intra) +
        '<div class="champ large"><label for="f-adr">Adresse de facturation</label><textarea id="f-adr" style="min-height:56px">' + esc(x.adresse_facturation || '') + '</textarea></div>' +
      '</div>' + (lecture ? '' : '<div class="actions" style="margin-top:10px"><button type="button" class="btn sec" data-action="coordonnees">Enregistrer les coordonnées</button></div>') + '</section>' +

      // Code promo de billetterie (Weezevent) : affiché dans « Ma communication » de son espace
      blocCodePromo(e, lecture) +

      // Message personnel
      '<section class="bloc"><h3>Message de l\'équipe FLORE <small>' + (x.message_flore ? 'affiché depuis le ' + esc(dateH(x.message_flore_le)) + ' · ' + esc(x.message_flore_par || '') : 'aucun message affiché') + '</small></h3>' +
        '<textarea class="edit" id="f-message" maxlength="1000" placeholder="Affiché en haut de l\'accueil de cet exposant">' + esc(x.message_flore || '') + '</textarea>' +
        (lecture ? '' : '<div class="actions" style="margin-top:8px"><button type="button" class="btn" data-action="message">' + (x.message_flore ? 'Modifier le message' : 'Publier le message') + '</button>' + (x.message_flore ? '<button type="button" class="lien" data-action="message-effacer">Effacer le message</button>' : '') + '</div>') + '</section>' +

      // Produits
      '<section class="bloc"><h3>Produits <small>' + e.prods.length + ' · atelier partagé : ' + (x.atelier_partage === null || x.atelier_partage === undefined ? 'pas répondu' : x.atelier_partage ? 'oui' : 'non') + (x.analyse_ou_certification ? ' · analyse ou certification' : '') + ' · déclaration : ' + (x.declaration_honneur ? 'oui, le ' + esc(dateC(x.declaration_le)) : 'non') + '</small></h3>' +
        (e.prods.length ? '<div class="prod">' + e.prods.map(function (p) {
          return '<div><b>' + esc(p.nom) + '</b>' + (p.sans_gluten ? '<span class="tag vert">Sans gluten</span>' : '<span class="tag rouge">Gluten</span>') + (p.sans_lactose ? '<span class="tag vert">Sans lactose</span>' : '<span class="tag manque">Lactose</span>') +
            (p.vegan ? '<span class="tag">Vegan</span>' : '') + (p.frais ? '<span class="tag">Froid</span>' : '') + (p.source ? '<span class="tag type">' + esc(SOURCES[p.source]) + '</span>' : '') +
            ((p.allergenes || []).length ? '<span style="color:var(--doux)">Allergènes : ' + esc(p.allergenes.join(', ').replace(/_/g, ' ')) + '</span>' : '') + '</div>';
        }).join('') + '</div>' : '<p class="histo">Aucun produit déclaré.</p>') + '</section>' +

      // Options
      '<section class="bloc"><h3>Options <small>' + (e.opts.length ? eur(totalOpt) + ' HT' : 'aucune') + '</small></h3>' +
        (e.opts.length ? dl(e.opts.map(function (o) { var c = D.catalogue.find(function (z) { return z.code === o.option_code; }) || {}; return [c.libelle || o.option_code, o.quantite + ' × ' + eur(prixOption(o)) + (o.prix_ht_fige !== null ? ' (figé)' : '')]; })) : '') + '</section>' +

      // Documents
      '<section class="bloc"><h3>Documents <small>' + e.docs.length + '</small></h3>' +
        (e.docs.length ? '<div class="docs">' + e.docs.map(function (d) {
          return '<div class="doc"><button type="button" class="vg" data-voir="' + esc(d.chemin) + '" data-vignette="' + esc(d.chemin) + '" data-format="' + esc(d.format || '') + '">' + (/pdf/.test(d.format || '') ? 'PDF' : '') + '</button>' +
            '<span class="nomdoc">' + esc(DOCS[d.type]) + ' · ' + esc(d.nom_original || '') + '</span>' +
            '<span class="tag ' + (d.etat === 'valide' ? 'vert' : d.etat === 'a_refaire' ? 'rouge' : '') + '" style="align-self:flex-start">' + esc(ETATS_DOC[d.etat]) + '</span>' +
            (d.commentaire_flore ? '<span class="com">' + esc(d.commentaire_flore) + '</span>' : '') +
            (lecture ? '' : '<div class="actions"><button type="button" class="btn petit lime" data-doc="valide" data-id="' + d.id + '">Valider</button><button type="button" class="btn petit sec" data-doc="a_refaire" data-id="' + d.id + '">À refaire</button></div>') + '</div>';
        }).join('') + '</div>' : '<p class="histo">Aucun document reçu.</p>') +
        (estAdmin() ? '<div class="form" style="margin-top:14px"><div class="champ"><label for="f-doc-type">Ajouter une pièce pour cet exposant</label><select id="f-doc-type">' +
          options({ assurance: DOCS.assurance, kbis: DOCS.kbis, hygiene: DOCS.hygiene, certification: DOCS.certification, logo: DOCS.logo, photo: DOCS.photo, etiquette: DOCS.etiquette, presentoir: DOCS.presentoir, autre: DOCS.autre }, 'autre') + '</select></div>' +
          '<div class="champ"><label for="f-doc-fichier">Fichier (PDF, JPG, PNG ou HEIC)</label><input type="file" id="f-doc-fichier" accept="application/pdf,image/jpeg,image/png,image/heic,image/heif,.heic,.heif"></div></div>' +
          '<div class="actions" style="margin-top:8px"><button type="button" class="btn sec petit" data-action="doc-ajouter">Envoyer (allégé automatiquement)</button><span class="histo" id="f-doc-msg"></span></div>' : '') +
        '</section>' +

      // Documents à signer : signé (date, version, PDF) ou à signer (assets/signatures.js)
      (SIG ? SIG.blocFiche(e) : '') +

      // Messages envoyés par l'exposant (table demandes)
      '<section class="bloc" id="messages-fiche"><h3>Messages de l\'exposant <small>' + (e.dem.length ? pluriel(e.dem.length, 'message') + (e.demOuvertes ? ' · ' + e.demOuvertes + ' à traiter' : ' · tous traités') : 'aucun message') + '</small></h3>' +
        (e.dem.length ? '<div class="msg-liste">' + trierMessages(e.dem).map(function (d) { return carteMessage(d, false); }).join('') + '</div>' : '<p class="histo">Aucun message pour le moment. L\'exposant écrit depuis « Mes demandes » dans son espace.</p>') + '</section>' +

      // Coordonnées remplies par l'exposant
      '<section class="bloc"><h3>Logistique et communication</h3>' + dl([
        ['Équipe', (x.equipe || []).map(function (p) { return [p.prenom, p.nom].filter(Boolean).join(' '); }).filter(Boolean).join('\n')],
        ['Véhicules', (x.vehicules || []).map(function (v) { return [v.type, v.plaque].filter(Boolean).join(' · '); }).filter(Boolean).join('\n')],
        ['Arrivée', (ARRIVEES[x.arrivee] || '') + (x.heure_arrivee_precise ? ', ' + x.heure_arrivee_precise : '')],
        ['Matériel', x.materiel_apporte], ['Tél. jour J', x.tel_jour_j],
        ['Texte court', x.texte_court], ['Texte long', x.texte_long], ['Facebook', x.facebook],
        ['CGV acceptées', x.cgv_acceptees ? 'Oui' : ''], ['Dernière connexion', dateH(x.derniere_connexion)]
      ]) + '</section>' +

      // Historique
      '<details class="bloc"><summary class="lien">Historique (journal et relances)</summary><div class="histo" style="margin-top:10px">' +
        (histo.length ? histo.map(function (h) { return '<div><b>' + esc(dateH(h.le)) + '</b> · ' + esc(h.t) + '</div>'; }).join('') : 'Rien pour le moment.') + '</div></details>' +

      (estAdmin() ? '<section class="bloc"><h3>Zone sensible</h3><div id="zone-suppr"><button type="button" class="btn sec" data-action="supprimer-demande">Supprimer cette structure</button></div></section>' : '') +
      '</div></div>' +
      '<datalist id="liste-categories">' + CATEGORIES.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>';
    chargerVignettes();
    if (etat.focusPromo) { etat.focusPromo = false; var zp = document.getElementById('code-promo-fiche'), cp = document.getElementById('f-code'); if (zp) zp.scrollIntoView({ block: 'center' }); if (cp && !cp.readOnly) cp.focus({ preventScroll: true }); }
    var zoneEmpl = document.getElementById('empl-fiche');
    if (zoneEmpl) window.FLORE_EMPL.blocFiche(zoneEmpl, { id: id, nom: e.nom }, !lecture, function (nums) {
      x.numero_emplacement = nums || null;
      var champEmpl = document.getElementById('f-empl'); if (champEmpl) champEmpl.value = nums || '';
    });
  }
  // Bloc « Code promo Weezevent » de la fiche : champ, note, copier ; structure suivante sans code pour les créer à la chaîne
  function blocCodePromo(e, lecture) {
    var x = e.x, code = x.code_promo || '';
    var suivantes = E.filter(function (o) { return o.id !== e.id && sansCodePromo(o); }).sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); });
    var suivante = suivantes[0];
    return '<section class="bloc code-promo" id="code-promo-fiche"><h3>Code promo Weezevent <small>' + (code ? 'visible dans « Ma communication » de son espace' : 'pas encore de code : l\'exposant voit « Votre code promo arrive bientôt »') + '</small></h3>' +
      '<div class="form">' +
        '<div class="champ"><label for="f-code">Code promo Weezevent</label><div class="code-ligne"><input id="f-code" class="mono code-saisie" value="' + esc(code) + '" maxlength="30" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="FLORE-EXEMPLE10"' + (lecture ? ' readonly' : '') + '>' +
          (code ? '<button type="button" class="btn sec" data-copier="' + esc(code) + '" data-msg="Code copié">Copier</button>' : '') + '</div></div>' +
        '<div class="champ"><label for="f-code-note">Note (ce que donne le code)</label><input id="f-code-note" value="' + esc(x.code_promo_note || '') + '" maxlength="140" placeholder="10 % sur le billet adulte"' + (lecture ? ' readonly' : '') + '></div>' +
      '</div>' +
      '<p class="histo" style="margin:8px 0 0">Créez d\'abord le code dans Weezevent, puis recopiez-le ici à l\'identique : lettres sans accent, chiffres et tiret, de 3 à 30 caractères. Aucun e-mail n\'est envoyé.</p>' +
      '<div class="actions" style="margin-top:10px">' +
        (lecture ? '' : '<button type="button" class="btn" data-action="code-promo">Enregistrer le code promo</button>' + (code ? '<button type="button" class="lien" data-action="code-promo-effacer">Retirer le code</button>' : '')) +
        (suivante ? '<a class="lien code-suivante" href="' + lien('structure/' + suivante.id + '/suivi') + '" data-promo-suivante>Suivante sans code promo : ' + esc(suivante.nom) + ' <span class="doux">(' + suivantes.length + ' restante' + (suivantes.length > 1 ? 's' : '') + ')</span></a>' : '<span class="histo">Toutes les structures engagées ont un code promo.</span>') +
      '</div></section>';
  }
  // Bandeau en tête de fiche : place, avancement, actions de l'équipe (la base vérifie les droits)
  function bandeauDossier(e) {
    if (!e.exposant) return '';
    var x = e.x, st = e.dossier, b = e.bilan, ecrit = peutEcrire();
    var infos = [];
    if (st === 'confirmee') infos.push('<span>emplacement réglé' + (x.place_confirmee_le ? ' le ' + esc(dateC(x.place_confirmee_le)) : '') + '</span>');
    else infos.push('<span>' + (x.facture_ticket === 'envoyee' ? 'devis envoyé, pas encore réglé' : 'devis d\'emplacement à envoyer') + '</span>');
    if (b) infos.push('<span>' + esc(manquantes(b)) + '</span>');
    infos.push('<span>' + (e.relOuvertes.length ? '<a href="' + lien('structure/' + e.id + '/suivi') + '#dossier-fiche">' + pluriel(e.relOuvertes.length, 'demande') + ' de FLORE ouverte' + (e.relOuvertes.length > 1 ? 's' : '') + '</a>' : 'aucune demande de FLORE ouverte') + '</span>');
    if (e.demOuvertes) infos.push('<span><a href="' + lien('structure/' + e.id + '/suivi') + '#messages-fiche">' + pluriel(e.demOuvertes, 'message') + ' à traiter</a></span>');
    if (verrouille()) infos.push('<span>fiche figée depuis le ' + esc(dateFiche()) + '</span>');
    if (!x.acces_ouvert) infos.push('<span>accès fermé</span>');
    // Fiche publique : un instantané, mis à jour seulement par « Mettre à jour la fiche publique »
    var titreInter = x.fiche_site_active ? 'La fiche publiée sur le site FLORE est l\'instantané du ' + dateH(x.fiche_publique_le) : 'La fiche n\'est pas sur le site FLORE';
    var interrupteur = '<label class="dos-inter' + (!ecrit ? ' inactif' : '') + '" title="' + esc(titreInter) + '">' +
      '<input type="checkbox" data-fiche-site="' + e.id + '"' + (x.fiche_site_active ? ' checked' : '') + (!ecrit ? ' disabled' : '') + '>' +
      '<span class="dos-rail" aria-hidden="true"></span><span>Fiche sur le site FLORE</span></label>';
    var etatPub = !x.fiche_site_active ? ''
      : e.pubModifiee ? '<span class="tag manque">Modifiée depuis la publication</span>'
      : '<span class="dos-pub doux">' + (x.fiche_publique_le ? 'publiée le ' + esc(dateC(x.fiche_publique_le)) : 'publiée') + '</span>';
    return '<div class="dos-bandeau d-' + st + '" id="dos-bandeau">' +
      '<div class="dos-resume">' + etiquetteDossier(st) + avancement(b) + '<span class="dos-infos">' + infos.join('') + '</span></div>' +
      '<div class="dos-actions">' +
        (ecrit ? '<button type="button" class="btn sec petit" data-action="dossier-corrections">Demander un complément</button>' : '') +
        interrupteur + etatPub +
        (ecrit && x.fiche_site_active && e.pubModifiee ? '<button type="button" class="btn lime petit" data-action="fiche-maj">Mettre à jour la fiche publique</button>' : '') +
        (etat.mode !== 'exposant' ? '<a class="lien dos-vue" href="' + lien('structure/' + e.id + '/exposant') + '">Vue exposant</a>' : '') +
      '</div><div class="dos-zone" id="dos-zone"></div>' +
      (ecrit ? '' : '<p class="dos-note">Lecture seule : demander un complément ou publier la fiche demande l\'accès en écriture aux exposants.</p>') +
      '</div>';
  }
  // Bloc « Dossier exposant » (Suivi FLORE) : l'avancement étape par étape et les demandes de FLORE ouvertes
  function blocDossier(e) {
    if (!e.exposant) return '';
    var b = e.bilan, ecrit = peutEcrire();
    var etapes = b ? '<ol class="dos-etapes">' + b.etapes.map(function (t) {
      if (t.sans) return '<li class="sans"><span class="dos-num mono">' + t.num + '</span><b>' + esc(t.titre) + '</b><span class="doux">sans objet pour cet espace</span></li>';
      return '<li class="' + (t.fait ? 'fait' : 'reste') + '"><span class="dos-num mono">' + t.num + '</span><b>' + esc(t.titre) + '</b><span class="mono doux">' + t.ok + '/' + t.total + '</span>' +
        (t.manque.length ? '<span class="dos-manque">' + t.manque.map(function (m) { return '<span title="' + esc(m.texte) + '">' + esc(court(m.texte)) + '</span>'; }).join(' · ') + '</span>' : '<span class="dos-ok">complet</span>') + '</li>';
    }).join('') + '</ol>' : '';
    var rel = e.rel.filter(function (r) { return r.message; }).sort(function (a, c) { return String(c.le).localeCompare(String(a.le)); });
    var demandes = rel.length ? '<div class="dos-rel"><h4>Demandes de FLORE à l\'exposant</h4>' + rel.map(function (r) {
      var ouverte = !r.traitee_le;
      return '<div class="dos-rel-l' + (ouverte ? ' ouverte' : '') + '"><span class="tag ' + (ouverte ? 'manque' : 'vert') + '">' + (ouverte ? 'Ouverte' : 'Traitée') + '</span>' +
        '<span class="doux">' + esc(SECTIONS_COURT[r.section] || 'Général') + ' · ' + esc(dateC(r.le)) + (r.par ? ' · ' + esc(r.par) : '') + (r.traitee_le ? ' · traitée le ' + esc(dateC(r.traitee_le)) : '') + '</span>' +
        (ouverte && ecrit ? '<button type="button" class="lien dos-clore" data-clore="' + r.id + '" title="La demande disparaît de son espace">Clore</button>' : '') +
        '<p>' + esc(r.message) + '</p></div>';
    }).join('') + '</div>' : '';
    return '<section class="bloc dos-bloc" id="dossier-fiche"><h3>Dossier exposant <small>' + esc(DOSSIERS[e.dossier].titre) + (b ? ' · ' + (b.nbManque ? b.pourcent + ' %, ' + esc(manquantes(b)) : 'complet') : '') + '</small></h3>' +
      etapes + demandes +
      '<p class="histo" style="margin:10px 0 0">Calcul identique à l\'espace exposant. Rien à valider : le dossier s\'enregistre au fur et à mesure. Une demande de complément se clôt toute seule quand l\'exposant enregistre l\'étape concernée.</p></section>';
  }
  // Formulaire « Demander un complément » : une demande visible en haut de l'étape choisie de son espace
  function formCorrections(e) {
    var z = document.getElementById('dos-zone'); if (!z) return;
    if (z.firstChild) { z.innerHTML = ''; return; }
    z.innerHTML = '<div class="dos-form">' +
      '<div class="champ"><label for="dc-section">Étape concernée dans son espace</label><select id="dc-section">' + options(SECTIONS, 'general') + '</select></div>' +
      '<div class="champ large"><label for="dc-message">Ce qu\'il faut compléter (visible par l\'exposant)</label><textarea id="dc-message" maxlength="2000" rows="3" placeholder="Par exemple : pouvez-vous ajouter la composition complète de vos cookies ?"></textarea></div>' +
      '<div class="actions"><button type="button" class="btn lime petit" data-action="dossier-corrections-envoyer">Envoyer la demande</button>' +
      '<button type="button" class="lien" data-action="dossier-corrections-annuler">Annuler</button></div>' +
      '<p class="histo">Le message s\'affiche en haut de cette étape dans son espace' + (verrouille() ? ' (sa fiche est figée : vous complétez à sa place depuis la Vue exposant)' : '') + '. Aucun e-mail n\'est envoyé.</p></div>';
    var t = document.getElementById('dc-message'); if (t) t.focus();
  }

  // ================================================================== Messages des exposants (table demandes)
  var nonTraite = function (d) { return d.statut !== 'repondue'; };
  // Non traités d'abord (le plus ancien en tête : il attend depuis le plus longtemps), puis les traités, du plus récent au plus ancien
  function trierMessages(L) {
    return L.slice().sort(function (a, b) {
      var ta = nonTraite(a), tb = nonTraite(b);
      if (ta !== tb) return ta ? -1 : 1;
      return ta ? String(a.cree_le).localeCompare(String(b.cree_le)) : String(b.repondu_le || b.maj_le || b.cree_le).localeCompare(String(a.repondu_le || a.maj_le || a.cree_le));
    });
  }
  function depuis(iso) { var j = jours(iso); return j === null ? '' : j === 0 ? 'aujourd\'hui' : j === 1 ? 'hier' : 'il y a ' + j + ' jours'; }
  function carteMessage(d, avecNom) {
    var e = PAR_ID[d.exposant_id], ouvert = nonTraite(d), ecrit = peutEcrire();
    var st = d.statut === 'repondue' ? (d.reponse ? ['vert', 'Répondu'] : ['vert', 'Traité']) : d.statut === 'en_cours' ? ['type', 'En cours'] : ['rouge', 'À traiter'];
    var reponse = d.reponse ? '<div class="msg-reponse"><b>Réponse de FLORE</b>' + (d.repondu_le ? '<span class="doux"> · ' + esc(dateH(d.repondu_le)) + (d.repondu_par ? ' · ' + esc(d.repondu_par) : '') + '</span>' : '') + '<p>' + esc(d.reponse) + '</p></div>' : '';
    var champ = '<label class="sr" for="rep-' + d.id + '">Votre réponse</label><textarea class="edit" id="rep-' + d.id + '" maxlength="5000" placeholder="Votre réponse, affichée dans son espace (Mes demandes). Aucun e-mail n\'est envoyé.">' + (ouvert ? '' : esc(d.reponse || '')) + '</textarea>';
    var actions = !ecrit ? '' : ouvert && d.reponse
      ? '<div class="actions"><button type="button" class="btn lime petit" data-traite="' + d.id + '">Marquer traité</button></div>' +
        '<details class="msg-modifier"><summary class="lien">Modifier la réponse</summary>' + champ.replace('></textarea>', '>' + esc(d.reponse) + '</textarea>') +
          '<div class="actions"><button type="button" class="btn sec petit" data-repondre="' + d.id + '">Enregistrer la réponse</button></div></details>'
      : ouvert
      ? champ + '<div class="actions"><button type="button" class="btn lime petit" data-repondre="' + d.id + '">Répondre</button>' +
          (d.statut === 'recue' ? '<button type="button" class="btn sec petit" data-encours="' + d.id + '">Marquer en cours</button>' : '') +
          '<span class="histo">Un message se clôt par une réponse écrite, affichée dans son espace.</span></div>'
      : '<details class="msg-modifier"><summary class="lien">' + (d.reponse ? 'Modifier la réponse' : 'Répondre quand même') + '</summary>' + champ +
          '<div class="actions"><button type="button" class="btn sec petit" data-repondre="' + d.id + '">' + (d.reponse ? 'Enregistrer la réponse' : 'Répondre') + '</button>' +
          '<button type="button" class="lien" data-rouvrir="' + d.id + '">Remettre à traiter</button></div></details>';
    return '<article class="msg-carte' + (ouvert ? ' ouvert' : '') + '" id="msg-' + d.id + '">' +
      '<header class="msg-tete">' +
        (avecNom && e ? '<button type="button" class="lien msg-nom" data-fiche="' + e.id + '">' + esc(e.nom) + '</button>' : '') +
        '<span class="doux">' + (avecNom && e && e.esp !== 'nd' ? esc(ESPACES[e.esp]) + ' · ' : '') + esc(dateH(d.cree_le)) + (ouvert ? ' · ' + esc(depuis(d.cree_le)) : '') + '</span>' +
        '<span class="tag ' + st[0] + '">' + st[1] + '</span></header>' +
      '<p class="msg-texte">' + esc(d.texte) + '</p>' + reponse + actions + '</article>';
  }
  function vueMessages() {
    var tous = D.demandes, ouverts = tous.filter(nonTraite);
    var f = etat.messages, L = trierMessages(f === 'a_traiter' ? ouverts : f === 'traites' ? tous.filter(function (d) { return !nonTraite(d); }) : tous);
    var puce = function (k, lib, n) { return '<button type="button" class="puce' + (f === k ? ' on' : '') + '" data-messages="' + k + '" aria-pressed="' + (f === k) + '">' + esc(lib) + ' <span class="mono">' + n + '</span></button>'; };
    $('#vue').innerHTML = '<div class="titre-vue"><h1>Messages des exposants</h1><p>Écrits depuis « Mes demandes » dans l\'espace exposant. Votre réponse s\'y affiche ; aucun e-mail n\'est envoyé.</p></div>' +
      '<div class="puces">' + puce('a_traiter', 'À traiter', ouverts.length) + puce('traites', 'Traités', tous.length - ouverts.length) + puce('tous', 'Tous', tous.length) + '</div>' +
      (L.length ? '<div class="msg-liste">' + L.map(function (d) { return carteMessage(d, true); }).join('') + '</div>'
        : '<div class="vide">' + (f === 'a_traiter' ? 'Aucun message à traiter. Tout est à jour.' : 'Aucun message pour le moment.') + '</div>');
  }
  async function chargerVignettes() {
    var boutons = document.querySelectorAll('[data-vignette]');
    for (var i = 0; i < boutons.length; i++) {
      var b = boutons[i], f = b.dataset.format || '';
      if (!/image\/(jpeg|png)/.test(f)) continue;
      try { var u = await api.urlSignee(b.dataset.vignette); b.style.backgroundImage = 'url("' + u + '")'; } catch (e) { /* aperçu facultatif */ }
    }
  }

  // ================================================================== Relances
  function vueRelances() {
    $('#vue').innerHTML = '<div class="titre-vue"><h1>Relances</h1><p>Copiez les adresses en Cci et le texte commun, envoyez, puis notez la relance groupée.</p></div>' +
      ['sans_nouvelles', 'pieces_manquantes', 'ticket_non_paye'].map(function (k) {
        var G = membresGroupe(k), gr = GROUPES[k];
        var mails = Array.from(new Set(G.map(function (e) { return e.mail; }).filter(function (m) { return m && m.indexOf('@') > 0; })));
        return '<div class="groupe"><div class="section"><h2>' + esc(gr.titre) + '</h2><span class="n">' + G.length + '</span></div>' +
          (G.length ? '<div class="bloc"><div class="objet">' + esc(gr.objet) + '</div><div class="mailbox">' + esc(gr.corps()) + '</div>' +
            '<div class="actions" style="margin-top:10px"><button type="button" class="btn sec" data-copier="' + esc(mails.join(', ')) + '" data-msg="' + mails.length + ' adresses copiées">Copier les ' + mails.length + ' adresses (Cci)</button>' +
            '<button type="button" class="btn sec" data-copier="' + esc('Objet : ' + gr.objet + '\n\n' + gr.corps()) + '">Copier le texte</button>' +
            (peutEcrire() ? '<button type="button" class="btn" data-groupe="' + k + '">Relance groupée envoyée</button>' : '') + '</div></div>' +
            '<div class="tb"><table><thead><tr><th></th><th>Structure</th><th>Raison</th><th>Dernière relance</th><th></th></tr></thead><tbody>' +
            G.map(function (e) {
              var R = relanceDe(e);
              return '<tr class="cl" data-fiche="' + e.id + '"><td><i class="pt p-' + e.point + '"></i></td><td><b>' + esc(e.nom) + '</b></td><td>' + esc(k === 'pieces_manquantes' ? e.manq.map(function (m) { return m.t; }).join(', ') : e.raison) + '</td>' +
                '<td>' + (e.derniereRelance ? esc(dateC(e.derniereRelance)) : 'Jamais') + '</td>' +
                '<td>' + (e.mail && peutEcrire() ? '<a class="btn petit lime" href="' + esc(mailto(e.mail, R.objet, R.corps)) + '" data-relancer="' + e.id + '" data-motif="' + R.motif + '" data-objet="' + esc(R.objet) + '">Relancer</a>' : '') + '</td></tr>';
            }).join('') + '</tbody></table></div>'
          : '<div class="vide">Personne dans ce groupe.</div>') + '</div>';
      }).join('');
  }

  // ================================================================== Argent
  function vueArgent() {
    var p = D.p, tva = Number(p.tva), prix = Number(p.prix_ticket_ht);
    var T = E.filter(function (e) { return e.exposant && !e.inactif && !e.prospect; });
    var payes = T.filter(function (e) { return e.x.facture_ticket === 'payee'; }), envoyes = T.filter(function (e) { return e.x.facture_ticket === 'envoyee'; });
    var parCode = {};
    D.options.forEach(function (o) {
      var e = PAR_ID[o.exposant_id]; if (!e || e.inactif) return;
      var c = D.catalogue.find(function (z) { return z.code === o.option_code; }) || {};
      var l = parCode[o.option_code] = parCode[o.option_code] || { libelle: c.libelle || o.option_code, qte: 0, vente: 0, cout: 0, coutConnu: c.cout_ht !== null && c.cout_ht !== undefined };
      l.qte += o.quantite; l.vente += o.quantite * prixOption(o); l.cout += o.quantite * Number(c.cout_ht || 0);
    });
    var L = Object.keys(parCode).map(function (k) { return parCode[k]; });
    var vente = L.reduce(function (t, l) { return t + l.vente; }, 0), cout = L.reduce(function (t, l) { return t + l.cout; }, 0);
    var tickets = T.length * prix, totalHt = tickets + vente;
    $('#vue').innerHTML = '<div class="titre-vue"><h1>Argent</h1><p>Montants HT, TVA ' + Math.round(tva * 100) + ' %. Les factures sont faites dans Pennylane.</p></div>' +
      '<div class="kpis">' +
        '<div class="kpi"><b>' + T.length + ' × ' + eur(prix) + '</b><span>Tickets : ' + eur(tickets) + ' HT</span></div>' +
        '<div class="kpi"><b>' + eur(payes.length * prix) + '</b><span>' + pluriel(payes.length, 'ticket payé', 'tickets payés') + '</span></div>' +
        '<div class="kpi"><b>' + eur(envoyes.length * prix) + '</b><span>' + pluriel(envoyes.length, 'facture envoyée', 'factures envoyées') + ', non payée' + (envoyes.length > 1 ? 's' : '') + '</span></div>' +
        '<div class="kpi"><b>' + eur(vente) + '</b><span>Options vendues · marge ' + eur(vente - cout) + '</span></div>' +
        '<div class="kpi fort"><b>' + eur(totalHt) + '</b><span>Total HT · ' + eur(totalHt * (1 + tva)) + ' TTC</span></div>' +
      '</div>' +
      '<div class="section"><h2>Options commandées</h2></div>' +
      (L.length ? '<div class="tb"><table><thead><tr><th>Option</th><th class="num">Quantité</th><th class="num">Vente HT</th><th class="num">Coût Ainterexpo HT</th><th class="num">Marge</th></tr></thead><tbody>' +
        L.map(function (l) { return '<tr><td>' + esc(l.libelle) + '</td><td class="num">' + l.qte + '</td><td class="num">' + eur(l.vente) + '</td><td class="num">' + (l.coutConnu ? eur(l.cout) : 'à confirmer') + '</td><td class="num">' + eur(l.vente - l.cout) + '</td></tr>'; }).join('') +
        '<tr><td><b>Total</b></td><td></td><td class="num"><b>' + eur(vente) + '</b></td><td class="num"><b>' + eur(cout) + '</b></td><td class="num"><b>' + eur(vente - cout) + '</b></td></tr></tbody></table></div>'
        : '<div class="vide">Aucune option commandée pour le moment.</div>') +
      '<div class="section"><h2>Factures par exposant</h2><span class="n">Pennylane</span></div>' +
      '<div class="actions" style="margin-bottom:10px"><button type="button" class="btn sec" data-export="pennylane-tickets">Export Pennylane : tickets</button><button type="button" class="btn sec" data-export="pennylane-options">Export Pennylane : options</button></div>' +
      (T.length ? '<div class="tb"><table><thead><tr><th></th><th>Exposant</th><th>Ticket</th><th class="num">Options HT</th><th>Facture options</th><th class="num">Total HT</th><th class="num">Total TTC</th></tr></thead><tbody>' +
        T.sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); }).map(function (e) {
          var o = e.opts.reduce(function (t, z) { return t + z.quantite * prixOption(z); }, 0), ht = prix + o;
          return '<tr class="cl" data-fiche="' + e.id + '"><td><i class="pt p-' + e.point + '"></i></td><td><b>' + esc(e.nom) + '</b></td><td>' + esc(FACTURES[e.x.facture_ticket]) + '</td><td class="num">' + eur(o) + '</td><td>' + esc(FACTURES[e.x.facture_options]) + '</td><td class="num">' + eur(ht) + '</td><td class="num">' + eur(ht * (1 + tva)) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="vide">Aucun exposant engagé pour le moment.</div>');
  }

  // ================================================================== Contacts
  function vueContacts() {
    var F = E.filter(function (e) { return !etat.contactsEtape || e.x.etape === etat.contactsEtape; }).sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); });
    var mails = Array.from(new Set(F.map(function (e) { return e.mail; }).filter(function (m) { return m && m.indexOf('@') > 0; })));
    $('#vue').innerHTML = '<div class="titre-vue"><h1>Contacts</h1><p>' + pluriel(E.length, 'structure') + '</p></div>' +
      '<div class="puces"><button type="button" class="puce' + (!etat.contactsEtape ? ' on' : '') + '" data-cetape="">Toutes</button>' +
        Object.keys(ETAPES).map(function (k) { var n = E.filter(function (e) { return e.x.etape === k; }).length; return n ? '<button type="button" class="puce' + (etat.contactsEtape === k ? ' on' : '') + '" data-cetape="' + k + '">' + esc(ETAPES[k]) + ' · ' + n + '</button>' : ''; }).join('') + '</div>' +
      '<div class="actions" style="margin-bottom:10px"><button type="button" class="btn lime" data-copier="' + esc(mails.join(', ')) + '" data-msg="' + mails.length + ' adresses copiées"' + (mails.length ? '' : ' disabled') + '>Copier les ' + mails.length + ' adresses' + (etat.contactsEtape ? ' (' + esc(ETAPES[etat.contactsEtape]) + ')' : '') + '</button></div>' +
      '<div class="tb"><table><thead><tr><th></th><th>Nom</th><th>Type</th><th>Structure</th><th>Responsable</th><th>E-mail</th><th>Téléphone</th><th>Étape</th><th>Dernière relance</th></tr></thead><tbody>' +
      F.map(function (e) {
        var x = e.x;
        return '<tr class="cl" data-fiche="' + e.id + '"><td><i class="pt p-' + e.point + '"></i></td><td><b>' + esc(e.nom) + '</b></td><td>' + esc(TYPES[x.type_contact]) + '</td><td>' + esc(x.raison_sociale || '') + '</td><td>' + esc(x.responsable || '') + '</td><td>' + esc(e.mail) + '</td><td>' + esc(e.tel) + '</td><td>' + esc(ETAPES[x.etape]) + '</td><td>' + (e.derniereRelance ? esc(dateC(e.derniereRelance)) : '·') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  // ================================================================== Offre
  function vueOffre() {
    var A = E.filter(function (e) { return !e.inactif && !e.prospect && e.x.type_contact === 'exposant'; });
    var parEsp = ['jardin', 'foodtruck', 'boutique', 'cocon', 'nd'].map(function (k) {
      var G = A.filter(function (e) { return e.esp === k; });
      if (!G.length && k === 'nd') return '';
      var cats = {}; G.forEach(function (e) { var c = e.x.categorie_offre || 'Non classé'; (cats[c] = cats[c] || []).push(e); });
      var attendues = k === 'jardin' || k === 'foodtruck' ? SALE.concat(['Pâtisserie et douceurs', 'Glaces et desserts frais']) : [];
      attendues.forEach(function (c) { if (!cats[c]) cats[c] = []; });
      var prods = G.reduce(function (t, e) { return t + e.prods.length; }, 0);
      return '<div class="section"><i class="pt" style="border-radius:3px;background:var(--' + k + ')"></i><h2>' + esc(ESPACES[k]) + '</h2><span class="n">' + pluriel(G.length, 'exposant') + ' · ' + pluriel(prods, 'produit') + '</span></div>' +
        '<div class="cats">' + Object.keys(cats).sort(function (a, b) { return cats[b].length - cats[a].length; }).map(function (c) {
          var L = cats[c], double = L.length >= 2 && c !== 'Non classé' && k !== 'boutique';
          return '<div class="cat' + (double ? ' double' : '') + (!L.length ? ' manque' : '') + '"><h3><span>' + esc(c) + '</span><span>' + L.length + '</span></h3>' +
            (L.length ? '<div class="noms">' + L.map(function (e) { return '<button type="button" data-fiche="' + e.id + '"><i class="pt p-' + e.point + '"></i>' + esc(e.nom) + '</button>'; }).join('') + '</div>' : '<span class="histo">Personne pour l\'instant</span>') +
            (double ? '<p class="histo" style="margin:8px 0 0;color:#A85A0E">Doublon possible : vérifier que les spécialités se complètent.</p>' : '') + '</div>';
        }).join('') + '</div>';
    }).join('');
    $('#vue').innerHTML = '<div class="titre-vue"><h1>Offre</h1><p>Ce que le festival propose, par espace et par catégorie. Les cases en pointillés sont des manques, les cases orange des doublons possibles.</p></div>' +
      (A.length ? parEsp : '<div class="vide">Aucun exposant engagé pour le moment. La catégorie d\'offre se règle dans la fiche (Suivi FLORE).</div>');
  }

  // ================================================================== Textes (contenus)
  async function vueTextes() {
    if (!contenus) { $('#vue').innerHTML = '<div class="chargement">Chargement des textes…</div>'; contenus = await q(db.from('contenus').select('*').order('titre')); }
    var refs = contenus.filter(function (t) { return t.statut === 'reference'; }), nos = contenus.filter(function (t) { return t.statut !== 'reference'; });
    if (!peutEcrire()) etat.texte = null;
    var edite = etat.texte === 'nouveau' ? { id: 'nouveau', cle: '', titre: '', texte: '', statut: 'brouillon', visible_exposant: false, version: 0 } : contenus.find(function (t) { return t.id === etat.texte; });
    var ligne = function (t) {
      return '<tr><td><b>' + esc(t.titre) + '</b><div class="histo">' + esc(t.cle) + ' · version ' + t.version + ' · ' + esc(dateH(t.maj_le)) + '</div></td>' +
        '<td><span class="statut ' + t.statut + '">' + esc(STATUTS_TEXTE[t.statut]) + '</span>' + (t.statut === 'publie' ? (t.visible_exposant ? ' <span class="tag vert">Visible exposants</span>' : ' <span class="tag">Masqué</span>') : '') + '</td>' +
        '<td class="actions">' + (!peutEcrire()
          ? '<button type="button" class="btn petit sec" data-texte-voir="' + t.id + '">Lire</button>'
          : t.statut === 'reference'
          ? '<button type="button" class="btn petit sec" data-texte-voir="' + t.id + '">Lire</button><button type="button" class="btn petit lime" data-texte-copie="' + t.id + '">Créer un brouillon à partir de ce texte</button>'
          : '<button type="button" class="btn petit" data-texte-editer="' + t.id + '">Modifier</button>') + '</td></tr>';
    };
    $('#vue').innerHTML = '<div class="titre-vue"><h1>Textes</h1><p>Les textes de FLORE, modifiables sans toucher au code. Seuls les textes publiés et visibles apparaissent dans les Infos pratiques des exposants.</p></div>' +
      (edite ? editeurTexte(edite) : '') +
      '<div class="section"><h2>Nos textes</h2><span class="n">' + nos.length + '</span>' + (peutEcrire() ? '<button type="button" class="btn lime petit" data-texte-editer="nouveau">Nouveau texte</button>' : '') + '</div>' +
      (nos.length ? '<div class="tb"><table><tbody>' + nos.map(ligne).join('') + '</tbody></table></div>' : '<div class="vide">Aucun texte pour le moment. Partez d\'une référence v1 ou créez un nouveau texte.</div>') +
      '<div class="section"><h2>Références v1</h2><span class="n">' + refs.length + ' · bibliothèque, jamais montrée aux exposants</span></div>' +
      (refs.length ? '<div class="tb"><table><tbody>' + refs.map(ligne).join('') + '</tbody></table></div>' : '<div class="vide">Aucune référence importée pour le moment (import prévu par Claude dans claude.ai).</div>') +
      '<div id="lecture-ref"></div>';
    var zone = document.getElementById('t-texte');
    if (zone) zone.addEventListener('input', function () { document.getElementById('t-apercu').innerHTML = MD.rendre(zone.value); });
  }
  function editeurTexte(t) {
    var nouveau = t.id === 'nouveau', lecture = !peutEcrire();
    return '<section class="bloc" style="margin-bottom:14px"><h3>' + (nouveau ? 'Nouveau texte' : 'Modifier « ' + esc(t.titre) + ' »') + ' <small>' + (nouveau ? '' : esc(STATUTS_TEXTE[t.statut]) + ' · version ' + t.version) + '</small></h3>' +
      '<div class="form"><div class="champ"><label for="t-titre">Titre</label><input id="t-titre" value="' + esc(t.titre) + '"></div>' +
      '<div class="champ"><label for="t-cle">Clé (minuscules, chiffres et _)</label><input id="t-cle" value="' + esc(t.cle) + '"' + (nouveau ? '' : ' disabled') + ' placeholder="regles_vente"></div></div>' +
      '<div class="editeur" style="margin-top:10px"><div class="champ"><label for="t-texte">Texte (markdown : # titre, **gras**, - liste, [lien](https://…))</label><textarea id="t-texte" class="edit code">' + esc(t.texte) + '</textarea></div>' +
      '<div class="champ"><label>Aperçu</label><div class="apercu-md md" id="t-apercu">' + MD.rendre(t.texte) + '</div></div></div>' +
      '<label class="case-cocher" style="margin-top:10px"><input type="checkbox" id="t-visible"' + (t.visible_exposant ? ' checked' : '') + '> Visible par les exposants (une fois publié)</label>' +
      (lecture ? '' : '<div class="actions" style="margin-top:12px"><button type="button" class="btn sec" data-texte-sauver="brouillon">Enregistrer en brouillon</button><button type="button" class="btn lime" data-texte-sauver="publie">Publier</button>' +
        '<button type="button" class="lien" data-texte-fermer>Fermer</button>' + (nouveau || !estAdmin() ? '' : '<span id="zone-suppr-texte"><button type="button" class="lien" data-texte-suppr="' + t.id + '" style="color:var(--rouge)">Supprimer</button></span>') + '</div>') +
      '</section>';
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
      contenus = null; vueTextes();
    } catch (e) { toast(erreurTexte(e)); }
  }

  // ================================================================== Exports
  function vueExports() {
    var bloc = function (k, titre, aide) { return '<div class="bloc"><h3>' + esc(titre) + '</h3><p class="histo" style="margin:0 0 10px">' + esc(aide) + '</p><button type="button" class="btn sec" data-export="' + k + '">Télécharger le CSV</button></div>'; };
    $('#vue').innerHTML = '<div class="titre-vue"><h1>Exports</h1><p>Fichiers CSV pour Excel, Numbers ou Pennylane.</p></div><div class="cats">' +
      bloc('options-ainterexpo', 'Options pour Ainterexpo', 'Commande groupée : total par option, puis le détail par exposant.') +
      bloc('pennylane-tickets', 'Pennylane : tickets', 'Facture 1 (janvier) : une ligne par exposant engagé.') +
      bloc('pennylane-options', 'Pennylane : options', 'Facture 2 (après le verrouillage) : une ligne par option commandée.') +
      bloc('badges', 'Badges', 'Une ligne par personne de l\'équipe de chaque exposant.') +
      bloc('parking', 'Parking', 'Véhicules, plaques et créneaux d\'arrivée.') +
      bloc('codes-promo', 'Codes promo Weezevent', 'Nom de l\'exposant et son code, pour vérifier dans Weezevent. Seulement les structures qui ont un code.') +
      bloc('complet', 'Liste complète', 'Toutes les structures et toutes leurs informations.') + '</div>';
  }
  function exporter(k) {
    var engages = E.filter(function (e) { return e.exposant && !e.inactif && !e.prospect; });
    var client = function (x) { return { client: x.raison_sociale || x.nom_affiche, siret: x.siret || '', tva_intracommunautaire: x.tva_intra || '', adresse: x.adresse_facturation || '', ville: x.ville || '', email: x.email || (x.emails_acces || [])[0] || '' }; };
    var tva = Number(D.p.tva) * 100;
    if (k === 'pennylane-tickets') return csv('flore-pennylane-tickets', engages.map(function (e) { return Object.assign(client(e.x), { libelle: 'FLORE 2027 · Emplacement exposant ' + ESPACES[e.esp], quantite: 1, prix_unitaire_ht: D.p.prix_ticket_ht, taux_tva: tva, total_ht: D.p.prix_ticket_ht, etat_facture: FACTURES[e.x.facture_ticket] }); }));
    if (k === 'pennylane-options') { var l = []; engages.forEach(function (e) { e.opts.forEach(function (o) { var c = D.catalogue.find(function (z) { return z.code === o.option_code; }) || {}; l.push(Object.assign(client(e.x), { libelle: 'FLORE 2027 · ' + (c.libelle || o.option_code), quantite: o.quantite, prix_unitaire_ht: prixOption(o), taux_tva: tva, total_ht: o.quantite * prixOption(o), prix_fige: o.prix_ht_fige !== null ? 'oui' : 'non', etat_facture: FACTURES[e.x.facture_options] })); }); }); return csv('flore-pennylane-options', l); }
    if (k === 'options-ainterexpo') {
      var tot = {}, det = [];
      D.options.forEach(function (o) { var e = PAR_ID[o.exposant_id]; if (!e || e.inactif) return; var c = D.catalogue.find(function (z) { return z.code === o.option_code; }) || {};
        tot[o.option_code] = tot[o.option_code] || { exposant: 'TOTAL', emplacement: '', option: c.libelle || o.option_code, quantite: 0 }; tot[o.option_code].quantite += o.quantite;
        det.push({ exposant: e.nom, emplacement: e.x.numero_emplacement || '', option: c.libelle || o.option_code, quantite: o.quantite }); });
      return csv('flore-options-ainterexpo', Object.keys(tot).map(function (c) { return tot[c]; }).concat(det.sort(function (a, b) { return a.exposant.localeCompare(b.exposant, 'fr'); })));
    }
    if (k === 'badges') { var b = []; engages.forEach(function (e) { (e.x.equipe || []).forEach(function (p) { b.push({ exposant: e.nom, prenom: p.prenom || '', nom: p.nom || '' }); }); }); return csv('flore-badges', b); }
    if (k === 'parking') { var pk = []; engages.forEach(function (e) { (e.x.vehicules || []).forEach(function (v) { pk.push({ exposant: e.nom, vehicule: v.type, plaque: v.plaque, arrivee: ARRIVEES[e.x.arrivee] || '', heure_prevue: e.x.heure_arrivee_precise || '', tel_jour_j: e.x.tel_jour_j || '' }); }); }); return csv('flore-parking', pk); }
    if (k === 'codes-promo') return csv('flore-codes-promo', E.filter(function (e) { return e.x.code_promo; }).sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); }).map(function (e) { return { exposant: e.nom, code: e.x.code_promo }; }));
    if (k === 'complet') return csv('flore-structures', E.map(function (e) { var x = Object.assign({}, e.x); x.emails_acces = (x.emails_acces || []).join(', '); x.point_etat = POINTS[e.point]; x.derniere_relance = e.derniereRelance || ''; return x; }));
  }

  // ================================================================== Réglages
  function vueReglages() {
    var p = D.p, ro = estAdmin() ? '' : ' disabled';
    var num = function (id, lab, v, aide) { return '<div class="champ"><label for="' + id + '">' + esc(lab) + '</label><input id="' + id + '" type="number" min="0" step="any" value="' + esc(v === null || v === undefined ? '' : v) + '"' + ro + (aide ? ' placeholder="' + esc(aide) + '"' : '') + '></div>'; };
    $('#vue').innerHTML = '<div class="titre-vue"><h1>Réglages</h1>' + (estAdmin() ? '' : '<p>Lecture seule : seul un admin peut modifier les réglages.</p>') + '</div>' +
      '<section class="bloc" style="margin-bottom:12px"><h3>Annonce pour tous les exposants <small>' + (p.annonce ? 'en ligne depuis le ' + esc(dateH(p.annonce_le)) : 'aucune annonce') + '</small></h3>' +
        '<textarea class="edit" id="r-annonce" maxlength="500"' + ro + ' placeholder="Affichée en haut de l\'espace de tous les exposants">' + esc(p.annonce || '') + '</textarea>' +
        (estAdmin() ? '<div class="actions" style="margin-top:8px"><button type="button" class="btn" data-action="annonce">Publier l\'annonce</button>' + (p.annonce ? '<button type="button" class="lien" data-action="annonce-effacer">Effacer l\'annonce</button>' : '') + '</div>' : '') + '</section>' +
      '<section class="bloc" style="margin-bottom:12px"><h3>Les trois dates <small>heure de Paris, dans l\'ordre</small></h3>' +
        '<p class="histo" style="margin:0 0 10px">Plus d\'envoi ni de validation du dossier : la place est confirmée par le paiement de l\'emplacement. L\'équipe en écriture modifie toujours, à toute date ; Mes demandes reste ouvert.</p><div class="form">' +
        '<div class="champ"><label for="r-d1">1. Paiement de l\'emplacement, à partir du</label><input id="r-d1" type="date" value="' + esc(p.date_paiement_emplacement || '2027-01-01') + '"' + ro + '></div>' +
        '<div class="champ"><label for="r-d2">2. Options et stand définitif figés le</label><input id="r-d2" type="date" value="' + esc(p.date_options_figees || '2027-03-15') + '"' + ro + '></div>' +
        '<div class="champ"><label for="r-d3">3. Fiche modifiable par l\'exposant jusqu\'au (inclus)</label><input id="r-d3" type="date" value="' + esc(p.date_fiche_figee || '2027-03-31') + '"' + ro + '></div>' +
      '</div></section>' +
      '<section class="bloc" style="margin-bottom:12px"><h3>Festival</h3><div class="form">' +
        num('r-prix', 'Prix de l\'emplacement HT', p.prix_ticket_ht) + num('r-tva', 'TVA (0,20 pour 20 %)', p.tva) +
        '<div class="champ"><label for="r-cgv">Lien des CGV exposant</label><input id="r-cgv" type="url" value="' + esc(p.cgv_url || '') + '"' + ro + '></div>' +
        num('r-cap-jardin', 'Places Jardin des Saveurs', p.capacite_jardin, 'à définir') + num('r-cap-boutique', 'Places Boutique Flore', p.capacite_boutique, 'à définir') +
        num('r-cap-foodtruck', 'Places food trucks', p.capacite_foodtruck, 'à définir') + num('r-cap-cocon', 'Places Cocon Flore', p.capacite_cocon, 'à définir') +
        '<div class="champ large"><label for="r-infos">Infos pratiques (horaires, installation)</label><textarea id="r-infos"' + ro + '>' + esc(p.texte_infos_pratiques || '') + '</textarea></div>' +
      '</div><label class="case-cocher" style="margin-top:10px"><input type="checkbox" id="r-panneau"' + (p.panneau_inclus ? ' checked' : '') + ro + '> Panneau au nom de l\'exposant fourni par FLORE</label>' +
        (estAdmin() ? '<div class="actions" style="margin-top:10px"><button type="button" class="btn" data-action="parametres">Enregistrer</button></div>' : '') + '</section>' +
      (SIG ? SIG.blocReglages() : '') +
      '<section class="bloc" style="margin-bottom:12px"><h3>Options exposant <small>une option sans prix reste invisible pour les exposants</small></h3><div class="tb"><table><thead><tr><th>Option</th><th class="num">Prix HT exposant</th><th class="num">Coût HT</th><th>Unité</th><th class="num">Max</th><th>Active</th><th></th></tr></thead><tbody>' +
        D.catalogue.map(function (c) {
          return '<tr><td><input id="o-lib-' + c.code + '" value="' + esc(c.libelle) + '"' + ro + ' style="min-width:220px;padding:6px 8px;border:1px solid var(--trait-fort);border-radius:8px;font:inherit"></td>' +
            '<td class="num"><input id="o-prix-' + c.code + '" type="number" step="0.01" min="0" value="' + (c.prix_ht === null ? '' : c.prix_ht) + '" placeholder="à fixer"' + ro + ' style="width:100px;padding:6px 8px;border:1px solid var(--trait-fort);border-radius:8px;font:inherit"></td>' +
            '<td class="num">' + (c.cout_ht === null ? '·' : eur(c.cout_ht)) + '</td><td>' + esc(c.unite) + '</td>' +
            '<td class="num"><input id="o-max-' + c.code + '" type="number" min="1" max="50" value="' + c.quantite_max + '"' + ro + ' style="width:64px;padding:6px 8px;border:1px solid var(--trait-fort);border-radius:8px;font:inherit"></td>' +
            '<td><input id="o-actif-' + c.code + '" type="checkbox"' + (c.actif ? ' checked' : '') + ro + '></td>' +
            '<td>' + (estAdmin() ? '<button type="button" class="btn petit sec" data-option="' + c.code + '">Enregistrer</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div></section>' +
      '<section class="bloc" style="margin-bottom:12px"><h3>Équipe</h3><p class="histo" style="margin:0">Qui voit quoi se règle dans l\'onglet ' + (estAdmin() ? '<a href="#/acces">Accès</a>' : 'Accès (admin)') + ', rubrique par rubrique.</p></section>' +
      (estAdmin() ? '<section class="bloc"><h3>Après les options figées</h3><p class="histo" style="margin:0 0 10px">Fige le prix de chaque option commandée, pour la facture des options dans Pennylane. À faire une fois, après le ' + esc(jourL(p.date_options_figees || '2027-03-15')) + '.</p><div id="zone-figer"><button type="button" class="btn sec" data-action="figer-demande">Figer les prix des options</button></div></section>' : '');
  }

  // ================================================================== Nouvelle structure
  function vueNouvelle() {
    if (!estAdmin()) { $('#vue').innerHTML = '<div class="vide">Seul un admin peut créer une structure.</div>'; return; }
    var champ = function (id, lab, type) { return '<div class="champ"><label for="' + id + '">' + esc(lab) + '</label><input id="' + id + '"' + (type ? ' type="' + type + '"' : '') + (id === 'n-cat' ? ' list="liste-categories-n"' : '') + '></div>'; };
    $('#vue').innerHTML = '<div class="titre-vue"><h1>Nouvelle structure</h1><p>L\'accès à l\'espace exposant reste fermé : vous l\'ouvrirez depuis la fiche, au bon moment.</p></div>' +
      '<section class="bloc"><div class="form">' + champ('n-nom', 'Nom (structure ou stand)') +
        '<div class="champ"><label for="n-type">Type</label><select id="n-type">' + options(TYPES, 'exposant') + '</select></div>' +
        '<div class="champ"><label for="n-espace">Espace</label><select id="n-espace">' + options({ jardin: ESPACES.jardin, boutique: ESPACES.boutique, foodtruck: ESPACES.foodtruck, cocon: ESPACES.cocon }, '', 'Non défini') + '</select></div>' +
        '<div class="champ"><label for="n-etape">Étape</label><select id="n-etape">' + options(ETAPES, 'prospect') + '</select></div>' +
        champ('n-resp', 'Responsable') + champ('n-email', 'E-mail', 'email') + champ('n-tel', 'Téléphone', 'tel') + champ('n-ville', 'Ville') +
        champ('n-cat', 'Catégorie d\'offre') + champ('n-activite', 'Activité (une phrase)') +
        '<div class="champ large"><label for="n-note">Note interne</label><textarea id="n-note"></textarea></div></div>' +
        '<div class="actions" style="margin-top:12px"><button type="button" class="btn lime" data-action="creer">Créer la structure</button><a class="lien" href="' + lien('accueil') + '">Annuler</a></div></section>' +
      '<datalist id="liste-categories-n">' + CATEGORIES.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>';
  }
  function slugDe(nom) {
    var base = String(nom || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24).replace(/-+$/, '');
    return (base || 'structure') + '-' + Math.random().toString(36).slice(2, 7);
  }

  // ================================================================== Actions
  document.addEventListener('click', async function (ev) {
    if (!actif) return;
    var t = ev.target.closest('button, a, tr.cl, label');
    if (!t) return;
    var ds = t.dataset;

    if (ds.copier !== undefined) { copier(ds.copier, ds.msg); return; }
    if (ds.relancer) { var ids = [ds.relancer]; setTimeout(function () { noterRelance(ids, ds.motif || 'autre', ds.objet); }, 50); return; }
    if (ds.fiche) {
      if (etat.vue === 'accueil' && etat.promo === 'sans') { etat.focusPromo = true; location.hash = lien('structure/' + ds.fiche + '/suivi'); return; }
      location.hash = lien('structure/' + ds.fiche); return;
    }
    if (ds.promoSuivante !== undefined) { etat.focusPromo = true; return; }
    if (ds.cpt) {
      var k = ds.cpt;
      if (k === 'prospect') { etat.etape = etat.etape === 'prospect' ? '' : 'prospect'; etat.cpt = ''; }
      else if (k === 'ouvertes') { etat.acces = etat.acces === 'true' ? '' : 'true'; etat.cpt = ''; }
      else { etat.cpt = etat.cpt === k ? '' : k; }
      vueAccueil(); return;
    }
    if (ds.dossier) { etat.dossier = etat.dossier === ds.dossier ? '' : ds.dossier; vueAccueil(); return; }
    if (ds.cetape !== undefined) { etat.contactsEtape = ds.cetape; vueContacts(); return; }
    if (ds.export) { exporter(ds.export); return; }
    if (ds.groupe) {
      var G = membresGroupe(ds.groupe); if (!G.length) return;
      noterRelance(G.map(function (e) { return e.id; }), ds.groupe, GROUPES[ds.groupe].objet, true); return;
    }
    if (ds.repondre) {
      var rep = val('rep-' + ds.repondre); if (!rep) { toast('Écrivez une réponse.'); return; }
      majMessage(ds.repondre, { reponse: rep }, 'Réponse enregistrée, visible dans son espace'); return;
    }
    if (ds.encours) { majMessage(ds.encours, { statut: 'en_cours' }, 'Message en cours'); return; }
    if (ds.traite) {
      var dm = D.demandes.find(function (x) { return x.id === ds.traite; });
      if (!dm || !String(dm.reponse || '').trim()) { toast('Écrivez une réponse avant de clore ce message.'); return; }
      majMessage(ds.traite, { statut: 'repondue' }, 'Message marqué traité'); return;
    }
    if (ds.rouvrir) { majMessage(ds.rouvrir, { statut: 'recue' }, 'Message remis à traiter'); return; }
    if (ds.messages) { etat.messages = ds.messages; vueMessages(); return; }
    if (ds.clore) {
      ecrire(async function () { var r = await q(db.from('relances').update({ traitee_le: new Date().toISOString() }).eq('id', ds.clore).select('id')); if (!r.length) throw new Error('Vous ne pouvez pas modifier cet exposant.'); }, 'Demande close'); return;
    }
    if (ds.doc) {
      var com = ds.doc === 'a_refaire' ? (window.prompt('Commentaire pour l\'exposant (ce qu\'il doit corriger) :', '') || '') : null;
      if (ds.doc === 'a_refaire' && !com.trim()) { toast('Indiquez ce qu\'il faut refaire.'); return; }
      var patch = { etat: ds.doc }; if (com !== null) patch.commentaire_flore = com.trim(); else patch.commentaire_flore = null;
      ecrire(async function () { var r = await q(db.from('documents').update(patch).eq('id', ds.id).select('id')); if (!r.length) throw new Error('Vous ne pouvez modifier que les structures qui vous sont attribuées.'); }, ds.doc === 'valide' ? 'Document validé' : 'Document à refaire'); return;
    }
    if (ds.voir) { var w = window.open('', '_blank'); try { var u = await api.urlSignee(ds.voir); if (w) w.location = u; else location.href = u; } catch (er) { if (w) w.close(); toast(erreurTexte(er)); } return; }
    if (ds.acces) {
      var e = PAR_ID[etat.fiche]; if (!e) return;
      if (ds.acces === 'ouvrir' && !(e.x.emails_acces || []).length) { toast('Ajoutez d\'abord une adresse de connexion, puis enregistrez-la.'); return; }
      majStructure(e.id, { acces_ouvert: ds.acces === 'ouvrir' }, ds.acces === 'ouvrir' ? 'Accès ouvert : prévenez l\'exposant' : 'Accès fermé'); return;
    }
    if (ds.option) {
      var c = ds.option, prix = val('o-prix-' + c);
      ecrire(function () { return q(db.from('options_catalogue').update({ libelle: val('o-lib-' + c), prix_ht: prix === '' ? null : Number(prix), quantite_max: Number(val('o-max-' + c)) || 1, actif: coche('o-actif-' + c) }).eq('code', c).select('code')); }, 'Option enregistrée'); return;
    }
    if (ds.texteEditer) { etat.texte = ds.texteEditer; vueTextes(); window.scrollTo(0, 0); return; }
    if (ds.texteFermer !== undefined) { etat.texte = null; vueTextes(); return; }
    if (ds.texteSauver) { sauverTexte(ds.texteSauver); return; }
    if (ds.texteVoir) { var tv = contenus.find(function (x) { return x.id === ds.texteVoir; }); document.getElementById('lecture-ref').innerHTML = '<section class="bloc" style="margin-top:14px"><h3>' + esc(tv.titre) + ' <small>' + (tv.statut === 'reference' ? 'référence v1, ' : '') + 'lecture seule</small></h3><div class="md">' + MD.rendre(tv.texte) + '</div></section>'; document.getElementById('lecture-ref').scrollIntoView({ behavior: 'smooth' }); return; }
    if (ds.texteCopie) {
      var ref = contenus.find(function (x) { return x.id === ds.texteCopie; });
      var cle = window.prompt('Clé du nouveau brouillon (minuscules, chiffres et _) :', ref.cle.replace(/_(v1|ref|reference)$/, '') === ref.cle ? ref.cle + '_2027' : ref.cle.replace(/_(v1|ref|reference)$/, ''));
      if (!cle) return;
      try { var r = await q(db.from('contenus').insert({ cle: cle.trim(), titre: ref.titre.replace(/\s*\(v1\)\s*$/i, ''), texte: ref.texte, statut: 'brouillon', visible_exposant: false }).select('id').single()); contenus = null; etat.texte = r.id; toast('Brouillon créé'); vueTextes(); window.scrollTo(0, 0); }
      catch (er) { toast(erreurTexte(er)); } return;
    }
    if (ds.texteSuppr) { confirmerDansPage(t, 'Supprimer ce texte ?', async function () { await q(db.from('contenus').delete().eq('id', ds.texteSuppr)); contenus = null; etat.texte = null; toast('Texte supprimé'); vueTextes(); }); return; }

    var a = ds.action; if (!a) return;
    var f = PAR_ID[etat.fiche];
    if (a === 'fiche-maj') {
      t.disabled = true; rafraichir.espace = true;
      if (!(await ecrire(function () { return api.rpc('fiche_publique_publier', { p_exposant_id: f.id }); }, 'Fiche publique mise à jour'))) t.disabled = false;
      return;
    }
    if (a === 'dossier-corrections') { formCorrections(f); return; }
    if (a === 'dossier-corrections-annuler') { var zc = document.getElementById('dos-zone'); if (zc) zc.innerHTML = ''; return; }
    if (a === 'dossier-corrections-envoyer') {
      var sec = val('dc-section') || 'general', mes = val('dc-message');
      if (!mes) { toast('Écrivez la demande.'); return; }
      t.disabled = true; rafraichir.espace = true;
      var ok = await ecrire(function () {
        return q(db.from('relances').insert({ exposant_id: f.id, motif: 'autre', section: sec, message: mes, objet: mes.slice(0, 300) }));
      }, 'Demande envoyée, visible dans son espace');
      if (!ok) t.disabled = false;
      return;
    }
    if (a === 'adresses') { majStructure(f.id, { emails_acces: [0, 1, 2].map(function (i) { return val('f-mail' + i).toLowerCase(); }).filter(Boolean) }, 'Adresses enregistrées'); return; }
    if (a === 'suivi') {
      var coul = val('f-couleur');
      majStructure(f.id, { etape: val('f-etape'), type_contact: val('f-type'), espace: val('f-espace') || null, membre_comite: val('f-comite') || null,
        facture_ticket: val('f-ticket'), facture_options: val('f-fopt'), couleur_forcee: !!coul, couleur_conformite: coul || null,
        categorie_offre: val('f-cat') || null, activite: val('f-activite') || null, note_interne: val('f-note') || null }, 'Suivi enregistré'); return;
    }
    if (a === 'coordonnees') {
      majStructure(f.id, { nom_affiche: val('f-nom') || null, responsable: val('f-resp') || null, email: val('f-email') || null, telephone: val('f-tel') || null, ville: val('f-ville') || null,
        site: val('f-site') || null, instagram: val('f-insta') || null, raison_sociale: val('f-rs') || null, siret: val('f-siret') || null, tva_intra: val('f-tva') || null, adresse_facturation: val('f-adr') || null }, 'Coordonnées enregistrées'); return;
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
        await api.envoyerFichier(chemin, prep.blob, prep.type, function (x) { zm.textContent = 'Envoi : ' + Math.round(x * 100) + '\u00a0%'; });
        await q(db.from('documents').insert({ exposant_id: f.id, type: typeDoc, chemin: chemin, nom_original: fic.name, taille: prep.blob.size, format: prep.type, etat: 'recu' }));
        toast(prep.apres < prep.avant ? 'Pièce envoyée (' + window.FLORE_FICHIERS.mo(prep.avant) + ' → ' + window.FLORE_FICHIERS.mo(prep.apres) + ')' : prep.lourd ? 'PDF envoyé tel quel (' + window.FLORE_FICHIERS.mo(prep.apres) + ')' : 'Pièce envoyée');
        await rafraichir();
      } catch (er) {
        if (chemin) { try { await api.supprimerFichier(chemin); } catch (e3) { /* rien */ } }
        toast(erreurTexte(er)); t.disabled = false; zm.textContent = '';
      }
      return;
    }
    if (a === 'code-promo') {
      var code = codePromoNorm(val('f-code')), note = val('f-code-note');
      if (code && !(CODE_PROMO.test(code) && code.length >= 3 && code.length <= 30)) { toast('Code promo invalide : lettres sans accent, chiffres et tiret, de 3 à 30 caractères.'); return; }
      if (code && E.some(function (o) { return o.id !== f.id && o.x.code_promo === code; })) { toast('Ce code promo est déjà attribué à une autre structure.'); return; }
      if (!code && note) { toast('Indiquez le code promo, ou videz aussi la note.'); return; }
      majStructure(f.id, { code_promo: code || null, code_promo_note: note || null }, code ? 'Code promo enregistré, visible dans son espace' : 'Code promo retiré'); return;
    }
    if (a === 'code-promo-effacer') { majStructure(f.id, { code_promo: null, code_promo_note: null }, 'Code promo retiré'); return; }
    if (a === 'message') { majStructure(f.id, { message_flore: val('f-message') || null }, 'Message publié'); return; }
    if (a === 'message-effacer') { majStructure(f.id, { message_flore: null }, 'Message effacé'); return; }
    if (a === 'supprimer-demande') {
      confirmerDansPage(t, 'Supprimer définitivement ' + f.nom + ', ses produits, ses demandes et ses documents ?', async function () {
        var chemins = f.docs.map(function (d) { return d.chemin; });
        if (chemins.length) { try { await db.storage.from(C.bucket).remove(chemins); } catch (er) { /* fichiers déjà retirés */ } }
        await q(db.from('exposants').delete().eq('id', f.id));
        toast('Structure supprimée'); await charger(); location.hash = lien(etat.retour || 'accueil');
      }); return;
    }
    if (a === 'annonce') { ecrire(function () { return q(db.from('parametres').update({ annonce: val('r-annonce') || null }).eq('id', true).select('id')); }, 'Annonce publiée'); return; }
    if (a === 'annonce-effacer') { ecrire(function () { return q(db.from('parametres').update({ annonce: null }).eq('id', true).select('id')); }, 'Annonce effacée'); return; }
    if (a === 'parametres') {
      var ent = function (id) { var v = val(id); return v === '' ? null : Number(v); };
      var d1 = val('r-d1'), d2 = val('r-d2'), d3 = val('r-d3');
      if (!d1 || !d2 || !d3) { toast('Renseignez les trois dates.'); return; }
      if (!(d1 <= d2 && d2 <= d3)) { toast('Les trois dates doivent se suivre : paiement, puis options figées, puis fiche figée.'); return; }
      // date_verrouillage est recopiée par la base depuis la date des options figées
      ecrire(function () { return q(db.from('parametres').update({ date_paiement_emplacement: d1, date_options_figees: d2, date_fiche_figee: d3, prix_ticket_ht: Number(val('r-prix')), tva: Number(val('r-tva')), cgv_url: val('r-cgv') || null,
        capacite_jardin: ent('r-cap-jardin'), capacite_boutique: ent('r-cap-boutique'), capacite_foodtruck: ent('r-cap-foodtruck'), capacite_cocon: ent('r-cap-cocon'),
        texte_infos_pratiques: val('r-infos') || null, panneau_inclus: coche('r-panneau') }).eq('id', true).select('id')); }, 'Réglages enregistrés'); return;
    }
    if (a === 'figer-demande') { confirmerDansPage(t, 'Figer maintenant le prix de toutes les options commandées ?', async function () { var n = await api.rpc('figer_prix_options'); toast(n + ' option(s) figée(s)'); await rafraichir(); }); return; }
    if (a === 'creer') {
      var nom = val('n-nom'); if (!nom) { toast('Indiquez au moins un nom.'); return; }
      try {
        var r2 = await q(db.from('exposants').insert({ slug: slugDe(nom), nom_affiche: nom, type_contact: val('n-type'), espace: val('n-espace') || null, etape: val('n-etape'),
          responsable: val('n-resp') || null, email: val('n-email') || null, telephone: val('n-tel') || null, ville: val('n-ville') || null,
          categorie_offre: val('n-cat') || null, activite: val('n-activite') || null, note_interne: val('n-note') || null }).select('id').single());
        toast('Structure créée'); await charger(); location.hash = lien('structure/' + r2.id + '/suivi');
      } catch (er) { toast(erreurTexte(er)); }
    }
  });
  document.addEventListener('change', function (ev) {
    if (!actif) return;
    var t = ev.target;
    if (t.dataset && t.dataset.filtre) { etat[t.dataset.filtre] = t.value; if (t.dataset.filtre === 'etape') etat.cpt = ''; vueAccueil(); }
    if (t.id === 'inactifs') { etat.inactifs = t.checked; vueAccueil(); }
    if (t.dataset && t.dataset.ficheSite) {
      // Publier prend l'instantané de la fiche (la base vérifie les droits et le nom affiché) ; retirer le garde
      var on = t.checked, idF = t.dataset.ficheSite; rafraichir.espace = true;
      ecrire(function () { return api.rpc(on ? 'fiche_publique_publier' : 'fiche_publique_retirer', { p_exposant_id: idF }); },
        on ? 'Fiche publiée sur le site FLORE' : 'Fiche retirée du site FLORE').then(function (ok) { if (!ok) t.checked = !on; });
    }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape' || !actif) return;
    if (etat.vue === 'structure' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) location.hash = lien(etat.retour || 'accueil');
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

  // ================================================================== Pastille : messages non traités
  // La table demandes n'est pas publiée en temps réel (supabase_realtime) : relecture toutes les 60 s, au retour
  // sur la page, et abonnement temps réel prêt (il prendra le relais sans changement si la table est publiée).
  var veille = { n: null, minuterie: null, canal: null, delai: null };
  function publier(n) {
    var avant = veille.n;
    veille.n = n;
    if (window.QG && window.QG.pastille) window.QG.pastille('exposants', n, n ? pluriel(n, 'message', 'messages') + ' d\'exposant à traiter' : '');
    try { document.dispatchEvent(new CustomEvent('qg:messages-exposants', { detail: { n: n } })); } catch (e) { /* navigateur ancien */ }
    // Un message arrive pendant qu'on regarde l'onglet : on relit, sauf si l'on est en train d'écrire
    if (actif && D && avant !== null && n !== avant && n !== D.demandes.filter(nonTraite).length) {
      var el = document.activeElement, ecrit = el && /INPUT|TEXTAREA|SELECT/.test(el.tagName);
      if (ecrit) toast('Nouveau message d\'exposant : il apparaîtra à la prochaine actualisation.');
      else rafraichir();
    }
  }
  async function compterMessages() {
    if (!db || document.hidden) return;
    try {
      var r = await db.from('demandes').select('id').neq('statut', 'repondue');
      if (!r.error && Array.isArray(r.data)) publier(r.data.length);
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
      lireHash(reste);
      if (!D) {
        majOnglets();
        $('#vue').innerHTML = '<div class="chargement">Chargement du tableau de bord…</div>';
        try { await charger(); }
        catch (e) { $('#vue').innerHTML = '<div class="vide">' + esc(erreurTexte(e)) + ' <button type="button" class="btn" onclick="location.reload()">Réessayer</button></div>'; return; }
        if (!actif) return;
      }
      rendre();
    },
    quitter: function () { actif = false; },
    // Appelé par le QG à la connexion (onglet visible) : la pastille vit même quand l'onglet n'est pas ouvert
    demarrer: function () { if (db) demarrerVeille(); },
    messagesATraiter: function () { return veille.n; },
    reinitialiser: function () {
      arreterVeille(); veille.n = null;
      if (window.QG && window.QG.pastille) window.QG.pastille('exposants', 0, '');
      actif = false; D = null; E = []; PAR_ID = {}; contenus = null; etat = JSON.parse(ETAT_INITIAL);
      if (SIG) SIG.reinitialiser();
    }
  };
})();
