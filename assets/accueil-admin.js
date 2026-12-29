// FLORE QG · Accueil (admin complet) : un seul écran à regarder, téléphone d'abord (croquis validé par Morgan le 28/12/2026).
// Quatre objectifs, UNE file « À toi » (une seule carte à la fois : décision ou geste, Morgan, 29/12/2026), huit sujets et leur couleur,
// trois dates, une alerte de paiement. Une réponse s'écrit comme dans assets/tableau.js : « Réponse du JJ/MM à H h MM : … » en fin de détail.
// Aucun chiffre ni aucun nom dans ce fichier public : tout vient d'UN document en base (outils_docs, outil bp2027, chemin
// accueil, doc courant), calculé hors dépôt par accueil_dashboard.py. L'écran n'invente aucune couleur : document de plus de
// 30 heures, les huit sujets passent en gris ; document absent ou illisible, il le dit et montre la liste des actions.
// La liste complète (cocher, ajouter, répondre) garde son adresse : #/tableau/aujourdhui (assets/tableau.js).
// Un membre n'a pas cet onglet et ce fichier ne lit rien pour lui ; la base décide de toute façon.
(function () {
  'use strict';
  var api = window.FLORE_API, esc = window.FLORE_MD.echapper;
  var $ = function (s) { return document.querySelector(s); };
  var ACTIONS = '#/tableau/aujourdhui', FESTIVAL = '2027-04-17', VIEUX = 30 * 36e5, RELIRE = 10 * 6e4;
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var MC = ['janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var FL = '<svg class="aa-fl" viewBox="0 0 10 16" width="9" height="14" aria-hidden="true"><path d="M2 2l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>';
  var S = { ouvert: false, doc: null, ouvertes: null, lu: 0, n: 0, secours: false, plusTard: [], saisie: null, occupe: false, repondues: {} };
  var MARQUE_REP = '\n\nRéponse du ';

  var N = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  function auj() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()); }
  function jour(iso) { var p = iso.split('-'); return new Date(Date.UTC(+p[0], p[1] - 1, +p[2])); }
  function ecart(iso) { return Math.round((jour(iso) - jour(auj())) / 864e5); }
  function nj(d) { return d.getUTCDate() === 1 ? '1er' : String(d.getUTCDate()); }
  function maj(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function estDate(x) { return /^\d{4}-\d\d-\d\d$/.test(x || ''); }
  function jm(iso) { return iso.slice(8) + '/' + iso.slice(5, 7); }
  function lienCarte(x) { return /^(#\/[a-z0-9_/-]{1,80}|https:\/\/[^\s"<>]{4,300})$/.test(x || '') ? x : ''; }
  function lien(x) { return /^#\/[a-z0-9_/-]{1,80}$/.test(x || '') ? x : ACTIONS; }
  function txt(x) { return esc(String(x == null ? '' : x).replace(/ (?=[?!:;%€»])/g, '\u00a0')); }   // pas de « ? » seul en début de ligne
  function liste(x) { return Array.isArray(x) ? x : []; }
  function lisible(d) { return !!d && !isNaN(Date.parse(d.calcule_le)) && liste(d.objectifs).length > 0 && liste(d.sujets).length > 0; }

  // Une action cochée ou jetée depuis le calcul disparaît tout de suite d'ici (et l'alerte avec elle)
  function encore(id) { return !id || (!S.repondues[id] && (!S.ouvertes || S.ouvertes.indexOf(id) >= 0)); }
  function delai(iso) {
    if (!estDate(iso)) return ['Sans date', 0];
    var k = ecart(iso), d = jour(iso);
    return k < 0 ? ['En retard de ' + -k + ' jour' + (k < -1 ? 's' : ''), 1] : [k === 0 ? 'Aujourd\'hui' : k === 1 ? 'Demain' : 'Avant le ' + nj(d) + ' ' + MOIS[d.getUTCMonth()], 0];
  }

  // ------------------------------------------------------------------ Démonstration locale (?demo-accueil) : tout est inventé
  function demo() {
    var mode = (/[?&]demo-accueil=([a-z]+)/.exec(location.search) || [])[1] || '';
    if (mode === 'absent') return null;
    function sujet(nom, l, couleur, mot, raison) { return { nom: nom, lien: '#/' + l, couleur: couleur, mot: mot, raison: raison, donnee_le: plus(0) }; }
    var ex = function (id, r, h, etat, texte, genre) { return { id: id, reseau: r, heure: h, etat: etat, texte: texte, genre: genre || '', img: '', lien: '' }; };
    var J = {}; J[plus(0)] = mode === 'rien' ? [] : [ex('a', 'Instagram', '00:01', 'publie', '', 'Story'), ex('b', 'Instagram', '23:58', 'programme', 'Exemple de publication, avec une phrase inventée assez longue pour passer sur deux lignes…'), ex('b', 'Facebook', '23:58', 'programme', 'Exemple de publication, version Facebook.'), ex('c', 'TikTok', '23:59', mode === 'alerte' ? 'a_programmer' : 'programme', 'Exemple de film')];
    J[plus(1)] = [ex('d', 'Facebook', '10:00', 'programme', 'Exemple'), ex('e', 'Instagram', '18:00', 'programme', 'Exemple'), ex('e', 'Facebook', '18:00', 'programme', 'Exemple')];
    var pubs = mode === 'rien' ? [] : [{ nom: 'Exemple de pub', pubs: 3, debut: plus(-3) + 'T00:00+01:00', fin: plus(4) + 'T23:59+01:00', hier: { depense: 12.34, clics: 56, vues: 789, ventes: 2 } }, { nom: 'Exemple à venir', pubs: 1, debut: plus(3) + 'T00:00+01:00', fin: '', hier: null }];
    return { demo: true, journee: { jours: J, illisibles: [], pubs: pubs }, calcule_le: new Date(Date.now() - (mode === 'vieux' ? 40 : 2) * 36e5).toISOString(), billets_au: plus(-1),
      objectifs: [{ nom: 'billets', valeur: 111, objectif: 1000, unite: '' }, { nom: 'sponsors', valeur: 2222, objectif: 10000, unite: '€', avant: 'nouveaux, ' }, { nom: 'médias', valeur: null, objectif: 10, unite: '' }, { nom: 'abonnés', valeur: 3333, objectif: 5000, unite: '' }],
      note: 'Montant inventé : 1 234 € HT',
      sujets: [sujet('Billets et pubs', 'marketing', 'gris', 'En pause', 'Exemple de pause'), Object.assign(sujet('Budget', 'compta', 'vert', 'Ça roule', 'Exemple : rien à signaler'), { suite: 'Exemple de suite, en une phrase.' }), sujet('Communication', 'com', 'orange', 'Je gère', 'Exemple : 2 jours sans post prévu'), sujet('Exposants', 'exposants', 'vert', 'Ça roule', 'Exemple : 5 espaces ouverts'),
        sujet('Artistes', 'artistes', 'orange', 'Je gère', 'Exemple : 1 contrat sur 3'), sujet('Lieu et technique', 'technique', 'rouge', 'À toi', 'Exemple : paiement en retard'), sujet('Partenaires et presse', 'partenaires', 'vert', 'Ça roule', 'Exemple : 4 en discussion'), sujet('Équipe', 'benevoles', 'gris', 'Pas mesuré', 'Exemple : pas de date limite')],
      a_toi: [{ id: 'demo-1', genre: 'decision', sujet: 'Billetterie', titre: 'Exemple : je fais ce réglage à ta place ?', texte: 'Une situation inventée, en deux phrases simples. Rien ne change pour le public.', avis: 'Oui, je le fais demain et je te montre l\'écran.', echeance: plus(2) },
        { id: 'demo-2', genre: 'geste', sujet: 'Sécurité', titre: 'Exemple : poser une limite sur un compte', texte: 'Le geste à faire, dit en une phrase.', duree: '2 min', echeance: plus(-1), lien: 'https://exemple.invalid/' }, { id: 'demo-3', genre: 'decision', sujet: 'Artistes', titre: 'Exemple : quelle formule choisir ?', texte: 'Trois possibilités inventées.', avis: '', echeance: null }],
      decisions: [{ titre: 'Exemple : accepter la proposition A ?', echeance: plus(-2) }, { titre: 'Exemple : choisir entre deux visuels inventés pour la page d\'essai ?', echeance: plus(0) }, { titre: 'Exemple : garder la date B ?', echeance: plus(5) }],
      arrive: [{ date: plus(1), titre: 'Exemple de rendez-vous', detail: 'Détail inventé' }, { date: plus(3), titre: 'Exemple de publication', detail: '' }, { date: plus(9), titre: 'Exemple de paiement', detail: '12,34 €' }],
      alerte: mode === 'alerte' ? { titre: 'Exemple de paiement, 12,34 €', echeance: plus(0) } : null, actions_ouvertes: 7 };
  }

  // ------------------------------------------------------------------ Lecture
  async function lire() {
    if (window.QG.moi.demo) { S.doc = demo(); S.ouvertes = null; S.lu = Date.now(); return; }
    var c = api.client, r = await Promise.all([
      c.from('outils_docs').select('donnees').eq('outil', 'bp2027').eq('chemin', 'accueil').eq('doc_id', 'courant').maybeSingle(),
      c.from('actions').select('id').is('fait_le', null).is('supprime_le', null)
    ]);
    if (r[0].error) throw r[0].error;
    S.doc = r[0].data ? r[0].data.donnees : null;
    S.ouvertes = r[1].error || !r[1].data ? null : r[1].data.map(function (x) { return x.id; });
    S.lu = Date.now();
  }

  // ------------------------------------------------------------------ Écran
  function jauge(o) {
    var v = typeof o.valeur === 'number' ? o.valeur : null, u = o.unite ? '\u00a0' + o.unite : '', p = v === null || !(o.objectif > 0) ? 0 : Math.max(0, Math.min(100, 100 * v / o.objectif));
    return '<li><p class="aa-v"><b>' + (v === null ? '?' : N.format(v) + esc(u)) + '</b> ' + esc(o.nom) + '</p>' +
      '<div class="aa-barre" role="img" aria-label="' + (v === null ? 'Chiffre illisible' : Math.round(p) + ' % de l\'objectif') + '"><i style="width:' + p.toFixed(1) + '%"></i></div>' +
      '<p class="aa-o">' + (v === null ? 'illisible' : esc(o.avant || '') + 'sur ' + N.format(o.objectif) + esc(u)) + '</p></li>';
  }
  function sujet(x, vieux) {
    var c = !vieux && ['vert', 'orange', 'rouge'].indexOf(x.couleur) >= 0 ? x.couleur : 'gris';
    return '<li><a href="' + lien(x.lien) + '"><span class="aa-t"><b>' + esc(x.nom) + '</b><span>' + txt(x.raison) + '</span>' + (x.suite && !vieux ? '<span class="aa-suite">' + txt(x.suite) + '</span>' : '') + '</span>' +
      (estDate(x.donnee_le) ? '<span class="aa-le">au ' + jm(x.donnee_le) + '</span>' : '') + '<span class="aa-p aa-' + c + '">' + (vieux ? 'Pas à jour' : esc(x.mot)) + '</span>' + FL + '</a></li>';
  }
  // La file de Morgan : ce qu'il a repoussé (« Plus tard ») passe à la fin, pour cette visite seulement
  function file() {
    var L = liste((S.doc || {}).a_toi).filter(function (x) { return x && x.id && encore(x.id); });
    return L.filter(function (x) { return S.plusTard.indexOf(x.id) < 0; }).concat(S.plusTard.map(function (i) { return L.filter(function (x) { return x.id === i; })[0]; }).filter(Boolean));
  }
  function carte() {
    var F = file(), x = F[0], D = S.doc;
    if (!Array.isArray(D.a_toi)) return '<section class="aa-atoi" id="aa-atoi"><h2>À toi</h2><p class="aa-vide">Liste illisible au dernier calcul.</p></section>';
    if (!x) return '<section class="aa-atoi" id="aa-atoi"><h2>À toi</h2><p class="aa-vide">Rien ne t\'attend. Profite.</p></section>';
    var q = delai(x.echeance), dec = x.genre === 'decision', l = lienCarte(x.lien), ecrit = S.saisie && S.saisie.id === x.id, dehors = /^https:/.test(l);
    return '<section class="aa-atoi" id="aa-atoi"><div class="aa-atoi-h"><h2>À toi</h2><span>' + (F.length > 1 ? 'Encore ' + F.length : 'La dernière') + '</span></div><article class="aa-carte">' +
      '<p class="aa-c-s"><b>' + esc(x.sujet || (dec ? 'À décider' : 'À faire')) + '</b><span' + (q[1] ? ' class="aa-ret"' : '') + '>' + (x.echeance ? q[0] : '') + '</span></p>' +
      '<h3 tabindex="-1">' + txt(x.titre) + '</h3>' + (x.texte ? '<p class="aa-c-t">' + txt(x.texte) + '</p>' : '') +
      (x.avis ? '<p class="aa-c-a"><b>Mon avis</b> ' + txt(x.avis) + '</p>' : '') + (x.duree ? '<p class="aa-c-t">Ça prend ' + txt(x.duree) + '.</p>' : '') +
      (l ? '<a class="aa-c-l" href="' + esc(l) + '"' + (dehors ? ' target="_blank" rel="noopener"' : '') + '>Ouvrir la page' + FL + '</a>' : '') +
      (ecrit ? '<form class="aa-c-f"><label for="aa-rep">Touche le micro du clavier et parle</label><textarea id="aa-rep" name="texte" rows="4" maxlength="900">' + esc(S.saisie.texte) + '</textarea>' +
        '<div class="aa-c-b"><button class="aa-b aa-b1">Envoyer</button><button type="button" class="aa-b" data-aa="fermer">Annuler</button></div></form>'
      : '<div class="aa-c-b">' + (dec ? (x.avis ? '<button type="button" class="aa-b aa-b1" data-aa="accord">D\'accord</button>' : '') : '<button type="button" class="aa-b aa-b1" data-aa="fait">C\'est fait</button>') +
        '<button type="button" class="aa-b' + (dec && !x.avis ? ' aa-b1' : '') + '" data-aa="parler">Répondre</button>' + (F.length > 1 ? '<button type="button" class="aa-b aa-b0" data-aa="tard">Plus tard</button>' : '') + '</div>') +
      '</article></section>';
  }
  function maintenant() { var n = new Date(); return String(n.getDate()).padStart(2, '0') + '/' + String(n.getMonth() + 1).padStart(2, '0') + ' à ' + n.getHours() + ' h ' + String(n.getMinutes()).padStart(2, '0'); }
  function redessiner(focus) { var z = $('#aa-atoi'); if (!z) return; z.outerHTML = carte(); var f = $(focus === 'saisie' ? '#aa-rep' : '#aa-atoi h3'); if (f && focus) { f.focus({ preventScroll: focus !== 'saisie' }); if (focus === 'saisie') f.setSelectionRange(f.value.length, f.value.length); } }
  function contexte(t, place) { return t.length <= place ? t : t.slice(0, Math.max(0, place - 4)) + ' […]'; }   // la base limite le détail à 1 500 caractères : la réponse passe entière
  // texte : la réponse de Morgan ; null : le geste est fait, l'action est cochée. Rien n'est écrasé si la fiche a changé entre-temps.
  async function envoyer(x, texte) {
    if (S.occupe) return; S.occupe = true;
    document.querySelectorAll('#aa-atoi button').forEach(function (b) { b.disabled = true; });
    var T = window.FLORE_UI, ok = false, deja = false, avant = null, id = x.id, c = api.client;
    try {
      if (window.QG.moi.demo) ok = true;
      else {
        var l = await c.from('actions').select('detail,maj_le').eq('id', id).is('fait_le', null).is('supprime_le', null).maybeSingle();
        if (!l.error && !l.data) deja = true;   // cochée entre-temps (par Claude ou un autre écran) : la carte part, ce n'est pas une panne
        if (l.error || !l.data) throw 0;
        avant = l.data.detail; var d = String(avant || ''), i = d.lastIndexOf(MARQUE_REP), rep = texte === null ? '' : MARQUE_REP + maintenant() + ' : ' + texte;
        var champs = texte === null ? { fait_le: new Date().toISOString() } : { detail: contexte(i < 0 ? d : d.slice(0, i), 1500 - rep.length) + rep };
        var r = await c.from('actions').update(champs).eq('id', id).eq('maj_le', l.data.maj_le).select('id');
        ok = !r.error && (r.data || []).length === 1;
      }
    } catch (e) { ok = false; }
    S.occupe = false;
    if (deja) { S.repondues[id] = 1; S.saisie = null; redessiner('titre'); T.toast('Déjà réglé entre-temps, je retire la carte.', { type: 'ok' }); return; }
    if (!ok) { T.toast('Pas enregistré. Réessaie dans un instant.', { type: 'erreur' }); redessiner(); return; }
    var place = S.doc.a_toi.indexOf(x); S.doc.a_toi = S.doc.a_toi.filter(function (y) { return y.id !== id; }); S.saisie = null; S.repondues[id] = 1; redessiner('titre');
    T.toast(texte === null ? 'C\'est coché.' : 'C\'est noté, je m\'en occupe.', { type: 'ok', annuler: async function () {
      if (!window.QG.moi.demo) { var u = await c.from('actions').update(texte === null ? { fait_le: null } : { detail: avant }).eq('id', id).select('id'); if (u.error || !(u.data || []).length) { T.toast('Impossible d\'annuler.', { type: 'erreur' }); return; } }
      delete S.repondues[id]; if (S.ouvertes && S.ouvertes.indexOf(id) < 0) S.ouvertes.push(id); S.doc.a_toi.splice(Math.max(0, place), 0, x); redessiner('titre');
    } });
  }
  // « Aujourd'hui », tout en haut (Morgan, 29/12/2026) : ce qui sort, où, et les pubs, sans rien ouvrir. Tout vient de D.journee (journee.py).
  // L'écran choisit le jour et compte les pubs à l'heure où il est ouvert ; « Publié » seulement si la publication a été retrouvée en ligne.
  var RESEAUX = ['Instagram', 'Facebook', 'LinkedIn', 'TikTok', 'YouTube'];
  function hm(h) { return Number(h.slice(0, 2)) + ' h' + (h.slice(3) === '00' ? '' : ' ' + h.slice(3)); }
  function plus(n) { var d = jour(auj()); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function heureParis() { return new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()); }
  function pl(n, mot, s) { return n + '\u00a0' + mot + (n > 1 ? s || 's' : ''); }
  function et(L) { return L.length > 1 ? L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1] : L[0] || ''; }
  function uniques(L) { var v = {}; return L.filter(function (x) { var k = x.id || x.heure + x.texte; return v[k] ? 0 : (v[k] = 1); }); }
  function etatSortie(x) {
    if (x.etat === 'publie') return [x.genre === 'Story' ? 'Publiée' : 'Publié', 'vert'];
    if (x.etat !== 'programme') return ['Pas encore programmé', 'orange'];
    return x.heure > heureParis() ? ['C\'est programmé', 'bleu'] : ['Heure passée, je vérifie', 'gris'];
  }
  function sortie(x, insta) {
    var e = etatSortie(x), l = /^https:\/\/[^\s"<>]+$/.test(x.lien || '') ? x.lien : '', meme = x.reseau !== 'Instagram' && !!x.id && insta.indexOf(x.id) >= 0, im = !meme && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(x.img || '') ? x.img : '', b = l ? 'a href="' + esc(l) + '" target="_blank" rel="noopener"' : 'div';
    return '<' + b + ' class="aa-s">' + (im ? '<img src="' + im + '" alt="" width="52" height="65">' : '') + '<span class="aa-s-t"><b>' + hm(x.heure) + (x.genre ? ' · ' + esc(x.genre) : '') + '</b>' +
      (meme || x.texte ? '<span>' + (meme ? 'Comme sur Instagram.' : txt(x.texte.replace(/« /g, '«\u00a0'))) + '</span>' : '') + '<i class="aa-e aa-e-' + e[1] + '">' + e[0] + '</i></span></' + (l ? 'a' : 'div') + '>';
  }
  function euros(v) { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(v); }
  function pub(p) {
    var h = p.hier, f = p.fin ? new Date(p.fin) : null;
    return '<div class="aa-s"><span class="aa-s-t"><b>' + txt(p.nom) + (p.pubs > 1 ? ' (' + p.pubs + ' pubs)' : '') + '</b><span>' + (h ? 'La veille : ' + euros(h.depense) + ' dépensés, ' + (h.ventes ? pl(h.ventes, 'commande') + ', ' : '') + pl(h.clics, 'clic') + '.' : 'Pas encore de résultat.') +
      (f ? ' Jusqu\'au ' + jm(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(f)) + '.' : '') + '</span></span></div>';
  }
  function journee(D) {
    var J = D.journee, L = J && J.jours ? J.jours[auj()] : null;
    if (!Array.isArray(L)) return '<section class="aa-jour"><h2>Aujourd\'hui</h2><p class="aa-j-p">Le programme du jour n\'est pas encore calculé.</p></section>';
    var now = Date.now(), P = Array.isArray(J.pubs) ? J.pubs : null, T = P && P.filter(function (p) { return new Date(p.debut) <= now && (!p.fin || new Date(p.fin) > now); }), nb = T && T.reduce(function (n, p) { return n + p.pubs; }, 0);
    var posts = uniques(L.filter(function (x) { return x.genre !== 'Story'; })).length, st = uniques(L.filter(function (x) { return x.genre === 'Story'; })).length;
    var dit = [posts ? pl(posts, 'publication') : '', st ? (st > 1 ? st + ' stories' : '1 story') : '', nb ? pl(nb, 'pub') + (nb > 1 ? ' qui tournent' : ' qui tourne') : ''].filter(Boolean);
    var insta = L.filter(function (x) { return x.reseau === 'Instagram'; }).map(function (x) { return x.id; });
    var alerte = L.filter(function (x) { return etatSortie(x)[1] === 'orange'; }).length, ill = liste(J.illisibles);
    var tete = (posts || st ? alerte ? 'À finir : ' : 'C\'est bon : ' : 'Rien à publier. ') + (dit.length ? et(dit) + '.' : '');
    var vides = RESEAUX.filter(function (r) { return !L.some(function (x) { return x.reseau === r; }); });
    var suite = P && P.filter(function (p) { return new Date(p.debut) > now; }).sort(function (a, b) { return new Date(a.debut) - new Date(b.debut); })[0];
    var dem = J.jours[plus(1)], G = {};
    liste(dem).forEach(function (x) { var k = x.heure, n = x.genre === 'Story' ? 'Instagram (story)' : x.reseau; G[k] = G[k] || []; if (G[k].indexOf(n) < 0) G[k].push(n); });
    var demain = Object.keys(G).sort().map(function (k) { return hm(k) + ' sur ' + esc(et(G[k].sort(function (a, b) { return RESEAUX.indexOf(a) - RESEAUX.indexOf(b); }))); });
    return '<section class="aa-jour"><h2>Aujourd\'hui</h2><p class="aa-j-p">' + tete + '</p>' +
      RESEAUX.map(function (r) { var X = L.filter(function (x) { return x.reseau === r; }); return X.length ? '<div class="aa-j-r"><h3>' + r + '</h3><div>' + X.map(function (x) { return sortie(x, insta); }).join('') + '</div></div>' : ''; }).join('') +
      (vides.length ? '<div class="aa-j-r aa-j-v"><p>Rien sur ' + et(vides) + '.</p></div>' : '') +
      '<div class="aa-j-r"><h3>Pubs</h3><div>' + (T === null ? '<p>Illisibles au dernier calcul.</p>' : T.length ? T.map(pub).join('') : '<p>Aucune pub ne tourne.</p>') +
      (suite ? '<p class="aa-j-n">Prochaine : ' + txt(suite.nom) + ', le ' + jm(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(suite.debut))) + '.</p>' : '') + '</div></div>' +
      (Array.isArray(dem) ? '<p class="aa-j-d"><b>Demain</b> ' + (demain.length ? demain.join(', ') : 'rien de prévu') + '.</p>' : '') +
      (ill.length ? '<p class="aa-j-d">Pas pu vérifier ' + esc(et(ill)) + ' au dernier calcul.</p>' : '') + '</section>';
  }
  function date(x) {
    var d = jour(x.date);
    return '<li><a href="' + lien(x.lien) + '"><span class="aa-quand">' + d.getUTCDate() + '<small>' + MC[d.getUTCMonth()] + '</small></span><span class="aa-t"><b>' + txt(x.titre) + '</b>' + (x.detail ? '<span>' + txt(x.detail) + '</span>' : '') + '</span>' + FL + '</a></li>';
  }
  function bloc(titre, cl, lignes, vide) { return '<section class="' + cl + '"><h2>' + titre + '</h2>' + (lignes.length ? '<ul class="aa-l">' + lignes.join('') + '</ul>' : '<p class="aa-vide">' + vide + '</p>') + '</section>'; }

  function rendre() {
    var v = $('#aa-vue'); if (!v || !S.ouvert) return;
    var D = S.doc; if (!lisible(D)) return secours(D ? 'illisible' : 'absent');
    quitterSecours();
    var t = new Date(D.calcule_le), vieux = Date.now() - t > VIEUX, a = jour(auj()), reste = ecart(FESTIVAL), al = D.alerte;
    var calcul = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(t).replace(':', ' h ');
    var arr = liste(D.arrive).filter(function (x) { return estDate(x.date) && ecart(x.date) >= 0 && encore(x.action_id) && !liste(D.a_toi).some(function (y) { return y.id === x.action_id; }); });
    v.innerHTML = (al && estDate(al.echeance) && ecart(al.echeance) <= 0 && encore(al.id) ? '<a class="aa-alerte" role="alert" href="' + lien(al.lien) + '"><span>' + esc(al.titre) + (ecart(al.echeance) === 0 ? ' aujourd\'hui' : ', en retard') + '</span>' + FL + '</a>' : '') +
      '<header class="aa-tete"><div>' +
      '<div class="aa-titre"><h1>' + (reste > 0 ? 'J-' + reste : reste === 0 ? 'Jour J' : 'Accueil') + '</h1><p><b>' + maj(JOURS[a.getUTCDay()]) + ' ' + nj(a) + ' ' + MOIS[a.getUTCMonth()] + '</b>' + (estDate(D.billets_au) ? 'Billets comptés au ' + jm(D.billets_au) : '') + '</p></div>' +
      journee(D) + '<ul class="aa-jauges">' + D.objectifs.map(jauge).join('') + '</ul>' + (D.note ? '<p class="aa-o aa-note">' + esc(D.note) + '</p>' : '') + '</div></header>' +
      (D.demo ? '<p class="aa-bandeau">Démonstration : tous les chiffres sont inventés.</p>' : '') +
      (vieux ? '<p class="aa-bandeau" role="status">Chiffres du ' + esc(calcul) + '.</p>' : '') +
      '<div class="aa-corps">' + carte() + bloc('Où on en est', 'aa-sujets', D.sujets.map(function (x) { return sujet(x, vieux); }), '') +
      '<div class="aa-cote">' + bloc('Ce qui arrive', 'aa-arrive', arr.map(date), D.arrive ? 'Aucune date à venir.' : 'Liste illisible au dernier calcul.') +
      '<a class="aa-tout" href="' + ACTIONS + '">Mon carnet de suivi</a><p class="aa-o2">Ce que je surveille et prépare pour toi, jusqu\'au festival. Rien à lire ici : ce qui t\'attend est dans « À toi ».</p></div></div>';
  }

  // Document absent ou illisible : on le dit, puis la liste des actions avec toutes ses fonctions (assets/tableau.js)
  function secours(cas) {
    var v = $('#aa-vue'); if (!v) return;
    var texte = { absent: 'Les chiffres de l\'accueil ne sont pas encore calculés.', illisible: 'Les chiffres de l\'accueil sont illisibles.', lecture: 'Impossible de lire les chiffres de l\'accueil pour l\'instant.' }[cas];
    var h = '<b>' + texte + '</b> Voici tes actions en attendant. <button type="button" class="aa-relire">Réessayer</button>';
    if (S.secours && $('#aa-secours')) { $('#aa-secours').innerHTML = h; return; }
    v.innerHTML = '<p class="aa-bandeau" id="aa-secours" role="status">' + h + '</p>';
    S.secours = true;
    if (window.QG.moi.demo || !window.QG_TABLEAU) { v.insertAdjacentHTML('beforeend', '<div class="aa-corps"><a class="aa-tout" href="' + ACTIONS + '">Voir toutes les actions</a></div>'); return; }
    window.QG_TABLEAU.ouvrir($('#aa-actions'));   // à côté de #aa-vue, pour garder son propre style
  }
  function quitterSecours() { if (S.secours && window.QG_TABLEAU && !window.QG.moi.demo) { window.QG_TABLEAU.quitter(); var z = $('#aa-actions'); if (z) z.innerHTML = ''; } S.secours = false; }

  async function actualiser() {
    var n = ++S.n;
    try { await lire(); if (n === S.n && S.ouvert) rendre(); }
    catch (e) { if (n === S.n && S.ouvert) { if (S.doc && !S.secours) rendre(); else secours('lecture'); } }
  }
  document.addEventListener('click', function (ev) { if (S.ouvert && ev.target.closest('.aa-relire')) actualiser(); });
  document.addEventListener('click', function (ev) {
    var b = S.ouvert && ev.target.closest('#aa-atoi [data-aa]'); if (!b || S.occupe) return;
    var x = file()[0], a = b.dataset.aa; if (!x) return;
    if (a === 'accord') envoyer(x, 'D\'accord avec l\'avis : ' + x.avis);
    else if (a === 'fait') envoyer(x, null);
    else if (a === 'parler') { S.saisie = { id: x.id, texte: '' }; redessiner('saisie'); }
    else if (a === 'fermer') { S.saisie = null; redessiner('titre'); }
    else if (a === 'tard') { S.plusTard = S.plusTard.filter(function (i) { return i !== x.id; }).concat(x.id); redessiner('titre'); }
  });
  document.addEventListener('input', function (ev) { if (S.ouvert && S.saisie && ev.target.id === 'aa-rep') S.saisie.texte = ev.target.value; });
  document.addEventListener('submit', function (ev) {
    if (!S.ouvert || !ev.target.matches('.aa-c-f')) return; ev.preventDefault();
    var t = ev.target.texte.value.trim(), x = file()[0]; if (!t) { ev.target.texte.focus(); return; }
    if (x) envoyer(x, 'question « ' + x.titre + ' », réponse : ' + t);
  });
  document.addEventListener('visibilitychange', function () { if (S.ouvert && !S.saisie && !document.hidden && Date.now() - S.lu > RELIRE) actualiser(); });

  function quitter() { quitterSecours(); S.ouvert = false; S.n++; document.body.classList.remove('qg-controle'); }
  window.QG_ACCUEIL_ADMIN = {
    ouvrir: function () {
      var m = window.QG.moi;
      if (!m.admin && !m.demo) { $('#vue').innerHTML = '<div class="vide">Cet écran est réservé à l\'administrateur.</div>'; return; }   // déjà refusé par qg.js
      quitterSecours(); S.ouvert = true; document.body.classList.add('qg-controle'); window.scrollTo(0, 0);
      $('#vue').innerHTML = '<div id="aa-vue"><div class="chargement">Chargement…</div></div><div class="aa-actions" id="aa-actions"></div>';
      if (S.doc) rendre();
      return actualiser();
    },
    quitter: quitter,
    reinitialiser: function () { quitter(); S.doc = null; S.ouvertes = null; S.lu = 0; S.plusTard = []; S.saisie = null; S.repondues = {}; }   // déconnexion, « Voir comme » : aucun chiffre ne reste
  };
})();
