// FLORE QG · Le service worker de la régie, limité à /regie (scope '/regie', enregistré par assets/regie.js).
// Une seule mission : pouvoir recharger la régie quand internet tombe. Avec du réseau, il ne change rien : la page et les fichiers
// viennent toujours du site, jamais d'une vieille copie. Sans réseau, il sert assets/regie/hors-ligne.html et les fichiers qu'elle cite.
// Il ne touche à aucune autre page du Dashboard et ne garde aucune donnée : ni la base, ni une réponse de l'API, ni un nom.
// Changer la version ci-dessous fait oublier les anciens fichiers.
'use strict';
var GARDE = 'flore-regie-1', COQUILLE = '/assets/regie/hors-ligne.html', PATIENCE = 4000, dernier = 0;

function cle(u) { return String(u).split('#')[0].split('?')[0]; }              // assets/regie.js?v=… et assets/regie.js : le même fichier
function attendre(p) { return Promise.race([p, new Promise(function (_, non) { setTimeout(function () { non(new Error('trop long')); }, PATIENCE); })]); }

// La page de secours et tout ce qu'elle cite. Un fichier qui manque n'empêche pas de garder les autres.
async function remplir() {
  var c = await caches.open(GARDE), r = await fetch(COQUILLE, { cache: 'no-cache' }); if (!r.ok) throw new Error('page de secours absente');
  var h = await r.clone().text(), L = [], m, re = /(?:src|href)="([^"]+)"/g; while ((m = re.exec(h))) L.push(new URL(m[1], self.location.origin).href);
  await Promise.all(L.map(function (u) { return fetch(new Request(u, { mode: 'cors', credentials: u.indexOf(self.location.origin) ? 'omit' : 'same-origin', cache: 'no-cache' })).then(function (x) { return x.ok ? c.put(cle(u), x) : null; }).catch(function () { return null; }); }));
  await c.put(COQUILLE, r); dernier = Date.now();
}
self.addEventListener('install', function (e) { e.waitUntil(remplir().then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (L) { return Promise.all(L.filter(function (n) { return n.indexOf('flore-regie-') === 0 && n !== GARDE; }).map(function (n) { return caches.delete(n); })); }).then(function () { return self.clients.claim(); }));
});

// Le réseau d'abord, une seule demande ; la copie seulement s'il ne répond pas dans les 4 secondes
async function page(e) {
  var net = fetch(e.request);
  try {
    var r = await attendre(net);
    if (r.status < 500) { if (Date.now() - dernier > 6e5) e.waitUntil(remplir().catch(function () { /* la copie d'avant reste */ })); return r; }
  } catch (x) { /* pas de réseau : la page de secours */ }
  return (await caches.match(COQUILLE, { cacheName: GARDE })) || net;
}
async function fichier(q) {
  var net = fetch(q);
  try { var r = await attendre(net); if (r.ok) return r; } catch (x) { /* pas de réseau : la copie */ }
  return (await caches.match(cle(q.url), { cacheName: GARDE })) || net;
}
self.addEventListener('fetch', function (e) {
  var q = e.request, u = new URL(q.url); if (q.method !== 'GET') return;
  if (q.mode === 'navigate') { if (/^\/regie(\/|$)/.test(u.pathname)) e.respondWith(page(e)); return; }
  // Seulement des fichiers fixes. La base (supabase.co) et le temps réel passent sans être vus.
  if ((u.origin === self.location.origin && /\.(js|css|svg|woff2|png|webp)$/.test(u.pathname)) || (u.hostname === 'cdn.jsdelivr.net' && /^\/npm\/@supabase\//.test(u.pathname))) e.respondWith(fichier(q));
});
