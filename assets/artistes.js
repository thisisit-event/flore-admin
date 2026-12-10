// FLORE 2027 · Dashboard · Artistes : la fiche de chaque artiste (vue native de l'onglet Artistes)
// Une fiche réunit, pour un artiste : sa logistique (table artistes_logistique, même formulaire que le mode
// « chargé des artistes »), son budget (table artistes_couts, seulement si la base le permet : rubrique
// artistes_contrats ou compta), ses documents (table artistes_docs, bucket privé « artistes » : contrats,
// factures et devis confidentiels) et son rider (lien vers l'onglet Technique).
// Un seul artiste en base (table artistes, clé slug) : l'outil « Artistes Flore 2027 », le budget et cette fiche
// pointent vers les mêmes lignes. La base décide (RLS) ; l'écran cache seulement les boutons. Aucune donnée ici.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var $ = function (s) { return document.querySelector(s); };
  var BUCKET = 'artistes';
  var CAT_DOC = { contrat: 'Contrat', facture: 'Facture', devis: 'Devis', rider: 'Rider', feuille_de_route: 'Feuille de route', visuel: 'Visuel', autre: 'Autre' };
  var CONFIDENTIELS = ['contrat', 'facture', 'devis'];
  var CAT_COUT = { cachet: 'Cachet', hebergement: 'Hébergement', transport: 'Transport', repas: 'Repas', technique: 'Technique', autre: 'Autre' };
  var TAG_STATUT = { pressenti: '', option: 'manque', confirme: 'vert', contrat_signe: 'vert', annule: 'rouge' };
  var STATUTS = { pressenti: 'Pressenti', option: 'En option', confirme: 'Confirmé', contrat_signe: 'Contrat signé', annule: 'Annulé' };

  var vue = { ouverte: false, sel: null, edition: null, ajoutDoc: false, apercu: null, desabonner: [], enAttente: false };
  var D = { artistes: [], liste: {}, log: {}, couts: [], coutsLisibles: false, docs: [], urls: {} };

  function A() { return window.FLORE_ART; }
  function peut(r, n) { return A().peut(r, n); }
  function toast(t) { if (window.QG && window.QG.toast) window.QG.toast(t); }
  var fmt = function (n) { return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(n || 0)); };
  function euros(n) { return n === null || n === undefined ? '<span class="ar-pale">à chiffrer</span>' : '<span class="chiffre">' + fmt(n) + ' €</span> HT'; }
  function dateCourte(s) { return s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
  function courant() { return D.artistes.find(function (a) { return a.id === vue.sel; }) || null; }
  function droitsBudget() { return { lecture: peut('artistes_contrats', 'lecture') || peut('compta', 'lecture'), ecriture: peut('artistes_contrats', 'ecriture') }; }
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
      c.from('artistes').select('id,slug,nom,statut,scene,fiche_tech,ordre,annonce_publique').order('ordre'),
      c.rpc('artistes_liste'),
      c.from('artistes_logistique').select('*'),
      bud.lecture ? c.from('artistes_couts').select('*').order('ordre') : Promise.resolve({ data: [] }),
      c.from('artistes_docs').select('*').order('ordre').order('cree_le')
    ]);
    if (r[0].error) throw r[0].error;
    D.artistes = r[0].data || [];
    D.liste = {}; (r[1].data || []).forEach(function (x) { D.liste[x.id] = x; });
    D.log = {}; (r[2].error ? [] : r[2].data || []).forEach(function (x) { D.log[x.artiste_id] = x; });
    D.coutsLisibles = bud.lecture && !r[3].error;
    D.couts = r[3].error ? [] : (r[3].data || []);
    D.docs = r[4].error ? [] : (r[4].data || []);
    if (!courant()) {
      var slug = (location.hash.split('/')[3] || '').replace(/[^a-z0-9-]/g, '');
      var parSlug = D.artistes.find(function (a) { return a.slug === slug; });
      vue.sel = (parSlug || D.artistes.find(function (a) { return a.statut !== 'annule'; }) || D.artistes[0] || {}).id || null;
    }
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

  // ================================================================== Rendu
  function rendre() {
    var z = $('#ar-vue'); if (!z || !vue.ouverte) return;
    vue.enAttente = false;
    var a = courant();
    z.innerHTML = '<div class="titre-vue ar-titre"><h1>Artistes</h1><p>Logistique, budget, documents et rider, artiste par artiste</p>' +
      (window.QG_ARTISTES_LOGISTIQUE && window.QG_ARTISTES_LOGISTIQUE.visible() ? '<a class="btn lime" href="#/artistes/logistique">Mode chargé des artistes</a>' : '') + '</div>' +
      (!D.artistes.length ? '<div class="vide">Aucun artiste pour le moment.</div>' :
      '<div class="ar-cadre">' + listeArtistes() + '<div class="ar-fiche" id="ar-fiche">' + (a ? fiche(a) : '') + '</div></div>');
    afficherApercu();
  }

  function listeArtistes() {
    return '<nav class="ar-liste" aria-label="Artistes">' + D.artistes.map(function (a) {
      var L = D.liste[a.id] || {}, g = D.log[a.id] || {};
      var etat = g.parti_le ? 'Parti' : g.arrive_le ? 'Sur place' : '';
      return '<button type="button" class="ar-item" data-ar="choisir" data-id="' + esc(a.id) + '" aria-current="' + (a.id === vue.sel) + '">' +
        '<span class="ar-item-nom">' + esc(a.nom) + '</span>' +
        '<span class="ar-item-sous">' + (L.passage_debut ? '<span class="chiffre">' + esc(A().hm(L.passage_debut)) + '</span>' : 'passage à définir') +
          ' · ' + esc(STATUTS[a.statut] || a.statut) + (etat ? ' · ' + etat : '') + '</span></button>';
    }).join('') + '</nav>';
  }

  function fiche(a) {
    var L = D.liste[a.id] || { id: a.id, nom: a.nom }, ecrLog = A().ecriture();
    return '<header class="ar-tete">' +
        '<div><h2>' + esc(a.nom) + '</h2><p><span class="tag ' + (TAG_STATUT[a.statut] || '') + '">' + esc(STATUTS[a.statut] || a.statut) + '</span>' +
          (a.annonce_publique ? ' <span class="tag type">Annoncé</span>' : ' <span class="tag">Pas encore annoncé</span>') +
          (a.scene ? ' · ' + esc(a.scene) : '') + '</p></div>' +
        '<dl class="ar-horaires"><div><dt>Passage</dt><dd>' + (A().passage(L) ? '<span class="chiffre">' + esc(A().passage(L)) + '</span>' : 'à définir') + '</dd></div>' +
          '<div><dt>Balances</dt><dd>' + (A().balance(L) ? '<span class="chiffre">' + esc(A().balance(L)) + '</span>' : 'à définir') +
          (A().horsCreneau(L) ? ' <span class="tag manque">hors 8 h à 11 h</span>' : '') + '</dd></div></dl>' +
      '</header>' +
      sectionLogistique(a, L, ecrLog) + sectionBudget(a) + sectionDocuments(a) + sectionRider(a);
  }

  // ---------------------------------------------------------------- Logistique
  function sectionLogistique(a, L, ecr) {
    var g = D.log[a.id] || {};
    var titre = '<div class="ar-carte-tete"><h3>Logistique</h3>' +
      (ecr && vue.edition !== 'log' ? '<button type="button" class="btn sec petit" data-ar="modifier-log">Modifier</button>' : '') + '</div>';
    if (vue.edition === 'log') {
      return '<section class="ar-carte ar-log">' + titre + A().formulaire(L, g) +
        '<div class="ar-actions"><button type="button" class="btn sec" data-ar="annuler">Annuler</button><button type="button" class="btn lime" data-ar="enregistrer-log">Enregistrer</button></div></section>';
    }
    var pt = [['arrive_le', 'Arrivé'], ['balances_faites_le', 'Balances faites'], ['parti_le', 'Parti']].map(function (p) {
      return '<span class="tag ' + (g[p[0]] ? 'vert' : '') + '">' + esc(p[1]) + (g[p[0]] ? ' à ' + esc(A().heureDe(g[p[0]])) : ' : pas encore') + '</span>';
    }).join(' ');
    var lignes = A().details(L, g).filter(function (x) { return x[0] !== 'Passage' && x[0] !== 'Balances'; });
    return '<section class="ar-carte ar-log">' + titre +
      '<p class="ar-pointage">' + pt + '</p>' +
      '<dl class="ar-champs">' + lignes.map(function (x) {
        return '<div class="ar-champ' + (/Notes|Hébergement|Besoins|Repas/.test(x[0]) ? ' large' : '') + '"><dt>' + esc(x[0]) + '</dt><dd>' + (x[1] || '<span class="ar-pale">À renseigner</span>') + '</dd></div>';
      }).join('') + '</dl></section>';
  }

  // ---------------------------------------------------------------- Budget (seulement avec le droit)
  function sectionBudget(a) {
    var dr = droitsBudget();
    if (!dr.lecture) return '';
    if (!D.coutsLisibles) return '<section class="ar-carte"><div class="ar-carte-tete"><h3>Budget</h3></div><p class="ar-pale">Budget illisible pour l\'instant.</p></section>';
    var L = D.couts.filter(function (c) { return c.artiste_id === a.id; });
    var total = L.reduce(function (t, c) { return t + (c.compte && c.montant_ht !== null ? Number(c.montant_ht) : 0); }, 0);
    var ouverts = L.filter(function (c) { return c.compte && c.montant_ht === null; }).length;
    var ligne = function (c) {
      if (vue.edition === 'cout:' + c.id) return formCout(c);
      return '<tr' + (c.compte ? '' : ' class="ar-non-compte"') + '><th scope="row">' + esc(c.libelle) + (c.note ? '<small>' + esc(c.note) + '</small>' : '') + '</th>' +
        '<td>' + esc(CAT_COUT[c.categorie] || c.categorie) + '</td><td class="num">' + euros(c.montant_ht) + (c.compte ? '' : '<small>non compté</small>') + '</td>' +
        (dr.ecriture ? '<td class="ar-td-act"><button type="button" class="btn sec petit" data-ar="modifier-cout" data-c="' + esc(c.id) + '">Modifier</button></td>' : '') + '</tr>';
    };
    return '<section class="ar-carte ar-budget"><div class="ar-carte-tete"><h3>Budget</h3><span class="tag ar-conf">Confidentiel</span>' +
      (dr.ecriture && vue.edition !== 'cout:nouveau' ? '<button type="button" class="btn sec petit" data-ar="ajouter-cout">Ajouter une ligne</button>' : '') + '</div>' +
      '<div class="ar-table"><table><thead><tr><th>Poste</th><th>Catégorie</th><th class="num">Montant</th>' + (dr.ecriture ? '<th></th>' : '') + '</tr></thead><tbody>' +
      (L.length ? L.map(ligne).join('') : '<tr><td colspan="4" class="ar-pale">Aucune ligne pour cet artiste.</td></tr>') +
      (vue.edition === 'cout:nouveau' ? formCout({ id: '', artiste_id: a.id, categorie: 'cachet', libelle: '', montant_ht: null, compte: true, note: '' }) : '') +
      '</tbody><tfoot><tr><th scope="row">Total compté</th><td></td><td class="num"><b class="chiffre">' + fmt(total) + ' €</b> HT' +
        (ouverts ? '<small>' + ouverts + ' ' + (ouverts > 1 ? 'lignes' : 'ligne') + ' à chiffrer</small>' : '') + '</td>' + (dr.ecriture ? '<td></td>' : '') + '</tr></tfoot></table></div>' +
      '<p class="ar-note">Même source que le BP 2027 et l\'outil Artistes (table des coûts des artistes). Frais communs et réserve : dans le budget global.</p></section>';
  }
  function formCout(c) {
    return '<tr class="ar-form-ligne"><td colspan="4"><form class="ar-form-cout" id="ar-form-cout" data-c="' + esc(c.id) + '" novalidate>' +
      '<div class="champ"><label for="fc-libelle">Poste</label><input id="fc-libelle" maxlength="400" value="' + esc(c.libelle || '') + '" required></div>' +
      '<div class="champ"><label for="fc-cat">Catégorie</label><select id="fc-cat">' + Object.keys(CAT_COUT).map(function (k) { return '<option value="' + k + '"' + (k === c.categorie ? ' selected' : '') + '>' + esc(CAT_COUT[k]) + '</option>'; }).join('') + '</select></div>' +
      '<div class="champ"><label for="fc-montant">Montant HT (€)</label><input id="fc-montant" inputmode="decimal" value="' + (c.montant_ht === null || c.montant_ht === undefined ? '' : esc(String(c.montant_ht).replace('.', ','))) + '" placeholder="à chiffrer"></div>' +
      '<label class="ar-case"><input type="checkbox" id="fc-compte"' + (c.compte ? ' checked' : '') + '> Compté dans le budget</label>' +
      '<div class="champ ar-large"><label for="fc-note">Note</label><input id="fc-note" maxlength="2000" value="' + esc(c.note || '') + '"></div>' +
      '<p class="ar-msg" id="fc-msg" role="alert"></p>' +
      '<div class="ar-actions">' + (c.id ? '<button type="button" class="btn rouge petit" data-ar="supprimer-cout" data-c="' + esc(c.id) + '">Supprimer</button>' : '') +
        '<button type="button" class="btn sec" data-ar="annuler">Annuler</button><button type="button" class="btn lime" data-ar="enregistrer-cout">Enregistrer</button></div>' +
      '</form></td></tr>';
  }

  // ---------------------------------------------------------------- Documents
  function sectionDocuments(a) {
    var L = D.docs.filter(function (d) { return d.artiste_id === a.id; });
    var cats = categoriesPermises();
    var ajout = vue.ajoutDoc ? '<form class="ar-form-doc" id="ar-form-doc" novalidate>' +
        '<div class="champ"><label for="fd-fichier">Fichier (PDF, JPG, PNG, 10 Mo au plus)</label><input type="file" id="fd-fichier" accept="application/pdf,image/jpeg,image/png,image/heic,.heic"></div>' +
        '<div class="champ"><label for="fd-cat">Catégorie</label><select id="fd-cat">' + cats.map(function (k) { return '<option value="' + k + '">' + esc(CAT_DOC[k]) + (CONFIDENTIELS.indexOf(k) >= 0 ? ' (confidentiel)' : '') + '</option>'; }).join('') + '</select></div>' +
        '<div class="champ"><label for="fd-titre">Titre</label><input id="fd-titre" maxlength="200" placeholder="Titre du document"></div>' +
        '<div class="champ"><label for="fd-date">Date</label><input id="fd-date" type="date"></div>' +
        '<p class="ar-msg" id="fd-msg" role="alert"></p>' +
        '<div class="ar-actions"><button type="button" class="btn sec" data-ar="annuler">Annuler</button><button type="button" class="btn lime" data-ar="envoyer-doc">Envoyer</button></div></form>' : '';
    return '<section class="ar-carte ar-docs"><div class="ar-carte-tete"><h3>Documents</h3>' +
      (cats.length && !vue.ajoutDoc ? '<button type="button" class="btn sec petit" data-ar="ajouter-doc">Ajouter un document</button>' : '') + '</div>' + ajout +
      (L.length ? '<ul class="ar-doc-liste">' + L.map(function (d) {
        var conf = CONFIDENTIELS.indexOf(d.categorie) >= 0;
        return '<li class="ar-doc' + (vue.apercu === d.id ? ' ouvert' : '') + '"><span class="tag ' + (conf ? 'ar-conf' : 'type') + '">' + esc(CAT_DOC[d.categorie] || d.categorie) + '</span>' +
          '<span class="ar-doc-titre">' + esc(d.titre) + (d.date_doc ? ' <small class="chiffre">' + esc(dateCourte(d.date_doc)) + '</small>' : '') + '</span>' +
          (d.chemin ? '<button type="button" class="btn sec petit" data-ar="apercu" data-d="' + esc(d.id) + '">' + (vue.apercu === d.id ? 'Fermer' : 'Aperçu') + '</button>' : '<span class="ar-pale">Fichier attendu</span>') +
          (peutDoc(d.categorie) ? '<button type="button" class="btn rouge petit" data-ar="supprimer-doc" data-d="' + esc(d.id) + '">Supprimer</button>' : '') + '</li>' +
          (vue.apercu === d.id ? '<li class="ar-apercu" id="ar-apercu"><div class="chargement">Chargement de l\'aperçu…</div></li>' : '');
      }).join('') + '</ul>' : (vue.ajoutDoc ? '' : '<p class="ar-pale">Aucun document pour cet artiste.</p>')) +
      '</section>';
  }
  function categoriesPermises() {
    return Object.keys(CAT_DOC).filter(peutDoc);
  }
  function peutDoc(cat) {
    return CONFIDENTIELS.indexOf(cat) >= 0 ? peut('artistes_contrats', 'ecriture') : (peut('artistes', 'ecriture') || peut('artistes_contrats', 'ecriture'));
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

  // ---------------------------------------------------------------- Rider (lien vers Technique)
  function sectionRider(a) {
    var lignes = Array.isArray(a.fiche_tech) ? a.fiche_tech.filter(function (l) { return Array.isArray(l) && l[0]; }) : [];
    var tech = peut('technique', 'lecture');
    var lien = tech ? '#/technique/artistes/' + encodeURIComponent(a.slug) : '#/artistes/artistes/' + encodeURIComponent(a.slug);
    return '<section class="ar-carte ar-rider"><div class="ar-carte-tete"><h3>Rider technique</h3>' +
      '<a class="btn sec petit" href="' + lien + '">' + (tech ? 'Ouvrir dans Technique' : 'Ouvrir la fiche technique') + '</a>' +
      '<a class="btn sec petit" href="#/artistes/artistes/' + encodeURIComponent(a.slug) + '">Feuille de route</a></div>' +
      (lignes.length ? '<dl class="ar-champs">' + lignes.slice(0, 6).map(function (l) {
        return '<div class="ar-champ large"><dt>' + esc(l[0]) + '</dt><dd>' + esc(String(l[1] || '')) + '</dd></div>';
      }).join('') + '</dl>' + (lignes.length > 6 ? '<p class="ar-pale">Et ' + (lignes.length - 6) + ' autres lignes dans le rider.</p>' : '')
        : '<p class="ar-pale">Rider pas encore reçu.</p>') + '</section>';
  }

  // ================================================================== Actions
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
      compte: $('#fc-compte').checked, note: $('#fc-note').value.trim() || null };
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
    var t = ev.target.closest('[data-ar], [data-ca="plus"], [data-ca="moins"]'); if (!t || !vue.ouverte) return;
    if (t.hasAttribute('data-ca')) {
      var p = document.querySelector('#lg-form [data-lg="accompagnants"]');
      if (p) p.value = Math.min(50, Math.max(0, (parseInt(p.value, 10) || 0) + (t.getAttribute('data-ca') === 'plus' ? 1 : -1)));
      return;
    }
    var a = t.getAttribute('data-ar');
    if (a === 'choisir') {
      vue.sel = t.getAttribute('data-id'); vue.edition = null; vue.ajoutDoc = false; vue.apercu = null;
      var x = courant(); if (x) history.replaceState(null, '', '#/artistes/fiche/' + x.slug);
      rendre();
      if (matchMedia('(max-width: 760px)').matches) { var f = $('#ar-fiche'); if (f) f.scrollIntoView({ block: 'start' }); }
    }
    else if (a === 'modifier-log') { vue.edition = 'log'; rendre(); }
    else if (a === 'annuler') { vue.edition = null; vue.ajoutDoc = false; if (vue.enAttente) relireEtRendre(); else rendre(); }
    else if (a === 'enregistrer-log') enregistrerLog(t);
    else if (a === 'ajouter-cout') { vue.edition = 'cout:nouveau'; rendre(); }
    else if (a === 'modifier-cout') { vue.edition = 'cout:' + t.getAttribute('data-c'); rendre(); }
    else if (a === 'enregistrer-cout') enregistrerCout(t);
    else if (a === 'supprimer-cout') supprimerCout(t.getAttribute('data-c'), t);
    else if (a === 'ajouter-doc') { vue.ajoutDoc = true; rendre(); }
    else if (a === 'envoyer-doc') envoyerDoc(t);
    else if (a === 'supprimer-doc') supprimerDoc(t.getAttribute('data-d'), t);
    else if (a === 'apercu') { var id = t.getAttribute('data-d'); vue.apercu = vue.apercu === id ? null : id; rendre(); }
  }

  // ================================================================== Interface avec outils.js
  async function ouvrir(conteneur) {
    vue.ouverte = true; vue.edition = null; vue.ajoutDoc = false; vue.apercu = null;
    conteneur.innerHTML = '<div class="ar" id="ar-vue"><div class="chargement">Chargement…</div></div>';
    $('#ar-vue').addEventListener('click', clic);
    try { await lire(); } catch (e) {
      if (vue.ouverte && $('#ar-vue')) $('#ar-vue').innerHTML = '<div class="vide">Lecture impossible pour l\'instant. Vérifiez votre connexion.</div>';
      return;
    }
    if (!vue.ouverte) return;
    rendre(); ecouter();
  }
  function quitter() {
    vue.ouverte = false;
    vue.desabonner.forEach(function (f) { f(); }); vue.desabonner = [];
  }
  window.QG_ARTISTES = { ouvrir: ouvrir, quitter: quitter, visible: function () { return !!api && !!window.FLORE_ART && peut('artistes', 'lecture'); } };
})();
