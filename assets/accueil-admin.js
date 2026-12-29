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
  var S = { ouvert: false, doc: null, ouvertes: null, lu: 0, n: 0, secours: false, plusTard: [], saisie: null, occupe: false, repondues: {}, bats: null, batsLu: 0, ouverts: {}, urls: {}, films: {} };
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
    var ex = function (id, r, h, etat, texte, genre) { return { id: id, reseau: r, heure: h, etat: etat, texte: texte, genre: genre || '', img: '', lien: '', bat: id + '|' + r }; };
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

  function demoBats() {
    var svg = function (c, l, h) { return ['data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + l + '" height="' + h + '"><rect width="100%" height="100%" fill="' + c + '"/></svg>'), l, h]; };
    var t = 'Exemple de description inventée 🌼\n\nUne deuxième phrase, après un saut de ligne, pour voir le texte entier.\n\nexemple.invalid', b = function (c, texte, vues, o) { return Object.assign({ compte: c, texte: texte, vues: vues, film: '', duree: 0, avec: [], tag: [], bouton: '', commentaire: '', manque: '' }, o); };
    return { 'a|Instagram': b('exemple', '', [svg('#0C5D8E', 1080, 1920)], { bouton: 'Exemple' }), 'b|Instagram': b('exemple', t, [svg('#15395B', 1080, 1350), svg('#DAEF52', 1080, 1350), svg('#F6A44C', 1080, 1350)], { avec: ['@exemple'], commentaire: 'Exemple de commentaire' }), 'b|Facebook': b('Exemple', t, []),
      'c|TikTok': b('Exemple', t, [svg('#23793F', 1080, 1920)], { film: 'exemple', duree: 12 }), 'd|Facebook': b('Exemple', t, []), 'e|Instagram': b('exemple', t, [svg('#15395B', 1080, 1080)]) };
  }

  // ------------------------------------------------------------------ Lecture
  async function lire() {
    if (window.QG.moi.demo) { S.doc = demo(); if (/demo-accueil=manuel/.test(location.search)) S.doc = window.QG_SECOURS.surAccueil(S.doc, { actif: true, depuis: auj(), chiffres: { billets: { v: 222, le: auj() } }, posts: { m: { titre: 'Exemple noté à la main', date: auj(), heure: '18:00', reseaux: ['ig', 'fb'], etat: 'prevu' } } }, { posts: [] }); S.ouvertes = null; S.lu = Date.now(); return; }
    var c = api.client, r = await Promise.all([
      c.from('outils_docs').select('donnees').eq('outil', 'bp2027').eq('chemin', 'accueil').eq('doc_id', 'courant').maybeSingle(),
      c.from('actions').select('id').is('fait_le', null).is('supprime_le', null)
    ]);
    if (r[0].error) throw r[0].error;
    S.doc = r[0].data ? r[0].data.donnees : null;
    // Mode manuel (assets/secours.js) : seulement s'il est ouvert ; illisible, l'accueil automatique reste affiché
    if (window.QG_SECOURS && S.doc) try { var m = await window.QG_SECOURS.lireDoc('secours'); if (m && m.actif) S.doc = window.QG_SECOURS.surAccueil(S.doc, m, await window.QG_SECOURS.lireDoc('com-calendrier')); } catch (e) { /* on garde le calcul */ }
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
  function etatSortie(x, plusTard) {
    if (x.etat === 'publie') return [x.genre === 'Story' ? 'Publiée' : 'Publié', 'vert'];
    if (x.etat !== 'programme') return ['Pas encore programmé', 'orange'];
    return plusTard || x.heure > heureParis() ? ['C\'est programmé', 'bleu'] : ['Heure passée, je vérifie', 'gris'];
  }
  // Chaque ligne se déroule sur le BAT du post : visuel entier ou film, et description exacte (Morgan, 29/12/2026). Replié par défaut. Préparé par journee_bat.py.
  function sortie(x, insta, reseau) {
    var e = etatSortie(x, reseau), l = /^https:\/\/[^\s"<>]+$/.test(x.lien || '') ? x.lien : '', meme = x.reseau !== 'Instagram' && !!x.id && insta.indexOf(x.id) >= 0, im = !meme && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(x.img || '') ? x.img : '', o = !!(x.bat && S.ouverts[x.bat]);
    var b = x.bat ? 'button type="button" data-aa-bat="' + esc(x.bat) + '" data-lien="' + esc(l) + '" aria-expanded="' + o + '"' : l ? 'a href="' + esc(l) + '" target="_blank" rel="noopener"' : 'div';
    return '<div class="aa-sb"><' + b + ' class="aa-s">' + (im ? '<img src="' + im + '" alt="" width="52" height="65">' : '') + '<span class="aa-s-t"><b>' + hm(x.heure) + (reseau ? ' · ' + esc(x.reseau) : '') + (x.genre ? ' · ' + esc(x.genre) : '') + '</b>' +
      (meme || x.texte ? '<span>' + (meme ? x.meme === false ? 'Comme sur Instagram, avec un texte écrit pour ' + esc(x.reseau) + '.' : 'Comme sur Instagram.' : txt(x.texte.replace(/« /g, '«\u00a0'))) + '</span>' : '') + '<i class="aa-e aa-e-' + e[1] + '">' + e[0] + '</i>' + (x.bat ? voirPlus(x.genre === 'Story' ? 'la story' : 'le post') : '') + '</span></' + b.split(' ')[0] + '>' +
      (x.bat ? '<div class="aa-bz">' + (o ? bat(x.bat, l) : '') + '</div>' : '') + '</div>';
  }
  function voirPlus(quoi) { return '<span class="aa-voir"><span class="aa-v0">Voir ' + quoi + '</span><span class="aa-v1">Replier</span><svg viewBox="0 0 16 10" width="13" height="8" aria-hidden="true"><path d="M2 2l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2"/></svg></span>'; }
  function bat(k, l) {
    var B = S.bats && S.bats[k]; if (!B) return '<div class="aa-bat"><p class="aa-bm">' + (S.bats ? 'L\'aperçu de ce post n\'est pas encore prêt.' : 'Je charge le post…') + '</p></div>';
    var r = k.split('|').pop(), haut = r === 'fb' || r === 'linkedin' || r === 'Facebook', V = liste(B.vues), n = V.length;
    var vues = !n ? '' : '<div class="aa-bv' + (n > 1 ? ' aa-bv-n' : '') + '">' + V.map(function (v, i) {
      var film = B.film && !i;
      return '<button type="button" class="aa-bi" style="--r:' + ((+v[1] || 4) / (+v[2] || 5)).toFixed(4) + '" ' + (film ? 'data-aa-film="' + esc(B.film) + '" aria-label="Lire la vidéo"' : 'data-aa-vue="' + i + '" data-k="' + esc(k) + '" aria-label="Agrandir l\'image ' + (i + 1) + '"') + '><img data-aa-img="' + esc(v[0]) + '" alt="">' + (film ? '<span class="aa-play">Lire la vidéo' + (B.duree ? ' (' + (+B.duree) + ' s)' : '') + '</span>' : '') + '</button>';
    }).join('') + '</div>' + (n > 1 ? '<p class="aa-bm">' + n + ' images, fais glisser pour voir la suite.</p>' : '');
    if (!n && !B.manque) vues = '<p class="aa-bm">Texte seul, sans image.</p>';
    if (B.manque) vues += '<p class="aa-bm">' + txt(B.manque) + '</p>';
    var t = B.texte ? '<p class="aa-bt">' + esc(B.texte) + '</p>' : '', p = function (nom, v) { return v ? '<p class="aa-bp"><b>' + nom + '</b> ' + v + '</p>' : ''; };
    return '<div class="aa-bat"><p class="aa-bh"><b>' + esc(B.compte) + '</b>' + (liste(B.avec).length ? ' avec ' + esc(et(B.avec)) : '') + '</p>' + (haut ? t + vues : vues + t) +
      p('Bouton :', esc(B.bouton)) + p('Compte identifié :', esc(et(liste(B.tag)))) + p('Premier commentaire :', esc(B.commentaire)) + (l ? '<a class="aa-bl" href="' + esc(l) + '" target="_blank" rel="noopener">Voir en ligne' + FL + '</a>' : '') + '</div>';
  }
  async function lireBats(force) {
    if (S.bats && !force) return;
    if (window.QG.moi.demo) { S.bats = demoBats(); S.batsLu = Date.now(); return; }
    var r = await api.client.from('outils_docs').select('donnees').eq('outil', 'bp2027').eq('chemin', 'journee-bat').eq('doc_id', 'courant').maybeSingle();
    if (r.error) throw r.error; S.bats = (r.data && r.data.donnees.bats) || {}; S.batsLu = Date.now();
  }
  async function signer(L) {
    L = L.map(function (n) { return /^data:/.test(n) ? n : 'elements/com/' + n + '.jpg'; });
    var q = L.filter(function (c, i) { return !/^data:/.test(c) && L.indexOf(c) === i && !(S.urls[c] && S.urls[c].fin > Date.now()); });
    if (q.length) { var r = await api.client.storage.from('mediatheque').createSignedUrls(q, 3600); if (r.error) throw r.error; liste(r.data).forEach(function (x) { if (x.signedUrl) S.urls[x.path] = { u: x.signedUrl, fin: Date.now() + 33e5 }; }); }
    return L.map(function (c) { return /^data:/.test(c) ? c : (S.urls[c] || {}).u || ''; });
  }
  async function images(z) {
    var L = z ? Array.prototype.slice.call(z.querySelectorAll('img[data-aa-img]:not([src])')) : []; if (!L.length) return;
    function rate(i) { i.closest('.aa-bi').classList.add('aa-rate'); }
    try { var u = await signer(L.map(function (i) { return i.getAttribute('data-aa-img'); })); L.forEach(function (i, k) { if (!u[k]) return rate(i); i.onerror = function () { rate(i); }; i.src = u[k]; }); } catch (e) { L.forEach(rate); }
  }
  async function derouler(b) {
    var k = b.getAttribute('data-aa-bat'), z = b.nextElementSibling, l = b.getAttribute('data-lien') || '', o = !S.ouverts[k];
    if (o) S.ouverts[k] = 1; else delete S.ouverts[k];
    b.setAttribute('aria-expanded', o); z.innerHTML = o ? bat(k, l) : ''; if (!o) return;
    try { if (!S.bats || (!S.bats[k] && Date.now() - S.batsLu > 6e4)) { await lireBats(true); if (S.ouverts[k] && z.isConnected) z.innerHTML = bat(k, l); } images(z); }
    catch (e) { delete S.ouverts[k]; b.setAttribute('aria-expanded', false); z.innerHTML = '<div class="aa-bat"><p class="aa-bm">Le post n\'a pas pu être lu. Appuie encore pour réessayer.</p></div>'; }
  }
  // Un film se lit dans la page, sans adresse à partager ; gardé en mémoire tant que l'écran est ouvert
  async function lireFilm(b) {
    var n = b.getAttribute('data-aa-film'), t = b.querySelector('.aa-play'), avant = t.textContent; if (b.disabled) return; b.disabled = true; t.textContent = 'La vidéo se charge…';
    try {
      if (!S.films[n]) {
        if (window.QG.moi.demo) throw 0;
        var r = await api.client.from('outils_docs').select('donnees').eq('outil', 'bp2027').eq('chemin', 'com-films').eq('doc_id', n).maybeSingle();
        if (r.error || !r.data || !r.data.donnees.b64) throw 0;
        var a = atob(r.data.donnees.b64), o = new Uint8Array(a.length); for (var i = 0; i < a.length; i++) o[i] = a.charCodeAt(i);
        S.films[n] = URL.createObjectURL(new Blob([o], { type: 'video/mp4' }));
      }
      var v = document.createElement('video'); v.controls = true; v.playsInline = true; v.preload = 'auto'; v.className = 'aa-bi'; v.style.cssText = b.style.cssText; v.src = S.films[n];
      b.replaceWith(v); var p = v.play(); if (p && p.catch) p.catch(function () { /* le téléphone attend un appui sur lecture */ });
    } catch (e) { b.disabled = false; t.textContent = 'Vidéo illisible, réessaie'; setTimeout(function () { if (t.isConnected && !b.disabled) t.textContent = avant; }, 4000); }
  }
  function agrandir(b) {
    var B = S.bats && S.bats[b.getAttribute('data-k')]; if (!B) return;
    window.FLORE_UI.visionneuse.ouvrir({ titre: B.compte, index: +b.getAttribute('data-aa-vue'), elements: B.vues.map(function (v, i) { return { titre: B.vues.length > 1 ? 'Image ' + (i + 1) + ' sur ' + B.vues.length : B.compte, format: 'image/jpeg', nom: 'post-' + (i + 1) + '.jpg', url: async function () { return (await signer([v[0]]))[0]; } }; }) });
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
    var instaD = liste(dem).filter(function (x) { return x.reseau === 'Instagram'; }).map(function (x) { return x.id; }), od = !!S.ouverts.demain;
    return '<section class="aa-jour"><h2>Aujourd\'hui</h2><p class="aa-j-p">' + tete + '</p>' +
      RESEAUX.map(function (r) { var X = L.filter(function (x) { return x.reseau === r; }); return X.length ? '<div class="aa-j-r"><h3>' + r + '</h3><div>' + X.map(function (x) { return sortie(x, insta); }).join('') + '</div></div>' : ''; }).join('') +
      (vides.length ? '<div class="aa-j-r aa-j-v"><p>Rien sur ' + et(vides) + '.</p></div>' : '') +
      '<div class="aa-j-r"><h3>Pubs</h3><div>' + (T === null ? '<p>Illisibles au dernier calcul.</p>' : T.length ? T.map(pub).join('') : '<p>Aucune pub ne tourne.</p>') +
      (suite ? '<p class="aa-j-n">Prochaine : ' + txt(suite.nom) + ', le ' + jm(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(suite.debut))) + '.</p>' : '') + '</div></div>' +
      (Array.isArray(dem) ? '<div class="aa-j-d"><p><b>Demain</b> ' + (demain.length ? demain.join(', ') : 'rien de prévu') + '.</p>' + (dem.some(function (x) { return x.bat; }) ? '<button type="button" class="aa-dem" data-aa-demain aria-expanded="' + od + '" aria-controls="aa-demain">' + voirPlus('les posts de demain') + '</button><div id="aa-demain"' + (od ? '' : ' hidden') + '>' + dem.slice().sort(function (a, b) { return a.heure < b.heure ? -1 : a.heure > b.heure ? 1 : RESEAUX.indexOf(a.reseau) - RESEAUX.indexOf(b.reseau); }).map(function (x) { return sortie(x, instaD, 1); }).join('') + '</div>' : '') + '</div>' : '') +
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
      ('manuel' in D ? '<p class="aa-bandeau" role="status"><b>Mode manuel.</b> Billets, sponsors, médias, abonnés et publications sont ceux que tu notes. <a href="#/secours"><u>Les modifier</u></a></p>' : '') +
      (vieux ? '<p class="aa-bandeau" role="status">' + ('manuel' in D ? 'Le reste date' : 'Chiffres') + ' du ' + esc(calcul) + '.</p>' : '') +
      '<div class="aa-corps">' + carte() + bloc('Où on en est', 'aa-sujets', D.sujets.map(function (x) { return sujet(x, vieux); }), '') +
      '<div class="aa-cote">' + bloc('Ce qui arrive', 'aa-arrive', arr.map(date), D.arrive ? 'Aucune date à venir.' : 'Liste illisible au dernier calcul.') +
      '<a class="aa-tout" href="' + ACTIONS + '">Mon carnet de suivi</a><p class="aa-o2">Ce que je surveille et prépare pour toi, jusqu\'au festival. Rien à lire ici : ce qui t\'attend est dans « À toi ».</p></div></div>';
    images(v.querySelector('.aa-jour'));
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
  document.addEventListener('click', function (ev) {
    var b = S.ouvert && ev.target.closest('[data-aa-bat],[data-aa-demain],[data-aa-film],[data-aa-vue]'); if (!b) return;
    if (b.hasAttribute('data-aa-bat')) derouler(b);
    else if (b.hasAttribute('data-aa-film')) lireFilm(b);
    else if (b.hasAttribute('data-aa-vue')) agrandir(b);
    else { var o = !S.ouverts.demain; if (o) S.ouverts.demain = 1; else delete S.ouverts.demain; b.setAttribute('aria-expanded', o); $('#aa-demain').hidden = !o; }
  });
  document.addEventListener('input', function (ev) { if (S.ouvert && S.saisie && ev.target.id === 'aa-rep') S.saisie.texte = ev.target.value; });
  document.addEventListener('submit', function (ev) {
    if (!S.ouvert || !ev.target.matches('.aa-c-f')) return; ev.preventDefault();
    var t = ev.target.texte.value.trim(), x = file()[0]; if (!t) { ev.target.texte.focus(); return; }
    if (x) envoyer(x, 'question « ' + x.titre + ' », réponse : ' + t);
  });
  document.addEventListener('visibilitychange', function () { if (S.ouvert && !S.saisie && !document.hidden && Date.now() - S.lu > RELIRE && !$('.aa-bat video')) { S.batsLu = 0; actualiser(); } });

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
    reinitialiser: function () { quitter(); S.doc = null; S.ouvertes = null; S.lu = 0; S.plusTard = []; S.saisie = null; S.repondues = {}; S.bats = null; S.ouverts = {}; S.urls = {}; Object.keys(S.films).forEach(function (n) { URL.revokeObjectURL(S.films[n]); }); S.films = {}; }   // déconnexion, « Voir comme » : aucun chiffre ne reste
  };
})();
