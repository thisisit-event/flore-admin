// FLORE QG · Espace Ainterexpo : Options (façon magasin), Questions, Plan de masse.
// Côté site (compte qui n'a que la rubrique ainterexpo) : tutoiement, prix « Ainterexpo pour FLORE (HT) », aucun prix exposant.
// Côté admin complet : en plus, ancien prix barré, « Vu », marge réglable, « Je valide » et « Proposer aux exposants ».
// Le site écrit seulement par les fonctions ainterexpo_* (journalisées) ; options_catalogue ne change qu'au clic « Je valide ».
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var EUR = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function eur(n) { return n == null || n === '' ? '' : EUR.format(Number(n)).replace(',00 €', ' €'); }
  function date(d) { return d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : ''; }
  function erreurTexte(e) {
    var m = (e && (e.message || e.error_description)) || '';
    if (/permission|42501|refus/i.test(m)) return 'Action non autorisée.';
    if (/fetch|network|Failed/i.test(m)) return 'Connexion impossible. Réessaie dans un instant.';
    return m && m.length < 160 && !/[{}_]{2}|violates|constraint|syntax/.test(m) ? m : 'L\'enregistrement n\'a pas abouti.';
  }
  function toast(m, type) { if (UI && UI.toast) UI.toast(m, { type: type }); }

  var UNITES = { piece: 'pièce', ml: 'mètre linéaire', m2: 'm²', forfait: 'forfait', jour: 'jour', heure: 'heure', quart_heure: 'quart d\'heure' };
  var CATS = [['espaces', 'Halls et espaces'], ['scene', 'Scène et gradin'], ['electricite', 'Électricité'], ['eau', 'Eau'], ['froid', 'Froid'], ['structure', 'Structure et cloisons'], ['sol_lumiere', 'Sol et lumière'],
              ['mobilier', 'Mobilier'], ['cuisson', 'Cuisson'], ['manutention', 'Manutention'], ['personnel', 'Personnel et sécurité'], ['services', 'Services']];
  var CAT = {}; CATS.forEach(function (c) { CAT[c[0]] = c[1]; });
  // Pictogrammes sobres (trait fin) quand l'option n'a pas de photo
  var ICO = {
    electricite: '<path d="M13 3 6 13h5l-1 8 7-10h-5z"/>', eau: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
    froid: '<path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/>', structure: '<path d="M4 20V5h16v15M4 12h16M12 5v15"/>',
    sol_lumiere: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v2h6v-2a6 6 0 0 0-3-11z"/>', mobilier: '<path d="M6 11V5h12v6M4 11h16v4H4zM6 15v5M18 15v5"/>',
    cuisson: '<path d="M4 10h16v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 6c0-1 1-1 1-2M12 6c0-1 1-1 1-2M16 6c0-1 1-1 1-2"/>',
    manutention: '<path d="M3 18h11V8H8l-3 5v5M14 12h3l3 4v2h-6M6 20a1.5 1.5 0 1 0 0-.1M17 20a1.5 1.5 0 1 0 0-.1"/>',
    espaces: '<path d="M3 20V9l9-5 9 5v11zM9 20v-6h6v6"/>', scene: '<path d="M3 13h18v3H3zM5 16v4M19 16v4M3 13l3-4h12l3 4"/>',
    personnel: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6"/>', services: '<path d="M4 7h16v12H4zM9 7V4h6v3"/>'
  };
  function illu(a) { return window.FLORE_AX_ILLU ? window.FLORE_AX_ILLU(a) : ''; }
  function picto(cat) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICO[cat] || ICO.services) + '</svg>'; }

  // État d'une option : couleur ET libellé (jamais la couleur seule)
  function etat(a) {
    if (a.statut === 'pas_propose') return { cle: 'gris', lib: 'Pas proposé' };
    if (a.statut === 'confirme') return { cle: 'vert', lib: 'Confirmé' };
    if (a.statut === 'propose_ainterexpo') return a.cout_ht != null ? { cle: 'vert', lib: 'Confirmé' } : { cle: 'rouge', lib: 'À chiffrer' };
    if (a.cout_ht == null || a.statut === 'a_chiffrer') return { cle: 'rouge', lib: 'À chiffrer' };
    return { cle: 'orange', lib: 'À confirmer' };
  }

  // ================================================================== Options
  var O = { ouverte: false, ctx: null, articles: [], catalogue: {}, reglages: null, journal: {}, urls: {}, qte: {}, filtre: 'tous', cat: '', q: '', edition: null, ajout: false, canal: null, charge: false };

  function admin() { return !!(O.ctx && O.ctx.admin); }
  function ecriture() { return !!(O.ctx && O.ctx.ecriture) && !(O.ctx && O.ctx.apercu); }
  function site() { return !admin(); }
  function aVoir(a) { return !!(a.maj_par && a.maj_par.indexOf('@') > 0 && a.maj_par !== (O.ctx && O.ctx.email) && (!a.vu_par_morgan_le || a.vu_par_morgan_le < a.maj_le)); }

  async function lireOptions() {
    var c = api.client;
    var r = await c.from('ainterexpo_articles').select('*').order('ordre').order('code');
    if (r.error) throw r.error;
    O.articles = r.data || [];
    // Quantités : celle du site, la réserve FLORE, les demandes des exposants et ce qui reste (calcul fait par la base)
    var qr = await c.rpc('ainterexpo_quantites');
    O.qte = {}; if (!qr.error) (qr.data || []).forEach(function (x) { O.qte[x.code] = x; });
    if (admin()) {
      var res = await Promise.all([
        c.from('options_catalogue').select('code,libelle,categorie,unite,prix_ht,cout_ht,actif'),
        c.from('ainterexpo_reglages').select('marge_pct,arrondi').maybeSingle(),
        c.from('ainterexpo_journal').select('ligne,champ,avant,apres,par,le').eq('table_nom', 'ainterexpo_articles').eq('champ', 'cout_ht').order('le', { ascending: false }).limit(500)
      ]);
      O.catalogue = {}; (res[0].data || []).forEach(function (x) { O.catalogue[x.code] = x; });
      O.reglages = res[1].error ? null : (res[1].data || { marge_pct: 15, arrondi: 'euro_superieur' });
      O.journal = {}; (res[2].data || []).forEach(function (j) { if (!O.journal[j.ligne]) O.journal[j.ligne] = j; });
    }
    var chemins = O.articles.map(function (a) { return a.photo_path; }).filter(function (p) { return p && !O.urls[p]; });
    if (chemins.length) {
      var s = await c.storage.from('ainterexpo').createSignedUrls(chemins, 3600);
      (s.data || []).forEach(function (x) { if (x.signedUrl) O.urls[x.path] = x.signedUrl; });
    }
    O.charge = true;
  }

  function prixPropose(a) {
    var g = O.reglages || { marge_pct: 15, arrondi: 'euro_superieur' };
    var cout = Number(a.cout_ht) * Number(a.option_part || 1);
    var p = cout * (1 + Number(g.marge_pct) / 100);
    return { cout: Math.round(cout * 100) / 100, prix: g.arrondi === 'centime' ? Math.round(p * 100) / 100 : Math.ceil(p - 1e-9) };
  }

  function filtrer() {
    var q = UI && UI.normaliser ? UI.normaliser(O.q) : O.q.toLowerCase();
    return O.articles.filter(function (a) {
      var e = etat(a);
      if (O.cat && a.categorie !== O.cat) return false;
      if (O.filtre === 'a_confirmer' && !(e.cle === 'rouge' || e.cle === 'orange')) return false;
      if (O.filtre === 'confirmes' && e.cle !== 'vert') return false;
      if (O.filtre === 'tension' && !tension(a)) return false;
      if (O.filtre === 'modifies' && !(admin() ? aVoir(a) : a.maj_par === (O.ctx && O.ctx.email))) return false;
      if (q) { var t = UI && UI.normaliser ? UI.normaliser(a.libelle + ' ' + (a.description || '')) : (a.libelle + ' ' + (a.description || '')).toLowerCase(); if (t.indexOf(q) < 0) return false; }
      return true;
    });
  }

  function rendreOptions() {
    var z = $('#ax-vue'); if (!z) return;
    var tous = O.articles.filter(function (a) { return a.statut !== 'pas_propose'; });
    var verts = tous.filter(function (a) { return etat(a).cle === 'vert'; }).length;
    var aConf = tous.length - verts;
    var nonVus = admin() ? O.articles.filter(aVoir).length : 0;
    var h = '<div class="titre-vue"><h1>Options</h1></div>';
    h += '<div class="ax-tete">';
    h += '<div class="ax-progres"><div class="ax-progres-txt"><b>' + verts + ' / ' + tous.length + '</b> prix confirmés' +
         (aConf ? ' · <span class="ax-a-faire">' + aConf + ' à confirmer</span>' : '') + (nonVus ? ' · <span class="ax-a-voir">' + nonVus + ' modification' + (nonVus > 1 ? 's' : '') + ' à voir</span>' : '') + '</div>' +
         '<div class="ax-barre" role="progressbar" aria-valuemin="0" aria-valuemax="' + tous.length + '" aria-valuenow="' + verts + '"><span style="width:' + (tous.length ? Math.round(verts / tous.length * 100) : 0) + '%"></span></div>' +
         '<p class="ax-aide">' + (site() ? 'Les prix sont ceux qu\'Ainterexpo facture à FLORE, hors taxes. Tu confirmes en un clic, ou tu modifies.' : 'Prix Ainterexpo pour FLORE (HT). Le prix exposant ne change qu\'au clic « Je valide ».') + '</p></div>';
    if (admin()) {
      var g = O.reglages;
      h += '<div class="ax-marge">' + (g ? 'Marge proposée sur les options exposants : <b>' + String(g.marge_pct).replace('.', ',') + ' %</b>, ' + (g.arrondi === 'centime' ? 'au centime' : 'arrondi à l\'euro supérieur') +
           ' <button class="ui-btn ui-btn-lien" data-ax="marge">Modifier</button>' : 'Réglage de la marge indisponible pour l\'instant (15 % par défaut).') + '</div>';
    }
    h += '</div>';
    // Filtres
    var nTension = O.articles.filter(tension).length;
    var F = [['tous', 'Toutes'], ['a_confirmer', 'À confirmer'], ['confirmes', 'Confirmées']].concat(nTension ? [['tension', 'Quantité épuisée (' + nTension + ')']] : [])
      .concat([['modifies', admin() ? 'Modifiées par le site' : 'Modifiées par toi']]);
    h += '<div class="ax-filtres"><div class="ax-puces" role="group" aria-label="Filtrer">' + F.map(function (f) {
      return '<button class="ax-puce' + (O.filtre === f[0] ? ' actif' : '') + '" aria-pressed="' + (O.filtre === f[0]) + '" data-filtre="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>';
    h += '<input class="ax-recherche" type="search" placeholder="Rechercher une option" aria-label="Rechercher une option" value="' + esc(O.q) + '">';
    if (ecriture()) h += '<button class="ui-btn ui-btn-principal" data-ax="ajouter">Ajouter une option</button>';
    h += '</div>';
    h += '<div class="ax-puces ax-rayons" role="group" aria-label="Rayons"><button class="ax-puce' + (!O.cat ? ' actif' : '') + '" data-cat="">Tous les rayons</button>' +
         CATS.filter(function (c) { return O.articles.some(function (a) { return a.categorie === c[0]; }); }).map(function (c) {
           return '<button class="ax-puce' + (O.cat === c[0] ? ' actif' : '') + '" data-cat="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>';
    if (O.ajout) h += formAjout();
    var liste = filtrer();
    if (!liste.length) h += '<div class="ax-vide">' + (O.articles.length ? 'Aucune option ne correspond à ce filtre.' : 'Aucune option pour l\'instant.') + '</div>';
    CATS.forEach(function (c) {
      var l = liste.filter(function (a) { return a.categorie === c[0]; });
      if (!l.length) return;
      h += '<section class="ax-rayon"><h2>' + c[1] + ' <span>' + l.length + '</span></h2><div class="ax-grille">' + l.map(carte).join('') + '</div></section>';
    });
    z.innerHTML = h;
  }

  function carte(a) {
    var e = etat(a), u = UNITES[a.unite] || a.unite, ed = O.edition === a.code;
    var img = a.photo_path && O.urls[a.photo_path] ? '<img src="' + esc(O.urls[a.photo_path]) + '" alt="' + esc(a.libelle) + '" loading="lazy">' : (illu(a) || picto(a.categorie));
    var h = '<article class="ax-carte ax-' + e.cle + (admin() && aVoir(a) ? ' ax-nouveau' : '') + '" data-code="' + esc(a.code) + '">';
    var aPhoto = !!(a.photo_path && O.urls[a.photo_path]);
    h += '<div class="ax-photo-zone' + (aPhoto ? ' a-photo' : '') + '"><button class="ax-photo" data-ax="fiche" aria-label="Ouvrir la fiche de ' + esc(a.libelle) + '">' + img + '</button>' +
      (ecriture() ? '<label class="ax-photo-ajout" title="' + (aPhoto ? 'Changer la photo' : 'Ajouter une photo') + '"><input type="file" accept="image/jpeg,image/png,image/webp" hidden>' +
        '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5h3l1.5-2h3L11 5h3v8H2z"/><circle cx="8" cy="9" r="2.5"/></svg>' + '<span class="ax-photo-txt">' + (aPhoto ? 'Changer la photo' : 'Ajouter une photo') + '</span></label>' : '') + '</div>';
    var pourFlore = admin() && a.statut !== 'pas_propose' && !a.option_code && !!catExpo(a.categorie) && ['forfait', 'jour', 'piece'].indexOf(a.unite) < 0;
    h += '<div class="ax-corps"><div class="ax-etat"><span class="ax-pastille"></span>' + e.lib + (a.statut === 'propose_ainterexpo' ? '<span class="ax-tag">Ajoutée par Ainterexpo</span>' : '') +
         (pourFlore ? '<span class="ax-tag ax-tag-muet" title="L\'espace exposant propose seulement des options à la pièce, au jour ou au forfait, dans ses rayons actuels.">Pour FLORE</span>' : '') + '</div>';
    h += '<h3><button class="ax-lien" data-ax="fiche">' + esc(a.libelle) + '</button></h3>';
    if (ed) {
      h += '<form class="ax-edit" data-ax-form="prix"><label>Prix HT<input name="prix" inputmode="decimal" required value="' + (a.cout_ht != null ? String(a.cout_ht).replace('.', ',') : '') + '" aria-label="Prix HT en euros"></label>' +
           '<label>par<select name="unite">' + Object.keys(UNITES).map(function (k) { return '<option value="' + k + '"' + (k === a.unite ? ' selected' : '') + '>' + UNITES[k] + '</option>'; }).join('') + '</select></label>' +
           '<div class="ax-actions"><button class="ui-btn ui-btn-principal ui-btn-petit">Enregistrer</button><button type="button" class="ui-btn ui-btn-petit" data-ax="annuler">Annuler</button></div></form>';
    } else {
      var ancien = admin() && O.journal[a.code] && O.journal[a.code].avant && aVoir(a) && O.journal[a.code].avant !== String(a.cout_ht) ? '<s>' + eur(O.journal[a.code].avant) + '</s> ' : '';
      h += '<div class="ax-prix">' + (a.cout_ht != null ? ancien + '<b>' + eur(a.cout_ht) + '</b> HT <span>/ ' + esc(u) + '</span>' : '<span class="ax-sans-prix">Prix à indiquer</span>') + '</div>';
      if (STOCK[a.categorie]) h += blocQuantites(a);
      if (admin() && aVoir(a)) h += '<div class="ax-modif">Modifié par Ainterexpo le ' + date(a.maj_le) + '</div>';
      if (a.statut === 'a_confirmer' && a.source && admin()) h += '<div class="ax-source">Source de l\'estimation : ' + esc(a.source) + '</div>';
      if (admin()) h += lienExposant(a);
      if (ecriture()) {
        h += '<div class="ax-actions">';
        if (a.cout_ht != null && e.cle !== 'vert' && a.statut !== 'pas_propose') h += '<button class="ui-btn ui-btn-principal ui-btn-petit" data-ax="confirmer">Je confirme</button>';
        h += '<button class="ui-btn ui-btn-petit" data-ax="modifier">' + (a.cout_ht == null ? 'Indiquer le prix' : 'Modifier') + '</button>';
        if (admin() && aVoir(a)) h += '<button class="ui-btn ui-btn-petit" data-ax="vu">Vu</button>';
        h += '</div>';
      }
    }
    return h + '</div></article>';
  }

  // Quantités : seulement pour le matériel (pas les halls, le personnel ni les services).
  // Deux sources qui se parlent : la quantité d'Ainterexpo (seul le site la remplit) et ce que FLORE en fait
  // (sa réserve, les demandes des exposants). Le reste est calculé par la base (ainterexpo_quantites).
  var STOCK = { eau: 1, froid: 1, structure: 1, sol_lumiere: 1, mobilier: 1, cuisson: 1, scene: 1, electricite: 1 };
  function tension(a) { var x = O.qte[a.code]; return !!(x && STOCK[a.categorie] && a.statut !== 'pas_propose' && x.reste != null && x.reste <= 0 && (x.demande > 0 || x.reserve_flore > 0)); }
  function pas(act, lib, plus) {
    return '<button type="button" data-ax="' + act + '" aria-label="' + lib + '"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + (plus ? 'M4 8h8M8 4v8' : 'M4 8h8') + '"/></svg></button>';
  }
  function compteur(champ, val, lib, act) {
    return '<div class="ax-qte">' + pas(act + '-moins', 'Une de moins', false) +
      '<input data-ax-' + champ + ' inputmode="numeric" placeholder="?" value="' + (val == null ? '' : val) + '" aria-label="' + esc(lib) + '">' + pas(act + '-plus', 'Une de plus', true) + '</div>';
  }
  function blocQuantites(a) {
    var x = O.qte[a.code] || { stock: a.stock, reserve_flore: a.reserve_flore || 0, demande: 0, reste: a.stock == null ? null : a.stock - (a.reserve_flore || 0), articles_lies: a.option_code ? 1 : 0 };
    var lie = !!a.option_code, s = a.stock;
    var h = '<div class="ax-qtes" role="group" aria-label="Quantités de ' + esc(a.libelle) + '">';
    // Ligne 1 : la quantité d'Ainterexpo (modifiable par le site seulement)
    h += '<div class="ax-q-ligne ax-q-site"><span>Chez Ainterexpo</span>' +
         (site() && ecriture() ? compteur('qte', s, 'Quantité disponible chez Ainterexpo : ' + a.libelle, 'qte')
                               : '<b' + (s == null ? ' class="ax-q-vide"' : '') + ' title="' + (admin() ? 'Remplie par Ainterexpo' : '') + '">' + (s == null ? 'à indiquer' : s) + '</b>') + '</div>';
    // Ligne 2 : réserve FLORE (réglée par l'équipe FLORE)
    var r = x.reserve_flore || 0;
    if (admin() || r) h += '<div class="ax-q-ligne"><span>' + (lie ? 'Gardé par FLORE' : 'Pris par FLORE') + '</span>' + (admin() && ecriture() ? compteur('res', r, (lie ? 'Quantité gardée par FLORE : ' : 'Quantité prise par FLORE : ') + a.libelle, 'res') : '<b>' + r + '</b>') + '</div>';
    // Ligne 3 : demandes des exposants (option reliée)
    if (lie) h += '<div class="ax-q-ligne"><span>Demandé (exposants)</span><b>' + (x.demande || 0) + '</b></div>';
    // Ligne 4 : ce qui reste
    var reste = x.reste, cle = reste == null ? 'inconnu' : reste < 0 ? 'depasse' : reste === 0 ? 'zero' : 'ok';
    var txt = reste == null ? (s == null ? 'en attente' : 'autres tailles en attente') : reste < 0 ? reste + ' (dépassé)' : reste === 0 ? '0, épuisé' : String(reste);
    h += '<div class="ax-q-ligne ax-q-reste ax-q-' + cle + '"><span>' + (lie ? 'Reste (exposants)' : 'Reste') + '</span><b>' + txt + '</b></div>';
    // Barre : réserve, demandes, reste (sur la capacité connue)
    var cap = lie ? x.capacite : (s == null ? null : s);
    if (cap != null && cap > 0) {
      var tot = lie ? Math.max(cap + r, x.demande + r, 1) : Math.max(s, 1), pr = Math.min(r / tot, 1), pd = lie ? Math.min(x.demande / tot, 1 - pr) : 0;
      h += '<div class="ax-q-barre" aria-hidden="true"><i class="ax-q-b-res" style="width:' + Math.round(pr * 100) + '%"></i><i class="ax-q-b-dem" style="width:' + Math.round(pd * 100) + '%"></i></div>';
    }
    if (lie && x.articles_lies > 1) h += '<p class="ax-q-note">Même option exposant que ' + (x.articles_lies - 1) + ' autre' + (x.articles_lies > 2 ? 's' : '') + ' taille' + (x.articles_lies > 2 ? 's' : '') + ' : demandes et reste comptés ensemble.</p>';
    if (lie && Number(a.option_part) !== 1) h += '<p class="ax-q-note">Un article sert ' + Math.round(1 / Number(a.option_part)) + ' exposants.</p>';
    return h + '</div>';
  }
  var qteMinuteurs = {};
  function changerStock(a, n, champ) {
    if (n != null && (isNaN(n) || n < 0 || n > 100000 || Math.round(n) !== n)) { toast('Quantité : un nombre entier entre 0 et 100 000.', 'erreur'); if (champ) champ.value = a.stock == null ? '' : a.stock; return; }
    a.stock = n; if (champ) champ.value = n == null ? '' : n;
    clearTimeout(qteMinuteurs[a.code]);
    qteMinuteurs[a.code] = setTimeout(async function () {
      try {
        await rpc('ainterexpo_article_infos', { p_code: a.code, p_stock: a.stock, p_dimensions: a.dimensions, p_commentaire: a.commentaire_ainterexpo, p_photo_path: null });
        toast(a.libelle + ' : ' + (a.stock == null ? 'quantité effacée.' : a.stock + ' disponible' + (a.stock > 1 ? 's' : '') + '.'));
        await recharger();
      } catch (e) { toast(erreurTexte(e), 'erreur'); recharger(); }
    }, 600);
  }
  function changerReserve(a, n, champ) {
    var avant = (O.qte[a.code] && O.qte[a.code].reserve_flore) || 0;
    if (n == null) n = 0;
    if (isNaN(n) || n < 0 || n > 100000 || Math.round(n) !== n) { toast('Réserve FLORE : un nombre entier.', 'erreur'); if (champ) champ.value = avant; return; }
    if (O.qte[a.code]) O.qte[a.code].reserve_flore = n; if (champ) champ.value = n;
    clearTimeout(qteMinuteurs['r' + a.code]);
    qteMinuteurs['r' + a.code] = setTimeout(async function () {
      try { await rpc('ainterexpo_reserve_maj', { p_code: a.code, p_reserve: n }); toast(a.libelle + ' : ' + n + ' gardé' + (n > 1 ? 's' : '') + ' par FLORE.'); await recharger(); }
      catch (e) { toast(erreurTexte(e), 'erreur'); recharger(); }
    }, 600);
  }

  // Côté admin : lien avec l'option vue par les exposants
  function lienExposant(a) {
    if (a.cout_ht == null || a.statut === 'pas_propose') return '';
    var p = prixPropose(a);
    if (a.option_code && O.catalogue[a.option_code]) {
      var o = O.catalogue[a.option_code], identique = Number(o.prix_ht) === p.prix;
      return '<div class="ax-expo" title="Option de l\'espace exposant : « ' + esc(o.libelle) + ' »' + (Number(a.option_part) !== 1 ? ' (coût x ' + String(a.option_part).replace('.', ',') + ')' : '') + '">' +
             '<div class="ax-expo-txt"><span>Prix exposant</span><b>' + (o.prix_ht != null ? eur(o.prix_ht) + ' HT' : 'pas encore fixé') + '</b></div>' +
             (identique ? '<span class="ax-ok">À jour</span>' : '<button class="ui-btn ui-btn-marine ui-btn-petit" data-ax="valider">Passer à ' + eur(p.prix) + '</button>') + '</div>' + interrupteur(o);
    }
    var compat = catExpo(a.categorie) && ['forfait', 'jour', 'piece'].indexOf(a.unite) >= 0;
    return compat ? '<div class="ax-expo"><div class="ax-expo-txt"><span>Espace exposant</span><b class="ax-muet">pas proposée</b></div><button class="ui-btn ui-btn-petit" data-ax="proposer">Proposer</button></div>' : '';
  }
  // Visible par l'exposant : l'option du catalogue s'affiche (ou non) dans « Mon stand » de l'espace exposant
  function interrupteur(o) {
    var on = !!o.actif, partage = O.articles.filter(function (z) { return z.option_code === o.code; }).length;
    return '<button type="button" class="ax-visible' + (on ? ' on' : '') + '" data-ax="visible" data-option="' + esc(o.code) + '" role="switch" aria-checked="' + on + '"' +
      ' title="' + esc('Option « ' + o.libelle + ' »' + (partage > 1 ? ', partagée par ' + partage + ' articles' : '')) + '">' +
      '<span class="ax-rail" aria-hidden="true"></span><span>' + (on ? 'Visible par les exposants' : 'Masquée aux exposants') + '</span></button>';
  }
  async function basculerVisible(code, b) {
    var o = O.catalogue[code]; if (!o) return;
    var vers = !o.actif;
    if (vers && o.prix_ht == null) throw new Error('Fixez d\'abord le prix exposant de cette option.');
    var ok = await UI.confirmer(b, { texte: (vers ? 'Montrer' : 'Masquer') + ' « ' + o.libelle + ' » ' + (vers ? 'aux' : 'aux') + ' exposants ?',
      consequence: vers ? 'Elle apparaît tout de suite dans « Mon stand », à ' + eur(o.prix_ht) + ' HT.' : 'Elle disparaît de « Mon stand ». Les exposants qui l\'ont déjà choisie la gardent.', ok: vers ? 'Montrer' : 'Masquer' });
    if (!ok) return;
    b.disabled = true;
    var r = await api.client.from('options_catalogue').update({ actif: vers }).eq('code', code).select('code');
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) throw new Error('Option exposant introuvable.');
    toast(vers ? 'Visible par les exposants.' : 'Masquée aux exposants.');
    return recharger();
  }
  function catExpo(c) { return { electricite: 'electricite', eau: 'eau', froid: 'froid', mobilier: 'mobilier', structure: 'separation' }[c] || null; }

  function formAjout() {
    return '<form class="ax-ajout" data-ax-form="ajout"><h2>Nouvelle option</h2>' +
      '<label>Nom<input name="libelle" required maxlength="200" placeholder="Ex. chariot élévateur avec cariste"></label>' +
      '<label>Rayon<select name="categorie">' + CATS.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join('') + '</select></label>' +
      '<label>Prix HT<input name="prix" inputmode="decimal" placeholder="Ex. 45"></label>' +
      '<label>par<select name="unite">' + Object.keys(UNITES).map(function (k) { return '<option value="' + k + '">' + UNITES[k] + '</option>'; }).join('') + '</select></label>' +
      '<label class="ax-large">Description<textarea name="description" maxlength="2000" rows="2"></textarea></label>' +
      '<div class="ax-actions"><button class="ui-btn ui-btn-principal">Ajouter</button><button type="button" class="ui-btn" data-ax="annuler-ajout">Annuler</button></div></form>';
  }

  function nombre(v) { var s = String(v || '').replace(/\s|€/g, '').replace(',', '.'); if (!s) return null; var n = Number(s); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN; }
  function article(code) { return O.articles.filter(function (a) { return a.code === code; })[0]; }

  async function rpc(nom, args) { var r = await api.client.rpc(nom, args); if (r.error) throw r.error; return r.data; }
  async function majPrix(a, prix, unite, statut) {
    return rpc('ainterexpo_article_maj', { p_code: a.code, p_cout_ht: prix, p_unite: unite, p_stock: a.stock, p_dimensions: a.dimensions,
      p_commentaire: a.commentaire_ainterexpo, p_statut: statut || 'confirme', p_photo_path: null });
  }
  async function recharger() { try { await lireOptions(); } catch (e) { toast(erreurTexte(e), 'erreur'); } if (O.ouverte) rendreOptions(); }

  async function clicOptions(ev) {
    var b = ev.target.closest('[data-filtre],[data-cat],[data-ax]'); if (!b) return;
    if (b.dataset.filtre) { O.filtre = b.dataset.filtre; return rendreOptions(); }
    if (b.dataset.cat != null && !b.dataset.ax) { O.cat = b.dataset.cat; return rendreOptions(); }
    var act = b.dataset.ax, carteEl = b.closest('[data-code]'), a = carteEl && article(carteEl.dataset.code);
    try {
      if (act === 'ajouter') { O.ajout = true; rendreOptions(); var i = $('.ax-ajout input'); if (i) i.focus(); return; }
      if (act === 'annuler-ajout') { O.ajout = false; return rendreOptions(); }
      if (act === 'modifier') { O.edition = a.code; rendreOptions(); var p = $('[data-code="' + a.code + '"] input[name=prix]'); if (p) p.focus(); return; }
      if (act === 'annuler') { O.edition = null; return rendreOptions(); }
      if (act === 'res-plus' || act === 'res-moins') { var cr = carteEl.querySelector('[data-ax-res]'), r0 = (O.qte[a.code] && O.qte[a.code].reserve_flore) || 0; return changerReserve(a, Math.max(0, r0 + (act === 'res-plus' ? 1 : -1)), cr); }
      if (act === 'qte-plus' || act === 'qte-moins') { var champ = carteEl.querySelector('[data-ax-qte]'); return changerStock(a, Math.max(0, (a.stock || 0) + (act === 'qte-plus' ? 1 : -1)), champ); }
      if (act === 'fiche') return fiche(a);
      if (act === 'marge') return reglerMarge(b);
      if (act === 'confirmer') { b.disabled = true; await majPrix(a, a.cout_ht, a.unite, 'confirme'); toast('Prix confirmé : ' + eur(a.cout_ht) + ' HT / ' + UNITES[a.unite] + '.'); return recharger(); }
      if (act === 'vu') { var r = await api.client.from('ainterexpo_articles').update({ vu_par_morgan_le: new Date().toISOString() }).eq('code', a.code); if (r.error) throw r.error; return recharger(); }
      if (act === 'valider') return valider(a, b);
      if (act === 'proposer') return proposer(a, b);
      if (act === 'visible') return basculerVisible(b.dataset.option, b);
    } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
  }

  async function soumettreOptions(ev) {
    var f = ev.target.closest('form[data-ax-form]'); if (!f) return;
    ev.preventDefault();
    var d = new FormData(f), prix = nombre(d.get('prix'));
    if (isNaN(prix)) return toast('Indique un prix valide, par exemple 45 ou 12,50.', 'erreur');
    var bouton = f.querySelector('button:not([type=button])'); if (bouton) bouton.disabled = true;
    try {
      if (f.dataset.axForm === 'prix') {
        var a = article(f.closest('[data-code]').dataset.code);
        if (prix == null) throw new Error('Indique le prix HT.');
        await majPrix(a, prix, d.get('unite'), 'confirme');
        O.edition = null; toast('Prix enregistré : ' + eur(prix) + ' HT / ' + UNITES[d.get('unite')] + '.');
      } else {
        await rpc('ainterexpo_article_ajouter', { p_categorie: d.get('categorie'), p_libelle: String(d.get('libelle') || '').trim(), p_cout_ht: prix, p_unite: d.get('unite'),
          p_stock: null, p_dimensions: null, p_commentaire: null, p_description: String(d.get('description') || '').trim() || null });
        O.ajout = false; toast('Option ajoutée.');
      }
      await recharger();
    } catch (e) { if (bouton) bouton.disabled = false; toast(erreurTexte(e), 'erreur'); }
  }

  async function valider(a, b) {
    var o = O.catalogue[a.option_code], p = prixPropose(a);
    var ok = await UI.confirmer(b, { texte: 'Passer « ' + o.libelle + ' » à ' + eur(p.prix) + ' HT pour les exposants ?',
      consequence: 'L\'espace exposant affichera ce prix tout de suite (coût ' + eur(p.cout) + ' HT). Les options déjà figées ne changent pas.', ok: 'Je valide' });
    if (!ok) return;
    var r = await api.client.from('options_catalogue').update({ cout_ht: p.cout, prix_ht: p.prix }).eq('code', a.option_code).select('code');
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) throw new Error('Option exposant introuvable.');
    toast('Prix exposant mis à jour : ' + eur(p.prix) + ' HT.');
    return recharger();
  }

  async function proposer(a, b) {
    var p = prixPropose(a);
    var ok = await UI.confirmer(b, { texte: 'Proposer « ' + a.libelle + ' » aux exposants à ' + eur(p.prix) + ' HT ?',
      consequence: 'L\'option est créée au prix de ' + eur(p.prix) + ' HT (coût ' + eur(p.cout) + ' HT), masquée : vous la rendez visible d\'un clic.', ok: 'Je valide' });
    if (!ok) return;
    var code = ('ax_' + a.code).slice(0, 60);
    var ordre = Object.keys(O.catalogue).length * 10 + 10;
    var r = await api.client.from('options_catalogue').insert({ code: code, libelle: a.libelle.slice(0, 200), categorie: catExpo(a.categorie), unite: a.unite,
      cout_ht: p.cout, prix_ht: p.prix, quantite_max: 10, actif: false, ordre: ordre });
    if (r.error) throw r.error;
    var l = await api.client.from('ainterexpo_articles').update({ option_code: code }).eq('code', a.code).select('code');
    if (l.error) throw l.error;
    if (!(l.data || []).length) throw { message: 'Option créée, mais pas reliée à l\'article : droits insuffisants.' };
    toast('Option créée, encore masquée aux exposants.');
    return recharger();
  }

  async function reglerMarge(b) {
    var g = O.reglages || { marge_pct: 15, arrondi: 'euro_superieur' };
    var corps = document.createElement('form');
    corps.className = 'ax-form-panneau';
    corps.innerHTML = '<label>Marge (%)<input name="marge" inputmode="decimal" value="' + String(g.marge_pct).replace('.', ',') + '"></label>' +
      '<label>Arrondi<select name="arrondi"><option value="euro_superieur"' + (g.arrondi !== 'centime' ? ' selected' : '') + '>À l\'euro supérieur</option><option value="centime"' + (g.arrondi === 'centime' ? ' selected' : '') + '>Au centime</option></select></label>' +
      '<p class="ax-aide">Sert seulement à proposer un prix exposant. Rien ne change pour les exposants sans « Je valide ».</p>' +
      '<button class="ui-btn ui-btn-principal">Enregistrer</button>';
    corps.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var m = nombre(corps.marge.value);
      if (m == null || isNaN(m) || m > 500) return toast('Indique une marge entre 0 et 500 %.', 'erreur');
      var r = await api.client.from('ainterexpo_reglages').update({ marge_pct: m, arrondi: corps.arrondi.value }).eq('id', true).select('marge_pct');
      if (r.error || !r.data || !r.data.length) return toast(r.error ? erreurTexte(r.error) : 'Réglage indisponible pour l\'instant.', 'erreur');
      UI.panneau.fermer(); toast('Marge enregistrée.'); recharger();
    });
    UI.panneau.ouvrir({ titre: 'Marge des options exposants', contenu: corps });
  }

  // Fiche d'une option (panneau) : détails, photo, retrait d'une option ajoutée par le site
  function fiche(a) {
    var e = etat(a), w = ecriture();
    var el = document.createElement('div');
    el.className = 'ax-fiche';
    var photo = a.photo_path && O.urls[a.photo_path] ? '<img src="' + esc(O.urls[a.photo_path]) + '" alt="' + esc(a.libelle) + '">' : '<div class="ax-fiche-picto">' + (illu(a) || picto(a.categorie)) + '</div>';
    el.innerHTML = '<div class="ax-fiche-photo">' + photo + '</div>' +
      (w ? '<label class="ax-depot" tabindex="0">Glisse une photo ici, ou <u>choisis un fichier</u><input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden></label>' : '') +
      '<p><span class="ax-etat ax-' + e.cle + '"><span class="ax-pastille"></span>' + e.lib + '</span> · ' + esc(CAT[a.categorie] || a.categorie) + '</p>' +
      '<p class="ax-prix">' + (a.cout_ht != null ? '<b>' + eur(a.cout_ht) + '</b> HT / ' + esc(UNITES[a.unite] || a.unite) : 'Prix à indiquer') + '</p>' +
      (a.description ? '<p>' + esc(a.description) + '</p>' : '') +
      (admin() && a.ce_qu_on_sait ? '<p class="ax-aide">Ce qu\'on sait : ' + esc(a.ce_qu_on_sait) + '</p>' : '') +
      '<form class="ax-form-panneau" data-fiche="infos">' +
      '<label>Dimensions<input name="dimensions" maxlength="200" value="' + esc(a.dimensions || '') + '"' + (w ? '' : ' disabled') + '></label>' +
      '<label>Quantité disponible chez Ainterexpo' + (admin() ? ' (remplie par Ainterexpo)' : '') + '<input name="stock" inputmode="numeric" value="' + (a.stock == null ? '' : a.stock) + '"' + (w && site() ? '' : ' disabled') + '></label>' +
      '<label>Commentaire d\'Ainterexpo<textarea name="commentaire" rows="3" maxlength="2000"' + (w ? '' : ' disabled') + '>' + esc(a.commentaire_ainterexpo || '') + '</textarea></label>' +
      (w ? '<button class="ui-btn ui-btn-principal">Enregistrer</button>' : '') + '</form>' +
      (w && a.statut !== 'pas_propose' ? '<p><button class="ui-btn ui-btn-lien" data-fiche="pas-propose">Ainterexpo ne propose pas cette option</button></p>' : '') +
      (w && a.statut === 'propose_ainterexpo' && !a.option_code ? '<p><button class="ui-btn ui-btn-danger ui-btn-petit" data-fiche="retirer">Supprimer cette option</button></p>' : '');
    UI.panneau.ouvrir({ titre: a.libelle, contenu: el });
    var form = el.querySelector('form');
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var s = String(form.stock.value || '').trim(), stock = s === '' ? null : parseInt(s, 10);
      if (s !== '' && (isNaN(stock) || stock < 0)) return toast('Stock : un nombre entier.', 'erreur');
      try {
        await rpc('ainterexpo_article_infos', { p_code: a.code, p_stock: stock, p_dimensions: form.dimensions.value.trim() || null, p_commentaire: form.commentaire.value.trim() || null, p_photo_path: null });
        toast('Fiche enregistrée.'); await recharger(); var n = article(a.code); if (n) fiche(n);
      } catch (e) { toast(erreurTexte(e), 'erreur'); }
    });
    el.addEventListener('click', async function (ev) {
      var b = ev.target.closest('[data-fiche]'); if (!b || b.tagName === 'FORM') return;
      try {
        if (b.dataset.fiche === 'pas-propose') {
          if (!(await UI.confirmer(b, { texte: 'Marquer « ' + a.libelle + ' » comme non proposée ?', consequence: 'Elle passe en gris et sort du compte des prix à confirmer.', ok: 'Confirmer' }))) return;
          await majPrix(a, a.cout_ht, a.unite, 'pas_propose');
        } else if (b.dataset.fiche === 'retirer') {
          if (!(await UI.confirmer(b, { texte: 'Supprimer « ' + a.libelle + ' » ?', consequence: 'L\'option disparaît de la liste.', ok: 'Supprimer', danger: true }))) return;
          await rpc('ainterexpo_article_retirer', { p_code: a.code });
        }
        UI.panneau.fermer(); toast('Enregistré.'); recharger();
      } catch (e) { toast(erreurTexte(e), 'erreur'); }
    });
    var depot = el.querySelector('.ax-depot');
    if (depot) {
      var input = depot.querySelector('input');
      depot.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); input.click(); } });
      input.addEventListener('change', function () { if (input.files[0]) envoyerPhoto(a, input.files[0], depot); });
      ['dragover', 'dragenter'].forEach(function (t) { depot.addEventListener(t, function (ev) { ev.preventDefault(); depot.classList.add('survol'); }); });
      depot.addEventListener('dragleave', function () { depot.classList.remove('survol'); });
      depot.addEventListener('drop', function (ev) { ev.preventDefault(); depot.classList.remove('survol'); var f = ev.dataTransfer.files[0]; if (f) envoyerPhoto(a, f, depot); });
    }
  }

  // Photo : réduite dans le navigateur (1600 px, JPEG), rangée sous articles/<code>/ dans le stockage privé
  function reduire(fichier) {
    return new Promise(function (ok, ko) {
      var img = new Image(), url = URL.createObjectURL(fichier);
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? ok(b) : ko(new Error('Image illisible.')); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); ko(new Error('Image illisible.')); };
      img.src = url;
    });
  }
  async function envoyerPhoto(a, f, depot, depuisCarte) {
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return toast('Photo au format JPEG, PNG ou WebP.', 'erreur');
    if (f.size > 20 * 1024 * 1024) return toast('Photo trop lourde (20 Mo au plus).', 'erreur');
    depot.textContent = 'Envoi de la photo…';
    try {
      var b = await reduire(f), chemin = 'articles/' + a.code + '/' + Date.now() + '.jpg';
      var u = await api.client.storage.from('ainterexpo').upload(chemin, b, { contentType: 'image/jpeg', upsert: false });
      if (u.error) throw u.error;
      await rpc('ainterexpo_article_infos', { p_code: a.code, p_stock: a.stock, p_dimensions: a.dimensions, p_commentaire: a.commentaire_ainterexpo, p_photo_path: chemin });
      toast('Photo ajoutée.'); await recharger(); var n = article(a.code); if (n && !depuisCarte) fiche(n);
    } catch (e) { depot.textContent = 'L\'envoi n\'a pas abouti.'; toast(erreurTexte(e), 'erreur'); }
  }

  function ecouterOptions() {
    if (O.canal || !api.client.channel) return;
    O.canal = api.client.channel('ax-options').on('postgres_changes', { event: '*', schema: 'public', table: 'ainterexpo_articles' }, function () {
      clearTimeout(O.t); O.t = setTimeout(function () { if (O.ouverte && !O.edition && !O.ajout) recharger(); }, 400);
    }).subscribe();
  }

  var lieOptions = false;
  async function ouvrirOptions(reste, ctx) {
    O.ctx = ctx || {}; O.ouverte = true; window.scrollTo(0, 0);
    var z = $('#vue');
    z.innerHTML = '<div id="ax-vue" class="ax-vue"></div>';
    var v = $('#ax-vue');
    if (!lieOptions) { lieOptions = true; document.addEventListener('click', function (ev) { if (O.ouverte && ev.target.closest('#ax-vue')) clicOptions(ev); });
      document.addEventListener('submit', function (ev) { if (O.ouverte && ev.target.closest('#ax-vue')) soumettreOptions(ev); });
      // Photo en hauteur : montrée en entier plutôt que recadrée.
      document.addEventListener('load', function (ev) { var i = ev.target; if (i.tagName === 'IMG' && i.closest('.ax-photo') && i.naturalHeight > i.naturalWidth) i.classList.add('haute'); }, true);
      document.addEventListener('change', function (ev) {
        var q = O.ouverte && ev.target.closest('#ax-vue [data-ax-qte]'); if (!q) return;
        var aq = article(q.closest('[data-code]').dataset.code), v = q.value.trim();
        if (aq) changerStock(aq, v === '' ? null : Number(v.replace(',', '.')), q);
      });
      document.addEventListener('change', function (ev) {
        var q = O.ouverte && ev.target.closest('#ax-vue [data-ax-res]'); if (!q) return;
        var aq = article(q.closest('[data-code]').dataset.code), v = q.value.trim();
        if (aq) changerReserve(aq, v === '' ? 0 : Number(v.replace(',', '.')), q);
      });
      document.addEventListener('change', function (ev) {
        var inp = O.ouverte && ev.target.closest('#ax-vue .ax-photo-ajout input'); if (!inp || !inp.files[0]) return;
        var a = article(inp.closest('[data-code]').dataset.code); if (a) envoyerPhoto(a, inp.files[0], inp.closest('label'), true);
      });
      ['dragover', 'dragenter'].forEach(function (ty) { document.addEventListener(ty, function (ev) {
        var z = O.ouverte && ecriture() && ev.target.closest && ev.target.closest('#ax-vue .ax-photo-zone'); if (!z) return; ev.preventDefault(); z.classList.add('survol'); }); });
      document.addEventListener('dragleave', function (ev) { var z = ev.target.closest && ev.target.closest('.ax-photo-zone'); if (z) z.classList.remove('survol'); });
      document.addEventListener('drop', function (ev) {
        var z = O.ouverte && ecriture() && ev.target.closest && ev.target.closest('#ax-vue .ax-photo-zone'); if (!z) return; ev.preventDefault(); z.classList.remove('survol');
        var f = ev.dataTransfer.files[0], a = article(z.closest('[data-code]').dataset.code); var l = z.querySelector('.ax-photo-ajout');
        if (f && a) envoyerPhoto(a, f, l || z, true);
      });
      document.addEventListener('input', function (ev) { if (O.ouverte && ev.target.classList.contains('ax-recherche')) { O.q = ev.target.value; clearTimeout(O.tq); O.tq = setTimeout(function () { var pos = ev.target.selectionStart; rendreOptions(); var r = $('.ax-recherche'); if (r) { r.focus(); r.setSelectionRange(pos, pos); } }, 150); } }); }
    if (O.charge) { rendreOptions(); recharger(); ecouterOptions(); return; }
    if (UI && UI.squelette) UI.squelette(v, 6); else v.textContent = 'Chargement…';
    try { await lireOptions(); }
    catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire les options. ' + erreurTexte(e), reessayer: function () { ouvrirOptions(reste, ctx); } }); return; }
    if (!O.ouverte) return;
    rendreOptions(); ecouterOptions();
  }
  function quitterOptions() { O.ouverte = false; O.edition = null; O.ajout = false; if (O.canal) { api.client.removeChannel(O.canal); O.canal = null; } }

  // ================================================================== Questions
  var Q = { ouverte: false, ctx: null, liste: [], ouverteNum: null, theme: undefined };
  // Sujets dans l'ordre d'une visite du site (17/12) : on clique un sujet, on ne voit que ses questions
  var ORDRE_QT = ['Organisation FLORE', 'Général', 'Électricité et eau', 'Gaz et cuisson', 'Feu et M1', 'Froid', 'Structure et mobilier', 'Montage et services', 'Parking', 'À toi'];
  function themesQ() {
    var l = []; Q.liste.forEach(function (x) { if (l.indexOf(x.theme) < 0) l.push(x.theme); });
    return l.sort(function (a, b) { var ia = ORDRE_QT.indexOf(a), ib = ORDRE_QT.indexOf(b); return (ia < 0 ? 50 : ia) - (ib < 0 ? 50 : ib); });
  }
  var REP = [['ok', 'C\'est juste'], ['corrige', 'Je corrige'], ['repond', 'Je réponds'], ['pas_propose', 'Pas proposé'], ['ne_sait_pas', 'Je ne sais pas']];
  var REPL = {}; REP.forEach(function (r) { REPL[r[0]] = r[1]; });
  async function lireQuestions() { var r = await api.client.from('questions_site').select('*').order('ordre').order('num'); if (r.error) throw r.error; Q.liste = r.data || []; }
  function rendreQuestions() {
    var z = $('#ax-vue'); if (!z) return;
    var adm = !!(Q.ctx && Q.ctx.admin), w = !!(Q.ctx && Q.ctx.ecriture) && !Q.ctx.apercu;
    var faites = Q.liste.filter(function (x) { return x.reponse; }).length;
    var h = '<div class="titre-vue"><h1>Questions</h1></div><div class="ax-tete"><div class="ax-progres"><div class="ax-progres-txt"><b>' + faites + ' / ' + Q.liste.length + '</b> réponses</div>' +
      '<div class="ax-barre"><span style="width:' + (Q.liste.length ? Math.round(faites / Q.liste.length * 100) : 0) + '%"></span></div>' +
      '<p class="ax-aide">' + (adm ? 'Les réponses d\'Ainterexpo arrivent ici en direct.' : 'Nos questions sur le site, rangées par sujet. Choisis un sujet : si ce qu\'on sait est juste, un clic suffit ; sinon tu corriges.') + '</p></div></div>';
    if (!Q.liste.length) h += '<div class="ax-vide">Aucune question pour l\'instant.</div>';
    var themes = themesQ();
    if (Q.theme === undefined) { // première ouverture : le premier sujet qui attend des réponses
      var t0 = themes.filter(function (t) { return Q.liste.some(function (x) { return x.theme === t && !x.reponse; }); })[0];
      Q.theme = t0 || null;
    }
    if (Q.theme && themes.indexOf(Q.theme) < 0) Q.theme = null;
    function tuile(id, nom, l) {
      var r = l.filter(function (x) { return x.reponse; }).length, o = l.length - r, sel = (Q.theme || '') === id;
      return '<button type="button" class="ax-theme' + (sel ? ' sel' : '') + (o ? '' : ' fini') + '" aria-pressed="' + sel + '" data-ax-theme="' + esc(id) + '">' +
        '<b>' + esc(nom) + '</b><span>' + (o ? o + ' question' + (o > 1 ? 's' : '') + ' en attente' : 'Tout est répondu') + '</span>' +
        '<i class="ax-theme-b"><i style="width:' + (l.length ? Math.round(r / l.length * 100) : 0) + '%"></i></i></button>';
    }
    if (Q.liste.length) h += '<div class="ax-themes" role="group" aria-label="Sujets">' + themes.map(function (t) { return tuile(t, t, Q.liste.filter(function (x) { return x.theme === t; })); }).join('') +
      tuile('', 'Tout voir', Q.liste) + '</div>';
    (Q.theme ? [Q.theme] : themes).forEach(function (t) {
      h += '<section class="ax-rayon"><h2>' + esc(t) + '</h2><div class="ax-questions">';
      Q.liste.filter(function (x) { return x.theme === t; }).sort(function (a, b) { return (!!a.reponse - !!b.reponse); }).forEach(function (x) {
        var nouveau = adm && x.reponse && (!x.vu_par_morgan_le || x.vu_par_morgan_le < x.repondu_le);
        h += '<article class="ax-question' + (x.reponse ? ' repondu' : '') + (nouveau ? ' ax-nouveau' : '') + '" data-num="' + x.num + '"><p class="ax-q">' + esc(x.question) + '</p>' +
          (x.ce_qu_on_sait ? '<p class="ax-aide">Ce qu\'on sait : ' + esc(x.ce_qu_on_sait) + '</p>' : '') +
          (x.reponse ? '<p class="ax-reponse"><b>' + esc(REPL[x.reponse] || x.reponse) + '</b>' + (x['precision'] ? ' : ' + esc(x['precision']) : '') + ' <span>(' + date(x.repondu_le) + ')</span></p>' : '');
        if (w && Q.ouverteNum === x.num) {
          h += '<form data-ax-form="question"><div class="ax-puces">' + REP.map(function (r) { return '<label class="ax-puce"><input type="radio" name="reponse" value="' + r[0] + '"' + (x.reponse === r[0] ? ' checked' : '') + '> ' + r[1] + '</label>'; }).join('') + '</div>' +
            '<label>Précision<textarea name="precision" rows="2" maxlength="4000">' + esc(x['precision'] || '') + '</textarea></label>' +
            '<div class="ax-actions"><button class="ui-btn ui-btn-principal ui-btn-petit">Enregistrer</button><button type="button" class="ui-btn ui-btn-petit" data-q="annuler">Annuler</button></div></form>';
        } else {
          h += '<div class="ax-actions">' + (w && !x.reponse && x.ce_qu_on_sait ? '<button class="ui-btn ui-btn-principal ui-btn-petit" data-q="ok">C\'est juste</button>' : '') +
            (w ? '<button class="ui-btn ui-btn-petit" data-q="repondre">' + (x.reponse ? 'Modifier ma réponse' : 'Répondre') + '</button>' : '') +
            (nouveau ? '<button class="ui-btn ui-btn-petit" data-q="vu">Vu</button>' : '') + '</div>';
        }
        h += '</article>';
      });
      h += '</div></section>';
    });
    z.innerHTML = h;
  }
  var lieQuestions = false;
  async function ouvrirQuestions(reste, ctx) {
    Q.ctx = ctx || {}; Q.ouverte = true; window.scrollTo(0, 0);
    $('#vue').innerHTML = '<div id="ax-vue" class="ax-vue ax-vue-q"></div>';
    if (!lieQuestions) {
      lieQuestions = true;
      document.addEventListener('click', async function (ev) {
        var th = Q.ouverte && ev.target.closest('.ax-vue-q [data-ax-theme]');
        if (th) { Q.theme = th.dataset.axTheme || null; Q.ouverteNum = null; rendreQuestions(); var s = $('.ax-vue-q .ax-rayon'); if (s) s.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
        var b = Q.ouverte && ev.target.closest('.ax-vue-q [data-q]'); if (!b) return;
        var num = Number(b.closest('[data-num]').dataset.num);
        try {
          if (b.dataset.q === 'repondre') { Q.ouverteNum = num; return rendreQuestions(); }
          if (b.dataset.q === 'annuler') { Q.ouverteNum = null; return rendreQuestions(); }
          if (b.dataset.q === 'ok') { b.disabled = true; await rpc('ainterexpo_question_repondre', { p_num: num, p_reponse: 'ok', p_precision: null }); toast('Réponse enregistrée.'); }
          if (b.dataset.q === 'vu') { var r = await api.client.from('questions_site').update({ vu_par_morgan_le: new Date().toISOString() }).eq('num', num); if (r.error) throw r.error; }
          await lireQuestions(); rendreQuestions();
        } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
      });
      document.addEventListener('submit', async function (ev) {
        var f = Q.ouverte && ev.target.closest('.ax-vue-q form[data-ax-form=question]'); if (!f) return;
        ev.preventDefault();
        var d = new FormData(f), rep = d.get('reponse'), pr = String(d.get('precision') || '').trim();
        if (!rep) return toast('Choisis une réponse.', 'erreur');
        if ((rep === 'corrige' || rep === 'repond') && !pr) return toast('Ajoute ta réponse dans « Précision ».', 'erreur');
        try { await rpc('ainterexpo_question_repondre', { p_num: Number(f.closest('[data-num]').dataset.num), p_reponse: rep, p_precision: pr || null }); Q.ouverteNum = null; toast('Réponse enregistrée.'); await lireQuestions(); rendreQuestions(); }
        catch (e) { toast(erreurTexte(e), 'erreur'); }
      });
    }
    var v = $('#ax-vue'); if (UI && UI.squelette) UI.squelette(v, 5);
    try { await lireQuestions(); } catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire les questions. ' + erreurTexte(e), reessayer: function () { ouvrirQuestions(reste, ctx); } }); return; }
    if (Q.ouverte) rendreQuestions();
  }

  // ================================================================== Plan de masse (rendu d'ImplantCAD, image privée) + validations
  var P = { ouverte: false, ctx: null, plan: [], zones: [], valid: {}, signaler: null, hall: '', url: '', hd: '', maj: '' };
  var CALQUES = [
    { id: 'evac', titre: 'Évacuation et secours', legende: '<b>Hachures rouges</b> : dégagements devant les issues de secours, laissés libres en permanence. <b>RIA, E, DE</b> : robinets d\'incendie, extincteurs et commandes de désenfumage du plan d\'évacuation Ainterexpo, chacun avec 1 m d\'accès libre. <b>Poste de secours</b> : hall B, angle est, accès services et secours dédié. <b>Sas sud</b> : réservé à l\'évacuation, fermé en exploitation.' },
    { id: 'flux', titre: 'Entrée et sortie du public', legende: '<b>Vert</b> : parcours d\'entrée (sas, contrôle des billets sur 3 files dont 1 pour les accréditations et les personnes à mobilité réduite, puis accueil et vestiaire). <b>Rouge</b> : parcours de sortie, séparé de l\'entrée pour que les flux ne se croisent pas. Agents de contrôle aux accès.' }
  ];
  var M = { on: {}, s: 1, x: 0, y: 0, nw: 0, nh: 0, min: 0.05, pts: {}, d0: 0, s0: 1 };
  async function lirePlan() {
    var c = api.client;
    var res = await Promise.all([c.rpc('ainterexpo_plan'), c.rpc('ainterexpo_zones'), c.from('validations_exploitation').select('*'),
      c.storage.from('ainterexpo').createSignedUrls(['plan/plan-de-masse.webp', 'plan/plan-de-masse-hd.webp', 'plan/calque-evac.webp', 'plan/calque-flux.webp'], 3600),
      c.storage.from('ainterexpo').list('plan', { limit: 10 })]);
    P.plan = res[0].error ? [] : (res[0].data || []); P.zones = res[1].error ? [] : (res[1].data || []);
    P.valid = {}; (res[2].data || []).forEach(function (v) { P.valid[v.cible_type + ':' + v.cible] = v; });
    var u = (res[3].data || []); if (!P.url) { P.url = u[0] && u[0].signedUrl || ''; P.hd = u[1] && u[1].signedUrl || ''; P.calques = { evac: u[2] && u[2].signedUrl || '', flux: u[3] && u[3].signedUrl || '' }; }
    var f = (res[4].data || []).filter(function (o) { return o.name === 'plan-de-masse.webp'; })[0]; P.maj = f ? (f.updated_at || f.created_at || '') : '';
  }
  function masseAppliquer() { var im = $('.ax-masse-plan'); if (im) im.style.transform = 'translate(' + M.x + 'px,' + M.y + 'px) scale(' + M.s + ')'; }
  function masseToutVoir() {
    var z = $('.ax-masse'); if (!z || !M.nw) return;
    var W = z.clientWidth, H = z.clientHeight; M.s = Math.min(W / M.nw, H / M.nh); M.min = M.s * 0.8;
    M.x = (W - M.nw * M.s) / 2; M.y = (H - M.nh * M.s) / 2; masseAppliquer();
  }
  function masseZoom(f, cx, cy) {
    var z = $('.ax-masse'); if (!z) return;
    if (cx == null) { cx = z.clientWidth / 2; cy = z.clientHeight / 2; }
    var ns = Math.max(M.min, Math.min(1.2, M.s * f)); f = ns / M.s;
    M.x = cx - (cx - M.x) * f; M.y = cy - (cy - M.y) * f; M.s = ns; masseAppliquer();
  }
  function lierMasse() {
    var z = $('.ax-masse'), im = z && z.querySelector('.ax-masse-fond'); if (!im) return;
    im.onload = function () { M.nw = im.naturalWidth; M.nh = im.naturalHeight; z.classList.add('pret'); masseToutVoir(); };
    if (im.complete && im.naturalWidth) im.onload();
    z.addEventListener('wheel', function (ev) { ev.preventDefault(); var r = z.getBoundingClientRect(); masseZoom(Math.exp(-ev.deltaY * 0.0015), ev.clientX - r.left, ev.clientY - r.top); }, { passive: false });
    z.addEventListener('dblclick', function (ev) { var r = z.getBoundingClientRect(); masseZoom(2, ev.clientX - r.left, ev.clientY - r.top); });
    z.addEventListener('pointerdown', function (ev) { z.setPointerCapture(ev.pointerId); M.pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY }; z.classList.add('tire');
      var k = Object.keys(M.pts); if (k.length === 2) { var a = M.pts[k[0]], b = M.pts[k[1]]; M.d0 = Math.hypot(a.x - b.x, a.y - b.y); M.s0 = M.s; } });
    z.addEventListener('pointermove', function (ev) {
      var p = M.pts[ev.pointerId]; if (!p) return;
      var k = Object.keys(M.pts);
      if (k.length === 1) { M.x += ev.clientX - p.x; M.y += ev.clientY - p.y; p.x = ev.clientX; p.y = ev.clientY; return masseAppliquer(); }
      p.x = ev.clientX; p.y = ev.clientY;
      var a = M.pts[k[0]], b = M.pts[k[1]], d = Math.hypot(a.x - b.x, a.y - b.y), r = z.getBoundingClientRect();
      if (M.d0) masseZoom(M.s0 * d / M.d0 / M.s, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
    });
    function fin(ev) { delete M.pts[ev.pointerId]; M.d0 = 0; if (!Object.keys(M.pts).length) z.classList.remove('tire'); }
    z.addEventListener('pointerup', fin); z.addEventListener('pointercancel', fin);
  }
  function ligneCible(type, cible, titre, detail, w, adm) {
    var v = P.valid[type + ':' + cible], k = type + ':' + cible;
    var h = '<div class="ax-cible" data-type="' + type + '" data-cible="' + esc(cible) + '"><div class="ax-cible-txt"><b>' + esc(titre) + '</b>' + (detail ? '<span>' + detail + '</span>' : '') + '</div>';
    h += '<div class="ax-cible-etat">' + (v ? (v.statut === 'ok' ? '<span class="ax-etat ax-vert"><span class="ax-pastille"></span>Validé</span>' : '<span class="ax-etat ax-rouge"><span class="ax-pastille"></span>Signalé</span>') : '<span class="ax-etat ax-orange"><span class="ax-pastille"></span>À vérifier</span>') + '</div>';
    if (v && v.statut === 'probleme') h += '<p class="ax-signal">' + esc(v.commentaire) + (v.traite_le ? ' <span>(traité le ' + date(v.traite_le) + ')</span>' : '') + '</p>';
    if (P.signaler === k) h += '<form data-ax-form="signal" class="ax-signal-form"><label>Ce qui ne va pas<textarea name="commentaire" rows="2" maxlength="2000" required></textarea></label><div class="ax-actions"><button class="ui-btn ui-btn-principal ui-btn-petit">Envoyer</button><button type="button" class="ui-btn ui-btn-petit" data-p="annuler">Annuler</button></div></form>';
    else h += '<div class="ax-actions">' + (w && (!v || v.statut !== 'ok') ? '<button class="ui-btn ui-btn-petit ui-btn-principal" data-p="ok">C\'est bon</button>' : '') +
      (w ? '<button class="ui-btn ui-btn-petit" data-p="signaler">Signaler</button>' : '') + (adm && v && v.statut === 'probleme' && !v.traite_le ? '<button class="ui-btn ui-btn-petit" data-p="traite">Traité</button>' : '') + '</div>';
    return h + '</div>';
  }
  function rendrePlan() {
    var z = $('#ax-vue'); if (!z) return;
    var adm = !!(P.ctx && P.ctx.admin), w = !!(P.ctx && P.ctx.ecriture) && !P.ctx.apercu;
    var halls = []; P.plan.forEach(function (e) { if (halls.indexOf(e.hall) < 0) halls.push(e.hall); });
    var cibles = P.plan.length + halls.length + P.zones.length, faites = Object.keys(P.valid).filter(function (k) { return P.valid[k].statut === 'ok'; }).length;
    var h = '<div class="titre-vue"><h1>Plan de masse</h1></div>' +
      '<p class="ax-aide ax-masse-intro">Vue d\'ensemble de ce que FLORE prévoit dans le parc : halls, stands, scènes, bars et circulations. Plan de travail' + (P.maj ? ', mis à jour le ' + date(P.maj) : '') + '. Molette ou pincement pour zoomer, glisser pour se déplacer.</p>';
    if (P.url && P.calques && (P.calques.evac || P.calques.flux)) h += '<div class="ax-masse-calques" role="group" aria-label="Afficher sur le plan">' + CALQUES.filter(function (k) { return P.calques[k.id]; }).map(function (k) { return '<button class="ax-calque-btn ax-cb-' + k.id + (M.on[k.id] ? ' actif' : '') + '" data-calque-btn="' + k.id + '" aria-pressed="' + (M.on[k.id] ? 'true' : 'false') + '"><span class="ax-cb-pastille"></span>' + k.titre + '</button>'; }).join('') + '</div>';
    if (P.url) h += '<div class="ax-masse-cadre"><div class="ax-masse' + (CALQUES.some(function (k) { return M.on[k.id]; }) ? ' calque-actif' : '') + '" tabindex="0" aria-label="Plan de masse, zoomable"><div class="ax-masse-plan"><img class="ax-masse-fond" src="' + esc(P.url) + '" alt="Plan de masse du festival FLORE à Ainterexpo" draggable="false">' +
      CALQUES.filter(function (k) { return P.calques && P.calques[k.id]; }).map(function (k) { return '<img class="ax-masse-calque' + (M.on[k.id] ? ' on' : '') + '" data-calque="' + k.id + '" src="' + esc(P.calques[k.id]) + '" alt="" draggable="false">'; }).join('') + '</div></div>' +
      '<div class="ax-masse-outils"><button class="ui-btn ui-btn-petit" data-m="moins" aria-label="Dézoomer">−</button><button class="ui-btn ui-btn-petit" data-m="plus" aria-label="Zoomer">+</button><button class="ui-btn ui-btn-petit" data-m="tout">Tout voir</button>' +
      (P.hd ? '<button type="button" class="ui-btn ui-btn-petit" data-m="hd">Haute définition</button>' : '') + '</div></div>' +
      '<div class="ax-masse-legendes">' + CALQUES.filter(function (k) { return M.on[k.id]; }).map(function (k) { return '<p class="ax-masse-legende ax-leg-' + k.id + '">' + k.legende + '</p>'; }).join('') + '</div>' +
      '<p class="ax-aide">Une remarque sur le plan ? Posez-la dans l\'onglet Questions.</p>';
    else h += '<div class="ax-vide">Le plan de masse n\'est pas encore disponible.</div>';
    if (P.plan.length) {
      h += '<details class="ax-masse-valid"><summary>Validation emplacement par emplacement <span>' + faites + ' / ' + cibles + '</span></summary>';
      if (halls.length > 1) h += '<div class="ax-puces">' + [''].concat(halls).map(function (x) { return '<button class="ax-puce' + (P.hall === x ? ' actif' : '') + '" data-hall="' + esc(x) + '">' + (x ? 'Hall ' + esc(x) : 'Tout') + '</button>'; }).join('') + '</div>';
    }
    halls.filter(function (x) { return !P.hall || x === P.hall; }).forEach(function (x) {
      var l = P.plan.filter(function (e) { return e.hall === x; });
      h += '<section class="ax-rayon"><h2>Hall ' + esc(x) + ' <span>' + l.length + '</span></h2>' + ligneCible('hall', x, 'Hall ' + x, 'ensemble du hall', w, adm);
      l.forEach(function (e) {
        var d = [e.type, e.largeur && e.profondeur ? String(e.largeur).replace('.', ',') + ' x ' + String(e.profondeur).replace('.', ',') + ' m' : '', e.kw ? String(e.kw).replace('.', ',') + ' kW' : '', e.eau ? 'eau' : ''].filter(Boolean).join(' · ');
        h += ligneCible('emplacement', e.num, e.num + (e.libelle ? ' · ' + e.libelle : '') + (e.enseigne ? ' · ' + e.enseigne : ''), esc(d), w, adm);
      });
      h += '</section>';
    });
    if (P.plan.length && P.zones.length && !P.hall) h += '<section class="ax-rayon"><h2>Zones <span>' + P.zones.length + '</span></h2>' + P.zones.map(function (zn) { return ligneCible('zone', zn.code, zn.libelle || zn.code, '', w, adm); }).join('') + '</section>';
    if (P.plan.length) h += '</details>';
    var ouv = $('.ax-masse-valid'), etaitOuvert = ouv && ouv.open;
    z.innerHTML = h; lierMasse();
    if (etaitOuvert) { var d2 = $('.ax-masse-valid'); if (d2) d2.open = true; }
  }
  var liePlan = false;
  async function ouvrirPlan(reste, ctx) {
    P.ctx = ctx || {}; P.ouverte = true; window.scrollTo(0, 0);
    $('#vue').innerHTML = '<div id="ax-vue" class="ax-vue ax-vue-p"></div>';
    if (!liePlan) {
      liePlan = true;
      document.addEventListener('click', async function (ev) {
        if (!P.ouverte) return;
        var cb = ev.target.closest('.ax-vue-p [data-calque-btn]');
        if (cb) { var id = cb.dataset.calqueBtn; M.on[id] = !M.on[id]; cb.classList.toggle('actif', M.on[id]); cb.setAttribute('aria-pressed', M.on[id] ? 'true' : 'false');
          var ci = $('.ax-masse-calque[data-calque=' + id + ']'); if (ci) ci.classList.toggle('on', M.on[id]);
          var zz = $('.ax-masse'); if (zz) zz.classList.toggle('calque-actif', CALQUES.some(function (k) { return M.on[k.id]; }));
          var lg = $('.ax-masse-legendes'); if (lg) lg.innerHTML = CALQUES.filter(function (k) { return M.on[k.id]; }).map(function (k) { return '<p class="ax-masse-legende ax-leg-' + k.id + '">' + k.legende + '</p>'; }).join('');
          return; }
        var mb = ev.target.closest('.ax-vue-p [data-m]');
        if (mb && mb.dataset.m === 'hd') {
          if (window.FLORE_UI && FLORE_UI.visionneuse) FLORE_UI.visionneuse.ouvrir({ titre: 'Plan de masse', elements: [{ titre: 'Plan de masse, haute définition', sous: 'Clic sur le plan pour zoomer', format: 'image/webp', nom: 'plan-de-masse-flore.webp', url: function () { return P.hd; } }] });
          else window.open(P.hd, '_blank', 'noopener');
          return;
        }
        if (mb) { if (mb.dataset.m === 'tout') masseToutVoir(); else masseZoom(mb.dataset.m === 'plus' ? 1.5 : 1 / 1.5); return; }
        var hb = ev.target.closest('.ax-vue-p [data-hall]'); if (hb) { P.hall = hb.dataset.hall; return rendrePlan(); }
        var b = ev.target.closest('.ax-vue-p [data-p]'); if (!b) return;
        var c = b.closest('[data-cible]'), type = c.dataset.type, cible = c.dataset.cible;
        try {
          if (b.dataset.p === 'signaler') { P.signaler = type + ':' + cible; rendrePlan(); var t = $('.ax-signal-form textarea'); if (t) t.focus(); return; }
          if (b.dataset.p === 'annuler') { P.signaler = null; return rendrePlan(); }
          if (b.dataset.p === 'ok') { b.disabled = true; await rpc('ainterexpo_valider', { p_cible_type: type, p_cible: cible, p_statut: 'ok', p_commentaire: null }); }
          if (b.dataset.p === 'traite') { var r = await api.client.from('validations_exploitation').update({ traite_le: new Date().toISOString(), traite_par: P.ctx.email }).eq('cible_type', type).eq('cible', cible); if (r.error) throw r.error; }
          await lirePlan(); rendrePlan();
        } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
      });
      document.addEventListener('submit', async function (ev) {
        var f = P.ouverte && ev.target.closest('.ax-vue-p form[data-ax-form=signal]'); if (!f) return;
        ev.preventDefault();
        var c = f.closest('[data-cible]'), txt = f.commentaire.value.trim();
        if (!txt) return toast('Dis ce qui ne va pas.', 'erreur');
        try { await rpc('ainterexpo_valider', { p_cible_type: c.dataset.type, p_cible: c.dataset.cible, p_statut: 'probleme', p_commentaire: txt }); P.signaler = null; toast('Signalement envoyé.'); await lirePlan(); rendrePlan(); }
        catch (e) { toast(erreurTexte(e), 'erreur'); }
      });
    }
    var v = $('#ax-vue'); if (UI && UI.squelette) UI.squelette(v, 6);
    try { await lirePlan(); } catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire le plan. ' + erreurTexte(e), reessayer: function () { ouvrirPlan(reste, ctx); } }); return; }
    if (P.ouverte) rendrePlan();
  }

  window.QG_AINTEREXPO_OPTIONS = { ouvrir: ouvrirOptions, quitter: quitterOptions, reinitialiser: function () { quitterOptions(); O.charge = false; O.articles = []; O.urls = {}; } };
  window.QG_AINTEREXPO_QUESTIONS = { ouvrir: ouvrirQuestions, quitter: function () { Q.ouverte = false; Q.ouverteNum = null; }, reinitialiser: function () { Q.ouverte = false; Q.liste = []; Q.theme = undefined; } };
  window.QG_AINTEREXPO_PLAN = { ouvrir: ouvrirPlan, quitter: function () { P.ouverte = false; P.signaler = null; }, reinitialiser: function () { P.ouverte = false; P.plan = []; P.url = ''; P.hd = ''; } };
})();
