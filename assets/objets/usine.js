// FLORE 2027 · QG · Objet « L'usine des automates »
// Les robots de FLORE dessinés comme un plan de métro : une ligne par automatisation, une station par étape,
// un petit train à chaque passage, une station rouge en cas d'erreur. Lecture seule (mails_sortants,
// demandes_acces) ; en démo, aucune requête et des chiffres fictifs. Classes préfixées ob-us-.
(function () {
  'use strict';

  window.FLORE_OBJETS = window.FLORE_OBJETS || {};

  var NS = 'http://www.w3.org/2000/svg';
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

  // Les lignes : libellés génériques, aucun secret.
  var LIGNES = [
    { id: 'a', lettre: 'A', nom: 'Veille mail', coul: '#0F6395', rythme: 'Toutes les 30 min', suivi: false,
      stations: ['Boîtes mail', 'Tri', 'Brouillon', 'Feu vert de Morgan'],
      role: 'Lit les deux boîtes de FLORE, trie les messages et prépare un brouillon de réponse. Rien ne part sans le feu vert de Morgan.' },
    { id: 'b', lettre: 'B', nom: 'Envoi des mails', coul: '#E5457A', rythme: 'Toutes les 2 min', suivi: true,
      stations: ['File d’attente', 'Envoi par le Mac', 'Envoyé'],
      role: 'Prend les mails écrits dans le Dashboard, les envoie depuis contact@ par le Mac de FLORE et range une copie dans «\u00a0Envoyés\u00a0».' },
    { id: 'c', lettre: 'C', nom: 'Demandes d’accès', coul: '#7B5CE0', rythme: 'Toutes les 2 min', suivi: true,
      stations: ['Nouvelle demande', 'Vérification', 'À valider dans le Dashboard'],
      role: 'Repère les nouvelles demandes d’accès aux espaces (exposant, partenaire, équipe), vérifie qu’elles sont complètes et les pose dans le Dashboard pour validation.' },
    { id: 'd', lettre: 'D', nom: 'Relances exposants', coul: '#F08A24', rythme: 'Entre 10 h et 15 h', suivi: false,
      stations: ['Liste', 'Créneau', 'Envoi', 'Journal'],
      role: 'Reprend la liste des exposants à relancer, attend un créneau entre 10 h et 15 h, envoie la relance et note chaque passage dans le journal.' },
    { id: 'e', lettre: 'E', nom: 'Publication Instagram', coul: '#17A07A', rythme: 'Une par jour au plus', suivi: false,
      stations: ['Programmée', 'Publiée'],
      role: 'Publie le post programmé à son heure, jamais plus d’un par jour.' },
    { id: 'f', lettre: 'F', nom: 'Export billetterie', coul: '#2BA7DF', rythme: 'Le lundi', suivi: false,
      stations: ['Export', 'Budget mis à jour'],
      role: 'Récupère l’export de la billetterie du lundi et met à jour le budget.' },
    { id: 'g', lettre: 'G', nom: 'Point codes promo', coul: '#C9950C', rythme: 'Le lundi à 9 h 15', suivi: false,
      stations: ['Rappel', 'Codes créés'],
      role: 'Rappelle le point des codes promo du lundi à 9 h 15 et vérifie que les codes sont bien créés.' }
  ];
  function ligne(id) { for (var i = 0; i < LIGNES.length; i++) if (LIGNES[i].id === id) return LIGNES[i]; return null; }

  // Plan large (unités du viewBox). Station : [x, y, place de l'étiquette, options]
  // place : h dessus, b dessous, g gauche, d droite, bd dessous à droite
  var PLAN = {
    x0: -10, w: 1135, h: 590,
    capsule: { x: 520, y1: 200, y2: 380 },
    lignes: {
      a: { pts: [[70, 90], [420, 90], [520, 190], [520, 200]], badge: [38, 90],
        st: [[70, 90, 'h'], [200, 90, 'h'], [330, 90, 'h'], [520, 200, 'g', { hub: 1 }]] },
      b: { pts: [[520, 290], [1010, 290]], badge: [1046, 290],
        st: [[520, 290, 'g', { hub: 1, pas: [26, -26, 'start'] }], [740, 290, 'bd', { corresp: 1 }], [1010, 290, 'h', { pas: [0, 28, 'middle'] }]] },
      c: { pts: [[70, 500], [440, 500], [520, 420], [520, 380]], badge: [38, 500],
        st: [[70, 500, 'b'], [250, 500, 'b'], [520, 380, 'g', { hub: 1, nom: 'À valider dans\nle Dashboard', pas: [26, 0, 'start'] }]] },
      d: { pts: [[640, 80], [700, 80], [740, 120], [740, 360], [800, 420], [900, 420]], badge: [612, 80],
        st: [[640, 80, 'h'], [740, 190, 'd'], [740, 290, null, { corresp: 1, cache: 1 }], [900, 420, 'd']] },
      e: { pts: [[860, 100], [1000, 100], [1040, 140], [1040, 180]], badge: [832, 100],
        st: [[860, 100, 'h'], [1040, 180, 'g']] },
      f: { pts: [[580, 500], [800, 500], [840, 460], [1060, 460]], badge: [556, 500],
        st: [[620, 500, 'h'], [1040, 460, 'h']] },
      g: { pts: [[580, 540], [840, 540], [880, 500], [1060, 500]], badge: [556, 540],
        st: [[620, 540, 'b'], [1040, 500, 'b']] }
    }
  };

  /* ---------- outils ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function f(n) { return Math.round(n * 10) / 10; }
  function deux(n) { return (n < 10 ? '0' : '') + n; }
  function heure(d) { return d.getHours() + ' h' + (d.getMinutes() ? ' ' + deux(d.getMinutes()) : ''); }
  function mouvementReduit() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function ilya(d, maintenant) {
    var s = Math.max(0, Math.round((maintenant - d) / 1000));
    if (s < 60) return 'à l’instant';
    var m = Math.round(s / 60);
    if (m < 60) return 'il y a ' + m + ' min';
    var h = Math.round(m / 60);
    if (h < 24) return 'il y a ' + h + ' h';
    var j = Math.round(h / 24);
    return j === 1 ? 'hier' : 'il y a ' + j + ' jours';
  }
  function dans(ms) {
    var m = Math.max(1, Math.round(ms / 60000));
    if (m < 60) return 'dans ' + m + ' min';
    var h = Math.floor(m / 60), r = m % 60;
    return 'dans ' + h + ' h' + (r ? ' ' + deux(r) : '');
  }
  function jourTexte(d, maintenant) {
    var a = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
    var b = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var n = Math.round((b - a) / 864e5);
    if (n === 0) return 'aujourd’hui';
    if (n === 1) return 'demain';
    return JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()];
  }
  function lundiProchain(maintenant, h, m) {
    var d = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate(), h, m);
    var ecart = (8 - d.getDay()) % 7;
    if (ecart === 0 && d <= maintenant) ecart = 7;
    d.setDate(d.getDate() + ecart);
    return d;
  }
  function prochain(id, maintenant) {
    var t = maintenant.getTime(), d;
    if (id === 'a') { d = new Date(Math.ceil((t + 1000) / 18e5) * 18e5); return { date: d, texte: dans(d - t) }; }
    if (id === 'b' || id === 'c') { d = new Date(Math.ceil((t + 1000) / 12e4) * 12e4); return { date: d, texte: dans(d - t) }; }
    if (id === 'd') {
      var h = maintenant.getHours();
      if (h >= 10 && h < 15) return { date: maintenant, texte: 'créneau ouvert jusqu’à 15 h' };
      d = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + (h >= 15 ? 1 : 0), 10, 0);
      return { date: d, texte: jourTexte(d, maintenant) + ' à 10 h' };
    }
    if (id === 'e') {
      d = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + (maintenant.getHours() >= 18 ? 1 : 0), 18, 0);
      return { date: d, texte: jourTexte(d, maintenant) + ' à 18 h si un post est programmé' };
    }
    if (id === 'f') { d = lundiProchain(maintenant, 9, 0); return { date: d, texte: jourTexte(d, maintenant) }; }
    if (id === 'g') { d = lundiProchain(maintenant, 9, 15); return { date: d, texte: jourTexte(d, maintenant) + ' à 9 h 15' }; }
    return { date: maintenant, texte: '' };
  }
  function cheminArrondi(pts, r) {
    if (pts.length < 2) return '';
    var d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
    for (var i = 1; i < pts.length - 1; i++) {
      var p = pts[i], a = pts[i - 1], b = pts[i + 1];
      var l1 = Math.hypot(p[0] - a[0], p[1] - a[1]), l2 = Math.hypot(b[0] - p[0], b[1] - p[1]);
      var k = Math.min(r, l1 / 2, l2 / 2);
      var x1 = p[0] - (p[0] - a[0]) / l1 * k, y1 = p[1] - (p[1] - a[1]) / l1 * k;
      var x2 = p[0] + (b[0] - p[0]) / l2 * k, y2 = p[1] + (b[1] - p[1]) / l2 * k;
      d += ' L' + f(x1) + ' ' + f(y1) + ' Q' + f(p[0]) + ' ' + f(p[1]) + ' ' + f(x2) + ' ' + f(y2);
    }
    var z = pts[pts.length - 1];
    return d + ' L' + f(z[0]) + ' ' + f(z[1]);
  }
  function couper(texte, max) {
    if (texte.indexOf('\n') >= 0) return texte.split('\n');
    var mots = texte.split(' '), lignes = [], cur = '';
    mots.forEach(function (m) {
      if (cur && (cur + ' ' + m).length > max) { lignes.push(cur); cur = m; } else cur = cur ? cur + ' ' + m : m;
    });
    if (cur) lignes.push(cur);
    return lignes;
  }

  /* ---------- données de démo ---------- */
  function donneesDemo(maintenant) {
    var t = maintenant.getTime(), H = 36e5;
    var mails = [
      [0.3, 'a_envoyer', 'acces'], [2.2, 'envoye', 'acces'], [3.4, 'echec', 'presse', 'Boîte du destinataire pleine'],
      [5.1, 'envoye', 'benevole'], [9, 'envoye', 'acces'], [20, 'envoye', 'club'], [26, 'echec', 'acces', 'Adresse refusée par le serveur'],
      [30, 'envoye', 'presse'], [47, 'envoye', 'benevole'], [52, 'envoye', 'acces'], [70, 'envoye', 'club'],
      [96, 'envoye', 'acces'], [120, 'envoye', 'benevole'], [140, 'envoye', 'presse'], [150, 'annule', 'acces'], [158, 'envoye', 'club']
    ].map(function (m, i) {
      var cree = new Date(t - m[0] * H);
      return { id: 'demo-m' + i, statut: m[1], source: m[2], erreur: m[3] || null, cree_le: cree.toISOString(),
        envoye_le: m[1] === 'envoye' ? new Date(cree.getTime() + 2 * 60000).toISOString() : null };
    });
    var demandes = [[0.4, 'exposant'], [3, 'partenaire'], [26, 'equipe']].map(function (d, i) {
      return { id: 'demo-d' + i, espace: d[1], cree_le: new Date(t - d[0] * H).toISOString() };
    });
    return { mails: mails, demandes: demandes, nbDemandes: demandes.length, erreurLecture: {} };
  }
  function passagesDemo(id, maintenant) {
    var t = maintenant.getTime(), M = 60000;
    function il(min) { return ilya(new Date(t - min * M), maintenant); }
    var lundi = lundiProchain(maintenant, 9, 15); lundi.setDate(lundi.getDate() - 7);
    var lundi2 = new Date(lundi); lundi2.setDate(lundi.getDate() - 7);
    var j = function (d) { return JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()]; };
    var mmin = maintenant.getMinutes() % 30;
    switch (id) {
      case 'a': return [[il(mmin + 1), '14 mails lus, 3 brouillons prêts'], [il(mmin + 31), '9 mails lus, 1 brouillon prêt'], [il(mmin + 61), '6 mails lus, rien à répondre'], [il(mmin + 91), '11 mails lus, 2 brouillons prêts']];
      case 'd': return [['hier à 14 h 20', '4 relances envoyées'], ['hier à 11 h 05', '6 relances envoyées'], ['avant-hier à 10 h 40', '5 relances envoyées']];
      case 'e': return [['hier à 18 h', 'post publié'], ['il y a 2 jours à 18 h', 'post publié'], ['il y a 3 jours', 'rien de programmé']];
      case 'f': return [[j(lundi), 'export reçu, budget mis à jour'], [j(lundi2), 'export reçu, budget mis à jour']];
      case 'g': return [[j(lundi) + ' à 9 h 15', 'rappel envoyé, 2 codes créés'], [j(lundi2) + ' à 9 h 15', 'rappel envoyé, 1 code créé']];
    }
    return [];
  }

  function chargerReel(ctx) {
    var c = ctx && ctx.api && ctx.api.client;
    if (!c) return Promise.reject(new Error('Base indisponible'));
    var depuis = new Date(Date.now() - 7 * 864e5).toISOString();
    var p1 = c.from('mails_sortants')
      .select('id,source,statut,erreur,cree_le,envoye_le')
      .or('cree_le.gte."' + depuis + '",statut.in.(a_envoyer,en_cours)')
      .order('cree_le', { ascending: false }).limit(300);
    var p2 = c.from('demandes_acces')
      .select('id,espace,cree_le', { count: 'exact' })
      .eq('statut', 'nouvelle')
      .order('cree_le', { ascending: false }).limit(20);
    return Promise.all([
      Promise.resolve(p1).then(function (r) { return r; }, function (e) { return { error: e }; }),
      Promise.resolve(p2).then(function (r) { return r; }, function (e) { return { error: e }; })
    ]).then(function (r) {
      return {
        mails: r[0].error ? [] : (r[0].data || []),
        demandes: r[1].error ? [] : (r[1].data || []),
        nbDemandes: r[1].error ? 0 : (r[1].count != null ? r[1].count : (r[1].data || []).length),
        erreurLecture: { b: !!r[0].error, c: !!r[1].error }
      };
    });
  }

  function resumer(d, maintenant) {
    var sept = maintenant.getTime() - 7 * 864e5, jour = maintenant.getTime() - 864e5;
    var envoyes = 0, attente = 0, erreurs = 0, recents = 0;
    d.mails.forEach(function (m) {
      var c = new Date(m.cree_le).getTime();
      if (m.statut === 'a_envoyer' || m.statut === 'en_cours') attente++;
      else if (m.statut === 'envoye' && c >= sept) { envoyes++; if (new Date(m.envoye_le || m.cree_le).getTime() >= jour) recents++; }
      else if (m.statut === 'echec' && c >= sept) erreurs++;
    });
    return { envoyes: envoyes, attente: attente, erreurs: erreurs, recents: recents, demandes: d.nbDemandes };
  }

  /* ---------- le module ---------- */
  function monter(el, ctx) {
    ctx = ctx || {};
    var demo = !!ctx.demo;
    var reduit = mouvementReduit();
    var detruit = false, timers = [], intervalles = [], ecoutes = [], raf = 0;
    var donnees = { mails: [], demandes: [], nbDemandes: 0, erreurLecture: {} }, stats = resumer(donnees, new Date()), charge = demo;
    var vue = null, trains = [], prochainDepart = {}, ligneOuverte = null, largeurVue = 0;

    function plusTard(fn, ms) { var t = setTimeout(function () { var i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); if (!detruit) fn(); }, ms); timers.push(t); return t; }
    function ecouter(c, type, fn, opt) { c.addEventListener(type, fn, opt); ecoutes.push([c, type, fn, opt]); }
    function aller(lien) {
      if (typeof ctx.aller === 'function') ctx.aller(lien);
      else if (/^#\//.test(lien)) location.hash = lien.slice(1);
    }
    function suivi(L) { return demo || L.suivi; }

    var racine = document.createElement('div');
    racine.className = 'ob-us' + (reduit ? ' ob-us-calme' : '');
    racine.setAttribute('lang', 'fr');
    racine.innerHTML =
      '<div class="ob-us-tableau" role="group" aria-label="Tableau des départs">' +
        '<div class="ob-us-tete">' +
          '<span class="ob-us-titre-pan"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="2.5" width="12" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 9.5h12M7.5 17.5l1.5-3M12.5 17.5l-1.5-3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="7.5" cy="12" r="1" fill="currentColor"/><circle cx="12.5" cy="12" r="1" fill="currentColor"/></svg>Départs des automates</span>' +
          '<span class="ob-us-horloge" aria-label="Heure"></span>' +
        '</div>' +
        '<div class="ob-us-compteurs">' +
          '<div class="ob-us-cpt" data-k="envoyes"><span class="ob-us-flaps"></span><span class="ob-us-cpt-txt">mails partis en 7 jours</span></div>' +
          '<div class="ob-us-cpt" data-k="attente"><span class="ob-us-flaps"></span><span class="ob-us-cpt-txt">en attente d’envoi</span></div>' +
          '<div class="ob-us-cpt ob-us-cpt-alerte" data-k="erreurs"><span class="ob-us-flaps"></span><span class="ob-us-cpt-txt">erreurs à regarder</span></div>' +
          '<div class="ob-us-cpt" data-k="demandes"><span class="ob-us-flaps"></span><span class="ob-us-cpt-txt">demandes à valider</span></div>' +
        '</div>' +
        '<div class="ob-us-defile" aria-hidden="true"><div class="ob-us-piste"></div></div>' +
      '</div>' +
      '<div class="ob-us-scene">' +
        '<div class="ob-us-carte"></div>' +
        '<aside class="ob-us-volet" hidden></aside>' +
      '</div>' +
      '<ul class="ob-us-legende"></ul>' +
      '<p class="ob-us-note"></p>';
    el.appendChild(racine);

    var $ = function (s) { return racine.querySelector(s); };
    var carte = $('.ob-us-carte'), volet = $('.ob-us-volet'), legende = $('.ob-us-legende'), note = $('.ob-us-note');
    var horloge = $('.ob-us-horloge'), piste = $('.ob-us-piste');

    /* ---------- tableau à palettes ---------- */
    var CAR = '0123456789';
    function palettes(cible, valeur, largeur) {
      var txt = String(valeur);
      while (txt.length < largeur) txt = ' ' + txt;
      var cases = cible.children;
      if (cases.length !== txt.length) {
        cible.innerHTML = txt.split('').map(function () { return '<span class="ob-us-flap"><b> </b></span>'; }).join('');
        cases = cible.children;
      }
      txt.split('').forEach(function (ch, i) {
        var c = cases[i], b = c.firstChild;
        if (c._cible === ch || (!c._jeton && b.textContent === ch)) return;
        c._cible = ch;
        if (reduit) { c._jeton = null; b.textContent = ch; return; }
        var tours = 4 + i * 2 + Math.floor(Math.random() * 3), n = 0, jeton = {};
        c._jeton = jeton;
        (function tourner() {
          if (detruit || c._jeton !== jeton) return;
          c.classList.remove('ob-us-bascule'); void c.offsetWidth; c.classList.add('ob-us-bascule');
          if (n++ < tours) { b.textContent = CAR.charAt(Math.floor(Math.random() * 10)); plusTard(tourner, 55); }
          else { b.textContent = ch; c._jeton = null; }
        })();
      });
      cible.setAttribute('aria-label', String(valeur));
    }
    function majTableau() {
      var vals = { envoyes: stats.envoyes, attente: stats.attente, erreurs: stats.erreurs, demandes: stats.demandes };
      racine.querySelectorAll('.ob-us-cpt').forEach(function (c) {
        var k = c.dataset.k, v = vals[k], lect = (k === 'demandes' ? donnees.erreurLecture.c : donnees.erreurLecture.b);
        palettes(c.querySelector('.ob-us-flaps'), charge && !lect ? v : '-', 2);
        if (k === 'erreurs') c.classList.toggle('ob-us-cpt-rouge', v > 0);
        if (k === 'envoyes') c.querySelector('.ob-us-cpt-txt').textContent = (v === 1 ? 'mail parti' : 'mails partis') + ' en 7 jours';
        if (k === 'erreurs') c.querySelector('.ob-us-cpt-txt').textContent = v === 1 ? 'erreur à regarder' : 'erreurs à regarder';
        if (k === 'demandes') c.querySelector('.ob-us-cpt-txt').textContent = v === 1 ? 'demande à valider' : 'demandes à valider';
      });
    }
    function majHorloge() {
      var d = new Date(), t = deux(d.getHours()) + ':' + deux(d.getMinutes());
      if (horloge.dataset.t === t) return;
      horloge.dataset.t = t;
      palettesTexte(horloge, t);
    }
    function palettesTexte(cible, t) {
      if (cible.children.length !== t.length) cible.innerHTML = t.split('').map(function (ch) { return ch === ':' ? '<i>:</i>' : '<span class="ob-us-flap ob-us-flap-p"><b> </b></span>'; }).join('');
      t.split('').forEach(function (ch, i) {
        var c = cible.children[i];
        if (ch === ':' || !c.firstChild) return;
        if (c.firstChild.textContent !== ch) {
          c.firstChild.textContent = ch;
          if (!reduit) { c.classList.remove('ob-us-bascule'); void c.offsetWidth; c.classList.add('ob-us-bascule'); }
        }
      });
    }
    function majDefile() {
      var m = new Date();
      var items = LIGNES.filter(suivi).map(function (L) {
        return '<span class="ob-us-dep"><i style="--c:' + L.coul + '">' + L.lettre + '</i>' + esc(L.nom) + ' <b>' + esc(prochain(L.id, m).texte) + '</b></span>';
      });
      if (!demo) items.push('<span class="ob-us-dep ob-us-dep-gris">Les autres lignes : suivi depuis le Mac bientôt</span>');
      var bloc = '<span class="ob-us-dep-tete">Prochains passages</span>' + items.join('');
      piste.innerHTML = '<div class="ob-us-boucle">' + bloc + '</div><div class="ob-us-boucle">' + bloc + '</div>';
    }

    /* ---------- le plan ---------- */
    function etatStations() {
      // { 'b:1': { erreur: 2 }, 'b:0': { pastille: '1 en attente' } ... }
      var e = {};
      if (charge && !donnees.erreurLecture.b) {
        if (stats.attente) e['b:0'] = { pastille: stats.attente + ' en attente' };
        if (stats.erreurs) e['b:1'] = { erreur: stats.erreurs };
        e['b:2'] = { pastille: stats.envoyes + ' en 7 j' };
      }
      if (charge && !donnees.erreurLecture.c && stats.demandes) e['c:2'] = { pastille: stats.demandes + ' à valider' };
      return e;
    }

    function planBande(W) {
      // téléphone : une bande par ligne, comme le plan affiché dans les rames
      var lignes = {}, rang = 104, haut = 22, n = LIGNES.length;
      LIGNES.forEach(function (L, i) {
        var y = haut + 44 + i * rang, x0 = 46, x1 = W - 22, k = L.stations.length;
        var st = L.stations.map(function (nom, j) {
          var x = k === 1 ? x0 : x0 + 10 + j * ((x1 - 10 - (x0 + 10)) / (k - 1));
          return [x, y, 'bande', { hub: (L.id === 'a' && j === 3) || (L.id === 'b' && j === 0) || (L.id === 'c' && j === 2), corresp: (L.id === 'b' && j === 1) || (L.id === 'd' && j === 2) }];
        });
        lignes[L.id] = { pts: [[x0, y], [x1, y]], st: st, badge: [20, y], titre: [x0 - 4, y - 32] };
      });
      return { w: W, h: haut + 44 + (n - 1) * rang + 54, bande: true, lignes: lignes };
    }

    function svgCarte(P, etats) {
      var s = '', bande = !!P.bande;
      s += '<defs><pattern id="ob-us-grille-' + uid + '" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="rgba(16,35,63,.05)" stroke-width="1"/></pattern></defs>';
      s += '<rect class="ob-us-fond" x="' + (P.x0 || 0) + '" width="' + P.w + '" height="' + P.h + '" fill="url(#ob-us-grille-' + uid + ')"/>';
      if (!bande) {
        s += '<path class="ob-us-riviere" d="M-10 336 C120 300 250 372 390 346 S600 296 700 334 S930 390 1110 352"/>';
        s += '<text class="ob-us-riviere-nom" x="170" y="320" transform="rotate(-7 170 320)">La Reyssouze</text>';
        s += '<g class="ob-us-cartouche"><rect x="62" y="156" width="268" height="100" rx="12"/>' +
          '<text x="84" y="190" class="ob-us-cart-t">Réseau des automates</text>' +
          '<text x="84" y="214" class="ob-us-cart-s">7 lignes, 19 stations</text>' +
          '<text x="84" y="236" class="ob-us-cart-s ob-us-cart-maj"></text></g>';
      }
      // ombres puis lignes
      var ombres = '', traits = '', zones = '', titres = '';
      LIGNES.forEach(function (L) {
        var g = P.lignes[L.id], d = cheminArrondi(g.pts, 22);
        ombres += '<path d="' + d + '" class="ob-us-ombre" transform="translate(3 4)"/>';
        traits += '<path d="' + d + '" class="ob-us-trait" data-ligne="' + L.id + '" style="--c:' + L.coul + '"/>';
        if (!suivi(L)) traits += '<path d="' + d + '" class="ob-us-creux" data-ligne="' + L.id + '"/>';
        zones += '<path d="' + d + '" class="ob-us-zone" data-ligne="' + L.id + '"/>';
        if (bande) {
          titres += '<text class="ob-us-btitre" x="' + g.titre[0] + '" y="' + g.titre[1] + '" data-ligne="' + L.id + '">' + esc(L.nom) + '</text>';
          titres += '<text class="ob-us-brythme" x="' + (P.w - 22) + '" y="' + g.titre[1] + '" text-anchor="end" data-ligne="' + L.id + '">' + esc(suivi(L) ? L.rythme : 'suivi bientôt') + '</text>';
        }
      });
      s += '<g class="ob-us-ombres">' + ombres + '</g><g class="ob-us-traits">' + traits + '</g>' + titres;
      // capsule de correspondance (plan large)
      if (P.capsule) {
        var c = P.capsule;
        s += '<g class="ob-us-capsule"><rect x="' + (c.x - 14) + '" y="' + (c.y1 - 14) + '" width="28" height="' + (c.y2 - c.y1 + 28) + '" rx="14"/>' +
          '<path d="M' + c.x + ' ' + (c.y1 + 14) + ' V' + (c.y2 - 14) + '" class="ob-us-capsule-lien"/></g>';
      }
      // stations
      var stations = '', etiquettes = '', bulles = '';
      LIGNES.forEach(function (L) {
        var g = P.lignes[L.id];
        g.st.forEach(function (st, j) {
          var x = st[0], y = st[1], o = st[3] || {}, cle = L.id + ':' + j, e = etats[cle] || {};
          var cls = 'ob-us-station' + (e.erreur ? ' ob-us-st-erreur' : '') + (o.corresp ? ' ob-us-st-corresp' : '') + (o.hub && !P.capsule ? ' ob-us-st-corresp' : '');
          if (!(o.cache) && !(o.hub && P.capsule)) {
            var r = (o.corresp || (o.hub && !P.capsule)) ? (bande ? 9 : 11.5) : (bande ? 7 : 8.5);
            stations += '<circle class="' + cls + '" cx="' + x + '" cy="' + y + '" r="' + r + '" style="--c:' + L.coul + '" data-ligne="' + L.id + '" data-st="' + j + '"/>';
          } else if (o.hub && P.capsule) {
            stations += '<circle class="ob-us-hubpoint' + (e.erreur ? ' ob-us-st-erreur' : '') + '" cx="' + x + '" cy="' + y + '" r="5" style="--c:' + L.coul + '" data-ligne="' + L.id + '" data-st="' + j + '"/>';
          }
          if (e.erreur) {
            stations += '<circle class="ob-us-alarme" cx="' + x + '" cy="' + y + '" r="14"/>';
            var txt = e.erreur + (e.erreur > 1 ? ' erreurs' : ' erreur');
            var bh = bande ? 20 : 26, bw = txt.length * (bande ? 6.4 : 7.4) + (bande ? 18 : 26);
            var bx = bande ? x : x + 52, by = bande ? y - 17 : y - 48;
            var p1 = bande ? x - 5 : bx - bw / 2 + 12, p2 = p1 + (bande ? 10 : 13);
            var tipx = bande ? x : x + 7, tipy = bande ? y - 9 : y - 13;
            bulles += '<g class="ob-us-bulle' + (bande ? ' ob-us-bulle-b' : '') + '" data-ligne="' + L.id + '">' +
              '<path d="M' + f(p1) + ' ' + f(by + bh / 2 - 1) + ' L' + f(tipx) + ' ' + f(tipy) + ' L' + f(p2) + ' ' + f(by + bh / 2 - 1) + 'Z"/>' +
              '<rect x="' + f(bx - bw / 2) + '" y="' + f(by - bh / 2) + '" width="' + f(bw) + '" height="' + bh + '" rx="' + (bh / 2) + '"/>' +
              '<text x="' + f(bx) + '" y="' + f(by + (bande ? 4 : 5)) + '" text-anchor="middle">' + esc(txt) + '</text></g>';
          }
          if (e.pastille && !e.erreur) {
            var ph = bande ? 18 : 20, pw = e.pastille.length * (bande ? 6 : 6.6) + (bande ? 14 : 18), px, py, pa;
            if (bande) { px = x; py = y - 17; pa = j === 0 ? 'start' : (j === g.st.length - 1 ? 'end' : 'middle'); }
            else { var pp = o.pas || [0, 24, 'middle']; px = x + pp[0]; py = y + pp[1]; pa = pp[2]; }
            var rx0 = pa === 'start' ? px - (bande ? 8 : 0) : (pa === 'end' ? px - pw + (bande ? 8 : 0) : px - pw / 2);
            bulles += '<g class="ob-us-pastille' + (bande ? ' ob-us-pastille-b' : '') + '" style="--c:' + L.coul + '" data-ligne="' + L.id + '"><rect x="' + f(rx0) + '" y="' + f(py - ph / 2) + '" width="' + f(pw) + '" height="' + ph + '" rx="' + (ph / 2) + '"/><text x="' + f(rx0 + pw / 2) + '" y="' + f(py + (bande ? 4 : 4.5)) + '" text-anchor="middle">' + esc(e.pastille) + '</text></g>';
          }
          // étiquette
          var nom = o.nom || L.stations[j], place = st[2];
          if (!place) return;
          if (place === 'bande') {
            var k = g.st.length, esp = k > 1 ? (g.st[1][0] - g.st[0][0]) : 200;
            var part = k === 2 ? 0.8 : ((j === 0 || j === k - 1) ? 0.68 : 0.6);
            var lignesTxt = couper(nom, Math.max(7, Math.floor(esp * part / 6.3)));
            var anc = j === 0 ? 'start' : (j === k - 1 ? 'end' : 'middle'), ex = j === 0 ? x - 8 : (j === k - 1 ? x + 8 : x);
            etiquettes += '<text class="ob-us-etiq ob-us-etiq-b" x="' + f(ex) + '" y="' + (y + 25) + '" text-anchor="' + anc + '" data-ligne="' + L.id + '">' +
              lignesTxt.map(function (t, i) { return '<tspan x="' + f(ex) + '" dy="' + (i ? 13 : 0) + '">' + esc(t) + '</tspan>'; }).join('') + '</text>';
            return;
          }
          var lx = x, ly = y, an = 'middle', dec = o.hub ? 26 : (o.corresp ? 20 : 17);
          if (place === 'h') { ly = y - dec - 2; }
          else if (place === 'b') { ly = y + dec + 12; }
          else if (place === 'g') { lx = x - dec; ly = y + 4.5; an = 'end'; }
          else if (place === 'd') { lx = x + dec; ly = y + 4.5; an = 'start'; }
          else if (place === 'bd') { lx = x + 14; ly = y + 32; an = 'start'; }
          var morceaux = nom.split('\n'), dy0 = morceaux.length > 1 ? -7 : 0;
          etiquettes += '<text class="ob-us-etiq" x="' + lx + '" y="' + (ly + dy0) + '" text-anchor="' + an + '" data-ligne="' + L.id + '">' +
            morceaux.map(function (t, i) { return '<tspan x="' + lx + '" dy="' + (i ? 15 : 0) + '">' + esc(t) + '</tspan>'; }).join('') + '</text>';
        });
        // pastille de ligne
        var b = g.badge;
        stations += '<g class="ob-us-badge" data-ligne="' + L.id + '" style="--c:' + L.coul + '"><circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + (bande ? 13 : 14) + '"/><text x="' + b[0] + '" y="' + (b[1] + 5) + '" text-anchor="middle">' + L.lettre + '</text></g>';
        if (!suivi(L) && !bande) {
          var aGauche = L.id === 'f' || L.id === 'g';
          etiquettes += '<text class="ob-us-bientot-m" x="' + (aGauche ? b[0] - 21 : b[0]) + '" y="' + (aGauche ? b[1] + 3.5 : b[1] + 30) + '" text-anchor="' + (aGauche ? 'end' : 'middle') + '" data-ligne="' + L.id + '">bientôt</text>';
        }
      });
      s += '<g class="ob-us-stations">' + stations + '</g><g class="ob-us-etiquettes">' + etiquettes + '</g>';
      s += '<g class="ob-us-zones">' + zones + '</g>';
      s += '<g class="ob-us-trains"></g><g class="ob-us-anneaux"></g><g class="ob-us-bulles">' + bulles + '</g>';
      return '<svg class="ob-us-svg" viewBox="' + (P.x0 || 0) + ' 0 ' + P.w + ' ' + P.h + '" role="img" aria-label="Plan des automates de FLORE : ' + LIGNES.length + ' lignes">' + s + '</svg>';
    }

    var uid = Math.floor(Math.random() * 1e6);

    function dessinerCarte() {
      var W = carte.clientWidth || 800;
      var bande = W < 760;
      var P = bande ? planBande(Math.max(300, Math.round(W))) : PLAN;
      arreterTrains();
      carte.classList.toggle('ob-us-carte-bande', bande);
      carte.innerHTML = svgCarte(P, etatStations());
      var svg = carte.querySelector('svg');
      if (bande) svg.style.height = (P.h * (W / P.w)) + 'px';
      var maj = svg.querySelector('.ob-us-cart-maj');
      if (maj) { var n = new Date(); maj.textContent = charge ? (demo ? 'Démonstration, ' : 'Lu à ') + deux(n.getHours()) + ' h ' + deux(n.getMinutes()) : 'Lecture en cours'; }
      // mesures pour les trains
      vue = { svg: svg, P: P, bande: bande, lignes: {} };
      LIGNES.forEach(function (L) {
        var path = svg.querySelector('.ob-us-trait[data-ligne="' + L.id + '"]');
        var len = path.getTotalLength(), ech = [], N = 160;
        for (var i = 0; i <= N; i++) { var pt = path.getPointAtLength(len * i / N); ech.push([pt.x, pt.y, len * i / N]); }
        var arrets = P.lignes[L.id].st.map(function (st) {
          var best = 0, bd = Infinity;
          ech.forEach(function (e, i) { var d = (e[0] - st[0]) * (e[0] - st[0]) + (e[1] - st[1]) * (e[1] - st[1]); if (d < bd) { bd = d; best = i; } });
          return ech[best][2];
        });
        vue.lignes[L.id] = { path: path, len: len, arrets: arrets };
      });
      if (ligneOuverte) surligner(ligneOuverte);
      demarrerTrains();
    }

    /* ---------- les trains ---------- */
    function intervalle(L) {
      if (L.id === 'b') return stats.attente ? 20000 : (stats.recents ? 35000 : 60000);
      if (L.id === 'c') return stats.demandes ? 30000 : 60000;
      return { a: 58000, d: 64000, e: 70000, f: 76000, g: 82000 }[L.id] || 60000;
    }
    function creerTrain(L) {
      if (!vue || detruit) return;
      var info = vue.lignes[L.id];
      var g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'ob-us-train');
      g.setAttribute('style', '--c:' + L.coul);
      g.setAttribute('data-ligne', L.id);
      var k = vue.bande ? 0.8 : 1;
      g.innerHTML = '<g transform="scale(' + k + ')"><rect class="ob-us-train-ombre" x="-18" y="-6" width="40" height="17" rx="8"/>' +
        '<path class="ob-us-train-corps" d="M-20 -8.5 H12 Q21 -8.5 21 0 Q21 8.5 12 8.5 H-20 Q-22 8.5 -22 6.5 V-6.5 Q-22 -8.5 -20 -8.5Z"/>' +
        '<rect class="ob-us-train-bande" x="-22" y="2.5" width="40" height="3"/>' +
        '<rect class="ob-us-vitre" x="-17" y="-5" width="6" height="5.5" rx="1.5"/><rect class="ob-us-vitre" x="-9" y="-5" width="6" height="5.5" rx="1.5"/><rect class="ob-us-vitre" x="-1" y="-5" width="6" height="5.5" rx="1.5"/>' +
        '<path class="ob-us-vitre ob-us-vitre-av" d="M8 -5 H12.5 Q17 -5 17.5 0.5 H8Z"/>' +
        '<circle class="ob-us-phare" cx="18.6" cy="4" r="1.6"/></g>';
      vue.svg.querySelector('.ob-us-trains').appendChild(g);
      var t = { L: L, el: g, info: info, seg: 0, phase: 'roule', t0: null, attente: 0, pos: 0, fini: false, opacite: 0 };
      trains.push(t);
      return t;
    }
    function poser(t, l) {
      var p = t.info.path, a = p.getPointAtLength(Math.max(0, l - 1.5)), b = p.getPointAtLength(Math.min(t.info.len, l + 1.5)), c = p.getPointAtLength(l);
      var ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      t.el.setAttribute('transform', 'translate(' + f(c.x) + ' ' + f(c.y) + ') rotate(' + f(ang) + ')');
    }
    function anneau(x, y, coul, rouge) {
      if (!vue || reduit) return;
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', vue.bande ? 8 : 10);
      c.setAttribute('class', 'ob-us-anneau' + (rouge ? ' ob-us-anneau-rouge' : ''));
      c.setAttribute('style', '--c:' + coul);
      vue.svg.querySelector('.ob-us-anneaux').appendChild(c);
      plusTard(function () { c.remove(); }, 1000);
    }
    var VITESSE = 120;   // unités par seconde
    function avancer(t, now) {
      var arr = t.info.arrets, L = t.L;
      if (t.t0 === null) { t.t0 = now; t.depart = arr[0]; t.vers = arr[1]; t.seg = 0; }
      if (t.phase === 'roule') {
        var dist = t.vers - t.depart, dur = Math.max(500, Math.abs(dist) / VITESSE * 1000);
        var k = Math.min(1, (now - t.t0) / dur);
        var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        t.pos = t.depart + dist * e;
        t.opacite = Math.min(1, t.opacite + 0.08);
        if (k >= 1) {
          t.seg++;
          var st = vue.P.lignes[L.id].st[t.seg], cle = L.id + ':' + t.seg, err = etatsCourants[cle] && etatsCourants[cle].erreur;
          anneau(st[0], st[1], L.coul, err);
          if (err) { t.el.classList.add('ob-us-train-alerte'); }
          if (t.seg >= arr.length - 1) { t.phase = 'sortie'; t.t0 = now; }
          else { t.phase = 'arret'; t.t0 = now; t.attente = err ? 1500 : 650; }
        }
      } else if (t.phase === 'arret') {
        if (now - t.t0 >= t.attente) { t.el.classList.remove('ob-us-train-alerte'); t.phase = 'roule'; t.t0 = now; t.depart = arr[t.seg]; t.vers = arr[t.seg + 1]; }
      } else if (t.phase === 'sortie') {
        t.opacite = Math.max(0, 1 - (now - t.t0) / 700);
        if (t.opacite <= 0) { t.fini = true; t.el.remove(); return; }
      }
      poser(t, t.pos);
      t.el.style.opacity = t.opacite;
    }
    var etatsCourants = {};
    function boucle(now) {
      raf = 0;
      if (detruit || !vue) return;
      if (!document.hidden) {
        LIGNES.forEach(function (L) {
          if (!suivi(L)) return;
          if (prochainDepart[L.id] == null) return;
          if (now >= prochainDepart[L.id]) {
            var actifs = trains.filter(function (t) { return t.L === L && !t.fini; }).length;
            if (actifs < 2) creerTrain(L);
            prochainDepart[L.id] = now + intervalle(L) * (0.85 + Math.random() * 0.3);
          }
        });
        trains.forEach(function (t) { if (!t.fini) avancer(t, now); });
        trains = trains.filter(function (t) { return !t.fini; });
      }
      raf = requestAnimationFrame(boucle);
    }
    function demarrerTrains() {
      etatsCourants = etatStations();
      if (reduit) { garerTrains(); return; }
      var now = performance.now();
      LIGNES.forEach(function (L, i) {
        if (!suivi(L)) return;
        // premiers départs échelonnés, puis environ un par minute (plus si activité)
        if (prochainDepart[L.id] == null || prochainDepart[L.id] < now) prochainDepart[L.id] = now + 300 + i * 900 + Math.random() * 600;
      });
      if (!raf) raf = requestAnimationFrame(boucle);
    }
    function garerTrains() {
      // mouvement réduit : un train à l'arrêt à la première station de chaque ligne suivie
      LIGNES.forEach(function (L) {
        if (!suivi(L)) return;
        var t = creerTrain(L); if (!t) return;
        t.pos = t.info.arrets[0] + 18; poser(t, t.pos); t.el.style.opacity = 1; t.fini = true;
      });
      trains = [];
    }
    function arreterTrains() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      trains.forEach(function (t) { t.el.remove(); });
      trains = [];
    }

    /* ---------- surlignage et volet ---------- */
    function surligner(id) {
      if (!vue) return;
      vue.svg.classList.toggle('ob-us-focus', !!id);
      vue.svg.querySelectorAll('[data-ligne]').forEach(function (n) { n.classList.toggle('ob-us-actif', n.getAttribute('data-ligne') === id); });
      legende.querySelectorAll('.ob-us-leg').forEach(function (b) { b.classList.toggle('ob-us-actif', b.dataset.ligne === id); b.setAttribute('aria-expanded', b.dataset.ligne === id ? 'true' : 'false'); });
    }

    function libelleStatut(s) {
      return { envoye: 'Envoyé', a_envoyer: 'En attente', en_cours: 'En cours d’envoi', echec: 'Erreur', annule: 'Annulé' }[s] || s;
    }
    function libelleSource(s) {
      return { acces: 'Réponse à une demande d’accès', benevole: 'Réponse à un bénévole', club: 'Réponse au Club', presse: 'Réponse à la presse' }[s] || 'Mail du Dashboard';
    }
    function libelleEspace(s) {
      return { exposant: 'Espace exposant', partenaire: 'Espace partenaire', equipe: 'Espace équipe' }[s] || 'Espace';
    }

    function ouvrirVolet(id) {
      var L = ligne(id); if (!L) return;
      ligneOuverte = id;
      surligner(id);
      var m = new Date(), p = prochain(id, m), h = '';
      var passages = '';
      if (id === 'b' && charge) {
        if (donnees.erreurLecture.b) passages = '<p class="ob-us-vide">Lecture impossible pour l’instant (droits ou réseau).</p>';
        else if (!donnees.mails.length) passages = '<p class="ob-us-vide">Aucun mail en 7 jours.</p>';
        else passages = '<ul class="ob-us-passages">' + donnees.mails.slice(0, 7).map(function (x) {
          var d = new Date(x.envoye_le || x.cree_le);
          return '<li class="ob-us-p-' + esc(x.statut) + '"><span class="ob-us-p-pt" aria-hidden="true"></span><div><b>' + esc(libelleStatut(x.statut)) + '</b>, ' + esc(ilya(d, m)) +
            '<small>' + esc(libelleSource(x.source)) + (x.statut === 'echec' && x.erreur ? ', ' + esc(String(x.erreur).slice(0, 120)) : '') + '</small></div></li>';
        }).join('') + '</ul>';
      } else if (id === 'c' && charge) {
        if (donnees.erreurLecture.c) passages = '<p class="ob-us-vide">Lecture impossible pour l’instant (droits ou réseau).</p>';
        else if (!donnees.demandes.length) passages = '<p class="ob-us-vide">Aucune demande en attente.</p>';
        else passages = '<ul class="ob-us-passages">' + donnees.demandes.slice(0, 7).map(function (x) {
          return '<li class="ob-us-p-attente"><span class="ob-us-p-pt" aria-hidden="true"></span><div><b>' + esc(libelleEspace(x.espace)) + '</b>, ' + esc(ilya(new Date(x.cree_le), m)) + '<small>En attente de validation</small></div></li>';
        }).join('') + '</ul>' + (stats.demandes > donnees.demandes.length ? '<p class="ob-us-vide">et ' + (stats.demandes - donnees.demandes.length) + ' de plus</p>' : '');
      } else if (demo) {
        passages = '<ul class="ob-us-passages">' + passagesDemo(id, m).map(function (x) {
          return '<li class="ob-us-p-envoye"><span class="ob-us-p-pt" aria-hidden="true"></span><div><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small></div></li>';
        }).join('') + '</ul>';
      } else if (!L.suivi) {
        passages = '<p class="ob-us-bientot"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3a7 7 0 1 0 7 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M10 6.5V10l2.5 1.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M14.5 2.8l2.6 2.6-3.4.8z" fill="currentColor"/></svg>Suivi depuis le Mac bientôt : la synchro arrive.</p>';
      } else passages = '<p class="ob-us-vide">Lecture en cours…</p>';

      var chiffres = '';
      if (id === 'b' && charge && !donnees.erreurLecture.b) {
        chiffres = '<div class="ob-us-v-chiffres"><span><b>' + stats.envoyes + '</b>envoyés</span><span><b>' + stats.attente + '</b>en attente</span><span class="' + (stats.erreurs ? 'ob-us-rouge' : '') + '"><b>' + stats.erreurs + '</b>' + (stats.erreurs > 1 ? 'erreurs' : 'erreur') + '</span></div>';
      } else if (id === 'c' && charge && !donnees.erreurLecture.c) {
        chiffres = '<div class="ob-us-v-chiffres"><span><b>' + stats.demandes + '</b>' + (stats.demandes > 1 ? 'demandes à valider' : 'demande à valider') + '</span></div>';
      }

      var trajet = '<ol class="ob-us-trajet" style="--c:' + L.coul + '">' + L.stations.map(function (s, j) {
        var e = etatsCourants[id + ':' + j] || {};
        return '<li class="' + (e.erreur ? 'ob-us-t-erreur' : '') + '"><span>' + esc(s) + '</span>' + (e.erreur ? '<em>' + e.erreur + (e.erreur > 1 ? ' erreurs' : ' erreur') + '</em>' : (e.pastille ? '<em class="ob-us-t-info">' + esc(e.pastille) + '</em>' : '')) + '</li>';
      }).join('') + '</ol>';

      h += '<div class="ob-us-v-tete" style="--c:' + L.coul + '">' +
        '<span class="ob-us-v-badge">' + L.lettre + '</span>' +
        '<div><p>Ligne ' + L.lettre + (suivi(L) ? '' : ', suivi bientôt') + '</p><h3>' + esc(L.nom) + '</h3></div>' +
        '<button type="button" class="ob-us-fermer" aria-label="Fermer"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>' +
      '</div>' +
      '<div class="ob-us-v-corps">' +
        chiffres +
        '<section><h4>Ce que fait le robot</h4><p>' + esc(L.role) + '</p></section>' +
        '<section><h4>Quand il repasse</h4><p class="ob-us-v-quand"><b>' + esc(p.texte) + '</b><span>' + esc(L.rythme) + '</span></p></section>' +
        '<section><h4>Le trajet</h4>' + trajet + '</section>' +
        '<section><h4>Derniers passages' + (demo && !(id === 'b' || id === 'c') ? ' <span class="ob-us-demo">démo</span>' : '') + '</h4>' + passages + '</section>' +
        (id === 'c' ? '<button type="button" class="ob-us-action" data-aller="#/acces">Ouvrir les demandes<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : '') +
      '</div>';
      volet.innerHTML = h;
      volet.setAttribute('role', 'dialog');
      volet.setAttribute('aria-label', 'Ligne ' + L.lettre + ' : ' + L.nom);
      volet.hidden = false;
      racine.classList.add('ob-us-volet-ouvert');
      requestAnimationFrame(function () { if (!detruit) volet.classList.add('ob-us-volet-on'); });
      var b = volet.querySelector('.ob-us-fermer');
      try { b.focus({ preventScroll: true }); } catch (x) { /* rien */ }
    }
    function fermerVolet() {
      if (!ligneOuverte) return;
      var id = ligneOuverte;
      ligneOuverte = null;
      surligner(null);
      volet.classList.remove('ob-us-volet-on');
      racine.classList.remove('ob-us-volet-ouvert');
      plusTard(function () { if (!ligneOuverte) volet.hidden = true; }, reduit ? 0 : 320);
      var leg = legende.querySelector('.ob-us-leg[data-ligne="' + id + '"]');
      if (leg && racine.contains(document.activeElement) === false) { /* rien */ }
    }

    /* ---------- légende ---------- */
    function dessinerLegende() {
      legende.innerHTML = LIGNES.map(function (L) {
        var etat = '';
        if (!suivi(L)) etat = '<em class="ob-us-leg-gris">suivi bientôt</em>';
        else if (L.id === 'b' && charge && !donnees.erreurLecture.b) etat = stats.erreurs ? '<em class="ob-us-leg-rouge">' + stats.erreurs + (stats.erreurs > 1 ? ' erreurs' : ' erreur') + '</em>' : '<em class="ob-us-leg-ok">tout roule</em>';
        else if (L.id === 'c' && charge && !donnees.erreurLecture.c) etat = stats.demandes ? '<em class="ob-us-leg-info">' + stats.demandes + ' à valider</em>' : '<em class="ob-us-leg-ok">rien en attente</em>';
        else if (demo) etat = '<em class="ob-us-leg-ok">tout roule</em>';
        return '<li><button type="button" class="ob-us-leg" data-ligne="' + L.id + '" aria-expanded="false" style="--c:' + L.coul + '">' +
          '<i>' + L.lettre + '</i><span><b>' + esc(L.nom) + '</b><small>' + esc(L.rythme) + '</small></span>' + etat + '</button></li>';
      }).join('');
      note.innerHTML = demo
        ? 'Démo : chiffres fictifs. En vrai, les lignes B et C lisent la base ; les autres seront suivies depuis le Mac bientôt.'
        : 'Lignes B et C lues dans la base (7 derniers jours). Les autres lignes : suivi depuis le Mac bientôt, la synchro arrive.';
    }

    /* ---------- événements ---------- */
    ecouter(racine, 'click', function (e) {
      var t = e.target;
      if (t.closest('.ob-us-fermer')) { fermerVolet(); return; }
      var act = t.closest('.ob-us-action');
      if (act) { aller(act.dataset.aller); return; }
      var leg = t.closest('.ob-us-leg');
      if (leg) { if (ligneOuverte === leg.dataset.ligne) fermerVolet(); else ouvrirVolet(leg.dataset.ligne); return; }
      if (t.closest('.ob-us-volet')) return;
      var n = t.closest('[data-ligne]');
      if (n && carte.contains(n)) { ouvrirVolet(n.getAttribute('data-ligne')); return; }
      if (t.closest('.ob-us-carte') && ligneOuverte) fermerVolet();
    });
    ecouter(carte, 'pointerover', function (e) {
      var n = e.target.closest && e.target.closest('[data-ligne]');
      if (!vue || ligneOuverte) return;
      if (n) surligner(n.getAttribute('data-ligne'));
    });
    ecouter(carte, 'pointerleave', function () { if (!ligneOuverte) surligner(null); });
    ecouter(carte, 'pointerout', function (e) {
      if (ligneOuverte) return;
      var vers = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-ligne]');
      if (!vers) surligner(null);
    });
    ecouter(document, 'keydown', function (e) { if (e.key === 'Escape' && ligneOuverte) fermerVolet(); });

    var ro = window.ResizeObserver ? new ResizeObserver(function () {
      var W = Math.round(carte.clientWidth);
      if (!W || Math.abs(W - largeurVue) < 2) return;
      var avant = largeurVue < 760, apres = W < 760;
      largeurVue = W;
      if (!vue || avant !== apres || apres) dessinerCarte();
    }) : null;

    function toutRedessiner() {
      stats = resumer(donnees, new Date());
      majTableau();
      majDefile();
      dessinerLegende();
      dessinerCarte();
      if (ligneOuverte) ouvrirVolet(ligneOuverte);
    }

    // horloge et défilé
    majHorloge();
    intervalles.push(setInterval(function () { if (!detruit) { majHorloge(); } }, 5000));
    intervalles.push(setInterval(function () { if (!detruit) majDefile(); }, 60000));

    if (demo) {
      donnees = donneesDemo(new Date());
      largeurVue = Math.round(carte.clientWidth);
      toutRedessiner();
    } else {
      largeurVue = Math.round(carte.clientWidth);
      toutRedessiner();
      var lire = function () {
        chargerReel(ctx).then(function (d) {
          if (detruit) return;
          donnees = d; charge = true; toutRedessiner();
        }).catch(function () {
          if (detruit) return;
          charge = true; donnees.erreurLecture = { b: true, c: true }; toutRedessiner();
        });
      };
      lire();
      intervalles.push(setInterval(function () { if (!detruit && !document.hidden) lire(); }, 120000));
    }
    if (ro) ro.observe(carte);

    return {
      detruire: function () {
        detruit = true;
        arreterTrains();
        timers.forEach(clearTimeout); timers = [];
        intervalles.forEach(clearInterval); intervalles = [];
        ecoutes.forEach(function (x) { x[0].removeEventListener(x[1], x[2], x[3]); }); ecoutes = [];
        if (ro) ro.disconnect();
        racine.remove();
      }
    };
  }

  window.FLORE_OBJETS.usine = { titre: 'L’usine des automates', monter: monter };
})();
