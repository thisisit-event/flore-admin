// FLORE QG · Espace Ainterexpo : Options (catalogue du site), Questions, Plan de masse.
// Côté site (compte qui n'a que la rubrique ainterexpo) : tutoiement, prix « Ainterexpo pour FLORE (HT) », aucun prix exposant,
// aucun exposant, aucun partenaire. Côté admin complet : en plus, ancien prix barré, « Vu », marge, « Je valide », visibilité.
// Le site écrit seulement par les fonctions ainterexpo_* (journalisées) ; options_catalogue ne change qu'au clic « Je valide ».
// Version du 21/12/2026 (rendez-vous avec le site le 22/12) :
//   Options : une carte = un geste (écrire son prix puis Entrée, « Je confirme », « Pas proposé », glisser une photo),
//             « N sur M options réglées », rayons avec leur reste à faire, la saisie au clavier passe à la carte suivante.
//   Questions : sujets, une carte par question, réponse en un geste (C'est juste, Oui, Non, texte court), répondu en bas,
//               version imprimable pour le rendez-vous ; photo jointe quand la base le permet (migration en attente).
//   Plan de masse : dessiné à l'exécution depuis le plan CAD maître (ImplantCAD) lu en base, plus aucune image figée.
//               L'admin lit le CAD et en publie une copie filtrée (sans prix, sans noms de partenaires ni d'exposants)
//               que le site lit par ainterexpo_plan_cad() ; sans cette fonction, le site garde l'ancienne image.
// Aucune donnée réelle dans ce fichier : prix, questions, plan et noms viennent de la base.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // Texte affiché : espaces insécables du français avant ? : ; ! » € %, après «
  function tx(s) { return esc(s).replace(/ ([?:;!»%€])/g, ' $1').replace(/« /g, '« '); }
  var EUR = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function eur(n) { return n == null || n === '' ? '' : EUR.format(Number(n)).replace(/,00\s€/, ' €'); }
  function date(d) { return d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : ''; }
  function erreurTexte(e) {
    var m = (e && (e.message || e.error_description)) || '';
    if (/permission|42501|refus/i.test(m)) return 'Action non autorisée.';
    if (/fetch|network|Failed/i.test(m)) return 'Connexion impossible. Réessaie dans un instant.';
    return m && m.length < 160 && !/[{}_]{2}|violates|constraint|syntax/.test(m) ? m : 'L\'enregistrement n\'a pas abouti.';
  }
  function toast(m, type) { if (UI && UI.toast) UI.toast(m, { type: type }); }
  async function rpc(nom, args) { var r = await api.client.rpc(nom, args); if (r.error) throw r.error; return r.data; }
  function nombre(v) { var s = String(v == null ? '' : v).replace(/\s|€/g, '').replace(',', '.'); if (!s) return null; var n = Number(s); return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN; }
  function absente(e) { return /PGRST202|PGRST204|42883|42703|does not exist|schema cache|Could not find/i.test(((e && e.message) || '') + ' ' + ((e && e.code) || '')); }

  var UNITES = { piece: 'pièce', ml: 'mètre linéaire', m2: 'm²', forfait: 'forfait', jour: 'jour', heure: 'heure', quart_heure: 'quart d\'heure' };
  var UNITES_COURT = { piece: 'pièce', ml: 'ml', m2: 'm²', forfait: 'forfait', jour: 'jour', heure: 'heure', quart_heure: '1/4 h' };
  // Rayons : codes fixés par la base (12), libellés à l'écran dans l'ordre d'une visite technique
  var CATS = [['espaces', 'Halls, extérieurs et parkings'], ['electricite', 'Électricité'], ['eau', 'Eau, gaz et air comprimé'], ['froid', 'Froid'],
              ['cuisson', 'Cuisson et extraction'], ['structure', 'Stand, cloisons et signalétique'], ['sol_lumiere', 'Sol et éclairage de stand'], ['mobilier', 'Mobilier'],
              ['scene', 'Scène, gradins et accroches'], ['manutention', 'Manutention et levage'], ['personnel', 'Sécurité et personnel'], ['services', 'Services, réseau et déchets']];
  var CAT = {}; CATS.forEach(function (c) { CAT[c[0]] = c[1]; });
  var ICO = {
    electricite: '<path d="M13 3 6 13h5l-1 8 7-10h-5z"/>', eau: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
    froid: '<path d="M12 3v18M4.5 7.5l15 9M19.5 7.5l-15 9"/>', structure: '<path d="M4 20V5h16v15M4 12h16M12 5v15"/>',
    sol_lumiere: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v2h6v-2a6 6 0 0 0-3-11z"/>', mobilier: '<path d="M6 11V5h12v6M4 11h16v4H4zM6 15v5M18 15v5"/>',
    cuisson: '<path d="M4 10h16v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM8 6c0-1 1-1 1-2M12 6c0-1 1-1 1-2M16 6c0-1 1-1 1-2"/>',
    manutention: '<path d="M3 18h11V8H8l-3 5v5M14 12h3l3 4v2h-6M6 20a1.5 1.5 0 1 0 0-.1M17 20a1.5 1.5 0 1 0 0-.1"/>',
    espaces: '<path d="M3 20V9l9-5 9 5v11zM9 20v-6h6v6"/>', scene: '<path d="M3 13h18v3H3zM5 16v4M19 16v4M3 13l3-4h12l3 4"/>',
    personnel: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6"/>', services: '<path d="M4 7h16v12H4zM9 7V4h6v3"/>'
  };
  function picto(cat) { return '<svg class="ax-picto" viewBox="0 0 24 24" aria-hidden="true">' + (ICO[cat] || ICO.services) + '</svg>'; }
  var SVG_PHOTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/></svg>';

  // État d'une option : couleur ET libellé (jamais la couleur seule)
  function etat(a) {
    if (a.statut === 'pas_propose') return { cle: 'gris', lib: 'Pas proposé' };
    if (a.statut === 'confirme') return { cle: 'vert', lib: 'Confirmé' };
    if (a.statut === 'propose_ainterexpo') return a.cout_ht != null ? { cle: 'vert', lib: 'Confirmé' } : { cle: 'rouge', lib: 'À chiffrer' };
    if (a.cout_ht == null || a.statut === 'a_chiffrer') return { cle: 'rouge', lib: 'À chiffrer' };
    return { cle: 'orange', lib: 'Notre estimation' };
  }
  var PRIO = { rouge: 0, orange: 1, vert: 2, gris: 3 };
  function aFaire(a) { var c = etat(a).cle; return c === 'rouge' || c === 'orange'; }

  // ================================================================== Options
  var O = { ouverte: false, ctx: null, articles: [], catalogue: {}, reglages: null, journal: {}, urls: {}, qte: {}, filtre: null, cat: '', q: '',
            ouvert: {}, ajout: null, canal: null, charge: false, focusApres: null, attente: false };
  function admin() { return !!(O.ctx && O.ctx.admin); }
  function ecriture() { return !!(O.ctx && O.ctx.ecriture) && !(O.ctx && O.ctx.apercu); }
  function site() { return !admin(); }
  function aVoir(a, email) { var moi = email || (O.ctx && O.ctx.email); return !!(a.maj_par && a.maj_par.indexOf('@') > 0 && a.maj_par !== moi && (!a.vu_par_morgan_le || a.vu_par_morgan_le < a.maj_le)); }

  async function lireOptions() {
    var c = api.client;
    var r = await c.from('ainterexpo_articles').select('*').order('ordre').order('code');
    if (r.error) throw r.error;
    O.articles = r.data || [];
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
  var FILTRES = {
    a_faire: aFaire, rouge: function (a) { return etat(a).cle === 'rouge'; }, orange: function (a) { return etat(a).cle === 'orange'; },
    vert: function (a) { return etat(a).cle === 'vert'; }, gris: function (a) { return etat(a).cle === 'gris'; }, tous: function () { return true; },
    sans_photo: function (a) { return !a.photo_path && a.statut !== 'pas_propose'; }, tension: function (a) { return tension(a); },
    modifies: function (a) { return admin() ? aVoir(a) : a.maj_par === (O.ctx && O.ctx.email); }
  };
  function norm(s) { return UI && UI.normaliser ? UI.normaliser(s) : String(s || '').toLowerCase(); }
  function filtrer(sansRayon) {
    var q = norm(O.q), f = FILTRES[O.filtre] || FILTRES.tous;
    return O.articles.filter(function (a) {
      if (!sansRayon && O.cat && a.categorie !== O.cat) return false;
      if (!f(a)) return false;
      if (q && norm(a.libelle + ' ' + desc(a) + ' ' + (CAT[a.categorie] || '')).indexOf(q) < 0) return false;
      return true;
    }).sort(function (x, y) { return PRIO[etat(x).cle] - PRIO[etat(y).cle] || x.ordre - y.ordre || (x.code < y.code ? -1 : 1); });
  }

  function rendreOptions() {
    var z = $('#ax-vue'); if (!z) return;
    var tous = O.articles, n = { rouge: 0, orange: 0, vert: 0, gris: 0 };
    tous.forEach(function (a) { n[etat(a).cle]++; });
    var regles = n.vert + n.gris, total = tous.length, photos = tous.filter(function (a) { return a.photo_path; }).length;
    var nonVus = admin() ? tous.filter(function (a) { return aVoir(a); }).length : 0;
    var h = '<div class="titre-vue"><h1>Options</h1></div>';
    // Bilan : réglées sur le total, barre en 4 couleurs, chaque couleur est un filtre
    h += '<section class="ax-bilan" aria-label="Avancement">';
    h += '<div class="ax-bilan-haut"><p class="ax-bilan-chiffre"><b>' + regles + '</b> sur <b>' + total + '</b> options réglées</p>' +
         '<p class="ax-bilan-sous">' + n.vert + ' prix confirmés · ' + n.gris + ' pas proposées · ' + photos + ' photo' + (photos > 1 ? 's' : '') + (nonVus ? ' · <b class="ax-a-voir">' + nonVus + ' modification' + (nonVus > 1 ? 's' : '') + ' du site à voir</b>' : '') + '</p></div>';
    h += '<div class="ax-seg" aria-hidden="true">' + ['vert', 'gris', 'orange', 'rouge'].map(function (k) { return n[k] ? '<i class="ax-seg-' + k + '" style="flex:' + n[k] + '"></i>' : ''; }).join('') + '</div>';
    var L = [['a_faire', 'À faire', n.rouge + n.orange, ''], ['rouge', 'À chiffrer', n.rouge, 'rouge'], ['orange', 'Notre estimation', n.orange, 'orange'], ['vert', 'Confirmé', n.vert, 'vert'], ['gris', 'Pas proposé', n.gris, 'gris'], ['tous', 'Toutes', total, '']];
    if (O.articles.some(tension)) L.push(['tension', 'Quantité épuisée', O.articles.filter(tension).length, '']);
    L.push(['sans_photo', 'Sans photo', tous.filter(FILTRES.sans_photo).length, '']);
    if (nonVus || site()) L.push(['modifies', admin() ? 'Modifiées par le site' : 'Modifiées par toi', tous.filter(FILTRES.modifies).length, '']);
    h += '<div class="ax-filtres" role="group" aria-label="Filtrer les options">' + L.map(function (f) {
      return '<button type="button" class="ax-filtre' + (O.filtre === f[0] ? ' actif' : '') + '" aria-pressed="' + (O.filtre === f[0]) + '" data-filtre="' + f[0] + '">' +
        (f[3] ? '<span class="ax-pt ax-pt-' + f[3] + '"></span>' : '') + esc(f[1]) + ' <b>' + f[2] + '</b></button>'; }).join('') + '</div>';
    h += '<p class="ax-mode">' + (site()
      ? 'Une carte, un geste : écris ton prix hors taxes et appuie sur Entrée, ou « Je confirme » si notre estimation est juste, ou « Pas proposé ». Ajoute une photo de ton matériel quand tu peux : glisse-la sur la carte. Il te manque quelque chose ? « Ajouter une option » en bas de chaque rayon.'
      : 'Prix auxquels Ainterexpo facture FLORE, hors taxes. Le site remplit chaque carte ; rien ne change pour les exposants sans votre clic « Je valide ».') + '</p>';
    if (admin()) {
      var g = O.reglages;
      h += '<p class="ax-marge">' + (g ? 'Marge proposée sur les options exposants : <b>' + String(g.marge_pct).replace('.', ',') + ' %</b>, ' + (g.arrondi === 'centime' ? 'au centime' : 'arrondi à l\'euro supérieur') +
           ' <button type="button" class="ui-btn ui-btn-lien" data-ax="marge">Modifier</button>' : 'Réglage de la marge indisponible (15 % par défaut).') + '</p>';
    }
    h += '</section>';
    // Rayons : reste à faire de chaque rayon (selon la recherche, pas selon le rayon choisi)
    var vis = filtrer(true);
    h += '<nav class="ax-rayons" aria-label="Rayons"><button type="button" class="ax-rayon-btn' + (!O.cat ? ' actif' : '') + '" data-cat="" aria-pressed="' + !O.cat + '">Tous les rayons</button>' +
      CATS.filter(function (c) { return O.articles.some(function (a) { return a.categorie === c[0]; }); }).map(function (c) {
        var l = O.articles.filter(function (a) { return a.categorie === c[0]; }), rf = l.filter(aFaire).length, nv = vis.filter(function (a) { return a.categorie === c[0]; }).length;
        return '<button type="button" class="ax-rayon-btn' + (O.cat === c[0] ? ' actif' : '') + (nv ? '' : ' vide') + '" data-cat="' + c[0] + '" aria-pressed="' + (O.cat === c[0]) + '">' + esc(c[1]) +
          (rf ? ' <span class="ax-reste" title="' + rf + ' à faire">' + rf + '</span>' : ' <span class="ax-fini">fait</span>') + '</button>';
      }).join('') + '</nav>';
    h += '<div class="ax-barre-outils"><input class="ax-recherche" type="search" placeholder="Rechercher une option (ex. 32 A, moquette, nacelle)" aria-label="Rechercher une option" value="' + esc(O.q) + '"></div>';
    var liste = filtrer();
    if (!liste.length) h += '<div class="ax-vide">' + (O.filtre === 'a_faire' && !O.q ? (O.cat ? 'Tout est réglé dans ce rayon.' : 'Tout est réglé. Merci !') : 'Aucune option ne correspond.') +
      (O.filtre !== 'tous' ? ' <button type="button" class="ui-btn ui-btn-lien" data-filtre="tous">Voir toutes les options</button>' : '') + '</div>';
    CATS.forEach(function (c) {
      var l = liste.filter(function (a) { return a.categorie === c[0]; });
      var tout = O.articles.filter(function (a) { return a.categorie === c[0]; });
      if (!l.length && !(O.ajout === c[0])) return;
      var r = tout.filter(function (a) { return !aFaire(a); }).length;
      h += '<section class="ax-section" id="ax-r-' + c[0] + '"><h2>' + picto(c[0]) + esc(c[1]) + ' <span>' + r + ' sur ' + tout.length + ' réglées</span></h2><div class="ax-grille">' + l.map(carte).join('') +
        (ecriture() ? (O.ajout === c[0] ? formAjout(c[0]) : '<button type="button" class="ax-carte-ajout" data-ax="ajouter" data-rayon="' + c[0] + '"><span>+</span>Ajouter une option dans ce rayon</button>') : '') + '</div></section>';
    });
    if (ecriture() && O.ajout === '*') h += '<section class="ax-section">' + formAjout('') + '</section>';
    else if (ecriture()) h += '<p class="ax-fin"><button type="button" class="ui-btn" data-ax="ajouter" data-rayon="*">Ajouter une option qui n\'est dans aucun rayon</button></p>';
    var focus = document.activeElement, garde = focus && focus.classList && focus.classList.contains('ax-recherche');
    z.innerHTML = h;
    if (garde) { var rr = $('.ax-recherche'); if (rr) { rr.focus(); rr.setSelectionRange(rr.value.length, rr.value.length); } }
    if (O.focusApres != null) {
      var cartes = $$('#ax-vue .ax-carte'), i = O.focusApres; O.focusApres = null;
      for (var k = i; k < cartes.length; k++) { var inp = cartes[k].querySelector('input[name=prix]'); if (inp) { inp.focus(); inp.select(); cartes[k].scrollIntoView({ block: 'nearest' }); break; } }
    }
  }

  // Photo d'exemple (Wikimedia Commons) : chemin « articles/<code>/exemple-… », crédit noté en fin de description entre crochets ; caché dès que la photo est remplacée
  var RE_CREDIT = /\s*\[Photo d'exemple : ([^\]]+)\]\s*$/;
  function desc(a) { return String(a.description || '').replace(RE_CREDIT, ''); }
  function credit(a) { var m = /\/exemple-/.test(a.photo_path || '') && RE_CREDIT.exec(a.description || ''); return m ? m[1] : ''; }
  function photoZone(a, e) {
    var url = a.photo_path && O.urls[a.photo_path], w = ecriture(), cr = credit(a);
    if (url) return '<div class="ax-photo-zone a-photo"><button type="button" class="ax-photo" data-ax="photo-voir" aria-label="Voir la photo de ' + esc(a.libelle) + '"><img src="' + esc(url) + '" alt="' + esc(a.libelle) + '" loading="lazy"></button>' +
      (cr ? '<span class="ax-photo-exemple" title="Photo d\'exemple : ' + esc(cr) + '">Exemple</span>' : '') +
      (w ? '<label class="ax-photo-changer"><input type="file" accept="image/jpeg,image/png,image/webp" hidden>' + (cr && site() ? 'Mettre la tienne' : 'Changer') + '</label>' : '') + '</div>';
    if (w) return '<div class="ax-photo-zone"><label class="ax-photo-vide"><input type="file" accept="image/jpeg,image/png,image/webp" hidden>' + SVG_PHOTO +
      '<b>' + (site() ? 'Photo de ton matériel' : 'Ajouter une photo') + '</b><span>Clique ou glisse une photo ici</span></label></div>';
    return '<div class="ax-photo-zone"><div class="ax-photo-vide muet">' + picto(a.categorie) + '<span>Pas encore de photo</span></div></div>';
  }

  function formPrix(a, e) {
    var v = a.cout_ht != null ? String(Number(a.cout_ht)).replace('.', ',') : '', conf = e.cle === 'orange';
    return '<form class="ax-saisie" data-ax-form="prix" data-init="' + esc(v) + '" data-unite="' + esc(a.unite) + '" data-conf="' + (conf ? 1 : 0) + '">' +
      '<label class="ax-champ-prix"><span class="ax-sr">Prix HT en euros de ' + esc(a.libelle) + '</span><input name="prix" inputmode="decimal" autocomplete="off" enterkeyhint="next" placeholder="' + (site() ? 'Ton prix' : 'Prix') + '" value="' + esc(v) + '"><i>€ HT</i></label>' +
      '<label class="ax-champ-unite"><span class="ax-sr">Unité</span><select name="unite">' + Object.keys(UNITES).map(function (k) { return '<option value="' + k + '"' + (k === a.unite ? ' selected' : '') + '>par ' + UNITES[k] + '</option>'; }).join('') + '</select></label>' +
      '<button class="ui-btn ui-btn-principal ax-ok">' + (conf ? 'Je confirme' : 'Enregistrer') + '</button></form>';
  }

  function carte(a) {
    var e = etat(a), u = UNITES[a.unite] || a.unite, w = ecriture(), ouvert = !!O.ouvert[a.code];
    var h = '<article class="ax-carte ax-' + e.cle + (admin() && aVoir(a) ? ' ax-nouveau' : '') + '" data-code="' + esc(a.code) + '">' + photoZone(a, e);
    h += '<div class="ax-corps"><div class="ax-carte-tete"><span class="ax-pill ax-pill-' + e.cle + '">' + e.lib + '</span>' +
      (a.statut === 'propose_ainterexpo' ? '<span class="ax-tag">Ajoutée par Ainterexpo</span>' : '') +
      '</div>';
    h += '<h3><button type="button" class="ax-lien" data-ax="fiche">' + tx(a.libelle) + '</button></h3>';
    if (desc(a)) h += '<p class="ax-desc">' + tx(desc(a)) + '</p>';
    if (a.ce_qu_on_sait) h += '<p class="ax-sait">' + tx(a.ce_qu_on_sait) + '</p>';
    if (a.commentaire_ainterexpo) h += '<p class="ax-com"><b>Ainterexpo :</b> ' + tx(a.commentaire_ainterexpo) + '</p>';
    // Prix affiché
    var ancien = admin() && O.journal[a.code] && O.journal[a.code].avant && aVoir(a) && O.journal[a.code].avant !== String(a.cout_ht) ? '<s>' + eur(O.journal[a.code].avant) + '</s> ' : '';
    var formVisible = w && (e.cle === 'rouge' || e.cle === 'orange' || ouvert);
    if (a.cout_ht != null && !(formVisible && e.cle === 'rouge')) h += '<p class="ax-prix">' + ancien + '<b>' + eur(a.cout_ht) + '</b> HT <span>/ ' + esc(u) + '</span>' + (e.cle === 'orange' ? ' <em>estimation FLORE</em>' : '') + '</p>';
    else if (!formVisible) h += '<p class="ax-prix ax-sans-prix">' + (e.cle === 'gris' ? 'Pas proposé par Ainterexpo' : 'Prix à indiquer') + '</p>';
    if (formVisible) h += formPrix(a, e);
    if (STOCK[a.categorie] && a.statut !== 'pas_propose') h += blocQuantites(a);
    if (admin() && aVoir(a)) h += '<p class="ax-modif">Modifié par Ainterexpo le ' + date(a.maj_le) + '</p>';
    if (admin() && a.statut === 'a_confirmer' && a.source) h += '<p class="ax-source">Source : ' + tx(a.source) + '</p>';
    if (admin()) h += lienExposant(a);
    if (w) {
      var act = [];
      if (e.cle === 'rouge' || e.cle === 'orange') act.push('<button type="button" class="ax-act" data-ax="pas-propose">Pas proposé</button>');
      if (e.cle === 'vert' && !ouvert) act.push('<button type="button" class="ax-act" data-ax="ouvrir">Modifier le prix</button>');
      if (e.cle === 'gris' && !ouvert) act.push('<button type="button" class="ax-act" data-ax="ouvrir">Finalement, je le propose</button>');
      if (ouvert) act.push('<button type="button" class="ax-act" data-ax="fermer">Annuler</button>');
      act.push('<button type="button" class="ax-act" data-ax="fiche">' + (a.commentaire_ainterexpo || a.dimensions ? 'Précisions' : 'Ajouter une précision') + '</button>');
      if (admin() && aVoir(a)) act.push('<button type="button" class="ax-act ax-act-fort" data-ax="vu">Vu</button>');
      h += '<div class="ax-acts">' + act.join('') + '</div>';
    }
    return h + '</div></article>';
  }

  // Quantités : seulement pour le matériel. Deux sources qui se parlent : la quantité d'Ainterexpo (seul le site la remplit)
  // et ce que FLORE en fait (sa réserve, les demandes des exposants). Le reste est calculé par la base (ainterexpo_quantites).
  var STOCK = { eau: 1, froid: 1, structure: 1, sol_lumiere: 1, mobilier: 1, cuisson: 1, scene: 1, electricite: 1, manutention: 1 };
  function tension(a) { var x = O.qte[a.code]; return !!(x && STOCK[a.categorie] && a.statut !== 'pas_propose' && x.reste != null && x.reste <= 0 && (x.demande > 0 || x.reserve_flore > 0)); }
  function pas(act, lib, plus) {
    return '<button type="button" data-ax="' + act + '" aria-label="' + lib + '"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + (plus ? 'M4 8h8M8 4v8' : 'M4 8h8') + '"/></svg></button>';
  }
  function compteur(champ, val, lib, act) {
    return '<div class="ax-qte">' + pas(act + '-moins', 'Une de moins', false) +
      '<input data-ax-' + champ + ' inputmode="numeric" placeholder="?" value="' + (val == null ? '' : val) + '" aria-label="' + esc(lib) + '">' + pas(act + '-plus', 'Une de plus', true) + '</div>';
  }
  function blocQuantites(a) {
    var s = a.stock;
    if (site()) return '<div class="ax-qtes ax-qtes-site"><div class="ax-q-ligne"><span>Combien en as-tu ?</span>' +
      (ecriture() ? compteur('qte', s, 'Quantité disponible chez Ainterexpo : ' + a.libelle, 'qte') : '<b>' + (s == null ? 'à indiquer' : s) + '</b>') + '</div></div>';
    var x = O.qte[a.code] || { stock: s, reserve_flore: a.reserve_flore || 0, demande: 0, reste: s == null ? null : s - (a.reserve_flore || 0), articles_lies: a.option_code ? 1 : 0 };
    var lie = !!a.option_code, r = x.reserve_flore || 0;
    var h = '<div class="ax-qtes" role="group" aria-label="Quantités de ' + esc(a.libelle) + '">';
    h += '<div class="ax-q-ligne ax-q-site"><span>Chez Ainterexpo</span><b' + (s == null ? ' class="ax-q-vide"' : '') + ' title="Remplie par Ainterexpo">' + (s == null ? 'à indiquer' : s) + '</b></div>';
    h += '<div class="ax-q-ligne"><span>' + (lie ? 'Gardé par FLORE' : 'Pris par FLORE') + '</span>' + (ecriture() ? compteur('res', r, (lie ? 'Quantité gardée par FLORE : ' : 'Quantité prise par FLORE : ') + a.libelle, 'res') : '<b>' + r + '</b>') + '</div>';
    if (lie) h += '<div class="ax-q-ligne"><span>Demandé (exposants)</span><b>' + (x.demande || 0) + '</b></div>';
    var reste = x.reste, cle = reste == null ? 'inconnu' : reste < 0 ? 'depasse' : reste === 0 ? 'zero' : 'ok';
    var txt = reste == null ? (s == null ? 'en attente' : 'autres tailles en attente') : reste < 0 ? reste + ' (dépassé)' : reste === 0 ? '0, épuisé' : String(reste);
    h += '<div class="ax-q-ligne ax-q-reste ax-q-' + cle + '"><span>' + (lie ? 'Reste (exposants)' : 'Reste') + '</span><b>' + txt + '</b></div>';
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
    }, 700);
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
    }, 700);
  }

  // Côté admin : lien avec l'option vue par les exposants
  function lienExposant(a) {
    if (a.cout_ht == null || a.statut === 'pas_propose') return '';
    var p = prixPropose(a);
    if (a.option_code && O.catalogue[a.option_code]) {
      var o = O.catalogue[a.option_code], identique = Number(o.prix_ht) === p.prix;
      return '<div class="ax-expo" title="Option de l\'espace exposant : « ' + esc(o.libelle) + ' »' + (Number(a.option_part) !== 1 ? ' (coût x ' + String(a.option_part).replace('.', ',') + ')' : '') + '">' +
             '<div class="ax-expo-txt"><span>Prix exposant</span><b>' + (o.prix_ht != null ? eur(o.prix_ht) + ' HT' : 'pas encore fixé') + '</b></div>' +
             (identique ? '<span class="ax-ok-txt">À jour</span>' : '<button type="button" class="ui-btn ui-btn-marine ui-btn-petit" data-ax="valider">Passer à ' + eur(p.prix) + '</button>') + '</div>' + interrupteur(o);
    }
    var compat = catExpo(a.categorie) && ['forfait', 'jour', 'piece'].indexOf(a.unite) >= 0;
    return compat ? '<div class="ax-expo"><div class="ax-expo-txt"><span>Espace exposant</span><b class="ax-muet">pas proposée</b></div><button type="button" class="ui-btn ui-btn-petit" data-ax="proposer">Proposer</button></div>' : '';
  }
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
    var ok = await UI.confirmer(b, { texte: (vers ? 'Montrer' : 'Masquer') + ' « ' + o.libelle + ' » aux exposants ?',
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

  function formAjout(rayon) {
    return '<form class="ax-ajout" data-ax-form="ajout"><h3>Nouvelle option</h3>' +
      '<label class="ax-large">Nom<input name="libelle" required maxlength="200" placeholder="Ex. coffret 32 A triphasé, nacelle 12 m, moquette aiguilletée"></label>' +
      '<label>Rayon<select name="categorie">' + CATS.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === rayon ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></label>' +
      '<label>Prix HT<input name="prix" inputmode="decimal" placeholder="Ex. 45"></label>' +
      '<label>par<select name="unite">' + Object.keys(UNITES).map(function (k) { return '<option value="' + k + '">' + UNITES[k] + '</option>'; }).join('') + '</select></label>' +
      '<label class="ax-large">Précision (facultatif)<textarea name="description" maxlength="2000" rows="2" placeholder="Dimensions, ce qui est compris, délai…"></textarea></label>' +
      '<div class="ax-acts-form"><button class="ui-btn ui-btn-principal">Ajouter</button><button type="button" class="ui-btn" data-ax="annuler-ajout">Annuler</button></div></form>';
  }
  function article(code) { return O.articles.filter(function (a) { return a.code === code; })[0]; }
  async function majPrix(a, prix, unite, statut) {
    return rpc('ainterexpo_article_maj', { p_code: a.code, p_cout_ht: prix, p_unite: unite, p_stock: a.stock, p_dimensions: a.dimensions,
      p_commentaire: a.commentaire_ainterexpo, p_statut: statut || 'confirme', p_photo_path: null });
  }
  async function recharger() { try { await lireOptions(); } catch (e) { toast(erreurTexte(e), 'erreur'); } if (O.ouverte) rendreOptions(); majPastilles(); }
  function indexCarte(el) { return $$('#ax-vue .ax-carte').indexOf(el); }

  async function clicOptions(ev) {
    var b = ev.target.closest('[data-filtre],[data-cat],[data-ax]'); if (!b || b.tagName === 'FORM' || b.tagName === 'INPUT') return;
    if (b.dataset.filtre) { O.filtre = b.dataset.filtre; return rendreOptions(); }
    if (b.dataset.cat != null && !b.dataset.ax) { O.cat = O.cat === b.dataset.cat ? '' : b.dataset.cat; rendreOptions(); var t = $('.ax-rayons'); if (t && window.scrollY > t.offsetTop) window.scrollTo(0, t.offsetTop - 8); return; }
    var act = b.dataset.ax, carteEl = b.closest('[data-code]'), a = carteEl && article(carteEl.dataset.code);
    try {
      if (act === 'ajouter') { O.ajout = b.dataset.rayon || '*'; rendreOptions(); var i = $('.ax-ajout input'); if (i) i.focus(); return; }
      if (act === 'annuler-ajout') { O.ajout = null; return rendreOptions(); }
      if (act === 'ouvrir') { O.ouvert[a.code] = true; rendreOptions(); var p = $('[data-code="' + a.code + '"] input[name=prix]'); if (p) { p.focus(); p.select(); } return; }
      if (act === 'fermer') { delete O.ouvert[a.code]; return rendreOptions(); }
      if (act === 'res-plus' || act === 'res-moins') { var cr = carteEl.querySelector('[data-ax-res]'), r0 = (O.qte[a.code] && O.qte[a.code].reserve_flore) || 0; return changerReserve(a, Math.max(0, r0 + (act === 'res-plus' ? 1 : -1)), cr); }
      if (act === 'qte-plus' || act === 'qte-moins') { var champ = carteEl.querySelector('[data-ax-qte]'); return changerStock(a, Math.max(0, (a.stock || 0) + (act === 'qte-plus' ? 1 : -1)), champ); }
      if (act === 'fiche') return fiche(a);
      if (act === 'photo-voir') return voirPhoto(a);
      if (act === 'marge') return reglerMarge(b);
      if (act === 'pas-propose') {
        b.disabled = true; await majPrix(a, a.cout_ht, a.unite, 'pas_propose'); delete O.ouvert[a.code];
        toast('« ' + a.libelle + ' » : pas proposé par Ainterexpo.'); return recharger();
      }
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
        var el = f.closest('[data-code]'), a = article(el.dataset.code), unite = d.get('unite');
        if (prix == null) throw new Error('Indique le prix HT.');
        var idx = indexCarte(el);
        await majPrix(a, prix, unite, 'confirme');
        delete O.ouvert[a.code];
        toast('« ' + a.libelle + ' » : ' + eur(prix) + ' HT par ' + UNITES[unite] + ', confirmé.');
        O.focusApres = O.viaClavier ? idx : null;
      } else {
        var lib = String(d.get('libelle') || '').trim();
        await rpc('ainterexpo_article_ajouter', { p_categorie: d.get('categorie'), p_libelle: lib, p_cout_ht: prix, p_unite: d.get('unite'),
          p_stock: null, p_dimensions: null, p_commentaire: null, p_description: String(d.get('description') || '').trim() || null });
        O.ajout = null; toast('« ' + lib + ' » ajoutée.');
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

  function voirPhoto(a) {
    var url = a.photo_path && O.urls[a.photo_path]; if (!url) return fiche(a);
    var cr = credit(a), webp = /\.webp$/i.test(a.photo_path);
    if (UI && UI.visionneuse) UI.visionneuse.ouvrir({ titre: a.libelle, elements: [{ titre: a.libelle, sous: cr ? 'Photo d\'exemple : ' + cr : (CAT[a.categorie] || ''), format: webp ? 'image/webp' : 'image/jpeg', nom: a.code + (webp ? '.webp' : '.jpg'), url: function () { return url; } }] });
    else fiche(a);
  }

  // Fiche d'une option (panneau) : photo, dimensions, quantité, commentaire du site, « pas proposé », retrait d'une option du site
  function fiche(a) {
    var e = etat(a), w = ecriture();
    var el = document.createElement('div');
    el.className = 'ax-fiche';
    var url = a.photo_path && O.urls[a.photo_path];
    el.innerHTML = (url ? '<div class="ax-fiche-photo"><img src="' + esc(url) + '" alt="' + esc(a.libelle) + '"></div>' + (credit(a) ? '<p class="ax-credit">Photo d\'exemple : ' + esc(credit(a)) + '.' + (site() ? ' Remplace-la par celle de ton matériel quand tu peux.' : '') + '</p>' : '') : '') +
      (w ? '<label class="ax-depot" tabindex="0">' + SVG_PHOTO + '<span>Glisse une photo ici, ou <u>choisis un fichier</u></span><input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden></label>' : '') +
      '<p><span class="ax-pill ax-pill-' + e.cle + '">' + e.lib + '</span> · ' + esc(CAT[a.categorie] || a.categorie) + '</p>' +
      '<p class="ax-prix">' + (a.cout_ht != null ? '<b>' + eur(a.cout_ht) + '</b> HT / ' + esc(UNITES[a.unite] || a.unite) : 'Prix à indiquer') + '</p>' +
      (desc(a) ? '<p>' + tx(desc(a)) + '</p>' : '') +
      (a.ce_qu_on_sait ? '<p class="ax-aide">Ce qu\'on sait : ' + tx(a.ce_qu_on_sait) + '</p>' : '') +
      '<form class="ax-form-panneau" data-fiche="infos">' +
      '<label>Dimensions, modèle, couleur<input name="dimensions" maxlength="200" value="' + esc(a.dimensions || '') + '"' + (w ? '' : ' disabled') + '></label>' +
      '<label>Quantité disponible chez Ainterexpo' + (admin() ? ' (remplie par Ainterexpo)' : '') + '<input name="stock" inputmode="numeric" value="' + (a.stock == null ? '' : a.stock) + '"' + (w && site() ? '' : ' disabled') + '></label>' +
      '<label>' + (site() ? 'Ta précision (ce qui est compris, délai, conditions)' : 'Commentaire d\'Ainterexpo') + '<textarea name="commentaire" rows="3" maxlength="2000"' + (w ? '' : ' disabled') + '>' + esc(a.commentaire_ainterexpo || '') + '</textarea></label>' +
      (w ? '<button class="ui-btn ui-btn-principal">Enregistrer</button>' : '') + '</form>' +
      (w && a.statut !== 'pas_propose' ? '<p><button type="button" class="ui-btn ui-btn-lien" data-fiche="pas-propose">Ainterexpo ne propose pas cette option</button></p>' : '') +
      (w && a.statut === 'propose_ainterexpo' && !a.option_code ? '<p><button type="button" class="ui-btn ui-btn-danger ui-btn-petit" data-fiche="retirer">Supprimer cette option</button></p>' : '');
    UI.panneau.ouvrir({ titre: a.libelle, contenu: el });
    var form = el.querySelector('form');
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var s = String(form.stock.value || '').trim(), stock = s === '' ? null : parseInt(s, 10);
      if (s !== '' && (isNaN(stock) || stock < 0)) return toast('Quantité : un nombre entier.', 'erreur');
      try {
        await rpc('ainterexpo_article_infos', { p_code: a.code, p_stock: site() ? stock : a.stock, p_dimensions: form.dimensions.value.trim() || null, p_commentaire: form.commentaire.value.trim() || null, p_photo_path: null });
        toast('Fiche enregistrée.'); UI.panneau.fermer(); await recharger();
      } catch (e) { toast(erreurTexte(e), 'erreur'); }
    });
    el.addEventListener('click', async function (ev) {
      var b = ev.target.closest('button[data-fiche]'); if (!b) return;
      try {
        if (b.dataset.fiche === 'pas-propose') {
          if (!(await UI.confirmer(b, { texte: 'Marquer « ' + a.libelle + ' » comme non proposée ?', consequence: 'Elle passe en gris et compte comme réglée.', ok: 'Confirmer' }))) return;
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
  async function envoyerPhoto(a, f, zone, depuisCarte) {
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return toast('Photo au format JPEG, PNG ou WebP.', 'erreur');
    if (f.size > 20 * 1024 * 1024) return toast('Photo trop lourde (20 Mo au plus).', 'erreur');
    if (zone) { zone.classList.add('envoi'); var t = zone.querySelector('b,span'); if (t) t.textContent = 'Envoi de la photo…'; }
    try {
      var b = await reduire(f), chemin = 'articles/' + a.code + '/' + Date.now() + '.jpg';
      var u = await api.client.storage.from('ainterexpo').upload(chemin, b, { contentType: 'image/jpeg', upsert: false });
      if (u.error) throw u.error;
      await rpc('ainterexpo_article_infos', { p_code: a.code, p_stock: a.stock, p_dimensions: a.dimensions, p_commentaire: a.commentaire_ainterexpo, p_photo_path: chemin });
      toast('Photo ajoutée : ' + a.libelle + '.'); if (!depuisCarte) UI.panneau.fermer(); await recharger();
    } catch (e) { if (zone) zone.classList.remove('envoi'); toast(erreurTexte(e), 'erreur'); recharger(); }
  }

  // Le temps réel ne réécrit pas la page pendant une saisie : il attend que le champ soit quitté
  function occupe() { var el = document.activeElement; return !!(el && el.closest && el.closest('#ax-vue form, .ui-panneau form') && /INPUT|TEXTAREA|SELECT/.test(el.tagName)); }
  function ecouterOptions() {
    if (O.canal || !api.client.channel) return;
    O.canal = api.client.channel('ax-options').on('postgres_changes', { event: '*', schema: 'public', table: 'ainterexpo_articles' }, function () {
      clearTimeout(O.t); O.t = setTimeout(function tenter() { if (!O.ouverte) return; if (occupe() || O.ajout) { O.t = setTimeout(tenter, 2500); return; } recharger(); }, 500);
    }).subscribe();
  }

  var lieOptions = false;
  function lierOptions() {
    if (lieOptions) return; lieOptions = true;
    document.addEventListener('click', function (ev) { if (O.ouverte && ev.target.closest('#ax-vue')) clicOptions(ev); });
    document.addEventListener('submit', function (ev) { if (O.ouverte && ev.target.closest('#ax-vue')) soumettreOptions(ev); });
    document.addEventListener('keydown', function (ev) { if (O.ouverte && ev.key === 'Enter' && ev.target.closest && ev.target.closest('#ax-vue .ax-saisie')) O.viaClavier = true; }, true);
    document.addEventListener('pointerdown', function () { O.viaClavier = false; }, true);
    document.addEventListener('input', function (ev) {
      if (!O.ouverte) return;
      var f = ev.target.closest && ev.target.closest('#ax-vue .ax-saisie');
      if (f && f.dataset.conf === '1') { var b = f.querySelector('.ax-ok'), pr = f.querySelector('input[name=prix]'), un = f.querySelector('select'); b.textContent = (pr.value.trim() === f.dataset.init && un.value === f.dataset.unite) ? 'Je confirme' : 'Enregistrer'; }
      if (ev.target.classList.contains('ax-recherche')) { O.q = ev.target.value; clearTimeout(O.tq); O.tq = setTimeout(rendreOptions, 160); }
    });
    document.addEventListener('change', function (ev) {
      if (!O.ouverte) return;
      var f = ev.target.closest && ev.target.closest('#ax-vue .ax-saisie');
      if (f && f.dataset.conf === '1' && ev.target.tagName === 'SELECT') { var b = f.querySelector('.ax-ok'); b.textContent = ev.target.value === f.dataset.unite && f.querySelector('input[name=prix]').value.trim() === f.dataset.init ? 'Je confirme' : 'Enregistrer'; }
      var q = ev.target.closest('#ax-vue [data-ax-qte]');
      if (q) { var aq = article(q.closest('[data-code]').dataset.code), v = q.value.trim(); if (aq) changerStock(aq, v === '' ? null : Number(v.replace(',', '.')), q); }
      var rs = ev.target.closest('#ax-vue [data-ax-res]');
      if (rs) { var ar = article(rs.closest('[data-code]').dataset.code), vr = rs.value.trim(); if (ar) changerReserve(ar, vr === '' ? 0 : Number(vr.replace(',', '.')), rs); }
      var inp = ev.target.closest('#ax-vue .ax-photo-zone input[type=file]');
      if (inp && inp.files[0]) { var ap = article(inp.closest('[data-code]').dataset.code); if (ap) envoyerPhoto(ap, inp.files[0], inp.closest('label'), true); }
    });
    ['dragover', 'dragenter'].forEach(function (ty) { document.addEventListener(ty, function (ev) {
      var zz = O.ouverte && ecriture() && ev.target.closest && ev.target.closest('#ax-vue .ax-photo-zone'); if (!zz) return; ev.preventDefault(); zz.classList.add('survol'); }); });
    document.addEventListener('dragleave', function (ev) { var zz = ev.target.closest && ev.target.closest('.ax-photo-zone'); if (zz && !zz.contains(ev.relatedTarget)) zz.classList.remove('survol'); });
    document.addEventListener('drop', function (ev) {
      var zz = O.ouverte && ecriture() && ev.target.closest && ev.target.closest('#ax-vue .ax-photo-zone'); if (!zz) return; ev.preventDefault(); zz.classList.remove('survol');
      var f = ev.dataTransfer.files[0], a = article(zz.closest('[data-code]').dataset.code);
      if (f && a) envoyerPhoto(a, f, zz.querySelector('label') || zz, true);
    });
  }
  async function ouvrirOptions(reste, ctx) {
    O.ctx = ctx || {}; O.ouverte = true; window.scrollTo(0, 0);
    if (O.filtre == null) O.filtre = site() ? 'a_faire' : 'tous';
    $('#vue').innerHTML = '<div id="ax-vue" class="ax-vue ax-vue-o"></div>';
    var v = $('#ax-vue');
    lierOptions();
    if (O.charge) { rendreOptions(); recharger(); ecouterOptions(); return; }
    if (UI && UI.squelette) UI.squelette(v, 6); else v.textContent = 'Chargement…';
    try { await lireOptions(); }
    catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire les options. ' + erreurTexte(e), reessayer: function () { ouvrirOptions(reste, ctx); } }); return; }
    if (!O.ouverte) return;
    rendreOptions(); ecouterOptions();
  }
  function quitterOptions() { O.ouverte = false; O.ouvert = {}; O.ajout = null; if (O.canal) { api.client.removeChannel(O.canal); O.canal = null; } }

  // ================================================================== Questions
  var Q = { ouverte: false, ctx: null, liste: [], theme: undefined, modif: {}, v2: false, urls: {}, voirRepondues: {} };
  // Sujets dans l'ordre d'une visite du site : contrat d'abord, la technique ensuite, le jour J à la fin
  var ORDRE_QT = ['Contrat et assurance', 'Accès du public et horaires', 'Électricité et wifi', 'Eau et sanitaires', 'Cuisson et gaz', 'Sécurité incendie',
                  'Matériaux et M1', 'Froid', 'Scène, structure et mobilier', 'Montage et démontage', 'Parking et livraisons', 'Déchets et nettoyage',
                  'Documents des exposants', 'À toi'];
  function themesQ() {
    var l = []; Q.liste.forEach(function (x) { if (l.indexOf(x.theme) < 0) l.push(x.theme); });
    return l.sort(function (a, b) { var ia = ORDRE_QT.indexOf(a), ib = ORDRE_QT.indexOf(b); return (ia < 0 ? 50 : ia) - (ib < 0 ? 50 : ib); });
  }
  var REPL = { ok: 'C\'est juste', corrige: 'Correction', repond: 'Réponse', pas_propose: 'Pas proposé', ne_sait_pas: 'Ne sait pas encore' };
  function adQ() { return !!(Q.ctx && Q.ctx.admin); }
  function wQ() { return !!(Q.ctx && Q.ctx.ecriture) && !Q.ctx.apercu; }
  function nouvelleRep(x) { return adQ() && x.reponse && x.repondu_par && x.repondu_par !== (Q.ctx && Q.ctx.email) && (!x.vu_par_morgan_le || x.vu_par_morgan_le < x.repondu_le); }
  // Une question fermée (oui ou non) reçoit deux boutons ; une question ouverte (combien, quel, où…) seulement le champ
  // Question fermée (Oui / Non) : aucun mot interrogatif ouvert, aucune alternative « A ou B » ; les autres se répondent en texte
  var OUVERTS = ['combien', 'quel', 'quelle', 'quels', 'quelles', 'lequel', 'laquelle', 'lesquels', 'lesquelles', 'qui', 'où', 'quand', 'comment',
                 'pourquoi', 'quoi', 'horaires', 'distance', 'peux-tu', 'envoie', 'envoyer', 'écris', 'conditions', 'règles'];
  function fermee(x) {
    var s = ' ' + String(x.question || '').toLowerCase().replace(/\u2019/g, "'") + ' ';
    if (/ ou |qu'|quantit|intitul/.test(s)) return false;
    return !s.split(/[^a-zàâäçéèêëîïôöûùüÿœ-]+/).some(function (m) { return OUVERTS.indexOf(m) >= 0; });
  }
  async function lireQuestions() {
    var r = await api.client.from('questions_site').select('*').order('ordre').order('num'); if (r.error) throw r.error;
    Q.liste = r.data || []; Q.v2 = Q.liste.length ? Object.prototype.hasOwnProperty.call(Q.liste[0], 'piece_path') : false;
    var ch = Q.liste.map(function (x) { return x.piece_path; }).filter(function (p) { return p && !Q.urls[p]; });
    if (ch.length) { var s = await api.client.storage.from('ainterexpo').createSignedUrls(ch, 3600); (s.data || []).forEach(function (x) { if (x.signedUrl) Q.urls[x.path] = x.signedUrl; }); }
  }
  function carteQ(x) {
    var w = wQ(), nouv = nouvelleRep(x), modif = !!Q.modif[x.num], rep = !!x.reponse;
    var h = '<article class="ax-qc' + (rep && !modif ? ' repondu' : '') + (nouv ? ' ax-nouveau' : '') + '" data-num="' + x.num + '" id="ax-q-' + x.num + '">';
    h += '<div class="ax-qc-tete"><span class="ax-qnum">n° ' + x.num + '</span>' + (rep ? '<span class="ax-pill ax-pill-vert">Répondue</span>' : '<span class="ax-pill ax-pill-rouge">À répondre</span>') +
      (nouv ? '<span class="ax-pill ax-pill-lime">Nouvelle réponse</span>' : '') + '</div>';
    h += '<p class="ax-q">' + tx(x.question) + '</p>';
    if (x.ce_qu_on_sait) h += '<div class="ax-sait-q"><span>Ce qu\'on sait</span><p>' + tx(x.ce_qu_on_sait) + '</p></div>';
    if (rep && !modif) {
      var oui = x.reponse === 'repond' && /^(oui|non)\b/i.test(x['precision'] || '');
      h += '<div class="ax-rep"><b>' + (oui ? esc((x['precision'] || '').split(/[\s.,;:]/)[0]) : esc(REPL[x.reponse] || x.reponse)) + '</b>' +
        (x['precision'] && !(oui && /^(oui|non)$/i.test(x['precision'].trim())) ? '<p>' + tx(oui ? x['precision'].replace(/^(oui|non)\s*[,.:;]?\s*/i, '') : x['precision']).replace(/\n/g, '<br>') + '</p>' : '') +
        '<span class="ax-rep-meta">' + date(x.repondu_le) + (adQ() && x.repondu_par ? ' · ' + esc(x.repondu_par === (Q.ctx && Q.ctx.email) ? 'noté par vous' : 'par le site') : '') + '</span></div>';
      if (x.piece_path && Q.urls[x.piece_path]) h += '<button type="button" class="ax-qpiece" data-q="piece-voir"><img src="' + esc(Q.urls[x.piece_path]) + '" alt="Photo jointe"><span>Photo jointe</span></button>';
      h += '<div class="ax-acts">' + (w ? '<button type="button" class="ax-act" data-q="modifier">Modifier la réponse</button>' : '') + (nouv ? '<button type="button" class="ax-act ax-act-fort" data-q="vu">Vu</button>' : '') + '</div>';
    } else if (w) {
      var gestes = [];
      if (x.ce_qu_on_sait) gestes.push('<button type="button" class="ui-btn ui-btn-principal" data-q="ok">C\'est juste</button>');
      if (fermee(x)) { gestes.push('<button type="button" class="ax-geste" data-q="oui">Oui</button>'); gestes.push('<button type="button" class="ax-geste" data-q="non">Non</button>'); }
      gestes.push('<button type="button" class="ax-geste ax-geste-doux" data-q="ne_sait_pas">' + (adQ() ? 'Il ne sait pas encore' : 'Je ne sais pas encore') + '</button>');
      h += '<div class="ax-gestes">' + gestes.join('') + '</div>';
      h += '<form class="ax-qform" data-ax-form="question"><label class="ax-sr" for="ax-qr-' + x.num + '">Réponse à la question ' + x.num + '</label>' +
        '<textarea id="ax-qr-' + x.num + '" name="precision" rows="1" maxlength="4000" placeholder="' + (adQ() ? 'Noter la réponse du site' : (x.ce_qu_on_sait ? 'Ou corrige ici, en quelques mots' : 'Ta réponse, en quelques mots')) + '">' + esc(modif ? (x['precision'] || '') : '') + '</textarea>' +
        '<button class="ui-btn ' + (x.ce_qu_on_sait && !rep ? 'ui-btn-marine' : 'ui-btn-principal') + '">Envoyer</button>' +
        (Q.v2 ? '<label class="ax-qphoto" title="Joindre une photo"><input type="file" accept="image/jpeg,image/png,image/webp" hidden>' + SVG_PHOTO + '<span>Photo</span></label>' : '') +
        (modif ? '<button type="button" class="ax-act" data-q="annuler">Annuler</button>' : '') + '</form>';
      if (x.piece_path && Q.urls[x.piece_path]) h += '<button type="button" class="ax-qpiece" data-q="piece-voir"><img src="' + esc(Q.urls[x.piece_path]) + '" alt="Photo jointe"><span>Photo jointe</span></button>';
    }
    return h + '</article>';
  }
  function rendreQuestions() {
    var z = $('#ax-vue'); if (!z) return;
    var adm = adQ(), faites = Q.liste.filter(function (x) { return x.reponse; }).length, tot = Q.liste.length;
    var nouv = Q.liste.filter(nouvelleRep).length;
    var h = '<div class="titre-vue"><h1>Questions</h1>' + (adm && tot ? '<button type="button" class="ui-btn" data-q-glob="imprimer">Imprimer pour le rendez-vous</button>' : '') + '</div>';
    h += '<section class="ax-bilan" aria-label="Avancement"><div class="ax-bilan-haut"><p class="ax-bilan-chiffre"><b>' + faites + '</b> sur <b>' + tot + '</b> questions répondues</p>' +
      (nouv ? '<p class="ax-bilan-sous"><b class="ax-a-voir">' + nouv + ' nouvelle' + (nouv > 1 ? 's' : '') + ' réponse' + (nouv > 1 ? 's' : '') + ' du site</b></p>' : '') + '</div>' +
      '<div class="ax-seg" aria-hidden="true">' + (faites ? '<i class="ax-seg-vert" style="flex:' + faites + '"></i>' : '') + (tot - faites ? '<i class="ax-seg-rouge" style="flex:' + (tot - faites) + '"></i>' : '') + '</div>' +
      '<p class="ax-mode">' + (adm ? 'Les réponses du site arrivent ici en direct. Pendant le rendez-vous, vous pouvez noter ses réponses vous-même : elles sont marquées « noté par vous ».'
        : 'Une question, une carte. Si ce qu\'on sait est juste : « C\'est juste ». Sinon un clic sur Oui ou Non, ou quelques mots puis Entrée. Ce qui est répondu passe en bas.') + '</p></section>';
    if (!tot) { z.innerHTML = h + '<div class="ax-vide">Aucune question pour l\'instant.</div>'; return; }
    var themes = themesQ();
    if (Q.theme === undefined) { var t0 = themes.filter(function (t) { return Q.liste.some(function (x) { return x.theme === t && !x.reponse; }); })[0]; Q.theme = t0 || null; }
    if (Q.theme && themes.indexOf(Q.theme) < 0) Q.theme = null;
    function tuile(id, nom, l) {
      var r = l.filter(function (x) { return x.reponse; }).length, o = l.length - r, sel = (Q.theme || '') === id, nv = l.filter(nouvelleRep).length;
      return '<button type="button" class="ax-sujet' + (sel ? ' sel' : '') + (o ? '' : ' fini') + '" aria-pressed="' + sel + '" data-ax-theme="' + esc(id) + '">' +
        '<b>' + esc(nom) + '</b><span>' + (o ? '<em>' + o + '</em> à répondre' : 'Tout est répondu') + (nv ? ' · ' + nv + ' nouvelle' + (nv > 1 ? 's' : '') : '') + '</span>' +
        '<i class="ax-sujet-b"><i style="width:' + (l.length ? Math.round(r / l.length * 100) : 0) + '%"></i></i></button>';
    }
    h += '<nav class="ax-sujets" aria-label="Sujets">' + themes.map(function (t) { return tuile(t, t, Q.liste.filter(function (x) { return x.theme === t; })); }).join('') + tuile('', 'Tous les sujets', Q.liste) + '</nav>';
    (Q.theme ? [Q.theme] : themes).forEach(function (t) {
      var l = Q.liste.filter(function (x) { return x.theme === t; });
      var nouvelles = l.filter(nouvelleRep), ouvertes = l.filter(function (x) { return !x.reponse || Q.modif[x.num]; }), faitesT = l.filter(function (x) { return x.reponse && !Q.modif[x.num] && !nouvelleRep(x); });
      h += '<section class="ax-section ax-section-q"><h2>' + esc(t) + ' <span>' + (l.length - ouvertes.length) + ' sur ' + l.length + ' répondues</span></h2>';
      if (nouvelles.length) h += '<div class="ax-qliste">' + nouvelles.map(carteQ).join('') + '</div>';
      if (ouvertes.length) h += '<div class="ax-qliste">' + ouvertes.map(carteQ).join('') + '</div>';
      else if (!nouvelles.length) h += '<p class="ax-vide ax-vide-petit">Tout est répondu dans ce sujet.</p>';
      if (faitesT.length) {
        var ouv = Q.voirRepondues[t] != null ? Q.voirRepondues[t] : adm;
        h += '<details class="ax-repondues" data-theme="' + esc(t) + '"' + (ouv ? ' open' : '') + '><summary>Répondues <b>' + faitesT.length + '</b></summary><div class="ax-qliste">' + faitesT.map(carteQ).join('') + '</div></details>';
      }
      h += '</section>';
    });
    h += impressionQ();
    var actif = document.activeElement, idActif = actif && actif.id && actif.id.indexOf('ax-qr-') === 0 ? actif.id : null, val = idActif ? actif.value : '';
    z.innerHTML = h;
    if (idActif) { var re = document.getElementById(idActif); if (re) { re.value = val; re.focus(); } }
    $$('#ax-vue .ax-qform textarea').forEach(grandir);
  }
  function grandir(t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 240) + 'px'; }
  // Version papier : toutes les questions sans réponse, par sujet, avec des lignes pour noter
  function impressionQ() {
    var h = '<div class="ax-impression" aria-hidden="true"><h1>FLORE · Questions pour Ainterexpo</h1><p>Rendez-vous du ' + new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' +
      Q.liste.filter(function (x) { return !x.reponse; }).length + ' questions ouvertes</p>';
    themesQ().forEach(function (t) {
      var l = Q.liste.filter(function (x) { return x.theme === t && !x.reponse; }); if (!l.length) return;
      h += '<h2>' + esc(t) + '</h2>' + l.map(function (x) { return '<div class="ax-imp-q"><p><b>' + x.num + '.</b> ' + tx(x.question) + '</p>' + (x.ce_qu_on_sait ? '<p class="ax-imp-sait">Ce qu\'on sait : ' + tx(x.ce_qu_on_sait) + '</p>' : '') + '<div class="ax-imp-lignes"><i></i><i></i></div></div>'; }).join('');
    });
    return h + '</div>';
  }
  async function repondre(num, rep, pr, b) {
    if (b) b.disabled = true;
    await rpc('ainterexpo_question_repondre', { p_num: num, p_reponse: rep, p_precision: pr || null });
    delete Q.modif[num]; toast('Réponse enregistrée.');
    await lireQuestions(); rendreQuestions(); majPastilles();
    var suivante = $('#ax-vue .ax-qc:not(.repondu) textarea'); if (suivante && O.viaClavierQ) suivante.focus();
  }
  async function joindrePiece(num, f, label) {
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return toast('Photo au format JPEG, PNG ou WebP.', 'erreur');
    label.classList.add('envoi');
    try {
      var b = await reduire(f), chemin = 'questions/' + num + '/' + Date.now() + '.jpg';
      var u = await api.client.storage.from('ainterexpo').upload(chemin, b, { contentType: 'image/jpeg', upsert: false }); if (u.error) throw u.error;
      await rpc('ainterexpo_question_piece', { p_num: num, p_chemin: chemin });
      toast('Photo jointe à la question ' + num + '.'); await lireQuestions(); rendreQuestions();
    } catch (e) { label.classList.remove('envoi'); toast(erreurTexte(e), 'erreur'); }
  }
  var lieQuestions = false;
  async function ouvrirQuestions(reste, ctx) {
    Q.ctx = ctx || {}; Q.ouverte = true; window.scrollTo(0, 0);
    $('#vue').innerHTML = '<div id="ax-vue" class="ax-vue ax-vue-q"></div>';
    if (!lieQuestions) {
      lieQuestions = true;
      document.addEventListener('click', async function (ev) {
        if (!Q.ouverte) return;
        var g = ev.target.closest('.ax-vue-q [data-q-glob]');
        if (g) { document.body.classList.add('ax-imprime'); window.print(); setTimeout(function () { document.body.classList.remove('ax-imprime'); }, 500); return; }
        var th = ev.target.closest('.ax-vue-q [data-ax-theme]');
        if (th) { Q.theme = th.dataset.axTheme || null; Q.modif = {}; rendreQuestions(); var s = $('.ax-vue-q .ax-section'); if (s && s.getBoundingClientRect().top < 0) s.scrollIntoView({ block: 'start' }); return; }
        var b = ev.target.closest('.ax-vue-q [data-q]'); if (!b) return;
        var carteEl = b.closest('[data-num]'), num = Number(carteEl.dataset.num), x = Q.liste.filter(function (y) { return y.num === num; })[0];
        var texte = (carteEl.querySelector('textarea') || {}).value; texte = String(texte || '').trim();
        try {
          if (b.dataset.q === 'modifier') { Q.modif[num] = true; rendreQuestions(); var t = document.getElementById('ax-qr-' + num); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } return; }
          if (b.dataset.q === 'annuler') { delete Q.modif[num]; return rendreQuestions(); }
          if (b.dataset.q === 'piece-voir') { var u = Q.urls[x.piece_path]; if (u && UI.visionneuse) UI.visionneuse.ouvrir({ titre: 'Question ' + num, elements: [{ titre: 'Photo jointe', sous: x.question.slice(0, 80), format: 'image/jpeg', nom: 'question-' + num + '.jpg', url: function () { return u; } }] }); return; }
          if (b.dataset.q === 'ok') return repondre(num, 'ok', texte, b);
          if (b.dataset.q === 'oui' || b.dataset.q === 'non') return repondre(num, 'repond', (b.dataset.q === 'oui' ? 'Oui' : 'Non') + (texte ? ', ' + texte : ''), b);
          if (b.dataset.q === 'ne_sait_pas') return repondre(num, 'ne_sait_pas', texte, b);
          if (b.dataset.q === 'vu') { var r = await api.client.from('questions_site').update({ vu_par_morgan_le: new Date().toISOString() }).eq('num', num); if (r.error) throw r.error; await lireQuestions(); rendreQuestions(); majPastilles(); }
        } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
      });
      document.addEventListener('toggle', function (ev) { var d = ev.target; if (Q.ouverte && d.classList && d.classList.contains('ax-repondues')) Q.voirRepondues[d.dataset.theme] = d.open; }, true);
      document.addEventListener('input', function (ev) { if (Q.ouverte && ev.target.closest && ev.target.closest('.ax-vue-q .ax-qform') && ev.target.tagName === 'TEXTAREA') grandir(ev.target); });
      document.addEventListener('keydown', function (ev) {
        if (!Q.ouverte || ev.key !== 'Enter' || ev.shiftKey || !(ev.target.closest && ev.target.closest('.ax-vue-q .ax-qform'))) return;
        ev.preventDefault(); O.viaClavierQ = true; ev.target.closest('form').requestSubmit();
      });
      document.addEventListener('pointerdown', function () { O.viaClavierQ = false; }, true);
      document.addEventListener('change', function (ev) {
        var inp = Q.ouverte && ev.target.closest && ev.target.closest('.ax-vue-q .ax-qphoto input'); if (!inp || !inp.files[0]) return;
        joindrePiece(Number(inp.closest('[data-num]').dataset.num), inp.files[0], inp.closest('label'));
      });
      document.addEventListener('submit', async function (ev) {
        var f = Q.ouverte && ev.target.closest('.ax-vue-q form[data-ax-form=question]'); if (!f) return;
        ev.preventDefault();
        var num = Number(f.closest('[data-num]').dataset.num), x = Q.liste.filter(function (y) { return y.num === num; })[0];
        var pr = String(new FormData(f).get('precision') || '').trim();
        if (!pr) return toast(x && x.ce_qu_on_sait ? 'Écris ta correction, ou clique « C\'est juste ».' : 'Écris ta réponse en quelques mots.', 'erreur');
        try { await repondre(num, x && x.ce_qu_on_sait ? 'corrige' : 'repond', pr, f.querySelector('button')); }
        catch (e) { var bt = f.querySelector('button'); if (bt) bt.disabled = false; toast(erreurTexte(e), 'erreur'); }
      });
    }
    var v = $('#ax-vue'); if (UI && UI.squelette) UI.squelette(v, 5);
    try { await lireQuestions(); } catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire les questions. ' + erreurTexte(e), reessayer: function () { ouvrirQuestions(reste, ctx); } }); return; }
    if (Q.ouverte) rendreQuestions();
    if (!Q.canal && api.client.channel) Q.canal = api.client.channel('ax-questions').on('postgres_changes', { event: '*', schema: 'public', table: 'questions_site' }, function () {
      clearTimeout(Q.t); Q.t = setTimeout(async function tenter() { if (!Q.ouverte) return; if (occupe()) { Q.t = setTimeout(tenter, 2500); return; } try { await lireQuestions(); rendreQuestions(); } catch (e) { /* prochaine fois */ } }, 500);
    }).subscribe();
  }
  function quitterQuestions() { Q.ouverte = false; Q.modif = {}; if (Q.canal) { api.client.removeChannel(Q.canal); Q.canal = null; } }

  // ================================================================== Plan de masse : dessiné depuis le plan CAD maître
  // Admin : lit le dernier projet ImplantCAD (outils_docs implantcad/projects, JSON gzip en base64) et le fond officiel
  // (site/global.json), garde ce qui sert au site, retire prix et noms, dessine, et publie cette copie dans
  // outils_docs implantcad/ainterexpo/plan quand le plan a changé. Site : lit cette copie par ainterexpo_plan_cad().
  var P = { ouverte: false, ctx: null, plan: [], zones: [], valid: {}, cad: null, source: '', image: '', sel: null, signaler: null, hall: '', copie: null };
  var CALQUES = [
    { id: 'stands', titre: 'Stands et espaces', fixe: true },
    { id: 'flux', titre: 'Entrées et sorties', def: true, coul: '#16a34a' },
    { id: 'evac', titre: 'Évacuation et secours', def: false, coul: '#dc2626' },
    { id: 'eau', titre: 'Eau', def: false, coul: '#0891b2' },
    { id: 'elec', titre: 'Électricité', def: false, coul: '#b45309' },
    { id: 'struct', titre: 'Scène, ponts et accroches', def: true, coul: '#a21caf' },
    { id: 'mob', titre: 'Mobilier', def: false, coul: '#0f8a5f' },
    { id: 'notes', titre: 'Annotations', def: false, coul: '#7c3aed' },
    { id: 'valid', titre: 'Mes validations', def: true, coul: '#23793F' }
  ];
  var CQ = {}; CALQUES.forEach(function (k) { CQ[k.id] = k.fixe || k.def; });
  var TYPES_EMPL = { exposant: 'Exposant', partenaire: 'Partenaire', activation: 'Activation', loge: 'Loge artiste', bar: 'Bar', autre: 'Autre' };
  function adP() { return !!(P.ctx && P.ctx.admin); }
  function wP() { return !!(P.ctx && P.ctx.ecriture) && !P.ctx.apercu; }

  async function degz(b64) {
    var bin = atob(b64), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
  // Le plan de travail : le plus récent qui n'est ni une sauvegarde, ni une copie, ni une proposition (même règle que la 3D)
  async function lireCad(c) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Navigateur trop ancien pour lire le plan.');
    var r = await Promise.all([
      c.from('outils_docs').select('doc_id,maj_le,nom:donnees->>name').eq('outil', 'implantcad').eq('chemin', 'projects').order('maj_le', { ascending: false }).limit(12),
      c.from('outils_docs').select('maj_le').eq('outil', 'implantcad').eq('chemin', '_fichiers').eq('doc_id', 'site/global.json').limit(1)
    ]);
    if (r[0].error) throw r[0].error;
    var liste = r[0].data || [];
    var p = liste.filter(function (x) { return !/sauvegarde|copie|proposition|backup|essai/i.test(x.nom || ''); })[0] || liste[0];
    if (!p) return null;
    var q = await c.from('outils_docs').select('donnees').eq('outil', 'implantcad').eq('chemin', 'projects').eq('doc_id', p.doc_id).limit(1);
    var dn = q.data && q.data[0] && q.data[0].donnees; if (!dn) return null;
    var plan = dn.dataz ? await degz(dn.dataz) : (typeof dn.data === 'string' ? JSON.parse(dn.data) : dn.data);
    if (!plan || !plan.objects) return null;
    var fondMaj = r[1].data && r[1].data[0] && r[1].data[0].maj_le || '';
    return { doc: p.doc_id, nom: plan.name || dn.name || '', rev: String(dn.rev || plan.cloudRev || ''), maj: p.maj_le, fondMaj: fondMaj, site: plan.site || {}, objets: plan.objects };
  }
  async function lireFond(c) {
    var g = await c.from('outils_docs').select('donnees').eq('outil', 'implantcad').eq('chemin', '_fichiers').eq('doc_id', 'site/global.json').limit(1);
    var d = g.data && g.data[0] && g.data[0].donnees;
    try { return d && d.texte ? (JSON.parse(d.texte).objects || []) : []; } catch (e) { return []; }
  }
  function r2(n) { return Math.round(Number(n) * 100) / 100; }
  // Fond officiel : 11 000 traits regroupés par couleur et épaisseur en quelques chemins SVG
  function fondEnChemins(fond) {
    var g = {}, textes = [];
    fond.forEach(function (o) {
      if (o.type === 'text' && o.text) { textes.push({ x: r2(o.x), y: r2(o.y), t: String(o.text).slice(0, 40), s: r2(o.size || 0.5) }); return; }
      if (o.type !== 'line' || !o.pts || o.pts.length < 2) return;
      var k = (o.fill || '#2a2f3a') + '|' + (o.thick || 0.04);
      g[k] = (g[k] || '') + 'M' + o.pts.map(function (p) { return r2(p[0]) + ' ' + r2(p[1]); }).join('L');
    });
    return { chemins: Object.keys(g).map(function (k) { var s = k.split('|'); return { c: s[0], e: Number(s[1]), d: g[k] }; }), textes: textes };
  }
  // Ce que voit le site : les calques utiles à l'exploitation, sans prix, sans noms de partenaires ni d'exposants
  var GARDE = ['id', 'type', 'layer', 'x', 'y', 'w', 'h', 'rot', 'pts', 'label', 'sub', 'text', 'size', 'num', 'kw', 'eau', 'gaz', 'fill', 'sym', 'zkind', 'hatch', 'lstyle', 'thick', 'shape', 'nofill', 'dash', 'face', 'door'];
  function sansAccent(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function masqueur(listes) {
    var regles = listes.map(function (L) {
      var l = (L.noms || []).map(function (n) { return String(n || '').trim(); }).filter(function (n) { return n.length >= 3; })
        .map(function (n) { return sansAccent(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
      return l.length ? { re: new RegExp('(^|[^A-Za-z0-9])(' + l.join('|') + ')(?=$|[^A-Za-z0-9])', 'gi'), mot: L.mot } : null;
    }).filter(Boolean);
    return function (s) {
      if (!s) return s;
      var orig = String(s).normalize('NFC');
      regles.forEach(function (R) {
        var plat = sansAccent(orig), m, sortie = '', pos = 0;
        if (plat.length !== orig.length) { orig = plat; }
        R.re.lastIndex = 0;
        while ((m = R.re.exec(plat))) {
          var debut = m.index + m[1].length, fin = debut + m[2].length, mot = m[2] === m[2].toUpperCase() ? R.mot.toUpperCase() : R.mot;
          sortie += orig.slice(pos, debut) + mot; pos = fin;
        }
        orig = sortie + orig.slice(pos);
      });
      return orig;
    };
  }
  function pourLeSite(cad, fond, noms) {
    var m = masqueur(noms || []), objets = [];
    (cad.objets || []).forEach(function (o) {
      var L = o.layer;
      if (['salle', 'stands', 'mobilier', 'structure', 'securite', 'eauax', 'fluides', 'elecB', 'notes'].indexOf(L) < 0 && !(L === 'technique' && /^(bloc|armoire|prise16)$/.test(o.sym || ''))) return;
      if (L === 'notes' && o.type !== 'text') return;
      if (o.type === 'dim' || o.type === 'legend' || o.type === 'mark') return;
      var n = {}; GARDE.forEach(function (k) { if (o[k] != null && o[k] !== '') n[k] = o[k]; });
      if (n.pts) n.pts = n.pts.map(function (p) { return [r2(p[0]), r2(p[1])]; });
      ['x', 'y', 'w', 'h'].forEach(function (k) { if (n[k] != null) n[k] = r2(n[k]); });
      if (L === 'stands') { delete n.label; if (n.sub && !/^module/.test(n.sub)) delete n.sub; }
      ['label', 'sub', 'text'].forEach(function (k) { if (n[k]) n[k] = m(String(n[k]).slice(0, 160)); });
      objets.push(n);
    });
    var f = fondEnChemins(fond || []);
    return { version: 1, source: 'ImplantCAD', rev: cad.rev, source_maj: cad.maj, fond_maj: cad.fondMaj, site: { w: r2(cad.site.w || 171.45), h: r2(cad.site.h || 142.55) }, objets: objets, fond: f.chemins, fond_textes: f.textes };
  }
  async function nomsAMasquer(c) {
    var r = await Promise.all([c.from('partenaires').select('nom'), c.from('exposants').select('nom_affiche,raison_sociale')]);
    var p = [], e = [];
    (r[0].data || []).forEach(function (x) { p.push(x.nom); });
    (r[1].data || []).forEach(function (x) { e.push(x.nom_affiche); e.push(x.raison_sociale); });
    return [{ noms: p.filter(Boolean), mot: 'partenaire' }, { noms: e.filter(Boolean), mot: 'exposant' }];
  }
  // Publie la copie pour le site si le plan ou le fond a changé depuis la dernière (admin seulement, silencieux)
  var copieEnCours = null;
  async function publierCopie(c, forcer) {
    if (copieEnCours) return copieEnCours;
    copieEnCours = (async function () {
      try {
        var r = await Promise.all([
          c.from('outils_docs').select('doc_id,maj_le,nom:donnees->>name').eq('outil', 'implantcad').eq('chemin', 'projects').order('maj_le', { ascending: false }).limit(12),
          c.from('outils_docs').select('source:donnees->>source_maj,fond:donnees->>fond_maj,maj_le').eq('outil', 'implantcad').eq('chemin', 'ainterexpo').eq('doc_id', 'plan').maybeSingle(),
          c.from('outils_docs').select('maj_le').eq('outil', 'implantcad').eq('chemin', '_fichiers').eq('doc_id', 'site/global.json').limit(1)
        ]);
        var p = (r[0].data || []).filter(function (x) { return !/sauvegarde|copie|proposition|backup|essai/i.test(x.nom || ''); })[0];
        if (!p) return null;
        var fm = r[2].data && r[2].data[0] && r[2].data[0].maj_le || '';
        var ex = r[1].data;
        P.copie = ex ? { maj: ex.maj_le, source: ex.source } : null;
        if (!forcer && ex && ex.source === p.maj_le && ex.fond === fm) return 'a_jour';
        var cad = P.cadBrut && P.cadBrut.maj === p.maj_le ? P.cadBrut : await lireCad(c);
        var fond = P.fondBrut || await lireFond(c);
        var copie = pourLeSite(cad, fond, await nomsAMasquer(c));
        var w = await c.from('outils_docs').upsert({ outil: 'implantcad', chemin: 'ainterexpo', doc_id: 'plan', donnees: copie }, { onConflict: 'outil,chemin,doc_id' }).select('maj_le').maybeSingle();
        if (w.error) return null;
        P.copie = { maj: w.data && w.data.maj_le, source: copie.source_maj };
        return 'publie';
      } catch (e) { return null; } finally { copieEnCours = null; }
    })();
    return copieEnCours;
  }

  async function lirePlan() {
    var c = api.client;
    var res = await Promise.all([c.rpc('ainterexpo_plan'), c.rpc('ainterexpo_zones'), c.from('validations_exploitation').select('*')]);
    P.plan = res[0].error ? [] : (res[0].data || []); P.zones = res[1].error ? [] : (res[1].data || []);
    P.valid = {}; (res[2].data || []).forEach(function (v) { P.valid[v.cible_type + ':' + v.cible] = v; });
    P.erreur = '';
    if (adP()) {
      try {
        var cad = await lireCad(c);
        if (cad) {
          P.cadBrut = cad; P.fondBrut = P.fondBrut && P.fondMaj === cad.fondMaj ? P.fondBrut : await lireFond(c); P.fondMaj = cad.fondMaj;
          P.cad = pourLeSite(cad, P.fondBrut, await nomsAMasquer(c)); P.source = 'direct';
          publierCopie(c).then(function () { if (P.ouverte) majEtatCopie(); });
          return;
        }
      } catch (e) { P.erreur = erreurTexte(e); }
    } else {
      var rc = await c.rpc('ainterexpo_plan_cad');
      if (!rc.error && rc.data && rc.data.objets) { P.cad = rc.data; P.source = 'copie'; return; }
      if (rc.error && !absente(rc.error)) P.erreur = erreurTexte(rc.error);
    }
    // Repli : l'image du plan (rendu filtré, sans nom), tant que la copie n'est pas lisible ; sa date vient du fichier
    var u = await Promise.all([c.storage.from('ainterexpo').createSignedUrls(['plan/plan-de-masse-hd.webp'], 3600), c.storage.from('ainterexpo').list('plan', { search: 'plan-de-masse-hd' })]);
    P.image = u[0].data && u[0].data[0] && u[0].data[0].signedUrl || ''; P.cad = null; P.source = P.image ? 'image' : '';
    var f = (u[1].data || []).filter(function (x) { return x.name === 'plan-de-masse-hd.webp'; })[0];
    P.imageLe = f && (f.updated_at || f.created_at) ? date(f.updated_at || f.created_at) : '';
  }

  // ---- Dessin SVG (unités du plan : mètres, y vers le bas)
  function attrs(o) { return o.rot ? ' transform="rotate(' + r2(o.rot) + ' ' + r2(o.x + (o.w || 0) / 2) + ' ' + r2(o.y + (o.h || 0) / 2) + ')"' : ''; }
  function pts(o) { return (o.pts || []).map(function (p) { return p[0] + ',' + p[1]; }).join(' '); }
  function txt(x, y, t, s, cls, rot) {
    return '<text class="' + cls + '" x="' + r2(x) + '" y="' + r2(y) + '" font-size="' + r2(s) + '"' + (rot ? ' transform="rotate(' + r2(rot) + ' ' + r2(x) + ' ' + r2(y) + ')"' : '') + '>' + esc(t) + '</text>';
  }
  function rect(o, cls, extra) { return '<rect class="' + cls + '" x="' + o.x + '" y="' + o.y + '" width="' + Math.max(o.w || 0, 0.05) + '" height="' + Math.max(o.h || 0, 0.05) + '"' + attrs(o) + (extra || '') + '/>'; }
  function centre(o) { if (o.pts && o.pts.length) { var sx = 0, sy = 0; o.pts.forEach(function (p) { sx += p[0]; sy += p[1]; }); return [sx / o.pts.length, sy / o.pts.length]; } return [o.x + (o.w || 0) / 2, o.y + (o.h || 0) / 2]; }
  function couleurType(t) { return { exposant: '#DCE8F4', partenaire: '#E7DDF6', activation: '#F5DCEB', loge: '#F3EBCF', bar: '#EEF7B8' }[t] || '#E9ECEF'; }
  function emplacement(num) { for (var i = 0; i < P.plan.length; i++) if (P.plan[i].num === num) return P.plan[i]; return null; }
  function bornes(cad) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    (cad.fond || []).forEach(function (c) { var m = c.d.match(/-?\d+(\.\d+)?/g) || []; for (var i = 0; i + 1 < m.length; i += 2) { var x = +m[i], y = +m[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } });
    (cad.objets || []).forEach(function (o) { var c = centre(o); if (isFinite(c[0])) { if (c[0] < x0) x0 = c[0]; if (c[0] > x1) x1 = c[0]; if (c[1] < y0) y0 = c[1]; if (c[1] > y1) y1 = c[1]; } });
    if (!isFinite(x0)) { x0 = 0; y0 = 0; x1 = (cad.site && cad.site.w) || 170; y1 = (cad.site && cad.site.h) || 140; }
    return { x: x0 - 2, y: y0 - 2, w: x1 - x0 + 4, h: y1 - y0 + 4 };
  }
  function dessiner(cad) {
    var B = P.bornes = bornes(cad), O2 = cad.objets || [];
    var g = { fond: '', salle: '', zonesSec: '', zonesMob: '', stands: '', struct: '', mob: '', eau: '', elec: '', flux: '', evac: '', notes: '', labels: '' };
    (cad.fond || []).forEach(function (c) { g.fond += '<path d="' + c.d + '" stroke="' + esc(c.c) + '" stroke-width="' + (c.e >= 0.07 ? 1.3 : c.e >= 0.055 ? 1 : 0.7) + '"/>'; });
    (cad.fond_textes || []).forEach(function (t) { g.fond += txt(t.x, t.y, t.t, t.s, 'pm-t-fond'); });
    var standsVus = {};
    O2.forEach(function (o) {
      var L = o.layer, lab = o.label || '', s = o.sym || '';
      if (L === 'salle') { if (o.type === 'rect') g.salle += rect(o, o.nofill ? 'pm-hall' : 'pm-tribune'); return; }
      if (L === 'stands') {
        if (o.type === 'zone' && o.pts) { g.stands += '<polygon class="pm-stand pm-zone-stand" points="' + pts(o) + '"/>'; return; }
        if (o.type !== 'rect' || !o.num) return;
        var e = emplacement(o.num), v = P.valid['emplacement:' + o.num], cls = 'pm-stand' + (v ? (v.statut === 'ok' ? ' v-ok' : ' v-pb') : '') + (P.sel === o.num ? ' sel' : '');
        g.stands += rect(o, cls, ' data-num="' + esc(o.num) + '" fill="' + (e ? couleurType(e.type) : (o.fill ? esc(o.fill) : '#E9ECEF')) + '"');
        if (!standsVus[o.num]) { standsVus[o.num] = []; }
        standsVus[o.num].push(o);
        return;
      }
      if (L === 'mobilier') {
        if (o.type === 'zone' && o.pts) { g.zonesMob += '<polygon class="pm-zone-mob" points="' + pts(o) + '"/>'; if (lab) { var c = centre(o); g.labels += txt(c[0], c[1], lab.split(' · ')[0], 0.9, 'pm-t-zone'); } return; }
        if (o.type === 'rect') g.mob += rect(o, 'pm-mob' + (s ? ' pm-m-' + s : ''));
        return;
      }
      if (L === 'structure') {
        if (o.type === 'line' && o.pts) g.struct += '<polyline class="pm-pont" points="' + pts(o) + '"><title>' + esc(lab) + '</title></polyline>';
        else if (o.type === 'rect') g.struct += rect(o, s === 'praticable' ? 'pm-prat' : s === 'accroche' ? 'pm-accroche' : 'pm-struct', '').replace('/>', '><title>' + esc(lab) + '</title></rect>');
        return;
      }
      if (L === 'eauax' || L === 'fluides') {
        if (o.type === 'rect') { var ce = centre(o); g.eau += '<circle class="pm-eau' + (L === 'fluides' ? ' pm-eau-flore' : '') + '" cx="' + r2(ce[0]) + '" cy="' + r2(ce[1]) + '" r="' + (L === 'fluides' ? 0.7 : 0.45) + '"><title>' + esc(lab) + '</title></circle>'; }
        else if (o.type === 'line' && o.pts) g.eau += '<polyline class="pm-eau-l" points="' + pts(o) + '"><title>' + esc(lab) + '</title></polyline>';
        return;
      }
      if (L === 'elecB' || L === 'technique') {
        if (o.type === 'line' && o.pts) g.elec += '<polyline class="pm-cable" points="' + pts(o) + '"><title>' + esc(lab) + '</title></polyline>';
        else if (o.type === 'rect' && !/^Saut de porte/.test(lab)) g.elec += rect(o, /^Armoire|armoire/.test(lab + s) ? 'pm-armoire' : 'pm-coffret', '').replace('/>', '><title>' + esc(lab) + '</title></rect>');
        return;
      }
      if (L === 'securite') {
        var flux = o.lstyle === 'flux' || /ENTRÉE|SORTIE|ENTREE/.test(lab);
        if (o.type === 'zone' && o.pts) {
          if (o.zkind === 'interdite' || /Issue de secours|dégagement|zone libre/i.test(lab)) g.evac += '<polygon class="pm-degag" points="' + pts(o) + '"><title>' + esc(lab) + '</title></polygon>';
          else if (flux) { g.flux += '<polygon class="pm-zone-flux" points="' + pts(o) + '"/>'; var cf = centre(o); g.flux += txt(cf[0], cf[1], lab.split(' · ')[0], 0.9, 'pm-t-flux'); }
          else if (/SECOURS|SÉCURITÉ|SECURITE/.test(lab)) { g.evac += '<polygon class="pm-zone-secours" points="' + pts(o) + '"/>'; var cs = centre(o); g.evac += txt(cs[0], cs[1], lab, 0.8, 'pm-t-secours'); }
          else { g.zonesSec += '<polygon class="pm-zone-pub" points="' + pts(o) + '"/>'; if (lab) { var cz = centre(o); g.labels += txt(cz[0], cz[1], lab.split(' · ')[0], 0.85, 'pm-t-zone'); } }
          return;
        }
        if (o.type === 'line' && o.pts) {
          if (flux) g.flux += '<polyline class="pm-flux ' + (/SORTIE|retour/i.test(lab) ? 'pm-sortie' : 'pm-entree') + '" points="' + pts(o) + '" marker-end="url(#pm-fl-' + (/SORTIE|retour/i.test(lab) ? 's' : 'e') + ')"><title>' + esc(lab) + '</title></polyline>';
          else g.evac += '<polyline class="pm-barriere" points="' + pts(o) + '"><title>' + esc(lab) + '</title></polyline>';
          return;
        }
        if (o.type === 'rect') { var cr = centre(o); g.evac += '<g class="pm-secu"><circle cx="' + r2(cr[0]) + '" cy="' + r2(cr[1]) + '" r="0.5"/><title>' + esc(lab) + '</title></g>'; return; }
        if (o.type === 'text' && o.text) { g.evac += txt(o.x, o.y, o.text, Math.min(o.size || 0.6, 0.8), 'pm-t-secours', o.rot); }
        return;
      }
      if (L === 'notes' && o.type === 'text' && o.text) {
        var grand = (o.size || 0) >= 1.5;
        (grand ? function (s2) { g.labels += s2; } : function (s2) { g.notes += s2; })(txt(o.x, o.y, o.text, o.size || 0.6, grand ? 'pm-t-hall' : 'pm-t-note', o.rot));
      }
    });
    // Numéros : une fois par emplacement, au centre de son emprise (un bar couvre plusieurs modules)
    Object.keys(standsVus).forEach(function (num) {
      var l = standsVus[num], x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      l.forEach(function (o) { x0 = Math.min(x0, o.x); y0 = Math.min(y0, o.y); x1 = Math.max(x1, o.x + o.w); y1 = Math.max(y1, o.y + o.h); });
      var w = x1 - x0, h = y1 - y0, s = Math.max(0.45, Math.min(0.9, Math.min(w, h) * 0.3)), court = num.replace(/^[AB]-/, '');
      g.stands += txt(x0 + w / 2, y0 + h / 2, court, s, 'pm-t-num' + (P.sel === num ? ' sel' : ''), h > w * 1.6 ? -90 : 0);
      var v = P.valid['emplacement:' + num];
      if (v) g.stands += '<circle class="pm-vpt ' + (v.statut === 'ok' ? 'ok' : 'pb') + '" cx="' + r2(x1 - 0.45) + '" cy="' + r2(y0 + 0.45) + '" r="0.32"/>';
    });
    var S = 10;
    return '<svg class="pm-svg" xmlns="http://www.w3.org/2000/svg" viewBox="' + r2(B.x) + ' ' + r2(B.y) + ' ' + r2(B.w) + ' ' + r2(B.h) + '" width="' + Math.round(B.w * S) + '" height="' + Math.round(B.h * S) + '" role="img" aria-label="Plan de masse du festival">' +
      '<defs><pattern id="pm-hach" width="0.6" height="0.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="0.6" stroke="#dc2626" stroke-width="0.16"/></pattern>' +
      '<marker id="pm-fl-e" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#16a34a"/></marker>' +
      '<marker id="pm-fl-s" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#dc2626"/></marker></defs>' +
      '<rect x="' + r2(B.x) + '" y="' + r2(B.y) + '" width="' + r2(B.w) + '" height="' + r2(B.h) + '" fill="#fff"/>' +
      '<g class="pm-fond">' + g.fond + '</g><g class="pm-salle">' + g.salle + '</g><g class="pm-zones">' + g.zonesSec + g.zonesMob + '</g>' +
      '<g class="pm-c pm-c-evac">' + g.evac + '</g><g class="pm-c pm-c-mob">' + g.mob + '</g><g class="pm-stands">' + g.stands + '</g>' +
      '<g class="pm-c pm-c-struct">' + g.struct + '</g><g class="pm-c pm-c-eau">' + g.eau + '</g><g class="pm-c pm-c-elec">' + g.elec + '</g>' +
      '<g class="pm-c pm-c-flux">' + g.flux + '</g><g class="pm-c pm-c-notes">' + g.notes + '</g><g class="pm-labels">' + g.labels + '</g></svg>';
  }

  // ---- Zoom et déplacement (souris, molette, deux doigts)
  var M = { s: 1, x: 0, y: 0, nw: 0, nh: 0, min: 0.05, max: 6, pts: {}, d0: 0, s0: 1, bouge: 0 };
  function masseAppliquer() { var im = $('.ax-masse-plan'); if (im) im.style.transform = 'translate(' + M.x + 'px,' + M.y + 'px) scale(' + M.s + ')'; }
  // Cadre sur les deux halls (tous les stands numérotés) : la vue d'arrivée, plus lisible que le site entier
  function masseHalls() {
    var hs = P.cad ? (P.cad.objets || []).filter(function (o) { return o.layer === 'stands' && o.num && o.w && o.h; }) : [];
    var zz = $('.ax-masse'); if (!hs.length || !zz || !P.bornes) return masseToutVoir();
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; hs.forEach(function (o) { x0 = Math.min(x0, o.x); y0 = Math.min(y0, o.y); x1 = Math.max(x1, o.x + o.w); y1 = Math.max(y1, o.y + o.h); });
    var B = P.bornes, S = 10; x0 -= 4; y0 -= 6; x1 += 4; y1 += 4;
    M.s = Math.min(zz.clientWidth / ((x1 - x0) * S), zz.clientHeight / ((y1 - y0) * S)); M.x = (zz.clientWidth - (x1 - x0) * S * M.s) / 2 - (x0 - B.x) * S * M.s; M.y = (zz.clientHeight - (y1 - y0) * S * M.s) / 2 - (y0 - B.y) * S * M.s;
    masseAppliquer();
  }
  function masseToutVoir() {
    var z = $('.ax-masse'); if (!z || !M.nw) return;
    var W = z.clientWidth, H = z.clientHeight; M.s = Math.min(W / M.nw, H / M.nh) * 0.98; M.min = M.s * 0.6;
    M.x = (W - M.nw * M.s) / 2; M.y = (H - M.nh * M.s) / 2; masseAppliquer();
  }
  function masseZoom(f, cx, cy) {
    var z = $('.ax-masse'); if (!z) return;
    if (cx == null) { cx = z.clientWidth / 2; cy = z.clientHeight / 2; }
    var ns = Math.max(M.min, Math.min(M.max, M.s * f)); f = ns / M.s;
    M.x = cx - (cx - M.x) * f; M.y = cy - (cy - M.y) * f; M.s = ns; masseAppliquer();
  }
  function centrerSur(num) {
    var z = $('.ax-masse'), B = P.bornes; if (!z || !B) return;
    var l = (P.cad.objets || []).filter(function (o) { return o.layer === 'stands' && o.num === num; }); if (!l.length) return;
    var c = centre(l[0]), S = 10, s = Math.max(M.s, Math.min(M.max, 1.4));
    M.s = s; M.x = z.clientWidth / 2 - (c[0] - B.x) * S * s; M.y = z.clientHeight / 2 - (c[1] - B.y) * S * s; masseAppliquer();
  }
  function lierMasse() {
    var z = $('.ax-masse'), sv = z && z.querySelector('.pm-svg'); if (!sv) return;
    M.nw = Number(sv.getAttribute('width')); M.nh = Number(sv.getAttribute('height'));
    if (!P.vueGardee) masseHalls(); else masseAppliquer();
    P.vueGardee = true; z.classList.add('pret');
    z.addEventListener('wheel', function (ev) { ev.preventDefault(); var r = z.getBoundingClientRect(); masseZoom(Math.exp(-ev.deltaY * 0.0018), ev.clientX - r.left, ev.clientY - r.top); }, { passive: false });
    z.addEventListener('dblclick', function (ev) { var r = z.getBoundingClientRect(); masseZoom(2, ev.clientX - r.left, ev.clientY - r.top); });
    z.addEventListener('pointerdown', function (ev) {
      if (ev.target.closest('.ax-masse-outils')) return;
      z.setPointerCapture(ev.pointerId); M.pts[ev.pointerId] = { x: ev.clientX, y: ev.clientY }; M.bouge = 0; M.cible = ev.target; z.classList.add('tire');
      var k = Object.keys(M.pts); if (k.length === 2) { var a = M.pts[k[0]], b = M.pts[k[1]]; M.d0 = Math.hypot(a.x - b.x, a.y - b.y); M.s0 = M.s; }
    });
    z.addEventListener('pointermove', function (ev) {
      var p = M.pts[ev.pointerId]; if (!p) return;
      var k = Object.keys(M.pts);
      if (k.length === 1) { M.bouge += Math.abs(ev.clientX - p.x) + Math.abs(ev.clientY - p.y); M.x += ev.clientX - p.x; M.y += ev.clientY - p.y; p.x = ev.clientX; p.y = ev.clientY; return masseAppliquer(); }
      M.bouge += 10; p.x = ev.clientX; p.y = ev.clientY;
      var a = M.pts[k[0]], b = M.pts[k[1]], d = Math.hypot(a.x - b.x, a.y - b.y), r = z.getBoundingClientRect();
      if (M.d0) masseZoom(M.s0 * d / M.d0 / M.s, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
    });
    function fin(ev) {
      var seul = Object.keys(M.pts).length === 1;
      delete M.pts[ev.pointerId]; M.d0 = 0; if (!Object.keys(M.pts).length) z.classList.remove('tire');
      if (ev.type === 'pointerup' && seul && M.bouge < 6) {
        var cible = document.elementFromPoint(ev.clientX, ev.clientY), st = cible && cible.closest && cible.closest('[data-num]');
        if (st) choisir(st.getAttribute('data-num'));
      }
    }
    z.addEventListener('pointerup', fin); z.addEventListener('pointercancel', fin);
  }

  // ---- Écran
  function ligneCible(type, cible, titre, detail, w, adm) {
    var v = P.valid[type + ':' + cible], k = type + ':' + cible;
    var h = '<div class="ax-cible' + (P.sel === cible && type === 'emplacement' ? ' sel' : '') + '" data-type="' + type + '" data-cible="' + esc(cible) + '"><div class="ax-cible-txt"><b>' + esc(titre) + '</b>' + (detail ? '<span>' + detail + '</span>' : '') + '</div>';
    h += '<div class="ax-cible-etat">' + (v ? (v.statut === 'ok' ? '<span class="ax-pill ax-pill-vert">Validé</span>' : '<span class="ax-pill ax-pill-rouge">Signalé</span>') : '<span class="ax-pill ax-pill-orange">À vérifier</span>') + '</div>';
    if (v && v.statut === 'probleme') h += '<p class="ax-signal">' + tx(v.commentaire) + (v.traite_le ? ' <span>(traité le ' + date(v.traite_le) + ')</span>' : '') + '</p>';
    if (P.signaler === k) h += '<form data-ax-form="signal" class="ax-signal-form"><label>Ce qui ne va pas<textarea name="commentaire" rows="2" maxlength="2000" required></textarea></label><div class="ax-acts-form"><button class="ui-btn ui-btn-principal ui-btn-petit">Envoyer</button><button type="button" class="ui-btn ui-btn-petit" data-p="annuler">Annuler</button></div></form>';
    else h += '<div class="ax-acts">' + (w && (!v || v.statut !== 'ok') ? '<button type="button" class="ui-btn ui-btn-petit ui-btn-principal" data-p="ok">C\'est bon</button>' : '') +
      (w ? '<button type="button" class="ui-btn ui-btn-petit" data-p="signaler">Signaler</button>' : '') + (adm && v && v.statut === 'probleme' && !v.traite_le ? '<button type="button" class="ui-btn ui-btn-petit" data-p="traite">Traité</button>' : '') + '</div>';
    return h + '</div>';
  }
  function detailEmpl(e) {
    return [TYPES_EMPL[e.type] || e.type, e.largeur && e.profondeur ? String(e.largeur).replace('.', ',') + ' x ' + String(e.profondeur).replace('.', ',') + ' m' : '', e.kw ? String(e.kw).replace('.', ',') + ' kW' : '', e.eau ? 'eau' : ''].filter(Boolean).join(' · ');
  }
  // Côté site, un numéro hors du modèle (ex. un code qui porte un nom) s'affiche par son type, jamais tel quel
  function titreEmpl(e) {
    var n = adP() || /^[A-Z]-([A-Z]{0,3}\d{1,3}|BAR)$/.test(e.num) ? e.num : (TYPES_EMPL[e.type] || 'Emplacement') + ' (hall ' + e.hall + ')';
    return n + (e.libelle && !/^P\d/.test(e.libelle) ? ' · ' + e.libelle : '');
  }
  function volet() {
    var w = wP(), adm = adP();
    if (P.sel) {
      var e = emplacement(P.sel);
      if (e) return '<div class="ax-volet-tete"><span>Emplacement</span><button type="button" class="ax-act" data-p="fermer-sel" aria-label="Fermer">Fermer</button></div>' + ligneCible('emplacement', e.num, titreEmpl(e), esc(detailEmpl(e)), w, adm);
      return '<div class="ax-volet-tete"><span>Emplacement ' + esc(P.sel) + '</span><button type="button" class="ax-act" data-p="fermer-sel">Fermer</button></div><p class="ax-aide">Cet emplacement du plan n\'est pas encore dans la liste des emplacements.</p>';
    }
    var faites = Object.keys(P.valid).filter(function (k) { return P.valid[k].statut === 'ok'; }).length, pb = Object.keys(P.valid).filter(function (k) { return P.valid[k].statut === 'probleme'; }).length;
    return '<div class="ax-volet-tete"><span>' + (w ? 'Ta vérification' : 'Vérification du site') + '</span></div><p class="ax-volet-chiffre"><b>' + faites + '</b> validé' + (faites > 1 ? 's' : '') + (pb ? ' · <b class="ax-rouge-t">' + pb + '</b> signalé' + (pb > 1 ? 's' : '') : '') + ' sur ' + (P.plan.length) + ' emplacements</p>' +
      '<p class="ax-aide">' + (w ? 'Clique un emplacement sur le plan : « C\'est bon » ou « Signaler ». La liste complète est sous le plan.' : 'Cliquez un emplacement pour voir son état.') + '</p>' +
      '<ul class="ax-legende-types">' + ['exposant', 'partenaire', 'bar', 'loge'].map(function (t) { return '<li><i style="background:' + couleurType(t) + '"></i>' + TYPES_EMPL[t] + '</li>'; }).join('') + '<li><i class="lg-ok"></i>Validé</li><li><i class="lg-pb"></i>Signalé</li></ul>';
  }
  function majEtatCopie() {
    var el = $('.ax-copie'); if (!el || !adP()) return;
    var c = P.copie, aJour = c && P.cadBrut && c.source === P.cadBrut.maj;
    el.innerHTML = aJour ? 'Copie pour Ainterexpo à jour' : c ? 'Copie pour Ainterexpo en cours de mise à jour' : 'Copie pour Ainterexpo pas encore publiée';
    el.className = 'ax-copie' + (aJour ? ' ok' : '');
  }
  function classesCalques() { return CALQUES.filter(function (k) { return !k.fixe; }).map(function (k) { return CQ[k.id] ? ' on-' + k.id : ''; }).join(''); }
  function listeHtml() {
    if (!P.plan.length) return '';
    var adm = adP(), w = wP(), halls = []; P.plan.forEach(function (e) { if (halls.indexOf(e.hall) < 0) halls.push(e.hall); });
    var cibles = P.plan.length + halls.length + P.zones.length, faites = Object.keys(P.valid).filter(function (k) { return P.valid[k].statut === 'ok'; }).length;
    var h = '<details class="ax-masse-valid"' + (P.listeOuverte ? ' open' : '') + '><summary>Tous les emplacements, un par un <span>' + faites + ' sur ' + cibles + ' validés</span></summary>';
    if (halls.length > 1) h += '<div class="ax-puces">' + [''].concat(halls).map(function (x) { return '<button type="button" class="ax-filtre' + (P.hall === x ? ' actif' : '') + '" data-hall="' + esc(x) + '">' + (x ? 'Hall ' + esc(x) : 'Tout') + '</button>'; }).join('') + '</div>';
    halls.filter(function (x) { return !P.hall || x === P.hall; }).forEach(function (x) {
      var l = P.plan.filter(function (e) { return e.hall === x; });
      h += '<section class="ax-section"><h2>Hall ' + esc(x) + ' <span>' + l.length + ' emplacements</span></h2>' + ligneCible('hall', x, 'Hall ' + x, 'ensemble du hall', w, adm);
      l.forEach(function (e) { h += ligneCible('emplacement', e.num, titreEmpl(e), esc(detailEmpl(e)), w, adm); });
      h += '</section>';
    });
    if (P.zones.length && !P.hall) h += '<section class="ax-section"><h2>Zones <span>' + P.zones.length + '</span></h2>' + P.zones.map(function (zn) { return ligneCible('zone', zn.code, zn.libelle || zn.code, '', w, adm); }).join('') + '</section>';
    return h + '</details>';
  }
  function rendrePlan() {
    var z = $('#ax-vue'); if (!z) return;
    var adm = adP();
    var h = '<div class="titre-vue"><h1>Plan de masse</h1></div>';
    if (P.cad) {
      var rev = P.cad.rev ? 'révision ' + esc(P.cad.rev) : '', maj = P.cad.source_maj ? 'mis à jour le ' + date(P.cad.source_maj) + ' à ' + new Date(P.cad.source_maj).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ') : '';
      h += '<p class="ax-masse-intro">Le plan du festival tel qu\'il est dessiné aujourd\'hui, sur le plan officiel d\'Ainterexpo : ' + [rev, maj].filter(Boolean).join(', ') + '. Il suit chaque changement du plan maître.' +
        (adm ? ' <span class="ax-copie"></span>' : '') + '</p>';
      h += '<div class="ax-calques" role="group" aria-label="Afficher sur le plan">' + CALQUES.filter(function (k) { return !k.fixe; }).map(function (k) {
        return '<button type="button" class="ax-calque' + (CQ[k.id] ? ' actif' : '') + '" data-calque="' + k.id + '" aria-pressed="' + !!CQ[k.id] + '" style="--c:' + k.coul + '"><span class="ax-calque-pt"></span>' + k.titre + '</button>'; }).join('') + '</div>';
      h += '<div class="ax-plan-cadre"><div class="ax-masse' + classesCalques() + '" tabindex="0" aria-label="Plan de masse, zoomable"><div class="ax-masse-plan">' + dessiner(P.cad) + '</div>' +
        '<div class="ax-masse-outils"><button type="button" class="ui-btn ui-btn-petit" data-m="moins" aria-label="Dézoomer">−</button><button type="button" class="ui-btn ui-btn-petit" data-m="plus" aria-label="Zoomer">+</button><button type="button" class="ui-btn ui-btn-petit" data-m="tout">Tout voir</button>' +
        '<button type="button" class="ui-btn ui-btn-petit" data-m="halls">Les deux halls</button></div></div>' +
        '<aside class="ax-volet" aria-live="polite">' + volet() + '</aside></div>';
    } else if (P.image) {
      h += '<p class="ax-masse-intro ax-masse-ancien"><b>Plan' + (P.imageLe ? ' du ' + esc(P.imageLe) : '') + '.</b> Bientôt ici : le plan qui se met à jour tout seul à chaque changement. En attendant, valide les emplacements dans la liste sous le plan.</p>' +
        '<div class="ax-image-plan"><button type="button" class="ui-btn" data-m="image">Ouvrir le plan en grand</button><img src="' + esc(P.image) + '" alt="Plan de masse du festival"></div>';
    } else h += '<div class="ax-vide">' + (P.erreur ? 'Le plan n\'a pas pu être lu : ' + esc(P.erreur) : 'Le plan de masse n\'est pas encore disponible.') + '</div>';
    h += listeHtml();
    z.innerHTML = h; if (P.cad) lierMasse(); majEtatCopie();
  }
  function choisir(num) {
    P.sel = num; P.signaler = null;
    $$('.pm-stand.sel, .pm-t-num.sel').forEach(function (el) { el.classList.remove('sel'); });
    $$('.pm-stand[data-num="' + num.replace(/"/g, '') + '"]').forEach(function (el) { el.classList.add('sel'); });
    var v = $('.ax-volet'); if (v) v.innerHTML = volet();
    if (window.innerWidth < 900 && v) v.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  var liePlan = false;
  async function ouvrirPlan(reste, ctx) {
    P.ctx = ctx || {}; P.ouverte = true; P.vueGardee = false; window.scrollTo(0, 0);
    $('#vue').innerHTML = '<div id="ax-vue" class="ax-vue ax-vue-p"></div>';
    if (!liePlan) {
      liePlan = true;
      document.addEventListener('click', async function (ev) {
        if (!P.ouverte) return;
        var cb = ev.target.closest('.ax-vue-p [data-calque]');
        if (cb) { var id = cb.dataset.calque; CQ[id] = !CQ[id]; cb.classList.toggle('actif', CQ[id]); cb.setAttribute('aria-pressed', CQ[id] ? 'true' : 'false'); var zz = $('.ax-masse'); if (zz) zz.classList.toggle('on-' + id, CQ[id]); return; }
        var mb = ev.target.closest('.ax-vue-p [data-m]');
        if (mb) {
          var m = mb.dataset.m;
          if (m === 'image') { if (UI && UI.visionneuse) UI.visionneuse.ouvrir({ titre: 'Plan de masse', elements: [{ titre: 'Plan de masse' + (P.imageLe ? ' du ' + P.imageLe : ''), sous: 'Clic sur le plan pour zoomer', format: 'image/webp', nom: 'plan-de-masse-flore.webp', url: function () { return P.image; } }] }); return; }
          if (m === 'tout') return masseToutVoir();
          if (m === 'halls') return masseHalls();
          return masseZoom(m === 'plus' ? 1.5 : 1 / 1.5);
        }
        var hb = ev.target.closest('.ax-vue-p [data-hall]'); if (hb) { P.hall = hb.dataset.hall; P.listeOuverte = true; return majCibles(); }
        var t = ev.target.closest('.ax-vue-p .ax-masse-valid .ax-cible-txt'); if (t && P.cad) { var cc = t.closest('[data-cible]'); if (cc.dataset.type === 'emplacement') { choisir(cc.dataset.cible); centrerSur(cc.dataset.cible); var mm = $('.ax-masse'); if (mm) mm.scrollIntoView({ block: 'center', behavior: 'smooth' }); } return; }
        var b = ev.target.closest('.ax-vue-p [data-p]'); if (!b) return;
        if (b.dataset.p === 'fermer-sel') { P.sel = null; $$('.pm-stand.sel').forEach(function (el) { el.classList.remove('sel'); }); var vv = $('.ax-volet'); if (vv) vv.innerHTML = volet(); return; }
        var c = b.closest('[data-cible]'), type = c.dataset.type, cible = c.dataset.cible;
        try {
          if (b.dataset.p === 'signaler') { P.signaler = type + ':' + cible; majCibles(); var ta = $('.ax-signal-form textarea'); if (ta) ta.focus(); return; }
          if (b.dataset.p === 'annuler') { P.signaler = null; return majCibles(); }
          if (b.dataset.p === 'ok') { b.disabled = true; await rpc('ainterexpo_valider', { p_cible_type: type, p_cible: cible, p_statut: 'ok', p_commentaire: null }); toast(type === 'emplacement' ? cible + ' : validé.' : 'Validé.'); }
          if (b.dataset.p === 'traite') { var r = await api.client.from('validations_exploitation').update({ traite_le: new Date().toISOString(), traite_par: P.ctx.email }).eq('cible_type', type).eq('cible', cible); if (r.error) throw r.error; }
          await relireValidations();
        } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
      });
      document.addEventListener('toggle', function (ev) { if (P.ouverte && ev.target.classList && ev.target.classList.contains('ax-masse-valid')) P.listeOuverte = ev.target.open; }, true);
      document.addEventListener('submit', async function (ev) {
        var f = P.ouverte && ev.target.closest('.ax-vue-p form[data-ax-form=signal]'); if (!f) return;
        ev.preventDefault();
        var c = f.closest('[data-cible]'), txt2 = f.commentaire.value.trim();
        if (!txt2) return toast('Dis ce qui ne va pas.', 'erreur');
        try { await rpc('ainterexpo_valider', { p_cible_type: c.dataset.type, p_cible: c.dataset.cible, p_statut: 'probleme', p_commentaire: txt2 }); P.signaler = null; toast('Signalement envoyé.'); await relireValidations(); }
        catch (e) { toast(erreurTexte(e), 'erreur'); }
      });
    }
    var v = $('#ax-vue'); if (UI && UI.squelette) UI.squelette(v, 6);
    try { await lirePlan(); } catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire le plan. ' + erreurTexte(e), reessayer: function () { ouvrirPlan(reste, ctx); } }); return; }
    if (P.ouverte) rendrePlan();
    if (!P.canal && api.client.channel) P.canal = api.client.channel('ax-plan').on('postgres_changes', { event: '*', schema: 'public', table: 'validations_exploitation' }, function () {
      clearTimeout(P.t); P.t = setTimeout(function () { if (P.ouverte && !occupe()) relireValidations(); }, 500);
    }).subscribe();
    // Le plan maître change : on le relit toutes les 2 minutes tant que l'écran est ouvert (sans perdre le zoom)
    clearInterval(P.minuterie);
    P.minuterie = setInterval(async function () {
      if (!P.ouverte || document.hidden || occupe()) return;
      var avant = P.cad && P.cad.source_maj;
      try { await lirePlan(); } catch (e) { return; }
      if (P.cad && P.cad.source_maj !== avant) { var pl = $('.ax-masse-plan'); if (pl) { pl.innerHTML = dessiner(P.cad); toast('Plan mis à jour : ' + (P.cad.rev ? 'révision ' + P.cad.rev : 'nouvelle version') + '.'); } else rendrePlan(); }
    }, 120000);
  }
  // Après une validation : le plan, le volet et la liste se mettent à jour sans perdre le zoom ni la position
  async function relireValidations() {
    var r = await api.client.from('validations_exploitation').select('*'); if (r.error) throw r.error;
    P.valid = {}; (r.data || []).forEach(function (v) { P.valid[v.cible_type + ':' + v.cible] = v; });
    if (P.cad) { var pl = $('.ax-masse-plan'); if (pl) pl.innerHTML = dessiner(P.cad); }
    majCibles();
  }
  function majCibles() {
    var v = $('.ax-volet'); if (v) v.innerHTML = volet();
    var d = $('.ax-masse-valid'); if (!d) return;
    var y = window.scrollY, tmp = document.createElement('div');
    P.listeOuverte = d.open; tmp.innerHTML = listeHtml();
    if (tmp.firstChild) d.replaceWith(tmp.firstChild);
    window.scrollTo(0, y);
  }

  // ================================================================== Veille (admin) : pastilles et copie du plan pour le site
  var V = { dernierPlan: 0 };
  async function majPastilles() {
    var Qg = window.QG; if (!Qg || !Qg.pastille || !(Qg.moi && Qg.moi.admin)) return;
    var c = api.client, email = Qg.moi.email;
    try {
      var r = await Promise.all([c.from('ainterexpo_articles').select('maj_par,maj_le,vu_par_morgan_le'), c.from('questions_site').select('reponse,repondu_par,repondu_le,vu_par_morgan_le')]);
      var nO = (r[0].data || []).filter(function (a) { return aVoir(a, email); }).length;
      var nQ = (r[1].data || []).filter(function (x) { return x.reponse && x.repondu_par && x.repondu_par !== email && (!x.vu_par_morgan_le || x.vu_par_morgan_le < x.repondu_le); }).length;
      Qg.pastille('options', nO, nO + ' prix modifié' + (nO > 1 ? 's' : '') + ' par Ainterexpo');
      Qg.pastille('questions', nQ, nQ + ' nouvelle' + (nQ > 1 ? 's' : '') + ' réponse' + (nQ > 1 ? 's' : '') + ' d\'Ainterexpo');
    } catch (e) { /* prochaine relecture */ }
  }
  async function demarrer() {
    var Qg = window.QG; if (!Qg || !(Qg.moi && Qg.moi.admin)) return;
    await majPastilles();
    if (Date.now() - V.dernierPlan > 5 * 60000) { V.dernierPlan = Date.now(); await publierCopie(api.client); }
  }

  // ===================== Documents : contrat, devis et factures entre Ainterexpo et FLORE =====================
  // Pages en images dans « ainterexpo/documents/<date>_<type>[_<référence>]/pNN.webp » (le stockage n'accepte que des images) ;
  // les PDF d'origine sont rangés dans Association, côté FLORE. Titres et dates lus dans le nom du dossier : rien de réel dans le code.
  var D = { ctx: {}, ouverte: false, liste: [] }, lieDocs = false;
  var TYPES_DOC = { contrat: 'Contrat de location', devis: 'Devis', 'facture-acompte': 'Facture d\'acompte', facture: 'Facture', plan: 'Plan', autre: 'Document' };
  var ORDRE_DOC = ['contrat', 'devis', 'facture-acompte', 'facture'];
  function dSite() { return !(D.ctx && D.ctx.admin); }
  function dateLongue(iso) { return new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er '); }
  async function lireDocuments() {
    var st = api.client.storage.from('ainterexpo');
    var r = await st.list('documents', { limit: 200, sortBy: { column: 'name', order: 'asc' } }); if (r.error) throw r.error;
    var dossiers = (r.data || []).filter(function (x) { return !x.id && /^\d{4}-\d{2}-\d{2}_[a-z]/.test(x.name); });
    var docs = await Promise.all(dossiers.map(async function (d) {
      var p = await st.list('documents/' + d.name, { limit: 100, sortBy: { column: 'name', order: 'asc' } }); if (p.error) throw p.error;
      var m = /^(\d{4}-\d{2}-\d{2})_([a-z-]+?)(?:_(.+))?$/.exec(d.name) || [];
      return { dossier: d.name, date: m[1], type: m[2] || 'autre', ref: m[3] || '',
        pages: (p.data || []).filter(function (x) { return x.id && /\.(webp|png|jpe?g)$/i.test(x.name); }).map(function (x) { return 'documents/' + d.name + '/' + x.name; }) };
    }));
    docs = docs.filter(function (d) { return d.pages.length && d.date; });
    var tous = [].concat.apply([], docs.map(function (d) { return d.pages; })), urls = {};
    if (tous.length) { var s = await st.createSignedUrls(tous, 3600); if (s.error) throw s.error; (s.data || []).forEach(function (x) { if (x.signedUrl) urls[x.path] = x.signedUrl; }); }
    docs.forEach(function (d) { d.urls = d.pages.map(function (x) { return urls[x] || ''; }); });
    function rang(t) { var i = ORDRE_DOC.indexOf(t); return i < 0 ? 99 : i; }
    docs.sort(function (a, b) { return rang(a.type) - rang(b.type) || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0); });
    D.liste = docs;
  }
  function sousDoc(d) { return (d.ref ? 'n° ' + d.ref + ' · ' : '') + (d.type === 'contrat' ? 'signé par FLORE le ' : '') + dateLongue(d.date); }
  function rendreDocuments() {
    var z = $('#ax-vue'); if (!z) return;
    var h = '<div class="titre-vue"><h1>Documents</h1></div>';
    h += '<p class="ax-mode">' + (dSite() ? 'Le contrat, le devis et les factures entre Ainterexpo et FLORE, pour les avoir sous la main. Clique sur un document pour le lire.'
      : 'Ce que voit le site : les pages du contrat, du devis et des factures d\'Ainterexpo, en lecture seule. Les PDF d\'origine sont rangés dans Association.') + '</p>';
    if (!D.liste.length) { z.innerHTML = h + '<div class="ax-vide">Aucun document pour l\'instant.</div>'; return; }
    h += '<div class="ax-docs">' + D.liste.map(function (d, i) {
      var n = d.pages.length;
      return '<button type="button" class="ax-doc" data-doc="' + i + '"><span class="ax-doc-apercu">' + (d.urls[0] ? '<img src="' + esc(d.urls[0]) + '" alt="" loading="lazy">' : '') + '</span>' +
        '<span class="ax-doc-texte"><b>' + esc(TYPES_DOC[d.type] || TYPES_DOC.autre) + '</b><span>' + esc(sousDoc(d)) + '</span><i>' + n + ' page' + (n > 1 ? 's' : '') + '</i></span></button>';
    }).join('') + '</div>';
    z.innerHTML = h;
  }
  function voirDocument(d) {
    if (!d) return;
    var t = TYPES_DOC[d.type] || TYPES_DOC.autre, n = d.pages.length;
    if (UI && UI.visionneuse) UI.visionneuse.ouvrir({ titre: t, elements: d.pages.map(function (x, k) {
      return { titre: t + (n > 1 ? ' · page ' + (k + 1) + ' sur ' + n : ''), sous: sousDoc(d), format: 'image/webp', nom: d.dossier + '-p' + (k + 1) + '.webp', url: function () { return d.urls[k]; } };
    }) });
  }
  async function ouvrirDocuments(reste, ctx) {
    D.ctx = ctx || {}; D.ouverte = true; window.scrollTo(0, 0);
    $('#vue').innerHTML = '<div id="ax-vue" class="ax-vue ax-vue-d"></div>';
    var v = $('#ax-vue');
    if (!lieDocs) { lieDocs = true; document.addEventListener('click', function (ev) { if (!D.ouverte) return; var b = ev.target.closest('.ax-vue-d [data-doc]'); if (b) voirDocument(D.liste[Number(b.dataset.doc)]); }); }
    if (UI && UI.squelette) UI.squelette(v, 3); else v.textContent = 'Chargement…';
    try { await lireDocuments(); }
    catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire les documents. ' + erreurTexte(e), reessayer: function () { ouvrirDocuments(reste, ctx); } }); return; }
    if (!D.ouverte) return;
    rendreDocuments();
  }

  window.QG_AINTEREXPO_OPTIONS = { ouvrir: ouvrirOptions, quitter: quitterOptions, demarrer: demarrer, reinitialiser: function () { quitterOptions(); O.charge = false; O.articles = []; O.urls = {}; O.filtre = null; } };
  window.QG_AINTEREXPO_QUESTIONS = { ouvrir: ouvrirQuestions, quitter: quitterQuestions, reinitialiser: function () { quitterQuestions(); Q.liste = []; Q.theme = undefined; } };
  window.QG_AINTEREXPO_PLAN = { ouvrir: ouvrirPlan, quitter: function () { P.ouverte = false; P.signaler = null; clearInterval(P.minuterie); if (P.canal) { api.client.removeChannel(P.canal); P.canal = null; } },
    reinitialiser: function () { P.ouverte = false; P.plan = []; P.cad = null; P.image = ''; P.sel = null; clearInterval(P.minuterie); } };
  window.QG_AINTEREXPO_DOCUMENTS = { ouvrir: ouvrirDocuments, quitter: function () { D.ouverte = false; }, reinitialiser: function () { D.ouverte = false; D.liste = []; } };
})();
