// FLORE QG · Espace Ainterexpo : Options (catalogue du site), Questions, Plan de masse.
// Côté site (compte qui n'a que la rubrique ainterexpo) : tutoiement, prix « Ainterexpo pour FLORE (HT) », aucun prix exposant,
// aucun exposant, aucun partenaire. Côté admin complet : en plus, ancien prix barré, « Vu », marge, « Je valide », visibilité.
// Le site écrit seulement par les fonctions ainterexpo_* (journalisées) ; options_catalogue ne change qu'au clic « Je valide ».
// Version du 21/12/2026 (rendez-vous avec le site le 22/12) :
//   Options : un magasin. Fiches produits (grande photo entière, prix HT par unité, quantité sur la carte), rayons et états à gauche,
//             recherche, tri, vue « Liste » pour chiffrer vite (Entrée passe à la ligne suivante). Un clic ouvre la fiche : galerie de
//             toutes les photos, détails, éditeur avec l'aperçu de la carte en direct, option précédente ou suivante.
//   Questions : sujets en filtres en haut (nombre à répondre), les plus urgentes d'abord (ou par sujet), une carte par question,
//               réponse ouverte sur la carte (Oui, Non, quelques mots, photo, Envoyer), répondu en bas, version imprimable.
//               Les questions déjà réglées par nos échanges restent visibles pour l'admin seulement, avec leur réponse et leur source.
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

  // ================================================================== Options : le magasin
  // Une option = une fiche produit : grande photo entière (jamais recadrée), nom, prix HT par unité, état, quantité sur la carte.
  // Rayons et états à gauche (en haut sur téléphone), recherche, tri, vue « Liste » pour chiffrer vite (Entrée ouvre la ligne suivante).
  // Un clic ouvre la fiche : toutes les photos de l'option, ses détails, et pour qui écrit un éditeur avec l'aperçu de la carte en direct.
  function lireReglage(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  function garderReglage(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* navigation privée */ } }
  var O = { ouverte: false, ctx: null, articles: [], catalogue: {}, reglages: null, journal: {}, urls: {}, qte: {}, filtre: null, cat: '', q: '',
            vue: lireReglage('ax-o-vue', 'grille'), tri: lireReglage('ax-o-tri', ''), ouvert: {}, canal: null, charge: false, focusApres: null,
            texte: null, galerie: {}, nav: [], surligne: null };
  function admin() { return !!(O.ctx && O.ctx.admin); }
  function ecriture() { return !!(O.ctx && O.ctx.ecriture) && !(O.ctx && O.ctx.apercu); }
  function site() { return !admin(); }
  function aVoir(a, email) { var moi = email || (O.ctx && O.ctx.email); return !!(a.maj_par && a.maj_par.indexOf('@') > 0 && a.maj_par !== moi && (!a.vu_par_morgan_le || a.vu_par_morgan_le < a.maj_le)); }
  function pl(n) { return n > 1 ? 's' : ''; }
  // 22/12/2026 (Morgan : « une forme de récompense d'avoir fini, un peu ludique ») : barre d'avancement et écran « bravo »
  function prenomSite() { try { return (window.QG && QG.profil && QG.profil().prenom) || ''; } catch (e) { return ''; } }
  function barrePas(faits, total, lib) {
    var pct = total ? Math.round(faits * 100 / total) : 100;
    return '<section class="ax-pas-barre" aria-label="Avancement"><p><b>' + faits + '</b> sur ' + total + ' ' + esc(lib) + '<span>' + pct + ' %</span></p>' +
      '<div class="ax-pas-jauge" aria-hidden="true"><i style="width:' + pct + '%"></i></div></section>';
  }
  var FETES = {};
  var CONFETTIS = ['#D9ED4D', '#16a34a', '#14213D', '#F4A6C6', '#7CC4F2', '#F2B33D'];
  function recompense(cle, titre, texte, actions) {
    var premiere = !FETES[cle]; FETES[cle] = true;
    var conf = premiere ? '<div class="ax-confettis" aria-hidden="true">' + CONFETTIS.concat(CONFETTIS, CONFETTIS).map(function (c, i) {
      return '<i style="--c:' + c + ';--x:' + Math.round(Math.cos(i * 0.35) * (90 + (i % 4) * 40)) + 'px;--y:' + Math.round(-60 - (i % 5) * 28) + 'px;--r:' + (i * 47 % 360) + 'deg;--d:' + (i % 6) * 40 + 'ms"></i>'; }).join('') + '</div>' : '';
    return '<section class="ax-bravo' + (premiere ? ' anime' : '') + '" role="status">' + conf + '<div class="ax-bravo-rond" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23"/><path d="M15 27l7.5 7.5L38 19"/></svg></div>' +
      '<h2>' + esc(titre) + '</h2><p>' + esc(texte) + '</p>' + (actions ? '<div class="ax-bravo-acts">' + actions + '</div>' : '') + '</section>';
  }
  var SVG_LOUPE = '<svg class="ax-loupe" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
  var ICO_VUE = { grille: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z"/></svg>',
                  liste: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h3v3H2zM7 4.5h7M2 10h3v3H2zM7 11.5h7"/></svg>' };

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
    } else if (ecriture() && O.texte == null) {
      // Nom et description modifiables par le site seulement si la base a la fonction ainterexpo_article_texte (migration en attente)
      var t = await c.rpc('ainterexpo_article_texte', { p_code: '', p_libelle: null, p_description: null });
      O.texte = !(t.error && absente(t.error));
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
  function aRevoir(a) {
    if (a.cout_ht == null || a.statut === 'pas_propose' || !a.option_code || !O.catalogue[a.option_code]) return false;
    return Number(O.catalogue[a.option_code].prix_ht) !== prixPropose(a).prix;
  }
  var FILTRES = {
    a_faire: aFaire, rouge: function (a) { return etat(a).cle === 'rouge'; }, orange: function (a) { return etat(a).cle === 'orange'; },
    vert: function (a) { return etat(a).cle === 'vert'; }, gris: function (a) { return etat(a).cle === 'gris'; }, tous: function () { return true; },
    sans_photo: function (a) { return !a.photo_path && a.statut !== 'pas_propose'; }, tension: function (a) { return tension(a); },
    modifies: function (a) { return admin() ? aVoir(a) : a.maj_par === (O.ctx && O.ctx.email); }
  };
  var TRIS = [['afaire', 'À faire d\'abord'], ['rayon', 'Par rayon'], ['prix', 'Prix croissant'], ['prix_desc', 'Prix décroissant'], ['recent', 'Dernières modifiées']];
  function triActif() { return O.tri && TRIS.some(function (t) { return t[0] === O.tri; }) ? O.tri : (site() ? 'afaire' : 'rayon'); }
  function parOrdre(x, y) { return (x.ordre || 0) - (y.ordre || 0) || (x.code < y.code ? -1 : 1); }
  function comparer() {
    var t = triActif();
    if (t === 'afaire') return function (x, y) { return PRIO[etat(x).cle] - PRIO[etat(y).cle] || parOrdre(x, y); };
    if (t === 'prix' || t === 'prix_desc') {
      var s = t === 'prix' ? 1 : -1;
      return function (x, y) {
        var a = x.cout_ht == null ? null : Number(x.cout_ht), b = y.cout_ht == null ? null : Number(y.cout_ht);
        if (a == null || b == null) return a == null && b == null ? parOrdre(x, y) : (a == null ? 1 : -1);
        return s * (a - b) || parOrdre(x, y);
      };
    }
    if (t === 'recent') return function (x, y) { return String(y.maj_le || '').localeCompare(String(x.maj_le || '')) || parOrdre(x, y); };
    return parOrdre;
  }
  function groupee() { var t = triActif(); return !O.cat && (t === 'afaire' || t === 'rayon'); }
  function norm(s) { return UI && UI.normaliser ? UI.normaliser(s) : String(s || '').toLowerCase(); }
  function filtrer(sansRayon) {
    var q = norm(O.q), f = FILTRES[O.filtre] || FILTRES.tous;
    return O.articles.filter(function (a) {
      if (!sansRayon && O.cat && a.categorie !== O.cat) return false;
      if (!f(a)) return false;
      if (q && norm(a.libelle + ' ' + desc(a) + ' ' + (a.dimensions || '') + ' ' + (CAT[a.categorie] || '')).indexOf(q) < 0) return false;
      return true;
    }).sort(comparer());
  }
  function filtresEtat() {
    var tous = O.articles, n = { rouge: 0, orange: 0, vert: 0, gris: 0 };
    tous.forEach(function (a) { n[etat(a).cle]++; });
    var L = [['a_faire', 'À faire', n.rouge + n.orange, ''], ['rouge', 'À chiffrer', n.rouge, 'rouge'], ['orange', 'Notre estimation', n.orange, 'orange'],
             ['vert', 'Confirmé', n.vert, 'vert'], ['gris', 'Pas proposé', n.gris, 'gris'], ['tous', 'Toutes', tous.length, '']];
    if (tous.some(tension)) L.push(['tension', 'Quantité épuisée', tous.filter(tension).length, '']);
    L.push(['sans_photo', 'Sans photo', tous.filter(FILTRES.sans_photo).length, '']);
    var nm = tous.filter(FILTRES.modifies).length;
    if (nm || site()) L.push(['modifies', admin() ? 'Modifiées par le site' : 'Modifiées par toi', nm, '']);
    return L;
  }

  // 22/12/2026 (Morgan : « dès qu'il va dans Options, ça tombe sur ce qu'il doit remplir, aide-le ») : une option à la fois
  function aCompleter(a) { return aFaire(a) || (!!STOCK[a.categorie] && a.statut !== 'pas_propose' && a.stock == null); }
  function rangCat(c) { for (var i = 0; i < CATS.length; i++) if (CATS[i][0] === c) return i; return 99; }
  // D'abord l'essentiel (les options que FLORE propose aux exposants ou garde pour elle), puis le reste du catalogue, rayon par rayon
  function essentielle(a) { return !!(a.option_code || (Number(a.reserve_flore) || 0) > 0 || (O.qte && O.qte[a.code] && Number(O.qte[a.code].reserve_flore) > 0)); }
  function duLot(a) { return (O.lot === 'reste') !== essentielle(a); }
  function filePas() { return O.articles.filter(function (a) { return aCompleter(a) && duLot(a) && !O.passes[a.code]; }).sort(function (x, y) { return rangCat(x.categorie) - rangCat(y.categorie) || parOrdre(x, y); }); }
  function modePas() { return site() && ecriture() && O.pas !== false; }
  function rendrePas() {
    var z = $('#ax-vue'); if (!z) return;
    if (!O.lot) O.lot = O.articles.some(function (x) { return essentielle(x) && aCompleter(x); }) ? 'essentiel' : 'reste';
    var lot = O.articles.filter(duLot), total = lot.length, restants = lot.filter(aCompleter).length, file = filePas(), ess = O.lot === 'essentiel';
    var a = O.pasCourant && article(O.pasCourant);
    if (!a || O.passes[a.code] || (!aCompleter(a) && O.stockTouche !== a.code)) { a = file[0] || null; O.pasCourant = a ? a.code : null; O.stockTouche = null; }
    var h = '<header class="ax-o-tete"><div class="ax-o-titre"><h1>Options</h1><p>' + (ess ? 'D\'abord l\'essentiel : les ' + total + ' options dont FLORE a besoin. Ton prix hors taxes, puis combien tu en as.' : 'Ton catalogue complet, rayon par rayon. Tu peux t\'arrêter et revenir quand tu veux.') + '</p></div>' +
      '<div class="ax-o-actions"><button type="button" class="ui-btn" data-ax="tout">Voir tout le catalogue</button><button type="button" class="ui-btn ui-btn-principal" data-ax="ajouter">Ajouter une option</button></div></header>';
    h += barrePas(total - restants, total, ess ? 'options essentielles réglées' : 'options du catalogue réglées');
    if (!a) {
      var passees = Object.keys(O.passes).filter(function (c) { var x = article(c); return x && aCompleter(x); }).length;
      h += passees ? '<section class="ax-pas-fin"><h2>Plus que ' + passees + ' option' + pl(passees) + ' passée' + pl(passees) + '</h2><p>On y revient maintenant ou plus tard, rien ne presse.</p><button type="button" class="ui-btn ui-btn-principal" data-ax="reprendre">Les reprendre</button></section>'
        : ess ? recompense('essentiel', 'L\'essentiel est fait', 'Merci ' + prenomSite() + ' ! Ce sont les options dont FLORE a besoin. Reste ton catalogue complet, à ton rythme, rayon par rayon.',
            '<button type="button" class="ui-btn" data-ax="lot-reste">Continuer avec le catalogue</button><a class="ui-btn ui-btn-principal" href="#/questions">Passer aux questions</a>')
        : recompense('options', 'Tout ton catalogue est réglé', 'Merci ' + prenomSite() + ' ! Tes prix et tes quantités nous arrivent en direct. Si tu proposes autre chose, ajoute-le quand tu veux.',
          '<button type="button" class="ui-btn" data-ax="ajouter">Ajouter une option</button><a class="ui-btn ui-btn-principal" href="#/questions">Passer aux questions</a>');
      z.innerHTML = h; return;
    }
    var e = etat(a), url = a.photo_path && O.urls[a.photo_path], qte = !!STOCK[a.categorie] && a.statut !== 'pas_propose', n = 1;
    h += '<article class="ax-pas" data-code="' + esc(a.code) + '"><div class="ax-pas-visuel">' + (url ? '<img src="' + esc(url) + '" alt="">' : picto(a.categorie)) + '</div><div class="ax-pas-corps">' +
      '<p class="ax-pas-rayon">' + esc(CAT[a.categorie] || '') + (essentielle(a) ? ' · <span class="ax-pas-ess">Essentielle pour FLORE</span>' : '') + '</p><h2>' + tx(a.libelle) + '</h2>' + (desc(a) ? '<p class="ax-pas-desc">' + tx(desc(a)) + '</p>' : '');
    h += '<div class="ax-pas-etape"><h3><span>' + (n++) + '</span>Ton prix</h3>';
    if (e.cle === 'orange' && !O.ouvert[a.code]) h += '<p>On a noté <b>' + eur(a.cout_ht) + ' HT par ' + esc(UNITES[a.unite] || a.unite) + '</b>. C\'est juste ?</p><div class="ax-pas-btns"><button type="button" class="ui-btn ui-btn-principal" data-ax="confirmer">Oui, c\'est ça</button><button type="button" class="ui-btn" data-ax="ouvrir">Non, je corrige</button></div>';
    else if (e.cle === 'orange' || e.cle === 'rouge') h += '<p>Hors taxes, et l\'unité qui va avec.</p>' + formPrix(a, { cle: 'rouge' });
    else h += '<p class="ax-pas-ok">' + (a.statut === 'pas_propose' ? 'Pas proposé' : eur(a.cout_ht) + ' HT par ' + esc(UNITES[a.unite] || a.unite)) + ' <span aria-hidden="true">✓</span></p>';
    h += '</div>';
    if (qte) h += '<div class="ax-pas-etape"><h3><span>' + (n++) + '</span>Combien en as-tu ?</h3><p>Le nombre que tu peux louer pour le festival.</p>' + compteur('qte', a.stock, 'Quantité disponible chez Ainterexpo : ' + a.libelle, 'qte') + '</div>';
    var pret = !aCompleter(a);
    h += '<div class="ax-pas-bas">' + (e.cle === 'rouge' || e.cle === 'orange' ? '<button type="button" class="ax-act" data-ax="pas-propose">Je ne l\'ai pas</button>' : '') +
      '<button type="button" class="ax-act" data-ax="passer">Passer pour l\'instant</button>' + (pret ? '<button type="button" class="ui-btn ui-btn-principal" data-ax="suivant">Suivante</button>' : '') + '</div></div></article>';
    h += '<p class="ax-pas-reste">Encore ' + Math.max(0, file.length - (aCompleter(a) ? 1 : 0)) + ' après celle-ci.</p>';
    z.innerHTML = h;
  }
  function rendreOptions() {
    var z = $('#ax-vue'); if (!z) return;
    if (modePas()) return rendrePas();
    var tous = O.articles, n = { rouge: 0, orange: 0, vert: 0, gris: 0 }, w = ecriture();
    tous.forEach(function (a) { n[etat(a).cle]++; });
    var regles = n.vert + n.gris, total = tous.length;
    var nonVus = admin() ? tous.filter(function (a) { return aVoir(a); }).length : 0;
    var h = '<header class="ax-o-tete"><div class="ax-o-titre"><h1>Options</h1><p>' + (site()
        ? 'Ton catalogue pour FLORE : un prix hors taxes par option, et une photo quand tu peux.'
        : 'Ce qu\'Ainterexpo facture à FLORE, hors taxes. Rien ne change pour les exposants sans votre clic « Je valide ».') + '</p></div>' +
      '<div class="ax-o-actions">' + (admin() ? '<button type="button" class="ui-btn" data-ax="selection">Sélection FLORE <b class="ax-nb-sel">' + selection().length + '</b></button>' : '') +
      (site() && w ? '<button type="button" class="ui-btn" data-ax="pas">Une par une</button>' : '') + (w ? '<button type="button" class="ui-btn ui-btn-principal" data-ax="ajouter">Ajouter une option</button>' : '') + '</div></header>';
    h += '<section class="ax-avance" aria-label="Avancement"><p class="ax-avance-chiffre"><b>' + regles + '</b> sur <b>' + total + '</b> options réglées</p>' +
      '<div class="ax-seg" aria-hidden="true">' + ['vert', 'gris', 'orange', 'rouge'].map(function (k) { return n[k] ? '<i class="ax-seg-' + k + '" style="flex:' + n[k] + '"></i>' : ''; }).join('') + '</div>' +
      '<p class="ax-avance-detail">' + n.rouge + ' à chiffrer · ' + n.orange + ' estimation' + pl(n.orange) + ' à confirmer · ' + n.vert + ' confirmée' + pl(n.vert) + ' · ' + n.gris + ' pas proposée' + pl(n.gris) +
      (nonVus ? ' · <button type="button" class="ax-a-voir" data-filtre="modifies">' + nonVus + ' modification' + pl(nonVus) + ' du site à voir</button>' : '') + '</p></section>';
    var vis = filtrer(true), liste = filtrer();
    h += '<div class="ax-magasin"><aside class="ax-cote" aria-label="Rayons et états">' + cote(vis) + '</aside><div class="ax-etal">';
    h += '<div class="ax-outils"><label class="ax-cherche"><span class="ax-sr">Rechercher une option</span>' + SVG_LOUPE +
      '<input class="ax-recherche" type="search" placeholder="Rechercher : 32 A, moquette, nacelle" value="' + esc(O.q) + '"></label>' +
      '<div class="ax-outils-d"><span class="ax-compte" aria-live="polite">' + liste.length + ' option' + pl(liste.length) + '</span>' +
      '<label class="ax-etat-choix"><span class="ax-sr">État</span><select data-ax-etat>' + filtresEtat().map(function (f) { return '<option value="' + f[0] + '"' + (O.filtre === f[0] ? ' selected' : '') + '>' + esc(f[1]) + ' (' + f[2] + ')</option>'; }).join('') + '</select></label>' +
      '<label class="ax-tri"><span>Trier</span><select data-ax-tri>' + TRIS.map(function (t) { return '<option value="' + t[0] + '"' + (triActif() === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select></label>' +
      '<div class="ax-vues" role="group" aria-label="Affichage">' + [['grille', 'Grille'], ['liste', 'Liste']].map(function (v) {
        return '<button type="button" data-vue="' + v[0] + '" aria-pressed="' + (O.vue === v[0]) + '" aria-label="' + v[1] + '"' + (O.vue === v[0] ? ' class="actif"' : '') + '>' + ICO_VUE[v[0]] + '<span class="ax-vue-txt">' + v[1] + '</span></button>'; }).join('') + '</div></div></div>';
    if (site() && w) h += '<p class="ax-mode">' + (O.vue === 'liste'
      ? 'Écris le prix hors taxes et appuie sur Entrée : la ligne suivante s\'ouvre. « Pas proposé » si tu n\'as pas cette option.'
      : 'Clique sur une option pour ouvrir sa fiche : photos, prix, précisions. Pour chiffrer vite, passe en « Liste ».') + '</p>';
    if (!liste.length) h += '<div class="ax-vide">' + (O.filtre === 'a_faire' && !O.q ? (O.cat ? 'Tout est réglé dans ce rayon.' : 'Tout est réglé. Merci !') : 'Aucune option ne correspond.') +
      (O.filtre !== 'tous' ? ' <button type="button" class="ui-btn ui-btn-lien" data-filtre="tous">Voir toutes les options</button>' : '') + '</div>';
    else if (O.vue === 'liste') h += '<div class="ax-liste" role="list">' + liste.map(ligne).join('') + '</div>';
    else if (groupee()) {
      CATS.forEach(function (c) {
        var l = liste.filter(function (a) { return a.categorie === c[0]; }); if (!l.length) return;
        var tout = O.articles.filter(function (a) { return a.categorie === c[0]; }), r = tout.filter(function (a) { return !aFaire(a); }).length;
        h += '<section class="ax-section ax-rayon" id="ax-r-' + c[0] + '"><h2>' + picto(c[0]) + esc(c[1]) + ' <span>' + r + ' sur ' + tout.length + ' réglées</span></h2>' +
          '<div class="ax-grille">' + l.map(function (a) { return carte(a); }).join('') + tuileAjout(c[0]) + '</div></section>';
      });
    } else h += '<div class="ax-grille">' + liste.map(function (a) { return carte(a, { rayon: !O.cat }); }).join('') + tuileAjout(O.cat) + '</div>';
    h += '</div></div>';
    var focus = document.activeElement, garde = focus && focus.classList && focus.classList.contains('ax-recherche');
    z.innerHTML = h;
    if (garde) { var rr = $('.ax-recherche'); if (rr) { rr.focus(); rr.setSelectionRange(rr.value.length, rr.value.length); } }
    if (O.focusApres != null) {
      var lignes = $$('#ax-vue .ax-ligne'), i = O.focusApres; O.focusApres = null;
      for (var k = i; k < lignes.length; k++) { var inp = lignes[k].querySelector('input[name=prix]'); if (inp) { inp.focus(); inp.select(); lignes[k].scrollIntoView({ block: 'nearest' }); break; } }
    }
    // Téléphone : le rayon choisi reste visible dans la barre de rayons qui défile
    var actif = $('#ax-vue .ax-rayons .ax-rayon-btn.actif'), barre = actif && actif.parentNode;
    if (barre && barre.scrollWidth > barre.clientWidth) { var dx = actif.getBoundingClientRect().left - barre.getBoundingClientRect().left; if (dx < 0 || dx + actif.offsetWidth > barre.clientWidth) barre.scrollLeft += dx - 12; }
    if (O.surligne) {
      var s = $('#ax-vue [data-code="' + O.surligne + '"]'); O.surligne = null;
      if (s) { s.classList.add('ax-surligne'); s.scrollIntoView({ block: 'center' }); setTimeout(function () { s.classList.remove('ax-surligne'); }, 2600); }
    }
  }
  function tuileAjout(rayon) {
    return ecriture() ? '<button type="button" class="ax-tuile-ajout" data-ax="ajouter" data-rayon="' + esc(rayon || '') + '"><span aria-hidden="true">+</span>Ajouter une option' + (rayon ? ' dans ce rayon' : '') + '</button>' : '';
  }
  function cote(vis) {
    var h = '<div class="ax-cote-bloc"><h2>Rayons</h2><div class="ax-cote-liste ax-rayons">' +
      '<button type="button" class="ax-rayon-btn' + (!O.cat ? ' actif' : '') + '" data-cat="" aria-pressed="' + !O.cat + '"><span class="ax-rayon-nom">Tous les rayons</span>' + resteRayon(O.articles) + '</button>' +
      CATS.filter(function (c) { return O.articles.some(function (a) { return a.categorie === c[0]; }); }).map(function (c) {
        var l = O.articles.filter(function (a) { return a.categorie === c[0]; }), nv = vis.filter(function (a) { return a.categorie === c[0]; }).length;
        return '<button type="button" class="ax-rayon-btn' + (O.cat === c[0] ? ' actif' : '') + (nv ? '' : ' vide') + '" data-cat="' + c[0] + '" aria-pressed="' + (O.cat === c[0]) + '">' +
          picto(c[0]) + '<span class="ax-rayon-nom">' + esc(c[1]) + '</span>' + resteRayon(l) + '</button>';
      }).join('') + '</div></div>';
    h += '<div class="ax-cote-bloc ax-cote-etats"><h2>État</h2><div class="ax-cote-liste">' + filtresEtat().map(function (f) {
      return '<button type="button" class="ax-etat-btn' + (O.filtre === f[0] ? ' actif' : '') + '" aria-pressed="' + (O.filtre === f[0]) + '" data-filtre="' + f[0] + '">' +
        (f[3] ? '<span class="ax-pt ax-pt-' + f[3] + '"></span>' : '<span class="ax-pt ax-pt-vide"></span>') + '<span class="ax-rayon-nom">' + esc(f[1]) + '</span><b>' + f[2] + '</b></button>'; }).join('') + '</div></div>';
    if (admin()) {
      var g = O.reglages;
      h += '<p class="ax-marge">' + (g ? 'Marge sur les options exposants : <b>' + String(g.marge_pct).replace('.', ',') + ' %</b>, ' + (g.arrondi === 'centime' ? 'au centime' : 'arrondi à l\'euro supérieur') +
        '. <button type="button" class="ui-btn ui-btn-lien" data-ax="marge">Modifier</button>' : 'Réglage de la marge indisponible (15 % par défaut).') + '</p>';
    }
    return h;
  }
  function resteRayon(l) {
    var rf = l.filter(aFaire).length;
    return rf ? '<span class="ax-reste" title="' + rf + ' à faire sur ' + l.length + '">' + rf + '</span>' : '<span class="ax-fini">fait</span>';
  }

  // Photo d'exemple (Wikimedia Commons) : chemin « articles/<code>/exemple-… », crédit noté en fin de description entre crochets ; caché dès que la photo est remplacée
  var RE_CREDIT = /\s*\[Photo d'exemple : ([^\]]+)\]\s*$/;
  function desc(a) { return String(a.description || '').replace(RE_CREDIT, ''); }
  function credit(a) { var m = /\/exemple-/.test(a.photo_path || '') && RE_CREDIT.exec(a.description || ''); return m ? m[1] : ''; }

  // Carte produit. opt.apercu : aperçu dans l'éditeur (sans geste) ; opt.url : photo locale pas encore envoyée ; opt.rayon : nom du rayon au-dessus du nom
  function visuel(a, opt) {
    var url = opt.url || (a.photo_path && O.urls[a.photo_path]), cr = credit(a);
    var img = url ? '<img src="' + esc(url) + '" alt="" loading="lazy">' : '<span class="ax-visuel-vide">' + picto(a.categorie) + (opt.apercu || !ecriture() ? '<small>Pas encore de photo</small>' : '') + '</span>';
    var h = '<div class="ax-visuel' + (url ? ' a-photo' : '') + '">';
    h += opt.apercu ? '<div class="ax-visuel-in">' + img + '</div>' : '<button type="button" class="ax-visuel-in" data-ax="fiche" tabindex="-1" aria-hidden="true">' + img + '</button>';
    if (cr && url) h += '<span class="ax-photo-exemple" title="Photo d\'exemple : ' + esc(cr) + '">Exemple</span>';
    if (!opt.apercu && !url && ecriture()) h += '<label class="ax-visuel-ajout"><input type="file" accept="image/jpeg,image/png,image/webp" hidden>' + SVG_PHOTO + '<b>Ajouter une photo</b></label>';
    return h + '</div>';
  }
  function prixHTML(a, e) {
    var u = UNITES[a.unite] || a.unite;
    if (a.cout_ht == null) return '<p class="ax-prix ax-sans-prix">' + (e.cle === 'gris' ? 'Pas proposé par Ainterexpo' : 'Prix à indiquer') + '</p>';
    var j = admin() && O.journal[a.code], ancien = j && j.avant != null && aVoir(a) && Number(j.avant) !== Number(a.cout_ht) ? '<s>' + eur(j.avant) + '</s> ' : '';
    return '<p class="ax-prix' + (e.cle === 'gris' ? ' ax-prix-gris' : '') + '">' + ancien + '<b>' + eur(a.cout_ht) + '</b> HT <span>/ ' + esc(u) + '</span>' +
      (e.cle === 'orange' ? '<em>' + (site() ? 'notre estimation, à confirmer' : 'estimation FLORE') + '</em>' : '') + '</p>';
  }
  function carte(a, opt) {
    opt = opt || {};
    var e = etat(a);
    var h = '<article class="ax-carte ax-' + e.cle + (!opt.apercu && admin() && aVoir(a) ? ' ax-nouveau' : '') + '"' + (opt.apercu ? '' : ' data-code="' + esc(a.code) + '"') + '>' + visuel(a, opt);
    h += '<div class="ax-infos">';
    h += '<p class="ax-infos-haut"><span class="ax-pill ax-pill-' + e.cle + '">' + e.lib + '</span>' + (opt.rayon ? '<span class="ax-infos-rayon">' + esc(CAT[a.categorie] || '') + '</span>' : '') + '</p>';
    h += '<h3>' + (opt.apercu ? tx(a.libelle || 'Nom de l\'option') : '<button type="button" class="ax-lien" data-ax="fiche">' + tx(a.libelle) + '</button>') + '</h3>';
    h += prixHTML(a, e);
    if (desc(a)) h += '<p class="ax-infos-desc">' + tx(desc(a)) + '</p>';
    if (!opt.apercu) {
      if (STOCK[a.categorie] && a.statut !== 'pas_propose') h += qteCarte(a);
      h += actionsCarte(a, e);
    }
    return h + '</div></article>';
  }
  function qteCarte(a) {
    if (site()) return '<div class="ax-qte-carte"><span>Combien en as-tu ?</span>' +
      (ecriture() ? compteur('qte', a.stock, 'Quantité disponible chez Ainterexpo : ' + a.libelle, 'qte') : '<b>' + (a.stock == null ? 'à indiquer' : a.stock) + '</b>') + '</div>';
    var x = O.qte[a.code] || {}, r = x.reserve_flore != null ? x.reserve_flore : (a.reserve_flore || 0), lie = !!a.option_code;
    var dispo = a.stock == null ? 'Quantité Ainterexpo à venir' : a.stock + ' chez Ainterexpo' + (x.reste != null ? ' · reste ' + x.reste : '');
    return '<div class="ax-qte-carte' + (tension(a) ? ' ax-qte-tendu' : '') + '"><span>' + (lie ? 'Gardé par FLORE' : 'Pris par FLORE') + '</span>' +
      (ecriture() ? compteur('res', r, (lie ? 'Quantité gardée par FLORE : ' : 'Quantité prise par FLORE : ') + a.libelle, 'res') : '<b>' + r + '</b>') + '<small>' + esc(dispo) + '</small></div>';
  }
  function actionsCarte(a, e) {
    var act = [];
    if (ecriture()) {
      if (e.cle === 'rouge') act.push('<button type="button" class="ui-btn ui-btn-principal ui-btn-petit" data-ax="prix">Indiquer le prix</button>');
      else if (e.cle === 'orange') act.push('<button type="button" class="ui-btn ui-btn-principal ui-btn-petit" data-ax="confirmer">Je confirme</button><button type="button" class="ax-act" data-ax="prix">Corriger</button>');
    }
    if (admin() && aVoir(a)) act.push('<span class="ax-modif">Modifié par Ainterexpo le ' + date(a.maj_le) + '</span><button type="button" class="ax-act ax-act-fort" data-ax="vu">Vu</button>');
    if (admin() && aRevoir(a)) act.push('<button type="button" class="ax-chip" data-ax="fiche">Prix exposant à revoir</button>');
    return act.length ? '<div class="ax-carte-acts">' + act.join('') + '</div>' : '';
  }

  // Vue « Liste » : une ligne par option, le prix se saisit dans la ligne, Entrée passe à la suivante
  function ligne(a) {
    var e = etat(a), w = ecriture(), ouvert = !!O.ouvert[a.code], url = a.photo_path && O.urls[a.photo_path];
    var formVisible = w && (e.cle === 'rouge' || e.cle === 'orange' || ouvert);
    var h = '<div class="ax-ligne ax-' + e.cle + (admin() && aVoir(a) ? ' ax-nouveau' : '') + '" data-code="' + esc(a.code) + '" role="listitem">';
    h += '<button type="button" class="ax-ligne-img" data-ax="fiche" tabindex="-1" aria-hidden="true">' + (url ? '<img src="' + esc(url) + '" alt="" loading="lazy">' : picto(a.categorie)) + '</button>';
    h += '<div class="ax-ligne-nom"><p><span class="ax-pill ax-pill-' + e.cle + '">' + e.lib + '</span>' + (a.statut === 'propose_ainterexpo' ? '<span class="ax-tag">Ajoutée par Ainterexpo</span>' : '') + '</p>' +
      '<h3><button type="button" class="ax-lien" data-ax="fiche">' + tx(a.libelle) + '</button></h3><small>' + esc(CAT[a.categorie] || '') + (desc(a) ? ' · ' + tx(desc(a)) : '') + '</small></div>';
    h += '<div class="ax-ligne-prix">' + (formVisible ? formPrix(a, e) : prixHTML(a, e)) + '</div>';
    var acts = [];
    if (STOCK[a.categorie] && a.statut !== 'pas_propose') acts.push(qteCarte(a));
    if (w && (e.cle === 'rouge' || e.cle === 'orange')) acts.push('<button type="button" class="ax-act" data-ax="pas-propose">Pas proposé</button>');
    if (w && !formVisible) acts.push('<button type="button" class="ax-act" data-ax="ouvrir">' + (e.cle === 'gris' ? 'Finalement, je le propose' : 'Modifier le prix') + '</button>');
    if (ouvert) acts.push('<button type="button" class="ax-act" data-ax="fermer">Annuler</button>');
    if (admin() && aVoir(a)) acts.push('<button type="button" class="ax-act ax-act-fort" data-ax="vu">Vu</button>');
    return h + '<div class="ax-ligne-acts">' + acts.join('') + '</div></div>';
  }
  function formPrix(a, e) {
    var v = a.cout_ht != null ? String(Number(a.cout_ht)).replace('.', ',') : '', conf = e.cle === 'orange';
    return '<form class="ax-saisie" data-ax-form="prix" data-init="' + esc(v) + '" data-unite="' + esc(a.unite) + '" data-conf="' + (conf ? 1 : 0) + '">' +
      '<label class="ax-champ-prix"><span class="ax-sr">Prix HT en euros de ' + esc(a.libelle) + '</span><input name="prix" inputmode="decimal" autocomplete="off" enterkeyhint="next" placeholder="' + (site() ? 'Ton prix' : 'Prix') + '" value="' + esc(v) + '"><i>€ HT</i></label>' +
      '<label class="ax-champ-unite"><span class="ax-sr">Unité</span><select name="unite">' + optionsUnite(a.unite) + '</select></label>' +
      '<button class="ui-btn ui-btn-principal ax-ok">' + (conf ? 'Je confirme' : 'Enregistrer') + '</button></form>';
  }
  function optionsUnite(u) { return Object.keys(UNITES).map(function (k) { return '<option value="' + k + '"' + (k === u ? ' selected' : '') + '>par ' + UNITES[k] + '</option>'; }).join(''); }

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
  // Détail des quantités dans la fiche (admin), en lecture : les gestes restent sur la carte
  function blocQuantites(a) {
    var s = a.stock, x = O.qte[a.code] || { stock: s, reserve_flore: a.reserve_flore || 0, demande: 0, reste: s == null ? null : s - (a.reserve_flore || 0), articles_lies: a.option_code ? 1 : 0 };
    var lie = !!a.option_code, r = x.reserve_flore || 0;
    var h = '<div class="ax-qtes" role="group" aria-label="Quantités de ' + esc(a.libelle) + '">';
    h += '<div class="ax-q-ligne ax-q-site"><span>Chez Ainterexpo</span><b' + (s == null ? ' class="ax-q-vide"' : '') + ' title="Remplie par Ainterexpo">' + (s == null ? 'à indiquer' : s) + '</b></div>';
    h += '<div class="ax-q-ligne"><span>' + (lie ? 'Gardé par FLORE' : 'Pris par FLORE') + '</span><b>' + r + '</b></div>';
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
    a.stock = n; if (champ) champ.value = n == null ? '' : n; O.stockTouche = a.code;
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
    if (!O.qte[a.code]) O.qte[a.code] = { code: a.code };
    O.qte[a.code].reserve_flore = n; if (champ) champ.value = n;
    clearTimeout(qteMinuteurs['r' + a.code]);
    qteMinuteurs['r' + a.code] = setTimeout(async function () {
      try { await rpc('ainterexpo_reserve_maj', { p_code: a.code, p_reserve: n }); toast(a.libelle + ' : ' + n + ' pris par FLORE.'); await recharger(); }
      catch (e) { toast(erreurTexte(e), 'erreur'); recharger(); }
    }, 700);
  }

  // Côté admin : lien avec l'option vue par les exposants (dans la fiche)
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
    if (!ok) return false;
    b.disabled = true;
    var r = await api.client.from('options_catalogue').update({ actif: vers }).eq('code', code).select('code');
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) throw new Error('Option exposant introuvable.');
    toast(vers ? 'Visible par les exposants.' : 'Masquée aux exposants.');
    await recharger(); return true;
  }
  function catExpo(c) { return { electricite: 'electricite', eau: 'eau', froid: 'froid', mobilier: 'mobilier', structure: 'separation' }[c] || null; }

  function article(code) { return O.articles.filter(function (a) { return a.code === code; })[0]; }
  async function majPrix(a, prix, unite, statut, infos) {
    infos = infos || a;
    return rpc('ainterexpo_article_maj', { p_code: a.code, p_cout_ht: prix, p_unite: unite, p_stock: infos.stock, p_dimensions: infos.dimensions,
      p_commentaire: infos.commentaire_ainterexpo, p_statut: statut || 'confirme', p_photo_path: null });
  }
  // Nom et description : l'admin écrit dans la table ; le site passe par ainterexpo_article_texte (si la base l'a). Le crédit d'une photo d'exemple est gardé.
  function texteModifiable() { return ecriture() && (admin() || O.texte === true); }
  async function majTexte(a, libelle, description) {
    var cr = credit(a), d = String(description || '').trim();
    if (cr) d = (d ? d + ' ' : '') + '[Photo d\'exemple : ' + cr + ']';
    if (admin()) {
      var r = await api.client.from('ainterexpo_articles').update({ libelle: libelle, description: d || null }).eq('code', a.code).select('code');
      if (r.error) throw r.error;
      if (!(r.data || []).length) throw new Error('Le nom n\'a pas pu être modifié.');
      return;
    }
    return rpc('ainterexpo_article_texte', { p_code: a.code, p_libelle: libelle, p_description: d || null });
  }
  async function recharger() { try { await lireOptions(); } catch (e) { toast(erreurTexte(e), 'erreur'); } if (O.ouverte) rendreOptions(); majPastilles(); }
  function remonter() {
    var t = $('#ax-vue .ax-magasin'); if (!t) return;
    var y = t.getBoundingClientRect().top + window.scrollY - 8;
    if (window.scrollY > y) window.scrollTo(0, y);
  }

  async function clicOptions(ev) {
    var b = ev.target.closest('[data-filtre],[data-cat],[data-ax],[data-vue]');
    if (!b) {
      var c = ev.target.closest('.ax-carte[data-code]');
      if (c && !ev.target.closest('input,select,label,textarea,form,a,.ax-qte-carte,.ax-carte-acts')) return ouvrirFiche(article(c.dataset.code));
      return;
    }
    if (b.tagName === 'FORM' || b.tagName === 'INPUT') return;
    if (b.dataset.vue) { O.vue = b.dataset.vue; garderReglage('ax-o-vue', O.vue); return rendreOptions(); }
    if (b.dataset.filtre) { O.filtre = b.dataset.filtre; rendreOptions(); return remonter(); }
    if (b.dataset.cat != null && !b.dataset.ax) { O.cat = O.cat === b.dataset.cat ? '' : b.dataset.cat; rendreOptions(); return remonter(); }
    var act = b.dataset.ax, el = b.closest('[data-code]'), a = el && article(el.dataset.code);
    try {
      if (act === 'ajouter') return ouvrirAjout(b.dataset.rayon != null ? b.dataset.rayon : O.cat);
      if (act === 'selection') return ouvrirSelection();
      if (act === 'marge') return reglerMarge(b);
      if (act === 'tout') { O.pas = false; rendreOptions(); return remonter(); }
      if (act === 'pas') { O.pas = true; rendreOptions(); return remonter(); }
      if (act === 'reprendre') { O.passes = {}; return rendreOptions(); }
      if (act === 'lot-reste') { O.lot = 'reste'; O.passes = {}; rendreOptions(); return remonter(); }
      if (!a) return;
      if (act === 'passer') { O.passes[a.code] = true; O.pasCourant = null; O.stockTouche = null; delete O.ouvert[a.code]; rendreOptions(); return remonter(); }
      if (act === 'suivant') { O.pasCourant = null; O.stockTouche = null; rendreOptions(); return remonter(); }
      if (act === 'fiche') return ouvrirFiche(a);
      if (act === 'prix') return ouvrirFiche(a, { focus: 'prix' });
      if (act === 'confirmer') {
        b.disabled = true; await majPrix(a, a.cout_ht, a.unite, 'confirme');
        toast('« ' + a.libelle + ' » : ' + eur(a.cout_ht) + ' HT par ' + UNITES[a.unite] + ', confirmé.'); return recharger();
      }
      if (act === 'ouvrir') { O.ouvert[a.code] = true; rendreOptions(); var p = $('#ax-vue [data-code="' + a.code + '"] input[name=prix]'); if (p) { p.focus(); p.select(); } return; }
      if (act === 'fermer') { delete O.ouvert[a.code]; return rendreOptions(); }
      if (act === 'res-plus' || act === 'res-moins') { var cr = el.querySelector('[data-ax-res]'), r0 = (O.qte[a.code] && O.qte[a.code].reserve_flore) || 0; return changerReserve(a, Math.max(0, r0 + (act === 'res-plus' ? 1 : -1)), cr); }
      if (act === 'qte-plus' || act === 'qte-moins') { var champ = el.querySelector('[data-ax-qte]'); return changerStock(a, Math.max(0, (a.stock || 0) + (act === 'qte-plus' ? 1 : -1)), champ); }
      if (act === 'pas-propose') {
        b.disabled = true; await majPrix(a, a.cout_ht, a.unite, 'pas_propose'); delete O.ouvert[a.code];
        toast('« ' + a.libelle + ' » : pas proposé par Ainterexpo.'); return recharger();
      }
      if (act === 'vu') { var r = await api.client.from('ainterexpo_articles').update({ vu_par_morgan_le: new Date().toISOString() }).eq('code', a.code); if (r.error) throw r.error; return recharger(); }
    } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
  }

  // Saisie dans la vue « Liste »
  async function soumettreOptions(ev) {
    var f = ev.target.closest('form[data-ax-form="prix"]'); if (!f) return;
    ev.preventDefault();
    var d = new FormData(f), prix = nombre(d.get('prix'));
    if (isNaN(prix)) return toast('Indique un prix valide, par exemple 45 ou 12,50.', 'erreur');
    if (prix == null) return toast('Indique le prix HT.', 'erreur');
    var bouton = f.querySelector('button:not([type=button])'); if (bouton) bouton.disabled = true;
    try {
      var el = f.closest('[data-code]'), a = article(el.dataset.code), unite = d.get('unite');
      var idx = $$('#ax-vue .ax-ligne').indexOf(el);
      await majPrix(a, prix, unite, 'confirme');
      delete O.ouvert[a.code];
      toast('« ' + a.libelle + ' » : ' + eur(prix) + ' HT par ' + UNITES[unite] + ', confirmé.');
      O.focusApres = O.viaClavier ? idx : null;
      await recharger();
    } catch (e) { if (bouton) bouton.disabled = false; toast(erreurTexte(e), 'erreur'); }
  }

  async function valider(a, b) {
    var o = O.catalogue[a.option_code], p = prixPropose(a);
    var ok = await UI.confirmer(b, { texte: 'Passer « ' + o.libelle + ' » à ' + eur(p.prix) + ' HT pour les exposants ?',
      consequence: 'L\'espace exposant affichera ce prix tout de suite (coût ' + eur(p.cout) + ' HT). Les options déjà figées ne changent pas.', ok: 'Je valide' });
    if (!ok) return false;
    var r = await api.client.from('options_catalogue').update({ cout_ht: p.cout, prix_ht: p.prix }).eq('code', a.option_code).select('code');
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) throw new Error('Option exposant introuvable.');
    toast('Prix exposant mis à jour : ' + eur(p.prix) + ' HT.');
    await recharger(); return true;
  }
  async function proposer(a, b) {
    var p = prixPropose(a);
    var ok = await UI.confirmer(b, { texte: 'Proposer « ' + a.libelle + ' » aux exposants à ' + eur(p.prix) + ' HT ?',
      consequence: 'L\'option est créée au prix de ' + eur(p.prix) + ' HT (coût ' + eur(p.cout) + ' HT), masquée : vous la rendez visible d\'un clic.', ok: 'Je valide' });
    if (!ok) return false;
    var code = ('ax_' + a.code).slice(0, 60);
    var ordre = Object.keys(O.catalogue).length * 10 + 10;
    var r = await api.client.from('options_catalogue').insert({ code: code, libelle: a.libelle.slice(0, 200), categorie: catExpo(a.categorie), unite: a.unite,
      cout_ht: p.cout, prix_ht: p.prix, quantite_max: 10, actif: false, ordre: ordre });
    if (r.error) throw r.error;
    var l = await api.client.from('ainterexpo_articles').update({ option_code: code }).eq('code', a.code).select('code');
    if (l.error) throw l.error;
    if (!(l.data || []).length) throw { message: 'Option créée, mais pas reliée à l\'article : droits insuffisants.' };
    toast('Option créée, encore masquée aux exposants.');
    await recharger(); return true;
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

  // ------------------------------------------------------------------ Fiche produit (panneau)
  // Galerie (toutes les photos de articles/<code>/, la principale d'abord), détails, et pour qui écrit : éditeur + aperçu de la carte en direct.
  // Flèches du panneau (et Alt + flèche) : option précédente ou suivante dans la liste affichée.
  function ouvrirFiche(a, opt) {
    if (!a) return;
    opt = opt || {};
    if (!opt.garderNav || !O.nav.length) O.nav = filtrer().map(function (x) { return x.code; });
    var i = O.nav.indexOf(a.code), prec = i > 0 ? O.nav[i - 1] : null, suiv = i >= 0 && i < O.nav.length - 1 ? O.nav[i + 1] : null;
    var el = construireFiche(a, suiv);
    UI.panneau.ouvrir({ titre: a.libelle, contenu: el,
      precedent: prec ? function () { ouvrirFiche(article(prec), { garderNav: true }); } : null,
      suivant: suiv ? function () { ouvrirFiche(article(suiv), { garderNav: true }); } : null });
    dessinerGalerie(el, a);
    brancherFiche(el, a, suiv);
    chargerGalerie(a, el);
    if (opt.focus === 'prix') { var p = el.querySelector('.ax-editeur input[name=prix]'); if (p) { p.focus(); p.select(); p.scrollIntoView({ block: 'center' }); } }
  }
  function construireFiche(a, suiv) {
    var e = etat(a), w = ecriture();
    var el = document.createElement('div'); el.className = 'ax-produit';
    var h = '<div class="ax-galerie"></div>';
    if (w) h += '<label class="ax-depot" tabindex="0">' + SVG_PHOTO + '<span>' + (credit(a) ? 'Remplace la photo d\'exemple par la tienne : glisse-la ici, ou <u>choisis un fichier</u>' : 'Ajoute des photos : glisse-les ici, ou <u>choisis des fichiers</u>') +
      '</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden></label>';
    if (credit(a)) h += '<p class="ax-credit">Photo d\'exemple : ' + esc(credit(a)) + '.' + (site() ? ' Remplace-la par celle de ton matériel quand tu peux.' : '') + '</p>';
    h += '<div class="ax-produit-tete"><p class="ax-produit-fil">' + picto(a.categorie) + '<span>' + esc(CAT[a.categorie] || a.categorie) + '</span><span class="ax-pill ax-pill-' + e.cle + '">' + e.lib + '</span>' +
      (a.statut === 'propose_ainterexpo' ? '<span class="ax-tag">Ajoutée par Ainterexpo</span>' : '') + '</p>' + prixHTML(a, e) + '</div>';
    if (desc(a)) h += '<p class="ax-produit-desc">' + tx(desc(a)) + '</p>';
    var dl = [];
    if (a.dimensions) dl.push(['Dimensions, modèle', tx(a.dimensions)]);
    if (STOCK[a.categorie] && a.statut !== 'pas_propose' && site()) dl.push(['Quantité disponible', a.stock == null ? 'à indiquer' : String(a.stock)]);
    if (a.commentaire_ainterexpo) dl.push([site() ? 'Ta précision' : 'Précision d\'Ainterexpo', tx(a.commentaire_ainterexpo)]);
    if (a.ce_qu_on_sait) dl.push(['Ce qu\'on sait', tx(a.ce_qu_on_sait)]);
    if (admin() && a.source) dl.push(['Source', tx(a.source)]);
    if (admin() && aVoir(a)) dl.push(['Modifié', 'par Ainterexpo le ' + esc(date(a.maj_le))]);
    if (dl.length) h += '<dl class="ax-carac">' + dl.map(function (d) { return '<div><dt>' + d[0] + '</dt><dd>' + d[1] + '</dd></div>'; }).join('') + '</dl>';
    if (admin() && aVoir(a)) h += '<p><button type="button" class="ax-act ax-act-fort" data-fiche="vu">Vu</button></p>';
    if (admin() && STOCK[a.categorie] && a.statut !== 'pas_propose') h += blocQuantites(a);
    if (admin()) { var lx = lienExposant(a); if (lx) h += '<div class="ax-produit-expo"><h3>Espace exposant</h3>' + lx + '</div>'; }
    if (w) h += editeur(a, e, suiv);
    el.innerHTML = h;
    return el;
  }
  function editeur(a, e, suiv) {
    var v = a.cout_ht != null ? String(Number(a.cout_ht)).replace('.', ',') : '', s = site();
    var titre = e.cle === 'rouge' ? (s ? 'Indique ton prix' : 'Indiquer le prix') : e.cle === 'orange' ? (s ? 'Confirme ou corrige notre estimation' : 'Confirmer le prix') : 'Modifier cette option';
    var ok = e.cle === 'orange' ? 'Je confirme' : e.cle === 'gris' ? 'Je le propose à ce prix' : 'Enregistrer';
    var h = '<section class="ax-editeur"><h3>' + titre + '</h3><div class="ax-editeur-cadre"><form class="ax-editeur-form" novalidate>';
    h += '<div class="ax-editeur-prix"><label class="ax-champ-prix"><span>Prix HT</span><input name="prix" inputmode="decimal" autocomplete="off" value="' + esc(v) + '" placeholder="Ex. 45"><i>€ HT</i></label>' +
      '<label><span>Unité</span><select name="unite">' + optionsUnite(a.unite) + '</select></label></div>';
    if (texteModifiable()) h += '<label><span>Nom</span><input name="libelle" maxlength="200" value="' + esc(a.libelle) + '"></label>' +
      '<label><span>Description</span><textarea name="description" rows="3" maxlength="1900">' + esc(desc(a)) + '</textarea></label>';
    h += '<label><span>Dimensions, modèle, couleur</span><input name="dimensions" maxlength="200" value="' + esc(a.dimensions || '') + '"></label>';
    if (s && STOCK[a.categorie]) h += '<label><span>Combien en as-tu ?</span><input name="stock" inputmode="numeric" value="' + (a.stock == null ? '' : a.stock) + '"></label>';
    h += '<label><span>' + (s ? 'Ta précision (ce qui est compris, délai, conditions)' : 'Précision d\'Ainterexpo') + '</span><textarea name="commentaire" rows="2" maxlength="2000">' + esc(a.commentaire_ainterexpo || '') + '</textarea></label>';
    h += '<div class="ax-editeur-btns"><button class="ui-btn ui-btn-principal" data-suite="0" data-ok="' + esc(ok) + '">' + ok + '</button>' +
      (suiv ? '<button class="ui-btn" data-suite="1">Enregistrer et suivante</button>' : '') + '</div>';
    h += '</form><div class="ax-editeur-apercu"><p>Aperçu de la carte</p><div class="ax-apercu-carte">' + carte(a, { apercu: true }) + '</div></div></div>';
    var gestes = [];
    if (a.statut !== 'pas_propose') gestes.push('<button type="button" class="ui-btn ui-btn-lien" data-fiche="pas-propose">' + (s ? 'Je ne propose pas cette option' : 'Ainterexpo ne propose pas cette option') + '</button>');
    if (a.statut === 'propose_ainterexpo' && !a.option_code) gestes.push('<button type="button" class="ui-btn ui-btn-danger ui-btn-petit" data-fiche="retirer">Supprimer cette option</button>');
    if (gestes.length) h += '<div class="ax-editeur-gestes">' + gestes.join('') + '</div>';
    return h + '</section>';
  }
  function apercuDepuis(form, a) {
    var t = Object.assign({}, a), p = nombre(form.prix.value);
    if (p != null && !isNaN(p)) { t.cout_ht = p; if (a.statut !== 'propose_ainterexpo') t.statut = 'confirme'; }
    t.unite = form.unite.value;
    if (form.libelle) t.libelle = form.libelle.value.trim() || a.libelle;
    if (form.description) { var cr = credit(a); t.description = form.description.value.trim() + (cr ? ' [Photo d\'exemple : ' + cr + ']' : ''); }
    return t;
  }
  function dessinerGalerie(el, a, sel) {
    var g = el.querySelector('.ax-galerie'); if (!g) return;
    var chemins = O.galerie[a.code] || (a.photo_path && O.urls[a.photo_path] ? [a.photo_path] : []), w = ecriture();
    if (!sel || chemins.indexOf(sel) < 0) sel = chemins[0] || '';
    el.dataset.sel = sel;
    var url = sel && O.urls[sel];
    var h = '<div class="ax-galerie-grande">' + (url
      ? '<button type="button" class="ax-galerie-zoom" data-fiche="zoom" aria-label="Agrandir la photo"><img src="' + esc(url) + '" alt="' + esc(a.libelle) + '"></button>' + (/\/exemple-/.test(sel) ? '<span class="ax-photo-exemple">Exemple</span>' : '')
      : '<div class="ax-galerie-vide">' + picto(a.categorie) + '<span>' + (w ? 'Pas encore de photo : ajoute la première juste en dessous.' : 'Pas encore de photo') + '</span></div>') + '</div>';
    if (chemins.length > 1) h += '<div class="ax-vignettes" role="group" aria-label="Photos de l\'option">' + chemins.map(function (p, k) {
      return '<button type="button" class="ax-vignette' + (p === sel ? ' actif' : '') + '" data-fiche="vignette" data-chemin="' + esc(p) + '" aria-pressed="' + (p === sel) + '" aria-label="Photo ' + (k + 1) + (p === a.photo_path ? ', principale' : '') + '"><img src="' + esc(O.urls[p]) + '" alt=""></button>'; }).join('') + '</div>';
    if (w && url) h += '<div class="ax-galerie-outils">' + (sel !== a.photo_path ? '<button type="button" class="ui-btn ui-btn-petit" data-fiche="principale">Mettre en photo principale</button>' : (chemins.length > 1 ? '<span class="ax-galerie-note">Photo principale, montrée sur la carte</span>' : '')) +
      '<button type="button" class="ui-btn ui-btn-lien" data-fiche="retirer-photo">Retirer cette photo</button></div>';
    g.innerHTML = h;
  }
  async function chargerGalerie(a, el) {
    var st = api.client.storage.from('ainterexpo');
    try {
      var r = await st.list('articles/' + a.code, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } });
      if (r.error) throw r.error;
      var chemins = (r.data || []).filter(function (f) { return f.id && /\.(jpe?g|png|webp)$/i.test(f.name); }).map(function (f) { return 'articles/' + a.code + '/' + f.name; })
        .filter(function (p) { return p !== a.photo_path && !/\/exemple-/.test(p); });
      if (a.photo_path) chemins.unshift(a.photo_path);
      var manque = chemins.filter(function (p) { return !O.urls[p]; });
      if (manque.length) { var s = await st.createSignedUrls(manque, 3600); (s.data || []).forEach(function (x) { if (x.signedUrl) O.urls[x.path] = x.signedUrl; }); }
      O.galerie[a.code] = chemins.filter(function (p) { return O.urls[p]; });
      if (el.isConnected) dessinerGalerie(el, a, el.dataset.sel);
    } catch (e) { /* la photo principale reste affichée */ }
  }
  function zoomGalerie(a, sel) {
    var l = (O.galerie[a.code] || [sel]).filter(function (p) { return p && O.urls[p]; }); if (!l.length || !(UI && UI.visionneuse)) return;
    UI.visionneuse.ouvrir({ titre: a.libelle, index: Math.max(0, l.indexOf(sel)), elements: l.map(function (p, k) {
      var webp = /\.webp$/i.test(p);
      return { titre: a.libelle, sous: /\/exemple-/.test(p) && credit(a) ? 'Photo d\'exemple : ' + credit(a) : (l.length > 1 ? 'Photo ' + (k + 1) + ' sur ' + l.length : (CAT[a.categorie] || '')),
               format: webp ? 'image/webp' : 'image/jpeg', nom: a.code + '-' + (k + 1) + (webp ? '.webp' : '.jpg'), url: function () { return O.urls[p]; } };
    }) });
  }
  function rouvrir(code) { var na = article(code); if (na) ouvrirFiche(na, { garderNav: true }); else UI.panneau.fermer(); }
  function brancherFiche(el, a, suiv) {
    var form = el.querySelector('.ax-editeur-form');
    if (form) {
      var bOk = form.querySelector('[data-suite="0"]'), init = form.prix.value.trim();
      form.addEventListener('input', function () {
        var c = el.querySelector('.ax-apercu-carte'); if (c) c.innerHTML = carte(apercuDepuis(form, a), { apercu: true });
        if (etat(a).cle === 'orange') bOk.textContent = form.prix.value.trim() === init && form.unite.value === a.unite ? 'Je confirme' : 'Enregistrer';
      });
      form.addEventListener('change', function () { var c = el.querySelector('.ax-apercu-carte'); if (c) c.innerHTML = carte(apercuDepuis(form, a), { apercu: true }); });
      form.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        var suite = !!(ev.submitter && ev.submitter.dataset.suite === '1'), e = etat(a);
        var prix = nombre(form.prix.value), unite = form.unite.value;
        if (isNaN(prix)) { form.prix.focus(); return toast('Indique un prix valide, par exemple 45 ou 12,50.', 'erreur'); }
        var stock = a.stock;
        if (form.stock) { var s = String(form.stock.value || '').trim(); stock = s === '' ? null : Number(s.replace(',', '.')); if (stock != null && (isNaN(stock) || stock < 0 || Math.round(stock) !== stock)) { form.stock.focus(); return toast('Quantité : un nombre entier.', 'erreur'); } }
        var lib = form.libelle ? form.libelle.value.trim() : a.libelle;
        if (form.libelle && !lib) { form.libelle.focus(); return toast('Indique le nom de l\'option.', 'erreur'); }
        var infos = { stock: stock, dimensions: form.dimensions.value.trim() || null, commentaire_ainterexpo: form.commentaire.value.trim() || null };
        var boutons = $$('button', form); boutons.forEach(function (x) { x.disabled = true; });
        try {
          if (form.libelle && (lib !== a.libelle || form.description.value.trim() !== desc(a).trim())) await majTexte(a, lib, form.description.value);
          var ancien = a.cout_ht == null ? null : Number(a.cout_ht), change = prix !== ancien || unite !== a.unite;
          if (prix != null && (change || e.cle === 'orange' || e.cle === 'gris' || e.cle === 'rouge')) await majPrix(a, prix, unite, 'confirme', infos);
          else await rpc('ainterexpo_article_infos', { p_code: a.code, p_stock: infos.stock, p_dimensions: infos.dimensions, p_commentaire: infos.commentaire_ainterexpo, p_photo_path: null });
          toast(prix != null && (change || e.cle !== 'vert') ? '« ' + lib + ' » : ' + eur(prix) + ' HT par ' + UNITES[unite] + ', enregistré.' : 'Fiche enregistrée.');
          await recharger();
          if (suite && suiv && article(suiv)) ouvrirFiche(article(suiv), { garderNav: true, focus: 'prix' }); else rouvrir(a.code);
        } catch (err) { boutons.forEach(function (x) { x.disabled = false; }); toast(erreurTexte(err), 'erreur'); }
      });
    }
    el.addEventListener('click', async function (ev) {
      var b = ev.target.closest('button[data-fiche],button[data-ax]'); if (!b) return;
      var f = b.dataset.fiche, act = b.dataset.ax;
      try {
        if (f === 'zoom') return zoomGalerie(a, el.dataset.sel);
        if (f === 'vignette') return dessinerGalerie(el, a, b.dataset.chemin);
        if (f === 'principale') {
          b.disabled = true;
          await rpc('ainterexpo_article_infos', { p_code: a.code, p_stock: a.stock, p_dimensions: a.dimensions, p_commentaire: a.commentaire_ainterexpo, p_photo_path: el.dataset.sel });
          toast('Photo principale changée.'); await recharger(); return rouvrir(a.code);
        }
        if (f === 'retirer-photo') return retirerPhoto(a, el.dataset.sel, b);
        if (f === 'vu') { var r = await api.client.from('ainterexpo_articles').update({ vu_par_morgan_le: new Date().toISOString() }).eq('code', a.code); if (r.error) throw r.error; await recharger(); return rouvrir(a.code); }
        if (f === 'pas-propose') {
          if (!(await UI.confirmer(b, { texte: 'Marquer « ' + a.libelle + ' » comme non proposée ?', consequence: 'Elle passe en gris et compte comme réglée.', ok: 'Confirmer' }))) return;
          await majPrix(a, a.cout_ht, a.unite, 'pas_propose'); toast('« ' + a.libelle + ' » : pas proposé.'); await recharger(); return rouvrir(a.code);
        }
        if (f === 'retirer') {
          if (!(await UI.confirmer(b, { texte: 'Supprimer « ' + a.libelle + ' » ?', consequence: 'L\'option disparaît de la liste.', ok: 'Supprimer', danger: true }))) return;
          await rpc('ainterexpo_article_retirer', { p_code: a.code }); UI.panneau.fermer(); toast('Option supprimée.'); return recharger();
        }
        var fait = false;
        if (act === 'valider') fait = await valider(a, b);
        else if (act === 'proposer') fait = await proposer(a, b);
        else if (act === 'visible') fait = await basculerVisible(b.dataset.option, b);
        if (fait) rouvrir(a.code);
      } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
    });
    var depot = el.querySelector('.ax-depot');
    if (depot) brancherDepot(depot, function (fichiers) { envoyerPhotos(a, fichiers, depot); });
  }
  function brancherDepot(depot, quand) {
    var input = depot.querySelector('input');
    depot.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); input.click(); } });
    input.addEventListener('change', function () { if (input.files.length) quand(input.files); });
    ['dragover', 'dragenter'].forEach(function (t) { depot.addEventListener(t, function (ev) { ev.preventDefault(); depot.classList.add('survol'); }); });
    depot.addEventListener('dragleave', function () { depot.classList.remove('survol'); });
    depot.addEventListener('drop', function (ev) { ev.preventDefault(); depot.classList.remove('survol'); if (ev.dataTransfer.files.length) quand(ev.dataTransfer.files); });
  }
  async function retirerPhoto(a, chemin, b) {
    if (!chemin) return;
    if (!(await UI.confirmer(b, { texte: 'Retirer cette photo ?', consequence: 'Elle est supprimée de l\'option' + (chemin === a.photo_path ? ' ; la suivante devient la photo principale.' : '.'), ok: 'Retirer', danger: true }))) return;
    var reste = (O.galerie[a.code] || []).filter(function (p) { return p !== chemin; });
    if (chemin === a.photo_path) await rpc('ainterexpo_article_infos', { p_code: a.code, p_stock: a.stock, p_dimensions: a.dimensions, p_commentaire: a.commentaire_ainterexpo, p_photo_path: reste[0] || '' });
    var r = await api.client.storage.from('ainterexpo').remove([chemin]);
    if (r.error) throw r.error;
    if (!(r.data || []).length) toast('La photo n\'est plus montrée, mais elle n\'a pas pu être supprimée du stockage.', 'erreur'); else toast('Photo retirée.');
    delete O.galerie[a.code]; delete O.urls[chemin];
    await recharger(); rouvrir(a.code);
  }

  // Photo : réduite dans le navigateur (1600 px, JPEG), rangée sous articles/<code>/ dans le stockage privé.
  // La première photo envoyée devient la principale si l'option n'en a pas encore (ou seulement une photo d'exemple).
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
  function photosValides(l) {
    if (!l.length) return false;
    if (l.length > 12) { toast('12 photos au plus à la fois.', 'erreur'); return false; }
    if (l.some(function (f) { return !/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > 20 * 1024 * 1024; })) { toast('Photo au format JPEG, PNG ou WebP, 20 Mo au plus.', 'erreur'); return false; }
    return true;
  }
  async function envoyerLot(code, l) {
    var st = api.client.storage.from('ainterexpo'), chemins = [];
    for (var i = 0; i < l.length; i++) {
      var b = await reduire(l[i]), chemin = 'articles/' + code + '/' + Date.now() + '-' + i + '.jpg';
      var u = await st.upload(chemin, b, { contentType: 'image/jpeg', upsert: false }); if (u.error) throw u.error;
      chemins.push(chemin);
    }
    return chemins;
  }
  async function envoyerPhotos(a, fichiers, zone, depuisCarte) {
    var l = Array.prototype.slice.call(fichiers || []);
    if (!photosValides(l)) return;
    if (zone) { zone.classList.add('envoi'); var t = zone.querySelector('b,span'); if (t) t.textContent = l.length > 1 ? 'Envoi de ' + l.length + ' photos…' : 'Envoi de la photo…'; }
    try {
      var chemins = await envoyerLot(a.code, l);
      if (!a.photo_path || /\/exemple-/.test(a.photo_path)) await rpc('ainterexpo_article_infos', { p_code: a.code, p_stock: a.stock, p_dimensions: a.dimensions, p_commentaire: a.commentaire_ainterexpo, p_photo_path: chemins[0] });
      delete O.galerie[a.code];
      toast((l.length > 1 ? l.length + ' photos ajoutées : ' : 'Photo ajoutée : ') + a.libelle + '.');
      await recharger();
      if (!depuisCarte) rouvrir(a.code);
    } catch (e) { if (zone) zone.classList.remove('envoi'); toast(erreurTexte(e), 'erreur'); recharger(); }
  }

  // ------------------------------------------------------------------ Nouvelle option (panneau) avec l'aperçu de sa carte
  function ouvrirAjout(rayon) {
    var el = document.createElement('div'); el.className = 'ax-produit';
    var cat = rayon && CAT[rayon] ? rayon : (O.cat || CATS[0][0]), photo = null, urlLocale = null;
    el.innerHTML = '<p class="ax-aide">' + (site() ? 'Une option que tu proposes et qui manque à la liste. Elle apparaît tout de suite, marquée « Ajoutée par Ainterexpo ».' : 'Une option qui manque à la liste.') + '</p>' +
      '<div class="ax-editeur-cadre"><form class="ax-editeur-form" novalidate>' +
      '<label><span>Nom</span><input name="libelle" maxlength="200" placeholder="Ex. coffret 32 A triphasé, nacelle 12 m"></label>' +
      '<label><span>Rayon</span><select name="categorie">' + CATS.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === cat ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></label>' +
      '<div class="ax-editeur-prix"><label class="ax-champ-prix"><span>Prix HT</span><input name="prix" inputmode="decimal" autocomplete="off" placeholder="Ex. 45"><i>€ HT</i></label>' +
      '<label><span>Unité</span><select name="unite">' + optionsUnite('piece') + '</select></label></div>' +
      '<label><span>Description (facultatif)</span><textarea name="description" rows="3" maxlength="1900" placeholder="Dimensions, ce qui est compris, délai"></textarea></label>' +
      '<label class="ax-depot" tabindex="0">' + SVG_PHOTO + '<span>Photo (facultatif) : glisse-la ici, ou <u>choisis un fichier</u></span><input type="file" accept="image/jpeg,image/png,image/webp" hidden></label>' +
      '<div class="ax-editeur-btns"><button class="ui-btn ui-btn-principal">Ajouter l\'option</button></div></form>' +
      '<div class="ax-editeur-apercu"><p>Aperçu de la carte</p><div class="ax-apercu-carte"></div></div></div>';
    UI.panneau.ouvrir({ titre: 'Nouvelle option', contenu: el, fermer: function () { if (urlLocale) URL.revokeObjectURL(urlLocale); } });
    var form = el.querySelector('form'), depot = el.querySelector('.ax-depot');
    function brouillon() {
      var p = nombre(form.prix.value);
      return { code: '', categorie: form.categorie.value, libelle: form.libelle.value.trim(), description: form.description.value.trim(), unite: form.unite.value,
               cout_ht: p != null && !isNaN(p) ? p : null, statut: 'propose_ainterexpo', photo_path: null };
    }
    function apercu() { el.querySelector('.ax-apercu-carte').innerHTML = carte(brouillon(), { apercu: true, url: urlLocale }); }
    form.addEventListener('input', apercu); form.addEventListener('change', apercu); apercu();
    brancherDepot(depot, function (fichiers) {
      var f = fichiers[0]; if (!photosValides([f])) return;
      photo = f; if (urlLocale) URL.revokeObjectURL(urlLocale); urlLocale = URL.createObjectURL(f);
      depot.querySelector('span').textContent = 'Photo choisie : ' + f.name + '. Glisse-en une autre pour la remplacer.'; apercu();
    });
    form.libelle.focus();
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var d = brouillon(), p = nombre(form.prix.value);
      if (!d.libelle) { form.libelle.focus(); return toast('Indique le nom de l\'option.', 'erreur'); }
      if (isNaN(p)) { form.prix.focus(); return toast('Indique un prix valide, par exemple 45 ou 12,50.', 'erreur'); }
      var b = form.querySelector('button'); b.disabled = true; b.textContent = 'Ajout…';
      try {
        var r = await rpc('ainterexpo_article_ajouter', { p_categorie: d.categorie, p_libelle: d.libelle, p_cout_ht: p, p_unite: d.unite,
          p_stock: null, p_dimensions: null, p_commentaire: null, p_description: d.description || null });
        var nouveau = Array.isArray(r) ? r[0] : r;
        if (photo && nouveau && nouveau.code) {
          var ch = await envoyerLot(nouveau.code, [photo]);
          await rpc('ainterexpo_article_infos', { p_code: nouveau.code, p_stock: null, p_dimensions: null, p_commentaire: null, p_photo_path: ch[0] });
        }
        UI.panneau.fermer(); toast('« ' + d.libelle + ' » ajoutée.');
        await lireOptions();
        var na = nouveau && article(nouveau.code);
        if (na) { O.q = ''; if (O.cat && O.cat !== na.categorie) O.cat = na.categorie; if (!(FILTRES[O.filtre] || FILTRES.tous)(na)) O.filtre = 'tous'; O.surligne = na.code; }
        if (O.ouverte) rendreOptions(); majPastilles();
      } catch (e) { b.disabled = false; b.textContent = 'Ajouter l\'option'; toast(erreurTexte(e), 'erreur'); }
    });
  }

  // ------------------------------------------------------------------ Sélection FLORE (admin) : ce que FLORE prend chez Ainterexpo
  function reserve(a) { var x = O.qte[a.code]; return (x && x.reserve_flore != null ? x.reserve_flore : a.reserve_flore) || 0; }
  function selection() { return O.articles.filter(function (a) { return reserve(a) > 0; }); }
  function ouvrirSelection() {
    var l = selection(), total = 0, horsTotal = 0;
    var el = document.createElement('div'); el.className = 'ax-selection';
    if (!l.length) el.innerHTML = '<p class="ax-vide">Rien de pris pour l\'instant. Choisissez les quantités avec « Pris par FLORE » sur les cartes du matériel.</p>';
    else {
      el.innerHTML = '<ul class="ax-sel-liste">' + l.map(function (a) {
        var n = reserve(a), url = a.photo_path && O.urls[a.photo_path], u = UNITES[a.unite] || a.unite, ligneTotal = '';
        if (a.cout_ht == null) { horsTotal++; ligneTotal = '<em>prix à venir</em>'; }
        else if (a.unite === 'piece' || a.unite === 'forfait') { var t = n * Number(a.cout_ht); total += t; ligneTotal = '<b>' + eur(t) + '</b>'; }
        else { horsTotal++; ligneTotal = '<em>' + eur(n * Number(a.cout_ht)) + ' par ' + esc(u) + '</em>'; }
        return '<li><button type="button" class="ax-sel-ligne" data-code="' + esc(a.code) + '"><span class="ax-sel-img">' + (url ? '<img src="' + esc(url) + '" alt="">' : picto(a.categorie)) + '</span>' +
          '<span class="ax-sel-nom"><b>' + tx(a.libelle) + '</b><small>' + n + ' × ' + (a.cout_ht != null ? eur(a.cout_ht) + ' HT / ' + esc(u) : 'prix à venir') + '</small></span>' + ligneTotal + '</button></li>';
      }).join('') + '</ul>' +
      '<p class="ax-sel-total"><span>Total HT à la pièce et au forfait</span><b>' + eur(total) + '</b></p>' +
      (horsTotal ? '<p class="ax-aide">' + horsTotal + ' article' + pl(horsTotal) + ' hors total : facturé' + pl(horsTotal) + ' au jour, au mètre, à l\'heure, ou sans prix pour l\'instant.</p>' : '');
    }
    UI.panneau.ouvrir({ titre: 'Sélection FLORE', contenu: el });
    el.addEventListener('click', function (ev) { var b = ev.target.closest('[data-code]'); if (b) ouvrirFiche(article(b.dataset.code)); });
  }

  // Le temps réel ne réécrit pas la page pendant une saisie : il attend que le champ soit quitté
  function occupe() { var el = document.activeElement; return !!(el && el.closest && el.closest('#ax-vue form, .ui-panneau form') && /INPUT|TEXTAREA|SELECT/.test(el.tagName)); }
  function ecouterOptions() {
    if (O.canal || !api.client.channel) return;
    O.canal = api.client.channel('ax-options').on('postgres_changes', { event: '*', schema: 'public', table: 'ainterexpo_articles' }, function () {
      clearTimeout(O.t); O.t = setTimeout(function tenter() { if (!O.ouverte) return; if (occupe()) { O.t = setTimeout(tenter, 2500); return; } recharger(); }, 500);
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
      if (ev.target.classList && ev.target.classList.contains('ax-recherche')) { O.q = ev.target.value; clearTimeout(O.tq); O.tq = setTimeout(rendreOptions, 160); }
    });
    document.addEventListener('change', function (ev) {
      if (!O.ouverte || !ev.target.closest) return;
      if (ev.target.matches('#ax-vue [data-ax-tri]')) { O.tri = ev.target.value; garderReglage('ax-o-tri', O.tri); return rendreOptions(); }
      if (ev.target.matches('#ax-vue [data-ax-etat]')) { O.filtre = ev.target.value; return rendreOptions(); }
      var f = ev.target.closest('#ax-vue .ax-saisie');
      if (f && f.dataset.conf === '1' && ev.target.tagName === 'SELECT') { var b = f.querySelector('.ax-ok'); b.textContent = ev.target.value === f.dataset.unite && f.querySelector('input[name=prix]').value.trim() === f.dataset.init ? 'Je confirme' : 'Enregistrer'; }
      var q = ev.target.closest('#ax-vue [data-ax-qte]');
      if (q) { var aq = article(q.closest('[data-code]').dataset.code), v = q.value.trim(); if (aq) changerStock(aq, v === '' ? null : Number(v.replace(',', '.')), q); }
      var rs = ev.target.closest('#ax-vue [data-ax-res]');
      if (rs) { var ar = article(rs.closest('[data-code]').dataset.code), vr = rs.value.trim(); if (ar) changerReserve(ar, vr === '' ? 0 : Number(vr.replace(',', '.')), rs); }
      var inp = ev.target.closest('#ax-vue .ax-visuel-ajout input[type=file]');
      if (inp && inp.files[0]) { var ap = article(inp.closest('[data-code]').dataset.code); if (ap) envoyerPhotos(ap, [inp.files[0]], inp.closest('label'), true); }
    });
    // Glisser une photo sur une carte : elle devient sa photo principale si la carte n'en a pas
    ['dragover', 'dragenter'].forEach(function (ty) { document.addEventListener(ty, function (ev) {
      var zz = O.ouverte && ecriture() && ev.target.closest && ev.target.closest('#ax-vue .ax-visuel'); if (!zz) return; ev.preventDefault(); zz.classList.add('survol'); }); });
    document.addEventListener('dragleave', function (ev) { var zz = ev.target.closest && ev.target.closest('.ax-visuel'); if (zz && !zz.contains(ev.relatedTarget)) zz.classList.remove('survol'); });
    document.addEventListener('drop', function (ev) {
      var zz = O.ouverte && ecriture() && ev.target.closest && ev.target.closest('#ax-vue .ax-visuel'); if (!zz) return; ev.preventDefault(); zz.classList.remove('survol');
      var a = article(zz.closest('[data-code]').dataset.code);
      if (ev.dataTransfer.files.length && a) envoyerPhotos(a, ev.dataTransfer.files, zz.querySelector('label') || null, true);
    });
  }
  async function ouvrirOptions(reste, ctx) {
    O.ctx = ctx || {}; O.ouverte = true; window.scrollTo(0, 0);
    if (O.filtre == null) O.filtre = site() ? 'a_faire' : 'tous';
    if (!O.passes) O.passes = {};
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
  function quitterOptions() { O.ouverte = false; O.ouvert = {}; if (O.canal) { api.client.removeChannel(O.canal); O.canal = null; } }

  // ================================================================== Questions
  // Une carte par question, les plus urgentes en haut, sujets en filtres. Répondre : Oui / Non, quelques mots, une photo, Envoyer.
  // Urgence lue dans « ordre » : 1xx urgent, 2xx avant le 15 mars (options figées des exposants), 3xx et plus avant le festival.
  // Les questions déjà réglées par nos échanges (repondu_par = ARCHIVE) gardent leur réponse et sa source pour l'admin ; le site ne les voit jamais.
  var Q = { ouverte: false, ctx: null, liste: [], theme: null, passees: {}, etape: null, tri: lireReglage('ax-q-tri', 'urgence'), modif: {}, v2: false, urls: {},
            voirRepondues: false, voirArchives: false, voirEcartees: false, brouillons: {} };
  var ARCHIVE = 'archives FLORE';
  // Sujets dans l'ordre d'une visite du site : contrat d'abord, la technique ensuite, le jour J à la fin
  var ORDRE_QT = ['Contrat et commandes', 'Documents des exposants', 'Accès du public et horaires', 'Électricité', 'Eau et sanitaires', 'Cuisson et gaz',
                  'Sécurité incendie', 'Décor et matériaux', 'Froid', 'Scène et son', 'Montage et démontage', 'Parking et livraisons', 'Déchets et nettoyage', 'À toi'];
  var URG = { 1: { nom: 'Urgent', pill: 'ax-pill-rouge' }, 2: { nom: 'Avant le 15 mars', pill: 'ax-pill-orange' }, 3: { nom: 'Avant le festival', pill: 'ax-pill-gris' } };
  function urgence(x) { var o = Number(x.ordre); return !o || o >= 300 ? 3 : o >= 200 ? 2 : 1; }
  function archivee(x) { return x.repondu_par === ARCHIVE; }
  // 22/12/2026 (Morgan) : ce qu'on a déjà noté de nos échanges (ordre 900 et plus) passe au site en « Je confirme » / « Je modifie »
  function aConfirmer(x) { return Number(x.ordre) >= 900 && !archivee(x); }
  function activesQ() { return Q.liste.filter(function (x) { return !archivee(x) && !aConfirmer(x); }); }
  function confirmQ() { return Q.liste.filter(aConfirmer).sort(function (a, b) { return Number(a.ordre) - Number(b.ordre); }); }
  function themesQ(l) {
    var t = []; l.forEach(function (x) { if (t.indexOf(x.theme) < 0) t.push(x.theme); });
    return t.sort(function (a, b) { var ia = ORDRE_QT.indexOf(a), ib = ORDRE_QT.indexOf(b); return (ia < 0 ? 50 : ia) - (ib < 0 ? 50 : ib); });
  }
  function parUrgence(a, b) { return urgence(a) - urgence(b) || (Number(a.ordre) || 999) - (Number(b.ordre) || 999) || a.num - b.num; }
  // 22/12/2026 (Morgan) : les questions du site sont numérotées de 1 à N dans l'ordre d'urgence ; le numéro en base (num) reste interne
  function rangs() { var m = {}; activesQ().slice().sort(parUrgence).forEach(function (x, i) { m[x.num] = i + 1; }); Q.rang = m; }
  function rang(num) { return (Q.rang && Q.rang[num]) || num; }
  function renvois(t) { return String(t || '').replace(/n° (\d+)/g, function (m, n) { return Q.rang && Q.rang[n] ? 'n° ' + Q.rang[n] : m; }); }
  var REPL = { ok: 'C\'est juste', corrige: 'Correction', repond: 'Réponse', pas_propose: 'Pas proposé', ne_sait_pas: 'Ne sait pas encore' };
  function adQ() { return !!(Q.ctx && Q.ctx.admin); }
  function wQ() { return !!(Q.ctx && Q.ctx.ecriture) && !Q.ctx.apercu; }
  function nouvelleRep(x) { return adQ() && !archivee(x) && x.reponse && x.repondu_par && x.repondu_par !== (Q.ctx && Q.ctx.email) && (!x.vu_par_morgan_le || x.vu_par_morgan_le < x.repondu_le); }
  // Question fermée (Oui / Non) : aucun mot interrogatif ouvert, aucune alternative « A ou B » (parenthèses ignorées) ; les autres se répondent en texte
  var OUVERTS = ['combien', 'quel', 'quelle', 'quels', 'quelles', 'lequel', 'laquelle', 'lesquels', 'lesquelles', 'qui', 'où', 'quand', 'comment',
                 'pourquoi', 'quoi', 'horaires', 'distance', 'peux-tu', 'envoie', 'envoyer', 'écris', 'conditions', 'règles'];
  function fermee(x) {
    var s = ' ' + String(x.question || '').toLowerCase().replace(/’/g, "'").replace(/\([^)]*\)/g, ' ') + ' ';
    if (/ ou |qu'|quantit|intitul|^ que /.test(s)) return false;
    return !s.split(/[^a-zàâäçéèêëîïôöûùüÿœ-]+/).some(function (m) { return OUVERTS.indexOf(m) >= 0; });
  }
  async function lireQuestions() {
    var r = await api.client.from('questions_site').select('*').order('ordre').order('num'); if (r.error) throw r.error;
    Q.liste = r.data || []; Q.v2 = Q.liste.length ? Object.prototype.hasOwnProperty.call(Q.liste[0], 'piece_path') : false;
    var ch = Q.liste.map(function (x) { return x.piece_path; }).filter(function (p) { return p && !Q.urls[p]; });
    if (ch.length) { var s = await api.client.storage.from('ainterexpo').createSignedUrls(ch, 3600); (s.data || []).forEach(function (x) { if (x.signedUrl) Q.urls[x.path] = x.signedUrl; }); }
  }
  function pieceQ(x, ouverte) {
    if (!x.piece_path || !Q.urls[x.piece_path]) return '';
    return '<span class="ax-qpiece-bloc"><button type="button" class="ax-qpiece" data-q="piece-voir"><img src="' + esc(Q.urls[x.piece_path]) + '" alt="Photo jointe à la question ' + rang(x.num) + '"><span>Photo jointe</span></button>' +
      (ouverte && wQ() ? '<button type="button" class="ax-act" data-q="piece-retirer">Retirer</button>' : '') + '</span>';
  }
  function carteQ(x, opt) {
    opt = opt || {};
    var w = wQ(), nouv = nouvelleRep(x), modif = !!Q.modif[x.num], rep = !!x.reponse && !modif, u = urgence(x);
    var h = '<article class="ax-qc ' + (rep ? 'repondu' : 'u' + u) + (nouv ? ' ax-nouveau' : '') + '" data-num="' + x.num + '" id="ax-q-' + x.num + '">';
    h += '<div class="ax-qc-tete"><span class="ax-qnum">n° ' + rang(x.num) + '</span>' +
      (rep ? '<span class="ax-pill ax-pill-vert">Répondue</span>' : (opt.urgence ? '<span class="ax-pill ' + URG[u].pill + '">' + URG[u].nom + '</span>' : '')) +
      (nouv ? '<span class="ax-pill ax-pill-lime">Nouvelle réponse</span>' : '') +
      (opt.sujet ? '<span class="ax-qsujet">' + esc(x.theme) + '</span>' : '') + '</div>';
    h += '<p class="ax-q">' + tx(renvois(x.question)) + '</p>';
    if (x.ce_qu_on_sait) h += '<p class="ax-sait-q"><b>Ce qu\'on sait déjà</b> ' + tx(renvois(x.ce_qu_on_sait)) + '</p>';
    if (rep) {
      var pr = x['precision'] || '', oui = x.reponse === 'repond' && /^(oui|non)\b/i.test(pr);
      var titre = oui ? pr.split(/[\s.,;:]/)[0] : (REPL[x.reponse] || x.reponse), reste = oui ? pr.replace(/^(oui|non)\s*[,.:;]?\s*/i, '') : pr;
      h += '<div class="ax-rep"><p class="ax-rep-titre"><b>' + esc(titre) + '</b><span class="ax-rep-meta">' + date(x.repondu_le) +
        (adQ() && x.repondu_par ? ' · ' + esc(x.repondu_par === (Q.ctx && Q.ctx.email) ? 'noté par vous' : 'par le site') : '') + '</span></p>' +
        (reste && !(oui && !reste.trim()) ? '<p class="ax-rep-texte">' + tx(renvois(reste)).replace(/\n/g, '<br>') + '</p>' : '') + pieceQ(x, false) + '</div>';
      var acts = (w ? '<button type="button" class="ax-act" data-q="modifier">Modifier la réponse</button>' : '') + (nouv ? '<button type="button" class="ax-act ax-act-fort" data-q="vu">Vu</button>' : '');
      if (acts) h += '<div class="ax-acts">' + acts + '</div>';
    } else if (w) {
      var ferme = fermee(x), adm = adQ(), brouillon = Q.brouillons[x.num] != null ? Q.brouillons[x.num] : (modif ? (x['precision'] || '') : '');
      var ph = adm ? 'Noter la réponse du site' : (ferme ? 'Une précision ? (facultatif)' : 'Ta réponse, en quelques mots');
      h += '<form class="ax-qform" data-ax-form="question"><label class="ax-sr" for="ax-qr-' + x.num + '">Réponse à la question ' + rang(x.num) + '</label>' +
        '<textarea id="ax-qr-' + x.num + '" name="precision" rows="2" maxlength="4000" placeholder="' + ph + '">' + esc(brouillon) + '</textarea>' +
        '<div class="ax-qform-bas"><div class="ax-gestes">' +
        (ferme ? '<button type="button" class="ax-geste" data-q="oui">Oui</button><button type="button" class="ax-geste" data-q="non">Non</button>' : '') +
        '<button type="button" class="ax-geste ax-geste-doux" data-q="ne_sait_pas">' + (adm ? 'Il ne sait pas encore' : 'Je ne sais pas encore') + '</button></div>' +
        '<div class="ax-qenvoi">' + pieceQ(x, true) +
        (Q.v2 && !x.piece_path ? '<label class="ax-qphoto"><input type="file" accept="image/jpeg,image/png,image/webp" class="ax-sr">' + SVG_PHOTO + '<span>Photo</span></label>' : '') +
        (modif ? '<button type="button" class="ax-act" data-q="annuler">Annuler</button>' : '') +
        '<button class="ui-btn ui-btn-principal ax-qenvoyer">Envoyer</button></div></div></form>';
    } else if (x.piece_path) h += pieceQ(x, false);
    return h + '</article>';
  }
  function carteC(x) {
    var w = wQ(), nouv = nouvelleRep(x), modif = !!Q.modif[x.num], rep = !!x.reponse && !modif;
    var h = '<article class="ax-qc ax-qconf ' + (rep ? 'repondu' : 'u3') + (nouv ? ' ax-nouveau' : '') + '" data-num="' + x.num + '" id="ax-q-' + x.num + '">';
    h += '<div class="ax-qc-tete">' + (rep ? '<span class="ax-pill ax-pill-vert">' + (x.reponse === 'ok' ? 'OK' : 'Corrigé') + '</span>' : '') +
      (nouv ? '<span class="ax-pill ax-pill-lime">Nouvelle réponse</span>' : '') + '</div>';
    h += '<p class="ax-q">' + tx(renvois(x.question)) + '</p>';
    if (x.ce_qu_on_sait) h += '<p class="ax-sait-q"><b>Ce qu\'on a noté</b> ' + tx(renvois(x.ce_qu_on_sait)) + '</p>';
    if (rep) {
      if (x.reponse !== 'ok' && x['precision']) h += '<div class="ax-rep"><p class="ax-rep-titre"><b>Correction</b><span class="ax-rep-meta">' + date(x.repondu_le) + '</span></p><p class="ax-rep-texte">' + tx(x['precision']).replace(/\n/g, '<br>') + '</p></div>';
      var acts = (w ? '<button type="button" class="ax-act" data-q="modifier">Changer</button>' : '') + (nouv ? '<button type="button" class="ax-act ax-act-fort" data-q="vu">Vu</button>' : '');
      if (acts) h += '<div class="ax-acts">' + acts + '</div>';
    } else if (w && modif) {
      var brouillon = Q.brouillons[x.num] != null ? Q.brouillons[x.num] : (x.reponse === 'corrige' ? (x['precision'] || '') : '');
      h += '<form class="ax-qform" data-ax-form="question"><label class="ax-sr" for="ax-qr-' + x.num + '">Ta correction</label>' +
        '<textarea id="ax-qr-' + x.num + '" name="precision" rows="2" maxlength="4000" placeholder="Ce qui est différent, en quelques mots">' + esc(brouillon) + '</textarea>' +
        '<div class="ax-qform-bas"><div class="ax-gestes"></div><div class="ax-qenvoi"><button type="button" class="ax-act" data-q="annuler">Annuler</button>' +
        '<button class="ui-btn ui-btn-principal ax-qenvoyer">Envoyer</button></div></div></form>';
    } else if (w) {
      h += '<div class="ax-gestes"><button type="button" class="ax-geste" data-q="confirme">OK</button><button type="button" class="ax-geste ax-geste-doux" data-q="corriger">Je modifie</button></div>';
    }
    return h + '</article>';
  }
  // Groupées par sujet : « OK » sur chaque point, ou « Tout est bon » pour le sujet entier, ou « Je modifie » pour annoter
  function sectionConfirmer() {
    var l = confirmQ(); if (!l.length) return '';
    var w = wQ(), ouv = function (x) { return !x.reponse || Q.modif[x.num]; }, reste = l.filter(ouv).length;
    var h = '<section class="ax-qsection ax-qconfirmer"><h2>Ce qu\'on a déjà noté de nos échanges <span>' + (reste ? reste + ' à confirmer' : 'tout est confirmé') + '</span></h2>' +
      '<p class="ax-qaide">' + (adQ() ? 'Le site met OK sur chaque point ou sur un sujet entier, ou annote ce qui change : ses réponses arrivent ici en direct.'
        : 'On a regroupé par sujet ce qu\'on pense avoir compris. Mets OK sur chaque point, ou « Tout est bon » pour le sujet entier. Si quelque chose a changé, « Je modifie » et écris-le.') + '</p>';
    themesQ(l).forEach(function (t) {
      var lt = l.filter(function (x) { return x.theme === t; }), o = lt.filter(ouv).length;
      h += '<div class="ax-qgroupe"><div class="ax-qgroupe-tete"><h3>' + esc(t) + ' <span>' + (o ? o + ' à confirmer' : 'confirmé') + '</span></h3>' +
        (w && o > 1 ? '<button type="button" class="ui-btn" data-q-groupe="' + esc(t) + '">Tout est bon pour ce sujet</button>' : '') + '</div>' +
        '<div class="ax-qliste">' + lt.map(carteC).join('') + '</div></div>';
    });
    return h + '</section>';
  }
  // 22/12/2026 (Morgan : « je les fais une par une, hop, je réponds… et une récompense à la fin ») : le site répond une question à la fois
  function rendrePasQ() {
    var z = $('#ax-vue'); if (!z) return;
    var act = activesQ(), conf = confirmQ(), ouv = function (x) { return !x.reponse || Q.modif[x.num]; };
    var ouvertes = act.filter(ouv).sort(parUrgence), suivantes = ouvertes.filter(function (x) { return !Q.passees[x.num]; });
    var nRep = act.length - ouvertes.length, cOk = conf.filter(function (x) { return !ouv(x); }).length, cReste = conf.length - cOk, pn = prenomSite();
    if (!Q.etape) Q.etape = ouvertes.length ? 'questions' : 'confirmer';
    var h = '<header class="ax-o-tete"><div class="ax-o-titre"><h1>Questions</h1><p>' + (Q.etape === 'questions' ? 'Une à la fois : Oui, Non ou quelques mots, et la suivante arrive.' : 'Ce qu\'on a compris de nos échanges : un OK suffit, ou tu corriges.') + '</p></div>' +
      '<div class="ax-o-actions"><button type="button" class="ui-btn" data-q-mode="liste">Voir toute la liste</button></div></header>';
    h += '<nav class="ax-etapes" aria-label="Étapes">' + [['questions', 'Nos questions', nRep, act.length], ['confirmer', 'Ce qu\'on a déjà noté', cOk, conf.length]].map(function (t, i) {
      return '<button type="button" data-q-etape="' + t[0] + '" aria-pressed="' + (Q.etape === t[0]) + '" class="' + (Q.etape === t[0] ? 'actif' : '') + (t[2] === t[3] ? ' fini' : '') + '"><span class="ax-etape-n">' + (t[2] === t[3] ? '✓' : i + 1) + '</span>' + t[1] + '<b>' + t[2] + ' / ' + t[3] + '</b></button>'; }).join('') + '</nav>';
    if (Q.etape === 'questions') {
      h += barrePas(nRep, act.length, 'questions répondues');
      var x = suivantes[0];
      if (x) h += '<div class="ax-pas-q">' + carteQ(x, { sujet: true }) + '<div class="ax-pas-bas"><button type="button" class="ax-act" data-q-passer="' + x.num + '">Passer pour l\'instant</button></div>' +
        '<p class="ax-pas-reste">Encore ' + (suivantes.length - 1) + ' après celle-ci.</p></div>';
      else if (ouvertes.length) h += '<section class="ax-pas-fin"><h2>Plus que ' + ouvertes.length + ' question' + pl(ouvertes.length) + ' passée' + pl(ouvertes.length) + '</h2><p>On y revient maintenant ou plus tard, rien ne presse.</p><button type="button" class="ui-btn ui-btn-principal" data-q-reprendre>Les reprendre</button></section>';
      else h += recompense('questions', 'Les ' + act.length + ' questions sont faites', 'Merci ' + pn + ' ! Tes réponses nous arrivent en direct.' + (cReste ? ' Dernière étape : ' + cReste + ' points déjà notés, un OK suffit.' : ''),
        cReste ? '<button type="button" class="ui-btn ui-btn-principal" data-q-etape="confirmer">Dernière étape</button>' : '<a class="ui-btn ui-btn-principal" href="#/bienvenue">Retour à l\'accueil</a>');
    } else {
      h += barrePas(cOk, conf.length, 'points validés');
      if (!cReste) h += ouvertes.length ? recompense('confirmer', 'Tous les points sont validés', 'Merci ' + pn + ' ! Il reste ' + ouvertes.length + ' question' + pl(ouvertes.length) + ' à répondre.', '<button type="button" class="ui-btn ui-btn-principal" data-q-etape="questions">Y aller</button>')
        : recompense('tout', 'Tout est fait, bravo', 'Merci ' + pn + ', tu as tout répondu et tout validé. On revient vers toi si on a besoin d\'une précision.', '<a class="ui-btn ui-btn-principal" href="#/bienvenue">Retour à l\'accueil</a>');
      h += sectionConfirmer();
    }
    var actif = document.activeElement, idActif = actif && actif.id && actif.id.indexOf('ax-qr-') === 0 ? actif.id : null, pos = idActif ? actif.selectionStart : null;
    z.innerHTML = h;
    if (idActif) { var re = document.getElementById(idActif); if (re) { re.focus(); try { re.setSelectionRange(pos, pos); } catch (e) { /* champ sans curseur */ } } }
    $$('#ax-vue .ax-qform textarea').forEach(grandir);
  }
  function rendreQuestions() {
    var z = $('#ax-vue'); if (!z) return;
    rangs();
    if (!adQ() && Q.pas !== false) return rendrePasQ();
    var adm = adQ(), l = activesQ(), tot = l.length, faites = l.filter(function (x) { return x.reponse; }).length, reste = tot - faites;
    var nouv = l.filter(nouvelleRep).length, arch = Q.liste.filter(archivee);
    var h = '<div class="titre-vue"><h1>Questions</h1>' + (!adm ? '<button type="button" class="ui-btn" data-q-mode="pas">Une par une</button>' : '') + (adm && reste ? '<button type="button" class="ui-btn" data-q-glob="imprimer">Imprimer pour le rendez-vous</button>' : '') + '</div>';
    h += '<section class="ax-qbilan" aria-label="Avancement"><p class="ax-bilan-chiffre"><b>' + reste + '</b> question' + (reste > 1 ? 's' : '') + ' à répondre' +
      '<span class="ax-qbilan-sous">' + faites + ' répondue' + (faites > 1 ? 's' : '') + ' sur ' + tot + '</span>' +
      (nouv ? '<span class="ax-a-voir">' + nouv + ' nouvelle' + (nouv > 1 ? 's' : '') + ' réponse' + (nouv > 1 ? 's' : '') + ' du site</span>' : '') + '</p>' +
      '<div class="ax-seg" aria-hidden="true">' + (faites ? '<i class="ax-seg-vert" style="flex:' + faites + '"></i>' : '') + (reste ? '<i class="ax-seg-rouge" style="flex:' + reste + '"></i>' : '') + '</div>' +
      '<p class="ax-qaide">' + (adm ? 'Les réponses du site arrivent ici en direct. Pendant le rendez-vous, vous pouvez noter ses réponses vous-même : elles sont marquées « noté par vous ».' +
        (arch.length ? ' En bas : les questions déjà réglées par écrit, avec leur réponse et leur source, puis celles que vous avez écartées ; le site ne voit ni les unes ni les autres.' : '')
        : 'Les plus urgentes sont en haut. Réponds par Oui ou Non, ou en quelques mots, ajoute une photo si besoin, puis Envoyer (ou Entrée). Ce qui est répondu passe en bas.') + '</p></section>';
    if (!tot) { z.innerHTML = h + '<div class="ax-vide">Aucune question pour l\'instant.</div>' + archivesQ(arch); return; }
    var themes = themesQ(l); if (Q.theme && themes.indexOf(Q.theme) < 0) Q.theme = null;
    function puce(id, nom, liste) {
      var o = liste.filter(function (x) { return !x.reponse; }).length, sel = (Q.theme || '') === id;
      return '<button type="button" class="ax-qpuce' + (sel ? ' actif' : '') + (o ? '' : ' fini') + '" aria-pressed="' + sel + '" data-ax-theme="' + esc(id) + '">' +
        '<span>' + esc(nom) + '</span><b aria-label="' + (o ? o + ' à répondre' : 'tout est répondu') + '">' + (o || 'fait') + '</b></button>';
    }
    h += '<div class="ax-qoutils"><nav class="ax-qpuces" aria-label="Sujets">' + puce('', 'Tous les sujets', l) +
      themes.map(function (t) { return puce(t, t, l.filter(function (x) { return x.theme === t; })); }).join('') + '</nav>' +
      '<label class="ax-qtri"><span>Trier</span><select data-q-tri><option value="urgence"' + (Q.tri !== 'sujet' ? ' selected' : '') + '>Les plus urgentes d\'abord</option>' +
      '<option value="sujet"' + (Q.tri === 'sujet' ? ' selected' : '') + '>Par sujet</option></select></label></div>';
    var vis = Q.theme ? l.filter(function (x) { return x.theme === Q.theme; }) : l;
    var nouvelles = vis.filter(nouvelleRep), ouvertes = vis.filter(function (x) { return !x.reponse || Q.modif[x.num]; }).sort(parUrgence);
    var repondues = vis.filter(function (x) { return x.reponse && !Q.modif[x.num] && !nouvelleRep(x); }).sort(parUrgence);
    if (nouvelles.length) h += '<section class="ax-qsection"><h2>Nouvelles réponses du site <span>' + nouvelles.length + '</span></h2><div class="ax-qliste">' + nouvelles.map(function (x) { return carteQ(x, { sujet: true }); }).join('') + '</div></section>';
    if (!ouvertes.length) h += '<p class="ax-vide ax-vide-petit">Tout est répondu' + (Q.theme ? ' dans ce sujet' : '') + '.</p>';
    else if (Q.tri === 'sujet') {
      themesQ(ouvertes).forEach(function (t) {
        var lt = ouvertes.filter(function (x) { return x.theme === t; });
        h += '<section class="ax-qsection"><h2>' + esc(t) + ' <span>' + lt.length + ' à répondre</span></h2><div class="ax-qliste">' + lt.map(function (x) { return carteQ(x, { urgence: true }); }).join('') + '</div></section>';
      });
    } else {
      [1, 2, 3].forEach(function (u) {
        var lu = ouvertes.filter(function (x) { return urgence(x) === u; }); if (!lu.length) return;
        h += '<section class="ax-qsection"><h2><span class="ax-pill ' + URG[u].pill + '">' + URG[u].nom + '</span> <span>' + lu.length + ' question' + (lu.length > 1 ? 's' : '') + '</span></h2>' +
          '<div class="ax-qliste">' + lu.map(function (x) { return carteQ(x, { sujet: !Q.theme }); }).join('') + '</div></section>';
      });
    }
    if (repondues.length) h += '<details class="ax-repondues" data-q-plier="repondues"' + (Q.voirRepondues ? ' open' : '') + '><summary>Répondues <b>' + repondues.length + '</b></summary><div class="ax-qliste">' +
      repondues.map(function (x) { return carteQ(x, { sujet: !Q.theme }); }).join('') + '</div></details>';
    if (!Q.theme) h += sectionConfirmer() + archivesQ(arch);
    h += impressionQ();
    var actif = document.activeElement, idActif = actif && actif.id && actif.id.indexOf('ax-qr-') === 0 ? actif.id : null, pos = idActif ? actif.selectionStart : null;
    z.innerHTML = h;
    if (idActif) { var re = document.getElementById(idActif); if (re) { re.focus(); try { re.setSelectionRange(pos, pos); } catch (e) { /* champ sans curseur */ } } }
    $$('#ax-vue .ax-qform textarea').forEach(grandir);
  }
  // Admin : ce qui a été retiré de la liste du site, avec la réponse trouvée et sa source
  // 22/12/2026 (Morgan) : les questions écartées par Morgan sont à part des questions réglées par écrit (contrat, devis, règlement, mails d'Ainterexpo)
  function ecarteeQ(x) { return /^Écartée/.test(x['precision'] || ''); }
  function listeArch(l) {
    return '<ul class="ax-qarch">' + l.slice().sort(function (a, b) { return a.num - b.num; }).map(function (x) {
      return '<li><p class="ax-qarch-q">' + tx(x.question) + '</p><p class="ax-qarch-r">' + tx(renvois(x['precision'] || '')) + '</p></li>';
    }).join('') + '</ul>';
  }
  function archivesQ(arch) {
    if (!adQ() || !arch.length) return '';
    var reglees = arch.filter(function (x) { return !ecarteeQ(x); }), ecartees = arch.filter(ecarteeQ);
    return (reglees.length ? '<details class="ax-repondues ax-qarchives" data-q-plier="archives"' + (Q.voirArchives ? ' open' : '') + '><summary>Doublons fusionnés <b>' + reglees.length + '</b></summary>' +
      '<p class="ax-qaide">Le site ne les voit pas : chacune est déjà posée dans une autre question, indiquée à côté.</p>' + listeArch(reglees) + '</details>' : '') +
      (ecartees.length ? '<details class="ax-repondues ax-qarchives" data-q-plier="ecartees"' + (Q.voirEcartees ? ' open' : '') + '><summary>Écartées par vous <b>' + ecartees.length + '</b></summary>' +
      '<p class="ax-qaide">Le site ne les voit pas, sur votre décision ; on pourra les reposer plus tard.</p>' + listeArch(ecartees) + '</details>' : '');
  }
  function grandir(t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 240) + 'px'; }
  // Version papier : les questions sans réponse, les plus urgentes d'abord, avec des lignes pour noter
  function impressionQ() {
    rangs();
    var l = activesQ().filter(function (x) { return !x.reponse; }).sort(parUrgence);
    var h = '<div class="ax-impression" aria-hidden="true"><h1>FLORE · Questions pour Ainterexpo</h1><p>Rendez-vous du ' + new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + l.length + ' questions ouvertes</p>';
    [1, 2, 3].forEach(function (u) {
      var lu = l.filter(function (x) { return urgence(x) === u; }); if (!lu.length) return;
      h += '<h2>' + URG[u].nom + '</h2>' + lu.map(function (x) { return '<div class="ax-imp-q"><p><b>' + rang(x.num) + '.</b> ' + tx(renvois(x.question)) + ' <i>(' + esc(x.theme) + ')</i></p>' + (x.ce_qu_on_sait ? '<p class="ax-imp-sait">Ce qu\'on sait déjà : ' + tx(renvois(x.ce_qu_on_sait)) + '</p>' : '') + '<div class="ax-imp-lignes"><i></i><i></i></div></div>'; }).join('');
    });
    return h + '</div>';
  }
  async function repondre(num, rep, pr, b) {
    if (b) b.disabled = true;
    await rpc('ainterexpo_question_repondre', { p_num: num, p_reponse: rep, p_precision: pr || null });
    delete Q.modif[num]; delete Q.brouillons[num]; toast('Réponse enregistrée.');
    await lireQuestions(); rendreQuestions(); majPastilles();
    var suivante = $('#ax-vue .ax-qc:not(.repondu) textarea'); if (suivante && O.viaClavierQ) suivante.focus();
  }
  async function joindrePiece(num, f, label) {
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return toast('Photo au format JPEG, PNG ou WebP.', 'erreur');
    if (f.size > 20 * 1024 * 1024) return toast('Photo trop lourde (20 Mo au plus).', 'erreur');
    label.classList.add('envoi');
    try {
      var b = await reduire(f), chemin = 'questions/' + num + '/' + Date.now() + '.jpg';
      var u = await api.client.storage.from('ainterexpo').upload(chemin, b, { contentType: 'image/jpeg', upsert: false }); if (u.error) throw u.error;
      await rpc('ainterexpo_question_piece', { p_num: num, p_chemin: chemin });
      toast('Photo jointe. Ajoute un mot si besoin, puis Envoyer.'); await lireQuestions(); rendreQuestions();
    } catch (e) { label.classList.remove('envoi'); toast(erreurTexte(e), 'erreur'); }
  }
  async function retirerPiece(x, b) {
    b.disabled = true;
    try {
      await rpc('ainterexpo_question_piece', { p_num: x.num, p_chemin: null });
      api.client.storage.from('ainterexpo').remove([x.piece_path]).catch(function () { /* la photo reste au stockage, plus liée à la question */ });
      toast('Photo retirée.'); await lireQuestions(); rendreQuestions();
    } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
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
        if (th) {
          Q.theme = th.dataset.axTheme || null; Q.modif = {}; rendreQuestions();
          var p = $('.ax-vue-q .ax-qpuces .actif'); if (p && p.scrollIntoView) p.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          var o = $('.ax-vue-q .ax-qoutils'); if (o && o.getBoundingClientRect().top < 0) o.scrollIntoView({ block: 'start' });
          return;
        }
        var md = ev.target.closest('.ax-vue-q [data-q-mode]');
        if (md) { Q.pas = md.dataset.qMode === 'pas'; rendreQuestions(); window.scrollTo(0, 0); return; }
        var et = ev.target.closest('.ax-vue-q [data-q-etape]');
        if (et) { Q.etape = et.dataset.qEtape; rendreQuestions(); window.scrollTo(0, 0); return; }
        var ps = ev.target.closest('.ax-vue-q [data-q-passer]');
        if (ps) { Q.passees[Number(ps.dataset.qPasser)] = true; rendreQuestions(); return; }
        if (ev.target.closest('.ax-vue-q [data-q-reprendre]')) { Q.passees = {}; rendreQuestions(); return; }
        var gr = ev.target.closest('.ax-vue-q [data-q-groupe]');
        if (gr) {
          var lg = confirmQ().filter(function (x) { return x.theme === gr.dataset.qGroupe && !x.reponse; }); gr.disabled = true;
          try { for (var i = 0; i < lg.length; i++) await rpc('ainterexpo_question_repondre', { p_num: lg[i].num, p_reponse: 'ok', p_precision: null }); toast(lg.length + ' points confirmés.'); }
          catch (e) { toast(erreurTexte(e), 'erreur'); }
          await lireQuestions(); rendreQuestions(); majPastilles(); return;
        }
        var b = ev.target.closest('.ax-vue-q [data-q]'); if (!b) return;
        var carteEl = b.closest('[data-num]'), num = Number(carteEl.dataset.num), x = Q.liste.filter(function (y) { return y.num === num; })[0];
        var texte = String((carteEl.querySelector('textarea') || {}).value || '').trim();
        try {
          if (b.dataset.q === 'modifier') { Q.modif[num] = true; rendreQuestions(); var t = document.getElementById('ax-qr-' + num); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } return; }
          if (b.dataset.q === 'annuler') { delete Q.modif[num]; delete Q.brouillons[num]; return rendreQuestions(); }
          if (b.dataset.q === 'confirme') return await repondre(num, 'ok', null, b);
          if (b.dataset.q === 'corriger') { Q.modif[num] = true; rendreQuestions(); var tc = document.getElementById('ax-qr-' + num); if (tc) tc.focus(); return; }
          if (b.dataset.q === 'piece-voir') { var u = Q.urls[x.piece_path]; if (u && UI.visionneuse) UI.visionneuse.ouvrir({ titre: 'Question ' + num, elements: [{ titre: 'Photo jointe', sous: x.question.slice(0, 80), format: 'image/jpeg', nom: 'question-' + num + '.jpg', url: function () { return u; } }] }); return; }
          if (b.dataset.q === 'piece-retirer') return retirerPiece(x, b);
          if (b.dataset.q === 'oui' || b.dataset.q === 'non') return await repondre(num, 'repond', (b.dataset.q === 'oui' ? 'Oui' : 'Non') + (texte ? ', ' + texte : ''), b);
          if (b.dataset.q === 'ne_sait_pas') return await repondre(num, 'ne_sait_pas', texte, b);
          if (b.dataset.q === 'vu') { var r = await api.client.from('questions_site').update({ vu_par_morgan_le: new Date().toISOString() }).eq('num', num); if (r.error) throw r.error; await lireQuestions(); rendreQuestions(); majPastilles(); }
        } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
      });
      document.addEventListener('toggle', function (ev) {
        var d = ev.target; if (!Q.ouverte || !d.dataset || !d.dataset.qPlier) return;
        if (d.dataset.qPlier === 'archives') Q.voirArchives = d.open; else if (d.dataset.qPlier === 'ecartees') Q.voirEcartees = d.open; else Q.voirRepondues = d.open;
      }, true);
      document.addEventListener('input', function (ev) {
        if (!Q.ouverte || ev.target.tagName !== 'TEXTAREA' || !(ev.target.closest && ev.target.closest('.ax-vue-q .ax-qform'))) return;
        Q.brouillons[Number(ev.target.closest('[data-num]').dataset.num)] = ev.target.value; grandir(ev.target);
      });
      document.addEventListener('keydown', function (ev) {
        if (!Q.ouverte || ev.key !== 'Enter' || ev.shiftKey || ev.isComposing || !(ev.target.closest && ev.target.closest('.ax-vue-q .ax-qform')) || ev.target.tagName !== 'TEXTAREA') return;
        ev.preventDefault(); O.viaClavierQ = true; ev.target.closest('form').requestSubmit();
      });
      document.addEventListener('pointerdown', function () { O.viaClavierQ = false; }, true);
      document.addEventListener('change', function (ev) {
        if (!Q.ouverte || !ev.target.closest) return;
        if (ev.target.matches('.ax-vue-q [data-q-tri]')) { Q.tri = ev.target.value === 'sujet' ? 'sujet' : 'urgence'; garderReglage('ax-q-tri', Q.tri); return rendreQuestions(); }
        var inp = ev.target.closest('.ax-vue-q .ax-qphoto input'); if (!inp || !inp.files[0]) return;
        joindrePiece(Number(inp.closest('[data-num]').dataset.num), inp.files[0], inp.closest('label'));
      });
      document.addEventListener('submit', async function (ev) {
        var f = Q.ouverte && ev.target.closest('.ax-vue-q form[data-ax-form=question]'); if (!f) return;
        ev.preventDefault();
        var num = Number(f.closest('[data-num]').dataset.num), x = Q.liste.filter(function (y) { return y.num === num; })[0];
        var pr = String(new FormData(f).get('precision') || '').trim(), bt = f.querySelector('.ax-qenvoyer');
        if (!pr && !(x && x.piece_path)) return toast(fermee(x || {}) ? 'Clique Oui ou Non, ou écris ta réponse.' : 'Écris ta réponse en quelques mots, ou joins une photo.', 'erreur');
        if (x && aConfirmer(x) && !pr) return toast('Écris ce qui est différent, en quelques mots.', 'erreur');
        try { await repondre(num, x && aConfirmer(x) ? 'corrige' : 'repond', pr || 'Voir la photo jointe.', bt); }
        catch (e) { if (bt) bt.disabled = false; toast(erreurTexte(e), 'erreur'); }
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
    // 22/12/2026 (Morgan) : le plan électrique n'est plus à jour, le site ne le voit pas tant qu'il n'est pas refait
    { id: 'elec', titre: 'Électricité', def: false, coul: '#b45309', adminSeul: true },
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
      '<marker id="pm-fl-e" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="1.5" markerHeight="1.5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#16a34a"/></marker>' +
      '<marker id="pm-fl-s" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="1.5" markerHeight="1.5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#dc2626"/></marker></defs>' +
      '<rect x="' + r2(B.x) + '" y="' + r2(B.y) + '" width="' + r2(B.w) + '" height="' + r2(B.h) + '" fill="#fff"/>' +
      '<g class="pm-fond">' + g.fond + '</g><g class="pm-salle">' + g.salle + '</g><g class="pm-zones">' + g.zonesSec + g.zonesMob + '</g>' +
      '<g class="pm-c pm-c-evac">' + g.evac + '</g><g class="pm-c pm-c-mob">' + g.mob + '</g><g class="pm-stands">' + g.stands + '</g>' +
      '<g class="pm-c pm-c-struct">' + g.struct + '</g><g class="pm-c pm-c-eau">' + g.eau + '</g><g class="pm-c pm-c-elec">' + (adP() ? g.elec : '') + '</g>' +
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
  function calqueVisible(k) { return !k.fixe && !(k.adminSeul && !adP()); }
  function classesCalques() { return CALQUES.filter(calqueVisible).map(function (k) { return CQ[k.id] ? ' on-' + k.id : ''; }).join(''); }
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
      h += '<div class="ax-calques" role="group" aria-label="Afficher sur le plan">' + CALQUES.filter(calqueVisible).map(function (k) {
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
      var nQ = (r[1].data || []).filter(function (x) { return x.reponse && x.repondu_par && x.repondu_par !== email && x.repondu_par !== ARCHIVE && (!x.vu_par_morgan_le || x.vu_par_morgan_le < x.repondu_le); }).length;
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
  // 22/12/2026 (Morgan : « qu'il puisse rebalayer le devis en entier ») : un document s'ouvre en lecture continue, toutes ses pages à la suite
  function lecteurDocument(i) {
    var d = D.liste[i], t = TYPES_DOC[d.type] || TYPES_DOC.autre, n = d.pages.length;
    var h = '<div class="ax-lecteur"><div class="ax-lecteur-tete"><button type="button" class="ui-btn" data-doc-retour>← Tous les documents</button>' +
      '<div class="ax-lecteur-titre"><h1>' + esc(t) + '</h1><p>' + esc(sousDoc(d)) + ' · ' + n + ' page' + (n > 1 ? 's' : '') + '</p></div>' +
      '<nav class="ax-lecteur-autres" aria-label="Autres documents">' + D.liste.map(function (x, k) {
        return k === i ? '' : '<button type="button" class="ax-act" data-doc="' + k + '">' + esc(TYPES_DOC[x.type] || TYPES_DOC.autre) + (x.ref ? ' ' + esc(x.ref) : '') + '</button>'; }).join('') + '</nav></div>';
    h += '<div class="ax-lecteur-pages">' + d.urls.map(function (u, k) {
      return '<figure class="ax-lecteur-page"><a href="' + esc(u) + '" target="_blank" rel="noopener" title="Ouvrir la page ' + (k + 1) + ' en grand"><img src="' + esc(u) + '" alt="' + esc(t) + ', page ' + (k + 1) + ' sur ' + n + '" loading="' + (k < 2 ? 'eager' : 'lazy') + '"></a>' +
        '<figcaption>Page ' + (k + 1) + ' sur ' + n + '</figcaption></figure>'; }).join('') + '</div>';
    return h + '<p class="ax-lecteur-bas"><button type="button" class="ui-btn" data-doc-retour>← Tous les documents</button></p></div>';
  }
  function rendreDocuments() {
    var z = $('#ax-vue'); if (!z) return;
    if (D.ouvert != null && D.liste[D.ouvert]) { z.innerHTML = lecteurDocument(D.ouvert); return; }
    var h = '<div class="titre-vue"><h1>Documents</h1></div>';
    h += '<p class="ax-mode">' + (dSite() ? 'Le contrat, le devis et les factures entre Ainterexpo et FLORE, pour les avoir sous la main. Clique sur un document pour le lire.'
      : 'Ce que voit le site : les pages du contrat, du devis et des factures d\'Ainterexpo, en lecture seule. Les PDF d\'origine sont rangés dans Association.') + ' Le document s\'ouvre en entier, page après page.</p>';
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
    D.ctx = ctx || {}; D.ouverte = true; D.ouvert = null; window.scrollTo(0, 0);
    $('#vue').innerHTML = '<div id="ax-vue" class="ax-vue ax-vue-d"></div>';
    var v = $('#ax-vue');
    if (!lieDocs) { lieDocs = true; document.addEventListener('click', function (ev) { if (!D.ouverte) return; var b = ev.target.closest('.ax-vue-d [data-doc]'); if (b) { D.ouvert = Number(b.dataset.doc); rendreDocuments(); window.scrollTo(0, 0); return; }
      if (ev.target.closest('.ax-vue-d [data-doc-retour]')) { D.ouvert = null; rendreDocuments(); window.scrollTo(0, 0); } }); }
    if (UI && UI.squelette) UI.squelette(v, 3); else v.textContent = 'Chargement…';
    try { await lireDocuments(); }
    catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire les documents. ' + erreurTexte(e), reessayer: function () { ouvrirDocuments(reste, ctx); } }); return; }
    if (!D.ouverte) return;
    rendreDocuments();
  }

  // ================================================================== Accueil de l'espace (22/12/2026, Morgan : « un bel écran d'accueil, 4 gros boutons, de l'aération »)
  var AC = { ouverte: false };
  async function ouvrirAccueil(reste, ctx) {
    AC.ctx = ctx || {}; AC.ouverte = true; window.scrollTo(0, 0);
    $('#vue').innerHTML = '<div id="ax-vue" class="ax-vue ax-vue-accueil"></div>';
    rendreAccueil(null);
    var c = api.client, r = null;
    try { r = await Promise.all([c.from('questions_site').select('num,reponse,ordre,repondu_par'), c.from('ainterexpo_articles').select('code,statut,cout_ht,categorie,stock,option_code,reserve_flore')]); } catch (e) { r = null; }
    if (!AC.ouverte) return;
    rendreAccueil(r && !r[0].error && !r[1].error ? { q: r[0].data || [], a: r[1].data || [] } : null);
  }
  function rendreAccueil(d) {
    var z = $('#ax-vue'); if (!z) return;
    var q = d ? d.q.filter(function (x) { return !archivee(x) && !aConfirmer(x); }) : [], c = d ? d.q.filter(aConfirmer) : [], a = d ? d.a : [];
    var qR = q.filter(function (x) { return !x.reponse; }).length, cR = c.filter(function (x) { return !x.reponse; }).length, aR = a.filter(aCompleter).length;
    var faitsQ = q.length + c.length - qR - cR, totQ = q.length + c.length, pn = prenomSite();
    function tuile(href, n, titre, texte, faits, total, cta) {
      var fini = d && total && faits === total, pct = total ? Math.round(faits * 100 / total) : 0;
      return '<a class="ax-acc-tuile' + (fini ? ' fini' : '') + '" href="' + href + '"><span class="ax-acc-n" aria-hidden="true">' + (fini ? '✓' : n) + '</span><h2>' + titre + '</h2><p>' + texte + '</p>' +
        (total ? '<div class="ax-pas-jauge" aria-hidden="true"><i style="width:' + pct + '%"></i></div><small>' + faits + ' sur ' + total + '</small>' : '') +
        '<span class="ax-acc-cta">' + (fini ? 'Revoir' : cta) + ' <span aria-hidden="true">→</span></span></a>';
    }
    var aE = a.filter(function (x) { return essentielle(x); }), aER = aE.filter(aCompleter).length;
    z.innerHTML = '<section class="ax-acc-hero"><span class="ax-acc-logo"><img src="outils-assets/raccourcis/ainterexpo.png" alt="Ainterexpo" width="34" height="34"></span><div>' +
      '<p class="ax-acc-sur">FLORE × Ainterexpo · samedi 17 avril 2027</p><h1>Salut' + (pn ? ' ' + esc(pn) : '') + ',</h1>' +
      '<p>Bienvenue dans ton espace. Tout ce que tu remplis ici nous arrive en direct, et tu peux t\'arrêter et revenir quand tu veux.</p>' +
      '<p class="ax-acc-total">Trois étapes, à ton rythme : nos questions, tes options, le plan. On commence ?</p></div></section>' +
      '<div class="ax-acc-tuiles">' +
      tuile('#/questions', 1, 'Nos questions', d ? qR + ' question' + pl(qR) + ' à répondre, puis ' + cR + ' point' + pl(cR) + ' déjà noté' + pl(cR) + ' à valider d\'un OK.' : 'Nos questions sur l\'organisation du 16 et du 17 avril.', faitsQ, totQ, faitsQ ? 'Continuer' : 'Commencer') +
      tuile('#/options', 2, 'Tes options et tes prix', d ? (aER ? 'D\'abord l\'essentiel : ' + aER + ' option' + pl(aER) + ' dont FLORE a besoin. Le reste du catalogue ensuite, à ton rythme.' : 'L\'essentiel est fait. Reste ton catalogue, à ton rythme : ' + aR + ' option' + pl(aR) + '.') : 'Ton prix et ta quantité pour chaque option.', aE.length - aER, aE.length, 'Compléter') +
      tuile('#/exploitation', 3, 'Le plan de masse', 'Le plan du festival, à jour. Tu peux valider ou signaler chaque emplacement.', 0, 0, 'Voir le plan') +
      tuile('#/contrat', 4, 'Les documents', 'Contrat, devis et factures, au même endroit.', 0, 0, 'Ouvrir') + '</div>';
  }
  window.QG_AINTEREXPO_ACCUEIL = { ouvrir: ouvrirAccueil, quitter: function () { AC.ouverte = false; }, reinitialiser: function () { AC.ouverte = false; } };
  window.QG_AINTEREXPO_OPTIONS = { ouvrir: ouvrirOptions, quitter: quitterOptions, demarrer: demarrer, reinitialiser: function () { quitterOptions(); O.charge = false; O.articles = []; O.urls = {}; O.galerie = {}; O.filtre = null; O.texte = null; } };
  window.QG_AINTEREXPO_QUESTIONS = { ouvrir: ouvrirQuestions, quitter: quitterQuestions, reinitialiser: function () { quitterQuestions(); Q.liste = []; Q.theme = null; Q.brouillons = {}; Q.voirRepondues = false; Q.voirArchives = false; Q.voirEcartees = false; } };
  window.QG_AINTEREXPO_PLAN = { ouvrir: ouvrirPlan, quitter: function () { P.ouverte = false; P.signaler = null; clearInterval(P.minuterie); if (P.canal) { api.client.removeChannel(P.canal); P.canal = null; } },
    reinitialiser: function () { P.ouverte = false; P.plan = []; P.cad = null; P.image = ''; P.sel = null; clearInterval(P.minuterie); } };
  window.QG_AINTEREXPO_DOCUMENTS = { ouvrir: ouvrirDocuments, quitter: function () { D.ouverte = false; }, reinitialiser: function () { D.ouverte = false; D.liste = []; } };
})();
