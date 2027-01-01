// FLORE QG · Communication, vue Planning (demande de Morgan, 01/01/2027) : tout voir, glisser, relire et valider.
// Aucun contenu ici : les posts viennent de la base. Ce module ne publie rien. Il demande à l'hôte (com.js) d'enregistrer ;
// le Mac (outils/com_appliquer.py) change ensuite la vraie programmation.
// FLORE_PLANNING.ouvrir(zone, { posts, reperes, plan, avis, maintenant(), plan_ecrire(id, doc), avis_ecrire(id, doc), visuels(p) }) et .fermer()
(function () {
  'use strict';
  var JL = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], JC = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], MC = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var RES = { ig: 'Instagram', essai: 'Réel d\'essai', story: 'Story', tiktok: 'TikTok', youtube: 'YouTube', fb: 'Facebook', linkedin: 'LinkedIn' };
  var ET = { publie: 'Publié', programme: 'Programmé', pret: 'Attend ton avis', retrait: 'Proposé au retrait', prevu: 'Au plan, pas programmé', oui: 'Validé', revoir: 'À refaire' };
  var O, Z, S = null, G = null, mort = 0, pose = false;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dt(i) { var p = i.split('-'); return new Date(Date.UTC(+p[0], p[1] - 1, +p[2])); }
  function plus(i, n) { var d = dt(i); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function rang(i) { return (dt(i).getUTCDay() + 6) % 7; }
  function lundi(i) { return plus(i, -rang(i)); }
  function n1(i) { var n = +i.slice(8); return n === 1 ? '1er' : n; }
  function jour(i) { return JL[rang(i)] + ' ' + n1(i) + ' ' + MOIS[+i.slice(5, 7) - 1]; }
  function h(x) { return x ? x.replace(/^0/, '').replace(':', ' h ').replace(/ h 00$/, ' h') : ''; }
  function maj(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function mmss(s) { return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function tel() { return window.matchMedia('(max-width:820px)').matches; }
  function auj() { return O.maintenant().slice(0, 10); }
  function min(d, t) { return Date.parse(d + 'T' + t + ':00Z') / 6e4; }
  function nom(p) { return p.titre.replace(/ \(réel d'essai\)$/, ''); }

  // ------------------------------------------------------------------ Un post, avec ce qui a été changé ici
  function post(id) { return O.posts.find(function (p) { return p.id === id; }); }
  function attente(p) { var d = O.plan[p.id]; return d && (d.etat === 'demande' || d.etat === 'claude') ? d : null; }
  function date(p) { return (attente(p) || p).date || p.date; }
  function heure(p) { return (attente(p) || p).heure || p.heure; }
  function cote(p) { var d = O.plan[p.id]; if (d && typeof d.cote === 'boolean' && d.etat !== 'refus' && (d.cote || d.etat !== 'applique')) return d.cote; return p.etat === 'retrait' && (O.avis[p.id] || {}).avis !== 'revoir'; }
  function etat(p) { var a = (O.avis[p.id] || {}).avis; if (p.etat === 'publie') return 'publie'; if (a === 'revoir') return 'revoir'; if (a === 'oui' || a === 'garder') return p.etat === 'programme' ? 'programme' : 'oui'; return p.etat; }
  function valide(p) { var a = (O.avis[p.id] || {}).avis; return a === 'oui' || a === 'garder'; }
  function attend(p) { return etat(p) === 'pret' && !cote(p) && date(p) >= auj(); }
  function loin(p) { return p.reseaux.some(function (r) { return r === 'tiktok' || r === 'youtube' || r === 'linkedin'; }); }   // programmé dans l'appli du réseau
  // La raison pour laquelle un post ne bouge plus, ou ''
  function bloque(p) {
    if (p.etat === 'publie') return 'Déjà publié : il ne bouge plus.';
    if (p.etat !== 'programme' || cote(p)) return '';
    var n = O.maintenant(), r = min(p.date, p.heure) - min(n.slice(0, 10), n.slice(11));
    if (r < 0) return 'Son heure est passée : il ne bouge plus.';
    if (r < 30) return 'Il part dans moins de 30 minutes : trop tard pour le bouger.';
    if (loin(p) && p.date === n.slice(0, 10) && n.slice(11) >= '16:45') return 'Il part ce soir : trop tard pour le bouger.';
    return '';
  }
  function manque(p) { var a = (p.attend || []).map(function (x) { return x.qui; }); return a.length ? ' Accord encore à avoir : ' + a.join(', ') + '.' : ''; }
  function insta(p) { return p.reseaux.indexOf('ig') >= 0 || p.reseaux.indexOf('essai') >= 0; }
  function pris(p, i) { return insta(p) ? O.posts.find(function (q) { return q !== p && !cote(q) && date(q) === i && insta(q); }) : null; }
  function voulu(p) { return S.filtre === 'tout' || (S.filtre === 'toi' ? attend(p) : p.reseaux.indexOf(S.filtre) >= 0 || (S.filtre === 'ig' && p.reseaux.indexOf('story') >= 0)); }
  function du(i) { return O.posts.filter(function (p) { return !cote(p) && date(p) === i && voulu(p); }).sort(function (a, b) { return heure(a) < heure(b) ? -1 : heure(a) > heure(b) ? 1 : 0; }); }

  // ------------------------------------------------------------------ Dessin
  function puces(p) { return p.reseaux.map(function (r) { return '<i class="r-' + r + '">' + (RES[r] || esc(r)) + '</i>'; }).join(''); }
  function suivi(p) {
    var d = O.plan[p.id]; if (!d) return '';
    if (d.etat === 'refus') return '<small class="pl-s non">' + esc(d.note || 'Pas déplacé') + '</small>';
    if (d.etat === 'demande' || d.etat === 'claude') return '<small class="pl-s">' + (d.cote ? 'Mis de côté' : 'Déplacé') + ', en cours</small>';
    return '';
  }
  function carte(p, L) {
    var e = etat(p), b = bloque(p), g = !!p.img && L && L.length <= 2;
    return '<div class="pl-c e-' + e + (g ? ' grand' : '') + (p.img ? '' : ' sans') + '" data-pl="' + esc(p.id) + '"' + (b ? ' data-fixe' : '') + ' tabindex="0" role="button" aria-label="' + esc(nom(p) + ', ' + jour(date(p)) + ' à ' + h(heure(p)) + ', ' + p.reseaux.map(function (r) { return RES[r]; }).join(' et ') + ', ' + ET[e]) + '">' +
      (p.img ? '<span class="pl-v"><img src="' + esc(p.img) + '" alt="" draggable="false">' + (p.duree ? '<span class="pl-d video">' + mmss(p.duree) + '</span>' : p.images > 1 ? '<span class="pl-d">' + p.images + ' images</span>' : '') + '</span>' : '') +
      '<span class="pl-i"><span class="pl-h"><u class="pt"></u>' + (cote(p) ? '' : esc(h(heure(p)))) + '</span><span class="pl-r">' + puces(p) + '</span><b>' + esc(nom(p)) + '</b>' +
      (e === 'pret' ? '<button type="button" class="pl-ok" data-ok="' + esc(p.id) + '">Valider</button>' : e === 'revoir' ? '<small class="pl-s non">À refaire</small>' : valide(p) && e !== 'publie' ? '<small class="pl-s oui">Validé</small>' : '') + suivi(p) + '</span></div>';
  }
  function mini(p) {
    return '<div class="pl-m e-' + etat(p) + '" data-pl="' + esc(p.id) + '"' + (bloque(p) ? ' data-fixe' : '') + ' tabindex="0" role="button" title="' + esc(h(heure(p)) + ' · ' + nom(p) + ' · ' + ET[etat(p)]) + '" aria-label="' + esc(nom(p) + ', ' + h(heure(p))) + '">' +
      (p.img ? '<img src="' + esc(p.img) + '" alt="" draggable="false">' : '<span>' + esc(nom(p)) + '</span>') + '<em>' + p.reseaux.map(function (r) { return '<i class="r-' + r + '"></i>'; }).join('') + '</em></div>';
  }
  function colonne(i, petit) {
    var a = auj(), L = du(i), R = S.filtre === 'tout' && !petit ? O.reperes.filter(function (r) { return r.date === i; }) : [];
    return '<section class="pl-j' + (i === a ? ' auj' : '') + (i < a ? ' passe' : '') + (petit && i.slice(0, 7) !== S.mois ? ' hors' : '') + '" data-jour="' + i + '" style="--n:' + Math.max(L.length, 1) + ';--r:' + R.length + '" aria-label="' + jour(i) + '"><div class="pl-jt"' + (petit ? ' data-aller="' + i + '"' : '') + '><span>' + maj(JL[rang(i)]) + '</span><i>' + n1(i) + '</i></div>' +
      (petit ? '<div class="pl-ms">' + L.map(mini).join('') + '</div>' : R.map(function (r) { return '<div class="pl-rep" title="' + esc(r.titre) + '">' + esc(r.titre) + '</div>'; }).join('') + L.map(function (p) { return carte(p, L); }).join('') + (i < a ? '' : '<p class="pl-vide' + (L.length ? ' plein' : '') + '">' + (L.length ? 'Poser ici' : 'Libre') + '</p>')) + '</section>';
  }
  function bornes() { if (S.vue === 'semaine') return [S.debut, plus(S.debut, 6)]; var d = dt(S.mois + '-01'); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return [lundi(S.mois + '-01'), plus(lundi(d.toISOString().slice(0, 10)), 6)]; }
  function rendre() {
    if (!S || !Z.isConnected) return;
    var b = bornes(), a = b[0], z = b[1], J = [], sem = S.vue === 'semaine', i; for (i = a; i <= z; i = plus(i, 1)) J.push(i);
    var V = O.posts.filter(function (p) { return !cote(p) && (sem ? date(p) >= a && date(p) <= z : date(p).slice(0, 7) === S.mois); }), toi = O.posts.filter(attend).length, C = O.posts.filter(function (p) { return cote(p) && p.etat !== 'publie'; });
    var titre = sem ? n1(a) + (a.slice(5, 7) === z.slice(5, 7) ? '' : ' ' + MC[+a.slice(5, 7) - 1]) + ' au ' + n1(z) + ' ' + (a.slice(5, 7) === z.slice(5, 7) ? MOIS : MC)[+z.slice(5, 7) - 1] : maj(MOIS[+S.mois.slice(5, 7) - 1]) + ' ' + S.mois.slice(0, 4);
    var F = [['tout', 'Tout', V.length]].concat(['ig', 'essai', 'tiktok', 'youtube', 'fb', 'linkedin'].map(function (r) { return [r, (r === 'essai' ? 'Réels d\'essai' : RES[r]), V.filter(function (p) { return p.reseaux.indexOf(r) >= 0; }).length]; }));
    Z.innerHTML = '<div class="pl' + (G && G.actif ? ' pl-glisse' : '') + '"><header class="pl-tete"><div class="pl-nav"><button type="button" data-n="-1" aria-label="Avant">‹</button><b aria-live="polite">' + titre + '</b><button type="button" data-n="1" aria-label="Après">›</button><button type="button" class="pl-auj" data-n="0">Aujourd\'hui</button></div>' +
      '<div class="pl-seg" role="group" aria-label="Vue"><button type="button" data-v="semaine" aria-pressed="' + sem + '">Semaine</button><button type="button" data-v="mois" aria-pressed="' + !sem + '">Mois</button></div></header>' +
      '<div class="pl-fil" role="group" aria-label="Réseau">' + F.map(function (f) { return '<button type="button" data-f="' + f[0] + '" aria-pressed="' + (S.filtre === f[0]) + '">' + (f[0] === 'tout' ? '' : '<i class="r-' + f[0] + '"></i>') + f[1] + (f[2] ? ' <span>' + f[2] + '</span>' : '') + '</button>'; }).join('') + (toi ? '<button type="button" class="toi" data-f="toi" aria-pressed="' + (S.filtre === 'toi') + '">Attend ton avis <span>' + toi + '</span></button>' : '') + '</div>' +
      '<div class="pl-zone">' + (sem ? '<div class="pl-sem">' + J.map(function (x) { return colonne(x); }).join('') + '</div>' : '<div class="pl-mois" style="--l:' + J.length / 7 + '">' + JC.map(function (x) { return '<div class="pl-mt">' + x + '</div>'; }).join('') + J.map(function (x) { return colonne(x, true); }).join('') + '</div>') +
      '<div class="pl-bord g" data-saut="-1" aria-hidden="true">‹</div><div class="pl-bord d" data-saut="1" aria-hidden="true">›</div></div>' +
      '<div class="pl-pied"><p class="pl-leg"><span class="e-pret"><u class="pt"></u>Attend ton avis</span><span class="e-programme"><u class="pt"></u>Programmé</span><span class="e-prevu"><u class="pt"></u>Au plan</span><span class="e-publie"><u class="pt"></u>Publié</span></p><button type="button" class="pl-cote" data-cote aria-expanded="' + S.tiroir + '">Mis de côté' + (C.length ? ' · ' + C.length : '') + '</button></div>' +
      (S.tiroir ? '<div class="pl-tiroir" data-cote><p>' + (C.length ? 'Ces posts ne sortiront pas. Glisse-les sur un jour pour les reprendre.' : 'Rien de côté.') + '</p><div>' + C.map(function (p) { return carte(p); }).join('') + '</div></div>' : '') + '<div class="pl-bande" aria-hidden="true"></div></div>';
    hauteur();
  }
  // Tout tient dans la fenêtre : la grille prend la hauteur qui reste
  function hauteur() { var g = Z && Z.querySelector('.pl-sem,.pl-mois'); if (!g) return; if (tel()) { g.style.removeProperty('--h'); return; } g.style.setProperty('--h', Math.max(400, Math.floor(innerHeight - (g.getBoundingClientRect().top + scrollY) - 60)) + 'px'); }
  function bande() {
    var b = Z.querySelector('.pl-bande'); if (!b) return; var a = S.bande, s = '<span class="fl" data-fl="-7">‹</span>';
    for (var k = 0; k < 7; k++) { var i = plus(a, k); s += '<span data-jour="' + i + '" class="' + (i < auj() ? 'passe' : i === auj() ? 'auj' : '') + '">' + JC[rang(i)] + '<b>' + (+i.slice(8)) + '</b></span>'; }
    b.innerHTML = s + '<span class="fl" data-fl="7">›</span>';
  }

  // ------------------------------------------------------------------ Changements, enregistrés tout de suite
  function copie(x) { return x ? JSON.parse(JSON.stringify(x)) : null; }
  function toast(t, annuler) {
    var x = document.querySelector('.pl-toast'); if (x) x.remove(); x = document.createElement('div'); x.className = 'pl-toast'; x.setAttribute('role', 'status'); x.innerHTML = '<span>' + esc(t) + '</span>' + (annuler ? '<button type="button">Annuler</button>' : '');
    if (annuler) x.querySelector('button').onclick = function () { x.remove(); annuler(); };
    document.body.appendChild(x); clearTimeout(S.tt); S.tt = setTimeout(function () { x.remove(); }, annuler ? 8000 : 4200);
  }
  // L = [[id, { date, heure, cote }], …]
  async function ecrire(L, message, retour) {
    var avant = L.map(function (x) { var p = post(x[0]); return [x[0], copie(O.plan[x[0]]), { date: date(p), heure: heure(p), cote: cote(p) }]; });
    L.forEach(function (x) { var p = post(x[0]); O.plan[x[0]] = Object.assign({ avant: { date: p.date, heure: p.heure }, titre: p.titre }, x[1], { etat: 'demande', par: 'ecran', le: new Date().toISOString() }); });
    rendre();
    try { for (var k = 0; k < L.length; k++) await O.plan_ecrire(L[k][0], O.plan[L[k][0]]); } catch (e) { avant.forEach(function (x) { if (x[1]) O.plan[x[0]] = x[1]; else delete O.plan[x[0]]; }); rendre(); toast('Ce n\'est pas enregistré. Réessaie.'); return; }
    toast(message, retour ? null : function () { ecrire(avant.map(function (x) { return [x[0], x[2]]; }), 'Annulé.', true); });
  }
  async function donnerAvis(id, a, mot) {
    var p = post(id), av = copie(O.avis[id]); O.avis[id] = { avis: a, mot: mot || '', le: new Date().toISOString(), titre: p.titre, date: date(p) }; fermerFiche(); rendre();
    try { await O.avis_ecrire(id, O.avis[id]); } catch (e) { if (av) O.avis[id] = av; else delete O.avis[id]; rendre(); toast('Ce n\'est pas enregistré. Réessaie.'); return; }
    toast(a === 'oui' ? 'Validé.' + manque(p) : a === 'revoir' ? 'Noté : à refaire.' : 'Avis retiré.', a ? function () { donnerAvis(id, av ? av.avis : '', av ? av.mot : ''); } : null);
  }
  function dialogue(titre, texte, B) {
    fermerFiche(); var v = document.createElement('div'); v.className = 'pl-voile'; v.innerHTML = '<div class="pl-dlg" role="alertdialog" aria-modal="true" aria-label="' + esc(titre) + '"><h2>' + esc(titre) + '</h2><p>' + esc(texte) + '</p><div class="pl-bs">' + B.map(function (b, k) { return '<button type="button" class="pl-b' + (k ? '' : ' oui') + '" data-k="' + k + '">' + esc(b[0]) + '</button>'; }).join('') + '</div></div>';
    document.body.appendChild(v); v.onclick = function (e) { var b = e.target.closest('[data-k]'); if (!b && e.target !== v) return; v.remove(); if (b && B[+b.dataset.k][1]) B[+b.dataset.k][1](); }; v.querySelector('button').focus();
  }
  function deplacer(id, i, hh, sur) {
    var p = post(id), n = O.maintenant(); hh = hh || heure(p); var b = bloque(p); if (b) return toast(b);
    if (!cote(p) && i === date(p) && hh === heure(p)) return;
    if (i < n.slice(0, 10)) return toast('Ce jour est déjà passé.');
    if (min(i, hh) - min(n.slice(0, 10), n.slice(11)) < 30) return toast('Trop tard pour aujourd\'hui à ' + h(hh) + '. Change l\'heure dans la fiche.');
    if (loin(p) && i === n.slice(0, 10) && n.slice(11) >= '16:45') return toast('Trop tard pour aujourd\'hui. Choisis demain.');
    if (!sur && i !== date(p) && /\bJ-\d+|\d+ jours avant/i.test(p.titre)) return dialogue('Ce post parle d\'un jour précis', '« ' + nom(p) + ' » ne sera plus vrai le ' + jour(i) + '. Il faudra refaire le visuel et le texte.', [['Laisser à sa date'], ['Déplacer quand même', function () { deplacer(id, i, hh, 1); }]]);
    var q = i !== date(p) || cote(p) ? pris(p, i) : null, od = date(p), va = function (x) { if (S.vue === 'semaine' && (i < S.debut || i > plus(S.debut, 6))) S.debut = i; ecrire(x[0], x[1]); };
    if (q) {
      var B = []; if (!cote(p) && !bloque(q) && min(od, heure(q)) - min(n.slice(0, 10), n.slice(11)) >= 30) B.push(['Échanger les deux', function () { va([[[id, { date: i, heure: hh, cote: false }], [q.id, { date: od, heure: heure(q), cote: false }]], 'Échangé avec « ' + nom(q) + ' ».' + manque(p) + manque(q)]); }]);
      B.push(['Ne rien changer']); return dialogue(maj(jour(i)) + ' est déjà pris sur Instagram', '« ' + nom(q) + ' » sort à ' + h(heure(q)) + '. Une seule sortie Instagram par jour, sinon elles se gênent.', B);
    }
    va([[[id, { date: i, heure: hh, cote: false }]], '« ' + nom(p) + ' » : ' + jour(i) + ' à ' + h(hh) + '.' + manque(p)]);
  }
  function ranger(id) { var p = post(id), b = bloque(p); if (b) return toast(b); if (!cote(p)) ecrire([[id, { date: date(p), heure: heure(p), cote: true }]], 'Mis de côté : il ne sortira pas.'); }

  // ------------------------------------------------------------------ Fiche
  function fermerFiche() { document.querySelectorAll('.pl-voile').forEach(function (v) { v.querySelectorAll('video').forEach(function (x) { x.pause(); }); v.remove(); }); }
  function fiche(id) {
    var p = post(id), vt = document.querySelector('.pl-toast'); if (!p) return; fermerFiche(); if (vt) vt.remove();
    var e = etat(p), v = document.createElement('div'), b = bloque(p), pl = O.plan[id] || {}; v.className = 'pl-voile';
    v.innerHTML = '<div class="pl-f' + (p.img ? '' : ' texte') + '" role="dialog" aria-modal="true" aria-label="' + esc(p.titre) + '"><button type="button" class="pl-fermer" aria-label="Fermer">×</button>' + (p.img ? '<div class="pl-fv"><img src="' + esc(p.img) + '" alt=""></div>' : '') +
      '<div class="pl-ft"><h2>' + esc(nom(p)) + '</h2><dl class="pl-q"><dt>Quand</dt><dd class="pl-dt">' + (b ? esc(maj(jour(date(p))) + ', ' + h(heure(p))) : '<input type="date" aria-label="Jour" value="' + date(p) + '" min="' + auj() + '"><input type="time" aria-label="Heure" step="900" value="' + heure(p) + '">') + '</dd><dt>Où</dt><dd class="pl-r">' + puces(p) + '</dd><dt>État</dt><dd class="e-' + e + '"><u class="pt"></u>' + esc(cote(p) ? 'Mis de côté' : ET[e]) + (valide(p) && e === 'programme' ? ', validé' : '') + '</dd></dl>' +
      (b && p.etat !== 'publie' ? '<p class="pl-acc">' + esc(b) + '</p>' : '') + (pl.etat === 'refus' ? '<p class="pl-acc">' + esc(pl.note) + '</p>' : '') + (attente(p) ? '<p class="pl-info">' + (pl.etat === 'claude' ? 'Claude le change dans l\'application du réseau à son prochain passage, vers 9 h 30 ou 17 h 15.' : 'Changement pris en compte dans les dix minutes.') + '</p>' : '') +
      ((p.attend || []).length ? '<p class="pl-acc"><b>Accord à obtenir avant :</b> ' + esc(p.attend.map(function (a) { return a.qui; }).join(', ')) + '. Ton oui ne remplace pas le leur.</p>' : '') + (p.question ? '<p class="pl-info"><b>Il attend ta réponse :</b> ' + esc(p.question) + '</p>' : '') +
      (p.chiffres ? '<p class="pl-info">' + Object.keys(p.chiffres).map(function (r) { var k = p.chiffres[r]; return '<b>' + RES[r] + '</b> : ' + (k.vus == null ? 'vues illisibles' : k.vus.toLocaleString('fr-FR') + ' personnes') + ', ' + (k.jaime == null ? '?' : k.jaime) + ' j\'aime'; }).join('<br>') + '</p>' : '') +
      '<div><h3>Le texte</h3><div class="pl-fx">' + esc(p.texte || 'Pas encore de texte.') + '</div></div>' + (p.texte_fb && p.texte_fb !== p.texte ? '<div><h3>Le texte Facebook</h3><div class="pl-fx">' + esc(p.texte_fb) + '</div></div>' : '') + (/^https:\/\//.test(p.lien || '') ? '<p class="pl-l"><a href="' + esc(p.lien) + '" target="_blank" rel="noopener">Voir la publication</a></p>' : '') +
      (b ? '' : '<div class="pl-bs fixe">' + (valide(p) ? '<button type="button" class="pl-b" data-a="">Retirer mon oui</button>' : '<button type="button" class="pl-b oui" data-a="oui">Valider</button>') + '<button type="button" class="pl-b" data-a="revoir">À refaire</button>' + (cote(p) ? '' : '<button type="button" class="pl-b lien" data-a="cote">Mettre de côté</button>') + '</div>') + '</div></div>';
    document.body.appendChild(v); v.querySelector('.pl-fermer').focus();
    if (p.img) Promise.resolve(O.visuels(p)).then(function (x) {
      var z = v.querySelector('.pl-fv'); if (!x || !v.isConnected) return; S.vues = x.vues;
      if (x.film) { z.innerHTML = '<video controls playsinline preload="metadata" poster="' + esc(p.img) + '"></video>'; z.firstChild.src = x.film; }
      else if ((x.vues || []).length) z.innerHTML = '<img src="' + esc(x.vues[0]) + '" alt="">' + (x.vues.length > 1 ? '<div class="pl-fvs">' + x.vues.map(function (u, k) { return '<button type="button" data-vue="' + k + '"' + (k ? '' : ' aria-current="true"') + ' aria-label="Image ' + (k + 1) + '"><img src="' + esc(u) + '" alt=""></button>'; }).join('') + '</div>' : '');
    }, function () { /* la vignette reste */ });
    v.addEventListener('change', function (x) { if (!x.target.matches('[type=date],[type=time]')) return; clearTimeout(S.td); S.td = setTimeout(function () { if (!v.isConnected) return; var d = v.querySelector('[type=date]').value, t = v.querySelector('[type=time]').value; if (d && t && (d !== date(p) || t !== heure(p))) { fermerFiche(); deplacer(id, d, t); } }, 900); });
    v.onclick = function (x) {
      var t = x.target.closest('button'), d = t && t.dataset; if (x.target === v || (t && t.classList.contains('pl-fermer'))) return fermerFiche(); if (!t) return;
      if (d.vue) { v.querySelector('.pl-fv>img').src = S.vues[+d.vue]; v.querySelectorAll('.pl-fvs button').forEach(function (y) { y.removeAttribute('aria-current'); }); t.setAttribute('aria-current', 'true'); return; }
      if (d.a === 'oui' || d.a === '') return donnerAvis(id, d.a);
      if (d.a === 'cote') { fermerFiche(); return ranger(id); }
      if (d.a === 'revoir') { var z = t.parentNode; z.className = 'pl-motif'; z.innerHTML = '<h3>Qu\'est-ce qui ne va pas ?</h3><div>' + ['Le début', 'Le texte', 'Le visuel', 'La musique ou la voix', 'L\'idée'].map(function (m) { return '<button type="button" data-mot="' + esc(m) + '">' + esc(m) + '</button>'; }).join('') + '</div><textarea aria-label="Ton mot" placeholder="Un mot si tu veux"></textarea>' + (p.etat === 'programme' ? '<p class="pl-l">Il ne sortira pas tant qu\'il n\'est pas refait.</p>' : '') + '<div class="pl-bs"><button type="button" class="pl-b oui" data-a="envoyer">Envoyer</button></div>'; z.scrollIntoView({ block: 'nearest' }); return; }
      if (d.mot) { t.setAttribute('aria-pressed', t.getAttribute('aria-pressed') !== 'true'); return; }
      if (d.a === 'envoyer') { var L = Array.prototype.map.call(v.querySelectorAll('[data-mot][aria-pressed=true]'), function (y) { return y.dataset.mot; }); return donnerAvis(id, 'revoir', L.concat(v.querySelector('textarea').value.trim() || []).join('. ')); }
    };
  }

  // ------------------------------------------------------------------ Glisser : à la souris tout de suite, au doigt après un appui court
  function debut(e) {
    if (!S || !Z.isConnected) return; var c = e.target.closest('[data-pl]'); if (!c || !Z.contains(c) || e.button > 0 || e.target.closest('[data-ok]')) return;
    G = { c: c, id: c.dataset.pl, x: e.clientX, y: e.clientY, doigt: e.pointerType === 'touch', actif: false, pid: e.pointerId };
    if (G.doigt && !c.hasAttribute('data-fixe')) G.t = setTimeout(function () { if (G) lever(); }, 260);
  }
  function lever() {
    var r = G.c.getBoundingClientRect(), f = document.createElement('div'), l = Math.min(r.width, tel() ? 236 : 240); G.actif = true; S.tiroirAvant = S.tiroir;
    f.className = 'pl pl-vol'; f.appendChild(G.c.cloneNode(true)); f.style.width = l + 'px'; document.body.appendChild(f); G.f = f;
    G.dx = G.doigt ? l / 2 : Math.min(G.x - r.left, l - 16); G.dy = G.doigt ? f.offsetHeight + 14 : Math.min(G.y - r.top, 90);   // au doigt, la carte reste au-dessus du pouce
    Z.querySelector('.pl').classList.add('pl-glisse'); marquer(); S.bande = S.vue === 'semaine' ? S.debut : date(post(G.id)) < auj() ? auj() : lundi(date(post(G.id))); bande(); if (G.doigt && navigator.vibrate) try { navigator.vibrate(12); } catch (x) { /* rien */ }
    suivre(G.x, G.y); G.r = requestAnimationFrame(defile);
  }
  function marquer() { var c = Z.querySelector('[data-pl="' + CSS.escape(G.id) + '"]'); if (c) c.classList.add('pl-prise'); }
  function suivre(x, y) {
    G.x = x; G.y = y; G.f.style.transform = 'translate(' + (x - G.dx) + 'px,' + (y - G.dy) + 'px) rotate(1.5deg)';
    var u = document.elementFromPoint(x, y), z = u && u.closest('[data-jour],[data-cote],[data-fl],[data-saut]'); if (z && !Z.contains(z)) z = null;
    var s = z && (z.dataset.fl || z.dataset.saut) ? z : null;
    if (s) { if (!G.fl) G.fl = setTimeout(function () { if (!G) return; G.fl = null; if (s.dataset.fl) { S.bande = plus(S.bande, +s.dataset.fl); bande(); } else { avancer(+s.dataset.saut); marquer(); G.z = null; suivre(G.x, G.y); } }, 480); } else { clearTimeout(G.fl); G.fl = null; }
    if (s || (z && z.dataset.jour < auj())) z = null;
    if (z === G.z) return; if (G.z) G.z.classList.remove('pl-cible', 'pl-pris'); G.z = z;
    if (z) { z.classList.add('pl-cible'); if (z.dataset.jour && z.dataset.jour !== date(post(G.id)) && pris(post(G.id), z.dataset.jour)) z.classList.add('pl-pris'); }
  }
  function defile() { if (!G || !G.actif) return; var t = tel(), v = G.y < 60 ? -9 : G.y > innerHeight - (t ? 150 : 40) && G.y < innerHeight - (t ? 96 : 0) ? 9 : 0; if (G.z && 'cote' in G.z.dataset) v = 0; if (v) { var y = scrollY; window.scrollBy(0, v); if (scrollY !== y) suivre(G.x, G.y); } G.r = requestAnimationFrame(defile); }
  function mouvement(e) {
    if (!G || e.pointerId !== G.pid) return;
    if (!G.actif) {
      var d = Math.hypot(e.clientX - G.x, e.clientY - G.y);
      if (G.doigt) { if (d > 9) { clearTimeout(G.t); G = null; } return; }
      if (d < 5) return; if (G.c.hasAttribute('data-fixe')) { var p = post(G.id); G = null; mort = Date.now(); return toast(bloque(p)); } lever();
    }
    e.preventDefault(); suivre(e.clientX, e.clientY);
  }
  function lacher(e, annule) {
    if (!G) return; var g = G; G = null; clearTimeout(g.t); clearTimeout(g.fl); cancelAnimationFrame(g.r); if (!g.actif) return; mort = Date.now(); g.f.remove();
    var z = g.z && !annule ? g.z.dataset : null; Z.querySelectorAll('.pl-prise,.pl-cible,.pl-glisse').forEach(function (x) { x.classList.remove('pl-prise', 'pl-cible', 'pl-pris', 'pl-glisse'); });
    if (z) { if (z.jour) deplacer(g.id, z.jour); else ranger(g.id); }
  }
  function avancer(n) {
    if (!n) { S.debut = auj(); S.mois = auj().slice(0, 7); } else if (S.vue === 'semaine') S.debut = plus(S.debut, 7 * n); else { var m = dt(S.mois + '-01'); m.setUTCMonth(m.getUTCMonth() + n); S.mois = m.toISOString().slice(0, 7); }
    rendre();
  }
  function clic(e) {
    if (Date.now() - mort < 300) { e.preventDefault(); e.stopPropagation(); return; } var t = e.target.closest('[data-ok],[data-pl],[data-f],[data-v],[data-n],[data-aller],button[data-cote]'); if (!t) return; var d = t.dataset;
    if (d.ok) { e.stopPropagation(); return donnerAvis(d.ok, 'oui'); }
    if (d.pl) return fiche(d.pl);
    if (d.f) { S.filtre = S.filtre === d.f ? 'tout' : d.f; if (S.filtre === 'toi') { var L = O.posts.filter(attend).map(date).sort(); if (L.length) { if (S.vue === 'semaine' && !L.some(function (x) { return x >= S.debut && x <= plus(S.debut, 6); })) S.debut = L[0]; if (S.vue === 'mois') S.mois = L[0].slice(0, 7); } } return rendre(); }
    if (d.v) { if (d.v === S.vue) return; S.vue = d.v; if (d.v === 'mois') S.mois = S.debut.slice(0, 7); else S.debut = S.mois === auj().slice(0, 7) ? auj() : S.mois + '-01'; try { localStorage.setItem('flore-planning-vue', d.v); } catch (x) { /* rien */ } return rendre(); }
    if (d.n) return avancer(+d.n);
    if (d.aller) { S.vue = 'semaine'; S.debut = d.aller; return rendre(); }
    S.tiroir = !S.tiroir; rendre(); if (S.tiroir) Z.querySelector('.pl-tiroir').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function touche(e) {
    if (!S || !Z.isConnected) return; if (e.key === 'Escape') { if (G) lacher(e, true); else fermerFiche(); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.pl-c,.pl-m')) { e.preventDefault(); fiche(e.target.dataset.pl); }
  }
  function ouvrir(z, o) {
    Z = z; O = o; O.reperes = O.reperes || []; O.plan = O.plan || {}; O.avis = O.avis || {};
    if (!S) { var v = ''; try { v = localStorage.getItem('flore-planning-vue'); } catch (x) { /* rien */ } S = { vue: v === 'mois' ? 'mois' : 'semaine', filtre: 'tout', tiroir: false, debut: auj(), mois: auj().slice(0, 7) }; }
    z.addEventListener('pointerdown', debut); z.addEventListener('click', clic); z.addEventListener('dragstart', function (e) { e.preventDefault(); }); z.addEventListener('contextmenu', function (x) { if (G && G.doigt) x.preventDefault(); });
    if (!pose) {
      pose = true; document.addEventListener('pointermove', mouvement, { passive: false }); document.addEventListener('pointerup', lacher); document.addEventListener('pointercancel', function (x) { lacher(x, true); });
      document.addEventListener('touchmove', function (x) { if (G && G.actif) x.preventDefault(); }, { passive: false }); document.addEventListener('keydown', touche); window.addEventListener('resize', function () { if (S) hauteur(); });
    }
    rendre();
  }
  window.FLORE_PLANNING = { ouvrir: ouvrir, rendre: rendre, occupe: function () { return !!G || !!document.querySelector('.pl-voile'); }, fermer: function () { if (G) lacher(null, true); fermerFiche(); S = null; } };
})();
