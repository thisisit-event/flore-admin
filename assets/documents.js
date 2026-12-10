// FLORE 2027 · QG · Documents officiels (table association_docs, bucket privé « association »)
// Module partagé : l'onglet Association l'utilise, la fiche d'un partenaire peut l'utiliser pour ses documents
// (contrat signé…) : un document lié à un partenaire (partenaire_id) suit aussi les droits de ce partenaire.
// La base décide (RLS et règles du bucket) : ce module n'ouvre aucun droit, il range les fichiers au bon endroit.
//   <catégorie>/<fichier>                  document de l'association
//   partenaires/<partenaire_id>/<fichier>  document lié à un partenaire (déposable avec la seule écriture sur ce partenaire)
(function () {
  'use strict';
  var api = window.FLORE_API;
  var BUCKET = 'association';
  var CATEGORIES = { statuts: 'Statuts', licence: 'Licence', marque: 'Marque', assurance: 'Assurance', contrat: 'Contrats', fiscal: 'Fiscal', logo: 'Logo', autre: 'Autres' };
  var STATUTS = { valide: 'Valide', depose: 'Déposé', en_instruction: 'En instruction', a_faire: 'À faire', expire: 'Expiré', archive: 'Archivé' };
  var CHAMPS = 'id,categorie,titre,date_doc,statut,echeance,chemin,type_mime,note,ordre,partenaire_id,cree_le,maj_le,maj_par';
  var MODIFIABLES = ['categorie', 'titre', 'date_doc', 'statut', 'echeance', 'note', 'ordre', 'partenaire_id'];
  var MAX = 10 * 1024 * 1024;
  var cache = {};   // chemin -> { url, jusqua }

  function erreur(e) {
    var m = (e && (e.message || e.error)) || '';
    if (/IBAN|fiche de son partenaire|Compte bancaire/i.test(m)) return new Error(m);
    if (/check constraint|23514|22023|22007|22008|invalid input syntax|out of range/i.test(m) || (e && /^(23514|22023|22007|22008|22P02)$/.test(e.code || ''))) return new Error('Valeur refusée : vérifiez le format (date, SIRET, RNA, code NAF…).');
    if (/row-level security|permission|42501|Unauthorized|403/i.test(m) || (e && (e.code === '42501' || e.statusCode === '403'))) return new Error('Action refusée : vos accès ne le permettent pas.');
    if (/mime|type/i.test(m)) return new Error('Format non accepté. Envoyez un PDF, une image JPG ou PNG, ou un logo SVG.');
    if (/size|large|413/i.test(m)) return new Error('Ce fichier dépasse 10 Mo.');
    if (/fetch|network|load failed/i.test(m)) return new Error('Connexion impossible. Vérifiez votre réseau et réessayez.');
    return new Error('Opération impossible pour l\'instant.');
  }
  function estSvg(f) { return f.type === 'image/svg+xml' || /\.svg$/i.test(f.name || ''); }
  function propre(champs) {
    var o = {};
    MODIFIABLES.forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(champs || {}, k)) return;
      var v = champs[k];
      o[k] = (v === '' || v === undefined) ? null : v;
    });
    return o;
  }

  // Fichier prêt à envoyer : images réduites (assets/fichiers.js), PDF et SVG tels quels (10 Mo au plus)
  async function preparer(fichier, categorie) {
    if (estSvg(fichier)) {
      if (fichier.size > MAX) throw new Error('Ce fichier dépasse 10 Mo.');
      return { blob: fichier, type: 'image/svg+xml', ext: 'svg' };
    }
    var r = await window.FLORE_FICHIERS.preparer(fichier, categorie === 'logo' ? 'logo' : categorie);
    if (['application/pdf', 'image/jpeg', 'image/png'].indexOf(r.type) < 0) throw new Error('Format non accepté. Envoyez un PDF, une image JPG ou PNG, ou un logo SVG.');
    return r;
  }

  /**
   * Liste des documents visibles avec les droits de la personne connectée.
   * @param {{categorie?: string|string[], partenaireId?: string}} [filtre]
   * @returns {Promise<Array<object>>} lignes de association_docs (sans contenu), triées par catégorie, ordre, date
   */
  async function lister(filtre) {
    filtre = filtre || {};
    var q = api.client.from('association_docs').select(CHAMPS);
    if (Array.isArray(filtre.categorie)) q = q.in('categorie', filtre.categorie);
    else if (filtre.categorie) q = q.eq('categorie', filtre.categorie);
    if (filtre.partenaireId) q = q.eq('partenaire_id', filtre.partenaireId);
    var r = await q.order('categorie').order('ordre').order('date_doc', { ascending: false, nullsFirst: false });
    if (r.error) throw erreur(r.error);
    return r.data || [];
  }

  /**
   * Adresse signée (temporaire) pour afficher un fichier dans la page : PDF en cadre, image en vignette.
   * @param {string} chemin  chemin du fichier dans le bucket (colonne chemin)
   * @param {number} [duree] validité en secondes (600 par défaut)
   * @returns {Promise<string>}
   */
  async function urlApercu(chemin, duree) {
    var c = cache[chemin];
    if (c && c.jusqua > Date.now() + 60000) return c.url;
    duree = duree || 600;
    var r = await api.client.storage.from(BUCKET).createSignedUrl(chemin, duree);
    if (r.error) throw erreur(r.error);
    cache[chemin] = { url: r.data.signedUrl, jusqua: Date.now() + duree * 1000 };
    return r.data.signedUrl;
  }

  /**
   * Plusieurs adresses signées d'un coup (vignettes).
   * @param {string[]} chemins
   * @param {number} [duree]
   * @returns {Promise<Object<string, string>>} chemin -> adresse (les fichiers refusés sont absents)
   */
  async function urlsApercu(chemins, duree) {
    duree = duree || 600;
    var res = {}, manque = [];
    (chemins || []).forEach(function (ch) {
      var c = cache[ch];
      if (c && c.jusqua > Date.now() + 60000) res[ch] = c.url; else if (ch) manque.push(ch);
    });
    if (!manque.length) return res;
    var r = await api.client.storage.from(BUCKET).createSignedUrls(manque, duree);
    if (r.error) throw erreur(r.error);
    (r.data || []).forEach(function (x) {
      if (x && x.signedUrl && !x.error) { res[x.path] = x.signedUrl; cache[x.path] = { url: x.signedUrl, jusqua: Date.now() + duree * 1000 }; }
    });
    return res;
  }

  /**
   * Envoie un fichier et l'enregistre comme document (ou le joint au document infos.id, qui n'en avait pas ou le remplace).
   * @param {File|Blob} fichier  PDF, JPG, PNG, HEIC (converti) ou SVG ; 10 Mo au plus
   * @param {{categorie: string, titre?: string, partenaire_id?: string, date_doc?: string, statut?: string,
   *          echeance?: string, note?: string, id?: string}} infos
   * @returns {Promise<object>} la ligne enregistrée dans association_docs
   */
  async function envoyer(fichier, infos) {
    infos = infos || {};
    var categorie = CATEGORIES[infos.categorie] ? infos.categorie : 'autre';
    var prep = await preparer(fichier, categorie);
    var F = window.FLORE_FICHIERS;
    var nom = F.nomFichier(fichier.name || 'document', prep.ext);
    var chemin = infos.partenaire_id ? 'partenaires/' + infos.partenaire_id + '/' + nom : categorie + '/' + nom;
    var up = await api.client.storage.from(BUCKET).upload(chemin, prep.blob, { contentType: prep.type, upsert: false });
    if (up.error) throw erreur(up.error);
    var ligne = propre(infos);
    ligne.categorie = categorie;
    ligne.chemin = chemin;
    ligne.type_mime = prep.type;
    if (!ligne.titre) ligne.titre = String(fichier.name || 'Document').replace(/\.[^.]+$/, '').slice(0, 200) || 'Document';
    var ancien = null, r;
    try {
      if (infos.id) {
        var a = await api.client.from('association_docs').select('chemin').eq('id', infos.id).maybeSingle();
        ancien = a.data && a.data.chemin;
        r = await api.client.from('association_docs').update(ligne).eq('id', infos.id).select(CHAMPS);
      } else {
        r = await api.client.from('association_docs').insert(ligne).select(CHAMPS);
      }
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw { code: '42501' };
    } catch (e) {
      await api.client.storage.from(BUCKET).remove([chemin]).catch(function () {});
      throw erreur(e);
    }
    if (ancien && ancien !== chemin) { delete cache[ancien]; await api.client.storage.from(BUCKET).remove([ancien]).catch(function () {}); }
    return r.data[0];
  }

  /**
   * Modifie un document (titre, catégorie, statut, dates, note, partenaire lié). Le fichier ne bouge pas.
   * @param {string} id
   * @param {{titre?: string, categorie?: string, statut?: string, date_doc?: string, echeance?: string,
   *          note?: string, ordre?: number, partenaire_id?: string}} champs
   * @returns {Promise<object>} la ligne modifiée
   */
  async function modifier(id, champs) {
    var r = await api.client.from('association_docs').update(propre(champs)).eq('id', id).select(CHAMPS);
    if (r.error) throw erreur(r.error);
    if (!r.data || !r.data.length) throw erreur({ code: '42501' });
    return r.data[0];
  }

  /**
   * Supprime un document et son fichier.
   * @param {{id: string, chemin?: string}} doc
   * @returns {Promise<void>}
   */
  async function supprimer(doc) {
    // Le fichier d'abord : ses droits peuvent dépendre de la ligne (document lié à un partenaire)
    if (doc.chemin) {
      var f = await api.client.storage.from(BUCKET).remove([doc.chemin]);
      if (f.error) throw erreur(f.error);
      delete cache[doc.chemin];
    }
    var r = await api.client.from('association_docs').delete().eq('id', doc.id).select('id');
    if (r.error) throw erreur(r.error);
    if (!r.data || !r.data.length) throw erreur({ code: '42501' });
  }

  window.FLORE_DOCS = {
    BUCKET: BUCKET, CATEGORIES: CATEGORIES, STATUTS: STATUTS,
    lister: lister, urlApercu: urlApercu, urlsApercu: urlsApercu,
    envoyer: envoyer, modifier: modifier, supprimer: supprimer,
    erreur: erreur,
    estImage: function (d) { return !!d && /^image\//.test(d.type_mime || ''); },
    estPdf: function (d) { return !!d && d.type_mime === 'application/pdf'; }
  };
})();
