// FLORE QG · Le village (20/12/2026) : le Dashboard en petit monde 3D. Chaque rubrique est un bâtiment posé autour de la
// place de la marguerite, avec ses vrais chiffres en bulle : billetterie, banque, partenaires, presse, mairie (actions),
// hall des exposants, scène, cabane des bénévoles, usine des automates, calendrier, poste (demandes d'accès).
// Clic sur un bâtiment : la caméra s'approche, une carte s'ouvre, « Entrer » mène à l'écran.
// Souris : glisser = se déplacer, clic droit glissé (ou Maj) = tourner, molette = zoomer. Téléphone : un doigt = tourner,
// deux doigts = zoomer. three.js est chargé à la demande (carte d'import dans index.html) ; sans WebGL, les mêmes
// bâtiments en cartes. Lecture seule : rien n'est écrit en base. Ciel et lumières suivent l'heure (jour, soir, nuit).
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

  // Les bâtiments : rubrique, lien, couleur de la carte, angle sur l'anneau (degrés), rayon
  var BATS = [
    { id: 'billetterie', nom: 'La billetterie', rub: 'Billets vendus', lien: '/compta/budget', acc: C.lime, a: 45, r: 15.5 },
    { id: 'banque', nom: 'La banque', rub: 'Compta et budget', lien: '/compta', acc: C.or, a: 78, r: 16 },
    { id: 'partenaires', nom: 'La maison des partenaires', rub: 'Partenaires', lien: '/partenaires', acc: C.rose, a: 111, r: 16 },
    { id: 'presse', nom: 'Le kiosque presse', rub: 'Relations presse', lien: '/presse', acc: C.bleuVif, a: 144, r: 15.5 },
    { id: 'mairie', nom: 'La mairie', rub: 'Tableau de bord et actions', lien: '/tableau', acc: C.lime, a: 177, r: 16 },
    { id: 'hall', nom: 'Le hall des exposants', rub: 'Exposants', lien: '/exposants', acc: C.bleu, a: 215, r: 18 },
    { id: 'scene', nom: 'La scène', rub: 'Artistes', lien: '/artistes', acc: C.violet, a: 252, r: 16 },
    { id: 'benevoles', nom: 'La cabane des bénévoles', rub: 'Bénévoles et équipes', lien: '/benevoles', acc: C.lime, a: 284, r: 15.5 },
    { id: 'usine', nom: 'L\'usine des automates', rub: 'Ce que les robots font tout seuls', lien: null, acc: C.orange, a: 315, r: 16.5 },
    { id: 'calendrier', nom: 'Le calendrier', rub: 'Échéances à venir', lien: '/tableau', acc: C.bleuVif, a: 345, r: 15.5 },
    { id: 'poste', nom: 'La poste', rub: 'Demandes d\'accès', lien: '/demandes', acc: C.jaune, a: 12, r: 15.5 }
  ];
  var ECH = 1.22;   // taille des bâtiments
  BATS.forEach(function (b) { b.r += 4.2; var t = b.a * Math.PI / 180; b.x = Math.cos(t) * b.r; b.z = Math.sin(t) * b.r; });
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
      D.mairie = { v: fmt(ret.length + auj.length), l: 'actions du jour', alerte: ret.length, lignes: [[fmt(ret.length), 'actions en retard'], [fmt(auj.length), 'pour aujourd\'hui'], [fmt(sem.length), 'cette semaine']] };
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

  // ------------------------------------------------------------ Écran
  var S = { ouverte: false, monde: null, D: {}, sel: null };
  function heure() { var h = new Date().getHours(); return h >= 7 && h < 17 ? 'jour' : h >= 17 && h < 20 ? 'soir' : 'nuit'; }
  function ecran() {
    var v = $('#vue');
    v.innerHTML = '<div class="vl-vue vl-' + heure() + '">' +
      '<div class="vl-tete"><div><h1>Le village FLORE</h1><p>Chaque bâtiment est une rubrique. Touchez-le pour voir où on en est, puis entrez.</p></div>' +
      '<span class="vl-j"><b>J-' + jMoins() + '</b> avant le 17 avril</span></div>' +
      '<div class="vl-scene" id="vl-scene"><div class="vl-charge">Construction du village…</div><div class="vl-bulles" id="vl-bulles"></div>' +
        '<div class="vl-cmd" role="group" aria-label="Caméra">' +
          '<button type="button" data-vl="g" aria-label="Tourner à gauche" title="Tourner à gauche">↺</button>' +
          '<button type="button" data-vl="d" aria-label="Tourner à droite" title="Tourner à droite">↻</button>' +
          '<button type="button" data-vl="moins" aria-label="Dézoomer" title="Dézoomer">−</button>' +
          '<button type="button" data-vl="plus" aria-label="Zoomer" title="Zoomer">+</button>' +
          '<button type="button" data-vl="centre" class="vl-centre">Recentrer</button></div>' +
        '<p class="vl-aide">' + (matchMedia('(pointer: coarse)').matches ? 'Un doigt pour tourner, deux pour zoomer' : 'Glisser pour se déplacer · clic droit pour tourner · molette pour zoomer') + '</p>' +
        '<aside class="vl-panneau" id="vl-panneau" aria-live="polite" hidden></aside></div>' +
      '<nav class="vl-liste" aria-label="Aller à un bâtiment">' + BATS.map(function (b) {
        return '<button type="button" data-vl-bat="' + b.id + '"><i style="background:' + b.acc + '"></i>' + esc(court(b)) + '<em data-vl-pastille="' + b.id + '" hidden></em></button>';
      }).join('') + '</nav>' +
      '<p class="vl-legende" id="vl-legende"></p></div>';
  }
  function bullesHTML() {
    $('#vl-bulles').innerHTML = BATS.map(function (b) {
      var d = S.D[b.id];
      return '<button type="button" class="vl-bulle" data-vl-bat="' + b.id + '" style="--acc:' + b.acc + '"><small>' + esc(court(b)) + '</small>' +
        '<span class="vl-v"><b>' + esc(d ? d.v : '…') + '</b>' + (d && d.l ? '<span class="vl-u">' + esc(d.l) + '</span>' : '') + '</span>' +
        (d && d.alerte ? '<i class="vl-alerte" title="À traiter">' + fmt(d.alerte) + '</i>' : '') + '<i class="vl-tige" aria-hidden="true"></i></button>';
    }).join('');
    BATS.forEach(function (b) {
      var d = S.D[b.id], p = $('[data-vl-pastille="' + b.id + '"]');
      if (p) { p.hidden = !(d && d.alerte); p.textContent = d && d.alerte ? fmt(d.alerte) : ''; }
    });
    var n = S.D.vendus ? Math.max(1, Math.min(40, Math.round(S.D.vendus / 50))) : 0;
    $('#vl-legende').textContent = n ? 'Sur la place, un petit visiteur = 50 billets vendus.' : '';
  }
  function panneau(id) {
    var b = bat(id), d = S.D[id], p = $('#vl-panneau');
    if (!b) { p.hidden = true; p.innerHTML = ''; return; }
    p.style.setProperty('--acc', b.acc);
    p.innerHTML = '<button type="button" class="vl-fermer" data-vl="fermer" aria-label="Fermer">×</button>' +
      '<span class="vl-p-rub">' + esc(b.rub) + '</span><h2>' + esc(b.nom) + '</h2>' +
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
    if (S.monde) S.monde.choisir(S.sel);
  }

  // Sans WebGL : les mêmes bâtiments en cartes
  function cartes() {
    var sc = $('#vl-scene'); if (!sc) return;
    sc.classList.add('vl-sans-3d');
    sc.innerHTML = '<div class="vl-cartes">' + BATS.map(function (b) {
      var d = S.D[b.id];
      return '<a class="vl-carte" href="' + (OBJETS[b.id] ? '/village/' + b.id : b.lien || '/village') + '" style="--acc:' + b.acc + '"><span>' + esc(b.nom) + '</span><b>' + esc(d ? d.v : '…') + '</b><small>' + esc(d ? d.l : b.rub) + '</small></a>';
    }).join('') + '</div>';
  }

  // ------------------------------------------------------------ Le monde en 3D
  async function construire(el, bullesEl) {
    var THREE = await import('three');
    var RB = (await import('three/addons/geometries/RoundedBoxGeometry.js')).RoundedBoxGeometry;
    var W = el.clientWidth, H = el.clientHeight;
    var rd = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    rd.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); rd.setSize(W, H);
    rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.PCFSoftShadowMap;
    rd.domElement.className = 'vl-canvas';
    el.insertBefore(rd.domElement, el.firstChild);
    var sc = new THREE.Scene(), moment = heure();
    var cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    var hemi = new THREE.HemisphereLight(0xffffff, 0xb7d99c, moment === 'nuit' ? 0.55 : moment === 'soir' ? 1.0 : 1.25); sc.add(hemi);
    var sol = new THREE.DirectionalLight(moment === 'nuit' ? 0x9fb6ff : moment === 'soir' ? 0xffc48a : 0xfff4e0, moment === 'nuit' ? 0.55 : moment === 'soir' ? 1.3 : 1.7);
    sol.position.set(28, 46, 18); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
    var sh = sol.shadow.camera; sh.left = -36; sh.right = 36; sh.top = 36; sh.bottom = -36; sh.near = 1; sh.far = 140; sol.shadow.bias = -0.0006; sol.shadow.radius = 3;
    sc.add(sol);

    var M = {};
    function mat(c, o) { var k = c + (o ? JSON.stringify(o) : ''); return M[k] || (M[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0 }, o || {}))); }
    var vitreNuit = moment === 'nuit' ? { emissive: 0xffd27a, emissiveIntensity: 0.9 } : null;
    function ombre(m) { m.castShadow = true; m.receiveShadow = true; return m; }
    function boite(w, h, d, c, x, y, z, r, o) {
      var g = r ? new RB(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2) * 0.999) : new THREE.BoxGeometry(w, h, d);
      var m = ombre(new THREE.Mesh(g, mat(c, o))); m.position.set(x || 0, (y || 0) + h / 2, z || 0); return m;
    }
    function cyl(rh, rb, h, c, x, y, z, seg, o) { var m = ombre(new THREE.Mesh(new THREE.CylinderGeometry(rh, rb, h, seg || 24), mat(c, o))); m.position.set(x || 0, (y || 0) + h / 2, z || 0); return m; }
    function boule(r, c, x, y, z) { var m = ombre(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat(c))); m.position.set(x || 0, y || 0, z || 0); return m; }
    function pignon(w, h, d, c, y, z) {
      var s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
      var g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
      var m = ombre(new THREE.Mesh(g, mat(c))); m.position.set(0, y || 0, z || 0); return m;
    }
    function panneau(txt, w, h, fond, encre, taille) {
      var cv = document.createElement('canvas'), k = 256; cv.width = Math.round(k * w); cv.height = Math.round(k * h);
      var x = cv.getContext('2d'), rr = Math.min(cv.height, cv.width) * 0.22;
      x.fillStyle = fond; x.beginPath(); x.moveTo(rr, 0); x.arcTo(cv.width, 0, cv.width, cv.height, rr); x.arcTo(cv.width, cv.height, 0, cv.height, rr); x.arcTo(0, cv.height, 0, 0, rr); x.arcTo(0, 0, cv.width, 0, rr); x.fill();
      x.fillStyle = encre; x.textAlign = 'center'; x.textBaseline = 'middle';
      var lignes = String(txt).split('\n'), fs = cv.height * (taille || 0.56) / lignes.length;
      x.font = '800 ' + fs + 'px Inter, system-ui, sans-serif';
      lignes.forEach(function (l, i) { while (x.measureText(l).width > cv.width * 0.9 && fs > 8) { fs -= 2; x.font = '800 ' + fs + 'px Inter, system-ui, sans-serif'; } x.fillText(l, cv.width / 2, cv.height * (i + 0.5) / lignes.length + fs * 0.04); });
      var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    }
    function socle(g, w, d, c) { g.add(boite(w, 0.25, d, c || C.socle, 0, 0, 0, 0.12)); }
    var anim = [];   // fonctions appelées à chaque image : f(t, dt)
    // Contours dessinés (coque inversée) : le trait marine des maquettes jouets
    var CONTOUR = new THREE.ShaderMaterial({
      uniforms: { ep: { value: 0.035 }, couleur: { value: new THREE.Color('#10233F') } },
      vertexShader: 'uniform float ep;\nvoid main(){ vec3 p = position + normalize(normal) * ep; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'uniform vec3 couleur;\nvoid main(){ gl_FragColor = vec4(couleur, 1.0);\n#include <colorspace_fragment>\n}',
      side: THREE.BackSide
    });
    function contourer(obj) {
      var liste = [];
      obj.traverse(function (m) { if (m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && !m.userData.coque && m.material && m.material.isMeshStandardMaterial && !m.material.transparent) liste.push(m); });
      liste.forEach(function (m) { var h = new THREE.Mesh(m.geometry, CONTOUR); h.userData.coque = true; h.raycast = function () {}; m.add(h); });
    }
    // Modèles Kenney (CC0) : promeneurs animés, étals, arbres ; le village reste complet s'ils ne chargent pas
    var KEN = { persos: [], modeles: {} }, SU = null;
    var kenney = (async function () {
      var GLTFLoader = (await import('three/addons/loaders/GLTFLoader.js')).GLTFLoader; SU = await import('three/addons/utils/SkeletonUtils.js');
      var ld = new GLTFLoader(), R = '/assets/village/3d/';
      var P = ['female-a', 'male-a', 'female-c', 'male-c', 'female-d', 'male-e', 'female-e', 'female-f'].map(function (n) { return 'personnages/character-' + n + '.glb'; });
      var A = ['ville/stall-red.glb', 'ville/stall-green.glb', 'ville/lantern.glb', 'nature/tree_oak.glb', 'nature/tree_default.glb', 'nature/flower_yellowA.glb', 'nature/flower_purpleA.glb', 'nature/flower_redA.glb', 'nourriture/croissant.glb', 'nourriture/cake.glb'];
      var res = await Promise.all(P.concat(A).map(function (u) { return ld.loadAsync(R + u).then(function (g) {
        g.scene.traverse(function (m) { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; (Array.isArray(m.material) ? m.material : [m.material]).forEach(function (x) { if ('metalness' in x) { x.metalness = 0; x.roughness = Math.max(0.65, x.roughness || 0); } }); } });
        return g; }, function () { return null; }); }));
      KEN.persos = res.slice(0, P.length).filter(Boolean);
      A.forEach(function (u, i) { if (res[P.length + i]) KEN.modeles[u] = res[P.length + i]; });
      return KEN;
    })();
    function kCopie(u, ech) { var g = KEN.modeles[u]; if (!g || !SU) return null; var o = SU.clone(g.scene); o.scale.setScalar(ech || 1); return o; }
    var melangeurs = [];
    function kPerso(i, clipNom, ech) {
      var g = KEN.persos[i % KEN.persos.length]; if (!g || !SU) return null;
      var o = SU.clone(g.scene); o.scale.setScalar(ech || 1.35);
      var mx = new THREE.AnimationMixer(o), clip = THREE.AnimationClip.findByName(g.animations, clipNom) || THREE.AnimationClip.findByName(g.animations, 'idle');
      if (clip) { var a = mx.clipAction(clip); a.play(); a.time = Math.random() * clip.duration; }
      o.userData.mx = mx; melangeurs.push(mx); return o;
    }
    anim.push(function (t, dt) { for (var i = 0; i < melangeurs.length; i++) melangeurs[i].update(dt); });

    // --- L'île : herbe, terre dessous (diorama), place centrale, chemins
    sc.add(boite(58, 1.6, 58, C.herbe, 0, -1.6, 0, 1.4));
    sc.add(boite(56, 3, 56, C.terre, 0, -4.4, 0, 1.4));
    sc.add(boite(52, 3, 52, C.terre2, 0, -6.6, 0, 1.4));
    var place = cyl(5.2, 5.2, 0.1, C.chemin, 0, 0, 0, 48); place.receiveShadow = true; place.castShadow = false; sc.add(place);
    sc.add(cyl(3.2, 3.2, 0.14, '#EBDDBF', 0, 0, 0, 48));
    BATS.forEach(function (b) {
      var t = b.a * Math.PI / 180, d0 = 5, d1 = b.r - (b.id === 'hall' ? 5.2 : 3.2), L = d1 - d0;
      var p = boite(2.2, 0.06, L, C.chemin, Math.cos(t) * (d0 + L / 2), 0, Math.sin(t) * (d0 + L / 2), 0.4);
      p.rotation.y = Math.atan2(Math.cos(t), Math.sin(t)); p.castShadow = false; sc.add(p);
    });
    // Porte d'entrée FLORE, au bout du chemin de la billetterie
    (function () {
      var t = 45 * Math.PI / 180, g = new THREE.Group(); g.position.set(Math.cos(t) * 26.2, 0, Math.sin(t) * 26.2); g.rotation.y = Math.atan2(-Math.cos(t), -Math.sin(t));
      var ch = boite(2.2, 0.06, 6, C.chemin, 0, 0, -3, 0.4); ch.castShadow = false; g.add(ch);
      g.add(cyl(0.3, 0.3, 3.6, C.blanc, -2.2, 0, 0)); g.add(cyl(0.3, 0.3, 3.6, C.blanc, 2.2, 0, 0));
      g.add(boite(5.6, 0.9, 0.5, C.bleu, 0, 3.4, 0, 0.2));
      var pn = panneau('FLORE', 4.6, 0.7, C.bleu, C.lime, 0.8); pn.position.set(0, 3.85, 0.27); g.add(pn);
      var pd = pn.clone(); pd.position.z = -0.27; pd.rotation.y = Math.PI; g.add(pd);
      sc.add(g);
    })();
    // La marguerite géante au centre de la place
    var tete = new THREE.Group();
    (function () {
      sc.add(cyl(0.22, 0.28, 3.4, '#5FAE5A', 0, 0, 0, 12));
      var f1 = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), mat('#5FAE5A')); f1.scale.set(1.2, 0.18, 0.5); f1.position.set(0.55, 1.6, 0); f1.rotation.z = 0.5; ombre(f1); sc.add(f1);
      var coeur = boule(0.78, C.jaune, 0, 0, 0); coeur.scale.y = 0.55; tete.add(coeur);
      for (var i = 0; i < 14; i++) {
        var p = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), mat(C.blanc)); p.scale.set(1.75, 0.2, 0.6);
        var a = i / 14 * Math.PI * 2; p.position.set(Math.cos(a) * 1.45, 0, Math.sin(a) * 1.45); p.rotation.y = -a; ombre(p); tete.add(p);
      }
      tete.position.set(0, 3.6, 0); tete.rotation.x = 0.35; sc.add(tete);
      anim.push(function (t) { tete.rotation.y = t * 0.25; });
    })();
    // Lampadaires de la place (allumés le soir et la nuit)
    [0, 1, 2, 3].forEach(function (i) {
      var a = (i * 90 + 0) * Math.PI / 180, x = Math.cos(a) * 4.6, z = Math.sin(a) * 4.6;
      sc.add(cyl(0.08, 0.1, 2.4, C.sombre, x, 0, z, 8));
      var lp = boule(0.25, moment === 'jour' ? C.blanc : '#FFE7A8', x, 2.55, z);
      if (moment !== 'jour') { lp.material = new THREE.MeshStandardMaterial({ color: '#FFE7A8', emissive: 0xffd27a, emissiveIntensity: 1.4 }); var pl = new THREE.PointLight(0xffd59a, 6, 9, 1.6); pl.position.set(x, 2.6, z); sc.add(pl); }
      sc.add(lp);
    });

    // --- Les bâtiments
    var F = {};
    F.billetterie = function (g) {
      socle(g, 5, 4);
      g.add(boite(3.6, 2.4, 2.6, C.blanc, 0, 0.25, 0, 0.25));
      g.add(boite(2.4, 1.0, 0.1, C.sombre, 0, 1.0, 1.3, 0.05, vitreNuit));
      g.add(boite(2.9, 0.18, 0.7, C.lime, 0, 0.95, 1.55, 0.06));
      for (var i = 0; i < 6; i++) { var s = boite(0.62, 0.08, 1.1, i % 2 ? C.blanc : C.lime, -1.55 + i * 0.62, 2.3, 1.75); s.rotation.x = 0.38; g.add(s); }
      g.add(boite(3.9, 0.3, 2.9, C.lime, 0, 2.65, 0, 0.14));
      var p = panneau('BILLETS', 2.8, 0.8, C.bleu, C.blanc); p.position.set(0, 3.45, 0.6); g.add(p);
      var tk = boite(1.2, 0.7, 0.08, C.jaune, 0, 3.0, 0.2, 0.08); tk.rotation.z = 0.22; g.add(tk);
    };
    F.banque = function (g) {
      g.add(boite(5.6, 0.25, 4.6, '#E6DECD', 0, 0, 0, 0.1)); g.add(boite(5.1, 0.25, 4.1, '#F1EBDD', 0, 0.25, 0, 0.1));
      g.add(boite(4.3, 2.6, 2.8, C.creme, 0, 0.5, -0.4, 0.1));
      [-1.65, -0.55, 0.55, 1.65].forEach(function (x) { g.add(cyl(0.22, 0.22, 2.6, C.blanc, x, 0.5, 1.4, 16)); });
      g.add(boite(4.7, 0.3, 3.8, C.blanc, 0, 3.1, 0, 0.05));
      var pg = pignon(4.7, 1.1, 3.8, C.bleu, 3.4); g.add(pg);
      var piece = cyl(0.85, 0.85, 0.2, C.or, 0, 0, 0, 32, { metalness: 0.35, roughness: 0.4 }); piece.rotation.x = Math.PI / 2; piece.position.set(0, 5.35, 0); g.add(piece);
      var eu = panneau('€', 1.1, 1.1, 'rgba(0,0,0,0)', '#B8860B', 0.8); eu.position.set(0, 5.35, 0.12); g.add(eu);
      var eu2 = eu.clone(); eu2.position.z = -0.12; eu2.rotation.y = Math.PI; g.add(eu2);
      anim.push(function (t) { piece.position.y = 5.35 + Math.sin(t * 1.6) * 0.12; eu.position.y = eu2.position.y = piece.position.y; });
    };
    F.partenaires = function (g) {
      socle(g, 5, 4.6);
      g.add(boite(4, 2.4, 3.4, C.blanc, 0, 0.25, 0, 0.18));
      g.add(pignon(4.7, 1.7, 3.9, C.rose, 2.65));
      g.add(boite(0.9, 1.4, 0.1, C.bleu, 0, 0.25, 1.72, 0.05));
      g.add(boite(0.8, 0.7, 0.1, C.ciel, -1.25, 1.2, 1.72, 0.05, vitreNuit)); g.add(boite(0.8, 0.7, 0.1, C.ciel, 1.25, 1.2, 1.72, 0.05, vitreNuit));
      [C.lime, C.bleuVif, C.orange].forEach(function (c, i) {
        var x = -1.8 + i * 1.8; g.add(cyl(0.05, 0.05, 3.6, C.sombre, x, 0.25, 2.6, 8));
        var dr = boite(0.9, 0.55, 0.05, c, x + 0.47, 3.15, 2.6); g.add(dr);
        anim.push(function (t) { dr.rotation.y = Math.sin(t * 3 + i) * 0.35; });
      });
    };
    F.presse = function (g) {
      g.add(cyl(2.3, 2.3, 0.25, C.socle, 0, 0, 0, 32));
      g.add(cyl(1.5, 1.5, 2.2, C.blanc, 0, 0.25, 0, 28));
      g.add(cyl(1.56, 1.56, 0.55, C.bleuVif, 0, 1.6, 0, 28));
      var toit = ombre(new THREE.Mesh(new THREE.ConeGeometry(1.85, 1.8, 28), mat(C.bleu))); toit.position.y = 3.35; g.add(toit);
      g.add(boule(0.22, C.lime, 0, 4.35, 0));
      var p = panneau('PRESSE', 1.6, 0.45, C.bleuVif, C.blanc); p.position.set(0, 1.88, 1.6); g.add(p);
      [[-0.5, C.blanc], [0, '#F2F2F2'], [0.5, C.blanc]].forEach(function (j, i) { var n = boite(0.45, 0.06 + i * 0.05, 0.6, j[1], j[0], 0.25, 1.95); g.add(n); });
    };
    F.mairie = function (g) {
      socle(g, 6.2, 4.6);
      g.add(boite(5.2, 2.8, 3.4, C.creme, 0, 0.25, 0, 0.12));
      g.add(boite(5.5, 0.3, 3.7, C.lime, 0, 3.05, 0, 0.1));
      g.add(boite(1.7, 2.1, 1.7, C.blanc, 0, 3.35, 0, 0.08));
      var pyr = ombre(new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.4, 4), mat(C.bleu))); pyr.rotation.y = Math.PI / 4; pyr.position.y = 6.15; g.add(pyr);
      var jm = panneau('J-' + jMoins(), 1.3, 0.75, C.bleu, C.lime, 0.7); jm.position.set(0, 4.45, 0.86); g.add(jm);
      g.add(boite(1, 1.6, 0.1, C.bleu, 0, 0.25, 1.72, 0.05));
      [-1.8, -0.9, 0.9, 1.8].forEach(function (x) { g.add(boite(0.55, 0.8, 0.1, C.ciel, x, 1.4, 1.72, 0.04, vitreNuit)); });
      g.add(cyl(0.04, 0.04, 1.4, C.sombre, 0, 6.8, 0, 6));
      var dr = boite(0.7, 0.42, 0.04, C.lime, 0.36, 7.65, 0); g.add(dr);
      anim.push(function (t) { dr.rotation.y = Math.sin(t * 2.6) * 0.4; });
    };
    F.hall = function (g) {
      socle(g, 11, 9.4);
      g.add(boite(10, 2.6, 7, '#F3F6FA', 0, 0.25, -0.6, 0.2));
      // Toit en voûte, l'arche face à nous comme un vrai hangar
      var toit = ombre(new THREE.Mesh(new THREE.CylinderGeometry(5.15, 5.15, 7.3, 32, 1, false, -Math.PI / 2, Math.PI), mat(C.bleu)));
      toit.rotation.x = -Math.PI / 2; toit.scale.z = 0.42; toit.position.set(0, 2.85, -0.6); g.add(toit);
      g.add(boite(3.2, 2.0, 0.1, C.sombre, 0, 0.25, 2.92, 0.05, vitreNuit));
      var p = panneau('HALL A', 3.4, 0.8, C.lime, C.bleu); p.position.set(0, 3.1, 2.96); g.add(p);
      [-3.8, -2.6, 2.6, 3.8].forEach(function (x) { g.add(boite(0.8, 0.7, 0.1, C.ciel, x, 1.4, 2.92, 0.04, vitreNuit)); });
      // Trois petits stands devant le hall
      [[-3.2, C.lime], [0, C.rose], [3.2, C.orange]].forEach(function (s) {
        g.add(boite(1.5, 0.9, 0.9, C.blanc, s[0], 0.25, 3.9, 0.08));
        for (var i = 0; i < 3; i++) { var a = boite(0.52, 0.06, 0.8, i % 2 ? C.blanc : s[1], s[0] - 0.52 + i * 0.52, 1.75, 4.1); a.rotation.x = 0.35; g.add(a); }
        g.add(cyl(0.04, 0.04, 1.5, C.sombre, s[0] - 0.7, 0.25, 4.4, 6)); g.add(cyl(0.04, 0.04, 1.5, C.sombre, s[0] + 0.7, 0.25, 4.4, 6));
      });
    };
    F.scene = function (g) {
      g.add(boite(6.2, 0.9, 4.2, C.sombre, 0, 0, 0, 0.12));
      g.add(boite(6.2, 3.6, 0.3, '#3A4060', 0, 0.9, -1.95, 0.06));
      var b = panneau('SCÈNE', 3.2, 0.7, C.lime, C.sombre); b.position.set(0, 3.6, -1.78); g.add(b);
      [[-3, 1.9], [3, 1.9], [-3, -1.9], [3, -1.9]].forEach(function (p) { g.add(boite(0.22, 4.4, 0.22, '#9AA3B5', p[0], 0.9, p[1])); });
      g.add(boite(6.3, 0.22, 0.22, '#9AA3B5', 0, 5.2, 1.9)); g.add(boite(6.3, 0.22, 0.22, '#9AA3B5', 0, 5.2, -1.9));
      g.add(boite(0.22, 0.22, 4, '#9AA3B5', -3, 5.2, 0)); g.add(boite(0.22, 0.22, 4, '#9AA3B5', 3, 5.2, 0));
      g.add(boite(0.85, 1.4, 0.7, '#1E2233', -2.4, 0.9, 1.3, 0.08)); g.add(boite(0.85, 1.4, 0.7, '#1E2233', 2.4, 0.9, 1.3, 0.08));
      var spots = [C.lime, C.rose, C.bleuVif, C.orange].map(function (c, i) {
        var s = cyl(0.18, 0.26, 0.4, c, -1.8 + i * 1.2, 4.6, 1.9, 12, { emissive: c, emissiveIntensity: moment === 'jour' ? 0.25 : 1.2 }); g.add(s); return s;
      });
      g.add(cyl(0.03, 0.03, 1.2, C.sombre, 0, 0.9, 0.6, 6)); g.add(boule(0.09, C.sombre, 0, 2.15, 0.6));
      anim.push(function (t) { spots.forEach(function (s, i) { s.rotation.z = Math.sin(t * 1.5 + i) * 0.4; }); });
    };
    F.benevoles = function (g) {
      socle(g, 5, 5);
      var tente = ombre(new THREE.Mesh(new THREE.ConeGeometry(2.4, 3.2, 6), mat(C.lime))); tente.position.y = 1.85; g.add(tente);
      var bande = ombre(new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.65, 6), mat(C.blanc))); bande.position.y = 2.63; g.add(bande);
      var porte = new THREE.Mesh(new THREE.CircleGeometry(0.75, 3), mat(C.sombre)); porte.rotation.z = Math.PI / 2; porte.position.set(0, 0.85, 2.06); porte.rotation.x = -0.6; g.add(porte);
      g.add(cyl(0.04, 0.04, 1.2, C.sombre, 0, 3.4, 0, 6));
      var dr = boite(0.6, 0.38, 0.04, C.bleuVif, 0.31, 4.15, 0); g.add(dr);
      anim.push(function (t) { dr.rotation.y = Math.sin(t * 2.8) * 0.4; });
      // La table des pass, devant la tente
      g.add(boite(2, 0.1, 0.8, C.blanc, 0, 0.9, 2.9, 0.04)); g.add(boite(0.1, 0.65, 0.1, C.sombre, -0.85, 0.25, 2.9)); g.add(boite(0.1, 0.65, 0.1, C.sombre, 0.85, 0.25, 2.9));
      [-0.55, 0, 0.55].forEach(function (x, i) { var p = boite(0.32, 0.44, 0.03, [C.orange, C.bleuVif, C.rose][i], x, 1.0, 2.9, 0.03); p.rotation.x = -1.2; g.add(p); });
    };
    F.usine = function (g) {
      socle(g, 6.2, 5.6);
      g.add(boite(5.2, 2.5, 3.6, C.gris, 0, 0.25, -0.4, 0.12));
      [-1.73, 0, 1.73].forEach(function (x) {
        var s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(1.73, 0); s.lineTo(0, 1.1); s.closePath();
        var gg = new THREE.ExtrudeGeometry(s, { depth: 3.6, bevelEnabled: false }); gg.translate(-0.865, 0, -1.8);
        var m = ombre(new THREE.Mesh(gg, mat(C.orange))); m.rotation.y = Math.PI / 2; m.position.set(x, 2.75, -0.4); g.add(m);
      });
      var ch = cyl(0.42, 0.5, 3.6, '#C9D2DF', 1.8, 0.25, -1.6, 16); g.add(ch); g.add(cyl(0.5, 0.5, 0.3, C.orange, 1.8, 3.85, -1.6, 16));
      var fumees = [0, 1, 2, 3].map(function (i) { var b = boule(0.35, '#FFFFFF', 1.8, 4.4, -1.6); b.material = new THREE.MeshStandardMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.85, roughness: 1 }); b.castShadow = false; g.add(b); return { b: b, p: i / 4 }; });
      var roue = new THREE.Group();
      roue.add(ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.18, 24), mat(C.lime))));
      for (var i = 0; i < 8; i++) { var d = ombre(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.34), mat(C.lime))); var a = i / 8 * Math.PI * 2; d.position.set(Math.cos(a) * 0.82, 0, Math.sin(a) * 0.82); d.rotation.y = -a; roue.add(d); }
      roue.add(ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.22, 16), mat(C.sombre))));
      roue.rotation.x = Math.PI / 2; roue.position.set(-1.2, 1.6, 1.45); g.add(roue);
      var p = panneau('AUTOMATES', 2.2, 0.5, C.orange, C.blanc); p.position.set(1.05, 2.25, 1.42); g.add(p);
      // Le tapis roulant des mails qui partent
      g.add(boite(5.4, 0.35, 0.8, C.sombre, 0, 0.25, 2.3, 0.08));
      var colis = [0, 1, 2, 3, 4].map(function (i) { var c = boite(0.45, 0.32, 0.5, i % 2 ? C.blanc : C.jaune, 0, 0.6, 2.3, 0.05); g.add(c); return { c: c, p: i / 5 }; });
      anim.push(function (t, dt) {
        roue.rotation.y = t * 0.9;
        fumees.forEach(function (f) { var u = (t * 0.25 + f.p) % 1; f.b.position.set(1.8 + u * 0.6, 4.3 + u * 2.4, -1.6); f.b.scale.setScalar(0.6 + u * 1.3); f.b.material.opacity = 0.85 * (1 - u); });
        colis.forEach(function (o) { var u = (t * 0.12 + o.p) % 1; o.c.position.x = -2.5 + u * 5; });
      });
    };
    F.calendrier = function (g) {
      socle(g, 4.6, 3.6);
      var d = new Date(), blk = new THREE.Group();
      blk.add(boite(3.1, 3.3, 0.9, C.blanc, 0, 0.25, 0, 0.16));
      blk.add(boite(3.15, 0.85, 0.95, C.bleuVif, 0, 2.75, 0, 0.16));
      [-0.8, 0.8].forEach(function (x) { var an = ombre(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 16), mat(C.sombre))); an.position.set(x, 3.65, 0); g.add(an); blk.add(an); });
      var mois = panneau(d.toLocaleDateString('fr-FR', { month: 'long' }).toUpperCase(), 2.6, 0.6, C.bleuVif, C.blanc, 0.7); mois.position.set(0, 3.17, 0.48); blk.add(mois);
      var num = panneau(String(d.getDate()), 2.4, 1.6, C.blanc, C.sombre, 0.95); num.position.set(0, 1.55, 0.46); blk.add(num);
      var jr = panneau(d.toLocaleDateString('fr-FR', { weekday: 'long' }), 2.2, 0.4, C.blanc, C.bleu, 0.7); jr.position.set(0, 0.55, 0.46); blk.add(jr);
      blk.rotation.x = -0.12; g.add(blk);
    };
    F.poste = function (g) {
      socle(g, 4.8, 4.4);
      g.add(boite(3.6, 2.4, 3, '#FFE7A3', 0, 0.25, -0.3, 0.16));
      g.add(pignon(4.2, 1.4, 3.5, C.bleu, 2.65, -0.3));
      g.add(boite(0.9, 1.4, 0.1, C.bleu, -0.7, 0.25, 1.22, 0.05));
      g.add(boite(0.8, 0.7, 0.1, C.ciel, 0.9, 1.2, 1.22, 0.04, vitreNuit));
      var pp = panneau('POSTE', 1.8, 0.45, C.bleu, C.jaune); pp.position.set(0, 2.25, 1.23); g.add(pp);
      g.add(cyl(0.07, 0.07, 1.1, C.sombre, 1.6, 0.25, 1.9, 8));
      g.add(boite(0.7, 0.55, 0.9, C.orange, 1.6, 1.3, 1.9, 0.2));
      var lettres = [0, 1, 2].map(function (i) { var l = boite(0.5, 0.34, 0.04, C.blanc, 1.6, 2.2 + i * 0.45, 1.9, 0.03); g.add(l); return l; });
      anim.push(function (t) {
        var n = (S.D.poste && S.D.poste.alerte) || 0;
        lettres.forEach(function (l, i) { l.visible = i < n; l.position.y = 2.15 + i * 0.42 + Math.sin(t * 2.4 + i) * 0.08; l.rotation.z = Math.sin(t * 1.8 + i) * 0.2; });
      });
    };

    var groupes = {}, cliquables = [];
    BATS.forEach(function (b) {
      var g = new THREE.Group(); F[b.id](g); contourer(g);
      // Façades tournées vers la vue de départ (sud-est) : les enseignes se lisent tout de suite
      g.position.set(b.x, 0, b.z); g.rotation.y = Math.PI / 4; g.scale.setScalar(ECH);
      g.traverse(function (o) { o.userData.bat = b.id; if (o.isMesh) cliquables.push(o); });
      var bx = new THREE.Box3().setFromObject(g); b.haut = bx.max.y; b.boite = bx;
      groupes[b.id] = g; sc.add(g);
    });

    // Anneau de sélection, sous le bâtiment choisi
    var anneau = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.1, 48), new THREE.MeshBasicMaterial({ color: C.lime, transparent: true, opacity: 0.9 }));
    anneau.rotation.x = -Math.PI / 2; anneau.position.y = 0.08; anneau.visible = false; sc.add(anneau);

    // --- Arbres, marguerites, nuages
    var graine = 7; function rnd() { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; }
    function libre(x, z) {
      var r = Math.hypot(x, z); if (r < 6.2) return false;
      if (Math.abs(x) > 26.5 || Math.abs(z) > 26.5) return false;
      var a = (Math.atan2(z, x) * 180 / Math.PI + 360) % 360;
      for (var i = 0; i < BATS.length; i++) { var b = BATS[i]; if (Math.hypot(x - b.x, z - b.z) < (b.id === 'hall' ? 8.4 : 5.2)) return false; var da = Math.abs(((a - b.a) + 540) % 360 - 180); if (da < 7 && r < b.r) return false; }
      if (Math.abs(((a - 45) + 540) % 360 - 180) < 8 && r > 14) return false;
      return true;
    }
    for (var n = 0, k = 0; n < 46 && k < 900; k++) {
      var x = (rnd() - 0.5) * 54, z = (rnd() - 0.5) * 54;
      if (!libre(x, z)) continue; n++;
      var s = 0.75 + rnd() * 0.6;
      if (rnd() < 0.35) { sc.add(cyl(0.12, 0.16, 0.7 * s, C.tronc, x, 0, z, 8)); var sp = ombre(new THREE.Mesh(new THREE.ConeGeometry(0.95 * s, 2.3 * s, 10), mat(C.sapin))); sp.position.set(x, 0.7 * s + 1.15 * s, z); sc.add(sp); }
      else { sc.add(cyl(0.14, 0.18, 1.0 * s, C.tronc, x, 0, z, 8)); sc.add(boule(1.05 * s, rnd() < 0.5 ? C.arbre : C.arbre2, x, 1.0 * s + 0.9 * s, z)); }
    }
    var nbM = 170, pet = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 8), mat(C.blanc), nbM), cr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 6), mat(C.jaune), nbM);
    var mm = new THREE.Matrix4(), q = 0;
    for (var t2 = 0; q < nbM && t2 < 4000; t2++) { var mx = (rnd() - 0.5) * 54, mz = (rnd() - 0.5) * 54; if (!libre(mx, mz)) continue; mm.makeTranslation(mx, 0.04, mz); pet.setMatrixAt(q, mm); mm.makeTranslation(mx, 0.08, mz); cr.setMatrixAt(q, mm); q++; }
    pet.count = cr.count = q; sc.add(pet); sc.add(cr);
    var nuages = [0, 1, 2].map(function (i) {
      var g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, transparent: true, opacity: moment === 'nuit' ? 0.3 : 0.82 });
      [[0, 0, 0, 1.6], [1.5, -0.2, 0.3, 1.2], [-1.4, -0.3, -0.2, 1.1], [0.4, 0.5, -0.4, 1.0]].forEach(function (p) { var s = new THREE.Mesh(new THREE.SphereGeometry(p[3], 16, 12), m); s.position.set(p[0], p[1], p[2]); s.castShadow = true; g.add(s); });
      g.position.set(-30 + i * 22, 19 + i * 1.5, -20 + i * 9); sc.add(g); return g;
    });
    anim.push(function (t, dt) { nuages.forEach(function (g, i) { g.position.x += dt * (0.5 + i * 0.15); if (g.position.x > 34) g.position.x = -34; }); });

    // --- Les visiteurs de la place : un petit bonhomme = 50 billets vendus
    var foule = [], peaux = ['#F2C9A0', '#D9A27A', '#A8754E', '#7A4E31', '#F5D3B8'], habits = [C.lime, C.rose, C.bleuVif, C.orange, C.violet, C.jaune, C.blanc];
    var dernierNb = 0;
    function peupler(nb) {
      dernierNb = nb;
      foule.forEach(function (p) { sc.remove(p.g); if (p.g.userData.mx) { var k = melangeurs.indexOf(p.g.userData.mx); if (k >= 0) melangeurs.splice(k, 1); } }); foule = [];
      for (var i = 0; i < nb; i++) {
        var kp = kPerso(i, 'walk');
        if (kp) { sc.add(kp); foule.push({ g: kp, r: 5.8 + rnd() * 2.4, a: rnd() * Math.PI * 2, v: (0.12 + rnd() * 0.18) * (rnd() < 0.5 ? 1 : -1), ph: rnd() * 6, k: true }); continue; }
        var g = new THREE.Group(), corps = ombre(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.34, 4, 8), mat(habits[i % habits.length])));
        corps.position.y = 0.42; g.add(corps); var tt = boule(0.17, peaux[i % peaux.length], 0, 0.95, 0); g.add(tt);
        sc.add(g); foule.push({ g: g, r: 5.8 + rnd() * 2.4, a: rnd() * Math.PI * 2, v: (0.12 + rnd() * 0.18) * (rnd() < 0.5 ? 1 : -1), ph: rnd() * 6 });
      }
    }
    anim.push(function (t, dt) { foule.forEach(function (p) { p.a += p.v * dt; p.g.position.set(Math.cos(p.a) * p.r, p.k ? 0 : Math.abs(Math.sin(t * 6 + p.ph)) * 0.08, Math.sin(p.a) * p.r); p.g.rotation.y = -p.a + (p.v > 0 ? 0 : Math.PI); }); });

    // --- Caméra : vue isométrique, tourne, zoome, se déplace
    var E = { yaw: Math.PI / 4, yawC: Math.PI / 4, zoom: 1, zoomC: W < 700 ? 0.52 : 0.84, cible: new THREE.Vector3(), cibleC: new THREE.Vector3(), elev: 0.6 };
    E.zoom = E.zoomC;
    var VUE = 46;
    function cadrer() {
      var a = W / H, h = VUE / E.zoom, w = h * a;
      cam.left = -w / 2; cam.right = w / 2; cam.top = h / 2; cam.bottom = -h / 2; cam.updateProjectionMatrix();
      var d = 90; cam.position.set(E.cible.x + Math.sin(E.yaw) * Math.cos(E.elev) * d, E.cible.y + Math.sin(E.elev) * d, E.cible.z + Math.cos(E.yaw) * Math.cos(E.elev) * d);
      cam.lookAt(E.cible);
    }
    function borne() { E.cibleC.x = Math.max(-24, Math.min(24, E.cibleC.x)); E.cibleC.z = Math.max(-24, Math.min(24, E.cibleC.z)); E.zoomC = Math.max(0.5, Math.min(3.4, E.zoomC)); }

    // --- Pointeur : survol, clic, glisser, pincer
    var rc = new THREE.Raycaster(), pt = new THREE.Vector2(), survol = null, P = {}, geste = null;
    function viser(cx, cy) {
      var rect = rd.domElement.getBoundingClientRect(); pt.set((cx - rect.left) / rect.width * 2 - 1, -(cy - rect.top) / rect.height * 2 + 1);
      rc.setFromCamera(pt, cam); var h = rc.intersectObjects(cliquables, false)[0]; return h ? h.object.userData.bat : null;
    }
    var cv = rd.domElement;
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('pointerdown', function (e) {
      cv.setPointerCapture(e.pointerId); P[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, b: e.button, sh: e.shiftKey, t: e.pointerType };
      var ids = Object.keys(P); if (ids.length === 2) { var a = P[ids[0]], b = P[ids[1]]; geste = { d: Math.hypot(a.x - b.x, a.y - b.y), z: E.zoomC }; }
    });
    cv.addEventListener('pointermove', function (e) {
      var p = P[e.pointerId];
      if (!p) {
        if (e.pointerType === 'mouse') { var s = viser(e.clientX, e.clientY); if (s !== survol) { survol = s; cv.style.cursor = s ? 'pointer' : 'grab'; } }
        return;
      }
      var dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      var ids = Object.keys(P);
      if (ids.length >= 2 && geste) { var a = P[ids[0]], b = P[ids[1]]; E.zoomC = geste.z * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, geste.d); borne(); return; }
      if (p.t !== 'mouse' || p.b === 2 || p.sh) { E.yawC -= dx * 0.008; return; }
      var k = VUE / E.zoom / H, dr = new THREE.Vector3(Math.cos(E.yaw), 0, -Math.sin(E.yaw)), av = new THREE.Vector3(-Math.sin(E.yaw), 0, -Math.cos(E.yaw));
      E.cibleC.addScaledVector(dr, -dx * k).addScaledVector(av, dy * k / Math.sin(E.elev)); borne();
      cv.style.cursor = 'grabbing';
    });
    function lacher(e) {
      var p = P[e.pointerId]; delete P[e.pointerId]; if (Object.keys(P).length < 2) geste = null;
      if (!p) return;
      cv.style.cursor = survol ? 'pointer' : 'grab';
      if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 6 && e.type === 'pointerup') { var id = viser(e.clientX, e.clientY); choisir(id && id !== S.sel ? id : id ? id : null); }
    }
    cv.addEventListener('pointerup', lacher); cv.addEventListener('pointercancel', lacher);
    cv.addEventListener('wheel', function (e) { e.preventDefault(); E.zoomC *= Math.exp(-e.deltaY * 0.0016); borne(); }, { passive: false });

    // --- Bulles HTML calées sur les bâtiments (20/12 : elles cachaient la cabane, le kiosque et l'usine). Chaque bulle
    // tient sur sa tige au-dessus du toit ; on pose d'abord celles de devant, puis on remonte celles qui se chevauchent.
    var v3 = new THREE.Vector3(), TIGE = 14, ECART = 5;
    function placerBulles() {
      var L = bullesEl.children, items = [], poses = [];
      for (var i = 0; i < L.length; i++) {
        var el = L[i], b = bat(el.getAttribute('data-vl-bat')); if (!b) continue;
        // Le haut du bâtiment à l'écran : le plus haut des quatre coins du toit (le centre tombait au milieu du dôme du hall)
        var dy = groupes[b.id].position.y || 0, bb = b.boite, yMin = Infinity;
        [[bb.min.x, bb.min.z], [bb.min.x, bb.max.z], [bb.max.x, bb.min.z], [bb.max.x, bb.max.z]].forEach(function (c) {
          v3.set(c[0], bb.max.y + dy, c[1]).project(cam); yMin = Math.min(yMin, (1 - v3.y) / 2 * H);
        });
        v3.set(b.x, b.haut + dy, b.z).project(cam);
        if (!el._w) { el._w = el.offsetWidth; el._h = el.offsetHeight; }
        items.push({ el: el, x: (v3.x + 1) / 2 * W, y: Math.min(yMin + 10, (1 - v3.y) / 2 * H), z: v3.z, w: el._w, h: el._h });
      }
      items.sort(function (a, b) { return b.y - a.y; });
      items.forEach(function (it) {
        var g = Math.max(4, Math.min(W - it.w - 4, it.x - it.w / 2)), bas = it.y - TIGE;
        for (var k = 0; k < 14; k++) {
          var choc = null;
          for (var j = 0; j < poses.length; j++) {
            var p = poses[j];
            if (g < p.g + p.w + ECART && g + it.w + ECART > p.g && bas - it.h < p.bas + ECART && bas + ECART > p.haut) { choc = p; break; }
          }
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

    // --- Boucle
    var horloge = new THREE.Clock(), vivant = true, raf = 0;
    function image() {
      if (!vivant) return;
      raf = requestAnimationFrame(image);
      if (S.objet) { horloge.getDelta(); return; }   // un objet est ouvert par-dessus : le village se repose
      var dt = Math.min(0.05, horloge.getDelta()), t = horloge.elapsedTime, k = 1 - Math.pow(0.0015, dt);
      E.yaw += (E.yawC - E.yaw) * k; E.zoom += (E.zoomC - E.zoom) * k; E.cible.lerp(E.cibleC, k);
      BATS.forEach(function (b) { var g = groupes[b.id], h = (b.id === survol || b.id === S.sel) ? 0.35 : 0; g.position.y += (h - g.position.y) * k; });
      if (S.sel) { var bs = bat(S.sel); anneau.visible = true; anneau.position.x = bs.x; anneau.position.z = bs.z; var sca = ECH * (bs.id === 'hall' ? 1.6 : 1) * (1 + Math.sin(t * 3) * 0.04); anneau.scale.set(sca, sca, 1); } else anneau.visible = false;
      anim.forEach(function (f) { f(t, dt); });
      cadrer(); rd.render(sc, cam); placerBulles();
    }
    function taille() { if (!el.clientWidth || !el.clientHeight) return; W = el.clientWidth; H = el.clientHeight; rd.setSize(W, H); }
    var ro = new ResizeObserver(taille); ro.observe(el);
    cadrer(); image();
    // Habillage Kenney, dès que les modèles sont là
    kenney.then(function () {
      if (!vivant) return;
      if (dernierNb) peupler(dernierNb);
      var av = new THREE.Vector3(Math.SQRT1_2, 0, Math.SQRT1_2);   // façades tournées vers le sud-est
      [['benevoles', 'idle', -1.2, 3.4], ['benevoles', 'emote-yes', 1.2, 3.6], ['billetterie', 'interact-right', 0.6, 3.1], ['poste', 'idle', -1.6, 3.2], ['presse', 'idle', 1.4, 3.1], ['banque', 'idle', -1.2, 3.4]].forEach(function (q, i) {
        var b = bat(q[0]), o = kPerso(i + 2, q[1]); if (!b || !o) return;
        var lat = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2);
        o.position.set(b.x, 0, b.z).addScaledVector(av, q[3] * ECH).addScaledVector(lat, q[2]); o.rotation.y = Math.PI / 4; sc.add(o);
      });
      [196, 231, 268, 301, 334].forEach(function (deg, i) {
        var a = deg * Math.PI / 180, x = Math.cos(a) * 10.4, z = Math.sin(a) * 10.4; if (!libre(x, z)) return;
        var st = kCopie(i % 2 ? 'ville/stall-green.glb' : 'ville/stall-red.glb', 2.1); if (!st) return;
        st.position.set(x, 0, z); st.rotation.y = Math.atan2(-x, -z); sc.add(st);
      });
      for (var n2 = 0, k2 = 0; n2 < 12 && k2 < 600; k2++) {
        var x2 = (rnd() - 0.5) * 52, z2 = (rnd() - 0.5) * 52; if (!libre(x2, z2)) continue;
        var ar = kCopie(n2 % 2 ? 'nature/tree_oak.glb' : 'nature/tree_default.glb', 2.3 + rnd() * 0.8); if (!ar) break;
        ar.position.set(x2, 0, z2); ar.rotation.y = rnd() * 6.28; sc.add(ar); n2++;
      }
      for (n2 = 0, k2 = 0; n2 < 36 && k2 < 900; k2++) {
        var x3 = (rnd() - 0.5) * 52, z3 = (rnd() - 0.5) * 52; if (!libre(x3, z3)) continue;
        var fl = kCopie(['nature/flower_yellowA.glb', 'nature/flower_purpleA.glb', 'nature/flower_redA.glb'][n2 % 3], 2.4); if (!fl) break;
        fl.position.set(x3, 0, z3); fl.rotation.y = rnd() * 6.28; sc.add(fl); n2++;
      }
    });
    cv.style.cursor = 'grab';

    return {
      choisir: function (id) {
        var b = bat(id);
        if (b) {
          // Le bâtiment se place à gauche de la carte (ordinateur) ou au-dessus d'elle (téléphone)
          E.zoomC = Math.max(E.zoomC, W < 760 ? 1.15 : 1.45);
          var k = VUE / E.zoomC / H, dr = new THREE.Vector3(Math.cos(E.yawC), 0, -Math.sin(E.yawC)), av = new THREE.Vector3(-Math.sin(E.yawC), 0, -Math.cos(E.yawC));
          E.cibleC.set(b.x, 0, b.z);
          if (W >= 760) E.cibleC.addScaledVector(dr, 175 * k); else E.cibleC.addScaledVector(av, -0.22 * H * k / Math.sin(E.elev));
        }
        borne();
      },
      tourner: function (s) { E.yawC += s * Math.PI / 2; },
      zoomer: function (f) { E.zoomC *= f; borne(); },
      recentrer: function () { E.cibleC.set(0, 0, 0); E.zoomC = W < 700 ? 0.52 : 0.84; E.yawC = Math.round((E.yawC - Math.PI / 4) / (Math.PI / 2)) * Math.PI / 2 + Math.PI / 4; },
      peupler: peupler,
      detruire: function () {
        vivant = false; cancelAnimationFrame(raf); ro.disconnect();
        sc.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); }); } });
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
    var chiffres = lireChiffres().then(function (D) { S.D = D || {}; if (S.ouverte) { bullesHTML(); if (S.monde) S.monde.peupler(S.D.vendus ? Math.max(1, Math.min(40, Math.round(S.D.vendus / 50))) : 0); if (S.sel) panneau(S.sel); } }, function () { S.D = {}; });
    if (!webgl()) { await chiffres; cartes(); return; }
    try {
      var m = await construire($('#vl-scene'), $('#vl-bulles'));
      if (!S.ouverte) { m.detruire(); return; }
      S.monde = m; var ch = $('.vl-charge'); if (ch) ch.remove();
      if (S.D.vendus) m.peupler(Math.max(1, Math.min(40, Math.round(S.D.vendus / 50))));
    } catch (e) {
      if (window.Sentry && window.Sentry.captureException) window.Sentry.captureException(e);
      await chiffres; cartes();
    }
  }
  window.QG_VILLAGE = {
    ouvrir: ouvrir,
    quitter: function () { fermerObjet(); S.ouverte = false; if (S.monde) { S.monde.detruire(); S.monde = null; } },
    reinitialiser: function () { fermerObjet(); S.ouverte = false; S.D = {}; if (S.monde) { S.monde.detruire(); S.monde = null; } }
  };
})();
