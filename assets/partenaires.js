// FLORE 2027 · QG · Partenaires (vue native)
// Vue d'ensemble (20/12/2026) : les partenaires signés en cartes (état en une phrase, prochaine action, livrables et argent
// en jauges, dernier échange), les négociations en bande discrète, les propositions en pistes repliées ; rien n'est
// écrit pour les classer, tout vient du statut en base. Un onglet par partenaire signé (généré depuis la base, aucun nom
// ici) : synthèse lisible en trois secondes, mise en place du jour J, conférences, livrables, documents, espace, infos.
// Argent : le BP 2027 fait foi (table budget_lignes, lisible avec la rubrique compta). Le montant d'un partenaire est sa
// ligne de recette (partenaires.donnees.ligne_bp, ou budget_lignes.donnees.partenaire = slug) : prévu = pu_ht × q_objectif,
// reçu = deja. Les dépenses d'une activation sont les lignes de dépense du BP dont la catégorie est
// partenaires.donnees.categorie_activation, face à l'enveloppe du contrat (donnees.enveloppe_activation).
// Pas de catégorie : pas de bloc activation. Lecture seule ici : le BP se modifie dans l'outil BP.
// Ce qu'aucune table ne couvre est rangé dans outils_docs de l'outil « partenaires » :
//   chemin « mise_en_place » : un élément à prévoir pour le jour J (doc_id = id de l'élément)
//   chemin « conferences »   : une conférence portée par un partenaire
// Chaque document porte donnees.partenaire = id du partenaire. La base décide (RLS) : aucune donnée dans ce fichier.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var $ = function (s) { return document.querySelector(s); };

  var PALIERS = { majeur: 'Majeur', officiel: 'Officiel', digital: 'Digital', media: 'Média', caution: 'Caution', institution: 'Institution', autre: 'Autre' };
  var ORDRE_PALIER = ['majeur', 'officiel', 'digital', 'media', 'caution', 'institution', 'autre'];
  var STATUTS = { prospect: 'Prospect', proposition: 'Proposition envoyée', negociation: 'En négociation', signe: 'Signé', decline: 'Décliné', annule: 'Annulé' };
  var TYPES_DOC = { proposition: 'Proposition', contrat: 'Contrat', convention: 'Convention', dossier: 'Dossier', facture: 'Facture', autre: 'Document' };
  var STATUTS_DOC = { brouillon: 'Brouillon', envoye: 'Envoyé', signe: 'Signé', archive: 'Archivé' };

  // Rangement dans outils_docs (même format que claude-compat.js : une ligne par document, donnees = objet simple)
  var OUTIL = 'partenaires';
  var CH = { mep: 'mise_en_place', conf: 'conferences' };
  var CAT_MEP = { stand: 'Stand', materiel: 'Matériel', logos: 'Logos et visuels', supports: 'Supports', conferences: 'Conférences', horaires: 'Horaires et accès', autre: 'Autre' };
  var ETATS_MEP = { a_faire: 'À faire', en_cours: 'En cours', fait: 'Fait' };
  var TAG_MEP = { a_faire: '', en_cours: 'type', fait: 'vert' };
  var ETATS_CONF = { a_confirmer: 'À confirmer', confirme: 'Confirmée', annule: 'Annulée' };
  var TAG_CONF = { a_confirmer: 'manque', confirme: 'vert', annule: 'rouge' };
  // Liste type proposée quand la mise en place d'un partenaire est vide (générique, à ajuster)
  var LISTE_TYPE = [
    ['stand', 'Emplacement et surface du stand'], ['stand', 'Montage et démontage du stand'],
    ['materiel', 'Électricité et branchements'], ['materiel', 'Mobilier : tables, chaises, présentoirs'],
    ['logos', 'Logos en haute définition reçus'], ['logos', 'Logo sur le plan et la signalétique'],
    ['supports', 'Kakémonos et banderoles'], ['supports', 'Échantillons et objets distribués'],
    ['conferences', 'Créneaux et intervenants des conférences'],
    ['horaires', 'Horaires de montage, d\'ouverture et de démontage'], ['horaires', 'Badges et accès des véhicules']
  ];
  // Échéances du contrat (partenaires.donnees.echeances : date, quoi, sens, article, montant_ht facultatif)
  var SENS = { encaissement: 'Encaissement', flore: 'À faire par FLORE', partenaire: 'À faire par le partenaire', info: 'Info' };
  var TAG_SENS = { encaissement: 'vert', flore: 'type', partenaire: 'manque', info: '' };
  var ONGLETS = ['synthese', 'mise-en-place', 'conferences', 'livrables', 'documents', 'chiffrage', 'espace', 'infos'];
  // Onglet Chiffrage : module à part (assets/chiffrage.js, QG_CHIFFRAGE), montré seulement à qui lit les coûts (partenaires sans cible)
  function chf() { var m = window.QG_CHIFFRAGE; return m && m.visible() ? m : null; }

  var vue = { ouverte: false, desabonner: [], slug: null, onglet: 'synthese', doc: null, version: null, form: null, aRelire: false, repli: {},
    // Prospection : recherche, filtres, étape choisie, cartes affichées par colonne, fiche ouverte dans le panneau
    proQ: '', proFam: '', proCanal: '', proDue: false, proEtape: '', proLim: {}, proFiche: null, proPanneau: false, proPousse: false };
  var dejaLu = false;
  var D = { partenaires: [], docs: [], livrables: [], versions: {}, mep: [], conf: [], bp: [], bpOk: false, stockage: true, signes: [], signesOk: false, invites: [] };
  // Contrats et pièces signées : table association_docs (colonne partenaire_id), fichiers dans le bucket privé « association ».
  // Module partagé facultatif (lister, urlApercu, envoyer) : utilisé s'il est chargé, sinon accès direct équivalent.
  var BUCKET = 'association';
  function modDocs() { return window.FLORE_DOCUMENTS || window.FLORE_DOCS || null; }

  var fmt = function (n) { return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(n || 0)); };
  var euros = function (n) { return n === null || n === undefined || n === '' ? '' : fmt(n) + ' € HT'; };
  var jour = function (t) { if (!t) return ''; var d = new Date(t); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
  function aujourdhui() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dateCourte(s) { if (!s) return ''; return new Date(s + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function nomMois(m) { return new Date(m + '-01T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); }
  function finMois(m) { var a = Number(m.slice(0, 4)), n = Number(m.slice(5, 7)); var d = new Date(a, n, 0); return m + '-' + String(d.getDate()).padStart(2, '0'); }
  function dansJours(n) { var d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function norm(x) { return String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function prevuLigne(l) { return (Number(l.pu_ht) || 0) * (Number(l.q_objectif) || 0); }
  // Ligne de recette du BP reliée au partenaire
  function ligneBp(p) {
    if (!D.bpOk) return null;
    var code = (p.donnees || {}).ligne_bp;
    return (code && D.bp.find(function (l) { return l.code === code; })) ||
      D.bp.find(function (l) { return l.bloc === 'Recette' && (l.donnees || {}).partenaire === p.slug; }) || null;
  }
  // Argent d'un partenaire : le BP fait foi ; la fiche ne sert que si le BP n'est pas lisible ou pas relié
  function argent(p) {
    var l = ligneBp(p), fiche = Number(p.montant_ht || 0);
    if (l) {
      var prevu = prevuLigne(l), recu = Number(l.deja) || 0;
      return { bp: true, code: l.code, prevu: prevu, recu: recu, reste: Math.max(0, prevu - recu), fiche: fiche, ecart: Math.abs(fiche - prevu) >= 0.5 };
    }
    return { bp: false, code: null, prevu: fiche, recu: null, reste: null, fiche: fiche, ecart: false };
  }
  // Un partenaire sans montant (média, caution…) n'entre pas dans les totaux du sponsoring
  function finance(p) { return argent(p).prevu > 0; }
  // Activation : lignes de dépense du BP de la catégorie donnée par la fiche, face à l'enveloppe du contrat
  function categorieActiv(p) { return String((p.donnees || {}).categorie_activation || '').trim(); }
  function activation(p) {
    var cat = norm(categorieActiv(p));
    var L = cat ? D.bp.filter(function (l) { return l.bloc !== 'Recette' && norm(l.categorie) === cat; }) : [];
    var env = Number((p.donnees || {}).enveloppe_activation); env = env > 0 ? env : null;
    var total = L.reduce(function (a, l) { return a + prevuLigne(l); }, 0), paye = L.reduce(function (a, l) { return a + (Number(l.deja) || 0); }, 0);
    return { lignes: L, env: env, total: total, paye: paye, reste: env !== null ? env - total : null };
  }
  // État de chaque échéance du contrat : fait (fait: true), reçue (le cumul « deja » du BP couvre les encaissements
  // dans l'ordre des dates), en retard (encaissement non couvert dont la date est passée), passée, à venir
  function etatsContrat(p) {
    var a = argent(p), t = aujourdhui(), cumul = 0, res = new Map();
    echContrat(p).forEach(function (e) {
      var etat;
      if (e.sens === 'encaissement') {
        if (e.montant_ht !== undefined && e.montant_ht !== null && e.montant_ht !== '') cumul += Number(e.montant_ht) || 0;
        else cumul = Math.max(cumul, a.prevu);
        if (e.fait) etat = 'recu';
        else if (a.recu !== null && cumul > 0 && a.recu >= cumul - 0.5) etat = 'recu';
        else etat = e.date < t ? (a.recu !== null ? 'retard' : 'passee') : 'avenir';
      } else etat = e.fait ? 'fait' : (e.date < t ? (e.sens === 'flore' ? 'retard' : 'passee') : 'avenir');
      res.set(e, etat);
    });
    return res;
  }
  function formule(p) { return p.formule || PALIERS[p.palier] || ''; }
  function echContrat(p) {
    var L = ((p.donnees || {}).echeances || []).filter(function (e) { return e && /^\d{4}-\d{2}-\d{2}$/.test(e.date || ''); });
    return L.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  function nouvelId(prefixe) { return prefixe + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }

  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(niveau, slug) {
    var m = moi(); if (m.admin) return true;
    return (m.acces || []).some(function (a) {
      return a.rubrique === 'partenaires' && (a.cible === null || a.cible === slug) && (niveau === 'lecture' || a.niveau === 'ecriture');
    });
  }
  // outils_docs suit les droits de l'outil « partenaires » (toute la rubrique) : même règle que droits.outils_permis
  function ecrOutil() { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === 'partenaires' && !a.cible && a.niveau === 'ecriture'; }); }
  function voit(r) { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === r; }); }
  function voitCompta() { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === 'compta'; }); }
  function visible() { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === 'partenaires'; }); }
  function erreurTexte(e) {
    var m = (e && e.message) || '';
    if (e && e.conflit) return m;
    if ((e && e.code === '23503') || /outils_docs_outil_fkey|foreign key/i.test(m)) return 'Rangement pas encore ouvert dans la base : l\'outil « partenaires » doit y être créé.';
    if (/row-level security|permission|42501/i.test(m) || (e && e.code === '42501')) return 'Modification refusée : accès en lecture seule.';
    if (/fetch|network|load failed/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau et réessayez.';
    return 'Opération impossible pour l\'instant.';
  }
  function lien(slug, suite) { return '/partenaires/fiches' + (slug ? '/' + slug + (suite ? '/' + suite : '') : ''); }
  function partenaire(id) { return D.partenaires.find(function (x) { return x.id === id; }); }
  function de(liste, pid) { return liste.filter(function (x) { return x.donnees.partenaire === pid; }); }

  // ================================================================== Lecture
  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('partenaires').select('*').order('ordre'),
      c.from('partenaires_docs').select('id,partenaire_id,type,titre,statut,version,maj_le,maj_par,partage').order('maj_le', { ascending: false }),
      c.from('livrables').select('id,partenaire_id,code,article,libelle,categorie,mois,echeance,statut,source,note,donnees,ordre').order('ordre')
    ]);
    r.forEach(function (x) { if (x.error) throw x.error; });
    D.partenaires = r[0].data; D.docs = r[1].data; D.livrables = r[2].data;
    var s = await Promise.all([
      c.from('outils_docs').select('doc_id,chemin,donnees,version').eq('outil', OUTIL).in('chemin', [CH.mep, CH.conf]),
      // Le BP 2027 fait foi : recettes des partenaires et dépenses des activations (lisible avec la rubrique compta)
      voitCompta() ? c.from('budget_lignes').select('code,bloc,categorie,poste,pu_ht,q_objectif,deja,donnees,ordre').order('ordre') : Promise.resolve({ data: null, error: { code: 'compta' } })
    ]);
    D.stockage = !s[0].error;
    var docs = (s[0].data || []).map(function (x) { x.donnees = x.donnees || {}; return x; });
    D.mep = docs.filter(function (x) { return x.chemin === CH.mep; });
    D.conf = docs.filter(function (x) { return x.chemin === CH.conf; });
    D.bpOk = !s[1].error; D.bp = D.bpOk ? (s[1].data || []) : [];
    // Invitations reliées à un partenaire (rubrique invitations)
    if (voit('invitations')) {
      var iv = await c.from('invites').select('id,partenaire_id,places,confirme').not('partenaire_id', 'is', null);
      D.invites = iv.error ? [] : (iv.data || []);
    } else D.invites = [];
    // Pack Digital : demandes venues de la page /partenaires/ du site (lecture partenaires) et interrupteur de l'offre
    var pd = await Promise.all([
      c.from('partenaires_digital').select('*').order('cree_le', { ascending: false }),
      c.from('parametres').select('pack_digital_ouvert').limit(1)
    ]);
    D.digital = pd[0].error ? [] : (pd[0].data || []);
    // Espace partenaire : fil d'échanges (migration espace_partenaire), lu avec la rubrique partenaires
    var pm = await c.from('partenaires_messages').select('id,partenaire_id,auteur,auteur_email,texte,lu_flore_le,lu_partenaire_le,cree_le').order('cree_le');
    D.messages = pm.error ? [] : (pm.data || []);
    if (window.QG && window.QG.pastille) { var nl = nonLus(); window.QG.pastille('partenaires', nl, nl > 1 ? nl + ' messages de partenaires à lire' : 'Un message de partenaire à lire'); }
    D.digitalOuvert = !pd[1].error && pd[1].data && pd[1].data[0] ? !!pd[1].data[0].pack_digital_ouvert : false;
    sousMenu();
    await lireSignes();
  }
  // Défensif : table absente (PGRST205), colonne absente ou droits manquants → bloc vide, l'écran continue
  async function lireSignes() {
    try {
      var r = await api.client.from('association_docs').select('id,partenaire_id,categorie,titre,date_doc,statut,chemin,type_mime,note,maj_le,maj_par,partage')
        .not('partenaire_id', 'is', null).order('date_doc', { ascending: false, nullsFirst: false });
      if (r.error) throw r.error;
      D.signes = r.data || []; D.signesOk = true;
    } catch (e) { D.signes = []; D.signesOk = false; }
  }
  async function urlSignee(d) {
    var m = modDocs();
    if (m && m.urlApercu) { var u = await m.urlApercu(d.chemin); return typeof u === 'string' ? u : (u && (u.signedUrl || u.url)) || ''; }
    var r = await api.client.storage.from(BUCKET).createSignedUrl(d.chemin, 600);
    if (r.error) throw r.error; return r.data.signedUrl;
  }
  async function envoyerPdf(p, fichier, meta) {
    var m = modDocs();
    if (m && m.envoyer) return m.envoyer(fichier, Object.assign({ categorie: 'contrat', partenaire_id: p.id }, meta));
    var nom = (p.slug + '-' + Date.now().toString(36) + '-' + (fichier.name || 'document').replace(/\.pdf$/i, '').normalize('NFD').replace(/[^A-Za-z0-9._-]+/g, '-').slice(0, 60)).replace(/-+/g, '-') + '.pdf';
    var chemin = 'contrat/' + nom;
    var u = await api.client.storage.from(BUCKET).upload(chemin, fichier, { contentType: 'application/pdf', upsert: false });
    if (u.error) throw u.error;
    var r = await api.client.from('association_docs').insert(Object.assign({ categorie: 'contrat', statut: 'valide', chemin: chemin, type_mime: 'application/pdf', partenaire_id: p.id }, meta)).select('id');
    if (r.error) { try { await api.client.storage.from(BUCKET).remove([chemin]); } catch (e) { /* rien */ } throw r.error; }
  }
  async function lireHtml(id) {
    var r = await api.client.from('partenaires_docs').select('html,version').eq('id', id).maybeSingle();
    if (r.error) throw r.error; return r.data;
  }
  async function lireVersions(id) {
    var r = await api.client.from('partenaires_docs_versions').select('id,version,titre,statut,maj_le,maj_par').eq('doc_id', id).order('version', { ascending: false });
    if (r.error) throw r.error; D.versions[id] = r.data; return r.data;
  }
  // Un formulaire ouvert n'est jamais effacé par une mise à jour en direct : on relira à sa fermeture
  function relireMaintenant() { lire().then(rendre).catch(function () {}); }
  function ecouter() {
    var c = api.client, m = null;
    // Une saisie en cours (formulaire, ou champ du panneau de fiche) n'est jamais effacée : on relira après
    var enSaisie = function () { var a = document.activeElement; return !!(a && a.closest && a.closest('.ui-panneau') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
    var relire = function () { clearTimeout(m); m = setTimeout(function () { if (vue.form || enSaisie()) { vue.aRelire = true; return; } relireMaintenant(); }, 400); };
    ['partenaires', 'partenaires_docs', 'livrables', 'outils_docs', 'association_docs', 'budget_lignes', 'partenaires_digital', 'partenaires_messages'].forEach(function (t) {
      var f = { event: '*', schema: 'public', table: t }; if (t === 'outils_docs') f.filter = 'outil=eq.' + OUTIL;
      var ch = c.channel('qg-part-' + t + '-' + Math.random().toString(36).slice(2)).on('postgres_changes', f, relire).subscribe();
      vue.desabonner.push(function () { try { c.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    });
  }

  // ================================================================== Calculs
  function signes(pid) { return D.signes.filter(function (d) { return d.partenaire_id === pid; }); }
  function compteLiv(pid) {
    var l = D.livrables.filter(function (x) { return x.partenaire_id === pid && x.statut !== 'sans_objet'; });
    return { fait: l.filter(function (x) { return x.statut === 'fait'; }).length, total: l.length };
  }
  function compteMep(pid) {
    var l = de(D.mep, pid), t = aujourdhui();
    return { fait: l.filter(function (x) { return x.donnees.etat === 'fait'; }).length, cours: l.filter(function (x) { return x.donnees.etat === 'en_cours'; }).length, total: l.length,
      retard: l.filter(function (x) { return x.donnees.etat !== 'fait' && x.donnees.echeance && x.donnees.echeance < t; }).length };
  }
  // ================================================================== Rendu
  function depuisHash() {
    var p = FLORE_ROUTE.hash().replace(/^#\/partenaires\/fiches\/?/, '').split('/');
    vue.prosp = p[0] === 'prospection'; vue.digital = p[0] === 'pack-digital';
    vue.proFiche = vue.prosp && p[1] ? decodeURIComponent(p[1]) : null;
    if (vue.prosp || vue.digital) p = [''];
    vue.slug = p[0] || null; vue.doc = null;
    if (!p[1]) vue.onglet = 'synthese';
    else if (ONGLETS.indexOf(p[1]) >= 0) vue.onglet = p[1];
    else { vue.onglet = 'documents'; vue.doc = p[1]; }
  }
  function rendre() {
    if (!vue.ouverte) return;
    depuisHash();
    var z = $('#part-vue'); if (!z) return;
    var p = vue.slug && D.partenaires.find(function (x) { return x.slug === vue.slug; });
    // Un champ de l'écran qui a le focus (recherche, filtre, bouton) le garde après une mise à jour en direct
    var actif = document.activeElement, idActif = actif && actif.id && z.contains(actif) ? actif.id : null;
    var sel = idActif && actif.setSelectionRange && actif.type === 'search' ? [actif.selectionStart, actif.selectionEnd] : null;
    z.innerHTML = navigation(p) + (vue.digital ? packDigital() : vue.prosp ? prospection() : p ? fiche(p) : (vue.slug ? '<div class="vide">Ce partenaire n\'existe pas ou n\'est pas ouvert avec vos accès.</div>' : globale()));
    if (idActif) { var x0 = document.getElementById(idActif); if (x0) { x0.focus({ preventScroll: true }); if (sel) try { x0.setSelectionRange(sel[0], sel[1]); } catch (e) { /* rien */ } } }
    if (vue.prosp) majFicheProspect();
    else if (vue.proPanneau && window.FLORE_UI) { vue.proPanneau = false; window.FLORE_UI.panneau.fermer(); }
    if (p && vue.onglet === 'documents') { afficherDoc(p); afficherSigne(); }
    if (p && vue.onglet === 'chiffrage' && chf()) chf().apres(p);
    // Barres d'onglets défilantes (téléphone) : l'onglet actif reste visible
    ['.part-nav', '.part-tete .bascule'].forEach(function (sel) {
      var b = z.querySelector(sel), x = b && b.querySelector('[aria-current="page"]');
      if (x && b.scrollWidth > b.clientWidth) b.scrollLeft = Math.max(0, x.offsetLeft - b.offsetLeft - 24);
    });
    var f = z.querySelector('form.part-form [name="libelle"], form.part-form [name="titre"]');
    if (f && vue.form && vue.form.focus) { f.focus(); vue.form.focus = false; }
  }
  // Barre d'onglets : vue d'ensemble, puis un onglet par partenaire visible (même ordre que la barre latérale)
  function navigation(p) {
    return '<nav class="part-nav" aria-label="Partenaires">' +
      '<a href="' + lien() + '"' + (!p && !vue.slug && !vue.prosp && !vue.digital ? ' aria-current="page"' : '') + '>Vue d\'ensemble</a>' +
      '<a href="' + lien('prospection') + '"' + (vue.prosp ? ' aria-current="page"' : '') + '>Prospection' + (nbARelancer() ? ' <span class="pro-nb">' + nbARelancer() + '</span>' : '') + '</a>' +
      '<a href="' + lien('pack-digital') + '"' + (vue.digital ? ' aria-current="page"' : '') + '>Pack Digital' + (nbDigital() ? ' <span class="pro-nb">' + nbDigital() + '</span>' : '') + '</a>' +
      parPalier().map(function (x) {
        return '<a href="' + lien(x.slug) + '"' + (p && p.id === x.id ? ' aria-current="page"' : '') + '><i class="part-pt" style="background:' + esc(x.couleur || '#15395B') + '"></i>' + esc(x.nom) + '</a>';
      }).join('') + '</nav>';
  }
  // ================================================================== Où en est-on (calculé à l'affichage, rien n'est écrit)
  // Journal des échanges : partenaires.note (interne, jamais visible du partenaire), une ligne par échange
  // « JJ/MM/AAAA : texte », heure facultative entre parenthèses, « JJ/MM/AAAA au JJ/MM/AAAA : » pour une période.
  // Si la ligne la plus récente dit « Réponse attendue » (ou « attend sa réponse »), la balle est chez le partenaire,
  // jusqu'à une ligne plus récente du journal ou un message du partenaire dans son espace. Une réponse automatique
  // (absence, congés) ne lève pas l'attente : elle s'affiche avec elle.
  var RE_LIGNE = /^\s*(\d{2})\/(\d{2})\/(\d{4})(?:\s*\(([^)]*)\))?(?:\s+au\s+(\d{2})\/(\d{2})\/(\d{4}))?\s*:\s*(.+?)\s*$/;
  var RE_ATTENTE = /r[ée]ponse attendue|attend(?:ons|ent)?\s+(?:sa|leur|la|une|votre|son)\s+r[ée]ponse|en attente d[e']\s*(?:sa |leur |la )?r[ée]ponse/i;
  var RE_AUTO = /r[ée]ponse automatique|message d'absence/i;
  function jourLocal(ts) { var d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function ecartJours(s) { return Math.round((new Date(s + 'T12:00:00') - new Date(aujourdhui() + 'T12:00:00')) / 864e5); }
  function relatif(s) {
    var n = ecartJours(s), a = Math.abs(n);
    if (n === 0) return 'aujourd\'hui';
    if (a === 1) return n > 0 ? 'demain' : 'hier';
    var q = a >= 60 ? Math.round(a / 30.4) + ' mois' : a + ' jours';
    return n > 0 ? 'dans ' + q : 'il y a ' + q;
  }
  function moisCourt(m) { var d = new Date(m + '-15T12:00:00'), loin = Math.abs(d - new Date()) > 300 * 864e5; return d.toLocaleDateString('fr-FR', loin ? { month: 'short', year: 'numeric' } : { month: 'short' }); }
  function pluriel(n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); }
  function journal(p) {
    var L = [];
    String(p.note || '').split(/\n+/).forEach(function (l, i) {
      var m = RE_LIGNE.exec(l); if (!m) return;
      L.push({ date: m[5] ? m[7] + '-' + m[6] + '-' + m[5] : m[3] + '-' + m[2] + '-' + m[1], heure: (m[4] || '').trim(), texte: m[8], i: i });
    });
    return L.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.i - b.i; });
  }
  function messagesDe(pid) { return (D.messages || []).filter(function (m) { return m.partenaire_id === pid; }); }
  // Dernier échange daté : journal, message de l'espace partenaire ou contact noté, le plus récent des trois
  function dernierEchange(p) {
    var C = [], j = journal(p).slice(-1)[0], m = messagesDe(p.id).slice(-1)[0], c = dernierContact(p);
    if (j) C.push({ date: j.date, heure: j.heure, texte: j.texte, source: 'journal' });
    if (m) C.push({ date: jourLocal(m.cree_le), heure: '', texte: m.texte, source: m.auteur === 'partenaire' ? 'message reçu dans son espace' : 'message envoyé dans son espace' });
    if (c) C.push({ date: c.le.slice(0, 10), heure: '', texte: c.note || 'Contact noté', source: 'contact noté' });
    return C.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; })[0] || null;
  }
  function prenomContact(p) { return String(p.contact_nom || '').trim().split(/[\s(·,]+/)[0] || ''; }
  function attente(p) {
    var J = journal(p), i = J.length - 1, auto = null;
    while (i >= 0 && RE_AUTO.test(J[i].texte) && !RE_ATTENTE.test(J[i].texte)) { auto = auto || J[i]; i--; }
    var j = J[i];
    if (!j || !RE_ATTENTE.test(j.texte)) return null;
    if (messagesDe(p.id).some(function (m) { return m.auteur === 'partenaire' && jourLocal(m.cree_le) >= j.date; })) return null;
    var pr = prenomContact(p), m = /(?:^|\s)à ([A-ZÀ-Ý][a-zà-ÿ'-]+)/.exec(j.texte);   // « mail de FLORE à Prénom »
    return { qui: pr && j.texte.indexOf(pr) >= 0 ? pr : (m ? m[1] : (pr || p.nom)), depuis: j.date, heure: j.heure, texte: j.texte, jours: -ecartJours(j.date), auto: auto };
  }
  // Absence du contact (congés, vacances) lue dans la réponse automatique qui suit la demande : jusqu'à quand
  // (« retour début janvier ») et quand relancer : donnees.prochaine si elle est datée, sinon la phrase du journal
  // (« À relancer la première semaine de janvier »). Relance passée : la balle revient à FLORE (due).
  var RE_CONGES = /cong[ée]s|vacances|absente?\b|en d[ée]placement/i;
  function absence(p, att) {
    att = att === undefined ? attente(p) : att;
    if (!att || !att.auto || !RE_CONGES.test(att.auto.texte)) return null;
    var tx = att.auto.texte, t = aujourdhui(), d = (p.donnees || {}).prochaine;
    var ret = /retour\s+(?:le\s+|au\s+|pr[ée]vu\s+)?((?:d[ée]but|mi|fin)[\s-]+[a-zéû]+|\d{1,2}(?:er)?\s+[a-zéû]+|\d{2}\/\d{2}(?:\/\d{4})?)/i.exec(tx);
    var rel = /relancer?\s+([^.;]+?)(?:\s+si\b|[.;]|$)/i.exec(tx), relance = null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(d || '') && d >= att.auto.date) relance = { date: d };
    else if (rel) {
      var m = /^le\s+(\d{2})\/(\d{2})(?:\/(\d{4}))?$/.exec(rel[1].trim());
      relance = m ? { date: (m[3] || t.slice(0, 4)) + '-' + m[2] + '-' + m[1] } : { texte: rel[1].trim() };
    }
    if (relance && relance.date) relance.texte = relance.date === t ? 'aujourd\'hui' : 'le ' + dateMini(relance.date);
    var due = !!(relance && relance.date && relance.date <= t);
    if (!due && -ecartJours(att.auto.date) > 45) return null;
    return { qui: att.qui, jusqua: ret ? ret[1].trim() : '', relance: relance, due: due, auto: att.auto };
  }
  function phraseAbsence(ab, court) {
    return ab.qui + ' en congés' + (ab.jusqua && !court ? ' jusqu\'à ' + ab.jusqua : '') + (ab.relance ? ', relance ' + ab.relance.texte : '');
  }
  // Livrable : une seule règle avec le Tableau de bord (assets/tableau.js). En retard = prévu au contrat (pas « extra »),
  // d'un mois passé, ni fait ni sans objet, sans rattrapage daté à venir. Rattrapage = mois passé, nouvelle échéance à venir.
  function etatLiv(x) {
    var t = aujourdhui(), passe = !!x.mois && String(x.mois) < t.slice(0, 7);
    if (x.statut === 'fait' || x.statut === 'sans_objet') return x.statut;
    if (passe && x.echeance && x.echeance >= t) return 'rattrapage';
    return passe && x.source !== 'extra' ? 'retard' : 'ouvert';
  }
  // Tout ce qui est daté pour un partenaire : échéances du contrat, livrables (fin du mois prévu), mise en place.
  // qui : « flore » (FLORE le fait) ou « partenaire » (lui, paiements compris). En retard : tâche de FLORE, livrable ou
  // élément de mise en place dont la date est passée, paiement non couvert par le BP. « Info » n'est pas une action.
  function agenda(p) {
    var t = aujourdhui(), mc = t.slice(0, 7), L = [], et = etatsContrat(p), ab = absence(p);
    echContrat(p).forEach(function (e) {
      var v = et.get(e);
      if (e.sens === 'info' || v === 'fait' || v === 'recu' || v === 'passee') return;
      L.push({ date: e.date, qui: e.sens === 'flore' ? 'flore' : 'partenaire', quoi: e.quoi || '', retard: v === 'retard', onglet: '',
        type: e.sens === 'encaissement' ? 'paiement' : 'contrat', montant: e.sens === 'encaissement' && e.montant_ht != null && e.montant_ht !== '' ? Number(e.montant_ht) : null });
    });
    D.livrables.forEach(function (x) {
      if (x.partenaire_id !== p.id || (!x.echeance && !x.mois)) return;
      var v = etatLiv(x), date = x.echeance && (x.echeance >= t || !x.mois) ? x.echeance : finMois(x.mois);
      if (v === 'fait' || v === 'sans_objet') return;
      if (v === 'ouvert' && x.mois && x.mois < mc) return;   // hors contrat d'un mois passé, sans nouvelle date : jamais « en retard », pas une échéance
      L.push({ date: date, mois: date === x.echeance ? null : x.mois, qui: 'flore', quoi: x.libelle, type: 'livrable', onglet: 'livrables',
        retard: v === 'retard', rattrapage: v === 'rattrapage', excuse: v === 'retard' && ab && !ab.due ? ab : null });
    });
    de(D.mep, p.id).forEach(function (x) {
      var e = x.donnees; if (e.etat === 'fait' || !e.echeance) return;
      L.push({ date: e.echeance, qui: 'flore', quoi: e.libelle || '', resp: e.responsable || '', type: 'mep', onglet: 'mise-en-place', retard: e.echeance < t });
    });
    return L.sort(function (a, b) { return (b.retard - a.retard) || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) || ((a.qui === 'flore' ? 0 : 1) - (b.qui === 'flore' ? 0 : 1)); });
  }
  // Message du partenaire pas encore lu dans son espace : la prochaine action est de lui répondre
  function actionMessage(p) {
    var nl = nonLus(p.id); if (!nl) return null;
    var m = messagesDe(p.id).filter(function (x) { return x.auteur === 'partenaire' && !x.lu_flore_le; }).slice(-1)[0];
    return { message: true, qui: 'flore', quoi: nl > 1 ? 'Répondre à ses ' + nl + ' messages' : 'Répondre à son message', quand: m ? 'reçu le ' + dateMini(jourLocal(m.cree_le)) + ', ' + relatif(jourLocal(m.cree_le)) : '', onglet: 'espace' };
  }
  // L'état en une phrase : attente, messages, retards ; sinon « À jour » et la prochaine échéance
  function etatGlobal(p) {
    var A = agenda(p), att = attente(p), nl = nonLus(p.id), parts = [], ton = 'ok';
    var n = function (type) { return A.filter(function (r) { return r.retard && r.type === type; }).length; };
    var ab = absence(p, att);
    if (ab && ab.due) { parts.push('Relancer ' + ab.qui + ', prévu ' + ab.relance.texte); ton = 'action'; }
    else if (ab) { parts.push(phraseAbsence(ab)); ton = 'attente'; }
    else if (att) { parts.push('En attente de la réponse de ' + att.qui + ' depuis le ' + dateMini(att.depuis) + (att.auto ? ', réponse automatique reçue' : '')); ton = 'attente'; }
    if (nl) { parts.push(pluriel(nl, 'message') + ' à lire dans son espace'); if (ton === 'ok') ton = 'action'; }
    var rp = n('paiement'), rl = n('livrable'), ra = A.filter(function (r) { return r.retard; }).length - rp - rl;
    if (rp) parts.push(pluriel(rp, 'paiement') + ' en retard');
    if (rl) parts.push(pluriel(rl, 'livrable') + ' en retard');
    if (ra) parts.push(pluriel(ra, 'tâche') + ' en retard');
    var excuses = A.filter(function (r) { return r.retard && r.excuse; }).length;   // livrables en retard pendant les congés du contact
    if (rp || ra || rl > excuses) ton = 'retard';
    if (!parts.length) parts.push(A[0] ? 'À jour, prochaine échéance ' + libDate(A[0]) : 'À jour, rien de daté');
    return { texte: parts.join(' · '), ton: ton, att: att, ab: ab, A: A };
  }
  function libDate(r) { return r.mois ? 'fin ' + moisCourt(r.mois) : r.date === aujourdhui() ? 'aujourd\'hui' : 'le ' + dateMini(r.date); }
  function quandDe(r) {
    var n = ecartJours(r.date);
    if (r.retard && r.excuse) return 'en retard, ' + phraseAbsence(r.excuse, true);
    if (r.retard) return 'prévu ' + libDate(r) + ', en retard de ' + pluriel(-n, 'jour');
    if (r.rattrapage) return 'rattrapage ' + libDate(r) + (n ? ', ' + relatif(r.date) : '');
    return n === 0 && !r.mois ? 'pour aujourd\'hui' : 'pour ' + libDate(r) + ', ' + relatif(r.date);
  }
  // Qui : FLORE, ou le partenaire (son nom pour un paiement ou une clause du contrat, le prénom du contact sinon)
  function quiDe(r, p) { return r.qui === 'flore' ? 'FLORE' : (r.type === 'paiement' || r.type === 'contrat' ? p.nom : (prenomContact(p) || p.nom)); }
  function pastilleQui(qui, nom) { return '<span class="pq pq-' + (qui === 'flore' ? 'flore' : 'partenaire') + '">' + esc(nom) + '</span>'; }
  function bilanLiv(pid) {
    var t = aujourdhui(), mc = t.slice(0, 7), r = { total: 0, fait: 0, retard: 0, mois: 0 };
    D.livrables.forEach(function (x) {
      if (x.partenaire_id !== pid || x.statut === 'sans_objet') return;
      r.total++;
      if (x.statut === 'fait') { r.fait++; return; }
      if (etatLiv(x) === 'retard') r.retard++;
      else if ((x.echeance && x.echeance >= t ? x.echeance.slice(0, 7) : x.mois) === mc) r.mois++;
    });
    r.afaire = r.total - r.fait - r.retard;
    return r;
  }
  function jauge(parts, total, label) {
    if (!total) return '<span class="pj" aria-hidden="true"></span>';
    return '<span class="pj" role="img" aria-label="' + esc(label) + '">' + parts.filter(function (x) { return x[0] > 0; }).map(function (x) {
      return '<i class="' + x[1] + '" style="width:' + (100 * Math.min(x[0], total) / total).toFixed(2) + '%"></i>';
    }).join('') + '</span>';
  }
  var CHEVRON = '<svg class="pn-voir" viewBox="0 0 6 10" width="6" height="10" aria-hidden="true"><path d="M1 1l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  // Bloc replié (détail complet) : ouvert ou fermé, il le reste pendant la visite, même après une mise à jour en direct
  function repli(cle, titre, sous, corps, avant, cls) {
    return '<details class="pf-detail' + (cls ? ' ' + cls : '') + '" data-part-repli="' + cle + '"' + (vue.repli[cle] ? ' open' : '') + '><summary><span class="pf-sum-t">' + titre + '</span>' +
      (sous ? '<small>' + sous + '</small>' : '') + '</summary><div class="pf-detail-corps">' + (avant || '') + corps + '</div></details>';
  }

  // ---------------------------------------------------------------- Vue d'ensemble
  // Décision du 20/12/2026 (Morgan) : une fiche seulement pour un partenaire signé, lisible en trois secondes. Les
  // négociations ont une bande discrète, les propositions sont des pistes repliées : un clic ouvre leur fiche contact de la
  // prospection. Affichage seulement : aucun statut ne change ici, aucune piste n'est fermée.
  // Par palier, puis le plus gros contrat d'abord, puis l'ordre rangé en base
  function triPalier(a, b) { return ordrePalier(a) - ordrePalier(b) || argent(b).prevu - argent(a).prevu || (a.ordre || 0) - (b.ordre || 0) || String(a.nom).localeCompare(String(b.nom), 'fr'); }
  function deStatut(s) { return D.partenaires.filter(function (p) { return p.statut === s; }); }
  function globale() {
    if (!D.partenaires.length) return '<div class="vide">Aucun partenaire visible avec vos accès.</div>';
    var S = deStatut('signe').sort(triPalier), N = deStatut('negociation').sort(triPalier), P = deStatut('proposition');
    var signe = S.filter(finance), autres = S.length - signe.length;
    var somme = function (L, k) { return L.reduce(function (a, p) { return a + (Number(argent(p)[k]) || 0); }, 0); };
    var A = []; S.forEach(function (p) { agenda(p).forEach(function (r) { r.p = p; A.push(r); }); });
    var retards = A.filter(function (r) { return r.retard; }), payRetard = retards.filter(function (r) { return r.type === 'paiement'; }).length;
    var d30 = dansJours(30), bientot = A.filter(function (r) { return !r.retard && r.date <= d30; });
    var tri = function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; };
    var J = retards.sort(tri).concat(bientot.sort(tri));

    var h = '<div class="titre-vue part-titre"><h1>Partenaires</h1><p>' + pluriel(S.length, 'signé') + ' · ' + N.length + ' en négociation · ' + pluriel(P.length, 'piste') +
      ' · montants HT, ' + (D.bpOk ? 'le BP 2027 fait foi' : 'BP 2027 non lisible avec vos accès : montants des fiches') + '</p></div>';
    h += '<div class="part-kpis quatre">' +
      kpi(D.bpOk ? 'Signé au BP' : 'Signé (fiches)', '<span class="chiffre">' + fmt(somme(signe, 'prevu')) + '</span><small> € HT</small>', pluriel(signe.length, 'contrat') + ' avec montant' + (autres ? ' · ' + autres + ' sans montant' : '')) +
      (D.bpOk ? kpi('Reçu', '<span class="chiffre">' + fmt(somme(signe, 'recu')) + '</span><small> € HT</small>', 'versé, selon le BP') +
        kpi('Reste à recevoir', '<span class="chiffre">' + fmt(somme(signe, 'reste')) + '</span><small> € HT</small>', payRetard ? pluriel(payRetard, 'paiement') + ' en retard' : 'aucun paiement en retard', payRetard > 0)
        : kpi('Reçu', '<span class="doux">BP non lisible</span>', 'rubrique compta') + kpi('Reste à recevoir', '<span class="doux">BP non lisible</span>', 'rubrique compta')) +
      kpi('En retard', '<span class="chiffre">' + retards.length + '</span>', retards.length ? 'livrables, tâches et paiements' : 'rien en retard', retards.length > 0) + '</div>';

    h += '<section class="pc-section" aria-labelledby="pc-h-signes"><h2 class="pc-h2" id="pc-h-signes">Signés <span class="pc-nb">' + S.length + '</span><small>une fiche par partenaire signé</small></h2>' +
      (S.length ? '<div class="pc-grille">' + S.map(carteSigne).join('') + '</div>' : '<p class="doux part-rien">Aucun partenaire signé visible avec vos accès.</p>') + '</section>';

    if (N.length) h += '<section class="pc-section pn-bande" aria-labelledby="pc-h-nego"><h2 class="pc-h2" id="pc-h-nego">En négociation <span class="pc-nb doux">' + N.length + '</span>' +
      '<small>pas encore de fiche : un clic ouvre son suivi</small></h2><ul class="pn-liste">' + N.map(lignePiste).join('') + '</ul></section>';

    var vus = vue.repli['30j'] ? J : J.slice(0, 6);
    h += '<section class="bloc pa-bloc"><h3>Les 30 prochains jours <small>' + (retards.length ? retards.length + ' en retard · ' : '') + bientot.length + ' à venir, partenaires signés</small></h3>' +
      (J.length ? '<ul class="pa-liste avec-p">' + vus.map(function (r) { return ligneAgenda(r, r.p, true); }).join('') + '</ul>' +
        (J.length > 6 ? '<button type="button" class="pa-plus" data-part-plus="30j" aria-expanded="' + !!vue.repli['30j'] + '">' + (vue.repli['30j'] ? 'Replier' : 'Voir les ' + (J.length - 6) + ' autres') + '</button>' : '')
        : '<p class="doux part-rien">Rien de daté dans les 30 prochains jours.</p>') + '</section>';

    if (P.length) {
      var proch = function (p) { return (p.donnees || {}).prochaine || '9999'; };
      P.sort(function (a, b) { return (aRelancer(b) - aRelancer(a)) || proch(a).localeCompare(proch(b)) || String(a.nom).localeCompare(String(b.nom), 'fr'); });
      var dus = P.filter(aRelancer).length;
      h += repli('pistes', 'Pistes <span class="pc-nb doux">' + P.length + '</span>', 'proposition envoyée ou premier échange, pas de fiche tant que rien n\'avance' + (dus ? ' · ' + dus + ' relance' + (dus > 1 ? 's' : '') + ' due' + (dus > 1 ? 's' : '') : ''),
        '<ul class="pn-liste">' + P.map(lignePiste).join('') + '</ul><p class="pn-pied"><a href="' + lien('prospection') + '">Toute la prospection</a> : marques à contacter, contactées, déclinées.</p>', '', 'pn-pistes');
    }
    return h + blocProspects();
  }
  // Carte d'un partenaire signé : l'état en couleur, la prochaine action, livrables et argent en jauges, le dernier échange
  function carteSigne(p) {
    var e = etatGlobal(p), act = actionMessage(p) || e.A[0] || null, lv = bilanLiv(p.id), a = argent(p), x = dernierEchange(p);
    var mLiv = '<span class="pc-m"><span class="pc-m-t"><span class="pc-lib">Livrables</span><span><b>' + lv.fait + '</b> / ' + lv.total + '</span></span>' +
      jauge([[lv.fait, 'f'], [lv.retard, 'r'], [lv.afaire, 'a']], lv.total, lv.fait + ' faits sur ' + lv.total + ', ' + lv.retard + ' en retard') + '</span>';
    var mArg = !finance(p) ? '' : a.recu !== null
      ? '<span class="pc-m"><span class="pc-m-t"><span class="pc-lib">Reçu</span><span><b>' + fmt(a.recu) + '</b> / ' + fmt(a.prevu) + ' €</span></span>' + jauge([[a.recu, 'f'], [a.reste, 'a']], a.prevu, fmt(a.recu) + ' € reçus sur ' + fmt(a.prevu) + ' € HT') + '</span>'
      : '<span class="pc-m"><span class="pc-m-t"><span class="pc-lib">Au contrat</span><span><b>' + fmt(a.prevu) + '</b> € HT</span></span></span>';
    return '<a class="pc-carte" href="' + lien(p.slug) + '">' +
      '<span class="pc-tete">' + marque(p, 'moyen') + '<span class="pc-nom"><b>' + esc(p.nom) + '</b><small>' + esc([PALIERS[p.palier] || formule(p), p.signe_le ? 'signé le ' + dateMini(p.signe_le) : ''].filter(Boolean).join(' · ')) + '</small></span>' +
        (p.annonce_publique ? '' : '<span class="tag">Confidentiel</span>') + '</span>' +
      '<span class="pc-etat ton-' + e.ton + '"><i aria-hidden="true"></i><span>' + esc(e.texte) + '</span></span>' +
      '<span class="pc-action"><span class="pc-lib">Prochaine action</span>' + (act
        ? '<span class="pc-act-l">' + pastilleQui(act.qui, act.message ? 'FLORE' : quiDe(act, p)) + '<span class="pc-quoi">' + esc(act.quoi) + '</span></span>' +
          '<span class="pc-quand' + (act.retard ? ' retard' : '') + '">' + esc(act.message ? act.quand : quandDe(act)) + '</span>'
        : '<span class="pc-quoi doux">Rien de daté pour l\'instant</span>') + '</span>' +
      '<span class="pc-mesures">' + mLiv + mArg + '</span>' +
      '<span class="pc-pied">' + (x ? '<b>Dernier échange, ' + esc(dateMini(x.date)) + '</b> ' + esc(x.texte) : 'Aucun échange daté') + '</span></a>';
  }
  // Une négociation ou une piste : nom, offre visée, dernier échange, suite prévue ; un clic ouvre sa fiche contact
  function lignePiste(p) {
    var d = p.donnees || {}, x = dernierEchange(p), du = aRelancer(p), att = attente(p), t = aujourdhui();
    var offre = p.formule || (p.palier && PALIERS[p.palier]) || d.categorie || '';
    var suite = att ? 'Réponse attendue de ' + att.qui : d.prochaine ? (du ? (d.prochaine < t ? 'Relance due depuis le ' + dateMini(d.prochaine) : 'Relance due aujourd\'hui') : 'Relance le ' + dateMini(d.prochaine)) : '';
    return '<li><a class="pn-l" href="' + lien('prospection', p.slug) + '" data-pro-carte="' + esc(p.slug) + '">' +
      '<span class="pn-nom"><b>' + esc(p.nom) + '</b>' + (offre || p.acces_ouvert ? '<small>' + esc(offre) + (p.acces_ouvert ? (offre ? ' · ' : '') + 'espace ouvert' : '') + '</small>' : '') + '</span>' +
      '<span class="pn-der">' + (x ? '<b>' + esc(dateMini(x.date)) + '</b>' + esc(x.texte) : '<span class="doux">Aucun échange daté</span>') + '</span>' +
      '<span class="pn-suite' + (du || att ? ' alerte' : '') + '">' + esc(suite) + '</span>' + CHEVRON + '</a></li>';
  }
  function ligneAgenda(r, p, avecP) {
    return '<li class="' + (r.retard ? 'retard' : '') + '"><a href="' + lien(p.slug, r.onglet) + '">' +
      '<span class="pa-d">' + esc(r.mois ? 'fin ' + moisCourt(r.mois) : dateMini(r.date)) + (r.retard ? '<small>en retard</small>' : r.rattrapage ? '<small class="ratt">rattrapage</small>' : '') + '</span>' +
      (avecP ? '<span class="pa-p">' + '<i class="part-pt" style="background:' + esc(p.couleur || '#15395B') + '"></i>' + esc(p.nom) + '</span>' : '') +
      '<span class="pa-q">' + pastilleQui(r.qui, quiDe(r, p)) + '<span class="pa-t">' + esc(r.quoi) + (r.resp ? '<small class="doux"> · ' + esc(r.resp) + '</small>' : '') +
        (r.excuse ? '<small class="pa-x">' + esc(phraseAbsence(r.excuse, true)) + '</small>' : '') + '</span></span></a></li>';
  }
  var ETAT_ECH = { recu: ['vert', 'Reçue'], fait: ['vert', 'Fait'], retard: ['rouge', 'Non reçue'] };
  // Une échéance du contrat : date, partenaire (vue d'ensemble), quoi, article, sens, état, montant éventuel (lu dans la base)
  function ligneContrat(e, p, avecPartenaire, cls, etat) {
    var et = etat === 'retard' && e.sens !== 'encaissement' ? ['rouge', 'En retard'] : ETAT_ECH[etat];
    return '<li class="' + (cls || '') + '">' + (avecPartenaire ? '<a href="' + lien(p.slug) + '">' : '<div>') +
      '<span class="part-cl-d chiffre">' + esc(dateCourte(e.date)) + '</span>' +
      '<span class="part-cl-l">' + (avecPartenaire ? '<span class="part-nom"><i class="part-pt" style="background:' + esc(p.couleur || '#15395B') + '"></i>' + esc(p.nom) + '</span>' : '') +
        '<span class="part-cl-q">' + esc(e.quoi || '') + '</span>' + (e.article ? '<small class="doux">' + esc(e.article) + '</small>' : '') + '</span>' +
      '<span class="part-cl-s">' + (cls && cls.indexOf('prochaine') >= 0 ? '<span class="tag part-tag-proch">Prochaine</span>' : '') +
        (et ? '<span class="tag ' + et[0] + '">' + et[1] + '</span>' : '') +
        '<span class="tag ' + (et ? '' : (TAG_SENS[e.sens] || '')) + '">' + esc(SENS[e.sens] || 'Contrat') + '</span>' +
        (e.montant_ht != null && e.montant_ht !== '' ? '<b class="chiffre part-cl-m">' + esc(euros(e.montant_ht)) + '</b>' : '') + '</span>' +
      (avecPartenaire ? '</a>' : '</div>') + '</li>';
  }
  function kpi(lib, val, sous, alerte, cls) {
    return '<div class="part-kpi' + (alerte ? ' alerte' : '') + (cls ? ' ' + cls : '') + '"><span class="part-kpi-lib">' + lib + '</span><b class="part-kpi-val">' + val + '</b>' + (sous ? '<span class="part-kpi-sous">' + sous + '</span>' : '') + '</div>';
  }
  // ---------------------------------------------------------------- Onglet d'un partenaire
  // Conférences : seulement pour un partenaire dont le contrat en prévoit (donnees.conferences) ou qui en a déjà
  function aConf(p) { return !!(p && ((p.donnees && p.donnees.conferences === true) || de(D.conf, p.id).length)); }

  // Logo du partenaire (donnees.logo : adresse Bunny, ou image rangée en base tant que le partenaire n'est pas annoncé)
  function logoDe(p) { var u = p && p.donnees && p.donnees.logo; return typeof u === 'string' && /^(https:\/\/|data:image\/(png|webp|jpeg|svg\+xml);base64,)/.test(u) ? u : ''; }
  function marque(p, taille) {
    var u = logoDe(p);
    return u ? '<span class="part-logo ' + taille + '"><img src="' + esc(u) + '" alt="" loading="lazy" decoding="async"></span>'
      : '<i class="part-pt' + (taille === 'grand' ? ' grand' : '') + '" style="background:' + esc(p.couleur || '#15395B') + '"></i>';
  }
  function fiche(p) {
    var docs = D.docs.filter(function (d) { return d.partenaire_id === p.id; });
    var nDocs = docs.length + signes(p.id).length;
    var lv = compteLiv(p.id), mp = compteMep(p.id), nConf = de(D.conf, p.id).filter(function (c) { return c.donnees.etat !== 'annule'; }).length;
    var titres = {
      synthese: 'Synthèse',
      'mise-en-place': 'Mise en place' + (mp.total ? ' <span class="nb">' + (mp.total - mp.fait) + '</span>' : ''),
      conferences: 'Conférences' + (nConf ? ' <span class="nb">' + nConf + '</span>' : ''),
      livrables: 'Livrables' + (lv.total ? ' <span class="nb">' + (lv.total - lv.fait) + '</span>' : ''),
      documents: 'Documents' + (nDocs ? ' <span class="nb">' + nDocs + '</span>' : ''),
      chiffrage: chf() ? chf().titre(p) : 'Chiffrage',
      espace: 'Espace partenaire' + (nonLus(p.id) ? ' <span class="nb pe-nb">' + nonLus(p.id) + '</span>' : ''),
      infos: 'Infos'
    };
    // En-tête à fort contraste : qui, palier, signé le, contact ; puis l'état en une phrase, en couleur
    var e = etatGlobal(p), sous = [];
    if (formule(p)) sous.push(esc(formule(p)));
    sous.push(p.statut === 'signe' ? 'Signé le ' + esc(dateCourte(p.signe_le)) : '<b>' + esc(STATUTS[p.statut] || p.statut) + '</b>');
    if (p.contact_nom || p.contact_email) sous.push('Contact : ' + (p.contact_email ? '<a href="mailto:' + esc(p.contact_email) + '">' + esc(p.contact_nom || p.contact_email) + '</a>' : esc(p.contact_nom)));
    sous.push(p.annonce_publique ? 'Annoncé' : 'Confidentiel, rien en public');
    var tete = '<div class="part-tete pf-tete">' +
      '<div class="pf-bande">' + marque(p, 'grand') + '<div class="pf-id"><h1>' + esc(p.nom) + '</h1><p class="pf-sous">' + sous.map(function (s) { return '<span>' + s + '</span>'; }).join('') + '</p></div></div>' +
      '<p class="pf-etat ton-' + e.ton + '"><i aria-hidden="true"></i><span>' + esc(e.texte) + '</span></p>' +
      '<div class="bascule pf-onglets" role="tablist">' + ONGLETS.filter(function (o) { return (o !== 'conferences' || aConf(p)) && (o !== 'chiffrage' || chf()); }).map(function (o) {
        return '<a role="tab" href="' + lien(p.slug, o) + '"' + (vue.onglet === o ? ' aria-current="page"' : '') + '>' + titres[o] + '</a>';
      }).join('') + '</div></div>';
    var corps = '';
    if (vue.onglet === 'synthese') corps = blocSynthese(p, e, docs);
    if (vue.onglet === 'mise-en-place') corps = blocMep(p);
    if (vue.onglet === 'conferences') corps = aConf(p) ? blocConf(p) : blocSynthese(p, e, docs);
    if (vue.onglet === 'documents') corps = blocDocs(p, docs);
    if (vue.onglet === 'livrables') corps = blocLivrables(p);
    if (vue.onglet === 'infos') corps = blocInfos(p);
    if (vue.onglet === 'espace') corps = blocEspace(p);
    if (vue.onglet === 'chiffrage') corps = chf() ? chf().corps(p) : blocSynthese(p, e, docs);
    if (!D.stockage && ['synthese', 'mise-en-place', 'conferences'].indexOf(vue.onglet) >= 0) corps = '<div class="msg info part-msg">La mise en place et les conférences ne sont pas lisibles avec vos accès.</div>' + corps;
    return '<div class="structure part-fiche">' + tete + corps + '</div>';
  }

  // Tout ce qui touche ce partenaire ailleurs dans le Dashboard : ses outils, le BP, les livrables, documents, invitations
  function liensPartenaire(p, docs) {
    var O = window.QG_OUTILS, L = [], vus = {};
    var ajoute = function (href, texte, sous) { if (vus[href]) return; vus[href] = true; L.push('<a class="part-lien" href="' + href + '">' + texte + (sous ? ' <small>' + sous + '</small>' : '') + '</a>'); };
    var propres = (p.donnees || {}).outils || [];
    if (O && O.pour) ['partenaires', 'technique', 'artistes', 'invitations'].forEach(function (og) {
      O.pour(og).forEach(function (o) {
        if (o.natif) return;
        if (o.id === p.slug || (o.cible && o.cible === p.slug) || propres.indexOf(o.id) >= 0) ajoute('#/' + og + '/' + o.id, esc(O.titre(o, og)), 'outil');
      });
    });
    var nLiv = D.livrables.filter(function (x) { return x.partenaire_id === p.id; }).length;
    if (nLiv && O && O.pour && O.pour('partenaires').some(function (o) { return o.id === 'livrables'; })) ajoute('#/partenaires/livrables', 'Livrables partenaires', nLiv + ' pour ce partenaire');
    if (activOutils(p).length) ajoute(lien(p.slug, 'synthese'), 'Activation', activOutils(p).length > 1 ? activOutils(p).length + ' présentations' : 'présentation');
    if (categorieActiv(p) && voitCompta()) ajoute('#/compta/budget', 'Activation au BP 2027', esc(categorieActiv(p)));
    else if (argent(p).bp && voitCompta()) ajoute('#/compta/budget', 'BP 2027', 'ligne ' + esc(argent(p).code));
    var nDocs = docs.length + signes(p.id).length;
    if (nDocs) ajoute(lien(p.slug, 'documents'), 'Documents', nDocs + (nDocs > 1 ? ' pièces' : ' pièce'));
    var iv = D.invites.filter(function (x) { return x.partenaire_id === p.id; });
    if (iv.length) {
      var places = iv.reduce(function (a, x) { return a + (Number(x.places) || 0); }, 0);
      // Vue Invitations filtrée sur ce partenaire (utilisées / quota)
      ajoute('#/invitations/liste/' + encodeURIComponent(p.slug), 'Invitations', iv.length + ' invité' + (iv.length > 1 ? 's' : '') + ', ' + places + ' place' + (places > 1 ? 's' : ''));
    }
    return L.length ? '<nav class="part-liens" aria-label="Relié à ce partenaire"><span class="part-liens-lib">Relié</span>' + L.join('') + '</nav>' : '';
  }

  // Sous-menu de la barre latérale : tous les partenaires, puis chacun (triés par palier), avant les outils de l'onglet
  function ordrePalier(p) { var i = ORDRE_PALIER.indexOf(p.palier); return i < 0 ? 99 : i; }
  // Onglets et sous-menu : les partenaires signés seulement (20/12/2026) ; une négociation ou une piste s'ouvre depuis la vue d'ensemble
  function parPalier() { return D.partenaires.filter(function (p) { return p.statut === 'signe'; }).sort(triPalier); }
  function sousMenu() {
    if (!window.QG || !window.QG.complementSous) return;
    window.QG.complementSous('partenaires', function (reste) {
      if (!D.partenaires.length && !(D.digital || []).length) return '';
      var m = /^fiches(?:\/([^/]+))?/.exec(reste || ''), actif = m ? (m[1] || '') : null;
      var L = parPalier();
      return '<a href="' + lien() + '"' + (actif === '' ? ' aria-current="page"' : '') + '><span>Tous les partenaires</span></a>' +
        '<a href="' + lien('prospection') + '"' + (actif === 'prospection' ? ' aria-current="page"' : '') + '><span>Prospection</span>' + (nbARelancer() ? '<span class="nb">' + nbARelancer() + '</span>' : '') + '</a>' +
        '<a href="' + lien('pack-digital') + '"' + (actif === 'pack-digital' ? ' aria-current="page"' : '') + '><span>Pack Digital</span>' + (nbDigital() ? '<span class="nb">' + nbDigital() + '</span>' : '') + '</a>' +
        '<div class="qg-sous-partenaires">' + L.map(function (p) {
          return '<a href="' + lien(p.slug, 'synthese') + '"' + (actif === p.slug ? ' aria-current="page"' : '') + '><i class="part-pt" style="background:' + esc(p.couleur || '#15395B') + '"></i><span>' + esc(p.nom) + '</span></a>';
        }).join('') + '</div>';
    });
  }

  // ---------------------------------------------------------------- Prospection : un vrai fichier de marques, rien d'oublié
  // Un prospect est une ligne de « partenaires » (statut prospect, proposition, négociation ou décliné), jamais annoncée.
  // Suivi dans donnees : prochaine (date de relance), contacts [{ le, note, par }], site, potentiel_ht, sans_gluten (Schär à prévenir).
  // Les marques du fichier de prospection (SUIVI.csv, script sync_partenaires.py) portent donnees.source = 'prospection',
  // suivi_id, canal, instagram, categorie, telephone, formulaire (adresse du formulaire de contact) : le script les met à jour,
  // sauf en négociation, signées ou créées ici.
  // Le statut « prospect » se lit en deux étapes : jamais contactée (aucun contact noté) ou contactée, sans réponse.
  // montant_ht reste vide tant que rien n'est signé : le BP ne bouge pas. Les e-mails sont à copier : rien ne part tout seul.
  var ETAPES = [
    { id: 'jamais', lib: 'Jamais contactées', sous: 'premier message à envoyer' },
    { id: 'contactee', lib: 'Contactées, sans réponse', sous: 'en attente de réponse' },
    { id: 'proposition', lib: 'En échange', sous: 'proposition ou rendez-vous' },
    { id: 'negociation', lib: 'En négociation', sous: 'conditions en discussion' },
    { id: 'decline', lib: 'Déclinées', sous: 'réponse négative' }
  ];
  var LIB_ETAPE = { jamais: 'Jamais contactée', contactee: 'Contactée, sans réponse', proposition: 'En échange', negociation: 'En négociation', decline: 'Déclinée' };
  var CHOIX_STATUT = [['prospect', 'Prospect (à contacter ou contactée)'], ['proposition', 'En échange (proposition, rendez-vous)'], ['negociation', 'En négociation'], ['decline', 'Déclinée'], ['signe', 'Signée']];
  var CANAUX = { mail: 'E-mail', instagram: 'Instagram', formulaire: 'Formulaire', a_trouver: 'À trouver' };
  // Familles : la catégorie du fichier est un texte libre (plus de 200 variantes), regroupée ici pour filtrer
  var FAMILLES = [
    ['banque', 'Banque et paiement', /banque|bancaire|finance|paiement/],
    ['assurance', 'Assurance et mutuelle', /assurance|mutuelle|protection sociale/],
    ['beaute', 'Beauté et soin', /beaute|cosmet|maquillage|dermo|parfum|cheveux|coiffure|ongles|vernis|epilation|soin|\bspas?\b/],
    ['mode', 'Mode et bijoux', /\bmode\b|vetement|lingerie|bijou|textile|pyjama/],
    ['voyage', 'Mobilité et voyage', /mobilite|automobile|voiture|velo|\btrain\b|aerien|autocar|covoiturage|autopartage|\bvtc\b|trajet|voyage|hotel|heberg|vacances|camping/],
    ['sante', 'Santé et bien-être', /sante|teleconsult|pharmac|complement|meditation|menstruel|hygiene|optique|auditi|patch|sommeil/],
    ['famille', 'Famille et enfants', /puericulture|bebe|enfant|jouet|garde d|jeunesse|maternite|grossesse|couches|famille/],
    ['alimentation', 'Boissons et alimentation', /boisson|\beau\b|\bjus\b|sirop|\bcafe\b|infusion|compote|fruit|confiserie|\bbarres?\b|\bmate\b|aliment|\bbio\b|recette/],
    ['tech', 'Tech, audio et médias', /tech|audio|streaming|telecom|appli|cloud|jeux video|photo|media|enceinte|casque|ecouteur|hi fi|numerique|forfait/],
    ['maison', 'Maison et énergie', /electromenager|cuisine|meuble|mobilier|decoration|literie|matelas|bricolage|jardin|robot|energie|alarme|ameublement|maison/],
    ['loisirs', 'Sport et loisirs', /sport|running|\bparc\b|cinema|loisir|\bjeux\b|spectacle|papeterie|beaux arts/],
    ['enseigne', 'Enseignes et commerces', /enseigne|centre commercial|grand magasin|hypermarche|supermarche|distribution|ventes privees|magasin/]
  ];
  var POTENTIEL = { digital: 1000, officiel: 4000, majeur: 6000 };
  var DELAI = { prospect: 7, proposition: 7, negociation: 5 };
  var PAS = { colonne: 12, seule: 48 };   // cartes affichées d'abord, puis par paquets
  function prospects() { return D.partenaires.filter(function (p) { return ['prospect', 'proposition', 'negociation', 'decline'].indexOf(p.statut) >= 0; }); }
  function contactsDe(p) { return ((p.donnees || {}).contacts || []).filter(function (c) { return c && /^\d{4}-\d{2}-\d{2}/.test(c.le || ''); }).slice().sort(function (a, b) { return a.le < b.le ? -1 : a.le > b.le ? 1 : 0; }); }
  function dernierContact(p) { return contactsDe(p).slice(-1)[0] || null; }
  function etapeDe(p) { return p.statut === 'prospect' ? (contactsDe(p).length ? 'contactee' : 'jamais') : p.statut; }
  function aRelancer(p) { var d = p.donnees || {}; return p.statut !== 'decline' && !!d.prochaine && d.prochaine <= aujourdhui(); }
  function nbARelancer() { return prospects().filter(aRelancer).length; }
  function potentielDe(p) { var d = p.donnees || {}; return Number(d.potentiel_ht != null ? d.potentiel_ht : POTENTIEL[p.palier] || 0); }
  function duFichier(p) { return (p.donnees || {}).source === 'prospection'; }
  function canalDe(p) { var c = (p.donnees || {}).canal; return CANAUX[c] ? c : (p.contact_email ? 'mail' : ''); }
  function familleDe(p) {
    var c = norm((p.donnees || {}).categorie);
    if (!c) return 'autre';
    for (var i = 0; i < FAMILLES.length; i++) if (FAMILLES[i][2].test(c)) return FAMILLES[i][0];
    return 'autre';
  }
  function libFamille(id) { var f = FAMILLES.find(function (x) { return x[0] === id; }); return f ? f[1] : 'Autres'; }
  function pseudoInsta(p) {
    var s = String((p.donnees || {}).instagram || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
    return /^[A-Za-z0-9._]{1,30}$/.test(s) ? s : '';
  }
  function lienSur(u) { u = String(u || '').trim(); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : ''; }
  // Date courte d'une carte : « 23 déc. », l'année seulement si elle est loin
  function court(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function dateMini(s) {
    if (!s) return ''; var d = new Date(s.slice(0, 10) + 'T12:00:00');
    var loin = Math.abs(d - new Date()) > 300 * 864e5;
    return d.toLocaleDateString('fr-FR', loin ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
  }
  function mailRelance(p) {
    var d = p.donnees || {}, prenom = String(p.contact_nom || '').trim().split(/\s+/)[0] || '', dernier = dernierContact(p);
    var bj = 'Bonjour' + (prenom ? ' ' + prenom : '') + ',\n\n', sig = '\n\nBelle journée,\nL\'équipe FLORE\nhttps://flore-festival.fr';
    var corps = p.statut === 'prospect' && !dernier
      ? 'FLORE, le premier festival sans gluten et sans lactose, aura lieu le samedi 17 avril 2027 à Ainterexpo, Bourg-en-Bresse.\n\n' +
        'Nous aimerions beaucoup vous compter parmi nos partenaires : votre univers parle exactement à notre public. Notre dossier de présentation est ici : https://espace.flore-festival.fr/presentation/\n\n' +
        'Auriez-vous quinze minutes cette semaine ou la suivante pour en parler ?'
      : p.statut === 'prospect'
        ? 'Je me permets de revenir vers vous suite à notre message du ' + dateCourte(dernier.le) + ' au sujet de FLORE, le premier festival sans gluten et sans lactose, le samedi 17 avril 2027 à Ainterexpo, Bourg-en-Bresse.\n\n' +
          'Nous aimerions beaucoup vous compter parmi nos partenaires. Notre dossier de présentation est ici : https://espace.flore-festival.fr/presentation/\n\n' +
          'Auriez-vous quinze minutes pour en parler ?'
        : p.statut === 'proposition'
          ? 'Je reviens vers vous au sujet de notre échange' + (dernier ? ' du ' + dateCourte(dernier.le) : '') + ' pour FLORE, le samedi 17 avril 2027.\n\n' +
            'Avez-vous pu parcourir notre proposition ? Je peux l\'adapter à vos objectifs et à votre calendrier, et vous l\'expliquer de vive voix si c\'est plus simple.'
          : 'Je me permets de revenir vers vous pour avancer sur notre partenariat pour FLORE.\n\nY a-t-il un point qui reste à préciser de votre côté ? Je peux vous envoyer une version ajustée dès que vous me le dites.';
    return { objet: p.statut === 'prospect' ? 'FLORE 2027 · Partenariat avec ' + p.nom : 'FLORE 2027 · Notre partenariat', texte: bj + corps + sig };
  }

  // Filtres de l'écran (gardés pendant la visite) : recherche, famille, canal, relance due, étape choisie
  function filtresActifs() { return !!(vue.proQ.trim() || vue.proFam || vue.proCanal || vue.proDue); }
  function correspond(p) {
    if (vue.proFam && familleDe(p) !== vue.proFam) return false;
    if (vue.proCanal && canalDe(p) !== vue.proCanal) return false;
    if (vue.proDue && !aRelancer(p)) return false;
    var q = norm(vue.proQ);
    if (q) {
      var d = p.donnees || {}, t = norm([p.nom, p.contact_nom, p.contact_email, d.instagram, d.categorie, libFamille(familleDe(p))].join(' '));
      if (!q.split(' ').every(function (m) { return t.indexOf(m) >= 0; })) return false;
    }
    return true;
  }
  function trierEtape(id, L) {
    var proch = function (p) { return (p.donnees || {}).prochaine || '9999'; }, der = function (p) { var c = dernierContact(p); return c ? c.le : ''; };
    return L.sort(function (a, b) {
      if (id === 'decline') return der(b).localeCompare(der(a)) || a.nom.localeCompare(b.nom, 'fr');
      return (aRelancer(b) - aRelancer(a)) || proch(a).localeCompare(proch(b)) ||
        (id === 'jamais' ? 0 : der(b).localeCompare(der(a))) || a.nom.localeCompare(b.nom, 'fr');
    });
  }
  // Ordre affiché (étape après étape) : sert au « précédent / suivant » du panneau
  function parEtape(L) {
    var r = {}; ETAPES.forEach(function (e) { r[e.id] = []; });
    L.forEach(function (p) { var e = etapeDe(p); if (r[e]) r[e].push(p); });
    ETAPES.forEach(function (e) { trierEtape(e.id, r[e.id]); });
    return r;
  }
  function ordreAffiche() {
    var r = parEtape(prospects().filter(correspond)), L = [];
    ETAPES.forEach(function (e) { if (!vue.proEtape || vue.proEtape === e.id) L = L.concat(r[e.id]); });
    return L;
  }

  function carteProspect(p) {
    var d = p.donnees || {}, t = aujourdhui(), e = etapeDe(p), dernier = dernierContact(p), du = aRelancer(p), c = canalDe(p), quand = '';
    if (e === 'decline') quand = dernier ? 'Dernier contact le ' + dateMini(dernier.le) : '';
    else if (e === 'jamais') quand = d.prochaine ? (d.prochaine < t ? 'À contacter, prévu le ' + dateMini(d.prochaine) : d.prochaine === t ? 'À contacter aujourd\'hui' : 'À contacter le ' + dateMini(d.prochaine)) : '';
    else quand = (dernier ? 'Contact le ' + dateMini(dernier.le) : '') + (d.prochaine ? (dernier ? ' · ' : '') + (d.prochaine < t ? 'relance en retard' : d.prochaine === t ? 'relance aujourd\'hui' : 'relance le ' + dateMini(d.prochaine)) : '');
    return '<a class="pro-carte' + (du ? ' pro-du' : '') + (vue.proFiche === p.slug ? ' pro-ouverte' : '') + '" href="' + lien('prospection', p.slug) + '" data-pro-carte="' + esc(p.slug) + '">' +
      '<span class="pro-tete"><b>' + esc(p.nom) + '</b>' + (p.palier ? '<span class="pro-palier pro-' + esc(p.palier) + '">' + esc(PALIERS[p.palier] || p.palier) + '</span>' : '') + '</span>' +
      (d.categorie ? '<span class="pro-cat">' + esc(d.categorie) + '</span>' : '') +
      '<span class="pro-bas">' + (c ? '<span class="pro-canal pro-c-' + c + '">' + CANAUX[c] + '</span>' : '') +
        (quand ? '<span class="pro-quand' + (du ? ' pro-alerte' : '') + '">' + esc(quand) + '</span>' : '') + '</span>' +
      (d.sans_gluten && e !== 'decline' ? '<span class="pro-schar">Sans gluten : prévenir Schär avant de signer</span>' : '') + '</a>';
  }
  function colonne(e, C, total, seule) {
    var lim = vue.proLim[e.id] || (seule ? PAS.seule : PAS.colonne), reste = C.length - lim;
    var compte = filtresActifs() ? C.length + ' / ' + total : String(total);
    return '<section class="pro-col pro-col-' + e.id + '"><h3>' + esc(e.lib) + ' <small>' + compte + '</small></h3><div class="pro-col-corps">' +
      (C.length ? '<div class="pro-cartes">' + C.slice(0, lim).map(carteProspect).join('') + '</div>' : '<p class="pro-vide">' + (filtresActifs() ? 'Aucune marque avec ces filtres.' : 'Aucune marque pour l\'instant.') + '</p>') +
      (reste > 0 ? '<button type="button" class="pro-plus" id="pro-plus-' + e.id + '" data-pro-plus="' + e.id + '">Afficher ' + Math.min(reste, seule ? PAS.seule : PAS.colonne * 2) + ' de plus <small>' + reste + ' restante' + (reste > 1 ? 's' : '') + '</small></button>' : '') +
      (lim > (seule ? PAS.seule : PAS.colonne) && C.length > (seule ? PAS.seule : PAS.colonne) ? '<button type="button" class="pro-plus pro-replier" data-pro-replier="' + e.id + '">Replier</button>' : '') + '</div></section>';
  }
  function resultats() {
    var tous = parEtape(prospects()), vus = parEtape(prospects().filter(correspond));
    var n = 0, N = 0; ETAPES.forEach(function (e) { n += vus[e.id].length; N += tous[e.id].length; });
    var h = filtresActifs() ? '<p class="pro-resume" role="status"><b>' + n + '</b> marque' + (n > 1 ? 's' : '') + ' sur ' + N + (n ? '' : ' : essayez un autre mot ou retirez un filtre') + ' <button type="button" class="pro-effacer" data-pro-effacer>Effacer les filtres</button></p>' : '';
    var L = ETAPES.filter(function (e) { return !vue.proEtape || vue.proEtape === e.id; });
    return h + '<div class="pro-colonnes' + (vue.proEtape ? ' pro-seule' : '') + '">' + L.map(function (e) { return colonne(e, vus[e.id], tous[e.id].length, !!vue.proEtape); }).join('') + '</div>';
  }
  function prospection() {
    var L = prospects(), ecr = ecrOutil(), par = parEtape(L), t = aujourdhui();
    var dus = L.filter(aRelancer), cours = par.proposition.concat(par.negociation);
    var pot = cours.reduce(function (a, p) { return a + potentielDe(p); }, 0);
    var sousDe = function (e) {
      var k = par[e.id].filter(aRelancer).length;
      if (e.id === 'jamais') return k ? k + ' à contacter aujourd\'hui' : e.sous;
      if (e.id === 'decline') return e.sous;
      return k ? k + ' à relancer' : e.sous;
    };
    var h = '<div class="part-kpis pro-kpis">' + ETAPES.map(function (e) {
      var k = e.id !== 'decline' && par[e.id].some(aRelancer), choisi = vue.proEtape === e.id;
      return '<button type="button" class="part-kpi pro-tuile pro-t-' + e.id + (k ? ' alerte' : '') + '" id="pro-e-' + e.id + '" data-pro-etape="' + e.id + '" aria-pressed="' + choisi + '" title="' + (choisi ? 'Revoir toutes les étapes' : 'Voir seulement cette étape') + '">' +
        '<span class="part-kpi-lib">' + esc(e.lib) + '</span><b class="part-kpi-val"><span class="chiffre">' + par[e.id].length + '</span></b><span class="part-kpi-sous">' + esc(sousDe(e)) + '</span></button>';
    }).join('') +
      kpi('Potentiel en discussion', '<span class="chiffre">' + fmt(pot) + '</span><small> € HT</small>', 'si tout signe', false, 'pro-pot') + '</div>';
    // Barre de recherche et de filtres (les nombres comptent toutes les marques suivies)
    var nFam = {}, nCan = {}; L.forEach(function (p) { var f = familleDe(p), c = canalDe(p); nFam[f] = (nFam[f] || 0) + 1; if (c) nCan[c] = (nCan[c] || 0) + 1; });
    var fams = FAMILLES.map(function (f) { return [f[0], f[1]]; }).concat([['autre', 'Autres']]).filter(function (f) { return nFam[f[0]]; });
    h += '<div class="pro-barre" role="search">' +
      '<label class="pro-recherche"><span class="ui-sr">Rechercher une marque</span><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/></svg>' +
        '<input type="search" id="pro-q" autocomplete="off" spellcheck="false" placeholder="Marque, contact, e-mail…" title="Cherche dans le nom, le contact, l\'e-mail, l\'Instagram et la catégorie" value="' + esc(vue.proQ) + '"></label>' +
      '<select id="pro-fam" aria-label="Famille de marques"><option value="">Toutes les familles</option>' + fams.map(function (f) { return '<option value="' + f[0] + '"' + (vue.proFam === f[0] ? ' selected' : '') + '>' + esc(f[1]) + ' (' + nFam[f[0]] + ')</option>'; }).join('') + '</select>' +
      '<select id="pro-canal" aria-label="Canal de contact"><option value="">Tous les canaux</option>' + Object.keys(CANAUX).filter(function (c) { return nCan[c]; }).map(function (c) { return '<option value="' + c + '"' + (vue.proCanal === c ? ' selected' : '') + '>' + CANAUX[c] + ' (' + nCan[c] + ')</option>'; }).join('') + '</select>' +
      '<button type="button" class="pro-du-btn' + (dus.length ? ' pro-du-oui' : '') + '" id="pro-du" data-pro-du aria-pressed="' + !!vue.proDue + '">Relance due <b>' + dus.length + '</b></button>' +
      (ecr ? '<button type="button" class="btn lime pro-ajout-btn" data-pro-ajout>Ajouter un prospect</button>' : '') + '</div>';
    h += '<div id="pro-res">' + resultats() + '</div>' +
      '<p class="doux pro-pied">Aucun e-mail ne part tout seul : la fiche prépare le texte, vous l\'envoyez depuis contact@. Les prix restent dans le dossier des offres, jamais dans un premier message. Les marques du fichier de prospection se mettent à jour à chaque synchronisation, sauf en négociation ou signées. Une marque passée à « Signée » rejoint la liste des partenaires.</p>';
    return h;
  }

  // Fiche contact : panneau latéral, adresse propre /partenaires/fiches/prospection/<slug> (le retour arrière la ferme)
  function ficheProspect(p) {
    var d = p.donnees || {}, e = etapeDe(p), ecr = ecrOutil(), t = aujourdhui(), C = contactsDe(p).reverse(), c = canalDe(p), ig = pseudoInsta(p), site = lienSur(d.site), form = lienSur(d.formulaire);
    var ligne = function (lib, val) { return '<dt>' + lib + '</dt><dd>' + (val || '<span class="doux">non renseigné</span>') + '</dd>'; };
    var h = '<div class="pro-fiche" data-pro-fiche="' + esc(p.id) + '">' +
      '<div class="pro-f-etat"><span class="pro-f-etape pro-fe-' + e + '">' + esc(LIB_ETAPE[e] || e) + '</span>' +
        (c ? '<span class="pro-canal pro-c-' + c + '">' + CANAUX[c] + '</span>' : '') +
        (p.palier ? '<span class="pro-palier pro-' + esc(p.palier) + '">' + esc(PALIERS[p.palier] || p.palier) + '</span>' : '') + '</div>' +
      (d.categorie || familleDe(p) !== 'autre' ? '<p class="pro-f-cat">' + esc([d.categorie, libFamille(familleDe(p))].filter(Boolean).join(' · ')) + '</p>' : '');
    if (aRelancer(p)) h += '<p class="pro-f-alerte">' + (d.prochaine < t ? (e === 'jamais' ? 'Premier contact prévu le ' : 'Relance prévue le ') + esc(dateCourte(d.prochaine)) + ' : en retard' : (e === 'jamais' ? 'À contacter aujourd\'hui' : 'À relancer aujourd\'hui')) + '</p>';
    if (d.sans_gluten && e !== 'decline') h += '<p class="pro-schar">Marque sans gluten : le contrat Schär impose de prévenir Schär avant de signer.</p>';
    // Coordonnées
    h += '<section class="pro-f-bloc"><h3>Contact</h3><dl class="pro-f-dl">' +
      ligne('Nom', esc(p.contact_nom || '')) +
      ligne('E-mail', p.contact_email ? '<a href="mailto:' + esc(p.contact_email) + '">' + esc(p.contact_email) + '</a>' : '') +
      ligne('Instagram', ig ? '<a href="https://www.instagram.com/' + esc(ig) + '/" target="_blank" rel="noopener">@' + esc(ig) + '</a>' : esc(d.instagram || '')) +
      (d.telephone ? ligne('Téléphone', esc(d.telephone)) : '') +
      (d.site ? ligne('Site', site ? '<a href="' + esc(site) + '" target="_blank" rel="noopener">' + esc(site.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')) + '</a>' : esc(d.site)) : '') +
      (d.formulaire ? ligne('Formulaire', form ? '<a href="' + esc(form) + '" target="_blank" rel="noopener">' + esc(court(form.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''), 60)) + '</a>' : esc(d.formulaire)) : '') + '</dl>';
    if (ecr && !duFichier(p)) h += '<details class="pro-f-modif"><summary>Modifier les coordonnées</summary><form class="pro-f-form" data-pro-coord="' + esc(p.id) + '">' +
      '<label class="ui-champ"><span class="ui-champ-libelle">Nom du contact</span><input name="contact_nom" maxlength="160" value="' + esc(p.contact_nom || '') + '"></label>' +
      '<label class="ui-champ"><span class="ui-champ-libelle">E-mail</span><input name="contact_email" type="email" maxlength="200" value="' + esc(p.contact_email || '') + '"></label>' +
      '<label class="ui-champ"><span class="ui-champ-libelle">Instagram</span><input name="instagram" maxlength="80" placeholder="@compte" value="' + esc(d.instagram || '') + '"></label>' +
      '<label class="ui-champ"><span class="ui-champ-libelle">Téléphone</span><input name="telephone" maxlength="60" value="' + esc(d.telephone || '') + '"></label>' +
      '<label class="ui-champ"><span class="ui-champ-libelle">Site</span><input name="site" maxlength="200" placeholder="https://" value="' + esc(d.site || '') + '"></label>' +
      '<label class="ui-champ"><span class="ui-champ-libelle">Formulaire de contact</span><input name="formulaire" maxlength="300" placeholder="https://" value="' + esc(d.formulaire || '') + '"></label>' +
      '<label class="ui-champ"><span class="ui-champ-libelle">Note</span><textarea name="note" rows="2" maxlength="500">' + esc(p.note || '') + '</textarea></label>' +
      '<div class="pro-f-actions"><button type="submit" class="btn">Enregistrer</button></div></form></details>';
    h += '</section>';
    // Suivi : étape, relance, contact du jour
    h += '<section class="pro-f-bloc"><h3>Suivi</h3>';
    if (ecr) {
      h += '<div class="pro-f-suivi"><label class="ui-champ"><span class="ui-champ-libelle">Étape</span><select data-pro-statut="' + esc(p.id) + '">' +
          CHOIX_STATUT.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === p.statut ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select></label>' +
        (p.statut !== 'decline' ? '<label class="ui-champ"><span class="ui-champ-libelle">' + (e === 'jamais' ? 'Premier contact prévu le' : 'Prochaine relance') + '</span><input type="date" data-pro-date="' + esc(p.id) + '" value="' + esc(d.prochaine || '') + '"></label>' : '') + '</div>';
      if (p.statut !== 'decline') h += '<form class="pro-f-contact" data-pro-contact-form="' + esc(p.id) + '"><label class="ui-champ"><span class="ui-champ-libelle">Ce qui a été fait aujourd\'hui <small>(facultatif)</small></span>' +
        '<textarea name="note" rows="2" maxlength="300" placeholder="E-mail à la responsable partenariats, DM Instagram, appel…"></textarea></label>' +
        '<div class="pro-f-actions"><button type="submit" class="btn">Contact fait aujourd\'hui</button>' +
        '<button type="button" class="btn sec" data-pro-mail="' + esc(p.id) + '">' + (p.contact_email ? 'Préparer l\'e-mail' : 'Copier le message') + '</button>' +
        (!p.contact_email && form ? '<a class="btn sec" href="' + esc(form) + '" target="_blank" rel="noopener">Ouvrir le formulaire</a>' : '') + '</div>' +
        '<p class="ui-aide">Ajouté à l\'historique ; la relance passe dans ' + (DELAI[p.statut] || 7) + ' jours.</p></form>';
    } else {
      h += '<dl class="pro-f-dl">' + ligne('Étape', esc(LIB_ETAPE[e] || e)) + ligne(e === 'jamais' ? 'Premier contact prévu' : 'Prochaine relance', d.prochaine ? esc(dateCourte(d.prochaine)) : '') + '</dl>';
    }
    h += '</section>';
    // Historique
    h += '<section class="pro-f-bloc"><h3>Historique des contacts <small>' + C.length + '</small></h3>' + (C.length
      ? '<ol class="pro-f-histo">' + C.map(function (x) {
          return '<li><b>' + esc(dateCourte(x.le.slice(0, 10))) + '</b><span>' + (x.note ? esc(x.note) : '<span class="doux">Contact noté, sans détail</span>') + (x.par ? ' <small class="doux">· ' + esc(x.par) + '</small>' : '') + '</span></li>';
        }).join('') + '</ol>'
      : '<p class="doux pro-f-vide">Aucun contact pour l\'instant.</p>') + '</section>';
    var note = noteUtile(p);
    if (note) h += '<section class="pro-f-bloc"><h3>Note</h3><p class="pro-f-note">' + esc(note) + '</p></section>';
    // Origine, liens, corbeille
    h += '<p class="doux pro-f-source">' + (duFichier(p)
      ? 'Marque du fichier de prospection : contacts, canal, Instagram et formulaire se mettent à jour à chaque synchronisation' + (p.statut === 'negociation' ? ' (plus en négociation)' : '') + '.'
      : 'Ajoutée dans le Dashboard' + (p.cree_le ? ' le ' + esc(dateCourte(String(p.cree_le).slice(0, 10))) : '') + '.') +
      (p.maj_le ? ' Mise à jour le ' + esc(jour(p.maj_le)) + (p.maj_par ? ' par ' + esc(p.maj_par) : '') + '.' : '') + '</p>';
    var pied = [];
    if (p.statut === 'proposition' || p.statut === 'negociation') pied.push('<a class="btn sec" href="' + lien(p.slug) + '">Ouvrir sa fiche partenaire</a>');
    if (moi().admin && !duFichier(p) && (p.statut === 'prospect' || p.statut === 'decline')) pied.push('<button type="button" class="btn rouge" data-pro-suppr="' + esc(p.id) + '">Supprimer ce prospect</button>');
    else if (duFichier(p) && ecr) pied.push('<span class="doux pro-f-garde">Pour l\'écarter, passez-la en « Déclinée » : la synchronisation la recréerait.</span>');
    if (pied.length) h += '<div class="pro-f-pied">' + pied.join('') + '</div>';
    return h + '</div>';
  }
  // Note d'une marque du fichier : « catégorie · canal : x · prochaine étape : … » ; catégorie et canal sont déjà affichés
  function noteUtile(p) {
    var n = String(p.note || '').trim(), cat = String((p.donnees || {}).categorie || '').trim();
    if (!n || !duFichier(p)) return n;
    if (cat && n.indexOf(cat) === 0) n = n.slice(cat.length);
    n = n.split(' · ').map(function (x) { return x.trim(); }).filter(function (x) { return x && !/^canal : /.test(x); }).join(' · ');
    return n ? n.charAt(0).toUpperCase() + n.slice(1) : '';
  }
  function routeFiche() { var m = /^#\/partenaires\/fiches\/prospection\/([^/?]+)/.exec(FLORE_ROUTE.hash()); return m ? decodeURIComponent(m[1]) : null; }
  function allerFiche(slug) { FLORE_ROUTE.aller(lien('prospection', slug), true); }
  function quandFicheFermee() {
    vue.proPanneau = false;
    if (!vue.ouverte || !routeFiche()) return;   // déjà quittée par l'adresse (retour arrière, autre écran)
    if (vue.proPousse) { vue.proPousse = false; history.back(); } else FLORE_ROUTE.aller(lien('prospection'), true);
    if (vue.aRelire) { vue.aRelire = false; relireMaintenant(); }
  }
  function majFicheProspect() {
    var UI = window.FLORE_UI; if (!UI || !UI.panneau) return;
    var p = vue.proFiche && D.partenaires.find(function (x) { return x.slug === vue.proFiche; });
    if (p && prospects().indexOf(p) < 0) p = null;
    if (!p) {
      if (vue.proPanneau) { vue.proPanneau = false; UI.panneau.fermer(); }
      if (vue.proFiche && dejaLu) { vue.proFiche = null; FLORE_ROUTE.aller(lien('prospection'), true); }
      return;
    }
    var avant = vue.proPanneau && document.querySelector('.ui-panneau-corps'), haut = avant ? avant.scrollTop : 0;
    var L = ordreAffiche(), i = L.indexOf(p);
    vue.proPanneau = true;
    var corps = UI.panneau.ouvrir({ titre: p.nom, contenu: ficheProspect(p), fermer: quandFicheFermee,
      precedent: i > 0 ? function () { allerFiche(L[i - 1].slug); } : null,
      suivant: i >= 0 && i < L.length - 1 ? function () { allerFiche(L[i + 1].slug); } : null });
    if (haut && corps) corps.scrollTop = haut;
  }
  function formAjout() {
    return '<form class="pro-f-form" data-pro-form>' +
      '<label class="ui-champ"><span class="ui-champ-libelle">Marque</span><input name="nom" required maxlength="160"></label>' +
      '<label class="ui-champ"><span class="ui-champ-libelle">Offre visée</span><select name="palier"><option value="digital">Digital</option><option value="officiel">Officiel</option><option value="majeur">Majeur</option><option value="media">Média</option><option value="autre">Autre</option></select></label>' +
      '<label class="ui-champ"><span class="ui-champ-libelle">Contact</span><input name="contact_nom" maxlength="160" placeholder="Prénom Nom"></label>' +
      '<label class="ui-champ"><span class="ui-champ-libelle">E-mail</span><input name="contact_email" type="email" maxlength="200"></label>' +
      '<label class="ui-champ"><span class="ui-champ-libelle">Instagram</span><input name="instagram" maxlength="80" placeholder="@compte"></label>' +
      '<label class="ui-champ"><span class="ui-champ-libelle">Site</span><input name="site" maxlength="200" placeholder="https://"></label>' +
      '<label class="ui-champ"><span class="ui-champ-libelle">Pourquoi eux</span><input name="note" maxlength="500" placeholder="Une phrase"></label>' +
      '<label class="pro-sg"><input type="checkbox" name="sans_gluten"> Marque de produits sans gluten (le contrat Schär impose de les prévenir avant de signer)</label>' +
      '<div class="pro-f-actions"><button type="submit" class="btn">Ajouter</button><span class="pro-form-msg doux" role="status"></span></div></form>';
  }
  // ---------------------------------------------------------------- Pack Digital à 1 000 € HT : de la demande du site au partenaire livré
  // Demande (page /partenaires/) → Ouvrir son espace si besoin (fiche piste, la marque remplit sa fiche et sa facturation, rien n'est accepté,
  // 20/12/2026) → Accepter (décision distincte, garde Schär pour les marques d'aliments sans gluten) → lien de paiement de la facture
  // Pennylane → Payée (partenaire signé, livrables datés, ligne de recette au BP). Aucun e-mail ne part tout seul.
  var PD_CAT = { alimentaire_sg: 'Aliments sans gluten sous sa marque', alimentaire: 'Alimentaire', boisson: 'Boissons', sante: 'Santé, bien-être', cosmetique: 'Cosmétique', service: 'Service, appli, média', autre: 'Autre' };
  var PD_ST = { nouvelle: ['À étudier', 'prd-p-new'], acceptee: ['Paiement attendu', ''], payee: ['Payé, à livrer', ''], refusee: ['Refusée', ''] };
  function nbDigital() { return (D.digital || []).filter(function (d) { return d.statut === 'nouvelle' || (d.statut === 'acceptee' && !d.lien_paiement); }).length; }
  function joursDepuis(s) { return s ? Math.floor((new Date(aujourdhui() + 'T12:00:00') - new Date(s + 'T12:00:00')) / 864e5) : null; }
  function mailDigital(d) {
    var objet = 'FLORE · votre Pack Partenaire Digital', bj = 'Bonjour ' + d.prenom + ',\n\n', sig = '\n\nBelle journée,\nL\'équipe FLORE\nhttps://flore-festival.fr';
    var corps = d.statut === 'acceptee' && d.lien_paiement
      ? 'Merci pour votre demande : nous sommes ravis d\'accueillir ' + d.marque + ' parmi les partenaires de FLORE.\n\nVotre facture est prête dans votre espace partenaire (https://espace.flore-festival.fr/partenaire/), ou directement ici : ' + d.lien_paiement + '\n\nDès le paiement reçu, nous préparons votre post d\'annonce. Pourriez-vous nous envoyer votre logo (SVG ou PNG en haute définition) et les liens à mettre en avant ?'
      : d.statut === 'payee'
        ? 'Votre paiement est bien reçu, merci. Bienvenue parmi les partenaires de FLORE !\n\nNous préparons votre post d\'annonce et votre place sur la page Partenaires. Si ce n\'est pas déjà fait, envoyez-nous votre logo (SVG ou PNG en haute définition) et les liens à mettre en avant.'
        : d.statut === 'refusee'
          ? 'Merci pour l\'intérêt que vous portez à FLORE. Nous ne pouvons pas donner suite à votre demande de Pack Partenaire Digital pour cette première édition, et nous gardons précieusement votre contact pour la suite.'
          : d.statut === 'acceptee'
            ? 'Bonne nouvelle : votre demande de Pack Partenaire Digital pour ' + d.marque + ' est acceptée, et votre espace partenaire est ouvert.\n\nConnectez-vous sur https://espace.flore-festival.fr/partenaire/ avec cette adresse (' + d.email + ') : vous recevez un code à 6 chiffres, sans mot de passe. Complétez-y votre facturation, le lien de paiement en ligne apparaîtra ensuite au même endroit.'
            : d.statut === 'nouvelle' && espaceOuvert(d)
              ? 'Merci pour votre demande de Pack Partenaire Digital pour ' + d.marque + '.\n\nNous vous avons ouvert un espace partenaire FLORE : https://espace.flore-festival.fr/partenaire/\nConnectez-vous avec cette adresse (' + d.email + ') : vous recevez un code à 6 chiffres, sans mot de passe.\n\nVous pouvez y présenter votre marque et compléter votre facturation. Nous étudions votre demande et revenons vers vous très vite, directement dans cet espace.'
              : 'Merci pour votre demande de Pack Partenaire Digital pour ' + d.marque + '. Nous revenons vers vous très vite.';
    return { objet: objet, texte: bj + corps + sig };
  }
  function factOk(d) { return !!(d.raison_sociale && d.adresse); }
  // Espace avant l'accord (20/12/2026, Morgan : « avoir un compte ne veut pas dire avoir l'acceptation du deal ») :
  // la colonne espace_ouvert_le dit que la migration 20261220230000 est appliquée ; sans elle, l'espace s'ouvre à l'acceptation comme avant.
  function espaceAvantAccord(d) { return !!d && Object.prototype.hasOwnProperty.call(d, 'espace_ouvert_le'); }
  function espaceOuvert(d) { var p = d && d.partenaire_id ? partenaire(d.partenaire_id) : null; return !!(p && p.acces_ouvert && (p.emails_acces || []).indexOf(d.email) >= 0); }
  // Fiche remplie par la marque dans son espace (partenaires.donnees.fiche_marque) : notre base de données des marques
  var FICHE_MARQUE = [['activite', 'Activité'], ['pays', 'Pays'], ['creation', 'Création'], ['distribution', 'Où trouver ses produits'], ['labels', 'Labels'], ['public', 'Public'], ['attentes', 'Attentes'], ['reseaux', 'Autres réseaux']];
  function ficheMarqueHtml(p) {
    var f = p && p.donnees && p.donnees.fiche_marque;
    if (!f || typeof f !== 'object') return '';
    var l = FICHE_MARQUE.filter(function (c) { return f[c[0]]; });
    if (!l.length) return '';
    return '<dl class="pd-fiche-l">' + l.map(function (c) { return '<dt>' + c[1] + '</dt><dd>' + esc(String(f[c[0]])).replace(/\n/g, '<br>') + '</dd>'; }).join('') + '</dl>' +
      (f.maj_le ? '<small class="doux">Mise à jour ' + esc(jour(f.maj_le)) + '</small>' : '');
  }
  function blocAccesDigital(d, acc) {
    var nv = d.statut === 'nouvelle';
    return '<div class="pd-acces' + (acc ? ' ok' : '') + '"><b>' + (acc ? 'Espace partenaire ouvert pour ' + esc(d.email) : 'Espace partenaire pas encore ouvert') + '</b><small>' +
      (acc ? (nv ? 'La marque y crée sa fiche et sa facturation. La demande reste à décider : aucun lien de paiement avant votre accord. Aucun e-mail ne part tout seul.'
                 : 'La marque y complète sa facturation et y trouve le lien de paiement. Aucun e-mail ne part tout seul.')
           : (nv ? 'Ouvrez-le pour que la marque crée sa fiche et sa facturation. Ce n\'est pas une acceptation : vous décidez ensuite, le lien de paiement n\'apparaît qu\'après votre accord.'
                 : 'Ouvrez-le pour que la marque complète sa facturation et paie en ligne.')) + '</small>' +
      (acc ? '<button class="prd-btn prd-oui" data-pd-code="' + d.id + '">Envoyer le code de connexion</button>' : moi().admin ? '<button class="prd-btn prd-oui" data-pd-espace="' + d.id + '">Ouvrir son espace</button>' : '<small>Seul l\'administrateur ouvre un espace partenaire.</small>') + '</div>';
  }
  function saisieFactDigital(d) {
    return '<details class="pd-saisie"><summary>Saisir la facturation vous-même</summary><form data-pd-fact="' + d.id + '"><label>Raison sociale<input name="rs" maxlength="160" required></label><label>Adresse de facturation<input name="adresse" maxlength="300" required placeholder="Rue, code postal, ville"></label><label>SIRET <small>(facultatif)</small><input name="siret" maxlength="20" inputmode="numeric"></label><label>TVA intracommunautaire <small>(facultatif)</small><input name="tva" maxlength="20"></label><div><button class="prd-btn" type="submit">Enregistrer</button><button class="prd-btn" type="button" data-pd-fact-annuler>Annuler</button></div></form></details>';
  }
  function carteDigital(d, ecr) {
    var st = PD_ST[d.statut] || PD_ST.nouvelle, sg = d.categorie === 'alimentaire_sg', j = joursDepuis(d.schar_prevenu_le), p = d.partenaire_id ? partenaire(d.partenaire_id) : null;
    var h = '<article class="prd-carte pd-carte pd-' + d.statut + '"><header><div><h3>' + esc(d.marque) + '</h3><p>' + esc(d.prenom + ' ' + d.nom) + (d.fonction ? ' · ' + esc(d.fonction) : '') + '</p></div><span class="prd-pill ' + st[1] + '">' + st[0] + '</span></header>' +
      '<div class="prd-objets"><span class="prd-obj' + (sg ? ' pd-sg' : '') + '">' + esc(PD_CAT[d.categorie] || d.categorie) + '</span>' +
      (d.site ? '<a class="prd-obj pd-lien" href="' + esc(d.site) + '" target="_blank" rel="noopener">' + esc(d.site.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')) + '</a>' : '') +
      (d.instagram ? '<a class="prd-obj pd-lien" href="https://www.instagram.com/' + encodeURIComponent(d.instagram) + '/" target="_blank" rel="noopener">@' + esc(d.instagram) + '</a>' : '') + '</div>';
    if (d.message) h += '<p class="prd-sujet">' + esc(d.message).replace(/\n/g, '<br>') + '</p>';
    h += '<p class="prd-coord"><a href="mailto:' + esc(d.email) + '">' + esc(d.email) + '</a>' + (d.telephone ? ' · <a href="tel:' + esc(d.telephone.replace(/[^0-9+]/g, '')) + '">' + esc(d.telephone) + '</a>' : '') + '</p>' +
      (factOk(d) ? '<p class="pd-fact"><b>Facturation</b> ' + esc(d.raison_sociale) + ' · ' + esc(d.adresse) + (d.siret ? ' · SIRET ' + esc(d.siret) : '') + (d.tva_intra ? ' · TVA ' + esc(d.tva_intra) : '') + '</p>'
        : '<p class="pd-fact pd-manque"><b>Facturation</b> à compléter par la marque dans son espace partenaire' + (d.statut === 'nouvelle' && !espaceAvantAccord(d) ? ', une fois la demande acceptée' : '') + '</p>');
    var fm = ficheMarqueHtml(p);
    if (fm) h += '<details class="pd-fiche"><summary>Fiche remplie par la marque</summary>' + fm + '</details>';
    if (d.statut === 'nouvelle') {
      // Contrat Schär, art. 4.1 (lecture stricte) : tout partenaire Digital est annoncé par écrit à Schär avant la signature.
      // Bloquant dans la base seulement pour une marque d'aliments sans gluten ; un rappel pour les autres.
      var tSchar = sg ? (j === null ? 'Contrat Schär : prévenir Schär avant d\'accepter' : j >= 14 ? 'Schär prévenu le ' + dateCourte(d.schar_prevenu_le) + ' : vous pouvez accepter' : 'Schär prévenu le ' + dateCourte(d.schar_prevenu_le) + ' : acceptation possible dans ' + (14 - j) + ' jour' + (14 - j > 1 ? 's' : ''))
        : (j === null ? 'Contrat Schär : prévenir Schär avant de signer' : j >= 14 ? 'Schär prévenu le ' + dateCourte(d.schar_prevenu_le) + ' : délai passé, sans réponse c\'est accordé' : 'Schär prévenu le ' + dateCourte(d.schar_prevenu_le) + ' : réponse attendue d\'ici ' + (14 - j) + ' jour' + (14 - j > 1 ? 's' : ''));
      h += '<div class="pd-schar' + (j !== null && j >= 14 ? ' ok' : '') + (sg ? '' : ' pd-schar-doux') + '"><b>' + tSchar + '</b>' +
        '<small>' + (sg ? 'Marque d\'aliments sans gluten : Schär doit être prévenu par écrit, 10 jours ouvrés avant la signature.' : 'Article 4.1 : tout partenaire Digital est annoncé par écrit à Schär avant la signature. Schär a 10 jours ouvrés pour répondre, sans réponse c\'est accordé.') + '</small>' +
        (ecr && j === null ? '<button class="prd-btn" data-pd="schar" data-id="' + d.id + '">Schär prévenu aujourd\'hui</button>' : '') + '</div>';
    }
    var acc = espaceOuvert(d);
    if (d.statut === 'nouvelle' && espaceAvantAccord(d)) {
      h += '<div class="pd-etapes"><span class="' + (acc ? 'fait' : 'cours') + '">' + (acc ? 'Espace ouvert' : 'Ouvrir l\'espace') + '</span><span class="' + (acc ? 'cours' : '') + '">Votre accord</span><span>Lien de paiement</span><span>Payé</span></div>';
      h += blocAccesDigital(d, acc);
      if (ecr && !factOk(d)) h += saisieFactDigital(d);
    }
    if (d.statut === 'acceptee') {
      h += '<div class="pd-etapes"><span class="fait">Acceptée</span><span class="' + (d.lien_paiement ? 'fait' : 'cours') + '">Lien de paiement</span><span>Payé</span></div>';
      h += blocAccesDigital(d, acc);
      if (ecr && !factOk(d)) h += saisieFactDigital(d);
      if (ecr && factOk(d)) h += '<form class="pd-lien-form" data-pd-lien="' + d.id + '"><label>Lien de paiement de la facture Pennylane<input name="lien" type="url" required placeholder="https://…" value="' + esc(d.lien_paiement || '') + '"></label><button class="prd-btn" type="submit">' + (d.lien_paiement ? 'Remplacer' : 'Enregistrer') + '</button></form>' +
        (d.lien_paiement ? '' : '<p class="pd-aide">Créez la facture de 1 000 € HT dans Pennylane (client : ' + esc(d.raison_sociale) + '), activez le paiement en ligne, puis collez son lien ici.</p>');
    }
    if (d.statut === 'payee') h += '<p class="prd-fait">Payé le ' + esc(dateCourte(d.paye_le)) + ' · partenaire signé à 1 000 € HT, livrables datés jusqu\'au festival et ligne de recette au BP' + (p ? ' · <a href="' + lien(p.slug, 'livrables') + '">Voir les livrables</a>' : '') + '</p>';
    if (ecr) {
      h += '<div class="prd-dec">';
      if (d.statut === 'nouvelle') h += '<button class="prd-btn prd-oui" data-pd="accepter" data-id="' + d.id + '"' + (sg && (j === null || j < 14) ? ' disabled title="Prévenez Schär d\'abord"' : '') + '>Accepter</button><button class="prd-btn prd-non" data-pd="refuser" data-id="' + d.id + '">Refuser</button>';
      else if (d.statut === 'acceptee') h += '<button class="prd-btn prd-oui" data-pd="payee" data-id="' + d.id + '">Paiement reçu</button><button class="prd-btn prd-non" data-pd="refuser" data-id="' + d.id + '">Refuser</button>';
      else if (d.statut === 'refusee') h += '<button class="prd-btn" data-pd="rouvrir" data-id="' + d.id + '">Rouvrir</button>';
      h += '<button class="prd-btn" data-pd-mail="' + d.id + '">E-mail</button><small>' + (d.source === 'site' ? 'Page Partenaires' : 'Dashboard') + ' · ' + esc(jour(d.cree_le)) + '</small></div>';
    }
    return h + '</article>';
  }
  function packDigital() {
    var L = D.digital || [], ecr = ecrOutil(), payes = L.filter(function (d) { return d.statut === 'payee'; }), att = L.filter(function (d) { return d.statut === 'acceptee'; });
    var h = '<div class="prd-kpis"><div><b>' + L.filter(function (d) { return d.statut === 'nouvelle'; }).length + '</b><span>à étudier</span></div>' +
      '<div><b>' + att.length + '</b><span>paiement attendu</span></div><div><b>' + payes.length + '</b><span>partenaire' + (payes.length > 1 ? 's' : '') + ' Digital payé' + (payes.length > 1 ? 's' : '') + '</span></div>' +
      '<div><b>' + fmt(payes.length * 1000) + '</b><span>€ HT encaissés · ' + fmt(att.length * 1000) + ' attendus</span></div></div>';
    if (moi().admin) h += '<div class="prd-inter' + (D.digitalOuvert ? ' on' : '') + '"><span></span><div><b>Offre Pack Digital sur le site : ' + (D.digitalOuvert ? 'ouverte' : 'fermée') + '</b><small>' +
      (D.digitalOuvert ? 'La page /partenaires/ enregistre les demandes ici.' : 'Fermée, le formulaire de la page /partenaires/ envoie les demandes par e-mail à contact@.') + '</small></div>' +
      '<button class="prd-btn ' + (D.digitalOuvert ? '' : 'prd-oui') + '" data-pd="offre">' + (D.digitalOuvert ? 'Fermer' : 'Ouvrir l\'offre') + '</button></div>';
    var ordre = L.slice().sort(function (a, b) { var o = { nouvelle: 0, acceptee: 1, payee: 2, refusee: 3 }; return (o[a.statut] - o[b.statut]) || (a.cree_le < b.cree_le ? 1 : -1); });
    h += ordre.length ? '<div class="prd-liste">' + ordre.map(function (d) { return carteDigital(d, ecr); }).join('') + '</div>'
      : '<div class="prd-vide">Aucune demande pour l\'instant. Les marques qui demandent le Pack Digital sur la page Partenaires arriveront ici' + (D.digitalOuvert ? '.' : ' dès que l\'offre sera ouverte.') + '</div>';
    return h + '<p class="doux pro-pied">Le pack : 1 post d\'annonce dédié, 3 stories dédiées avec lien réparties jusqu\'au festival, la story à la une des partenaires, le logo et le lien sur la page Partenaires, un jeu concours de 2 invitations, la mention « Partenaire Digital FLORE 2027 », un bilan chiffré après le festival. La facture est toujours créée dans Pennylane. Aucun e-mail ne part tout seul : « E-mail » prépare le texte.</p>';
  }
  async function agirDigital(id, action, lienP, b) {
    var dX = (D.digital || []).find(function (x) { return x.id === id; });
    if (action === 'accepter' && !(await window.FLORE_UI.confirmer(b, { texte: 'Accepter la demande de ' + (dX ? dX.marque : 'cette marque') + ' ?',
        consequence: (dX && !dX.schar_prevenu_le ? 'Schär n\'est pas encore prévenu (contrat, article 4.1 : par écrit avant de signer). ' : '') + 'Le deal est accepté : vous pourrez poser le lien de paiement. Aucun e-mail ne part.', ok: 'Accepter' }))) return;
    if (action === 'refuser' && !(await window.FLORE_UI.confirmer(b, { texte: 'Refuser cette demande ?', consequence: 'Aucun e-mail ne part. Elle reste rouvrable.', danger: true, ok: 'Refuser' }))) return;
    if (action === 'payee' && !(await window.FLORE_UI.confirmer(b, { texte: 'Paiement reçu sur le compte ?', consequence: 'Le partenaire passe signé à 1 000 € HT, ses livrables et sa ligne au BP sont créés.', ok: 'Oui, paiement reçu' }))) return;
    if (b) b.disabled = true;
    var r = await api.client.rpc('partenaire_digital_agir', { p_id: id, p_action: action, p_lien: lienP || null });
    if (r.error) { window.QG.toast(erreurTexte(r.error)); if (b) b.disabled = false; return; }
    if (action === 'accepter' && moi().admin) {
      var dA = dX;
      if (dA && espaceOuvert(dA)) { window.QG.toast('Acceptée. Posez le lien de paiement dès que la facture Pennylane est prête.'); relireMaintenant(); return; }
      var rA = !dA ? { error: null } : espaceAvantAccord(dA) ? await api.client.rpc('partenaire_digital_agir', { p_id: id, p_action: 'espace', p_lien: null })
        : await api.client.rpc('espace_acces_donner', { p_espace: 'partenaire', p_email: dA.email, p_prenom: dA.prenom, p_nom: dA.nom, p_structure: dA.marque, p_cible: r.data.partenaire_id, p_type: null });
      window.QG.toast(rA.error ? 'Acceptée, partenaire créé. Espace non ouvert : ' + erreurTexte(rA.error) : 'Acceptée : partenaire créé et espace ouvert. Envoyez le code de connexion quand vous voulez.');
      relireMaintenant(); return;
    }
    window.QG.toast({ accepter: 'Acceptée : partenaire créé. L\'administrateur ouvre son espace', payee: 'Payé : partenaire signé, ' + r.data.livrables_crees + ' livrables créés, BP à jour', lien: 'Lien de paiement enregistré', schar: 'Noté : Schär prévenu aujourd\'hui', refuser: 'Demande refusée', rouvrir: 'Demande rouverte' }[action] || 'Enregistré');
    relireMaintenant();
  }
  async function majProspect(id, patch, donnees, msg) {
    var p = partenaire(id); if (!p) return;
    if (donnees) patch.donnees = Object.assign({}, p.donnees || {}, donnees);
    var r = await api.client.from('partenaires').update(patch).eq('id', id).select('id');
    if (r.error || !r.data.length) { window.QG.toast(erreurTexte(r.error || { code: '42501' })); return; }
    window.QG.toast(msg); await lire(); rendre();
  }

  // ---------------------------------------------------------------- Synthèse : où on en est en trois secondes
  // Trois tuiles (prochaine action, livrables, argent), puis ce qui vient et le dernier échange ; le détail complet
  // (échéances du contrat, activation, conférences) reste à un clic, replié.
  function blocSynthese(p, e, docs) {
    e = e || etatGlobal(p);
    var A = e.A, msg = actionMessage(p), a = argent(p);
    var princ = e.att ? { attente: e.att, absence: e.ab } : msg || A[0] || null;
    var ensuite = e.att || msg ? A[0] : A[1];
    var h = '';
    if (p.statut !== 'signe') h += '<p class="part-avert">Pas encore signé : ce partenaire n\'a pas de fiche dans la liste. Son suivi est dans la <a href="' + lien('prospection', p.slug) + '">prospection</a>.</p>';
    h += '<div class="pf-tuiles">' + tuileAction(p, princ, ensuite) + tuileLiv(p, bilanLiv(p.id)) + tuileArgent(p, a, A) + '</div>';
    if (a.ecart) h += '<p class="part-avert">La fiche indique ' + esc(euros(a.fiche)) + ', le BP 2027 ' + esc(euros(a.prevu)) + ' (ligne ' + esc(a.code) + ') : le BP fait foi.' + (voitCompta() ? ' <a href="#/compta/budget">Ouvrir le BP 2027</a>' : '') + '</p>';
    h += '<div class="pf-deux">' + blocAvenir(p, A) + blocEchange(p) + '</div>';
    h += blocFrise(p) + blocActivation(p) + (aConf(p) ? blocConfRepli(p) : '') + liensPartenaire(p, docs || D.docs.filter(function (d) { return d.partenaire_id === p.id; }));
    return h;
  }
  function tuileAction(p, x, ensuite) {
    var h = '<section class="pf-tuile pf-action' + (x && x.attente ? (x.absence && x.absence.due ? ' ton-action' : ' ton-attente') : x && x.retard && !x.excuse ? ' ton-retard' : x && x.message ? ' ton-action' : '') + '"><h3 class="pf-lib">Prochaine action</h3>';
    if (!x) return h + '<p class="pf-quoi">Rien de daté pour l\'instant</p><p class="pf-ctx">Aucune échéance ouverte au contrat, aux livrables ni à la mise en place.</p></section>';
    if (x.attente) {
      var t = x.attente, ab = x.absence;
      h += '<div class="pf-act">' + (ab && ab.due ? pastilleQui('flore', 'FLORE') + '<p class="pf-quoi">Relancer ' + esc(ab.qui) + '</p>'
          : pastilleQui('partenaire', t.qui) + '<p class="pf-quoi">' + (ab ? 'En congés' + (ab.jusqua ? ' jusqu\'à ' + esc(ab.jusqua) : '') : 'Réponse attendue') + '</p>') +
        '<p class="pf-ctx">' + esc(t.texte) + '</p>' +
        (ab && ab.relance ? '<p class="pf-quand">' + (ab.due ? 'Prévu ' : 'Relance ') + esc(ab.relance.texte) + (ab.relance.date && ab.relance.date !== aujourdhui() ? ', ' + esc(relatif(ab.relance.date)) : '') + '</p>' : '') +
        '<p class="pf-quand' + (ab && ab.relance ? ' pf-depuis' : '') + '">' + (ab ? 'Demande envoyée le ' + esc(dateMini(t.depuis)) : 'depuis le ' + esc(dateMini(t.depuis))) + (t.heure ? ' à ' + esc(t.heure) : '') + (!ab && t.jours >= 2 ? ', ' + t.jours + ' jours' : '') + '</p>' +
        (t.auto ? '<p class="pf-auto"><b>Réponse automatique, ' + esc(dateMini(t.auto.date)) + '</b>' + esc(t.auto.texte.replace(/^r[ée]ponse automatique( de [^:]+)?\s*:\s*/i, '')) + '</p>' : '') + '</div>';
    } else if (x.message) {
      h += '<a class="pf-act" href="' + lien(p.slug, 'espace') + '">' + pastilleQui('flore', 'FLORE') + '<p class="pf-quoi">' + esc(x.quoi) + '</p><p class="pf-quand">' + esc(x.quand) + '</p></a>';
    } else {
      var balise = x.onglet ? 'a' : 'div';
      h += '<' + balise + ' class="pf-act"' + (x.onglet ? ' href="' + lien(p.slug, x.onglet) + '"' : '') + '>' + pastilleQui(x.qui, quiDe(x, p)) + '<p class="pf-quoi">' + esc(x.quoi) + '</p>' +
        '<p class="pf-quand' + (x.retard ? ' retard' : '') + '">' + esc(quandDe(x)) + (x.resp ? ' · ' + esc(x.resp) : '') + '</p></' + balise + '>';
    }
    if (ensuite) h += '<p class="pf-ensuite"><span class="pf-lib">Ensuite</span>' + pastilleQui(ensuite.qui, quiDe(ensuite, p)) + '<span class="pf-ens-q">' + esc(ensuite.quoi) + '</span>' +
      '<small class="' + (ensuite.retard ? 'retard' : '') + '">' + esc(quandDe(ensuite)) + '</small></p>';
    return h + '</section>';
  }
  function tuileLiv(p, lv) {
    var h = '<a class="pf-tuile pf-liv" href="' + lien(p.slug, 'livrables') + '"><h3 class="pf-lib">Livrables</h3>';
    if (!lv.total) return h + '<p class="pf-gros"><span>Aucun livrable</span></p></a>';
    return h + '<p class="pf-gros"><b class="chiffre">' + lv.fait + '</b><span>/ ' + lv.total + ' faits</span></p>' +
      jauge([[lv.fait, 'f'], [lv.retard, 'r'], [lv.afaire, 'a']], lv.total, lv.fait + ' faits, ' + lv.retard + ' en retard, ' + lv.afaire + ' à faire') +
      '<ul class="pf-leg"><li class="f' + (lv.fait ? '' : ' zero') + '"><i></i>' + pluriel(lv.fait, 'fait') + '</li><li class="r' + (lv.retard ? '' : ' zero') + '"><i></i>' + lv.retard + ' en retard</li><li class="a"><i></i>' + lv.afaire + ' à faire</li></ul>' +
      (lv.mois ? '<p class="pf-note">' + lv.mois + ' à faire ce mois-ci</p>' : '') + '</a>';
  }
  function tuileArgent(p, a, A) {
    if (!finance(p)) return '<section class="pf-tuile pf-argent"><h3 class="pf-lib">Argent</h3><p class="pf-gros"><span class="pf-sans">Sans montant</span></p><p class="pf-note">' + esc(formule(p) || 'Contrepartie sans facture') + '</p></section>';
    var lienBp = voitCompta() && a.bp, proch = A.find(function (r) { return r.type === 'paiement'; });
    var h = (lienBp ? '<a class="pf-tuile pf-argent" href="#/compta/budget">' : '<section class="pf-tuile pf-argent">') +
      '<h3 class="pf-lib">Argent <small>' + (a.bp ? 'BP 2027, ligne ' + esc(a.code) : D.bpOk ? 'montant de la fiche' : 'fiche, BP non lisible') + '</small></h3>';
    if (a.recu !== null) h += '<p class="pf-gros"><b class="chiffre">' + fmt(a.recu) + '</b><span>€ reçus sur ' + fmt(a.prevu) + ' € HT</span></p>' +
      jauge([[a.recu, 'f'], [a.reste, 'a']], a.prevu, fmt(a.recu) + ' € reçus sur ' + fmt(a.prevu) + ' € HT');
    else h += '<p class="pf-gros"><b class="chiffre">' + fmt(a.prevu) + '</b><span>€ HT au contrat</span></p>';
    if (proch) h += '<p class="pf-note' + (proch.retard ? ' retard' : '') + '">' + (proch.retard ? 'Paiement en retard, prévu ' : 'Prochain paiement ') + esc(libDate(proch)) + (proch.montant ? ' : ' + esc(euros(proch.montant)) : '') + '</p>';
    else if (a.recu !== null && !a.reste) h += '<p class="pf-note ok">Tout est reçu</p>';
    return h + (lienBp ? '</a>' : '</section>');
  }
  function blocAvenir(p, A) {
    var R = A.filter(function (r) { return r.retard; }), V = A.filter(function (r) { return !r.retard; }), vus = R.concat(V.slice(0, 5));
    return '<section class="bloc pf-avenir"><h3>À venir <small>' + (R.length ? R.length + ' en retard · ' : '') + pluriel(V.length, 'échéance') + ' datée' + (V.length > 1 ? 's' : '') + '</small></h3>' +
      (vus.length ? '<ul class="pa-liste">' + vus.map(function (r) { return ligneAgenda(r, p, false); }).join('') + '</ul>' +
        (V.length > 5 ? '<p class="pf-suite">Et ' + (V.length - 5) + ' plus tard : échéances du contrat ci-dessous, livrables dans leur onglet.</p>' : '')
        : '<p class="doux part-rien">Rien de daté.</p>') + '</section>';
  }
  // Dernier échange (journal interne, espace partenaire ou contact noté) et tout le journal, replié
  function blocEchange(p) {
    var x = dernierEchange(p), J = journal(p).slice().reverse();
    var h = '<section class="bloc pf-echange"><h3>Dernier échange' + (x ? ' <small>' + esc(dateCourte(x.date)) + (x.heure ? ' à ' + esc(x.heure) : '') + ' · ' + esc(x.source) + ' · ' + esc(relatif(x.date)) + '</small>' : '') + '</h3>';
    h += x ? '<p class="pf-dernier">' + esc(x.texte) + '</p>' : '<p class="doux part-rien">Aucun échange daté. Le journal se tient dans la note interne (onglet Infos), une ligne « JJ/MM/AAAA : … » par échange.</p>';
    if (J.length) h += '<p class="pf-interne">Journal interne : le partenaire ne le voit jamais.</p>';
    if (J.length > 1) h += '<details class="pf-journal" data-part-repli="journal"' + (vue.repli.journal ? ' open' : '') + '><summary>Tout le journal <small>' + pluriel(J.length, 'échange') + '</small></summary><ol>' +
      J.map(function (j) { return '<li><b>' + esc(dateMini(j.date)) + '</b><span>' + esc(j.texte) + '</span></li>'; }).join('') + '</ol></details>';
    return h + '</section>';
  }
  function blocConfRepli(p) {
    var confs = de(D.conf, p.id).slice().sort(triConf), n = confs.filter(function (c) { return c.donnees.etat !== 'annule'; }).length;
    var corps = confs.length ? '<ul class="part-confl">' + confs.map(function (c) {
      var e = c.donnees;
      return '<li><span class="chiffre part-confl-h">' + esc(horaire(e)) + '</span><span class="part-confl-t">' + esc(e.titre || '') + '<small class="doux">' + esc([e.intervenant, e.salle].filter(Boolean).join(' · ')) + '</small></span><span class="tag ' + (TAG_CONF[e.etat] || '') + '">' + esc(ETATS_CONF[e.etat] || '') + '</span></li>';
    }).join('') + '</ul>' : '<p class="doux part-rien">Aucune conférence pour ce partenaire.</p>';
    return repli('conf', 'Conférences', pluriel(n, 'conférence') + ', samedi 17 avril 2027', corps, '<div class="pf-detail-btn"><a class="btn petit sec" href="' + lien(p.slug, 'conferences') + '">Gérer les conférences</a></div>');
  }
  // Activation : enveloppe du contrat face aux lignes de dépense du BP (lecture seule, le BP se modifie dans son outil)
  // Outils de la rubrique « activations » (présentations 3D modifiables) : rattachés à un partenaire par leur cible (ou leur id) = slug.
  // L'onglet Activations n'est plus dans le menu : ils s'ouvrent depuis la fiche, l'adresse #/activations/<outil> reste valable.
  function outilsActiv() {
    var O = window.QG_OUTILS;
    return O && O.pour ? O.pour('activations').filter(function (o) { return !o.natif; }) : [];
  }
  function cleOutil(o) { return String(o.cible || o.id || '').trim().toLowerCase(); }
  function activOutils(p) { return outilsActiv().filter(function (o) { return cleOutil(o) === p.slug; }); }
  function carteOutil(o, i, L, prospect) {
    var m = moi(), ecr = m.admin || (m.acces || []).some(function (a) { return a.rubrique === 'activations' && a.niveau === 'ecriture' && (!a.cible || a.cible === cleOutil(o)); });
    var t = window.QG_OUTILS.titre(o, 'activations');
    return '<div class="part-outil"><span class="part-outil-t"><b>' + esc(t) + '</b><small>' + (prospect ? 'Présentation pour la marque' : 'Présentation pour le partenaire') + ' · ' + (ecr ? 'modifiable' : 'lecture seule') + '</small></span>' +
      '<span class="part-outil-a"><a class="btn petit lime" href="#/activations/' + encodeURIComponent(o.id) + '">Ouvrir en grand</a>' +
      '<a class="btn petit sec" href="#/activations/' + encodeURIComponent(o.id) + '/seul" target="_blank" rel="opener">Nouvel onglet</a></span></div>';
  }
  // Vue d'ensemble : activations préparées pour des marques qui ne sont pas (encore) dans la table des partenaires
  function blocProspects() {
    var L = outilsActiv().filter(function (o) { return !D.partenaires.some(function (p) { return p.slug === cleOutil(o); }); });
    if (!L.length) return '';
    return repli('activ-prospects', 'Activations de prospects', L.length + ' présentation' + (L.length > 1 ? 's' : '') + ', pas encore de fiche partenaire',
      '<div class="part-outils part-prospects-l">' + L.map(function (o) { return carteOutil(o, 0, L, true); }).join('') + '</div>');
  }
  function blocActivation(p) {
    var lienBp = voitCompta() ? '<div class="pf-detail-btn"><a class="btn petit sec" href="#/compta/budget">Ouvrir dans le BP 2027</a></div>' : '';
    var cat = categorieActiv(p), outils = activOutils(p);
    if (!cat && !outils.length) return '';
    var cartes = outils.length ? '<div class="part-outils">' + outils.map(carteOutil).join('') + '</div>' : '';
    if (!cat) return repli('activation', 'Activation', 'présentation pour le partenaire', cartes);
    var sousCat = 'dépenses du BP 2027, catégorie « ' + esc(cat) + ' »';
    if (!D.bpOk) return repli('activation', 'Activation', sousCat, cartes + '<p class="doux part-rien">Le BP 2027 n\'est pas lisible avec vos accès : l\'activation s\'y suit.</p>');
    var x = activation(p);
    if (!x.lignes.length && x.env === null) return repli('activation', 'Activation', sousCat, cartes + '<p class="doux part-rien">Aucune ligne de cette catégorie au BP 2027 pour l\'instant.</p>', lienBp);
    var stat = function (lib, val, sous, cls) { return '<div class="part-stat' + (cls ? ' ' + cls : '') + '"><span>' + lib + '</span><b class="chiffre">' + val + '</b>' + (sous ? '<small>' + sous + '</small>' : '') + '</div>'; };
    var h = cartes + '<div class="part-stats">' +
      (x.env !== null ? stat('Enveloppe', fmt(x.env) + ' €', 'prévue au contrat') : stat('Enveloppe', '<span class="doux">non fixée</span>', 'rien au contrat')) +
      stat('Lignes au BP', fmt(x.total) + ' €', x.lignes.length + ' ligne' + (x.lignes.length > 1 ? 's' : '')) +
      stat('Payé', fmt(x.paye) + ' €', x.total ? Math.round(100 * x.paye / x.total) + ' % des lignes' : '') +
      (x.reste !== null ? stat('Reste dans l\'enveloppe', fmt(x.reste) + ' €', x.reste < 0 ? 'dépassement' : Math.round(100 * x.reste / x.env) + ' % de l\'enveloppe', x.reste < 0 ? 'rouge' : 'vert') : '') +
      '</div>';
    var base = Math.max(x.env || 0, x.total);
    if (base > 0) {
      var pc = function (v) { return (100 * Math.max(0, v) / base).toFixed(2) + '%'; };
      h += '<div class="part-barre-budget" role="img" aria-label="' + esc(fmt(x.paye) + ' € payés, ' + fmt(x.total - x.paye) + ' € prévus non payés' + (x.reste !== null ? ', ' + fmt(Math.max(0, x.reste)) + ' € restants' : '')) + '">' +
        '<i class="engage" style="width:' + pc(x.paye) + '"></i><i class="prevu" style="width:' + pc(x.total - x.paye) + '"></i>' + (x.reste !== null ? '<i class="dispo" style="width:' + pc(x.reste) + '"></i>' : '') + '</div>' +
        '<p class="tb-legende"><span><i style="background:var(--marine)"></i>' + fmt(x.paye) + ' € payés</span><span><i style="background:var(--ciel)"></i>' + fmt(x.total - x.paye) + ' € prévus, à payer</span>' +
        (x.reste !== null ? '<span><i style="background:var(--vert)"></i>' + fmt(Math.max(0, x.reste)) + ' € restants</span>' : '') + '</p>';
    }
    if (x.lignes.length) h += '<div class="tb part-t"><table class="part-lt part-lt-bp"><thead><tr><th>Ligne</th><th>Poste</th><th class="num">Prévu</th><th class="num">Payé</th></tr></thead><tbody>' +
      x.lignes.map(function (l) {
        var v = prevuLigne(l), d = Number(l.deja) || 0;
        return '<tr class="' + (v > 0 && d >= v ? 'fait' : '') + '"><td class="lt-c chiffre">' + esc(l.code) + '</td><td class="lt-l">' + esc(l.poste || '') + '</td>' +
          '<td class="num lt-m">' + (v ? esc(fmt(v)) + ' €' : '<span class="doux">à chiffrer</span>') + '</td><td class="num lt-p">' + (d ? esc(fmt(d)) + ' €' : '<span class="doux">0 €</span>') + '</td></tr>';
      }).join('') +
      '<tr class="part-total"><td class="lt-c"></td><td class="lt-l"><b>Total</b></td><td class="num lt-m"><b>' + fmt(x.total) + ' €</b></td><td class="num lt-p"><b>' + fmt(x.paye) + ' €</b></td></tr></tbody></table></div>';
    var sous = x.env !== null ? fmt(x.total) + ' € prévus sur ' + fmt(x.env) + ' € d\'enveloppe' + (x.reste < 0 ? ', dépassement' : '') + ' · ' + fmt(x.paye) + ' € payés' : fmt(x.total) + ' € prévus, enveloppe non fixée';
    return repli('activation', 'Activation', sous, h, lienBp);
  }
  // Frise des échéances du contrat : faites ou reçues en vert, en retard en rouge, passées grisées, la prochaine en avant
  function blocFrise(p, et) {
    var L = echContrat(p);
    if (!L.length) return '';
    et = et || etatsContrat(p);
    var iProch = L.findIndex(function (e) { return et.get(e) === 'avenir'; });
    var n = { ok: 0, retard: 0 }; et.forEach(function (v) { if (v === 'recu' || v === 'fait') n.ok++; if (v === 'retard') n.retard++; });
    return repli('contrat', 'Échéances du contrat', L.length + ' au total · ' + n.ok + ' faite' + (n.ok > 1 ? 's' : '') + ' ou reçue' + (n.ok > 1 ? 's' : '') + (n.retard ? ' · ' + n.retard + ' en retard' : ''),
      '<ol class="part-cl part-frise">' + L.map(function (e, i) {
        var v = et.get(e), cls = v === 'recu' || v === 'fait' ? 'faite' : v === 'retard' ? 'retard' : v === 'passee' ? 'passee' : i === iProch ? 'prochaine' : 'avenir';
        return ligneContrat(e, p, false, cls, v);
      }).join('') + '</ol>');
  }

  // ---------------------------------------------------------------- Mise en place
  function blocMep(p) {
    var L = de(D.mep, p.id), mp = compteMep(p.id), ecr = ecrOutil(), t = aujourdhui();
    var h = '<section class="bloc part-mep-tete"><h3>Mise en place du jour J <small>' + (mp.total ? mp.fait + ' faits sur ' + mp.total + (mp.cours ? ' · ' + mp.cours + ' en cours' : '') + (mp.retard ? ' · ' + mp.retard + ' en retard' : '') : 'stand, matériel, logos, supports, conférences, horaires') + '</small>' + bouton('mep', 'Ajouter un élément') + '</h3>' +
      (mp.total ? '<div class="tb-barre"><i style="width:' + (100 * mp.fait / mp.total).toFixed(2) + '%;background:var(--vert)"></i><i style="width:' + (100 * mp.cours / mp.total).toFixed(2) + '%;background:var(--ciel)"></i></div>' : '') +
      formulaire('mep', p) +
      (!L.length && !(vue.form && vue.form.chemin === 'mep') ? '<div class="part-vide"><p>Rien n\'est encore prévu pour ce partenaire.</p>' +
        (ecr && D.stockage ? '<button type="button" class="btn sec petit" data-part-action="liste-type">Partir d\'une liste type (' + LISTE_TYPE.length + ' éléments)</button>' : '') + '</div>' : '') +
      '</section>';
    Object.keys(CAT_MEP).forEach(function (cat) {
      var x = L.filter(function (y) { return (CAT_MEP[y.donnees.categorie] ? y.donnees.categorie : 'autre') === cat; }).sort(triMep);
      if (!x.length) return;
      var f = x.filter(function (y) { return y.donnees.etat === 'fait'; }).length;
      h += '<section class="bloc part-groupe-mep"><h3>' + esc(CAT_MEP[cat]) + ' <small>' + f + ' / ' + x.length + '</small></h3><div class="tb part-t"><table class="part-lt part-lt-mep"><thead><tr><th>Élément</th><th>Responsable</th><th>Échéance</th><th>État</th>' + (ecr ? '<th></th>' : '') + '</tr></thead><tbody>' +
        x.map(function (y) {
          var e = y.donnees, retard = e.etat !== 'fait' && e.echeance && e.echeance < t;
          return '<tr class="' + (e.etat === 'fait' ? 'fait' : '') + '"><td class="lt-l"><b>' + esc(e.libelle || '') + '</b>' + (e.note ? '<small class="doux">' + esc(e.note) + '</small>' : '') + '</td>' +
            '<td class="lt-r">' + (e.responsable ? esc(e.responsable) : '<span class="doux">à désigner</span>') + '</td>' +
            '<td class="lt-d' + (retard ? ' retard' : '') + '">' + (e.echeance ? esc(dateCourte(e.echeance)) : '<span class="doux">sans date</span>') + (retard ? ' <span class="tag rouge">En retard</span>' : '') + '</td>' +
            '<td class="lt-e">' + (ecr ? selectEtat('mep', y.doc_id, ETATS_MEP, e.etat || 'a_faire') : '<span class="tag ' + (TAG_MEP[e.etat] || '') + '">' + esc(ETATS_MEP[e.etat] || 'À faire') + '</span>') + '</td>' +
            (ecr ? '<td class="lt-a">' + actions('mep', y.doc_id) + '</td>' : '') + '</tr>';
        }).join('') + '</tbody></table></div></section>';
    });
    return h;
  }
  function triMep(a, b) {
    var o = { en_cours: 0, a_faire: 1, fait: 2 }, x = a.donnees, y = b.donnees;
    return (o[x.etat] || 1) - (o[y.etat] || 1) || String(x.echeance || '9999').localeCompare(String(y.echeance || '9999')) || String(x.libelle || '').localeCompare(String(y.libelle || ''), 'fr');
  }

  // ---------------------------------------------------------------- Conférences
  function horaire(e) { return (e.debut || '') + (e.fin ? ' à ' + e.fin : ''); }
  function triConf(a, b) { return String(a.donnees.debut || '99').localeCompare(String(b.donnees.debut || '99')) || String(a.donnees.titre || '').localeCompare(String(b.donnees.titre || ''), 'fr'); }
  function blocConf(p) {
    var L = de(D.conf, p.id).slice().sort(triConf), ecr = ecrOutil();
    var ok = L.filter(function (c) { return c.donnees.etat === 'confirme'; }).length;
    var h = '<section class="bloc"><h3>Conférences <small>samedi 17 avril 2027' + (L.length ? ' · ' + ok + ' confirmée' + (ok > 1 ? 's' : '') + ' sur ' + L.length : '') + '</small>' + bouton('conf', 'Ajouter une conférence') + '</h3>' +
      formulaire('conf', p) +
      (L.length ? '<div class="tb part-t"><table class="part-lt part-lt-conf"><thead><tr><th>Horaire</th><th>Conférence</th><th>Intervenant</th><th>Salle</th><th>État</th>' + (ecr ? '<th></th>' : '') + '</tr></thead><tbody>' +
        L.map(function (c) {
          var e = c.donnees;
          return '<tr class="' + (e.etat === 'annule' ? 'annule' : '') + '"><td class="lt-h chiffre">' + (e.debut ? esc(horaire(e)) : '<span class="doux">à caler</span>') + '</td>' +
            '<td class="lt-l"><b>' + esc(e.titre || '') + '</b>' + (e.note ? '<small class="doux">' + esc(e.note) + '</small>' : '') + '</td>' +
            '<td class="lt-r">' + (e.intervenant ? esc(e.intervenant) : '<span class="doux">à trouver</span>') + '</td>' +
            '<td class="lt-s">' + (e.salle ? esc(e.salle) : '<span class="doux">à définir</span>') + '</td>' +
            '<td class="lt-e">' + (ecr ? selectEtat('conf', c.doc_id, ETATS_CONF, e.etat || 'a_confirmer') : '<span class="tag ' + (TAG_CONF[e.etat] || '') + '">' + esc(ETATS_CONF[e.etat] || '') + '</span>') + '</td>' +
            (ecr ? '<td class="lt-a">' + actions('conf', c.doc_id) + '</td>' : '') + '</tr>';
        }).join('') + '</tbody></table></div>'
        : (vue.form && vue.form.chemin === 'conf' ? '' : '<p class="doux part-rien">Aucune conférence pour ce partenaire. Ajoutez chaque prise de parole avec son horaire, sa salle et son intervenant.</p>')) +
      '</section>';
    return h;
  }

  // ---------------------------------------------------------------- Formulaires (ajout et modification)
  function bouton(quoi, texte) {
    if (!ecrOutil() || !D.stockage || (vue.form && vue.form.chemin === quoi && !vue.form.id)) return '';
    return '<button type="button" class="btn lime petit part-h3-btn" data-part-ajout="' + quoi + '">' + texte + '</button>';
  }
  function actions(quoi, id) {
    return '<span class="part-act"><button type="button" class="btn sec petit" data-part-modif="' + quoi + '" data-id="' + esc(id) + '">Modifier</button>' +
      '<button type="button" class="btn sec petit part-suppr" data-part-suppr="' + quoi + '" data-id="' + esc(id) + '" aria-label="Supprimer" title="Supprimer"><svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" stroke-width="1.5"/></svg></button></span>';
  }
  function selectEtat(quoi, id, etats, val) {
    return '<select class="part-etat e-' + esc(val) + '" data-part-etat="' + quoi + '" data-id="' + esc(id) + '" aria-label="État">' +
      Object.keys(etats).map(function (k) { return '<option value="' + k + '"' + (k === val ? ' selected' : '') + '>' + etats[k] + '</option>'; }).join('') + '</select>';
  }
  function options(liste, val) { return Object.keys(liste).map(function (k) { return '<option value="' + k + '"' + (k === val ? ' selected' : '') + '>' + liste[k] + '</option>'; }).join(''); }
  function champ(lib, html, cls) {
    var nom = (/name="([a-z_]+)"/.exec(html) || [])[1] || '', id = 'pf-' + nom;
    return '<div class="champ' + (cls ? ' ' + cls : '') + '"><label for="' + id + '">' + lib + '</label>' + html.replace(/^<(input|select|textarea)/, '<$1 id="' + id + '"') + '</div>';
  }
  function formulaire(quoi, p) {
    if (!vue.form || vue.form.chemin !== quoi) return '';
    var src = { mep: D.mep, conf: D.conf }[quoi];
    var x = vue.form.id ? (src.find(function (y) { return y.doc_id === vue.form.id; }) || {}).donnees || {} : {};
    var v = function (k) { return esc(x[k] == null ? '' : String(x[k])); };
    var h = '';
    if (quoi === 'mep') {
      var resp = {}; D.mep.forEach(function (y) { if (y.donnees.responsable) resp[y.donnees.responsable] = true; });
      h = champ('Élément', '<input name="libelle" required maxlength="300" value="' + v('libelle') + '" placeholder="Ex. kakémonos à installer devant le stand">', 'large') +
        champ('Catégorie', '<select name="categorie">' + options(CAT_MEP, x.categorie || 'stand') + '</select>') +
        champ('Responsable', '<input name="responsable" maxlength="120" list="part-resp" value="' + v('responsable') + '" placeholder="Nom ou équipe">') +
        '<datalist id="part-resp">' + Object.keys(resp).sort().map(function (r) { return '<option value="' + esc(r) + '">'; }).join('') + '</datalist>' +
        champ('Échéance', '<input name="echeance" type="date" value="' + v('echeance') + '" max="2027-04-30">') +
        champ('État', '<select name="etat">' + options(ETATS_MEP, x.etat || 'a_faire') + '</select>') +
        champ('Note', '<input name="note" maxlength="600" value="' + v('note') + '" placeholder="Facultatif">', 'large');
    } else if (quoi === 'conf') {
      h = champ('Titre', '<input name="titre" required maxlength="300" value="' + v('titre') + '" placeholder="Titre de la conférence">', 'large') +
        champ('Intervenant', '<input name="intervenant" maxlength="200" value="' + v('intervenant') + '" placeholder="Nom, fonction">') +
        champ('Début', '<input name="debut" type="time" step="300" value="' + v('debut') + '">') +
        champ('Fin', '<input name="fin" type="time" step="300" value="' + v('fin') + '">') +
        champ('Salle', '<input name="salle" maxlength="120" value="' + v('salle') + '" placeholder="Salle ou scène">') +
        champ('État', '<select name="etat">' + options(ETATS_CONF, x.etat || 'a_confirmer') + '</select>') +
        champ('Note', '<input name="note" maxlength="600" value="' + v('note') + '" placeholder="Facultatif">', 'large');
    }
    return '<form class="part-form" data-part-form="' + quoi + '" data-pid="' + esc(p.id) + '" novalidate>' +
      '<div class="part-form-tete">' + (vue.form.id ? 'Modifier' : { mep: 'Nouvel élément de mise en place', conf: 'Nouvelle conférence' }[quoi]) + '</div>' +
      '<div class="part-form-champs part-f-' + quoi + '">' + h + '</div>' +
      '<div class="part-form-pied"><span class="part-form-msg" role="status"></span><button type="button" class="btn sec petit" data-part-annuler>Annuler</button><button type="submit" class="btn lime petit">Enregistrer</button></div></form>';
  }
  function lireForm(f, quoi) {
    var d = {}; Array.prototype.forEach.call(f.elements, function (el) { if (el.name) d[el.name] = el.value.trim(); });
    Object.keys(d).forEach(function (k) { if (d[k] === '') delete d[k]; });
    return d;
  }

  // ---------------------------------------------------------------- Écritures dans outils_docs (format claude-compat)
  // Jamais d'écrasement silencieux : un élément existant n'est réécrit que sur la version lue (même règle que claude-compat.js).
  function conflit(msg) { vue.aRelire = true; if (!vue.form) { vue.aRelire = false; relireMaintenant(); } return { conflit: true, message: msg }; }
  async function ecrire(lignes) {
    for (var j = 0; j < lignes.length; j++) {
      var l = lignes[j], liste = l.chemin === CH.mep ? D.mep : D.conf;
      var i = liste.findIndex(function (y) { return y.doc_id === l.doc_id; }), connue = i >= 0 ? liste[i].version : null, r;
      if (connue) r = await api.client.from('outils_docs').update({ donnees: l.donnees }).eq('outil', OUTIL).eq('chemin', l.chemin).eq('doc_id', l.doc_id).eq('version', connue).select('doc_id,version');
      else r = await api.client.from('outils_docs').insert({ outil: OUTIL, chemin: l.chemin, doc_id: l.doc_id, donnees: l.donnees }).select('doc_id,version');
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) {
        if (connue) {
          var ex = await api.client.from('outils_docs').select('version').eq('outil', OUTIL).eq('chemin', l.chemin).eq('doc_id', l.doc_id).maybeSingle();
          if (!ex.error && !ex.data) throw conflit('Cet élément a été supprimé entre-temps par un collègue. Rien n\'a été enregistré.');
          if (ex.data && ex.data.version !== connue) throw conflit('Un collègue a modifié cet élément pendant votre saisie. Rien n\'a été enregistré : fermez pour voir sa version, puis refaites votre modification.');
        }
        throw { code: '42501' };
      }
      var n = { doc_id: l.doc_id, chemin: l.chemin, donnees: l.donnees, version: r.data[0].version || 1 };
      if (i >= 0) liste[i] = n; else liste.push(n);
    }
  }
  async function supprimer(quoi, id) {
    var r = await api.client.from('outils_docs').delete().eq('outil', OUTIL).eq('chemin', CH[quoi]).eq('doc_id', id).select('doc_id');
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) throw { code: '42501' };
    var liste = { mep: D.mep, conf: D.conf }[quoi], i = liste.findIndex(function (y) { return y.doc_id === id; });
    if (i >= 0) liste.splice(i, 1);
  }
  function fermerForm() { vue.form = null; if (vue.aRelire) { vue.aRelire = false; relireMaintenant(); } else rendre(); }

  // ---------------------------------------------------------------- Documents, livrables, infos
  function blocDocs(p, docs) {
    return blocSignes(p) + '<section class="bloc part-docs-bloc"><h3>Documents du Dashboard <small>propositions et dossiers préparés ici, avec leurs versions</small></h3>' + blocDocsHtml(p, docs) + '</section>';
  }
  function blocSignes(p) {
    var L = signes(p.id), ecr = peut('ecriture', p.slug) && D.signesOk;
    var actif = vue.signe && L.find(function (d) { return d.id === vue.signe; }) || L.find(function (d) { return d.chemin; });
    var h = '<section class="bloc part-signes"><h3>Contrats et pièces signées <small>' + (L.length ? L.length + ' document' + (L.length > 1 ? 's' : '') : 'PDF rangés dans les documents de l\'association') + '</small>' +
      (ecr && !(vue.form && vue.form.chemin === 'pdf') ? '<button type="button" class="btn lime petit part-h3-btn" data-part-ajout="pdf">Ajouter un PDF</button>' : '') + '</h3>';
    if (vue.form && vue.form.chemin === 'pdf') h += formPdf(p);
    if (!L.length) return h + '<p class="doux part-rien">Aucun document signé pour l\'instant.</p></section>';
    return h + '<div class="part-docs part-signes-corps"><div class="part-liste">' + L.map(function (d) {
        return '<button type="button" class="part-doc' + (actif && d.id === actif.id ? ' actif' : '') + '" data-part-signe="' + esc(d.id) + '"' + (d.chemin ? '' : ' disabled') + '>' +
          '<b>' + esc(d.titre) + '</b><small>' + esc(d.date_doc ? 'Daté du ' + dateCourte(d.date_doc) : 'Sans date') + (d.chemin ? ' · PDF' : ' · fichier attendu') + '</small>' +
          (d.note ? '<small class="doux">' + esc(d.note) + '</small>' : '') + '</button>';
      }).join('') + '</div>' +
      '<div class="part-apercu"><div class="part-barre"><span class="doux">' + (actif ? esc(actif.titre) : 'Aucun fichier à afficher') + '</span><span class="part-actions">' +
        (actif ? '<button type="button" class="btn petit sec" id="part-signe-ouvrir" data-part-signe-grand="' + esc(actif.id) + '">Voir en grand</button>' : '') + '</span></div>' +
        (actif ? '<iframe id="part-signe-cadre" class="part-cadre" title="Aperçu du document signé" data-id="' + esc(actif.id) + '"></iframe>' : '') +
      '</div></div></section>';
  }
  function formPdf(p) {
    return '<form class="part-form" data-part-form="pdf" data-pid="' + esc(p.id) + '" novalidate><div class="part-form-tete">Nouveau document signé</div>' +
      '<div class="part-form-champs part-f-pdf">' +
        champ('Fichier PDF', '<input name="fichier" type="file" accept="application/pdf,.pdf" required>', 'large') +
        champ('Titre', '<input name="titre" required maxlength="200" placeholder="Ex. contrat signé">', 'large') +
        champ('Date du document', '<input name="date_doc" type="date">') +
        champ('Note', '<input name="note" maxlength="600" placeholder="Facultatif">', 'large') +
      '</div><div class="part-form-pied"><span class="part-form-msg" role="status"></span><button type="button" class="btn sec petit" data-part-annuler>Annuler</button><button type="submit" class="btn lime petit">Enregistrer</button></div></form>';
  }
  async function afficherSigne() {
    var cadre = $('#part-signe-cadre'); if (!cadre) return;
    var d = D.signes.find(function (x) { return x.id === cadre.getAttribute('data-id'); }); if (!d || !d.chemin) return;
    try {
      var url = await urlSignee(d);
      if ($('#part-signe-cadre') !== cadre) return;
      cadre.src = url;
    } catch (e) { cadre.srcdoc = '<p style="font:14px system-ui;padding:20px">Aperçu impossible pour l\'instant.</p>'; }
  }
  function blocDocsHtml(p, docs) {
    if (!docs.length) return '<p class="doux part-rien">Aucun document préparé dans le Dashboard. Demandez à Claude de préparer la proposition : elle apparaîtra ici, en aperçu.</p>';
    var actif = vue.doc && docs.find(function (d) { return d.id === vue.doc; }) || docs[0];
    vue.doc = actif.id;
    return '<div class="part-docs">' +
      '<div class="part-liste">' + docs.map(function (d) {
        return '<a class="part-doc' + (d.id === actif.id ? ' actif' : '') + '" href="' + lien(p.slug, d.id) + '">' +
          '<b>' + esc(d.titre) + '</b><small>' + esc(TYPES_DOC[d.type] || d.type) + ' · ' + esc(STATUTS_DOC[d.statut] || d.statut) + ' · v' + d.version + '</small>' +
          '<small class="doux">' + esc(jour(d.maj_le)) + (d.maj_par ? ' · ' + esc(d.maj_par) : '') + '</small></a>';
      }).join('') + '</div>' +
      '<div class="part-apercu">' +
        '<div class="part-barre"><span class="doux" id="part-version-info">' + (vue.version ? 'Version ' + vue.version.version + ' (ancienne)' : 'Version ' + actif.version + ', la plus récente') + '</span>' +
          '<span class="part-actions">' +
            (vue.version && peut('ecriture', p.slug) ? '<button type="button" class="btn petit lime" data-part-action="restaurer">Revenir à cette version</button>' : '') +
            (vue.version ? '<button type="button" class="btn petit sec" data-part-action="actuelle">Version actuelle</button>' : '') +
            '<button type="button" class="btn petit sec" data-part-action="versions">Versions</button>' +
            '<button type="button" class="btn petit" data-part-action="pdf">PDF</button>' +
          '</span></div>' +
        '<div id="part-versions" class="cache"></div>' +
        '<iframe id="part-cadre" class="part-cadre" title="Aperçu du document" sandbox="allow-same-origin allow-modals"></iframe>' +
      '</div></div>';
  }
  async function afficherDoc() {
    var cadre = $('#part-cadre'); if (!cadre || !vue.doc) return;
    try {
      var html;
      if (vue.version) {
        var r = await api.client.from('partenaires_docs_versions').select('html').eq('id', vue.version.id).maybeSingle();
        if (r.error) throw r.error; html = r.data ? r.data.html : '';
      } else { html = (await lireHtml(vue.doc) || {}).html || ''; }
      if ($('#part-cadre') === cadre) cadre.srcdoc = html || '<p style="font:14px system-ui;padding:20px;color:#5A636D">Document vide.</p>';
    } catch (e) { cadre.srcdoc = '<p style="font:14px system-ui;padding:20px">' + esc(erreurTexte(e)) + '</p>'; }
  }
  function blocLivrables(p) {
    var l = D.livrables.filter(function (x) { return x.partenaire_id === p.id; });
    if (!l.length) return '<div class="vide">Aucun livrable.</div>';
    var ecr = peut('ecriture', p.slug);
    var groupes = [['a_faire', 'À faire'], ['en_cours', 'En cours'], ['fait', 'Faits'], ['sans_objet', 'Sans objet']];
    var nExtra = l.filter(function (y) { return y.source === 'extra'; }).length;
    return (nExtra ? '<p class="part-liv-leg doux"><span class="tag">Contrat</span> prévu au contrat, avec son article · <span class="tag part-tag-extra">Hors contrat</span> ajouté en plus (' + nExtra + ')</p>' : '') + groupes.map(function (g) {
      var x = l.filter(function (y) { return y.statut === g[0]; });
      if (!x.length) return '';
      var e = x.filter(function (y) { return y.source === 'extra'; }).length;
      return '<div class="bloc"><h3>' + g[1] + ' <small>' + x.length + (e ? ' dont ' + e + ' hors contrat' : '') + '</small></h3><div class="tb part-t"><table class="part-liv"><tbody>' + x.map(function (y) {
        var q = y.mois ? nomMois(y.mois) : ((y.donnees || {}).quand === 'apres' ? 'après le Festival' : '');
        var v = etatLiv(y), retard = v === 'retard';
        var extra = y.source === 'extra';
        return '<tr class="' + (extra ? 'extra' : '') + '"><td>' + (ecr ? '<input type="checkbox" data-part-liv="' + y.id + '"' + (y.statut === 'fait' ? ' checked' : '') + ' aria-label="Fait">' : '') + '</td>' +
          '<td><b>' + esc(y.libelle) + '</b>' + (y.note ? '<br><small class="doux">' + esc(y.note) + '</small>' : '') + '</td>' +
          '<td class="doux part-quand">' + (retard ? '<span class="tag rouge">En retard</span> ' : v === 'rattrapage' ? '<span class="tag type">Rattrapage le ' + esc(dateMini(y.echeance)) + '</span> ' : '') + esc(q) + '</td><td class="part-quand part-art">' + (extra ? '<span class="tag part-tag-extra">Hors contrat</span>' : '<span class="doux">' + esc(y.article || 'Contrat') + '</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
    }).join('');
  }
  // ---------------------------------------------------------------- Espace partenaire (espace.flore-festival.fr/partenaire/)
  // Le partenaire y voit sa fiche, ses livrables, les documents partagés ici, ses invités et ce fil. Accès ouvert par l'admin seul.
  var URL_ESPACE = 'https://espace.flore-festival.fr/partenaire/';
  function nonLus(pid) { return (D.messages || []).filter(function (m) { return m.auteur === 'partenaire' && !m.lu_flore_le && (!pid || m.partenaire_id === pid); }).length; }
  function blocEspace(p) {
    var ecr = peut('ecriture', p.slug), adm = moi().admin, M = (D.messages || []).filter(function (m) { return m.partenaire_id === p.id; });
    var docs = D.docs.filter(function (d) { return d.partenaire_id === p.id; }), sg = signes(p.id).filter(function (d) { return d.chemin; });
    var info = (p.donnees || {}).espace || {}, ouvert = !!p.acces_ouvert, emails = p.emails_acces || [];
    if (nonLus(p.id)) setTimeout(function () { api.client.rpc('partenaire_messages_lus', { p_partenaire: p.id }).then(function (r) { if (!r.error) { D.messages.forEach(function (m) { if (m.partenaire_id === p.id && m.auteur === 'partenaire') m.lu_flore_le = m.lu_flore_le || new Date().toISOString(); }); if (window.QG && window.QG.pastille) window.QG.pastille('partenaires', nonLus()); } }); }, 600);
    var h = '<section class="bloc pe-acces' + (ouvert ? ' on' : '') + '"><div class="pe-acces-tete"><span class="pe-point"></span><div><b>Espace partenaire : ' + (ouvert ? 'ouvert' : 'fermé') + '</b><small>' +
      (ouvert ? 'Connexion par code sur <a href="' + URL_ESPACE + '" target="_blank" rel="noopener">espace.flore-festival.fr/partenaire</a>. Aucun e-mail ne part tout seul : prévenez le partenaire vous-même.' : 'Le partenaire ne peut pas se connecter. Ajoutez ses adresses puis ouvrez l\'espace.') + '</small></div>' +
      '<a class="btn petit sec" href="' + URL_ESPACE + '?demo" target="_blank" rel="noopener">Voir la démonstration</a></div>';
    if (adm) h += '<form class="pe-acces-form" data-pe-acces="' + esc(p.id) + '"><label>Adresses de connexion <small>une par ligne, 5 au plus</small><textarea name="emails" rows="2" placeholder="prenom@marque.fr">' + esc(emails.join('\n')) + '</textarea></label>' +
      '<div class="pe-acces-btns"><button type="submit" class="btn petit sec">Enregistrer les adresses</button><button type="button" class="btn petit ' + (ouvert ? 'sec' : 'lime') + '" data-pe-ouvrir="' + esc(p.id) + '"' + (!emails.length && !ouvert ? ' disabled title="Ajoutez une adresse d\'abord"' : '') + '>' + (ouvert ? 'Fermer l\'espace' : 'Ouvrir l\'espace') + '</button></div></form>';
    else h += '<p class="doux">' + (emails.length ? esc(emails.join(', ')) : 'Aucune adresse.') + ' L\'ouverture se règle par l\'administrateur.</p>';
    h += '</section>';
    // Échanges
    h += '<section class="bloc pe-ech"><h3>Échanges avec le partenaire <small>' + (M.length ? M.length + ' message' + (M.length > 1 ? 's' : '') : 'aucun message') + '</small></h3><div class="pe-fil">' +
      (M.length ? M.map(function (m) {
        return '<div class="pe-m pe-m-' + m.auteur + (m.auteur === 'partenaire' && !m.lu_flore_le ? ' nouveau' : '') + '"><div class="pe-b">' + esc(m.texte).replace(/\n/g, '<br>') + '</div><small>' + (m.auteur === 'flore' ? 'FLORE' + (m.auteur_email ? ' (' + esc(m.auteur_email) + ')' : '') : esc(m.auteur_email || p.nom)) + ' · ' + esc(jour(m.cree_le)) + (m.auteur === 'flore' && m.lu_partenaire_le ? ' · lu' : '') + '</small></div>';
      }).join('') : '<p class="doux">Les messages du partenaire arriveront ici.' + (ouvert ? '' : ' Son espace est fermé pour l\'instant.') + '</p>') + '</div>' +
      (ecr ? '<form class="pe-rep" data-pe-msg="' + esc(p.id) + '"><textarea name="texte" rows="2" maxlength="4000" placeholder="Répondre à ' + esc(p.nom) + '" required></textarea><button type="submit" class="btn lime petit">Envoyer</button></form>' : '') + '</section>';
    // Documents partagés
    var ligneDoc = function (d, table, sous) {
      return '<li><div><b>' + esc(d.titre) + '</b><small>' + sous + '</small></div>' + (ecr ? '<label class="pe-switch"><input type="checkbox" data-pe-partage="' + table + '" data-id="' + esc(d.id) + '"' + (d.partage ? ' checked' : '') + '><span>' + (d.partage ? 'Partagé' : 'Non partagé') + '</span></label>' : '<span class="tag' + (d.partage ? ' vert' : '') + '">' + (d.partage ? 'Partagé' : 'Interne') + '</span>') + '</li>';
    };
    h += '<section class="bloc pe-partage"><h3>Ce que voit le partenaire <small>cochez les documents à lui montrer ; ses livrables et ses invités y sont toujours</small></h3>' +
      (docs.length || sg.length ? '<ul class="pe-docs-qg">' + sg.map(function (d) { return ligneDoc(d, 'association_docs', 'PDF signé' + (d.date_doc ? ' · ' + dateCourte(d.date_doc) : '')); }).join('') +
        docs.map(function (d) { return ligneDoc(d, 'partenaires_docs', esc(TYPES_DOC[d.type] || d.type) + ' · aperçu · v' + d.version); }).join('') + '</ul>' : '<p class="doux">Aucun document pour ce partenaire.</p>') + '</section>';
    // Ce que le partenaire a renseigné
    var fmE = ficheMarqueHtml(p);
    h += '<section class="bloc"><h3>Renseigné par le partenaire</h3>' + (fmE ? '<div class="pd-fiche">' + fmE + '</div>' : '') + (info.site || info.instagram || info.texte ?
      '<p>' + (info.site ? '<a href="' + esc(info.site) + '" target="_blank" rel="noopener">' + esc(info.site) + '</a>' : '') + (info.instagram ? ' · <a href="https://www.instagram.com/' + encodeURIComponent(info.instagram) + '/" target="_blank" rel="noopener">@' + esc(info.instagram) + '</a>' : '') + '</p>' +
      (info.texte ? '<p class="pe-texte">' + esc(info.texte) + '</p>' : '') + (info.maj_le ? '<small class="doux">Mis à jour ' + esc(jour(info.maj_le)) + '</small>' : '') : fmE ? '' : '<p class="doux">Rien pour l\'instant : ses liens, sa présentation et sa fiche arriveront ici.</p>') + '</section>';
    return h;
  }
  function blocInfos(p) {
    var ecr = peut('ecriture', p.slug);
    var ligne = function (t, v) { return v ? '<tr><th>' + t + '</th><td>' + v + '</td></tr>' : ''; };
    return '<div class="bloc part-infos"><h3>Partenariat</h3><div class="tb"><table><tbody>' +
      ligne('Statut', ecr ? '<select data-part-statut>' + Object.keys(STATUTS).map(function (k) { return '<option value="' + k + '"' + (k === p.statut ? ' selected' : '') + '>' + STATUTS[k] + '</option>'; }).join('') + '</select>' : esc(STATUTS[p.statut])) +
      ligne('Palier', esc(PALIERS[p.palier] || '')) + ligne('Formule', esc(p.formule || '')) +
      ligne('Montant', '<span class="chiffre">' + esc(euros(p.montant_ht)) + '</span> <small class="doux">alimente le BP 2027</small>') +
      ligne('Signé le', p.signe_le ? esc(new Date(p.signe_le).toLocaleDateString('fr-FR')) : '') +
      ligne('Contact', esc(p.contact_nom || '') + (p.contact_email ? ' · <a href="mailto:' + esc(p.contact_email) + '">' + esc(p.contact_email) + '</a>' : '')) +
      ligne('Règles du contrat', p.regles ? esc(p.regles) : '') + ligne('Note', p.note ? esc(p.note) : '') +
      '</tbody></table></div></div>';
  }

  // ================================================================== Actions
  function courant() { return D.partenaires.find(function (x) { return x.slug === vue.slug; }); }
  document.addEventListener('click', async function (ev) {
    if (!vue.ouverte) return;
    var pdb = ev.target.closest('[data-pd]');
    if (pdb) {
      var act = pdb.getAttribute('data-pd');
      if (act === 'offre') {
        var o = !D.digitalOuvert;
        if (o && !(await window.FLORE_UI.confirmer(pdb, { texte: 'Ouvrir l\'offre Pack Digital ?', consequence: 'La page Devenir partenaire enregistrera les demandes ici. Aucun e-mail automatique.', ok: 'Ouvrir l\'offre' }))) return;
        pdb.disabled = true;
        var ro = await api.client.from('parametres').update({ pack_digital_ouvert: o }).eq('id', true).select('pack_digital_ouvert');
        if (ro.error) { window.QG.toast(erreurTexte(ro.error)); pdb.disabled = false; return; }
        D.digitalOuvert = o; window.QG.toast(o ? 'Offre ouverte' : 'Offre fermée'); rendre(); return;
      }
      await agirDigital(pdb.getAttribute('data-id'), act, null, pdb); return;
    }
    var po = ev.target.closest('[data-pe-ouvrir]');
    if (po) {
      var pp0 = partenaire(po.getAttribute('data-pe-ouvrir')); if (!pp0) return;
      var ouvrir = !pp0.acces_ouvert;
      if (ouvrir && !(await window.FLORE_UI.confirmer(po, { texte: 'Ouvrir l\'espace de ' + pp0.nom + ' ?', consequence: 'Ses adresses pourront se connecter par code. Aucun e-mail ne part : prévenez-le vous-même.', ok: 'Ouvrir' }))) return;
      po.disabled = true;
      var ro2 = await api.client.from('partenaires').update({ acces_ouvert: ouvrir }).eq('id', pp0.id).select('id');
      if (ro2.error || !ro2.data.length) { window.QG.toast(erreurTexte(ro2.error || { code: '42501' })); po.disabled = false; return; }
      window.QG.toast(ouvrir ? 'Espace ouvert' : 'Espace fermé'); relireMaintenant(); return;
    }
    var pde = ev.target.closest('[data-pd-espace]');
    if (pde) {
      var dE = (D.digital || []).find(function (x) { return x.id === pde.getAttribute('data-pd-espace'); }); if (!dE) return;
      var nvE = dE.statut === 'nouvelle';
      if (!(await window.FLORE_UI.confirmer(pde, { texte: 'Ouvrir l\'espace partenaire de ' + dE.marque + ' ?',
          consequence: 'Pour ' + dE.email + '. ' + (nvE ? 'La marque pourra créer sa fiche et sa facturation. La demande reste à décider : rien n\'est accepté, aucun lien de paiement. ' : '') + 'Aucun e-mail ne part.', ok: 'Ouvrir' }))) return;
      pde.disabled = true;
      var rE = espaceAvantAccord(dE) ? await api.client.rpc('partenaire_digital_agir', { p_id: dE.id, p_action: 'espace', p_lien: null })
        : await api.client.rpc('espace_acces_donner', { p_espace: 'partenaire', p_email: dE.email, p_prenom: dE.prenom, p_nom: dE.nom, p_structure: dE.marque, p_cible: dE.partenaire_id, p_type: null });
      if (rE.error) { window.QG.toast(erreurTexte(rE.error)); pde.disabled = false; return; }
      window.QG.toast(nvE ? 'Espace ouvert, demande toujours à décider. Envoyez le code de connexion quand vous voulez.' : 'Espace ouvert. Envoyez le code de connexion quand vous voulez.'); relireMaintenant(); return;
    }
    var pdc = ev.target.closest('[data-pd-code]');
    if (pdc) {
      var dC = (D.digital || []).find(function (x) { return x.id === pdc.getAttribute('data-pd-code'); }); if (!dC || !window.FLORE_CODE) return;
      if (!(await window.FLORE_UI.confirmer(pdc, { texte: 'Envoyer un code de connexion à ' + dC.email + ' ?', consequence: 'L\'e-mail part maintenant de contact@.', ok: 'Envoyer' }))) return;
      pdc.disabled = true;
      try { await window.FLORE_CODE.envoyer(dC.email); window.QG.toast('Code envoyé à ' + dC.email); } catch (e) { window.QG.toast(erreurTexte(e)); }
      pdc.disabled = false; return;
    }
    var pfa = ev.target.closest('[data-pd-fact-annuler]');
    if (pfa) { var dt = pfa.closest('details'); if (dt) { dt.open = false; dt.querySelector('form').reset(); } return; }
    var pdm = ev.target.closest('[data-pd-mail]');
    if (pdm) {
      var dm = (D.digital || []).find(function (x) { return x.id === pdm.getAttribute('data-pd-mail'); }); if (!dm) return;
      var mm = mailDigital(dm);
      try { await navigator.clipboard.writeText('Objet : ' + mm.objet + '\n\n' + mm.texte); window.QG.toast('E-mail copié : collez-le dans contact@'); } catch (e) { window.QG.toast('Copie impossible'); }
      window.open('mailto:' + encodeURIComponent(dm.email) + '?subject=' + encodeURIComponent(mm.objet) + '&body=' + encodeURIComponent(mm.texte), '_self');
      return;
    }
    // Prospection : étapes, filtres, colonnes, fiche dans le panneau
    if (ev.target.closest('a[data-pro-carte]')) { vue.proPousse = true; return; }   // routes.js a déjà ouvert l'adresse de la fiche
    var pe = ev.target.closest('[data-pro-etape]');
    if (pe) { var ide = pe.getAttribute('data-pro-etape'); vue.proEtape = vue.proEtape === ide ? '' : ide; vue.proLim = {}; rendre(); return; }
    if (ev.target.closest('[data-pro-du]')) { vue.proDue = !vue.proDue; vue.proLim = {}; rendre(); return; }
    if (ev.target.closest('[data-pro-effacer]')) {
      vue.proQ = ''; vue.proFam = ''; vue.proCanal = ''; vue.proDue = false; vue.proLim = {}; rendre();
      var q0 = $('#pro-q'); if (q0) q0.focus(); return;
    }
    var pplus = ev.target.closest('[data-pro-plus]');
    if (pplus) {
      var idp = pplus.getAttribute('data-pro-plus'), base = vue.proEtape ? PAS.seule : PAS.colonne;
      vue.proLim[idp] = (vue.proLim[idp] || base) + (vue.proEtape ? PAS.seule : PAS.colonne * 2); rendre(); return;
    }
    var prep = ev.target.closest('[data-pro-replier]');
    if (prep) {
      delete vue.proLim[prep.getAttribute('data-pro-replier')]; rendre();
      var col = $('.pro-col-' + prep.getAttribute('data-pro-replier')); if (col && col.getBoundingClientRect().top < 0) col.scrollIntoView({ block: 'start' });
      return;
    }
    if (ev.target.closest('[data-pro-ajout]')) {
      window.FLORE_UI.panneau.ouvrir({ titre: 'Ajouter un prospect', contenu: formAjout() });
      var n0 = document.querySelector('.ui-panneau form[data-pro-form] [name="nom"]'); if (n0) n0.focus();
      return;
    }
    var psup = ev.target.closest('[data-pro-suppr]');
    if (psup) {
      var px = partenaire(psup.getAttribute('data-pro-suppr')); if (!px) return;
      if (!(await window.FLORE_UI.confirmer(psup, { texte: 'Supprimer ' + px.nom + ' de la prospection ?', consequence: 'La fiche et son historique de contacts sont effacés. C\'est définitif.', danger: true, ok: 'Supprimer' }))) return;
      psup.disabled = true;
      var rs = await api.client.from('partenaires').delete().eq('id', px.id).select('id');
      if (rs.error || !rs.data.length) { window.QG.toast(erreurTexte(rs.error || { code: '42501' })); psup.disabled = false; return; }
      window.QG.toast(px.nom + ' supprimé de la prospection');
      window.FLORE_UI.panneau.fermer();   // quandFicheFermee remet l'adresse de la liste
      await lire(); rendre(); return;
    }
    var pm = ev.target.closest('[data-pro-mail]');
    if (pm) {
      var pq = partenaire(pm.getAttribute('data-pro-mail')); if (!pq) return;
      var m = mailRelance(pq);
      try { await navigator.clipboard.writeText('Objet : ' + m.objet + '\n\n' + m.texte); window.QG.toast('E-mail copié : collez-le dans contact@'); } catch (e) { window.QG.toast('Copie impossible'); }
      if (pq.contact_email) window.open('mailto:' + encodeURIComponent(pq.contact_email) + '?subject=' + encodeURIComponent(m.objet) + '&body=' + encodeURIComponent(m.texte), '_self');
      return;
    }
    var tr = ev.target.closest('tr[data-part]');
    if (tr && !ev.target.closest('a')) { location.hash = lien(tr.getAttribute('data-part')); return; }
    var sgg = ev.target.closest('[data-part-signe-grand]');
    if (sgg && window.FLORE_UI && FLORE_UI.visionneuse) {
      var dG = D.signes.find(function (x) { return x.id === sgg.getAttribute('data-part-signe-grand'); });
      var LG = dG ? signes(dG.partenaire_id).filter(function (x) { return x.chemin; }) : [];
      FLORE_UI.visionneuse.ouvrir({ titre: 'Contrats et pièces signées', index: Math.max(0, LG.indexOf(dG)), elements: LG.map(function (x) {
        return { titre: x.titre || 'Document signé', sous: [x.date_doc ? 'daté du ' + dateCourte(x.date_doc) : '', x.note || ''].filter(Boolean).join(' · '), format: x.type_mime || 'application/pdf', nom: String(x.chemin).split('/').pop(),
          url: function () { return urlSignee(x); } };
      }) });
      return;
    }
    var sg = ev.target.closest('[data-part-signe]');
    if (sg) { vue.signe = sg.getAttribute('data-part-signe'); rendre(); return; }
    var pp30 = ev.target.closest('[data-part-plus]');
    if (pp30) { var kp = pp30.getAttribute('data-part-plus'); vue.repli[kp] = !vue.repli[kp]; rendre(); return; }
    var aj = ev.target.closest('[data-part-ajout]');
    if (aj) { vue.form = { chemin: aj.getAttribute('data-part-ajout'), id: null, focus: true }; rendre(); return; }
    var md = ev.target.closest('[data-part-modif]');
    if (md) { vue.form = { chemin: md.getAttribute('data-part-modif'), id: md.getAttribute('data-id'), focus: true }; rendre(); var f = $('form.part-form'); if (f) f.scrollIntoView({ block: 'nearest' }); return; }
    if (ev.target.closest('[data-part-annuler]')) { fermerForm(); return; }
    var sp = ev.target.closest('[data-part-suppr]');
    if (sp) {
      var quoi = sp.getAttribute('data-part-suppr'), id = sp.getAttribute('data-id');
      if (!(await window.FLORE_UI.confirmer(sp, { texte: { mep: 'Supprimer cet élément de mise en place ?', conf: 'Supprimer cette conférence ?' }[quoi], consequence: 'Suppression définitive.', danger: true, ok: 'Supprimer' }))) return;
      sp.disabled = true;
      try { await supprimer(quoi, id); window.QG.toast('Supprimé'); if (vue.form && vue.form.id === id) vue.form = null; rendre(); }
      catch (e) { window.QG.toast(erreurTexte(e)); sp.disabled = false; }
      return;
    }
    var b = ev.target.closest('[data-part-action]');
    if (b) {
      var act = b.getAttribute('data-part-action'), p = courant();
      if (act === 'liste-type' && p) {
        b.disabled = true;
        try {
          await ecrire(LISTE_TYPE.map(function (x, i) { return { chemin: CH.mep, doc_id: nouvelId('m'), donnees: { partenaire: p.id, categorie: x[0], libelle: x[1], etat: 'a_faire', ordre: i } }; }));
          window.QG.toast(LISTE_TYPE.length + ' éléments ajoutés, à ajuster'); rendre();
        } catch (e) { window.QG.toast(erreurTexte(e)); b.disabled = false; }
        return;
      }
      if (act === 'pdf') { var c = $('#part-cadre'); try { c.contentWindow.focus(); c.contentWindow.print(); } catch (e) { window.QG.toast('Impression impossible dans ce navigateur.'); } return; }
      if (act === 'actuelle') { vue.version = null; rendre(); return; }
      if (act === 'versions') {
        var z = $('#part-versions');
        if (!z.classList.contains('cache')) { z.classList.add('cache'); return; }
        try {
          var v = await lireVersions(vue.doc);
          z.innerHTML = v.length ? '<div class="tb"><table><tbody>' + v.map(function (x) {
            return '<tr class="cl" data-part-version="' + x.id + '"><td class="mono">v' + x.version + '</td><td>' + esc(x.titre) + '</td><td class="doux">' + esc(jour(x.maj_le)) + (x.maj_par ? ' · ' + esc(x.maj_par) : '') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="vide">Pas encore d\'ancienne version.</div>';
          z.classList.remove('cache');
        } catch (e) { window.QG.toast(erreurTexte(e)); }
        return;
      }
      if (act === 'restaurer' && vue.version && p) {
        b.disabled = true;
        try {
          var r = await api.client.from('partenaires_docs_versions').select('html,titre').eq('id', vue.version.id).maybeSingle();
          if (r.error) throw r.error;
          var u = await api.client.from('partenaires_docs').update({ html: r.data.html, titre: r.data.titre }).eq('id', vue.doc).select('id');
          if (u.error) throw u.error; if (!u.data.length) throw { code: '42501' };
          window.QG.toast('Version ' + vue.version.version + ' rétablie (l\'actuelle est gardée dans les versions)');
          vue.version = null; await lire(); rendre();
        } catch (e) { window.QG.toast(erreurTexte(e)); b.disabled = false; }
        return;
      }
    }
    var vr = ev.target.closest('tr[data-part-version]');
    if (vr) {
      var vid = Number(vr.getAttribute('data-part-version')), x = (D.versions[vue.doc] || []).find(function (y) { return y.id === vid; });
      if (x) { vue.version = x; rendre(); }
    }
  });
  document.addEventListener('submit', async function (ev) {
    if (!vue.ouverte) return;
    var pa = ev.target.closest('form[data-pe-acces]');
    if (pa) {
      ev.preventDefault();
      var em = pa.emails.value.split(/[\s,;]+/).map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
      var ra = await api.client.from('partenaires').update({ emails_acces: em }).eq('id', pa.getAttribute('data-pe-acces')).select('id');
      if (ra.error || !ra.data.length) window.QG.toast(erreurTexte(ra.error || { code: '42501' })); else { window.QG.toast('Adresses enregistrées'); relireMaintenant(); }
      return;
    }
    var pmf = ev.target.closest('form[data-pe-msg]');
    if (pmf) {
      ev.preventDefault(); var bm = pmf.querySelector('button'); bm.disabled = true;
      var rm = await api.client.rpc('partenaire_message_flore', { p_partenaire: pmf.getAttribute('data-pe-msg'), p_texte: pmf.texte.value });
      if (rm.error) { window.QG.toast(erreurTexte(rm.error)); bm.disabled = false; return; }
      window.QG.toast('Message envoyé dans son espace'); relireMaintenant(); return;
    }
    var pff = ev.target.closest('form[data-pd-fact]');
    if (pff) {
      ev.preventDefault(); var bf = pff.querySelector('button[type=submit]'); bf.disabled = true;
      var rf = await api.client.from('partenaires_digital').update({ raison_sociale: pff.rs.value.trim(), adresse: pff.adresse.value.trim(),
        siret: pff.siret.value.replace(/\s/g, '') || null, tva_intra: pff.tva.value.replace(/\s/g, '').toUpperCase() || null }).eq('id', pff.getAttribute('data-pd-fact')).select('id');
      if (rf.error || !rf.data.length) { window.QG.toast(erreurTexte(rf.error || { code: '42501' })); bf.disabled = false; return; }
      window.QG.toast('Facturation enregistrée'); relireMaintenant(); return;
    }
    var pl = ev.target.closest('form[data-pd-lien]');
    if (pl) { ev.preventDefault(); await agirDigital(pl.getAttribute('data-pd-lien'), 'lien', pl.lien.value, pl.querySelector('button')); return; }
    var pf = ev.target.closest('form[data-pro-form]');
    if (pf) {
      ev.preventDefault();
      var el = pf.elements, nom = el.nom.value.trim(), out = pf.querySelector('.pro-form-msg');
      if (!nom) { out.textContent = 'Indiquez la marque.'; return; }
      if (D.partenaires.some(function (x) { return norm(x.nom) === norm(nom); })) { out.textContent = 'Cette marque est déjà dans la liste.'; return; }
      var slug = (norm(nom).replace(/ /g, '-').slice(0, 50) || 'prospect') + '-' + Math.random().toString(36).slice(2, 6);
      var btn = pf.querySelector('[type="submit"]'); btn.disabled = true;
      var r = await api.client.from('partenaires').insert({ slug: slug, nom: nom, palier: el.palier.value, statut: 'prospect', annonce_publique: false,
        contact_nom: el.contact_nom.value.trim() || null, contact_email: el.contact_email.value.trim() || null, note: el.note.value.trim() || null,
        donnees: { site: el.site.value.trim() || null, instagram: el.instagram.value.trim() || null, sans_gluten: el.sans_gluten.checked, prochaine: aujourdhui(), contacts: [], source: 'QG' } }).select('id');
      if (r.error) { out.textContent = erreurTexte(r.error); btn.disabled = false; return; }
      window.QG.toast('Prospect ajouté : à contacter aujourd\'hui');
      window.FLORE_UI.panneau.fermer(); await lire();
      vue.proPousse = true; FLORE_ROUTE.aller(lien('prospection', slug)); return;   // sa fiche s'ouvre
    }
    // Fiche d'un prospect : contact du jour (ajouté à l'historique), coordonnées d'une marque ajoutée ici
    var pcf = ev.target.closest('form[data-pro-contact-form]');
    if (pcf) {
      ev.preventDefault();
      var pp = partenaire(pcf.getAttribute('data-pro-contact-form')); if (!pp) return;
      var bc = pcf.querySelector('[type="submit"]'); bc.disabled = true;
      var dd = pp.donnees || {}, n = DELAI[pp.statut] || 7, noteC = pcf.note.value.trim().slice(0, 300);
      var entree = { le: aujourdhui() }; if (noteC) entree.note = noteC; if (moi().email) entree.par = moi().email;
      await majProspect(pp.id, {}, { contacts: (dd.contacts || []).concat([entree]), prochaine: dansJours(n) }, 'Contact noté, relance dans ' + n + ' jours');
      bc.disabled = false; return;
    }
    var pco = ev.target.closest('form[data-pro-coord]');
    if (pco) {
      ev.preventDefault();
      var pk = partenaire(pco.getAttribute('data-pro-coord')); if (!pk) return;
      var bk = pco.querySelector('[type="submit"]'); bk.disabled = true;
      var v = function (k) { return pco.elements[k].value.trim() || null; };
      await majProspect(pk.id, { contact_nom: v('contact_nom'), contact_email: v('contact_email'), note: v('note') },
        { instagram: v('instagram'), telephone: v('telephone'), site: v('site'), formulaire: v('formulaire') }, 'Coordonnées enregistrées');
      bk.disabled = false; return;
    }
    var f = ev.target.closest('form.part-form'); if (!f) return;
    ev.preventDefault();
    var quoi = f.getAttribute('data-part-form'), pid = f.getAttribute('data-pid'), msg = f.querySelector('.part-form-msg');
    if (quoi === 'pdf') {
      var fic = f.elements.fichier.files[0], titre = f.elements.titre.value.trim();
      if (!fic) { msg.textContent = 'Choisissez un fichier PDF.'; return; }
      if (fic.type !== 'application/pdf' && !/\.pdf$/i.test(fic.name)) { msg.textContent = 'Seuls les PDF sont acceptés.'; return; }
      if (fic.size > 20 * 1024 * 1024) { msg.textContent = 'Fichier trop lourd (20 Mo au plus).'; return; }
      if (!titre) { msg.textContent = 'Indiquez le titre.'; return; }
      var bt = f.querySelector('[type="submit"]'); bt.disabled = true; msg.textContent = 'Envoi en cours…';
      try {
        var meta = { titre: titre }; if (f.elements.date_doc.value) meta.date_doc = f.elements.date_doc.value; if (f.elements.note.value.trim()) meta.note = f.elements.note.value.trim();
        await envoyerPdf(partenaire(pid), fic, meta);
        window.QG.toast('Document ajouté'); await lireSignes(); fermerForm();
      } catch (e) { msg.textContent = erreurTexte(e); bt.disabled = false; }
      return;
    }
    var d = lireForm(f, quoi);
    if ((quoi === 'conf' ? !d.titre : !d.libelle)) { msg.textContent = quoi === 'conf' ? 'Indiquez le titre.' : 'Indiquez le libellé.'; return; }
    if (quoi === 'conf' && d.debut && d.fin && d.fin <= d.debut) { msg.textContent = 'La fin doit suivre le début.'; return; }
    var src = { mep: D.mep, conf: D.conf }[quoi], id = vue.form && vue.form.id;
    var avant = id ? ((src.find(function (y) { return y.doc_id === id; }) || {}).donnees || {}) : {};
    d.partenaire = pid; if (avant.ordre != null) d.ordre = avant.ordre;
    var btn = f.querySelector('[type="submit"]'); btn.disabled = true; msg.textContent = '';
    try {
      await ecrire([{ chemin: CH[quoi], doc_id: id || nouvelId({ mep: 'm', conf: 'c' }[quoi]), donnees: d }]);
      window.QG.toast(id ? 'Modification enregistrée' : { mep: 'Élément ajouté', conf: 'Conférence ajoutée' }[quoi]);
      fermerForm();
    } catch (e) { msg.textContent = erreurTexte(e); btn.disabled = false; }
  });
  document.addEventListener('toggle', function (ev) {
    var d = ev.target; if (!vue.ouverte || !d || !d.getAttribute) return;
    var k = d.getAttribute('data-part-repli'); if (k) vue.repli[k] = d.open;
  }, true);
  document.addEventListener('keydown', function (ev) { if (vue.ouverte && vue.form && ev.key === 'Escape' && ev.target.closest && ev.target.closest('form.part-form')) fermerForm(); });
  // Recherche de la prospection : seule la liste se redessine, le champ garde la saisie et le focus
  document.addEventListener('input', function (ev) {
    if (!vue.ouverte || ev.target.id !== 'pro-q') return;
    vue.proQ = ev.target.value; vue.proLim = {};
    var r = $('#pro-res'); if (r) r.innerHTML = resultats();
  });
  document.addEventListener('change', async function (ev) {
    if (!vue.ouverte) return;
    var t = ev.target;
    if (t.name === 'fichier' && t.closest('form.part-form') && t.files[0]) {
      var ti = t.form.elements.titre; if (ti && !ti.value) ti.value = t.files[0].name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').slice(0, 200);
      return;
    }
    if (t.hasAttribute('data-part-etat')) {
      var quoi = t.getAttribute('data-part-etat'), id = t.getAttribute('data-id');
      var src = { mep: D.mep, conf: D.conf }[quoi], x = src.find(function (y) { return y.doc_id === id; });
      if (!x) return;
      var d = Object.assign({}, x.donnees, { etat: t.value }), ancien = x.donnees.etat;
      t.disabled = true;
      try { await ecrire([{ chemin: CH[quoi], doc_id: id, donnees: d }]); window.QG.toast('État enregistré'); rendre(); }
      catch (e) { window.QG.toast(erreurTexte(e)); t.value = ancien || t.options[0].value; t.disabled = false; }
      return;
    }
    if (t.hasAttribute('data-part-liv')) {
      t.disabled = true;
      var r = await api.client.from('livrables').update({ statut: t.checked ? 'fait' : 'a_faire' }).eq('id', t.getAttribute('data-part-liv')).select('id');
      if (r.error || !r.data.length) { window.QG.toast(erreurTexte(r.error || { code: '42501' })); t.checked = !t.checked; }
      t.disabled = false; return;
    }
    if (t.hasAttribute('data-pro-statut')) {
      var ps = partenaire(t.getAttribute('data-pro-statut')), v = t.value;
      if (ps && v === 'signe' && (ps.donnees || {}).sans_gluten && !(await window.FLORE_UI.confirmer(t, { texte: 'Marque sans gluten : Schär a-t-il bien été prévenu ?', consequence: 'Son contrat l\'exige avant tout autre partenaire sans gluten.', ok: 'Oui, passer en signé' }))) { t.value = ps.statut; return; }
      t.disabled = true;
      await majProspect(t.getAttribute('data-pro-statut'), Object.assign({ statut: v }, v === 'signe' ? { signe_le: aujourdhui() } : {}), v === 'decline' ? { prochaine: null } : null, v === 'signe' ? 'Signé : il rejoint la liste des partenaires' : 'Étape enregistrée'); return;
    }
    if (t.hasAttribute('data-pro-date')) {
      if (t.value && t.value < '2026-01-01') return;   // année en cours de saisie au clavier
      await majProspect(t.getAttribute('data-pro-date'), {}, { prochaine: t.value || null }, t.value ? 'Relance prévue le ' + dateCourte(t.value) : 'Relance retirée'); return;
    }
    if (t.id === 'pro-fam' || t.id === 'pro-canal') { vue[t.id === 'pro-fam' ? 'proFam' : 'proCanal'] = t.value; vue.proLim = {}; rendre(); return; }
    if (t.hasAttribute('data-pe-partage')) {
      var tb = t.getAttribute('data-pe-partage'), idd = t.getAttribute('data-id');
      var rp = await api.client.from(tb).update({ partage: t.checked }).eq('id', idd).select('id');
      if (rp.error || !rp.data.length) { window.QG.toast(erreurTexte(rp.error || { code: '42501' })); t.checked = !t.checked; return; }
      var Ls = tb === 'partenaires_docs' ? D.docs : D.signes, dx = Ls.find(function (x) { return x.id === idd; }); if (dx) dx.partage = t.checked;
      window.QG.toast(t.checked ? 'Visible dans l\'espace du partenaire' : 'Retiré de son espace'); rendre(); return;
    }
    if (t.hasAttribute('data-part-statut')) {
      var p = courant();
      var s = await api.client.from('partenaires').update({ statut: t.value }).eq('id', p.id).select('id');
      if (s.error || !s.data.length) window.QG.toast(erreurTexte(s.error || { code: '42501' })); else window.QG.toast('Statut enregistré');
    }
  });
  window.addEventListener('hashchange', function () {
    if (!vue.ouverte) return;
    if (FLORE_ROUTE.hash().indexOf('#/partenaires/fiches') !== 0) return;
    var avant = vue.slug + '/' + vue.onglet + '/' + vue.doc; depuisHash();
    if (avant.split('/')[0] !== String(vue.slug)) vue.repli = {};
    if (avant !== vue.slug + '/' + vue.onglet + '/' + vue.doc) { vue.version = null; vue.form = null; vue.signe = null; window.scrollTo(0, 0); }
    rendre();
  });

  async function ouvrirVue(conteneur) {
    vue.ouverte = true; vue.version = null; vue.form = null; vue.aRelire = false;
    conteneur.innerHTML = '<div id="part-vue"><div class="chargement">Chargement…</div></div>';
    // Fluidité : déjà lu une fois, on réaffiche tout de suite et on relit en arrière-plan
    if (dejaLu) { rendre(); ecouter(); lire().then(function () { if (vue.ouverte) rendre(); }, function () {}); return; }
    try { await lire(); }
    catch (e) { var z = $('#part-vue'); if (z) z.innerHTML = '<div class="vide">Impossible de lire les partenaires. ' + esc(erreurTexte(e)) + '</div>'; return; }
    dejaLu = true;
    if (!vue.ouverte) return;
    ecouter(); rendre();
  }
  function fermerVue() {
    vue.ouverte = false; vue.form = null; vue.desabonner.forEach(function (d) { d(); }); vue.desabonner = [];
    if (vue.proPanneau && window.FLORE_UI) { vue.proPanneau = false; window.FLORE_UI.panneau.fermer(); }
  }

  // Pastille dès la connexion (20/12/2026, Morgan : « des vraies notifs ») : un simple comptage des messages de partenaires
  // pas encore lus, relu par le QG toutes les minutes, sans charger tout l'onglet
  async function compterNonLus() {
    if (!window.QG || !window.QG.pastille) return;
    var r = await api.client.from('partenaires_messages').select('id', { count: 'exact', head: true }).eq('auteur', 'partenaire').is('lu_flore_le', null);
    if (r.error) return;
    var nl = r.count || 0;
    window.QG.pastille('partenaires', nl, nl > 1 ? nl + ' messages de partenaires à lire' : 'Un message de partenaire à lire');
  }
  window.QG_PARTENAIRES = { ouvrir: ouvrirVue, quitter: fermerVue, visible: visible, reinitialiser: function () { fermerVue(); dejaLu = false; },
    demarrer: function () { return compterNonLus().catch(function () { /* la pastille attendra */ }); },
    prechauffer: function () { if (!dejaLu && visible()) lire().then(function () { dejaLu = true; }, function () {}); } };
})();
