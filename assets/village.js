// FLORE QG · Le village (20/12/2026) : le Dashboard en village de campagne de la plaine de l'Ain, en 3D, sur toute la page.
// Refait le 20/12 au soir : un vrai village façon Mollon. Maisons en pisé (banchées de terre, cordons de chaux, soubassement
// de galets roulés en arêtes de poisson), toits de tuiles creuses à faible pente et avant-toits, église et horloge du clocher,
// mairie-école et son campanile, vieille halle, kiosque à musique, moulin sur le bief, lavoir, four à pain, petite gare,
// fermes et granges, champs de colza, de blé et de maïs, prés, haies bocagères, platanes, peupliers, vergers en fleurs,
// un étang de la Dombes et, au loin, le Bugey.
// Chaque rubrique est un établissement du village, avec ses vrais chiffres en bulle (lus en base, jamais inventés).
// Clic : la caméra s'approche, une carte s'ouvre, « Entrer » mène à l'écran ou à la maquette (/village/<id>).
// Tout est construit en géométrie procédurale three.js : aucun modèle ni aucune texture téléchargés, les matières sont
// peintes en canvas ; les pièces sont fusionnées par matériau, arbres, haies, maïs, promeneurs et bêtes sont instanciés.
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
    { id: 'billetterie', nom: 'La billetterie', rub: 'Billets vendus', lien: '/compta/budget', acc: C.lime, lieu: 'la petite gare et son guichet', x: 54.3, z: -16, ry: -Math.PI / 2, vue: 1.9 },
    { id: 'banque', nom: 'La banque', rub: 'Compta et budget', lien: '/compta', acc: C.or, lieu: 'la maison de maître, son jardin et son cèdre', x: 31, z: -28, ry: -0.84, vue: -0.55 },
    { id: 'partenaires', nom: 'La maison des partenaires', rub: 'Partenaires', lien: '/partenaires', acc: C.rose, lieu: 'la grande maison à galerie et sa treille', x: -42, z: -15, ry: 0, vue: -0.3 },
    { id: 'presse', nom: 'Le kiosque presse', rub: 'Relations presse', lien: '/presse', acc: C.bleuVif, lieu: 'la maison de la presse, sur la place', x: 24, z: 17, ry: -2.19, vue: -1.85 },
    { id: 'mairie', nom: 'La mairie', rub: 'Tableau de bord et actions', lien: '/tableau', acc: C.lime, lieu: 'la mairie-école et son campanile', x: -13, z: -31, ry: 0, vue: 0.1 },
    { id: 'hall', nom: 'Le hall des exposants', rub: 'Exposants', lien: '/exposants', acc: C.bleu, lieu: 'la vieille halle et ses étals', x: 17.5, z: 38, ry: Math.PI, vue: 0.3 },
    { id: 'scene', nom: 'La scène', rub: 'Artistes', lien: '/artistes', acc: C.violet, lieu: 'le kiosque à musique du parc', x: -17, z: 19, ry: 2.41, vue: -0.3 },
    { id: 'benevoles', nom: 'La cabane des bénévoles', rub: 'Bénévoles et équipes', lien: '/benevoles', acc: C.lime, lieu: 'la cabane des jardins partagés', x: -22, z: 52, ry: Math.PI, vue: 2.5 },
    { id: 'usine', nom: 'L\'usine des automates', rub: 'Ce que les robots font tout seuls', lien: null, acc: C.orange, lieu: 'le moulin du bief, sa roue tourne toute seule', x: -57.5, z: 27.5, ry: 0.59, vue: -0.6 },
    { id: 'calendrier', nom: 'Le calendrier', rub: 'Échéances à venir', lien: '/tableau', acc: C.bleuVif, lieu: 'l\'église et l\'horloge du clocher', x: -40, z: -34, ry: 2.5, vue: 0.25 },
    { id: 'poste', nom: 'La poste', rub: 'Demandes d\'accès', lien: '/demandes', acc: C.jaune, lieu: 'le bureau de poste et sa boîte jaune', x: 42, z: 10, ry: Math.PI, vue: 2.6 }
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
      // Jamais de bulle à zéro (Morgan, 20/12) : sans action du jour, la mairie montre la semaine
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
    if (lg) lg.textContent = nbPromeneurs() ? 'Autour de la place, chaque promeneur = 50 billets vendus.' : '';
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
  function choisir(id) {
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

    var T = {};
    T.pise = texture(peindrePise(), 0.25); T.enduit = texture(peindreEnduit(), 0.25); T.pierre = texture(peindrePierre(), 0.5);
    var tg = peindreGalets(); T.galets = texture(tg[0], 1); T.galetsB = texture(tg[1], 1, false);
    var tt = peindreTuiles(); T.tuile = texture(tt[0], 0.5); T.tuileB = texture(tt[1], 0.5, false);
    T.bois = texture(peindrePlanches(), 1); T.ardoise = texture(peindreArdoise(), 0.5); T.tole = texture(peindreTole(), 0.5);
    T.ecorce = texture(peindreEcorce(), [2, 0.6]); T.ecorce2 = texture(peindreEcorceSombre(), [2, 0.8]); T.paille = texture(peindrePaille(), 1);
    T.grain = texture(peindreGrain(), 1, false); T.eau = texture(peindreEau(), 1, false); T.vitrail = texture(peindreVitrail(), [0.9, 0.42]);
    T.storeV = texture(peindreRayures('#F3EFE4', '#2F6A4F'), [2, 1]); T.barriere = texture(peindreRayures('#F4F1EA', '#C0332B'), [1.2, 1]); T.flanc = texture(peindreFlanc(), [1, 1]);
    T.balustre = texture(peindreBalustre(false), 1); T.grille = texture(peindreBalustre(true), 1); T.lambrequin = texture(peindreLambrequin(), 1);

    // ---------------------------------------------------------------- Matériaux (partagés : une couleur, une matière)
    var MAT = {}, SANS_OMBRE = { ombre: 1, vitre: 1, vitreA: 1, vitrail: 1, lanterne: 1, eau: 1 };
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
    var ARBRES = { platane: [], chene: [], noyer: [], peuplier: [], fruitier: [], fruitierRose: [], saule: [], cypres: [], cedre: [], buisson: [], aubepine: [] };
    function arbre(type, x, z, s) { ARBRES[type].push({ x: x, z: z, s: s || 1, ry: rnd() * TAU, t: 0.9 + rnd() * 0.2 }); }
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
    // Toit à quatre pans (mairie, banque, halle) : surfaces, sous-face sombre, bordure, arêtiers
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

    // ---------------------------------------------------------------- Le plan du village (mètres ; nord = -z, est = +x)
    var R_SOL = 140, TS = 2 * R_SOL, R_LOIN = 650;
    var ROUTES = [
      [[-152, 8], [-110, 6], [-80, 4], [-50, 1.8], [-25, 0.6], [-10.2, 0]],
      [[10.2, 0], [30, -0.6], [55, -1.8], [80, -3.5], [115, -6.5], [152, -9]],
      [[0, -10.2], [0.8, -25], [2, -45], [3, -80], [5, -152]],
      [[0, 10.2], [-1.2, 30], [-3, 55], [-5, 80], [-8, 152]]
    ];
    var RUES = [[[0.9, -21], [-12, -21], [-27, -22]], [[46, -1.6], [48.4, -8], [49.5, -13.5]]];
    var CHEMINS = [
      [[-50, 1.8], [-50.5, 12], [-51, 20], [-51.5, 24.5]],
      [[-2.4, 40.5], [-17, 40.2], [-31, 45.5], [-38, 50.5]],
      [[-21, 41.6], [-22, 46.4]],
      [[-3.2, 56], [10, 54], [24, 51], [33, 50]],
      [[2.6, -60], [-30, -78], [-70, -86], [-115, -92], [-152, -96]],
      [[3.6, -96], [40, -104], [80, -99], [125, -97], [152, -97]],
      [[66, 24], [100, 30], [135, 34], [152, 36]],
      [[-62, -6], [-64, -1.5]],
      [[-82, 4.4], [-92, 22], [-104, 44], [-120, 70], [-140, 96]]
    ];
    var BIEF = [[-152, -46], [-120, -30], [-98, -14], [-86, 2], [-76, 16], [-64, 28], [-52, 46], [-38, 57], [-18, 64], [-5, 66.5], [14, 65], [33, 60]];
    var ETANG = { x: 46, z: 60, r: 12 };
    var RAIL = [[66.5, -152], [60.5, 152]];
    function lisse(pts, pas) {
      var c = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], 0, p[1]); }), false, 'centripetal'), n = Math.max(2, Math.round(c.getLength() / (pas || 2)));
      return c.getSpacedPoints(n).map(function (v) { return [v.x, v.z]; });
    }
    var R_L = ROUTES.map(function (p) { return lisse(p, 2); }), RU_L = RUES.map(function (p) { return lisse(p, 1.5); }), CH_L = CHEMINS.map(function (p) { return lisse(p, 2); }), BIEF_L = lisse(BIEF, 1.5);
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
    function railX(z) { return RAIL[0][0] + (RAIL[1][0] - RAIL[0][0]) * (z - RAIL[0][1]) / (RAIL[1][1] - RAIL[0][1]); }
    function versMonde(id, lx, lz) { var b = bat(id), c = Math.cos(b.ry), s = Math.sin(b.ry); return [b.x + lx * c + lz * s, b.z - lx * s + lz * c]; }
    var pontR1 = croise(R_L[0], BIEF_L), pontR2 = croise(R_L[3], BIEF_L), passage = croise(R_L[1], [[railX(-40), -40], [railX(40), 40]]);

    // Emprises des bâtiments (pour le sol, l'ombre portée au pied des murs, le halo et le placement de la nature)
    var EMPRISES = [];
    function emprise(x, z, w, d, ry, m) { EMPRISES.push({ x: x, z: z, w: w + 2 * (m || 0), d: d + 2 * (m || 0), ry: ry || 0 }); }
    var FOOT = { billetterie: [13, 15, 0, -2.2], banque: [14, 22, 0, 5], partenaires: [22, 18, 0, 3.6], presse: [9, 10, 0, 0.6], mairie: [17, 12, 0, 1], hall: [28, 16, 0, 0],
      scene: [10, 10, 0, 0.8], benevoles: [7, 6, 0, 0.8], usine: [12, 9, -1, 0], calendrier: [32, 12, 1.2, 0, 24], poste: [11, 10, 0, 0.8] };
    BATS.forEach(function (b) { var f = FOOT[b.id], c = versMonde(b.id, f[2], f[3]); b.hx = c[0]; b.hz = c[1]; b.hs = f[4] || Math.max(f[0], f[1]); emprise(c[0], c[1], f[0], f[1], b.ry); });
    // Le décor : maisons, fermes et dépendances [x, z, ry, w, d, étages, options]
    var MAISONS = [
      [-24.5, -15.5, PI, 9, 7.5, 2, { banc: true, fumee: true }], [-31, 11, PI, 10, 8, 2, {}], [27, -9, 0, 10, 7.5, 2, { banc: true }], [38.5, -10, 0, 9, 7.5, 1, { fumee: true }],
      [82, 9, PI, 11, 8, 2, { fumee: true }], [-10, -50, PI / 2, 10, 8, 2, {}], [13, -46, -PI / 2, 10, 8, 2, { fumee: true }], [-14, 34, PI / 2, 9, 7, 2, { banc: true }],
      [55, 8, PI, 8, 7, 1, {}], [14, -62, -PI / 2, 9, 7, 1, {}], [-12, -66, PI / 2, 10, 7, 2, {}], [44, 30, PI, 10, 7.5, 2, { fumee: true }],
      [-60, 10.5, PI, 10, 7.5, 2, {}], [-12, 74, PI / 2, 9, 7, 1, {}], [10, 80, -PI / 2, 10, 8, 2, { fumee: true }],
      [-70, -24, 0, 22, 10, 2, { grange: true, fumee: true }], [94, -33, 0, 20, 10, 2, { grange: true }], [30, -80, 0, 18, 9, 2, { grange: true, fumee: true }], [-70, 50, 0.3, 16, 9, 1, { grange: true }],
      [74, -18, 0, 9, 7, 1, {}], [-90, -26, 0.1, 10, 8, 2, {}]
    ];
    MAISONS.forEach(function (m) { emprise(m[0], m[1], m[3], m[4], m[2], 0.6); });
    var GRANGES = [[-61, -10, PI / 2, 10, 8, 'hangar'], [107, -22, PI / 2, 12, 9, 'grange'], [16, -73, PI / 2, 10, 8, 'grange'], [-82, 56, 0.3, 8, 6, 'hangar']];
    GRANGES.forEach(function (m) { emprise(m[0], m[1], m[3], m[4], m[2], 0.5); });
    var DIVERS = { lavoir: [-45, 51.5, 2.48, 7.5, 4.6], four: [-26, -44, 0.6, 3.8, 6], chateau: [-92, -64, 0, 10, 10], fontaine: [10.6, -10.6, 0, 3.4, 3.4] };
    Object.keys(DIVERS).forEach(function (k) { var d = DIVERS[k]; emprise(d[0], d[1], d[3], d[4], d[2], 0.4); });

    // ---------------------------------------------------------------- La campagne en parcelles : une grille déformée, chaque case un champ
    var pasG = 36, nG = Math.ceil((R_LOIN + 40) / pasG), angG = 0.21, caG = Math.cos(angG), saG = Math.sin(angG), grilleG = [];
    for (var gi = -nG; gi <= nG; gi++) { grilleG[gi + nG] = []; for (var gj = -nG; gj <= nG; gj++) { var gu = gi * pasG + entre(-8, 8), gv = gj * pasG + entre(-8, 8); grilleG[gi + nG][gj + nG] = [gu * caG - gv * saG, gu * saG + gv * caG]; } }
    var PAL = {
      colza: { fond: '#D9C43E', raie: '#BCAA36', ep: 0.12, pas: 0.45, points: ['#F2DD52', '#A9A33C', '#E8D24A'] },
      ble: { fond: '#97AE4C', raie: '#869D43', ep: 0.1, pas: 0.22, points: ['#A9BD5A'] },
      orge: { fond: '#B9B866', raie: '#A6A55A', ep: 0.1, pas: 0.22, points: ['#C9C574'] },
      labour: { fond: '#8E6D4F', raie: '#6E533C', ep: 0.28, pas: 0.7, points: ['#A3825F', '#7A5E45'] },
      pre: { fond: '#86AD55', raie: null, points: ['#F4F1E8', '#F2D649', '#B48ACB', '#9FC468', '#6E9648'] },
      mais: { fond: '#7D6148', raie: '#6F9440', ep: 0.24, pas: 0.75, points: ['#8B6E52'] },
      foin: { fond: '#BCB772', raie: '#A69F5E', ep: 0.9, pas: 4.5, points: ['#CBC47E'] },
      jachere: { fond: '#93A85C', raie: null, points: ['#E8D24A', '#F4F1E8', '#7E9650', '#B0BE6A'] }
    };
    var TYPES = ['colza', 'colza', 'ble', 'ble', 'ble', 'orge', 'labour', 'pre', 'pre', 'pre', 'mais', 'mais', 'foin', 'jachere'];
    var CELLS = [], CHAMPS = [];
    for (gi = 0; gi < 2 * nG; gi++) for (gj = 0; gj < 2 * nG; gj++) {
      var q = [grilleG[gi][gj], grilleG[gi + 1][gj], grilleG[gi + 1][gj + 1], grilleG[gi][gj + 1]], cx0 = (q[0][0] + q[2][0]) / 2, cz0 = (q[0][1] + q[2][1]) / 2, rr0 = Math.hypot(cx0, cz0);
      if (rr0 < 76 || rr0 > R_LOIN + 30) continue;
      var ty = choix(TYPES); if (cx0 > 64 && cx0 < 104 && cz0 > 22 && cz0 < 60) ty = 'pre';
      var ch0 = { q: q, type: ty, cx: cx0, cz: cz0, rr: rr0, a: angG + (rnd() < 0.5 ? 0 : PI / 2) };
      CELLS.push(ch0); if (rr0 < R_SOL + 26) CHAMPS.push(ch0);
    }
    // Les haies : une bordure de parcelle sur deux environ (tirage par bordure, le même pour le sol proche et le lointain)
    var HAIES = [], vusH = {};
    CELLS.forEach(function (ch) {
      for (var k = 0; k < 4; k++) {
        var a = ch.q[k], b = ch.q[(k + 1) % 4], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, cle = Math.round(mx * 10) + ',' + Math.round(mz * 10);
        if (vusH[cle]) continue; vusH[cle] = 1;
        if (h2(mx * 0.37 + 3.1, mz * 0.53 - 1.7) < 0.48) HAIES.push({ a: a, b: b, r: Math.hypot(mx, mz) });
      }
    });
    function dansQuad(q, x, z, marge) {
      for (var i = 0; i < 4; i++) { var a = q[i], b = q[(i + 1) % 4], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez), cr = (ex * (z - a[1]) - ez * (x - a[0])) / l; if (cr < marge) return false; }
      return true;
    }
    var sensQ = dansQuad(CELLS[0].q, CELLS[0].cx, CELLS[0].cz, 0) ? 1 : -1;
    function dedans(q, x, z, m) { if (sensQ > 0) return dansQuad(q, x, z, m); var r = q.slice().reverse(); return dansQuad(r, x, z, m); }
    function typeSol(x, z) { for (var i = 0; i < CHAMPS.length; i++) if (dedans(CHAMPS[i].q, x, z, 0)) return CHAMPS[i].type; return null; }

    // ---------------------------------------------------------------- Le sol proche : peint en canvas (champs, routes, chemins, berges), et la carte d'occupation
    var TPX = 2048, KPX = TPX / TS, solC = toile(TPX), sx = solC.getContext('2d'), occC = toile(512), ox = occC.getContext('2d'), KOC = 512 / TS;
    sx.setTransform(KPX, 0, 0, KPX, R_SOL * KPX, R_SOL * KPX); ox.setTransform(KOC, 0, 0, KOC, R_SOL * KOC, R_SOL * KOC);
    ox.fillStyle = '#000'; ox.fillRect(-R_SOL, -R_SOL, TS, TS);
    function trace(ctx, pts, ferme) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); if (ferme) ctx.closePath(); }
    function tache(ctx, x, z, r, rgb, a) { var g = ctx.createRadialGradient(x, z, 0, x, z, r); g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); ctx.fillStyle = g; ctx.fillRect(x - r, z - r, 2 * r, 2 * r); }
    sx.fillStyle = '#7FA556'; sx.fillRect(-R_SOL, -R_SOL, TS, TS);
    for (var i0 = 0; i0 < 1100; i0++) tache(sx, entre(-R_SOL, R_SOL), entre(-R_SOL, R_SOL), entre(3, 15), choix(['118,160,70', '140,172,84', '100,140,60', '152,166,82', '96,132,58', '128,150,72']), 0.32);
    function peindreChamp(ctx, ch, fin) {
      var P0 = PAL[ch.type], q = ch.q;
      ctx.save(); trace(ctx, q, true); ctx.clip(); ctx.fillStyle = P0.fond; ctx.fillRect(ch.cx - 40, ch.cz - 40, 80, 80);
      for (var k = 0; k < (fin ? 14 : 5); k++) tache(ctx, ch.cx + entre(-22, 22), ch.cz + entre(-22, 22), entre(4, 12), rnd() < 0.5 ? '255,255,230' : '60,50,30', 0.08);
      if (P0.raie) { var pas = fin ? P0.pas : Math.max(1.6, P0.pas * 3), ep = fin ? P0.ep : Math.max(0.6, P0.ep * 3); ctx.save(); ctx.translate(ch.cx, ch.cz); ctx.rotate(ch.a); ctx.fillStyle = P0.raie; for (var t = -40; t < 40; t += pas) ctx.fillRect(-40, t, 80, ep); ctx.restore(); }
      if (fin) { var np = ch.type === 'pre' || ch.type === 'jachere' ? 2600 : 1200; for (k = 0; k < np; k++) { ctx.fillStyle = P0.points[k % P0.points.length]; ctx.fillRect(ch.cx + entre(-30, 30), ch.cz + entre(-30, 30), 0.18, 0.18); } }
      ctx.strokeStyle = 'rgba(122,160,78,.95)'; ctx.lineWidth = fin ? 2.6 : 3.4; trace(ctx, q, true); ctx.stroke();
      ctx.restore();
    }
    CHAMPS.forEach(function (ch) { peindreChamp(sx, ch, true); ox.fillStyle = '#00FF00'; trace(ox, ch.q, true); ox.fill(); });
    // Le pied des haies : herbe haute plus sombre
    HAIES.forEach(function (e) { if (e.r > R_SOL + 30) return; trace(sx, [e.a, e.b]); sx.strokeStyle = 'rgba(70,104,48,.75)'; sx.lineWidth = 3.4; sx.stroke(); });
    // Place, parc, sentiers : le cœur du village
    sx.fillStyle = '#D6C8A8'; sx.beginPath(); sx.arc(0, 0, 21, 0, TAU); sx.fill();
    for (var k0 = 0; k0 < 2400; k0++) { var aa = rnd() * TAU, rr = Math.sqrt(rnd()) * 21; sx.fillStyle = choix(['rgba(170,150,115,.5)', 'rgba(240,232,214,.6)', 'rgba(150,140,120,.4)']); sx.fillRect(Math.cos(aa) * rr, Math.sin(aa) * rr, 0.14, 0.14); }
    sx.strokeStyle = 'rgba(150,135,105,.6)'; sx.lineWidth = 0.35; sx.beginPath(); sx.arc(0, 0, 21, 0, TAU); sx.stroke();
    sx.fillStyle = '#86AE59'; sx.beginPath(); if (sx.roundRect) sx.roundRect(-27, 11, 20, 18, 5); else sx.rect(-27, 11, 20, 18); sx.fill();
    sx.strokeStyle = '#D9CCAE'; sx.lineWidth = 1.6; sx.beginPath(); sx.arc(-17, 19, 6.2, 0, TAU); sx.stroke(); sx.beginPath(); sx.moveTo(-12.5, 14.8); sx.lineTo(-8, 11.5); sx.stroke();
    ox.fillStyle = '#FF0000'; ox.beginPath(); ox.arc(0, 0, 21, 0, TAU); ox.fill();
    ox.fillStyle = '#0000FF'; ox.fillRect(-27, 11, 20, 18);
    sx.fillStyle = '#C4BDAF'; sx.beginPath(); sx.arc(0, 0, 12.4, 0, TAU); sx.fill();
    sx.strokeStyle = '#E8E3D8'; sx.lineWidth = 0.25; sx.beginPath(); sx.arc(0, 0, 10.15, 0, TAU); sx.stroke();
    // Cours de ferme, potagers, parvis, allées
    function cour(x, z, w, d, ry, col) { sx.save(); sx.translate(x, z); sx.rotate(-ry); sx.fillStyle = col || '#BCA580'; sx.fillRect(-w / 2, -d / 2, w, d); for (var k = 0; k < w * d * 0.8; k++) { sx.fillStyle = choix(['rgba(140,120,90,.35)', 'rgba(230,220,195,.4)']); sx.fillRect(entre(-w / 2, w / 2), entre(-d / 2, d / 2), 0.15, 0.15); } sx.restore(); ox.save(); ox.translate(x, z); ox.rotate(-ry); ox.fillStyle = '#FF0000'; ox.fillRect(-w / 2, -d / 2, w, d); ox.restore(); }
    function potager(x, z, w, d, ry) {
      sx.save(); sx.translate(x, z); sx.rotate(-(ry || 0)); sx.fillStyle = '#6E5641'; sx.fillRect(-w / 2, -d / 2, w, d);
      for (var t = -w / 2 + 0.5; t < w / 2; t += 0.8) { sx.fillStyle = rnd() < 0.7 ? '#7FA04E' : '#5E8A44'; sx.fillRect(t, -d / 2 + 0.3, 0.32, d - 0.6); }
      sx.restore(); ox.save(); ox.translate(x, z); ox.rotate(-(ry || 0)); ox.fillStyle = '#0000FF'; ox.fillRect(-w / 2, -d / 2, w, d); ox.restore();
    }
    function allee(pts, l) { sx.lineCap = 'round'; trace(sx, pts); sx.strokeStyle = '#D3C4A2'; sx.lineWidth = l || 2.2; sx.stroke(); ox.strokeStyle = '#FF0000'; ox.lineWidth = (l || 2.2) + 0.6; trace(ox, pts); ox.stroke(); }
    cour(-70, -12, 24, 13, 0); cour(94, -21, 22, 12, 0); cour(30, -70, 20, 12, 0); cour(-68, 58, 16, 9, 0.3); cour(48, -16, 7, 13, 0, '#C9BFA6');
    var pv = versMonde('calendrier', -17, 0); cour(pv[0], pv[1], 8, 7, bat('calendrier').ry, '#CFC3A6');
    cour(-42, -5.6, 14, 4.6, 0, '#CDBE9C');
    allee([versMonde('banque', 0, 5.3), versMonde('banque', 0, 12.2), [15.5, -14.6]], 2.2);
    allee([versMonde('mairie', 0, 4.7), versMonde('mairie', 0, 9.5)], 3.2);
    allee([versMonde('poste', 0, 4.2), versMonde('poste', 0, 6.5)], 2.6);
    potager(-31, 18.5, 8, 4.5); potager(-23.5, -9.8, 7, 3.4); potager(-17, -50, 4, 9); potager(-22, 51.5, 18, 9.4); potager(20, -46, 5, 9);
    potager(-18.5, -66, 5, 9); potager(44, 36.5, 9, 4.5); potager(55, 13.8, 7, 4); potager(-73, -32, 12, 5); potager(-60, 16.5, 8, 4);
    // Le bief et l'étang : berges humides, vase
    sx.lineCap = 'round'; sx.lineJoin = 'round';
    trace(sx, BIEF_L); sx.strokeStyle = '#6E8148'; sx.lineWidth = 8; sx.stroke(); trace(sx, BIEF_L); sx.strokeStyle = '#7B6F52'; sx.lineWidth = 4.4; sx.stroke();
    ox.strokeStyle = '#FF0000'; ox.lineWidth = 5; ox.lineCap = 'round'; ox.lineJoin = 'round'; trace(ox, BIEF_L); ox.stroke();
    var ETANG_PTS = [];
    for (var ke = 0; ke < 48; ke++) { var ae = ke / 48 * TAU, re = ETANG.r * (1 + 0.16 * Math.sin(ae * 3 + 1) + 0.08 * Math.sin(ae * 5 + 2)); ETANG_PTS.push([ETANG.x + Math.cos(ae) * re, ETANG.z + Math.sin(ae) * re * 0.82]); }
    function anneauEtang(d) { var t = ETANG_PTS.map(function (p) { var dx = p[0] - ETANG.x, dz = p[1] - ETANG.z, l = Math.hypot(dx, dz) || 1; return [p[0] + dx / l * d, p[1] + dz / l * d]; }); return t; }
    sx.fillStyle = '#6E8148'; trace(sx, anneauEtang(3.2), true); sx.fill();
    sx.fillStyle = '#7B6F52'; trace(sx, anneauEtang(1.2), true); sx.fill();
    ox.fillStyle = '#FF0000'; trace(ox, anneauEtang(2), true); ox.fill();
    // La voie ferrée : ballast
    var RAIL_L = lisse([RAIL[0], RAIL[1]], 4);
    trace(sx, RAIL_L); sx.strokeStyle = '#7F796F'; sx.lineWidth = 4.6; sx.stroke(); trace(sx, RAIL_L); sx.strokeStyle = '#968F84'; sx.lineWidth = 3.4; sx.stroke();
    ox.strokeStyle = '#FF0000'; ox.lineWidth = 5; trace(ox, RAIL_L); ox.stroke();
    // Chemins de terre : deux ornières et l'herbe au milieu
    CH_L.forEach(function (p) {
      trace(sx, p); sx.strokeStyle = '#BCA27E'; sx.lineWidth = 3.2; sx.stroke();
      [-0.75, 0.75].forEach(function (d) { trace(sx, decale(p, d)); sx.strokeStyle = '#A48A66'; sx.lineWidth = 0.55; sx.stroke(); });
      trace(sx, p); sx.strokeStyle = '#8FA65B'; sx.lineWidth = 0.5; sx.stroke();
      ox.strokeStyle = '#FF0000'; ox.lineWidth = 3.4; trace(ox, p); ox.stroke();
    });
    // Routes et rues : enrobé, accotements, lignes de rive, pointillés
    function route(p, l, lignes) {
      trace(sx, p); sx.strokeStyle = '#A39A7C'; sx.lineWidth = l + 1.4; sx.stroke();
      trace(sx, p); sx.strokeStyle = '#6F6E69'; sx.lineWidth = l; sx.stroke();
      [-l * 0.22, l * 0.22].forEach(function (d) { trace(sx, decale(p, d)); sx.strokeStyle = 'rgba(140,138,130,.45)'; sx.lineWidth = 0.9; sx.stroke(); });
      if (lignes) {
        [-(l / 2 - 0.3), l / 2 - 0.3].forEach(function (d) { trace(sx, decale(p, d)); sx.strokeStyle = 'rgba(236,236,230,.75)'; sx.lineWidth = 0.13; sx.stroke(); });
        sx.setLineDash([3, 10]); trace(sx, p); sx.strokeStyle = 'rgba(240,240,235,.85)'; sx.lineWidth = 0.14; sx.stroke(); sx.setLineDash([]);
      }
      ox.strokeStyle = '#FF0000'; ox.lineWidth = l + 1.6; trace(ox, p); ox.stroke();
    }
    // Trottoirs le long des routes dans le village
    [[R_L[0], 50], [R_L[1], 50], [R_L[2], 30], [R_L[3], 30]].forEach(function (a) {
      var p = a[0].filter(function (q) { return Math.hypot(q[0], q[1]) > 11 && Math.hypot(q[0], q[1]) < a[1]; }); if (p.length < 2) return;
      [-4, 4].forEach(function (d) { trace(sx, decale(p, d)); sx.strokeStyle = '#C4BDAF'; sx.lineWidth = 1.8; sx.stroke(); });
    });
    RU_L.forEach(function (p) { route(p, 4.6, false); });
    R_L.forEach(function (p) { route(p, 6, true); });
    sx.strokeStyle = '#A39A7C'; sx.lineWidth = 5.6; sx.beginPath(); sx.arc(0, 0, 7.75, 0, TAU); sx.stroke();
    sx.strokeStyle = '#6F6E69'; sx.lineWidth = 4.5; sx.beginPath(); sx.arc(0, 0, 7.75, 0, TAU); sx.stroke();
    sx.strokeStyle = 'rgba(236,236,230,.7)'; sx.lineWidth = 0.13; sx.beginPath(); sx.arc(0, 0, 9.7, 0, TAU); sx.stroke();
    sx.fillStyle = '#7FA556'; sx.beginPath(); sx.arc(0, 0, 5.5, 0, TAU); sx.fill();
    // Ombre douce au pied des murs (les bâtiments posent vraiment sur le sol)
    EMPRISES.forEach(function (e) {
      sx.save(); sx.translate(e.x - 4000 / KPX, e.z); sx.rotate(-e.ry); sx.shadowColor = 'rgba(40,32,18,.5)'; sx.shadowBlur = 1.6 * KPX; sx.shadowOffsetX = 4000; sx.shadowOffsetY = 0;
      sx.fillStyle = '#000'; sx.fillRect(-e.w / 2 + 0.6, -e.d / 2 + 0.6, e.w - 1.2, e.d - 1.2); sx.restore();
      ox.save(); ox.translate(e.x, e.z); ox.rotate(-e.ry); ox.fillStyle = '#FF0000'; ox.fillRect(-e.w / 2, -e.d / 2, e.w, e.d); ox.restore();
    });
    var occD = ox.getImageData(0, 0, 512, 512).data;
    function occ(x, z) { var i = Math.floor((x + R_SOL) * KOC), j = Math.floor((z + R_SOL) * KOC); if (i < 0 || j < 0 || i > 511 || j > 511) return 7; var k = (j * 512 + i) * 4; return (occD[k] > 60 ? 1 : 0) | (occD[k + 1] > 60 ? 2 : 0) | (occD[k + 2] > 60 ? 4 : 0); }
    function libre(x, z, r) { if (Math.hypot(x, z) > R_SOL - 12) return false; if (occ(x, z)) return false; if (!r) return true; for (var k = 0; k < 6; k++) { var a = k / 6 * TAU; if (occ(x + Math.cos(a) * r, z + Math.sin(a) * r) & 5) return false; } return true; }

    // ---------------------------------------------------------------- La nature : où poussent les arbres
    // Platanes de la place et des routes
    [-75, -45, -15, -165, -105, 165, 105, 75, 18, 48].forEach(function (d) { var a = d * PI / 180; arbre('platane', Math.cos(a) * 18.5, Math.sin(a) * 18.5, 0.95 + rnd() * 0.15); });
    for (var xp = 72; xp < 132; xp += 11) arbre('platane', xp + entre(-0.5, 0.5), -3.5 + (xp - 80) * (-3 / 35) - 5.6 + entre(-0.3, 0.3), 0.9 + rnd() * 0.2);
    for (var zp = -86; zp > -134; zp -= 10) [-5.4, 5.4].forEach(function (d) { arbre('platane', 3 + (zp + 80) * (-2 / 72) + d, zp, 0.9 + rnd() * 0.15); });
    // Peupliers le long du bief et la peupleraie
    BIEF_L.forEach(function (p, i) {
      if (i % 7) return;
      [-4.2, 4.2].forEach(function (d) {
        var q = decale([BIEF_L[Math.max(0, i - 1)], p, BIEF_L[Math.min(BIEF_L.length - 1, i + 1)]], d)[1];
        if (libre(q[0], q[1], 1) && Math.hypot(q[0] + 57.5, q[1] - 27.5) > 12 && Math.hypot(q[0] + 45, q[1] - 51.5) > 8 && rnd() < 0.8) arbre('peuplier', q[0], q[1], 0.85 + rnd() * 0.3);
      });
    });
    for (var pi0 = 0; pi0 < 6; pi0++) for (var pj = 0; pj < 5; pj++) { var px0 = -118 + pi0 * 7 + entre(-0.6, 0.6), pz0 = 20 + pj * 7 + entre(-0.6, 0.6); if (occ(px0, pz0) !== 1 && occ(px0, pz0) !== 5) arbre('peuplier', px0, pz0, 0.8 + rnd() * 0.15); }
    // Vergers en fleurs
    function verger(x0, z0, nx, nz, pas, ry) { for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++) { var u = (i - (nx - 1) / 2) * pas, v = (j - (nz - 1) / 2) * pas, x = x0 + u * Math.cos(ry) + v * Math.sin(ry), z = z0 - u * Math.sin(ry) + v * Math.cos(ry); if (!(occ(x, z) & 5) && Math.hypot(x, z) < R_SOL - 10) arbre(rnd() < 0.45 ? 'fruitierRose' : 'fruitier', x + entre(-0.5, 0.5), z + entre(-0.5, 0.5), 0.85 + rnd() * 0.3); } }
    verger(-30, -64, 5, 4, 6.5, 0.2); verger(30, -55, 4, 3, 6.5, 0); verger(110, -45, 4, 3, 6.5, 0.1); verger(-86, -40, 3, 3, 6.5, -0.2); verger(64, 44, 2, 2, 6, 0);
    // Saules de l'étang, noyers des fermes
    [[33, 52], [58, 66], [40, 72], [-52, 40], [-6, 61]].forEach(function (p) { if (!(occ(p[0], p[1]) & 5)) arbre('saule', p[0], p[1], 0.9 + rnd() * 0.2); });
    [[-58, -34], [112, -34], [44, -88], [-58, 64], [-104, -8]].forEach(function (p) { if (!(occ(p[0], p[1]) & 5)) arbre('noyer', p[0], p[1], 0.9 + rnd() * 0.2); });
    // Bosquets dans les prés et les jachères, chênes isolés
    var PRES = CHAMPS.filter(function (c) { return (c.type === 'pre' || c.type === 'jachere') && c.rr < R_SOL - 8; });
    PRES.forEach(function (c, i) {
      if (i % 2) return;
      var bx = c.cx + entre(-8, 8), bz = c.cz + entre(-8, 8), nb = 4 + Math.floor(rnd() * 6);
      for (var k = 0; k < nb; k++) { var ax = bx + entre(-8, 8), az = bz + entre(-8, 8); if (dedans(c.q, ax, az, 2.5) && !(occ(ax, az) & 5) && Math.hypot(ax, az) < R_SOL - 8) arbre(rnd() < 0.7 ? 'chene' : 'noyer', ax, az, 0.75 + rnd() * 0.45); }
    });
    // Garde les abords des établissements dégagés (la caméra doit toujours les voir)
    function loinDesBats(x, z, m) { for (var i = 0; i < BATS.length; i++) { var e = EMPRISES[i], c = Math.cos(e.ry), sn = Math.sin(e.ry), dx = x - e.x, dz = z - e.z, lx = dx * c - dz * sn, lz = dx * sn + dz * c; if (Math.abs(lx) < e.w / 2 + m && Math.abs(lz) < e.d / 2 + m) return false; } return true; }
    for (var ci = 0, e2 = 0; ci < 18 && e2 < 600; e2++) { var cxx = entre(-128, 128), czz = entre(-128, 128); if (Math.hypot(cxx, czz) < 72 || !loinDesBats(cxx, czz, 10)) continue; var ts = typeSol(cxx, czz); if (libre(cxx, czz, 3) || ((ts === 'pre' || ts === 'ble') && !(occ(cxx, czz) & 5) && rnd() < 0.2)) { arbre('chene', cxx, czz, 0.8 + rnd() * 0.5); ci++; } }
    // Haies bocagères (en 3D jusqu'au bord du sol proche)
    HAIES.forEach(function (e) {
      if (e.r > R_SOL + 4) return;
      var a = e.a, b = e.b, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(l / (leger ? 2.9 : 2.2));
      for (var t = 0; t < n; t++) {
        var u = (t + 0.5) / n, x = a[0] + (b[0] - a[0]) * u + entre(-0.4, 0.4), z = a[1] + (b[1] - a[1]) * u + entre(-0.4, 0.4), rr = Math.hypot(x, z);
        if (rr > R_SOL - 6 || rr < 70 || (occ(x, z) & 1)) continue;
        if (rnd() < 0.05) arbre('chene', x, z, 0.7 + rnd() * 0.4); else arbre(rnd() < 0.12 ? 'aubepine' : 'buisson', x, z, 0.85 + rnd() * 0.55);
      }
    });
    // Quelques arbres dans les jardins du village
    for (var jx = 0, e3 = 0; jx < 16 && e3 < 900; e3++) { var gx = entre(-70, 70), gz = entre(-70, 70), r0 = Math.hypot(gx, gz); if (r0 < 23 || r0 > 72 || !libre(gx, gz, 2.6) || !loinDesBats(gx, gz, 7)) continue; jx++; arbre(choix(['fruitier', 'fruitierRose', 'cypres', 'fruitier', 'noyer']), gx, gz, 0.75 + rnd() * 0.25); }

    // ---------------------------------------------------------------- Les établissements du village (posés directement dans le monde)
    var F = {};
    // La petite gare (billetterie) : façade sur la cour, quai et marquise côté voie, horloge, guichet « BILLETS »
    F.billetterie = function (P, g) {
      var m = maison(P, { w: 7.5, d: 7.5, H: 6.4, r: 1.45, mur: 'enduitCreme', soub: 0.5, soubMat: 'pierre', debS: 0.55, debN: 0.55 });
      [-1, 1].forEach(function (s) { maison(P.sous(s * 5.25, 0, 0), { w: 3, d: 6.6, H: 3.9, r: 1.0, mur: 'enduitCreme', soub: 0.5, soubMat: 'pierre', debS: 0.5, debN: 0.5 }); });
      P.mettre('pierre', boite(7.6, 0.18, 7.6, 0, 3.4, 0));
      var S = facade(P, 7.5, 7.5, 'S'), N = facade(P, 7.5, 7.5, 'N');
      porte(S, 0, 1.6, 2.6, { couleur: 'porteBleue', double: true, imposte: true });
      [-2.4, 2.4].forEach(function (x) { fenetre(S, x, 0.95, 1.05, 1.8, { volet: 'voletBleu', encadre: 'pierre' }); });
      [-2.4, 0, 2.4].forEach(function (x) { fenetre(S, x, 4.1, 0.95, 1.4, { volet: 'voletBleu', encadre: 'pierre' }); fenetre(N, x, 4.1, 0.95, 1.4, { volet: 'voletBleu', encadre: 'pierre' }); });
      [-2.4, 2.4].forEach(function (x) { fenetre(N, x, 0.95, 1.05, 1.8, { volet: false, encadre: 'pierre' }); }); porte(N, 0, 1.5, 2.6, { couleur: 'porteBleue', double: true, imposte: true });
      [-1, 1].forEach(function (s) {
        var Sw = facade(P.sous(s * 5.25, 0, 0), 3, 6.6, 'S'), Nw = facade(P.sous(s * 5.25, 0, 0), 3, 6.6, 'N');
        fenetre(Sw, 0, 0.95, 1.2, 1.7, { volet: false, encadre: 'pierre', allume: s > 0 ? 1 : 0.4 }); fenetre(Nw, 0, 0.95, 1.1, 1.7, { volet: false, encadre: 'pierre' });
      });
      poser(P, enseigne('BILLETS', 1.9, 0.42, '#1F4E8C', '#FFFFFF'), 5.25, 3.15, 3.34, 0, g);
      var nm = enseigne('FLORE', 2.6, 0.55, '#1F4E8C', '#FFFFFF', { cadre: '#E9EEF4', ep: 0.06 }); poser(P, nm, 0, 3.65, 3.83, 0, g); poser(P, nm.clone(), 0, 3.65, -3.83, PI, g);
      // Quai et marquise
      P.mettre('quai', boite(30, 0.55, 4.0, 0, 0, -5.75)); P.mettre('blanc', boite(30, 0.01, 0.12, 0, 0.55, -7.45)); P.mettre('pierre', boite(30, 0.08, 0.35, 0, 0.5, -7.6));
      for (var x = -6; x <= 6.1; x += 3) { P.mettre('ferVert', cyl(0.07, 0.09, 3.0, x, 0.55, -6.3, 8)); P.mettre('ferVert', boite(0.06, 0.06, 2.4, x, 3.4, -5.1)); }
      var mq = boite(14, 0.08, 3.6, 0, 0, 0); mq.rotateX(-0.08); mq.translate(0, 3.62, -5.55); P.mettre('zinc', mq);
      P.mettre('lambrequin', plaque(14, 0.35, 0, 3.15, -7.38, PI)); P.mettre('lambrequin', plaque(14, 0.35, 0, 3.15, -7.36, 0));
      banc(P, -3.5, -4.6, PI); banc(P, 3.8, -4.6, PI); lampadaire(P, -10, -6.2, 3.2); lampadaire(P, 10, -6.2, 3.2);
      P.mettre('boisBrut', boite(1.4, 0.08, 0.8, 8, 0.95, -5.2)); P.mettre('boisBrut', boite(0.6, 0.5, 0.45, 8.2, 1.03, -5.2)); P.mettre('porteBois', boite(0.5, 0.35, 0.4, 7.7, 1.03, -5.2));
      [[7.4, -4.9], [8.6, -4.9], [7.4, -5.5], [8.6, -5.5]].forEach(function (c) { P.mettre('fer', cyl(0.03, 0.03, 0.4, c[0], 0.55, c[1], 6)); });
      poser(P, enseigne('FLORE', 1.6, 0.36, '#1F4E8C', '#FFFFFF'), -8, 2.4, -7.5, PI, g); P.mettre('fer', cyl(0.04, 0.04, 2.6, -8.7, 0.55, -7.5, 6)); P.mettre('fer', cyl(0.04, 0.04, 2.6, -7.3, 0.55, -7.5, 6));
      horloge(P, g, 0, 2.95, -6.6, PI, 0.32, true);
      velo(P, -4.6, 4.6, 0.3, 'bleuFr'); velo(P, -5.6, 4.7, 0.2, 'ferVert'); banc(P, 3, 5.6, 0); lampadaire(P, -6.5, 5.5, 3.4);
      cheminee(P, -2.2, 0.6, yToit(m, 0.6) - 0.3, 1.4, false);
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
    F.mairie = function (P, g) {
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
    };
    // La vieille halle (hall des exposants) : piliers de pierre, charpente apparente, grand toit à quatre pans, étals colorés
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
      poser(P, enseigne('HALL A', 2.6, 0.45, '#4A3726', '#F1E7CF', { esp: 0.25 }), 0, 2.95, 8.35, 0, g); poser(P, enseigne('HALL A', 2.6, 0.45, '#4A3726', '#F1E7CF', { esp: 0.25 }), 0, 2.95, -8.35, PI, g);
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
      var bx = LD.boiteLocale(snap, inv, new THREE.Box3());
      if (g.children.length) { var bw = new THREE.Box3().setFromObject(g); [0, 1].forEach(function (i) { [0, 1].forEach(function (j) { [0, 1].forEach(function (k) { bx.expandByPoint(vb.set(i ? bw.max.x : bw.min.x, j ? bw.max.y : bw.min.y, k ? bw.max.z : bw.min.z).applyMatrix4(inv)); }); }); }); }
      b.haut = bx.max.y;
      // Boîte de clic orientée comme le bâtiment
      var sz = bx.getSize(new THREE.Vector3()), ct = bx.getCenter(new THREE.Vector3()).applyMatrix4(M);
      var px = new THREE.Mesh(new THREE.BoxGeometry(sz.x, sz.y, sz.z), new THREE.MeshBasicMaterial()); px.position.copy(ct); px.rotation.y = b.ry; px.visible = false; px.userData.bat = b.id; px.userData.y0 = ct.y; sc.add(px); proxies.push(px);
    });

    // ---------------------------------------------------------------- Le décor : maisons, fermes, granges, lavoir, four, fontaine, château d'eau
    function penMonde(x, z, ry) { return new Pen(LD, mat4(x, 0, z, ry)); }
    MAISONS.forEach(function (m) { maisonAuto(penMonde(m[0], m[1], m[2]), Object.assign({ w: m[3], d: m[4], etages: m[5] }, m[6])); });
    GRANGES.forEach(function (gr) {
      var P = penMonde(gr[0], gr[1], gr[2]), w = gr[3], d = gr[4];
      if (gr[5] === 'hangar') {
        P.mettre('pise', boite(w, 4.6, 0.5, 0, 0, -d / 2 + 0.25));
        [-w / 2 + 0.2, -w / 6, w / 6, w / 2 - 0.2].forEach(function (x) { P.mettre('pierre', boite(0.4, 0.4, 0.4, x, 0, d / 2 - 0.3)); P.mettre('poutre', boite(0.24, 4.2, 0.24, x, 0.4, d / 2 - 0.3)); });
        P.mettre('poutre', boite(w, 0.26, 0.26, 0, 4.4, d / 2 - 0.3)); [-1, 1].forEach(function (s) { P.mettre('pise', boite(0.5, 4.6, d - 0.6, s * (w / 2 - 0.25), 0, -0.3)); });
        var sh = new THREE.Shape(); sh.moveTo(-d / 2, 4.6); sh.lineTo(d / 2, 4.6); sh.lineTo(0, 4.6 + 1.5); sh.lineTo(-d / 2, 4.6); var gp = extr(sh, w); gp.translate(0, 0, -w / 2); gp.rotateY(PI / 2); uvMonde(gp); P.mettre('boisGris', gp);
        toit2(P, w, d, 4.6, 1.5, { toit: 'tuile2', debS: 0.6, debN: 0.5 });
        for (var k = 0; k < 5; k++) { botte(P, -w / 2 + 1.4 + k * 1.35, 0.6, 0); botte(P, -w / 2 + 1.4 + k * 1.35, -1.0, 0); }
        P.mettre('paille', boite(w - 1.5, 0.9, d - 2.4, 0, 1.5, -0.8));
      } else {
        maison(P, { w: w, d: d, H: 5.6, r: 1.6, mur: choix(['pise', 'pise2']), toit: 'tuile2', debS: 0.6, debN: 0.6 });
        var Fg = facade(P, w, d, 'S'); grange(Fg, -w / 4, 3.4, 3.6, { ouvert: true }); grange(Fg, w / 4, 3.4, 3.6, {}); Fg.mettre('ombre', boite(1.4, 1.2, 0.03, 0, 4.0, 0));
        var Fe = facade(P, w, d, 'E'); Fe.mettre('boisGris', boite(d * 0.6, 1.4, 0.05, 0, 5.4, 0.02)); Fe.mettre('ombre', boite(1.2, 1.0, 0.03, 0, 4.3, 0.05));
      }
    });
    // Les trains, barrières et objets animés sont remplis plus bas
    var BARRIERES = [], TRAIN = {};
    (function () {
      var P = new Pen(LD);
      // Cours de ferme : murs de clôture en pisé coiffés de tuiles, portails, puits, tracteurs, bottes, charrette
      murClos(P, -82, -13, -82, -3, 2.0); murClos(P, -82, -3, -73, -3, 2.0); murClos(P, -67, -3, -65.2, -3, 2.0);
      [-73, -67].forEach(function (x) { P.mettre('pise', boite(0.7, 2.6, 0.7, x, 0, -3)); P.mettre('tuile', boite(0.9, 0.08, 0.9, x, 2.6, -3)); });
      puits(P, -76, -10); tracteur(P, -66, -15.5, 0.4); botte(P, -79, -15.5, 0.3); botte(P, -79.5, -13.6, 0.1);
      POULES.push(new THREE.Vector3(-72, 0, -9), new THREE.Vector3(-70.5, 0, -8), new THREE.Vector3(-73.5, 0, -7.2), new THREE.Vector3(-69, 0, -10.5), new THREE.Vector3(-71, 0, -6.4));
      murClos(P, 82, -14.6, 89, -14.6, 2.0); murClos(P, 95, -14.6, 104, -14.6, 2.0);
      [89, 95].forEach(function (x) { P.mettre('pise', boite(0.7, 2.6, 0.7, x, 0, -14.6)); P.mettre('tuile', boite(0.9, 0.08, 0.9, x, 2.6, -14.6)); });
      tracteur(P, 99, -22, -0.6); puits(P, 86, -20); botte(P, 101, -17, 0);
      murClos(P, 20, -64.5, 27, -64.5, 1.8); murClos(P, 33, -64.5, 40, -64.5, 1.8); tracteur(P, 36, -70, 2.6);
      [27, 33].forEach(function (x) { P.mettre('pise', boite(0.7, 2.3, 0.7, x, 0, -64.5)); P.mettre('tuile', boite(0.9, 0.08, 0.9, x, 2.3, -64.5)); });
      var ch = P.sous(-64, 0, 60, 0.9); ch.mettre('boisBrut', boite(1.6, 0.12, 3.0, 0, 0.9, 0)); [-1, 1].forEach(function (s) { var r = new THREE.CylinderGeometry(0.62, 0.62, 0.08, 14); r.rotateZ(PI / 2); r.translate(s * 0.9, 0.62, 0); ch.mettre('boisSombre', r); }); ch.mettre('paille', boite(1.5, 0.9, 2.6, 0, 1.0, 0));
      // Le lavoir sur le bief
      var Lv = penMonde(DIVERS.lavoir[0], DIVERS.lavoir[1], DIVERS.lavoir[2]);
      Lv.mettre('pise', boite(7.5, 2.8, 0.45, 0, 0, -2.1)); [-3.55, -1.2, 1.2, 3.55].forEach(function (x) { Lv.mettre('pierre', boite(0.35, 0.35, 0.35, x, 0, 2.0)); Lv.mettre('poutre', boite(0.2, 2.45, 0.2, x, 0.35, 2.0)); });
      Lv.mettre('poutre', boite(7.6, 0.22, 0.22, 0, 2.8, 2.0)); var sh2 = new THREE.Shape(); sh2.moveTo(-2.3, 2.8); sh2.lineTo(2.3, 2.8); sh2.lineTo(0, 3.9); sh2.lineTo(-2.3, 2.8); var gp2 = extr(sh2, 7.5); gp2.translate(0, 0, -3.75); gp2.rotateY(PI / 2); uvMonde(gp2); Lv.mettre('boisGris', gp2);
      toit2(Lv, 7.5, 4.6, 2.8, 1.1, { toit: 'tuile2', debS: 0.6, debN: 0.4, gouttiere: false });
      Lv.mettre('pierre', boite(6.4, 0.45, 0.35, 0, 0, 1.3)); Lv.mettre('pierre', boite(6.4, 0.45, 0.35, 0, 0, -1.4)); Lv.mettre('pierre', boite(0.35, 0.45, 2.4, -3.1, 0, 0)); Lv.mettre('pierre', boite(0.35, 0.45, 2.4, 3.1, 0, 0));
      for (var k2 = 0; k2 < 5; k2++) { var pl = boite(0.9, 0.1, 0.55, 0, 0, 0); pl.rotateX(-0.45); pl.translate(-2.4 + k2 * 1.2, 0.42, 1.05); Lv.mettre('pierre', pl); }
      var ev = new THREE.PlaneGeometry(5.9, 2.4); ev.rotateX(-PI / 2); ev.translate(0, 0.32, -0.05); Lv.mettre('eau', ev);
      GENS.push({ P: Lv, lx: -1.2, lz: 1.9, lry: PI }); GENS.push({ P: Lv, lx: 1.6, lz: 1.9, lry: PI });
      // Le four à pain
      var Fo = penMonde(DIVERS.four[0], DIVERS.four[1], DIVERS.four[2]);
      var mf = maison(Fo, { w: 3.8, d: 3.4, H: 2.5, r: 0.9, mur: 'pise3', toit: 'tuile' }); porte(facade(Fo, 3.8, 3.4, 'S'), 0, 0.9, 1.8, { couleur: 'porteBois' });
      Fo.mettre('pise3', boite(2.6, 1.1, 2.0, 0, 0, -2.7)); var vo = new THREE.CylinderGeometry(1.3, 1.3, 2.0, 14, 1, false, 0, PI); vo.rotateX(PI / 2); vo.rotateZ(PI / 2); vo.translate(0, 1.1, -2.7); Fo.mettre('tuile', uvEch(vo, 4, 2));
      cheminee(Fo, 1.1, -0.4, yToit(mf, 0.4) - 0.3, 1.3, true);
      for (var b2 = 0; b2 < 3; b2++) for (var b3 = 0; b3 < 6; b3++) { var bu = new THREE.CylinderGeometry(0.11, 0.11, 1.0, 7); bu.rotateX(PI / 2); bu.translate(2.3 + (b3 % 3) * 0.2 + (b2 % 2) * 0.1, 0.11 + b2 * 0.2, -0.8 + b3 * 0.32); Fo.mettre('boisBrut', bu); }
      // La fontaine de la place
      var Fn = penMonde(DIVERS.fontaine[0], DIVERS.fontaine[1], 0.8);
      Fn.mettre('pierre', cyl(1.55, 1.6, 0.6, 0, 0, 0, 8)); var ef = new THREE.CircleGeometry(1.35, 8); ef.rotateX(-PI / 2); ef.translate(0, 0.55, 0); Fn.mettre('eau', ef);
      Fn.mettre('pierre', boite(0.45, 1.7, 0.45, 0, 0.3, 0)); Fn.mettre('pierre', boite(0.62, 0.14, 0.62, 0, 2.0, 0)); Fn.mettre('pierre', boule(0.2, 0, 2.3, 0, 1, 1.1, 1, 1));
      [-1, 1].forEach(function (s) { var bec = new THREE.CylinderGeometry(0.04, 0.04, 0.4, 6); bec.rotateX(PI / 2); bec.translate(0, 1.5, s * 0.4); Fn.mettre('bronze', bec); var jet = new THREE.CylinderGeometry(0.025, 0.04, 0.95, 6); jet.translate(0, 1.05, s * 0.62); Fn.mettre('eau', jet); });
      // Le château d'eau dans les champs
      var Ce = penMonde(DIVERS.chateau[0], DIVERS.chateau[1], 0);
      Ce.mettre('beton', cyl(1.7, 2.0, 17, 0, 0, 0, 20)); var cu = new THREE.LatheGeometry([[1.7, 0], [3.2, 1.6], [4.8, 3.2], [5.0, 3.4], [5.0, 6.2], [4.9, 6.4]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 28); cu.translate(0, 16.4, 0); Ce.mettre('beton', cu);
      Ce.mettre('beton', cyl(0.4, 5.1, 1.4, 0, 22.8, 0, 28)); var gg = new THREE.CylinderGeometry(5.15, 5.15, 0.9, 28, 1, true); gg.translate(0, 23.5, 0); Ce.mettre('grille', uvEch(gg, 32, 1));
      Ce.mettre('porteBleue', boite(1.0, 2.1, 0.1, 0, 0, 1.95));
      // La croix du carrefour
      var Cx = penMonde(5.4, -61, 0.4); Cx.mettre('pierre', boite(1.4, 0.35, 1.4, 0, 0, 0)); Cx.mettre('pierre', boite(0.8, 1.2, 0.8, 0, 0.35, 0)); Cx.mettre('fer', boite(0.09, 2.2, 0.09, 0, 1.55, 0)); Cx.mettre('fer', boite(1.0, 0.08, 0.08, 0, 3.0, 0));
      // Panneaux d'entrée du village
      [[R_L[0], 0.62, 1], [R_L[1], 0.42, -1], [R_L[2], 0.5, 1], [R_L[3], 0.5, -1]].forEach(function (a) {
        var i = Math.floor(a[0].length * a[1]), p = a[0][i], q = a[0][i + 1], ang = Math.atan2(q[0] - p[0], q[1] - p[1]), dd = decale([p, q], 4.4 * a[2])[0];
        var Pn = penMonde(dd[0], dd[1], ang + PI);
        Pn.mettre('zinc', cyl(0.04, 0.04, 2.1, -0.55, 0, 0, 6)); Pn.mettre('zinc', cyl(0.04, 0.04, 2.1, 0.55, 0, 0, 6));
        var pnn = enseigne('FLORE', 1.5, 0.55, '#FFFFFF', '#1A1A1A', { cadre: '#C8352B', ep: 0.14, esp: 0.12 }); poser(Pn, pnn, 0, 1.75, 0.05, 0, sc); poser(Pn, pnn.clone(), 0, 1.75, -0.05, PI, sc);
      });
      // Lampadaires et bancs de la place
      [30, 60, 120, 150, 210, 240, 300, 330].forEach(function (d) { var a = d * PI / 180; lampadaire(P, Math.cos(a) * 12.9, Math.sin(a) * 12.9, 3.6); });
      [[14.5, -6.5, -1.9], [6.5, -15, -2.6], [16, 7, 1.9], [7.5, 15.5, 2.7], [-9.4, -10.4, -2.36]].forEach(function (b) { banc(P, b[0], b[1], b[2]); });
      // Le terrain de boules sous les platanes
      var Bo = penMonde(-11.5, -12.5, PI / 4); Bo.mettre('boisBrut', boite(12, 0.12, 0.1, 0, 0, -2.2)); Bo.mettre('boisBrut', boite(12, 0.12, 0.1, 0, 0, 2.2));
      [[-1.5, 0.3], [-1.2, -0.4], [-0.6, 0.1], [-1.8, -0.2], [-0.9, 0.6]].forEach(function (c, i) { Bo.mettre(i === 4 ? 'citron' : 'zinc', boule(i === 4 ? 0.03 : 0.045, c[0], i === 4 ? 0.03 : 0.045, c[1], 1, 1, 1, 1)); });
      [[3.5, -0.4, -PI / 2], [4.3, 0.5, -PI / 2], [2.6, 1.3, -2.2], [4.8, -1.4, -1.2]].forEach(function (c) { GENS.push({ P: Bo, lx: c[0], lz: c[1], lry: c[2] }); });
      // Poteaux électriques le long de la route de l'est (côté sud)
      var fils = [], prev = null;
      for (var xe = 70; xe < 136; xe += 26) {
        var ze = -3.5 + (xe - 80) * (-3 / 35) + 8.5, Pe = penMonde(xe, ze, 0);
        Pe.mettre('boisSombre', cyl(0.11, 0.14, 8.5, 0, 0, 0, 7)); Pe.mettre('boisSombre', boite(1.6, 0.1, 0.1, 0, 7.9, 0));
        [-0.7, 0, 0.7].forEach(function (o) { Pe.mettre('blanc', cyl(0.04, 0.05, 0.16, o, 8.0, 0, 6)); if (prev) fils.push([new THREE.Vector3(prev.x + o, 8.15, prev.z), new THREE.Vector3(xe + o, 8.15, ze)]); });
        prev = { x: xe, z: ze };
      }
      var lp = [];
      fils.forEach(function (f) { for (var k = 0; k < 10; k++) { var a = f[0].clone().lerp(f[1], k / 10), b = f[0].clone().lerp(f[1], (k + 1) / 10); a.y -= Math.sin(k / 10 * PI) * 0.7; b.y -= Math.sin((k + 1) / 10 * PI) * 0.7; lp.push(a, b); } });
      if (lp.length) sc.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lp), new THREE.LineBasicMaterial({ color: '#3A3A38', transparent: true, opacity: 0.6 })));
      // Clôture du pré aux vaches
      cloture(P, [[73, 28], [101, 28], [101, 54], [73, 54], [73, 30]]);
      // Les ponts sur le bief
      [pontR1, pontR2].forEach(function (p) {
        if (!p) return; var Pb = penMonde(p.x, p.z, p.a);
        Pb.mettre('pierre', boite(7.4, 0.5, 6.4, 0, -0.2, 0)); [-1, 1].forEach(function (s) { Pb.mettre('pierre', boite(0.45, 0.75, 7.0, s * 3.9, 0, 0)); Pb.mettre('pierre', boite(0.55, 0.1, 7.1, s * 3.9, 0.75, 0)); });
      });
      // La voie ferrée : rails, traverses, passage à niveau
      var a = new THREE.Vector3(RAIL[0][0], 0, RAIL[0][1]), b = new THREE.Vector3(RAIL[1][0], 0, RAIL[1][1]), dir = b.clone().sub(a), L = dir.length(); dir.normalize();
      var ang = Math.atan2(dir.x, dir.z), Pr = penMonde((a.x + b.x) / 2, (a.z + b.z) / 2, ang);
      Pr.mettre('ballast', boite(3.0, 0.3, L, 0, -0.05, 0));
      [-0.72, 0.72].forEach(function (s) { Pr.mettre('rail', boite(0.08, 0.16, L, s, 0.25, 0)); });
      var n = Math.floor(L / 0.65), tr = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.12, 0.24), MAT.traverse, n), mm = new THREE.Matrix4(), qa = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ang, 0));
      for (var kk = 0; kk < n; kk++) { var pk = a.clone().addScaledVector(dir, kk * 0.65 + 0.3); mm.compose(new THREE.Vector3(pk.x, 0.2, pk.z), qa, new THREE.Vector3(1, 1, 1)); tr.setMatrixAt(kk, mm); }
      tr.receiveShadow = true; sc.add(tr);
      if (passage) {
        var Pv = penMonde(passage.x, passage.z, ang);
        Pv.mettre('quai', boite(3.2, 0.32, 6.4, 0, -0.04, 0));
        [[-1, 1], [1, -1]].forEach(function (c) {
          var bx = c[0] * 3.4, bz = c[1] * 4.2;
          Pv.mettre('blanc', boite(0.3, 1.1, 0.3, bx, 0, bz)); Pv.mettre('noir', boite(0.36, 0.3, 0.36, bx, 0.8, bz));
          var piv = new THREE.Group(), bras = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 5.2).translate(0, 0, -c[1] * 2.6), MAT.barriere); bras.castShadow = true; piv.add(bras);
          poser(Pv, piv, bx, 1.0, bz, 0, sc); BARRIERES.push(piv);
          var cr = Pv.sous(bx + c[0] * 0.9, 0, bz); cr.mettre('blanc', cyl(0.04, 0.04, 2.6, 0, 0, 0, 6)); [0.6, -0.6].forEach(function (r) { var bb = boite(1.2, 0.18, 0.03, 0, 0, 0); bb.rotateZ(r); bb.translate(0, 2.35, 0.05); cr.mettre('barriere', bb); });
          cr.mettre('noir', boite(0.5, 0.25, 0.12, 0, 1.75, 0.05)); cr.mettre('rouge', boule(0.07, -0.13, 1.75, 0.12, 1, 1, 1, 0)); cr.mettre('rouge', boule(0.07, 0.13, 1.75, 0.12, 1, 1, 1, 0));
        });
      }
      TRAIN.dir = dir; TRAIN.a = a; TRAIN.L = L; TRAIN.ang = ang;
    })();
    LD.faire(sc);

    // ---------------------------------------------------------------- Les hameaux voisins, au loin (simples, sans ombres)
    var LH = new Lot();
    [[0.35, 330], [1.95, 300], [3.25, 380], [4.55, 320], [5.55, 420]].forEach(function (h) {
      var hx = Math.sin(h[0]) * h[1], hz = -Math.cos(h[0]) * h[1], n = 5 + Math.floor(rnd() * 4);
      for (var i = 0; i < n; i++) {
        var a = rnd() * TAU, r = 6 + rnd() * 22, w = entre(9, 15), d = entre(7, 9.5), et = rnd() < 0.6 ? 6.2 : 3.6;
        maison(new Pen(LH, mat4(hx + Math.cos(a) * r, 0, hz + Math.sin(a) * r, choix([0, PI / 2, 0.2, -0.3]))), { w: w, d: d, H: et, r: d * 0.15, mur: choix(['pise', 'pise2', 'enduit']), toit: choix(['tuile', 'tuile2']), gouttiere: false, chevrons: false, soub: 0.5 });
        arbre('noyer', hx + Math.cos(a + 0.6) * (r + 8), hz + Math.sin(a + 0.6) * (r + 8), 0.9);
      }
      var Pc = new Pen(LH, mat4(hx, 0, hz, rnd() * PI));
      Pc.mettre('enduitSable', boite(12, 7, 7, 0, 0, 0)); toit2(Pc, 12, 7, 7, 2.4, { toit: 'tuile2', gouttiere: false, chevrons: false });
      Pc.mettre('pierre', boite(3.6, 15, 3.6, -7.6, 0, 0)); Pc.mettre('ardoise', pyramide(3.8, 6, -7.6, 15, 0));
    });
    LH.faire(sc, false);

    // ---------------------------------------------------------------- La marguerite du rond-point : bordure de pierre, pelouse bombée, massif fleuri, marguerite sculptée
    (function () {
      var L = new Lot(), P = new Pen(L), g = new THREE.Group();
      P.mettre('pierre', new THREE.LatheGeometry([[5.2, 0], [5.55, 0], [5.55, 0.2], [5.25, 0.24], [5.2, 0.24]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 48));
      var dome = new THREE.SphereGeometry(5.25, 40, 8, 0, TAU, 0, 0.32), kd = 0.55 / (5.25 * (1 - Math.cos(0.32))); dome.scale(1, kd, 1); dome.translate(0, 0.2 - 5.25 * Math.cos(0.32) * kd, 0); P.mettre('herbe', dome);
      var buis = new THREE.TorusGeometry(3.4, 0.28, 8, 48); buis.rotateX(PI / 2); buis.translate(0, 0.58, 0); P.mettre('buis', buis);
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

    // ---------------------------------------------------------------- L'eau : le bief, l'étang, nénuphars et roseaux
    (function () {
      function ruban(pts, larg) {
        var pos = [], uv = [], idx = [], dist = 0;
        for (var i = 0; i < pts.length; i++) {
          var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l;
          if (i) dist += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          var w2 = larg / 2 * (0.9 + 0.2 * Math.sin(i * 0.7));
          pos.push(pts[i][0] + nx * w2, 0.06, pts[i][1] + nz * w2, pts[i][0] - nx * w2, 0.06, pts[i][1] - nz * w2); uv.push(0, dist / 4, 1, dist / 4);
          if (i) { var k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
        }
        var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
        var nn = g.attributes.normal; for (var j = 0; j < nn.count; j++) nn.setXYZ(j, 0, 1, 0);
        return g;
      }
      var tb = T.eau.clone(); tb.needsUpdate = true; var mb = eauMat.clone(); mb.normalMap = tb; mb.side = THREE.DoubleSide; EAUX.push({ t: tb, v: 0.18 });
      var bief = new THREE.Mesh(ruban(BIEF_L.filter(function (p) { return Math.hypot(p[0], p[1]) < R_SOL; }), 3.2), mb); bief.receiveShadow = true; sc.add(bief);
      var sh = new THREE.Shape(); ETANG_PTS.forEach(function (p, i) { if (i) sh.lineTo(p[0], -p[1]); else sh.moveTo(p[0], -p[1]); });
      var eg = new THREE.ShapeGeometry(sh, 4); eg.rotateX(-PI / 2); var up = eg.attributes.uv, pq = eg.attributes.position; for (var i = 0; i < up.count; i++) up.setXY(i, pq.getX(i) / 6, pq.getZ(i) / 6); eg.translate(0, 0.07, 0);
      var te = T.eau.clone(); te.needsUpdate = true; var me = eauMat.clone(); me.normalMap = te; me.color.set('#3A625E'); me.side = THREE.DoubleSide; EAUX.push({ t: te, v: 0.02 });
      var et = new THREE.Mesh(eg, me); et.receiveShadow = true; sc.add(et);
      var nen = [], mm = new THREE.Matrix4();
      for (var k = 0; k < 34; k++) { var a = rnd() * TAU, r = ETANG.r * (0.45 + rnd() * 0.4); nen.push([ETANG.x + Math.cos(a) * r, ETANG.z + Math.sin(a) * r * 0.8]); }
      var ng = new THREE.CircleGeometry(0.42, 10, 0.4, TAU - 0.5); ng.rotateX(-PI / 2);
      var nm = new THREE.InstancedMesh(ng, new THREE.MeshStandardMaterial({ color: '#4E7A3A', roughness: 0.6 }), nen.length);
      nen.forEach(function (p, i) { var s = 0.7 + rnd() * 0.7; mm.compose(new THREE.Vector3(p[0], 0.09, p[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * TAU, 0)), new THREE.Vector3(s, 1, s)); nm.setMatrixAt(i, mm); }); sc.add(nm);
      var fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshStandardMaterial({ color: '#F6E6EE', roughness: 0.6 }), 10);
      for (k = 0; k < 10; k++) { mm.makeTranslation(nen[k][0] + 0.1, 0.16, nen[k][1]); fl.setMatrixAt(k, mm); } sc.add(fl);
      // Roseaux
      var ro = [], rg = new THREE.BufferGeometry(), rp = [];
      for (var b = 0; b < 7; b++) { var a2 = b / 7 * TAU + rnd() * 0.3, hh = 1.4 + rnd() * 0.8, lx = Math.cos(a2) * 0.25, lz = Math.sin(a2) * 0.25; rp.push(-0.03, 0, 0, 0.03, 0, 0, lx * 1.6, hh, lz * 1.6, 0, 0, -0.03, 0, 0, 0.03, lx * 1.6, hh, lz * 1.6); }
      rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.computeVertexNormals();
      anneauEtang(0.4).forEach(function (p) { if (rnd() < 0.75) ro.push([p[0] + entre(-0.8, 0.8), p[1] + entre(-0.8, 0.8)]); });
      BIEF_L.forEach(function (p, i) { if (i % 3 === 0 && rnd() < 0.5 && Math.hypot(p[0], p[1]) < R_SOL - 10) { var q = decale([BIEF_L[Math.max(0, i - 1)], p, BIEF_L[Math.min(BIEF_L.length - 1, i + 1)]], (rnd() < 0.5 ? -1 : 1) * 1.9)[1]; ro.push(q); } });
      var rm = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ color: '#7E9A4A', roughness: 0.8, side: THREE.DoubleSide }), ro.length);
      ro.forEach(function (p, i) { var s = 0.7 + rnd() * 0.6; mm.compose(new THREE.Vector3(p[0], 0, p[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * TAU, 0)), new THREE.Vector3(s, s, s)); rm.setMatrixAt(i, mm); });
      rm.castShadow = true; sc.add(rm);
      // Ponton de pêche
      var L = new Lot(), P = new Pen(L, mat4(ETANG.x - 10.5, 0, ETANG.z - 5, -0.9));
      P.mettre('boisBrut', boite(1.4, 0.1, 5, 0, 0.35, 0)); [[-0.6, -2.3], [0.6, -2.3], [-0.6, 0], [0.6, 0], [-0.6, 2.3], [0.6, 2.3]].forEach(function (c) { P.mettre('poutre', boite(0.12, 0.6, 0.12, c[0], -0.2, c[1])); });
      L.faire(sc);
      GENS.push({ P: P, lx: 0, lz: 2.1, lry: 0 });
    })();

    // ---------------------------------------------------------------- Le sol : proche (peint finement) et lointain (la plaine à perte de vue)
    // Ombre douce sous les arbres, peinte sur le sol proche
    Object.keys(ARBRES).forEach(function (k) { var rr = { platane: 4.2, chene: 4.4, noyer: 4, peuplier: 1.8, fruitier: 2.2, fruitierRose: 2.2, saule: 3.6, cypres: 1.2, cedre: 4, buisson: 1.4, aubepine: 1.4 }[k]; ARBRES[k].forEach(function (a) { if (Math.hypot(a.x, a.z) < R_SOL) tache(sx, a.x, a.z, rr * a.s, '35,45,20', 0.28); }); });
    sx.setTransform(1, 0, 0, 1, 0, 0);
    for (var gr = 0; gr < 90000; gr++) { sx.fillStyle = gr % 3 ? 'rgba(40,40,20,.08)' : 'rgba(255,255,230,.07)'; sx.fillRect(rnd() * TPX, rnd() * TPX, 1, 1); }
    var solTex = texture(solC); solTex.wrapS = solTex.wrapT = THREE.ClampToEdgeWrapping;
    var loinC = toile(1024), lc = loinC.getContext('2d'), KL = 1024 / (2 * R_LOIN);
    lc.setTransform(KL, 0, 0, KL, R_LOIN * KL, R_LOIN * KL);
    lc.fillStyle = '#7FA556'; lc.fillRect(-R_LOIN, -R_LOIN, 2 * R_LOIN, 2 * R_LOIN);
    CELLS.forEach(function (ch) { peindreChamp(lc, ch, false); });
    HAIES.forEach(function (e) { trace(lc, [e.a, e.b]); lc.strokeStyle = 'rgba(62,92,44,.9)'; lc.lineWidth = 3.6; lc.stroke(); });
    [CHEMINS[4], CHEMINS[5], CHEMINS[6], CHEMINS[8]].forEach(function (p) { trace(lc, p); lc.strokeStyle = '#BCA27E'; lc.lineWidth = 3; lc.stroke(); });
    ROUTES.forEach(function (p) { var q = p.slice(); var d0 = q[q.length - 1], d1 = q[q.length - 2]; if (Math.hypot(q[0][0], q[0][1]) > 100) { q.unshift([q[0][0] * 4, q[0][1] * 4]); } else q.push([d0[0] + (d0[0] - d1[0]) * 12, d0[1] + (d0[1] - d1[1]) * 12]); trace(lc, q); lc.strokeStyle = '#6F6E69'; lc.lineWidth = 6; lc.stroke(); });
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
    var solGeo = new THREE.CircleGeometry(R_SOL, 160); solGeo.rotateX(-PI / 2);
    var sol = new THREE.Mesh(solGeo, matSol(solTex, R_SOL, false)); sol.receiveShadow = true; sc.add(sol);
    var loinGeo = new THREE.RingGeometry(R_SOL - 0.6, R_LOIN, 160, 8); loinGeo.rotateX(-PI / 2); loinGeo.translate(0, -0.04, 0);
    var loin = new THREE.Mesh(loinGeo, matSol(loinTex, R_LOIN, true)); loin.receiveShadow = true; sc.add(loin);
    // Les arbres du lointain : haies bocagères, bosquets, peupliers
    var LOIN = [];
    HAIES.forEach(function (e) {
      if (e.r < R_SOL - 2 || e.r > 480) return;
      var l = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), n = Math.floor(l / 7);
      for (var t = 0; t < n; t++) if (rnd() < 0.5) { var u = (t + 0.5) / n; LOIN.push([e.a[0] + (e.b[0] - e.a[0]) * u + entre(-1, 1), e.a[1] + (e.b[1] - e.a[1]) * u + entre(-1, 1), rnd() < 0.18 ? 1 : 0, 0.8 + rnd() * 0.6]); }
    });
    CELLS.forEach(function (c) { if (c.rr < R_SOL + 10 || c.rr > 480 || (c.type !== 'pre' && c.type !== 'jachere') || rnd() < 0.5) return; for (var k = 0; k < 7; k++) { var x = c.cx + entre(-10, 10), z = c.cz + entre(-10, 10); if (dedans(c.q, x, z, 2)) LOIN.push([x, z, 0, 0.8 + rnd() * 0.5]); } });
    if (LOIN.length > (leger ? 600 : 1100)) LOIN.length = leger ? 600 : 1100;

    // ---------------------------------------------------------------- Arbres, haies, maïs : instanciés, avec un peu de vent dans les feuilles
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
      aubepine: function () { return { c: couronne(nuageDe(4, 0, 1.0, 0, 1.0, 0.4, 1.0, 0.75, 1.15, 0.85), 0, '#6E8A52', '#F3F0E6', '#FFFFFF') }; }
    };
    var mi = new THREE.Matrix4(), qi = new THREE.Quaternion(), vi = new THREE.Vector3(), si = new THREE.Vector3(), ci = new THREE.Color(), ei = new THREE.Euler();
    function planter(liste, pc, ombres) {
      var ic = new THREE.InstancedMesh(pc.c, feuilleMat, liste.length), it = pc.t ? new THREE.InstancedMesh(pc.t, pc.tm, liste.length) : null;
      liste.forEach(function (a, i) {
        qi.setFromEuler(ei.set(0, a.ry, 0)); si.set(a.s, a.s * a.t, a.s); vi.set(a.x, 0, a.z); mi.compose(vi, qi, si);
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
      LOIN.forEach(function (a) { (a[2] ? l1 : l0).push({ x: a[0], z: a[1], s: a[3], ry: rnd() * TAU, t: 0.9 + rnd() * 0.2 }); });
      if (l0.length) planter(l0, g0, false); if (l1.length) planter(l1, g1, false);
    })();
    // Le maïs et les bottes de foin, dans leurs champs
    (function () {
      var pieds = [], bottes = [];
      CHAMPS.forEach(function (ch) {
        if (ch.type !== 'mais' && ch.type !== 'foin') return;
        var ca = Math.cos(ch.a), sa = Math.sin(ch.a), pasR = ch.type === 'mais' ? (leger ? 2.0 : 1.5) : 9, pasP = ch.type === 'mais' ? (leger ? 1.5 : 1.1) : 7;
        for (var u = -28; u < 28; u += pasR) for (var v = -28; v < 28; v += pasP) {
          var x = ch.cx + u * ca - v * sa + (ch.type === 'foin' ? entre(-2, 2) : entre(-0.1, 0.1)), z = ch.cz + u * sa + v * ca + (ch.type === 'foin' ? entre(-2, 2) : 0);
          if (Math.hypot(x, z) > R_SOL - 4) continue;
          if (!dedans(ch.q, x, z, ch.type === 'mais' ? 1.6 : 3.5) || (occ(x, z) & 1)) continue;
          if (ch.type === 'mais') pieds.push([x, z]); else if (rnd() < 0.6) bottes.push([x, z, ch.a + (rnd() < 0.5 ? 0 : PI / 2)]);
        }
      });
      var gs = [], st = new THREE.BoxGeometry(0.05, 2.1, 0.05); st.translate(0, 1.05, 0); gs.push(st.toNonIndexed());
      for (var i = 0; i < 4; i++) { var f = new THREE.PlaneGeometry(0.14, 1.0, 1, 3), p = f.attributes.position; for (var k = 0; k < p.count; k++) { var y = p.getY(k) + 0.5; p.setZ(k, y * y * 0.35); p.setY(k, y * 0.85); } f.rotateX(-0.5); f.rotateY(i * 2.4); f.translate(0, 0.5 + i * 0.35, 0); gs.push(f.toNonIndexed()); }
      var pan = new THREE.ConeGeometry(0.06, 0.4, 4); pan.translate(0, 2.25, 0); gs.push(pan.toNonIndexed());
      gs.forEach(function (g) { var p = g.attributes.position, c = new Float32Array(p.count * 3), cc = new THREE.Color(); for (var k = 0; k < p.count; k++) { var hy = p.getY(k) / 2.4; cc.set('#4E7A2E').lerp(new THREE.Color(hy > 0.9 ? '#D6C07A' : '#9DBB55'), hy); c[k * 3] = cc.r; c[k * 3 + 1] = cc.g; c[k * 3 + 2] = cc.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); });
      var pg = BGU.mergeGeometries(gs); pg.computeVertexNormals();
      var mm = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), Math.max(1, pieds.length));
      pieds.forEach(function (p, i) { var s = 0.8 + rnd() * 0.35; mi.compose(vi.set(p[0], 0, p[1]), qi.setFromEuler(ei.set(entre(-0.06, 0.06), rnd() * TAU, entre(-0.06, 0.06))), si.set(s, s, s)); mm.setMatrixAt(i, mi); });
      mm.count = pieds.length; mm.receiveShadow = true; sc.add(mm);
      var bg = new THREE.CylinderGeometry(0.75, 0.75, 1.2, 16); bg.rotateZ(PI / 2); bg.translate(0, 0.75, 0); uvEch(bg, 4.7, 1.2);
      var bm = new THREE.InstancedMesh(bg, MAT.paille, Math.max(1, bottes.length));
      bottes.forEach(function (b, i) { mi.compose(vi.set(b[0], 0, b[1]), qi.setFromEuler(ei.set(0, b[2], 0)), si.set(1, 1, 1)); bm.setMatrixAt(i, mi); });
      bm.count = bottes.length; bm.castShadow = true; bm.receiveShadow = true; sc.add(bm);
    })();
    // Touffes d'herbe et fleurs des champs : le gazon du village et les prés, vus de près
    (function () {
      var touffes = [], fleurs = [], n = leger ? 2600 : 6500, essais = 0;
      while (touffes.length < n && essais < n * 6) {
        essais++;
        var a = rnd() * TAU, r = 12 + Math.sqrt(rnd()) * 108, x = Math.cos(a) * r, z = Math.sin(a) * r, o = occ(x, z);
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
      touffes.forEach(function (p, i) { var s = 0.7 + rnd() * 0.8; mi.compose(vi.set(p[0], 0.02, p[1]), qi.setFromEuler(ei.set(0, rnd() * TAU, 0)), si.set(s, s * (0.8 + rnd() * 0.5), s)); tm.setMatrixAt(i, mi); });
      tm.receiveShadow = true; sc.add(tm);
      var fg = new THREE.IcosahedronGeometry(0.07, 0); fg.scale(1, 0.5, 1); fg.translate(0, 0.3, 0);
      var fm = new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ roughness: 0.7 }), Math.max(1, fleurs.length)), tons = ['#FFFFFF', '#F7F2E4', '#F2D24A', '#B48ACB', '#F4F1EA', '#E9A6BC'];
      fleurs.forEach(function (p, i) { var s = 0.8 + rnd() * 0.6; mi.compose(vi.set(p[0], 0, p[1]), qi.identity(), si.set(s, s, s)); fm.setMatrixAt(i, mi); fm.setColorAt(i, ci.set(tons[i % tons.length])); });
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

    // ---------------------------------------------------------------- La vie : promeneurs, gens du village, vaches, canards, poules, oiseaux, fumées, train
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
    // Les chemins des promeneurs : le tour de la place, les trottoirs, l'allée de la halle, la rue de la mairie
    var CHEMINS_P = [
      { boucle: true, pts: (function () { var t = []; for (var k = 0; k <= 64; k++) { var a = k / 64 * TAU; t.push([Math.cos(a) * 11.3, Math.sin(a) * 11.3]); } return t; })() },
      { pts: decale(R_L[0].filter(function (q) { return q[0] < -12 && q[0] > -48; }), -3.9) }, { pts: decale(R_L[1].filter(function (q) { return q[0] > 12 && q[0] < 46; }), 3.9) },
      { pts: decale(R_L[2].filter(function (q) { return q[1] < -12 && q[1] > -44; }), 3.9) }, { pts: [versMonde('hall', -12, 0), versMonde('hall', 12, 0)] },
      { pts: RU_L[0].map(function (q) { return [q[0], q[1] + 2.9]; }) }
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
        var c = i < Math.ceil(nb * 0.55) ? 0 : 1 + (i % (CHEMINS_P.length - 1));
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
      var g = geoCouleur(parts), n = 7, m = new THREE.InstancedMesh(g, MAT.vache, n), V = [];
      for (var i = 0; i < n; i++) V.push({ x: entre(77, 97), z: entre(32, 50), a: rnd() * TAU });
      ANIM.push(function (t, dt) { V.forEach(function (c, i) { c.a += Math.sin(t * 0.05 + i) * dt * 0.05; mi.compose(vi.set(c.x, 0, c.z), qi.setFromEuler(ei.set(0, c.a, 0)), si.set(1, 1, 1)); m.setMatrixAt(i, mi); }); m.instanceMatrix.needsUpdate = true; });
      m.castShadow = true; m.receiveShadow = true; sc.add(m);
      // Les canards de l'étang
      var cg = geoCouleur([[new THREE.SphereGeometry(0.22, 10, 8).scale(1, 0.7, 1.5), '#F4F1EA'], [new THREE.SphereGeometry(0.12, 8, 6).translate(0, 0.2, 0.25), '#2E6B45'], [new THREE.ConeGeometry(0.05, 0.14, 5).rotateX(PI / 2).translate(0, 0.18, 0.4), '#E39A2C']]);
      var nc = 6, cm = new THREE.InstancedMesh(cg, MAT.vc, nc), CN = [];
      for (i = 0; i < nc; i++) CN.push({ r: ETANG.r * (0.3 + rnd() * 0.4), a: rnd() * TAU, v: (0.04 + rnd() * 0.05) * (rnd() < 0.5 ? 1 : -1) });
      ANIM.push(function (t, dt) { CN.forEach(function (c, i) { c.a += c.v * dt; mi.compose(vi.set(ETANG.x + Math.cos(c.a) * c.r, 0.1, ETANG.z + Math.sin(c.a) * c.r * 0.8), qi.setFromEuler(ei.set(0, -c.a + (c.v > 0 ? PI : 0), 0)), si.set(1, 1, 1)); cm.setMatrixAt(i, mi); }); cm.instanceMatrix.needsUpdate = true; });
      cm.castShadow = true; sc.add(cm);
      // Les poules des cours de ferme
      var pg = geoCouleur([[new THREE.SphereGeometry(0.16, 8, 6).scale(1, 0.95, 1.3).translate(0, 0.25, 0), '#B9763E'], [new THREE.SphereGeometry(0.08, 8, 6).translate(0, 0.42, 0.15), '#B9763E'], [new THREE.BoxGeometry(0.03, 0.06, 0.08).translate(0, 0.51, 0.15), '#C8302A'], [new THREE.ConeGeometry(0.03, 0.07, 4).rotateX(PI / 2).translate(0, 0.42, 0.25), '#E3A53A'], [new THREE.BoxGeometry(0.02, 0.14, 0.02).translate(0.05, 0.07, 0), '#D9A23A'], [new THREE.BoxGeometry(0.02, 0.14, 0.02).translate(-0.05, 0.07, 0), '#D9A23A']]);
      var pm = new THREE.InstancedMesh(pg, MAT.vc, Math.max(1, POULES.length)), PO = POULES.map(function (p) { return { x: p.x, z: p.z, a: rnd() * TAU, ph: rnd() * 6 }; });
      ANIM.push(function (t) { PO.forEach(function (p, i) { var pique = Math.max(0, Math.sin(t * 2.2 + p.ph)) * 0.6; mi.compose(vi.set(p.x + Math.sin(t * 0.3 + p.ph) * 0.4, 0, p.z + Math.cos(t * 0.25 + p.ph) * 0.4), qi.setFromEuler(ei.set(pique, p.a + Math.sin(t * 0.2 + p.ph), 0)), si.set(1, 1, 1)); pm.setMatrixAt(i, mi); }); pm.instanceMatrix.needsUpdate = true; });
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
    // Le train régional : passe de temps en temps, les barrières du passage à niveau s'abaissent
    var train = (function () {
      var g = new THREE.Group(), L = new Lot(), P = new Pen(L);
      for (var k = 0; k < 2; k++) {
        var z0 = -k * 25.8;
        P.mettre('trainCaisse', boite(2.9, 2.95, 25, 0, 0.95, z0)); P.mettre('trainToit', boite(2.6, 0.35, 24.2, 0, 3.9, z0));
        [-1.46, 1.46].forEach(function (s) { var f = new THREE.PlaneGeometry(25, 2.95); f.rotateY(s > 0 ? PI / 2 : -PI / 2); f.translate(s, 0.95 + 1.475, z0); P.mettre('trainFlanc', f); });
        [-9, 9].forEach(function (d) { P.mettre('noir', boite(2.4, 0.75, 3.0, 0, 0.2, z0 + d)); });
      }
      P.mettre('trainCaisse', boite(2.9, 2.2, 1.6, 0, 1.0, 13.3)); P.mettre('vitre', boite(2.4, 0.9, 0.1, 0, 2.2, 14.05)); P.mettre('rouge', boite(2.9, 0.3, 0.1, 0, 1.0, 14.1));
      P.mettre('lanterne', boite(0.25, 0.18, 0.06, -0.9, 1.5, 14.12)); P.mettre('lanterne', boite(0.25, 0.18, 0.06, 0.9, 1.5, 14.12));
      L.faire(g); g.visible = false; sc.add(g); return g;
    })();
    var cycleTrain = 46, dureeTrain = 22, vPass = passage ? new THREE.Vector3(passage.x, 0, passage.z) : null, vT = new THREE.Vector3();
    ANIM.push(function (t) {
      if (!TRAIN.dir) return;
      var u = ((t + 12) % cycleTrain) / dureeTrain, actif = u < 1, s = -40 + u * (TRAIN.L + 80);
      train.visible = actif;
      vT.copy(TRAIN.a).addScaledVector(TRAIN.dir, s);
      if (actif) { train.position.set(vT.x, 0.3, vT.z); train.rotation.y = TRAIN.ang; }
      var bas = actif && vPass && vT.distanceTo(vPass) < 70;
      BARRIERES.forEach(function (b, i) { var cible = bas ? 0 : 1.45 * (i ? -1 : 1); b.rotation.x += (cible - b.rotation.x) * 0.05; });
    });
    BARRIERES.forEach(function (b, i) { b.rotation.x = 1.45 * (i ? -1 : 1); });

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

    // ---------------------------------------------------------------- Le ciel, la brume et, au loin, le Bugey (fond peint par le processeur graphique)
    var U_FOND = { uRes: { value: new THREE.Vector2(W * dpr, H * dpr) }, uHor: { value: 0.85 }, uAz: { value: 0 }, uTanH: { value: 0.5 }, uTanV: { value: 0.32 },
      uZenith: { value: new THREE.Color() }, uCiel: { value: new THREE.Color() }, uBrume: { value: new THREE.Color() }, uM1: { value: new THREE.Color() }, uM2: { value: new THREE.Color() }, uM3: { value: new THREE.Color() },
      uSoleil: { value: new THREE.Color() }, uSolAz: { value: 0 }, uSolFort: { value: 0 }, uNuages: { value: 0.8 }, uTemps: U.temps };
    var fond = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: U_FOND, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: [
        'uniform vec2 uRes; uniform float uHor, uAz, uTanH, uTanV, uSolAz, uSolFort, uNuages, uTemps;',
        'uniform vec3 uZenith, uCiel, uBrume, uM1, uM2, uM3, uSoleil;',
        'float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }',
        'float fb(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }',
        'float prof(float az, float f, float g){ return fb(vec2(cos(az), sin(az)) * f + g); }',
        'float bosse(float az, float c, float l){ float d = abs(mod(az - c + 3.14159, 6.28318) - 3.14159); return exp(-d * d / (l * l)); }',
        'void main(){',
        '  vec2 uv = gl_FragCoord.xy / uRes; float x = uv.x * 2.0 - 1.0; float az = uAz + atan(x * uTanH); float a = (uv.y - uHor) * 2.0 * uTanV;',
        '  vec3 col = mix(uBrume, uCiel, smoothstep(0.0, 0.16, a)); col = mix(col, uZenith, smoothstep(0.1, 0.6, a));',
        '  float ds = abs(mod(az - uSolAz + 3.14159, 6.28318) - 3.14159); col += uSoleil * uSolFort * exp(-ds * ds * 2.5) * exp(-max(a, 0.0) * 7.0);',
        '  float cl = fb(vec2(cos(az) * 5.0 + a * 9.0 + uTemps * 0.004, sin(az) * 5.0 - a * 13.0)); cl = smoothstep(0.5, 0.78, cl) * smoothstep(0.02, 0.07, a) * (1.0 - smoothstep(0.4, 0.8, a));',
        '  col = mix(col, mix(uBrume, vec3(1.0), 0.6) + uSoleil * uSolFort * 0.25, cl * uNuages);',
        '  float amp = 0.008 + 0.062 * bosse(az, 1.45, 0.55) + 0.03 * bosse(az, 0.45, 0.42) + 0.026 * bosse(az, 2.35, 0.35) + 0.01 * bosse(az, 4.7, 0.7);',
        '  float m1 = amp * (0.38 + 0.85 * prof(az, 3.0, 2.0)) + amp * 0.22 * (1.0 - abs(prof(az, 15.0, 9.0) * 2.0 - 1.0));',
        '  float m2 = (0.005 + 0.018 * bosse(az, 1.2, 0.9) + 0.012 * bosse(az, 4.6, 0.6) + 0.007 * bosse(az, 3.3, 0.6)) * (0.45 + prof(az, 6.0, 5.0));',
        '  float m3 = 0.004 + 0.0045 * prof(az, 40.0, 11.0) + 0.003 * prof(az, 130.0, 3.0);',
        '  if (a < m1) { float t = clamp(a / max(m1, 1e-4), 0.0, 1.0); vec3 mc = mix(mix(uBrume, uM1, 0.5), uM1, t); float fal = smoothstep(0.55, 0.6, t) * (1.0 - smoothstep(0.66, 0.72, t)) * step(0.025, m1) * prof(az, 22.0, 4.0); col = mix(mc, mix(uBrume, vec3(1.0), 0.5), fal * 0.45); }',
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
    var hallC = versMonde('hall', 0, 0);
    var PL = [[-17, 4.2, 19, 9], [10.6, 3.2, -10.6, 6], [hallC[0], 3.0, hallC[1], 10]].map(function (p) { var l = new THREE.PointLight(0xffc27a, 0, 20, 1.6); l.position.set(p[0], p[1], p[2]); l.userData.i = p[3]; sc.add(l); return l; });
    var AMB = {
      jour: { zenith: '#4F8FCF', ciel: '#9CC6EA', brume: '#D9E5E6', m1: '#8297AE', m2: '#7C9592', m3: '#667E62', soleil: '#FFF0D8', soleilI: 3.0, az: 150, alt: 44, hemiC: '#D2E4F6', hemiS: '#8A7C5A', hemiI: 0.5, envI: 0.7, expo: 1.0, sol: '#FFF3DD', solF: 0.15, fen: 0, lamp: 0, nuages: 0.85, fumee: '#ECEAE6', envBas: '#6F7A55', oiseaux: '#2C2E33' },
      soir: { zenith: '#5A6CA8', ciel: '#E6A385', brume: '#F1CDA8', m1: '#8E80A0', m2: '#837C8C', m3: '#5C604F', soleil: '#FFB476', soleilI: 2.6, az: 290, alt: 9, hemiC: '#FFD9BC', hemiS: '#6A5642', hemiI: 0.4, envI: 0.55, expo: 1.02, sol: '#FF9E5C', solF: 0.6, fen: 0.55, lamp: 0.6, nuages: 0.95, fumee: '#E9D6C8', envBas: '#5C4F3E', oiseaux: '#2C2E33' },
      nuit: { zenith: '#07122C', ciel: '#13244A', brume: '#24355A', m1: '#1C2A47', m2: '#18253D', m3: '#111B2B', soleil: '#A9BEFF', soleilI: 0.6, az: 145, alt: 38, hemiC: '#33477A', hemiS: '#0C1018', hemiI: 0.3, envI: 0.32, expo: 1.15, sol: '#000000', solF: 0, fen: 1, lamp: 1, nuages: 0.25, fumee: '#59627A', envBas: '#0E131C', oiseaux: '#0E1016' }
    };
    var SOL_DIR = new THREE.Vector3();
    function ambiance(m) {
      var A = AMB[m] || AMB.jour;
      U_FOND.uZenith.value.set(A.zenith); U_FOND.uCiel.value.set(A.ciel); U_FOND.uBrume.value.set(A.brume); U_FOND.uM1.value.set(A.m1); U_FOND.uM2.value.set(A.m2); U_FOND.uM3.value.set(A.m3);
      U_FOND.uSoleil.value.set(A.sol); U_FOND.uSolFort.value = A.solF; U_FOND.uSolAz.value = A.az * PI / 180; U_FOND.uNuages.value = A.nuages;
      sc.fog.color.set(A.brume);
      hemi.color.set(A.hemiC); hemi.groundColor.set(A.hemiS); hemi.intensity = A.hemiI;
      soleil.color.set(A.soleil); soleil.intensity = A.soleilI;
      var az = A.az * PI / 180, al = A.alt * PI / 180; SOL_DIR.set(Math.sin(az) * Math.cos(al), Math.sin(al), -Math.cos(az) * Math.cos(al));
      envMat.uniforms.uHaut.value.set(A.zenith); envMat.uniforms.uHor.value.set(A.brume); envMat.uniforms.uBas.value.set(A.envBas); envMat.uniforms.uSol.value.set(m === 'nuit' ? '#000000' : A.soleil).multiplyScalar(m === 'soir' ? 0.6 : 0.4); envMat.uniforms.uSolDir.value.copy(SOL_DIR);
      if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envSc, 0.02); sc.environment = envRT.texture; sc.environmentIntensity = A.envI;
      rd.toneMappingExposure = A.expo;
      MAT.vitreA.emissiveIntensity = A.fen * 1.35; MAT.vitrail.emissiveIntensity = A.fen * 0.8; MAT.lanterne.emissiveIntensity = A.lamp * 2.4;
      flaqueMat.opacity = A.lamp * 0.55; PL.forEach(function (l) { l.intensity = A.lamp * l.userData.i * 4; });
      fumMat.color.set(A.fumee); bouffees.forEach(function (s) { s.material.color.set(A.fumee); }); oiseaux.color.set(A.oiseaux);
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
    function distDef() { var a = W / H; return a < 0.75 ? 265 : a < 1.15 ? 215 : 190; }
    var YAW0 = -0.82, CIBLE0 = new THREE.Vector3(2, 0, 4);
    var E = { yaw: YAW0, yawC: YAW0, dist: distDef(), distC: distDef(), cible: CIBLE0.clone(), cibleC: CIBLE0.clone(), y: 1.5, yC: 1.5 };
    function elev(d) { var t = (d - 24) / Math.max(1, distDef() - 24); return (t <= 1 ? 29 + 3 * Math.max(0, t) : 32 + Math.min(1, t - 1) * 12) * PI / 180; }
    function bornes() { E.distC = clamp(E.distC, 22, distDef() * 1.55); var r = Math.hypot(E.cibleC.x, E.cibleC.z); if (r > 64) E.cibleC.multiplyScalar(64 / r); }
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
      choisir: function (id) {
        var b = bat(id);
        if (b) {
          // Le bâtiment se place à gauche de la carte (ordinateur) ou au-dessus d'elle (téléphone), vu de son meilleur côté
          E.distC = clamp(b.hs * 2.0 + 22, 40, 84); E.yC = clamp(b.haut * 0.3, 1.5, 5);
          var dy = ((b.vue - E.yawC) % TAU + TAU + PI) % TAU - PI; E.yawC += dy;
          var fov = fovPour(W / H) * PI / 360, k = 2 * E.distC * Math.tan(fov) / H, el2 = elev(E.distC), dr = new THREE.Vector3(Math.cos(E.yawC), 0, -Math.sin(E.yawC)), av = new THREE.Vector3(-Math.sin(E.yawC), 0, -Math.cos(E.yawC));
          E.cibleC.set(b.hx, 0, b.hz);
          if (W >= 760) E.cibleC.addScaledVector(dr, 175 * k); else E.cibleC.addScaledVector(av, -0.2 * H * k / Math.sin(el2));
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
  var VOBJ = '20261220h12';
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
      (b.lien ? '<a class="vl-objet-lien" href="' + b.lien + '">Écran détaillé</a>' : '') + '</div><div class="vl-objet-corps"><div class="vl-charge">Ouverture…</div></div>';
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
