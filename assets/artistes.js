// FLORE 2027 · Dashboard · Artistes : le line-up, la fiche de chaque artiste et la vue Jour J (vues natives de l'onglet Artistes)
// Line-up (#/artistes/lineup) : une ligne par artiste, triée par heure de passage, l'état du contrat et ce qui manque.
// Fiche (#/artistes/lineup/<slug>/<onglet>) : cinq sous-onglets, Résumé, Planning et logistique, Technique, Contrat et argent
// (seulement avec le droit budget : rubrique artistes_contrats ou compta), Documents.
// Jour J (#/artistes/jour-j) : la timeline générée depuis les horaires, imprimable en A4, sans aucun montant.
// Une seule saisie par information : passage, balances et line check dans artistes.horaires ; arrivée, départ, loge, repas,
// hébergement, contacts et accompagnants dans artistes_logistique ; montants dans artistes_couts ; fichiers dans artistes_docs.
// La base décide (RLS) ; l'écran cache seulement les boutons. Aucune donnée réelle dans ce fichier.
// Balances et line checks (Morgan, 20/12/2026) : rien n'est arrêté ; les créneaux saisis sont des hypothèses de travail,
// affichés partout « hypothèse, à caler avec » le directeur technique (FLORE_ART.aCaler). Les passages restent tels quels.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var $ = function (s) { return document.querySelector(s); };
  var BUCKET = 'artistes';
  var ONGLETS = [['resume', 'Résumé'], ['planning', 'Planning et logistique'], ['technique', 'Technique'], ['argent', 'Contrat et argent'], ['documents', 'Documents']];
  var CAT_DOC = { contrat: 'Contrat', facture: 'Facture', devis: 'Devis', rider: 'Rider', feuille_de_route: 'Feuille de route', bio: 'Bio', photo: 'Photo', visuel: 'Visuel', autre: 'Autre' };
  var CONFIDENTIELS = ['contrat', 'facture', 'devis'];
  var CAT_COUT = { cachet: 'Cachet', charges: 'Charges', hebergement: 'Hébergement', transport: 'Transport', repas: 'Repas', technique: 'Technique', autre: 'Autre' };
  var STATUTS = { pressenti: 'Pressenti', option: 'En option', confirme: 'Confirmé', contrat_signe: 'Confirmé', annule: 'Annulé' };
  var TAG_STATUT = { pressenti: '', option: 'manque', confirme: 'vert', contrat_signe: 'vert', annule: 'rouge' };
  var CONTRAT = { a_envoyer: 'À envoyer', envoye: 'Envoyé', signe: 'Signé', sans_objet: 'Sans objet' };
  var TAG_CONTRAT = { a_envoyer: 'manque', envoye: '', signe: 'vert', sans_objet: '' };
  var PIECE = { a_recevoir: 'À recevoir', facture_recue: 'Facture reçue', guso_declare: 'GUSO déclaré', sans_objet: 'Sans objet' };
  // Ce qui manque : échéances proposées (à valider par Morgan), comptées en retard seulement pour un artiste confirmé
  var POINTS = [
    { k: 'contrat', lib: 'Contrat signé', ech: '2027-03-01' },
    { k: 'rider', lib: 'Rider', ech: '2027-02-15', action: 'Obtenir le rider technique' },
    { k: 'bio_photo', lib: 'Bio et photo', ech: '2027-02-01', action: 'Récupérer la bio et une photo' },
    { k: 'transport', lib: 'Transport', ech: '2027-03-15', action: 'Caler le transport (moyen d\'arrivée)' },
    { k: 'hebergement', lib: 'Hébergement', ech: '2027-03-15', action: 'Réserver l\'hébergement' },
    { k: 'facture', lib: 'Facture ou GUSO', ech: '2027-04-17', action: 'Recevoir la facture ou déclarer au GUSO' }
  ];

  var vue = { ouverte: false, slug: null, onglet: 'resume', edition: null, ajoutDoc: false, apercu: null, desabonner: [], enAttente: false, notes: {} };
  var D = { artistes: [], liste: {}, log: {}, couts: [], coutsLisibles: false, docs: [] };

  function A() { return window.FLORE_ART; }
  function peut(r, n) { return A().peut(r, n); }
  function toast(t) { if (window.QG && window.QG.toast) window.QG.toast(t); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function aujourdhui() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  var fmt = function (n) { return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(n || 0)); };
  function euros(n) { return n === null || n === undefined ? '<span class="ar-pale">à chiffrer</span>' : '<span class="chiffre">' + fmt(n) + ' €</span>'; }
  function dateCourte(s) { return s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
  function hhmm(t) { if (!t) return ''; var p = String(t).split(':'); return pad(Number(p[0])) + ':' + (p[1] || '00').slice(0, 2); }
  // Créneau de balance ou de line check : toujours une hypothèse de travail, à caler avec le directeur technique
  function hyp(texte, l) { return texte ? '<span class="chiffre ar-hyp">' + esc(texte) + '</span> <span class="tag manque">' + esc(l ? A().balanceTag(l) : 'hypothèse, ' + A().aCaler()) + '</span>' : ''; }
  function lien(slug, onglet) { return '#/artistes/lineup' + (slug ? '/' + encodeURIComponent(slug) + (onglet ? '/' + onglet : '') : ''); }
  function courant() { return D.artistes.find(function (a) { return a.slug === vue.slug; }) || null; }
  function droitsBudget() { return { lecture: peut('artistes_contrats', 'lecture') || peut('compta', 'lecture'), ecriture: peut('artistes_contrats', 'ecriture') }; }
  function ecrArt() { return peut('artistes', 'ecriture'); }
  function confirme(a) { return a.statut === 'confirme' || a.statut === 'contrat_signe'; }
  function messageDoc(e) {
    var m = (e && (e.message || e.error)) || '';
    if (/row-level security|permission|42501|Unauthorized|403/i.test(m) || (e && (e.code === '42501' || e.statusCode === '403'))) return 'Action refusée : vos accès ne le permettent pas.';
    if (/mime|type/i.test(m)) return 'Format non accepté. Envoyez un PDF, une image JPG ou PNG.';
    if (/size|large|413/i.test(m)) return 'Ce fichier dépasse 10 Mo.';
    if (/fetch|network|load failed/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau et réessayez.';
    return A().erreur(e);
  }

  // ================================================================== Lecture
  async function lire() {
    var c = api.client, bud = droitsBudget();
    var r = await Promise.all([
      // Jamais « donnees » ni « note » ici : les anciennes notes contiennent des montants (lues seulement dans Contrat et argent)
      c.from('artistes').select('id,slug,nom,statut,scene,fiche_tech,ordre,annonce_publique,horaires,contrat_etat,paiement_piece,sans_objet').order('ordre'),
      c.rpc('artistes_liste'),
      c.from('artistes_logistique').select('*'),
      bud.lecture ? c.from('artistes_couts').select('*').order('ordre') : Promise.resolve({ data: [] }),
      c.from('artistes_docs').select('*').order('ordre').order('cree_le'),
      // La bio seule (texte, source), jamais le reste de « donnees »
      c.from('artistes').select('id,bio:donnees->bio')
    ]);
    if (r[0].error) throw r[0].error;
    D.artistes = r[0].data || [];
    D.liste = {}; (r[1].data || []).forEach(function (x) { D.liste[x.id] = x; });
    D.log = {}; (r[2].error ? [] : r[2].data || []).forEach(function (x) { D.log[x.artiste_id] = x; });
    D.coutsLisibles = bud.lecture && !r[3].error;
    D.couts = r[3].error ? [] : (r[3].data || []);
    D.docs = r[4].error ? [] : (r[4].data || []);
    D.bios = {}; (r[5].error ? [] : r[5].data || []).forEach(function (x) { if (x.bio && Array.isArray(x.bio.texte) && x.bio.texte.length) D.bios[x.id] = x.bio; });
    // Photo de chaque artiste : le dernier document « photo » (ou « visuel »), en lien signé d'une heure (stockage privé)
    var ph = {}; D.docs.forEach(function (d) { if ((d.categorie === 'photo' || (d.categorie === 'visuel' && !ph[d.artiste_id])) && d.chemin && /^image\//.test(d.type_mime || '')) ph[d.artiste_id] = d.chemin; });
    var chemins = Object.keys(ph).map(function (k) { return ph[k]; }), urls = {};
    if (chemins.length) {
      var su = await c.storage.from(BUCKET).createSignedUrls(chemins, 3600).catch(function () { return { data: [] }; });
      (su.data || []).forEach(function (x) { if (x.signedUrl) urls[x.path] = x.signedUrl; });
    }
    D.photos = {}; Object.keys(ph).forEach(function (k) { if (urls[ph[k]]) D.photos[k] = urls[ph[k]]; });
    sousMenu();
    if (A().chargerDT) A().chargerDT().then(function (n) { if (n && vue.ouverte && !vue.edition) rendre(); });
  }
  function ecouter() {
    var c = api.client, m = null;
    var relire = function () {
      clearTimeout(m);
      m = setTimeout(function () {
        if (vue.edition || vue.ajoutDoc) { vue.enAttente = true; return; }
        lire().then(rendre).catch(function () {});
      }, 500);
    };
    ['artistes', 'artistes_logistique', 'artistes_couts', 'artistes_docs'].forEach(function (t) {
      var ch = c.channel('qg-artistes-' + t + '-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: t }, relire).subscribe();
      vue.desabonner.push(function () { try { c.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    });
  }
  async function relireEtRendre() { try { await lire(); } catch (e) { /* on garde l'affichage */ } rendre(); }

  // ================================================================== Calculs
  function L(a) { return D.liste[a.id] || { id: a.id, nom: a.nom }; }
  function docsDe(a, cats) { return D.docs.filter(function (d) { return d.artiste_id === a.id && (!cats || cats.indexOf(d.categorie) >= 0); }); }
  function riderLignes(a) { return Array.isArray(a.fiche_tech) ? a.fiche_tech.filter(function (l) { return Array.isArray(l) && l[0]; }) : []; }
  function sansObjet(a, k) { return Array.isArray(a.sans_objet) && a.sans_objet.indexOf(k) >= 0; }
  function pointOk(a, k) {
    var g = D.log[a.id] || {};
    if (k === 'rider') return riderLignes(a).length > 0 || docsDe(a, ['rider']).length > 0;
    if (k === 'contrat') return a.contrat_etat === 'signe' || a.contrat_etat === 'sans_objet';
    if (k === 'facture') return ['facture_recue', 'guso_declare', 'sans_objet'].indexOf(a.paiement_piece) >= 0;
    if (k === 'hebergement') return !!g.hebergement;
    if (k === 'transport') return !!g.arrivee_moyen;
    if (k === 'bio_photo') return (docsDe(a, ['bio']).length > 0 || !!(D.bios || {})[a.id]) && docsDe(a, ['photo', 'visuel']).length > 0;
    return false;
  }
  /** État de chaque point : ok, manque, retard ou sans_objet. */
  function points(a) {
    var t = aujourdhui();
    return POINTS.map(function (p) {
      var e = sansObjet(a, p.k) ? 'sans_objet' : pointOk(a, p.k) ? 'ok' : (confirme(a) && t > p.ech ? 'retard' : 'manque');
      var action = p.action;
      if (p.k === 'contrat') action = a.contrat_etat === 'envoye' ? 'Relancer pour la signature du contrat' : 'Envoyer le contrat';
      return { k: p.k, lib: p.lib, ech: p.ech, etat: e, action: action };
    });
  }
  function manques(a) { return points(a).filter(function (p) { return p.etat === 'manque' || p.etat === 'retard'; }); }
  function prochaineAction(a) {
    var m = manques(a);
    return m.filter(function (p) { return p.etat === 'retard'; }).concat(m.filter(function (p) { return p.etat !== 'retard'; }).sort(function (x, y) { return x.ech < y.ech ? -1 : 1; }))[0] || null;
  }
  function parPassage() {
    return D.artistes.slice().sort(function (a, b) {
      var x = hhmm(L(a).passage_debut) || '99', y = hhmm(L(b).passage_debut) || '99';
      return (a.statut === 'annule') - (b.statut === 'annule') || (x < y ? -1 : x > y ? 1 : 0) || (a.ordre || 0) - (b.ordre || 0);
    });
  }

  // ================================================================== Rendu
  function depuisHash() {
    var p = FLORE_ROUTE.hash().replace(/^#\/artistes\/lineup\/?/, '').split('/');
    vue.slug = p[0] ? decodeURIComponent(p[0]).replace(/[^a-z0-9-]/g, '') : null;
    vue.onglet = ONGLETS.some(function (o) { return o[0] === p[1]; }) ? p[1] : 'resume';
    if (vue.onglet === 'argent' && !droitsBudget().lecture) vue.onglet = 'resume';
  }
  function rendre() {
    if (!vue.ouverte) return;
    depuisHash();
    var z = $('#ar-vue'); if (!z) return;
    vue.enAttente = false;
    var a = vue.slug ? courant() : null;
    z.innerHTML = a ? fiche(a) : (vue.slug ? '<p class="ar-fil"><a href="' + lien() + '">Tous les artistes</a></p><div class="vide">Cet artiste n\'existe pas ou n\'est pas ouvert avec vos accès.</div>' : lineup());
    afficherApercu();
    var nav = z.querySelector('.ar-nav'), x = nav && nav.querySelector('[aria-current="page"]');
    if (x && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = x.offsetLeft - 12;
  }

  // ---------------------------------------------------------------- Line-up
  function kpi(lib, val, sous, alerte) {
    return '<div class="ar-kpi' + (alerte ? ' alerte' : '') + '"><span class="ar-kpi-lib">' + esc(lib) + '</span><b class="chiffre">' + val + '</b>' + (sous ? '<small>' + esc(sous) + '</small>' : '') + '</div>';
  }
  function pilule(p) {
    return '<span class="ar-pil' + (p.etat === 'retard' ? ' retard' : '') + '" title="' + esc(p.etat === 'retard' ? 'En retard : attendu avant le ' + dateCourte(p.ech) : 'Attendu avant le ' + dateCourte(p.ech)) + '">' + esc(p.lib) + '</span>';
  }
  function lineup() {
    var actifs = D.artistes.filter(function (a) { return a.statut !== 'annule'; }), conf = actifs.filter(confirme);
    var signes = conf.filter(function (a) { return a.contrat_etat === 'signe'; }).length;
    var aRider = conf.filter(function (a) { return !sansObjet(a, 'rider'); }), riders = aRider.filter(function (a) { return pointOk(a, 'rider'); }).length;
    var retards = actifs.reduce(function (t, a) { return t + points(a).filter(function (p) { return p.etat === 'retard'; }).length; }, 0);
    var mode = window.QG_ARTISTES_LOGISTIQUE && window.QG_ARTISTES_LOGISTIQUE.visible();
    return '<div class="titre-vue ar-titre"><h1>Line-up</h1><p>Édition 2027, triée par heure de passage</p><div class="ar-titre-act">' +
        (window.QG_ARTISTES_JOURJ && window.QG_ARTISTES_JOURJ.visible() ? '<a class="btn sec" href="#/artistes/jour-j">Jour J</a>' : '') +
        (mode ? '<a class="btn lime" href="#/artistes/logistique">Mode chargé des artistes</a>' : '') + '</div></div>' +
      documentsLineup() +
      '<div class="ar-kpis">' +
        kpi('Artistes confirmés', conf.length + '<small> / ' + actifs.length + '</small>', actifs.length - conf.length ? (actifs.length - conf.length) + ' en option ou pressentis' : 'tout le line-up') +
        kpi('Contrats signés', signes + '<small> / ' + conf.length + '</small>', conf.length - signes ? (conf.length - signes) + ' à faire signer' : 'aucun en attente') +
        kpi('Riders reçus', riders + '<small> / ' + aRider.length + '</small>', aRider.length - riders ? (aRider.length - riders) + ' attendus' : 'tous reçus') +
        kpi('Points en retard', String(retards), retards ? 'artistes confirmés, échéance passée' : 'aucun retard', retards > 0) +
      '</div>' +
      (!D.artistes.length ? '<div class="vide">Aucun artiste pour le moment.</div>' :
      '<ol class="ar-affiche">' + parPassage().filter(function (a) { return a.statut !== 'annule'; }).map(ligneAffiche).join('') + '</ol>' + retires()) +
      '<p class="ar-note">Échéances proposées : bio et photo au 1er février, rider au 15 février, contrat signé au 1er mars, hébergement et transport au 15 mars, facture ou GUSO le jour J. Un point marqué « sans objet » sur la fiche ne compte plus.</p>';
  }
  // Artistes retirés : hors du line-up, repliés en bas (fiches gardées, par exemple pour une prochaine édition)
  function retires() {
    var r = D.artistes.filter(function (a) { return a.statut === 'annule'; });
    if (!r.length) return '';
    return '<details class="ar-retires"><summary>Retirés (' + r.length + ') : ' + esc(r.map(function (a) { return a.nom; }).join(', ')) + '</summary>' +
      '<ol class="ar-affiche">' + r.map(ligneAffiche).join('') + '</ol></details>';
  }
  // Documents PDF du line-up (assets/artistes-pdf.js) : synthèse globale (avec le budget pour artistes_contrats), rider global
  var pdfBudget = false;
  function documentsLineup() {
    if (!window.FLORE_ART_PDF) return '';
    return '<div class="ar-docs-pdf"><span>Documents</span><button type="button" class="btn sec petit" data-ar="pdf-synthese">Synthèse (PDF)</button>' +
      (peut('artistes_contrats', 'lecture') ? '<label class="ar-case"><input type="checkbox" id="ar-pdf-budget"' + (pdfBudget ? ' checked' : '') + '> avec le budget</label>' : '') +
      (window.QG_ARTISTES_RIDER && window.QG_ARTISTES_RIDER.visible() ? '<a class="btn sec petit" href="#/artistes/rider">Rider technique global</a>' : '') + '</div>';
  }
  function retardsParArtiste() {
    var r = {};
    D.artistes.forEach(function (a) { r[a.id] = points(a).filter(function (p) { return p.etat === 'retard'; }).map(function (p) { return p.lib; }); });
    return r;
  }
  // Line-up façon affiche (demande de Morgan du 11/12/2026) : heure, photo, nom ; un clic déroule les détails et les documents
  function photo(a, classe) {
    var u = (D.photos || {})[a.id];
    var ini = a.slug === 'artiste-a-trouver' ? '?' : String(a.nom || '?').replace(/[^A-Za-zÀ-ÿ0-9]/g, '').slice(0, 2);
    return u ? '<img class="' + classe + '" src="' + esc(u) + '" alt="" loading="lazy">' : '<span class="' + classe + ' ar-sans-photo" aria-hidden="true">' + esc(ini) + '</span>';
  }
  function ligneAffiche(a) {
    var l = L(a), g = D.log[a.id] || {}, m = a.statut === 'annule' ? [] : manques(a), conf = confirme(a);
    var docs = docsDe(a).filter(function (d) { return d.categorie !== 'photo'; });
    var arr = g.arrive_le ? 'Arrivé à ' + A().heureDe(g.arrive_le) : (A().arrivee(g) || 'à caler');
    return '<li class="ar-af' + (a.statut === 'annule' ? ' annule' : '') + (conf ? '' : ' ar-af-option') + '"><details>' +
      '<summary><span class="ar-af-h">' + (l.passage_debut ? '<b class="chiffre">' + esc(A().hm(l.passage_debut)) + '</b><small class="chiffre">' + esc(l.passage_fin ? A().hm(l.passage_fin) : '') + '</small>' : '<b class="ar-pale">à définir</b>') + '</span>' +
        photo(a, 'ar-af-photo') +
        '<span class="ar-af-nom"><b>' + esc(a.nom) + '</b><small>' + (l.passage_duree ? esc(l.passage_duree) : '') + (a.scene ? (l.passage_duree ? ' · ' : '') + esc(a.scene) : '') + '</small></span>' +
        '<span class="ar-af-etat"><span class="tag ' + (TAG_STATUT[a.statut] || '') + '">' + esc(STATUTS[a.statut] || a.statut) + '</span>' +
          '<span class="tag ' + (TAG_CONTRAT[a.contrat_etat] || '') + '">Contrat : ' + esc((CONTRAT[a.contrat_etat] || 'À envoyer').toLowerCase()) + '</span>' +
          (a.annonce_publique ? '<span class="tag type">Annoncé</span>' : '') + '</span>' +
        '<span class="ar-af-fl" aria-hidden="true"></span></summary>' +
      '<div class="ar-af-corps"><dl class="ar-af-faits">' +
          '<div><dt>Passage</dt><dd>' + (A().passage(l) ? '<span class="chiffre">' + esc(A().passage(l)) + '</span>' : 'à définir') + '</dd></div>' +
          '<div><dt>Balances</dt><dd>' + (A().balance(l) ? hyp(A().balance(l) + (l.line_check ? ' · line check ' + A().hm(l.line_check) : ''), l) : 'à caler') + '</dd></div>' +
          '<div><dt>Arrivée</dt><dd>' + esc(arr) + '</dd></div>' +
          '<div><dt>Ce qui manque</dt><dd class="ar-manque">' + (a.statut === 'annule' ? '' : m.length ? m.map(pilule).join('') : '<span class="tag vert">Complet</span>') + '</dd></div>' +
        '</dl>' +
        '<div class="ar-af-docs"><b>Documents</b>' + (docs.length ? '<ul>' + docs.map(function (d) {
            return '<li><a href="' + esc(lien(a.slug, CONFIDENTIELS.indexOf(d.categorie) >= 0 ? 'argent' : 'documents')) + '"><span class="tag">' + esc(CAT_DOC[d.categorie] || d.categorie) + '</span>' + esc(d.titre) + '</a></li>'; }).join('') + '</ul>'
          : '<p class="ar-pale">Aucun document pour l\'instant.</p>') + '</div>' +
        '<div class="ar-af-act"><a class="btn" href="' + esc(lien(a.slug, 'resume')) + '">Ouvrir la fiche de ' + esc(a.nom) + '</a>' +
          (droitsBudget().lecture ? '<a class="btn sec" href="' + esc(lien(a.slug, 'argent')) + '">Contrat et argent</a>' : '') +
          '<a class="btn sec" href="' + esc(lien(a.slug, 'documents')) + '">Tous les documents</a></div>' +
      '</div></details></li>';
  }

  // ---------------------------------------------------------------- Fiche
  function fiche(a) {
    var l = L(a), bud = droitsBudget();
    var onglets = ONGLETS.filter(function (o) { return o[0] !== 'argent' || bud.lecture; });
    var corps = vue.onglet === 'planning' ? ongletPlanning(a, l) : vue.onglet === 'technique' ? ongletTechnique(a)
      : vue.onglet === 'argent' ? ongletArgent(a) : vue.onglet === 'documents' ? ongletDocuments(a) : ongletResume(a, l);
    return '<p class="ar-fil"><a href="' + lien() + '">Tous les artistes</a></p>' +
      '<header class="ar-tete">' + photo(a, 'ar-tete-photo') + '<div><h1>' + esc(a.nom) + '</h1><p><span class="tag ' + (TAG_STATUT[a.statut] || '') + '">' + esc(STATUTS[a.statut] || a.statut) + '</span>' +
          (a.annonce_publique ? ' <span class="tag type">Annoncé</span>' : ' <span class="tag">Pas encore annoncé</span>') + (a.scene ? ' · ' + esc(a.scene) : '') + '</p></div>' +
        '<dl class="ar-horaires"><div><dt>Passage</dt><dd>' + (A().passage(l) ? '<span class="chiffre">' + esc(A().passage(l)) + '</span>' : 'à définir') + '</dd></div>' +
          '<div><dt>Balances</dt><dd>' + (A().balance(l) ? '<span class="chiffre ar-hyp">' + esc(A().balance(l)) + '</span><small class="ar-hyp-note">' + esc(A().balanceTag(l)) + '</small>' : 'à caler') + '</dd></div>' +
          '<div><dt>Contrat</dt><dd>' + esc(CONTRAT[a.contrat_etat] || 'À envoyer') + '</dd></div></dl>' +
        (window.FLORE_ART_PDF ? '<div class="ar-tete-act"><button type="button" class="btn sec petit" data-ar="pdf-feuille">Feuille de route (PDF)</button></div>' : '') + '</header>' +
      '<nav class="ar-nav" aria-label="Sections de la fiche">' + onglets.map(function (o) {
        return '<a href="' + esc(lien(a.slug, o[0])) + '"' + (vue.onglet === o[0] ? ' aria-current="page"' : '') + '>' + esc(o[1]) + '</a>';
      }).join('') + '</nav><div class="ar-corps">' + corps + '</div>';
  }
  function carte(titre, corps, actions, classe) {
    return '<section class="ar-carte' + (classe ? ' ' + classe : '') + '"><div class="ar-carte-tete"><h2>' + esc(titre) + '</h2>' + (actions || '') + '</div>' + corps + '</section>';
  }
  function champs(lignes) {
    return '<dl class="ar-champs">' + lignes.map(function (x) {
      return '<div class="ar-champ' + (x[2] ? ' large' : '') + '"><dt>' + esc(x[0]) + '</dt><dd>' + (x[1] || '<span class="ar-pale">À renseigner</span>') + '</dd></div>';
    }).join('') + '</dl>';
  }
  function choix(id, valeurs, actuel, actif) {
    if (!actif) return '<b>' + esc(valeurs[actuel] || actuel || '') + '</b>';
    return '<select id="' + id + '" data-ar-maj="' + id.replace('ar-', '') + '">' + Object.keys(valeurs).filter(function (k) { return !(id === 'ar-statut' && k === 'contrat_signe' && actuel !== k); }).map(function (k) {
      return '<option value="' + k + '"' + (k === actuel ? ' selected' : '') + '>' + esc(valeurs[k]) + '</option>';
    }).join('') + '</select>';
  }

  // Bio officielle (texte reçu de l'artiste ou de son équipe, avec sa source) : lue dans donnees.bio (21/12/2026)
  function carteBio(a) {
    var b = (D.bios || {})[a.id], pdf = docsDe(a, ['bio']), hd = docsDe(a, ['photo']).filter(function (d) { return d.ordre < 0; });
    if (!b) return carte('Bio', '<p class="ar-pale">Aucune bio reçue pour l\'instant.' + (pdf.length ? ' Un PDF est rangé dans Documents.' : '') + '</p>');
    var src = '<p class="ar-note ar-bio-src"><b>Source</b> ' + esc(b.source || '') + (b.publiee ? ' En ligne : ' + esc(String(b.publiee).replace(/^https?:\/\//, '').replace(/\/$/, '')) + '.' : '') + '</p>';
    var plus = [pdf.length ? 'PDF d\'origine' : '', hd.length ? 'photo HD officielle' : ''].filter(Boolean);
    return carte('Bio', '<div class="ar-bio">' + b.texte.map(function (t) { return '<p>' + esc(t).replace(/\*([^*]+)\*/g, '<i>$1</i>') + '</p>'; }).join('') + '</div>' + src +
      (plus.length ? '<p class="ar-note">Dans Documents : ' + plus.join(' et ') + '.</p>' : ''),
      '<button type="button" class="btn sec petit" data-ar="copier-bio">Copier la bio</button>', 'ar-c-bio');
  }

  // Résumé : ce qui manque, la prochaine action, le suivi
  function ongletResume(a, l) {
    var P = points(a), pa = a.statut === 'annule' ? null : prochaineAction(a), ecr = ecrArt(), g = D.log[a.id] || {};
    var ETAT = { ok: ['vert', 'Reçu'], manque: ['manque', 'Manque'], retard: ['rouge', 'En retard'], sans_objet: ['', 'Sans objet'] };
    var action = carte('Prochaine action', pa
      ? '<p class="ar-action' + (pa.etat === 'retard' ? ' retard' : '') + '"><b>' + esc(pa.action) + '</b><span>' + (pa.etat === 'retard' ? 'en retard, attendu avant le ' : 'avant le ') + '<span class="chiffre">' + esc(dateCourte(pa.ech)) + '</span></span></p>'
      : '<p class="ar-action ok"><b>' + (a.statut === 'annule' ? 'Artiste annulé' : 'Tout est réuni') + '</b></p>');
    var liste = carte('Ce qui manque', '<ul class="ar-points">' + P.map(function (p) {
      var e = ETAT[p.etat];
      return '<li><span class="ar-point-lib">' + esc(p.lib) + '</span><span class="tag ' + e[0] + '">' + e[1] + '</span>' +
        '<small>avant le <span class="chiffre">' + esc(dateCourte(p.ech)) + '</span></small>' +
        (ecr ? '<button type="button" class="btn sec petit" data-ar="sans-objet" data-k="' + p.k + '">' + (p.etat === 'sans_objet' ? 'Remettre' : 'Sans objet') + '</button>' : '') + '</li>';
    }).join('') + '</ul>');
    var suivi = carte('Suivi', '<div class="ar-suivi">' +
      '<div class="champ"><label for="ar-statut">Statut</label>' + choix('ar-statut', STATUTS, a.statut, ecr) + '</div>' +
      '<div class="champ"><label for="ar-contrat_etat">Contrat</label>' + choix('ar-contrat_etat', CONTRAT, a.contrat_etat || 'a_envoyer', ecr) + '</div>' +
      '<div class="champ"><label for="ar-paiement_piece">Facture ou GUSO</label>' + choix('ar-paiement_piece', PIECE, a.paiement_piece || 'a_recevoir', ecr) + '</div></div>' +
      '<p class="ar-note">Le rider, la bio et la photo se cochent seuls dès que le document est ajouté ; l\'hébergement et le transport, dès qu\'ils sont renseignés dans Planning et logistique.</p>');
    var bref = carte('Logistique en bref', champs([
      ['Arrivée', esc(A().arrivee(g))], ['Départ', esc(A().depart(g))],
      ['Accompagnants', A().accompagnants(g)], ['Sur place', pointage(g)]
    ]), '<a class="btn sec petit" href="' + esc(lien(a.slug, 'planning')) + '">Ouvrir le planning</a>');
    return '<div class="ar-grille">' + action + suivi + '</div>' + liste + carteBio(a) + bref;
  }
  function pointage(g) {
    return '<span class="ar-pointage">' + [['arrive_le', 'Arrivé'], ['balances_faites_le', 'Balances faites'], ['parti_le', 'Parti']].map(function (p) {
      return '<span class="tag ' + (g[p[0]] ? 'vert' : '') + '">' + esc(p[1]) + (g[p[0]] ? ' à ' + esc(A().heureDe(g[p[0]])) : ' : pas encore') + '</span>';
    }).join(' ') + '</span>';
  }

  // Planning et logistique : horaires (artistes.horaires) et logistique (artistes_logistique)
  function ongletPlanning(a, l) {
    var g = D.log[a.id] || {}, ecrLog = A().ecriture(), ecr = ecrArt();
    var h;
    if (vue.edition === 'horaires') {
      var H = a.horaires || {}, bal = Array.isArray(H.bal) ? H.bal : [], set = Array.isArray(H.set) ? H.set : [];
      var heure = function (id, lib, v) { return '<div class="champ"><label for="' + id + '">' + esc(lib) + '</label><input type="time" id="' + id + '" value="' + esc(hhmm(v)) + '"></div>'; };
      h = carte('Horaires', '<form class="ar-form-h" id="ar-form-h" novalidate>' +
        '<p class="ca-form-info">Balances et line check : hypothèses de travail, ' + esc(A().aCaler()) + '. Rien n\'est arrêté ni annoncé à l\'artiste.</p>' +
        '<fieldset class="ca-bloc"><legend>Balances (hypothèse de travail)</legend><div class="ca-ligne"><div class="champ"><label for="fh-bal-j">Jour</label><select id="fh-bal-j">' +
          [['sam', 'Samedi 17'], ['ven', 'Vendredi 16'], ['line', 'Line check (samedi)']].map(function (o) { return '<option value="' + o[0] + '"' + ((bal[0] || 'sam') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
          '</select></div>' + heure('fh-bal-d', 'Début', bal[1]) + heure('fh-bal-f', 'Fin', bal[2]) + '</div></fieldset>' +
        '<fieldset class="ca-bloc"><legend>Passage (samedi 17)</legend><div class="ca-ligne">' + heure('fh-set-d', 'Début', set[0]) + heure('fh-set-f', 'Fin', set[1]) +
          '<div class="champ"><label for="fh-set-t">Durée</label><input id="fh-set-t" maxlength="120" value="' + esc(set[2] || '') + '" placeholder="45 min"></div></div></fieldset>' +
        '<div class="ca-ligne">' + heure('fh-check', 'Line check avant le passage (hypothèse, facultatif)', H.check) + '</div>' +
        '<p class="ar-msg" id="fh-msg" role="alert"></p>' +
        '<div class="ar-actions"><button type="button" class="btn sec" data-ar="annuler">Annuler</button><button type="button" class="btn lime" data-ar="enregistrer-horaires">Enregistrer</button></div></form>');
    } else {
      h = carte('Horaires', champs([
        ['Passage', A().passage(l) ? '<span class="chiffre">' + esc(A().passage(l)) + '</span>' + (l.passage_duree ? ' · ' + esc(l.passage_duree) : '') : ''],
        ['Balances', A().balance(l) ? hyp(A().balance(l), l) : '<span class="ar-pale">à caler</span>', true],
        ['Line check', l.line_check ? hyp(A().hm(l.line_check)) : '<span class="ar-pale">Aucun</span>', true]
      ]), ecr ? '<button type="button" class="btn sec petit" data-ar="modifier-horaires">Modifier</button>' : '');
    }
    var lg;
    if (vue.edition === 'log') {
      lg = carte('Logistique', A().formulaire(l, g) +
        '<div class="ar-actions"><button type="button" class="btn sec" data-ar="annuler">Annuler</button><button type="button" class="btn lime" data-ar="enregistrer-log">Enregistrer</button></div>', '', 'ar-log');
    } else {
      var lignes = A().details(l, g).filter(function (x) { return x[0] !== 'Passage' && x[0] !== 'Balances' && x[0] !== 'Line check'; })
        .map(function (x) { return [x[0], x[1], /Notes|Hébergement|Besoins|Repas|Accompagnants|Loge demandée/.test(x[0])]; });
      lg = carte('Logistique', '<p class="ar-pointage">' + pointage(g) + '</p>' + champs(lignes),
        ecrLog ? '<button type="button" class="btn sec petit" data-ar="modifier-log">Modifier</button>' : '', 'ar-log');
    }
    return h + lg + '<p class="ar-note">Ces informations nourrissent la vue Jour J et le mode chargé des artistes. Aucun montant ici : la base les refuse.</p>';
  }

  // Technique : ce que l'artiste a reçu de nous (fiche_tech), besoins plateau, et son onglet dans le rider technique global
  function ongletTechnique(a) {
    var lignes = riderLignes(a), g = D.log[a.id] || {}, tech = peut('technique', 'lecture');
    var rider = window.QG_ARTISTES_RIDER && window.QG_ARTISTES_RIDER.visible();
    return (rider ? '<a class="ar-vers-rider" href="#/artistes/rider/' + esc(a.slug) + '"><b>Rider technique de ' + esc(a.nom) + '</b><span>Patch, retours, backline, ce qui manque et les questions de la direction technique</span></a>' : '') +
      carte('Fiche transmise à l\'artiste', lignes.length ? champs(lignes.map(function (l) { return [l[0], esc(String(l[1] || '')), true]; })) : '<p class="ar-pale">Rien de transmis pour l\'instant.</p>',
        (window.FLORE_ART_PDF && (peut('artistes', 'lecture') || tech) ? '<button type="button" class="btn sec petit" data-ar="pdf-fiche-tech">Fiche technique (PDF)</button>' : '')) +
      carte('Besoins plateau', g.besoins_tech ? '<p class="ar-texte">' + esc(g.besoins_tech) + '</p>' : '<p class="ar-pale">Pas encore renseignés (Planning et logistique).</p>') +
      listeDocs(a, ['rider'], 'Rider en PDF');
  }

  // Contrat et argent : seulement avec le droit budget (la base refuse les coûts aux autres)
  function ongletArgent(a) {
    var dr = droitsBudget();
    if (!dr.lecture) return '<div class="vide">Réservé aux personnes qui ont le droit sur le budget des artistes.</div>';
    var suivi = carte('Contrat', champs([['Contrat', esc(CONTRAT[a.contrat_etat] || 'À envoyer')], ['Facture ou GUSO', esc(PIECE[a.paiement_piece] || 'À recevoir')]]) +
      '<p class="ar-note">Se modifient dans le Résumé.</p>', '<span class="tag ar-conf">Confidentiel</span>');
    var budget;
    if (!D.coutsLisibles) budget = carte('Cachet et frais', '<p class="ar-pale">Budget illisible pour l\'instant.</p>');
    else {
      var C = D.couts.filter(function (c) { return c.artiste_id === a.id; });
      var compte = C.filter(function (c) { return c.compte && c.montant_ht !== null; });
      var engage = compte.reduce(function (t, c) { return t + Number(c.montant_ht); }, 0);
      var paye = compte.filter(function (c) { return c.paye_le; }).reduce(function (t, c) { return t + Number(c.montant_ht); }, 0);
      var ouverts = C.filter(function (c) { return c.compte && c.montant_ht === null; }).length;
      var proch = C.filter(function (c) { return c.echeance && !c.paye_le; }).sort(function (x, y) { return x.echeance < y.echeance ? -1 : 1; })[0];
      var ligne = function (c) {
        if (vue.edition === 'cout:' + c.id) return formCout(c);
        var retard = c.echeance && !c.paye_le && c.echeance < aujourdhui();
        return '<tr' + (c.compte ? '' : ' class="ar-non-compte"') + '><th scope="row">' + esc(c.libelle) + (c.note ? '<small>' + esc(c.note) + '</small>' : '') + '</th>' +
          '<td>' + esc(CAT_COUT[c.categorie] || c.categorie) + '</td><td class="num">' + euros(c.montant_ht) + (c.compte ? '' : '<small>non compté</small>') + '</td>' +
          '<td>' + (c.echeance ? '<span class="chiffre' + (retard ? ' ar-alerte' : '') + '">' + esc(dateCourte(c.echeance)) + '</span>' : '') + '</td>' +
          '<td>' + (c.paye_le ? '<span class="tag vert">Payé le ' + esc(dateCourte(c.paye_le)) + '</span>' : '<span class="ar-pale">À payer</span>') + '</td>' +
          (dr.ecriture ? '<td class="ar-td-act"><button type="button" class="btn sec petit" data-ar="modifier-cout" data-c="' + esc(c.id) + '">Modifier</button></td>' : '') + '</tr>';
      };
      budget = '<div class="ar-kpis trois">' + kpi('Engagé HT', fmt(engage) + '<small> €</small>', ouverts ? ouverts + (ouverts > 1 ? ' lignes' : ' ligne') + ' à chiffrer' : 'lignes comptées') +
          kpi('Payé', fmt(paye) + '<small> €</small>', proch ? 'prochaine échéance le ' + dateCourte(proch.echeance) : 'aucune échéance ouverte') +
          kpi('Reste à payer', fmt(engage - paye) + '<small> €</small>', '', proch && proch.echeance < aujourdhui()) + '</div>' +
        carte('Cachet, charges et frais', '<div class="ar-table"><table><thead><tr><th>Poste</th><th>Catégorie</th><th class="num">Montant HT</th><th>Échéance</th><th>Paiement</th>' + (dr.ecriture ? '<th></th>' : '') + '</tr></thead><tbody>' +
          (C.length ? C.map(ligne).join('') : '<tr><td colspan="6" class="ar-pale">Aucune ligne pour cet artiste.</td></tr>') +
          (vue.edition === 'cout:nouveau' ? formCout({ id: '', artiste_id: a.id, categorie: 'cachet', libelle: '', montant_ht: null, compte: true, note: '' }) : '') +
          '</tbody></table></div><p class="ar-note">Même table que le BP 2027 et le budget des artistes. Frais communs et réserve : dans le budget global.</p>',
          '<span class="tag ar-conf">Confidentiel</span>' + (dr.ecriture && vue.edition !== 'cout:nouveau' ? '<button type="button" class="btn sec petit" data-ar="ajouter-cout">Ajouter une ligne</button>' : ''));
    }
    var notes = vue.notes[a.id];
    var anciennes = carte('Notes de l\'ancien outil', notes === undefined ? '<button type="button" class="btn sec petit" data-ar="notes">Afficher les notes de suivi</button>'
      : notes && notes.length ? '<ul class="ar-notes">' + notes.map(function (n) { return '<li>' + esc(String(n)) + '</li>'; }).join('') + '</ul>' : '<p class="ar-pale">Aucune note.</p>',
      '<span class="tag ar-conf">Confidentiel</span>');
    return suivi + budget + listeDocs(a, CONFIDENTIELS, 'Contrat, factures et devis') + anciennes;
  }
  function formCout(c) {
    var date = function (id, lib, v) { return '<div class="champ"><label for="' + id + '">' + lib + '</label><input type="date" id="' + id + '" value="' + esc(v || '') + '"></div>'; };
    return '<tr class="ar-form-ligne"><td colspan="6"><form class="ar-form-cout" id="ar-form-cout" data-c="' + esc(c.id) + '" novalidate>' +
      '<div class="champ"><label for="fc-libelle">Poste</label><input id="fc-libelle" maxlength="400" value="' + esc(c.libelle || '') + '" required></div>' +
      '<div class="champ"><label for="fc-cat">Catégorie</label><select id="fc-cat">' + Object.keys(CAT_COUT).map(function (k) { return '<option value="' + k + '"' + (k === c.categorie ? ' selected' : '') + '>' + esc(CAT_COUT[k]) + '</option>'; }).join('') + '</select></div>' +
      '<div class="champ"><label for="fc-montant">Montant HT (€)</label><input id="fc-montant" inputmode="decimal" value="' + (c.montant_ht === null || c.montant_ht === undefined ? '' : esc(String(c.montant_ht).replace('.', ','))) + '" placeholder="à chiffrer"></div>' +
      date('fc-echeance', 'Échéance', c.echeance) + date('fc-paye', 'Payé le', c.paye_le) +
      '<label class="ar-case"><input type="checkbox" id="fc-compte"' + (c.compte ? ' checked' : '') + '> Compté dans le budget</label>' +
      '<div class="champ ar-large"><label for="fc-note">Note</label><input id="fc-note" maxlength="2000" value="' + esc(c.note || '') + '"></div>' +
      '<p class="ar-msg" id="fc-msg" role="alert"></p>' +
      '<div class="ar-actions">' + (c.id ? '<button type="button" class="btn rouge petit" data-ar="supprimer-cout" data-c="' + esc(c.id) + '">Supprimer</button>' : '') +
        '<button type="button" class="btn sec" data-ar="annuler">Annuler</button><button type="button" class="btn lime" data-ar="enregistrer-cout">Enregistrer</button></div>' +
      '</form></td></tr>';
  }

  // Documents
  function ongletDocuments(a) {
    var visibles = Object.keys(CAT_DOC).filter(function (k) { return CONFIDENTIELS.indexOf(k) < 0 || droitsBudget().lecture; });
    return listeDocs(a, visibles, 'Documents') + '<p class="ar-note">Contrat, factures et devis : réservés aux personnes qui ont le droit sur le budget des artistes. PDF, JPG ou PNG, 10 Mo au plus.</p>';
  }
  function peutDoc(cat) {
    return CONFIDENTIELS.indexOf(cat) >= 0 ? peut('artistes_contrats', 'ecriture') : (peut('artistes', 'ecriture') || peut('artistes_contrats', 'ecriture'));
  }
  function listeDocs(a, cats, titre) {
    var Ld = docsDe(a, cats), permises = cats.filter(peutDoc), cle = cats.join(',');
    var ajout = vue.ajoutDoc === cle ? '<form class="ar-form-doc" id="ar-form-doc" novalidate>' +
        '<div class="champ"><label for="fd-fichier">Fichier (PDF, JPG, PNG, 10 Mo au plus)</label><input type="file" id="fd-fichier" accept="application/pdf,image/jpeg,image/png,image/heic,.heic"></div>' +
        '<div class="champ"><label for="fd-cat">Catégorie</label><select id="fd-cat">' + permises.map(function (k) { return '<option value="' + k + '">' + esc(CAT_DOC[k]) + (CONFIDENTIELS.indexOf(k) >= 0 ? ' (confidentiel)' : '') + '</option>'; }).join('') + '</select></div>' +
        '<div class="champ"><label for="fd-titre">Titre</label><input id="fd-titre" maxlength="200" placeholder="Titre du document"></div>' +
        '<div class="champ"><label for="fd-date">Date</label><input id="fd-date" type="date"></div>' +
        '<p class="ar-msg" id="fd-msg" role="alert"></p>' +
        '<div class="ar-actions"><button type="button" class="btn sec" data-ar="annuler">Annuler</button><button type="button" class="btn lime" data-ar="envoyer-doc">Envoyer</button></div></form>' : '';
    return carte(titre, ajout + (Ld.length ? '<ul class="ar-doc-liste">' + Ld.map(function (d) {
        var conf = CONFIDENTIELS.indexOf(d.categorie) >= 0;
        return '<li class="ar-doc' + (vue.apercu === d.id ? ' ouvert' : '') + '"><span class="tag ' + (conf ? 'ar-conf' : 'type') + '">' + esc(CAT_DOC[d.categorie] || d.categorie) + '</span>' +
          '<span class="ar-doc-titre">' + esc(d.titre) + (d.date_doc ? ' <small class="chiffre">' + esc(dateCourte(d.date_doc)) + '</small>' : '') + '</span>' +
          (d.chemin ? '<button type="button" class="btn sec petit" data-ar="apercu" data-d="' + esc(d.id) + '">' + (vue.apercu === d.id ? 'Fermer' : 'Aperçu') + '</button>' : '<span class="ar-pale">Fichier attendu</span>') +
          (peutDoc(d.categorie) ? '<button type="button" class="btn rouge petit" data-ar="supprimer-doc" data-d="' + esc(d.id) + '">Supprimer</button>' : '') + '</li>' +
          (vue.apercu === d.id ? '<li class="ar-apercu" id="ar-apercu"><div class="chargement">Chargement de l\'aperçu…</div></li>' : '');
      }).join('') + '</ul>' : (vue.ajoutDoc === cle ? '' : '<p class="ar-pale">Aucun document.</p>')),
      permises.length && vue.ajoutDoc !== cle ? '<button type="button" class="btn sec petit" data-ar="ajouter-doc" data-cats="' + esc(cle) + '">Ajouter</button>' : '', 'ar-docs');
  }
  async function afficherApercu() {
    var z = $('#ar-apercu'); if (!z) return;
    var d = D.docs.find(function (x) { return x.id === vue.apercu; }); if (!d || !d.chemin) return;
    try {
      var r = await api.client.storage.from(BUCKET).createSignedUrl(d.chemin, 600);
      if (r.error) throw r.error;
      var u = r.data.signedUrl;
      if (!$('#ar-apercu')) return;
      $('#ar-apercu').innerHTML = /^image\//.test(d.type_mime || '') ? '<img src="' + esc(u) + '" alt="' + esc(d.titre) + '">'
        : '<iframe src="' + esc(u) + '" title="' + esc(d.titre) + '"></iframe>';
    } catch (e) {
      if ($('#ar-apercu')) $('#ar-apercu').innerHTML = '<div class="vide">' + esc(messageDoc(e)) + '</div>';
    }
  }

  // Sous-menu de la barre latérale : tous les artistes, puis chacun (triés par passage)
  function sousMenu() {
    if (!window.QG || !window.QG.complementSous) return;
    window.QG.complementSous('artistes', function (reste) {
      if (!D.artistes.length || !peut('artistes', 'lecture')) return '';
      var m = /^lineup(?:\/([^/]+))?/.exec(reste || ''), actif = m ? (m[1] || '') : null;
      return '<a href="' + lien() + '"' + (actif === '' ? ' aria-current="page"' : '') + '><span>Tous les artistes</span></a>' +
        '<div class="qg-sous-artistes">' + parPassage().filter(function (a) { return a.statut !== 'annule'; }).map(function (a) {
          var l = L(a);
          return '<a href="' + esc(lien(a.slug, 'resume')) + '"' + (actif === a.slug ? ' aria-current="page"' : '') + '><span>' + esc(a.nom) + '</span>' +
            (l.passage_debut ? '<small class="chiffre">' + esc(A().hm(l.passage_debut)) + '</small>' : '') + '</a>';
        }).join('') + '</div>';
    });
  }

  // ================================================================== Actions
  async function majArtiste(champs) {
    var a = courant(); if (!a) return false;
    var r = await api.client.from('artistes').update(champs).eq('id', a.id).select('id');
    if (r.error || !r.data || !r.data.length) { toast(A().erreur(r.error || { code: '42501' })); rendre(); return false; }
    Object.assign(a, champs); sousMenu(); rendre(); return true;
  }
  async function enregistrerHoraires(b) {
    var a = courant(); if (!a) return;
    var v = function (id) { return ($(id).value || '').trim(); }, msg = $('#fh-msg');
    var H = Object.assign({}, a.horaires || {});
    var bd = v('#fh-bal-d'), bf = v('#fh-bal-f'), sd = v('#fh-set-d'), sf = v('#fh-set-f'), st = v('#fh-set-t'), ck = v('#fh-check');
    if (/€|\d\s*euros?\b/i.test(st)) { msg.textContent = 'Pas de montant ici : il va dans le budget des artistes.'; return; }
    if ((bd && bf && bf <= bd) || (sd && sf && sf <= sd)) { msg.textContent = 'L\'heure de fin doit suivre l\'heure de début.'; return; }
    // Sans heure : un jour décidé seul (balance « samedi matin, avant 11 h ») est gardé tant que le jour ne change pas
    if (bd) H.bal = [v('#fh-bal-j'), bd, bf || bd]; else if (!(Array.isArray(H.bal) && H.bal[0] === v('#fh-bal-j') && !H.bal[1])) delete H.bal;
    if (sd) H.set = [sd, sf || sd, st]; else delete H.set;
    if (ck) H.check = ck; else delete H.check;
    b.disabled = true;
    vue.edition = null;
    if (await majArtiste({ horaires: H })) { await relireEtRendre(); toast('Horaires enregistrés'); }
  }
  async function enregistrerLog(b) {
    var a = courant(), f = $('#lg-form'); if (!a || !f) return;
    b.disabled = true;
    try {
      D.log[a.id] = await A().enregistrer(a.id, A().lireFormulaire(f));
      vue.edition = null; rendre(); toast('Logistique enregistrée');
    } catch (e) { var m = $('#lg-msg'); if (m) m.textContent = A().erreur(e); b.disabled = false; }
  }
  function nombre(v) {
    v = String(v || '').replace(/\s/g, '').replace(',', '.');
    if (!v) return null;
    var n = Number(v);
    return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
  }
  async function enregistrerCout(b) {
    var a = courant(), f = $('#ar-form-cout'); if (!a || !f) return;
    var msg = $('#fc-msg'), id = f.getAttribute('data-c');
    var ligne = { libelle: $('#fc-libelle').value.trim(), categorie: $('#fc-cat').value, montant_ht: nombre($('#fc-montant').value),
      compte: $('#fc-compte').checked, note: $('#fc-note').value.trim() || null, echeance: $('#fc-echeance').value || null, paye_le: $('#fc-paye').value || null };
    if (!ligne.libelle) { msg.textContent = 'Indiquez le poste.'; return; }
    if (Number.isNaN(ligne.montant_ht)) { msg.textContent = 'Montant invalide.'; return; }
    b.disabled = true;
    try {
      var r = id ? await api.client.from('artistes_couts').update(ligne).eq('id', id).select('*')
                 : await api.client.from('artistes_couts').insert(Object.assign({ artiste_id: a.id, ordre: D.couts.length }, ligne)).select('*');
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw { code: '42501' };
      vue.edition = null; await relireEtRendre(); toast('Budget enregistré');
    } catch (e) { msg.textContent = A().erreur(e); b.disabled = false; }
  }
  async function supprimerCout(id, b) {
    if (b.getAttribute('data-confirmer') !== '1') { b.setAttribute('data-confirmer', '1'); b.textContent = 'Confirmer la suppression'; return; }
    b.disabled = true;
    var r = await api.client.from('artistes_couts').delete().eq('id', id).select('id');
    if (r.error || !r.data || !r.data.length) { toast(A().erreur(r.error || { code: '42501' })); b.disabled = false; return; }
    vue.edition = null; await relireEtRendre(); toast('Ligne supprimée');
  }
  async function lireNotes() {
    var a = courant(); if (!a || !droitsBudget().lecture) return;
    var r = await api.client.from('artistes').select('id,donnees').eq('id', a.id);
    var d = (!r.error && r.data && r.data[0] && r.data[0].donnees) || {};
    vue.notes[a.id] = Array.isArray(d.todo) ? d.todo : [];
    rendre();
  }
  async function envoyerDoc(b) {
    var a = courant(); if (!a) return;
    var msg = $('#fd-msg'), fichier = $('#fd-fichier').files[0], cat = $('#fd-cat').value;
    if (!fichier) { msg.textContent = 'Choisissez un fichier.'; return; }
    b.disabled = true; b.textContent = 'Envoi…';
    var chemin = null;
    try {
      var F = window.FLORE_FICHIERS, prep = await F.preparer(fichier, 'document');
      if (['application/pdf', 'image/jpeg', 'image/png'].indexOf(prep.type) < 0) throw new Error('mime');
      chemin = a.id + '/' + (CONFIDENTIELS.indexOf(cat) >= 0 ? 'contrats' : 'docs') + '/' + F.nomFichier(fichier.name || 'document', prep.ext);
      var up = await api.client.storage.from(BUCKET).upload(chemin, prep.blob, { contentType: prep.type, upsert: false });
      if (up.error) throw up.error;
      var titre = $('#fd-titre').value.trim() || String(fichier.name || 'Document').replace(/\.[^.]+$/, '').slice(0, 200) || 'Document';
      var r = await api.client.from('artistes_docs').insert({ artiste_id: a.id, categorie: cat, titre: titre, date_doc: $('#fd-date').value || null,
        chemin: chemin, type_mime: prep.type, ordre: D.docs.length }).select('*');
      if (r.error) throw r.error;
      vue.ajoutDoc = false; await relireEtRendre(); toast('Document ajouté');
    } catch (e) {
      if (chemin) await api.client.storage.from(BUCKET).remove([chemin]).catch(function () {});
      msg.textContent = messageDoc(e); b.disabled = false; b.textContent = 'Envoyer';
    }
  }
  async function supprimerDoc(id, b) {
    if (b.getAttribute('data-confirmer') !== '1') { b.setAttribute('data-confirmer', '1'); b.textContent = 'Confirmer'; return; }
    var d = D.docs.find(function (x) { return x.id === id; }); if (!d) return;
    b.disabled = true;
    try {
      if (d.chemin) { var f = await api.client.storage.from(BUCKET).remove([d.chemin]); if (f.error) throw f.error; }
      var r = await api.client.from('artistes_docs').delete().eq('id', id).select('id');
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw { code: '42501' };
      if (vue.apercu === id) vue.apercu = null;
      await relireEtRendre(); toast('Document supprimé');
    } catch (e) { toast(messageDoc(e)); b.disabled = false; }
  }

  function clic(ev) {
    if (!vue.ouverte) return;
    var t = ev.target.closest('[data-ar]');
    if (!t) {
      var tr = ev.target.closest('[data-ar-lien]');
      if (tr && !ev.target.closest('a')) location.hash = tr.getAttribute('data-ar-lien');
      return;
    }
    var a = t.getAttribute('data-ar'), x = courant();
    if (a === 'modifier-log' || a === 'modifier-horaires') { vue.edition = a.replace('modifier-', ''); rendre(); }
    else if (a === 'annuler') { vue.edition = null; vue.ajoutDoc = false; if (vue.enAttente) relireEtRendre(); else rendre(); }
    else if (a === 'enregistrer-log') enregistrerLog(t);
    else if (a === 'enregistrer-horaires') enregistrerHoraires(t);
    else if (a === 'sans-objet' && x) {
      var k = t.getAttribute('data-k'), so = (x.sans_objet || []).slice(), i = so.indexOf(k);
      if (i >= 0) so.splice(i, 1); else so.push(k);
      t.disabled = true; majArtiste({ sans_objet: so });
    }
    else if (a === 'ajouter-cout') { vue.edition = 'cout:nouveau'; rendre(); }
    else if (a === 'modifier-cout') { vue.edition = 'cout:' + t.getAttribute('data-c'); rendre(); }
    else if (a === 'enregistrer-cout') enregistrerCout(t);
    else if (a === 'supprimer-cout') supprimerCout(t.getAttribute('data-c'), t);
    else if (a === 'notes') { t.disabled = true; lireNotes(); }
    else if (a === 'copier-bio' && x && (D.bios || {})[x.id]) {
      var txt = D.bios[x.id].texte.join('\n\n').replace(/\*/g, '');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast('Bio copiée'); }, function () { toast('Copie impossible'); });
    }
    else if (a === 'ajouter-doc') { vue.ajoutDoc = t.getAttribute('data-cats'); rendre(); }
    else if (a === 'envoyer-doc') envoyerDoc(t);
    else if (a === 'supprimer-doc') supprimerDoc(t.getAttribute('data-d'), t);
    else if (a === 'apercu') {
      var id = t.getAttribute('data-d');
      if (window.FLORE_UI && FLORE_UI.visionneuse) {
        var ul = t.closest('.ar-doc-liste'), ids = ul ? Array.prototype.map.call(ul.querySelectorAll('[data-ar="apercu"]'), function (b) { return b.getAttribute('data-d'); }) : [id];
        var LA = ids.map(function (k) { return D.docs.find(function (x) { return x.id === k; }); }).filter(function (x) { return x && x.chemin; });
        FLORE_UI.visionneuse.ouvrir({ titre: 'Documents', index: Math.max(0, LA.findIndex(function (x) { return x.id === id; })), elements: LA.map(function (x) {
          return { titre: x.titre || 'Document', sous: [CAT_DOC[x.categorie] || x.categorie, x.date_doc ? dateCourte(x.date_doc) : ''].filter(Boolean).join(' · '), format: x.type_mime || '', nom: String(x.chemin).split('/').pop(),
            url: async function () { var r = await api.client.storage.from(BUCKET).createSignedUrl(x.chemin, 600); if (r.error) throw new Error(messageDoc(r.error)); return r.data.signedUrl; } };
        }) });
        return;
      }
      vue.apercu = vue.apercu === id ? null : id; rendre();
    }
    else if (a === 'pdf-feuille' && x) window.FLORE_ART_PDF.avecBouton(t, function () { return window.FLORE_ART_PDF.feuilleDeRoute(x.id); });
    else if (a === 'pdf-fiche-tech' && x) window.FLORE_ART_PDF.avecBouton(t, function () { return window.FLORE_ART_PDF.ficheTechnique(x.id); });
    else if (a === 'pdf-synthese') window.FLORE_ART_PDF.avecBouton(t, function () { return window.FLORE_ART_PDF.synthese({ retards: retardsParArtiste(), budget: pdfBudget }); });
  }
  function changement(ev) {
    var t = ev.target; if (vue.ouverte && t.id === 'ar-pdf-budget') { pdfBudget = t.checked; return; }
    if (!vue.ouverte || !t.hasAttribute('data-ar-maj')) return;
    var champ = t.getAttribute('data-ar-maj'), o = {}; o[champ] = t.value;
    t.disabled = true;
    majArtiste(o).then(function (ok) { if (ok) toast('Enregistré'); });
  }
  window.addEventListener('hashchange', function () {
    if (!vue.ouverte || FLORE_ROUTE.hash().indexOf('#/artistes/lineup') !== 0) return;
    var avant = vue.slug + '/' + vue.onglet; depuisHash();
    if (avant !== vue.slug + '/' + vue.onglet) { vue.edition = null; vue.ajoutDoc = false; vue.apercu = null; window.scrollTo(0, 0); }
    rendre();
  });

  // ================================================================== Interface avec outils.js
  async function ouvrir(conteneur) {
    vue.ouverte = true; vue.edition = null; vue.ajoutDoc = false; vue.apercu = null; vue.notes = {};
    conteneur.innerHTML = '<div class="ar" id="ar-vue"><div class="chargement">Chargement…</div></div>';
    $('#ar-vue').addEventListener('click', clic);
    $('#ar-vue').addEventListener('change', changement);
    try { await lire(); } catch (e) {
      if (vue.ouverte && $('#ar-vue')) $('#ar-vue').innerHTML = '<div class="vide">Lecture impossible pour l\'instant. Vérifiez votre connexion.</div>';
      return;
    }
    if (!vue.ouverte) return;
    rendre(); ecouter();
  }
  function quitter() {
    vue.ouverte = false; vue.notes = {};
    vue.desabonner.forEach(function (f) { f(); }); vue.desabonner = [];
  }
  window.QG_ARTISTES = { ouvrir: ouvrir, quitter: quitter, visible: function () { return !!api && !!window.FLORE_ART && peut('artistes', 'lecture'); } };

  // ================================================================== Jour J : timeline et feuille de route (sans aucun montant)
  var J = { ouverte: false, filtre: '', d: null, desabonner: [] };
  var TYPES = { arrivee: 'Arrivée', balances: 'Balances', line: 'Line check', passage: 'Passage', depart: 'Départ', repere: '' };
  function evenements(d) {
    var F = A(), E = [];
    d.artistes.forEach(function (a) {
      if (J.filtre && a.slug !== J.filtre) return;
      var g = d.log[a.id] || {};
      if (g.arrivee_heure) E.push({ date: g.arrivee_date || F.JOUR_J, h: hhmm(g.arrivee_heure), type: 'arrivee', a: a, info: [g.arrivee_moyen, g.arrivee_lieu].filter(Boolean).join(' · '), jourAConfirmer: !g.arrivee_date, fait: g.arrive_le });
      if (a.balance_debut) E.push({ date: F.JOURS[a.balance_jour] || F.JOUR_J, h: hhmm(a.balance_debut), fin: hhmm(a.balance_fin), type: a.balance_jour === 'line_check' ? 'line' : 'balances', a: a, hyp: true, fait: g.balances_faites_le });
      if (a.line_check) E.push({ date: F.JOUR_J, h: hhmm(a.line_check), type: 'line', a: a, hyp: true });
      if (a.passage_debut) E.push({ date: F.JOUR_J, h: hhmm(a.passage_debut), fin: hhmm(a.passage_fin), type: 'passage', a: a, info: a.passage_duree || '' });
      if (g.depart_heure) E.push({ date: g.depart_date || F.JOUR_J, h: hhmm(g.depart_heure), type: 'depart', a: a, info: [g.depart_moyen, g.depart_lieu].filter(Boolean).join(' · '), jourAConfirmer: !g.depart_date, fait: g.parti_le });
    });
    return E.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : x.h < y.h ? -1 : x.h > y.h ? 1 : (x.type === 'repere' ? -1 : 1); });
  }
  function jourLong(d) { return new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
  function rendreJ() {
    var z = $('#jj-vue'); if (!z || !J.ouverte || !J.d) return;
    var F = A(), d = J.d, E = evenements(d), jours = [];
    E.forEach(function (e) { if (jours.indexOf(e.date) < 0) jours.push(e.date); });
    var sel = d.artistes.find(function (a) { return a.slug === J.filtre; });
    var mode = window.QG_ARTISTES_LOGISTIQUE && window.QG_ARTISTES_LOGISTIQUE.visible();
    var tri = d.artistes.slice().sort(function (a, b) { var x = hhmm(a.passage_debut) || '99', y = hhmm(b.passage_debut) || '99'; return x < y ? -1 : x > y ? 1 : 0; });
    z.innerHTML = '<div class="titre-vue ar-titre jj-ecran"><h1>Jour J</h1><p>Timeline générée depuis les horaires des artistes</p><div class="ar-titre-act">' +
        '<div class="champ jj-filtre"><label for="jj-filtre" class="sr">Artiste</label><select id="jj-filtre"><option value="">Tous les artistes</option>' +
          tri.map(function (a) { return '<option value="' + esc(a.slug) + '"' + (a.slug === J.filtre ? ' selected' : '') + '>' + esc(a.nom) + '</option>'; }).join('') + '</select></div>' +
        '<button type="button" class="btn sec" data-jj="imprimer">Imprimer la feuille de route</button>' +
        (mode ? '<a class="btn lime" href="#/artistes/logistique">Mode chargé des artistes</a>' : '') + '</div></div>' +
      '<div class="jj-imprime"><h1>FLORE Festival 2027 · Feuille de route' + (sel ? ' · ' + esc(sel.nom) : ' artistes') + '</h1>' +
        '<p>Ainterexpo, Bourg-en-Bresse · samedi 17 avril 2027 · imprimé le ' + esc(new Date().toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })) + '</p></div>' +
      (!E.filter(function (e) { return e.type !== 'repere'; }).length ? '<div class="vide">Aucun horaire renseigné pour le moment.</div>' :
      jours.map(function (j) {
        return '<section class="jj-jour"><h2>' + esc(jourLong(j)) + '</h2><ol class="jj-liste">' + E.filter(function (e) { return e.date === j; }).map(function (e) {
          if (e.type === 'repere') return '<li class="jj-repere"><span class="jj-h chiffre">' + esc(F.hm(e.h)) + '</span><span>' + esc(e.texte) + '</span></li>';
          var creneau = false;
          return '<li class="jj-ev t-' + e.type + (creneau ? ' creneau' : '') + (e.fait ? ' fait' : '') + (e.hyp ? ' hyp' : '') + '">' +
            '<span class="jj-h chiffre">' + esc(F.hm(e.h)) + (e.fin && e.fin !== e.h ? '<small>à ' + esc(F.hm(e.fin)) + '</small>' : '') + '</span>' +
            '<span class="jj-type">' + esc(TYPES[e.type]) + '</span>' +
            '<span class="jj-quoi"><b>' + esc(e.a.nom) + '</b>' + (e.info ? '<small>' + esc(e.info) + '</small>' : '') + '</span>' +
            '<span class="jj-etat">' + (e.hyp ? '<span class="tag manque">hypothèse, ' + esc(F.aCaler()) + '</span>' : '') + (e.jourAConfirmer ? '<span class="tag">jour à confirmer</span>' : '') +
              (e.fait ? '<span class="tag vert">Fait à ' + esc(F.heureDe(e.fait)) + '</span>' : '') + '</span></li>';
        }).join('') + '</ol></section>';
      }).join('')) +
      recapitulatif(d) +
      '<p class="ar-note">Balances et line checks : hypothèses de travail, ' + esc(F.aCaler()) + ' ; aucun de ces horaires n\'est arrêté. Loges : numéros provisoires.</p>' +
      '<p class="ar-note jj-ecran">Rien à saisir ici : la timeline se met à jour quand les horaires (fiche artiste) ou la logistique changent. Aucun montant n\'apparaît.</p>';
  }
  function recapitulatif(d) {
    var F = A(), L2 = d.artistes.filter(function (a) { return !J.filtre || a.slug === J.filtre; });
    if (!L2.length) return '';
    return '<section class="jj-recap"><h2>Par artiste</h2><div class="ar-table"><table><thead><tr><th>Artiste</th><th>Loge</th><th>Contact sur place</th><th>Accompagnants</th><th>Repas et régimes</th><th>Hébergement</th></tr></thead><tbody>' +
      L2.map(function (a) {
        var g = d.log[a.id] || {};
        return '<tr><th scope="row">' + esc(a.nom) + '</th><td>' + (g.loge_num ? esc(g.loge_num) + '<small>provisoire</small>' : '<span class="ar-pale">à attribuer</span>') + (g.loge ? '<small>' + esc(g.loge) + '</small>' : '') + '</td>' +
          '<td>' + esc(g.contact_nom || '') + (g.contact_tel ? '<small class="chiffre">' + esc(g.contact_tel) + '</small>' : '') + '</td>' +
          '<td>' + (F.accompagnants(g) || '') + '</td>' +
          '<td>' + esc([g.repas, g.regimes].filter(Boolean).join(' · ')) + (g.allergies ? '<small class="ar-alerte">Allergies : ' + esc(g.allergies) + '</small>' : '') + '</td>' +
          '<td>' + esc(g.hebergement || '') + '</td></tr>';
      }).join('') + '</tbody></table></div></section>';
  }
  async function lireJ() { J.d = await A().lire(); rendreJ(); if (A().chargerDT) A().chargerDT().then(function (n) { if (n && J.ouverte) rendreJ(); }); }
  async function ouvrirJ(conteneur) {
    J.ouverte = true; document.body.classList.add('qg-jour-j');
    conteneur.innerHTML = '<div class="jj" id="jj-vue"><div class="chargement">Chargement…</div></div>';
    var z = $('#jj-vue');
    z.addEventListener('change', function (ev) { if (ev.target.id === 'jj-filtre') { J.filtre = ev.target.value; rendreJ(); } });
    z.addEventListener('click', function (ev) { if (ev.target.closest('[data-jj="imprimer"]')) window.print(); });
    try { await lireJ(); } catch (e) {
      if (J.ouverte && $('#jj-vue')) $('#jj-vue').innerHTML = '<div class="vide">Lecture impossible pour l\'instant. Vérifiez votre connexion.</div>';
      return;
    }
    var c = api.client, m = null;
    ['artistes', 'artistes_logistique'].forEach(function (t) {
      var ch = c.channel('qg-jourj-' + t + '-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: t }, function () { clearTimeout(m); m = setTimeout(function () { lireJ().catch(function () {}); }, 500); }).subscribe();
      J.desabonner.push(function () { try { c.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    });
  }
  function quitterJ() {
    J.ouverte = false; document.body.classList.remove('qg-jour-j');
    J.desabonner.forEach(function (f) { f(); }); J.desabonner = [];
  }
  window.QG_ARTISTES_JOURJ = { ouvrir: ouvrirJ, quitter: quitterJ, visible: function () { return !!api && !!window.FLORE_ART && A().lecture(); } };
})();
