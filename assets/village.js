// FLORE QG · Le village (21/12/2026) : le Dashboard en village de la plaine de l'Ain, en 3D, sur toute la page.
// Un village-rue au pied de la Côtière : la grand-rue court du nord au sud en douce courbe, bordée de longues fermes au crépi
// passé (ocre, sable, beige), arcs de brique et volets fanés, granges à porte charretière et tuiles mécaniques, murets, portails,
// boîtes aux lettres, voitures garées et poteaux électriques en bois avec leurs fils. Au carrefour central, autour de sa croix, la marguerite.
// À l'ouest, la Côtière boisée monte au plateau de la Dombes, ses mas et son étang ; à l'est, les prés, les champs de colza, la forêt
// alluviale et l'Ain large et vert, ses grèves de galets blancs ; sur l'autre rive, passé la passerelle de la guinguette, le parc
// Ainterexpo (ses deux halls, le foyer, le parvis, le parking) ; au loin, la ligne bleue du Bugey. Au sud, passé le pont du ruisseau,
// le bourg voisin : son église, les ruines de son château. Au pied de la Côtière, un grand jardin : pergola couverte de glycine,
// piscine en haricot, pins parasols, cyprès, palmiers en pots, lauriers-roses et potager. Le printemps : vergers en fleurs.
// Chaque rubrique est un établissement du village, avec ses vrais chiffres en bulle (lus en base, jamais inventés).
// Clic : la caméra s'approche, une carte s'ouvre, « Entrer » mène à l'écran ou à la maquette (/village/<id>) ; le parc Ainterexpo
// bascule directement sur la sienne (BATS : bascule).
// Tout est construit en géométrie procédurale three.js : aucun modèle ni aucune texture téléchargés, les matières sont
// peintes en canvas ; les pièces sont fusionnées par matériau, arbres, haies, promeneurs et bêtes sont instanciés.
// Souris : glisser = se déplacer, clic droit glissé (ou Maj) = tourner, molette = zoomer. Téléphone : un doigt = tourner,
// deux doigts = zoomer et se déplacer. Sans WebGL : les mêmes établissements en cartes. Lecture seule : rien n'est écrit.
// Lumière : jour, soir ou nuit selon l'heure, ou au choix (bouton du moment, gardé le temps de la session).
(function () {
  'use strict';
  var api = window.FLORE_API;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var fmt = function (n) { return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(n || 0)); };
  var euros = function (n) { return fmt(n) + ' €'; };
  function moi() { return (window.QG && window.QG.moi) || {}; }
  function enDemo() { return !!moi().demo; }
  function jour(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dans(n) { var d = new Date(); d.setDate(d.getDate() + n); return jour(d); }
  function dateCourte(s) { return s ? new Date(String(s).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : ''; }
  function jMoins() { var f = new Date(2027, 3, 17), a = new Date(); a.setHours(0, 0, 0, 0); return Math.max(0, Math.round((f - a) / 864e5)); }

  var C = { herbe: '#BFE3A0', terre: '#C79E76', terre2: '#A9805C', chemin: '#F4E9D2', socle: '#EADFC8', blanc: '#FFFFFF', creme: '#FFF7EA',
    bleu: '#0F6395', bleuVif: '#3C86DA', ciel: '#9FD4F2', lime: '#DAEF52', rose: '#F6A9C6', orange: '#FFB65C', violet: '#B9A7F5',
    jaune: '#FFD95A', sombre: '#2B3046', gris: '#E8EEF6', arbre: '#7CC66E', arbre2: '#57A85D', sapin: '#3F8F5B', tronc: '#9A6B45', or: '#F4C542' };

  // Les établissements : rubrique, lien, couleur de la carte, bâtiment du village (lieu), place en mètres (nord = -z, est = +x),
  // orientation de la façade (ry) et angle de vue préféré quand on s'en approche (vue)
  var BATS = [
    { id: 'billetterie', nom: 'La billetterie', rub: 'Billets vendus', lien: '/compta/budget', acc: C.lime, lieu: 'la vieille ferme au guichet, au carrefour', x: -15, z: -17.5, ry: 0.675, vue: 0.98 },
    { id: 'banque', nom: 'La banque', rub: 'Compta et budget', lien: '/compta', acc: C.or, lieu: 'la maison de maître, son jardin et son cèdre', x: 20, z: -52, ry: -Math.PI / 2, vue: -1.22 },
    { id: 'partenaires', nom: 'La maison des partenaires', rub: 'Partenaires', lien: '/partenaires', acc: C.rose, lieu: 'la grande ferme à galerie et sa treille', x: 17, z: -26, ry: 0, vue: 0.35 },
    { id: 'presse', nom: 'Le kiosque presse', rub: 'Relations presse', lien: '/presse', acc: C.bleuVif, lieu: 'la maison de la presse, au carrefour', x: 10, z: 14, ry: -2.52, vue: -2.2 },
    { id: 'mairie', nom: 'La maison', rub: 'Tableau de bord et actions', lien: '/tableau', acc: C.lime, lieu: 'la maison, sa terrasse sous la glycine, la piscine et le pré des vaches', x: -11.5, z: -34, ry: Math.PI / 2, vue: 1.22 },
    // Les exposants : le parc Ainterexpo, sur l'autre rive de l'Ain (Morgan, 21/12/2026). Un clic bascule tout de suite sur sa page,
    // la maquette complète des halls (/village/hall), sans carte entre les deux. x, z et ry restent ceux de la vieille halle du village,
    // gardée en décor à sa place : le tirage du village n'en dépend pas. Le parc fixe hx, hz, hs, haut et vue à sa construction.
    { id: 'hall', nom: 'Le parc Ainterexpo', rub: 'Exposants', lien: '/exposants', acc: C.bleu, lieu: 'le parc des expositions, sur l\'autre rive de l\'Ain', x: 12, z: 78, ry: -Math.PI / 2, vue: -1.22, bascule: true,
      liens: [['/exposants', 'Liste des exposants'], ['/options', 'Options'], ['/questions', 'Questions'], ['/exploitation', 'Plan de masse']] },
    { id: 'scene', nom: 'La scène', rub: 'Artistes', lien: '/artistes', acc: C.violet, lieu: 'le kiosque à musique du pré', x: 25, z: 32, ry: -Math.PI / 2, vue: -1.22 },
    { id: 'benevoles', nom: 'La cabane des bénévoles', rub: 'Bénévoles et équipes', lien: '/benevoles', acc: C.lime, lieu: 'la cabane des jardins partagés', x: -14, z: 70, ry: Math.PI / 2, vue: 1.22 },
    { id: 'usine', nom: 'L\'usine des automates', rub: 'Ce que les robots font tout seuls', lien: null, acc: C.orange, lieu: 'le moulin du ruisseau, sa roue tourne toute seule', x: -38.5, z: 38, ry: 1.23, vue: 0.5 },
    { id: 'calendrier', nom: 'Le calendrier', rub: 'Échéances à venir', lien: '/tableau', acc: C.bleuVif, lieu: 'l\'église et l\'horloge du clocher', x: -15, z: -64, ry: Math.PI / 2, vue: 1.22 },
    { id: 'poste', nom: 'La poste', rub: 'Demandes d\'accès', lien: '/demandes', acc: C.jaune, lieu: 'le bureau de poste et sa boîte jaune', x: -11.5, z: 30.5, ry: Math.PI / 2, vue: 1.22 }
  ];
  function bat(id) { return BATS.find(function (b) { return b.id === id; }); }
  function court(b) { var s = b.nom.replace(/^(La |Le |L')/, ''); return s.charAt(0).toUpperCase() + s.slice(1); }

  // ------------------------------------------------------------ Chiffres (lus en base, jamais inventés)
  // Chiffres fictifs du mode démonstration (jamais de vraie donnée dans ce dépôt public)
  function demoChiffres() {
    return {
      billetterie: { v: '1 200', l: 'billets', lignes: [['1 200', 'billets vendus'], ['Encore 300', 'pour le palier « 1 500 »']] },
      banque: { v: '10 000 €', l: 'en banque', lignes: [['10 000 €', 'en banque'], ['20 000 €', 'encaissés'], ['40 000 €', 'de billets pour l\'équilibre']] },
      partenaires: { v: '4', l: 'signés', lignes: [['4', 'partenaires signés'], ['4', 'annoncés sur le site']] },
      presse: { v: '40', l: 'médias contactés', lignes: [['40', 'médias contactés sur 150'], ['5', 'en discussion']] },
      mairie: { v: '3', l: 'actions du jour', alerte: 2, lignes: [['2', 'actions en retard'], ['1', 'pour aujourd\'hui'], ['4', 'cette semaine']] },
      hall: { v: '20', l: 'exposants', alerte: 3, lignes: [['20', 'exposants avec un accès'], ['0', 'place payée'], ['3', 'demandes à traiter']] },
      scene: { v: '3', l: 'artistes', lignes: [['3', 'artistes confirmés'], ['3', 'annoncés']] },
      benevoles: { v: '10', l: 'bénévoles', alerte: 1, lignes: [['10', 'bénévoles acceptés'], ['1', 'candidature à traiter']] },
      usine: { v: '8', l: 'mails partis', lignes: [['8', 'mails envoyés par le Mac en 7 jours'], ['0', 'en attente d\'envoi']] },
      calendrier: { v: '21 déc.', l: 'prochaine échéance', lignes: [['21 déc.', 'Échéance de démonstration'], ['22 déc.', 'Autre échéance']] },
      poste: { v: '3', l: 'demandes', alerte: 3, lignes: [['3', 'demandes d\'accès à traiter']] },
      vendus: 1200
    };
  }
  async function lireChiffres() {
    if (enDemo()) return demoChiffres();
    var c = api.client, D = {}, ok = function (r) { return r && !r.error ? (r.data || []) : null; };
    var r = await Promise.all([
      c.from('exposants').select('acces_ouvert,place_confirmee_le,fiche_test'),
      c.from('demandes_acces').select('espace,statut').eq('statut', 'nouvelle'),
      c.from('partenaires').select('statut,annonce_publique'),
      c.from('presse_medias').select('statut'),
      c.from('actions').select('titre,echeance').is('fait_le', null).is('supprime_le', null).not('echeance', 'is', null).order('echeance').limit(400),
      c.from('artistes').select('statut,annonce_publique'),
      c.from('personnes').select('statut').eq('type', 'benevole').limit(5000),
      c.from('mails_sortants').select('statut,envoye_le').gte('cree_le', new Date(Date.now() - 7 * 864e5).toISOString()).limit(2000),
      window.QG_BUDGET && window.QG_BUDGET.synthese ? window.QG_BUDGET.synthese().catch(function () { return null; }) : Promise.resolve(null),
      window.QG_DEMANDES && window.QG_DEMANDES.demarrer ? window.QG_DEMANDES.demarrer() : Promise.resolve(null)
    ].map(function (p) { return Promise.resolve(p).catch(function () { return null; }); }));
    var ex = ok(r[0]), dem = ok(r[1]), pa = ok(r[2]), pr = ok(r[3]), ac = ok(r[4]), ar = ok(r[5]), be = ok(r[6]), ms = ok(r[7]), B = r[8];
    if (B) {
      var pl = (B.paliers || []).filter(function (x) { return x.n > B.vendus; })[0];
      D.billetterie = { v: fmt(B.vendus), l: 'billets', lignes: [[fmt(B.vendus), 'billets vendus' + (B.majVentes ? ' au ' + B.majVentes : '')]].concat(pl ? [['Encore ' + fmt(pl.n - B.vendus), 'pour le palier « ' + pl.titre + ' »']] : []) };
      D.banque = { v: euros(B.banque), l: 'en banque', lignes: [[euros(B.banque), 'en banque' + (B.banqueLe ? ' au ' + dateCourte(B.banqueLe) : '')], [euros(B.encaisse), 'encaissés']]
        .concat(B.pointMort && B.pointMort.reste > 0 ? [[euros(B.pointMort.reste), 'de billets pour l\'équilibre']] : B.pointMort ? [['Atteint', 'le festival est payé']] : []) };
      D.vendus = B.vendus;
    }
    if (ex) {
      var reel = ex.filter(function (e) { return !e.fiche_test; }), acc = reel.filter(function (e) { return e.acces_ouvert; }).length;
      var pay = reel.filter(function (e) { return e.place_confirmee_le; }).length, dex = dem ? dem.filter(function (d) { return d.espace === 'exposant'; }).length : 0;
      D.hall = { v: fmt(acc), l: 'exposants', alerte: dex, lignes: [[fmt(acc), 'exposants avec un accès'], [fmt(pay), pay > 1 ? 'places payées' : 'place payée']].concat(dex ? [[fmt(dex), dex > 1 ? 'demandes à traiter' : 'demande à traiter']] : []) };
    }
    // La poste compte comme la pastille du menu (20/12/2026) : toutes les demandes à traiter, pas seulement la table demandes_acces
    var nDem = window.QG_DEMANDES && window.QG_DEMANDES.aTraiter ? window.QG_DEMANDES.aTraiter().length : dem ? dem.length : null;
    if (nDem !== null) D.poste = { v: fmt(nDem), l: nDem > 1 ? 'demandes' : 'demande', alerte: nDem, lignes: [[fmt(nDem), nDem > 1 ? 'demandes d\'accès à traiter' : 'demande d\'accès à traiter']] };
    if (pa) {
      var sg = pa.filter(function (p) { return p.statut === 'signe'; }).length, an = pa.filter(function (p) { return p.annonce_publique; }).length;
      D.partenaires = { v: fmt(sg), l: 'signés', lignes: [[fmt(sg), 'partenaires signés'], [fmt(an), 'annoncés sur le site']] };
    }
    if (pr) {
      var vis = pr.filter(function (m) { return m.statut !== 'sans_suite'; }), ct = vis.filter(function (m) { return m.statut !== 'a_contacter'; }).length;
      var ch = pr.filter(function (m) { return m.statut === 'en_discussion' || m.statut === 'interesse'; }).length;
      D.presse = { v: fmt(ct), l: 'médias contactés', lignes: [[fmt(ct), 'médias contactés sur ' + fmt(vis.length)], [fmt(ch), 'en discussion']] };
    }
    if (ac) {
      var a0 = jour(), a7 = dans(7), ret = ac.filter(function (x) { return x.echeance < a0; }), auj = ac.filter(function (x) { return x.echeance === a0; });
      var sem = ac.filter(function (x) { return x.echeance > a0 && x.echeance <= a7; });
      // Jamais de bulle à zéro (Morgan, 20/12) : sans action du jour, la maison montre la semaine
      var nj = ret.length + auj.length;
      D.mairie = { v: fmt(nj || sem.length), l: nj ? 'actions du jour' : (sem.length > 1 ? 'actions cette semaine' : 'action cette semaine'), alerte: ret.length, lignes: [[fmt(ret.length), 'actions en retard'], [fmt(auj.length), 'pour aujourd\'hui'], [fmt(sem.length), 'cette semaine']] };
      var vn = ac.filter(function (x) { return x.echeance >= a0; }).slice(0, 3);
      D.calendrier = vn.length ? { v: dateCourte(vn[0].echeance), l: 'prochaine échéance', lignes: vn.map(function (x) { return [dateCourte(x.echeance), x.titre]; }) }
        : { v: 'Libre', l: 'aucune échéance', lignes: [['Rien', 'de daté à venir']] };
    }
    if (ar) {
      var act = ar.filter(function (a) { return a.statut !== 'annule'; }), cf = act.filter(function (a) { return a.statut === 'confirme' || a.statut === 'contrat_signe'; }).length;
      D.scene = { v: fmt(cf), l: 'artistes', lignes: [[fmt(cf), 'artistes confirmés'], [fmt(act.filter(function (a) { return a.annonce_publique; }).length), 'annoncés']] };
    }
    if (be) {
      var ok2 = be.filter(function (p) { return p.statut === 'accepte'; }).length, nv = be.filter(function (p) { return p.statut === 'candidat'; }).length;
      D.benevoles = { v: fmt(ok2), l: 'bénévoles', alerte: nv, lignes: [[fmt(ok2), 'bénévoles acceptés'], [fmt(nv), nv > 1 ? 'candidatures à traiter' : 'candidature à traiter']] };
    }
    if (ms) {
      var pt = ms.filter(function (m) { return m.envoye_le; }).length, at = ms.filter(function (m) { return !m.envoye_le && !m.erreur && m.statut !== 'annule'; }).length;
      D.usine = { v: fmt(pt), l: pt > 1 ? 'mails partis' : 'mail parti', alerte: ms.filter(function (m) { return m.erreur; }).length, lignes: [[fmt(pt), 'mails envoyés par le Mac en 7 jours'], [fmt(at), 'en attente d\'envoi']] };
    }
    return D;
  }

  // ------------------------------------------------------------ Écran : la scène occupe toute la zone de contenu, les infos flottent par-dessus
  var S = { ouverte: false, monde: null, D: {}, sel: null };
  function heure() { var h = new Date().getHours(); return h >= 7 && h < 17 ? 'jour' : h >= 17 && h < 20 ? 'soir' : 'nuit'; }
  var MOMENTS = ['jour', 'soir', 'nuit'], NOM_MOMENT = { jour: 'Jour', soir: 'Soir', nuit: 'Nuit' };
  function momentVoulu() { var m = null; try { m = sessionStorage.getItem('flore-village-moment'); } catch (e) { /* stockage fermé */ } return MOMENTS.indexOf(m) >= 0 ? m : heure(); }
  function nbPromeneurs() { return S.D.vendus ? Math.max(1, Math.min(40, Math.round(S.D.vendus / 50))) : 0; }
  function ecran() {
    var v = $('#vue'), m = momentVoulu(), tactile = matchMedia('(pointer: coarse)').matches;
    v.innerHTML = '<div class="vl-vue vl-' + m + '">' +
      '<div class="vl-scene" id="vl-scene"><div class="vl-charge"><span>Le village se construit…</span></div><div class="vl-bulles" id="vl-bulles"></div>' +
        '<aside class="vl-panneau" id="vl-panneau" aria-live="polite" hidden></aside></div>' +
      '<header class="vl-tete"><h1>Le village FLORE</h1><p class="vl-j"><b>J-' + jMoins() + '</b> avant le 17 avril</p>' +
        '<p class="vl-aide">' + (tactile ? 'Un doigt pour tourner, deux pour zoomer' : 'Glisser pour se déplacer · clic droit pour tourner · molette pour zoomer') + '</p>' +
        '<p class="vl-legende" id="vl-legende"></p></header>' +
      '<div class="vl-cmd" role="group" aria-label="Caméra et lumière">' +
        '<button type="button" data-vl="moment" class="vl-moment" title="Changer la lumière (jour, soir, nuit)">' + NOM_MOMENT[m] + '</button>' +
        '<button type="button" data-vl="g" aria-label="Tourner à gauche" title="Tourner à gauche">↺</button>' +
        '<button type="button" data-vl="d" aria-label="Tourner à droite" title="Tourner à droite">↻</button>' +
        '<button type="button" data-vl="moins" class="vl-zoom" aria-label="Dézoomer" title="Dézoomer">−</button>' +
        '<button type="button" data-vl="plus" class="vl-zoom" aria-label="Zoomer" title="Zoomer">+</button>' +
        '<button type="button" data-vl="centre" class="vl-centre">Recentrer</button></div>' +
      '<nav class="vl-liste" aria-label="Aller à un établissement">' + BATS.map(function (b) {
        return '<button type="button" data-vl-bat="' + b.id + '"><i style="background:' + b.acc + '"></i>' + esc(court(b)) + '<em data-vl-pastille="' + b.id + '" hidden></em></button>';
      }).join('') + '</nav></div>';
  }
  function bullesHTML() {
    var z = $('#vl-bulles');
    if (z) z.innerHTML = BATS.map(function (b) {
      var d = S.D[b.id];
      return '<button type="button" class="vl-bulle' + (b.id === S.sel ? ' actif' : '') + '" data-vl-bat="' + b.id + '" style="--acc:' + b.acc + '"><small>' + esc(court(b)) + '</small>' +
        '<span class="vl-v"><b>' + esc(d ? d.v : '…') + '</b>' + (d && d.l ? '<span class="vl-u">' + esc(d.l) + '</span>' : '') + '</span>' +
        (d && d.alerte ? '<i class="vl-alerte" title="À traiter">' + fmt(d.alerte) + '</i>' : '') + '<i class="vl-tige" aria-hidden="true"></i></button>';
    }).join('');
    BATS.forEach(function (b) {
      var d = S.D[b.id], p = $('[data-vl-pastille="' + b.id + '"]');
      if (p) { p.hidden = !(d && d.alerte); p.textContent = d && d.alerte ? fmt(d.alerte) : ''; }
    });
    var lg = $('#vl-legende');
    if (lg) lg.textContent = nbPromeneurs() ? 'Le long de la rue du village, chaque promeneur = 50 billets vendus.' : '';
  }
  function panneau(id) {
    var b = bat(id), d = S.D[id], p = $('#vl-panneau');
    if (!p) return;
    if (!b) { p.hidden = true; p.innerHTML = ''; return; }
    p.style.setProperty('--acc', b.acc);
    p.innerHTML = '<button type="button" class="vl-fermer" data-vl="fermer" aria-label="Fermer">×</button>' +
      '<span class="vl-p-rub">' + esc(b.rub) + '</span><h2>' + esc(b.nom) + '</h2>' +
      '<p class="vl-p-lieu">Au village : ' + esc(b.lieu) + '</p>' +
      (d ? '<ul class="vl-p-l">' + d.lignes.map(function (l) { return '<li><b>' + esc(l[0]) + '</b><span>' + esc(l[1]) + '</span></li>'; }).join('') + '</ul>'
        : '<p class="vl-p-vide">Chiffres indisponibles pour votre accès.</p>') +
      (OBJETS[id] ? '<a class="ui-btn ui-btn-principal vl-entrer" href="/village/' + id + '">Entrer</a>' + (b.lien ? '<a class="vl-p-lien" href="' + b.lien + '">Écran détaillé</a>' : '')
        : b.lien ? '<a class="ui-btn ui-btn-principal vl-entrer" href="' + b.lien + '">Entrer</a>' : '');
    p.hidden = false;
  }
  // Un établissement à bascule (le parc Ainterexpo) : la caméra file vers lui, puis sa page s'ouvre, sans carte entre les deux
  function basculer(id) {
    clearTimeout(S.tBascule);
    S.sel = null; panneau(null);
    document.querySelectorAll('.vl-bulle.actif, .vl-liste .actif').forEach(function (x) { x.classList.remove('actif'); });
    if (S.monde) S.monde.choisir(id, true);
    var vite = !S.monde || matchMedia('(prefers-reduced-motion: reduce)').matches;
    S.tBascule = setTimeout(function () {
      S.tBascule = 0; if (!S.ouverte) return;
      if (window.FLORE_ROUTE) window.FLORE_ROUTE.aller('/village/' + id); else ouvrirObjet(id);
    }, vite ? 0 : 650);
  }
  function choisir(id) {
    var bb = id && bat(id);
    if (bb && bb.bascule && OBJETS[id]) { basculer(id); return; }
    clearTimeout(S.tBascule); S.tBascule = 0;
    S.sel = id || null;
    panneau(S.sel);
    document.querySelectorAll('.vl-bulle').forEach(function (x) { x.classList.toggle('actif', x.getAttribute('data-vl-bat') === S.sel); });
    document.querySelectorAll('.vl-liste [data-vl-bat]').forEach(function (x) { x.classList.toggle('actif', x.getAttribute('data-vl-bat') === S.sel); });
    if (S.monde) S.monde.choisir(S.sel);
  }

  // Sans WebGL : les mêmes établissements en cartes
  function cartes() {
    var sc = $('#vl-scene'); if (!sc) return;
    var v = $('.vl-vue'); if (v) v.classList.add('vl-plat');
    sc.classList.add('vl-sans-3d');
    sc.innerHTML = '<div class="vl-cartes">' + BATS.map(function (b) {
      var d = S.D[b.id];
      return '<a class="vl-carte" href="' + (OBJETS[b.id] ? '/village/' + b.id : b.lien || '/village') + '" style="--acc:' + b.acc + '"><span>' + esc(b.nom) + '</span><b>' + esc(d ? d.v : '…') + '</b><small>' + esc(d ? d.l : b.rub) + '</small><em>' + esc(b.lieu) + '</em></a>';
    }).join('') + '</div>';
  }

  // ------------------------------------------------------------ Le monde en 3D
  async function construire(el, bullesEl) {
    var THREE = await import('three');
    var BGU = await import('three/addons/utils/BufferGeometryUtils.js');
    try { await Promise.race([document.fonts.load('700 64px Inter'), new Promise(function (ok) { setTimeout(ok, 1500); })]); } catch (e) { /* police de secours */ }
    var W = el.clientWidth || 800, H = el.clientHeight || 600;
    var tactile = matchMedia('(pointer: coarse)').matches, leger = tactile || W * H < 420000;
    var calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var rd = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    var dprMax = Math.min(leger ? 1.75 : 2, window.devicePixelRatio || 1), dpr = dprMax;
    rd.setPixelRatio(dpr); rd.setSize(W, H, false);
    rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.PCFSoftShadowMap;
    rd.toneMapping = THREE.NeutralToneMapping; rd.toneMappingExposure = 1;
    rd.domElement.className = 'vl-canvas';
    el.insertBefore(rd.domElement, el.firstChild);
    var sc = new THREE.Scene();
    var cam = new THREE.PerspectiveCamera(36, W / H, 1.5, 2600);
    var ANISO = Math.min(8, rd.capabilities.getMaxAnisotropy());
    var U = { temps: { value: 0 } };
    var PI = Math.PI, TAU = PI * 2;
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

    // ---------------------------------------------------------------- Hasard reproductible et bruit
    var graine = 20261220;
    function rnd() { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; }
    function entre(a, b) { return a + (b - a) * rnd(); }
    function choix(t) { return t[Math.floor(rnd() * t.length) % t.length]; }
    function h2(x, y) { var s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
    function vn(x, y) {
      var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      var a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
    function n3(x, y, z) { return (vn(x + z * 1.7, y - z * 0.3) + vn(y + x * 0.6 + 3.1, z + 5.2) + vn(z - y * 1.3 + 7.7, x + 1.9)) / 3; }

    // ---------------------------------------------------------------- Matières peintes en canvas (le grain, la terre, la chaux)
    function toile(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
    function texture(c, rep, srgb) {
      var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO;
      if (srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
      if (rep) { if (rep.length) t.repeat.set(rep[0], rep[1]); else t.repeat.set(rep, rep); }
      return t;
    }
    function nuance(hex, k) {
      var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
      var f = function (c) { return Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k))); };
      return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
    }
    function rond(x, cx, cy, r) { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }
    function grains(x, n, w, h, tons, rmin, rmax) { for (var i = 0; i < n; i++) { x.fillStyle = tons[i % tons.length]; rond(x, rnd() * w, rnd() * h, rmin + rnd() * (rmax - rmin)); } }
    // Pisé : 512 px = 4 m. Banchées de 80 cm, couches damées, cordons de chaux, joints obliques décalés d'un lit à l'autre
    function peindrePise() {
      var c = toile(512), x = c.getContext('2d'), hb = 512 / 5, lits = ['#C8A07A', '#CFAA83', '#BF9871', '#CBA47E', '#C39C76'];
      for (var i = 0; i < 5; i++) {
        var y0 = i * hb;
        x.fillStyle = lits[i]; x.fillRect(0, y0, 512, hb + 1);
        for (var j = 1; j < 7; j++) {
          var yy = y0 + j * hb / 7 + (rnd() - 0.5) * 3;
          x.fillStyle = 'rgba(96,66,40,' + (0.05 + rnd() * 0.08).toFixed(3) + ')'; x.fillRect(0, yy, 512, 1.2 + rnd());
          x.fillStyle = 'rgba(255,244,222,.07)'; x.fillRect(0, yy + 2, 512, 2);
        }
        x.fillStyle = 'rgba(238,229,210,.92)'; x.fillRect(0, y0, 512, 3.4); x.fillStyle = 'rgba(110,86,60,.28)'; x.fillRect(0, y0 + 3.4, 512, 1.3);
        var off = (i % 2) * 128 + 50 + rnd() * 20;
        for (var k = 0; k < 2; k++) [off + k * 256 - 512, off + k * 256, off + k * 256 + 512].forEach(function (q) {
          x.strokeStyle = 'rgba(236,226,205,.85)'; x.lineWidth = 3; x.beginPath(); x.moveTo(q, y0 + 2); x.lineTo(q + 22, y0 + hb); x.stroke();
          x.strokeStyle = 'rgba(110,80,55,.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(q + 2.5, y0 + 2); x.lineTo(q + 24.5, y0 + hb); x.stroke();
        });
      }
      grains(x, 15000, 512, 512, ['rgba(110,80,52,.35)', 'rgba(244,230,206,.35)', 'rgba(150,140,128,.55)', 'rgba(86,64,44,.3)', 'rgba(200,170,130,.5)'], 0.5, 1.6);
      grains(x, 700, 512, 512, ['rgba(140,128,112,.6)', 'rgba(210,200,180,.6)', 'rgba(110,90,70,.5)'], 1.6, 3.4);
      for (var s = 0; s < 18; s++) { x.fillStyle = 'rgba(70,48,30,.045)'; x.fillRect(rnd() * 512, 0, 4 + rnd() * 26, 512); }
      return c;
    }
    // Enduit à la chaux : 512 px = 4 m, marbrures, grain, quelques éclats qui laissent voir la terre
    function peindreEnduit() {
      var c = toile(512), x = c.getContext('2d');
      x.fillStyle = '#F4EEE2'; x.fillRect(0, 0, 512, 512);
      for (var i = 0; i < 220; i++) {
        var r = 10 + rnd() * 60, px = rnd() * 512, py = rnd() * 512, a = (0.03 + rnd() * 0.05).toFixed(3), col = rnd() < 0.55 ? '120,100,70' : '255,255,250';
        for (var ox = -512; ox <= 512; ox += 512) for (var oy = -512; oy <= 512; oy += 512) {
          var g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); g.addColorStop(0, 'rgba(' + col + ',' + a + ')'); g.addColorStop(1, 'rgba(' + col + ',0)');
          x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, 2 * r, 2 * r);
        }
      }
      grains(x, 9000, 512, 512, ['rgba(90,75,55,.16)', 'rgba(255,255,255,.28)'], 0.5, 1.1);
      for (var e = 0; e < 4; e++) {
        var ex = 20 + rnd() * 420, ey = 330 + rnd() * 150, ew = 26 + rnd() * 50, eh = 12 + rnd() * 20;
        x.fillStyle = '#C9A47E'; x.beginPath(); x.moveTo(ex, ey);
        for (var k = 1; k < 9; k++) { var t = k / 9 * TAU; x.lineTo(ex + ew / 2 + Math.cos(t) * ew / 2 * (0.7 + rnd() * 0.4), ey + Math.sin(t) * eh / 2 * (0.7 + rnd() * 0.4)); }
        x.fill(); x.fillStyle = 'rgba(238,229,210,.8)'; x.fillRect(ex + ew * 0.1, ey - 2, ew * 0.8, 2);
      }
      x.strokeStyle = 'rgba(90,75,55,.22)'; x.lineWidth = 0.8;
      for (var f = 0; f < 6; f++) { var fx = rnd() * 512, fy = rnd() * 512; x.beginPath(); x.moveTo(fx, fy); for (var s2 = 0; s2 < 6; s2++) { fx += (rnd() - 0.5) * 14; fy += 6 + rnd() * 8; x.lineTo(fx, fy); } x.stroke(); }
      return c;
    }
    // Pierre de taille (calcaire du Bugey) : 512 px = 2 m
    function peindrePierre() {
      var c = toile(512), x = c.getContext('2d'), rangs = [96, 80, 112, 88, 136], y = 0, tons = ['#D9CDB5', '#CFC2A8', '#E2D7C2', '#C8BBA0', '#D4C6AC', '#DDD2BE'];
      x.fillStyle = '#B5AA96'; x.fillRect(0, 0, 512, 512);
      rangs.forEach(function (h) {
        var xx = -rnd() * 120;
        while (xx < 512) {
          var w = 100 + rnd() * 140, t = tons[Math.floor(rnd() * tons.length)];
          [xx, xx + 512, xx - 512].forEach(function (q) {
            var g = x.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, nuance(t, 0.08)); g.addColorStop(1, nuance(t, -0.08));
            x.fillStyle = g; x.fillRect(q + 2, y + 2, w - 4, h - 4);
          });
          xx += w;
        }
        y += h;
      });
      grains(x, 9000, 512, 512, ['rgba(90,80,60,.2)', 'rgba(255,250,240,.25)', 'rgba(140,120,90,.2)'], 0.5, 1.3);
      return c;
    }
    // Galets roulés de la rivière d'Ain, en arêtes de poisson : 256 px = 1 m (+ relief)
    function peindreGalets() {
      var c = toile(256), x = c.getContext('2d'), b = toile(256), y = b.getContext('2d');
      x.fillStyle = '#B9AA8F'; x.fillRect(0, 0, 256, 256); y.fillStyle = '#383838'; y.fillRect(0, 0, 256, 256);
      grains(x, 2500, 256, 256, ['rgba(90,80,60,.25)', 'rgba(240,230,210,.3)'], 0.5, 1);
      var tons = ['#8F8A80', '#A49C8E', '#7C7973', '#B7AC98', '#9B8D78', '#6F6D6A', '#C3B9A6', '#A3907A', '#8A8F93'];
      function galet(cx, cy, rx, ry, a, t) {
        x.save(); x.translate(cx, cy); x.rotate(a);
        var g = x.createRadialGradient(-rx * 0.3, -ry * 0.4, 1, 0, 0, rx); g.addColorStop(0, nuance(t, 0.28)); g.addColorStop(0.6, t); g.addColorStop(1, nuance(t, -0.38));
        x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, TAU); x.fill(); x.restore();
        y.save(); y.translate(cx, cy); y.rotate(a);
        var gb = y.createRadialGradient(0, 0, 1, 0, 0, rx); gb.addColorStop(0, '#FFFFFF'); gb.addColorStop(1, '#505050');
        y.fillStyle = gb; y.beginPath(); y.ellipse(0, 0, rx, ry, 0, 0, TAU); y.fill(); y.restore();
      }
      for (var r = 0; r < 8; r++) for (var k = -1; k < 15; k++) {
        var cx = k * 18 + (r % 2) * 9 + rnd() * 4, cy = r * 32 + 16 + (rnd() - 0.5) * 3, rx = 10.5 + rnd() * 4, ry = 5 + rnd() * 2.2;
        var a = (r % 2 ? 1 : -1) * (0.75 + (rnd() - 0.5) * 0.3), t = tons[Math.floor(rnd() * tons.length)];
        for (var ox = -256; ox <= 256; ox += 256) for (var oy = -256; oy <= 256; oy += 256) galet(cx + ox, cy + oy, rx, ry, a, t);
      }
      return [c, b];
    }
    // Tuiles creuses rouge orangé : 512 px = 2 m, 10 rangs de 20 cm (courant et couvert), mousses et lichens (+ relief)
    function peindreTuiles() {
      var c = toile(512), x = c.getContext('2d'), b = toile(512), y = b.getContext('2d'), nc = 10, nr = 8, cw = 512 / nc, rh = 512 / nr;
      var pal = ['#B6532E', '#C05E35', '#AA4B2A', '#C96A3D', '#B25830', '#9E4628', '#C4653F', '#CF7749', '#A85434', '#BA6038'];
      x.fillStyle = '#4E2A1C'; x.fillRect(0, 0, 512, 512); y.fillStyle = '#000'; y.fillRect(0, 0, 512, 512);
      function trap(ctx, x0, y0, w, h) { var k = w * 0.07; ctx.beginPath(); ctx.moveTo(x0 + k, y0); ctx.lineTo(x0 + w - k, y0); ctx.lineTo(x0 + w, y0 + h); ctx.lineTo(x0, y0 + h); ctx.closePath(); ctx.fill(); }
      for (var pass = 0; pass < 2; pass++) for (var i = pass; i < nc; i += 2) for (var j = -1; j < nr; j++) {
        var col = pal[Math.floor(rnd() * pal.length)]; if (rnd() < 0.07) col = '#8B5A3E'; if (rnd() < 0.05) col = '#7E705A';
        var dessus = pass === 1, wd = cw * (dessus ? 1.36 : 1), y0 = j * rh + (dessus ? rh * 0.5 : 0), lichen = rnd() < 0.2, lx = rnd(), ly = rnd(), lr = 1.5 + rnd() * 3.5;
        var xs = [i * cw - (dessus ? cw * 0.18 : 0)]; if (dessus && i === nc - 1) xs.push(xs[0] - 512);
        xs.forEach(function (x0) {
          var g = x.createLinearGradient(x0, 0, x0 + wd, 0);
          if (dessus) { g.addColorStop(0, nuance(col, -0.5)); g.addColorStop(0.3, nuance(col, 0.1)); g.addColorStop(0.5, nuance(col, 0.17)); g.addColorStop(0.78, nuance(col, -0.08)); g.addColorStop(1, nuance(col, -0.55)); }
          else { g.addColorStop(0, nuance(col, -0.05)); g.addColorStop(0.5, nuance(col, -0.34)); g.addColorStop(1, nuance(col, -0.05)); }
          x.fillStyle = g; trap(x, x0, y0, wd, rh * 1.04);
          x.fillStyle = 'rgba(40,18,10,.5)'; x.fillRect(x0 + 2, y0 + rh * 1.04 - 3, wd - 4, 3);
          for (var s = 0; s < 22; s++) { x.fillStyle = s % 2 ? 'rgba(60,30,20,.18)' : 'rgba(255,220,190,.12)'; x.fillRect(x0 + h2(i + s, j) * wd, y0 + h2(j + s, i) * rh, 1.5, 1.5); }
          if (lichen) { x.fillStyle = 'rgba(198,190,128,.55)'; rond(x, x0 + lx * wd, y0 + ly * rh, lr); x.fillStyle = 'rgba(120,130,80,.4)'; rond(x, x0 + lx * wd + 2, y0 + ly * rh + 1, lr * 0.6); }
          var gb = y.createLinearGradient(x0, 0, x0 + wd, 0);
          if (dessus) { gb.addColorStop(0, '#303030'); gb.addColorStop(0.5, '#FFFFFF'); gb.addColorStop(1, '#303030'); } else { gb.addColorStop(0, '#707070'); gb.addColorStop(0.5, '#101010'); gb.addColorStop(1, '#707070'); }
          y.fillStyle = gb; trap(y, x0, y0, wd, rh * 1.04);
        });
      }
      return [c, b];
    }
    // Planches de bois (claires, teintées par le matériau) : 256 px = 1 m
    function peindrePlanches() {
      var c = toile(256), x = c.getContext('2d'), n = 7, w = 256 / n;
      for (var i = 0; i < n; i++) {
        var v = 196 + rnd() * 44; x.fillStyle = 'rgb(' + Math.round(v) + ',' + Math.round(v - 6) + ',' + Math.round(v - 14) + ')'; x.fillRect(i * w, 0, w, 256);
        for (var k = 0; k < 9; k++) {
          x.strokeStyle = 'rgba(80,60,40,' + (0.08 + rnd() * 0.12).toFixed(2) + ')'; x.lineWidth = 0.6 + rnd(); x.beginPath();
          var gx = i * w + rnd() * w; x.moveTo(gx, 0); for (var yy = 0; yy <= 256; yy += 16) x.lineTo(gx + Math.sin(yy * 0.05 + k) * 1.5, yy); x.stroke();
        }
        if (rnd() < 0.5) { x.fillStyle = 'rgba(70,50,30,.35)'; x.beginPath(); x.ellipse(i * w + w / 2, rnd() * 256, 2.5, 4, 0, 0, TAU); x.fill(); }
        x.fillStyle = 'rgba(30,20,12,.55)'; x.fillRect(i * w, 0, 1.6, 256);
      }
      return c;
    }
    // Ardoises en écailles (flèche du clocher) : 256 px = 2 m
    function peindreArdoise() {
      var c = toile(256), x = c.getContext('2d');
      x.fillStyle = '#3E4650'; x.fillRect(0, 0, 256, 256);
      for (var j = -1; j < 17; j++) for (var i = -1; i < 17; i++) {
        var cx = i * 16 + (j % 2 ? 8 : 0), cy = j * 16, t = choix(['#59626E', '#4D5560', '#646D78', '#535C67', '#6B7380']);
        x.fillStyle = t; x.beginPath(); x.moveTo(cx - 8, cy); x.lineTo(cx + 8, cy); x.lineTo(cx + 8, cy + 10); x.arc(cx, cy + 10, 8, 0, PI); x.closePath(); x.fill();
        x.strokeStyle = 'rgba(20,24,30,.5)'; x.lineWidth = 1; x.stroke();
      }
      return c;
    }
    // Tôle ondulée un peu rouillée (cabane) : 256 px = 2 m
    function peindreTole() {
      var c = toile(256), x = c.getContext('2d');
      for (var i = 0; i < 32; i++) { var g = x.createLinearGradient(i * 8, 0, i * 8 + 8, 0); g.addColorStop(0, '#7E8487'); g.addColorStop(0.5, '#B9BEC0'); g.addColorStop(1, '#7E8487'); x.fillStyle = g; x.fillRect(i * 8, 0, 8, 256); }
      for (var r = 0; r < 40; r++) { var gx = rnd() * 256, gy = rnd() * 256, rr = 4 + rnd() * 18, g2 = x.createRadialGradient(gx, gy, 0, gx, gy, rr); g2.addColorStop(0, 'rgba(150,80,40,.55)'); g2.addColorStop(1, 'rgba(150,80,40,0)'); x.fillStyle = g2; x.fillRect(gx - rr, gy - rr, rr * 2, rr * 2); }
      return c;
    }
    // Écorce de platane, en plaques : 256 px = 1 m
    function peindreEcorce() {
      var c = toile(256), x = c.getContext('2d');
      x.fillStyle = '#A7A086'; x.fillRect(0, 0, 256, 256);
      for (var i = 0; i < 90; i++) {
        var px = rnd() * 256, py = rnd() * 256, rx = 8 + rnd() * 26, ry = 6 + rnd() * 18, t = choix(['#D9D3B6', '#8E8B6B', '#BAB38E', '#C8C2A4', '#9C9677', '#E3DEC6']), ang = rnd() * PI;
        for (var ox = -256; ox <= 256; ox += 256) for (var oy = -256; oy <= 256; oy += 256) { x.fillStyle = t; x.beginPath(); x.ellipse(px + ox, py + oy, rx, ry, ang, 0, TAU); x.fill(); }
      }
      grains(x, 2000, 256, 256, ['rgba(60,50,30,.2)', 'rgba(255,255,240,.2)'], 0.5, 1.2);
      return c;
    }
    function peindreEcorceSombre() {
      var c = toile(128), x = c.getContext('2d');
      x.fillStyle = '#5E4E3E'; x.fillRect(0, 0, 128, 128);
      for (var i = 0; i < 26; i++) { x.fillStyle = choix(['rgba(40,30,22,.5)', 'rgba(120,100,80,.35)']); x.fillRect(rnd() * 128, 0, 1 + rnd() * 3, 128); }
      grains(x, 800, 128, 128, ['rgba(30,24,18,.3)', 'rgba(150,130,100,.25)'], 0.5, 1.2);
      return c;
    }
    function peindrePaille() {
      var c = toile(128), x = c.getContext('2d');
      x.fillStyle = '#D6BC70'; x.fillRect(0, 0, 128, 128);
      for (var i = 0; i < 400; i++) { x.strokeStyle = choix(['rgba(170,140,70,.6)', 'rgba(240,220,150,.6)', 'rgba(150,120,60,.4)']); x.lineWidth = 0.8; var px = rnd() * 128, py = rnd() * 128; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 8 + rnd() * 10, py + (rnd() - 0.5) * 3); x.stroke(); }
      return c;
    }
    // Grain du sol (multiplicateur), sans couture
    function peindreGrain() {
      var N = 256, c = toile(N), x = c.getContext('2d'), im = x.createImageData(N, N), d = im.data;
      function hp(i, j, P) { i = ((i % P) + P) % P; j = ((j % P) + P) % P; return h2(i + 0.5, j + 0.5); }
      function vp(u, v, P) { var i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j; fu = fu * fu * (3 - 2 * fu); fv = fv * fv * (3 - 2 * fv);
        var a = hp(i, j, P), b = hp(i + 1, j, P), c2 = hp(i, j + 1, P), e = hp(i + 1, j + 1, P); return a + (b - a) * fu + (c2 - a) * fv + (a - b - c2 + e) * fu * fv; }
      for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
        var s = 0, a = 0.5, tot = 0;
        for (var o = 0, P = 4; o < 5; o++, P *= 2) { s += a * vp(i / N * P, j / N * P, P); tot += a; a *= 0.6; }
        var v = (s / tot) * 0.8 + h2(i * 1.31, j * 0.77) * 0.2, k = (j * N + i) * 4;
        d[k] = d[k + 1] = d[k + 2] = Math.round(clamp(v, 0, 1) * 255); d[k + 3] = 255;
      }
      x.putImageData(im, 0, 0); return c;
    }
    // Rides de l'eau (carte de normales sans couture)
    function peindreEau() {
      var N = 128, c = toile(N), x = c.getContext('2d'), im = x.createImageData(N, N), d = im.data, ondes = [];
      for (var k = 0; k < 9; k++) ondes.push([Math.round(entre(1, 6)) * (rnd() < 0.5 ? -1 : 1), Math.round(entre(1, 6)) * (rnd() < 0.5 ? -1 : 1), entre(0, 6.28), 1 / (1 + k * 0.6)]);
      function h(u, v) { var s = 0; ondes.forEach(function (o) { s += Math.sin((o[0] * u + o[1] * v) * TAU + o[2]) * o[3]; }); return s; }
      for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
        var u = i / N, v = j / N, e = 1 / N, dx = h(u + e, v) - h(u - e, v), dy = h(u, v + e) - h(u, v - e);
        var nx = -dx * 0.3, ny = -dy * 0.3, l = Math.hypot(nx, ny, 1), q = (j * N + i) * 4;
        d[q] = (nx / l * 0.5 + 0.5) * 255; d[q + 1] = (ny / l * 0.5 + 0.5) * 255; d[q + 2] = (1 / l * 0.5 + 0.5) * 255; d[q + 3] = 255;
      }
      x.putImageData(im, 0, 0); return c;
    }
    function peindreVitrail() {
      var c = toile(128, 256), x = c.getContext('2d'), cols = ['#2B4C8C', '#3A6FB0', '#9E2B2B', '#D8A13A', '#3F7D4E', '#6A3F8C', '#C9612C', '#E8D9A0', '#2F5FA0'];
      x.fillStyle = '#1C1A18'; x.fillRect(0, 0, 128, 256);
      for (var j = 0; j < 8; j++) for (var i = 0; i < 4; i++) { x.fillStyle = choix(cols); x.fillRect(i * 32 + 2, j * 32 + 2, 28, 28); }
      x.fillStyle = '#1C1A18'; rond(x, 64, 96, 30); x.fillStyle = '#D8A13A'; rond(x, 64, 96, 26); x.fillStyle = '#9E2B2B'; rond(x, 64, 96, 17); x.fillStyle = '#2B4C8C'; rond(x, 64, 96, 8);
      return c;
    }
    function peindreCadran() {
      var c = toile(256), x = c.getContext('2d');
      x.fillStyle = '#F3EEDF'; rond(x, 128, 128, 124); x.strokeStyle = '#1F1D1A'; x.lineWidth = 9; x.beginPath(); x.arc(128, 128, 118, 0, TAU); x.stroke();
      for (var i = 0; i < 60; i++) {
        var a = i / 60 * TAU, l = i % 5 ? 8 : 22; x.strokeStyle = '#1F1D1A'; x.lineWidth = i % 5 ? 2 : 7;
        x.beginPath(); x.moveTo(128 + Math.sin(a) * 106, 128 - Math.cos(a) * 106); x.lineTo(128 + Math.sin(a) * (106 - l), 128 - Math.cos(a) * (106 - l)); x.stroke();
      }
      x.fillStyle = '#1F1D1A'; rond(x, 128, 128, 7);
      return c;
    }
    function peindreRayures(c1, c2) { var c = toile(64, 8), x = c.getContext('2d'); x.fillStyle = c1; x.fillRect(0, 0, 64, 8); x.fillStyle = c2; x.fillRect(0, 0, 16, 8); x.fillRect(32, 0, 16, 8); return c; }
    // Balustrade et grille en fer forgé (fond transparent) : 256 px = 1 m de long
    function peindreBalustre(anneaux) {
      var c = toile(256, 128), x = c.getContext('2d'); x.fillStyle = '#FFFFFF';
      x.fillRect(0, 0, 256, 12); x.fillRect(0, 116, 256, 12);
      for (var i = 0; i < 8; i++) { x.fillRect(i * 32 + 13, 0, 6, 128); if (anneaux) { x.strokeStyle = '#FFFFFF'; x.lineWidth = 4; x.beginPath(); x.arc(i * 32 + 32, 64, 12, 0, TAU); x.stroke(); } }
      return c;
    }
    function peindreLambrequin() {
      var c = toile(256, 64), x = c.getContext('2d'); x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, 256, 24);
      for (var i = 0; i < 4; i++) { x.beginPath(); x.moveTo(i * 64, 20); x.quadraticCurveTo(i * 64 + 32, 70, i * 64 + 64, 20); x.fill(); }
      return c;
    }
    function peindreFlanc() {   // flanc du train régional : fenêtres, bande, portes
      var c = toile(512, 64), x = c.getContext('2d');
      x.fillStyle = '#ECEDEA'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#3F6E9E'; x.fillRect(0, 46, 512, 8); x.fillStyle = '#9DB8CF'; x.fillRect(0, 42, 512, 3);
      for (var i = 0; i < 9; i++) { x.fillStyle = '#26323C'; x.fillRect(24 + i * 54, 14, 40, 22); }
      x.fillStyle = '#C9CDD0'; x.fillRect(6, 8, 14, 50); x.fillRect(492, 8, 14, 50);
      return c;
    }
    function peindreHalo() {
      var c = toile(256), x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 40, 128, 128, 128);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.62, 'rgba(255,255,255,0)'); g.addColorStop(0.8, 'rgba(255,255,255,.95)'); g.addColorStop(0.86, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 256, 256); return c;
    }
    function peindreTache(a) { var c = toile(128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,' + a + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c; }
    function peindreAffiche() {   // panneau d'affichage de la mairie : le compte à rebours
      var c = toile(320, 220), x = c.getContext('2d');
      x.fillStyle = '#3B2E22'; x.fillRect(0, 0, 320, 220); x.fillStyle = '#EFE8D8'; x.fillRect(12, 12, 296, 196);
      x.fillStyle = '#FFFFFF'; x.fillRect(26, 24, 150, 172); x.fillStyle = '#F6EFC6'; x.fillRect(188, 30, 106, 74); x.fillStyle = '#E3ECF2'; x.fillRect(188, 116, 106, 80);
      x.fillStyle = '#163657'; x.textAlign = 'center'; x.font = '800 62px Inter, system-ui, sans-serif'; x.fillText('J-' + jMoins(), 101, 104);
      x.font = '600 19px Inter, system-ui, sans-serif'; x.fillText('FLORE', 101, 140); x.font = '500 15px Inter, system-ui, sans-serif'; x.fillText('17 avril 2027', 101, 166);
      x.fillStyle = 'rgba(40,40,40,.35)'; for (var i = 0; i < 5; i++) { x.fillRect(198, 44 + i * 11, 86 - (i % 2) * 20, 3); x.fillRect(198, 130 + i * 12, 80 - (i % 3) * 14, 3); }
      return c;
    }
    function enseigne(txt, w, h, fond, encre, o) {
      o = o || {}; var k = 220, c = toile(Math.round(w * k), Math.round(h * k)), x = c.getContext('2d');
      if (fond) { x.fillStyle = fond; x.fillRect(0, 0, c.width, c.height); }
      if (o.cadre) { x.strokeStyle = o.cadre; x.lineWidth = c.height * (o.ep || 0.1); x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, c.width - x.lineWidth, c.height - x.lineWidth); }
      x.fillStyle = encre; x.textAlign = 'center'; x.textBaseline = 'middle';
      var fs = c.height * (o.taille || 0.56), police = function () { x.font = (o.poids || 700) + ' ' + fs + 'px Inter, system-ui, sans-serif'; if ('letterSpacing' in x) x.letterSpacing = Math.round(fs * (o.esp == null ? 0.14 : o.esp)) + 'px'; };
      police();
      while (x.measureText(txt).width > c.width * 0.86 && fs > 6) { fs -= 2; police(); }
      x.fillText(txt, c.width / 2 + fs * (o.esp == null ? 0.07 : o.esp / 2), c.height / 2 + fs * 0.04);
      var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, transparent: !fond, alphaTest: fond ? 0 : 0.35, side: o.double ? THREE.DoubleSide : THREE.FrontSide }));
      m.receiveShadow = true; return m;
    }

    // Crépi usé des fermes : 512 px = 4 m de large sur 8 m de haut ; marbrures, salissures au pied du mur, éclats qui laissent voir la terre ou la brique
    function peindreCrepi() {
      var c = toile(512), x = c.getContext('2d');
      x.fillStyle = '#F3EADB'; x.fillRect(0, 0, 512, 512);
      for (var i = 0; i < 260; i++) {
        var r = 8 + rnd() * 50, px = rnd() * 512, py = rnd() * 512, a = (0.03 + rnd() * 0.06).toFixed(3), col = rnd() < 0.6 ? '125,100,70' : '255,252,244';
        for (var ox = -512; ox <= 512; ox += 512) { var g = x.createRadialGradient(px + ox, py, 0, px + ox, py, r); g.addColorStop(0, 'rgba(' + col + ',' + a + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); x.fillStyle = g; x.fillRect(px + ox - r, py - r, 2 * r, 2 * r); }
      }
      // Le bas de la toile est le pied du mur : remontées d'humidité, éclaboussures de pluie
      var gp = x.createLinearGradient(0, 512, 0, 436); gp.addColorStop(0, 'rgba(92,78,58,.45)'); gp.addColorStop(1, 'rgba(92,78,58,0)'); x.fillStyle = gp; x.fillRect(0, 436, 512, 76);
      for (var k = 0; k < 40; k++) { x.fillStyle = 'rgba(80,70,52,.05)'; x.fillRect(rnd() * 512, 420 + rnd() * 30, 6 + rnd() * 30, 92); }
      for (var s = 0; s < 22; s++) { var sx0 = rnd() * 512, sy0 = 180 + rnd() * 220, gs = x.createLinearGradient(0, sy0, 0, sy0 + 90); gs.addColorStop(0, 'rgba(90,80,62,.12)'); gs.addColorStop(1, 'rgba(90,80,62,0)'); x.fillStyle = gs; x.fillRect(sx0, sy0, 3 + rnd() * 6, 90); }
      grains(x, 14000, 512, 512, ['rgba(90,75,55,.18)', 'rgba(255,255,255,.3)', 'rgba(150,130,100,.2)'], 0.5, 1.3);
      // Là où l'enduit est tombé : la terre du pisé, parfois la brique
      for (var e = 0; e < 9; e++) {
        var ex = rnd() * 470, ey = 300 + rnd() * 190, ew = 20 + rnd() * 60, eh = 10 + rnd() * 26, terre = rnd() < 0.7;
        x.fillStyle = terre ? '#C29C74' : '#B76E4F'; x.beginPath();
        for (var k2 = 0; k2 < 12; k2++) { var t = k2 / 12 * TAU, rx = ew / 2 * (0.65 + rnd() * 0.45), ry = eh / 2 * (0.65 + rnd() * 0.45); if (k2) x.lineTo(ex + ew / 2 + Math.cos(t) * rx, ey + Math.sin(t) * ry); else x.moveTo(ex + ew / 2 + Math.cos(t) * rx, ey + Math.sin(t) * ry); }
        x.closePath(); x.fill(); x.strokeStyle = 'rgba(255,250,240,.7)'; x.lineWidth = 1.4; x.stroke();
        if (!terre) { x.strokeStyle = 'rgba(230,220,200,.6)'; x.lineWidth = 1; for (var yy = ey - eh / 2 + 2; yy < ey + eh / 2; yy += 4) { x.beginPath(); x.moveTo(ex + ew * 0.15, yy); x.lineTo(ex + ew * 0.85, yy); x.stroke(); } }
      }
      x.strokeStyle = 'rgba(90,75,55,.25)'; x.lineWidth = 0.8;
      for (var f = 0; f < 7; f++) { var fx = rnd() * 512, fy = 150 + rnd() * 300; x.beginPath(); x.moveTo(fx, fy); for (var s2 = 0; s2 < 6; s2++) { fx += (rnd() - 0.5) * 14; fy += 6 + rnd() * 8; x.lineTo(fx, fy); } x.stroke(); }
      return c;
    }
    // Tuiles mécaniques (granges, maison du jardin) : 512 px = 2 m ; côtes en relief, recouvrement, quelques tuiles plus sombres ou tachées de lichen
    function peindreMeca() {
      var c = toile(512), x = c.getContext('2d'), b = toile(512), y = b.getContext('2d'), nc = 10, nr = 6, cw = 512 / nc, rh = 512 / nr;
      x.fillStyle = '#3A3430'; x.fillRect(0, 0, 512, 512); y.fillStyle = '#000'; y.fillRect(0, 0, 512, 512);
      for (var j = 0; j < nr; j++) for (var i = 0; i < nc; i++) {
        var x0 = i * cw, y0 = j * rh, v = 0.82 + rnd() * 0.3; if (rnd() < 0.08) v *= 0.72;
        var bs = Math.round(205 * v); x.fillStyle = 'rgb(' + bs + ',' + Math.round(bs * 0.96) + ',' + Math.round(bs * 0.92) + ')'; x.fillRect(x0 + 1, y0 + 1, cw - 2, rh - 2);
        var g = x.createLinearGradient(0, y0, 0, y0 + rh); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(0.72, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.38)'); x.fillStyle = g; x.fillRect(x0 + 1, y0 + 1, cw - 2, rh - 2);
        y.fillStyle = '#808080'; y.fillRect(x0 + 1, y0 + 1, cw - 6, rh - 8);
        [0.3, 0.62].forEach(function (u) { x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(x0 + cw * u, y0 + 4, 3, rh - 10); x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(x0 + cw * u + 3, y0 + 4, 3, rh - 10); y.fillStyle = '#FFFFFF'; y.fillRect(x0 + cw * u, y0 + 4, 4, rh - 10); });
        x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(x0 + cw - 4, y0, 4, rh);
        if (rnd() < 0.22) { x.fillStyle = 'rgba(190,184,130,.5)'; rond(x, x0 + rnd() * cw, y0 + rnd() * rh, 2 + rnd() * 5); }
        for (var s = 0; s < 18; s++) { x.fillStyle = s % 2 ? 'rgba(40,30,20,.15)' : 'rgba(255,240,220,.12)'; x.fillRect(x0 + rnd() * cw, y0 + rnd() * rh, 1.5, 1.5); }
      }
      return [c, b];
    }
    // Briques (arcs, encadrements) : 256 px = 1 m ; briques de 25 × 5,6 cm, joints de chaux
    function peindreBrique() {
      var c = toile(256), x = c.getContext('2d'), bw = 64, bh = 256 / 18;
      x.fillStyle = '#D9CDB8'; x.fillRect(0, 0, 256, 256);
      for (var j = 0; j < 18; j++) for (var i = -1; i < 5; i++) {
        var x0 = i * bw + (j % 2 ? bw / 2 : 0); x.fillStyle = choix(['#A9553A', '#B5603F', '#9C4B33', '#BE6B48', '#A35A44', '#8E4A35', '#C27552']);
        x.fillRect(x0 + 1.2, j * bh + 1.2, bw - 2.4, bh - 2.4); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(x0 + 1.2, j * bh + bh - 3, bw - 2.4, 1.8);
      }
      grains(x, 2500, 256, 256, ['rgba(60,30,20,.2)', 'rgba(255,230,200,.15)'], 0.4, 1);
      return c;
    }
    // La maison : parpaings nus (256 px = 1 m, blocs de 50 × 20 cm) et carreaux de terre cuite de la terrasse (256 px = 1 m, 33 cm).
    // Tons tirés du bruit fixe h2, sans toucher au hasard du village (le reste du village reste le même)
    function peindreParpaing() {
      var c = toile(256), x = c.getContext('2d'), bw = 128, bh = 256 / 5;
      x.fillStyle = '#8F8C86'; x.fillRect(0, 0, 256, 256);
      for (var j = 0; j < 5; j++) for (var i = -1; i < 3; i++) {
        var x0 = i * bw + (j % 2 ? bw / 2 : 0), v = 0.9 + h2(i + 7, j + 3) * 0.16;
        x.fillStyle = 'rgb(' + Math.round(178 * v) + ',' + Math.round(176 * v) + ',' + Math.round(170 * v) + ')'; x.fillRect(x0 + 2, j * bh + 2, bw - 4, bh - 4);
        for (var k = 0; k < 40; k++) { x.fillStyle = k % 2 ? 'rgba(70,68,64,.25)' : 'rgba(235,232,226,.3)'; x.fillRect(x0 + 2 + h2(i * 13 + k, j) * (bw - 6), j * bh + 2 + h2(j * 7 + k, i + 9) * (bh - 6), 2, 2); }
      }
      return c;
    }
    function peindreCarreaux() {
      var c = toile(256), x = c.getContext('2d'), n = 3, cw = 256 / n;
      x.fillStyle = '#C9BBA6'; x.fillRect(0, 0, 256, 256);
      for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) {
        var v = 0.88 + h2(i + 3.3, j + 1.7) * 0.2; x.fillStyle = 'rgb(' + Math.round(196 * v) + ',' + Math.round(122 * v) + ',' + Math.round(88 * v) + ')'; x.fillRect(i * cw + 3, j * cw + 3, cw - 6, cw - 6);
        var gd = x.createLinearGradient(i * cw, j * cw, i * cw + cw, j * cw + cw); gd.addColorStop(0, 'rgba(255,230,200,.12)'); gd.addColorStop(1, 'rgba(80,40,20,.14)'); x.fillStyle = gd; x.fillRect(i * cw + 3, j * cw + 3, cw - 6, cw - 6);
      }
      return c;
    }
    // Crépi projeté de la maison : 256 px = 2 m, grain fin et voiles à peine marqués
    function peindreCrepiMaison() {
      var c = toile(256), x = c.getContext('2d'), i;
      x.fillStyle = '#F5F4F1'; x.fillRect(0, 0, 256, 256);
      for (i = 0; i < 12; i++) {
        var gx = h2(i + 0.5, 7.7) * 256, gy = h2(8.8, i + 0.5) * 256, r = 30 + h2(i + 0.3, i + 0.9) * 50, gr = x.createRadialGradient(gx, gy, 0, gx, gy, r);
        gr.addColorStop(0, 'rgba(150,140,125,.07)'); gr.addColorStop(1, 'rgba(150,140,125,0)'); x.fillStyle = gr; x.fillRect(gx - r, gy - r, 2 * r, 2 * r);
      }
      for (i = 0; i < 3200; i++) { x.fillStyle = h2(i * 0.37, i * 0.11) < 0.55 ? 'rgba(110,105,95,.16)' : 'rgba(255,255,255,.55)'; x.fillRect(h2(i * 0.731, 1.3) * 256, h2(2.7, i * 0.517) * 256, 1.6, 1.6); }
      return c;
    }
    // Plaques ondulées (terrasse, auvent) : 256 px = 1 m, une onde tous les 7,6 cm, un recouvrement par mètre
    function peindreOndule() {
      var c = toile(256), x = c.getContext('2d'), n = 13, w = 256 / n;
      x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, 256, 256);
      for (var i = 0; i < n; i++) { var g = x.createLinearGradient(i * w, 0, i * w + w, 0); g.addColorStop(0, 'rgba(0,0,0,.16)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(0,0,0,.05)'); g.addColorStop(1, 'rgba(0,0,0,.2)'); x.fillStyle = g; x.fillRect(i * w, 0, w, 256); }
      x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 0, 256, 3);
      return c;
    }
    var T = {};
    T.pise = texture(peindrePise(), 0.25); T.enduit = texture(peindreEnduit(), 0.25); T.pierre = texture(peindrePierre(), 0.5);
    var tg = peindreGalets(); T.galets = texture(tg[0], 1); T.galetsB = texture(tg[1], 1, false);
    var tt = peindreTuiles(); T.tuile = texture(tt[0], 0.5); T.tuileB = texture(tt[1], 0.5, false);
    T.bois = texture(peindrePlanches(), 1); T.ardoise = texture(peindreArdoise(), 0.5); T.tole = texture(peindreTole(), 0.5);
    T.ecorce = texture(peindreEcorce(), [2, 0.6]); T.ecorce2 = texture(peindreEcorceSombre(), [2, 0.8]); T.paille = texture(peindrePaille(), 1);
    T.grain = texture(peindreGrain(), 1, false); T.eau = texture(peindreEau(), 1, false); T.vitrail = texture(peindreVitrail(), [0.9, 0.42]);
    T.storeV = texture(peindreRayures('#F3EFE4', '#2F6A4F'), [2, 1]); T.barriere = texture(peindreRayures('#F4F1EA', '#C0332B'), [1.2, 1]); T.flanc = texture(peindreFlanc(), [1, 1]);
    T.balustre = texture(peindreBalustre(false), 1); T.grille = texture(peindreBalustre(true), 1); T.lambrequin = texture(peindreLambrequin(), 1);
    T.crepi = texture(peindreCrepi(), [0.25, 0.125]); var tm2 = peindreMeca(); T.meca = texture(tm2[0], 0.5); T.mecaB = texture(tm2[1], 0.5, false); T.brique = texture(peindreBrique(), 1);
    T.parpaing = texture(peindreParpaing(), 1); T.carreaux = texture(peindreCarreaux(), 1); T.ondule = texture(peindreOndule(), 1); T.crepiM = texture(peindreCrepiMaison(), 0.5);

    // ---------------------------------------------------------------- Matériaux (partagés : une couleur, une matière)
    var MAT = {}, SANS_OMBRE = { ombre: 1, vitre: 1, vitreA: 1, vitrail: 1, lanterne: 1, eau: 1, piscine: 1 };
    function std(cle, o) { MAT[cle] = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.9, metalness: 0 }, o)); return MAT[cle]; }
    std('pise', { map: T.pise }); std('pise2', { map: T.pise, color: '#F4E7D6' }); std('pise3', { map: T.pise, color: '#EBD2BD' });
    std('enduit', { map: T.enduit, color: '#F3EBDD' }); std('enduitSable', { map: T.enduit, color: '#EAD8BC' }); std('enduitRose', { map: T.enduit, color: '#F0D4BF' }); std('enduitCreme', { map: T.enduit, color: '#F7F0E2' });
    std('pierre', { map: T.pierre }); std('pierreSombre', { map: T.pierre, color: '#C9C0B0' });
    std('galets', { map: T.galets, bumpMap: T.galetsB, bumpScale: 1.6 });
    var DBL = { shadowSide: THREE.DoubleSide };
    std('tuile', Object.assign({ map: T.tuile, bumpMap: T.tuileB, bumpScale: 2.4, roughness: 0.82 }, DBL));
    std('tuile2', Object.assign({ map: T.tuile, bumpMap: T.tuileB, bumpScale: 2.4, roughness: 0.85, color: '#E4D0C2' }, DBL));
    std('tuile3', Object.assign({ map: T.tuile, bumpMap: T.tuileB, bumpScale: 2.4, roughness: 0.82, color: '#F6DCCB' }, DBL));
    std('ardoise', Object.assign({ map: T.ardoise, roughness: 0.55, metalness: 0.1 }, DBL)); std('tole', Object.assign({ map: T.tole, roughness: 0.55, metalness: 0.35 }, DBL));
    std('zincVert', Object.assign({ color: '#7E9C90', roughness: 0.5, metalness: 0.35 }, DBL));
    std('boisGris', { map: T.bois, color: '#A89E90' }); std('boisBrut', { map: T.bois, color: '#A67D56' }); std('poutre', { map: T.bois, color: '#6E5038' }); std('boisSombre', { map: T.bois, color: '#5A4332' });
    std('voletVert', { map: T.bois, color: '#86A08C' }); std('voletGris', { map: T.bois, color: '#B6BBB4' }); std('voletBleu', { map: T.bois, color: '#8FA6B6' });
    std('voletRouge', { map: T.bois, color: '#A65B49' }); std('voletBrun', { map: T.bois, color: '#8D6C4D' }); std('voletOcre', { map: T.bois, color: '#C9A16A' });
    std('porteVerte', { map: T.bois, color: '#5C7766' }); std('porteRouge', { map: T.bois, color: '#86443A' }); std('porteBleue', { map: T.bois, color: '#4C6A82' }); std('porteBois', { map: T.bois, color: '#8B6544' });
    std('devanture', { map: T.bois, color: '#3D5E50' });
    std('menuis', { color: '#EEE8DA', roughness: 0.7 }); std('ombre', { color: '#2C2722', roughness: 1 });
    std('vitre', { color: '#2F3E48', roughness: 0.1, envMapIntensity: 1.6 }); std('vitreA', { color: '#2F3E48', roughness: 0.1, envMapIntensity: 1.6, emissive: '#FFC473', emissiveIntensity: 0 });
    std('vitrail', { map: T.vitrail, color: '#8C93A8', roughness: 0.3, emissive: '#FFFFFF', emissiveMap: T.vitrail, emissiveIntensity: 0 });
    std('zinc', { color: '#9AA2A6', roughness: 0.42, metalness: 0.6 }); std('fer', { color: '#2E3134', roughness: 0.55, metalness: 0.45 }); std('ferVert', { color: '#4E6A5B', roughness: 0.5, metalness: 0.4 });
    std('or', { color: '#C9A13B', roughness: 0.3, metalness: 0.85 }); std('bronze', { color: '#8C6A3A', metalness: 0.75, roughness: 0.38 });
    std('terre', { color: '#B5653E' }); std('geranium', { color: '#D8323A', roughness: 0.7 }); std('fleurRose', { color: '#E87CA0', roughness: 0.7 }); std('feuille', { color: '#4A7A35' });
    std('vigne', { color: '#5E8B3A' }); std('buis', { color: '#3F6B37' }); std('herbe', { color: '#6E9A47' }); std('palme', { color: '#55803A', side: THREE.DoubleSide });
    std('lanterne', { color: '#F3E6C8', emissive: '#FFD58A', emissiveIntensity: 0 });
    std('blanc', { color: '#F4F1EA' }); std('rouge', { color: '#B83A2E' }); std('jauneP', { color: '#F2C230', roughness: 0.5 }); std('bleuFr', { color: '#244C9A' }); std('noir', { color: '#22252A' });
    std('petale', { color: '#FBFAF4', roughness: 0.55, side: THREE.DoubleSide }); std('coeur', { color: '#F0B92E', roughness: 0.75 }); std('tige', { color: '#5E8F3E' });
    std('rail', { color: '#7A726A', metalness: 0.7, roughness: 0.35 }); std('traverse', { map: T.bois, color: '#5B4B3C' }); std('ballast', { color: '#8A857E' });
    std('paille', { map: T.paille }); std('nappe', { color: '#F6F3EC' }); std('pneu', { color: '#26272A', roughness: 0.8 }); std('tracteur', { color: '#B8342C', roughness: 0.5, metalness: 0.2 });
    std('quai', { color: '#A7A39A' }); std('beton', { color: '#D9D4C8' });
    std('toileLime', { color: '#CFE05A', side: THREE.DoubleSide }); std('toileRose', { color: '#E9A6BC', side: THREE.DoubleSide }); std('toileOrange', { color: '#F0A462', side: THREE.DoubleSide });
    std('toileBleu', { color: '#8FC0E2', side: THREE.DoubleSide }); std('toileCreme', { color: '#F1E7CF', side: THREE.DoubleSide });
    std('storeV', { map: T.storeV, side: THREE.DoubleSide }); std('barriere', { map: T.barriere });
    std('trainFlanc', { map: T.flanc, roughness: 0.4 }); std('trainCaisse', { color: '#E7E8E5', roughness: 0.4 }); std('trainToit', { color: '#9DA3A6', roughness: 0.5, metalness: 0.3 });
    std('balustre', { map: T.balustre, color: '#4F3B2B', alphaTest: 0.5, side: THREE.DoubleSide }); std('grille', { map: T.grille, color: '#26292C', alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.4, roughness: 0.5 });
    std('lambrequin', { map: T.lambrequin, color: '#F1EADB', alphaTest: 0.5, side: THREE.DoubleSide });
    std('tomate', { color: '#C8322A', roughness: 0.6 }); std('citron', { color: '#E8C640', roughness: 0.6 }); std('salade', { color: '#7DAF4A' }); std('pomme', { color: '#B8402F', roughness: 0.6 }); std('pain', { color: '#C08A4A' });
    std('vache', { vertexColors: true, roughness: 0.85 }); std('vc', { vertexColors: true, roughness: 0.85 });
    // Les fermes de la plaine : crépis passés, tuiles creuses patinées, tuiles mécaniques des granges, briques, volets bruns délavés
    std('crepiBeige', { map: T.crepi, color: '#EFE0C6' }); std('crepiOcre', { map: T.crepi, color: '#EBCB9B' }); std('crepiSable', { map: T.crepi, color: '#EDD9B6' });
    std('crepiGris', { map: T.crepi, color: '#DDD5C8' }); std('crepiCreme', { map: T.crepi, color: '#F7F0E4' }); std('crepiRose', { map: T.crepi, color: '#EFD3BC' });
    std('tuileP', Object.assign({ map: T.tuile, bumpMap: T.tuileB, bumpScale: 2.4, roughness: 0.88, color: '#BE9C88' }, DBL));
    std('tuileP2', Object.assign({ map: T.tuile, bumpMap: T.tuileB, bumpScale: 2.4, roughness: 0.88, color: '#CDAA92' }, DBL));
    std('meca', Object.assign({ map: T.meca, bumpMap: T.mecaB, bumpScale: 1.6, roughness: 0.8, color: '#A89A8E' }, DBL));
    std('mecaBrun', Object.assign({ map: T.meca, bumpMap: T.mecaB, bumpScale: 1.6, roughness: 0.8, color: '#A98571' }, DBL));
    std('mecaRouge', Object.assign({ map: T.meca, bumpMap: T.mecaB, bumpScale: 1.6, roughness: 0.75, color: '#D47C55' }, DBL));
    std('brique', { map: T.brique }); std('brique2', { map: T.brique, color: '#E6CDBF' });
    // La maison : tuiles mécaniques brunes patinées, crépi projeté blanc cassé, ciment gris, parpaings, bois des menuiseries, terrasse
    std('mecaMaison', Object.assign({ map: T.meca, bumpMap: T.mecaB, bumpScale: 1.6, roughness: 0.82, color: '#9C6553' }, DBL));
    std('crepiMaison', { map: T.crepiM, color: '#EFEBE3' }); std('cimentGris', { color: '#B7B2A8', roughness: 0.95 }); std('cimentClair', { color: '#D8D3C8', roughness: 0.9 });
    std('parpaing', { map: T.parpaing }); std('terreCuite', { map: T.carreaux, roughness: 0.75 });
    std('boisMiel', { map: T.bois, color: '#C08A4E', roughness: 0.6 }); std('boisBrun', { map: T.bois, color: '#7A4A32' }); std('boisVieux', { map: T.bois, color: '#5E4B3C' });
    std('menuisGris', { color: '#55534F', roughness: 0.5, metalness: 0.2 }); std('alu', { color: '#8E9396', roughness: 0.4, metalness: 0.6 });
    std('toleClaire', Object.assign({ map: T.ondule, color: '#E2DFD2', roughness: 0.5 }, DBL)); std('toleGalva', Object.assign({ map: T.ondule, color: '#B4B8B6', roughness: 0.45, metalness: 0.35 }, DBL)); std('pourpre', { color: '#6E3B4C', roughness: 0.8 }); std('pourpre2', { color: '#8A4A5C', roughness: 0.8 });
    std('voletPasse', { map: T.bois, color: '#9C8064' }); std('voletTaupe', { map: T.bois, color: '#8F8273' }); std('voletVieux', { map: T.bois, color: '#7D6550' });
    std('poteau', { map: T.bois, color: '#7A6A58' });
    std('autoBlanc', { color: '#E8E8E4', roughness: 0.35, metalness: 0.25 }); std('autoGris', { color: '#8B9298', roughness: 0.35, metalness: 0.4 }); std('autoBleu', { color: '#2F4C70', roughness: 0.35, metalness: 0.35 });
    std('autoRouge', { color: '#9C2C26', roughness: 0.35, metalness: 0.3 }); std('autoVert', { color: '#56705A', roughness: 0.4, metalness: 0.3 });
    std('mecaMaisonN', Object.assign({ map: T.meca, bumpMap: T.mecaB, bumpScale: 1.6, roughness: 0.85, color: '#856458' }, DBL)); std('liner', { color: '#3F93B8', roughness: 0.5 });
    std('crepiGF', { map: T.crepiM, color: '#B8B2A7', roughness: 0.95 }); std('autoArgent', { color: '#BFC3C6', roughness: 0.3, metalness: 0.5 }); std('autoSarcelle', { color: '#2C5556', roughness: 0.35, metalness: 0.35 });
    std('betonPoteau', { color: '#ABA8A0', roughness: 0.9 });
    std('glycine', { color: '#A68CD2', roughness: 0.7 }); std('glycine2', { color: '#C6B0E8', roughness: 0.7 }); std('glycineF', { color: '#80A34C', roughness: 0.8 }); std('lavande', { color: '#9479C2', roughness: 0.7 });
    std('margelle', { color: '#F2EFE8', roughness: 0.6 }); std('galetBlanc', { color: '#E9E5DC', roughness: 0.7 }); std('coussin', { color: '#EDE6D6', roughness: 0.9 });
    var tPisc = T.eau.clone(); tPisc.needsUpdate = true;
    std('enrobe', { color: '#6E6D68', roughness: 0.95 });
    std('piscine', { color: '#46B9C6', roughness: 0.05, metalness: 0, normalMap: tPisc, normalScale: new THREE.Vector2(0.16, 0.16), envMapIntensity: 1.2, emissive: '#1C93AA', emissiveIntensity: 0 });
    var eauMat = std('eau', { color: '#3E6A66', roughness: 0.06, metalness: 0, normalMap: T.eau, normalScale: new THREE.Vector2(0.28, 0.28), envMapIntensity: 1.5, transparent: true, opacity: 0.94 });
    var EAUX = [];   // textures d'eau à faire couler

    // ---------------------------------------------------------------- Lots : géométries fusionnées par matériau
    var GARDE = { position: 1, normal: 1, uv: 1 };
    function Lot() { this.p = {}; }
    Lot.prototype.add = function (cle, g) {
      if (g.index) g = g.toNonIndexed();
      for (var a in g.attributes) if (!GARDE[a]) g.deleteAttribute(a);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      (this.p[cle] || (this.p[cle] = [])).push(g);
    };
    Lot.prototype.faire = function (parent, ombres) {
      var self = this, out = [];
      Object.keys(this.p).forEach(function (cle) {
        var g = BGU.mergeGeometries(self.p[cle], false); self.p[cle].forEach(function (x) { x.dispose(); });
        if (!g || !MAT[cle]) return;
        var m = new THREE.Mesh(g, MAT[cle]); m.castShadow = ombres !== false && !SANS_OMBRE[cle]; m.receiveShadow = ombres !== false;
        parent.add(m); out.push(m);
      });
      this.p = {}; return out;
    };
    var _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
    function mat4(x, y, z, ry, rx, rz, s) { _e.set(rx || 0, ry || 0, rz || 0, 'YXZ'); _q.setFromEuler(_e); _p.set(x || 0, y || 0, z || 0); _s.set(s || 1, s || 1, s || 1); return new THREE.Matrix4().compose(_p, _q, _s); }
    // Un « crayon » : un lot et un repère ; tout ce qu'on y met est posé dans le monde
    function Pen(lot, T0) { this.L = lot; this.T = T0 || new THREE.Matrix4(); }
    Pen.prototype.sous = function (x, y, z, ry, rx, rz, s) { return new Pen(this.L, this.T.clone().multiply(mat4(x, y, z, ry, rx, rz, s))); };
    Pen.prototype.mettre = function (cle, g) { g.applyMatrix4(this.T); this.L.add(cle, g); return this; };
    Pen.prototype.point = function (x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.T); };
    Pen.prototype.angle = function () { var v = new THREE.Vector3(0, 0, 1).transformDirection(this.T); return Math.atan2(v.x, v.z); };
    // Pose un objet animé dans le repère (ordre YXZ : ses rotations x et z restent locales)
    function poser(P, o, x, y, z, ry, parent) { P.T.clone().multiply(mat4(x, y, z, ry)).decompose(o.position, o.quaternion, o.scale); o.rotation.setFromQuaternion(o.quaternion, 'YXZ'); parent.add(o); return o; }

    // Coordonnées de texture « monde » : chaque face reçoit des mètres selon son orientation (murs, pignons et lits de terre alignés)
    function uvMonde(g) {
      var p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
      for (var i = 0; i < p.count; i++) {
        var nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
        if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i), p.getZ(i));
        else if (ax >= az) uv.setXY(i, nx > 0 ? -p.getZ(i) : p.getZ(i), p.getY(i));
        else uv.setXY(i, nz > 0 ? p.getX(i) : -p.getX(i), p.getY(i));
      }
      return g;
    }
    function uvEch(g, su, sv) { var uv = g.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; }
    function boite(w, h, d, x, y, z, ry) { var g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); if (ry) g.rotateY(ry); g.translate(x || 0, y || 0, z || 0); return uvMonde(g); }
    function cyl(rh, rb, h, x, y, z, seg, ouvert) { var g = new THREE.CylinderGeometry(rh, rb, h, seg || 12, 1, !!ouvert); g.translate(x || 0, (y || 0) + h / 2, z || 0); return uvEch(g, TAU * Math.max(rh, rb), h); }
    function boule(r, x, y, z, sx, sy, sz, det) { var g = new THREE.IcosahedronGeometry(r, det == null ? 1 : det); g.scale(sx || 1, sy || sx || 1, sz || sx || 1); g.translate(x || 0, y || 0, z || 0); return g; }
    function pyramide(cote, h, x, y, z) { var g = new THREE.ConeGeometry(cote / Math.SQRT2, h, 4, 1); g.rotateY(PI / 4); g.translate(x || 0, (y || 0) + h / 2, z || 0); return uvEch(g, cote * 4, h); }
    function plaque(w, h, x, y, z, ry) { var g = new THREE.PlaneGeometry(w, h); uvEch(g, w, 1); g.translate(0, h / 2, 0); if (ry) g.rotateY(ry); g.translate(x || 0, y || 0, z || 0); return g; }
    function formeArc(w, h) { var s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, PI, false); s.lineTo(-r, 0); return s; }
    function extr(shape, prof) { return new THREE.ExtrudeGeometry(shape, { depth: prof, bevelEnabled: false, curveSegments: 12 }); }
    function tube(a, b, r, seg) { var v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = v.length(), g = new THREE.CylinderGeometry(r, r, l, seg || 5); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); g.translate(a[0], a[1], a[2]); return g; }

    // ---------------------------------------------------------------- Architecture de la plaine de l'Ain
    var FUMEES = [], ANIM = [], LAMPES = [], DRAPEAUX = [], AIGUILLES = [], GENS = [], POULES = [], LEGUMES = [], LETTRES = [];
    var ARBRES = { platane: [], chene: [], noyer: [], peuplier: [], fruitier: [], fruitierRose: [], saule: [], cypres: [], cedre: [], buisson: [], aubepine: [], foret: [], foretC: [], pin: [], cypresIt: [], hibiscus: [], laurier: [] };
    function arbre(type, x, z, s) { var ry = rnd() * TAU, t = 0.9 + rnd() * 0.2; if (sansArbre(x, z)) return; ARBRES[type].push({ x: x, z: z, y: alt(x, z), s: s || 1, ry: ry, t: t }); }
    // Repère d'une façade : origine au pied du mur, au milieu ; x vers la droite vu de dehors, z vers l'extérieur
    function facade(P, w, d, cote) {
      if (cote === 'S') return P.sous(0, 0, d / 2, 0);
      if (cote === 'N') return P.sous(0, 0, -d / 2, PI);
      if (cote === 'E') return P.sous(w / 2, 0, 0, PI / 2);
      return P.sous(-w / 2, 0, 0, -PI / 2);
    }
    function jardiniere(F, x, y, w) {
      F.mettre('terre', boite(w * 0.92, 0.16, 0.2, x, y - 0.17, 0.15));
      for (var i = 0; i < 6; i++) F.mettre(i % 2 ? 'feuille' : (rnd() < 0.3 ? 'fleurRose' : 'geranium'), boule(0.09 + rnd() * 0.05, x - w * 0.4 + i * w * 0.16, y + 0.02, 0.17 + rnd() * 0.04, 1, 0.8, 1, 0));
    }
    function fenetre(F, x, y, w, h, o) {
      o = o || {};
      F.mettre('ombre', boite(w, h, 0.03, x, y, 0));
      F.mettre(rnd() < (o.allume == null ? 0.45 : o.allume) ? 'vitreA' : 'vitre', boite(w - 0.14, h - 0.14, 0.02, x, y + 0.07, 0.025));
      var m = o.menuis || 'menuis', e = 0.065;
      F.mettre(m, boite(w, e, 0.05, x, y, 0.035)); F.mettre(m, boite(w, e, 0.05, x, y + h - e, 0.035));
      F.mettre(m, boite(e, h, 0.05, x - w / 2 + e / 2, y, 0.035)); F.mettre(m, boite(e, h, 0.05, x + w / 2 - e / 2, y, 0.035));
      F.mettre(m, boite(0.045, h, 0.04, x, y, 0.04));
      for (var i = 1; i < 3; i++) F.mettre(m, boite(w, 0.03, 0.04, x, y + h * i / 3, 0.04));
      F.mettre(o.appui || 'pierre', boite(w + 0.2, 0.07, 0.17, x, y - 0.07, 0.06));
      if (o.encadre) { F.mettre(o.encadre, boite(0.16, h + 0.1, 0.06, x - w / 2 - 0.08, y - 0.05, 0.015)); F.mettre(o.encadre, boite(0.16, h + 0.1, 0.06, x + w / 2 + 0.08, y - 0.05, 0.015)); F.mettre(o.encadre, boite(w + 0.5, 0.22, 0.07, x, y + h, 0.015)); }
      else F.mettre(o.linteau || 'poutre', boite(w + 0.36, 0.16, 0.06, x, y + h, 0.02));
      if (o.volet !== false) {
        var vc = o.volet || 'voletVert';
        if (rnd() < 0.1) F.mettre(vc, boite(w, h, 0.04, x, y, 0.06));
        else [-1, 1].forEach(function (s) {
          if (rnd() < 0.16) { var g = boite(w / 2 + 0.02, h + 0.02, 0.04, 0, 0, 0); g.translate(s * (w / 4 + 0.01), 0, 0); g.rotateY(-s * 1.1); g.translate(x + s * w / 2, y - 0.01, 0.05); F.mettre(vc, g); }
          else F.mettre(vc, boite(w / 2 + 0.02, h + 0.02, 0.04, x + s * (w * 0.75 + 0.03), y - 0.01, 0.03));
        });
      }
      if (o.balcon) { F.mettre('pierre', boite(w + 0.6, 0.12, 0.55, x, y - 0.12, 0.27)); F.mettre('grille', plaque(w + 0.5, 0.9, x, y, 0.53)); }
      if (o.fleurs || (o.fleurs !== false && rnd() < 0.16)) jardiniere(F, x, y - 0.07, w);
    }
    function porte(F, x, w, h, o) {
      o = o || {}; var m = o.marches == null ? 1 : o.marches, y0 = m * 0.16;
      F.mettre('ombre', boite(w + 0.04, h + 0.02, 0.03, x, y0, 0));
      if (o.double) { F.mettre(o.couleur || 'porteVerte', boite(w / 2 - 0.03, h - 0.04, 0.05, x - w / 4, y0, 0.03)); F.mettre(o.couleur || 'porteVerte', boite(w / 2 - 0.03, h - 0.04, 0.05, x + w / 4, y0, 0.03)); }
      else F.mettre(o.couleur || 'porteVerte', boite(w - 0.04, h - 0.04, 0.05, x, y0, 0.03));
      if (o.imposte) { F.mettre('vitreA', boite(w - 0.1, 0.4, 0.02, x, y0 + h - 0.48, 0.06)); F.mettre('menuis', boite(w - 0.04, 0.05, 0.03, x, y0 + h - 0.54, 0.065)); }
      var pm = o.pierre || 'pierre';
      F.mettre(pm, boite(0.2, h + 0.12, 0.1, x - w / 2 - 0.1, y0, 0.03)); F.mettre(pm, boite(0.2, h + 0.12, 0.1, x + w / 2 + 0.1, y0, 0.03));
      F.mettre(pm, boite(w + 0.6, 0.22, 0.12, x, y0 + h + 0.1, 0.03));
      for (var i = 0; i < m; i++) F.mettre(pm, boite(w + 0.5 + (m - i) * 0.3, 0.16, 0.36 + (m - 1 - i) * 0.32, x, i * 0.16, 0.18 + (m - 1 - i) * 0.16));
      F.mettre('fer', boite(0.04, 0.04, 0.06, x + (o.double ? 0.12 : w / 2 - 0.15), y0 + 1.0, 0.075));
    }
    function grange(F, x, w, h, o) {
      o = o || {};
      F.mettre('ombre', boite(w, h, 0.03, x, 0, 0));
      F.mettre('poutre', boite(w + 0.7, 0.34, 0.14, x, h, 0.03));
      [-1, 1].forEach(function (s) {
        var bois = o.bois || 'boisGris';
        if (o.ouvert && s > 0) { var g = boite(w / 2 - 0.03, h - 0.04, 0.07, 0, 0, 0); g.translate(-w / 4, 0, 0); g.rotateY(-1.75); g.translate(x + w / 2, 0.02, 0.05); F.mettre(bois, g); }
        else {
          F.mettre(bois, boite(w / 2 - 0.03, h - 0.04, 0.07, x + s * w / 4, 0.02, 0.04));
          [0.5, h * 0.5, h - 0.5].forEach(function (yy) { F.mettre('fer', boite(w / 2 - 0.25, 0.06, 0.03, x + s * w / 4, yy, 0.085)); });
        }
      });
      if (o.ouvert) { F.mettre('paille', boite(w * 0.42, 1.3, 0.9, x + w * 0.2, 0, 0.2)); F.mettre('paille', boite(w * 0.3, 0.8, 0.8, x + w * 0.24, 1.3, 0.1)); }
    }
    function cheminee(P, x, z, yb, ht, fumee) {
      P.mettre('enduit', boite(0.62, ht, 0.48, x, yb, z)); P.mettre('pierre', boite(0.76, 0.09, 0.62, x, yb + ht, z));
      [-1, 1].forEach(function (s) { var g = boite(0.5, 0.05, 0.78, 0, 0, 0); g.rotateZ(s * 0.55); g.translate(x + s * 0.18, yb + ht + 0.32, z); P.mettre('tuile', g); });
      if (fumee) FUMEES.push(P.point(x, yb + ht + 0.6, z));
    }
    function chainage(P, w, d, H, y0, cle) {
      for (var y = y0, k = 0; y < H - 0.3; y += 0.36, k++) [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c, i) {
        var long = (k + i) % 2 === 0;
        P.mettre(cle || 'pierre', boite(long ? 0.56 : 0.28, 0.34, long ? 0.28 : 0.56, c[0] * (w / 2 - (long ? 0.26 : 0.12)), y, c[1] * (d / 2 - (long ? 0.12 : 0.26))));
      });
    }
    // Toit à deux pans en tuiles creuses, faible pente, avant-toits sur chevrons, rives, faîtage, gouttières
    function toit2(P, w, d, H, r, o) {
      o = o || {};
      var cle = o.toit || 'tuile', dx = o.debX == null ? 0.42 : o.debX, t = 0.14, a = Math.atan2(r, d / 2), L = w + 2 * dx, yR = H + r + 0.03;
      [1, -1].forEach(function (s) {
        var deb = s > 0 ? (o.debS == null ? 0.65 : o.debS) : (o.debN == null ? 0.65 : o.debN), run = d / 2 + deb, len = run / Math.cos(a);
        var g = uvMonde(new THREE.BoxGeometry(L, t, len));
        if (s < 0) { var uv = g.attributes.uv, nn = g.attributes.normal; for (var i = 0; i < uv.count; i++) if (Math.abs(nn.getY(i)) > 0.5) uv.setY(i, -uv.getY(i)); }
        g.translate(0, -t / 2, s * len / 2); g.rotateX(s * a); g.translate(0, yR, 0); P.mettre(cle, g);
        if (o.chevrons !== false) {
          var lc = (deb + 0.15) / Math.cos(a) - 0.05, zc = ((d / 2 - 0.15) + run) / 2 / Math.cos(a);
          for (var k = -L / 2 + 0.25; k <= L / 2 - 0.2; k += 0.62) { var c = new THREE.BoxGeometry(0.08, 0.11, lc); c.translate(k, -t - 0.055, s * zc); c.rotateX(s * a); c.translate(0, yR, 0); P.mettre('poutre', uvMonde(c)); }
        }
        [-1, 1].forEach(function (e) { var rv = new THREE.BoxGeometry(0.05, 0.22, len + 0.02); rv.translate(e * (L / 2 + 0.02), -0.08, s * len / 2); rv.rotateX(s * a); rv.translate(0, yR, 0); P.mettre('poutre', uvMonde(rv)); });
        if (o.gouttiere !== false) {
          var yG = yR - run * Math.tan(a) - 0.17, gt = new THREE.CylinderGeometry(0.07, 0.07, L - 0.1, 8); gt.rotateZ(PI / 2); gt.translate(0, yG, s * (run - 0.03)); P.mettre('zinc', gt);
          if (s > 0) P.mettre('zinc', cyl(0.05, 0.05, yG, L / 2 - dx - 0.15, 0, d / 2 + 0.1, 6));
        }
      });
      var f = new THREE.CylinderGeometry(0.15, 0.15, L + 0.06, 8, 1, false, 0, PI); f.rotateZ(PI / 2); f.translate(0, yR - 0.02, 0); uvEch(f, 1, L); P.mettre(o.faitage || cle, f);
    }
    // Toit à quatre pans (banque, halle) : surfaces, sous-face sombre, bordure, arêtiers
    function toit4(P, w, d, H, r, deb, cle) {
      var W2 = w / 2 + deb, D2 = d / 2 + deb, pente = r / (d / 2), yE = H - deb * pente, yR = H + r, rl = Math.max(0.01, w / 2 - d / 2), sl = Math.hypot(D2, yR - yE);
      var A = [-W2, yE, D2], B = [W2, yE, D2], Cc = [W2, yE, -D2], D = [-W2, yE, -D2], R1 = [-rl, yR, 0], R2 = [rl, yR, 0], pos = [], uv = [];
      function tri(a, b, c, ua, ub, uc) { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]); }
      tri(A, B, R2, [-W2, 0], [W2, 0], [rl, sl]); tri(A, R2, R1, [-W2, 0], [rl, sl], [-rl, sl]);
      tri(Cc, D, R1, [-W2, 0], [W2, 0], [rl, sl]); tri(Cc, R1, R2, [-W2, 0], [rl, sl], [-rl, sl]);
      tri(B, Cc, R2, [-D2, 0], [D2, 0], [0, sl]); tri(D, A, R1, [-D2, 0], [D2, 0], [0, sl]);
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
      P.mettre(cle || 'tuile', g);
      var so = new THREE.PlaneGeometry(2 * W2, 2 * D2); so.rotateX(PI / 2); so.translate(0, yE - 0.02, 0); P.mettre('boisSombre', so);
      P.mettre('poutre', boite(2 * W2 + 0.04, 0.16, 0.06, 0, yE - 0.16, D2)); P.mettre('poutre', boite(2 * W2 + 0.04, 0.16, 0.06, 0, yE - 0.16, -D2));
      P.mettre('poutre', boite(0.06, 0.16, 2 * D2, W2, yE - 0.16, 0)); P.mettre('poutre', boite(0.06, 0.16, 2 * D2, -W2, yE - 0.16, 0));
      function arete(p, q) { var c = tube([p[0], p[1] + 0.06, p[2]], [q[0], q[1] + 0.06, q[2]], 0.12, 6); P.mettre(cle || 'tuile', c); }
      arete(R1, R2); arete(A, R1); arete(D, R1); arete(B, R2); arete(Cc, R2);
      return yE;
    }
    // Maison : soubassement, murs, pignons, toit
    function maison(P, o) {
      var w = o.w, d = o.d, H = o.H, r = o.r == null ? d * 0.16 : o.r, mur = o.mur || 'pise', soub = o.soub == null ? 0.65 : o.soub;
      if (soub > 0) P.mettre(o.soubMat || 'galets', boite(w + 0.08, soub, d + 0.08, 0, 0, 0));
      P.mettre(mur, boite(w, H - soub, d, 0, soub, 0));
      if (o.toit4) toit4(P, w, d, H, r, o.deb || 0.55, o.toit || 'tuile');
      else {
        var sh = new THREE.Shape(); sh.moveTo(-d / 2, H); sh.lineTo(d / 2, H); sh.lineTo(0, H + r); sh.lineTo(-d / 2, H);
        var gp = extr(sh, w); gp.translate(0, 0, -w / 2); gp.rotateY(PI / 2); uvMonde(gp); P.mettre(o.murPignon || mur, gp);
        toit2(P, w, d, H, r, o);
      }
      if (mur.indexOf('enduit') === 0 && o.chainage !== false) chainage(P, w, d, H, soub, o.chainMat || 'pierre');
      return { w: w, d: d, H: H, r: r };
    }
    function yToit(m, z) { return m.H + m.r - Math.abs(z) * m.r / (m.d / 2); }
    // Maison de village tirée au sort (logis, parfois une grange au bout), autour de la place et le long des routes
    var VOLETS = ['voletVert', 'voletGris', 'voletBleu', 'voletBrun', 'voletRouge', 'voletGris', 'voletOcre'];
    function maisonAuto(P, o) {
      var w = o.w, d = o.d, et = o.etages || 2, H = et === 1 ? 3.5 : 6.3, volet = o.volet || choix(VOLETS);
      var mur = o.mur || choix(['pise', 'pise', 'pise2', 'pise3', 'pise', 'enduit', 'enduitSable']);
      var m = maison(P, { w: w, d: d, H: H, r: o.r || d * 0.15, mur: mur, toit: o.toit || choix(['tuile', 'tuile', 'tuile2', 'tuile3']), debS: o.debS, debN: o.debN });
      var gL = o.grange ? Math.min(6, w * 0.36) : 0, F = facade(P, w, d, 'S');
      var x0 = -w / 2 + 1.2, x1 = w / 2 - gL - 1.2, n = Math.max(2, Math.round((x1 - x0) / 2.5) + 1), px = (x1 - x0) / (n - 1), ip = Math.floor((n - 1) / 2);
      var pc = choix(['porteVerte', 'porteRouge', 'porteBleue', 'porteBois']);
      for (var i = 0; i < n; i++) {
        var x = x0 + i * px;
        if (i === ip) porte(F, x, 1.0, 2.15, { couleur: pc }); else fenetre(F, x, 0.95, 0.95, 1.3, { volet: volet });
        if (et > 1) fenetre(F, x, 3.85, 0.9, 1.25, { volet: volet });
      }
      if (gL) { grange(F, w / 2 - gL / 2, gL - 1.3, Math.min(3.4, H - 0.7), { ouvert: rnd() < 0.4 }); if (et > 1) F.mettre('ombre', boite(1.1, 0.9, 0.03, w / 2 - gL / 2, 4.3, 0)); }
      var Fn = facade(P, w, d, 'N');
      for (i = 0; i < n; i += 2) fenetre(Fn, -(x0 + i * px), et > 1 ? 3.85 : 1.0, 0.7, 0.95, { volet: volet, fleurs: false });
      if (et > 1 && rnd() < 0.6) porte(Fn, -(x0 + px), 0.9, 2.05, { couleur: pc });
      var Fe = facade(P, w, d, 'E'), Fw = facade(P, w, d, 'W');
      if (!gL) fenetre(Fe, rnd() < 0.5 ? -0.9 : 0.9, et > 1 ? 3.9 : 1.0, 0.8, 1.1, { volet: volet });
      fenetre(Fw, 0.9, 1.0, 0.8, 1.1, { volet: volet });
      Fe.mettre('ombre', boite(0.5, 0.5, 0.03, 0, H + m.r * 0.35, 0)); Fw.mettre('ombre', boite(0.5, 0.5, 0.03, 0, H + m.r * 0.35, 0));
      var cx = -w / 2 + 1.4 + rnd() * 1.5, cz = rnd() < 0.5 ? 0.55 : -0.55;
      cheminee(P, cx, cz, yToit(m, cz) - 0.3, H + m.r - yToit(m, cz) + 1.2, o.fumee);
      if (w > 11 && !gL) cheminee(P, w / 2 - 1.6, -cz, yToit(m, cz) - 0.3, H + m.r - yToit(m, cz) + 1.1);
      if (o.banc) banc(P, x0 + px * (ip + 0.5), d / 2 + 0.45, 0);
      return m;
    }
    function banc(P, x, z, ry) {
      var B = P.sous(x, 0, z, ry);
      B.mettre('boisBrut', boite(1.6, 0.05, 0.4, 0, 0.44, 0)); B.mettre('boisBrut', boite(1.6, 0.3, 0.05, 0, 0.55, -0.2));
      [-0.7, 0.7].forEach(function (s) { B.mettre('fer', boite(0.05, 0.44, 0.38, s, 0, 0)); B.mettre('fer', boite(0.05, 0.42, 0.05, s, 0.44, -0.2)); });
    }
    function lampadaire(P, x, z, h) {
      h = h || 3.6; P.mettre('fer', cyl(0.05, 0.08, h, x, 0, z, 8)); P.mettre('fer', cyl(0.14, 0.16, 0.25, x, 0, z, 8));
      P.mettre('fer', pyramide(0.42, 0.22, x, h + 0.5, z)); P.mettre('lanterne', boite(0.26, 0.46, 0.26, x, h + 0.05, z)); P.mettre('fer', boite(0.34, 0.05, 0.34, x, h, z));
      LAMPES.push(P.point(x, 0, z));
    }
    function velo(P, x, z, ry, cle) {
      var V = P.sous(x, 0, z, ry, 0, 0.18);
      [-0.52, 0.52].forEach(function (s) { var t = new THREE.TorusGeometry(0.33, 0.025, 6, 16); t.rotateY(PI / 2); t.translate(0, 0.35, s); V.mettre('pneu', t); });
      [[0, 0.35, -0.52, 0, 0.75, 0.05], [0, 0.75, 0.05, 0, 0.35, 0.52], [0, 0.35, -0.52, 0, 0.8, -0.35], [0, 0.8, -0.35, 0, 0.75, 0.05], [0, 0.8, -0.35, 0, 1.0, -0.4], [0, 0.75, 0.05, 0, 0.9, 0.1]]
        .forEach(function (c) { V.mettre(cle || 'ferVert', tube([c[0], c[1], c[2]], [c[3], c[4], c[5]], 0.018)); });
      V.mettre('noir', boite(0.5, 0.03, 0.05, 0, 1.0, -0.4)); V.mettre('noir', boite(0.12, 0.05, 0.24, 0, 0.92, 0.12));
      return V;
    }
    function murClos(P, x0, z0, x1, z1, h, cle) {
      var l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), M = P.sous((x0 + x1) / 2, 0, (z0 + z1) / 2, a);
      M.mettre('galets', boite(0.5, 0.5, l, 0, 0, 0)); M.mettre(cle || 'pise', boite(0.46, h - 0.5, l, 0, 0.5, 0));
      M.mettre('tuile', boite(0.7, 0.07, l + 0.1, 0, h, 0));
      var f = new THREE.CylinderGeometry(0.13, 0.13, l + 0.1, 6, 1, false, 0, PI); f.rotateX(PI / 2); f.rotateZ(PI / 2); f.translate(0, h + 0.05, 0); M.mettre('tuile', uvEch(f, 1, l));
    }
    function cloture(P, pts, cle) {
      for (var i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 2.4));
        for (var k = 0; k <= n; k++) { var t = k / n; P.mettre(cle || 'boisGris', boite(0.1, 1.15, 0.1, a[0] + (b[0] - a[0]) * t, 0, a[1] + (b[1] - a[1]) * t)); }
        var M = P.sous((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, ang);
        M.mettre(cle || 'boisGris', boite(0.05, 0.09, l, 0.05, 0.5, 0)); M.mettre(cle || 'boisGris', boite(0.05, 0.09, l, 0.05, 0.92, 0));
      }
    }
    function botte(P, x, z, ry) { var g = new THREE.CylinderGeometry(0.75, 0.75, 1.2, 16); g.rotateZ(PI / 2); g.rotateY(ry || 0); g.translate(x, 0.75, z); P.mettre('paille', uvEch(g, 4.7, 1.2)); }
    function tracteur(P, x, z, ry) {
      var R = P.sous(x, 0, z, ry);
      R.mettre('tracteur', boite(0.9, 0.7, 2.2, 0, 0.6, 0.3)); R.mettre('tracteur', boite(0.75, 0.55, 1.2, 0, 1.25, 0.8)); R.mettre('noir', boite(0.7, 0.5, 0.06, 0, 0.75, 1.42));
      R.mettre('fer', cyl(0.05, 0.05, 0.8, 0.25, 1.75, 1.0, 6)); R.mettre('noir', boite(0.5, 0.08, 0.45, 0, 1.6, -0.45)); R.mettre('noir', boite(0.5, 0.5, 0.06, 0, 1.65, -0.7));
      [[-0.72, 0.75, -0.5, 0.75, 0.42], [0.72, 0.75, -0.5, 0.75, 0.42], [-0.6, 0.42, 1.1, 0.42, 0.25], [0.6, 0.42, 1.1, 0.42, 0.25]].forEach(function (r) {
        var g = new THREE.CylinderGeometry(r[3], r[3], r[4], 16); g.rotateZ(PI / 2); g.translate(r[0], r[1], r[2]); R.mettre('pneu', g);
        var j = new THREE.CylinderGeometry(r[3] * 0.55, r[3] * 0.55, r[4] + 0.02, 10); j.rotateZ(PI / 2); j.translate(r[0], r[1], r[2]); R.mettre('tracteur', j);
      });
    }
    function puits(P, x, z) {
      P.mettre('pierre', cyl(0.85, 0.9, 0.85, x, 0, z, 14)); P.mettre('ombre', cyl(0.62, 0.62, 0.02, x, 0.86, z, 14));
      [-0.75, 0.75].forEach(function (s) { P.mettre('poutre', boite(0.12, 1.6, 0.12, x + s, 0.8, z)); });
      P.mettre('poutre', boite(1.7, 0.1, 0.1, x, 2.3, z)); P.mettre('tuile', boite(1.9, 0.06, 1.0, x, 2.45, z));
      P.mettre('fer', cyl(0.01, 0.01, 0.9, x, 1.4, z, 4)); P.mettre('boisBrut', cyl(0.14, 0.12, 0.25, x, 1.15, z, 8));
    }
    function cloche(r, h) { var p = [[0, h], [r * 0.25, h], [r * 0.45, h * 0.92], [r * 0.55, h * 0.6], [r * 0.7, h * 0.25], [r, 0.02], [r * 0.98, 0]].map(function (q) { return new THREE.Vector2(q[0], q[1]); }); return new THREE.LatheGeometry(p, 16); }
    function drapeau(parent, P, x, y, z, ry, couleurs, w, h) {
      var c = toile(96, 64), k = c.getContext('2d'), n = couleurs.length;
      couleurs.forEach(function (col, i) { k.fillStyle = col; k.fillRect(i * 96 / n, 0, 96 / n + 1, 64); });
      var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      var g = new THREE.PlaneGeometry(w || 1.5, h || 1.0, 10, 3); g.translate((w || 1.5) / 2, 0, 0);
      var m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.8 })); m.castShadow = true;
      var base = g.attributes.position.array.slice();
      poser(P, m, x, y, z, ry, parent); DRAPEAUX.push({ g: g, base: base, ph: rnd() * 6 }); return m;
    }
    function horloge(F2, parent, x, y, z, ry, r, double) {
      var mat = MAT.cadran || (MAT.cadran = new THREE.MeshStandardMaterial({ map: texture(peindreCadran()), roughness: 0.6, transparent: true }));
      var grp = new THREE.Group();
      (double ? [0, PI] : [0]).forEach(function (f) {
        var face = new THREE.Group(); face.rotation.y = f;
        var c = new THREE.Mesh(new THREE.CircleGeometry(r, 32), mat); c.position.z = 0.03; face.add(c);
        var bord = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.06, 6, 32), MAT.fer); bord.position.z = 0.03; face.add(bord);
        var hh = new THREE.Mesh(new THREE.BoxGeometry(r * 0.09, r * 0.52, 0.02).translate(0, r * 0.22, 0), MAT.noir), mm = new THREE.Mesh(new THREE.BoxGeometry(r * 0.06, r * 0.8, 0.02).translate(0, r * 0.36, 0), MAT.noir);
        hh.position.z = 0.05; mm.position.z = 0.065; face.add(hh); face.add(mm); AIGUILLES.push({ h: hh, m: mm });
        if (double) { var dos = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.06, 24).rotateX(PI / 2), MAT.fer); face.add(dos); }
        grp.add(face);
      });
      if (double) { var tige = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.4, 0.04), MAT.fer); tige.position.y = r + 0.2; grp.add(tige); }
      poser(F2, grp, x, y, z, ry, parent);
    }

    // ---------------------------------------------------------------- Les fermes de la grand-rue : crépi usé, arcs de brique, volets passés, granges à porte charretière
    // Arc segmentaire de briques posées en rayons au-dessus d'une baie (y = naissance de l'arc, f = flèche, ep = hauteur des briques)
    function vousseaux(F, x, y, w, f, ep) {
      f = f || Math.max(0.12, w * 0.15); ep = ep || 0.23;
      var R = (w * w / 4 + f * f) / (2 * f), cy = y + f - R, a = Math.asin(Math.min(0.999, (w / 2 + 0.08) / R)), n = Math.max(5, Math.round(2 * a * (R + ep / 2) / 0.12)), pas = 2 * a / n;
      for (var k = 0; k < n; k++) {
        var th = PI / 2 + a - (k + 0.5) * pas, g = new THREE.BoxGeometry(Math.max(0.04, pas * (R + ep / 2) - 0.014), ep, 0.07);
        g.translate(0, R + ep / 2, 0); g.rotateZ(th - PI / 2); g.translate(x, cy, 0.035); F.mettre(k % 3 === 1 ? 'brique2' : 'brique', g);
      }
    }
    // Piédroits de briques harpés de part et d'autre d'une porte
    function jambages(F, x, w, y0, h) {
      for (var y = y0, k = 0; y < y0 + h - 0.05; y += 0.115, k++) { var l = k % 2 ? 0.24 : 0.12; [-1, 1].forEach(function (s) { F.mettre(k % 3 === 2 ? 'brique2' : 'brique', boite(l, 0.105, 0.06, x + s * (w / 2 + l / 2), y, 0.02)); }); }
    }
    function baieF(F, x, y, w, h, o) {
      fenetre(F, x, y, w, h, { volet: o.volet, allume: o.allume, linteau: o.brique ? 'brique' : 'poutre', fleurs: o.fleurs, appui: o.brique ? 'brique' : 'pierre' });
      if (o.brique) vousseaux(F, x, y + h + 0.16, w + 0.25, (w + 0.25) * 0.13);
    }
    function porteCharretiere(F, x, w, h, o) {
      grange(F, x, w, h, { ouvert: o.ouvert, bois: o.bois || choix(['boisGris', 'porteBois', 'voletVieux', 'boisGris']) });
      if (o.brique) { vousseaux(F, x, h + 0.34, w + 0.5, (w + 0.5) * 0.14, 0.3); jambages(F, x, w + 0.06, 0, h + 0.3); }
    }
    // Un appentis contre un mur : poteaux, toit à un pan, et dessous du bois de chauffage, un tracteur ou une voiture
    function appentis(G, l, p, h, cle) {
      var drop = 0.8, a = Math.atan2(drop, p), run = p + 0.4, len = run / Math.cos(a);
      [-l / 2 + 0.25, l / 2 - 0.25].concat(l > 5 ? [0] : []).forEach(function (x) { G.mettre('poutre', boite(0.16, h - drop - 0.1, 0.16, x, 0, p)); });
      G.mettre('poutre', boite(l, 0.16, 0.18, 0, h - drop - 0.12, p));
      var t = new THREE.BoxGeometry(l + 0.3, 0.07, len); t.translate(0, 0, len / 2); t.rotateX(a); t.translate(0, h, 0.02); G.mettre(cle || 'meca', uvMonde(t));
      var q = rnd();
      if (q < 0.5) { G.mettre('boisBrut', boite(l * 0.7, 1.3, 0.9, -l * 0.1, 0, p * 0.45)); for (var k = 0; k < 14; k++) { var b = new THREE.CylinderGeometry(0.09, 0.09, 0.05, 7); b.rotateX(PI / 2); b.translate(-l * 0.45 + rnd() * l * 0.7, 0.12 + rnd() * 1.1, p * 0.45 + 0.46); G.mettre('pain', b); } }
      else if (q < 0.75) tracteur(G, 0, p * 0.5, PI / 2 + 0.1);
      return G;
    }
    var CREPIS = ['crepiBeige', 'crepiOcre', 'crepiSable', 'crepiBeige', 'crepiGris', 'crepiRose', 'crepiOcre'], VOLETS_F = ['voletPasse', 'voletBrun', 'voletTaupe', 'voletVieux', 'voletPasse', 'voletGris'];
    // La ferme de la grand-rue : un logis à étage au crépi passé (tuiles creuses), prolongé d'une grange haute ou basse (tuiles mécaniques)
    function fermeRue(P, f) {
      var w = f.w, d = f.d, brique = rnd() < 0.62, volet = choix(VOLETS_F), crepi = choix(CREPIS), fumee = rnd() < 0.35;
      var Lh = clamp(Math.round(w * entre(0.42, 0.55)), 7, 12), Lg = w - Lh, s = f.pignon ? 1 : (rnd() < 0.5 ? -1 : 1);
      if (Lg < 4.5) { Lh = w; Lg = 0; }
      var xh = s * (w / 2 - Lh / 2), xg = -s * (w / 2 - Lg / 2), H = entre(5.9, 6.4), Ph = P.sous(xh, 0, 0), soub = rnd() < 0.45 ? 0.6 : 0.35;
      var m = maison(Ph, { w: Lh, d: d, H: H, r: d * 0.12, mur: crepi, soub: soub, soubMat: soub > 0.5 ? 'galets' : 'pierre', toit: rnd() < 0.5 ? 'tuileP' : 'tuileP2', debS: 0.6, debN: 0.5 });
      f.crepi = crepi;
      var S = facade(Ph, Lh, d, 'S'), N = facade(Ph, Lh, d, 'N'), n = Math.max(2, Math.round((Lh - 2.5) / 2.3) + 1), x0 = -Lh / 2 + 1.25, px = (Lh - 2.5) / (n - 1), ip = Math.floor(rnd() * n);
      var pc = choix(['porteBois', 'porteVerte', 'voletVieux', 'porteBois', 'porteRouge']);
      for (var i = 0; i < n; i++) {
        var x = x0 + i * px;
        if (i === ip) { porte(S, x, 1.0, 2.15, { couleur: pc, marches: 1, pierre: brique ? 'brique' : 'pierre' }); if (brique) vousseaux(S, x, 2.68, 1.5, 0.2); f.porte = Ph.point(x, 0, d / 2 + 1.2); }
        else baieF(S, x, 0.95, 0.95, 1.3, { volet: volet, brique: brique });
        baieF(S, x, 3.65, 0.9, 1.2, { volet: volet, brique: brique && rnd() < 0.8 });
      }
      for (i = 0; i < n; i += 2) baieF(N, -(x0 + i * px), 3.65, 0.75, 1.0, { volet: volet, fleurs: false });
      if (rnd() < 0.6) porte(N, -(x0 + px * Math.min(n - 1, 1)), 0.9, 2.05, { couleur: pc, marches: 0 }); else baieF(N, -(x0 + px), 1.0, 0.8, 1.0, { volet: volet, fleurs: false });
      var G = facade(Ph, Lh, d, s > 0 ? 'E' : 'W');
      if (f.pignon) { [-1.6, 1.6].forEach(function (gx) { baieF(G, gx, 0.95, 0.95, 1.3, { volet: volet, brique: brique }); baieF(G, gx, 3.65, 0.9, 1.2, { volet: volet, brique: brique }); }); }
      else baieF(G, rnd() < 0.5 ? -0.9 : 0.9, 3.7, 0.8, 1.1, { volet: volet });
      G.mettre('ombre', boite(0.45, 0.45, 0.03, 0, H + m.r * 0.4, 0));
      var cz = rnd() < 0.5 ? 0.6 : -0.6; cheminee(Ph, s * (Lh / 2 - 1.4), cz, yToit(m, cz) - 0.3, H + m.r - yToit(m, cz) + 1.1, fumee);
      if (rnd() < 0.3) banc(S, x0 + px * (ip + (ip < n - 1 ? 0.5 : -0.5)), 0.45, 0);
      f.fil = Ph.point(x0 + px * ip + 0.6, H - 0.6, d / 2 + 0.06);
      if (Lg) {
        var Hg = rnd() < 0.55 ? H + entre(0.3, 0.8) : H - entre(0.4, 0.9), Pg = P.sous(xg, 0, 0);
        maison(Pg, { w: Lg, d: d, H: Hg, r: d * 0.13, mur: choix(['crepiGris', 'pise', 'pise2', crepi, 'crepiGris']), soub: 0.4, soubMat: 'galets', toit: rnd() < 0.7 ? 'meca' : 'mecaBrun', debS: 0.75, debN: 0.55 });
        var Sg = facade(Pg, Lg, d, 'S'), nb = Lg > 10.5 ? 2 : 1, lw = Math.min(3.4, Lg / nb - 1.4);
        for (var b = 0; b < nb; b++) porteCharretiere(Sg, nb === 1 ? 0 : (b ? 1 : -1) * Lg / 4, lw, 3.3, { ouvert: rnd() < 0.3, brique: brique && rnd() < 0.75 });
        if (Hg > 6.1) { Sg.mettre('ombre', boite(1.1, 0.95, 0.03, nb === 1 ? 0 : -Lg / 4, Hg - 1.55, 0)); Sg.mettre('voletVieux', boite(0.55, 0.95, 0.05, (nb === 1 ? 0 : -Lg / 4) - 0.3, Hg - 1.55, 0.04)); }
        [-1, 1].forEach(function (k) { if (Lg > 6) Sg.mettre('ombre', boite(0.14, 0.7, 0.03, k * (Lg / 2 - 0.8), Hg - 2.2, 0)); });
        var Gg = facade(Pg, Lg, d, s > 0 ? 'W' : 'E'); Gg.mettre('ombre', boite(0.9, 0.9, 0.03, 0, Hg - 0.5, 0));
        if (rnd() < 0.5) appentis(Gg, d, 3.0, 3.3, rnd() < 0.6 ? 'meca' : 'tole');
      } else if (rnd() < 0.4) appentis(facade(Ph, Lh, d, s > 0 ? 'W' : 'E'), d, 2.8, 3.2, 'meca');
      return m;
    }
    // La grange en équerre, derrière la ferme
    function grangeAile(P, a) {
      var H = entre(5.2, 6.4);
      maison(P, { w: a.w, d: a.d, H: H, r: a.d * 0.14, mur: choix(['pise', 'pise2', 'crepiGris', 'pise3']), soub: 0.4, soubMat: 'galets', toit: choix(['meca', 'meca', 'mecaBrun', 'tole']), debS: 0.7, debN: 0.5 });
      var S = facade(P, a.w, a.d, 'S'); porteCharretiere(S, -a.w / 4, 3.0, 3.0, { ouvert: rnd() < 0.5, brique: rnd() < 0.4 }); S.mettre('ombre', boite(1.0, 0.9, 0.03, a.w / 4, H - 1.5, 0));
      if (rnd() < 0.5) appentis(facade(P, a.w, a.d, rnd() < 0.5 ? 'E' : 'W'), a.d, 3.0, 3.2, 'tole');
    }
    // Muret crépi coiffé de tuiles ou d'une pierre plate, piliers de portail
    function muret(P, x0, z0, x1, z1, h, cle, tuile) {
      var l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.3) return;
      var M = P.sous((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0));
      M.mettre(cle || 'crepiBeige', boite(0.32, h, l, 0, 0, 0));
      if (tuile) { M.mettre('tuileP', boite(0.5, 0.06, l + 0.08, 0, h, 0)); var f = new THREE.CylinderGeometry(0.11, 0.11, l + 0.08, 6, 1, false, 0, PI); f.rotateX(PI / 2); f.rotateZ(PI / 2); f.translate(0, h + 0.05, 0); M.mettre('tuileP', uvEch(f, 1, l)); }
      else M.mettre('pierre', boite(0.42, 0.08, l + 0.06, 0, h, 0));
    }
    function pilier(P, x, z, h, cle) { P.mettre(cle || 'crepiBeige', boite(0.5, h, 0.5, x, 0, z)); P.mettre('pierre', boite(0.62, 0.1, 0.62, x, h, z)); P.mettre('pierre', pyramide(0.5, 0.22, x, h + 0.1, z)); }
    function boiteLettres(P, x, z, ry) {
      var B = P.sous(x, 0, z, ry), c = choix(['ferVert', 'zinc', 'blanc', 'voletBrun', 'ferVert']);
      B.mettre('fer', cyl(0.03, 0.03, 1.0, 0, 0, 0, 5)); B.mettre(c, boite(0.38, 0.32, 0.28, 0, 1.0, 0)); B.mettre(c, boite(0.42, 0.04, 0.32, 0, 1.32, 0)); B.mettre('noir', boite(0.22, 0.02, 0.01, 0, 1.22, 0.142));
    }
    // Une voiture garée : caisse, habitacle vitré, roues
    function voiture(P, x, z, ry, cle) {
      var V = P.sous(x, 0, z, ry), c = cle || choix(['autoBlanc', 'autoBlanc', 'autoGris', 'autoBleu', 'autoRouge', 'autoGris', 'autoVert']);
      V.mettre(c, boite(1.72, 0.6, 4.0, 0, 0.32, 0)); V.mettre(c, boite(1.66, 0.12, 1.2, 0, 0.92, 1.35));
      var sh = new THREE.Shape(); sh.moveTo(-1.55, 0.9); sh.lineTo(0.85, 0.9); sh.lineTo(0.25, 1.42); sh.lineTo(-1.3, 1.42); sh.lineTo(-1.55, 0.9);
      var cab = extr(sh, 1.54); cab.translate(0, 0, -0.77); cab.rotateY(-PI / 2); V.mettre('vitre', cab);
      V.mettre(c, boite(1.52, 0.06, 1.62, 0, 1.42, -0.53)); [-0.74, 0.74].forEach(function (s2) { V.mettre(c, boite(0.06, 0.5, 0.1, s2, 0.92, -0.42)); });
      [[-0.8, 1.25], [0.8, 1.25], [-0.8, -1.25], [0.8, -1.25]].forEach(function (r) { var g = new THREE.CylinderGeometry(0.31, 0.31, 0.2, 12); g.rotateZ(PI / 2); g.translate(r[0], 0.31, r[1]); V.mettre('pneu', g); });
      [-0.6, 0.6].forEach(function (s2) { V.mettre('blanc', boite(0.3, 0.1, 0.04, s2, 0.72, 2.0)); V.mettre('rouge', boite(0.3, 0.1, 0.04, s2, 0.74, -2.0)); });
    }
    // Les poteaux électriques en bois et leurs fils : ce qui fait la rue de village (fils tendus de poteau en poteau, branchements vers les maisons)
    var FILS = [], POTEAUX = [];
    function poteau(x, z, ry, h, beton) {
      var y = alt(x, z), Pp = new Pen(LD, mat4(x, y, z, ry));
      if (beton) { var gb = new THREE.CylinderGeometry(0.1, 0.17, h + 0.4, 4); gb.rotateY(PI / 4); gb.scale(1, 1, 0.75); gb.translate(0, h / 2 - 0.2, 0); Pp.mettre('betonPoteau', uvEch(gb, 1, h)); }
      else Pp.mettre('poteau', cyl(0.1, 0.14, h + 0.4, 0, -0.4, 0, 7)); Pp.mettre('poutre', boite(1.5, 0.1, 0.1, 0, h - 0.75, 0));
      [-0.62, -0.2, 0.2, 0.62].forEach(function (o) { Pp.mettre('blanc', cyl(0.035, 0.045, 0.14, o, h - 0.65, 0, 6)); });
      Pp.mettre('noir', boite(0.14, 0.12, 0.2, 0, h - 2.0, 0.12)); Pp.mettre('fer', boite(0.04, 0.5, 0.04, 0, h - 2.3, 0.14));
      var p = { x: x, y: y, z: z, ry: ry, h: h }; POTEAUX.push(p); return p;
    }
    function filer(a, b) {
      var ca = Math.cos(a.ry), sa = Math.sin(a.ry), cb = Math.cos(b.ry), sb2 = Math.sin(b.ry), l = Math.hypot(b.x - a.x, b.z - a.z), fl = 0.35 + l * 0.009;
      [-0.62, -0.2, 0.2, 0.62].forEach(function (o) { FILS.push([a.x + o * ca, a.y + a.h - 0.56, a.z - o * sa, b.x + o * cb, b.y + b.h - 0.56, b.z - o * sb2, fl]); });
      FILS.push([a.x, a.y + a.h - 1.95, a.z, b.x, b.y + b.h - 1.95, b.z, fl * 1.4]);
    }
    function relier(liste) { for (var i = 0; i < liste.length - 1; i++) filer(liste[i], liste[i + 1]); }
    function branchement(p, q) { FILS.push([p.x, p.y + p.h - 1.95, p.z, q.x, q.y, q.z, 0.25 + Math.hypot(q.x - p.x, q.z - p.z) * 0.012]); }

    // ---------------------------------------------------------------- Le pays (mètres ; nord = -z, est = +x)
    // Un village-rue au pied de la Côtière : la grand-rue du nord au sud, le carrefour de la croix au milieu, le ruisseau, puis le
    // bourg voisin au sud, son église et les ruines de son château. À l'ouest, la Côtière boisée monte au plateau de la Dombes et à ses
    // mas ; à l'est, les champs, la forêt alluviale, l'Ain large et ses grèves de galets blancs ; au-delà, la ligne bleue du Bugey.
    var R_SOL = 140, TS = 2 * R_SOL, R_LOIN = 650, HC = 16, LARG_COT = 34, AIN_L = 13;
    function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
    function coteA(z) { return -62 + 18 * sstep(40, 125, z) + 4 * Math.sin(z * 0.023 + 0.7); }   // le pied de la Côtière
    function alt(x, z) { var u = coteA(z) - x, bc = baieCote(z); if (bc) u -= bc * (1 - sstep(16, 34, u)); var s = u / LARG_COT; if (s <= 0) return 0; if (s >= 1) return HC; return HC * s * s * (3 - 2 * s) + s * (1 - s) * 7 * (vn(x * 0.07 + 3.3, z * 0.07 - 1.1) - 0.5); }
    function ainX(z) { return 95 + 13 * Math.sin(z * 0.0115 + 2.1) + 5 * Math.sin(z * 0.029 + 0.4); }   // l'axe de l'Ain
    function ainK(z) { return -0.0017193 * Math.sin(z * 0.0115 + 2.1) - 0.004205 * Math.sin(z * 0.029 + 0.4); }   // sa courbure : les grèves se posent dans le creux des méandres
    function greveO(z) { return 3 + clamp(-ainK(z) * 4200, 0, 15); }
    function greveE(z) { return 3 + clamp(ainK(z) * 4200, 0, 15); }
    var GUING = [72, 24], PAR = { x0: -59, z0: -2, x1: -25, z1: 30 };
    // Le parc Ainterexpo, sur la rive est : son repère (x, z), sa clairière (x0 à x1, z0 à z1), le cercle où la caméra peut viser
    // (centre cx, z ; rayon cr, il touche celui du village), la passerelle qui part de la guinguette (pz, de pxa à pxb).
    // Rien ici ne consomme le tirage du village.
    var PARC = { x: 156, z: 8, x0: 125, z0: -30, x1: 190, z1: 48, cx: 142, cr: 42, pz: 22, pxa: 81, pxb: 128 };
    // Le parc tire au sort avec sa propre graine : le tirage du village reprend ensuite exactement où il en était
    function tirageParc(fn) { var avant = graine; graine = 20270417; try { return fn(); } finally { graine = avant; } }
    function auParc(x, z, m) { m = m || 0; return (x > PARC.x0 + 1 - m && x < PARC.x1 - 2 + m && z > PARC.z0 + 2 - m && z < PARC.z1 - 2 + m) || (Math.abs(z - PARC.pz) < 3.5 + m && x > PARC.pxa - 3 - m && x < PARC.pxb + m); }
    function auJardin(x, z, m) { m = m || 0; return x > PAR.x0 - m && x < PAR.x1 + m && z > PAR.z0 - m && z < PAR.z1 + m; }
    // La maison, en haut du grand jardin, au bord de la route de la Côtière (repère : x vers l'est le long de la route, z vers le jardin) ;
    // l'ancienne mairie-école reste au cœur du village, en décor
    var MAISON = { x: -41.36, z: 3.33, ry: -0.2166 }, MAIRIE0 = { x: -11.5, z: -34, ry: PI / 2 }, VACHES_H = [];
    function versMaison(lx, lz) { var c = Math.cos(MAISON.ry), s = Math.sin(MAISON.ry); return [MAISON.x + lx * c + lz * s, MAISON.z - lx * s + lz * c]; }
    function dansMaison(x, z) { var c = Math.cos(MAISON.ry), s = Math.sin(MAISON.ry), dx = x - MAISON.x, dz = z - MAISON.z; return [c * dx - s * dz, s * dx + c * dz]; }
    // Le pied de la pente recule de quelques mètres derrière le hameau : la ferme et le chemin sont à plat
    function baieCote(z) { return 9 * sstep(-46, -30, z) * (1 - sstep(24, 40, z)); }
    // Pas d'arbre au hasard sur le hameau : la maison et son jardin, le bâtiment d'en face, le pré aux vaches, la ferme, le pré de la pente
    function sansArbre(x, z) {
      if (x > -60 && x < -23.5 && z > -9.5 && z < 31) return true;
      if (x > -54.5 && x < -23.5 && z > -29 && z <= -9.5) return true;
      if (x > -62 && x < -41 && z > -44 && z < -29) return true;
      return z > -41 && z < 30 && x <= -54 && x > -99 + (h2(z * 0.11, 3.7) - 0.5) * 8;
    }
    // Ni touffe ni fleur sauvage sur les sols durs du hameau (cour, route, bâtiments, chemins)
    var CHEMIN_H = [[-58.6, -12.6], [-59.4, -6], [-59.6, 5], [-60.3, 15], [-62.5, 23.5], [-66.5, 30.5], [-72, 36.5], [-79, 41]];
    function solDur(x, z) {
      var l = dansMaison(x, z); if (l[0] > -17 && l[0] < 14.5 && l[1] > -33 && l[1] < 11) return true;
      if (x > -61.5 && x < -57 && z > -45 && z < -10) return true;
      for (var i = 0; i < CHEMIN_H.length - 1; i++) { var a = CHEMIN_H[i], b = CHEMIN_H[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < 2.6) return true; }
      return false;
    }
    // Un arbre posé à la main, sans tirage au sort
    function arbreFixe(type, x, z, s, ry) { ARBRES[type].push({ x: x, z: z, y: alt(x, z), s: s || 1, ry: ry || 0, t: 0.9 + h2(x * 0.37, z * 0.41) * 0.2 }); }
    function zone(x, z) {
      var c = ainX(z), o = c - AIN_L - greveO(z), e = c + AIN_L + greveE(z);
      if (x > o && x < e) return 'riv';
      if (x <= o && x > o - 20 - 5 * vn(z * 0.05, 2.7)) return Math.hypot(x - GUING[0], z - GUING[1]) < 17 ? 'clair' : 'foret';
      if (x >= e && x < e + 150) return 'foret';
      if (auJardin(x, z, 0)) return 'jardin';
      var ca = coteA(z);
      if (x < ca + 2 && x > ca - LARG_COT - 2) return 'cote';
      if (x <= ca - LARG_COT - 2) return 'plateau';
      if (Math.abs(x - rueX(z)) < 30 && Math.abs(z) < 190) return 'village';
      return 'plaine';
    }
    var RUE = [[12, -660], [10, -320], [7, -150], [5, -100], [2, -55], [0, -22], [0, 0], [-2, 28], [-3, 52], [-1, 82], [3, 112], [8, 145], [15, 320], [22, 660]];
    var COTE_R = [[-9, -1.2], [-24, -4], [-40, -7.5], [-56, -11], [-70, -14], [-84, -17], [-98, -20], [-120, -23], [-160, -27], [-300, -40], [-660, -60]];
    var GREVE_R = [[9, 1.2], [24, 3.5], [40, 8], [54, 14], [64, 19]];
    var RUELLES = [[[-3.5, -82], [-18, -83], [-34, -86], [-48, -90]], [[-1.5, 104], [-14, 106], [-28, 109], [-40, 113]], [[-31, -5.4], [-31, -1.5]]];
    var CHEMINS = [
      [[-48, -90], [-60, -94], [-74, -98], [-88, -101], [-104, -104], [-130, -108], [-180, -112], [-300, -120]],
      [[-40, 113], [-50, 110], [-62, 104], [-76, 99], [-92, 96], [-120, 94], [-180, 92], [-300, 96]],
      [[-99, -20], [-104, -30], [-110, -40]],
      [[-96, -19.5], [-99, -2], [-100, 8], [-98, 32], [-102, 50], [-110, 60]],
      [[64, 19], [74, 6], [80, -12], [83, -32], [84, -56], [82, -80], [80, -120], [72, -200]],
      [[64, 19], [70, 34], [76, 50], [80, 64]],
      [[9, -70], [26, -71], [44, -74], [62, -78]]
    ];
    var RUI = [[-66, 33], [-52, 39], [-38, 44], [-24, 48], [-10, 50.5], [-3, 52], [6, 54], [18, 56.5], [32, 60], [46, 65], [58, 70], [70, 74], [80, 77], [90, 80]];
    var ETANG = { x: -120, z: 22, r: 11 }, EY = HC;
    function lisse(pts, pas) {
      var c = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], 0, p[1]); }), false, 'centripetal'), n = Math.max(2, Math.round(c.getLength() / (pas || 2)));
      return c.getSpacedPoints(n).map(function (v) { return [v.x, v.z]; });
    }
    var RUE_F = lisse(RUE, 2);
    function rueX(z) {
      var a = 0, b = RUE_F.length - 1;
      if (z <= RUE_F[0][1]) return RUE_F[0][0];
      if (z >= RUE_F[b][1]) return RUE_F[b][0];
      while (b - a > 1) { var m = (a + b) >> 1; if (RUE_F[m][1] < z) a = m; else b = m; }
      var p = RUE_F[a], q = RUE_F[b]; return p[0] + (q[0] - p[0]) * (z - p[1]) / Math.max(1e-6, q[1] - p[1]);
    }
    function proche(pts) { return pts.filter(function (p) { return Math.hypot(p[0], p[1]) < R_SOL + 8; }); }
    var RUE_L = proche(RUE_F), COTE_F = lisse(COTE_R, 2), COTE_L = proche(COTE_F), GREVE_L = lisse(GREVE_R, 2), RL_L = RUELLES.map(function (p) { return lisse(p, 1.5); });
    var CH_F = CHEMINS.map(function (p) { return lisse(p, 2); }), CH_L = CH_F.map(proche), RUI_L = lisse(RUI, 1.5);
    function croise(A, B) {
      for (var i = 0; i < A.length - 1; i++) for (var j = 0; j < B.length - 1; j++) {
        var p = A[i], r = [A[i + 1][0] - p[0], A[i + 1][1] - p[1]], q = B[j], s = [B[j + 1][0] - q[0], B[j + 1][1] - q[1]], den = r[0] * s[1] - r[1] * s[0];
        if (Math.abs(den) < 1e-9) continue;
        var t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / den, u = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { x: p[0] + r[0] * t, z: p[1] + r[1] * t, a: Math.atan2(r[0], r[1]), b: Math.atan2(s[0], s[1]) };
      }
      return null;
    }
    function decale(pts, d) {
      return pts.map(function (p, i) {
        var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1;
        return [p[0] - tz / l * d, p[1] + tx / l * d];
      });
    }
    function versMonde(id, lx, lz) { var b = bat(id), c = Math.cos(b.ry), s = Math.sin(b.ry); return [b.x + lx * c + lz * s, b.z - lx * s + lz * c]; }
    var pontG = croise(RUE_L, RUI_L);
    (function () {
      var b = bat('usine'), k = 0;
      RUI_L.forEach(function (p, i) { if (Math.abs(p[0] + 40) < Math.abs(RUI_L[k][0] + 40)) k = i; });
      var p = RUI_L[k], a = RUI_L[Math.max(0, k - 2)], q = RUI_L[Math.min(RUI_L.length - 1, k + 2)];
      b.ry = Math.atan2(q[0] - a[0], q[1] - a[1]);
      var c = Math.cos(b.ry), sn = Math.sin(b.ry), lx = -5.65, lz = 0.4;
      b.x = p[0] - (lx * c + lz * sn); b.z = p[1] - (-lx * sn + lz * c); b.vue = b.ry - 0.75;
    })();

    // Emprises des bâtiments (pour le sol, l'ombre portée au pied des murs, le halo et le placement de la nature)
    var EMPRISES = [];
    function emprise(x, z, w, d, ry, m) { EMPRISES.push({ x: x, z: z, w: w + 2 * (m || 0), d: d + 2 * (m || 0), ry: ry || 0 }); }
    var FOOT = { billetterie: [13, 12.5, 0, 2.2], banque: [14, 22, 0, 5], partenaires: [22, 18, 0, 3.6], presse: [9, 10, 0, 0.6], mairie: [17, 12, 0, 1], hall: [28, 16, 0, 0],
      scene: [20, 20, 0, 2.5, 13], benevoles: [7, 6, 0, 0.8], usine: [12, 9, -1, 0], calendrier: [32, 12, 1.2, 0, 24], poste: [11, 10, 0, 0.8] };
    BATS.forEach(function (b) { var f = FOOT[b.id], c = versMonde(b.id, f[2], f[3]); b.hx = c[0]; b.hz = c[1]; b.hs = f[4] || Math.max(f[0], f[1]); emprise(c[0], c[1], f[0], f[1], b.ry); });
    // Les places tenues libres : établissements, grand jardin, carrefour, placette, ruisseau, château
    var RESERVE = [];
    function reserve(x0, z0, x1, z1) { RESERVE.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]); }
    function reserveRot(x, z, w, d, ry, m) { var c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), hx = (w * c + d * s) / 2 + m, hz = (w * s + d * c) / 2 + m; reserve(x - hx, z - hz, x + hx, z + hz); }
    function libreR(x0, z0, x1, z1) { for (var i = 0; i < RESERVE.length; i++) { var r = RESERVE[i]; if (x0 < r[2] && x1 > r[0] && z0 < r[3] && z1 > r[1]) return false; } return true; }
    BATS.forEach(function (b) { var f = FOOT[b.id]; reserveRot(b.hx, b.hz, f[0], f[1], b.ry, 2.5); });
    reserve(PAR.x0, PAR.z0, PAR.x1, PAR.z1); reserve(-12.5, -12.5, 12.5, 12.5); reserve(-24, 5, -5, 22); reserve(-22, 44, 26, 60); reserve(-64, 102, -32, 130);
    reserve(-20, 62, -9, 82); reserve(-24, 84, -4.5, 101.5);
    var PTS_VOIES = [].concat(COTE_L, GREVE_L, [].concat.apply([], RL_L), [].concat.apply([], CH_L), RUI_L).filter(function (p) { return Math.hypot(p[0], p[1]) < R_SOL + 10; });
    function surVoie(x0, z0, x1, z1, m) { for (var i = 0; i < PTS_VOIES.length; i++) { var p = PTS_VOIES[i]; if (p[0] > x0 - m && p[0] < x1 + m && p[1] > z0 - m && p[1] < z1 + m) return true; } return false; }
    // Les fermes de la grand-rue : de longs bâtiments le long de la rue, parfois le pignon sur rue, parfois une aile de grange en équerre derrière
    var FERMES = [];
    [-1, 1].forEach(function (cote) {
      var z = -136;
      while (z < 136) {
        var pignon = rnd() < 0.2, L = pignon ? choix([12, 14, 16]) : choix([14, 16, 18, 20, 22, 24, 26]), d = choix([8, 8.5, 9, 9.5, 10]), sb = entre(1.8, 6.5);
        var ln = pignon ? d : L, pr = pignon ? L : d, zc = z + ln / 2, xr = rueX(zc), xf = xr + cote * (3.6 + sb), xc = xf + cote * pr / 2;
        var x0 = Math.min(xf, xf + cote * pr), x1 = Math.max(xf, xf + cote * pr);
        if (Math.hypot(xc, zc) < R_SOL - 14 && libreR(x0 - 1.5, z - 1.5, x1 + 1.5, z + ln + 1.5) && !surVoie(x0, z, x1, z + ln, 3.2)) {
          var f = { x: xc, z: zc, ry: pignon ? (cote < 0 ? 0 : PI) : (cote < 0 ? PI / 2 : -PI / 2), w: L, d: d, cote: cote, xr: xr, xf: xf, sb: sb, pignon: pignon, z0: z, z1: z + ln };
          FERMES.push(f); reserve(x0, z, x1, z + ln); emprise(xc, zc, L, d, f.ry, 0.6);
          if (!pignon && rnd() < 0.5) {
            var w2 = choix([9, 10, 11, 12, 13]), d2 = choix([6.5, 7, 7.5, 8]), bout = rnd() < 0.5 ? -1 : 1, zd = zc + bout * (L / 2 - d2 / 2), arr = cote > 0 ? x1 : x0, xd = arr + cote * w2 / 2;
            var ax0 = Math.min(arr, arr + cote * w2), ax1 = Math.max(arr, arr + cote * w2);
            if (libreR(ax0, zd - d2 / 2 - 1, ax1, zd + d2 / 2 + 1) && !surVoie(ax0, zd - d2 / 2, ax1, zd + d2 / 2, 2.5) && Math.hypot(xd, zd) < R_SOL - 12) {
              f.aile = { x: xd, z: zd, w: w2, d: d2, ry: bout > 0 ? PI : 0 }; reserve(ax0, zd - d2 / 2, ax1, zd + d2 / 2); emprise(xd, zd, w2, d2, 0, 0.5);
            }
          }
          z += ln + entre(3.5, 9);
        } else z += 3;
      }
    });
    // Les mas du plateau : deux ou trois bâtiments autour d'une cour
    var MAS = [[-116, -40, 0.12], [-114, 60, -0.15]];
    MAS.forEach(function (m) { emprise(m[0], m[1], 26, 22, m[2], 0); });
    var DIVERS = { lavoir: [12, 55.3, -0.205, 7.5, 4.6], eglise2: [-14.9, 92.8, 0, 16.2, 8.2], donjon: [-52, 116, 0.12, 8.6, 8.6], tour: [-35, 125.5, 0, 5.2, 5.2] };
    Object.keys(DIVERS).forEach(function (k) { var d = DIVERS[k]; emprise(d[0], d[1], d[3], d[4], d[2], 0.4); });
    [[-46.2, 120.6, 3.6], [-41.5, 122.2, 3.2], [-37.5, 123.7, 1.6]].forEach(function (m) { emprise(m[0], m[1], 1.2, m[2], 1.23, 0.3); });

    // ---------------------------------------------------------------- La campagne en parcelles : une grille déformée, chaque case un champ (au printemps)
    var pasG = 36, nG = Math.ceil((R_LOIN + 40) / pasG), angG = 0.21, caG = Math.cos(angG), saG = Math.sin(angG), grilleG = [];
    for (var gi = -nG; gi <= nG; gi++) { grilleG[gi + nG] = []; for (var gj = -nG; gj <= nG; gj++) { var gu = gi * pasG + entre(-8, 8), gv = gj * pasG + entre(-8, 8); grilleG[gi + nG][gj + nG] = [gu * caG - gv * saG, gu * saG + gv * caG]; } }
    var PAL = {
      colza: { fond: '#DCC63A', raie: '#C3B034', ep: 0.12, pas: 0.45, points: ['#F4E04E', '#B5AE3E', '#EAD448'] },
      ble: { fond: '#7FA845', raie: '#729A3D', ep: 0.1, pas: 0.22, points: ['#8FB852'] },
      orge: { fond: '#93B04E', raie: '#86A246', ep: 0.1, pas: 0.22, points: ['#A3BE5C'] },
      labour: { fond: '#8E6D4F', raie: '#6E533C', ep: 0.28, pas: 0.7, points: ['#A3825F', '#7A5E45'] },
      pre: { fond: '#7DB04E', raie: null, points: ['#F6F3EA', '#F2D649', '#B48ACB', '#94C65E', '#6A9A44', '#F2D649'] },
      mais: { fond: '#8B6C50', raie: '#7E7A4E', ep: 0.12, pas: 0.75, points: ['#98785A', '#7D9A4A'] },
      fauche: { fond: '#8CB656', raie: null, points: ['#F6F3EA', '#F2D649', '#C7A0D8', '#A6CC6A', '#7FA84E', '#E9E2C8'] },
      jachere: { fond: '#93AE5C', raie: null, points: ['#E8D24A', '#F4F1E8', '#7E9650', '#B0BE6A'] }
    };
    var TYPES_P = ['colza', 'colza', 'colza', 'colza', 'ble', 'ble', 'ble', 'orge', 'labour', 'pre', 'pre', 'fauche', 'fauche', 'mais', 'jachere'];
    var TYPES_N = ['colza', 'colza', 'ble', 'orge', 'pre', 'pre', 'fauche', 'jachere', 'colza', 'ble'];
    var TYPES_D = ['colza', 'colza', 'ble', 'ble', 'orge', 'mais', 'labour', 'pre', 'fauche'];
    var PRE_VACHES = [36, -64, 60, -46], PRE_MOUTONS = [34, 35, 52, 50];
    function dansR(r, x, z) { return x > r[0] && x < r[2] && z > r[1] && z < r[3]; }
    var CELLS = [], CHAMPS = [];
    for (gi = 0; gi < 2 * nG; gi++) for (gj = 0; gj < 2 * nG; gj++) {
      var q = [grilleG[gi][gj], grilleG[gi + 1][gj], grilleG[gi + 1][gj + 1], grilleG[gi][gj + 1]], cx0 = (q[0][0] + q[2][0]) / 2, cz0 = (q[0][1] + q[2][1]) / 2, rr0 = Math.hypot(cx0, cz0);
      if (rr0 > R_LOIN + 30) continue;
      var zn = zone(cx0, cz0); if (zn !== 'plaine' && zn !== 'plateau') continue;
      var ty = choix(zn === 'plateau' ? TYPES_D : rr0 < R_SOL + 26 ? TYPES_N : TYPES_P); if (zn === 'plaine' && cx0 > 26 && cx0 < 66 && (cz0 < -84 || cz0 > 92)) ty = 'colza'; if (dansR(PRE_VACHES, cx0, cz0) || dansR(PRE_MOUTONS, cx0, cz0)) ty = 'pre';
      var ch0 = { q: q, type: ty, cx: cx0, cz: cz0, rr: rr0, a: angG + (rnd() < 0.5 ? 0 : PI / 2) };
      CELLS.push(ch0); if (rr0 < R_SOL + 26) CHAMPS.push(ch0);
    }
    // Les haies : une bordure de parcelle sur deux environ, seulement dans les champs (le même tirage pour le sol proche et le lointain)
    var HAIES = [], vusH = {};
    CELLS.forEach(function (ch) {
      for (var k = 0; k < 4; k++) {
        var a = ch.q[k], b = ch.q[(k + 1) % 4], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, cle = Math.round(mx * 10) + ',' + Math.round(mz * 10);
        if (vusH[cle]) continue; vusH[cle] = 1;
        var zh = zone(mx, mz); if (zh !== 'plaine' && zh !== 'plateau') continue;
        if (h2(mx * 0.37 + 3.1, mz * 0.53 - 1.7) < 0.5) HAIES.push({ a: a, b: b, r: Math.hypot(mx, mz) });
      }
    });
    function dansQuad(q, x, z, marge) {
      for (var i = 0; i < 4; i++) { var a = q[i], b = q[(i + 1) % 4], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez), cr = (ex * (z - a[1]) - ez * (x - a[0])) / l; if (cr < marge) return false; }
      return true;
    }
    var sensQ = dansQuad(CELLS[0].q, CELLS[0].cx, CELLS[0].cz, 0) ? 1 : -1;
    function dedans(q, x, z, m) { if (sensQ > 0) return dansQuad(q, x, z, m); var r = q.slice().reverse(); return dansQuad(r, x, z, m); }
    function typeSol(x, z) { for (var i = 0; i < CHAMPS.length; i++) if (dedans(CHAMPS[i].q, x, z, 0)) return CHAMPS[i].type; return null; }

    // ---------------------------------------------------------------- Le sol proche : peint en canvas (champs, sous-bois, grèves, rues, cours, jardins), et la carte d'occupation
    var TPX = 2048, KPX = TPX / TS, solC = toile(TPX), sx = solC.getContext('2d'), occC = toile(512), ox = occC.getContext('2d'), KOC = 512 / TS;
    sx.setTransform(KPX, 0, 0, KPX, R_SOL * KPX, R_SOL * KPX); ox.setTransform(KOC, 0, 0, KOC, R_SOL * KOC, R_SOL * KOC);
    ox.fillStyle = '#000'; ox.fillRect(-R_SOL, -R_SOL, TS, TS);
    function trace(ctx, pts, ferme) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); if (ferme) ctx.closePath(); }
    function tache(ctx, x, z, r, rgb, a) { var g = ctx.createRadialGradient(x, z, 0, x, z, r); g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); ctx.fillStyle = g; ctx.fillRect(x - r, z - r, 2 * r, 2 * r); }
    function bande(ctx, fa, fb, z0, z1, pas) { ctx.beginPath(); var z; for (z = z0; z <= z1; z += pas) { if (z === z0) ctx.moveTo(fa(z), z); else ctx.lineTo(fa(z), z); } for (z = z1; z >= z0; z -= pas) ctx.lineTo(fb(z), z); ctx.closePath(); }
    sx.fillStyle = '#7DAA50'; sx.fillRect(-R_SOL, -R_SOL, TS, TS);
    for (var i0 = 0; i0 < 1100; i0++) tache(sx, entre(-R_SOL, R_SOL), entre(-R_SOL, R_SOL), entre(3, 15), choix(['112,162,66', '138,178,82', '98,146,58', '150,172,80', '94,136,56', '124,160,70']), 0.32);
    function peindreChamp(ctx, ch, fin) {
      var P0 = PAL[ch.type], q = ch.q;
      ctx.save(); trace(ctx, q, true); ctx.clip(); ctx.fillStyle = P0.fond; ctx.fillRect(ch.cx - 40, ch.cz - 40, 80, 80);
      for (var k = 0; k < (fin ? 14 : 5); k++) tache(ctx, ch.cx + entre(-22, 22), ch.cz + entre(-22, 22), entre(4, 12), rnd() < 0.5 ? '255,255,230' : '60,50,30', 0.08);
      if (P0.raie) { var pas = fin ? P0.pas : Math.max(1.6, P0.pas * 3), ep = fin ? P0.ep : Math.max(0.6, P0.ep * 3); ctx.save(); ctx.translate(ch.cx, ch.cz); ctx.rotate(ch.a); ctx.fillStyle = P0.raie; for (var t = -40; t < 40; t += pas) ctx.fillRect(-40, t, 80, ep); ctx.restore(); }
      if (fin) { var np = ch.type === 'pre' || ch.type === 'jachere' || ch.type === 'fauche' ? 2800 : 1200; for (k = 0; k < np; k++) { ctx.fillStyle = P0.points[k % P0.points.length]; ctx.fillRect(ch.cx + entre(-30, 30), ch.cz + entre(-30, 30), 0.18, 0.18); } }
      ctx.strokeStyle = 'rgba(118,160,74,.95)'; ctx.lineWidth = fin ? 2.6 : 3.4; trace(ctx, q, true); ctx.stroke();
      ctx.restore();
    }
    CHAMPS.forEach(function (ch) { peindreChamp(sx, ch, true); ox.fillStyle = '#00FF00'; trace(ox, ch.q, true); ox.fill(); });
    HAIES.forEach(function (e) { if (e.r > R_SOL + 30) return; trace(sx, [e.a, e.b]); sx.strokeStyle = 'rgba(70,104,48,.75)'; sx.lineWidth = 3.4; sx.stroke(); });
    // Sous-bois de la Côtière et de la forêt alluviale
    function sousBois(ctx, fa, fb, z0, z1, n, fin) {
      bande(ctx, fa, fb, z0, z1, 2); ctx.fillStyle = '#56713C'; ctx.fill();
      for (var k = 0; k < n; k++) { var z = entre(z0, z1), a = fa(z), b = fb(z), x = a + (b - a) * rnd(); tache(ctx, x, z, entre(2, fin ? 6 : 14), choix(['44,64,30', '96,120,62', '70,92,44', '120,110,70']), 0.35); }
    }
    function cO(z) { return ainX(z) - AIN_L - greveO(z); }
    function cE(z) { return ainX(z) + AIN_L + greveE(z); }
    sousBois(sx, function (z) { return coteA(z) + 2; }, function (z) { return coteA(z) - LARG_COT - 2; }, -R_SOL, R_SOL, 900, true);
    // Les clairières de la Côtière : des prés en pente fleuris
    for (var cz1 = -R_SOL; cz1 < R_SOL; cz1 += 1.5) for (var cx1 = coteA(cz1) + 2; cx1 > coteA(cz1) - LARG_COT - 2; cx1 -= 1.5) if (clairiere(cx1, cz1)) { sx.fillStyle = rnd() < 0.5 ? '#84AE55' : '#7AA64E'; sx.fillRect(cx1 - 0.9, cz1 - 0.9, 1.8, 1.8); if (rnd() < 0.3) { sx.fillStyle = choix(['#F4F1E8', '#F2D649', '#B48ACB']); sx.fillRect(cx1 + entre(-0.6, 0.6), cz1 + entre(-0.6, 0.6), 0.2, 0.2); } }
    sousBois(sx, function (z) { return cO(z) - 20 - 5 * vn(z * 0.05, 2.7); }, cO, -R_SOL, R_SOL, 500, true);
    sousBois(sx, cE, function (z) { return cE(z) + 150; }, -R_SOL, R_SOL, 400, true);
    // La clairière de la guinguette, au bord des grèves
    sx.fillStyle = '#86B356'; sx.beginPath(); sx.arc(GUING[0], GUING[1], 17, 0, TAU); sx.fill();
    for (var kg = 0; kg < 60; kg++) tache(sx, GUING[0] + entre(-14, 14), GUING[1] + entre(-14, 14), entre(2, 5), choix(['150,184,90', '110,150,64']), 0.3);
    // L'Ain : grèves de galets blancs, sable, laisses de bois flotté, lit sous l'eau
    function greves(ctx, z0, z1, fin) {
      [[function (z) { return cO(z); }, function (z) { return ainX(z) - AIN_L + 1.5; }], [function (z) { return ainX(z) + AIN_L - 1.5; }, function (z) { return cE(z); }]].forEach(function (g) {
        bande(ctx, g[0], g[1], z0, z1, 2); ctx.fillStyle = '#D8D3C6'; ctx.fill();
        var n = fin ? 15000 : 2600;
        for (var k = 0; k < n; k++) {
          var z = entre(z0, z1), a = g[0](z), b = g[1](z); if (b - a < 0.5) continue;
          var x = a + (b - a) * rnd(); ctx.fillStyle = choix(['#EDEAE2', '#C9C3B5', '#B3AC9E', '#F4F1EA', '#A69E8E', '#DDD3BD', '#CFC6B0']);
          if (fin) { ctx.beginPath(); ctx.ellipse(x, z, 0.08 + rnd() * 0.2, 0.06 + rnd() * 0.12, rnd() * PI, 0, TAU); ctx.fill(); } else ctx.fillRect(x, z, 1.2, 1.2);
        }
        for (k = 0; k < (fin ? 60 : 20); k++) { var z2 = entre(z0, z1), a2 = g[0](z2), b2 = g[1](z2); tache(ctx, a2 + (b2 - a2) * rnd(), z2, entre(2, 6), rnd() < 0.5 ? '214,200,160' : '240,236,226', 0.45); }
      });
      bande(ctx, function (z) { return ainX(z) - AIN_L + 0.6; }, function (z) { return ainX(z) + AIN_L - 0.6; }, z0, z1, 2); ctx.fillStyle = '#4E8C88'; ctx.fill();
      [-1, 1].forEach(function (s) { ctx.beginPath(); for (var z = z0; z <= z1; z += 2) { var x = ainX(z) + s * (AIN_L - 0.2); if (z === z0) ctx.moveTo(x, z); else ctx.lineTo(x, z); } ctx.strokeStyle = 'rgba(120,112,92,.55)'; ctx.lineWidth = fin ? 1.4 : 2.4; ctx.stroke(); });
    }
    greves(sx, -R_SOL, R_SOL, true);
    bande(ox, function (z) { return cO(z) - 1; }, function (z) { return cE(z) + 1; }, -R_SOL, R_SOL, 2); ox.fillStyle = '#FF0000'; ox.fill();
    { for (var kb = 0; kb < 26; kb++) { var zb = entre(-90, 90), xb = cO(zb) + entre(0.5, Math.max(1, greveO(zb) - 1)); sx.save(); sx.translate(xb, zb); sx.rotate(rnd() * PI); sx.fillStyle = 'rgba(150,136,116,.8)'; sx.fillRect(-entre(0.8, 2), -0.08, entre(1.6, 4), 0.16); sx.restore(); } }
    ox.lineCap = 'round'; ox.lineJoin = 'round'; sx.lineCap = 'round'; sx.lineJoin = 'round';
    // Le ruisseau : berges vertes, lit vaseux
    trace(sx, RUI_L); sx.strokeStyle = '#5E7E44'; sx.lineWidth = 6.5; sx.stroke(); trace(sx, RUI_L); sx.strokeStyle = '#6E6A50'; sx.lineWidth = 3.4; sx.stroke();
    ox.strokeStyle = '#FF0000'; ox.lineWidth = 4.4; trace(ox, RUI_L); ox.stroke();
    // L'étang du plateau
    var ETANG_PTS = [];
    for (var ke = 0; ke < 48; ke++) { var ae = ke / 48 * TAU, re = ETANG.r * (1 + 0.16 * Math.sin(ae * 3 + 1) + 0.08 * Math.sin(ae * 5 + 2)); ETANG_PTS.push([ETANG.x + Math.cos(ae) * re, ETANG.z + Math.sin(ae) * re * 0.82]); }
    function anneauEtang(d) { return ETANG_PTS.map(function (p) { var dx = p[0] - ETANG.x, dz = p[1] - ETANG.z, l = Math.hypot(dx, dz) || 1; return [p[0] + dx / l * d, p[1] + dz / l * d]; }); }
    sx.fillStyle = '#6E8148'; trace(sx, anneauEtang(3.2), true); sx.fill();
    sx.fillStyle = '#7B6F52'; trace(sx, anneauEtang(1.2), true); sx.fill();
    ox.fillStyle = '#FF0000'; trace(ox, anneauEtang(2), true); ox.fill();
    // Cours de ferme, potagers, jardins, allées
    function cour(x, z, w, d, ry, col) { sx.save(); sx.translate(x, z); sx.rotate(-ry); sx.fillStyle = col || '#BCA580'; sx.fillRect(-w / 2, -d / 2, w, d); for (var k = 0; k < w * d * 0.8; k++) { sx.fillStyle = choix(['rgba(140,120,90,.35)', 'rgba(230,220,195,.4)', 'rgba(120,140,80,.25)']); sx.fillRect(entre(-w / 2, w / 2), entre(-d / 2, d / 2), 0.15, 0.15); } sx.restore(); ox.save(); ox.translate(x, z); ox.rotate(-ry); ox.fillStyle = '#FF0000'; ox.fillRect(-w / 2, -d / 2, w, d); ox.restore(); }
    function potager(x, z, w, d, ry) {
      sx.save(); sx.translate(x, z); sx.rotate(-(ry || 0)); sx.fillStyle = '#6E5641'; sx.fillRect(-w / 2, -d / 2, w, d);
      for (var t = -w / 2 + 0.5; t < w / 2; t += 0.8) { sx.fillStyle = rnd() < 0.7 ? '#7FA04E' : '#5E8A44'; sx.fillRect(t, -d / 2 + 0.3, 0.32, d - 0.6); }
      sx.restore(); ox.save(); ox.translate(x, z); ox.rotate(-(ry || 0)); ox.fillStyle = '#0000FF'; ox.fillRect(-w / 2, -d / 2, w, d); ox.restore();
    }
    function allee(pts, l, col) { sx.lineCap = 'round'; trace(sx, pts); sx.strokeStyle = col || '#D3C4A2'; sx.lineWidth = l || 2.2; sx.stroke(); ox.strokeStyle = '#FF0000'; ox.lineWidth = (l || 2.2) + 0.6; trace(ox, pts); ox.stroke(); }
    FERMES.forEach(function (f) {
      // Devant : la cour sur la rue ; derrière : la cour de ferme, un potager, parfois le pré
      var avant = (f.pignon ? f.sb : f.sb) - 0.4, xm = (f.xr + f.cote * 3.4 + f.xf) / 2;
      if (avant > 0.8) cour(xm, f.z, Math.abs(f.xf - (f.xr + f.cote * 3.4)), (f.z1 - f.z0) - 1, 0, choix(['#C9B996', '#BCA580', '#B8AE96']));
      var arr = f.x + f.cote * ((f.pignon ? f.w : f.d) / 2 + 4.5);
      if (Math.abs(arr) < R_SOL - 10 && libreR(arr - 3.5, f.z - 3, arr + 3.5, f.z + 3)) { if (rnd() < 0.55) cour(arr, f.z, 7, Math.min(10, f.z1 - f.z0 - 2), 0); else if (rnd() < 0.6) potager(arr, f.z, 6, Math.min(8, f.z1 - f.z0 - 3), 0); }
    });
    // Le grand jardin : pelouse tondue en bandes, plage de la piscine, terrasse
    sx.save(); sx.fillStyle = '#88BF58'; sx.fillRect(PAR.x0 + 1, PAR.z0, PAR.x1 - PAR.x0 - 1, PAR.z1 - PAR.z0);
    for (var tz = PAR.z0; tz < PAR.z1; tz += 2.4) { sx.fillStyle = (Math.round(tz / 2.4) % 2) ? 'rgba(255,255,220,.06)' : 'rgba(40,70,20,.05)'; sx.fillRect(PAR.x0 + 1, tz, PAR.x1 - PAR.x0 - 1, 1.2); }
    for (var kp = 0; kp < 900; kp++) { sx.fillStyle = choix(['rgba(250,248,235,.9)', 'rgba(242,214,73,.9)']); sx.fillRect(entre(PAR.x0 + 2, PAR.x1), entre(PAR.z0, PAR.z1), 0.12, 0.12); }
    sx.restore();
    potager(-54.6, 26.8, 5.6, 4.8, 0); cour(-45, 4.6, 17.4, 9.4, 0, '#B9B2A2'); cour(-45, 10.6, 16.4, 4.2, 0, '#C9C0AE'); cour(-57.6, 18.4, 2.8, 3.0, 0, '#9C8E76');
    allee([[-31, -1.4], [-31, 5.5], [-34, 9.6], [-37, 10.6]], 1.3, '#D9D0BE');
    var POOL = (function () { var t = []; for (var k = 0; k < 72; k++) { var a = k / 72 * TAU, dA = Math.atan2(Math.sin(a + PI / 2), Math.cos(a + PI / 2)); t.push([-42.5 + 5.0 * Math.cos(a) * (1 + 0.1 * Math.cos(a)), 20.5 + 2.6 * Math.sin(a) + 0.85 * Math.exp(-dA * dA / 0.32)]); } return t; })();
    function decaleBoucle(pts, d) { var n = pts.length; return pts.map(function (p, i) { var a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1; return [p[0] + tz / l * d, p[1] - tx / l * d]; }); }
    sx.fillStyle = '#9C7A55'; trace(sx, decaleBoucle(POOL, 1.9), true); sx.fill();
    sx.fillStyle = '#F0EDE4'; trace(sx, decaleBoucle(POOL, 0.42), true); sx.fill();
    sx.fillStyle = '#4FBAC2'; trace(sx, POOL, true); sx.fill();
    ox.fillStyle = '#FF0000'; trace(ox, decaleBoucle(POOL, 2.0), true); ox.fill();
    // Le carrefour, la placette, la cour de la maison sur la rue
    cour(-14.5, 13.5, 17, 15, 0, '#CDBE9C'); var pm0 = versMonde('mairie', 0, 6.5); cour(pm0[0], pm0[1], 15, 4.6, bat('mairie').ry, '#CFC3A6');
    var pc0 = versMonde('calendrier', -17, 0); cour(pc0[0], pc0[1], 8, 7, bat('calendrier').ry, '#CFC3A6');
    cour(-4.6, 92.8, 3.4, 5.6, 0, '#CFC3A6');
    allee([versMonde('banque', 0, 5.3), versMonde('banque', 0, 12.2)], 2.2);
    allee([versMonde('poste', 0, 4.2), versMonde('poste', 0, 6.5)], 2.6);
    allee([versMonde('presse', 0, 4.2), versMonde('presse', 0, 6)], 2.6);
    potager(-21, -30, 5, 9, 0); potager(-24, -104, 6, 5, 0);
    // Le pré du kiosque : une allée ronde, un sentier jusqu'à la rue
    sx.strokeStyle = '#D9CCAE'; sx.lineWidth = 1.6; sx.beginPath(); sx.arc(bat('scene').x, bat('scene').z, 6.4, 0, TAU); sx.stroke();
    allee([[2, 31], versMonde('scene', 0, 6.4)], 1.8);
    // Chemins de terre : deux ornières et l'herbe au milieu
    CH_L.forEach(function (p) {
      if (p.length < 2) return;
      trace(sx, p); sx.strokeStyle = '#BCA27E'; sx.lineWidth = 3.0; sx.stroke();
      [-0.7, 0.7].forEach(function (d) { trace(sx, decale(p, d)); sx.strokeStyle = '#A48A66'; sx.lineWidth = 0.55; sx.stroke(); });
      trace(sx, p); sx.strokeStyle = '#8FA65B'; sx.lineWidth = 0.5; sx.stroke();
      ox.strokeStyle = '#FF0000'; ox.lineWidth = 3.2; trace(ox, p); ox.stroke();
    });
    // Rues et ruelles : enrobé usé jusqu'à l'herbe des bas-côtés, pas de trottoir ; ruelles en béton
    function route(p, l, col, bord) {
      if (p.length < 2) return;
      trace(sx, p); sx.strokeStyle = bord || '#9CAE68'; sx.lineWidth = l + 1.8; sx.stroke();
      trace(sx, p); sx.strokeStyle = '#8F8C80'; sx.lineWidth = l + 0.35; sx.stroke();
      trace(sx, p); sx.strokeStyle = col || '#6C6B66'; sx.lineWidth = l; sx.stroke();
      for (var k = 0; k < p.length; k += 3) { if (rnd() < 0.3) { var q2 = p[k]; sx.fillStyle = rnd() < 0.5 ? 'rgba(40,40,38,.18)' : 'rgba(170,166,150,.16)'; sx.fillRect(q2[0] - entre(0.4, 1.2), q2[1] - entre(0.4, 1.4), entre(0.8, 2.4), entre(0.8, 2.6)); } }
      [-l * 0.25, l * 0.25].forEach(function (d) { trace(sx, decale(p, d)); sx.strokeStyle = 'rgba(70,70,66,.25)'; sx.lineWidth = 0.7; sx.stroke(); });
      ox.strokeStyle = '#FF0000'; ox.lineWidth = l + 1.6; trace(ox, p); ox.stroke();
    }
    RL_L.forEach(function (p) { route(p, 3.0, '#B4AFA2', '#A3B46E'); });
    route(proche(GREVE_L), 3.8); route(COTE_L, 4.2); route(RUE_L, 4.6);
    // L'anneau autour de la marguerite
    sx.strokeStyle = '#9CAE68'; sx.lineWidth = 6.4; sx.beginPath(); sx.arc(0, 0, 6.9, 0, TAU); sx.stroke();
    sx.strokeStyle = '#6C6B66'; sx.lineWidth = 4.6; sx.beginPath(); sx.arc(0, 0, 6.9, 0, TAU); sx.stroke();
    sx.fillStyle = '#7FAE52'; sx.beginPath(); sx.arc(0, 0, 4.6, 0, TAU); sx.fill();
    ox.strokeStyle = '#FF0000'; ox.lineWidth = 6.6; ox.beginPath(); ox.arc(0, 0, 6.9, 0, TAU); ox.stroke(); ox.fillStyle = '#FF0000'; ox.beginPath(); ox.arc(0, 0, 4.8, 0, TAU); ox.fill();
    // Ombre douce au pied des murs (les bâtiments posent vraiment sur le sol)
    EMPRISES.forEach(function (e) {
      sx.save(); sx.translate(e.x - 4000 / KPX, e.z); sx.rotate(-e.ry); sx.shadowColor = 'rgba(40,32,18,.5)'; sx.shadowBlur = 1.6 * KPX; sx.shadowOffsetX = 4000; sx.shadowOffsetY = 0;
      sx.fillStyle = '#000'; sx.fillRect(-e.w / 2 + 0.6, -e.d / 2 + 0.6, e.w - 1.2, e.d - 1.2); sx.restore();
      ox.save(); ox.translate(e.x, e.z); ox.rotate(-e.ry); ox.fillStyle = '#FF0000'; ox.fillRect(-e.w / 2, -e.d / 2, e.w, e.d); ox.restore();
    });
    // Le hameau de la maison, sur la carte du sol seulement (la carte d'occupation et le tirage du village ne bougent pas) : le pré de la pente jusqu'à la lisière du bois,
    // le champ labouré, le pré aux vaches derrière le bâtiment gris, la pelouse tondue du jardin, la cour de gravier, le chemin blanc et la piste du pré, les ombres au pied des murs
    (function () {
      var g0 = graine, k, x, z;
      function poly(pts, col) { trace(sx, pts, true); sx.fillStyle = col; sx.fill(); }
      function polyM(pts, col) { poly(pts.map(function (p) { return versMaison(p[0], p[1]); }), col); }
      function rectM(x0, z0, x1, z1, col) { polyM([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], col); }
      function semis(pts, n, cols, t, sz) {
        var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); });
        sx.save(); trace(sx, pts, true); sx.clip();
        for (var i = 0; i < n; i++) { sx.fillStyle = cols[i % cols.length]; var s = (sz || 0.16) * (0.6 + h2(i, t + 0.9)); sx.fillRect(x0 + h2(i, t + 1.7) * (x1 - x0), z0 + h2(t + 2.3, i) * (z1 - z0), s, s); }
        sx.restore();
      }
      function enM(pts) { return pts.map(function (p) { return versMaison(p[0], p[1]); }); }
      // L'ancien grand jardin redevient pré, sous le nouveau jardin
      poly([[PAR.x0 - 1, PAR.z0 - 1], [PAR.x1 + 1, PAR.z0 - 1], [PAR.x1 + 1, PAR.z1 + 1], [PAR.x0 - 1, PAR.z1 + 1]], '#88B457');
      semis([[PAR.x0, PAR.z0], [PAR.x1, PAR.z0], [PAR.x1, PAR.z1], [PAR.x0, PAR.z1]], 1400, ['rgba(250,248,235,.85)', 'rgba(242,214,73,.85)', 'rgba(60,100,40,.35)'], 2.2);
      // Le pré de la pente, de la lisière du bois au chemin, et ses taches d'herbe plus sombre
      var pre = [];
      for (z = -41; z <= 30; z += 1) pre.push([-99.5 + (h2(z * 0.11, 3.7) - 0.5) * 8, z]);
      pre.push([-56, 30], [-56, -41]);
      poly(pre, '#88B457');
      for (k = 0; k < 55; k++) tache(sx, -97 + h2(k, 4.1) * 39, -40 + h2(5.2, k) * 68, 2 + h2(k, 6.3) * 4, h2(k, 7.4) < 0.5 ? '70,110,45' : '170,190,95', 0.25);
      semis(pre, 2600, ['rgba(250,248,235,.85)', 'rgba(242,214,73,.85)', 'rgba(60,100,40,.35)'], 3.1);
      // Le champ labouré au sud-ouest, ses sillons
      var lab = [[-88, 14.5], [-74.2, 14.5], [-73.4, 22], [-74.6, 29.5], [-88, 29.5]];
      poly(lab, '#8D6B4B');
      sx.save(); trace(sx, lab, true); sx.clip(); sx.lineWidth = 0.28;
      for (z = 14.5; z < 30; z += 0.85) { sx.strokeStyle = 'rgba(58,40,24,.4)'; sx.beginPath(); sx.moveTo(-89, z); sx.lineTo(-72, z + 0.6); sx.stroke(); sx.strokeStyle = 'rgba(170,140,100,.25)'; sx.beginPath(); sx.moveTo(-89, z + 0.35); sx.lineTo(-72, z + 0.95); sx.stroke(); }
      sx.restore();
      // La cour de la ferme, en terre battue et sable, jusqu'au hangar
      var cf = [[-65.0, -9.6], [-61.4, -9.6], [-61.4, 17.5], [-62.4, 27.5], [-73.0, 27.5], [-73.2, 17.2], [-65.0, 17.2]];
      poly(cf, '#C2B08A'); semis(cf, 900, ['rgba(140,120,90,.4)', 'rgba(230,220,195,.4)', 'rgba(110,140,70,.35)'], 5.3);
      for (k = 0; k < 12; k++) tache(sx, -72 + h2(k, 8.1) * 10, 18 + h2(8.7, k) * 9, 1 + h2(k, 9.2) * 1.6, '110,150,70', 0.45);
      // Le jardinet du logis, derrière le muret
      poly([[-65, -8.2], [-61.9, -8.2], [-61.9, 1.6], [-65, 1.6]], '#7FAE52');
      // Le pré aux vaches derrière le bâtiment gris (les arbres du vieux verger y restent), l'herbe usée autour de l'abreuvoir et du râtelier
      var pv = [[-58.6, -29.8], [-46.6, -31.0], [-26.4, -26.6], [-26.4, -44.6], [-58.6, -44.6]];
      poly(pv, '#86B255'); semis(pv, 1500, ['rgba(250,248,235,.85)', 'rgba(242,214,73,.8)', 'rgba(60,100,40,.35)'], 6.7);
      tache(sx, -50.2, -34.6, 3.2, '150,130,90', 0.55); tache(sx, -40.5, -41.0, 3.6, '150,130,90', 0.6); tache(sx, -58.2, -35.2, 2.4, '150,130,90', 0.5);
      // Le pré de la grange d'en face, au nord de la route
      poly([[-75, -44.6], [-58.6, -44.6], [-58.6, -14.2], [-61, -13.6], [-75, -13.6]], '#8AB65A');
      // Les bandes de pré autour du jardin
      rectM(13, 9, 18, 25.5, '#88B457'); rectM(-15, 24.9, 13, 27.5, '#88B457');
      // La pelouse du jardin, tondue en bandes, ses pâquerettes, le sentier usé autour de la piscine
      var pel = [[-14.2, 7.25], [13, 7.25], [13, 24.9], [-14.2, 24.9]];
      polyM(pel, '#86BC55');
      sx.save(); trace(sx, enM(pel), true); sx.clip();
      for (k = 0; k < 16; k++) polyM([[-14.2 + k * 1.75, 7.25], [-14.2 + k * 1.75 + 0.87, 7.25], [-14.2 + k * 1.75 + 0.87, 24.9], [-14.2 + k * 1.75, 24.9]], 'rgba(255,255,220,.07)');
      sx.restore();
      semis(enM(pel), 700, ['rgba(250,248,235,.9)', 'rgba(242,214,73,.85)'], 7.9, 0.12);
      sx.save(); var pc = versMaison(1.1, 17.25); sx.translate(pc[0], pc[1]); sx.rotate(-MAISON.ry); sx.strokeStyle = 'rgba(150,140,100,.28)'; sx.lineWidth = 0.6; sx.beginPath(); sx.ellipse(0, 0, 6.3, 4.35, 0, 0, TAU); sx.stroke();
      sx.fillStyle = 'rgba(70,100,40,.25)'; sx.beginPath(); sx.ellipse(0, 0, 3.9, 2.6, 0, 0, TAU); sx.fill(); sx.restore();
      // Le potager, la rocaille, le pied de la cabane
      rectM(-12.3, 19.8, -7.8, 23.3, '#7A5A3E'); for (k = 0; k < 5; k++) rectM(-12.1, 20.1 + k * 0.68, -8.0, 20.4 + k * 0.68, 'rgba(60,110,40,.55)');
      rectM(-8.3, 22.4, -6.5, 23.6, '#7A5A3E');
      // La cour de gravier entre le pignon ouest et le chemin, la bande de gravier sur la rue, le sol de ciment sous l'auvent
      var cg = [[-10.5, -8.75], [-18.6, -8.75], [-17.6, -2], [-16.6, 6], [-14.9, 9.2], [-10.5, 8.1]];
      polyM(cg, '#CFC6B4'); semis(enM(cg), 900, ['rgba(140,130,110,.45)', 'rgba(245,240,228,.6)', 'rgba(110,104,92,.35)'], 9.1, 0.12);
      tache(sx, versMaison(-13.4, 5.8)[0], versMaison(-13.4, 5.8)[1], 2.4, '120,112,96', 0.35);
      rectM(-10.5, -8.75, 13.9, -7.25, '#C9C1AF'); rectM(10.5, -7.6, 13.7, 4.4, '#BDB8AE');
      // Le chemin blanc qui descend le long de la ferme : bas-côtés d'herbe, gravier, ornières, herbe au milieu ; la piste du pré, au nord
      function routeCote(bord) { sx.save(); sx.beginPath(); sx.rect(-93, -24, 41, 20); sx.clip(); if (bord) { trace(sx, COTE_L); sx.strokeStyle = '#9CAE68'; sx.lineWidth = 6.0; sx.stroke(); } else { trace(sx, COTE_L); sx.strokeStyle = '#8F8C80'; sx.lineWidth = 4.55; sx.stroke(); trace(sx, COTE_L); sx.strokeStyle = '#6C6B66'; sx.lineWidth = 4.2; sx.stroke(); } sx.restore(); }
      routeCote(true);
      var ch = [[-58.6, -12.6], [-59.4, -6], [-59.6, 5], [-60.3, 15], [-62.5, 23.5], [-66.5, 30.5], [-72, 36.5], [-79, 41]];
      sx.lineCap = 'round'; sx.lineJoin = 'round';
      trace(sx, ch); sx.strokeStyle = '#A7B26C'; sx.lineWidth = 4.6; sx.stroke();
      trace(sx, ch); sx.strokeStyle = '#C8BFA8'; sx.lineWidth = 3.4; sx.stroke();
      [-0.75, 0.75].forEach(function (d) { trace(sx, decale(ch, d)); sx.strokeStyle = 'rgba(150,138,115,.55)'; sx.lineWidth = 0.5; sx.stroke(); });
      trace(sx, ch.slice(1)); sx.strokeStyle = 'rgba(120,160,80,.6)'; sx.lineWidth = 0.45; sx.stroke();
      var pi = [[-59.4, -13.4], [-59.6, -15.3], [-59.8, -25], [-59.5, -35], [-58.8, -45]];
      trace(sx, pi); sx.strokeStyle = '#B9B98A'; sx.lineWidth = 3.2; sx.stroke();
      trace(sx, pi); sx.strokeStyle = '#BFB49A'; sx.lineWidth = 2.4; sx.stroke();
      trace(sx, pi.slice(1)); sx.strokeStyle = 'rgba(120,160,80,.65)'; sx.lineWidth = 0.6; sx.stroke();
      // La route de la Côtière repasse par-dessus les prés et le départ des chemins
      routeCote(false);
      // Ombres douces au pied des murs : la maison, le bâtiment gris et son appentis, la ferme, la grange d'en face, le hangar, la cabane
      function ombre(c, w, d, ry) { sx.save(); sx.translate(c[0] - 4000 / KPX, c[1]); sx.rotate(-ry); sx.shadowColor = 'rgba(40,32,18,.5)'; sx.shadowBlur = 1.6 * KPX; sx.shadowOffsetX = 4000; sx.shadowOffsetY = 0; sx.fillStyle = '#000'; sx.fillRect(-w / 2 + 0.6, -d / 2 + 0.6, w - 1.2, d - 1.2); sx.restore(); }
      ombre([MAISON.x, MAISON.z], 21, 14.5, MAISON.ry); ombre(versMaison(-1.45, -19.45), 20.7, 10, MAISON.ry); ombre(versMaison(-1.45, -27.95), 20.7, 7, MAISON.ry);
      ombre(versMaison(12.1, -1.6), 3.2, 12, MAISON.ry); ombre(versMaison(10.2, 17.5), 2.8, 2.4, MAISON.ry);
      ombre([-69.5, 4], 9, 24, 0); ombre([-67, -25], 10, 14, 0); ombre([-69, 22], 6, 8, 0);
      graine = g0;
    })();
    // Le grand jardin compte comme un jardin (pas d'arbres au hasard dedans)
    ox.fillStyle = 'rgba(0,0,255,1)'; ox.globalCompositeOperation = 'lighter'; ox.fillRect(PAR.x0, PAR.z0, PAR.x1 - PAR.x0, PAR.z1 - PAR.z0); ox.globalCompositeOperation = 'source-over';
    var occD = ox.getImageData(0, 0, 512, 512).data;
    function occ(x, z) { var i = Math.floor((x + R_SOL) * KOC), j = Math.floor((z + R_SOL) * KOC); if (i < 0 || j < 0 || i > 511 || j > 511) return 7; var k = (j * 512 + i) * 4; return (occD[k] > 60 ? 1 : 0) | (occD[k + 1] > 60 ? 2 : 0) | (occD[k + 2] > 60 ? 4 : 0); }
    function libre(x, z, r) { if (Math.hypot(x, z) > R_SOL - 12) return false; if (occ(x, z)) return false; if (!r) return true; for (var k = 0; k < 6; k++) { var a = k / 6 * TAU; if (occ(x + Math.cos(a) * r, z + Math.sin(a) * r) & 5) return false; } return true; }

    // ---------------------------------------------------------------- La nature : où poussent les arbres
    var FIL_FORET = leger ? 6.0 : 5.0;
    function clairiere(x, z) { return vn(x * 0.035 + 7.7, z * 0.035 - 2.2) > 0.66; }
    // La Côtière boisée (chênes, charmes, quelques noyers), du pied jusqu'au rebord du plateau
    for (var fz = -R_SOL; fz < R_SOL; fz += FIL_FORET) for (var fx = -112; fx < -40; fx += FIL_FORET) {
      var tx0 = fx + entre(-1.6, 1.6), tz0 = fz + entre(-1.6, 1.6);
      if (zone(tx0, tz0) !== 'cote' || Math.hypot(tx0, tz0) > R_SOL - 4 || (occ(tx0, tz0) & 1) || auJardin(tx0, tz0, 3) || clairiere(tx0, tz0)) continue;
      var rf = rnd(); arbre(rf < 0.66 ? 'foret' : rf < 0.71 ? 'fruitier' : choix(['chene', 'foretC', 'noyer', 'foret', 'foretC']), tx0, tz0, rf < 0.71 && rf >= 0.66 ? 1.5 : 0.8 + rnd() * 0.45);
    }
    // La forêt alluviale : aulnes, peupliers blancs, saules, frênes, au vert tendre d'avril
    for (fz = -R_SOL; fz < R_SOL; fz += FIL_FORET * 0.95) for (fx = 40; fx < R_SOL; fx += FIL_FORET * 0.95) {
      var ax0 = fx + entre(-1.5, 1.5), az0 = fz + entre(-1.5, 1.5), za = zone(ax0, az0);
      if (za !== 'foret' || Math.hypot(ax0, az0) > R_SOL - 4 || (occ(ax0, az0) & 1)) continue;
      var rr1 = rnd(); arbre(rr1 < 0.5 ? 'foretC' : rr1 < 0.74 ? 'peuplier' : rr1 < 0.88 ? 'saule' : 'foret', ax0, az0, 0.8 + rnd() * 0.4);
    }
    // Quelques saules pionniers sur les grèves, et le bord de la clairière
    for (var ks = 0; ks < 14; ks++) { var zs = entre(-80, 80), xs = cO(zs) + entre(1, Math.max(1.5, greveO(zs) - 2)); if (Math.hypot(xs, zs) < R_SOL - 6) arbre('saule', xs, zs, 0.55 + rnd() * 0.3); }
    // Aulnes et saules le long du ruisseau
    RUI_L.forEach(function (p, i) {
      if (i % 4 || p[0] > cO(p[1]) - 2) return;
      var q2 = decale([RUI_L[Math.max(0, i - 1)], p, RUI_L[Math.min(RUI_L.length - 1, i + 1)]], (i % 8 ? -1 : 1) * 3.6)[1];
      if (!(occ(q2[0], q2[1]) & 1) && Math.hypot(q2[0], q2[1]) < R_SOL - 6 && !auJardin(q2[0], q2[1], 2) && rnd() < 0.8) arbre(rnd() < 0.5 ? 'saule' : 'foretC', q2[0], q2[1], 0.7 + rnd() * 0.3);
    });
    // Une rangée de peupliers le long d'un chemin des champs, comme on en voit partout dans la plaine
    for (var xp = 14; xp < 60; xp += 6.5) arbre('peuplier', xp + entre(-0.3, 0.3), -66.5 - (xp - 9) * 0.16 + entre(-0.3, 0.3), 0.9 + rnd() * 0.15);
    // Vergers en fleurs
    function verger(x0, z0, nx, nz, pas, ry) { for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++) { var u = (i - (nx - 1) / 2) * pas, v = (j - (nz - 1) / 2) * pas, x = x0 + u * Math.cos(ry) + v * Math.sin(ry), z = z0 - u * Math.sin(ry) + v * Math.cos(ry); if (!(occ(x, z) & 5) && Math.hypot(x, z) < R_SOL - 10) arbre(rnd() < 0.45 ? 'fruitierRose' : 'fruitier', x + entre(-0.5, 0.5), z + entre(-0.5, 0.5), 0.85 + rnd() * 0.3); } }
    verger(-34, -45, 3, 3, 6, 0.1); verger(26, 82, 3, 3, 6.2, -0.1); verger(-30, 72, 2, 3, 6, 0.15); verger(28, -98, 3, 2, 6.2, 0); verger(-30, -104, 3, 2, 6, -0.1);
    // Platanes de la placette et de la mairie, tilleul de l'église
    [[-21, 7.5], [-21, 19], [-9.5, 9.5], [-8, 19]].forEach(function (p) { arbre('platane', p[0], p[1], 0.9 + rnd() * 0.15); });
    [versMonde('mairie', -7.5, 7), versMonde('mairie', 7.5, 7)].forEach(function (p) { arbre('platane', p[0], p[1], 0.85); });
    var tl0 = versMonde('calendrier', -16, -5.5); arbre('chene', tl0[0], tl0[1], 0.95);
    // Chênes isolés dans les prés et au bord des champs
    for (var ci = 0, e2 = 0; ci < 16 && e2 < 900; e2++) { var cxx = entre(-130, 130), czz = entre(-130, 130), zc2 = zone(cxx, czz); if ((zc2 !== 'plaine' && zc2 !== 'plateau') || !loinDesBats(cxx, czz, 10) || Math.hypot(cxx, czz) > R_SOL - 8) continue; var ts = typeSol(cxx, czz); if (libre(cxx, czz, 3) || ((ts === 'pre' || ts === 'fauche') && !(occ(cxx, czz) & 5) && rnd() < 0.35)) { arbre('chene', cxx, czz, 0.95 + rnd() * 0.5); ci++; } }
    // Haies bocagères (en 3D jusqu'au bord du sol proche)
    HAIES.forEach(function (e) {
      if (e.r > R_SOL + 4) return;
      var a = e.a, b = e.b, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(l / (leger ? 2.9 : 2.2));
      for (var t = 0; t < n; t++) {
        var u = (t + 0.5) / n, x = a[0] + (b[0] - a[0]) * u + entre(-0.4, 0.4), z = a[1] + (b[1] - a[1]) * u + entre(-0.4, 0.4), rr = Math.hypot(x, z);
        if (rr > R_SOL - 6 || (occ(x, z) & 1)) continue;
        var zh = zone(x, z); if (zh !== 'plaine' && zh !== 'plateau') continue;
        if (rnd() < 0.05) arbre('chene', x, z, 0.7 + rnd() * 0.4); else arbre(rnd() < 0.14 ? 'aubepine' : 'buisson', x, z, 0.85 + rnd() * 0.55);
      }
    });
    // Garde les abords des établissements dégagés (la caméra doit toujours les voir)
    function loinDesBats(x, z, m) { for (var i = 0; i < BATS.length; i++) { var e = EMPRISES[i], c = Math.cos(e.ry), sn = Math.sin(e.ry), dx = x - e.x, dz = z - e.z, lx = dx * c - dz * sn, lz = dx * sn + dz * c; if (Math.abs(lx) < e.w / 2 + m && Math.abs(lz) < e.d / 2 + m) return false; } return true; }
    // Arbres des jardins du village : fruitiers en fleurs, noyers, un cèdre ou deux
    for (var jx = 0, e3 = 0; jx < 30 && e3 < 1600; e3++) {
      var gx = entre(-40, 40), gz = entre(-130, 130); if (zone(gx, gz) !== 'village' || Math.abs(gx - rueX(gz)) < 9 || !libre(gx, gz, 2.6) || !loinDesBats(gx, gz, 7)) continue;
      jx++; arbre(choix(['fruitier', 'fruitierRose', 'noyer', 'fruitier', 'fruitierRose', 'noyer', 'cedre', 'cypres']), gx, gz, 0.75 + rnd() * 0.25);
    }
    // Les arbres du jardin de la maison sont plantés à la main avec le hameau ; les tirages de l'ancien jardin sont rejoués ici
    for (var kj = 0; kj < 40; kj++) rnd();

    // ---------------------------------------------------------------- Les établissements du village (posés directement dans le monde)
    var F = {};
    // La vieille ferme au guichet (billetterie), au coin du carrefour : logis au crépi d'ocre, arcs de brique, volets passés ;
    // dans la grange ouverte, le comptoir des billets sous un auvent, l'ardoise et la file qui attend
    F.billetterie = function (P, g) {
      var Pl = P.sous(-2.2, 0, 0), m = maison(Pl, { w: 7.6, d: 7.6, H: 6.2, r: 0.95, mur: 'crepiOcre', soub: 0.6, soubMat: 'galets', toit: 'tuileP', debS: 0.6, debN: 0.5 });
      var S = facade(Pl, 7.6, 7.6, 'S'), N = facade(Pl, 7.6, 7.6, 'N'), O = facade(Pl, 7.6, 7.6, 'W');
      porte(S, -2.3, 1.0, 2.15, { couleur: 'porteBois', pierre: 'brique' }); vousseaux(S, -2.3, 2.68, 1.5, 0.2);
      baieF(S, 0.2, 0.95, 0.95, 1.3, { volet: 'voletPasse', brique: true, fleurs: true }); baieF(S, 2.5, 0.95, 0.95, 1.3, { volet: 'voletPasse', brique: true });
      [-2.3, 0.2, 2.5].forEach(function (x) { baieF(S, x, 3.65, 0.9, 1.2, { volet: 'voletPasse', brique: true }); baieF(N, x, 3.65, 0.8, 1.0, { volet: 'voletPasse', fleurs: false }); });
      baieF(O, 1.2, 0.95, 0.9, 1.25, { volet: 'voletPasse', brique: true }); baieF(O, -1.2, 3.7, 0.8, 1.1, { volet: 'voletPasse' }); O.mettre('ombre', boite(0.45, 0.45, 0.03, 0, 6.6, 0));
      cheminee(Pl, -2.4, 0.6, yToit(m, 0.6) - 0.3, 1.3, true);
      // La grange ouverte et son guichet
      var Pg = P.sous(3.9, 0, 0);
      maison(Pg, { w: 4.6, d: 7.6, H: 5.6, r: 0.95, mur: 'crepiSable', soub: 0.4, soubMat: 'galets', toit: 'meca', debS: 0.75, debN: 0.5 });
      var Sg = facade(Pg, 4.6, 7.6, 'S');
      Sg.mettre('ombre', boite(3.3, 3.1, 0.03, 0, 0, 0)); vousseaux(Sg, 0, 3.22, 3.7, 0.5, 0.3); jambages(Sg, 0, 3.36, 0, 3.15);
      Sg.mettre('boisBrut', boite(3.2, 0.08, 0.7, 0, 1.05, 0.38)); Sg.mettre('porteBois', boite(3.2, 1.05, 0.08, 0, 0, 0.7)); Sg.mettre('nappe', boite(3.0, 0.02, 0.5, 0, 1.13, 0.38));
      ['toileLime', 'toileRose', 'toileBleu', 'toileLime'].forEach(function (c, i) { Sg.mettre(c, boite(0.22, 0.012, 0.32, -0.9 + i * 0.5, 1.15, 0.36)); });
      var au = boite(4.0, 0.05, 1.5, 0, 0, 0); au.rotateX(0.28); au.translate(0, 3.05, 0.78); Sg.mettre('toileLime', au); Sg.mettre('toileLime', plaque(4.0, 0.26, 0, 2.62, 1.5));
      [-1.9, 1.9].forEach(function (x) { Sg.mettre('poutre', boite(0.1, 2.75, 0.1, x, 0, 1.45)); });
      poser(Sg, enseigne('BILLETS', 2.4, 0.3, '#2F4A3A', '#F3EBD8', { esp: 0.25 }), 0, 2.75, 1.53, 0, g);
      poser(Sg, enseigne('FLORE', 2.4, 0.5, '#F3EBD8', '#2F4A3A', { cadre: '#BFA98A', ep: 0.06 }), 0, 4.65, 0.06, 0, g);
      // L'ardoise, la file d'attente, les lanternes
      var Ar = P.sous(-0.6, 0, 6.6, 0.3); [-1, 1].forEach(function (s2) { var a2 = boite(0.62, 0.9, 0.03, 0, 0, 0); a2.rotateX(s2 * 0.18); a2.translate(0, 0, s2 * 0.09); Ar.mettre('noir', a2); }); Ar.mettre('boisBrut', boite(0.7, 0.05, 0.05, 0, 0.9, 0));
      [[3.3, 5.0], [3.3, 6.6], [5.1, 5.0], [5.1, 6.6]].forEach(function (c) { P.mettre('fer', cyl(0.035, 0.05, 0.95, c[0], 0, c[1], 6)); P.mettre('fer', cyl(0.08, 0.1, 0.04, c[0], 0, c[1], 8)); });
      [3.3, 5.1].forEach(function (x) { P.mettre('toileRose', boite(0.05, 0.05, 1.6, x, 0.86, 5.8)); });
      [[4.2, 4.7, PI], [4.2, 5.85, PI + 0.15], [4.1, 7.0, PI - 0.2], [2.4, 6.3, PI - 0.7]].forEach(function (c) { GENS.push({ P: P, lx: c[0], lz: c[1], lry: c[2] }); });
      GENS.push({ P: P, lx: 3.9, lz: 3.98, lry: 0 });
      lampadaire(P, -5.6, 5.6, 3.2); P.mettre('lanterne', boite(0.2, 0.3, 0.2, 2.1, 2.55, 4.0)); LAMPES.push(P.point(3.9, 0, 5.4));
      velo(P, -6.2, 2.2, 0.15, 'ferVert'); banc(P, -3.4, 5.4, 0);
      P.mettre('terre', cyl(0.3, 0.24, 0.5, -4.6, 0, 4.4, 10)); P.mettre('geranium', boule(0.34, -4.6, 0.62, 4.4, 1, 0.7, 1, 1));
    };
    // La maison de maître (banque) : enduit rosé, chaînes d'angle, toit à quatre pans et lucarnes, balcon, jardin, grille, cèdre et palmier
    F.banque = function (P, g) {
      var w = 13, d = 10, H = 8.4;
      maison(P, { w: w, d: d, H: H, r: 2.7, mur: 'enduitRose', soub: 0.75, soubMat: 'pierre', toit4: true, deb: 0.5, toit: 'tuile3' });
      P.mettre('pierre', boite(w + 0.14, 0.2, d + 0.14, 0, 3.95, 0)); P.mettre('pierre', boite(w + 0.3, 0.3, d + 0.3, 0, H - 0.3, 0));
      var S = facade(P, w, d, 'S'), N = facade(P, w, d, 'N'), E = facade(P, w, d, 'E'), O = facade(P, w, d, 'W');
      [-4.8, -2.4, 2.4, 4.8].forEach(function (x) { fenetre(S, x, 1.0, 1.1, 1.95, { volet: 'voletGris', encadre: 'pierre', fleurs: false }); });
      [-4.8, -2.4, 0, 2.4, 4.8].forEach(function (x) { fenetre(S, x, 4.5, 1.05, 1.8, { volet: 'voletGris', encadre: 'pierre', balcon: x === 0, fleurs: false }); fenetre(N, x, 4.5, 1.0, 1.7, { volet: 'voletGris', encadre: 'pierre' }); });
      [-3, 0, 3].forEach(function (x) { fenetre(N, x, 1.0, 1.0, 1.8, { volet: 'voletGris', encadre: 'pierre' }); });
      [-2.5, 2.5].forEach(function (x) { [1.0, 4.5].forEach(function (y) { fenetre(E, x, y, 1.0, 1.75, { volet: 'voletGris', encadre: 'pierre' }); fenetre(O, x, y, 1.0, 1.75, { volet: 'voletGris', encadre: 'pierre' }); }); });
      porte(S, 0, 1.6, 2.5, { couleur: 'porteVerte', double: true, imposte: true, marches: 3 });
      poser(S, enseigne('BANQUE', 4.4, 0.45, '#2E3F36', '#E5C46A', { esp: 0.3 }), 0, 3.66, 0.04, 0, g);
      // Lucarnes
      [-3.2, 3.2].forEach(function (x) {
        var L2 = P.sous(x, H + 0.3, d / 2 - 0.3);
        L2.mettre('enduitRose', boite(1.3, 1.3, 1.6, 0, 0, -0.5)); fenetre(L2.sous(0, 0, 0.3), 0, 0.2, 0.7, 0.9, { volet: false, fleurs: false });
        var t2 = new THREE.Shape(); t2.moveTo(-0.85, 0); t2.lineTo(0.85, 0); t2.lineTo(0, 0.7); t2.lineTo(-0.85, 0);
        var gt = extr(t2, 1.9); gt.translate(0, 1.3, -1.4); uvMonde(gt); L2.mettre('tuile3', gt);
      });
      [[-4.2, 2.6], [4.2, -2.6]].forEach(function (c) { P.mettre('enduitRose', boite(0.7, 2.6, 0.55, c[0], H + 0.8, c[1])); P.mettre('pierre', boite(0.86, 0.1, 0.7, c[0], H + 3.4, c[1])); });
      // Jardin : muret et grille, portail à piliers, massifs, cèdre et palmier
      var zg = d / 2 + 7;
      [[-7.5, -1.4], [1.4, 7.5]].forEach(function (s) { var l = s[1] - s[0], xm = (s[0] + s[1]) / 2; P.mettre('pierre', boite(l, 0.6, 0.4, xm, 0, zg)); P.mettre('grille', plaque(l, 1.1, xm, 0.6, zg)); });
      [-7.5, 7.5].forEach(function (x) { P.mettre('pierre', boite(0.4, 0.6, 7, x, 0, d / 2 + 3.5)); P.mettre('grille', plaque(7, 1.1, x, 0.6, d / 2 + 3.5, PI / 2)); });
      [-1.4, 1.4].forEach(function (x) { P.mettre('pierre', boite(0.6, 2.2, 0.6, x, 0, zg)); P.mettre('pierre', boite(0.74, 0.12, 0.74, x, 2.2, zg)); P.mettre('pierre', boule(0.24, x, 2.55, zg, 1, 1.2, 1, 1)); });
      P.mettre('grille', plaque(1.2, 1.7, -0.62, 0.05, zg)); P.mettre('grille', plaque(1.2, 1.7, 0.62, 0.05, zg));
      [-4.5, 4.5].forEach(function (x) { P.mettre('buis', cyl(1.3, 1.3, 0.3, x, 0, d / 2 + 3.8, 16)); for (var k = 0; k < 9; k++) { var a = k / 9 * TAU; P.mettre(k % 2 ? 'fleurRose' : 'geranium', boule(0.18, x + Math.cos(a) * 0.9, 0.38, d / 2 + 3.8 + Math.sin(a) * 0.9, 1, 0.7, 1, 0)); } });
      var pal = P.sous(5.6, 0, d / 2 + 5.4);
      for (var k = 0; k < 9; k++) pal.mettre('boisBrut', cyl(0.2 - k * 0.006, 0.22 - k * 0.006, 0.5, 0, k * 0.5, 0, 8));
      for (k = 0; k < 11; k++) { var a = k / 11 * TAU, fr = new THREE.ConeGeometry(0.28, 2.0, 4); fr.scale(1, 1, 0.15); fr.translate(0, 1.0, 0); fr.rotateX(1.2 + (k % 3) * 0.25); fr.rotateY(a); fr.translate(0, 4.5, 0); pal.mettre('palme', fr); }
      var ced = P.point(-5, 0, d / 2 + 3.6); arbre('cedre', ced.x, ced.z, 1);
      lampadaire(P, -2.6, zg + 1, 3.4); banc(P, 3.5, d / 2 + 1.2, PI);
    };
    // La grande maison à galerie (partenaires) : pisé, galerie de bois à l'étage, treille et grande tablée, puits, mâts de fête
    F.partenaires = function (P, g) {
      var w = 20, d = 10, H = 6.6, m = maison(P, { w: w, d: d, H: H, r: 1.7, mur: 'pise', debS: 2.2, debN: 0.7, toit: 'tuile' });
      var S = facade(P, w, d, 'S'), N = facade(P, w, d, 'N'), E = facade(P, w, d, 'E'), O = facade(P, w, d, 'W');
      porte(S, -8.2, 1.0, 2.15, { couleur: 'porteRouge' }); fenetre(S, -5.6, 0.95, 1.0, 1.3, { volet: 'voletRouge' }); fenetre(S, -3.0, 0.95, 1.0, 1.3, { volet: 'voletRouge' });
      porte(S, -0.4, 1.0, 2.15, { couleur: 'porteRouge', imposte: true }); fenetre(S, 2.4, 0.95, 1.0, 1.3, { volet: 'voletRouge' });
      grange(S, 6.9, 3.4, 3.3, { ouvert: true });
      [-8, -5, -2, 1, 4].forEach(function (x, i) { if (i === 2) porte(S.sous(0, 3.12, 0), x, 0.9, 2.0, { couleur: 'porteRouge', marches: 0 }); else fenetre(S, x, 3.9, 0.9, 1.25, { volet: 'voletRouge' }); });
      S.mettre('ombre', boite(1.4, 1.1, 0.03, 6.9, 4.1, 0));
      [-6, -2, 2, 6].forEach(function (x) { fenetre(N, x, 1.0, 0.8, 1.0, { volet: 'voletRouge', fleurs: false }); fenetre(N, x, 3.9, 0.8, 1.0, { volet: 'voletRouge', fleurs: false }); });
      fenetre(O, -1.2, 1.0, 0.9, 1.2, { volet: 'voletRouge' }); fenetre(O, 1.4, 3.9, 0.9, 1.2, { volet: 'voletRouge' }); E.mettre('ombre', boite(1.2, 1.0, 0.03, 0, 4.4, 0));
      // La galerie et son escalier
      var zg = d / 2 + 0.95;
      P.mettre('boisBrut', boite(w - 0.6, 0.16, 1.9, 0, 3.0, zg)); P.mettre('poutre', boite(w - 0.6, 0.22, 0.18, 0, 2.82, d / 2 + 1.85));
      [-9.4, -5.6, -1.9, 1.9, 5.6, 9.4].forEach(function (x) { P.mettre('pierre', boite(0.4, 0.3, 0.4, x, 0, d / 2 + 1.85)); P.mettre('poutre', boite(0.2, 5.55, 0.2, x, 0.3, d / 2 + 1.85)); });
      P.mettre('poutre', boite(w - 0.4, 0.22, 0.22, 0, 5.62, d / 2 + 1.85));
      P.mettre('balustre', plaque(w - 0.8, 0.95, 0, 3.16, d / 2 + 1.88)); P.mettre('poutre', boite(w - 0.6, 0.08, 0.12, 0, 4.1, d / 2 + 1.88));
      [-1, 1].forEach(function (s) { P.mettre('balustre', plaque(1.8, 0.95, s * (w / 2 - 0.35), 3.16, zg, PI / 2)); });
      for (var k = 0; k < 9; k++) P.mettre('boisBrut', boite(0.9, 0.08, 0.34, -w / 2 - 0.55, 0.34 * k, d / 2 + 4.1 - k * 0.34));
      P.mettre('poutre', tube([-w / 2 - 1.0, 0.9, d / 2 + 4.3], [-w / 2 - 1.0, 3.9, d / 2 + 1.2], 0.04));
      cheminee(P, -6.5, 0.6, yToit(m, 0.6) - 0.3, 1.3, true); cheminee(P, 3.5, -0.6, yToit(m, 0.6) - 0.3, 1.2);
      // La treille et la tablée
      var zt0 = d / 2 + 2.7, zt1 = d / 2 + 6.4;
      [-7.5, -2.5, 2.5, 7.5].forEach(function (x) { [zt0, zt1].forEach(function (z) { P.mettre('poutre', boite(0.16, 2.7, 0.16, x, 0, z)); }); P.mettre('poutre', boite(0.12, 0.14, zt1 - zt0 + 0.6, x, 2.7, (zt0 + zt1) / 2)); });
      [zt0, (zt0 + zt1) / 2, zt1].forEach(function (z) { P.mettre('poutre', boite(16, 0.12, 0.1, 0, 2.84, z)); });
      for (k = 0; k < 70; k++) P.mettre('vigne', boule(0.35 + rnd() * 0.35, entre(-8, 8), 2.95 + rnd() * 0.2, entre(zt0 - 0.3, zt1 + 0.3), 1, 0.45, 1, 1));
      [-7.5, 7.5].forEach(function (x) { for (var j = 0; j < 7; j++) P.mettre('vigne', boule(0.22, x + entre(-0.2, 0.2), 0.4 + j * 0.36, zt0 + entre(-0.2, 0.2), 1, 1, 1, 0)); });
      var zm = (zt0 + zt1) / 2;
      P.mettre('nappe', boite(11, 0.06, 1.1, 0, 0.74, zm)); P.mettre('nappe', boite(11.02, 0.25, 1.12, 0, 0.55, zm));
      [-5, 0, 5].forEach(function (x) { [-0.4, 0.4].forEach(function (z) { P.mettre('boisBrut', boite(0.08, 0.72, 0.08, x, 0, zm + z)); }); });
      [-0.95, 0.95].forEach(function (z) { P.mettre('boisBrut', boite(10.6, 0.06, 0.36, 0, 0.44, zm + z)); [-4.8, 0, 4.8].forEach(function (x) { P.mettre('boisBrut', boite(0.08, 0.44, 0.3, x, 0, zm + z)); }); });
      for (k = 0; k < 11; k++) { var xx = -5 + k; P.mettre('blanc', cyl(0.13, 0.13, 0.015, xx, 0.77, zm - 0.3, 12)); P.mettre('blanc', cyl(0.13, 0.13, 0.015, xx + 0.5, 0.77, zm + 0.3, 12)); if (k % 3 === 0) P.mettre(k % 2 ? 'vitre' : 'terre', cyl(0.06, 0.08, 0.3, xx + 0.25, 0.77, zm, 8)); }
      [-2.5, 1.5, 5].forEach(function (x, i) { GENS.push({ P: P, lx: x, lz: zm + (i % 2 ? 1.3 : -1.3), lry: i % 2 ? PI : 0 }); });
      // Mâts de fête et puits
      [['#D9ED4D', '#C9DB45'], ['#F6A9C6', '#E897B6'], ['#3C86DA', '#3477C4']].forEach(function (c, i) { P.mettre('blanc', cyl(0.05, 0.06, 6.5, -w / 2 - 3.2, 0, d / 2 + 3 + i * 2.0, 8)); drapeau(g, P, -w / 2 - 3.15, 5.4, d / 2 + 3 + i * 2.0, PI / 2 + 0.3, c, 1.5, 0.9); });
      puits(P, w / 2 + 3.5, d / 2 + 3); POULES.push(P.point(w / 2 + 2, 0, d / 2 + 5.5), P.point(w / 2 + 4.5, 0, d / 2 + 6.3), P.point(w / 2 + 1.5, 0, d / 2 + 7.2), P.point(w / 2 + 5, 0, d / 2 + 4.6));
      lampadaire(P, 9.5, d / 2 + 7.6, 3.2);
    };
    // La maison de la presse : devanture peinte, vitrines, store rayé, présentoir à journaux
    F.presse = function (P, g) {
      var w = 8, d = 8, H = 6.6, m = maison(P, { w: w, d: d, H: H, r: 1.35, mur: 'enduitSable', soub: 0.5, soubMat: 'pierre', toit: 'tuile3' });
      var S = facade(P, w, d, 'S'), N = facade(P, w, d, 'N'), E = facade(P, w, d, 'E'), O = facade(P, w, d, 'W');
      S.mettre('devanture', boite(7.6, 3.15, 0.14, 0, 0.1, 0.07));
      [-2.3, 2.3].forEach(function (x) { S.mettre('vitreA', boite(2.4, 1.85, 0.03, x, 0.75, 0.15)); S.mettre('menuis', boite(2.5, 0.06, 0.05, x, 0.72, 0.16)); S.mettre('boisSombre', boite(2.6, 0.6, 0.06, x, 0.1, 0.15)); for (var k = 0; k < 6; k++) S.mettre(choix(['blanc', 'jauneP', 'toileBleu', 'toileRose', 'nappe']), boite(0.32, 0.42, 0.02, x - 0.9 + k * 0.36, 0.95 + (k % 2) * 0.5, 0.17)); });
      S.mettre('vitreA', boite(1.0, 2.3, 0.03, 0, 0.1, 0.15)); S.mettre('menuis', boite(1.1, 0.06, 0.05, 0, 2.38, 0.16));
      poser(S, enseigne('PRESSE', 5.2, 0.55, '#3D5E50', '#F3EBD8', { esp: 0.3 }), 0, 2.95, 0.16, 0, g);
      var st = boite(7.2, 0.04, 1.5, 0, 0, 0); st.rotateX(0.32); st.translate(0, 3.55, 0.85); S.mettre('storeV', st); S.mettre('storeV', plaque(7.2, 0.26, 0, 3.05, 1.58));
      [-1.5, 1.5].forEach(function (x) { fenetre(S, x, 4.15, 1.0, 1.35, { volet: 'voletVert', fleurs: true }); fenetre(N, x, 4.0, 0.9, 1.3, { volet: 'voletVert' }); });
      fenetre(N, 0, 1.0, 0.9, 1.3, { volet: 'voletVert' }); fenetre(E, 0, 4.0, 0.9, 1.3, { volet: 'voletVert' }); fenetre(O, 0, 4.0, 0.9, 1.3, { volet: 'voletVert' }); fenetre(O, 0.6, 1.0, 0.9, 1.3, { volet: 'voletVert' });
      cheminee(P, 2.2, 0.5, yToit(m, 0.5) - 0.3, 1.2, true);
      var pr = P.sous(-3.1, 0, d / 2 + 1.4, 0.2); pr.mettre('fer', boite(0.9, 1.2, 0.05, 0, 0, 0)); for (var k = 0; k < 6; k++) pr.mettre(choix(['blanc', 'nappe', 'jauneP']), boite(0.36, 0.26, 0.02, -0.2 + (k % 2) * 0.4, 0.25 + Math.floor(k / 2) * 0.32, 0.04));
      var ch = P.sous(3.2, 0, d / 2 + 1.5, -0.25); [-1, 1].forEach(function (s) { var a = boite(0.6, 0.95, 0.03, 0, 0, 0); a.rotateX(s * 0.2); a.translate(0, 0, s * 0.1); ch.mettre('noir', a); });
      velo(P, -w / 2 - 0.6, 1.5, PI / 2, 'rouge'); banc(P, 1.6, d / 2 + 1.6, 0);
      GENS.push({ P: P, lx: -2.2, lz: d / 2 + 1.9, lry: PI });
    };
    // La mairie-école : enduit clair, chaînes d'angle, cordon, corniche, toit à quatre pans, campanile, drapeaux, panneau d'affichage
    function mairieEcole(P, g) {
      var w = 16, d = 9, H = 7.2;
      maison(P, { w: w, d: d, H: H, r: 2.3, mur: 'enduitCreme', soub: 0.6, soubMat: 'pierre', toit4: true, deb: 0.55, toit: 'tuile' });
      P.mettre('pierre', boite(w + 0.14, 0.2, d + 0.14, 0, 3.45, 0)); P.mettre('pierre', boite(w + 0.26, 0.28, d + 0.26, 0, H - 0.28, 0));
      var S = facade(P, w, d, 'S'), N = facade(P, w, d, 'N'), E = facade(P, w, d, 'E'), O = facade(P, w, d, 'W');
      [-6, -3, 3, 6].forEach(function (x) { fenetre(S, x, 0.95, 1.1, 1.9, { volet: 'voletGris', encadre: 'pierre', fleurs: false }); fenetre(S, x, 4.2, 1.05, 1.7, { volet: 'voletGris', encadre: 'pierre', fleurs: false }); });
      porte(S, 0, 1.7, 2.7, { couleur: 'porteBleue', double: true, imposte: true, marches: 3 });
      fenetre(S, 0, 4.2, 1.05, 1.7, { volet: false, encadre: 'pierre', balcon: true, fleurs: false });
      [-6, -3, 0, 3, 6].forEach(function (x) { fenetre(N, x, 1.0, 1.0, 1.6, { volet: 'voletGris', encadre: 'pierre' }); fenetre(N, x, 4.2, 1.0, 1.5, { volet: 'voletGris', encadre: 'pierre' }); });
      [-2, 2].forEach(function (x) { [0.95, 4.2].forEach(function (y) { fenetre(E, x, y, 1.0, 1.5, { volet: 'voletGris', encadre: 'pierre' }); fenetre(O, x, y, 1.0, 1.5, { volet: 'voletGris', encadre: 'pierre' }); }); });
      poser(S, enseigne('MAIRIE', 3.2, 0.55, '#E3D9C3', '#3A3328', { esp: 0.4, cadre: '#CFC2A8', ep: 0.08 }), 0, 6.45, 0.03, 0, g);
      poser(E, enseigne('ÉCOLE', 1.8, 0.4, '#E3D9C3', '#3A3328', { esp: 0.3 }), 0, 3.05, 0.03, 0, g);
      // Campanile
      var cp = P.sous(0, H + 2.3 - 0.35, 0);
      cp.mettre('pierre', boite(1.5, 0.5, 1.5, 0, 0, 0));
      [[-0.6, -0.6], [0.6, -0.6], [0.6, 0.6], [-0.6, 0.6]].forEach(function (c) { cp.mettre('fer', cyl(0.05, 0.05, 1.6, c[0], 0.5, c[1], 6)); });
      var cl = cloche(0.36, 0.5); cl.translate(0, 0.75, 0); cp.mettre('bronze', cl);
      cp.mettre('ardoise', pyramide(1.7, 1.0, 0, 2.1, 0)); cp.mettre('fer', cyl(0.025, 0.025, 0.9, 0, 3.0, 0, 4)); cp.mettre('or', boule(0.08, 0, 3.9, 0, 1, 1, 1, 1));
      // Drapeaux
      [-1, 1].forEach(function (s) { var hp = P.sous(s * 0.45, 3.0, d / 2 + 0.05, 0, 0.6, -s * 0.5); hp.mettre('blanc', cyl(0.03, 0.03, 2.0, 0, 0, 0, 6)); drapeau(g, hp, 0, 1.9, 0, s > 0 ? 0 : PI, ['#244C9A', '#F4F1EA', '#C8352B'], 0.9, 0.6); });
      // Panneau d'affichage avec le compte à rebours
      var aff = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), new THREE.MeshStandardMaterial({ map: texture(peindreAffiche()), roughness: 0.6 })); poser(P, aff, 4.6, 1.5, d / 2 + 1.33, 0, g);
      P.mettre('boisSombre', boite(1.75, 1.25, 0.08, 4.6, 0.88, d / 2 + 1.27)); [-0.85, 0.85].forEach(function (x) { P.mettre('boisSombre', boite(0.1, 1.0, 0.1, 4.6 + x, 0, d / 2 + 1.27)); }); P.mettre('tuile', boite(1.95, 0.06, 0.5, 4.6, 2.18, d / 2 + 1.3));
      P.mettre('buis', cyl(1.1, 1.1, 0.3, -4.5, 0, d / 2 + 1.7, 14)); for (var k = 0; k < 8; k++) { var a = k / 8 * TAU; P.mettre('geranium', boule(0.18, -4.5 + Math.cos(a) * 0.75, 0.38, d / 2 + 1.7 + Math.sin(a) * 0.75, 1, 0.7, 1, 0)); }
      lampadaire(P, -2.4, d / 2 + 2.2, 3.4); lampadaire(P, 2.4, d / 2 + 2.2, 3.4);
      [[-7.2, -1.8], [7.2, 1.8]].forEach(function (c) { P.mettre('enduitCreme', boite(0.7, 2.4, 0.55, c[0], H + 0.7, c[1])); P.mettre('pierre', boite(0.86, 0.1, 0.7, c[0], H + 3.1, c[1])); });
      GENS.push({ P: P, lx: 4.0, lz: d / 2 + 2.2, lry: PI + 0.3 });
    }
    // La maison : un long logis bas le long de la route, crépi clair sur un soubassement de ciment, grand toit de tuiles mécaniques
    // à deux pans inégaux (le pan de la rue, plus court, est le plus sombre). Sur la rue, d'est en ouest : la boîte aux lettres, la porte
    // de garage à hublots sous le bandeau de parpaings et la vieille poutre, la porte vitrée à grille, la fenêtre à barreaux, le potelet
    // du branchement. Au pignon ouest, sur la cour : la porte-fenêtre en bois miel dans son encadrement de ciment gris, la fenêtre du
    // comble, la fenêtre du bas derrière le prunier pourpre. Au pignon est, le grand auvent de tôle ; au jardin, la terrasse sous la glycine.
    // Repère : x vers l'est le long de la route, z vers le jardin ; origine au milieu de la maison.
    function laMaison(P) {
      var L = 21, D = 14.5, zN = -D / 2, zS = D / 2, zR = zN + 6.0, yR = 6.3, soub = 0.45, dx = 0.35, k, x;
      var tN = (yR - 3.8) / (zR - zN), tS = (yR - 3.1) / (zS - zR), aN = Math.atan(tN), aS = Math.atan(tS);
      function toitY(z) { return z < zR ? yR - (zR - z) * tN : yR - (z - zR) * tS; }   // dessus des tuiles au droit de z
      // Soubassement, murs et pignons d'un seul tenant
      P.mettre('cimentGris', boite(L + 0.06, soub, D + 0.06, 0, 0, 0));
      var sh = new THREE.Shape(); sh.moveTo(zN, soub); sh.lineTo(zS, soub); sh.lineTo(zS, toitY(zS) - 0.16); sh.lineTo(zR, yR - 0.16); sh.lineTo(zN, toitY(zN) - 0.16); sh.lineTo(zN, soub);
      var gm = extr(sh, L); gm.translate(0, 0, -L / 2); gm.rotateY(-PI / 2); P.mettre('crepiMaison', uvMonde(gm));
      // Un pan : tuiles, chevrons et voliges du débord, planches de rive, gouttière
      function pan(s, cle) {
        var a = s < 0 ? aN : aS, w0 = s < 0 ? zR - zN : zS - zR, run = w0 + 0.45, len = run / Math.cos(a), lx = L + 2 * dx, i;
        function pose(geo, m) { geo.rotateX(s * a); geo.translate(0, yR, zR); P.mettre(m, geo); }
        var t = new THREE.BoxGeometry(lx, 0.14, len); uvMonde(t);
        if (s < 0) { var uv = t.attributes.uv, nn = t.attributes.normal; for (i = 0; i < uv.count; i++) if (Math.abs(nn.getY(i)) > 0.5) uv.setY(i, -uv.getY(i)); }
        t.translate(0, -0.07, s * len / 2); pose(t, cle);
        var lc = 0.57 / Math.cos(a), zc = (w0 - 0.12 + run) / 2 / Math.cos(a);
        for (var c = -lx / 2 + 0.3; c <= lx / 2 - 0.2; c += 0.6) { var ch = new THREE.BoxGeometry(0.08, 0.12, lc); ch.translate(c, -0.2, s * zc); pose(uvMonde(ch), 'boisBrun'); }
        var so = new THREE.BoxGeometry(lx, 0.025, lc); so.translate(0, -0.275, s * zc); pose(uvMonde(so), 'boisBrun');
        [-1, 1].forEach(function (e) { var rv = new THREE.BoxGeometry(0.05, 0.26, len + 0.02); rv.translate(e * (lx / 2 + 0.02), -0.1, s * len / 2); pose(uvMonde(rv), 'boisBrun'); });
        var yG = yR - run * Math.tan(a) - 0.17, gt = new THREE.CylinderGeometry(0.07, 0.07, lx - 0.1, 8); gt.rotateZ(PI / 2); gt.translate(0, yG, zR + s * (run - 0.03)); P.mettre('zinc', gt);
        return yG;
      }
      var yGn = pan(-1, 'mecaMaisonN'), yGs = pan(1, 'mecaMaison');
      var fa = new THREE.CylinderGeometry(0.15, 0.15, L + 2 * dx + 0.06, 8, 1, false, 0, PI); fa.rotateZ(PI / 2); fa.translate(0, yR - 0.02, zR); uvEch(fa, 1, L); P.mettre('mecaMaison', fa);
      // Ce qui est posé sur un pan, à une distance h (à plat) du faîtage
      function surPan(s, h, x, ry) { var a = s < 0 ? aN : aS; return P.sous(x, yR - h * Math.tan(a), zR + s * h, ry || 0, s * a); }
      // Les tuiles rouges remplacées au coin sud-est du pan du jardin
      surPan(1, 7.0, 8.6).mettre('mecaRouge', boite(3.6, 0.02, 2.4 / Math.cos(aS), 0, 0, 0));
      // Fenêtres de toit : quatre au jardin, deux sur la rue
      function velux(s, h, x, w, l) { var V = surPan(s, h, x); V.mettre('alu', boite(w, 0.09, l, 0, -0.02, 0)); V.mettre('vitre', boite(w - 0.12, 0.02, l - 0.12, 0, 0.07, 0)); }
      [-3.6, -1.3, 1.7, 6.6].forEach(function (x) { velux(1, 3.4, x, 0.78, 0.98); });
      [-5.1, -3.3].forEach(function (x) { velux(-1, 2.3, x, 0.66, 0.98); });
      // Conduit inox du poêle sur le pan du jardin
      var fy = toitY(zR + 4.4), fh = yR + 0.55;
      P.mettre('alu', cyl(0.09, 0.09, fh - fy + 0.1, 4.7, fy - 0.1, zR + 4.4, 10)); P.mettre('alu', cyl(0.17, 0.17, 0.05, 4.7, fy - 0.02, zR + 4.4, 10)); P.mettre('alu', cyl(0.03, 0.2, 0.15, 4.7, fh + 0.06, zR + 4.4, 10));
      // Cheminée crépie à chapeau, sur le pan de la rue près du faîtage, et son antenne râteau
      var cx = 5.0, cz = zR - 0.75, cyb = toitY(cz) - 0.35, ct = yR + 1.0;
      P.mettre('crepiMaison', boite(0.62, ct - cyb, 0.5, cx, cyb, cz)); P.mettre('cimentClair', boite(0.74, 0.07, 0.62, cx, ct, cz));
      [[-0.28, -0.22], [0.28, -0.22], [-0.28, 0.22], [0.28, 0.22]].forEach(function (c) { P.mettre('cimentGris', boite(0.08, 0.22, 0.08, cx + c[0], ct + 0.07, cz + c[1])); });
      P.mettre('cimentClair', boite(0.8, 0.07, 0.68, cx, ct + 0.29, cz));
      var ax = cx + 0.36, ay = ct + 1.5;
      P.mettre('fer', cyl(0.025, 0.025, ay + 0.3 - (ct - 0.7), ax, ct - 0.7, cz, 5)); P.mettre('fer', boite(0.035, 0.035, 1.6, ax, ay, cz + 0.5));
      for (k = 0; k < 8; k++) P.mettre('fer', boite(0.62 - k * 0.04, 0.02, 0.02, ax, ay + 0.01, cz + 1.2 - k * 0.17));
      P.mettre('fer', boite(0.025, 0.025, 0.9, ax, ay - 0.45, cz + 0.1));
      // Parabole blanche au coin sud-est
      var Pa = P.sous(L / 2 + 0.4, 2.45, zS - 0.9, 0.5, 0.95);
      Pa.mettre('blanc', cyl(0.42, 0.07, 0.1, 0, 0, 0, 14)); Pa.mettre('fer', tube([0, 0.05, 0], [0, 0.6, 0.12], 0.015, 4)); Pa.mettre('noir', boite(0.07, 0.09, 0.07, 0, 0.58, 0.1));
      P.mettre('fer', tube([L / 2, 2.35, zS - 0.9], [L / 2 + 0.4, 2.45, zS - 0.9], 0.025, 4));

      // Une ouverture : retrait sombre, vitrage, cadre et meneaux, appui, encadrement, barreaux, volets à écharpe
      function voletZ(F, x, y, w, h, s, cle) {
        F.mettre(cle, boite(w, h, 0.04, x, y - 0.01, 0.03));
        [0.2, h - 0.32].forEach(function (yy) { F.mettre(cle, boite(w - 0.08, 0.12, 0.03, x, y + yy, 0.065)); });
        var lg = Math.hypot(w - 0.16, h - 0.64), z = new THREE.BoxGeometry(0.1, lg, 0.03); z.rotateZ(s * Math.atan2(w - 0.16, h - 0.64)); z.translate(x, y + h / 2, 0.065); F.mettre(cle, uvMonde(z));
      }
      function ouv(F, x, y, w, h, o) {
        o = o || {}; var m = o.cadre || 'menuisGris', e = 0.065, n = o.vant || 2, i;
        F.mettre('ombre', boite(w, h, 0.03, x, y, 0));
        F.mettre(o.allume ? 'vitreA' : 'vitre', boite(w - 0.12, h - 0.12, 0.02, x, y + 0.06, 0.02));
        F.mettre(m, boite(w, e, 0.05, x, y, 0.03)); F.mettre(m, boite(w, e, 0.05, x, y + h - e, 0.03));
        F.mettre(m, boite(e, h, 0.05, x - w / 2 + e / 2, y, 0.03)); F.mettre(m, boite(e, h, 0.05, x + w / 2 - e / 2, y, 0.03));
        for (i = 1; i < n; i++) F.mettre(m, boite(0.06, h, 0.045, x - w / 2 + i * w / n, y, 0.035));
        if (o.soubas) for (i = 0; i < n; i++) F.mettre(m, boite(w / n - 0.1, o.soubas, 0.04, x - w / 2 + (i + 0.5) * w / n, y + 0.05, 0.032));
        if (o.petitsBois) for (i = 1; i < 3; i++) F.mettre(m, boite(w - 0.1, 0.03, 0.04, x, y + (o.soubas || 0) + (h - (o.soubas || 0)) * i / 3, 0.04));
        if (o.appui !== false) F.mettre('cimentClair', boite(w + 0.18, 0.06, 0.16, x, y - 0.06, 0.05));
        if (o.encadre) { F.mettre(o.encadre, boite(0.18, h + 0.12, 0.05, x - w / 2 - 0.09, y - 0.02, 0.012)); F.mettre(o.encadre, boite(0.18, h + 0.12, 0.05, x + w / 2 + 0.09, y - 0.02, 0.012)); F.mettre(o.encadre, boite(w + 0.36, 0.18, 0.05, x, y + h, 0.012)); }
        if (o.barreaux) for (i = 1; i <= o.barreaux; i++) F.mettre('fer', boite(0.025, h - 0.12, 0.025, x - w / 2 + i * w / (o.barreaux + 1), y + 0.06, 0.09));
        if (o.volets) [-1, 1].forEach(function (s) { voletZ(F, x + s * (w * 0.75 + 0.05), y, w / 2 + 0.02, h + 0.02, s, o.volets === true ? 'voletTaupe' : o.volets); });
      }
      var N = facade(P, L, D, 'N'), S = facade(P, L, D, 'S'), O = facade(P, L, D, 'W'), E = facade(P, L, D, 'E');
      // Sur la rue (x de la façade vers l'ouest) : la boîte aux lettres blanche contre le mur, à l'angle est
      N.mettre('blanc', boite(0.34, 0.4, 0.26, -10.0, 1.0, 0.14)); N.mettre('blanc', boite(0.38, 0.04, 0.3, -10.0, 1.4, 0.15)); N.mettre('noir', boite(0.22, 0.02, 0.02, -10.0, 1.3, 0.28));
      // La porte de garage à hublots, son linteau de ciment, le bandeau de parpaings, la vieille poutre, le jour au-dessus
      var gx = -8.2;
      N.mettre('ombre', boite(2.5, 2.05, 0.03, gx, 0, 0)); N.mettre('boisBrun', boite(2.44, 2.0, 0.05, gx, 0.02, 0.03));
      for (k = -6; k <= 6; k++) N.mettre('boisVieux', boite(0.02, 1.96, 0.02, gx + k * 0.19, 0.04, 0.062));
      for (k = 0; k < 5; k++) { N.mettre('boisVieux', boite(0.3, 0.3, 0.02, gx - 0.88 + k * 0.44, 1.38, 0.062)); N.mettre('vitre', boite(0.2, 0.2, 0.02, gx - 0.88 + k * 0.44, 1.43, 0.072)); }
      N.mettre('fer', boite(0.04, 0.12, 0.05, gx + 0.15, 0.95, 0.08));
      N.mettre('cimentClair', boite(3.0, 0.15, 0.08, gx, 2.05, 0.02)); N.mettre('parpaing', boite(3.1, 0.5, 0.05, gx, 2.2, 0.012));
      N.mettre('boisVieux', boite(3.6, 0.22, 0.15, gx, 2.7, 0.05)); ouv(N, gx + 0.4, 2.98, 0.62, 0.45, { vant: 1, cadre: 'boisBrun' });
      // La descente d'eau entre le garage et la porte
      N.mettre('zinc', cyl(0.05, 0.05, yGn - 0.25, -6.45, 0, 0.12, 6)); N.mettre('zinc', tube([-6.45, yGn - 0.27, 0.12], [-6.45, yGn - 0.02, 0.4], 0.05, 6));
      // La porte vitrée à grille dans son encadrement de ciment gris, sa marche, son applique
      var px = -5.3;
      N.mettre('cimentClair', boite(1.7, 0.14, 0.75, px, 0, 0.37)); N.mettre('ombre', boite(0.98, 2.16, 0.03, px, 0.14, 0)); N.mettre('boisMiel', boite(0.92, 2.12, 0.05, px, 0.14, 0.03));
      N.mettre('vitre', boite(0.56, 1.05, 0.02, px, 1.0, 0.06));
      for (k = 0; k < 4; k++) N.mettre('fer', boite(0.022, 1.08, 0.022, px - 0.21 + k * 0.14, 0.99, 0.08));
      [1.25, 1.7].forEach(function (yy) { N.mettre('fer', boite(0.58, 0.022, 0.022, px, yy, 0.08)); });
      N.mettre('cimentGris', boite(0.18, 2.3, 0.05, px - 0.55, 0.12, 0.012)); N.mettre('cimentGris', boite(0.18, 2.3, 0.05, px + 0.55, 0.12, 0.012)); N.mettre('cimentGris', boite(1.28, 0.18, 0.05, px, 2.3, 0.012));
      N.mettre('fer', boite(0.04, 0.04, 0.07, px + 0.32, 1.05, 0.08));
      N.mettre('lanterne', boite(0.16, 0.24, 0.12, px + 0.82, 2.05, 0.07)); N.mettre('fer', boite(0.2, 0.04, 0.16, px + 0.82, 2.29, 0.07));
      // Le bac de ciment fleuri entre la porte et la fenêtre
      N.mettre('cimentGris', boite(0.75, 0.42, 0.4, -4.4, 0, 0.3)); for (k = 0; k < 5; k++) N.mettre(k % 2 ? 'feuille' : 'buis', boule(0.17, -4.65 + k * 0.13, 0.55 + (k % 2) * 0.08, 0.3, 1, 0.8, 1, 0));
      // La fenêtre à barreaux, cadre blanc, encadrement de ciment gris
      ouv(N, -3.6, 1.0, 0.95, 1.2, { cadre: 'menuis', barreaux: 5, encadre: 'cimentGris' });
      // Le potelet du branchement électrique, au-dessus de l'égout ; arbustes au bout ouest du mur, descente d'eau
      P.mettre('fer', cyl(0.04, 0.04, 2.75, 2.8, 2.6, zN - 0.58, 6)); [2.75, 3.35].forEach(function (y) { P.mettre('fer', boite(0.05, 0.05, 0.58, 2.8, y, zN - 0.29)); }); P.mettre('blanc', cyl(0.035, 0.045, 0.12, 2.8, 5.3, zN - 0.66, 6));
      [-9.6, -8.7, -7.9].forEach(function (x, i) { P.mettre(i % 2 ? 'feuille' : 'buis', boule(0.42 - i * 0.05, x, 0.4, zN - 0.45, 1.1, 1, 0.9, 1)); });
      N.mettre('zinc', cyl(0.05, 0.05, yGn - 0.25, 10.25, 0, 0.12, 6)); N.mettre('zinc', tube([10.25, yGn - 0.27, 0.12], [10.25, yGn - 0.02, 0.4], 0.05, 6));

      // Le pignon ouest, sur la cour (x de la façade vers le jardin) : la dalle de ciment, la porte-fenêtre en bois miel à deux vantaux
      // dans son encadrement de ciment gris, son seuil, le pot de fleurs rouge ; la fenêtre du comble ; la fenêtre du bas
      P.mettre('cimentClair', boite(2.7, 0.07, 3.8, -L / 2 - 1.35, 0, -5.2));
      O.mettre('cimentGris', boite(1.75, 0.2, 0.42, -5.6, 0, 0.21));
      ouv(O, -5.6, 0.2, 1.3, 2.15, { cadre: 'boisMiel', encadre: 'cimentGris', appui: false, soubas: 0.55, petitsBois: true });
      O.mettre('fer', boite(0.04, 0.12, 0.05, -5.6 + 0.08, 1.1, 0.07));
      O.mettre('terre', cyl(0.22, 0.17, 0.38, -3.7, 0.07, 0.55, 12)); for (k = 0; k < 6; k++) O.mettre(k % 3 ? 'feuille' : 'geranium', boule(0.13, -3.7 + Math.cos(k) * 0.12, 0.55 + (k % 2) * 0.1, 0.55 + Math.sin(k) * 0.12, 1, 0.8, 1, 0));
      ouv(O, -3.1, 3.5, 0.75, 0.9, { cadre: 'boisBrun', volets: 'voletVieux' });
      ouv(O, 1.6, 1.0, 1.0, 1.2, { cadre: 'menuisGris', allume: true });
      // Le pignon est, sous l'auvent : la vieille porte de bois, le jour du comble, une fenêtre au sud
      E.mettre('ombre', boite(0.94, 2.04, 0.03, 1.0, 0, 0)); E.mettre('boisVieux', boite(0.88, 2.0, 0.05, 1.0, 0.02, 0.03)); for (k = -2; k <= 2; k++) E.mettre('boisBrun', boite(0.02, 1.96, 0.02, 1.0 + k * 0.17, 0.04, 0.06));
      ouv(E, zR * -1, 4.5, 0.5, 0.55, { vant: 1, cadre: 'boisBrun' });
      ouv(E, -5.4, 1.0, 0.9, 1.15, { volets: true });
      // Au jardin, d'ouest en est : fenêtre, porte-fenêtre, grande baie, porte-fenêtre, deux fenêtres, toutes à volets taupe
      ouv(S, -8.3, 1.0, 1.0, 1.2, { volets: true });
      [-5.4, 2.2].forEach(function (x) { ouv(S, x, 0.15, 1.1, 2.15, { volets: true, appui: false, soubas: 0.5, allume: x < 0 }); });
      ouv(S, -1.6, 0.15, 2.2, 2.15, { volets: true, appui: false, allume: true, vant: 3 });
      [5.6, 8.6].forEach(function (x) { ouv(S, x, 1.0, 1.0, 1.2, { volets: true }); });
      S.mettre('lanterne', boite(0.16, 0.24, 0.12, 0.85, 2.05, 0.07));
      S.mettre('zinc', cyl(0.05, 0.05, yGs - 0.2, 10.3, 0, 0.12, 6));

      // La terrasse : dalle de terre cuite, poteaux et poutres de bois sombre, chevrons ; plaques ondulées claires à l'est,
      // treille ouverte à l'ouest, noyée sous la glycine
      var zP = zS + 3.35, yP = 2.33, yM = 2.68, lenT = Math.hypot(zP + 0.25 - zS, yM - yP), bT = Math.atan2(yM - yP, zP + 0.25 - zS);
      P.mettre('terreCuite', boite(L + 0.1, 0.15, 3.6, 0, 0, zS + 1.78));
      var xsP = [-10.3, -6.85, -3.4, 0.05, 3.5, 6.95, 10.3];
      xsP.forEach(function (x) { P.mettre('boisVieux', boite(0.15, yP - 0.15, 0.15, x, 0.15, zP)); P.mettre('cimentGris', boite(0.24, 0.06, 0.24, x, 0.15, zP)); });
      P.mettre('boisVieux', boite(L + 0.5, 0.2, 0.16, 0, yP, zP)); P.mettre('boisVieux', boite(L, 0.14, 0.12, 0, yM - 0.12, zS + 0.06));
      function rampant(cle, ep, dy, larg, xc) { var t = new THREE.BoxGeometry(larg, ep, lenT); t.translate(xc || 0, dy - ep / 2, lenT / 2); uvMonde(t); t.rotateX(bT); t.translate(0, yM + 0.02, zS); P.mettre(cle, t); }
      for (x = -10.4; x <= 10.5; x += 0.9) rampant('boisVieux', 0.14, -0.02, 0.08, x);
      rampant('toleClaire', 0.03, 0.03, 14.9, 3.2);
      [-1, 1].forEach(function (s) { rampant('boisVieux', 0.18, 0.03, 0.05, s * (L / 2 + 0.24)); });
      // La glycine : troncs tordus, voûte de feuillage sur la treille et par-dessus les plaques, rideau sur la poutre, grappes mauves
      [-10.3, -6.85, -3.4].forEach(function (x0, i) { var pr = null; for (var j = 0; j <= 7; j++) { var p = [x0 + Math.cos(j * 1.3 + i) * 0.14, 0.15 + j * (yP - 0.1) / 7, zP + 0.18 + Math.sin(j * 1.3 + i) * 0.14]; if (pr) P.mettre('boisSombre', tube(pr, p, 0.07 - j * 0.004, 5)); pr = p; } });
      for (k = 0; k < 150; k++) { var gxk = -11 + h2(k, 1.3) * 8.2, gzk = zS + 0.2 + h2(2.1, k) * 3.8; var mg = h2(k, 7.7); P.mettre(mg < 0.3 ? 'glycine' : mg < 0.5 ? 'glycine2' : mg < 0.9 ? 'glycineF' : 'vigne', boule(0.28 + h2(k, 3.3) * 0.22, gxk, yM + 0.05 + h2(k, 5.5) * 0.4 - (gzk - zS) * 0.08, gzk, 1, 0.55, 1, 0)); }
      for (k = 0; k < 40; k++) P.mettre(h2(k, 5.9) < 0.45 ? 'glycine' : 'glycineF', boule(0.22 + h2(k, 9.1) * 0.16, -10.9 + h2(k, 4.4) * 9, yP - 0.3 - h2(4.2, k) * 0.7, zP + 0.1 + h2(k, 6.6) * 0.25, 0.9, 1.3, 0.7, 0));
      for (k = 0; k < 150; k++) { var ln = 0.3 + h2(k, 8.8) * 0.4, gc = new THREE.ConeGeometry(0.11, ln, 5); gc.rotateX(PI); gc.translate(-10.8 + h2(k, 2.7) * 8.6, (k < 70 ? yP - 0.2 : yM - 0.05) - ln / 2, k < 70 ? zP + 0.05 + h2(k, 3.9) * 0.35 : zS + 0.4 + h2(k, 4.9) * 3.2); P.mettre(h2(k, 1.9) < 0.55 ? 'glycine' : 'glycine2', gc); }
      // La vigne qui court sur la poutre à l'est, la guirlande
      for (k = 0; k < 34; k++) P.mettre('vigne', boule(0.2 + h2(k, 2.2) * 0.12, -2.5 + k * 0.38, yP + 0.25 + h2(k, 4.1) * 0.12, zP + 0.05, 1, 0.6, 1, 0));
      for (k = 0; k < 21; k++) P.mettre('lanterne', boule(0.075, -10 + k, yP - 0.1 - 0.12 * Math.abs(Math.sin(k * PI / 3.5)), zP + 0.1, 1, 1, 1, 0));
      // La table et ses chaises, les palmiers en pots, les géraniums au bord de la dalle
      var tx = 0.6, tz = zS + 1.7;
      P.mettre('boisBrut', boite(2.0, 0.05, 0.9, tx, 0.89, tz)); [[-0.9, -0.38], [0.9, -0.38], [-0.9, 0.38], [0.9, 0.38]].forEach(function (c) { P.mettre('boisBrut', boite(0.06, 0.74, 0.06, tx + c[0], 0.15, tz + c[1])); });
      [[-0.55, -1], [0.55, -1], [-0.55, 1], [0.55, 1]].forEach(function (c) { var C = P.sous(tx + c[0], 0.15, tz + c[1] * 0.68, c[1] > 0 ? PI : 0); C.mettre('boisBrut', boite(0.44, 0.04, 0.44, 0, 0.44, 0)); C.mettre('boisBrut', boite(0.44, 0.48, 0.04, 0, 0.48, -0.2)); [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].forEach(function (q) { C.mettre('boisBrut', boite(0.035, 0.44, 0.035, q[0], 0, q[1])); }); });
      P.mettre('blanc', cyl(0.06, 0.05, 0.12, tx + 0.3, 0.94, tz - 0.1, 8)); P.mettre('terre', cyl(0.1, 0.08, 0.14, tx - 0.4, 0.94, tz + 0.1, 8)); P.mettre('geranium', boule(0.11, tx - 0.4, 1.12, tz + 0.1, 1, 0.8, 1, 0));
      [[-3.0, zP - 0.35], [7.8, zP - 0.4], [-8.6, zS + 0.5]].forEach(function (c) {
        P.mettre('terre', cyl(0.3, 0.22, 0.55, c[0], 0.15, c[1], 10)); P.mettre('poteau', cyl(0.05, 0.08, 0.7, c[0], 0.65, c[1], 6));
        for (var j = 0; j < 9; j++) { var f = new THREE.BoxGeometry(0.12, 0.02, 0.72); f.translate(0, 0, 0.36); f.rotateX(-0.3 - (j % 3) * 0.15); f.rotateY(j / 9 * TAU); f.translate(c[0], 1.35, c[1]); P.mettre('palme', f); }
      });
      for (k = 0; k < 6; k++) { var gpx = -1.2 + k * 1.15; P.mettre('terre', cyl(0.13, 0.1, 0.22, gpx, 0.15, zP - 0.15, 8)); P.mettre(k % 2 ? 'geranium' : 'fleurRose', boule(0.14, gpx, 0.45, zP - 0.15, 1, 0.8, 1, 0)); }

      // L'auvent du pignon est : tôle galvanisée sur poteaux et jambes de force ; le bois rangé, l'armoire, la brouette, la poubelle
      var xa0 = L / 2, xa1 = L / 2 + 3.2, za0 = zN - 0.35, za1 = 4.4, zm = (za0 + za1) / 2, lz = za1 - za0, ya0 = 3.35, aa = 0.15, la = (xa1 - xa0 + 0.2) / Math.cos(aa);
      P.mettre('cimentClair', boite(3.1, 0.05, lz - 0.3, (xa0 + xa1) / 2, 0, zm));
      var ta = new THREE.BoxGeometry(la, 0.05, lz + 0.3); ta.translate(la / 2, 0.025, 0); uvMonde(ta); var tu = ta.attributes.uv; for (k = 0; k < tu.count; k++) tu.setXY(k, tu.getY(k), tu.getX(k)); ta.rotateZ(-Math.atan(aa)); ta.translate(xa0 - 0.04, ya0, zm); P.mettre('toleGalva', ta);
      var xpo = xa1 - 0.15, ypo = ya0 - (xpo - xa0) * aa - 0.27;
      P.mettre('boisVieux', boite(0.16, 0.22, lz + 0.1, xpo, ypo, zm)); P.mettre('boisVieux', boite(0.12, 0.16, lz + 0.1, xa0 + 1.6, ya0 - 1.6 * aa - 0.2, zm)); P.mettre('boisVieux', boite(0.14, 0.2, lz, xa0 + 0.07, ya0 - 0.22, zm));
      [za0 + 0.25, -3.4, 0.6, za1 - 0.25].forEach(function (z, i) {
        P.mettre('boisVieux', boite(0.14, ypo, 0.14, xpo, 0, z)); P.mettre('cimentGris', boite(0.22, 0.08, 0.22, xpo, 0, z));
        [-1, 1].forEach(function (s) { if ((i === 0 && s < 0) || (i === 3 && s > 0)) return; P.mettre('boisVieux', tube([xpo, ypo - 0.75, z], [xpo, ypo + 0.02, z + s * 0.8], 0.05, 4)); });
      });
      // La plaque blanche du chemin, au poteau d'angle (sans inscription)
      P.mettre('blanc', boite(0.03, 0.24, 0.7, xpo + 0.09, 1.55, za0 + 0.25)); P.mettre('noir', boite(0.035, 0.2, 0.66, xpo + 0.085, 1.57, za0 + 0.25));
      P.mettre('blanc', boite(0.03, 0.16, 0.6, xpo + 0.1, 1.59, za0 + 0.25));
      P.mettre('boisBrut', boite(0.9, 1.4, 3.4, xa0 + 0.5, 0.05, -4.6));
      for (k = 0; k < 30; k++) { var bc = new THREE.CylinderGeometry(0.075, 0.075, 0.04, 7); bc.rotateZ(PI / 2); bc.translate(xa0 + 0.97, 0.15 + h2(k, 1.1) * 1.2, -6.2 + h2(3.3, k) * 3.2); P.mettre('boisGris', bc); }
      P.mettre('boisBrun', boite(0.62, 1.8, 1.2, xa0 + 0.35, 0.05, 0.6)); P.mettre('boisVieux', boite(0.02, 1.6, 0.02, xa0 + 0.67, 0.15, 0.6)); P.mettre('fer', boite(0.03, 0.08, 0.03, xa0 + 0.68, 1.0, 0.45));
      P.mettre('cimentGris', boite(0.6, 0.95, 0.66, xa1 - 0.6, 0.05, za0 + 1.1)); P.mettre('menuisGris', boite(0.64, 0.06, 0.7, xa1 - 0.6, 1.0, za0 + 1.1));
      var Br = P.sous(xa0 + 1.9, 0.05, 2.9, 0.4);
      Br.mettre('ferVert', boite(0.6, 0.3, 0.9, 0, 0.35, 0)); Br.mettre('fer', tube([-0.25, 0.45, -0.4], [-0.3, 0.75, -1.1], 0.02, 4)); Br.mettre('fer', tube([0.25, 0.45, -0.4], [0.3, 0.75, -1.1], 0.02, 4));
      var rb = new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12); rb.rotateZ(PI / 2); rb.translate(0, 0.2, 0.55); Br.mettre('pneu', rb);

      // Le prunier pourpre devant le pignon ouest, côté jardin
      var Pr = P.sous(-L / 2 - 2.0, 0, 2.4);
      Pr.mettre('poutre', tube([0, 0, 0], [0.12, 1.5, 0.05], 0.16, 6));
      [[-1.3, 3.0, 0.6], [1.2, 3.2, -0.5], [0.1, 3.8, 1.0], [0.4, 3.4, -1.3], [-0.8, 3.5, -0.9], [0.2, 4.1, 0.1]].forEach(function (b) { Pr.mettre('poutre', tube([0.12, 1.45, 0.05], b, 0.07, 5)); });
      for (k = 0; k < 46; k++) { var a = k * 2.4, r = 0.2 + h2(k, 0.7) * 1.75, yk = 2.3 + h2(1.7, k) * 2.7; Pr.mettre(h2(k, 3.1) < 0.6 ? 'pourpre' : 'pourpre2', boule(0.42 + h2(k, 2.9) * 0.4 - (yk - 2.3) * 0.04, Math.cos(a) * r * (1.1 - (yk - 2.3) * 0.12), yk, Math.sin(a) * r * (1.0 - (yk - 2.3) * 0.12), 1, 0.85, 1, 1)); }

      // Lumières du soir : la porte de la rue, la terrasse, la cour
      LAMPES.push(N.point(px, 0, 0.9), P.point(2.0, 0, zS + 1.8), P.point(-L / 2 - 1.5, 0, -5.4));
      return { yR: yR, zR: zR };
    }
    F.mairie = function (P, g, b) {
      // L'ancienne mairie-école reste au cœur du village, en décor ; « La maison » est maintenant celle du haut du grand jardin
      var gd = new THREE.Group(); sc.add(gd);
      mairieEcole(new Pen(LD, mat4(MAIRIE0.x, 0, MAIRIE0.z, MAIRIE0.ry)), gd);
      b.snap = LD.marque();
      var g1 = graine; laMaison(P); graine = g1;
    };
    // La vieille halle du village : piliers de pierre, charpente apparente, grand toit à quatre pans, étals colorés. Un décor depuis que
    // les exposants sont au parc Ainterexpo, sur l'autre rive (elle garde sa place dans BATS pour que le tirage du village ne bouge pas)
    F.hall = function (P, g) {
      var w = 26, d = 14, hp = 3.5;
      P.mettre('pierre', boite(w + 1, 0.2, d + 1, 0, 0, 0));
      var xs = [-12.2, -8.13, -4.07, 0, 4.07, 8.13, 12.2];
      xs.forEach(function (x) { [-6.6, 6.6].forEach(function (z) { P.mettre('pierre', boite(0.7, hp - 0.2, 0.7, x, 0.2, z)); P.mettre('pierre', boite(0.85, 0.2, 0.85, x, hp - 0.2, z)); }); if (Math.abs(x) < 12) P.mettre('poutre', boite(0.32, hp + 0.3, 0.32, x, 0.2, 0)); });
      [-2.2, 2.2].forEach(function (z) { [-12.2, 12.2].forEach(function (x) { P.mettre('pierre', boite(0.7, hp - 0.2, 0.7, x, 0.2, z)); }); });
      // Charpente : fermes complètes sous le faîtage, poinçons raccourcis sous les croupes (rien ne traverse les tuiles)
      xs.forEach(function (x) {
        P.mettre('poutre', boite(0.32, 0.38, d + 0.6, x, hp, 0));
        var ax = Math.abs(x);
        if (ax < 6) { P.mettre('poutre', boite(0.24, 3.4, 0.24, x, hp + 0.38, 0)); [-1, 1].forEach(function (s) { var j = boite(0.2, 0.2, 7.6, 0, 0, 0); j.rotateX(s * 0.5); j.translate(x, hp + 2.05, s * 3.4); P.mettre('poutre', j); }); }
        else if (ax < 10) P.mettre('poutre', boite(0.24, 4.0 - (ax - 6) * 0.548 - 0.35, 0.24, x, hp + 0.38, 0));
      });
      [-3.6, 3.6].forEach(function (z) { P.mettre('poutre', boite(19.4, 0.22, 0.22, 0, hp + 1.95, z)); }); P.mettre('poutre', boite(12, 0.26, 0.26, 0, hp + 3.65, 0));
      P.mettre('poutre', boite(w + 0.4, 0.3, 0.3, 0, hp + 0.08, 6.6)); P.mettre('poutre', boite(w + 0.4, 0.3, 0.3, 0, hp + 0.08, -6.6));
      toit4(P, w + 0.6, d + 0.6, hp + 0.38, 4.0, 1.0, 'tuile2');
      var cols = ['toileLime', 'toileRose', 'toileOrange', 'toileBleu', 'toileCreme'], produits = ['tomate', 'citron', 'salade', 'pomme', 'pain'];
      [-4.4, 4.4].forEach(function (z, r) {
        [-9.6, -4.8, 0, 4.8, 9.6].forEach(function (x, i) {
          var E2 = P.sous(x, 0.2, z, r ? PI : 0), c = cols[(i + r * 2) % 5];
          E2.mettre('boisBrut', boite(2.6, 0.08, 0.9, 0, 0.82, 0)); E2.mettre('nappe', boite(2.62, 0.5, 0.02, 0, 0.36, 0.46));
          [-1.2, 1.2].forEach(function (s) { E2.mettre('fer', cyl(0.025, 0.025, 2.3, s, 0, -0.6, 5)); E2.mettre('fer', cyl(0.025, 0.025, 2.0, s, 0, 0.6, 5)); });
          var tl = boite(2.7, 0.03, 1.5, 0, 0, 0); tl.rotateX(0.2); tl.translate(0, 2.15, 0); E2.mettre(c, tl); E2.mettre(c, plaque(2.7, 0.25, 0, 1.75, 0.76));
          for (var k = 0; k < 4; k++) { E2.mettre('boisBrut', boite(0.5, 0.16, 0.36, -0.9 + k * 0.6, 0.9, 0.05)); var pd = produits[(i + k + r) % 5]; for (var j = 0; j < 5; j++) E2.mettre(pd, boule(0.07, -1.05 + k * 0.6 + (j % 3) * 0.12, 1.1, -0.05 + Math.floor(j / 3) * 0.14, 1, 0.9, 1, 0)); }
          GENS.push({ P: E2, lx: 0.3, lz: -0.95, lry: 0 });
          if ((i + r) % 2 === 0) GENS.push({ P: E2, lx: -0.4, lz: 1.5, lry: PI });
        });
      });
      poser(P, enseigne('LA HALLE', 2.6, 0.45, '#4A3726', '#F1E7CF', { esp: 0.25 }), 0, 2.95, 8.35, 0, g); poser(P, enseigne('LA HALLE', 2.6, 0.45, '#4A3726', '#F1E7CF', { esp: 0.25 }), 0, 2.95, -8.35, PI, g);
      [[-12.8, 4], [12.8, -3], [-12.8, -5]].forEach(function (c) { for (var k = 0; k < 3; k++) P.mettre('boisBrut', boite(0.55, 0.32, 0.4, c[0], 0.2 + k * 0.33, c[1] + (k % 2) * 0.1)); });
      lampadaire(P, -13.8, 7.6, 3.4); lampadaire(P, 13.8, 7.6, 3.4);
    };
    // Le kiosque à musique : soubassement de pierre, colonnettes de fonte, garde-corps ouvragé, lambrequin, toit en cloche
    F.scene = function (P, g) {
      var o8 = PI / 8, g0 = new THREE.CylinderGeometry(4.4, 4.6, 1.1, 8, 1, false, o8); g0.translate(0, 0.55, 0); P.mettre('pierre', uvEch(g0, 27, 1.1));
      var g1 = new THREE.CylinderGeometry(4.56, 4.56, 0.14, 8, 1, false, o8); g1.translate(0, 1.17, 0); P.mettre('pierre', uvEch(g1, 28, 0.14));
      var g2 = new THREE.CylinderGeometry(4.38, 4.38, 0.06, 8, 1, false, o8); g2.translate(0, 1.27, 0); P.mettre('boisBrut', uvEch(g2, 27, 0.06));
      for (var k = 0; k < 8; k++) { var a = (k + 0.5) / 8 * TAU; P.mettre('ferVert', cyl(0.075, 0.09, 3.3, Math.sin(a) * 4.05, 1.3, Math.cos(a) * 4.05, 8)); P.mettre('ferVert', boite(0.24, 0.2, 0.24, Math.sin(a) * 4.05, 4.5, Math.cos(a) * 4.05)); }
      var gc = new THREE.CylinderGeometry(4.05, 4.05, 0.95, 7, 1, true, o8, TAU - PI / 4); gc.translate(0, 1.3 + 0.475, 0); uvEch(gc, 2 * PI * 4.05 * 7 / 8, 1); P.mettre('grille', gc);
      var tor = new THREE.TorusGeometry(4.05, 0.04, 4, 8, TAU); tor.rotateX(PI / 2); tor.rotateY(o8); tor.translate(0, 2.27, 0); P.mettre('ferVert', tor);
      var prof = [[4.75, 4.65], [4.5, 4.85], [3.7, 5.3], [2.6, 5.95], [1.5, 6.7], [0.6, 7.35], [0.22, 7.7], [0.01, 7.75]].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
      P.mettre('zincVert', new THREE.LatheGeometry(prof, 8, o8, TAU));
      var so = new THREE.CircleGeometry(4.7, 8, o8); so.rotateX(PI / 2); so.translate(0, 4.62, 0); P.mettre('boisSombre', so);
      var lb = new THREE.CylinderGeometry(4.72, 4.72, 0.42, 8, 1, true, o8, TAU); lb.translate(0, 4.42, 0); uvEch(lb, 2 * PI * 4.72, 1); P.mettre('lambrequin', lb);
      P.mettre('or', boule(0.16, 0, 7.85, 0, 1, 1, 1, 1)); P.mettre('or', cyl(0.02, 0.03, 0.8, 0, 7.8, 0, 5));
      P.mettre('lanterne', boule(0.22, 0, 4.15, 0, 1, 1, 1, 1)); P.mettre('fer', cyl(0.01, 0.01, 0.5, 0, 4.3, 0, 4)); LAMPES.push(P.point(0, 0, 0));
      for (k = 0; k < 4; k++) P.mettre('pierre', boite(2.4, 0.27, 0.42, 0, k * 0.27, 4.4 + (3 - k) * 0.4));
      [[-1.2, -1.0], [0, -1.6], [1.2, -1.0]].forEach(function (c) { P.mettre('fer', cyl(0.02, 0.02, 1.0, c[0], 1.3, c[1], 5)); var pu = boite(0.42, 0.3, 0.03, 0, 0, 0); pu.rotateX(-0.5); pu.translate(c[0], 2.35, c[1] + 0.05); P.mettre('noir', pu); });
      [[-1.2, -2.0], [1.2, -2.0], [0, -2.6]].forEach(function (c, i) { GENS.push({ P: P, lx: c[0], lz: c[1], lry: 0, y: 1.3, joue: i }); });
      [0, 1, 2, 3].forEach(function (i) { var a = i / 4 * TAU + PI / 4; banc(P, Math.sin(a) * 8.2, Math.cos(a) * 8.2, a + PI); });
      [[-6.5, -5.5], [6.5, -5.5]].forEach(function (c) { P.mettre('buis', cyl(1.2, 1.2, 0.25, c[0], 0, c[1], 14)); for (var j = 0; j < 10; j++) { var a2 = j / 10 * TAU; P.mettre(j % 3 ? 'geranium' : 'petale', boule(0.17, c[0] + Math.cos(a2) * 0.8, 0.33, c[1] + Math.sin(a2) * 0.8, 1, 0.7, 1, 0)); } });
      lampadaire(P, 5.5, 6.5, 3.4);
      [[-2.5, 7.2, PI], [2.0, 7.6, PI + 0.4]].forEach(function (c) { GENS.push({ P: P, lx: c[0], lz: c[1], lry: c[2] }); });
    };
    // La cabane des jardins partagés (bénévoles) : planches, tôle, auvent, table des pass, potagers, brouette, récupérateur d'eau
    F.benevoles = function (P, g) {
      var w = 5, d = 3.6;
      maison(P, { w: w, d: d, H: 2.6, r: 1.0, mur: 'boisGris', soub: 0.25, soubMat: 'pierre', toit: 'tole', debS: 1.4, debN: 0.35, debX: 0.3, gouttiere: false, faitage: 'zinc', chevrons: false });
      var S = facade(P, w, d, 'S'), E = facade(P, w, d, 'E');
      porte(S, -1.2, 0.9, 2.0, { couleur: 'porteVerte', marches: 0, pierre: 'boisBrut' }); fenetre(S, 1.1, 1.05, 1.0, 0.8, { volet: 'voletRouge', menuis: 'boisBrut', appui: 'boisBrut', fleurs: true }); fenetre(E, 0, 1.05, 0.8, 0.7, { volet: false, menuis: 'boisBrut', appui: 'boisBrut' });
      [-2.4, 2.4].forEach(function (x) { P.mettre('poutre', boite(0.12, 2.45, 0.12, x, 0, d / 2 + 1.3)); });
      banc(P, 1.1, d / 2 + 0.45, 0); P.mettre('lanterne', boite(0.18, 0.28, 0.18, -0.4, 2.15, d / 2 + 0.12)); LAMPES.push(P.point(-0.4, 0, d / 2 + 0.8));
      P.mettre('fer', cyl(0.03, 0.03, 0.5, -2.2, 2.6, -0.8, 5));
      // La table des pass
      var Tb = P.sous(0.2, 0, d / 2 + 2.4);
      Tb.mettre('boisBrut', boite(2.2, 0.06, 0.85, 0, 0.78, 0)); [[-0.95, -0.35], [0.95, -0.35], [-0.95, 0.35], [0.95, 0.35]].forEach(function (c) { Tb.mettre('fer', boite(0.05, 0.78, 0.05, c[0], 0, c[1])); });
      ['toileLime', 'toileBleu', 'toileRose', 'toileLime', 'toileOrange'].forEach(function (c, i) { Tb.mettre(c, boite(0.22, 0.012, 0.3, -0.8 + i * 0.4, 0.84, -0.1)); Tb.mettre('noir', boite(0.04, 0.005, 0.3, -0.8 + i * 0.4, 0.852, -0.1)); });
      Tb.mettre('boisSombre', boite(0.35, 0.18, 0.25, 0.75, 0.84, 0.18));
      GENS.push({ P: Tb, lx: 0, lz: -0.9, lry: 0 }); GENS.push({ P: Tb, lx: 0.6, lz: 1.0, lry: PI });
      // Potagers : bordures, tuteurs, rangs de légumes
      [-6.5, 6.5].forEach(function (px) { var Pg = P.sous(px, 0, -1); Pg.mettre('boisBrut', boite(4.6, 0.22, 0.08, 0, 0, -2.6)); Pg.mettre('boisBrut', boite(4.6, 0.22, 0.08, 0, 0, 2.6)); Pg.mettre('boisBrut', boite(0.08, 0.22, 5.2, -2.3, 0, 0)); Pg.mettre('boisBrut', boite(0.08, 0.22, 5.2, 2.3, 0, 0)); });
      for (var k = 0; k < 7; k++) { P.mettre('boisBrut', cyl(0.015, 0.015, 1.4, -8.4 + k * 0.6, 0, -1, 4)); P.mettre('tomate', boule(0.06, -8.4 + k * 0.6, 0.7 + (k % 3) * 0.2, -0.94, 1, 1, 1, 0)); }
      LEGUMES.push([P, -6.5, -1, 4.4, 5]); LEGUMES.push([P, 6.5, -1, 4.4, 5]);
      P.mettre('toileBleu', cyl(0.4, 0.4, 0.95, w / 2 + 0.5, 0, -1.0, 12)); P.mettre('fer', cyl(0.41, 0.41, 0.04, w / 2 + 0.5, 0.94, -1.0, 12));
      var br = P.sous(-3.6, 0, d / 2 + 1.6, 0.6); br.mettre('ferVert', boite(0.6, 0.3, 0.9, 0, 0.32, 0)); var rb = new THREE.CylinderGeometry(0.15, 0.15, 0.06, 10); rb.rotateZ(PI / 2); rb.translate(0, 0.15, 0.55); br.mettre('pneu', rb); br.mettre('boisBrut', boite(0.04, 0.04, 0.9, -0.25, 0.4, -0.7)); br.mettre('boisBrut', boite(0.04, 0.04, 0.9, 0.25, 0.4, -0.7));
      for (k = 0; k < 3; k++) P.mettre('boisGris', boite(1.0, 0.9, 1.0, -w / 2 - 0.95, 0, -1.6 + k * 1.1));
      cloture(P, [[-9.2, -4.2], [9.2, -4.2], [9.2, 5.2], [3, 5.2]], 'boisBrut'); cloture(P, [[-3, 5.2], [-9.2, 5.2], [-9.2, -4.2]], 'boisBrut');
    };
    // Le moulin du bief (usine des automates) : pierre et pisé, roue à aubes qui tourne toute seule, poulie, sacs de farine
    F.usine = function (P, g) {
      var w = 9, d = 8, H = 9.2, m = maison(P, { w: w, d: d, H: H, r: 2.2, mur: 'pise2', soub: 2.7, soubMat: 'pierre', toit: 'tuile2' });
      var S = facade(P, w, d, 'S'), N = facade(P, w, d, 'N'), E = facade(P, w, d, 'E'), O = facade(P, w, d, 'W');
      porte(S, -1.6, 1.6, 2.4, { couleur: 'porteBois' }); fenetre(S, 2.0, 1.0, 1.0, 1.2, { volet: 'voletBrun' });
      [-2.2, 2.2].forEach(function (x) { fenetre(S, x, 3.6, 0.9, 1.2, { volet: 'voletBrun' }); fenetre(S, x, 6.5, 0.85, 1.1, { volet: 'voletBrun' }); fenetre(N, x, 3.6, 0.85, 1.1, { volet: 'voletBrun' }); });
      grange(E, 0, 1.3, 1.9, { bois: 'porteBois' }); E.sous(0, 6.0, 0).mettre('ombre', boite(1.3, 1.9, 0.03, 0, 0, 0)); E.mettre('porteBois', boite(0.6, 1.8, 0.05, -0.4, 6.0, 0.05));
      E.mettre('poutre', boite(0.2, 0.2, 1.9, 0, 8.4, 0.9)); var pl = new THREE.CylinderGeometry(0.18, 0.18, 0.1, 10); pl.rotateX(PI / 2); pl.translate(0, 8.2, 1.6); E.mettre('boisSombre', pl); E.mettre('fer', cyl(0.012, 0.012, 3.0, 0, 5.2, 1.7, 4));
      fenetre(O, -2.4, 3.6, 0.8, 1.0, { volet: 'voletBrun' }); fenetre(O, 2.2, 6.4, 0.8, 1.0, { volet: 'voletBrun' });
      cheminee(P, 2.5, -0.7, yToit(m, 0.7) - 0.3, 1.2, true);
      // La roue
      var roue = new THREE.Group(), RL = new Lot(), RP = new Pen(RL);
      [-0.55, 0.55].forEach(function (s) { var t = new THREE.TorusGeometry(2.55, 0.09, 6, 32); t.rotateY(PI / 2); t.translate(s, 0, 0); RP.mettre('boisSombre', t); for (var k = 0; k < 8; k++) { var b = boite(0.1, 2.5, 0.12, 0, 0, 0); b.rotateX(k / 8 * TAU); b.translate(s, 0, 0); RP.mettre('boisSombre', b); } });
      for (var k = 0; k < 18; k++) { var pa = boite(1.3, 0.62, 0.07, 0, -0.31, 0); pa.translate(0, 2.5, 0); pa.rotateX(k / 18 * TAU); RP.mettre('boisGris', pa); }
      var mo = new THREE.CylinderGeometry(0.28, 0.28, 1.4, 12); mo.rotateZ(PI / 2); RP.mettre('boisSombre', mo); var ax = new THREE.CylinderGeometry(0.1, 0.1, 2.2, 8); ax.rotateZ(PI / 2); ax.translate(0.9, 0, 0); RP.mettre('fer', ax);
      RL.faire(roue); poser(P, roue, -w / 2 - 1.15, 2.45, 0.4, 0, g);
      ANIM.push(function (t, dt) { roue.rotation.x -= dt * 0.55; });
      P.mettre('pierre', boite(0.6, 1.0, 7.5, -w / 2 - 2.6, -0.3, 0.4));
      for (k = 0; k < 6; k++) P.mettre('toileCreme', boule(0.32, 1.2 + (k % 3) * 0.6, 0.3 + Math.floor(k / 3) * 0.45, d / 2 + 0.6, 1, 1.25, 0.8, 1));
      var ch = P.sous(3.6, 0, d / 2 + 2.6, 0.4); ch.mettre('boisBrut', boite(1.3, 0.12, 2.4, 0, 0.8, 0)); [-1, 1].forEach(function (s) { var r = new THREE.CylinderGeometry(0.55, 0.55, 0.08, 12); r.rotateZ(PI / 2); r.translate(s * 0.75, 0.55, 0); ch.mettre('boisSombre', r); }); ch.mettre('boisBrut', boite(0.06, 0.06, 1.8, -0.3, 0.6, -1.9)); ch.mettre('boisBrut', boite(0.06, 0.06, 1.8, 0.3, 0.6, -1.9));
      for (k = 0; k < 3; k++) ch.mettre('toileCreme', boule(0.3, -0.3 + k * 0.3, 1.15, -0.4 + k * 0.4, 1, 0.8, 1.3, 1));
      GENS.push({ P: P, lx: 2.6, lz: d / 2 + 1.4, lry: PI - 0.5 });
    };
    // L'église (calendrier) : nef enduite et contreforts, baies en vitrail, chevet en hémicycle, clocher-porche de pierre, horloge, flèche d'ardoise et coq
    F.calendrier = function (P, g) {
      maison(P, { w: 18, d: 10, H: 8.2, r: 3.4, mur: 'enduitSable', soub: 0.9, soubMat: 'pierre', toit: 'tuile2', debS: 0.5, debN: 0.5, debX: 0.3, gouttiere: false });
      [-6, -2, 2, 6].forEach(function (x) { [-1, 1].forEach(function (s) { P.mettre('pierre', boite(0.8, 4.6, 0.95, x, 0, s * 5.47)); P.mettre('pierre', boite(0.8, 1.6, 0.7, x, 4.6, s * 5.35)); P.mettre('pierre', boite(0.86, 0.12, 0.9, x, 6.2, s * 5.4)); }); });
      function baie(F2, x, y, w, h) {
        var r = extr(formeArc(w + 0.3, h + 0.15), 0.06); r.translate(x, y - 0.1, 0); uvMonde(r); F2.mettre('pierre', r);
        var o = extr(formeArc(w, h), 0.07); o.translate(x, y, 0); F2.mettre('ombre', o);
        var v = extr(formeArc(w - 0.12, h - 0.1), 0.02); v.translate(x, y + 0.05, 0.06); uvEch(v, 1 / w, 1 / h); F2.mettre('vitrail', v);
        F2.mettre('pierre', boite(w + 0.3, 0.08, 0.2, x, y - 0.16, 0.06));
      }
      [-4, 0, 4].forEach(function (x) { baie(facade(P, 18, 10, 'S'), x, 3.4, 1.0, 3.2); baie(facade(P, 18, 10, 'N'), x, 3.4, 1.0, 3.2); });
      // Chevet
      var ch = new THREE.CylinderGeometry(4.4, 4.4, 7.3, 18, 1, false, 0, PI); ch.translate(9, 3.65 + 0.9, 0); uvEch(ch, 14, 7.3); P.mettre('enduitSable', ch);
      var chs = new THREE.CylinderGeometry(4.45, 4.45, 0.9, 18, 1, false, 0, PI); chs.translate(9, 0.45, 0); uvEch(chs, 14, 0.9); P.mettre('pierre', chs);
      var cht = new THREE.ConeGeometry(4.95, 2.9, 18, 1, false, 0, PI); cht.translate(9, 8.2 + 1.45, 0); uvEch(cht, 15, 3); P.mettre('tuile2', cht);
      [0.5, 1.5, 2.5].forEach(function (k) { var a = k / 3 * PI; baie(P.sous(9 + Math.sin(a) * 4.4, 0, Math.cos(a) * 4.4, a), 0, 3.6, 0.7, 2.4); });
      // Le clocher-porche
      var T2 = P.sous(-11.3, 0, 0);
      T2.mettre('pierre', boite(4.6, 8.4, 4.6, 0, 0, 0)); T2.mettre('pierre', boite(4.85, 0.26, 4.85, 0, 8.4, 0)); T2.mettre('pierre', boite(4.4, 5.0, 4.4, 0, 8.66, 0));
      T2.mettre('pierre', boite(4.6, 0.2, 4.6, 0, 13.66, 0)); T2.mettre('pierre', boite(4.4, 4.2, 4.4, 0, 13.86, 0)); T2.mettre('pierre', boite(4.85, 0.36, 4.85, 0, 18.06, 0));
      var Fp = facade(T2, 4.6, 4.6, 'W');
      var arc = extr(formeArc(2.5, 4.1), 0.1); uvMonde(arc); Fp.mettre('pierre', arc); var op = extr(formeArc(2.0, 3.7), 0.11); op.translate(0, 0.12, 0); Fp.mettre('ombre', op);
      var pt = extr(formeArc(1.9, 3.6), 0.05); pt.translate(0, 0.15, 0.08); uvMonde(pt); Fp.mettre('porteBois', pt); Fp.mettre('fer', boite(0.04, 3.4, 0.03, 0, 0.18, 0.14));
      for (var k = 0; k < 3; k++) Fp.mettre('pierre', boite(3.2 + k * 0.6, 0.15, 0.4 + k * 0.35, 0, (2 - k) * 0.15, 0.2 + k * 0.17));
      var oc = new THREE.CircleGeometry(0.55, 20); oc.translate(0, 6.3, 0.04); Fp.mettre('vitrail', uvEch(oc, 1.1, 1.1)); var ocr = new THREE.TorusGeometry(0.6, 0.09, 6, 20); ocr.translate(0, 6.3, 0.05); Fp.mettre('pierre', ocr);
      ['S', 'N', 'E', 'W'].forEach(function (c) {
        var Fc = facade(T2, 4.4, 4.4, c);
        [-0.75, 0.75].forEach(function (x) {
          var o2 = extr(formeArc(0.8, 2.3), 0.05); o2.translate(x, 14.5, 0); Fc.mettre('ombre', o2);
          for (var j = 0; j < 6; j++) { var l = boite(0.78, 0.05, 0.22, 0, 0, 0); l.rotateX(0.6); l.translate(x, 14.8 + j * 0.3, 0.07); Fc.mettre('poutre', l); }
          var ar2 = extr(formeArc(1.0, 2.45), 0.04); ar2.translate(x, 14.42, -0.02); uvMonde(ar2); Fc.mettre('pierre', ar2);
        });
        horloge(Fc, g, 0, 11.3, 0.05, 0, 0.95, false);
      });
      var bz = new THREE.CylinderGeometry(3.0, 3.45, 0.7, 4); bz.rotateY(PI / 4); bz.translate(0, 18.42 + 0.35, 0); T2.mettre('ardoise', uvEch(bz, 18, 0.7)); T2.mettre('ardoise', pyramide(4.3, 7.4, 0, 19.1, 0));
      T2.mettre('fer', cyl(0.04, 0.04, 2.0, 0, 26.2, 0, 5)); T2.mettre('fer', boite(0.7, 0.05, 0.05, 0, 27.4, 0)); T2.mettre('or', boule(0.12, 0, 26.6, 0, 1, 1, 1, 1));
      var coq = new THREE.Group(), cs = new THREE.Shape();
      [[-0.35, 0], [0.3, 0], [0.42, 0.18], [0.36, 0.42], [0.46, 0.58], [0.36, 0.6], [0.3, 0.46], [0.12, 0.32], [-0.1, 0.36], [-0.32, 0.62], [-0.42, 0.4], [-0.36, 0.16]].forEach(function (p, i) { if (i) cs.lineTo(p[0], p[1]); else cs.moveTo(p[0], p[1]); });
      var cg = extr(cs, 0.03); cg.translate(0, 0, -0.015); var cm = new THREE.Mesh(cg, MAT.or); cm.castShadow = true; coq.add(cm); poser(T2, coq, 0, 27.65, 0, 0, g);
      ANIM.push(function (t) { coq.rotation.y = Math.sin(t * 0.07) * 1.2 + Math.sin(t * 0.31) * 0.15; });
      // Le parvis : croix, bancs, cyprès
      var cr = P.sous(-16.5, 0, 3.5);
      cr.mettre('pierre', boite(1.2, 0.4, 1.2, 0, 0, 0)); cr.mettre('pierre', boite(0.7, 1.4, 0.7, 0, 0.4, 0)); cr.mettre('fer', boite(0.1, 2.0, 0.1, 0, 1.8, 0)); cr.mettre('fer', boite(0.9, 0.09, 0.09, 0, 3.2, 0));
      banc(P, -16, -3.5, PI / 2); lampadaire(P, -15, 6.5, 3.4);
      [[14.5, 4.5], [14.5, -4.5]].forEach(function (c) { var q2 = P.point(c[0], 0, c[1]); arbre('cypres', q2.x, q2.z, 1.1); });
    };
    // Le bureau de poste : enduit, enseigne, boîte aux lettres jaune (les demandes à traiter s'envolent en lettres), vélo du facteur
    F.poste = function (P, g) {
      var w = 10, d = 8, H = 5.4, m = maison(P, { w: w, d: d, H: H, r: 1.6, mur: 'enduitCreme', soub: 0.6, soubMat: 'pierre', toit: 'tuile' });
      var S = facade(P, w, d, 'S'), N = facade(P, w, d, 'N'), E = facade(P, w, d, 'E'), O = facade(P, w, d, 'W');
      porte(S, 0, 1.3, 2.35, { couleur: 'porteBleue', imposte: true, marches: 2 });
      [-3.6, 3.6].forEach(function (x) { fenetre(S, x, 0.95, 1.0, 1.75, { volet: 'voletBleu', encadre: 'pierre' }); });
      [-3.2, 0, 3.2].forEach(function (x) { fenetre(S, x, 3.75, 0.8, 0.95, { volet: 'voletBleu', fleurs: false }); fenetre(N, x, 1.0, 0.9, 1.4, { volet: 'voletBleu' }); });
      fenetre(E, 0, 1.0, 0.9, 1.4, { volet: 'voletBleu' }); fenetre(O, 0, 1.0, 0.9, 1.4, { volet: 'voletBleu' }); fenetre(O, 0, 3.7, 0.8, 0.9, { volet: 'voletBleu' });
      poser(S, enseigne('POSTE', 2.7, 0.5, '#F2C230', '#163657', { esp: 0.35 }), 0, 3.33, 0.04, 0, g);
      S.mettre('jauneP', boite(0.5, 0.62, 0.32, 1.65, 1.0, 0.16)); S.mettre('noir', boite(0.32, 0.03, 0.02, 1.65, 1.48, 0.33));
      var tp = new THREE.CylinderGeometry(0.25, 0.25, 0.32, 10, 1, false, 0, PI); tp.rotateZ(PI / 2); tp.rotateY(PI / 2); tp.translate(1.65, 1.62, 0.16); S.mettre('jauneP', tp);
      for (var k = 0; k < 3; k++) { var l = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.02), MAT.blanc); l.castShadow = true; l.visible = false; poser(S, l, 1.65, 2.2 + k * 0.4, 0.5, 0, g); LETTRES.push({ m: l, y0: l.position.y }); }
      var v = velo(P, -2.2, d / 2 + 0.55, PI / 2, 'jauneP'); v.mettre('jauneP', boite(0.36, 0.3, 0.3, 0, 0.65, 0.6)); v.mettre('jauneP', boite(0.36, 0.3, 0.3, 0, 0.65, -0.55));
      cheminee(P, -3.2, 0.5, yToit(m, 0.5) - 0.3, 1.2, true);
      banc(P, 3.6, d / 2 + 1.0, 0); lampadaire(P, -4.6, d / 2 + 1.5, 3.4);
      P.mettre('buis', cyl(0.9, 0.9, 0.3, -w / 2 - 1.2, 0, 2.0, 12)); for (k = 0; k < 7; k++) { var a = k / 7 * TAU; P.mettre('fleurRose', boule(0.16, -w / 2 - 1.2 + Math.cos(a) * 0.6, 0.38, 2.0 + Math.sin(a) * 0.6, 1, 0.7, 1, 0)); }
      GENS.push({ P: P, lx: 1.0, lz: d / 2 + 2.0, lry: PI });
    };
    // Toute l'architecture fixe (établissements et décor) va dans un seul lot : une poignée d'appels de dessin pour tout le village
    // La maison prend sa place en haut du grand jardin (les emprises et le tirage du village ont été faits avec l'ancienne place)
    (function () { var b = bat('mairie'), c = versMaison(-0.5, 3.5); b.x = MAISON.x; b.z = MAISON.z; b.ry = MAISON.ry; b.hx = c[0]; b.hz = c[1]; b.hs = 21; b.vue = -1.2; })();
    var LD = new Lot(), groupes = {}, proxies = [], vb = new THREE.Vector3();
    Lot.prototype.marque = function () { var m = {}; for (var k in this.p) m[k] = this.p[k].length; return m; };
    Lot.prototype.boiteLocale = function (snap, inv, box) {
      for (var k in this.p) for (var i = snap[k] || 0; i < this.p[k].length; i++) { var pos = this.p[k][i].attributes.position; for (var j = 0; j < pos.count; j++) box.expandByPoint(vb.fromBufferAttribute(pos, j).applyMatrix4(inv)); }
      return box;
    };
    BATS.forEach(function (b) {
      var g = new THREE.Group(), M = mat4(b.x, 0, b.z, b.ry), inv = M.clone().invert(), snap = LD.marque();
      F[b.id](new Pen(LD, M), g, b);
      sc.add(g); g.updateMatrixWorld(true); groupes[b.id] = g;
      var bx = LD.boiteLocale(b.snap || snap, inv, new THREE.Box3());
      if (g.children.length) { var bw = new THREE.Box3().setFromObject(g); [0, 1].forEach(function (i) { [0, 1].forEach(function (j) { [0, 1].forEach(function (k) { bx.expandByPoint(vb.set(i ? bw.max.x : bw.min.x, j ? bw.max.y : bw.min.y, k ? bw.max.z : bw.min.z).applyMatrix4(inv)); }); }); }); }
      b.haut = bx.max.y;
      // Boîte de clic orientée comme le bâtiment
      var sz = bx.getSize(new THREE.Vector3()), ct = bx.getCenter(new THREE.Vector3()).applyMatrix4(M);
      var px = new THREE.Mesh(new THREE.BoxGeometry(sz.x, sz.y, sz.z), new THREE.MeshBasicMaterial()); px.position.copy(ct); px.rotation.y = b.ry; px.visible = false; px.userData.bat = b.id; px.userData.y0 = ct.y; sc.add(px); proxies.push(px);
    });

    // ---------------------------------------------------------------- Le décor : les fermes de la grand-rue, les mas du plateau, les poteaux et leurs fils, le pont et le lavoir,
    // la guinguette au bord de l'Ain, le grand jardin au pied de la Côtière, l'église et les ruines du château du bourg voisin
    function penMonde(x, z, ry) { return new Pen(LD, mat4(x, 0, z, ry)); }
    function penSol(x, z, ry) { return new Pen(LD, mat4(x, alt(x, z), z, ry)); }
    function surLigne(pts, x) { var k = 0; pts.forEach(function (p, i) { if (Math.abs(p[0] - x) < Math.abs(pts[k][0] - x)) k = i; }); var a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)]; return [pts[k][0], pts[k][1], Math.atan2(b[0] - a[0], b[1] - a[1])]; }
    function aCote(p, d) { return [p[0] + Math.cos(p[2]) * d, p[1] - Math.sin(p[2]) * d]; }
    (function () {
      var P0 = new Pen(LD), nAutos = 0, filMaison = null, FILS_H = [], LIGNE_H = [];
      // Les fermes, leurs murets, portails, boîtes aux lettres, voitures, tracteurs et poules
      FERMES.forEach(function (f, i) {
        fermeRue(penMonde(f.x, f.z, f.ry), f);
        if (f.aile) grangeAile(penMonde(f.aile.x, f.aile.z, f.aile.ry), f.aile);
        var xw = f.xr + f.cote * 3.85, ryB = f.cote < 0 ? PI / 2 : -PI / 2;
        if (f.sb > 2.7 && rnd() < 0.75) {
          var za = f.z0 + 0.3, zb = f.z1 - 0.3, gl = 3.4, zg = za + 1.2 + rnd() * Math.max(0.1, zb - za - gl - 2.4), h = entre(1.0, 1.3), tu = rnd() < 0.5;
          muret(P0, xw, za, xw, zg, h, f.crepi, tu); muret(P0, xw, zg + gl, xw, zb, h, f.crepi, tu);
          pilier(P0, xw, zg - 0.1, h + 0.5, f.crepi); pilier(P0, xw, zg + gl + 0.1, h + 0.5, f.crepi);
          if (!f.pignon && rnd() < 0.6) { muret(P0, xw, za, f.xf - f.cote * 0.3, za, h, f.crepi, tu); muret(P0, xw, zb, f.xf - f.cote * 0.3, zb, h, f.crepi, tu); }
          boiteLettres(P0, xw - f.cote * 0.45, zg - 0.75, ryB);
          if (!f.pignon && nAutos < 9 && f.sb > 3.3 && rnd() < 0.55) {
            var xc = (f.xf + xw) / 2, zc = (zg + gl + zb) / 2, place = zb - zg - gl;
            if (place < 4.8) { zc = (za + zg) / 2; place = zg - za; }
            if (place >= 4.8) { voiture(P0, xc, zc, rnd() < 0.5 ? 0 : PI); nAutos++; }
          }
        } else {
          if (rnd() < 0.7) boiteLettres(P0, f.xr + f.cote * 3.5, f.z0 + 1.2, ryB);
          if (nAutos < 9 && rnd() < 0.3) { voiture(P0, f.xr + f.cote * 3.45, (f.z0 + f.z1) / 2, rnd() < 0.5 ? 0 : PI); nAutos++; }
        }
        // La cour de derrière
        var arr = f.x + f.cote * ((f.pignon ? f.w : f.d) / 2 + 3.6);
        if (Math.abs(arr) < R_SOL - 12 && libreR(arr - 1.6, f.z - 1.6, arr + 1.6, f.z + 1.6)) {
          var q = rnd();
          if (q < 0.25) tracteur(P0, arr, f.z, rnd() * TAU);
          else if (q < 0.45) { botte(P0, arr, f.z - 0.8, rnd()); botte(P0, arr + 0.3, f.z + 0.9, rnd()); }
          else if (q < 0.6) puits(P0, arr, f.z);
          if (rnd() < 0.5) for (var k = 0; k < 4; k++) POULES.push(new THREE.Vector3(arr + entre(-2, 2), 0, f.z + entre(-2.5, 2.5)));
        }
      });
      // Les mas du plateau : le logis, la grange, le hangar, la cour
      MAS.forEach(function (m, i) {
        var P = penSol(m[0], m[1], m[2]);
        maisonAuto(P.sous(1, 0, -6), { w: 15, d: 8.5, etages: 2, mur: choix(['crepiOcre', 'crepiBeige', 'pise']), toit: 'tuileP', fumee: i === 0 });
        var g2 = P.sous(-8, 0, 3, PI / 2); maison(g2, { w: 13, d: 8, H: 6.4, r: 1.1, mur: 'pise2', soub: 0.4, soubMat: 'galets', toit: 'meca', debS: 0.7, debN: 0.5 }); porteCharretiere(facade(g2, 13, 8, 'S'), 0, 3.2, 3.3, { brique: true });
        var g3 = P.sous(8, 0, 4, -PI / 2); maison(g3, { w: 9, d: 7, H: 4.4, r: 0.9, mur: 'crepiGris', soub: 0.3, soubMat: 'pierre', toit: 'tole', debS: 0.6, debN: 0.4 }); appentis(facade(g3, 9, 7, 'S'), 9, 2.8, 3.4, 'tole');
        tracteur(P, 1.5, 3.5, 0.5 + i); botte(P, -2.5, 6.5, 0.3); botte(P, -3.6, 8.0, 1.2); puits(P, 3.5, -0.4);
        POULES.push(P.point(0, 0, 1), P.point(1.2, 0, 2.2), P.point(-1, 0, 2.6));
      });
      // Le pont de pierre du ruisseau et le lavoir
      if (pontG) {
        var Pb = penMonde(pontG.x, pontG.z, pontG.a);
        Pb.mettre('pierre', boite(6.6, 0.42, 7.6, 0, -0.12, 0)); Pb.mettre('enrobe', boite(4.6, 0.03, 7.7, 0, 0.3, 0));
        [-1, 1].forEach(function (s) {
          Pb.mettre('pierre', boite(0.45, 0.75, 8.2, s * 3.5, 0, 0)); Pb.mettre('pierre', boite(0.62, 0.12, 8.3, s * 3.5, 0.75, 0));
          [-4.1, 4.1].forEach(function (zz) { Pb.mettre('pierre', boite(0.62, 0.95, 0.62, s * 3.5, 0, zz)); });
          var Ff = Pb.sous(s * 3.32, 0, 0, s > 0 ? PI / 2 : -PI / 2), ar = new THREE.CircleGeometry(1.25, 14, 0, PI); ar.translate(0, -0.55, 0.03); Ff.mettre('ombre', ar);
          vousseaux(Ff, 0, -0.55, 2.5, 1.2, 0.26);
        });
      }
      var Lv = penMonde(DIVERS.lavoir[0], DIVERS.lavoir[1], DIVERS.lavoir[2]);
      Lv.mettre('crepiGris', boite(7.5, 2.8, 0.45, 0, 0, -2.1)); [-3.55, -1.2, 1.2, 3.55].forEach(function (x) { Lv.mettre('pierre', boite(0.35, 0.35, 0.35, x, 0, 2.0)); Lv.mettre('poutre', boite(0.2, 2.45, 0.2, x, 0.35, 2.0)); });
      Lv.mettre('poutre', boite(7.6, 0.22, 0.22, 0, 2.8, 2.0)); var sh2 = new THREE.Shape(); sh2.moveTo(-2.3, 2.8); sh2.lineTo(2.3, 2.8); sh2.lineTo(0, 3.9); sh2.lineTo(-2.3, 2.8); var gp2 = extr(sh2, 7.5); gp2.translate(0, 0, -3.75); gp2.rotateY(PI / 2); uvMonde(gp2); Lv.mettre('boisGris', gp2);
      toit2(Lv, 7.5, 4.6, 2.8, 1.1, { toit: 'tuileP', debS: 0.6, debN: 0.4, gouttiere: false });
      Lv.mettre('pierre', boite(6.4, 0.45, 0.35, 0, 0, 1.3)); Lv.mettre('pierre', boite(6.4, 0.45, 0.35, 0, 0, -1.4)); Lv.mettre('pierre', boite(0.35, 0.45, 2.4, -3.1, 0, 0)); Lv.mettre('pierre', boite(0.35, 0.45, 2.4, 3.1, 0, 0));
      for (var k2 = 0; k2 < 5; k2++) { var pl = boite(0.9, 0.1, 0.55, 0, 0, 0); pl.rotateX(-0.45); pl.translate(-2.4 + k2 * 1.2, 0.42, 1.05); Lv.mettre('pierre', pl); }
      var ev = new THREE.PlaneGeometry(5.9, 2.4); ev.rotateX(-PI / 2); ev.translate(0, 0.32, -0.05); Lv.mettre('eau', ev);
      GENS.push({ P: Lv, lx: -1.2, lz: 1.9, lry: PI }); GENS.push({ P: Lv, lx: 1.6, lz: 1.9, lry: PI });
      // La croix du carrefour
      var Cx = penMonde(9.5, -9.2, 0.5); Cx.mettre('pierre', boite(1.4, 0.35, 1.4, 0, 0, 0)); Cx.mettre('pierre', boite(0.8, 1.2, 0.8, 0, 0.35, 0)); Cx.mettre('fer', boite(0.09, 2.2, 0.09, 0, 1.55, 0)); Cx.mettre('fer', boite(1.0, 0.08, 0.08, 0, 3.0, 0));
      [[1, 0.6], [-1, 0.4]].forEach(function (c) { var a = c[1]; Cx.mettre(c[0] > 0 ? 'geranium' : 'fleurRose', boule(0.22, Math.cos(a) * 0.9 * c[0], 0.42, Math.sin(a) * 0.9, 1, 0.7, 1, 0)); });
      // La placette sous les platanes : fontaine, terrain de boules, bancs, lampadaires
      var Fn = penMonde(-14.5, 10.6, 0.8);
      Fn.mettre('pierre', cyl(1.55, 1.6, 0.6, 0, 0, 0, 8)); var ef = new THREE.CircleGeometry(1.35, 8); ef.rotateX(-PI / 2); ef.translate(0, 0.55, 0); Fn.mettre('eau', ef);
      Fn.mettre('pierre', boite(0.45, 1.7, 0.45, 0, 0.3, 0)); Fn.mettre('pierre', boite(0.62, 0.14, 0.62, 0, 2.0, 0)); Fn.mettre('pierre', boule(0.2, 0, 2.3, 0, 1, 1.1, 1, 1));
      [-1, 1].forEach(function (s) { var bec = new THREE.CylinderGeometry(0.04, 0.04, 0.4, 6); bec.rotateX(PI / 2); bec.translate(0, 1.5, s * 0.4); Fn.mettre('bronze', bec); var jet = new THREE.CylinderGeometry(0.025, 0.04, 0.95, 6); jet.translate(0, 1.05, s * 0.62); Fn.mettre('eau', jet); });
      var Bo = penMonde(-14.2, 17.6, 0); Bo.mettre('boisBrut', boite(10.5, 0.12, 0.1, 0, 0, -1.8)); Bo.mettre('boisBrut', boite(10.5, 0.12, 0.1, 0, 0, 1.8));
      [[-1.5, 0.3], [-1.2, -0.4], [-0.6, 0.1], [-1.8, -0.2], [-0.9, 0.6]].forEach(function (c, i) { Bo.mettre(i === 4 ? 'citron' : 'zinc', boule(i === 4 ? 0.03 : 0.045, c[0], i === 4 ? 0.03 : 0.045, c[1], 1, 1, 1, 1)); });
      [[3.5, -0.4, -PI / 2], [4.3, 0.5, -PI / 2], [2.6, 1.3, -2.2], [4.8, -1.4, -1.2]].forEach(function (c) { GENS.push({ P: Bo, lx: c[0], lz: c[1], lry: c[2] }); });
      banc(P0, -21.3, 13.5, PI / 2); banc(P0, -18.5, 21.0, PI); banc(P0, -11.5, 7.2, 0); lampadaire(P0, -7.2, 7.4, 3.6); lampadaire(P0, -22.2, 9.8, 3.6); lampadaire(P0, -7.2, 20.4, 3.6);
      // Panneaux d'entrée du village sur la grand-rue
      [[-124, -1], [124, 1]].forEach(function (a) {
        var p = surLigne(RUE_L.map(function (q) { return [q[1], q[0]]; }), a[0]), zz = p[0], xx = p[1], Pn = penMonde(xx + a[1] * 4.2, zz, a[1] > 0 ? 0 : PI);
        Pn.mettre('zinc', cyl(0.04, 0.04, 2.1, -0.55, 0, 0, 6)); Pn.mettre('zinc', cyl(0.04, 0.04, 2.1, 0.55, 0, 0, 6));
        var pnn = enseigne('FLORE', 1.5, 0.55, '#FFFFFF', '#1A1A1A', { cadre: '#C8352B', ep: 0.14, esp: 0.12 }); poser(Pn, pnn, 0, 1.75, 0.05, 0, sc); poser(Pn, pnn.clone(), 0, 1.75, -0.05, PI, sc);
      });
      // La guinguette au bord de l'Ain : la buvette, les tables, une guirlande
      var Gu = penMonde(GUING[0] - 3, GUING[1] - 4, 0.5);
      maison(Gu, { w: 4.4, d: 3.2, H: 2.6, r: 0.7, mur: 'boisBrut', soub: 0.2, soubMat: 'pierre', toit: 'tole', debS: 1.4, debN: 0.3, gouttiere: false, faitage: 'zinc', chevrons: false });
      var Sgu = facade(Gu, 4.4, 3.2, 'S'); Sgu.mettre('ombre', boite(2.6, 1.0, 0.03, 0, 1.1, 0)); Sgu.mettre('boisBrut', boite(2.8, 0.08, 0.5, 0, 1.05, 0.25));
      poser(Sgu, enseigne('BUVETTE', 2.0, 0.34, '#F3EBD8', '#2F4A3A', { esp: 0.25 }), 0, 2.32, 0.05, 0, sc);
      [[-2, 4.5], [1.6, 5.4], [-0.4, 8.2]].forEach(function (c) { var Tb = Gu.sous(c[0], 0, c[1], 0.3); Tb.mettre('boisBrut', boite(1.8, 0.06, 0.75, 0, 0.74, 0)); [-0.62, 0.62].forEach(function (s) { Tb.mettre('boisBrut', boite(1.8, 0.05, 0.28, 0, 0.44, s)); Tb.mettre('boisBrut', boite(0.08, 0.74, 0.08, s * 1.2, 0, 0)); }); });
      [[-4, 3], [4, 3], [4, 10], [-4, 10]].forEach(function (c) { Gu.mettre('poteau', cyl(0.06, 0.08, 3.4, c[0], 0, c[1], 6)); });
      [[-4, 3, 4, 3], [4, 3, 4, 10], [4, 10, -4, 10], [-4, 10, -4, 3]].forEach(function (s) { for (var k = 1; k < 8; k++) { var t = k / 8, y = 3.2 - Math.sin(t * PI) * 0.45, p = Gu.point(s[0] + (s[2] - s[0]) * t, y, s[1] + (s[3] - s[1]) * t); P0.mettre('lanterne', boule(0.09, p.x, p.y, p.z, 1, 1, 1, 0)); } });
      LAMPES.push(Gu.point(0, 0, 6.5));
      [[-1.6, 4.9, 0.4], [-2.4, 3.9, 2.6], [1.2, 6.2, -2.8], [0.4, 8.9, PI]].forEach(function (c) { GENS.push({ P: Gu, lx: c[0], lz: c[1], lry: c[2] }); });

      // ------------------------------------------------ Le hameau de la maison, au pied de la Côtière : la cour de gravier et ses voitures, le jardin, la piscine en huit,
      // la cabane, le potager, des gens au jardin ; en face, le long bâtiment gris ; au carrefour, la ferme, sa grange et son hangar ; les prés aux vaches,
      // le champ labouré, les haies, les poteaux et leurs fils. Tout est posé sans toucher au tirage du village : les mêmes tirages sont rejoués à la fin.
      var gH = graine;
      (function () {
        var PM = penMonde(MAISON.x, MAISON.z, MAISON.ry), k, x, z, i;
        function vm(lx, lz) { return versMaison(lx, lz); }
        filMaison = PM.point(2.8, 5.3, -7.91);

        // La cour de gravier : les deux voitures garées contre le pignon, la fourgonnette blanche au bord du chemin
        voiture(PM, -13.1, 4.3, -PI / 2 - 0.35, 'autoArgent'); voiture(PM, -13.4, 6.6, -PI / 2 - 0.3, 'autoSarcelle');
        (function (V) {
          V.mettre('autoBlanc', boite(1.78, 0.75, 4.15, 0, 0.32, 0)); V.mettre('autoBlanc', boite(1.74, 0.95, 2.75, 0, 1.0, -0.55)); V.mettre('autoBlanc', boite(1.7, 0.3, 0.9, 0, 1.0, 1.25));
          V.mettre('vitre', boite(1.6, 0.55, 0.05, 0, 1.12, 0.84)); var pb = new THREE.BoxGeometry(1.62, 0.05, 0.9); pb.rotateX(-0.7); pb.translate(0, 1.42, 1.1); V.mettre('vitre', pb);
          [-1, 1].forEach(function (s) { V.mettre('vitre', boite(0.04, 0.5, 0.75, s * 0.88, 1.12, 0.35)); V.mettre('noir', boite(0.05, 0.12, 4.1, s * 0.89, 0.42, 0)); });
          [[-0.78, 1.32], [0.78, 1.32], [-0.78, -1.35], [0.78, -1.35]].forEach(function (r) { var g = new THREE.CylinderGeometry(0.31, 0.31, 0.2, 12); g.rotateZ(PI / 2); g.translate(r[0], 0.31, r[1]); V.mettre('pneu', g); });
          [-0.6, 0.6].forEach(function (s) { V.mettre('blanc', boite(0.3, 0.12, 0.04, s, 0.75, 2.08)); V.mettre('rouge', boite(0.14, 0.3, 0.04, s * 0.82, 0.9, -2.08)); });
          V.mettre('noir', boite(1.7, 0.2, 0.1, 0, 0.3, 2.08)); V.mettre('noir', boite(1.7, 0.2, 0.1, 0, 0.3, -2.08));
        })(PM.sous(-16.0, 0, -6.3, PI + 0.06));
        // La palissade de lames brunes entre la cour et le jardin, puis le long du chemin ; le portillon près de la maison
        function palissade(a, b, h, saut) {
          var l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 0.16), ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
          for (var j = 0; j < n; j++) { var u = (j + 0.5) / n; if (saut && u > saut[0] && u < saut[1]) continue; PM.mettre(j % 7 ? 'boisBrun' : 'boisVieux', boite(0.15, h - (j % 3) * 0.03, 0.025, 0, 0, 0, ang + PI / 2).translate(a[0] + (b[0] - a[0]) * u, 0, a[1] + (b[1] - a[1]) * u)); }
          [0.35, h - 0.3].forEach(function (y) { PM.mettre('boisVieux', boite(l, 0.09, 0.04, 0, y, 0, ang - PI / 2).translate((a[0] + b[0]) / 2 - Math.cos(ang) * 0.04, 0, (a[1] + b[1]) / 2 + Math.sin(ang) * 0.04)); });
          for (j = 0; j <= Math.ceil(l / 2.4); j++) { var v = j / Math.ceil(l / 2.4); PM.mettre('boisVieux', boite(0.1, h + 0.05, 0.1, a[0] + (b[0] - a[0]) * v, 0, a[1] + (b[1] - a[1]) * v)); }
        }
        palissade([-10.55, 7.95], [-14.7, 9.15], 1.65, [0.22, 0.5]);
        palissade([-14.7, 9.15], [-14.05, 15.5], 1.65); palissade([-14.05, 15.5], [-14.2, 24.9], 1.65);
        var Pg0 = PM.sous(-11.45, 0, 8.22, Math.atan2(-1.2, -4.15) + 1.1); Pg0.mettre('boisBrun', boite(1.1, 1.3, 0.04, 0.55, 0.12, 0)); for (k = 0; k < 6; k++) Pg0.mettre('boisVieux', boite(0.03, 1.2, 0.05, 0.08 + k * 0.19, 0.16, 0.03));

        // Le jardin : la piscine en huit hors sol, à demi enterrée (liner bleu, paroi grise, margelle claire), son échelle, son enrouleur, son skimmer
        var PCX = 1.1, PCZ = 17.25, POOLH = [];
        for (k = 0; k < 72; k++) { var th = k / 72 * TAU, cc = Math.cos(th), rr = Math.abs(cc) * 1.175 + Math.sqrt(1.175 * 1.175 * cc * cc + 2.135); POOLH.push([PCX + rr * cc, PCZ + rr * Math.sin(th)]); }
        function forme(pts) { var sh = new THREE.Shape(); pts.forEach(function (p, j) { if (j) sh.lineTo(p[0], -p[1]); else sh.moveTo(p[0], -p[1]); }); return sh; }
        function trou(pts) { var h = new THREE.Path(); pts.forEach(function (p, j) { if (j) h.lineTo(p[0], -p[1]); else h.moveTo(p[0], -p[1]); }); return h; }
        function anneau(a, b, y0, h, cle) { var s = forme(b); s.holes.push(trou(a)); var g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 2 }); g.rotateX(-PI / 2); g.translate(0, y0, 0); PM.mettre(cle, g); }
        anneau(POOLH, decaleBoucle(POOLH, 0.03), 0, 0.42, 'liner'); anneau(decaleBoucle(POOLH, 0.03), decaleBoucle(POOLH, 0.1), 0, 0.42, 'cimentClair');
        anneau(decaleBoucle(POOLH, -0.04), decaleBoucle(POOLH, 0.3), 0.42, 0.06, 'margelle');
        var eg = new THREE.ShapeGeometry(forme(POOLH), 2); eg.rotateX(-PI / 2); eg.translate(0, 0.33, 0); var ue = eg.attributes.uv, pe = eg.attributes.position; for (k = 0; k < ue.count; k++) ue.setXY(k, pe.getX(k) / 3, pe.getZ(k) / 3); PM.mettre('piscine', eg);
        EAUX.push({ t: MAT.piscine.normalMap, v: 0.012 });
        [-0.25, 0.25].forEach(function (s) { var xe = PCX + 1.175 + s, z0 = PCZ - 1.87; PM.mettre('zinc', tube([xe, 0.05, z0 + 0.4], [xe, 0.95, z0 + 0.05], 0.025, 6)); PM.mettre('zinc', tube([xe, 0.95, z0 + 0.05], [xe, 0.95, z0 - 0.35], 0.025, 6)); PM.mettre('zinc', tube([xe, 0.95, z0 - 0.35], [xe, 0, z0 - 0.6], 0.025, 6)); });
        [0.25, 0.55].forEach(function (y, j) { PM.mettre('zinc', boite(0.5, 0.03, 0.12, PCX + 1.175, y, PCZ - 2.2 - j * 0.1)); });
        PM.mettre('bleuFr', cyl(0.24, 0.24, 3.2, 0, -1.6, 0, 14).rotateX(PI / 2).translate(PCX + 3.75, 0.6, PCZ)); [-1.5, 1.5].forEach(function (s) { PM.mettre('zinc', boite(0.06, 0.62, 0.06, PCX + 3.75, 0, PCZ + s)); });
        PM.mettre('blanc', boite(0.35, 0.12, 0.3, PCX - 3.05, 0.42, PCZ)); PM.mettre('blanc', boite(0.18, 0.04, 0.18, PCX - 3.25, 0.5, PCZ));

        // La cabane de jardin en planches brunes, toit plat, hublot rond, porte vers la piscine
        var Ca = PM.sous(10.2, 0, 17.5);
        Ca.mettre('cimentGris', boite(3.0, 0.1, 2.6, 0, 0, 0)); Ca.mettre('boisBrun', boite(2.8, 2.05, 2.4, 0, 0.1, 0));
        for (k = 0; k < 18; k++) Ca.mettre('boisVieux', boite(0.025, 2.0, 2.42, -1.4 + k * 0.165, 0.12, 0));
        var tc = new THREE.BoxGeometry(3.3, 0.08, 3.0); tc.rotateZ(0.05); tc.translate(0, 2.22, 0); Ca.mettre('noir', tc); Ca.mettre('boisVieux', boite(3.32, 0.16, 0.05, 0, 2.08, 1.5)); Ca.mettre('boisVieux', boite(3.32, 0.16, 0.05, 0, 2.08, -1.5));
        Ca.mettre('ombre', boite(0.05, 1.9, 0.86, -1.41, 0.12, 0.3)); Ca.mettre('boisVieux', boite(0.05, 1.86, 0.8, -1.43, 0.13, 0.3)); Ca.mettre('fer', boite(0.05, 0.05, 0.12, -1.48, 1.0, 0.0));
        var hu = new THREE.CylinderGeometry(0.22, 0.22, 0.04, 16); hu.rotateX(PI / 2); hu.translate(0.2, 1.4, -1.21); Ca.mettre('boisVieux', hu); var hv = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 16); hv.rotateX(PI / 2); hv.translate(0.2, 1.4, -1.22); Ca.mettre('vitre', hv);

        // Les meubles du jardin : deux transats blancs, le fauteuil sous le parasol près de la piscine et sa petite table, l'enrouleur, l'arrosoir
        [[-6.1, 22.4], [-4.7, 22.8]].forEach(function (c) {
          var T2 = PM.sous(c[0], 0, c[1], PI + 0.55);
          T2.mettre('blanc', boite(0.66, 0.05, 1.3, 0, 0.3, 0.25)); T2.mettre('coussin', boite(0.6, 0.05, 1.25, 0, 0.35, 0.25));
          var dos = new THREE.BoxGeometry(0.66, 0.08, 0.75); dos.translate(0, 0, -0.375); dos.rotateX(0.7); dos.translate(0, 0.35, -0.4); T2.mettre('coussin', dos);
          [[-0.3, -0.35], [0.3, -0.35], [-0.3, 0.85], [0.3, 0.85]].forEach(function (q) { T2.mettre('blanc', boite(0.05, 0.3, 0.05, q[0], 0, q[1])); });
        });
        var yawM = Math.atan2(PCX + 1.5 - 6.4, PCZ + 0.4 - 21.6), Fa = PM.sous(6.4, 0, 21.6, yawM);
        Fa.mettre('boisBrut', boite(0.62, 0.06, 0.56, 0, 0.4, 0)); Fa.mettre('boisBrut', boite(0.62, 0.62, 0.06, 0, 0.42, -0.3).rotateX(0)); [-0.29, 0.29].forEach(function (s) { Fa.mettre('boisBrut', boite(0.06, 0.05, 0.6, s, 0.64, 0)); Fa.mettre('boisBrut', boite(0.06, 0.64, 0.06, s, 0, 0.26)); Fa.mettre('boisBrut', boite(0.06, 1.02, 0.06, s, 0, -0.3)); });
        Fa.mettre('coussin', boite(0.54, 0.07, 0.5, 0, 0.46, 0.02));
        var pxP = 6.4 - Math.sin(yawM) * 0.85, pzP = 21.6 - Math.cos(yawM) * 0.85; PM.mettre('blanc', cyl(0.03, 0.03, 2.45, pxP, 0, pzP, 6)); var pas0 = new THREE.ConeGeometry(1.3, 0.45, 8, 1, true); pas0.translate(pxP, 2.45, pzP); PM.mettre('toileCreme', pas0); PM.mettre('blanc', cyl(0.18, 0.2, 0.08, pxP, 0, pzP, 8));
        PM.mettre('blanc', cyl(0.26, 0.26, 0.03, 5.7, 0.55, 22.25, 12)); PM.mettre('blanc', cyl(0.03, 0.03, 0.55, 5.7, 0, 22.25, 6)); PM.mettre('vitre', cyl(0.035, 0.03, 0.11, 5.65, 0.58, 22.2, 8)); PM.mettre('terre', cyl(0.05, 0.04, 0.07, 5.8, 0.58, 22.3, 8));
        var Re = PM.sous(-9.7, 0, 11.55, 0.3); Re.mettre('ferVert', boite(0.5, 0.06, 0.06, 0, 0.05, 0)); var rg = new THREE.CylinderGeometry(0.28, 0.28, 0.32, 14); rg.rotateZ(PI / 2); rg.translate(0, 0.38, 0); Re.mettre('ferVert', rg); [-0.18, 0.18].forEach(function (s) { Re.mettre('ferVert', boite(0.03, 0.4, 0.03, s, 0.05, 0)); });
        PM.mettre('ferVert', cyl(0.11, 0.12, 0.28, -7.3, 0, 20.2, 10)); PM.mettre('ferVert', tube([-7.3, 0.2, 20.25], [-7.3, 0.36, 20.6], 0.02, 5));

        // Le potager du fond : tuteurs, tomates, tipi de haricots, la rangée de salades
        for (z = 20.1; z < 23.1; z += 1.0) for (x = -12.0; x < -8.0; x += 0.55) { PM.mettre('boisBrut', cyl(0.014, 0.014, 1.35, x, 0, z, 4)); if (h2(x, z) < 0.55) PM.mettre('tomate', boule(0.05, x + 0.04, 0.6 + h2(z, x) * 0.5, z, 1, 1, 1, 0)); }
        for (k = 0; k < 6; k++) { var ta = k / 6 * TAU; PM.mettre('boisBrut', tube([-7.4 + Math.cos(ta) * 0.5, 0, 23.0 + Math.sin(ta) * 0.5], [-7.4, 1.9, 23.0], 0.015, 4)); PM.mettre('feuille', boule(0.14, -7.4 + Math.cos(ta) * 0.3, 0.9 + (k % 3) * 0.3, 23.0 + Math.sin(ta) * 0.3, 1, 1, 1, 0)); }
        LEGUMES.push([PM, -10.0, 21.5, 4.2, 3.2]);

        // Clôtures du jardin : piquets et grillage vers les prés, au sud et à l'est
        function grillage(a, b, h) {
          var l = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 2.5));
          for (var j = 0; j <= n; j++) { var u = j / n; PM.mettre('poteau', cyl(0.045, 0.055, h + 0.1, a[0] + (b[0] - a[0]) * u, 0, a[1] + (b[1] - a[1]) * u, 5)); }
          PM.mettre('grille', plaque(l, h, (a[0] + b[0]) / 2, 0.05, (a[1] + b[1]) / 2, ang - PI / 2));
        }
        grillage([-14.2, 24.9], [13.0, 24.9], 1.2); grillage([13.0, 24.9], [13.0, 10.9], 1.2); grillage([13.0, 10.9], [13.8, 4.5], 1.2);
        // Les arbres et arbustes du jardin, plantés à la main : le grand cyprès devant la terrasse, le pin parasol, les lauriers, les hibiscus,
        // un cerisier, un pommier, la haie libre du fond ; les grands chênes au coin sud-est, derrière le grillage
        function planteM(type, lx, lz, s) { var p = vm(lx, lz); arbreFixe(type, p[0], p[1], s, h2(lx, lz) * TAU); }
        planteM('cypresIt', 3.5, 12.5, 1.3); planteM('cypresIt', -13.4, 23.9, 0.95);
        planteM('pin', 11.4, 22.4, 0.95); planteM('laurier', -3.4, 21.6, 0.95); planteM('laurier', -7.6, 12.1, 0.85);
        planteM('hibiscus', 12.1, 13.6, 0.95); planteM('hibiscus', 12.2, 20.0, 0.9);
        planteM('fruitier', -2.4, 24.0, 0.8); planteM('fruitierRose', 8.4, 24.1, 0.8);
        for (x = -12.6; x < 11; x += 1.55) if (x < -10 || x > -6) planteM('buisson', x, 24.15 + h2(x, 1.1) * 0.3, 0.9 + h2(x, 2.2) * 0.45);
        for (z = 12.5; z < 24; z += 1.7) planteM('buisson', 12.3, z, 0.85 + h2(z, 3.1) * 0.4);
        planteM('chene', 16.8, 21.6, 0.85); planteM('chene', 17.6, 26.2, 0.8); planteM('noyer', -17.0, 29.5, 0.95);
        // Le palmier en pleine terre au pied du cyprès, le bananier, la rocaille fleurie
        [[1.9, 11.9, 1.15], [11.3, 11.9, 0.8]].forEach(function (c, j) {
          var Pp = PM.sous(c[0], 0, c[1], h2(c[0], 1) * TAU, 0, 0, c[2]);
          for (var t = 0; t < 3; t++) {
            var a = t / 3 * TAU + 0.4, hh = (j ? 0.8 : 1.0) + t * 0.35, ox = Math.cos(a) * 0.22, oz = Math.sin(a) * 0.22;
            Pp.mettre(j ? 'feuille' : 'boisSombre', tube([ox * 0.3, 0, oz * 0.3], [ox, hh, oz], j ? 0.09 : 0.07, 6));
            for (var f = 0; f < (j ? 4 : 9); f++) { var fan = j ? new THREE.PlaneGeometry(0.35, 1.2) : new THREE.CircleGeometry(0.58, 7, -0.75, 1.5); if (j) { fan.translate(0, 0.6, 0); fan.rotateX(-0.9); } else fan.rotateX(-PI / 2); fan.rotateZ(0.25 + (f % 3) * 0.3); fan.rotateY(f / (j ? 4 : 9) * TAU + t); fan.translate(ox, hh + 0.02, oz); Pp.mettre('palme', fan); }
          }
        });
        for (k = 0; k < 14; k++) { var ra = k / 14 * TAU, rr2 = 1.2 + h2(k, 5.1) * 0.9; PM.mettre(h2(k, 6.2) < 0.5 ? 'pierre' : 'pierreSombre', boule(0.28 + h2(k, 7.3) * 0.2, -8.4 + Math.cos(ra) * rr2, 0.06, 16.6 + Math.sin(ra) * rr2 * 0.7, 1.3, 0.42, 1, 0)); PM.mettre(['lavande', 'lavande', 'fleurRose', 'citron', 'geranium'][k % 5], boule(0.15, -8.4 + Math.cos(ra + 0.2) * rr2 * 0.6, 0.18, 16.6 + Math.sin(ra + 0.2) * rr2 * 0.42, 1, 0.7, 1, 0)); }

        // Le poteau du téléphone derrière la haie du fond, et son fil jusqu'à la maison
        var tp0 = PM.point(14.4, 0, 24.6); PM.mettre('poteau', cyl(0.08, 0.11, 6.4, 14.4, 0, 24.6, 7)); PM.mettre('fer', boite(0.5, 0.06, 0.06, 14.4, 6.0, 24.6)); PM.mettre('blanc', cyl(0.03, 0.04, 0.1, 14.2, 6.06, 24.6, 6));
        var tp1 = PM.point(10.55, 2.85, 7.0); FILS.push([tp0.x, 6.1, tp0.z, tp1.x, tp1.y, tp1.z, 0.45]);

        // ------------------------------------------------ Au jardin : une femme fait le tour de la pelouse, son chat la suit ; un nageur dans la piscine ;
        // un garçon assis à la table de la terrasse ; une vieille dame dans son fauteuil, à l'ombre du parasol, qui regarde l'eau
        var GF = new THREE.Group(); GF.position.set(MAISON.x, 0, MAISON.z); GF.rotation.y = MAISON.ry; sc.add(GF);
        var MATP = {};
        function mp(c) { return MATP[c] || (MATP[c] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.82 })); }
        function bout(geo, c, x0, y0, z0, parent) { var m = new THREE.Mesh(geo, mp(c)); m.position.set(x0, y0, z0); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }
        function pivot(x0, y0, z0, parent) { var g = new THREE.Group(); g.position.set(x0, y0, z0); parent.add(g); return g; }
        function personne(o) {
          var R = new THREE.Group(), C = pivot(0, 0, 0, R); R.scale.setScalar(o.k || 1);
          var J = [-1, 1].map(function (s) {
            var h = pivot(s * 0.095, 0.9, 0, C), cu = new THREE.CylinderGeometry(0.072, 0.058, 0.45, 8); cu.translate(0, -0.225, 0); bout(cu, o.robe ? o.peau : o.bas, 0, 0, 0, h);
            var g = pivot(0, -0.45, 0, h), mo = new THREE.CylinderGeometry(0.056, 0.045, 0.41, 8); mo.translate(0, -0.205, 0); bout(mo, o.robe || o.short ? o.peau : o.bas, 0, 0, 0, g);
            if (!o.pieds) bout(new THREE.BoxGeometry(0.1, 0.07, 0.25), o.chaussures || '#3A3430', 0, -0.42, 0.045, g);
            return { h: h, g: g };
          });
          bout(new THREE.CylinderGeometry(0.17, 0.16, 0.16, 10).scale(1, 1, 0.72), o.bas, 0, 0.94, 0, C);
          var to = new THREE.CapsuleGeometry(0.165, 0.32, 4, 10); to.scale(1, 1, 0.7); bout(to, o.haut, 0, 1.2, 0, C);
          if (o.robe) bout(new THREE.CylinderGeometry(0.18, 0.29, 0.55, 12).scale(1, 1, 0.82), o.robe, 0, 0.72, 0, C);
          bout(new THREE.CylinderGeometry(0.05, 0.056, 0.1, 8), o.peau, 0, 1.5, 0, C);
          var T = pivot(0, 1.55, 0, C);
          bout(new THREE.SphereGeometry(0.11, 14, 10).scale(0.92, 1.08, 1), o.peau, 0, 0.1, 0.005, T);
          bout(new THREE.SphereGeometry(0.02, 6, 4), o.peau, 0, 0.085, 0.108, T);
          bout(new THREE.SphereGeometry(0.119, 14, 8, 0, TAU, 0, PI * 0.5).scale(0.95, 1.1, 1.04), o.cheveux, 0, 0.11, -0.006, T);
          if (o.coiffure === 'chignon') bout(new THREE.SphereGeometry(0.06, 10, 8), o.cheveux, 0, 0.17, -0.1, T);
          if (o.coiffure === 'carre') bout(new THREE.CylinderGeometry(0.122, 0.13, 0.17, 12, 1, false, PI * 0.45, PI * 1.1), o.cheveux, 0, 0.07, -0.005, T);
          if (o.chapeau) { bout(new THREE.CylinderGeometry(0.24, 0.24, 0.015, 16), o.chapeau, 0, 0.18, 0, T); bout(new THREE.CylinderGeometry(0.1, 0.115, 0.09, 12), o.chapeau, 0, 0.22, 0, T); }
          var B = [-1, 1].map(function (s) {
            var e = pivot(s * 0.215, 1.43, 0, C), br = new THREE.CylinderGeometry(0.048, 0.042, 0.29, 8); br.translate(0, -0.145, 0); bout(br, o.manches === 'sans' ? o.peau : o.haut, 0, 0, 0, e);
            var c = pivot(0, -0.29, 0, e), av = new THREE.CylinderGeometry(0.04, 0.034, 0.26, 8); av.translate(0, -0.13, 0); bout(av, o.manches === 'longues' ? o.haut : o.peau, 0, 0, 0, c);
            bout(new THREE.SphereGeometry(0.042, 8, 6).scale(0.8, 1.2, 0.6), o.peau, 0, -0.29, 0, c);
            return { e: e, c: c };
          });
          return { R: R, C: C, J: J, B: B, T: T };
        }
        function assis(p, yS) {
          p.C.position.y = yS - 0.86; p.J.forEach(function (j, s) { j.h.rotation.set(-PI / 2 + 0.05, 0, (s ? -1 : 1) * 0.06); j.g.rotation.x = PI / 2 - 0.05; });
        }
        // La femme et son chat
        var promeneuse = personne({ peau: '#F1C9A8', cheveux: '#6B4A32', coiffure: 'carre', haut: '#D9826B', bas: '#33415C', chaussures: '#8A6A4E', k: 0.97 }); GF.add(promeneuse.R);
        function chat() {
          var R = new THREE.Group(), c1 = '#857D75', c2 = '#E8E2DA'; R.scale.setScalar(1.15);
          bout(new THREE.CapsuleGeometry(0.075, 0.22, 4, 8).rotateX(PI / 2), c1, 0, 0.21, 0, R);
          var T = pivot(0, 0.27, 0.18, R); bout(new THREE.SphereGeometry(0.066, 10, 8), c1, 0, 0.02, 0.02, T);
          [-1, 1].forEach(function (s) { bout(new THREE.ConeGeometry(0.025, 0.055, 4), c1, s * 0.035, 0.085, 0.015, T); });
          bout(new THREE.SphereGeometry(0.032, 8, 6).scale(1, 0.7, 1), c2, 0, 0, 0.075, T);
          var Pt = [[-0.05, 0.12], [0.05, 0.12], [-0.05, -0.12], [0.05, -0.12]].map(function (q) { var p = pivot(q[0], 0.18, q[1], R), g = new THREE.CylinderGeometry(0.022, 0.018, 0.18, 6); g.translate(0, -0.09, 0); bout(g, c1, 0, 0, 0, p); return p; });
          var Q = pivot(0, 0.24, -0.18, R), q1 = new THREE.CylinderGeometry(0.016, 0.02, 0.2, 6); q1.translate(0, 0.1, 0); bout(q1, c1, 0, 0, 0, Q);
          var Q2 = pivot(0, 0.2, 0, Q), q2 = new THREE.CylinderGeometry(0.012, 0.016, 0.15, 6); q2.translate(0, 0.075, 0); bout(q2, c1, 0, 0, 0, Q2); Q2.rotation.x = 0.7;
          return { R: R, P: Pt, T: T, Q: Q };
        }
        var matou = chat(); GF.add(matou.R);
        // Le nageur
        var nageur = personne({ peau: '#E6B48E', cheveux: '#4A3A2E', coiffure: 'court', haut: '#E6B48E', bas: '#2F4A7A', short: true, pieds: true, manches: 'sans' }); GF.add(nageur.R);
        nageur.R.rotation.order = 'YXZ';
        // Le garçon à la table de la terrasse
        var garcon = personne({ peau: '#EDC3A0', cheveux: '#3B2A1E', coiffure: 'court', haut: '#3E6E8E', bas: '#2F3A4A', chaussures: '#E8E6E0' }); GF.add(garcon.R);
        garcon.R.position.set(0.05, 0.15, 7.25 + 1.7 - 0.62); assis(garcon, 0.52);
        garcon.B.forEach(function (b, s) { b.e.rotation.set(-0.55, 0, (s ? -1 : 1) * 0.12); b.c.rotation.x = -1.05; });
        bout(new THREE.BoxGeometry(0.07, 0.01, 0.14), '#1E2228', 0.05, 0.8, 0.42, garcon.R);
        // La vieille dame dans son fauteuil, à l'ombre
        var dame = personne({ peau: '#F0CDB0', cheveux: '#DAD7D2', coiffure: 'chignon', haut: '#B9A9C9', manches: 'longues', bas: '#55596A', robe: '#55596A', chaussures: '#5A4A3E', k: 0.93 }); GF.add(dame.R);
        dame.R.position.set(6.4, 0, 21.6); dame.R.rotation.y = yawM; dame.R.translateZ(-0.05); assis(dame, 0.53);
        dame.B.forEach(function (b, s) { b.e.rotation.set(-0.45, 0, (s ? -1 : 1) * 0.08); b.c.rotation.set(-0.85, 0, (s ? 1 : -1) * 0.35); });
        var lunettes = bout(new THREE.BoxGeometry(0.17, 0.03, 0.02), '#2A2622', 0, 0.12, 0.11, dame.T);
        var sM = 0, pasM = 0;
        ANIM.push(function (t, dt) {
          // La femme fait le tour de la piscine sur la pelouse, s'arrête de temps en temps ; le chat trotte un pas derrière elle
          var v = 0.45 * clamp(0.45 + Math.sin(t * 0.11) * 1.3, 0, 1), ex = 6.3, ez = 4.35; sM += v * dt / 5.3; pasM += v * dt * 5.6;
          var a = sM, px0 = PCX + Math.cos(a) * ex, pz0 = PCZ + Math.sin(a) * ez;
          promeneuse.R.position.set(px0, 0, pz0); promeneuse.R.rotation.y = Math.atan2(-Math.sin(a) * ex, Math.cos(a) * ez);
          var sw = Math.sin(pasM) * 0.42 * Math.min(1, v * 3);
          promeneuse.J[0].h.rotation.x = -sw; promeneuse.J[1].h.rotation.x = sw; promeneuse.J[0].g.rotation.x = Math.max(0, sw) * 0.6; promeneuse.J[1].g.rotation.x = Math.max(0, -sw) * 0.6;
          promeneuse.B[0].e.rotation.x = sw * 0.7; promeneuse.B[1].e.rotation.x = -sw * 0.7; promeneuse.B[0].c.rotation.x = promeneuse.B[1].c.rotation.x = -0.25;
          promeneuse.T.rotation.y = Math.sin(t * 0.37) * 0.35; promeneuse.C.position.y = Math.abs(Math.cos(pasM)) * 0.018 * Math.min(1, v * 3);
          var b2 = a - 0.2, cx2 = PCX + Math.cos(b2) * (ex + 0.55), cz2 = PCZ + Math.sin(b2) * (ez + 0.55);
          matou.R.position.set(cx2, 0, cz2); matou.R.rotation.y = Math.atan2(-Math.sin(b2) * ex, Math.cos(b2) * ez) + Math.sin(t * 0.9) * 0.15;
          matou.P.forEach(function (p, j) { p.rotation.x = Math.sin(pasM * 1.7 + (j === 0 || j === 3 ? 0 : PI)) * 0.5 * Math.min(1, v * 3); });
          matou.Q.rotation.x = -0.35 + Math.sin(t * 2.1) * 0.15; matou.Q.rotation.z = Math.sin(t * 1.3) * 0.35; matou.T.rotation.y = Math.sin(t * 0.7) * 0.4;
          // Le nageur fait des longueurs au crawl
          var per = 13, u = (t % per) / per, dir = u < 0.5 ? 1 : -1, s0 = u < 0.5 ? u * 2 : (1 - u) * 2, xs = PCX - 1.55 + 3.1 * (0.5 - 0.5 * Math.cos(s0 * PI));
          nageur.R.position.set(xs - dir * 0.95, 0.07 + Math.sin(t * 3) * 0.015, PCZ + Math.sin(t * 0.3) * 0.25);
          nageur.R.rotation.set(PI / 2 - 0.15, dir > 0 ? PI / 2 : -PI / 2, 0);
          nageur.B.forEach(function (b, j) { var ph = (t * 3.2 + j * PI) % TAU; b.e.rotation.x = ph - PI; b.c.rotation.x = 0; });
          nageur.J.forEach(function (j, s) { j.h.rotation.x = Math.sin(t * 9 + s * PI) * 0.18; });
          nageur.T.rotation.y = Math.sin(t * 1.6) * 0.6;
          // Le garçon tourne la tête vers le jardin, la vieille dame hoche la tête et respire
          garcon.T.rotation.y = Math.sin(t * 0.23) * 0.5; garcon.T.rotation.x = 0.25 + Math.sin(t * 0.5) * 0.05;
          dame.T.rotation.x = 0.12 + Math.sin(t * 0.4) * 0.06; dame.T.rotation.y = Math.sin(t * 0.17) * 0.3; dame.C.scale.y = 1 + Math.sin(t * 1.1) * 0.006;
        });

        // ------------------------------------------------ En face, de l'autre côté de la route : le long bâtiment gris, crépi grossier, gros débord de tuiles brunes ;
        // pignon est en parpaings, bout ouest crépi beige ; à l'arrière, l'appentis bas et la grande porte coulissante sur le pré ; l'appentis de tuiles rouges à l'est
        var Pgb = PM.sous(-1.45, 0, -19.45), wG = 20.7, dG = 10;
        maison(Pgb, { w: wG, d: dG, H: 4.7, r: 2.3, mur: 'crepiGF', soub: 0.3, soubMat: 'cimentGris', toit: 'mecaBrun', debS: 0.6, debN: 0.45, debX: 0.32 });
        var Gs = facade(Pgb, wG, dG, 'S'), Gn = facade(Pgb, wG, dG, 'N'), Ge = facade(Pgb, wG, dG, 'E'), Gw = facade(Pgb, wG, dG, 'W');
        Ge.mettre('parpaing', boite(dG + 0.02, 4.4, 0.03, 0, 0.3, 0.01)); var shG = new THREE.Shape(); shG.moveTo(-dG / 2, 0); shG.lineTo(dG / 2, 0); shG.lineTo(0, 2.25); shG.lineTo(-dG / 2, 0); var gG = new THREE.ShapeGeometry(shG); gG.translate(0, 4.7, 0.02); Ge.mettre('parpaing', uvMonde(gG));
        for (k = 0; k < 6; k++) Ge.mettre('blanc', boite(0.5 + h2(k, 3) * 0.6, 0.35, 0.02, -3.2 + k * 1.25, 2.0 + (k % 2) * 0.1, 0.04));
        Gs.mettre('crepiBeige', boite(4.2, 4.4, 0.03, -wG / 2 + 2.1, 0.3, 0.01)); Gw.mettre('crepiBeige', boite(dG, 4.4, 0.03, 0, 0.3, 0.01));
        Gs.mettre('ombre', boite(0.45, 0.45, 0.03, 2.4, 2.6, 0)); Gs.mettre('fer', boite(0.4, 0.02, 0.03, 2.4, 2.75, 0.02)); Gs.mettre('fer', boite(0.4, 0.02, 0.03, 2.4, 2.9, 0.02));
        for (k = 0; k < 9; k++) Gs.mettre('cimentGris', boite(0.7 + h2(k, 1) * 1.6, 0.25 + h2(k, 2) * 0.4, 0.02, -7 + k * 1.9, 0.3, 0.02));
        Gw.mettre('ombre', boite(0.95, 2.05, 0.03, 1.6, 0.3, 0)); Gw.mettre('porteBois', boite(0.9, 2.0, 0.05, 1.6, 0.32, 0.03)); ouv0(Gw, -2.0, 1.3, 0.9, 1.1);
        Gn.mettre('ombre', boite(4.2, 3.6, 0.03, 0, 0.3, 0)); Gn.mettre('tole', boite(4.4, 3.7, 0.08, 0.7, 0.3, 0.12)); Gn.mettre('fer', boite(9.5, 0.12, 0.1, 0, 4.1, 0.16));
        [-6.5, 6.5].forEach(function (x0) { ouv0(Gn, x0, 2.2, 0.8, 0.7); });
        function ouv0(F, x0, y0, w, h) { F.mettre('ombre', boite(w, h, 0.03, x0, y0, 0)); F.mettre('vitre', boite(w - 0.12, h - 0.12, 0.02, x0, y0 + 0.06, 0.02)); F.mettre('boisBrun', boite(w + 0.1, 0.08, 0.06, x0, y0 + h, 0.03)); F.mettre('cimentGris', boite(w + 0.2, 0.06, 0.14, x0, y0 - 0.06, 0.05)); }
        // L'appentis de l'arrière, sur le pré
        var Pga = PM.sous(-1.45, 0, -27.95), sA = new THREE.Shape(); sA.moveTo(-3.5, 0); sA.lineTo(3.5, 0); sA.lineTo(3.5, 3.55); sA.lineTo(-3.5, 2.75); sA.lineTo(-3.5, 0);
        var gA = extr(sA, wG); gA.translate(0, 0, -wG / 2); gA.rotateY(-PI / 2); Pga.mettre('crepiGF', uvMonde(gA));
        var lA = 7.6 / Math.cos(0.114), tA = new THREE.BoxGeometry(wG + 0.4, 0.12, lA); tA.translate(0, 0.06, -lA / 2); uvMonde(tA); tA.rotateX(0.114); tA.translate(0, 3.6, 3.6); Pga.mettre('mecaBrun', tA);
        var GaN = facade(Pga, wG, 7, 'N'); GaN.mettre('ombre', boite(3.0, 2.4, 0.03, -4, 0, 0)); GaN.mettre('boisGris', boite(2.9, 2.35, 0.06, -4, 0.02, 0.03)); ouv0(GaN, 4.5, 1.4, 0.7, 0.6);
        // L'appentis de tuiles rouges contre le pignon est, le grillage le long de la route
        var Pgr = PM.sous(10.75, 0, -19.8); Pgr.mettre('pierreSombre', boite(3.5, 2.3, 8.6, 0, 0, 0)); var tR = new THREE.BoxGeometry(3.9, 0.1, 9.0); tR.rotateZ(0.16); tR.translate(0, 2.6, 0); Pgr.mettre('tuile', uvMonde(tR));
        facade(Pgr, 3.5, 8.6, 'E').mettre('ombre', boite(1.8, 1.9, 0.03, 1.5, 0, 0)); facade(Pgr, 3.5, 8.6, 'E').mettre('boisVieux', boite(1.75, 1.85, 0.05, 1.5, 0.02, 0.03));
        for (k = 0; k <= 3; k++) PM.mettre('poteau', cyl(0.04, 0.05, 1.3, 12.7 + k * 1.3, 0, -13.9, 5)); PM.mettre('grille', plaque(3.9, 1.2, 14.65, 0.05, -13.9, 0));
        // Le petit abri sombre au bout ouest, près du carrefour
        var Pab = PM.sous(-14.6, 0, -15.6, 0.1); Pab.mettre('boisVieux', boite(2.4, 2.0, 2.0, 0, 0, 0)); var tb = new THREE.BoxGeometry(2.8, 0.06, 2.5); tb.rotateX(0.12); tb.translate(0, 2.1, 0); Pab.mettre('tole', tb);
        facade(Pab, 2.4, 2.0, 'S').mettre('ombre', boite(0.8, 1.7, 0.03, 0.5, 0, 0));
        FILS_H.push([1, Pgb.point(-6, 4.5, dG / 2 + 0.02)]);

        // ------------------------------------------------ La ferme du carrefour, de l'autre côté du chemin : au nord le logis à étage (rez crépi beige, étage en
        // parpaings, volets bruns, porte sous un arc de briques et son rideau de lanières), au sud la grange et sa grande porte coulissante grise ; le muret à poteaux
        // de ciment, la table et le parasol du jardinet ; derrière, le hangar ouvert, le tracteur, la vieille voiture rouge dans l'herbe
        var Pf = penSol(-69.5, 4, PI / 2), Pd = Pf.sous(7.5, 0, 0), Pb = Pf.sous(-4.5, 0, 0);
        maison(Pd, { w: 9, d: 9, H: 6.0, r: 2.1, mur: 'crepiBeige', murPignon: 'parpaing', soub: 0.35, soubMat: 'cimentGris', toit: 'tuile', debS: 0.5, debN: 0.5 });
        Pd.mettre('parpaing', boite(9.04, 3.1, 9.04, 0, 2.9, 0)); Pd.mettre('cimentClair', boite(9.12, 0.12, 9.12, 0, 2.86, 0));
        var Ds = facade(Pd, 9, 9, 'S'), Dn = facade(Pd, 9, 9, 'E');
        Ds.mettre('ombre', boite(1.1, 2.3, 0.03, 1.8, 0.35, 0)); var arc = new THREE.ShapeGeometry(formeArc(1.5, 2.7)); arc.translate(1.8, 0.35, 0.01); Ds.mettre('brique', uvMonde(arc));
        Ds.mettre('ombre', boite(1.06, 2.25, 0.03, 1.8, 0.37, 0.025)); for (k = 0; k < 9; k++) Ds.mettre(['rouge', 'jauneP', 'bleuFr', 'feuille', 'blanc', 'rouge', 'jauneP', 'bleuFr', 'feuille'][k], boite(0.1, 2.05, 0.015, 1.36 + k * 0.11, 0.4, 0.05));
        function fenF(F, x0, y0) { fenetre(F, x0, y0, 1.0, 1.25, { volet: 'voletBrun', fleurs: false, allume: 0.3 }); }
        fenF(Ds, -1.8, 1.05); fenF(Ds, -1.8, 3.6); fenF(Ds, 1.8, 3.6); fenF(Dn, -1.8, 1.05); fenF(Dn, 1.8, 1.05); fenF(Dn, 0, 3.6);
        cheminee(Pd, 1.2, -1.0, yToit({ H: 6.0, r: 2.1, d: 9 }, -1.0) - 0.2, 1.1, false);
        maison(Pb, { w: 15, d: 9, H: 6.4, r: 2.3, mur: 'pise2', soub: 0.4, soubMat: 'cimentGris', toit: 'mecaRouge', debS: 0.6, debN: 0.5 });
        var Bs = facade(Pb, 15, 9, 'S');
        Bs.mettre('ombre', boite(4.4, 4.0, 0.03, -2.5, 0, 0)); Bs.mettre('tole', boite(4.6, 4.05, 0.08, -1.6, 0, 0.12)); Bs.mettre('fer', boite(9.6, 0.12, 0.1, -2.5, 4.15, 0.16));
        for (k = 0; k < 9; k++) Bs.mettre('zinc', boite(0.03, 4.0, 0.02, -3.7 + k * 0.5, 0.03, 0.17));
        grange(Bs, 4.2, 2.6, 3.0, { bois: 'boisGris' }); Bs.mettre('ombre', boite(1.2, 1.0, 0.03, 0.9, 4.6, 0));
        // Le muret de pierre à poteaux de ciment le long du chemin, le portail ouvert, le jardinet et sa table
        for (z = -8.2; z < 1.6; z += 0.5) { if (z > -4.9 && z < -3.4) continue; P0.mettre('pierre', boite(0.4, 0.7, 0.52, -61.7, 0, z + 0.25)); }
        for (z = -8.2; z <= 1.6; z += 2.45) P0.mettre('betonPoteau', boite(0.22, 1.15, 0.22, -61.7, 0, z));
        P0.mettre('betonPoteau', boite(0.24, 1.3, 0.24, -61.7, 0, -4.95)); P0.mettre('betonPoteau', boite(0.24, 1.3, 0.24, -61.7, 0, -3.35));
        var Ptf = penMonde(-63.3, -6.4, 0); Ptf.mettre('blanc', cyl(0.45, 0.45, 0.04, 0, 0.72, 0, 16)); Ptf.mettre('blanc', cyl(0.035, 0.035, 0.72, 0, 0, 0, 6)); Ptf.mettre('blanc', cyl(0.03, 0.03, 2.3, 0, 0.72, 0, 6));
        var pf = new THREE.ConeGeometry(1.3, 0.45, 8, 1, true); pf.translate(0, 2.8, 0); Ptf.mettre('toileOrange', pf);
        [[0.75, 0.2], [-0.7, -0.35]].forEach(function (c) { var C = Ptf.sous(c[0], 0, c[1], Math.atan2(-c[0], -c[1])); C.mettre('blanc', boite(0.42, 0.04, 0.42, 0, 0.42, 0)); C.mettre('blanc', boite(0.42, 0.45, 0.04, 0, 0.44, -0.2)); [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(function (q) { C.mettre('blanc', boite(0.035, 0.42, 0.035, q[0], 0, q[1])); }); });
        FILS_H.push([-1, Pd.point(4.45, 6.8, 0)]);
        LAMPES.push(Ds.point(1.8, 0, 1.0));
        // Le hangar ouvert : poteaux, tôle, le tracteur, les balles de foin ; la vieille voiture rouge, la remorque, les palettes, les pneus
        var Ph = penSol(-69, 22, PI / 2);
        [[-3.8, -2.8], [0, -2.8], [3.8, -2.8], [-3.8, 2.8], [0, 2.8], [3.8, 2.8]].forEach(function (c) { Ph.mettre('boisVieux', boite(0.2, c[1] < 0 ? 4.4 : 3.6, 0.2, c[0], 0, c[1])); });
        var th0 = new THREE.BoxGeometry(8.4, 0.06, 6.6); th0.rotateX(0.14); th0.translate(0, 4.05, 0); Ph.mettre('tole', th0);
        tracteur(Ph, -1.6, 0.4, PI / 2 + 0.1); for (k = 0; k < 4; k++) { var bb = new THREE.CylinderGeometry(0.62, 0.62, 1.2, 14); bb.rotateX(PI / 2); bb.translate(2.6, 0.62 + (k > 1 ? 1.2 : 0), -1.4 + (k % 2) * 1.3); Ph.mettre('paille', bb); }
        voiture(P0, -64.6, 18.8, 0.9, 'autoRouge');
        var Pr0 = penSol(-64.2, 25.2, 0.3); Pr0.mettre('boisGris', boite(1.8, 0.5, 3.2, 0, 0.55, 0)); Pr0.mettre('fer', boite(0.08, 0.08, 1.6, 0, 0.5, 2.3)); [-1, 1].forEach(function (s) { var rw = new THREE.CylinderGeometry(0.36, 0.36, 0.2, 12); rw.rotateZ(PI / 2); rw.translate(s * 0.95, 0.36, 0); Pr0.mettre('pneu', rw); });
        for (k = 0; k < 5; k++) P0.mettre('boisBrut', boite(1.2, 0.14, 0.8, -63.4, k * 0.15, 16.4 + (k % 2) * 0.05));
        [[-62.6, 12.6], [-62.2, 13.3]].forEach(function (c) { P0.mettre('pneu', cyl(0.38, 0.38, 0.25, c[0], 0, c[1], 14)); P0.mettre('ombre', cyl(0.2, 0.2, 0.26, c[0], 0, c[1], 10)); });

        // La grange d'en face, de l'autre côté de la route : pignon sur la route, grande porte coulissante grise, toit de fibrociment
        var Pn = penSol(-67, -25, PI / 2);
        maison(Pn, { w: 14, d: 10, H: 5.2, r: 2.5, mur: 'crepiGF', soub: 0.3, soubMat: 'cimentGris', toit: 'meca', debS: 0.45, debN: 0.45 });
        var Nw = facade(Pn, 14, 10, 'W');
        Nw.mettre('ombre', boite(4.2, 4.0, 0.03, 0, 0.3, 0)); Nw.mettre('tole', boite(4.4, 4.05, 0.08, 1.2, 0.3, 0.12)); Nw.mettre('fer', boite(9.0, 0.12, 0.1, 0, 4.5, 0.16));
        for (k = 0; k < 9; k++) Nw.mettre('zinc', boite(0.03, 4.0, 0.02, 0 + k * 0.5, 0.33, 0.17));
        FILS_H.push([2, Pn.point(-7, 5.6, 0)]);
        // Les poteaux de ciment le long du chemin, qui portent la ligne vers la ferme et le hangar (plantés avec les autres poteaux)
        LIGNE_H.push([-62.0, -9.6, 0, 7.8], [-62.3, 3.0, 0, 8.0], [-62.7, 16.6, 0, 8.0], [-66.4, 28.6, 0.6, 7.8]);
        FILS_H.push([-3, Pb.point(-5.0, 6.3, 4.6)], [-3, Ph.point(3.9, 3.9, 2.8)]);

        // ------------------------------------------------ Les prés aux vaches : piquets et barbelés, la barrière, la vieille baignoire qui sert d'abreuvoir,
        // le râtelier rond et sa balle de foin ; les haies et les arbres isolés du bocage
        function cloture(pts, n0) {
          for (var s = 0; s < pts.length - 1; s++) {
            var a = pts[s], b = pts[s + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 3)), prev = null;
            for (var j = 0; j <= n; j++) {
              var u = j / n, px1 = a[0] + (b[0] - a[0]) * u, pz1 = a[1] + (b[1] - a[1]) * u, y = alt(px1, pz1);
              P0.mettre('poteau', cyl(0.05, 0.06, 1.25, px1, y - 0.1, pz1, 5));
              if (prev) [0.55, 0.95].forEach(function (yy) { FILS.push([prev[0], prev[2] + yy, prev[1], px1, y + yy, pz1, 0.03]); });
              prev = [px1, pz1, y];
            }
          }
        }
        cloture([[-58.6, -36.9], [-58.6, -44.4], [-26.4, -44.4], [-26.4, -27.0]]); cloture([[-58.6, -33.6], [-58.6, -30.2], [-46.8, -30.8]]);
        cloture([[-95.5, -30.3], [-75.2, -30.3], [-75.2, -18.5], [-95.5, -22.6]]); cloture([[-95.6, -16.2], [-75.2, -12.1], [-75.2, 13.4], [-95.8, 13.4]]);
        var Pbg = penMonde(-58.6, -35.25, 0); Pbg.mettre('zinc', boite(0.08, 1.2, 0.08, 0, 0, -1.6)); Pbg.mettre('zinc', boite(0.08, 1.2, 0.08, 0, 0, 1.6));
        [0.25, 0.6, 0.95].forEach(function (y) { Pbg.mettre('zinc', boite(0.05, 0.05, 3.1, 0.06, y, 0)); }); Pbg.mettre('zinc', tube([0.06, 0.25, -1.5], [0.06, 0.95, 1.5], 0.025, 4));
        var Pbn = penMonde(-50.2, -34.6, 0.4); Pbn.mettre('blanc', boite(0.78, 0.52, 1.7, 0, 0.12, 0)); Pbn.mettre('blanc', cyl(0.39, 0.39, 0.52, 0, 0.12, 0.85, 12)); Pbn.mettre('piscine', boite(0.66, 0.02, 1.55, 0, 0.56, 0));
        [[-0.3, -0.7], [0.3, -0.7], [-0.3, 0.6], [0.3, 0.6]].forEach(function (q) { Pbn.mettre('fer', boite(0.06, 0.14, 0.06, q[0], 0, q[1])); });
        var Prt = penMonde(-40.5, -41.0, 0); Prt.mettre('paille', cyl(0.75, 0.8, 1.15, 0, 0, 0, 16)); Prt.mettre('ferVert', cyl(0.95, 0.95, 0.06, 0, 1.15, 0, 16, true)); for (k = 0; k < 16; k++) { var ar = k / 16 * TAU; Prt.mettre('ferVert', boite(0.04, 1.15, 0.04, Math.cos(ar) * 0.95, 0, Math.sin(ar) * 0.95)); }
        for (x = -95; x < -76; x += 2.3) arbreFixe('buisson', x, 13.9 + h2(x, 9) * 0.6, 0.6 + h2(x, 8) * 0.3, h2(x, 7) * TAU);
        for (z = -30; z < -19; z += 2.6) if (h2(z, 4) < 0.7) arbreFixe('buisson', -74.6 + h2(z, 5) * 0.4, z, 0.85 + h2(z, 6) * 0.45, h2(z, 3) * TAU);
        arbreFixe('chene', -92.5, -35.5, 1.0, 1.1); arbreFixe('chene', -96.5, 2.5, 0.95, 2.3); arbreFixe('noyer', -70.5, -36.5, 0.95, 0.6); arbreFixe('noyer', -85.5, -27.5, 0.9, 4.1);
        arbreFixe('fruitier', -63.9, -1.5, 0.75, 2.0); arbreFixe('chene', -52.5, -44.8, 0.95, 5.2);
        // Les vaches : cinq au pré derrière le bâtiment gris, avec un veau ; quatre au pré de la pente
        [[-52, -38.2, 0.6, 1], [-47.5, -41.3, 2.2, 1], [-43.2, -35.6, 4.0, 1], [-46.2, -38.4, 3.1, 0.62], [-36.8, -40.6, 1.1, 1], [-32.6, -35.4, 5.2, 1],
          [-80.5, -25, 1.8, 1], [-78.2, -9.2, 3.6, 1], [-82.2, 2.1, 0.3, 1], [-77.6, 8.2, 2.7, 1]].forEach(function (c) { VACHES_H.push({ x: c[0], z: c[1], a: c[2], s: c[3], t: h2(c[0], c[1]) }); });

        // Quatre voisins : à la porte de la grange, au jardinet du logis, à la grange d'en face, au carrefour
        [[-63.4, 9.6, PI / 2 + 0.4], [-62.6, -5.4, PI / 2 - 0.3], [-66.2, -16.6, 0.2], [-55.6, -14.2, 2.4]].forEach(function (c) { GENS.push({ P: P0, lx: c[0], lz: c[1], lry: c[2], y: alt(c[0], c[1]) }); });
      })();
      graine = gH; for (var kH = 0; kH < (leger ? 1415 : 1913); kH++) rnd();   // les tirages de l'ancien jardin, rejoués tels quels
      // ------------------------------------------------ L'église du bourg voisin, son clocher carré et les ruines du château sur le coteau
      var Pe = penMonde(-13, 92.8, 0);
      maison(Pe, { w: 12, d: 7.6, H: 6.8, r: 2.2, mur: 'crepiBeige', soub: 0.7, soubMat: 'pierre', toit: 'tuileP', debS: 0.45, debN: 0.45, debX: 0.3, gouttiere: false });
      var Fe = facade(Pe, 12, 7.6, 'E'), Fs = facade(Pe, 12, 7.6, 'S'), Fnn = facade(Pe, 12, 7.6, 'N');
      var arc0 = extr(formeArc(2.0, 3.4), 0.1); uvMonde(arc0); Fe.mettre('pierre', arc0); var op0 = extr(formeArc(1.6, 3.1), 0.11); op0.translate(0, 0.1, 0); Fe.mettre('ombre', op0);
      var pt0 = extr(formeArc(1.5, 3.0), 0.05); pt0.translate(0, 0.12, 0.08); uvMonde(pt0); Fe.mettre('porteBois', pt0);
      var oc0 = new THREE.CircleGeometry(0.55, 18); oc0.translate(0, 5.3, 0.04); Fe.mettre('vitrail', uvEch(oc0, 1.1, 1.1)); var ocr0 = new THREE.TorusGeometry(0.6, 0.09, 6, 18); ocr0.translate(0, 5.3, 0.05); Fe.mettre('pierre', ocr0);
      for (var kk = 0; kk < 3; kk++) Fe.mettre('pierre', boite(2.6 + kk * 0.6, 0.15, 0.4 + kk * 0.35, 0, (2 - kk) * 0.15, 0.2 + kk * 0.17));
      [-3, 0.5, 4].forEach(function (x) { [Fs, Fnn].forEach(function (F2) { var o = extr(formeArc(0.8, 2.2), 0.06); o.translate(x, 3.2, 0); F2.mettre('ombre', o); var v = extr(formeArc(0.68, 2.05), 0.02); v.translate(x, 3.25, 0.06); uvEch(v, 1 / 0.68, 1 / 2.05); F2.mettre('vitrail', v); }); });
      var Tc = Pe.sous(-7.8, 0, 0); Tc.mettre('pierre', boite(3.8, 13.2, 3.8, 0, 0, 0)); Tc.mettre('pierre', boite(4.1, 0.25, 4.1, 0, 13.2, 0));
      ['S', 'N', 'E', 'W'].forEach(function (c) { var Fc = facade(Tc, 3.8, 3.8, c); var o2 = extr(formeArc(0.9, 2.0), 0.05); o2.translate(0, 10.6, 0); Fc.mettre('ombre', o2); });
      var pyr = new THREE.ConeGeometry(3.05, 4.8, 4, 1); pyr.rotateY(PI / 4); pyr.translate(0, 13.45 + 2.4, 0); uvEch(pyr, 12, 5); Tc.mettre('tuileP', pyr);
      Tc.mettre('fer', cyl(0.035, 0.035, 1.6, 0, 18.2, 0, 5)); Tc.mettre('fer', boite(0.6, 0.05, 0.05, 0, 19.2, 0)); Tc.mettre('or', boule(0.1, 0, 18.5, 0, 1, 1, 1, 1));
      arbre('cypres', -6.2, 98.6, 0.95); arbre('cypres', -6.2, 87.2, 0.9);
      // Les ruines : le donjon carré éventré, un pan de courtine, la tour ronde
      function murRuine(P, x0, z0, x1, z1, e, h0, h1, n) {
        var l = Math.hypot(x1 - x0, z1 - z0), M = P.sous((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0));
        for (var k = 0; k < n; k++) { var hk = Math.max(1.2, h0 + (h1 - h0) * k / Math.max(1, n - 1) + (k % 2 ? entre(-1.4, 0.6) : entre(-0.4, 0.4))); M.mettre('pierreSombre', boite(e, hk + 3, l / n + 0.02, 0, -3, -l / 2 + (k + 0.5) * l / n)); }
        return M;
      }
      var Pdj = penSol(-52, 116, 0.12);
      murRuine(Pdj, -3.8, -3.8, 3.8, -3.8, 1.1, 10.5, 8.5, 6); murRuine(Pdj, 3.8, -3.8, 3.8, 3.8, 1.1, 9, 5.5, 6); murRuine(Pdj, 3.8, 3.8, -3.8, 3.8, 1.1, 4.5, 2.2, 6); murRuine(Pdj, -3.8, 3.8, -3.8, -3.8, 1.1, 3.0, 10, 6);
      [[4.36, 0, 6.2, PI / 2], [4.36, -1.6, 3.4, PI / 2], [0, -4.36, 7.0, PI]].forEach(function (c) { var Fr = Pdj.sous(c[0], 0, c[1], c[3]); Fr.mettre('ombre', boite(0.22, 1.1, 0.03, 0, c[2], 0)); });
      for (kk = 0; kk < 26; kk++) { var iv = rnd() < 0.5; Pdj.mettre('vigne', boule(entre(0.4, 0.8), iv ? -4.4 : entre(-3.8, 3.8), entre(0.3, 5.5), iv ? entre(-3.6, 3.6) : 4.4, iv ? 0.5 : 1, 1, iv ? 1 : 0.5, 1)); }
      var Pcw = penSol(-42, 121.4, 1.06); murRuine(Pcw, 0, -6.4, 0, -2.6, 1.0, 3.8, 4.6, 3); murRuine(Pcw, 0, -1.4, 0, 2.2, 1.0, 4.8, 3.0, 3); murRuine(Pcw, 0, 3.6, 0, 5.4, 1.0, 2.4, 1.6, 2);
      var Ptr = penSol(-35, 125.5, 0.4);
      for (kk = 0; kk < 20; kk++) { if (kk >= 13 && kk <= 15) continue; var ta2 = kk / 20 * TAU, ht = 7.6 + Math.sin(kk * 1.7) * 1.6 - (kk > 9 ? (kk - 9) * 0.55 : 0); Ptr.sous(Math.sin(ta2) * 2.4, 0, Math.cos(ta2) * 2.4, ta2).mettre('pierreSombre', boite(0.86, ht + 2, 0.9, 0, -2, 0)); }
      for (kk = 0; kk < 10; kk++) { var ia = rnd() * TAU; Ptr.mettre('vigne', boule(entre(0.35, 0.7), Math.sin(ia) * 2.9, entre(0.5, 4), Math.cos(ia) * 2.9, 1, 1.2, 1, 1)); }
      [[-58, 110], [-46, 128], [-30, 120], [-56, 124], [-38, 131]].forEach(function (p) { arbre(rnd() < 0.6 ? 'buisson' : 'aubepine', p[0], p[1], 1.1 + rnd() * 0.4); });

      // Les clôtures des prés : piquets de bois, trois fils, une barrière de bois
      [[PRE_VACHES, 0], [PRE_MOUTONS, 2]].forEach(function (e) {
        var r = e[0], cs = [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]], [r[0], r[1]]], pq = [];
        for (var s = 0; s < 4; s++) {
          var a = cs[s], b = cs[s + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), np = Math.round(l / 3), prev = null;
          for (var k = 0; k <= np; k++) {
            var px = a[0] + (b[0] - a[0]) * k / np, pz = a[1] + (b[1] - a[1]) * k / np, trou = s === e[1] && k > np / 2 - 0.6 && k < np / 2 + 0.6;
            if (trou) { prev = null; continue; }
            P0.mettre('poteau', cyl(0.05, 0.06, 1.2, px, 0, pz, 5));
            if (prev) [0.45, 0.8, 1.1].forEach(function (y) { FILS.push([prev[0], y, prev[1], px, y, pz, 0.025]); });
            prev = [px, pz];
          }
          if (s === e[1]) { var mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, Bq = P0.sous(mx, 0, mz, Math.atan2(b[0] - a[0], b[1] - a[1]) + PI / 2); [0.35, 0.7, 1.05].forEach(function (y) { Bq.mettre('boisGris', boite(3.0, 0.1, 0.05, 0, y, 0)); }); var dg = boite(3.2, 0.1, 0.05, 0, 0, 0); dg.rotateZ(0.24); dg.translate(0, 0.7, 0.02); Bq.mettre('boisGris', dg); }
        }
      });

      // ------------------------------------------------ Les poteaux électriques : le long de la grand-rue, de la route de la Côtière, du chemin des grèves et des ruelles
      var lr0 = [-135, -106, -78, -50, -23, 16, 42, 63, 90, 118].map(function (zz) {
        var a = rueX(zz - 1), b = rueX(zz + 1), ang = Math.atan2(b - a, 2); return poteau(rueX(zz) + Math.cos(ang) * 3.0, zz - Math.sin(ang) * 3.0, ang, 8.4);
      });
      relier(lr0);
      var lc0 = [-16, -40, -66, -88, -112].map(function (xx) { var p = surLigne(COTE_L, xx), q = aCote(p, -3.0); return poteau(q[0], q[1], p[2], 8.2, xx === -40 || xx === -66); });
      relier([lr0[4]].concat(lc0)); if (filMaison) branchement(lc0[1], filMaison);
      var lh0 = LIGNE_H.map(function (p) { return poteau(p[0], p[1], p[2], p[3], true); }); if (lh0.length) relier([lc0[2]].concat(lh0));
      FILS_H.forEach(function (f) { branchement(f[0] < 0 ? lh0[-f[0] - 1] : lc0[f[0]], f[1]); });
      var lg0 = [17, 40, 62].map(function (xx) { var p = surLigne(GREVE_L, xx), q = aCote(p, 2.8); return poteau(q[0], q[1], p[2], 7.8); });
      relier([lr0[5]].concat(lg0));
      RL_L.slice(0, 2).forEach(function (p, i) { var mi0 = p[Math.floor(p.length * 0.55)], an = Math.atan2(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1]), q = aCote([mi0[0], mi0[1], an], 2.4); relier([i ? lr0[9] : lr0[2], poteau(q[0], q[1], an, 7.8)]); });
      // Les branchements : de chaque maison au poteau le plus proche
      FERMES.forEach(function (f) {
        if (!f.fil) return; var best = null, bd = 34;
        POTEAUX.forEach(function (p) { var dd = Math.hypot(p.x - f.fil.x, p.z - f.fil.z); if (dd < bd) { bd = dd; best = p; } });
        if (best) branchement(best, f.fil);
      });
      var lp = [];
      FILS.forEach(function (f) { for (var k = 0; k < 10; k++) { var t0 = k / 10, t1 = (k + 1) / 10; lp.push(new THREE.Vector3(f[0] + (f[3] - f[0]) * t0, f[1] + (f[4] - f[1]) * t0 - Math.sin(t0 * PI) * f[6], f[2] + (f[5] - f[2]) * t0), new THREE.Vector3(f[0] + (f[3] - f[0]) * t1, f[1] + (f[4] - f[1]) * t1 - Math.sin(t1 * PI) * f[6], f[2] + (f[5] - f[2]) * t1)); } });
      if (lp.length) sc.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineBasicMaterial({ color: '#2E2D2B', transparent: true, opacity: 0.72 })));
    })();
    // ---------------------------------------------------------------- Le parc Ainterexpo, sur l'autre rive de l'Ain (Morgan, 21/12/2026) : les halls A et B décalés comme sur le
    // plan d'ensemble (mêmes rectangles que la maquette des halls, à 0,45), le foyer vitré entre les deux, sa marquise et son enseigne, le
    // couloir et les annexes, le parvis et ses mâts, le parking, la passerelle depuis la guinguette. Un clic ouvre sa page (BATS : bascule).
    tirageParc(function () {
      var gP = new THREE.Group(); sc.add(gP);
      var P = penMonde(PARC.x, PARC.z, 0);
      function bloc(x0, z0, x1, z1) { return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 }; }
      var HA = bloc(-11.3, -24.3, 17.0, -4.1), HB = bloc(-25.3, 4.1, 2.9, 24.3), FOY = bloc(-17.4, -4.1, 2.9, 4.1);
      // Un hall : socle de béton, bardage nervuré, bandeau jaune, bande vitrée haute, pignons, toit de tôle à faible pente
      function hall(c, H, r) {
        var w = c.w, d = c.d, Ph = P.sous(c.x, 0, c.z, 0), n = Math.round((w - 3) / 2.4);
        Ph.mettre('beton', boite(w, 1.0, d, 0, 0, 0));
        [-1, 1].forEach(function (s) {
          Ph.mettre('toleClaire', boite(w, H - 1, 0.24, 0, 1, s * (d / 2 - 0.12)));
          Ph.mettre('jauneP', boite(w + 0.12, 0.5, 0.06, 0, H - 1.05, s * (d / 2 + 0.03)));
          Ph.mettre('vitreA', boite(w - 3, 0.85, 0.05, 0, H - 2.35, s * (d / 2 + 0.02)));
          for (var k = 0; k <= n; k++) Ph.mettre('alu', boite(0.09, 0.95, 0.07, -(w - 3) / 2 + k * (w - 3) / n, H - 2.4, s * (d / 2 + 0.03)));
          var sh = new THREE.Shape(); sh.moveTo(-d / 2, 1); sh.lineTo(d / 2, 1); sh.lineTo(d / 2, H); sh.lineTo(0, H + r); sh.lineTo(-d / 2, H); sh.lineTo(-d / 2, 1);
          var pg = extr(sh, 0.24); pg.rotateY(PI / 2); pg.translate(s > 0 ? w / 2 - 0.24 : -w / 2, 0, 0); Ph.mettre('toleClaire', uvMonde(pg));
          Ph.mettre('jauneP', boite(0.06, 0.5, d + 0.12, s * (w / 2 + 0.03), H - 1.05, 0));
          var a = Math.atan2(r, d / 2), len = (d / 2 + 0.55) / Math.cos(a), g = uvMonde(new THREE.BoxGeometry(w + 0.7, 0.16, len));
          g.translate(0, -0.08, s * len / 2); g.rotateX(s * a); g.translate(0, H + r + 0.04, 0); Ph.mettre('toleGalva', g);
          var rv = new THREE.BoxGeometry(0.12, 0.3, len); rv.translate(0, -0.1, s * len / 2); rv.rotateX(s * a); rv.translate(0, H + r + 0.04, 0);
          [-1, 1].forEach(function (e) { var r2 = rv.clone(); r2.translate(e * (w / 2 + 0.35), 0, 0); Ph.mettre('blanc', r2); }); rv.dispose();
        });
        Ph.mettre('alu', boite(w + 0.8, 0.14, 0.6, 0, H + r - 0.02, 0));
        return Ph;
      }
      var hA = hall(HA, 7.4, 1.5), hB = hall(HB, 7.4, 1.5);
      // Les pignons côté rivière : grandes lettres, porte de livraison du hall A, bâche FLORE et porte de service du hall B
      poser(hA, enseigne('HALL A', 9.5, 1.7, null, '#2B3046', { esp: 0.2 }), -HA.w / 2 - 0.06, 5.35, 0, -PI / 2, gP);
      hA.mettre('ombre', boite(0.06, 4.3, 5.9, -HA.w / 2 - 0.02, 0, 0)); hA.mettre('alu', boite(0.08, 4.1, 5.5, -HA.w / 2 - 0.05, 0, 0));
      for (var kd = 1; kd < 8; kd++) hA.mettre('menuisGris', boite(0.1, 0.04, 5.5, -HA.w / 2 - 0.07, kd * 0.52, 0));
      poser(hB, enseigne('HALL B', 9.5, 1.7, null, '#2B3046', { esp: 0.2 }), -HB.w / 2 - 0.06, 5.35, 0, -PI / 2, gP);
      hB.mettre('blanc', boite(0.1, 2.7, 9.6, -HB.w / 2 - 0.06, 0.95, 0.6));
      poser(hB, enseigne('FLORE 2027', 9.2, 2.3, '#DAEF52', '#10233F', { esp: 0.12, taille: 0.6 }), -HB.w / 2 - 0.12, 2.3, 0.6, -PI / 2, gP);
      hB.mettre('alu', boite(0.08, 2.4, 1.2, -HB.w / 2 - 0.05, 0, -7.6)); hB.mettre('ombre', boite(0.06, 2.5, 1.4, -HB.w / 2 - 0.02, 0, -7.6));
      // Le foyer d'entrée : façade vitrée, marquise, enseigne sur l'acrotère
      (function () {
        var Pf = P.sous(FOY.x, 0, FOY.z, 0), H = 5.0, w = FOY.w, d = FOY.d, x0 = -w / 2;
        Pf.mettre('crepiGris', boite(w - 0.6, H, d, 0.3, 0, 0));
        Pf.mettre('vitreA', boite(0.12, H - 0.3, d - 0.4, x0 + 0.06, 0.1, 0));
        for (var k = 0; k <= 7; k++) Pf.mettre('alu', boite(0.12, H - 0.2, 0.1, x0 + 0.02, 0.05, -d / 2 + 0.25 + k * (d - 0.5) / 7));
        Pf.mettre('alu', boite(0.14, 0.12, d - 0.3, x0 + 0.02, 2.7, 0));
        Pf.mettre('blanc', boite(w + 0.3, 0.45, d + 0.3, 0, H, 0));
        Pf.mettre('noir', boite(0.3, 1.45, d - 0.6, x0 - 0.05, H + 0.3, 0));
        poser(Pf, enseigne('AINTEREXPO', d - 1.0, 1.0, '#22252A', '#F2C230', { esp: 0.2 }), x0 - 0.22, H + 1.02, 0, -PI / 2, gP);
        Pf.mettre('blanc', boite(3.6, 0.26, d - 1.2, x0 - 1.8, 3.25, 0));
        [-1, 1].forEach(function (s) { Pf.mettre('alu', cyl(0.08, 0.08, 3.25, x0 - 3.3, 0, s * (d / 2 - 1.0), 8)); });
        Pf.mettre('ombre', boite(0.06, 2.3, 2.6, x0 - 0.02, 0.05, 0));
      })();
      // Le couloir sud, l'auditorium et les annexes, derrière : des blocs bas à toit plat
      [[2.9, -4.1, 9.4, 25.7, 4.4], [9.4, -4.1, 17.2, -1.9, 3.6], [9.4, 10.1, 19.1, 16.3, 3.8], [-8.6, -2.6, -1.0, 2.6, 6.6]].forEach(function (b) {
        var c = bloc(b[0], b[1], b[2], b[3]); P.mettre('crepiGris', boite(c.w, b[4], c.d, c.x, 0, c.z)); P.mettre('blanc', boite(c.w + 0.2, 0.3, c.d + 0.2, c.x, b[4], c.z));
      });
      // Le parvis : mâts et drapeaux, bancs, réverbères ; le parking devant le hall A
      [['#DAEF52', '#10233F'], ['#F6A9C6', '#FFFFFF'], ['#F2C230', '#22252A'], ['#10233F', '#DAEF52'], ['#B9A7F5', '#FFFFFF']].forEach(function (cl, i) {
        var x = -25.6, z = -6.2 + i * 2.4; P.mettre('blanc', cyl(0.05, 0.07, 7.4, x, 0, z, 8)); P.mettre('alu', boule(0.09, x, 7.45, z, 1, 1, 1, 0));
        drapeau(gP, P, x + 0.04, 6.92, z, 0, cl, 1.4, 0.9);
      });
      banc(P, -21.5, -5.4, PI / 2); banc(P, -21.5, 3.4, PI / 2);
      function reverbere(x, z) { P.mettre('alu', cyl(0.05, 0.08, 6, x, 0, z, 8)); P.mettre('alu', boite(1.0, 0.12, 0.3, x + 0.45, 5.95, z)); P.mettre('lanterne', boite(0.7, 0.05, 0.22, x + 0.55, 5.9, z)); LAMPES.push(P.point(x + 0.5, 0, z)); }
      [[-28.6, -22.5], [-28.6, -12.2], [-28.6, -2.5], [-28.6, 9.5], [-12.5, -9.0]].forEach(function (p) { reverbere(p[0], p[1]); });
      for (var zr = -22.25; zr < -8; zr += 2.5) [-24.5, -14.6].forEach(function (x, j) { if (rnd() < 0.72) voiture(P, x + (rnd() - 0.5) * 0.3, zr, (j ? -1 : 1) * PI / 2 + (rnd() - 0.5) * 0.06); });
      // La passerelle sur l'Ain : tablier de bois en arc léger, poutres et garde-corps blancs, deux piles dans l'eau
      (function () {
        var Pp = penMonde(PARC.pxa, PARC.pz, 0), L = PARC.pxb - PARC.pxa, n = 28, haut = function (t) { return 0.18 + 3.1 * Math.sin(PI * t); };
        for (var i = 0; i < n; i++) {
          var t0 = i / n, t1 = (i + 1) / n, xa = t0 * L, xb = t1 * L, ya = haut(t0), yb = haut(t1), l = Math.hypot(xb - xa, yb - ya), an = Math.atan2(yb - ya, xb - xa);
          var tb = new THREE.BoxGeometry(l + 0.04, 0.14, 2.4); tb.rotateZ(an); tb.translate((xa + xb) / 2, (ya + yb) / 2, 0); Pp.mettre('boisGris', uvMonde(tb));
          [-1, 1].forEach(function (s) {
            var pt = new THREE.BoxGeometry(l + 0.04, 0.42, 0.16); pt.rotateZ(an); pt.translate((xa + xb) / 2, (ya + yb) / 2 - 0.2, s * 1.28); Pp.mettre('blanc', pt);
            Pp.mettre('blanc', tube([xa, ya + 1.05, s * 1.3], [xb, yb + 1.05, s * 1.3], 0.035, 5));
            Pp.mettre('alu', tube([xa, ya + 0.5, s * 1.3], [xb, yb + 0.5, s * 1.3], 0.015, 4));
            if (i % 2 === 0) Pp.mettre('blanc', cyl(0.03, 0.03, 1.05, xa, ya, s * 1.3, 5));
          });
        }
        [0.36, 0.64].forEach(function (t) { var x = t * L; Pp.mettre('beton', boite(0.9, haut(t) - 0.3, 2.0, x, -0.2, 0)); Pp.mettre('beton', boite(1.3, 0.25, 2.4, x, -0.2, 0)); });
      })();
      // L'établissement des exposants, c'est désormais le parc : sa bulle, son halo, sa vue et sa boîte de clic (la vieille halle reste en décor)
      var bh = bat('hall'), cx = PARC.x - 3.1, cz = PARC.z + 0.7, vieux = proxies.filter(function (p) { return p.userData.bat === 'hall'; })[0];
      if (vieux) { sc.remove(vieux); vieux.geometry.dispose(); proxies.splice(proxies.indexOf(vieux), 1); }
      var px = new THREE.Mesh(new THREE.BoxGeometry(44.4, 9.6, 50), new THREE.MeshBasicMaterial()); px.position.set(cx, 4.8, cz); px.visible = false; px.userData.bat = 'hall'; px.userData.y0 = 4.8; sc.add(px); proxies.push(px);
      bh.hx = cx; bh.hz = cz; bh.hs = 46; bh.haut = 10.4; bh.vue = -1.45;
    });
    LD.faire(sc);

    // ---------------------------------------------------------------- Au loin (simples, sans ombres) : le bourg voisin au sud et le village du nord le long de la route,
    // le clocher et la tour du château sur la Côtière, les mas du plateau, les hameaux de l'autre rive
    var LH = new Lot();
    function maisonLoin(x, z, ry, o) { maison(new Pen(LH, mat4(x, alt(x, z), z, ry)), Object.assign({ w: entre(10, 16), d: entre(7.5, 9.5), H: rnd() < 0.65 ? 6.2 : 3.8, r: 1.1, mur: choix(['crepiBeige', 'crepiOcre', 'crepiSable', 'pise', 'crepiGris']), toit: choix(['tuileP', 'tuileP2', 'meca']), gouttiere: false, chevrons: false, soub: 0.4, soubMat: 'pierre' }, o || {})); }
    [[178, 335], [-335, -178]].forEach(function (b) {
      for (var z = b[0]; z < b[1]; z += entre(14, 24)) [-1, 1].forEach(function (s) { if (rnd() < 0.8) { var xr = rueX(z) + s * entre(9, 14), pg = rnd() < 0.25; maisonLoin(xr, z, pg ? 0 : PI / 2); if (rnd() < 0.45) arbre(choix(['noyer', 'fruitier', 'fruitierRose', 'noyer']), xr + s * 11, z + entre(-4, 4), 0.95); } });
    });
    (function () {
      var ze = 258, xe = rueX(ze) - 16, Pe2 = new Pen(LH, mat4(xe, alt(xe, ze), ze, 0));
      maison(Pe2, { w: 14, d: 8, H: 7, r: 2.4, mur: 'crepiBeige', soub: 0.6, soubMat: 'pierre', toit: 'tuileP', gouttiere: false, chevrons: false });
      Pe2.mettre('pierre', boite(4, 15, 4, -9, 0, 0)); var py2 = new THREE.ConeGeometry(3.2, 5.5, 4, 1); py2.rotateY(PI / 4); py2.translate(-9, 17.75, 0); Pe2.mettre('tuileP', uvEch(py2, 12, 5));
      var zt = 272, xt = coteA(zt) - 22, Pt2 = new Pen(LH, mat4(xt, alt(xt, zt), zt, 0.3));
      Pt2.mettre('pierreSombre', boite(6, 16, 6, 0, -3, 0)); [[-2, 13.5, 2], [1.5, 13.2, 1.6], [2.4, 12.6, 1.2]].forEach(function (c) { Pt2.mettre('pierreSombre', boite(c[2], c[1] - 13, c[2], c[0], 13, 2.4)); });
    })();
    [[-232, -160, 0.1], [-262, 42, -0.2], [-224, 205, 0.3], [-336, -34, 0], [-305, 148, 0.4], [372, -128, 0.2], [336, 168, -0.3], [418, 30, 0]].forEach(function (m) {
      for (var k = 0; k < 3; k++) { var x = m[0] + entre(-12, 12), z = m[1] + entre(-10, 10); maisonLoin(x, z, m[2] + (k % 2) * PI / 2, k ? { mur: 'pise2', toit: 'meca', H: 5.6 } : {}); }
      arbre('noyer', m[0] + 16, m[1] + 6, 1); arbre('chene', m[0] - 15, m[1] - 8, 1.1);
    });
    LH.faire(sc, false);

    // ---------------------------------------------------------------- La marguerite du rond-point : bordure de pierre, pelouse bombée, massif fleuri, marguerite sculptée
    (function () {
      var L = new Lot(), P = new Pen(L), g = new THREE.Group();
      P.mettre('pierre', new THREE.LatheGeometry([[5.2, 0], [5.55, 0], [5.55, 0.2], [5.25, 0.24], [5.2, 0.24]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 48));
      var dome = new THREE.SphereGeometry(5.25, 40, 8, 0, TAU, 0, 0.32), kd = 0.55 / (5.25 * (1 - Math.cos(0.32))); dome.scale(1, kd, 1); dome.translate(0, 0.2 - 5.25 * Math.cos(0.32) * kd, 0); P.mettre('herbe', dome);
      for (var kb = 0; kb < 70; kb++) { var ab = kb / 70 * TAU + rnd() * 0.04; P.mettre(kb % 4 ? 'galetBlanc' : 'pierre', boule(0.17 + rnd() * 0.07, Math.cos(ab) * 3.4, 0.52, Math.sin(ab) * 3.4, 1.25, 0.6, 1, 1)); }
      for (var k = 0; k < 16; k++) { var a = k / 16 * TAU; P.mettre('pierre', boule(0.28 + rnd() * 0.12, Math.cos(a) * 1.9, 0.62, Math.sin(a) * 1.9, 1.2, 0.6, 1, 1)); }
      L.faire(g);
      // Massif : lavandes, sauges, cosmos et marguerites (instanciés)
      var fleurs = [], tons = ['#9C7BC4', '#B38FD6', '#F4F1EA', '#F2C94C', '#E77FA2', '#D24D57', '#FFFFFF'];
      for (k = 0; k < 520; k++) { var r = 3.75 + rnd() * 1.3, a2 = rnd() * TAU; fleurs.push([Math.cos(a2) * r, 0.42 + (5.2 - r) * 0.06, Math.sin(a2) * r, tons[k % tons.length], 0.12 + rnd() * 0.08]); }
      for (k = 0; k < 340; k++) { var r2 = 0.6 + rnd() * 2.4, a3 = rnd() * TAU; if (r2 > 1.6 && r2 < 2.2) continue; fleurs.push([Math.cos(a3) * r2, 0.68 + (2.6 - r2) * 0.05, Math.sin(a3) * r2, '#FBFAF4', 0.14 + rnd() * 0.06, true]); }
      var gf = new THREE.IcosahedronGeometry(1, 0); gf.scale(1, 0.55, 1);
      var im = new THREE.InstancedMesh(gf, new THREE.MeshStandardMaterial({ roughness: 0.7 }), fleurs.length), mm = new THREE.Matrix4(), cc = new THREE.Color();
      var ic = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), MAT.coeur, fleurs.length);
      fleurs.forEach(function (f, i) { mm.compose(new THREE.Vector3(f[0], f[1], f[2]), new THREE.Quaternion(), new THREE.Vector3(f[4], f[4], f[4])); im.setMatrixAt(i, mm); im.setColorAt(i, cc.set(f[3])); mm.compose(new THREE.Vector3(f[0], f[1] + f[4] * 0.45, f[2]), new THREE.Quaternion(), f[5] ? new THREE.Vector3(f[4] * 0.38, 0.04, f[4] * 0.38) : new THREE.Vector3(0, 0, 0)); ic.setMatrixAt(i, mm); });
      im.castShadow = true; im.receiveShadow = true; g.add(im); g.add(ic);
      // La marguerite sculptée : tige courbe, deux feuilles, cœur bombé et vingt et un pétales creusés
      var tc = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(0.25, 2.0, 0.1), new THREE.Vector3(0.1, 3.6, 0.15), new THREE.Vector3(-0.15, 4.8, 0.3)]);
      var tige = new THREE.Mesh(new THREE.TubeGeometry(tc, 24, 0.16, 10), MAT.tige); tige.castShadow = true; g.add(tige);
      [[1, 1.7, 0.3], [-1, 2.6, -0.4]].forEach(function (f) {
        var fs = new THREE.Shape(); fs.moveTo(0, 0); fs.quadraticCurveTo(0.55, 0.35, 1.5, 0.05); fs.quadraticCurveTo(0.6, -0.25, 0, 0);
        var fg = new THREE.ShapeGeometry(fs, 10), p = fg.attributes.position; for (var i = 0; i < p.count; i++) p.setZ(i, -Math.pow(p.getX(i), 2) * 0.12); fg.computeVertexNormals();
        var fm = new THREE.Mesh(fg, MAT.palme); fm.position.set(0.15, f[1], 0.05); fm.rotation.set(0.2, f[2] + (f[0] < 0 ? PI : 0), f[0] * 0.5); fm.castShadow = true; g.add(fm);
      });
      var tete = new THREE.Group();
      var coeur = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 12), MAT.coeur); coeur.scale.set(1, 0.42, 1); coeur.castShadow = true; tete.add(coeur);
      var grains2 = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: '#D99A1E', roughness: 0.8 }), 90);
      for (k = 0; k < 90; k++) { var ra = Math.sqrt(k / 90) * 0.55, aa = k * 2.39996; mm.compose(new THREE.Vector3(Math.cos(aa) * ra, 0.25 - ra * ra * 0.5, Math.sin(aa) * ra), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); grains2.setMatrixAt(k, mm); }
      tete.add(grains2);
      var ps = new THREE.Shape(); ps.moveTo(0, -0.17); ps.quadraticCurveTo(1.0, -0.3, 1.75, -0.08); ps.quadraticCurveTo(1.92, 0, 1.75, 0.08); ps.quadraticCurveTo(1.0, 0.3, 0, 0.17); ps.lineTo(0, -0.17);
      var pg = new THREE.ShapeGeometry(ps, 12); pg.rotateX(-PI / 2); var pp = pg.attributes.position;
      for (var i2 = 0; i2 < pp.count; i2++) { var px2 = pp.getX(i2), pz2 = pp.getZ(i2); pp.setY(i2, Math.sin(px2 / 1.8 * PI) * 0.12 + px2 * px2 * 0.05 - Math.abs(pz2) * 0.25); }
      pg.computeVertexNormals();
      var pet = new THREE.InstancedMesh(pg, MAT.petale, 21);
      for (k = 0; k < 21; k++) { var ap = k / 21 * TAU, q2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.04 * Math.sin(k * 3), -ap, 0.12 + 0.05 * Math.sin(k * 1.7), 'YXZ')); mm.compose(new THREE.Vector3(Math.cos(ap) * 0.45, 0.02, Math.sin(ap) * 0.45), q2, new THREE.Vector3(1 + 0.08 * Math.sin(k * 2.3), 1, 1)); pet.setMatrixAt(k, mm); }
      pet.castShadow = true; tete.add(pet);
      tete.position.set(-0.15, 4.95, 0.3); tete.rotation.set(0.3, 0, 0.3); tete.scale.setScalar(1.2); g.add(tete);
      ANIM.push(function (t) { tete.rotation.z = 0.3 + Math.sin(t * 0.6) * 0.035; tete.rotation.x = 0.3 + Math.sin(t * 0.45 + 1) * 0.03; });
      sc.add(g);
    })();

    // ---------------------------------------------------------------- L'eau : l'Ain large et vert, le ruisseau qui descend de la Côtière, l'étang du plateau, nénuphars et roseaux
    (function () {
      function ruban(pts, larg, yf, vari) {
        var pos = [], uv = [], idx = [], dist = 0;
        for (var i = 0; i < pts.length; i++) {
          var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l;
          if (i) dist += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          var w2 = larg / 2 * (vari ? 0.9 + 0.2 * Math.sin(i * 0.7) : 1), xa = pts[i][0] + nx * w2, za = pts[i][1] + nz * w2, xb = pts[i][0] - nx * w2, zb = pts[i][1] - nz * w2;
          pos.push(xa, yf(xa, za), za, xb, yf(xb, zb), zb); uv.push(-w2 / 6, dist / 6, w2 / 6, dist / 6);
          if (i) { var k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
        }
        var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
        var nn = g.attributes.normal; for (var j = 0; j < nn.count; j++) nn.setXYZ(j, 0, 1, 0);
        return g;
      }
      // L'Ain, jusqu'au bout de la plaine
      var ainP = []; for (var z = -R_LOIN + 40; z <= R_LOIN - 40; z += 3) ainP.push([ainX(z), z]);
      var ta = T.eau.clone(); ta.needsUpdate = true; var ma = eauMat.clone(); ma.normalMap = ta; ma.color.set('#4D8E8B'); ma.side = THREE.DoubleSide; ma.normalScale = new THREE.Vector2(0.35, 0.35); EAUX.push({ t: ta, v: 0.2 });
      var ain = new THREE.Mesh(ruban(ainP, 2 * AIN_L - 1.0, function () { return 0.06; }, false), ma); ain.receiveShadow = true; sc.add(ain);
      // Le ruisseau
      var tb = T.eau.clone(); tb.needsUpdate = true; var mb = eauMat.clone(); mb.normalMap = tb; mb.side = THREE.DoubleSide; EAUX.push({ t: tb, v: 0.18 });
      var rui = new THREE.Mesh(ruban(RUI_L, 2.5, function (x, z) { return alt(x, z) + 0.07; }, true), mb); rui.receiveShadow = true; sc.add(rui);
      // L'étang du plateau
      var sh = new THREE.Shape(); ETANG_PTS.forEach(function (p, i) { if (i) sh.lineTo(p[0], -p[1]); else sh.moveTo(p[0], -p[1]); });
      var eg = new THREE.ShapeGeometry(sh, 4); eg.rotateX(-PI / 2); var up = eg.attributes.uv, pq = eg.attributes.position; for (var i = 0; i < up.count; i++) up.setXY(i, pq.getX(i) / 6, pq.getZ(i) / 6); eg.translate(0, EY + 0.07, 0);
      var te = T.eau.clone(); te.needsUpdate = true; var me = eauMat.clone(); me.normalMap = te; me.color.set('#3A625E'); me.side = THREE.DoubleSide; EAUX.push({ t: te, v: 0.02 });
      var et = new THREE.Mesh(eg, me); et.receiveShadow = true; sc.add(et);
      var nen = [], mm = new THREE.Matrix4();
      for (var k = 0; k < 34; k++) { var a = rnd() * TAU, r = ETANG.r * (0.45 + rnd() * 0.4); nen.push([ETANG.x + Math.cos(a) * r, ETANG.z + Math.sin(a) * r * 0.8]); }
      var ng = new THREE.CircleGeometry(0.42, 10, 0.4, TAU - 0.5); ng.rotateX(-PI / 2);
      var nm = new THREE.InstancedMesh(ng, new THREE.MeshStandardMaterial({ color: '#4E7A3A', roughness: 0.6 }), nen.length);
      nen.forEach(function (p, i) { var s = 0.7 + rnd() * 0.7; mm.compose(new THREE.Vector3(p[0], EY + 0.09, p[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * TAU, 0)), new THREE.Vector3(s, 1, s)); nm.setMatrixAt(i, mm); }); sc.add(nm);
      var fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshStandardMaterial({ color: '#F6E6EE', roughness: 0.6 }), 10);
      for (k = 0; k < 10; k++) { mm.makeTranslation(nen[k][0] + 0.1, EY + 0.16, nen[k][1]); fl.setMatrixAt(k, mm); } sc.add(fl);
      // Roseaux : autour de l'étang, le long du ruisseau, au bord des grèves
      var ro = [], rg = new THREE.BufferGeometry(), rp = [];
      for (var b = 0; b < 7; b++) { var a2 = b / 7 * TAU + rnd() * 0.3, hh = 1.4 + rnd() * 0.8, lx = Math.cos(a2) * 0.25, lz = Math.sin(a2) * 0.25; rp.push(-0.03, 0, 0, 0.03, 0, 0, lx * 1.6, hh, lz * 1.6, 0, 0, -0.03, 0, 0, 0.03, lx * 1.6, hh, lz * 1.6); }
      rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.computeVertexNormals();
      anneauEtang(0.4).forEach(function (p) { if (rnd() < 0.75) ro.push([p[0] + entre(-0.8, 0.8), p[1] + entre(-0.8, 0.8)]); });
      RUI_L.forEach(function (p, i) { if (i % 3 === 0 && rnd() < 0.45 && Math.hypot(p[0], p[1]) < R_SOL - 10 && !auJardin(p[0], p[1], 1) && Math.hypot(p[0] - (pontG ? pontG.x : 0), p[1] - (pontG ? pontG.z : 0)) > 6) { var q = decale([RUI_L[Math.max(0, i - 1)], p, RUI_L[Math.min(RUI_L.length - 1, i + 1)]], (rnd() < 0.5 ? -1 : 1) * 1.7)[1]; ro.push(q); } });
      for (k = 0; k < 40; k++) { var zr = entre(-110, 110), xr = ainX(zr) + (rnd() < 0.5 ? -1 : 1) * (AIN_L - 0.2); if (Math.hypot(xr, zr) < R_SOL - 6) ro.push([xr, zr]); }
      var rm = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ color: '#7E9A4A', roughness: 0.8, side: THREE.DoubleSide }), ro.length);
      ro.forEach(function (p, i) { var s = 0.7 + rnd() * 0.6; mm.compose(new THREE.Vector3(p[0], alt(p[0], p[1]), p[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * TAU, 0)), new THREE.Vector3(s, s, s)); rm.setMatrixAt(i, mm); });
      rm.castShadow = true; sc.add(rm);
      // Ponton de pêche sur l'étang
      var L = new Lot(), P = new Pen(L, mat4(ETANG.x + 10.5, EY, ETANG.z - 4, 0.9));
      P.mettre('boisBrut', boite(1.4, 0.1, 5, 0, 0.35, 0)); [[-0.6, -2.3], [0.6, -2.3], [-0.6, 0], [0.6, 0], [-0.6, 2.3], [0.6, 2.3]].forEach(function (c) { P.mettre('poutre', boite(0.12, 0.6, 0.12, c[0], -0.2, c[1])); });
      L.faire(sc);
      GENS.push({ P: P, lx: 0, lz: -2.1, lry: PI });
    })();

    // ---------------------------------------------------------------- Le sol : proche (peint finement) et lointain (la plaine à perte de vue), tous deux levés sur la Côtière
    // La clairière du parc Ainterexpo et le passage de la passerelle : leurs arbres s'effacent (réduits à rien, jamais retirés des listes,
    // pour que les autres gardent leur forme), puis le parc reçoit ses propres arbres, ajoutés en fin de liste. Seulement des essences déjà
    // nombreuses (plus de 8, donc deux modèles quoi qu'il arrive) : le nombre de modèles d'une essence, et le tirage qui les dessine, ne bougent pas
    Object.keys(ARBRES).forEach(function (k) { ARBRES[k].forEach(function (a) { if (auParc(a.x, a.z, 1.5)) a.s = 0.001; }); });
    tirageParc(function () {
      [[130.5, -19.5], [143.5, -19.5], [126.5, -8], [126.5, -1], [179, -12], [179, -2], [168, 37.5], [175, 30], [129, 37], [136, 37.5], [148, -22.5], [160, -22.5]].forEach(function (p, i) { arbre(i < 4 ? 'noyer' : i < 8 ? 'foretC' : 'chene', p[0], p[1], i < 4 ? 0.66 : 0.8); });
    });
    // Ombre douce sous les arbres, peinte sur le sol proche
    var RAYON_OMBRE = { platane: 4.2, chene: 4.4, noyer: 4, peuplier: 1.8, fruitier: 2.2, fruitierRose: 2.2, saule: 3.6, cypres: 1.2, cedre: 4, buisson: 1.4, aubepine: 1.4, foret: 3.4, foretC: 3.0, pin: 4.2, cypresIt: 1.0, hibiscus: 1.0, laurier: 1.1 };
    Object.keys(ARBRES).forEach(function (k) { var rr = RAYON_OMBRE[k] || 2; ARBRES[k].forEach(function (a) { if (Math.hypot(a.x, a.z) < R_SOL) tache(sx, a.x, a.z, rr * a.s, '35,45,20', 0.28); }); });
    sx.setTransform(1, 0, 0, 1, 0, 0);
    for (var gr = 0; gr < 90000; gr++) { sx.fillStyle = gr % 3 ? 'rgba(40,40,20,.08)' : 'rgba(255,255,230,.07)'; sx.fillRect(rnd() * TPX, rnd() * TPX, 1, 1); }
    var solTex = texture(solC); solTex.wrapS = solTex.wrapT = THREE.ClampToEdgeWrapping;
    var loinC = toile(1024), lc = loinC.getContext('2d'), KL = 1024 / (2 * R_LOIN);
    lc.setTransform(KL, 0, 0, KL, R_LOIN * KL, R_LOIN * KL);
    lc.fillStyle = '#7FA556'; lc.fillRect(-R_LOIN, -R_LOIN, 2 * R_LOIN, 2 * R_LOIN);
    CELLS.forEach(function (ch) { peindreChamp(lc, ch, false); });
    HAIES.forEach(function (e) { trace(lc, [e.a, e.b]); lc.strokeStyle = 'rgba(62,92,44,.9)'; lc.lineWidth = 3.6; lc.stroke(); });
    // Au loin aussi : la Côtière boisée, la forêt alluviale, l'Ain et ses grèves, quelques étangs de la Dombes sur le plateau
    sousBois(lc, function (z) { return coteA(z) + 2; }, function (z) { return coteA(z) - LARG_COT - 2; }, -R_LOIN, R_LOIN, 900, false);
    sousBois(lc, function (z) { return cO(z) - 20 - 5 * vn(z * 0.05, 2.7); }, cO, -R_LOIN, R_LOIN, 500, false);
    sousBois(lc, cE, function (z) { return cE(z) + 150; }, -R_LOIN, R_LOIN, 700, false);
    greves(lc, -R_LOIN, R_LOIN, false);
    [[-260, -120, 22, 14], [-330, 60, 30, 18], [-420, -260, 26, 16], [-470, 180, 34, 20], [-250, 300, 20, 13]].forEach(function (e) {
      lc.save(); lc.translate(e[0], e[1]); lc.rotate(0.3); lc.fillStyle = '#6E8148'; lc.beginPath(); lc.ellipse(0, 0, e[2] + 4, e[3] + 4, 0, 0, TAU); lc.fill();
      lc.fillStyle = '#5B7F84'; lc.beginPath(); lc.ellipse(0, 0, e[2], e[3], 0, 0, TAU); lc.fill(); lc.restore();
    });
    CH_F.forEach(function (p) { trace(lc, p); lc.strokeStyle = '#BCA27E'; lc.lineWidth = 3; lc.stroke(); });
    trace(lc, RUI_L); lc.strokeStyle = '#4E7E6A'; lc.lineWidth = 3; lc.stroke();
    [[RUE_F, 5.5], [COTE_F, 4.5]].forEach(function (r) { trace(lc, r[0]); lc.strokeStyle = '#6F6E69'; lc.lineWidth = r[1]; lc.stroke(); });
    var loinTex = texture(loinC); loinTex.wrapS = loinTex.wrapT = THREE.ClampToEdgeWrapping;
    function matSol(tex, rayon, bord) {
      var m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96 });
      m.onBeforeCompile = function (s) {
        s.uniforms.uGrain = { value: T.grain }; s.uniforms.uR = { value: rayon };
        s.vertexShader = 'varying vec3 vMonde;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMonde = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        s.fragmentShader = 'uniform sampler2D uGrain;\nuniform float uR;\nvarying vec3 vMonde;\n' + s.fragmentShader
          .replace('#include <map_fragment>', '#include <map_fragment>\nfloat grn = texture2D(uGrain, vMonde.xz * 0.31).r * 0.55 + texture2D(uGrain, vMonde.xz * 0.047).r * 0.45;\ndiffuseColor.rgb *= 0.78 + 0.44 * grn;')
          .replace('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\n' + (bord ? 'gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(uR * 0.7, uR * 0.98, length(vMonde.xz)));' : '') + '\n#endif');
      };
      m.customProgramCacheKey = function () { return 'sol' + (bord ? 'b' : 'a'); };
      return m;
    }
    // Une grille polaire (anneau r0 à r1, resserrée vers l'intérieur), coordonnées de texture d'un disque de rayon R, levée selon le relief
    function disque(r0, r1, nT, nR, ex, R, dy) {
      var pos = [], uv = [], idx = [], i, j;
      for (j = 0; j <= nR; j++) {
        var r = r0 + (r1 - r0) * Math.pow(j / nR, ex);
        for (i = 0; i <= nT; i++) { var a = i / nT * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, alt(x, z) + dy, z); uv.push((x / R + 1) / 2, (-z / R + 1) / 2); }
      }
      for (j = 0; j < nR; j++) for (i = 0; i < nT; i++) { var a0 = j * (nT + 1) + i, b0 = a0 + nT + 1; idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); }
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      return g;
    }
    var sol = new THREE.Mesh(disque(0, R_SOL, leger ? 200 : 260, leger ? 72 : 100, 1, R_SOL, 0), matSol(solTex, R_SOL, false)); sol.receiveShadow = true; sc.add(sol);
    var loin = new THREE.Mesh(disque(R_SOL - 0.6, R_LOIN, 200, 48, 1.8, R_LOIN, -0.04), matSol(loinTex, R_LOIN, true)); loin.receiveShadow = true; sc.add(loin);
    // Le sol du parc Ainterexpo, posé sur les deux : pelouse de la clairière, trottoirs, parvis dallé, allée de la passerelle, parking
    // et ses places, route qui s'en va au nord ; ses bords se fondent dans le sous-bois
    tirageParc(function () {
      var w = PARC.x1 - PARC.x0, d = PARC.z1 - PARC.z0, K = 8, c = toile(w * K, d * K), x = c.getContext('2d');
      function rect(x0, z0, x1, z1, col) { x.fillStyle = col; x.fillRect(PARC.x + x0, PARC.z + z0, x1 - x0, z1 - z0); }
      x.setTransform(K, 0, 0, K, -PARC.x0 * K, -PARC.z0 * K);
      x.fillStyle = '#86B356'; x.fillRect(PARC.x0, PARC.z0, w, d);
      for (var k = 0; k < 220; k++) tache(x, entre(PARC.x0, PARC.x1), entre(PARC.z0, PARC.z1), entre(2, 6), choix(['150,184,90', '110,150,64', '124,160,70']), 0.3);
      rect(-21, -38, -16, -24, '#6E6D68');
      rect(-27.5, -24.5, -11.3, -7.5, '#6E6D68');
      x.fillStyle = '#F4F1EA';
      for (var zr = -23.5; zr <= -8.4; zr += 2.5) { rect(-27, zr - 0.05, -22, zr + 0.05, '#F4F1EA'); rect(-17.1, zr - 0.05, -12.1, zr + 0.05, '#F4F1EA'); }
      rect(-28, -7.5, -17.4, 4.6, '#DCD6C9');
      for (var gx = -28; gx < -17.4; gx += 1.2) rect(gx, -7.5, gx + 0.04, 4.6, 'rgba(120,110,95,.35)');
      for (var gz = -7.5; gz < 4.6; gz += 1.2) rect(-28, gz, -17.4, gz + 0.04, 'rgba(120,110,95,.35)');
      rect(-31.5, 4.6, -26.2, 16.5, '#DCD6C9');
      [[-11.3, -24.3, 17.0, -4.1], [-25.3, 4.1, 2.9, 24.3], [-17.4, -4.1, 19.1, 25.7]].forEach(function (b) { rect(b[0] - 1.4, b[1] - 1.4, b[2] + 1.4, b[3] + 1.4, '#CFCAC0'); });
      [[-24, -6], [-24, 3.6], [-19, -6.6]].forEach(function (p, i) { for (var f = 0; f < 26; f++) { x.fillStyle = ['#E87CA0', '#F2D649', '#B48ACB', '#F6F3EA'][(f + i) % 4]; x.fillRect(PARC.x + p[0] + entre(-1.4, 1.4), PARC.z + p[1] + entre(-0.6, 0.6), 0.22, 0.22); } });
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-in';
      var fx = x.createLinearGradient(0, 0, c.width, 0); fx.addColorStop(0, 'rgba(0,0,0,0)'); fx.addColorStop(4 / w, 'rgba(0,0,0,1)'); fx.addColorStop(1 - 6 / w, 'rgba(0,0,0,1)'); fx.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = fx; x.fillRect(0, 0, c.width, c.height);
      var fz = x.createLinearGradient(0, 0, 0, c.height); fz.addColorStop(0, 'rgba(0,0,0,0)'); fz.addColorStop(6 / d, 'rgba(0,0,0,1)'); fz.addColorStop(1 - 6 / d, 'rgba(0,0,0,1)'); fz.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = fz; x.fillRect(0, 0, c.width, c.height);
      var tp = texture(c); tp.wrapS = tp.wrapT = THREE.ClampToEdgeWrapping;
      var mp = matSol(tp, R_SOL, false); mp.transparent = true; mp.depthWrite = false; mp.polygonOffset = true; mp.polygonOffsetFactor = -2; mp.polygonOffsetUnits = -2;
      var gp = new THREE.PlaneGeometry(w, d); gp.rotateX(-PI / 2); gp.translate(PARC.x0 + w / 2, 0.05, PARC.z0 + d / 2);
      var sp = new THREE.Mesh(gp, mp); sp.receiveShadow = true; sp.renderOrder = 2; sc.add(sp);
    });
    // Les arbres du lointain : haies bocagères, bosquets, peupliers, et les bois de la Côtière et de la rivière
    var LOIN = [];
    HAIES.forEach(function (e) {
      if (e.r < R_SOL - 2 || e.r > 480) return;
      var l = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), n = Math.floor(l / 7);
      for (var t = 0; t < n; t++) if (rnd() < 0.5) { var u = (t + 0.5) / n, x = e.a[0] + (e.b[0] - e.a[0]) * u + entre(-1, 1), z = e.a[1] + (e.b[1] - e.a[1]) * u + entre(-1, 1); LOIN.push([x, z, rnd() < 0.18 ? 1 : 0, 0.8 + rnd() * 0.6, alt(x, z)]); }
    });
    CELLS.forEach(function (c) { if (c.rr < R_SOL + 10 || c.rr > 480 || (c.type !== 'pre' && c.type !== 'jachere') || rnd() < 0.5) return; for (var k = 0; k < 7; k++) { var x = c.cx + entre(-10, 10), z = c.cz + entre(-10, 10); if (dedans(c.q, x, z, 2)) LOIN.push([x, z, 0, 0.8 + rnd() * 0.5, alt(x, z)]); } });
    for (var zl = -470; zl < 470; zl += 7.5) {
      var cz0 = coteA(zl), ao = cO(zl), ae = cE(zl);
      for (var kl = 0; kl < 5; kl++) {
        var xc0 = cz0 + 1 - rnd() * (LARG_COT + 2), zc0 = zl + entre(-3, 3); if (Math.hypot(xc0, zc0) > R_SOL + 4) LOIN.push([xc0, zc0, 0, 0.9 + rnd() * 0.4, alt(xc0, zc0)]);
        var xa0 = ao - rnd() * 22, za0 = zl + entre(-3, 3); if (Math.hypot(xa0, za0) > R_SOL + 4) LOIN.push([xa0, za0, rnd() < 0.3 ? 1 : 0, 0.85 + rnd() * 0.4, 0]);
        var xb0 = ae + rnd() * 90, zb0 = zl + entre(-3, 3); if (Math.hypot(xb0, zb0) > R_SOL + 4 && rnd() < 0.7) LOIN.push([xb0, zb0, rnd() < 0.25 ? 1 : 0, 0.85 + rnd() * 0.4, 0]);
      }
    }
    if (LOIN.length > (leger ? 700 : 1600)) { for (var kx = LOIN.length - 1; kx > 0; kx--) { var jx2 = Math.floor(rnd() * (kx + 1)), tmp = LOIN[kx]; LOIN[kx] = LOIN[jx2]; LOIN[jx2] = tmp; } LOIN.length = leger ? 700 : 1600; }
    LOIN.forEach(function (a) { if (auParc(a[0], a[1], 3)) a[3] = 0.001; });

    // ---------------------------------------------------------------- Arbres et haies : instanciés, avec un peu de vent dans les feuilles
    var feuilleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
    feuilleMat.onBeforeCompile = function (s) {
      s.uniforms.uTemps = U.temps;
      s.vertexShader = 'uniform float uTemps;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec3 wo = instanceMatrix[3].xyz;\nfloat hh = max(0.0, position.y - 1.5);\ntransformed.x += sin(uTemps * 1.3 + wo.x * 0.21 + wo.z * 0.17) * 0.018 * hh;\ntransformed.z += cos(uTemps * 1.1 + wo.z * 0.23 + wo.x * 0.11) * 0.014 * hh;\n#endif');
    };
    feuilleMat.customProgramCacheKey = function () { return 'feuille'; };
    var troncMat = new THREE.MeshStandardMaterial({ map: T.ecorce, roughness: 0.9 }), tronc2Mat = new THREE.MeshStandardMaterial({ map: T.ecorce2, roughness: 0.95 });
    function couronne(blobs, det, c1, c2, mel) {
      var gs = blobs.map(function (b, bi) {
        var g = new THREE.IcosahedronGeometry(b[3], det), p = g.attributes.position, col = new Float32Array(p.count * 3), ca = new THREE.Color(c1), cb = new THREE.Color(c2), cm = mel ? new THREE.Color(mel) : null, c = new THREE.Color();
        for (var i = 0; i < p.count; i++) {
          var x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = n3(x * 1.7 + bi * 7.1 + b[0], y * 1.7 + b[1], z * 1.7 + b[2]), k = 1 + (n - 0.5) * 0.5;
          p.setXYZ(i, x * k, y * k * (b[4] || 1), z * k);
          var hy = clamp((y / b[3] + 1) / 2 * 0.75 + (b[1] - blobs[0][1]) * 0.04 + n * 0.3, 0, 1);
          c.copy(ca).lerp(cb, hy); if (cm && h2(i * 0.37 + bi, x + z) < 0.22) c.lerp(cm, 0.65);
          var sp = 0.86 + h2(i * 1.7, bi + y) * 0.24; col[i * 3] = c.r * sp; col[i * 3 + 1] = c.g * sp; col[i * 3 + 2] = c.b * sp;
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.translate(b[0], b[1], b[2]); g.computeVertexNormals(); return g;
      });
      return BGU.mergeGeometries(gs);
    }
    function nuageDe(n, cx, cy, cz, rx, ry, rz, r0, r1, sy) { var t = []; for (var i = 0; i < n; i++) { var a = rnd() * TAU, u = rnd() * 2 - 1, s = Math.sqrt(1 - u * u), k = Math.cbrt(0.35 + rnd() * 0.65); t.push([cx + Math.cos(a) * s * rx * k, cy + u * ry * k, cz + Math.sin(a) * s * rz * k, entre(r0, r1), sy || 1]); } t.sort(function (a, b) { return a[1] - b[1]; }); return t; }
    function troncGeo(h, r0, r1, branches, seg) {
      var gs = [new THREE.CylinderGeometry(r1, r0, h, seg || 9).translate(0, h / 2, 0)];
      for (var i = 0; i < branches; i++) { var a = i / branches * TAU + rnd(), l = h * 0.55, b = new THREE.CylinderGeometry(r1 * 0.45, r1 * 0.7, l, 6); b.translate(0, l / 2, 0); b.rotateZ(0.6); b.rotateY(a); b.translate(0, h * 0.82, 0); gs.push(b); }
      return BGU.mergeGeometries(gs.map(function (g) { return g.toNonIndexed(); }));
    }
    var DET = leger ? 1 : 2, ESP = {
      platane: function () { return { t: troncGeo(4.4, 0.42, 0.3, 3), tm: troncMat, c: couronne(nuageDe(11, 0, 7.6, 0, 3.6, 2.2, 3.6, 1.5, 2.3), DET, '#3F6A2C', '#8DB452', '#A7C766') }; },
      chene: function () { return { t: troncGeo(3.0, 0.5, 0.38, 4), tm: tronc2Mat, c: couronne(nuageDe(10, 0, 6.4, 0, 4.0, 2.4, 4.0, 1.6, 2.5), DET, '#36592A', '#7DA046', '#5E7F36') }; },
      noyer: function () { return { t: troncGeo(2.6, 0.36, 0.26, 4), tm: tronc2Mat, c: couronne(nuageDe(8, 0, 5.4, 0, 3.7, 1.9, 3.7, 1.4, 2.1), DET, '#567A36', '#A3BF65') }; },
      peuplier: function () { var t = []; for (var i = 0; i < 9; i++) t.push([entre(-0.3, 0.3), 3 + i * 1.55, entre(-0.3, 0.3), 1.65 - Math.abs(i - 3) * 0.13, 1.2]); return { t: troncGeo(2.5, 0.28, 0.22, 0), tm: tronc2Mat, c: couronne(t, 1, '#3D5E2B', '#86A24C', '#9DB05A') }; },
      fruitier: function () { return { t: troncGeo(1.5, 0.17, 0.12, 3), tm: tronc2Mat, c: couronne(nuageDe(7, 0, 3.0, 0, 1.8, 1.0, 1.8, 0.8, 1.2), DET, '#8FA866', '#F7F1EE', '#E9D6DC') }; },
      fruitierRose: function () { return { t: troncGeo(1.5, 0.17, 0.12, 3), tm: tronc2Mat, c: couronne(nuageDe(7, 0, 3.0, 0, 1.8, 1.0, 1.8, 0.8, 1.2), DET, '#93A86A', '#F3C9D8', '#FBEFF3') }; },
      saule: function () { var t = nuageDe(8, 0, 4.4, 0, 2.6, 1.0, 2.6, 1.2, 1.7); for (var i = 0; i < 10; i++) { var a = i / 10 * TAU; t.push([Math.cos(a) * 3.2, 2.6, Math.sin(a) * 3.2, 0.9, 2.0]); } return { t: troncGeo(2.4, 0.4, 0.3, 3), tm: tronc2Mat, c: couronne(t, 1, '#6A8B45', '#B9CB7E') }; },
      cypres: function () { var t = []; for (var i = 0; i < 7; i++) t.push([0, 1.6 + i * 1.05, 0, 1.0 - i * 0.11, 1.35]); return { t: troncGeo(1.2, 0.18, 0.14, 0), tm: tronc2Mat, c: couronne(t, 1, '#263F25', '#4C6A3E') }; },
      cedre: function () { var t = []; for (var i = 0; i < 5; i++) { var rr = 4.2 - i * 0.8; for (var j = 0; j < 5; j++) { var a = j / 5 * TAU + i; t.push([Math.cos(a) * rr * 0.55, 3 + i * 1.9, Math.sin(a) * rr * 0.55, rr * 0.55, 0.38]); } } return { t: troncGeo(9, 0.5, 0.25, 0), tm: tronc2Mat, c: couronne(t, 1, '#2C4638', '#5E7E66') }; },
      buisson: function () { return { c: couronne(nuageDe(4, 0, 1.0, 0, 1.0, 0.4, 1.0, 0.75, 1.15, 0.85), 0, '#365529', '#7E9F48', '#5A7A35') }; },
      aubepine: function () { return { c: couronne(nuageDe(4, 0, 1.0, 0, 1.0, 0.4, 1.0, 0.75, 1.15, 0.85), 0, '#6E8A52', '#F3F0E6', '#FFFFFF') }; },
      foret: function () { return { t: troncGeo(3.6, 0.36, 0.26, 3), tm: tronc2Mat, c: couronne(nuageDe(7, 0, 7.4, 0, 3.0, 2.3, 3.0, 1.5, 2.2), leger ? 0 : 1, '#3E6A2E', '#97BC5A', '#B9D27E') }; },
      foretC: function () { return { t: troncGeo(3.4, 0.3, 0.22, 3), tm: tronc2Mat, c: couronne(nuageDe(7, 0, 7.0, 0, 2.6, 2.4, 2.6, 1.3, 2.0), leger ? 0 : 1, '#58843C', '#B6CF78', '#DCE6B4') }; },
      pin: function () {
        var t = troncGeo(7.2, 0.34, 0.24, 0, 7); t.rotateZ(0.08);
        var b = nuageDe(10, 0.5, 8.2, 0, 3.8, 0.5, 3.8, 1.5, 2.1, 0.42); b.push([0.5, 8.5, 0, 2.4, 0.45]);
        return { t: t, tm: tronc2Mat, c: couronne(b, DET, '#2C4A28', '#6F8E48', '#5E7A3C') };
      },
      cypresIt: function () { var t = []; for (var i = 0; i < 11; i++) t.push([0, 1.3 + i * 0.98, 0, 0.92 - Math.max(0, i - 3) * 0.085 - (i < 1 ? 0.15 : 0), 1.55]); return { t: troncGeo(1.0, 0.14, 0.11, 0), tm: tronc2Mat, c: couronne(t, 1, '#1F361E', '#4A663A') }; },
      hibiscus: function () { return { t: troncGeo(0.5, 0.06, 0.05, 2), tm: tronc2Mat, c: couronne(nuageDe(6, 0, 1.25, 0, 0.7, 0.45, 0.7, 0.45, 0.66), 1, '#2C5426', '#5C8C3C', '#D8457C') }; },
      laurier: function () { return { t: troncGeo(0.6, 0.07, 0.06, 3), tm: tronc2Mat, c: couronne(nuageDe(7, 0, 1.55, 0, 1.0, 0.65, 1.0, 0.55, 0.85), 1, '#3C6232', '#7C9C58', '#F08DB4') }; }
    };
    var mi = new THREE.Matrix4(), qi = new THREE.Quaternion(), vi = new THREE.Vector3(), si = new THREE.Vector3(), ci = new THREE.Color(), ei = new THREE.Euler();
    function planter(liste, pc, ombres) {
      var ic = new THREE.InstancedMesh(pc.c, feuilleMat, liste.length), it = pc.t ? new THREE.InstancedMesh(pc.t, pc.tm, liste.length) : null;
      liste.forEach(function (a, i) {
        qi.setFromEuler(ei.set(0, a.ry, 0)); si.set(a.s, a.s * a.t, a.s); vi.set(a.x, a.y || 0, a.z); mi.compose(vi, qi, si);
        ic.setMatrixAt(i, mi); if (it) it.setMatrixAt(i, mi);
        var k = 0.9 + h2(a.x, a.z) * 0.2; ic.setColorAt(i, ci.setRGB(k, k * (0.97 + h2(a.z, a.x) * 0.06), k * 0.95));
      });
      ic.castShadow = ombres; ic.receiveShadow = true; sc.add(ic);
      if (it) { it.castShadow = ombres; it.receiveShadow = true; sc.add(it); }
    }
    Object.keys(ARBRES).forEach(function (type) {
      var liste = ARBRES[type]; if (!liste.length) return;
      var nv = type === 'buisson' ? 3 : liste.length > 8 ? 2 : 1, parts = [];
      for (var v = 0; v < nv; v++) parts.push(ESP[type]());
      for (v = 0; v < nv; v++) {
        var sous = liste.filter(function (a, i) { return i % nv === v; });
        var pres = sous.filter(function (a) { return Math.hypot(a.x, a.z) < R_SOL + 10; }), loins = sous.filter(function (a) { return Math.hypot(a.x, a.z) >= R_SOL + 10; });
        if (pres.length) planter(pres, parts[v], true);
        if (loins.length) planter(loins, parts[v], false);
      }
    });
    (function () {
      var g0 = { t: troncGeo(2.6, 0.42, 0.32, 0, 5), tm: tronc2Mat, c: couronne(nuageDe(5, 0, 6.0, 0, 3.4, 1.8, 3.4, 2.0, 2.8), 0, '#3A5C2C', '#7E9F4A', '#5E7F36') };
      var tp = []; for (var i = 0; i < 6; i++) tp.push([0, 3.2 + i * 2.0, 0, 1.8 - Math.abs(i - 2) * 0.16, 1.3]);
      var g1 = { t: troncGeo(2.5, 0.3, 0.24, 0, 5), tm: tronc2Mat, c: couronne(tp, 0, '#3D5E2B', '#86A24C') };
      var l0 = [], l1 = [];
      LOIN.forEach(function (a) { (a[2] ? l1 : l0).push({ x: a[0], z: a[1], y: a[4] || 0, s: a[3], ry: rnd() * TAU, t: 0.9 + rnd() * 0.2 }); });
      if (l0.length) planter(l0, g0, false); if (l1.length) planter(l1, g1, false);
    })();
    // Touffes d'herbe et fleurs des champs : le gazon du village et les prés, vus de près
    (function () {
      var touffes = [], fleurs = [], n = leger ? 2600 : 6500, essais = 0;
      while (touffes.length < n && essais < n * 6) {
        essais++;
        var a = rnd() * TAU, r = 12 + Math.sqrt(rnd()) * 118, x = Math.cos(a) * r, z = Math.sin(a) * r, o = occ(x, z), zt = zone(x, z);
        if (zt === 'cote' || zt === 'foret' || zt === 'riv') continue;
        if (o === 0 || (o === 2 && rnd() < 0.5 && (function (t) { return t === 'pre' || t === 'jachere'; })(typeSol(x, z)))) {
          touffes.push([x, z]);
          if (rnd() < 0.28) fleurs.push([x + entre(-0.6, 0.6), z + entre(-0.6, 0.6)]);
        }
      }
      var gs = [];
      for (var i = 0; i < 5; i++) {
        var b = new THREE.BufferGeometry(), ang = i / 5 * TAU + rnd(), l = 0.22 + rnd() * 0.18, px = Math.cos(ang) * 0.06, pz = Math.sin(ang) * 0.06, tx = Math.cos(ang) * 0.16, tz = Math.sin(ang) * 0.16, ox = -Math.sin(ang) * 0.035, oz = Math.cos(ang) * 0.035;
        b.setAttribute('position', new THREE.Float32BufferAttribute([px - ox, 0, pz - oz, px + ox, 0, pz + oz, tx, l, tz], 3));
        b.setAttribute('color', new THREE.Float32BufferAttribute([0.24, 0.36, 0.14, 0.24, 0.36, 0.14, 0.62, 0.74, 0.34], 3));
        b.computeVertexNormals(); var nn = b.attributes.normal; for (var k = 0; k < 3; k++) nn.setXYZ(k, 0, 1, 0);
        gs.push(b);
      }
      var tg = BGU.mergeGeometries(gs), tm = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), touffes.length);
      touffes.forEach(function (p, i) { var s = 0.7 + rnd() * 0.8; mi.compose(vi.set(p[0], 0.02 + alt(p[0], p[1]), p[1]), qi.setFromEuler(ei.set(0, rnd() * TAU, 0)), si.set(s, s * (0.8 + rnd() * 0.5), s)); if (solDur(p[0], p[1])) mi.makeScale(0, 0, 0); tm.setMatrixAt(i, mi); });
      tm.receiveShadow = true; sc.add(tm);
      var fg = new THREE.IcosahedronGeometry(0.07, 0); fg.scale(1, 0.5, 1); fg.translate(0, 0.3, 0);
      var fm = new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ roughness: 0.7 }), Math.max(1, fleurs.length)), tons = ['#FFFFFF', '#F7F2E4', '#F2D24A', '#B48ACB', '#F4F1EA', '#E9A6BC'];
      fleurs.forEach(function (p, i) { var s = 0.8 + rnd() * 0.6; mi.compose(vi.set(p[0], alt(p[0], p[1]), p[1]), qi.identity(), si.set(s, s, s)); if (solDur(p[0], p[1])) mi.makeScale(0, 0, 0); fm.setMatrixAt(i, mi); fm.setColorAt(i, ci.set(tons[i % tons.length])); });
      fm.count = fleurs.length; sc.add(fm);
    })();
    // Légumes des jardins partagés
    (function () {
      var pts = [];
      LEGUMES.forEach(function (lg) { var P = lg[0]; for (var r = 0; r < 5; r++) { if (r === 2) continue; for (var k = 0; k < 8; k++) { var p = P.point(lg[1] - lg[3] / 2 + 0.3 + k * (lg[3] - 0.6) / 7, 0, lg[2] - lg[4] / 2 + 0.6 + r * (lg[4] - 1.2) / 4); pts.push([p.x, p.z, r]); } } });
      var g = new THREE.IcosahedronGeometry(0.22, 0); g.scale(1, 0.6, 1);
      var m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.8 }), Math.max(1, pts.length));
      pts.forEach(function (p, i) { mi.compose(vi.set(p[0], 0.12, p[1]), qi.identity(), si.set(1, 1, 1)); m.setMatrixAt(i, mi); m.setColorAt(i, ci.set(['#5E9A44', '#7FB04F', '#8FA8A0', '#6E9A3E', '#A7C25E'][p[2]])); });
      m.count = pts.length; m.castShadow = true; sc.add(m);
    })();

    // ---------------------------------------------------------------- La vie : promeneurs, gens du village, vaches, moutons, canards, poules, oiseaux, fumées, lucioles
    // Les gens : sept pièces instanciées (jambes, torse, bras, tête, cheveux), un pas qui balance
    var CORPS = {
      jg: new THREE.BoxGeometry(0.15, 0.84, 0.17).translate(0, -0.42, 0), jd: new THREE.BoxGeometry(0.15, 0.84, 0.17).translate(0, -0.42, 0),
      to: new THREE.CapsuleGeometry(0.21, 0.36, 4, 10).scale(1, 1, 0.68), bg: new THREE.BoxGeometry(0.1, 0.62, 0.11).translate(0, -0.31, 0), bd: new THREE.BoxGeometry(0.1, 0.62, 0.11).translate(0, -0.31, 0),
      te: new THREE.SphereGeometry(0.12, 12, 8), ch: new THREE.SphereGeometry(0.128, 12, 6, 0, TAU, 0, PI * 0.55)
    };
    var PIV = { jg: [-0.1, 0.86, 0], jd: [0.1, 0.86, 0], to: [0, 1.22, 0], bg: [-0.27, 1.5, 0], bd: [0.27, 1.5, 0], te: [0, 1.76, 0], ch: [0, 1.785, -0.012] }, PIVK = Object.keys(PIV);
    var HAUTS = ['#C9553D', '#3E6E8E', '#E3C36B', '#7E9A5E', '#F2EEE6', '#8C5B7A', '#D98E5A', '#4B5563', '#B6D2E0', '#E6A9B8'], BAS = ['#3B4A66', '#2F3A4A', '#8A7A62', '#4A4038', '#5D6B4D', '#2B2F36'];
    var PEAUX = ['#F1C7A1', '#D9A27A', '#B07A52', '#7A4E31', '#F3D2B6', '#E8B48E'], CHEVEUX = ['#2B2018', '#5A3A22', '#A87B4A', '#D9C49A', '#9A9A9A', '#1A1A1A', '#7A3E22'];
    var MAXG = GENS.length + 44, IM = {}, monde = new THREE.Matrix4(), loc = new THREE.Matrix4(), rot = new THREE.Matrix4();
    var matG = new THREE.MeshStandardMaterial({ roughness: 0.8 });
    PIVK.forEach(function (k) { IM[k] = new THREE.InstancedMesh(CORPS[k], matG, MAXG); IM[k].castShadow = true; IM[k].count = 0; IM[k].frustumCulled = false; sc.add(IM[k]); });
    function habiller(i) {
      var h = choix(HAUTS), b = choix(BAS), pe = choix(PEAUX), ch = choix(CHEVEUX);
      IM.jg.setColorAt(i, ci.set(b)); IM.jd.setColorAt(i, ci.set(b)); IM.to.setColorAt(i, ci.set(h)); IM.bg.setColorAt(i, ci.set(h)); IM.bd.setColorAt(i, ci.set(h)); IM.te.setColorAt(i, ci.set(pe)); IM.ch.setColorAt(i, ci.set(ch));
    }
    function poserGens(i, x, y, z, ry, pas, bras) {
      monde.compose(vi.set(x, y, z), qi.setFromEuler(ei.set(0, ry, 0)), si.set(1, 1, 1));
      var rebond = Math.abs(Math.sin(pas * 2)) * 0.02;
      PIVK.forEach(function (k) {
        var pv = PIV[k], br = bras == null ? pas : bras, ang = k === 'jg' ? pas : k === 'jd' ? -pas : k === 'bg' ? -br * 0.8 : k === 'bd' ? (bras == null ? br : -br) * 0.8 : 0;
        loc.makeTranslation(pv[0], pv[1] + (k === 'jg' || k === 'jd' ? 0 : rebond), pv[2]); rot.makeRotationX(ang);
        IM[k].setMatrixAt(i, mi.multiplyMatrices(monde, loc).multiply(rot));
      });
    }
    // Les gens des établissements et du décor, posés dans le repère de leur lieu
    var statiques = GENS.map(function (p) { var w = p.P.point(p.lx, 0, p.lz); return { x: w.x, y: w.y + (p.y || 0), z: w.z, ry: p.P.angle() + (p.lry || 0), joue: p.joue, ph: rnd() * 6 }; });
    var NS = statiques.length, foule = [];
    statiques.forEach(function (p, i) { habiller(i); poserGens(i, p.x, p.y, p.z, p.ry, 0, p.joue != null ? -0.9 : 0.05); });
    // Les chemins des promeneurs : le tour de la marguerite, les bords de la grand-rue, la route de la Côtière, le chemin des grèves, l'allée de la halle, la placette
    var CHEMINS_P = [
      { boucle: true, pts: (function () { var t = []; for (var k = 0; k <= 64; k++) { var a = k / 64 * TAU; t.push([Math.cos(a) * 9.9, Math.sin(a) * 9.9]); } return t; })() },
      { pts: decale(RUE_L.filter(function (q) { return q[1] < -12 && q[1] > -62; }), 2.8) }, { pts: decale(RUE_L.filter(function (q) { return q[1] > 12 && q[1] < 46; }), 2.8) },
      { pts: decale(COTE_L.filter(function (q) { return q[0] < -12 && q[0] > -48; }), -2.6) }, { pts: decale(GREVE_L.filter(function (q) { return q[0] > 12 && q[0] < 60; }), 2.4) },
      { pts: [versMonde('hall', -12, 0), versMonde('hall', 12, 0)] }, { pts: [[-20, 13.3], [-7.5, 13.3]] },
      { pts: decale(RUE_L.filter(function (q) { return q[1] > 62 && q[1] < 112; }), 2.8) }
    ];
    CHEMINS_P.forEach(function (c) { var l = 0; c.cum = [0]; for (var i = 1; i < c.pts.length; i++) { l += Math.hypot(c.pts[i][0] - c.pts[i - 1][0], c.pts[i][1] - c.pts[i - 1][1]); c.cum.push(l); } c.L = Math.max(0.1, l); });
    function surChemin(c, s) {
      if (c.boucle) s = ((s % c.L) + c.L) % c.L; else { var per = 2 * c.L; s = ((s % per) + per) % per; if (s > c.L) s = per - s; }
      var i = 1; while (i < c.cum.length - 1 && c.cum[i] < s) i++;
      var a = c.pts[i - 1], b = c.pts[i], t = (s - c.cum[i - 1]) / Math.max(1e-6, c.cum[i] - c.cum[i - 1]);
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])];
    }
    function peupler(nb) {
      foule = [];
      for (var i = 0; i < nb; i++) {
        var c = i < Math.ceil(nb * 0.3) ? 0 : 1 + (i % (CHEMINS_P.length - 1));
        foule.push({ c: CHEMINS_P[c], s: rnd() * CHEMINS_P[c].L, v: (1.0 + rnd() * 0.5) * (rnd() < 0.5 ? 1 : -1), ph: rnd() * 6, cote: entre(-0.7, 0.7) });
        habiller(NS + i);
      }
      PIVK.forEach(function (k) { IM[k].count = NS + nb; if (IM[k].instanceColor) IM[k].instanceColor.needsUpdate = true; });
    }
    PIVK.forEach(function (k) { IM[k].count = NS; IM[k].instanceMatrix.needsUpdate = true; if (IM[k].instanceColor) IM[k].instanceColor.needsUpdate = true; });
    ANIM.push(function (t, dt) {
      for (var i = 0; i < foule.length; i++) {
        var f = foule[i], ancien = f.s; f.s += f.v * dt;
        var p = surChemin(f.c, f.s), q = surChemin(f.c, ancien), dir = Math.atan2(p[0] - q[0], p[1] - q[1]);
        if (!isFinite(dir) || (p[0] === q[0] && p[1] === q[1])) dir = p[2];
        poserGens(NS + i, p[0] + Math.cos(p[2]) * f.cote, 0, p[1] - Math.sin(p[2]) * f.cote, dir, Math.sin(t * 5.2 * Math.abs(f.v) + f.ph) * 0.5);
      }
      for (var j = 0; j < NS; j++) { var s = statiques[j]; if (s.joue != null) poserGens(j, s.x, s.y, s.z, s.ry, 0, -0.9 + Math.sin(t * 6 + s.ph) * 0.15); }
      PIVK.forEach(function (k) { IM[k].instanceMatrix.needsUpdate = true; });
    });
    function geoCouleur(parts) {
      return BGU.mergeGeometries(parts.map(function (p) { var g = p[0].index ? p[0].toNonIndexed() : p[0]; g.deleteAttribute('uv'); var c = new THREE.Color(p[1]), n = g.attributes.position.count, a = new Float32Array(n * 3); for (var i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }));
    }
    (function () {
      // Les vaches du pré (montbéliardes, robe pie rouge)
      var B = '#F3EEE6', R = '#9A4A2C';
      var parts = [[new THREE.CapsuleGeometry(0.45, 1.3, 4, 10).rotateX(PI / 2).scale(1, 1.05, 1).translate(0, 1.15, 0), B],
        [new THREE.SphereGeometry(0.42, 10, 8).scale(0.9, 0.8, 1.2).translate(0.18, 1.25, 0.25), R], [new THREE.SphereGeometry(0.38, 10, 8).scale(0.9, 0.85, 1.1).translate(-0.2, 1.2, -0.45), R],
        [new THREE.BoxGeometry(0.34, 0.36, 0.55).translate(0, 1.38, 1.18), R], [new THREE.BoxGeometry(0.3, 0.2, 0.2).translate(0, 1.27, 1.48), B], [new THREE.BoxGeometry(0.16, 0.06, 0.08).translate(0.22, 1.55, 1.05), R], [new THREE.BoxGeometry(0.16, 0.06, 0.08).translate(-0.22, 1.55, 1.05), R],
        [new THREE.ConeGeometry(0.04, 0.18, 5).rotateZ(-1.2).translate(0.2, 1.62, 1.1), '#E8DCC0'], [new THREE.ConeGeometry(0.04, 0.18, 5).rotateZ(1.2).translate(-0.2, 1.62, 1.1), '#E8DCC0'],
        [new THREE.SphereGeometry(0.16, 8, 6).translate(0, 0.72, -0.25), '#E8B4A8'], [new THREE.BoxGeometry(0.04, 0.7, 0.04).translate(0, 0.95, -0.98), B]];
      [[0.25, 0.55], [-0.25, 0.55], [0.25, -0.55], [-0.25, -0.55]].forEach(function (l) { parts.push([new THREE.BoxGeometry(0.16, 0.8, 0.18).translate(l[0], 0.4, l[1]), B]); parts.push([new THREE.BoxGeometry(0.17, 0.1, 0.19).translate(l[0], 0.05, l[1]), '#3A3430']); });
      var g = geoCouleur(parts), n = 6, m = new THREE.InstancedMesh(g, MAT.vache, n), V = [];
      for (var i = 0; i < n; i++) V.push({ x: entre(PRE_VACHES[0] + 3, PRE_VACHES[2] - 3), z: entre(PRE_VACHES[1] + 3, PRE_VACHES[3] - 3), a: rnd() * TAU });
      ANIM.push(function (t, dt) { V.forEach(function (c, i) { c.a += Math.sin(t * 0.05 + i) * dt * 0.05; mi.compose(vi.set(c.x, 0, c.z), qi.setFromEuler(ei.set(0, c.a, 0)), si.set(1, 1, 1)); m.setMatrixAt(i, mi); }); m.instanceMatrix.needsUpdate = true; });
      m.castShadow = true; m.receiveShadow = true; sc.add(m);
      // Les vaches des prés du hameau, autour de la maison
      if (VACHES_H.length) {
        var mh = new THREE.InstancedMesh(g, MAT.vache, VACHES_H.length), tH = ['#FFFFFF', '#F3E9DE', '#EADFD2'];
        VACHES_H.forEach(function (c, i) { c.y = alt(c.x, c.z); mh.setColorAt(i, ci.set(tH[i % 3])); });
        ANIM.push(function (t, dt) { VACHES_H.forEach(function (c, i) { c.a += Math.sin(t * 0.04 + c.t * 9) * dt * 0.05; mi.compose(vi.set(c.x, c.y, c.z), qi.setFromEuler(ei.set(0, c.a, 0)), si.set(c.s, c.s, c.s)); mh.setMatrixAt(i, mi); }); mh.instanceMatrix.needsUpdate = true; });
        mh.castShadow = true; mh.receiveShadow = true; sc.add(mh);
      }
      // Les moutons du pré, laine en boules, tête et pattes sombres
      var L0 = '#EDE7D8', partsM = [];
      [[0, 0.78, 0, 0.42], [0, 0.82, 0.32, 0.36], [0, 0.82, -0.32, 0.36], [0.2, 0.74, 0.05, 0.3], [-0.2, 0.74, 0.05, 0.3], [0, 1.02, 0, 0.28]].forEach(function (b) { partsM.push([new THREE.IcosahedronGeometry(b[3], 1).translate(b[0], b[1], b[2]), L0]); });
      partsM.push([new THREE.BoxGeometry(0.2, 0.24, 0.32).translate(0, 0.92, 0.72), '#3A3430'], [new THREE.BoxGeometry(0.16, 0.05, 0.1).rotateZ(0.4).translate(0.15, 0.98, 0.64), '#3A3430'], [new THREE.BoxGeometry(0.16, 0.05, 0.1).rotateZ(-0.4).translate(-0.15, 0.98, 0.64), '#3A3430']);
      [[0.16, 0.3], [-0.16, 0.3], [0.16, -0.3], [-0.16, -0.3]].forEach(function (l) { partsM.push([new THREE.BoxGeometry(0.08, 0.5, 0.08).translate(l[0], 0.25, l[1]), '#3A3430']); });
      var gm = geoCouleur(partsM), nm2 = 9, mm2 = new THREE.InstancedMesh(gm, MAT.vc, nm2), MO = [];
      for (i = 0; i < nm2; i++) MO.push({ x: entre(PRE_MOUTONS[0] + 2, PRE_MOUTONS[2] - 2), z: entre(PRE_MOUTONS[1] + 2, PRE_MOUTONS[3] - 2), a: rnd() * TAU, ph: rnd() * 6 });
      ANIM.push(function (t, dt) { MO.forEach(function (c, i) { c.a += Math.sin(t * 0.07 + c.ph) * dt * 0.08; var br = Math.max(0, Math.sin(t * 0.6 + c.ph)) * 0.25; mi.compose(vi.set(c.x, 0, c.z), qi.setFromEuler(ei.set(br * 0.3, c.a, 0)), si.set(1, 1, 1)); mm2.setMatrixAt(i, mi); }); mm2.instanceMatrix.needsUpdate = true; });
      mm2.castShadow = true; mm2.receiveShadow = true; sc.add(mm2);
      // Les canards de l'étang
      var cg = geoCouleur([[new THREE.SphereGeometry(0.22, 10, 8).scale(1, 0.7, 1.5), '#F4F1EA'], [new THREE.SphereGeometry(0.12, 8, 6).translate(0, 0.2, 0.25), '#2E6B45'], [new THREE.ConeGeometry(0.05, 0.14, 5).rotateX(PI / 2).translate(0, 0.18, 0.4), '#E39A2C']]);
      var nc = 6, cm = new THREE.InstancedMesh(cg, MAT.vc, nc), CN = [];
      for (i = 0; i < nc; i++) CN.push({ r: ETANG.r * (0.3 + rnd() * 0.4), a: rnd() * TAU, v: (0.04 + rnd() * 0.05) * (rnd() < 0.5 ? 1 : -1) });
      ANIM.push(function (t, dt) { CN.forEach(function (c, i) { c.a += c.v * dt; mi.compose(vi.set(ETANG.x + Math.cos(c.a) * c.r, EY + 0.1, ETANG.z + Math.sin(c.a) * c.r * 0.8), qi.setFromEuler(ei.set(0, -c.a + (c.v > 0 ? PI : 0), 0)), si.set(1, 1, 1)); cm.setMatrixAt(i, mi); }); cm.instanceMatrix.needsUpdate = true; });
      cm.castShadow = true; sc.add(cm);
      // Les poules des cours de ferme
      var pg = geoCouleur([[new THREE.SphereGeometry(0.16, 8, 6).scale(1, 0.95, 1.3).translate(0, 0.25, 0), '#B9763E'], [new THREE.SphereGeometry(0.08, 8, 6).translate(0, 0.42, 0.15), '#B9763E'], [new THREE.BoxGeometry(0.03, 0.06, 0.08).translate(0, 0.51, 0.15), '#C8302A'], [new THREE.ConeGeometry(0.03, 0.07, 4).rotateX(PI / 2).translate(0, 0.42, 0.25), '#E3A53A'], [new THREE.BoxGeometry(0.02, 0.14, 0.02).translate(0.05, 0.07, 0), '#D9A23A'], [new THREE.BoxGeometry(0.02, 0.14, 0.02).translate(-0.05, 0.07, 0), '#D9A23A']]);
      var pm = new THREE.InstancedMesh(pg, MAT.vc, Math.max(1, POULES.length)), PO = POULES.map(function (p) { return { x: p.x, y: p.y || 0, z: p.z, a: rnd() * TAU, ph: rnd() * 6 }; });
      ANIM.push(function (t) { PO.forEach(function (p, i) { var pique = Math.max(0, Math.sin(t * 2.2 + p.ph)) * 0.6; mi.compose(vi.set(p.x + Math.sin(t * 0.3 + p.ph) * 0.4, p.y, p.z + Math.cos(t * 0.25 + p.ph) * 0.4), qi.setFromEuler(ei.set(pique, p.a + Math.sin(t * 0.2 + p.ph), 0)), si.set(1, 1, 1)); pm.setMatrixAt(i, mi); }); pm.instanceMatrix.needsUpdate = true; });
      pm.count = POULES.length; pm.castShadow = true; sc.add(pm);
    })();
    // Une volée d'oiseaux au-dessus des toits
    var oiseaux = (function () {
      var n = 9, ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.12, 0, 0, 0.12, 0.65, 0.05, -0.05], 3)); ag.computeVertexNormals();
      var dg = ag.clone(); dg.scale(-1, 1, 1);
      var mat = new THREE.MeshStandardMaterial({ color: '#2C2E33', side: THREE.DoubleSide, roughness: 0.9 }), ga = new THREE.InstancedMesh(ag, mat, n), gd = new THREE.InstancedMesh(dg, mat, n), O = [];
      for (var i = 0; i < n; i++) O.push({ dx: entre(-5, 5), dy: entre(-1.5, 1.5), dz: entre(-5, 5), ph: rnd() * 6 });
      ANIM.push(function (t) {
        if (calme) return;
        var cx = Math.cos(t * 0.05) * 45, cz = Math.sin(t * 0.05) * 38, cyc = 30 + Math.sin(t * 0.2) * 3, dir = Math.atan2(-Math.sin(t * 0.05) * 45, Math.cos(t * 0.05) * 38);
        O.forEach(function (o, i) {
          var b = Math.sin(t * 9 + o.ph) * 0.6; vi.set(cx + o.dx, cyc + o.dy + Math.sin(t * 1.3 + o.ph) * 0.4, cz + o.dz);
          mi.compose(vi, qi.setFromEuler(ei.set(0, dir, b)), si.set(1.4, 1.4, 1.4)); ga.setMatrixAt(i, mi);
          mi.compose(vi, qi.setFromEuler(ei.set(0, dir, -b)), si.set(1.4, 1.4, 1.4)); gd.setMatrixAt(i, mi);
        });
        ga.instanceMatrix.needsUpdate = true; gd.instanceMatrix.needsUpdate = true;
      });
      ga.frustumCulled = gd.frustumCulled = false; sc.add(ga); sc.add(gd); return mat;
    })();
    // Les fumées des cheminées
    var fumMat = new THREE.SpriteMaterial({ map: texture(peindreTache(0.55)), color: '#E8E6E2', transparent: true, depthWrite: false, opacity: 0.6 });
    var bouffees = [];
    FUMEES.slice(0, leger ? 4 : 9).forEach(function (p, j) { for (var k = 0; k < 4; k++) { var s = new THREE.Sprite(fumMat.clone()); s.userData = { p: p, ph: k / 4 + j * 0.13 }; sc.add(s); bouffees.push(s); } });
    ANIM.push(function (t) { bouffees.forEach(function (s) { var u = (t * 0.09 + s.userData.ph) % 1, p = s.userData.p, x = p.x + u * 1.6, z = p.z + u * 0.8; s.position.set(x, p.y + u * 4.5 - chute(x, z), z); var k = 0.7 + u * 2.6; s.scale.set(k, k, k); s.material.opacity = 0.5 * Math.sin(u * PI); }); });

    // ---------------------------------------------------------------- L'horizon courbe : au-delà du village, la plaine plonge doucement pour laisser voir le ciel et le Bugey
    var UC = { uCibleC: { value: new THREE.Vector2() }, uAvantC: { value: new THREE.Vector2(0, -1) }, uKC: { value: 0 }, uS0C: { value: 50 } };
    var CB = { cx: 0, cz: 0, fx: 0, fz: -1, k: 0, s0: 50 };
    function chute(x, z) { var s = (x - CB.cx) * CB.fx + (z - CB.cz) * CB.fz - CB.s0; return s > 0 ? CB.k * s * s : 0; }
    var COURBE = '\n{ vec4 wpC = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwpC = instanceMatrix * wpC;\n#endif\nwpC = modelMatrix * wpC;\nfloat sC = max(0.0, dot(wpC.xz - uCibleC, uAvantC) - uS0C);\nmvPosition.xyz -= uKC * sC * sC * (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;\ngl_Position = projectionMatrix * mvPosition; }\n';
    function courber(m) {
      if (!m || m.userData.courbe || m.isShaderMaterial || m.isSpriteMaterial) return;
      m.userData.courbe = true;
      var avant = m.onBeforeCompile, cleAvant = m.customProgramCacheKey();
      m.onBeforeCompile = function (s, r) {
        avant.call(this, s, r);
        Object.assign(s.uniforms, UC);
        s.vertexShader = 'uniform vec2 uCibleC, uAvantC;\nuniform float uKC, uS0C;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + COURBE);
      };
      m.customProgramCacheKey = function () { return 'courbe|' + cleAvant; };
      m.needsUpdate = true;
    }

    // ---------------------------------------------------------------- Le ciel, ses nuages, un arc-en-ciel discret de temps en temps, la brume et, au loin, le Bugey (fond peint par le processeur graphique)
    var U_FOND = { uRes: { value: new THREE.Vector2(W * dpr, H * dpr) }, uHor: { value: 0.85 }, uAz: { value: 0 }, uTanH: { value: 0.5 }, uTanV: { value: 0.32 },
      uZenith: { value: new THREE.Color() }, uCiel: { value: new THREE.Color() }, uBrume: { value: new THREE.Color() }, uM1: { value: new THREE.Color() }, uM2: { value: new THREE.Color() }, uM3: { value: new THREE.Color() },
      uSoleil: { value: new THREE.Color() }, uNuageC: { value: new THREE.Color() }, uSolAz: { value: 0 }, uSolFort: { value: 0 }, uNuages: { value: 0.8 }, uArc: { value: 0 }, uArcAz: { value: 0 }, uTemps: U.temps };
    var fond = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: U_FOND, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: [
        'uniform vec2 uRes; uniform float uHor, uAz, uTanH, uTanV, uSolAz, uSolFort, uNuages, uArc, uArcAz, uTemps;',
        'uniform vec3 uZenith, uCiel, uBrume, uM1, uM2, uM3, uSoleil, uNuageC;',
        'float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }',
        'float fb(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }',
        'float prof(float az, float f, float g){ return fb(vec2(cos(az), sin(az)) * f + g); }',
        'float bosse(float az, float c, float l){ float d = abs(mod(az - c + 3.14159, 6.28318) - 3.14159); return exp(-d * d / (l * l)); }',
        'void main(){',
        '  vec2 uv = gl_FragCoord.xy / uRes; float x = uv.x * 2.0 - 1.0; float az = uAz + atan(x * uTanH); float a = (uv.y - uHor) * 2.0 * uTanV;',
        '  vec3 col = mix(uBrume, uCiel, smoothstep(0.0, 0.16, a)); col = mix(col, uZenith, smoothstep(0.1, 0.6, a));',
        '  float ds = abs(mod(az - uSolAz + 3.14159, 6.28318) - 3.14159); col += uSoleil * uSolFort * exp(-ds * ds * 2.5) * exp(-max(a, 0.0) * 7.0);',
        // Des cumulus : dessus éclairés, dessous plus gris, qui dérivent lentement
        '  vec2 q = vec2(cos(az) * 5.0 + a * 9.0 + uTemps * 0.004, sin(az) * 5.0 - a * 13.0);',
        '  float c0 = fb(q), c1 = fb(q + vec2(0.07, -0.16));',
        '  float cl = smoothstep(0.45, 0.72, c0) * smoothstep(0.015, 0.07, a) * (1.0 - smoothstep(0.42, 0.85, a));',
        '  float lum = clamp(0.66 + (c0 - c1) * 2.6, 0.42, 1.0);',
        '  col = mix(col, mix(uBrume * 0.82, uNuageC, lum) + uSoleil * uSolFort * 0.3, cl * uNuages);',
        // L'arc-en-ciel : à l'opposé du soleil, deux arcs pâles, le second plus effacé, à peine visible et passager
        '  if (uArc > 0.002 && a > 0.0) {',
        '    float e = atan(a), eA = -0.62;',
        '    float th = acos(clamp(cos(e) * cos(eA) * cos(az - uArcAz) + sin(e) * sin(eA), -1.0, 1.0));',
        '    float t1 = (th - 0.700) / 0.042, t2 = 1.0 - (th - 0.882) / 0.05;',
        '    vec3 spec1 = clamp(vec3(1.5 - abs(t1 - 0.95) * 2.4, 1.4 - abs(t1 - 0.55) * 2.4, 1.3 - abs(t1 - 0.1) * 2.4), 0.0, 1.0);',
        '    vec3 spec2 = clamp(vec3(1.5 - abs(t2 - 0.95) * 2.4, 1.4 - abs(t2 - 0.55) * 2.4, 1.3 - abs(t2 - 0.1) * 2.4), 0.0, 1.0);',
        '    float w1 = smoothstep(-0.3, 0.1, t1) * (1.0 - smoothstep(0.9, 1.3, t1)), w2 = smoothstep(-0.3, 0.1, t2) * (1.0 - smoothstep(0.9, 1.3, t2));',
        '    float pat = (0.5 + 0.5 * fb(vec2(az * 4.0, e * 6.0) + 3.0)) * smoothstep(0.0, 0.03, a) * (1.0 - cl * 0.7);',
        '    col += (spec1 * w1 * 0.2 + spec2 * w2 * 0.07) * uArc * pat;',
        '    col += vec3(0.02) * uArc * (1.0 - smoothstep(0.62, 0.70, th)) * pat;',
        '  }',
        '  float amp = 0.008 + 0.062 * bosse(az, 1.45, 0.55) + 0.03 * bosse(az, 0.45, 0.42) + 0.026 * bosse(az, 2.35, 0.35) + 0.01 * bosse(az, 4.7, 0.7);',
        '  float m1 = amp * (0.38 + 0.85 * prof(az, 3.0, 2.0)) + amp * 0.22 * (1.0 - abs(prof(az, 15.0, 9.0) * 2.0 - 1.0));',
        '  float m2 = (0.005 + 0.018 * bosse(az, 1.2, 0.9) + 0.012 * bosse(az, 4.6, 0.6) + 0.007 * bosse(az, 3.3, 0.6)) * (0.45 + prof(az, 6.0, 5.0));',
        '  float m3 = 0.004 + 0.0045 * prof(az, 40.0, 11.0) + 0.003 * prof(az, 130.0, 3.0);',
        '  if (a < m1) { float t = clamp(a / max(m1, 1e-4), 0.0, 1.0); vec3 mc = mix(mix(uBrume, uM1, 0.5), uM1, t); float fal = smoothstep(0.55, 0.6, t) * (1.0 - smoothstep(0.66, 0.72, t)) * step(0.025, m1) * prof(az, 22.0, 4.0); col = mix(mc, mix(uBrume, uNuageC, 0.5), fal * 0.45); }',
        '  if (a < m2) col = mix(uBrume, uM2, 0.7 + 0.2 * clamp(a / max(m2, 1e-4), 0.0, 1.0));',
        '  if (a < m3) col = mix(uBrume, uM3, 0.75);',
        '  if (a < 0.0) col = uBrume;',
        '  col += (h2(gl_FragCoord.xy + fract(uTemps * 7.0)) - 0.5) * 0.012;',
        '  gl_FragColor = vec4(col, 1.0);',
        '  #include <colorspace_fragment>',
        '}'].join('\n')
    }));
    fond.frustumCulled = false; fond.renderOrder = -1000; sc.add(fond);
    sc.fog = new THREE.Fog(0xdde6e2, 200, 600);

    // ---------------------------------------------------------------- Lumières et moments (jour, soir, nuit) ; lumière d'ambiance tirée du ciel
    var hemi = new THREE.HemisphereLight(0xffffff, 0x887755, 0.4); sc.add(hemi);
    var soleil = new THREE.DirectionalLight(0xffffff, 3); soleil.castShadow = true;
    soleil.shadow.mapSize.set(leger ? 2048 : 4096, leger ? 2048 : 4096); soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.035; soleil.shadow.camera.near = 1; soleil.shadow.camera.far = 600;
    sc.add(soleil); sc.add(soleil.target);
    var pmrem = new THREE.PMREMGenerator(rd), envSc = new THREE.Scene(), envRT = null;
    var envMat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uHaut: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBas: { value: new THREE.Color() }, uSol: { value: new THREE.Color() }, uSolDir: { value: new THREE.Vector3(0, 1, 0) } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uHaut, uHor, uBas, uSol; uniform vec3 uSolDir; varying vec3 vD; void main(){ float y = vD.y; vec3 c = y > 0.0 ? mix(uHor, uHaut, pow(y, 0.55)) : mix(uHor, uBas, pow(-y, 0.35)); c += uSol * pow(max(dot(normalize(vD), uSolDir), 0.0), 64.0) * 6.0; gl_FragColor = vec4(c, 1.0); }' });
    envSc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), envMat));
    var flaqueMat = new THREE.MeshBasicMaterial({ map: texture(peindreTache(0.9)), color: '#FFC77A', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4 });
    (function () { var gs = LAMPES.map(function (p) { var g = new THREE.PlaneGeometry(9, 9); g.rotateX(-PI / 2); g.translate(p.x, 0.1, p.z); return g; }); if (gs.length) { var m = new THREE.Mesh(BGU.mergeGeometries(gs), flaqueMat); m.renderOrder = 3; sc.add(m); } })();
    var hallC = versMonde('hall', 0, 0), mairieC = [MAIRIE0.x + 7 * Math.sin(MAIRIE0.ry), MAIRIE0.z + 7 * Math.cos(MAIRIE0.ry)], terC = versMaison(0.5, 9.2);
    var PL = [[-14.5, 4.2, 13.5, 9], [mairieC[0], 3.2, mairieC[1], 6], [hallC[0], 3.0, hallC[1], 10], [terC[0], 2.2, terC[1], 7]].map(function (p) { var l = new THREE.PointLight(0xffc27a, 0, 20, 1.6); l.position.set(p[0], p[1], p[2]); l.userData.i = p[3]; sc.add(l); return l; });
    // Les lucioles bleutées, la nuit, dans le grand jardin, le long des haies et du ruisseau
    var lucioles = (function () {
      var n = leger ? 90 : 170, L = [], pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sites = [], k;
      for (k = 0; k < 50; k++) sites.push([entre(PAR.x0 + 1, PAR.x1 - 1), entre(PAR.z0 + 1, PAR.z1 - 1)]);
      HAIES.forEach(function (e) { if (e.r < 95 && rnd() < 0.6) { var u = rnd(); sites.push([e.a[0] + (e.b[0] - e.a[0]) * u, e.a[1] + (e.b[1] - e.a[1]) * u]); } });
      RUI_L.forEach(function (p, i) { if (i % 5 === 0 && Math.hypot(p[0], p[1]) < 110) sites.push([p[0], p[1]]); });
      for (k = 0; k < n; k++) { var s = sites[Math.floor(rnd() * sites.length)], f = { x: s[0] + entre(-1.6, 1.6), z: s[1] + entre(-1.6, 1.6), y: entre(0.4, 1.9), ph: rnd() * 40, v: entre(0.6, 1.4), r: entre(0.3, 1.2) }; f.y0 = alt(f.x, f.z); L.push(f); }
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      var m = new THREE.PointsMaterial({ size: 1.5, map: texture(peindreTache(1)), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false });
      var pts = new THREE.Points(g, m), c0 = new THREE.Color('#8FD8FF'); pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 5; sc.add(pts);
      ANIM.push(function (t) {
        if (!pts.visible) return;
        for (var i = 0; i < n; i++) {
          var f = L[i], tt = (calme ? 0 : t) * f.v + f.ph, b = calme ? 0.5 : Math.pow(Math.max(0, Math.sin(tt * 1.3)), 5);
          pos[i * 3] = f.x + Math.sin(tt * 0.5) * f.r; pos[i * 3 + 1] = f.y0 + f.y + Math.sin(tt * 0.8) * 0.25; pos[i * 3 + 2] = f.z + Math.cos(tt * 0.37) * f.r;
          col[i * 3] = c0.r * b; col[i * 3 + 1] = c0.g * b; col[i * 3 + 2] = c0.b * b;
        }
        g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
      });
      return pts;
    })();
    // L'arc-en-ciel : quelques secondes de temps en temps, le jour, et au retour du jour
    var ARC = { m: null, t0: -100 };
    ANIM.push(function (t) {
      var p = t - ARC.t0 < 14 ? t - ARC.t0 : (t + 200) % 300, f = clamp(p / 3, 0, 1) * (1 - clamp((p - 9) / 5, 0, 1));
      U_FOND.uArc.value = ARC.m === 'jour' ? f * f * (3 - 2 * f) : 0;
    });
    var AMB = {
      jour: { zenith: '#4F8FCF', ciel: '#9CC6EA', brume: '#D9E5E6', m1: '#8297AE', m2: '#7C9592', m3: '#667E62', soleil: '#FFF0D8', soleilI: 3.0, az: 245, alt: 44, hemiC: '#D2E4F6', hemiS: '#8A7C5A', hemiI: 0.5, envI: 0.7, expo: 1.0, sol: '#FFF3DD', solF: 0.15, fen: 0, lamp: 0, nuages: 1.0, nuageC: '#FFFFFF', fumee: '#ECEAE6', envBas: '#6F7A55', oiseaux: '#2C2E33' },
      soir: { zenith: '#6870AE', ciel: '#F2A88C', brume: '#F5C7A4', m1: '#9A88AA', m2: '#8E8396', m3: '#5E604F', soleil: '#FFB070', soleilI: 2.6, az: 290, alt: 9, hemiC: '#FFD6BC', hemiS: '#6A5642', hemiI: 0.42, envI: 0.55, expo: 1.02, sol: '#FF9A5A', solF: 0.7, fen: 0.55, lamp: 0.6, nuages: 1.0, nuageC: '#F8BCA4', fumee: '#E9D6C8', envBas: '#5C4F3E', oiseaux: '#2C2E33' },
      nuit: { zenith: '#07122C', ciel: '#13244A', brume: '#24355A', m1: '#1C2A47', m2: '#18253D', m3: '#111B2B', soleil: '#A9BEFF', soleilI: 0.6, az: 145, alt: 38, hemiC: '#33477A', hemiS: '#0C1018', hemiI: 0.3, envI: 0.32, expo: 1.15, sol: '#000000', solF: 0, fen: 1, lamp: 1, nuages: 0.25, nuageC: '#46557A', fumee: '#59627A', envBas: '#0E131C', oiseaux: '#0E1016' }
    };
    var SOL_DIR = new THREE.Vector3();
    function ambiance(m) {
      var A = AMB[m] || AMB.jour;
      U_FOND.uZenith.value.set(A.zenith); U_FOND.uCiel.value.set(A.ciel); U_FOND.uBrume.value.set(A.brume); U_FOND.uM1.value.set(A.m1); U_FOND.uM2.value.set(A.m2); U_FOND.uM3.value.set(A.m3);
      U_FOND.uSoleil.value.set(A.sol); U_FOND.uSolFort.value = A.solF; U_FOND.uSolAz.value = A.az * PI / 180; U_FOND.uNuages.value = A.nuages; U_FOND.uNuageC.value.set(A.nuageC);
      if (m === 'jour' && ARC.m && ARC.m !== 'jour') ARC.t0 = U.temps.value;
      ARC.m = m; U_FOND.uArcAz.value = (AMB.jour.az + 180) * PI / 180;
      sc.fog.color.set(A.brume);
      hemi.color.set(A.hemiC); hemi.groundColor.set(A.hemiS); hemi.intensity = A.hemiI;
      soleil.color.set(A.soleil); soleil.intensity = A.soleilI;
      var az = A.az * PI / 180, al = A.alt * PI / 180; SOL_DIR.set(Math.sin(az) * Math.cos(al), Math.sin(al), -Math.cos(az) * Math.cos(al));
      envMat.uniforms.uHaut.value.set(A.zenith); envMat.uniforms.uHor.value.set(A.brume); envMat.uniforms.uBas.value.set(A.envBas); envMat.uniforms.uSol.value.set(m === 'nuit' ? '#000000' : A.soleil).multiplyScalar(m === 'soir' ? 0.6 : 0.4); envMat.uniforms.uSolDir.value.copy(SOL_DIR);
      if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envSc, 0.02); sc.environment = envRT.texture; sc.environmentIntensity = A.envI;
      rd.toneMappingExposure = A.expo;
      MAT.vitreA.emissiveIntensity = A.fen * 1.35; MAT.vitrail.emissiveIntensity = A.fen * 0.8; MAT.lanterne.emissiveIntensity = A.lamp * 2.4; MAT.piscine.emissiveIntensity = A.lamp * 0.85;
      flaqueMat.opacity = A.lamp * 0.55; PL.forEach(function (l) { l.intensity = A.lamp * l.userData.i * 4; });
      fumMat.color.set(A.fumee); bouffees.forEach(function (s) { s.material.color.set(A.fumee); }); oiseaux.color.set(A.oiseaux);
      lucioles.visible = m === 'nuit';
      var v = $('.vl-vue'); if (v) { MOMENTS.forEach(function (x) { v.classList.toggle('vl-' + x, x === m); }); }
      var bt = $('[data-vl="moment"]'); if (bt) bt.textContent = NOM_MOMENT[m];
    }
    ambiance(momentVoulu());

    // ---------------------------------------------------------------- Halo de sélection
    var haloTex = texture(peindreHalo()); haloTex.wrapS = haloTex.wrapT = THREE.ClampToEdgeWrapping;
    function faireHalo(op) { var h = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, opacity: op, polygonOffset: true, polygonOffsetFactor: -6, fog: false, toneMapped: false })); h.rotation.x = -PI / 2; h.position.y = 0.15; h.visible = false; h.renderOrder = 4; sc.add(h); return h; }
    var halo = faireHalo(0.95), haloSurvol = faireHalo(0.5);

    // Toutes les matières suivent l'horizon courbe (le fond et les fumées sont traités à part)
    sc.traverse(function (o) { if (o.material) [].concat(o.material).forEach(courber); });

    // ---------------------------------------------------------------- Caméra : vue de drone, qui tourne, zoome, se déplace ; plus on s'approche, plus elle descend
    function fovPour(a) { return a < 0.75 ? 46 : a < 1.15 ? 40 : 34; }
    function distDef() { var a = W / H; return a < 0.75 ? 285 : a < 1.15 ? 230 : 210; }
    var YAW0 = -1.57, CIBLE0 = new THREE.Vector3(-30, 0, 2);
    var E = { yaw: YAW0, yawC: YAW0, dist: distDef(), distC: distDef(), cible: CIBLE0.clone(), cibleC: CIBLE0.clone(), y: 1.5, yC: 1.5 };
    function elev(d) { var t = (d - 24) / Math.max(1, distDef() - 24); return (t <= 1 ? 29 + 3 * Math.max(0, t) : 32 + Math.min(1, t - 1) * 12) * PI / 180; }
    // La caméra vise le village (108 m autour du carrefour) ou le parc Ainterexpo, sur l'autre rive (un second cercle qui touche le premier)
    function bornes() {
      E.distC = clamp(E.distC, 22, distDef() * 1.55);
      var x = E.cibleC.x, z = E.cibleC.z, r = Math.hypot(x, z), dx = x - PARC.cx, dz = z - PARC.z, rp = Math.hypot(dx, dz);
      if (r <= 108 || rp <= PARC.cr) return;
      var ax = x * 108 / r, az = z * 108 / r, bx = PARC.cx + dx * PARC.cr / rp, bz = PARC.z + dz * PARC.cr / rp;
      if (Math.hypot(x - ax, z - az) <= Math.hypot(x - bx, z - bz)) E.cibleC.set(ax, E.cibleC.y, az); else E.cibleC.set(bx, E.cibleC.y, bz);
    }
    function cadrer() {
      cam.aspect = W / H; cam.fov = fovPour(W / H); cam.updateProjectionMatrix();
      var el = elev(E.dist), d = E.dist;
      cam.position.set(E.cible.x + Math.sin(E.yaw) * Math.cos(el) * d, Math.sin(el) * d + E.y, E.cible.z + Math.cos(E.yaw) * Math.cos(el) * d);
      cam.lookAt(E.cible.x, E.y, E.cible.z); cam.updateMatrixWorld();
    }
    var v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
    function majFond() {
      var fx = E.cible.x - cam.position.x, fz = E.cible.z - cam.position.z, Dt = Math.hypot(fx, fz) || 1; fx /= Dt; fz /= Dt;
      // La courbure : réglée pour que le ciel occupe à peu près le cinquième haut de l'écran
      var Hc = cam.position.y, demiV = cam.fov * PI / 360, pitch = Math.atan2(Hc - E.y, Dt), haut = pitch - demiV;
      var s0 = Math.max(45, 0.33 * E.dist), c = Dt + s0, Tv = Math.tan(haut + 2 * demiV * 0.2), k = 0;
      var crete = function (kk) { var u = -c + Math.sqrt(c * c + Hc / kk); return (Hc + kk * u * u) / (u + c); };
      if (Tv > 0.005) {
        // Courbure plafonnée : de près, le sol remplit l'écran plutôt que de plonger comme une petite planète
        if (crete(0.004) <= Tv) k = 0.004;
        else { var lo = Math.log(1e-6), hi = Math.log(0.004); for (var i = 0; i < 26; i++) { var mid = (lo + hi) / 2; if (crete(Math.exp(mid)) < Tv) lo = mid; else hi = mid; } k = Math.exp((lo + hi) / 2); }
      }
      CB.cx = E.cible.x; CB.cz = E.cible.z; CB.fx = fx; CB.fz = fz; CB.k = k; CB.s0 = s0;
      UC.uCibleC.value.set(CB.cx, CB.cz); UC.uAvantC.value.set(fx, fz); UC.uKC.value = k; UC.uS0C.value = s0;
      // La ligne de crête : là où la plaine disparaît, le Bugey se lève
      var D = k > 0 ? Math.sqrt(c * c + Hc / k) : 3000, u = D - c, yC = k > 0 ? -k * u * u : 0;
      v3.set(cam.position.x + fx * D, yC, cam.position.z + fz * D);
      var profC = -v4.copy(v3).applyMatrix4(cam.matrixWorldInverse).z;
      v3.project(cam);
      U_FOND.uHor.value = (v3.y + 1) / 2; U_FOND.uAz.value = Math.atan2(fx, -fz);
      U_FOND.uTanV.value = Math.tan(demiV); U_FOND.uTanH.value = U_FOND.uTanV.value * cam.aspect;
      sc.fog.near = Math.max(150, E.dist * 0.85 + 10); sc.fog.far = Math.min(2400, Math.max(sc.fog.near + 110, sc.fog.near + (profC - sc.fog.near) / 0.8));
      // L'ombre suit le regard : nette de près, large de loin
      var demi = clamp(E.dist * Math.tan(demiV) * cam.aspect * 1.25, 28, 150), oc = soleil.shadow.camera;
      oc.left = -demi; oc.right = demi; oc.top = demi; oc.bottom = -demi; oc.updateProjectionMatrix();
      var tx = Math.round(E.cible.x / 2) * 2, tz = Math.round(E.cible.z / 2) * 2;
      soleil.target.position.set(tx, 0, tz); soleil.position.set(tx + SOL_DIR.x * 250, SOL_DIR.y * 250, tz + SOL_DIR.z * 250); soleil.target.updateMatrixWorld();
      // Les boîtes de clic suivent la courbure
      proxies.forEach(function (p) { p.position.y = p.userData.y0 - chute(p.position.x, p.position.z); });
    }

    // ---------------------------------------------------------------- Pointeur : survol, clic, glisser, pincer
    var rc = new THREE.Raycaster(), pt = new THREE.Vector2(), survol = null, PTR = {}, geste = null;
    function viser(cx, cy) {
      var rect = rd.domElement.getBoundingClientRect(); pt.set((cx - rect.left) / rect.width * 2 - 1, -(cy - rect.top) / rect.height * 2 + 1);
      proxies.forEach(function (p) { p.updateMatrixWorld(); });
      rc.setFromCamera(pt, cam); var h = rc.intersectObjects(proxies, false)[0]; return h ? h.object.userData.bat : null;
    }
    var cv = rd.domElement;
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('pointerdown', function (e) {
      cv.setPointerCapture(e.pointerId); PTR[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, b: e.button, sh: e.shiftKey, t: e.pointerType };
      var ids = Object.keys(PTR); if (ids.length === 2) { var a = PTR[ids[0]], b = PTR[ids[1]]; geste = { d: Math.hypot(a.x - b.x, a.y - b.y), z: E.distC, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; }
    });
    function deplacer(dx, dy) {
      var k = 2 * E.dist * Math.tan(cam.fov * PI / 360) / H, el = elev(E.dist), dr = new THREE.Vector3(Math.cos(E.yaw), 0, -Math.sin(E.yaw)), av = new THREE.Vector3(-Math.sin(E.yaw), 0, -Math.cos(E.yaw));
      E.cibleC.addScaledVector(dr, -dx * k).addScaledVector(av, dy * k / Math.sin(el)); bornes();
    }
    cv.addEventListener('pointermove', function (e) {
      var p = PTR[e.pointerId];
      if (!p) { if (e.pointerType === 'mouse') { var s = viser(e.clientX, e.clientY); if (s !== survol) { survol = s; cv.style.cursor = s ? 'pointer' : 'grab'; } } return; }
      var dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      var ids = Object.keys(PTR);
      if (ids.length >= 2 && geste) {
        var a = PTR[ids[0]], b = PTR[ids[1]], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        E.distC = geste.z * geste.d / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)); deplacer(mx - geste.mx, my - geste.my); geste.mx = mx; geste.my = my; bornes(); return;
      }
      if (p.t !== 'mouse' || p.b === 2 || p.sh) { E.yawC -= dx * 0.008; return; }
      deplacer(dx, dy); cv.style.cursor = 'grabbing';
    });
    function lacher(e) {
      var p = PTR[e.pointerId]; delete PTR[e.pointerId]; if (Object.keys(PTR).length < 2) geste = null;
      if (!p) return;
      cv.style.cursor = survol ? 'pointer' : 'grab';
      if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 6 && e.type === 'pointerup' && !Object.keys(PTR).length) choisir(viser(e.clientX, e.clientY));
    }
    cv.addEventListener('pointerup', lacher); cv.addEventListener('pointercancel', lacher);
    cv.addEventListener('wheel', function (e) { e.preventDefault(); E.distC *= Math.exp(e.deltaY * 0.0012); bornes(); }, { passive: false });

    // ---------------------------------------------------------------- Bulles HTML calées sur les bâtiments : chacune tient sur sa tige au-dessus du toit ;
    // on pose d'abord celles de devant, puis on remonte celles qui se chevauchent
    var TIGE = 14, ECART = 5;
    function placerBulles() {
      var L = bullesEl.children, items = [], poses = [];
      for (var i = 0; i < L.length; i++) {
        var el2 = L[i], b = bat(el2.getAttribute('data-vl-bat')); if (!b || b.haut == null) continue;
        var ch = chute(b.hx, b.hz);
        v3.set(b.hx, b.haut - ch, b.hz).project(cam);
        if (!el2._w) { el2._w = el2.offsetWidth; el2._h = el2.offsetHeight; }
        var hors = v3.z > 1 || v3.x < -1.15 || v3.x > 1.15 || v3.y > 1.3 || v3.y < -1.1 || ch > 6;
        el2.style.visibility = hors ? 'hidden' : '';
        if (hors) continue;
        items.push({ el: el2, x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H, z: v3.z, w: el2._w, h: el2._h });
      }
      items.sort(function (a, b) { return b.y - a.y; });
      items.forEach(function (it) {
        var g = Math.max(4, Math.min(W - it.w - 4, it.x - it.w / 2)), bas = it.y - TIGE;
        for (var k = 0; k < 14; k++) {
          var choc = null;
          for (var j = 0; j < poses.length; j++) { var p = poses[j]; if (g < p.g + p.w + ECART && g + it.w + ECART > p.g && bas - it.h < p.bas + ECART && bas + ECART > p.haut) { choc = p; break; } }
          if (!choc) break;
          bas = choc.haut - ECART;
        }
        bas = Math.max(it.h + 4, bas);
        poses.push({ g: g, w: it.w, bas: bas, haut: bas - it.h });
        it.el.style.transform = 'translate(' + g.toFixed(1) + 'px,' + (bas - it.h).toFixed(1) + 'px)';
        it.el.style.setProperty('--tige', Math.max(6, it.y - bas).toFixed(1) + 'px');
        it.el.style.setProperty('--tige-x', (it.x - g).toFixed(1) + 'px');
        it.el.style.zIndex = String(1000 - Math.round(it.z * 500));
      });
    }

    // ---------------------------------------------------------------- Boucle
    var horlogeT = new THREE.Clock(), vivant = true, raf = 0, moy = 16, nImg = 0, derniereSec = -1;
    function aiguilles() {
      var d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60;
      AIGUILLES.forEach(function (a) { a.h.rotation.z = -h / 12 * TAU; a.m.rotation.z = -m / 60 * TAU; });
    }
    function image() {
      if (!vivant) return;
      raf = requestAnimationFrame(image);
      if (S.objet) { horlogeT.getDelta(); return; }
      var dt = Math.min(0.05, horlogeT.getDelta()), t = horlogeT.elapsedTime, k = 1 - Math.pow(0.002, dt);
      U.temps.value = t;
      E.yaw += (E.yawC - E.yaw) * k; E.dist += (E.distC - E.dist) * k; E.cible.lerp(E.cibleC, k); E.y += (E.yC - E.y) * k;
      if (S.sel) { var bs = bat(S.sel); halo.visible = true; halo.position.set(bs.hx, 0.15, bs.hz); var sca = (bs.hs * 1.3 + 4) * (1 + Math.sin(t * 3) * 0.025); halo.scale.set(sca, sca, 1); halo.material.color.set(bs.acc); } else halo.visible = false;
      if (survol && survol !== S.sel) { var bv = bat(survol); haloSurvol.visible = true; haloSurvol.position.set(bv.hx, 0.14, bv.hz); var s2 = bv.hs * 1.3 + 4; haloSurvol.scale.set(s2, s2, 1); haloSurvol.material.color.set(bv.acc); } else haloSurvol.visible = false;
      EAUX.forEach(function (e) { e.t.offset.y -= e.v * dt; e.t.offset.x += e.v * 0.3 * dt; });
      DRAPEAUX.forEach(function (d) { var p = d.g.attributes.position, b = d.base; for (var i = 0; i < p.count; i++) { var x = b[i * 3]; p.setZ(i, Math.sin(x * 3.2 - t * 5 + d.ph) * 0.09 * x + Math.sin(x * 5 - t * 7.3) * 0.02 * x); } p.needsUpdate = true; });
      var n = (S.D.poste && S.D.poste.alerte) || 0;
      LETTRES.forEach(function (l, i) { l.m.visible = i < n; l.m.position.y = l.y0 + Math.sin(t * 2.4 + i) * 0.08; l.m.rotation.z = Math.sin(t * 1.8 + i) * 0.2; });
      var sec = new Date().getSeconds(); if (sec !== derniereSec) { derniereSec = sec; aiguilles(); }
      ANIM.forEach(function (f) { f(t, dt); });
      cadrer(); majFond(); rd.render(sc, cam); placerBulles();
      // Ajuste la finesse de l'image si l'appareil peine (téléphone, vieux portable)
      moy = moy * 0.95 + dt * 1000 * 0.05; nImg++;
      if (nImg % 90 === 0 && moy > 30 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); rd.setPixelRatio(dpr); rd.setSize(W, H, false); U_FOND.uRes.value.set(W * dpr, H * dpr); }
    }
    function taille() { if (!el.clientWidth || !el.clientHeight) return; W = el.clientWidth; H = el.clientHeight; rd.setSize(W, H, false); U_FOND.uRes.value.set(W * dpr, H * dpr); bornes(); }
    var ro = new ResizeObserver(taille); ro.observe(el);
    cadrer(); majFond();
    // Compile les matières en parallèle avant la première image (pas d'à-coup à l'ouverture)
    if (rd.compileAsync) { try { await rd.compileAsync(sc, cam); } catch (e) { /* compilation à la volée */ } }
    image();
    cv.style.cursor = 'grab';

    return {
      choisir: function (id, centre) {
        var b = bat(id);
        if (b) {
          // Le bâtiment se place à gauche de la carte (ordinateur) ou au-dessus d'elle (téléphone), vu de son meilleur côté
          E.distC = clamp(b.hs * 2.0 + 22, 40, 84); E.yC = clamp(b.haut * 0.3, 1.5, 5);
          var dy = ((b.vue - E.yawC) % TAU + TAU + PI) % TAU - PI; E.yawC += dy;
          var fov = fovPour(W / H) * PI / 360, k = 2 * E.distC * Math.tan(fov) / H, el2 = elev(E.distC), dr = new THREE.Vector3(Math.cos(E.yawC), 0, -Math.sin(E.yawC)), av = new THREE.Vector3(-Math.sin(E.yawC), 0, -Math.cos(E.yawC));
          E.cibleC.set(b.hx, 0, b.hz);
          if (centre) { /* bascule : pas de carte à côté, le bâtiment reste au milieu */ } else if (W >= 760) E.cibleC.addScaledVector(dr, 175 * k); else E.cibleC.addScaledVector(av, -0.2 * H * k / Math.sin(el2));
        }
        else E.yC = 1.5;
        bornes();
      },
      tourner: function (s) { E.yawC += s * PI / 4; },
      zoomer: function (f) { E.distC /= f; bornes(); },
      recentrer: function () { E.yC = 1.5; E.cibleC.copy(CIBLE0); E.distC = distDef(); E.yawC = YAW0 + Math.round((E.yawC - YAW0) / TAU) * TAU; },
      peupler: peupler,
      ambiance: ambiance,
      detruire: function () {
        vivant = false; cancelAnimationFrame(raf); ro.disconnect();
        sc.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { [].concat(o.material).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); }); } });
        Object.keys(T).forEach(function (k) { T[k].dispose(); }); if (envRT) envRT.dispose(); pmrem.dispose();
        rd.dispose(); if (rd.domElement.parentNode) rd.domElement.parentNode.removeChild(rd.domElement);
      }
    };
  }

  // ------------------------------------------------------------ Branchements
  var lie = false;
  function lier() {
    if (lie) return; lie = true;
    document.addEventListener('click', function (e) {
      if (!S.ouverte) return;
      var b = e.target.closest('[data-vl-bat]');
      if (b) { e.preventDefault(); var id = b.getAttribute('data-vl-bat'); choisir(id === S.sel ? null : id); return; }
      var c = e.target.closest('[data-vl]'); if (!c) return;
      var a = c.getAttribute('data-vl'), m = S.monde;
      if (a === 'fermer') choisir(null);
      else if (a === 'moment') {
        var suivant = MOMENTS[(MOMENTS.indexOf(momentVoulu()) + 1) % MOMENTS.length];
        try { sessionStorage.setItem('flore-village-moment', suivant); } catch (e2) { /* stockage fermé */ }
        if (m) m.ambiance(suivant); else { c.textContent = NOM_MOMENT[suivant]; }
      }
      else if (m && a === 'g') m.tourner(-1); else if (m && a === 'd') m.tourner(1);
      else if (m && a === 'plus') m.zoomer(1.3); else if (m && a === 'moins') m.zoomer(1 / 1.3);
      else if (m && a === 'centre') { choisir(null); m.recentrer(); }
    });
    document.addEventListener('keydown', function (e) { if (S.ouverte && e.key === 'Escape' && S.sel) choisir(null); });
  }
  function webgl() { try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } }
  // ------------------------------------------------------------ Les objets : chaque bâtiment s'ouvre sur sa maquette (/village/hall…)
  var VOBJ = '20261221v4e';
  var OBJETS = { hall: 'hall', billetterie: 'billets', benevoles: 'pass', calendrier: 'calendrier', usine: 'usine' };
  var chargesObj = {};
  function chargerObjet(nom) {
    if (window.FLORE_OBJETS && window.FLORE_OBJETS[nom]) return Promise.resolve(window.FLORE_OBJETS[nom]);
    if (chargesObj[nom]) return chargesObj[nom];
    return (chargesObj[nom] = new Promise(function (ok, ko) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/assets/objets/' + nom + '.css?v=' + VOBJ; document.head.appendChild(l);
      var sc = document.createElement('script'); sc.src = '/assets/objets/' + nom + '.js?v=' + VOBJ;
      sc.onload = function () { if (window.FLORE_OBJETS && window.FLORE_OBJETS[nom]) ok(window.FLORE_OBJETS[nom]); else { delete chargesObj[nom]; ko(new Error('Objet absent : ' + nom)); } };
      sc.onerror = function () { delete chargesObj[nom]; ko(new Error('Objet introuvable : ' + nom)); };
      document.head.appendChild(sc);
    }));
  }
  function fermerObjet() {
    if (S.objetInst) { try { S.objetInst.detruire(); } catch (e) { /* déjà détruit */ } S.objetInst = null; }
    var o = $('.vl-objet'); if (o) o.remove();
    var v = $('.vl-vue'); if (v) v.classList.remove('vl-a-objet');
    S.objet = null;
  }
  async function ouvrirObjet(id) {
    var b = bat(id), nom = OBJETS[id];
    if (!b || !nom) { fermerObjet(); return; }
    if (S.objet === id) return;
    fermerObjet(); choisir(null);
    S.objet = id;
    var v = $('.vl-vue'); if (!v) return;
    v.classList.add('vl-a-objet');
    var sec = document.createElement('section'); sec.className = 'vl-objet'; sec.style.setProperty('--acc', b.acc);
    sec.innerHTML = '<div class="vl-objet-barre"><a class="vl-retour" href="/village">← Le village</a><span class="vl-objet-rub"><i></i>' + esc(b.nom) + '</span>' +
      ((b.liens || (b.lien ? [[b.lien, 'Écran détaillé']] : [])).length ? '<span class="vl-objet-liens">' + (b.liens || [[b.lien, 'Écran détaillé']]).map(function (l) { return '<a class="vl-objet-lien" href="' + l[0] + '">' + esc(l[1]) + '</a>'; }).join('') + '</span>' : '') +
      '</div><div class="vl-objet-corps"><div class="vl-charge">Ouverture…</div></div>';
    v.appendChild(sec); window.scrollTo(0, 0);
    try {
      var O = await chargerObjet(nom);
      if (S.objet !== id) return;
      var corps = sec.querySelector('.vl-objet-corps'); corps.innerHTML = '';
      S.objetInst = O.monter(corps, { demo: enDemo(), api: api, aller: function (u) { if (window.FLORE_ROUTE) window.FLORE_ROUTE.aller(u); else location.hash = u; } });
    } catch (e) {
      if (window.Sentry && window.Sentry.captureException) window.Sentry.captureException(e);
      var c2 = sec.querySelector('.vl-objet-corps');
      if (c2) c2.innerHTML = '<p class="vl-p-vide">Cette maquette n\'a pas pu s\'ouvrir.' + (b.lien ? ' <a href="' + b.lien + '">Ouvrir l\'écran détaillé</a>' : '') + '</p>';
    }
  }
  async function ouvrir(reste) {
    var id = String(reste || '').split('/')[0];
    if (S.ouverte && $('.vl-vue')) { if (OBJETS[id]) ouvrirObjet(id); else fermerObjet(); return; }
    S.ouverte = true; S.sel = null; S.objet = null; window.scrollTo(0, 0);
    if (S.monde) { S.monde.detruire(); S.monde = null; }
    ecran(); lier(); bullesHTML();
    if (OBJETS[id]) ouvrirObjet(id);
    var chiffres = lireChiffres().then(function (D) { S.D = D || {}; if (S.ouverte) { bullesHTML(); if (S.monde) S.monde.peupler(nbPromeneurs()); if (S.sel) panneau(S.sel); } }, function () { S.D = {}; });
    if (!webgl()) { await chiffres; cartes(); return; }
    try {
      var m = await construire($('#vl-scene'), $('#vl-bulles'));
      if (!S.ouverte) { m.detruire(); return; }
      S.monde = m; var ch = $('.vl-charge'); if (ch) ch.remove();
      if (S.D.vendus) m.peupler(nbPromeneurs());
    } catch (e) {
      if (window.Sentry && window.Sentry.captureException) window.Sentry.captureException(e);
      if (window.console && console.error) console.error(e);
      await chiffres; cartes();
    }
  }
  window.QG_VILLAGE = {
    ouvrir: ouvrir,
    quitter: function () { fermerObjet(); S.ouverte = false; if (S.monde) { S.monde.detruire(); S.monde = null; } },
    reinitialiser: function () { fermerObjet(); S.ouverte = false; S.D = {}; if (S.monde) { S.monde.detruire(); S.monde = null; } }
  };
})();
