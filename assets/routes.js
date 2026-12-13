// FLORE 2027 · QG · Adresses propres : admin.flore-festival.fr/tableau/aujourdhui, jamais /#/tableau/aujourdhui (13/12/2026).
// GitHub Pages ne sert que de vrais fichiers : toute autre adresse tombe sur 404.html, qui renvoie vers /?route=…,
// et l'adresse propre est remise aussitôt. Les anciennes adresses en #/ (liens déjà envoyés, favoris) restent valables.
// Les écrans gardent leur forme interne « #/onglet/… » : FLORE_ROUTE.hash() la reconstruit depuis le chemin,
// et chaque changement d'adresse émet un « hashchange » pour que les écrans existants suivent sans rien changer.
// Chargé en premier, sans defer : son écouteur passe avant tous les autres.
(function () {
  'use strict';
  var FICHIERS = /^\/(assets|docs|apercu|outils-assets|outils-locaux)\//;
  // 1. Retour de 404.html : /?route=tableau/aujourdhui → /tableau/aujourdhui
  var m = location.search.match(/[?&]route=([^&]*)/);
  if (m) {
    var reste = location.search.replace(m[0], '').replace(/^&/, '?').replace(/^\?$/, '');
    if (reste && reste.charAt(0) !== '?') reste = '?' + reste;
    history.replaceState(null, '', '/' + decodeURIComponent(m[1]).replace(/^\/+/, '') + reste + location.hash);
  }
  // 2. Anciennes adresses : /#/tableau → /tableau
  if (/^#\//.test(location.hash)) history.replaceState(null, '', propre(location.hash));

  function propre(cible) {
    var p = String(cible || '').replace(/^#/, '');
    if (p.charAt(0) !== '/') p = '/' + p;
    return p;
  }
  // Forme interne lue par les écrans : « #/tableau/aujourdhui?x=1 », ou '' à la racine
  function hash() {
    var p = location.pathname.replace(/\/+$/, '').replace(/^\/index\.html$/, '');
    return p ? '#' + p + location.search : '';
  }
  var derniere = hash();
  function annoncer() {
    var avant = derniere; derniere = hash();
    var ev;
    try { ev = new HashChangeEvent('hashchange', { oldURL: location.origin + '/' + avant, newURL: location.origin + '/' + derniere }); }
    catch (e) { ev = new Event('hashchange'); }
    window.dispatchEvent(ev);
  }
  function aller(cible, remplacer) {
    var u = propre(cible);
    if (u === '/#' || u === '/') u = '/';
    if (u === location.pathname + location.search && !location.hash) return annoncer();
    history[remplacer ? 'replaceState' : 'pushState'](null, '', u);
    annoncer();
  }
  // Un lien « #/… » ou « /onglet… » ne recharge pas la page ; une ancre « #bloc » défile dans l'écran
  document.addEventListener('click', function (ev) {
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var a = ev.target.closest && ev.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var href = a.getAttribute('href') || '';
    if (/^#\//.test(href) || href === '#/') { ev.preventDefault(); aller(href); return; }
    if (/^#[^/]/.test(href)) {
      ev.preventDefault();
      var el = document.getElementById(decodeURIComponent(href.slice(1)));
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (href.charAt(0) === '/' && href.charAt(1) !== '/' && !FICHIERS.test(href) && !/\.[a-z0-9]{2,5}($|\?)/i.test(href)) { ev.preventDefault(); aller(href); }
  });
  window.addEventListener('popstate', function () { if (hash() !== derniere) annoncer(); });
  // « location.hash = '#/…' » encore écrit par un écran, ou une ancienne adresse collée : on la convertit
  window.addEventListener('hashchange', function (ev) {
    if (!/^#\//.test(location.hash)) return;
    ev.stopImmediatePropagation();
    history.replaceState(null, '', propre(location.hash));
    annoncer();
  });
  // Les écrans écrivent encore leurs liens en « #/… » : on les réécrit en adresses propres dès qu'ils apparaissent,
  // pour que le survol, « Copier le lien » et le clic du milieu donnent toujours admin.flore-festival.fr/onglet, jamais un #.
  function nettoyer(racine) {
    if (!racine || !racine.querySelectorAll) return;
    if (racine.matches && racine.matches('a[href^="#/"]')) racine.setAttribute('href', propre(racine.getAttribute('href')));
    racine.querySelectorAll('a[href^="#/"]').forEach(function (a) { a.setAttribute('href', propre(a.getAttribute('href'))); });
  }
  new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      if (m.type === 'attributes') nettoyer(m.target);
      else m.addedNodes.forEach(function (x) { if (x.nodeType === 1) nettoyer(x); });
    });
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
  document.addEventListener('DOMContentLoaded', function () { nettoyer(document); });
  window.FLORE_ROUTE = { hash: hash, lien: propre, aller: aller };
})();
