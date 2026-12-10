// FLORE 2027 · QG · Partenaires (vue native)
// Vue d'ensemble de tous les partenaires, puis un onglet par partenaire (généré depuis la base, aucun nom ici) :
// synthèse « event manager » (budget disponible, priorités), mise en place du jour J, conférences, livrables,
// documents en aperçu avec versions, infos du contrat.
// Sources : tables communes (partenaires, partenaires_docs, partenaires_docs_versions, livrables ; budget_lignes en
// lecture si la personne voit la compta) et, pour ce qu'aucune table ne couvre, outils_docs de l'outil « partenaires » :
//   chemin « mise_en_place » : un élément à prévoir pour le jour J (doc_id = id de l'élément)
//   chemin « conferences »   : une conférence portée par un partenaire
//   chemin « engagements »   : une dépense engagée pour un partenaire (vient en moins de son budget disponible)
// Chaque document porte donnees.partenaire = id du partenaire. La base décide (RLS) : aucune donnée dans ce fichier.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var $ = function (s) { return document.querySelector(s); };

  var PALIERS = { majeur: 'Majeur', officiel: 'Officiel', digital: 'Digital', media: 'Média', caution: 'Caution', institution: 'Institution', autre: 'Autre' };
  var ORDRE_PALIER = ['majeur', 'officiel', 'digital', 'media', 'caution', 'institution', 'autre'];
  var STATUTS = { prospect: 'Prospect', proposition: 'Proposition envoyée', negociation: 'En négociation', signe: 'Signé', decline: 'Décliné', annule: 'Annulé' };
  var TAG_STATUT = { signe: 'vert', proposition: 'manque', negociation: 'manque', decline: 'rouge', annule: 'rouge', prospect: '' };
  var TYPES_DOC = { proposition: 'Proposition', contrat: 'Contrat', convention: 'Convention', dossier: 'Dossier', facture: 'Facture', autre: 'Document' };
  var STATUTS_DOC = { brouillon: 'Brouillon', envoye: 'Envoyé', signe: 'Signé', archive: 'Archivé' };

  // Rangement dans outils_docs (même format que claude-compat.js : une ligne par document, donnees = objet simple)
  var OUTIL = 'partenaires';
  var CH = { mep: 'mise_en_place', conf: 'conferences', eng: 'engagements' };
  var CAT_MEP = { stand: 'Stand', materiel: 'Matériel', logos: 'Logos et visuels', supports: 'Supports', conferences: 'Conférences', horaires: 'Horaires et accès', autre: 'Autre' };
  var ETATS_MEP = { a_faire: 'À faire', en_cours: 'En cours', fait: 'Fait' };
  var TAG_MEP = { a_faire: '', en_cours: 'type', fait: 'vert' };
  var ETATS_CONF = { a_confirmer: 'À confirmer', confirme: 'Confirmée', annule: 'Annulée' };
  var TAG_CONF = { a_confirmer: 'manque', confirme: 'vert', annule: 'rouge' };
  var ETATS_ENG = { prevu: 'Prévu', engage: 'Engagé', paye: 'Payé' };
  var TAG_ENG = { prevu: '', engage: 'type', paye: 'vert' };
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
  var FENETRE = 60;   // jours affichés dans « Prochaines échéances » de la vue d'ensemble
  var ONGLETS = ['synthese', 'mise-en-place', 'conferences', 'livrables', 'documents', 'infos'];

  var vue = { ouverte: false, desabonner: [], slug: null, onglet: 'synthese', doc: null, version: null, form: null, aRelire: false, sens: 'tout' };
  var D = { partenaires: [], docs: [], livrables: [], versions: {}, mep: [], conf: [], eng: [], bp: [], stockage: true, signes: [], signesOk: false };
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
  // Un partenaire sans montant (média, caution…) n'entre pas dans les totaux du sponsoring
  function finance(p) { return Number(p.montant_ht || 0) > 0; }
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
  function voitCompta() { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === 'compta'; }); }
  function visible() { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === 'partenaires'; }); }
  function erreurTexte(e) {
    var m = (e && e.message) || '';
    if ((e && e.code === '23503') || /outils_docs_outil_fkey|foreign key/i.test(m)) return 'Rangement pas encore ouvert dans la base : l\'outil « partenaires » doit y être créé.';
    if (/row-level security|permission|42501/i.test(m) || (e && e.code === '42501')) return 'Modification refusée : accès en lecture seule.';
    if (/fetch|network|load failed/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau et réessayez.';
    return 'Opération impossible pour l\'instant.';
  }
  function lien(slug, suite) { return '#/partenaires/fiches' + (slug ? '/' + slug + (suite ? '/' + suite : '') : ''); }
  function partenaire(id) { return D.partenaires.find(function (x) { return x.id === id; }); }
  function de(liste, pid) { return liste.filter(function (x) { return x.donnees.partenaire === pid; }); }

  // ================================================================== Lecture
  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('partenaires').select('*').order('ordre'),
      c.from('partenaires_docs').select('id,partenaire_id,type,titre,statut,version,maj_le,maj_par').order('maj_le', { ascending: false }),
      c.from('livrables').select('id,partenaire_id,code,article,libelle,categorie,mois,echeance,statut,source,note,donnees,ordre').order('ordre')
    ]);
    r.forEach(function (x) { if (x.error) throw x.error; });
    D.partenaires = r[0].data; D.docs = r[1].data; D.livrables = r[2].data;
    var s = await Promise.all([
      c.from('outils_docs').select('doc_id,chemin,donnees,version').eq('outil', OUTIL).in('chemin', [CH.mep, CH.conf, CH.eng]),
      // Lignes de dépense du BP 2027 reliées à un partenaire (donnees.partenaire = slug) : comptées comme engagées
      voitCompta() ? c.from('budget_lignes').select('code,bloc,poste,pu_ht,q_objectif,donnees').not('donnees->>partenaire', 'is', null) : Promise.resolve({ data: [] })
    ]);
    D.stockage = !s[0].error;
    var docs = (s[0].data || []).map(function (x) { x.donnees = x.donnees || {}; return x; });
    D.mep = docs.filter(function (x) { return x.chemin === CH.mep; });
    D.conf = docs.filter(function (x) { return x.chemin === CH.conf; });
    D.eng = docs.filter(function (x) { return x.chemin === CH.eng; });
    D.bp = (s[1].error ? [] : (s[1].data || [])).filter(function (l) { return l.bloc !== 'Recette'; });
    await lireSignes();
  }
  // Défensif : table absente (PGRST205), colonne absente ou droits manquants → bloc vide, l'écran continue
  async function lireSignes() {
    try {
      var r = await api.client.from('association_docs').select('id,partenaire_id,categorie,titre,date_doc,statut,chemin,type_mime,note,maj_le,maj_par')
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
    var relire = function () { clearTimeout(m); m = setTimeout(function () { if (vue.form) { vue.aRelire = true; return; } relireMaintenant(); }, 400); };
    ['partenaires', 'partenaires_docs', 'livrables', 'outils_docs', 'association_docs'].forEach(function (t) {
      var f = { event: '*', schema: 'public', table: t }; if (t === 'outils_docs') f.filter = 'outil=eq.' + OUTIL;
      var ch = c.channel('qg-part-' + t + '-' + Math.random().toString(36).slice(2)).on('postgres_changes', f, relire).subscribe();
      vue.desabonner.push(function () { try { c.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    });
  }

  // ================================================================== Calculs
  function signes(pid) { return D.signes.filter(function (d) { return d.partenaire_id === pid; }); }
  function compteDocs(pid) { return D.docs.filter(function (d) { return d.partenaire_id === pid; }).length + signes(pid).length; }
  function compteLiv(pid) {
    var l = D.livrables.filter(function (x) { return x.partenaire_id === pid && x.statut !== 'sans_objet'; });
    return { fait: l.filter(function (x) { return x.statut === 'fait'; }).length, total: l.length };
  }
  function compteMep(pid) {
    var l = de(D.mep, pid), t = aujourdhui();
    return { fait: l.filter(function (x) { return x.donnees.etat === 'fait'; }).length, cours: l.filter(function (x) { return x.donnees.etat === 'en_cours'; }).length, total: l.length,
      retard: l.filter(function (x) { return x.donnees.etat !== 'fait' && x.donnees.echeance && x.donnees.echeance < t; }).length };
  }
  // Budget : montant du contrat HT moins les dépenses engagées (outils_docs) et les lignes de dépense du BP reliées
  function budget(p) {
    var lignes = de(D.eng, p.id).map(function (x) { return { id: x.doc_id, libelle: x.donnees.libelle, montant: Number(x.donnees.montant_ht) || 0, etat: x.donnees.etat || 'engage', date: x.donnees.date || '', note: x.donnees.note || '', fournisseur: x.donnees.fournisseur || '' }; });
    D.bp.filter(function (l) { return (l.donnees || {}).partenaire === p.slug; }).forEach(function (l) {
      lignes.push({ bp: l.code, libelle: l.poste, montant: (Number(l.pu_ht) || 0) * (Number(l.q_objectif) || 0), etat: 'engage', date: '', note: '' });
    });
    var somme = function (e) { return lignes.filter(function (x) { return !e || x.etat === e; }).reduce(function (a, x) { return a + x.montant; }, 0); };
    var contrat = Number(p.montant_ht || 0);
    return { lignes: lignes, contrat: contrat, prevu: somme('prevu'), engage: somme('engage'), paye: somme('paye'), total: somme(), dispo: contrat - somme() };
  }
  // Échéances ouvertes d'un partenaire (livrables et mise en place), triées ; en retard d'abord
  function echeances(pid, avecContrat) {
    var t = aujourdhui(), mois = t.slice(0, 7), L = [];
    if (avecContrat) echContrat(partenaire(pid) || {}).forEach(function (e) {
      if (e.date < t) return;
      L.push({ type: SENS[e.sens] || 'Contrat', libelle: e.quoi || '', cle: e.date, quand: dateCourte(e.date), retard: false, onglet: 'synthese', pid: pid });
    });
    D.livrables.forEach(function (x) {
      if (x.partenaire_id !== pid || x.statut === 'fait' || x.statut === 'sans_objet') return;
      if (!x.echeance && !x.mois) return;
      var d = x.echeance || finMois(x.mois);
      L.push({ type: x.source === 'extra' ? 'Livrable hors contrat' : 'Livrable', libelle: x.libelle, cle: d, quand: x.echeance ? dateCourte(x.echeance) : nomMois(x.mois),
        retard: x.echeance ? x.echeance < t : x.mois < mois, onglet: 'livrables', pid: pid });
    });
    de(D.mep, pid).forEach(function (x) {
      var e = x.donnees; if (e.etat === 'fait' || !e.echeance) return;
      L.push({ type: 'Mise en place', libelle: e.libelle, cle: e.echeance, quand: dateCourte(e.echeance), retard: e.echeance < t, onglet: 'mise-en-place', pid: pid, qui: e.responsable });
    });
    return L.sort(function (a, b) { return a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0; });
  }

  // ================================================================== Rendu
  function depuisHash() {
    var p = location.hash.replace(/^#\/partenaires\/fiches\/?/, '').split('/');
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
    z.innerHTML = navigation(p) + (p ? fiche(p) : (vue.slug ? '<div class="vide">Ce partenaire n\'existe pas ou n\'est pas ouvert avec vos accès.</div>' : globale()));
    if (p && vue.onglet === 'documents') { afficherDoc(p); afficherSigne(); }
    // Barres d'onglets défilantes (téléphone) : l'onglet actif reste visible
    ['.part-nav', '.part-tete .bascule'].forEach(function (sel) {
      var b = z.querySelector(sel), x = b && b.querySelector('[aria-current="page"]');
      if (x && b.scrollWidth > b.clientWidth) b.scrollLeft = Math.max(0, x.offsetLeft - b.offsetLeft - 24);
    });
    var f = z.querySelector('form.part-form [name="libelle"], form.part-form [name="titre"]');
    if (f && vue.form && vue.form.focus) { f.focus(); vue.form.focus = false; }
  }
  // Barre d'onglets : vue d'ensemble, puis un onglet par partenaire visible (ordre de la base)
  function navigation(p) {
    return '<nav class="part-nav" aria-label="Partenaires">' +
      '<a href="' + lien() + '"' + (!p && !vue.slug ? ' aria-current="page"' : '') + '>Vue d\'ensemble</a>' +
      D.partenaires.map(function (x) {
        return '<a href="' + lien(x.slug) + '"' + (p && p.id === x.id ? ' aria-current="page"' : '') + '><i class="part-pt" style="background:' + esc(x.couleur || '#15395B') + '"></i>' + esc(x.nom) + '</a>';
      }).join('') + '</nav>';
  }
  function mini(fait, total, alerte) {
    if (!total) return '<span class="doux">aucun</span>';
    var w = Math.round(100 * fait / total);
    return '<span class="part-mini"><span class="part-mini-barre"><i style="width:' + w + '%"></i></span><span class="chiffre">' + fait + ' / ' + total + '</span>' +
      (alerte ? '<span class="tag rouge">' + alerte + ' en retard</span>' : '') + '</span>';
  }

  // ---------------------------------------------------------------- Vue d'ensemble
  function globale() {
    if (!D.partenaires.length) return '<div class="vide">Aucun partenaire visible avec vos accès.</div>';
    var somme = function (L) { return L.reduce(function (a, p) { return a + Number(p.montant_ht || 0); }, 0); };
    var signes = D.partenaires.filter(function (p) { return p.statut === 'signe'; });
    var signe = signes.filter(finance), autres = signes.length - signe.length;
    var cours = D.partenaires.filter(function (p) { return p.statut === 'proposition' || p.statut === 'negociation'; });
    var t = aujourdhui(), d30 = dansJours(30), fin = dansJours(FENETRE);
    // Livrables et mise en place : en retard ou dans les 30 jours
    var travail = []; D.partenaires.forEach(function (p) { travail = travail.concat(echeances(p.id)); });
    travail.sort(function (a, b) { return a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0; });
    var retard = travail.filter(function (e) { return e.retard; }), bientot = travail.filter(function (e) { return !e.retard && e.cle <= d30; });
    // Échéances des contrats, toutes fiches mélangées, sur la fenêtre
    var contrat = [];
    D.partenaires.forEach(function (p) { echContrat(p).forEach(function (e) { if (e.date >= t && e.date <= fin) contrat.push({ p: p, e: e }); }); });
    contrat.sort(function (a, b) { return a.e.date < b.e.date ? -1 : a.e.date > b.e.date ? 1 : 0; });
    var aEncaisser = contrat.filter(function (x) { return x.e.sens === 'encaissement'; });
    var montantEnc = aEncaisser.reduce(function (a, x) { return a + (Number(x.e.montant_ht) || 0); }, 0);
    var contrat30 = contrat.filter(function (x) { return x.e.date <= d30; }).length;

    var h = '<div class="titre-vue part-titre"><h1>Partenaires</h1><p>' + D.partenaires.length + ' partenaire' + (D.partenaires.length > 1 ? 's' : '') + ' · montants HT · lu en direct dans la base</p></div>';
    h += '<div class="part-kpis">' +
      kpi('Sponsoring signé', '<span class="chiffre">' + fmt(somme(signe)) + '</span><small> € HT</small>', signe.length + ' signé' + (signe.length > 1 ? 's' : '') + ', dans le BP' + (autres ? ' · ' + autres + ' sans montant' : '')) +
      kpi('En cours', fmt(cours.length), cours.length ? euros(somme(cours)) + ', non compté' : 'aucune négociation') +
      kpi('À encaisser', '<span class="chiffre">' + fmt(montantEnc) + '</span><small> € HT</small>', aEncaisser.length ? aEncaisser.length + ' encaissement' + (aEncaisser.length > 1 ? 's' : '') + ' sous ' + FENETRE + ' jours' : 'rien sous ' + FENETRE + ' jours') +
      kpi('En retard', fmt(retard.length), retard.length ? 'livrables et mise en place' : 'rien en retard', retard.length > 0) +
      kpi('Dans les 30 jours', fmt(bientot.length + contrat30), 'échéances à venir') +
      '</div>';

    var lignes = '';
    ORDRE_PALIER.concat([null]).forEach(function (pal) {
      var L = D.partenaires.filter(function (p) { return pal ? p.palier === pal : ORDRE_PALIER.indexOf(p.palier) < 0; });
      if (!L.length) return;
      lignes += '<tr class="part-groupe"><td colspan="9"><b>' + esc(pal ? PALIERS[pal] : 'Sans palier') + '</b> <span class="doux">' + L.length + '</span></td></tr>';
      lignes += L.map(function (p) {
        var lv = compteLiv(p.id), mp = compteMep(p.id), ech = echeances(p.id, true);
        var lvRetard = ech.filter(function (e) { return e.retard && e.type.indexOf('Livrable') === 0; }).length;
        var proch = ech.find(function (e) { return !e.retard; });
        return '<tr class="cl" data-part="' + esc(p.slug) + '">' +
          '<td class="pg-nom"><a class="part-nom" href="' + lien(p.slug) + '"><i class="part-pt" style="background:' + esc(p.couleur || '#15395B') + '"></i>' + esc(p.nom) + '</a>' + (formule(p) ? '<small class="doux part-formule">' + esc(formule(p)) + '</small>' : '') + '</td>' +
          '<td class="pg-statut"><span class="tag ' + (TAG_STATUT[p.statut] || '') + '">' + esc(STATUTS[p.statut] || p.statut) + '</span></td>' +
          '<td class="num pg-montant">' + (finance(p) ? esc(euros(p.montant_ht)) : '<span class="doux pg-sans">sans montant</span>') + '</td>' +
          '<td class="pg-liv"><span class="pg-lib">Livrables</span>' + mini(lv.fait, lv.total, lvRetard) + '</td>' +
          '<td class="pg-mep"><span class="pg-lib">Mise en place</span>' + mini(mp.fait, mp.total, mp.retard) + '</td>' +
          '<td class="pg-proch">' + (proch ? '<span class="pg-lib">Prochaine échéance</span><b class="part-proch-q">' + esc(proch.quand) + '</b> <span class="doux part-proch-t">' + esc(proch.type) + '</span><small class="doux">' + esc(proch.libelle) + '</small>' : '<span class="doux">aucune échéance</span>') + '</td>' +
          '<td class="num pg-docs">' + (compteDocs(p.id) ? '<span class="pg-lib">Documents</span>' + compteDocs(p.id) : '') + '</td>' +
          '<td class="pg-public">' + (p.annonce_publique ? '<span class="tag vert">Annoncé</span>' : '<span class="tag">Confidentiel</span>') + '</td>' +
          '<td class="pg-voir" aria-hidden="true"><svg viewBox="0 0 6 10" width="6" height="10"><path d="M1 1l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></td></tr>';
      }).join('');
    });
    h += '<div class="tb part-glob"><table class="part-table"><thead><tr><th>Partenaire</th><th>Statut</th><th class="num">Montant</th><th>Livrables</th><th>Mise en place</th><th>Prochaine échéance</th><th class="num">Docs</th><th>Public</th><th></th></tr></thead><tbody>' + lignes + '</tbody></table></div>';

    // Prochaines échéances des contrats (filtre par sens) | livrables et mise en place à traiter
    var nb = { tout: contrat.length }; Object.keys(SENS).forEach(function (k) { nb[k] = contrat.filter(function (x) { return x.e.sens === k; }).length; });
    if (vue.sens !== 'tout' && !SENS[vue.sens]) vue.sens = 'tout';
    var vus = contrat.filter(function (x) { return vue.sens === 'tout' || x.e.sens === vue.sens; });
    var apres = null;
    if (!contrat.length) D.partenaires.forEach(function (p) { echContrat(p).forEach(function (e) { if (e.date > fin && (!apres || e.date < apres.e.date)) apres = { p: p, e: e }; }); });
    h += '<div class="part-grille part-grille-glob">' +
      '<section class="bloc part-proch"><h3>Prochaines échéances <small>contrats, ' + FENETRE + ' prochains jours</small></h3>' +
        '<div class="part-filtres" role="group" aria-label="Filtrer par sens">' + ['tout'].concat(Object.keys(SENS)).map(function (k) {
          return '<button type="button" class="part-filtre' + (vue.sens === k ? ' on' : '') + '" data-part-sens="' + k + '" aria-pressed="' + (vue.sens === k) + '"' + (k !== 'tout' && !nb[k] ? ' disabled' : '') + '>' +
            (k === 'tout' ? 'Tout' : SENS[k]) + ' <span class="chiffre">' + nb[k] + '</span></button>';
        }).join('') + '</div>' +
        (vus.length ? '<ul class="part-cl">' + vus.map(function (x) { return ligneContrat(x.e, x.p, true); }).join('') + '</ul>'
          : '<p class="doux part-rien">' + (contrat.length ? 'Aucune échéance de ce type sur la période.' : 'Aucune échéance de contrat dans les ' + FENETRE + ' jours.' + (apres ? ' La suivante : ' + esc(dateCourte(apres.e.date)) + ', ' + esc(apres.p.nom) + '.' : '')) + '</p>') +
      '</section>' +
      '<section class="bloc part-ech"><h3>Livrables et mise en place <small>' + (retard.length + bientot.length ? retard.length + ' en retard · ' + bientot.length + ' sous 30 jours' : 'rien à signaler') + '</small></h3>' +
        (retard.length + bientot.length ? listeEcheances(retard.concat(bientot).slice(0, 10), true) + (retard.length + bientot.length > 10 ? '<p class="part-suite doux">Et ' + (retard.length + bientot.length - 10) + ' autres dans les onglets des partenaires.</p>' : '')
          : '<p class="doux part-rien">Aucun livrable ni élément de mise en place en retard ou prévu dans les 30 jours.</p>') +
      '</section></div>';
    return h;
  }
  // Une échéance du contrat : date, partenaire (vue d'ensemble), quoi, article, sens, montant éventuel (lu dans la base)
  function ligneContrat(e, p, avecPartenaire, cls) {
    return '<li class="' + (cls || '') + '">' + (avecPartenaire ? '<a href="' + lien(p.slug) + '">' : '<div>') +
      '<span class="part-cl-d chiffre">' + esc(dateCourte(e.date)) + '</span>' +
      '<span class="part-cl-l">' + (avecPartenaire ? '<span class="part-nom"><i class="part-pt" style="background:' + esc(p.couleur || '#15395B') + '"></i>' + esc(p.nom) + '</span>' : '') +
        '<span class="part-cl-q">' + esc(e.quoi || '') + '</span>' + (e.article ? '<small class="doux">' + esc(e.article) + '</small>' : '') + '</span>' +
      '<span class="part-cl-s">' + (cls && cls.indexOf('prochaine') >= 0 ? '<span class="tag part-tag-proch">Prochaine</span>' : '') +
        '<span class="tag ' + (TAG_SENS[e.sens] || '') + '">' + esc(SENS[e.sens] || 'Contrat') + '</span>' +
        (e.montant_ht != null && e.montant_ht !== '' ? '<b class="chiffre part-cl-m">' + esc(euros(e.montant_ht)) + '</b>' : '') + '</span>' +
      (avecPartenaire ? '</a>' : '</div>') + '</li>';
  }
  function kpi(lib, val, sous, alerte, cls) {
    return '<div class="part-kpi' + (alerte ? ' alerte' : '') + (cls ? ' ' + cls : '') + '"><span class="part-kpi-lib">' + lib + '</span><b class="part-kpi-val">' + val + '</b>' + (sous ? '<span class="part-kpi-sous">' + sous + '</span>' : '') + '</div>';
  }
  function listeEcheances(L, avecPartenaire) {
    return '<ul class="part-echl">' + L.map(function (e) {
      var p = partenaire(e.pid) || {};
      return '<li><a href="' + lien(p.slug, e.onglet) + '">' +
        '<span class="part-echl-l">' + (avecPartenaire ? '<span class="part-nom part-echl-p"><i class="part-pt" style="background:' + esc(p.couleur || '#15395B') + '"></i>' + esc(p.nom || '') + '</span>' : '') +
        '<span class="part-echl-t">' + esc(e.libelle) + '</span><small class="doux">' + esc(e.type) + (e.qui ? ' · ' + esc(e.qui) : '') + '</small></span>' +
        '<span class="part-echl-q' + (e.retard ? ' retard' : '') + '">' + (e.retard ? '<span class="tag rouge">En retard</span> ' : '') + esc(e.quand) + '</span></a></li>';
    }).join('') + '</ul>';
  }

  // ---------------------------------------------------------------- Onglet d'un partenaire
  function fiche(p) {
    var docs = D.docs.filter(function (d) { return d.partenaire_id === p.id; });
    var nDocs = docs.length + signes(p.id).length;
    var lv = compteLiv(p.id), mp = compteMep(p.id), nConf = de(D.conf, p.id).filter(function (c) { return c.donnees.etat !== 'annule'; }).length;
    var majeur = p.palier === 'majeur';
    var titres = {
      synthese: majeur ? 'Event manager' : 'Synthèse',
      'mise-en-place': 'Mise en place' + (mp.total ? ' <span class="nb">' + (mp.total - mp.fait) + '</span>' : ''),
      conferences: 'Conférences' + (nConf ? ' <span class="nb">' + nConf + '</span>' : ''),
      livrables: 'Livrables' + (lv.total ? ' <span class="nb">' + (lv.total - lv.fait) + '</span>' : ''),
      documents: 'Documents' + (nDocs ? ' <span class="nb">' + nDocs + '</span>' : ''),
      infos: 'Infos'
    };
    var contrat = p.statut === 'signe' ? 'Signé' + (p.signe_le ? ' le ' + dateCourte(p.signe_le) : '') : (STATUTS[p.statut] || p.statut);
    var fait = function (lib, val, cls) { return '<div class="part-fait' + (cls ? ' ' + cls : '') + '"><dt>' + lib + '</dt><dd>' + (val || '<span class="doux">non renseigné</span>') + '</dd></div>'; };
    var tete = '<div class="st-tete part-tete">' +
      '<div class="part-tete-l"><h1><i class="part-pt grand" style="background:' + esc(p.couleur || '#15395B') + '"></i>' + esc(p.nom) + '</h1>' +
        '<div class="etat"><span class="tag ' + (TAG_STATUT[p.statut] || '') + '">' + esc(STATUTS[p.statut] || p.statut) + '</span>' +
        (formule(p) ? '<span class="tag type">' + esc(formule(p)) + '</span>' : '') +
        (p.annonce_publique ? '<span class="tag vert">Annoncé</span>' : '<span class="tag">Confidentiel : rien en public</span>') + '</div></div>' +
      '<dl class="part-faits">' +
        fait('Formule', esc(formule(p)) + (p.formule && p.palier && PALIERS[p.palier] && p.formule.indexOf(PALIERS[p.palier]) < 0 ? ' <small class="doux">palier ' + esc(PALIERS[p.palier].toLowerCase()) + '</small>' : '')) +
        fait('Montant du contrat', finance(p) ? '<span class="chiffre">' + esc(euros(p.montant_ht)) + '</span>' : '<span class="doux">Sans montant</span>') +
        fait('Contrat', esc(contrat)) +
        fait('Contact', p.contact_nom || p.contact_email ? esc(p.contact_nom || '') + (p.contact_email ? '<a href="mailto:' + esc(p.contact_email) + '">' + esc(p.contact_email) + '</a>' : '') : '', 'part-contact') +
      '</dl>' +
      '<div class="bascule" role="tablist">' + ONGLETS.map(function (o) {
        return '<a role="tab" href="' + lien(p.slug, o) + '"' + (vue.onglet === o ? ' aria-current="page"' : '') + '>' + titres[o] + '</a>';
      }).join('') + '</div></div>';
    var corps = '';
    if (vue.onglet === 'synthese') corps = blocSynthese(p);
    if (vue.onglet === 'mise-en-place') corps = blocMep(p);
    if (vue.onglet === 'conferences') corps = blocConf(p);
    if (vue.onglet === 'documents') corps = blocDocs(p, docs);
    if (vue.onglet === 'livrables') corps = blocLivrables(p);
    if (vue.onglet === 'infos') corps = blocInfos(p);
    if (!D.stockage && ['synthese', 'mise-en-place', 'conferences'].indexOf(vue.onglet) >= 0) corps = '<div class="msg info part-msg">La mise en place, les conférences et les dépenses engagées ne sont pas lisibles avec vos accès.</div>' + corps;
    return '<div class="structure part-fiche">' + tete + corps + '</div>';
  }

  // ---------------------------------------------------------------- Synthèse / event manager
  function blocSynthese(p) {
    var b = budget(p), mp = compteMep(p.id), ech = echeances(p.id);
    var retard = ech.filter(function (e) { return e.retard; }), prochaines = ech.filter(function (e) { return !e.retard; }).slice(0, 6);
    var confs = de(D.conf, p.id).slice().sort(triConf);
    var lv = compteLiv(p.id);
    var fin = finance(p), proch = echContrat(p).find(function (e) { return e.date >= aujourdhui(); });
    var h = '<div class="part-kpis">' +
      (fin ? kpi('Montant du contrat', '<span class="chiffre">' + fmt(b.contrat) + '</span><small> € HT</small>', esc(formule(p)))
           : kpi('Prochaine échéance', proch ? '<span class="part-kpi-date">' + esc(dateCourte(proch.date)) + '</span>' : '<span class="doux">aucune</span>', proch ? esc(proch.quoi || '') : 'au contrat')) +
      kpi('Engagé', '<span class="chiffre">' + fmt(b.total) + '</span><small> € HT</small>', b.lignes.length ? b.lignes.length + ' dépense' + (b.lignes.length > 1 ? 's' : '') + (b.prevu ? ', dont ' + fmt(b.prevu) + ' € prévus' : '') : 'aucune dépense') +
      (fin ? kpi('Budget disponible', '<span class="chiffre">' + fmt(b.dispo) + '</span><small> € HT</small>', b.dispo < 0 ? 'dépassement' : Math.round(100 * b.dispo / b.contrat) + ' % du contrat', b.dispo < 0, 'dispo')
           : kpi('Conférences', fmt(confs.filter(function (c) { return c.donnees.etat !== 'annule'; }).length), 'samedi 17 avril 2027')) +
      kpi('Mise en place', '<span class="chiffre">' + mp.fait + '</span><small> / ' + mp.total + '</small>', mp.retard ? mp.retard + ' en retard' : (mp.total ? 'éléments faits' : 'à préparer'), mp.retard > 0) +
      kpi('Livrables', '<span class="chiffre">' + lv.fait + '</span><small> / ' + lv.total + '</small>', retard.filter(function (e) { return e.type === 'Livrable'; }).length ? retard.filter(function (e) { return e.type === 'Livrable'; }).length + ' en retard' : 'faits', retard.some(function (e) { return e.type === 'Livrable'; })) +
      '</div>';
    h += '<div class="part-grille">';
    // Colonne budget
    var barre = '';
    if (fin) {
      var tot = Math.max(b.contrat, b.total), pc = function (v) { return (100 * v / tot).toFixed(2) + '%'; };
      barre = '<div class="part-barre-budget" role="img" aria-label="' + esc(fmt(b.paye + b.engage) + ' € engagés, ' + fmt(b.prevu) + ' € prévus, ' + fmt(Math.max(0, b.dispo)) + ' € disponibles') + '">' +
        '<i class="engage" style="width:' + pc(b.paye + b.engage) + '"></i><i class="prevu" style="width:' + pc(b.prevu) + '"></i><i class="dispo" style="width:' + pc(Math.max(0, b.dispo)) + '"></i></div>' +
        '<p class="tb-legende"><span><i style="background:var(--marine)"></i>' + fmt(b.paye + b.engage) + ' € engagés ou payés</span><span><i style="background:var(--ciel)"></i>' + fmt(b.prevu) + ' € prévus</span><span><i style="background:var(--vert)"></i>' + fmt(Math.max(0, b.dispo)) + ' € disponibles</span></p>';
    }
    h += '<div class="part-col"><section class="bloc part-budget"><h3>' + (fin ? 'Budget du partenariat <small>contrat HT moins les dépenses engagées</small>' : 'Dépenses engagées <small>partenariat sans montant : rien à déduire</small>') + bouton('eng', 'Ajouter une dépense') + '</h3>' +
      barre + formulaire('eng', p) + tableEng(p, b) + '</section>' + blocFrise(p) + '</div>';
    // Colonne priorités
    h += '<div class="part-col">' +
      '<section class="bloc"><h3>À traiter <small>' + (retard.length ? retard.length + ' en retard · ' : '') + prochaines.length + ' à venir</small></h3>' +
        (retard.length || prochaines.length ? listeEcheances(retard.concat(prochaines), false) : '<p class="doux part-rien">Aucune échéance ouverte. Ajoutez des échéances à la mise en place pour les voir ici.</p>') + '</section>' +
      '<section class="bloc"><h3>Conférences <small>samedi 17 avril 2027</small><a class="btn petit sec part-h3-btn" href="' + lien(p.slug, 'conferences') + '">Voir</a></h3>' +
        (confs.length ? '<ul class="part-confl">' + confs.map(function (c) {
          var e = c.donnees;
          return '<li><span class="chiffre part-confl-h">' + esc(horaire(e)) + '</span><span class="part-confl-t">' + esc(e.titre || '') + '<small class="doux">' + esc([e.intervenant, e.salle].filter(Boolean).join(' · ')) + '</small></span><span class="tag ' + (TAG_CONF[e.etat] || '') + '">' + esc(ETATS_CONF[e.etat] || '') + '</span></li>';
        }).join('') + '</ul>' : '<p class="doux part-rien">Aucune conférence pour ce partenaire.</p>') + '</section>' +
    '</div></div>';
    return h;
  }
  // Frise des échéances du contrat : passées grisées, la prochaine mise en avant
  function blocFrise(p) {
    var L = echContrat(p), t = aujourdhui();
    if (!L.length) return '';
    var iProch = L.findIndex(function (e) { return e.date >= t; }), passees = iProch < 0 ? L.length : iProch;
    return '<section class="bloc part-frise-bloc"><h3>Échéances du contrat <small>' + L.length + ' au total · ' + passees + ' passée' + (passees > 1 ? 's' : '') + '</small></h3>' +
      '<ol class="part-cl part-frise">' + L.map(function (e, i) {
        return ligneContrat(e, p, false, i < passees ? 'passee' : i === iProch ? 'prochaine' : 'avenir');
      }).join('') + '</ol></section>';
  }
  function tableEng(p, b) {
    if (!b.lignes.length) return vue.form && vue.form.chemin === 'eng' ? '' : '<p class="doux part-rien">Aucune dépense engagée pour ce partenaire.' + (finance(p) ? ' Chaque dépense ajoutée vient en moins du budget disponible.' : '') + '</p>';
    var ecr = ecrOutil();
    var L = b.lignes.slice().sort(function (x, y) { return (x.date || '9') < (y.date || '9') ? -1 : 1; });
    return '<div class="tb part-t"><table class="part-lt part-lt-eng"><thead><tr><th>Dépense</th><th>État</th><th>Date</th><th class="num">Montant</th>' + (ecr ? '<th></th>' : '') + '</tr></thead><tbody>' +
      L.map(function (x) {
        return '<tr><td class="lt-l"><b>' + esc(x.libelle || '') + '</b>' + (x.fournisseur || x.note ? '<small class="doux">' + esc([x.fournisseur, x.note].filter(Boolean).join(' · ')) + '</small>' : '') + '</td>' +
          '<td class="lt-e">' + (x.bp ? '<span class="tag type">BP ' + esc(x.bp) + '</span>' : '<span class="tag ' + (TAG_ENG[x.etat] || '') + '">' + esc(ETATS_ENG[x.etat] || '') + '</span>') + '</td>' +
          '<td class="lt-d doux">' + esc(dateCourte(x.date)) + '</td>' +
          '<td class="num lt-m">' + esc(fmt(x.montant)) + ' €</td>' +
          (ecr ? '<td class="lt-a">' + (x.bp ? '' : actions('eng', x.id)) + '</td>' : '') + '</tr>';
      }).join('') +
      '<tr class="part-total"><td class="lt-l"><b>Total engagé</b></td><td class="lt-e"></td><td class="lt-d"></td><td class="num lt-m"><b>' + fmt(b.total) + ' €</b></td>' + (ecr ? '<td class="lt-a"></td>' : '') + '</tr>' +
      '</tbody></table></div>';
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
    var src = { mep: D.mep, conf: D.conf, eng: D.eng }[quoi];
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
    } else {
      h = champ('Dépense', '<input name="libelle" required maxlength="300" value="' + v('libelle') + '" placeholder="Ex. impression des supports du stand">', 'large') +
        champ('Montant HT (€)', '<input name="montant_ht" type="number" required min="0" step="0.01" inputmode="decimal" value="' + v('montant_ht') + '">') +
        champ('État', '<select name="etat">' + options(ETATS_ENG, x.etat || 'engage') + '</select>') +
        champ('Date', '<input name="date" type="date" value="' + v('date') + '">') +
        champ('Fournisseur', '<input name="fournisseur" maxlength="200" value="' + v('fournisseur') + '" placeholder="Facultatif">') +
        champ('Note', '<input name="note" maxlength="600" value="' + v('note') + '" placeholder="Facultatif">', 'large');
    }
    return '<form class="part-form" data-part-form="' + quoi + '" data-pid="' + esc(p.id) + '" novalidate>' +
      '<div class="part-form-tete">' + (vue.form.id ? 'Modifier' : { mep: 'Nouvel élément de mise en place', conf: 'Nouvelle conférence', eng: 'Nouvelle dépense engagée' }[quoi]) + '</div>' +
      '<div class="part-form-champs part-f-' + quoi + '">' + h + '</div>' +
      '<div class="part-form-pied"><span class="part-form-msg" role="status"></span><button type="button" class="btn sec petit" data-part-annuler>Annuler</button><button type="submit" class="btn lime petit">Enregistrer</button></div></form>';
  }
  function lireForm(f, quoi) {
    var d = {}; Array.prototype.forEach.call(f.elements, function (el) { if (el.name) d[el.name] = el.value.trim(); });
    if (quoi === 'eng') d.montant_ht = d.montant_ht === '' ? null : Math.round(Number(String(d.montant_ht).replace(',', '.')) * 100) / 100;
    Object.keys(d).forEach(function (k) { if (d[k] === '') delete d[k]; });
    return d;
  }

  // ---------------------------------------------------------------- Écritures dans outils_docs (format claude-compat)
  async function ecrire(lignes) {
    var r = await api.client.from('outils_docs').upsert(lignes.map(function (l) { return { outil: OUTIL, chemin: l.chemin, doc_id: l.doc_id, donnees: l.donnees }; }), { onConflict: 'outil,chemin,doc_id' }).select('doc_id,version');
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) throw { code: '42501' };
    var vers = {}; r.data.forEach(function (x) { vers[x.doc_id] = x.version; });
    lignes.forEach(function (l) {
      var liste = l.chemin === CH.mep ? D.mep : l.chemin === CH.conf ? D.conf : D.eng;
      var i = liste.findIndex(function (y) { return y.doc_id === l.doc_id; });
      var n = { doc_id: l.doc_id, chemin: l.chemin, donnees: l.donnees, version: vers[l.doc_id] || 1 };
      if (i >= 0) liste[i] = n; else liste.push(n);
    });
  }
  async function supprimer(quoi, id) {
    var r = await api.client.from('outils_docs').delete().eq('outil', OUTIL).eq('chemin', CH[quoi]).eq('doc_id', id);
    if (r.error) throw r.error;
    var liste = { mep: D.mep, conf: D.conf, eng: D.eng }[quoi], i = liste.findIndex(function (y) { return y.doc_id === id; });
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
        (actif ? '<a class="btn petit sec" id="part-signe-ouvrir" href="#" target="_blank" rel="noopener">Ouvrir dans un onglet</a>' : '') + '</span></div>' +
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
      cadre.src = url; var o = $('#part-signe-ouvrir'); if (o) o.href = url;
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
    var ecr = peut('ecriture', p.slug), mois = aujourdhui().slice(0, 7);
    var groupes = [['a_faire', 'À faire'], ['en_cours', 'En cours'], ['fait', 'Faits'], ['sans_objet', 'Sans objet']];
    var nExtra = l.filter(function (y) { return y.source === 'extra'; }).length;
    return (nExtra ? '<p class="part-liv-leg doux"><span class="tag">Contrat</span> prévu au contrat, avec son article · <span class="tag part-tag-extra">Hors contrat</span> ajouté en plus (' + nExtra + ')</p>' : '') + groupes.map(function (g) {
      var x = l.filter(function (y) { return y.statut === g[0]; });
      if (!x.length) return '';
      var e = x.filter(function (y) { return y.source === 'extra'; }).length;
      return '<div class="bloc"><h3>' + g[1] + ' <small>' + x.length + (e ? ' dont ' + e + ' hors contrat' : '') + '</small></h3><div class="tb part-t"><table class="part-liv"><tbody>' + x.map(function (y) {
        var q = y.mois ? nomMois(y.mois) : ((y.donnees || {}).quand === 'apres' ? 'après le Festival' : '');
        var retard = g[0] !== 'fait' && g[0] !== 'sans_objet' && y.mois && y.mois < mois;
        var extra = y.source === 'extra';
        return '<tr class="' + (extra ? 'extra' : '') + '"><td>' + (ecr ? '<input type="checkbox" data-part-liv="' + y.id + '"' + (y.statut === 'fait' ? ' checked' : '') + ' aria-label="Fait">' : '') + '</td>' +
          '<td><b>' + esc(y.libelle) + '</b>' + (y.note ? '<br><small class="doux">' + esc(y.note) + '</small>' : '') + '</td>' +
          '<td class="doux part-quand">' + (retard ? '<span class="tag rouge">En retard</span> ' : '') + esc(q) + '</td><td class="part-quand part-art">' + (extra ? '<span class="tag part-tag-extra">Hors contrat</span>' : '<span class="doux">' + esc(y.article || 'Contrat') + '</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
    }).join('');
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
    var tr = ev.target.closest('tr[data-part]');
    if (tr && !ev.target.closest('a')) { location.hash = lien(tr.getAttribute('data-part')); return; }
    var sg = ev.target.closest('[data-part-signe]');
    if (sg) { vue.signe = sg.getAttribute('data-part-signe'); rendre(); return; }
    var fs = ev.target.closest('[data-part-sens]');
    if (fs) { vue.sens = fs.getAttribute('data-part-sens'); rendre(); return; }
    var aj = ev.target.closest('[data-part-ajout]');
    if (aj) { vue.form = { chemin: aj.getAttribute('data-part-ajout'), id: null, focus: true }; rendre(); return; }
    var md = ev.target.closest('[data-part-modif]');
    if (md) { vue.form = { chemin: md.getAttribute('data-part-modif'), id: md.getAttribute('data-id'), focus: true }; rendre(); var f = $('form.part-form'); if (f) f.scrollIntoView({ block: 'nearest' }); return; }
    if (ev.target.closest('[data-part-annuler]')) { fermerForm(); return; }
    var sp = ev.target.closest('[data-part-suppr]');
    if (sp) {
      var quoi = sp.getAttribute('data-part-suppr'), id = sp.getAttribute('data-id');
      if (!window.confirm({ mep: 'Supprimer cet élément de mise en place ?', conf: 'Supprimer cette conférence ?', eng: 'Supprimer cette dépense ? Le budget disponible remontera d\'autant.' }[quoi])) return;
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
    if (quoi === 'eng' && (d.montant_ht == null || !(d.montant_ht >= 0))) { msg.textContent = 'Indiquez un montant HT.'; return; }
    if (quoi === 'conf' && d.debut && d.fin && d.fin <= d.debut) { msg.textContent = 'La fin doit suivre le début.'; return; }
    var src = { mep: D.mep, conf: D.conf, eng: D.eng }[quoi], id = vue.form && vue.form.id;
    var avant = id ? ((src.find(function (y) { return y.doc_id === id; }) || {}).donnees || {}) : {};
    d.partenaire = pid; if (avant.ordre != null) d.ordre = avant.ordre;
    var btn = f.querySelector('[type="submit"]'); btn.disabled = true; msg.textContent = '';
    try {
      await ecrire([{ chemin: CH[quoi], doc_id: id || nouvelId({ mep: 'm', conf: 'c', eng: 'd' }[quoi]), donnees: d }]);
      window.QG.toast(id ? 'Modification enregistrée' : { mep: 'Élément ajouté', conf: 'Conférence ajoutée', eng: 'Dépense ajoutée : budget disponible mis à jour' }[quoi]);
      fermerForm();
    } catch (e) { msg.textContent = erreurTexte(e); btn.disabled = false; }
  });
  document.addEventListener('keydown', function (ev) { if (vue.ouverte && vue.form && ev.key === 'Escape' && ev.target.closest && ev.target.closest('form.part-form')) fermerForm(); });
  document.addEventListener('change', async function (ev) {
    if (!vue.ouverte) return;
    var t = ev.target;
    if (t.name === 'fichier' && t.closest('form.part-form') && t.files[0]) {
      var ti = t.form.elements.titre; if (ti && !ti.value) ti.value = t.files[0].name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').slice(0, 200);
      return;
    }
    if (t.hasAttribute('data-part-etat')) {
      var quoi = t.getAttribute('data-part-etat'), id = t.getAttribute('data-id');
      var src = { mep: D.mep, conf: D.conf, eng: D.eng }[quoi], x = src.find(function (y) { return y.doc_id === id; });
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
    if (t.hasAttribute('data-part-statut')) {
      var p = courant();
      var s = await api.client.from('partenaires').update({ statut: t.value }).eq('id', p.id).select('id');
      if (s.error || !s.data.length) window.QG.toast(erreurTexte(s.error || { code: '42501' })); else window.QG.toast('Statut enregistré');
    }
  });
  window.addEventListener('hashchange', function () {
    if (!vue.ouverte) return;
    if (location.hash.indexOf('#/partenaires/fiches') !== 0) return;
    var avant = vue.slug + '/' + vue.onglet + '/' + vue.doc; depuisHash();
    if (avant !== vue.slug + '/' + vue.onglet + '/' + vue.doc) { vue.version = null; vue.form = null; vue.signe = null; window.scrollTo(0, 0); }
    rendre();
  });

  async function ouvrirVue(conteneur) {
    vue.ouverte = true; vue.version = null; vue.form = null; vue.aRelire = false;
    conteneur.innerHTML = '<div id="part-vue"><div class="chargement">Chargement…</div></div>';
    try { await lire(); }
    catch (e) { var z = $('#part-vue'); if (z) z.innerHTML = '<div class="vide">Impossible de lire les partenaires. ' + esc(erreurTexte(e)) + '</div>'; return; }
    if (!vue.ouverte) return;
    ecouter(); rendre();
  }
  function fermerVue() { vue.ouverte = false; vue.form = null; vue.desabonner.forEach(function (d) { d(); }); vue.desabonner = []; }

  window.QG_PARTENAIRES = { ouvrir: ouvrirVue, quitter: fermerVue, visible: visible };
})();
