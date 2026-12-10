// FLORE 2027 · QG · Partenaires (vue native) : liste, fiche, documents en aperçu avec versions, livrables.
// Tout vient du socle commun (tables partenaires, partenaires_docs, partenaires_docs_versions, livrables).
// La base décide (RLS) : une personne n'a que les partenaires ouverts dans l'onglet Accès. Aucune donnée ici.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var $ = function (s) { return document.querySelector(s); };

  var PALIERS = { digital: 'Digital', officiel: 'Officiel', majeur: 'Majeur', media: 'Média', caution: 'Caution', institution: 'Institution', autre: 'Autre' };
  var STATUTS = { prospect: 'Prospect', proposition: 'Proposition envoyée', negociation: 'En négociation', signe: 'Signé', decline: 'Décliné', annule: 'Annulé' };
  var TAG_STATUT = { signe: 'vert', proposition: 'manque', negociation: 'manque', decline: 'rouge', annule: 'rouge', prospect: '' };
  var TYPES_DOC = { proposition: 'Proposition', contrat: 'Contrat', convention: 'Convention', dossier: 'Dossier', facture: 'Facture', autre: 'Document' };
  var STATUTS_DOC = { brouillon: 'Brouillon', envoye: 'Envoyé', signe: 'Signé', archive: 'Archivé' };
  var STATUTS_LIV = { a_faire: 'À faire', en_cours: 'En cours', fait: 'Fait', sans_objet: 'Sans objet' };

  var vue = { ouverte: false, desabonner: [], slug: null, onglet: 'documents', doc: null, version: null };
  var D = { partenaires: [], docs: [], livrables: [], versions: {} };

  var euros = function (n) { return n === null || n === undefined ? '' : new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(n)) + ' € HT'; };
  var jour = function (t) { if (!t) return ''; var d = new Date(t); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(niveau, slug) {
    var m = moi(); if (m.admin) return true;
    return (m.acces || []).some(function (a) {
      return a.rubrique === 'partenaires' && (a.cible === null || a.cible === slug) && (niveau === 'lecture' || a.niveau === 'ecriture');
    });
  }
  function visible() { var m = moi(); return m.admin || (m.acces || []).some(function (a) { return a.rubrique === 'partenaires'; }); }
  function erreurTexte(e) {
    var m = (e && e.message) || '';
    if (/row-level security|permission|42501/i.test(m) || (e && e.code === '42501')) return 'Modification refusée : accès en lecture seule.';
    if (/fetch|network|load failed/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau et réessayez.';
    return 'Opération impossible pour l\'instant.';
  }
  function lien(slug, doc) { return '#/partenaires/fiches' + (slug ? '/' + slug + (doc ? '/' + doc : '') : ''); }

  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('partenaires').select('*').order('ordre'),
      c.from('partenaires_docs').select('id,partenaire_id,type,titre,statut,version,maj_le,maj_par').order('maj_le', { ascending: false }),
      c.from('livrables').select('id,partenaire_id,code,article,libelle,categorie,mois,statut,source,note,donnees,ordre').order('ordre')
    ]);
    r.forEach(function (x) { if (x.error) throw x.error; });
    D.partenaires = r[0].data; D.docs = r[1].data; D.livrables = r[2].data;
  }
  async function lireHtml(id) {
    var r = await api.client.from('partenaires_docs').select('html,version').eq('id', id).maybeSingle();
    if (r.error) throw r.error; return r.data;
  }
  async function lireVersions(id) {
    var r = await api.client.from('partenaires_docs_versions').select('id,version,titre,statut,maj_le,maj_par').eq('doc_id', id).order('version', { ascending: false });
    if (r.error) throw r.error; D.versions[id] = r.data; return r.data;
  }
  function ecouter() {
    var c = api.client, m = null;
    var relire = function () { clearTimeout(m); m = setTimeout(function () { lire().then(rendre).catch(function () {}); }, 400); };
    ['partenaires', 'partenaires_docs', 'livrables'].forEach(function (t) {
      var ch = c.channel('qg-part-' + t + '-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: t }, relire).subscribe();
      vue.desabonner.push(function () { try { c.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    });
  }

  // ================================================================== Rendu
  function depuisHash() {
    var p = location.hash.replace(/^#\/partenaires\/fiches\/?/, '').split('/');
    vue.slug = p[0] || null; vue.doc = p[1] || null;
  }
  function rendre() {
    if (!vue.ouverte) return;
    depuisHash();
    var z = $('#part-vue'); if (!z) return;
    var p = vue.slug && D.partenaires.find(function (x) { return x.slug === vue.slug; });
    z.innerHTML = p ? fiche(p) : liste();
    if (p && vue.onglet === 'documents') afficherDoc(p);
  }
  function compteLiv(pid) {
    var l = D.livrables.filter(function (x) { return x.partenaire_id === pid && x.statut !== 'sans_objet'; });
    return { fait: l.filter(function (x) { return x.statut === 'fait'; }).length, total: l.length };
  }
  function liste() {
    if (!D.partenaires.length) return '<div class="vide">Aucun partenaire visible avec vos accès.</div>';
    var signe = D.partenaires.filter(function (p) { return p.statut === 'signe'; });
    var total = signe.reduce(function (a, p) { return a + Number(p.montant_ht || 0); }, 0);
    var cours = D.partenaires.filter(function (p) { return p.statut === 'proposition' || p.statut === 'negociation'; });
    var totalCours = cours.reduce(function (a, p) { return a + Number(p.montant_ht || 0); }, 0);
    return '<div class="compteurs">' +
        '<div class="cpt"><b class="chiffre">' + signe.length + '</b><span>signés</span></div>' +
        '<div class="cpt"><b class="chiffre">' + esc(euros(total)) + '</b><span>signé, dans le BP</span></div>' +
        '<div class="cpt"><b class="chiffre">' + cours.length + '</b><span>en cours</span></div>' +
        '<div class="cpt"><b class="chiffre">' + esc(euros(totalCours)) + '</b><span>en cours, non compté</span></div>' +
      '</div>' +
      '<div class="tb"><table class="part-table"><thead><tr><th>Partenaire</th><th class="pt-cache">Palier</th><th>Statut</th><th class="num">Montant</th><th class="num pt-cache">Livrables</th><th class="num pt-cache">Documents</th><th class="pt-cache">Public</th></tr></thead><tbody>' +
      D.partenaires.map(function (p) {
        var lv = compteLiv(p.id), nd = D.docs.filter(function (d) { return d.partenaire_id === p.id; }).length;
        return '<tr class="cl" data-part="' + esc(p.slug) + '">' +
          '<td><span class="part-nom"><i class="part-pt" style="background:' + esc(p.couleur || '#163657') + '"></i>' + esc(p.nom) + '</span>' + (p.formule ? '<small class="doux part-formule">' + esc(p.formule) + '</small>' : '') + '</td>' +
          '<td class="pt-cache">' + esc(PALIERS[p.palier] || '') + '</td>' +
          '<td><span class="tag ' + (TAG_STATUT[p.statut] || '') + '">' + esc(STATUTS[p.statut] || p.statut) + '</span></td>' +
          '<td class="num">' + esc(euros(p.montant_ht)) + '</td>' +
          '<td class="num pt-cache">' + (lv.total ? lv.fait + ' / ' + lv.total : '') + '</td>' +
          '<td class="num pt-cache">' + (nd || '') + '</td>' +
          '<td class="pt-cache">' + (p.annonce_publique ? '<span class="tag vert">Annoncé</span>' : '<span class="tag">Confidentiel</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function fiche(p) {
    var docs = D.docs.filter(function (d) { return d.partenaire_id === p.id; });
    var lv = compteLiv(p.id);
    var tete = '<div class="st-tete">' +
      '<a class="lien st-retour" href="' + lien() + '">← Tous les partenaires</a>' +
      '<h1>' + esc(p.nom) + '</h1>' +
      '<div class="etat"><span class="tag ' + (TAG_STATUT[p.statut] || '') + '">' + esc(STATUTS[p.statut] || p.statut) + '</span> · ' + esc(p.formule || PALIERS[p.palier] || '') +
        (p.montant_ht !== null ? ' · <span class="chiffre">' + esc(euros(p.montant_ht)) + '</span>' : '') +
        (p.annonce_publique ? ' · <span class="tag vert">Annoncé</span>' : ' · <span class="tag">Confidentiel : rien en public</span>') + '</div>' +
      '<div class="bascule" role="tablist">' +
        ['documents', 'livrables', 'infos'].map(function (o) {
          var t = { documents: 'Documents' + (docs.length ? ' <span class="nb">' + docs.length + '</span>' : ''), livrables: 'Livrables' + (lv.total ? ' <span class="nb">' + (lv.total - lv.fait) + '</span>' : ''), infos: 'Infos' }[o];
          return '<a role="tab" href="#" data-part-onglet="' + o + '"' + (vue.onglet === o ? ' aria-current="page"' : '') + '>' + t + '</a>';
        }).join('') +
      '</div></div>';
    var corps = '';
    if (vue.onglet === 'documents') corps = blocDocs(p, docs);
    if (vue.onglet === 'livrables') corps = blocLivrables(p);
    if (vue.onglet === 'infos') corps = blocInfos(p);
    return '<div class="structure">' + tete + corps + '</div>';
  }
  function blocDocs(p, docs) {
    if (!docs.length) return '<div class="vide">Aucun document pour ' + esc(p.nom) + '. Demandez à Claude de préparer la proposition : elle apparaîtra ici, en aperçu.</div>';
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
  async function afficherDoc(p) {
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
    return groupes.map(function (g) {
      var x = l.filter(function (y) { return y.statut === g[0]; });
      if (!x.length) return '';
      return '<div class="bloc"><h3>' + g[1] + ' <small>' + x.length + '</small></h3><div class="tb"><table class="part-liv"><tbody>' + x.map(function (y) {
        var q = y.mois ? new Date(y.mois + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) : ((y.donnees || {}).quand === 'apres' ? 'après le Festival' : '');
        return '<tr><td>' + (ecr ? '<input type="checkbox" data-part-liv="' + y.id + '"' + (y.statut === 'fait' ? ' checked' : '') + ' aria-label="Fait">' : '') + '</td>' +
          '<td><b>' + esc(y.libelle) + '</b>' + (y.note ? '<br><small class="doux">' + esc(y.note) + '</small>' : '') + '</td>' +
          '<td class="doux part-quand">' + esc(q) + '</td><td class="doux part-quand">' + esc(y.article || '') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
    }).join('');
  }
  function blocInfos(p) {
    var ecr = peut('ecriture', p.slug);
    var ligne = function (t, v) { return v ? '<tr><th>' + t + '</th><td>' + v + '</td></tr>' : ''; };
    return '<div class="bloc"><h3>Partenariat</h3><div class="tb"><table><tbody>' +
      ligne('Statut', ecr ? '<select data-part-statut>' + Object.keys(STATUTS).map(function (k) { return '<option value="' + k + '"' + (k === p.statut ? ' selected' : '') + '>' + STATUTS[k] + '</option>'; }).join('') + '</select>' : esc(STATUTS[p.statut])) +
      ligne('Palier', esc(PALIERS[p.palier] || '')) + ligne('Formule', esc(p.formule || '')) +
      ligne('Montant', '<span class="chiffre">' + esc(euros(p.montant_ht)) + '</span> <small class="doux">alimente le BP 2027</small>') +
      ligne('Signé le', p.signe_le ? esc(new Date(p.signe_le).toLocaleDateString('fr-FR')) : '') +
      ligne('Contact', esc(p.contact_nom || '') + (p.contact_email ? ' · <a href="mailto:' + esc(p.contact_email) + '">' + esc(p.contact_email) + '</a>' : '')) +
      ligne('Règles du contrat', p.regles ? esc(p.regles) : '') + ligne('Note', p.note ? esc(p.note) : '') +
      '</tbody></table></div></div>';
  }

  // ================================================================== Actions
  document.addEventListener('click', async function (ev) {
    if (!vue.ouverte) return;
    var tr = ev.target.closest('tr[data-part]');
    if (tr) { location.hash = lien(tr.getAttribute('data-part')); return; }
    var o = ev.target.closest('[data-part-onglet]');
    if (o) { ev.preventDefault(); vue.onglet = o.getAttribute('data-part-onglet'); vue.version = null; rendre(); return; }
    var b = ev.target.closest('[data-part-action]');
    if (b) {
      var act = b.getAttribute('data-part-action'), p = D.partenaires.find(function (x) { return x.slug === vue.slug; });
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
      var id = Number(vr.getAttribute('data-part-version')), x = (D.versions[vue.doc] || []).find(function (y) { return y.id === id; });
      if (x) { vue.version = x; rendre(); }
    }
  });
  document.addEventListener('change', async function (ev) {
    if (!vue.ouverte) return;
    var t = ev.target;
    if (t.hasAttribute('data-part-liv')) {
      t.disabled = true;
      var r = await api.client.from('livrables').update({ statut: t.checked ? 'fait' : 'a_faire' }).eq('id', t.getAttribute('data-part-liv')).select('id');
      if (r.error || !r.data.length) { window.QG.toast(erreurTexte(r.error || { code: '42501' })); t.checked = !t.checked; }
      t.disabled = false; return;
    }
    if (t.hasAttribute('data-part-statut')) {
      var p = D.partenaires.find(function (x) { return x.slug === vue.slug; });
      var s = await api.client.from('partenaires').update({ statut: t.value }).eq('id', p.id).select('id');
      if (s.error || !s.data.length) window.QG.toast(erreurTexte(s.error || { code: '42501' })); else window.QG.toast('Statut enregistré');
    }
  });
  window.addEventListener('hashchange', function () {
    if (!vue.ouverte) return;
    if (location.hash.indexOf('#/partenaires/fiches') !== 0) return;
    var avant = vue.slug + '/' + vue.doc; depuisHash();
    if (avant !== vue.slug + '/' + vue.doc) { vue.version = null; if (!vue.doc) vue.onglet = vue.onglet || 'documents'; }
    if (vue.doc) vue.onglet = 'documents';
    rendre();
  });

  async function ouvrirVue(conteneur) {
    vue.ouverte = true; vue.version = null; vue.onglet = 'documents';
    conteneur.innerHTML = '<div id="part-vue"><div class="chargement">Chargement…</div></div>';
    try { await lire(); }
    catch (e) { var z = $('#part-vue'); if (z) z.innerHTML = '<div class="vide">Impossible de lire les partenaires. ' + esc(erreurTexte(e)) + '</div>'; return; }
    if (!vue.ouverte) return;
    ecouter(); rendre();
  }
  function fermerVue() { vue.ouverte = false; vue.desabonner.forEach(function (d) { d(); }); vue.desabonner = []; }

  window.QG_PARTENAIRES = { ouvrir: ouvrirVue, quitter: fermerVue, visible: visible };
})();
