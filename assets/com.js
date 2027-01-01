// FLORE QG · Communication (admin complet) : le calendrier vivant de la com (Morgan, 26/12/2026).
// Tout est lu en base, rien n'est écrit dans ce dépôt public : outils_docs (outil bp2027) chemin com-calendrier
// (rassemblé par com_calendrier.py, hors dépôt : publié avec ses résultats, programmé, préparé), chemin com-avis
// (la réponse de Morgan, un document par post) et la table livrables (ce que les contrats demandent, en direct).
// Vues Pubs, Films, Nouvelle DA et Chantiers : contenu en base (chemin com-ecrans), films (chemin com-films, lus un par un
// à l'ouverture), images et PDF dans le stockage privé « mediatheque » (elements/com/), par adresse signée.
// Cet écran ne publie rien : « Oui » est noté, Claude programme ensuite et vérifie les accords.
// Vue Planning (assets/planning.js, 01/01/2027) : Morgan glisse, relit, valide. Un déplacement s'écrit au chemin com-plan
// (un document par post) ; le Mac l'applique à la vraie programmation dans les dix minutes et le marque « applique ».
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var N = new Intl.NumberFormat('fr-FR');
  var JL = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], JC = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var MC = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'], JOURJ = '2027-04-17';
  function auj() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()); }
  function dt(iso) { var p = iso.split('-'); return new Date(Date.UTC(+p[0], p[1] - 1, +p[2])); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function plus(i, n) { var d = dt(i); d.setUTCDate(d.getUTCDate() + n); return iso(d); }
  function lundi(i) { return plus(i, -((dt(i).getUTCDay() + 6) % 7)); }
  function finMois(m) { var p = m.split('-'); return iso(new Date(Date.UTC(+p[0], +p[1], 0))); }
  function ouvres(i, n) { while (n > 0) { i = plus(i, -1); var j = dt(i).getUTCDay(); if (j && j < 6) n--; } return i; }
  function jour(i) { var d = dt(i); return JL[d.getUTCDay()] + ' ' + (d.getUTCDate() === 1 ? '1er' : d.getUTCDate()) + ' ' + MOIS[d.getUTCMonth()]; }
  function jm(i) { return i.slice(8) + '/' + i.slice(5, 7); }
  function h(x) { return x ? x.replace(/^0/, '').replace(':', ' h ').replace(/ h 00$/, ' h') : ''; }
  function maj(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  var S = { d: null, avis: {}, liv: [], filtre: 'tout', mois: '', lu: 0, ouvert: false, vue: 'planning', e: null, urls: {}, films: {}, plan: {}, vis: null };
  var RES = { ig: 'Instagram', fb: 'Facebook', story: 'Story', essai: 'Réel d\'essai', tiktok: 'TikTok', youtube: 'YouTube', linkedin: 'LinkedIn' };
  var RC = { ig: 'IG', fb: 'FB', story: 'Story', essai: 'Essai', tiktok: 'TikTok', youtube: 'YT', linkedin: 'LinkedIn' };
  var VUES = [['planning', 'Planning'], ['calendrier', 'Suivi'], ['pubs', 'Pubs'], ['films', 'Films'], ['da', 'Nouvelle DA'], ['chantiers', 'Chantiers']];
  function reseaux(p) { return p.reseaux.map(function (r) { return RES[r] || r; }).join(' et '); }
  // L'état affiché : ce que dit le calendrier, puis la réponse de Morgan
  function etat(p) {
    if (p.manuel) return p.etat;
    var a = (S.avis[p.id] || {}).avis;
    if (p.etat === 'pret' || p.etat === 'retrait' || p.etat === 'prevu') {
      if (a === 'oui' || a === 'garder') return 'oui';
      if (a === 'revoir') return 'revoir';
      if (a === 'retirer') return 'retire';
    }
    return p.etat;
  }
  var ET = { publie: 'Publié', programme: 'Programmé', pret: 'Attend ton oui', prevu: 'Prévu au plan', retrait: 'Claude propose de le retirer', oui: 'Ton oui est noté', revoir: 'À revoir', retire: 'Retiré' };
  function aDecider(p) { var e = etat(p); return e === 'pret' || e === 'retrait'; }
  function totaux(p) {
    var t = { jaime: 0, coms: 0, vus: 0, partages: 0 };
    Object.keys(p.chiffres || {}).forEach(function (r) { Object.keys(t).forEach(function (k) { t[k] += +(p.chiffres[r][k] || 0); }); });
    return t;
  }

  async function lire() {
    var c = api.client, r = await Promise.all([
      c.from('outils_docs').select('chemin,doc_id,donnees').eq('outil', 'bp2027').in('chemin', ['com-calendrier', 'com-avis', 'com-ecrans', 'com-plan']),
      c.from('livrables').select('id,partenaire_id,libelle,categorie,mois,echeance,statut,source').eq('source', 'contrat').not('mois', 'is', null),
      c.from('partenaires').select('id,nom')
    ]);
    r.forEach(function (x) { if (x.error) throw x.error; });
    S.d = null; S.e = null; S.avis = {}; S.plan = {};
    r[0].data.forEach(function (x) { if (x.chemin === 'com-avis') S.avis[x.doc_id] = x.donnees || {}; else if (x.chemin === 'com-plan') S.plan[x.doc_id] = x.donnees || {}; else if (x.doc_id === 'courant') { if (x.chemin === 'com-ecrans') S.e = x.donnees; else S.d = x.donnees; } });
    var noms = {}; r[2].data.forEach(function (p) { noms[p.id] = p.nom; });
    S.liv = r[1].data.map(function (x) { x.nom = noms[x.partenaire_id] || 'Partenaire'; return x; }).filter(function (x) { return x.statut !== 'sans_objet'; });
    // Mode manuel (assets/secours.js) : ce que Morgan note passe par-dessus le calendrier calculé
    S.manuel = false;
    if (window.QG_SECOURS && S.d) try { var m = await window.QG_SECOURS.lireDoc('secours'); if (m && m.actif) { S.manuel = true; S.d = Object.assign({}, S.d, { posts: window.QG_SECOURS.fusion(S.d.posts, m) }); } } catch (e) { /* on garde le calcul */ }
    S.lu = Date.now();
  }

  // ------------------------------------------------------------------ Haut de page
  function vig(p, cl) { return p.img ? '<img class="' + (cl || 'co-vig') + '" src="' + esc(p.img) + '" alt="" loading="lazy">' : '<span class="' + (cl || 'co-vig') + ' co-vig-t" aria-hidden="true">' + (p.reseaux[0] === 'fb' ? 'Texte' : 'Image') + '</span>'; }
  function ligneJour(p) {
    var t = totaux(p);
    return '<li><button type="button" class="co-lg" data-co="' + esc(p.id) + '">' + vig(p) + '<span><b>' + esc(p.titre) + '</b><small>' + esc(h(p.heure) + ' · ' + reseaux(p) + ' · ' + (p.etat === 'publie' && p.chiffres ? N.format(t.vus) + ' personnes, ' + N.format(t.jaime) + ' j\'aime' : ET[etat(p)])) + '</small></span></button></li>';
  }
  function blocJour() {
    var a = auj(), dem = plus(a, 1), hier = plus(a, -1), P = S.d.posts, R = S.d.reperes || [];
    function du(i) { return P.filter(function (p) { return p.date === i && etat(p) !== 'retire'; }); }
    function rep(i) { return R.filter(function (r) { return r.date === i; }).map(function (r) { return '<li class="co-rep-l"><b>' + esc(r.titre) + '</b><small>' + esc(r.detail || '') + '</small></li>'; }).join(''); }
    function sec(nom, i) { var x = du(i).map(ligneJour).join('') + rep(i); return x ? '<h3>' + nom + '</h3><ul>' + x + '</ul>' : ''; }
    var reste = Math.round((dt(JOURJ) - dt(a)) / 864e5), t = sec('Aujourd\'hui', a) || '<h3>Aujourd\'hui</h3><p class="co-rien">Aucune publication prévue.</p>';
    return '<section class="co-jour" aria-label="Aujourd\'hui"><header><b>' + esc(maj(jour(a))) + '</b>' + (reste > 0 ? '<span>' + (reste === 1 ? 'demain, FLORE' : reste + ' jours avant FLORE') + '</span>' : '') + '</header>' + t + sec('Demain', dem) + sec('Hier', hier) + '</section>';
  }
  function boutons(p) {
    return p.etat === 'retrait'
      ? '<button type="button" class="co-b non" data-co-avis="retirer" data-id="' + esc(p.id) + '">Retirer</button><button type="button" class="co-b neutre" data-co-avis="garder" data-id="' + esc(p.id) + '">Garder</button>'
      : '<button type="button" class="co-b oui" data-co-avis="oui" data-id="' + esc(p.id) + '">Oui</button><button type="button" class="co-b neutre" data-co-avis="revoir" data-id="' + esc(p.id) + '">À revoir</button>';
  }
  function blocToi() {
    var L = S.d.posts.filter(function (p) { return aDecider(p) && p.date >= auj(); });
    if (!L.length) return '<section class="co-toi ok"><header><b>Attend ton oui</b></header><p class="co-rien">Tout est décidé.</p></section>';
    return '<section class="co-toi" aria-label="Attend ton oui"><header><b>Attend ton oui</b><span>' + L.length + '</span></header><ul>' + L.slice(0, 4).map(function (p) {
      return '<li><button type="button" class="co-lg" data-co="' + esc(p.id) + '">' + vig(p) + '<span><b>' + esc(p.titre) + '</b><small>' + esc(jm(p.date) + ' à ' + h(p.heure) + ' · ' + reseaux(p)) + (p.etat === 'retrait' ? ' · Claude propose de le retirer' : p.question ? ' · attend ta réponse' : '') + '</small></span></button><span class="co-bs">' + boutons(p) + '</span></li>';
    }).join('') + '</ul>' + (L.length > 4 ? '<button type="button" class="co-plus" data-co-f="toi">Voir les ' + L.length + ' dans le calendrier</button>' : '') + '</section>';
  }
  function blocDu() {
    var a = auj(), mc = a.slice(0, 7), G = {}, n = 0;
    S.liv.forEach(function (x) { if (x.statut !== 'fait' && x.mois <= mc) { (G[x.nom] = G[x.nom] || []).push(x); n++; } });
    var noms = Object.keys(G).sort();
    if (!n) return '<section class="co-du ok"><header><b>Promis aux partenaires</b></header><p class="co-rien">Tout ce qui était promis ce mois-ci est fait.</p></section>';
    return '<section class="co-du" aria-label="Promis aux partenaires"><header><b>Promis aux partenaires</b><span>' + n + '</span></header>' + noms.map(function (k) {
      var retard = G[k].some(function (x) { return finMois(x.mois) < a; }), del = (S.d.delais || {})[k], lim = del ? ouvres(finMois(mc), del) : '', ab = (S.d.absences || {})[k];
      if (ab && ab.jusqu_au <= a) ab = null;
      var cales = G[k].every(function (x) { return x.echeance && x.echeance >= a; });
      return '<div class="co-pa"><b>' + esc(k) + '</b>' + (retard ? '<em>en retard</em>' : '') +
        '<small>' + (cales ? 'Prêt, la date est calée' : ab ? esc(ab.texte) : lim ? (lim < a ? 'Leur validation prend ' + del + ' jours ouvrés : à envoyer tout de suite' : 'À leur envoyer avant le ' + jm(lim)) : '') + '</small>' +
        '<div class="co-pas">' + G[k].map(function (x) {
          return '<button type="button" class="co-liv' + (finMois(x.mois) < a ? ' retard' : '') + '" data-co-liv="' + esc(x.id) + '" title="Cocher : c\'est fait"><i aria-hidden="true"></i>' + esc(x.libelle) + (x.echeance ? ' · ' + jm(x.echeance) : '') + '</button>';
        }).join('') + '</div></div>';
    }).join('') + '</section>';
  }

  // ------------------------------------------------------------------ Calendrier
  var FIL = [['tout', 'Tout'], ['ig', 'Instagram'], ['fb', 'Facebook'], ['essai', 'Réels d\'essai'], ['tiktok', 'TikTok et YouTube'], ['linkedin', 'LinkedIn'], ['pub', 'Pubs'], ['part', 'Partenaires'], ['toi', 'Attend ton oui']];
  function garde(p) {
    if (S.filtre === 'tout') return true;
    if (S.filtre === 'toi') return aDecider(p);
    if (S.filtre === 'part') return /schär|gutsense|afdiag|sans ?gluten ?pizza|radio ?scoop/i.test(p.texte + ' ' + (p.attend || []).map(function (a) { return a.qui; }).join(' '));
    return p.reseaux.indexOf(S.filtre) >= 0 || (S.filtre === 'ig' && p.reseaux.indexOf('story') >= 0);
  }
  function carte(p) {
    var e = etat(p), t = p.etat === 'publie' && p.chiffres ? totaux(p) : null, att = (p.attend || []).length && e !== 'retire';
    return '<button type="button" class="co-c e-' + e + '" data-co="' + esc(p.id) + '" aria-label="' + esc(p.titre + ', ' + jour(p.date) + ' à ' + h(p.heure) + ', ' + reseaux(p) + ', ' + ET[e]) + '">' + vig(p) +
      '<span class="co-ct"><span class="co-ch">' + esc(h(p.heure)) + p.reseaux.map(function (r) { return '<i class="r-' + r + '">' + (RC[r] || esc(r)) + '</i>'; }).join('') + '</span><b>' + esc(p.titre) + '</b>' +
      (t ? '<small class="co-n">' + N.format(t.vus) + ' vus <span>' + N.format(t.jaime) + ' ♥</span></small>' : e === 'programme' ? '' : '<small class="co-e">' + esc(ET[e]) + '</small>') +
      (att ? '<small class="co-att">Accord : ' + esc(p.attend.map(function (a) { return a.qui.replace(/ \(.*/, ''); }).join(', ')) + '</small>' : '') + '</span></button>';
  }
  function moisHtml() {
    // Sans mois choisi : la semaine en cours et les cinq suivantes
    var a = auj(), m = S.mois, d1 = lundi(m ? m + '-01' : a), fin = m ? finMois(m) : plus(d1, 41), out = '', SEM = {}, R = S.d.reperes || [];
    (S.d.semaines || []).forEach(function (s) { SEM[s.du] = s; });
    for (var l = d1; l <= fin; l = plus(l, 7)) {
      var s = SEM[l], dedans = '';
      for (var k = 0; k < 7; k++) {
        var i = plus(l, k), hors = !!m && i.slice(0, 7) !== m, autre = hors || (!m && (i === d1 || i.slice(8) === '01'));
        var P = S.d.posts.filter(function (p) { return p.date === i && garde(p); }).sort(function (x, y) { return x.heure < y.heure ? -1 : 1; });
        var gr = { part: 'partenaire', pub: 'pub', linkedin: 'toi' }[S.filtre], Rj = (S.filtre === 'tout' || gr) ? R.filter(function (r) { return r.date === i && (!gr || r.genre === gr); }) : [];
        dedans += '<div class="co-j' + (hors ? ' hors' : '') + (i === a ? ' auj' : '') + (i < a ? ' passe' : '') + (P.length || Rj.length ? '' : ' vide') + '"' + (i === a ? ' id="co-auj"' : '') + '><div class="co-jt"><span class="co-jl">' + JC[k] + '</span> ' + (+i.slice(8)) + (autre ? ' ' + MC[+i.slice(5, 7) - 1] : '') + (i === a ? '<em>aujourd\'hui</em>' : '') + '</div>' +
          Rj.map(function (r) { return '<button type="button" class="co-r g-' + esc(r.genre) + '" data-co-r="' + R.indexOf(r) + '">' + esc(r.titre) + '</button>'; }).join('') + P.map(carte).join('') + '</div>';
      }
      out += '<div class="co-s">' + (s && S.filtre === 'tout' ? '<p class="co-dir"><span>Idée de la semaine, à ajuster</span><b>' + esc(s.moment) + '</b><i>' + esc(s.cause) + '</i><small>' + esc(s.etat || '') + '</small></p>' : '') + '<div class="co-g">' + dedans + '</div></div>';
    }
    return out;
  }
  function blocCal() {
    var p = S.mois.split('-');
    return '<section class="co-cal" aria-label="Calendrier"><header><div class="co-nav"><button type="button" data-co-m="-1" aria-label="Mois précédent">‹</button><h2>' + (S.mois ? maj(MOIS[p[1] - 1]) + ' ' + p[0] : 'Six semaines à venir') + '</h2><button type="button" data-co-m="1" aria-label="Mois suivant">›</button><button type="button" class="co-ajd" data-co-m="0" aria-pressed="' + !S.mois + '">À venir</button></div>' +
      '<div class="co-fil" role="group" aria-label="Filtrer">' + FIL.map(function (f) { return '<button type="button" data-co-f="' + f[0] + '" aria-pressed="' + (S.filtre === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div></header>' +
      '<div class="co-leg"><span class="e-publie">Publié</span><span class="e-programme">Programmé</span><span class="e-pret">Attend ton oui</span><span class="e-prevu">Prévu au plan</span><span class="e-pub">Pub</span><span class="e-part">Partenaire</span></div>' +
      '<div class="co-tj" aria-hidden="true">' + JC.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div>' + moisHtml() + '</section>';
  }
  function onglets() {
    return '<nav class="co-ong" aria-label="Vues de la communication">' + VUES.map(function (x) { return '<a href="#/com' + (x[0] === 'planning' ? '' : '/' + x[0]) + '"' + (S.vue === x[0] ? ' aria-current="page"' : '') + '>' + x[1] + '</a>'; }).join('') + '</nav>';
  }
  function rendre() {
    var v = $('#co-vue'); if (!v || !S.ouvert) return;
    if (S.vue === 'planning' && window.FLORE_PLANNING) return rendrePlanning(v);
    if (S.vue !== 'calendrier') return rendreVue(v);
    if (!S.d) { v.innerHTML = '<div class="co-rien-du-tout">Le calendrier de la com n\'est pas encore en base.</div>'; return; }
    var l = new Date(S.d.maj_le), q = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', hour: 'numeric', minute: '2-digit' }).format(l), vieux = Date.now() - l > 26 * 36e5;
    v.innerHTML = '<div class="co-tete"><h1>Communication</h1><p' + (vieux ? ' class="vieux"' : '') + '>Mis à jour le ' + esc(q) + (vieux ? ' : ces chiffres datent' : '') + '</p></div>' + onglets() +
      (S.manuel ? '<p class="co-ill"><b>Mode manuel.</b> <a href="#/secours">Ajouter ou modifier une publication</a></p>' : '') +
      ((S.d.illisibles || []).length ? '<p class="co-ill">Illisible au dernier passage : ' + esc(S.d.illisibles.join(', ')) + '. Ce qui manque ici n\'est pas forcément absent.</p>' : '') +
      '<div class="co-haut">' + blocJour() + blocToi() + blocDu() + '</div>' + blocCal();
  }

  // ------------------------------------------------------------------ Planning : glisser, relire, valider
  function ranger(chemin, id, d) { return api.client.from('outils_docs').upsert({ outil: 'bp2027', chemin: chemin, doc_id: id, donnees: d }, { onConflict: 'outil,chemin,doc_id' }).select('doc_id').then(function (r) { if (r.error || !(r.data || []).length) throw r.error || new Error('refus'); }); }
  function rendrePlanning(v) {
    if (window.FLORE_PLANNING.occupe()) return;
    if (!S.d) { v.innerHTML = '<div class="co-rien-du-tout">Le calendrier de la com n\'est pas encore en base.</div>'; return; }
    var X = (S.vis || {}).posts || {}, P = S.d.posts.map(function (p) { var x = X[p.id]; return x ? Object.assign({}, p, { img: x.img || p.img, duree: x.duree, film: x.film, images: x.n || p.images }) : p; });
    v.innerHTML = '<div class="co-tete"><h1>Communication</h1></div>' + onglets() + ((S.d.illisibles || []).length ? '<p class="co-ill">Illisible au dernier passage : ' + esc(S.d.illisibles.join(', ')) + '. Ce qui manque ici n\'est pas forcément absent.</p>' : '') + '<div id="co-pl"></div>';
    window.FLORE_PLANNING.ouvrir($('#co-pl', v), {
      posts: P, reperes: S.d.reperes || [], plan: S.plan, avis: S.avis,
      maintenant: function () { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date()); },
      plan_ecrire: function (id, d) { return ranger('com-plan', id, d); }, avis_ecrire: function (id, d) { return ranger('com-avis', id, d); },
      visuels: async function (p) {
        if (p.film) return { film: await film(p.film) };
        if (!X[p.id] || !(X[p.id].n > 0)) return null;
        var r = await api.client.from('outils_docs').select('donnees').eq('outil', 'bp2027').eq('chemin', 'com-visuels').eq('doc_id', p.id).maybeSingle(); if (r.error) throw r.error; return r.data && r.data.donnees;
      }
    });
    if (!S.vis) { S.vis = {}; api.client.from('outils_docs').select('donnees').eq('outil', 'bp2027').eq('chemin', 'com-visuels-index').eq('doc_id', 'courant').maybeSingle().then(function (r) { if (r.error || !r.data) return; S.vis = r.data.donnees; if (S.ouvert && S.vue === 'planning') rendre(); }, function () { S.vis = null; }); }
  }
  // Tant qu'un déplacement est en cours, on regarde chaque minute s'il est appliqué
  setInterval(function () {
    if (!S.ouvert || S.vue !== 'planning' || document.hidden || !S.d || window.FLORE_PLANNING.occupe() || !Object.keys(S.plan).some(function (k) { return S.plan[k].etat === 'demande'; })) return;
    api.client.from('outils_docs').select('chemin,doc_id,donnees').eq('outil', 'bp2027').in('chemin', ['com-calendrier', 'com-plan']).then(function (r) {
      if (r.error || !S.ouvert || S.vue !== 'planning' || window.FLORE_PLANNING.occupe()) return;
      r.data.forEach(function (x) { if (x.chemin === 'com-plan') { if (!S.plan[x.doc_id] || S.plan[x.doc_id].le <= x.donnees.le) S.plan[x.doc_id] = x.donnees; } else if (x.doc_id === 'courant' && !S.manuel) S.d = x.donnees; }); rendre();
    }, function () { /* au prochain tour */ });
  }, 60000);

  // ------------------------------------------------------------------ Fiche d'un post
  function fiche(id) {
    var p = S.d.posts.find(function (x) { return x.id === id; }); if (!p) return;
    var e = etat(p), c = '<div class="co-f"><p class="co-fq">' + esc(maj(jour(p.date)) + ' à ' + h(p.heure) + ' · ' + reseaux(p)) + '</p><p class="co-fe e-' + e + '">' + esc(ET[e]) + '</p>';
    if (p.img) c += '<img class="co-fi" src="' + esc(p.img) + '" alt="">' + (p.images > 1 ? '<p class="co-fp">Première image sur ' + p.images + '</p>' : '');
    if (p.chiffres) c += '<table class="co-ft"><thead><tr><th></th><th>Vus</th><th>J\'aime</th><th>Partages</th><th>Comm.</th></tr></thead><tbody>' + ['ig', 'fb'].filter(function (r) { return p.chiffres[r]; }).map(function (r) { var k = p.chiffres[r]; return '<tr><th>' + RES[r] + '</th>' + ['vus', 'jaime', 'partages', 'coms'].map(function (n) { return '<td>' + (k[n] == null ? 'illisible' : N.format(k[n])) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    if (p.question) c += '<div class="co-fa toi"><b>Il attend ta réponse</b><p>' + esc(maj(p.question)) + '</p></div>';
    if ((p.attend || []).length) c += '<div class="co-fa"><b>Accord à obtenir avant</b><ul>' + p.attend.map(function (a) { return '<li><b>' + esc(a.qui) + '</b>, avant le ' + esc(jm(a.avant)) + ' : ' + esc(a.quoi) + '. <small>Sans réponse : ' + esc(a.silence || 'ne vaut pas accord') + '.</small></li>'; }).join('') + '</ul></div>';
    if ((p.pourquoi || []).length) c += '<h3>Pourquoi ce post</h3><dl>' + ['Ce qu\'on apprend', 'Pour qui', 'Ce qu\'on fait ensuite'].map(function (t, i) { return p.pourquoi[i] ? '<dt>' + t + '</dt><dd>' + esc(p.pourquoi[i]) + '</dd>' : ''; }).join('') + '</dl>';
    c += '<h3>Le texte' + (p.texte_fb ? ' Instagram' : '') + '</h3><div class="co-fx">' + esc(p.texte) + '</div>' + (p.texte_fb ? '<h3>Le texte Facebook</h3><div class="co-fx">' + esc(p.texte_fb) + '</div>' : '');
    if ((p.sources || []).length) c += '<h3>Sources</h3><ul class="co-fs">' + p.sources.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>';
    [['lien', p.reseaux[0]], ['lien_fb', 'fb']].forEach(function (l) { if (/^https:\/\//.test(p[l[0]] || '')) c += '<p><a href="' + esc(p[l[0]]) + '" target="_blank" rel="noopener">Voir sur ' + RES[l[1]] + '</a></p>'; });
    c += '</div>';
    var pied = '';
    if (aDecider(p)) pied = '<div class="co-bs">' + boutons(p) + '</div><small class="co-fn">Rien ne part d\'ici : Claude programme après ton oui' + ((p.attend || []).length ? ' et après l\'accord attendu' : '') + '.</small>';
    else if (etat(p) === 'prevu') pied = '<div class="co-bs">' + boutons(p) + '</div><small class="co-fn">C\'est au plan, rien n\'est programmé.</small>';
    else if (p.etat === 'pret' || p.etat === 'retrait' || p.etat === 'prevu') pied = '<div class="co-bs"><button type="button" class="co-b neutre" data-co-avis="" data-id="' + esc(p.id) + '">Changer d\'avis</button></div>';
    UI.panneau.ouvrir({ titre: p.titre, contenu: c, pied: pied });
  }
  async function repondre(id, avis) {
    var avant = S.avis[id], p = S.d.posts.find(function (x) { return x.id === id; });
    function ecrire(d) { return api.client.from('outils_docs').upsert({ outil: 'bp2027', chemin: 'com-avis', doc_id: id, donnees: d }, { onConflict: 'outil,chemin,doc_id' }).select('doc_id'); }
    var r = await ecrire({ avis: avis, le: new Date().toISOString(), titre: p.titre, date: p.date });
    if (r.error || !(r.data || []).length) { UI.toast('Ta réponse n\'a pas été enregistrée. Réessaie.', { type: 'erreur' }); return; }
    S.avis[id] = { avis: avis }; if (UI.panneau.ouvert()) UI.panneau.fermer(); rendre();
    UI.toast({ oui: 'Oui noté. Claude le programme.', revoir: 'Noté : à revoir.', retirer: 'Noté : retiré.', garder: 'Noté : on le garde.' }[avis] || 'Noté.', { type: 'ok', annuler: async function () { var x = await ecrire(avant || { avis: '' }); if (x.error) return UI.toast('L\'annulation n\'a pas abouti.', { type: 'erreur' }); S.avis[id] = avant || {}; rendre(); } });
  }
  async function livre(id) {
    var x = S.liv.find(function (l) { return String(l.id) === id; }); if (!x) return;
    function ecrire(s) { return api.client.from('livrables').update({ statut: s }).eq('id', x.id).select('id'); }
    var r = await ecrire('fait'); if (r.error || !(r.data || []).length) { UI.toast('Ce n\'est pas enregistré. Réessaie.', { type: 'erreur' }); return; }
    x.statut = 'fait'; rendre();
    UI.toast(x.nom + ' : ' + x.libelle + ', c\'est fait.', { type: 'ok', annuler: async function () { var y = await ecrire('a_faire'); if (y.error) return UI.toast('L\'annulation n\'a pas abouti.', { type: 'erreur' }); x.statut = 'a_faire'; rendre(); } });
  }

  // ------------------------------------------------------------------ Pubs, Films, Nouvelle DA, Chantiers
  // Contenu écrit en base : des blocs simples (intro, barres, cartes, dates, couleurs, galerie, deux, liste, docs)
  function im(n, petit) { return 'elements/com/' + n + (petit ? '-p' : '') + '.jpg'; }
  function tag(n, alt, cl) { return '<img class="' + cl + '" data-co-img="' + esc(im(n, cl !== 'co-gi')) + '" alt="' + esc(alt || '') + '">'; }
  function bloc(b, k) {
    var t = (b.titre && b.type !== 'intro' ? '<h2>' + esc(b.titre) + '</h2>' : '') + (b.note ? '<p class="co-bn">' + esc(b.note) + '</p>' : ''), c = '';
    if (b.type === 'intro') c = '<p class="co-intro">' + esc(b.texte) + '</p>';
    if (b.type === 'barres') { var mx = Math.max.apply(null, b.lignes.map(function (l) { return l[1]; })); c = '<dl class="co-ba">' + b.lignes.map(function (l) { return '<div><dt>' + esc(l[0]) + '<small>' + esc(l[2] || '') + '</small></dt><dd><i style="width:' + Math.round(l[1] / mx * 100) + '%"></i><b>' + N.format(l[1]) + ' ' + esc(b.unite || '') + '</b></dd></div>'; }).join('') + '</dl>'; }
    if (b.type === 'cartes') c = '<div class="co-cs">' + b.cartes.map(function (x, i) {
      return '<button type="button" class="co-ca" data-co-ca="' + k + '.' + i + '"><span class="co-cv">' + (x.img ? tag(x.img, '', 'co-ci') : '') + (x.film ? '<i class="co-play" aria-hidden="true"></i>' : '') + '</span><span class="co-cx">' + (x.etat ? '<em class="t-' + esc(x.etat[1]) + '">' + esc(x.etat[0]) + '</em>' : '') + '<b>' + (x.n ? esc(x.n) + '. ' : '') + esc(x.titre) + '</b><small>' + esc(x.sous || '') + '</small></span></button>';
    }).join('') + '</div>';
    if (b.type === 'dates') c = '<dl class="co-da">' + b.lignes.map(function (l) { return '<div><dt>' + esc(l[0]) + '</dt><dd>' + esc(l[1]) + '</dd></div>'; }).join('') + '</dl>';
    if (b.type === 'liste') c = '<ul class="co-li">' + b.items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    if (b.type === 'deux') c = '<div class="co-dx"><div><h3>On fait</h3><ul>' + b.oui.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div><div><h3>On ne fait pas</h3><ul>' + b.non.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div>';
    if (b.type === 'couleurs') c = '<div class="co-cl">' + b.c.map(function (x) { return /^#[0-9A-F]{6}$/i.test(x[1]) ? '<button type="button" data-co-hex="' + x[1] + '" title="Copier ' + x[1] + '"><i style="background:' + x[1] + '"></i><b>' + esc(x[0]) + '</b><span>' + x[1] + '</span><small>' + esc(x[2]) + '</small></button>' : ''; }).join('') + '</div>';
    if (b.type === 'galerie') c = '<div class="co-ga' + (b.grand ? ' grand' : '') + '">' + b.vues.map(function (x, i) { return '<button type="button" data-co-ga="' + k + '.' + i + '" aria-label="Agrandir : ' + esc(x.t || b.titre) + '">' + tag(x.img, x.t || b.titre, b.grand ? 'co-gi' : 'co-ci') + (x.t ? '<span>' + esc(x.t) + '</span>' : '') + '</button>'; }).join('') + '</div>';
    if (b.type === 'docs') c = '<div class="co-do">' + b.docs.map(function (x, i) { return '<button type="button" data-co-doc="' + k + '.' + i + '"><i aria-hidden="true">PDF</i><span><b>' + esc(x.titre) + '</b><small>' + esc(x.sous || '') + '</small></span></button>'; }).join('') + '</div>';
    return '<section class="co-bl b-' + esc(b.type) + '">' + t + c + '</section>';
  }
  function blocs() { return (S.e && S.e.vues && S.e.vues[S.vue]) || []; }
  function rendreVue(v) {
    var B = blocs(), n = (VUES.find(function (x) { return x[0] === S.vue; }) || [])[1];
    v.innerHTML = '<div class="co-tete"><h1>Communication</h1></div>' + onglets() + (B.length ? '<div class="co-vu">' + B.map(bloc).join('') + '</div>' : '<div class="co-rien-du-tout">' + esc(n) + ' : rien en base pour le moment.</div>');
    var o = $('.co-ong [aria-current]', v); if (o && o.parentNode.scrollWidth > o.parentNode.clientWidth) o.parentNode.scrollLeft = o.offsetLeft - 60;
    images(v);
  }
  async function signer(L) {
    var q = L.filter(function (c, i) { return L.indexOf(c) === i && !(S.urls[c] && S.urls[c].fin > Date.now()); });
    if (q.length) { var r = await api.client.storage.from('mediatheque').createSignedUrls(q, 3600); if (r.error) throw r.error; (r.data || []).forEach(function (x) { if (x.signedUrl) S.urls[x.path] = { u: x.signedUrl, fin: Date.now() + 33e5 }; }); }
    return L.map(function (c) { return (S.urls[c] || {}).u || ''; });
  }
  async function images(z) {
    var L = Array.prototype.slice.call(z.querySelectorAll('img[data-co-img]')); if (!L.length) return;
    function rate(i) { i.removeAttribute('src'); i.classList.add('rate'); i.alt = 'Image illisible'; }
    try { var u = await signer(L.map(function (i) { return i.getAttribute('data-co-img'); })); L.forEach(function (i, k) { if (!u[k]) return rate(i); i.onerror = function () { rate(i); }; i.src = u[k]; }); } catch (e) { L.forEach(rate); }
  }
  function voir(titre, vues, i) {
    UI.visionneuse.ouvrir({ titre: titre, index: i || 0, elements: vues.map(function (x) { return { titre: x.t || titre, format: 'image/jpeg', nom: x.img + '.jpg', url: async function () { return (await signer([im(x.img)]))[0]; } }; }) });
  }
  // Un film se lit en entier dans la page, sans adresse à partager ; gardé en mémoire tant que l'écran est ouvert
  async function film(n) {
    if (S.films[n]) return S.films[n];
    var r = await api.client.from('outils_docs').select('donnees').eq('outil', 'bp2027').eq('chemin', 'com-films').eq('doc_id', n).maybeSingle();
    if (r.error) throw r.error; if (!r.data || !r.data.donnees.b64) throw new Error('absent');
    var b = atob(r.data.donnees.b64), t = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) t[i] = b.charCodeAt(i);
    return (S.films[n] = URL.createObjectURL(new Blob([t], { type: 'video/mp4' })));
  }
  function ouvrirCarte(x) {
    if (!x) return;
    if (!x.film && !x.texte && !x.pourquoi && x.vues) return voir(x.titre, x.vues);
    var c = '<div class="co-f"><p class="co-fq">' + esc(x.sous || '') + '</p>' + (x.etat ? '<p class="co-et t-' + esc(x.etat[1]) + '">' + esc(x.etat[0]) + '</p>' : '');
    if (x.film) c += '<div class="co-film" id="co-film">' + tag(x.img, '', 'co-ci') + '<p>Le film se charge…</p></div>';
    else if (x.vues) c += '<div class="co-ga co-gp">' + x.vues.map(function (g, i) { return '<button type="button" data-co-gp="' + i + '" aria-label="Agrandir : ' + esc(g.t || x.titre + ', image ' + (i + 1)) + '">' + tag(g.img, g.t || '', 'co-ci') + (g.t ? '<span>' + esc(g.t) + '</span>' : '') + '</button>'; }).join('') + '</div>';
    else if (x.img) c += '<button type="button" class="co-seule" data-co-gp="0" aria-label="Agrandir">' + tag(x.img, x.titre, 'co-ci') + '</button>';
    if (x.attend) c += '<div class="co-fa"><b>Avant de lancer</b><p>' + esc(x.attend) + '</p></div>';
    if (x.texte) c += (x.bouton ? '<h3>Le texte de la pub</h3>' : '') + '<div class="co-fx">' + esc(x.texte) + (x.bouton ? '<b class="co-ti">' + esc(x.bouton) + '</b>' : '') + '</div>';
    if (x.pourquoi) c += '<h3>Pourquoi elle est là</h3><p>' + esc(x.pourquoi) + '</p>';
    var z = UI.panneau.ouvrir({ titre: (x.n ? x.n + '. ' : '') + x.titre, contenu: c + '</div>' });
    S.carte = x; images(z);
    if (x.film) film(x.film).then(function (u) {
      var f = $('#co-film'); if (!f || S.carte !== x) return;
      f.innerHTML = '<video controls playsinline preload="auto" src="' + u + '"></video>'; var m = $('video', f), p = m.play(); if (p && p.catch) p.catch(function () { /* le téléphone attend un appui */ });
    }, function () { var f = $('#co-film p'); if (f && S.carte === x) f.textContent = 'Le film n\'a pas pu être lu. Ferme et réessaie.'; });
  }
  function clicVue(t) {
    function pos(a) { var p = t.getAttribute(a).split('.'), b = blocs()[+p[0]]; return [b, +p[1]]; }
    var q;
    if (t.hasAttribute('data-co-ca')) { q = pos('data-co-ca'); return ouvrirCarte(q[0].cartes[q[1]]); }
    if (t.hasAttribute('data-co-ga')) { q = pos('data-co-ga'); return voir(q[0].titre, q[0].vues, q[1]); }
    if (t.hasAttribute('data-co-gp')) { q = S.carte; return voir(q.titre, q.vues || [{ img: q.img }], +t.getAttribute('data-co-gp')); }
    if (t.hasAttribute('data-co-doc')) { q = pos('data-co-doc'); return UI.visionneuse.ouvrir({ titre: q[0].titre, index: q[1], elements: q[0].docs.map(function (x) { return { titre: x.titre, sous: x.sous, format: 'application/pdf', nom: x.pdf + '.pdf', url: async function () { return (await signer(['elements/com/' + x.pdf + '.pdf']))[0]; } }; }) }); }
    var hx = t.getAttribute('data-co-hex');
    (navigator.clipboard ? navigator.clipboard.writeText(hx) : Promise.reject()).then(function () { UI.toast(hx + ' copié.', { type: 'ok' }); }, function () { UI.toast(hx); });
  }

  function clic(ev) {
    if (!S.ouvert) return;
    var g = ev.target.closest('[data-co-ca],[data-co-ga],[data-co-gp],[data-co-doc],[data-co-hex]'); if (g) return clicVue(g);
    var t = ev.target.closest('[data-co-avis],[data-co-liv],[data-co-f],[data-co-m],[data-co-r],[data-co]'); if (!t || t.disabled) return;
    if (t.hasAttribute('data-co-avis')) { t.disabled = true; repondre(t.getAttribute('data-id'), t.getAttribute('data-co-avis')).then(function () { t.disabled = false; }, function () { t.disabled = false; UI.toast('Connexion impossible. Réessaie.', { type: 'erreur' }); }); return; }
    if (t.hasAttribute('data-co-liv')) { t.disabled = true; livre(t.getAttribute('data-co-liv')).then(function () { t.disabled = false; }, function () { t.disabled = false; UI.toast('Connexion impossible. Réessaie.', { type: 'erreur' }); }); return; }
    if (t.hasAttribute('data-co-f')) {
      S.filtre = t.getAttribute('data-co-f');
      if (S.filtre === 'toi') { var pr = S.d.posts.find(function (p) { return aDecider(p) && p.date >= auj(); }); if (pr && t.classList.contains('co-plus')) S.mois = ''; }
      rendre(); if (t.classList.contains('co-plus')) $('.co-cal').scrollIntoView({ block: 'start' }); return;
    }
    if (t.hasAttribute('data-co-m')) {
      var n = +t.getAttribute('data-co-m'); if (!n) S.mois = ''; else { var p = (S.mois || (n < 0 ? iso(new Date(Date.UTC(+auj().slice(0, 4), +auj().slice(5, 7), 1))) : auj())).split('-'); S.mois = iso(new Date(Date.UTC(+p[0], p[1] - 1 + n, 1))).slice(0, 7); }
      rendre(); return;
    }
    if (t.hasAttribute('data-co-r')) { var r = S.d.reperes[+t.getAttribute('data-co-r')]; UI.panneau.ouvrir({ titre: r.titre, contenu: '<div class="co-f"><p class="co-fq">' + esc(maj(jour(r.date))) + '</p><p>' + esc(r.detail || '') + '</p></div>' }); return; }
    fiche(t.getAttribute('data-co'));
  }
  document.addEventListener('click', clic);
  // Vivant : au retour sur l'écran après 5 minutes, on relit la base
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.ouvert && S.d && Date.now() - S.lu > 3e5) lire().then(rendre, function () {}); });

  async function ouvrir(reste) {
    var n = typeof reste === 'string' ? reste.split('/')[0] : S.vue, deja = S.ouvert && S.d && Date.now() - S.lu < 3e5;
    S.vue = VUES.some(function (x) { return x[0] === n; }) ? n : 'planning'; if (S.vue !== 'planning' && window.FLORE_PLANNING) window.FLORE_PLANNING.fermer();
    S.ouvert = true; window.scrollTo(0, 0);
    if (deja && $('#co-vue')) return rendre();
    $('#vue').innerHTML = '<div id="co-vue" class="co"></div>';
    var v = $('#co-vue'); UI.squelette(v, 5);
    try { await lire(); } catch (e) { UI.erreurBloc(v, { texte: 'Impossible de lire le calendrier de la com.', reessayer: ouvrir }); return; }
    rendre();
  }
  function oublier() { Object.keys(S.films).forEach(function (k) { URL.revokeObjectURL(S.films[k]); }); S.films = {}; S.carte = null; }
  window.QG_COM = { ouvrir: ouvrir, quitter: function () { S.ouvert = false; if (window.FLORE_PLANNING) window.FLORE_PLANNING.fermer(); oublier(); }, reinitialiser: function () { S.ouvert = false; oublier(); S.d = null; S.e = null; S.urls = {}; S.plan = {}; S.vis = null; S.vue = 'planning'; S.avis = {}; S.liv = []; S.filtre = 'tout'; S.mois = ''; } };
})();
