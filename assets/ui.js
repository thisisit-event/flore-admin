// FLORE 2027 · QG · Composants communs : window.FLORE_UI (styles dans assets/ui.css, préfixe ui-)
// Toasts avec Annuler, erreurs qui restent affichées, confirmation dans la page (jamais window.confirm),
// états vide, erreur et chargement, panneau latéral de fiche, menu d'actions, journal, palette Cmd+K, raccourcis.
// Aucune donnée et aucun appel à la base ici : chaque module fournit son contenu. Exemples vivants : #/composants.
(function () {
  'use strict';

  var doc = document;
  var ENTITES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return ENTITES[c]; }); }
  function creer(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function remplir(cible, contenu) {
    if (contenu == null) { cible.innerHTML = ''; return; }
    if (typeof contenu === 'string') { cible.innerHTML = contenu; return; }
    cible.innerHTML = ''; cible.appendChild(contenu);
  }
  function enSaisie(t) {
    t = t || doc.activeElement;
    return !!(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)));
  }
  var FOCUSABLES = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function focusables(z) { return Array.prototype.filter.call(z.querySelectorAll(FOCUSABLES), function (e) { return e.offsetParent !== null || e === doc.activeElement; }); }
  // Garde le focus clavier dans une superposition (Tab et Maj+Tab bouclent)
  function pieger(ev, z) {
    if (ev.key !== 'Tab') return;
    var f = focusables(z);
    if (!f.length) { ev.preventDefault(); return; }
    var premier = f[0], dernier = f[f.length - 1];
    if (ev.shiftKey && (doc.activeElement === premier || !z.contains(doc.activeElement))) { ev.preventDefault(); dernier.focus(); }
    else if (!ev.shiftKey && (doc.activeElement === dernier || !z.contains(doc.activeElement))) { ev.preventDefault(); premier.focus(); }
  }
  var ICONES = {
    fermer: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    haut: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 10l4.5-4.5 4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bas: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 6l4.5 4.5 4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    loupe: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/></svg>'
  };

  // ================================================================== Texte : recherche tolérante
  // Minuscules, sans accents ni ligatures : « Équipes » et « equipes » se trouvent pareil.
  function normaliser(t) {
    return String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[’'`]/g, ' ').replace(/[^a-z0-9@.\s-]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // Distance d'édition (inversions comprises), arrêtée dès que le plafond est dépassé
  function distance(a, b, plafond) {
    if (Math.abs(a.length - b.length) > plafond) return plafond + 1;
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) {
      var min = Infinity;
      for (j = 1; j <= b.length; j++) {
        var c = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        if (d[i][j] < min) min = d[i][j];
      }
      if (min > plafond) return plafond + 1;
    }
    return d[a.length][b.length];
  }
  // Score d'un texte pour une requête (0 = ne correspond pas). Tous les mots de la requête doivent se trouver,
  // au début d'un mot, à l'intérieur, ou à une ou deux fautes près (selon la longueur du mot tapé).
  function score(requete, texte) {
    var q = normaliser(requete), t = normaliser(texte);
    if (!q) return 1;
    if (!t) return 0;
    if (t.indexOf(q) === 0) return 100;
    var i = t.indexOf(q);
    if (i > 0) return t[i - 1] === ' ' ? 90 : 70;
    var mots = t.split(/[\s\-.]+/), total = 0, toks = q.split(' ');
    for (var k = 0; k < toks.length; k++) {
      var tok = toks[k], best = 0;
      if (t.indexOf(tok) >= 0) best = 50;
      var tol = tok.length >= 7 ? 2 : tok.length >= 4 ? 1 : 0;
      for (var m = 0; m < mots.length && best < 45; m++) {
        var mot = mots[m];
        if (!mot) continue;
        if (mot.indexOf(tok) === 0) { best = Math.max(best, 45); break; }
        if (tol && distance(tok, mot.slice(0, tok.length), tol) <= tol) best = Math.max(best, 30);
        else if (tol && distance(tok, mot, tol) <= tol) best = Math.max(best, 28);
      }
      if (!best) return 0;
      total += best;
    }
    return total / toks.length;
  }

  // ================================================================== Toasts
  var pile = null, enAttente = [];
  function zoneToasts() {
    if (!pile || !pile.isConnected) { pile = creer('div', 'ui-toasts'); pile.setAttribute('aria-label', 'Notifications'); doc.body.appendChild(pile); }
    return pile;
  }
  // toast(message, { type: 'ok'|'info'|'erreur', duree (ms, 0 = reste), annuler: fn, apres: fn })
  // annuler : bouton « Annuler » (l'écran revient en arrière, sans demander de confirmation avant).
  // apres : appelé quand le toast se ferme sans annulation (écriture différée), ou tout de suite si la page se ferme.
  function toast(message, o) {
    o = o || {};
    if (o.type === 'erreur') return erreur(message, o);
    var t = creer('div', 'ui-toast' + (o.type ? ' ui-toast-' + o.type : ''));
    t.setAttribute('role', 'status');
    t.appendChild(creer('span', 'ui-toast-texte')).textContent = String(message == null ? '' : message);
    var fini = false, minuterie = null, reste = o.duree != null ? o.duree : (o.annuler ? 6000 : 3200), debut = 0;
    var suite = { apres: typeof o.apres === 'function' ? o.apres : null };
    if (suite.apres) enAttente.push(suite);
    function fermer(annule) {
      if (fini) return; fini = true;
      clearTimeout(minuterie);
      enAttente = enAttente.filter(function (x) { return x !== suite; });
      t.classList.add('ui-sortie'); setTimeout(function () { t.remove(); }, 160);
      if (!annule && suite.apres) { var f = suite.apres; suite.apres = null; try { f(); } catch (e) { erreur(e && e.message ? e.message : 'L\'action n\'a pas pu se terminer.'); } }
    }
    if (typeof o.annuler === 'function') {
      var b = creer('button', 'ui-toast-btn ui-annuler'); b.type = 'button'; b.textContent = o.libelleAnnuler || 'Annuler';
      b.addEventListener('click', function () { fermer(true); try { o.annuler(); } catch (e) { erreur('Impossible d\'annuler : ' + (e && e.message ? e.message : 'erreur inconnue')); } });
      t.appendChild(b);
    }
    function lancer() { if (reste > 0) { debut = Date.now(); minuterie = setTimeout(function () { fermer(false); }, reste); } }
    function pause() { if (minuterie) { clearTimeout(minuterie); minuterie = null; reste = Math.max(1500, reste - (Date.now() - debut)); } }
    t.addEventListener('mouseenter', pause); t.addEventListener('mouseleave', lancer);
    t.addEventListener('focusin', pause); t.addEventListener('focusout', lancer);
    var z = zoneToasts();
    z.appendChild(t);
    // Au plus 4 toasts à la fois : les plus anciens se ferment (leur écriture différée part)
    var tous = z.querySelectorAll('.ui-toast:not(.ui-sortie):not(.ui-toast-erreur)');
    for (var i = 0; i < tous.length - 4; i++) { if (tous[i].__fermer) tous[i].__fermer(false); }
    t.__fermer = fermer;
    lancer();
    return { fermer: function () { fermer(false); }, annuler: function () { fermer(true); }, element: t };
  }
  // erreur(message, { reessayer: fn }) : reste affichée jusqu'à ce qu'on la ferme (role="alert")
  function erreur(message, o) {
    o = o || {};
    var t = creer('div', 'ui-toast ui-toast-erreur');
    t.setAttribute('role', 'alert');
    t.appendChild(creer('span', 'ui-toast-texte')).textContent = String(message == null ? '' : message);
    function fermer() { t.classList.add('ui-sortie'); setTimeout(function () { t.remove(); }, 160); }
    if (typeof o.reessayer === 'function') {
      var r = creer('button', 'ui-toast-btn'); r.type = 'button'; r.textContent = 'Réessayer';
      r.addEventListener('click', function () { fermer(); o.reessayer(); });
      t.appendChild(r);
    }
    var x = creer('button', 'ui-toast-btn ui-toast-fermer', ICONES.fermer); x.type = 'button'; x.setAttribute('aria-label', 'Fermer le message');
    x.addEventListener('click', fermer);
    t.appendChild(x);
    t.__fermer = fermer;
    zoneToasts().appendChild(t);
    return { fermer: fermer, element: t };
  }
  // Fermeture de la page : les écritures différées partent tout de suite
  window.addEventListener('pagehide', function () {
    enAttente.splice(0).forEach(function (s) { if (s.apres) { var f = s.apres; s.apres = null; try { f(); } catch (e) { /* page fermée */ } } });
  });

  // ================================================================== Confirmation dans la page
  // confirmer(ancre, { texte, consequence, ok: 'Supprimer la note', danger: true }) -> Promise<boolean>
  // Le bouton (ancre) est remplacé sur place par une bande qui dit ce qui va se passer ; il revient ensuite.
  // Réservé à l'irréversible. Pour le réversible : toast avec Annuler.
  function confirmer(ancre, o) {
    o = o || {};
    return new Promise(function (resoudre) {
      var z = creer('div', 'ui-confirmer' + (o.danger ? ' ui-confirmer-danger' : ''));
      z.setAttribute('role', 'group');
      z.setAttribute('aria-label', o.texte || 'Confirmation');
      z.innerHTML = '<div class="ui-confirmer-texte"><b>' + esc(o.texte || 'Confirmer cette action ?') + '</b>' +
        (o.consequence ? '<span>' + esc(o.consequence) + '</span>' : '') + '</div>' +
        '<div class="ui-actions"><button type="button" class="ui-btn ui-btn-petit ' + (o.danger ? 'ui-btn-danger ui-btn-plein' : 'ui-btn-principal') + '" data-ui-ok>' + esc(o.ok || 'Confirmer') + '</button>' +
        '<button type="button" class="ui-btn ui-btn-petit" data-ui-non>Annuler</button></div>';
      var voile = null, retour = doc.activeElement;
      var enPlace = ancre && ancre.isConnected && ancre.parentNode;
      if (enPlace) ancre.replaceWith(z);
      else {
        voile = creer('div', 'ui-dialogue-voile');
        var d = creer('div', 'ui-dialogue'); d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true');
        d.appendChild(z); voile.appendChild(d); doc.body.appendChild(voile);
      }
      function fin(oui) {
        doc.removeEventListener('keydown', clavier, true);
        if (enPlace) { if (z.isConnected) z.replaceWith(ancre); try { ancre.focus(); } catch (e) { /* ancre retirée */ } }
        else { voile.remove(); try { if (retour && retour.focus) retour.focus(); } catch (e) { /* rien */ } }
        resoudre(oui);
      }
      function clavier(ev) {
        if (!z.isConnected) return;
        if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fin(false); }
        else if (voile) pieger(ev, z);
      }
      doc.addEventListener('keydown', clavier, true);
      z.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var b = ev.target.closest('button');
        if (!b) return;
        fin(b.hasAttribute('data-ui-ok'));
      });
      // Danger : le focus va sur Annuler (une touche Entrée de trop ne supprime rien)
      setTimeout(function () { var f = z.querySelector(o.danger ? '[data-ui-non]' : '[data-ui-ok]'); if (f) f.focus(); }, 0);
    });
  }

  // ================================================================== États
  function vide(conteneur, o) {
    o = o || {};
    var z = creer('div', 'ui-etat ui-etat-vide');
    z.innerHTML = (o.titre ? '<b>' + esc(o.titre) + '</b>' : '') + (o.texte ? '<p>' + esc(o.texte) + '</p>' : '');
    if (o.action && o.action.libelle) {
      var b = creer('button', 'ui-btn ui-btn-principal'); b.type = 'button'; b.textContent = o.action.libelle;
      b.addEventListener('click', function () { o.action.fn && o.action.fn(); });
      z.appendChild(b);
    }
    remplir(conteneur, z);
    conteneur.removeAttribute('aria-busy');
    return z;
  }
  function erreurBloc(conteneur, o) {
    o = o || {};
    var z = creer('div', 'ui-etat ui-etat-erreur');
    z.setAttribute('role', 'alert');
    z.innerHTML = '<b>' + esc(o.titre || 'Lecture impossible') + '</b><p>' + esc(o.texte || 'Les données n\'ont pas pu être lues. Vérifiez votre connexion.') + '</p>';
    if (typeof o.reessayer === 'function') {
      var b = creer('button', 'ui-btn'); b.type = 'button'; b.textContent = 'Réessayer';
      b.addEventListener('click', function () { o.reessayer(); });
      z.appendChild(b);
    }
    remplir(conteneur, z);
    conteneur.removeAttribute('aria-busy');
    return z;
  }
  function squelette(conteneur, lignes) {
    var n = Math.max(1, Math.min(30, Number(lignes) || 4)), h = '';
    for (var i = 0; i < n; i++) h += '<i></i>';
    var z = creer('div', 'ui-squelette', h + '<span class="ui-sr">Chargement</span>');
    remplir(conteneur, z);
    conteneur.setAttribute('aria-busy', 'true');
    return z;
  }

  // ================================================================== Lignes cliquables accessibles au clavier
  // <tr data-ui-lien="#/exposants/structure/12"> : clic, Entrée ou Espace ouvrent l'adresse. lignes(conteneur) leur donne le focus.
  function lignes(conteneur) {
    (conteneur || doc).querySelectorAll('[data-ui-lien]').forEach(function (r) { if (!r.hasAttribute('tabindex')) r.setAttribute('tabindex', '0'); });
  }
  function suivreLien(r) {
    var h = r.getAttribute('data-ui-lien');
    if (!h) return;
    if (/^#/.test(h)) location.hash = h; else location.href = h;
  }
  doc.addEventListener('click', function (ev) {
    var r = ev.target.closest('[data-ui-lien]');
    if (!r || ev.defaultPrevented || ev.target.closest('a, button, input, select, textarea, label, [data-ui-ignorer]')) return;
    if (ev.metaKey || ev.ctrlKey) { var h = r.getAttribute('data-ui-lien'); if (h) window.open(h, '_blank', 'noopener'); return; }
    suivreLien(r);
  });
  doc.addEventListener('keydown', function (ev) {
    if ((ev.key !== 'Enter' && ev.key !== ' ') || !ev.target.matches || !ev.target.matches('[data-ui-lien]')) return;
    ev.preventDefault(); suivreLien(ev.target);
  });

  // ================================================================== Panneau latéral de fiche
  // panneau.ouvrir({ titre, contenu: HTML ou élément, pied, precedent: fn, suivant: fn, fermer: fn }) -> élément du corps
  var P = { aside: null, voile: null, o: null, retour: null };
  function construirePanneau() {
    if (P.aside) return;
    P.voile = creer('div', 'ui-voile'); P.voile.hidden = true;
    P.aside = creer('aside', 'ui-panneau');
    P.aside.hidden = true;
    P.aside.setAttribute('role', 'dialog'); P.aside.setAttribute('aria-modal', 'true'); P.aside.setAttribute('aria-labelledby', 'ui-panneau-titre');
    P.aside.innerHTML = '<header class="ui-panneau-tete"><h2 id="ui-panneau-titre" tabindex="-1"></h2>' +
      '<div class="ui-panneau-nav"><button type="button" class="ui-btn ui-btn-icone" data-ui-p="precedent" aria-label="Fiche précédente" title="Fiche précédente (Alt + flèche haut)">' + ICONES.haut + '</button>' +
      '<button type="button" class="ui-btn ui-btn-icone" data-ui-p="suivant" aria-label="Fiche suivante" title="Fiche suivante (Alt + flèche bas)">' + ICONES.bas + '</button></div>' +
      '<button type="button" class="ui-btn ui-btn-icone" data-ui-p="fermer" aria-label="Fermer le panneau" title="Fermer (Échap)">' + ICONES.fermer + '</button></header>' +
      '<div class="ui-panneau-corps"></div><div class="ui-panneau-pied" hidden></div>';
    doc.body.appendChild(P.voile); doc.body.appendChild(P.aside);
    P.voile.addEventListener('click', function () { fermerPanneau(); });
    P.aside.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-ui-p]');
      if (!b) return;
      var a = b.getAttribute('data-ui-p');
      if (a === 'fermer') fermerPanneau();
      else if (P.o && typeof P.o[a] === 'function') P.o[a]();
    });
    P.aside.addEventListener('keydown', function (ev) {
      if (ev.altKey && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) {
        var f = P.o && P.o[ev.key === 'ArrowUp' ? 'precedent' : 'suivant'];
        if (typeof f === 'function') { ev.preventDefault(); f(); }
        return;
      }
      pieger(ev, P.aside);
    });
  }
  function panneauOuvert() { return !!(P.aside && !P.aside.hidden); }
  function ouvrirPanneau(o) {
    o = o || {};
    construirePanneau();
    var deja = panneauOuvert();
    if (!deja) P.retour = doc.activeElement;
    P.o = o;
    P.aside.querySelector('h2').textContent = o.titre || '';
    var corps = P.aside.querySelector('.ui-panneau-corps'), pied = P.aside.querySelector('.ui-panneau-pied');
    remplir(corps, o.contenu);
    corps.scrollTop = 0;
    pied.hidden = !o.pied; if (o.pied) remplir(pied, o.pied);
    var nav = P.aside.querySelector('.ui-panneau-nav');
    nav.hidden = typeof o.precedent !== 'function' && typeof o.suivant !== 'function';
    P.aside.querySelector('[data-ui-p="precedent"]').disabled = typeof o.precedent !== 'function';
    P.aside.querySelector('[data-ui-p="suivant"]').disabled = typeof o.suivant !== 'function';
    P.voile.hidden = false; P.aside.hidden = false;
    doc.body.classList.add('ui-panneau-ouvert');
    var cadre = doc.querySelector('.cadre'); if (cadre) cadre.inert = true;
    if (!deja || !P.aside.contains(doc.activeElement)) P.aside.querySelector('h2').focus();
    return corps;
  }
  function fermerPanneau() {
    if (!panneauOuvert()) return;
    var o = P.o; P.o = null;
    P.aside.hidden = true; P.voile.hidden = true;
    doc.body.classList.remove('ui-panneau-ouvert');
    var cadre = doc.querySelector('.cadre'); if (cadre) cadre.inert = false;
    P.aside.querySelector('.ui-panneau-corps').innerHTML = '';
    if (o && typeof o.fermer === 'function') { try { o.fermer(); } catch (e) { /* rien */ } }
    var r = P.retour; P.retour = null;
    if (r && r.isConnected && r.focus) r.focus();
  }

  // ================================================================== Menu d'actions
  // menuActions(bouton, [{ libelle, fn, danger, sous }, '-', …]) : ouvre le menu sous le bouton (un second appel le ferme).
  var M = { el: null, bouton: null };
  function fermerMenu(rendreFocus) {
    if (!M.el) return;
    M.el.remove(); M.el = null;
    doc.removeEventListener('pointerdown', horsMenu, true);
    if (M.bouton) { M.bouton.setAttribute('aria-expanded', 'false'); if (rendreFocus) M.bouton.focus(); }
    M.bouton = null;
  }
  function horsMenu(ev) { if (M.el && !M.el.contains(ev.target) && !(M.bouton && M.bouton.contains(ev.target))) fermerMenu(false); }
  function menuActions(bouton, items) {
    if (M.el && M.bouton === bouton) { fermerMenu(true); return null; }
    fermerMenu(false);
    var m = creer('div', 'ui-menu'); m.setAttribute('role', 'menu');
    (items || []).forEach(function (it) {
      if (it === '-' || (it && it.separateur)) { m.appendChild(creer('div', 'ui-menu-sep')).setAttribute('role', 'separator'); return; }
      if (it && it.titre && !it.fn) { m.appendChild(creer('div', 'ui-menu-titre')).textContent = it.titre; return; }
      var b = creer('button', 'ui-menu-item' + (it.danger ? ' ui-danger' : ''));
      b.type = 'button'; b.setAttribute('role', 'menuitem'); b.tabIndex = -1;
      b.appendChild(creer('span')).textContent = it.libelle;
      if (it.sous) b.appendChild(creer('small')).textContent = it.sous;
      if (it.desactive) b.disabled = true;
      b.addEventListener('click', function () { fermerMenu(true); if (typeof it.fn === 'function') it.fn(); });
      m.appendChild(b);
    });
    doc.body.appendChild(m);
    M.el = m; M.bouton = bouton;
    if (bouton) { bouton.setAttribute('aria-haspopup', 'menu'); bouton.setAttribute('aria-expanded', 'true'); }
    // Position : sous le bouton, aligné à droite si la place manque, au-dessus s'il n'y a pas de place en bas
    var r = bouton ? bouton.getBoundingClientRect() : { left: innerWidth / 2, right: innerWidth / 2, top: innerHeight / 3, bottom: innerHeight / 3 };
    var w = m.offsetWidth, h = m.offsetHeight;
    var x = r.left; if (x + w > innerWidth - 8) x = Math.max(8, r.right - w);
    var y = r.bottom + 4; if (y + h > innerHeight - 8 && r.top - h - 4 > 8) y = r.top - h - 4;
    m.style.left = Math.round(x) + 'px'; m.style.top = Math.round(Math.min(y, innerHeight - h - 8)) + 'px';
    m.addEventListener('keydown', function (ev) {
      var f = Array.prototype.slice.call(m.querySelectorAll('.ui-menu-item:not(:disabled)')), i = f.indexOf(doc.activeElement);
      if (ev.key === 'ArrowDown') { ev.preventDefault(); f[(i + 1) % f.length].focus(); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); f[(i - 1 + f.length) % f.length].focus(); }
      else if (ev.key === 'Home') { ev.preventDefault(); f[0].focus(); }
      else if (ev.key === 'End') { ev.preventDefault(); f[f.length - 1].focus(); }
      else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fermerMenu(true); }
      else if (ev.key === 'Tab') fermerMenu(false);
    });
    setTimeout(function () { doc.addEventListener('pointerdown', horsMenu, true); var p = m.querySelector('.ui-menu-item:not(:disabled)'); if (p) p.focus(); }, 0);
    return { fermer: function () { fermerMenu(false); }, element: m };
  }
  window.addEventListener('resize', function () { fermerMenu(false); });
  window.addEventListener('hashchange', function () { fermerMenu(false); });

  // ================================================================== Journal
  function quand(d) {
    var x = d instanceof Date ? d : new Date(d);
    if (isNaN(x)) return { court: String(d || ''), long: String(d || '') };
    var long = x.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' à ' + x.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    var s = (Date.now() - x.getTime()) / 1000, court;
    if (s < 60 && s > -60) court = 'à l\'instant';
    else if (s > 0 && s < 3600) court = 'il y a ' + Math.round(s / 60) + ' min';
    else if (s > 0 && s < 6 * 3600) court = 'il y a ' + Math.round(s / 3600) + ' h';
    else {
      var auj = new Date(); auj.setHours(0, 0, 0, 0);
      var j = new Date(x); j.setHours(0, 0, 0, 0);
      var ecart = Math.round((auj - j) / 864e5), heure = x.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      court = ecart === 0 ? 'aujourd\'hui à ' + heure : ecart === 1 ? 'hier à ' + heure : long;
    }
    return { court: court, long: long, iso: x.toISOString() };
  }
  // journal(conteneur, [{ qui, quoi, quand }]) : du plus récent au plus ancien
  function journal(conteneur, lignesJ) {
    var l = (lignesJ || []).slice().sort(function (a, b) { return new Date(b.quand) - new Date(a.quand); });
    if (!l.length) { remplir(conteneur, '<p class="ui-journal-vide">Aucune modification enregistrée.</p>'); return; }
    remplir(conteneur, '<ol class="ui-journal">' + l.map(function (x) {
      var q = quand(x.quand);
      return '<li><time datetime="' + esc(q.iso || '') + '" title="' + esc(q.long) + '">' + esc(q.court) + '</time><span>' + (x.qui ? '<b>' + esc(x.qui) + '</b> ' : '') + esc(x.quoi || '') + '</span></li>';
    }).join('') + '</ol>');
  }

  // ================================================================== Compte à rebours
  // rebours(conteneur, { date: '2027-04-17', libelle }) : « J-128 » ; renvoie le nombre de jours
  function jours(date) { var d = new Date(date); if (isNaN(d)) return null; var a = new Date(); a.setHours(0, 0, 0, 0); d.setHours(0, 0, 0, 0); return Math.round((d - a) / 864e5); }
  function rebours(conteneur, o) {
    o = o || {};
    var j = jours(o.date), h;
    if (j === null) h = '';
    else h = '<span class="ui-rebours' + (j >= 0 && j <= (o.proche != null ? o.proche : 7) ? ' ui-proche' : '') + '"><b>' + (j > 0 ? 'J-' + j : j === 0 ? 'Jour J' : 'J+' + (-j)) + '</b>' + (o.libelle ? '<span>' + esc(o.libelle) + '</span>' : '') + '</span>';
    if (conteneur) remplir(conteneur, h);
    return j;
  }

  // ================================================================== Superposition commune (palette, raccourcis)
  var D = { voile: null, retour: null, type: null };
  function ouvrirDialogue(type, contenu, label) {
    fermerDialogue(false);
    D.retour = doc.activeElement; D.type = type;
    D.voile = creer('div', 'ui-dialogue-voile');
    D.voile.addEventListener('mousedown', function (ev) { if (ev.target === D.voile) fermerDialogue(true); });
    D.voile.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fermerDialogue(true); return; }
      pieger(ev, D.voile);
    });
    contenu.setAttribute('role', 'dialog'); contenu.setAttribute('aria-modal', 'true'); contenu.setAttribute('aria-label', label);
    D.voile.appendChild(contenu);
    doc.body.appendChild(D.voile);
    return contenu;
  }
  function fermerDialogue(rendreFocus) {
    if (!D.voile) return;
    D.voile.remove(); D.voile = null; D.type = null;
    var r = D.retour; D.retour = null;
    if (rendreFocus && r && r.isConnected && r.focus) r.focus();
  }

  // ================================================================== Palette (Cmd+K ou Ctrl+K)
  // palette.source(nom, fn(requete) -> [{ titre, sous, groupe, aller: '#/…', action: fn, mots, toujours }] ou Promise)
  // Chaque module enregistre ses entités et ses actions ; la palette filtre (accents et petites fautes tolérés)
  // et classe. « toujours: true » : l'élément est déjà filtré par sa source (recherche en base, par exemple).
  // Aucune action d'envoi (e-mail, code, message) n'y a sa place.
  var sources = {}, ordreSources = [];
  var PAL = { liste: [], choix: 0, jeton: 0, champ: null, ul: null };
  function source(nom, fn) {
    if (typeof fn !== 'function') { retirer(nom); return; }
    if (!sources[nom]) ordreSources.push(nom);
    sources[nom] = fn;
  }
  function retirer(nom) { delete sources[nom]; ordreSources = ordreSources.filter(function (n) { return n !== nom; }); }
  function surligner(titre, q) {
    var t = String(titre || ''), n = normaliser(q);
    if (!n) return esc(t);
    // Repère le passage correspondant sans accents, puis l'entoure dans le texte d'origine (même longueur après NFD simple)
    var plat = t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    var i = plat.length === t.length ? plat.indexOf(n) : -1;
    if (i < 0) return esc(t);
    return esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + n.length)) + '</mark>' + esc(t.slice(i + n.length));
  }
  // Une source en échec n'empêche pas les autres ; l'erreur reste visible en console pour le module concerné
  function signalerSource(nom, e) { if (window.console) console.error('Palette, source « ' + nom + ' » :', e); }
  function calculer(q) {
    var n = ++PAL.jeton;
    function etiqueter(nom, x) { return (Array.isArray(x) ? x : []).map(function (it) { return Object.assign({ source: nom }, it); }); }
    // Une entrée par source : la liste tout de suite (source synchrone), sinon null le temps que la promesse aboutisse
    var lots = [], attente = [];
    ordreSources.forEach(function (nom, k) {
      var r;
      try { r = sources[nom](q); } catch (e) { r = []; signalerSource(nom, e); }
      if (r && typeof r.then === 'function') {
        lots[k] = null;
        attente.push(Promise.resolve(r).then(function (x) { lots[k] = etiqueter(nom, x); }, function (e) { lots[k] = []; signalerSource(nom, e); }));
      } else lots[k] = etiqueter(nom, r);
    });
    var rendu = function (garder) {
      if (n !== PAL.jeton || !PAL.ul) return;
      var avant = garder ? PAL.liste[PAL.choix] : null;
      var res = [];
      lots.forEach(function (lot) {
        (lot || []).forEach(function (it) {
          if (!it || !it.titre) return;
          var s = it.toujours ? 60 : Math.max(score(q, it.titre), 0.9 * score(q, (it.titre || '') + ' ' + (it.sous || '') + ' ' + (it.groupe || '') + ' ' + (it.mots || '')));
          if (s > 0) res.push({ it: it, s: s });
        });
      });
      if (q) res.sort(function (a, b) { return b.s - a.s; });
      // Regroupement : l'ordre des groupes suit le meilleur résultat de chacun
      var groupes = [], parGroupe = {};
      res.forEach(function (r) {
        var g = r.it.groupe || 'Résultats';
        if (!parGroupe[g]) { parGroupe[g] = []; groupes.push(g); }
        if (parGroupe[g].length < (q ? 8 : 12)) parGroupe[g].push(r.it);
      });
      PAL.liste = [];
      var h = '';
      groupes.forEach(function (g) {
        h += '<li class="ui-palette-groupe" role="presentation">' + esc(g) + '</li>';
        parGroupe[g].forEach(function (it) {
          var i = PAL.liste.length; PAL.liste.push(it);
          h += '<li class="ui-palette-option" role="option" id="ui-pal-' + i + '" data-i="' + i + '" aria-selected="false"><span>' + surligner(it.titre, q) + '</span>' + (it.sous ? '<small>' + esc(it.sous) + '</small>' : '') + '</li>';
        });
      });
      var enCours = lots.some(function (l) { return l === null; });
      PAL.ul.innerHTML = h || '<li class="ui-palette-vide" role="presentation">' + (enCours ? 'Recherche…' : q ? 'Aucun résultat pour « ' + esc(q) + ' ».' : 'Rien à proposer ici.') + '</li>';
      // Quand une source lente complète la liste, la ligne choisie reste choisie
      var k = avant ? PAL.liste.findIndex(function (it) { return it.titre === avant.titre && it.aller === avant.aller && it.source === avant.source; }) : -1;
      choisir(k >= 0 ? k : 0);
    };
    // Les sources rapides s'affichent tout de suite, les sources lentes complètent ensuite
    rendu(false);
    if (attente.length) Promise.all(attente).then(function () { rendu(true); });
  }
  function choisir(i) {
    if (!PAL.ul) return;
    var opts = PAL.ul.querySelectorAll('.ui-palette-option');
    if (!opts.length) { PAL.champ.removeAttribute('aria-activedescendant'); return; }
    PAL.choix = (i + opts.length) % opts.length;
    opts.forEach(function (o, k) { o.setAttribute('aria-selected', k === PAL.choix ? 'true' : 'false'); });
    var o = opts[PAL.choix];
    PAL.champ.setAttribute('aria-activedescendant', o.id);
    o.scrollIntoView({ block: 'nearest' });
  }
  function activer(i, nouvelOnglet) {
    var it = PAL.liste[i];
    if (!it) return;
    fermerPalette(false);
    if (typeof it.action === 'function') { it.action(); return; }
    if (it.aller) {
      if (nouvelOnglet) window.open(it.aller, '_blank', 'noopener');
      else if (/^#/.test(it.aller)) location.hash = it.aller;
      else location.href = it.aller;
    }
  }
  function ouvrirPalette(texte) {
    if (D.type === 'palette') { PAL.champ.focus(); return; }
    var p = creer('div', 'ui-palette');
    p.innerHTML = '<div class="ui-palette-champ">' + ICONES.loupe +
      '<input type="text" role="combobox" aria-expanded="true" aria-controls="ui-pal-liste" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Rechercher un écran, une fiche, une action" aria-label="Rechercher">' +
      '<kbd>Échap</kbd></div><ul class="ui-palette-liste" id="ui-pal-liste" role="listbox" aria-label="Résultats"></ul>' +
      '<div class="ui-palette-pied"><span><kbd>↑</kbd> <kbd>↓</kbd> choisir</span><span><kbd>Entrée</kbd> ouvrir</span><span><kbd>?</kbd> raccourcis</span></div>';
    ouvrirDialogue('palette', p, 'Recherche');
    PAL.champ = p.querySelector('input'); PAL.ul = p.querySelector('ul');
    var minuterie = null;
    PAL.champ.addEventListener('input', function () { clearTimeout(minuterie); var v = PAL.champ.value; minuterie = setTimeout(function () { calculer(v); }, 60); });
    PAL.champ.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); choisir(PAL.choix + 1); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); choisir(PAL.choix - 1); }
      else if (ev.key === 'Enter') { ev.preventDefault(); activer(PAL.choix, ev.metaKey || ev.ctrlKey); }
      else if (ev.key === 'Tab') ev.preventDefault();
    });
    PAL.ul.addEventListener('mousemove', function (ev) { var o = ev.target.closest('.ui-palette-option'); if (o && Number(o.dataset.i) !== PAL.choix) choisir(Number(o.dataset.i)); });
    PAL.ul.addEventListener('click', function (ev) { var o = ev.target.closest('.ui-palette-option'); if (o) activer(Number(o.dataset.i), ev.metaKey || ev.ctrlKey); });
    PAL.champ.value = texte || '';
    calculer(PAL.champ.value);
    PAL.champ.focus();
  }
  function fermerPalette(rendreFocus) { if (D.type === 'palette') { fermerDialogue(rendreFocus !== false); PAL.champ = null; PAL.ul = null; } }

  // ================================================================== Raccourcis clavier
  var MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  var listeRaccourcis = [
    { touches: MAC ? ['Cmd', 'K'] : ['Ctrl', 'K'], libelle: 'Rechercher un écran, une fiche ou une action', groupe: 'Partout' },
    { touches: ['?'], libelle: 'Afficher cette liste', groupe: 'Partout' },
    { touches: ['Échap'], libelle: 'Fermer la recherche, le menu, le panneau ou la confirmation', groupe: 'Partout' },
    { touches: ['Tab'], libelle: 'Passer d\'un élément à l\'autre ; Entrée ouvre une ligne de tableau', groupe: 'Partout' },
    { touches: ['Alt', '↑'], libelle: 'Fiche précédente dans un panneau', groupe: 'Panneau de fiche' },
    { touches: ['Alt', '↓'], libelle: 'Fiche suivante dans un panneau', groupe: 'Panneau de fiche' }
  ];
  // raccourcis.ajouter({ touches: ['/'], libelle, groupe }) : un module documente ses propres touches (il les gère lui-même)
  function ajouterRaccourci(r) { if (r && r.libelle) listeRaccourcis.push({ touches: [].concat(r.touches || []), libelle: r.libelle, groupe: r.groupe || 'Écran' }); }
  function ouvrirRaccourcis() {
    if (D.type === 'raccourcis') return;
    var groupes = [], par = {};
    listeRaccourcis.forEach(function (r) { if (!par[r.groupe]) { par[r.groupe] = []; groupes.push(r.groupe); } par[r.groupe].push(r); });
    var d = creer('div', 'ui-dialogue');
    d.innerHTML = '<div class="ui-raccourcis"><div class="ui-dialogue-tete"><h2>Raccourcis clavier</h2>' +
      '<button type="button" class="ui-btn ui-btn-icone" data-ui-fermer aria-label="Fermer">' + ICONES.fermer + '</button></div>' +
      groupes.map(function (g) {
        return '<h3>' + esc(g) + '</h3><dl>' + par[g].map(function (r) {
          return '<dt>' + r.touches.map(function (t) { return '<kbd>' + esc(t) + '</kbd>'; }).join(' ') + '</dt><dd>' + esc(r.libelle) + '</dd>';
        }).join('') + '</dl>';
      }).join('') + '</div>';
    ouvrirDialogue('raccourcis', d, 'Raccourcis clavier');
    d.querySelector('[data-ui-fermer]').addEventListener('click', function () { fermerDialogue(true); });
    d.querySelector('[data-ui-fermer]').focus();
  }

  // Touches globales : Cmd+K ou Ctrl+K (même dans un champ), « ? » hors saisie, Échap ferme le panneau
  doc.addEventListener('keydown', function (ev) {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && (ev.key === 'k' || ev.key === 'K')) {
      ev.preventDefault();
      if (D.type === 'palette') fermerPalette(true); else ouvrirPalette('');
      return;
    }
    if (ev.key === '?' && !ev.metaKey && !ev.ctrlKey && !ev.altKey && !enSaisie(ev.target) && !D.voile) { ev.preventDefault(); ouvrirRaccourcis(); return; }
    if (ev.key === 'Escape' && !D.voile && !M.el && panneauOuvert() && !ev.defaultPrevented) {
      if (doc.querySelector('.ui-confirmer') && P.aside.contains(doc.querySelector('.ui-confirmer'))) return;
      ev.preventDefault(); fermerPanneau();
    }
  });

  // ================================================================== Visionneuse (20/12/2026)
  // Morgan : « les pièces jointes s'ouvrent en mode téléchargement sur une autre page au lieu de pouvoir voir
  // rapidement ». Une pièce s'ouvre en grand DANS la page : image ou PDF, flèches pour la suivante, Échap pour
  // fermer, et les actions de la pièce (Valider, À refaire…) juste dessous. Le fichier est lu en mémoire (blob) :
  // il s'affiche même si le serveur l'aurait proposé en téléchargement.
  // FLORE_UI.visionneuse.ouvrir({ titre, index, elements: [{ titre, sous, format, nom, url: async () => url signée,
  //   etat: { texte, ton: 'ok'|'ko'|'' }, note, remarque, actions: [{ libelle, ton: 'lime'|'sec', suivant, saisie: { label }, fn: async (texte) => élément mis à jour }] }] })
  var V = { el: null };
  function vnType(format, nom) {
    var f = String(format || '').toLowerCase(), n = String(nom || '').toLowerCase();
    if (f === 'application/pdf' || /\.pdf(\?|$)/.test(n)) return 'pdf';
    if (/^image\/(jpe?g|png|gif|webp|svg\+xml|hei[cf])$/.test(f) || /\.(jpe?g|png|gif|webp|svg|heic|heif)(\?|$)/.test(n)) return 'image';
    return 'autre';
  }
  function vnFermer() {
    if (!V.el) return;
    Object.keys(V.blobs).forEach(function (k) { if (!V.blobs[k].direct) { try { URL.revokeObjectURL(V.blobs[k].url); } catch (e) { /* rien */ } } });
    window.removeEventListener('keydown', V.clavier, true);
    V.el.remove(); V.el = null;
    doc.documentElement.classList.remove('ui-vn-ouverte');
    if (V.retour && V.retour.focus && doc.contains(V.retour)) { try { V.retour.focus({ preventScroll: true }); } catch (e) { /* rien */ } }
  }
  async function vnCharger(i) {
    if (V.blobs[i]) return V.blobs[i];
    if (V.encours[i]) return V.encours[i];
    var it = V.L[i];
    V.encours[i] = (async function () {
      var lien = await it.url();
      if (!lien) throw new Error('Fichier introuvable.');
      var r;
      // Fichier d'un autre site qui refuse la lecture (CDN sans CORS) : affiché directement depuis son adresse
      try { r = await fetch(lien); } catch (e) { return (V.blobs[i] = { url: lien, lien: lien, type: vnType(it.format, it.nom || lien), direct: true }); }
      if (!r.ok) throw new Error('Fichier introuvable (' + r.status + ').');
      var b = await r.blob();
      var type = vnType(it.format || b.type, it.nom || lien);
      var mime = type === 'pdf' ? 'application/pdf' : (it.format || b.type || 'application/octet-stream');
      if (b.type !== mime) b = new Blob([b], { type: mime });
      return (V.blobs[i] = { url: URL.createObjectURL(b), lien: lien, type: type, taille: b.size });
    })();
    try { return await V.encours[i]; } finally { delete V.encours[i]; }
  }
  function vnRendu() {
    var it = V.L[V.i], n = V.L.length, z = V.el;
    z.querySelector('.ui-vn-titre').textContent = it.titre || 'Pièce';
    z.querySelector('.ui-vn-sous').textContent = [n > 1 ? (V.i + 1) + ' sur ' + n : '', it.sous].filter(Boolean).join(' · ');
    z.querySelector('[data-vn-prec]').hidden = n < 2; z.querySelector('[data-vn-suiv]').hidden = n < 2;
    z.querySelector('[data-vn-prec]').disabled = V.i === 0; z.querySelector('[data-vn-suiv]').disabled = V.i === n - 1;
    // Pied : état, avis, remarque, actions
    var pied = z.querySelector('.ui-vn-pied'), A = it.actions || [];
    var texte = (it.etat && it.etat.texte ? '<span class="ui-vn-etat ui-vn-' + esc(it.etat.ton || 'neutre') + '">' + esc(it.etat.texte) + '</span>' : '') +
      (it.note ? '<span class="ui-vn-note">' + esc(it.note) + '</span>' : '') + (it.remarque ? '<span class="ui-vn-note ui-vn-rq">' + esc(it.remarque) + '</span>' : '');
    pied.hidden = !texte && !A.length;
    pied.innerHTML = '<div class="ui-vn-infos">' + texte + '</div>' + (A.length ? '<div class="ui-vn-actions">' + A.map(function (a, k) {
      return '<button type="button" class="ui-btn' + (a.ton === 'lime' ? ' ui-btn-principal' : '') + '" data-vn-action="' + k + '">' + esc(a.libelle) + '</button>';
    }).join('') + '</div>' : '');
    // Scène
    var scene = z.querySelector('.ui-vn-doc'), jeton = V.jeton = {};
    scene.innerHTML = '<p class="ui-vn-charge">Ouverture…</p>';
    z.querySelector('[data-vn-dl]').disabled = true; z.querySelector('[data-vn-onglet]').disabled = true;
    vnCharger(V.i).then(function (f) {
      if (V.jeton !== jeton || !V.el) return;
      z.querySelector('[data-vn-dl]').disabled = false; z.querySelector('[data-vn-onglet]').disabled = false;
      if (f.type === 'image') {
        scene.innerHTML = '<img class="ui-vn-img" alt="' + esc(it.titre || 'Pièce') + '" title="Cliquer pour zoomer">';
        var img = scene.querySelector('img');
        img.onerror = function () { scene.innerHTML = vnSansApercu(it); };
        img.src = f.url;
      } else if (f.type === 'pdf') {
        scene.innerHTML = '<iframe class="ui-vn-pdf" title="' + esc(it.titre || 'PDF') + '" src="' + esc(f.url) + '#view=FitH"></iframe>';
      } else scene.innerHTML = vnSansApercu(it);
      // La suivante se prépare pendant qu'on regarde celle-ci
      if (V.i + 1 < V.L.length) vnCharger(V.i + 1).catch(function () { /* elle réessaiera à l'ouverture */ });
    }).catch(function (er) {
      if (V.jeton !== jeton || !V.el) return;
      scene.innerHTML = '<p class="ui-vn-charge">Impossible d\'ouvrir ce fichier : ' + esc((er && er.message) || 'erreur inconnue') + '</p>';
    });
  }
  function vnSansApercu(it) {
    return '<div class="ui-vn-sans"><p>Pas d\'aperçu pour ce format' + (it.format ? ' (' + esc(it.format) + ')' : '') + '.</p><button type="button" class="ui-btn" data-vn-dl>Télécharger le fichier</button></div>';
  }
  function vnAller(i) { if (!V.el || i < 0 || i >= V.L.length || i === V.i) return; V.i = i; vnRendu(); }
  async function vnTelecharger() {
    var it = V.L[V.i];
    try { var f = await vnCharger(V.i); var a = doc.createElement('a'); a.href = f.url; a.download = it.nom || 'piece'; doc.body.appendChild(a); a.click(); a.remove(); }
    catch (e) { erreur('Téléchargement impossible : ' + ((e && e.message) || 'erreur inconnue')); }
  }
  async function vnAction(k, bouton) {
    var it = V.L[V.i], a = (it.actions || [])[k]; if (!a) return;
    var pied = V.el.querySelector('.ui-vn-pied');
    if (a.saisie && !bouton.hasAttribute('data-vn-ok')) {
      if (pied.querySelector('.ui-vn-saisie')) { pied.querySelector('.ui-vn-saisie textarea').focus(); return; }
      pied.insertAdjacentHTML('beforeend', '<div class="ui-vn-saisie"><label for="ui-vn-txt">' + esc(a.saisie.label || 'Précisez') + '</label>' +
        '<textarea id="ui-vn-txt" rows="2" maxlength="' + (a.saisie.max || 500) + '"></textarea>' +
        '<div class="ui-vn-actions"><button type="button" class="ui-btn ui-btn-marine" data-vn-action="' + k + '" data-vn-ok>' + esc(a.saisie.ok || a.libelle) + '</button><button type="button" class="ui-btn ui-btn-lien" data-vn-annuler>Annuler</button></div></div>');
      pied.querySelector('#ui-vn-txt').focus(); return;
    }
    var txt = '';
    if (a.saisie) { txt = (pied.querySelector('#ui-vn-txt').value || '').trim(); if (!txt) { toast('Précisez ce qu\'il faut corriger.'); pied.querySelector('#ui-vn-txt').focus(); return; } }
    pied.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    try {
      var maj = await a.fn(txt);
      if (!V.el) return;
      if (maj) V.L[V.i] = maj;
      if (a.suivant && V.i < V.L.length - 1) { V.i++; } vnRendu();
    } catch (e) {
      erreur((e && e.message) || 'Rien n\'est enregistré.');
      if (V.el) pied.querySelectorAll('button').forEach(function (b) { b.disabled = false; });
    }
  }
  function ouvrirVisionneuse(o) {
    vnFermer();
    var L = (o && o.elements || []).filter(function (x) { return x && typeof x.url === 'function'; });
    if (!L.length) return;
    V.L = L; V.i = Math.max(0, Math.min(L.length - 1, o.index || 0)); V.blobs = {}; V.encours = {}; V.retour = doc.activeElement;
    var z = V.el = creer('div', 'ui-vn');
    z.setAttribute('role', 'dialog'); z.setAttribute('aria-modal', 'true'); z.setAttribute('aria-label', o.titre || 'Pièce');
    z.innerHTML = '<header class="ui-vn-tete"><div class="ui-vn-t"><h2 class="ui-vn-titre"></h2><p class="ui-vn-sous"></p></div>' +
        '<div class="ui-vn-outils"><button type="button" class="ui-btn ui-btn-petit" data-vn-dl>Télécharger</button>' +
        '<button type="button" class="ui-btn ui-btn-petit" data-vn-onglet>Nouvel onglet</button>' +
        '<button type="button" class="ui-btn ui-btn-icone ui-vn-x" data-vn-fermer title="Fermer (Échap)" aria-label="Fermer">' + ICONES.fermer + '</button></div></header>' +
      '<div class="ui-vn-scene"><button type="button" class="ui-vn-fl" data-vn-prec title="Précédente (←)" aria-label="Pièce précédente">‹</button>' +
        '<div class="ui-vn-doc"></div>' +
        '<button type="button" class="ui-vn-fl" data-vn-suiv title="Suivante (→)" aria-label="Pièce suivante">›</button></div>' +
      '<footer class="ui-vn-pied" hidden></footer>';
    z.addEventListener('click', function (ev) {
      var b = ev.target.closest('button, img');
      if (!b) { if (ev.target === z || ev.target.classList.contains('ui-vn-scene') || ev.target.classList.contains('ui-vn-doc')) vnFermer(); return; }
      if (b.tagName === 'IMG') { b.classList.toggle('ui-vn-zoom'); return; }
      if (b.disabled) return;
      if (b.hasAttribute('data-vn-fermer')) vnFermer();
      else if (b.hasAttribute('data-vn-prec')) vnAller(V.i - 1);
      else if (b.hasAttribute('data-vn-suiv')) vnAller(V.i + 1);
      else if (b.hasAttribute('data-vn-dl')) vnTelecharger();
      else if (b.hasAttribute('data-vn-onglet')) { var f = V.blobs[V.i]; if (f) window.open(f.lien, '_blank', 'noopener'); }
      else if (b.hasAttribute('data-vn-annuler')) { var s = z.querySelector('.ui-vn-saisie'); if (s) s.remove(); }
      else if (b.hasAttribute('data-vn-action')) vnAction(Number(b.getAttribute('data-vn-action')), b);
    });
    // Capture sur window : passe avant les raccourcis des écrans (Échap qui fermerait aussi le panneau dessous)
    V.clavier = function (ev) {
      if (!V.el) return;
      if (ev.key === 'Tab') { pieger(ev, V.el); return; }
      var saisie = enSaisie(ev.target);
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); var s = V.el.querySelector('.ui-vn-saisie'); if (s && saisie) s.remove(); else vnFermer(); return; }
      if (saisie) return;
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); ev.stopImmediatePropagation(); vnAller(V.i + (ev.key === 'ArrowRight' ? 1 : -1)); }
    };
    window.addEventListener('keydown', V.clavier, true);
    doc.body.appendChild(z);
    doc.documentElement.classList.add('ui-vn-ouverte');
    vnRendu();
    z.querySelector('[data-vn-fermer]').focus({ preventScroll: true });
    return { fermer: vnFermer };
  }
  window.addEventListener('hashchange', function () { vnFermer(); });

  window.FLORE_UI = {
    visionneuse: { ouvrir: ouvrirVisionneuse, fermer: vnFermer, ouverte: function () { return !!V.el; } },
    esc: esc,
    normaliser: normaliser,
    score: score,
    toast: toast,
    erreur: erreur,
    confirmer: confirmer,
    vide: vide,
    erreurBloc: erreurBloc,
    squelette: squelette,
    lignes: lignes,
    panneau: { ouvrir: ouvrirPanneau, fermer: fermerPanneau, ouvert: panneauOuvert },
    menuActions: menuActions,
    journal: journal,
    rebours: rebours,
    jours: jours,
    palette: { source: source, retirer: retirer, ouvrir: ouvrirPalette, fermer: function () { fermerPalette(true); }, ouverte: function () { return D.type === 'palette'; } },
    raccourcis: { ajouter: ajouterRaccourci, ouvrir: ouvrirRaccourcis, liste: function () { return listeRaccourcis.slice(); } },
    icones: ICONES
  };
})();
