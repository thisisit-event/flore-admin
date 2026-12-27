// FLORE QG · Régie du jour J (26/12/2026) : un événement, trois réponses.
//   /regie/temps  dit QUAND · /regie/lieu  dit OÙ · /regie  (l'ordinateur) dit QUOI FAIRE
//   /regie/compteur : le téléphone de la porte de sortie, deux gros boutons · /regie/papier : la feuille à imprimer
// Quand tout va bien, les trois écrans sont calmes et presque vides : le silence est la bonne nouvelle.
// Le calcul est dans regie/moteur.js (pur, essayé avec node), les mots dans regie/textes.js, l'exercice dans regie/scenario.js.
// Chaque écran lit la base et calcule son état lui-même. Réseau coupé : le dernier état reste sur l'appareil, l'heure continue,
// les gestes attendent dans une file et partent au retour, dans l'ordre, sans doublon. Aucune donnée réelle dans ce fichier.
(function () {
  'use strict';
  var M = window.FLORE_REGIE_MOTEUR, T = window.FLORE_REGIE_TEXTES, S = window.FLORE_REGIE_SCENARIO || window.FLORE_REGIE_SCENARIO_FABRIQUE(window.FLORE_REGIE_MOTEUR), MIN = 60000;
  var CLE_ETAT = 'flore-regie-etat', CLE_FILE = 'flore-regie-file', CLE_QUI = 'flore-regie-qui', CLE_SEUILS = 'flore-regie-seuils', CLE_PORTE = 'flore-regie-compteur';
  var ABSENT = { PGRST202: 1, PGRST205: 1, PGRST204: 1, '42P01': 1, '42703': 1, '42883': 1 };
  var E = neuf();
  function neuf() {
    return { ouvert: false, ecran: '', racine: null, ctx: {}, D: {}, lu: null, seuils: {}, gestes: [], ex: null, tables: true, enLigne: true, panneau: '', note: null, vuNiveau: {}, minuteries: [], canal: null, bus: null, desabonner: null, dernier: null, moi: 'w' + Math.random().toString(36).slice(2, 9) };
  }

  // ================================================================== Outils
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || E.racine || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || E.racine || document).querySelectorAll(s)); }
  function uuid() { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; return Array.prototype.map.call(b, function (x, i) { return ([4, 6, 8, 10].indexOf(i) >= 0 ? '-' : '') + ('0' + x.toString(16)).slice(-2); }).join(''); }
  function maintenant() { return window.FLORE_HORLOGE ? window.FLORE_HORLOGE().getTime() : Date.now(); }
  function client() { return window.FLORE_API && window.FLORE_API.client; }
  function lire1(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function garder1(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function dit(m, type, o) { if (window.FLORE_UI && FLORE_UI.toast) FLORE_UI.toast(m, Object.assign({ type: type || 'ok' }, o || {})); else if (E.racine) { var z = $('.rg-mot'); if (z) { z.textContent = m; clearTimeout(z._t); z._t = setTimeout(function () { z.textContent = ''; }, 5000); } } }
  function poser(el, html) { if (el && el._h !== html) { el.innerHTML = html; el._h = html; return true; } return false; }
  function texte(el, t) { if (el && el.textContent !== t) el.textContent = t; }
  function duree(ms) { var m = Math.max(0, Math.floor(ms / MIN)); return m < 1 ? 'à l\'instant' : m < 60 ? 'depuis ' + m + '\u00a0min' : 'depuis ' + Math.floor(m / 60) + '\u00a0h' + (m % 60 ? '\u00a0' + ('0' + m % 60).slice(-2) : ''); }
  function finA(t) { return /^(23:59|00:00)$/.test(M.horloge(t)) ? 'minuit' : M.heure(t); }
  function dans(ms) { var m = Math.ceil(ms / MIN); return m < 60 ? 'dans ' + m + '\u00a0min' : 'dans ' + Math.floor(m / 60) + '\u00a0h' + (m % 60 ? '\u00a0' + ('0' + m % 60).slice(-2) : ''); }
  function qui() { var q = lire1(CLE_QUI, ''); if (q) return q; var c = E.ctx.email && modele(); if (c && c.coord) for (var id in c.coord) if (String(c.coord[id].email).toLowerCase() === String(E.ctx.email).toLowerCase() && c.ip[id]) return E.qui = c.ip[id].prenom; return E.qui || 'Régie'; }
  function modele() { var Q = window.FLORE_EQUIPE; return Q && Q.modele ? Q.modele() : null; }
  function nombreAttente() { try { return window.FLORE_EQUIPE && FLORE_EQUIPE.attente ? FLORE_EQUIPE.attente().length : 0; } catch (e) { return 0; } }
  function lireHeure(s) { var m = /^\s*(\d{1,2})\s*[hH:]?\s*(\d{2})?\s*$/.exec(String(s || '').replace(/^(\d{1,2})(\d{2})$/, '$1:$2')); return m && +m[1] < 24 && +(m[2] || 0) < 60 ? ('0' + m[1]).slice(-2) + ':' + (m[2] || '00') : null; }
  function champHeure(nom, v, plus) { return '<input type="text" class="rg-h" inputmode="numeric" autocomplete="off" maxlength="7" ' + nom + ' value="' + esc(v ? M.heure(M.instant('samedi', v)) : '') + '"' + (plus || '') + '>'; }
  function iso(t) { return new Date(t == null ? vue().t : t).toISOString(); }

  // ================================================================== Lecture : la base, sinon le dernier état gardé sur l'appareil
  function garderEtat() {
    var D = E.D;
    garder1(CLE_ETAT, { lu: E.lu, seuils: E.seuils, qui: qui(), D: {
      equipes: (D.equipes || []).map(function (e) { return { id: e.id, code: e.code, nom: e.nom, canal: e.canal }; }),
      postes: (D.postes || []).map(function (p) { return { id: p.id, nom: p.nom, equipe_id: p.equipe_id, espace: p.espace, lieu: p.lieu, jour: p.jour, debut: p.debut, fin: p.fin, besoin: p.besoin, cle: p.cle }; }),
      affectations: (D.affectations || []).map(function (a) { return { id: a.id, poste_id: a.poste_id, personne_id: a.personne_id, arrive_le: a.arrive_le }; }),
      personnes: (D.personnes || []).filter(function (p) { return p.statut === 'accepte'; }).map(function (p) { return { id: p.id, prenom: p.prenom, nom: String(p.nom || '').charAt(0), statut: p.statut }; }),   // l'initiale suffit
      accreditations: (D.accreditations || []).map(function (a) { return { id: a.id, type: a.type, structure: a.type === 'exposant' ? a.structure || a.nom : null, role: a.role, source: a.source, source_id: a.source_id, arrive_le: a.arrive_le, retiree_le: a.retiree_le }; }),
      regie_conduite: D.regie_conduite || [], regie_journal: (D.regie_journal || []).slice(-1500), regie_comptes: (D.regie_comptes || []).slice(-600) } });
  }
  function reprendreEtat() {
    var g = lire1(CLE_ETAT, null); if (!g || !g.D) return;
    if (g.lu && Math.abs(maintenant() - g.lu) > 7 * 864e5) { garder1(CLE_ETAT, null); return; }   // plus vieux qu'une semaine : on n'en garde rien
    E.D = g.D; E.lu = g.lu; E.seuils = g.seuils || {}; E.qui = g.qui || '';
  }
  async function lireEquipe() {
    var c = client(); if (!c) throw new Error('hors ligne');
    if (window.FLORE_EQUIPE && FLORE_EQUIPE.lire) { var m = await FLORE_EQUIPE.lire(); ['personnes', 'equipes', 'postes', 'affectations', 'accreditations'].forEach(function (k) { E.D[k] = m[k]; }); return; }
    var L = ['personnes', 'equipes', 'postes', 'affectations', 'accreditations'], r = await Promise.all(L.map(function (t) { return c.from(t).select('*').limit(10000); }));
    r.forEach(function (x, i) { if (x.error) { if (i < 4) throw x.error; return; } E.D[L[i]] = x.data || []; });
  }
  async function lireRegie() {
    var c = client(); if (!c) throw new Error('hors ligne');
    var L = ['regie_conduite', 'regie_journal', 'regie_comptes'], r = await Promise.all([c.from(L[0]).select('*').order('debut').limit(500), c.from(L[1]).select('*').order('le', { ascending: false }).limit(1000), c.from(L[2]).select('*').order('le', { ascending: false }).limit(1000), c.rpc('regie_seuils')]);     // les plus récentes : l'API n'en rend jamais plus de 1 000
    var manque = false;
    r.slice(0, 3).forEach(function (x, i) { if (x.error) { if (ABSENT[x.error.code]) { manque = true; E.D[L[i]] = E.D[L[i]] || []; return; } throw x.error; } E.D[L[i]] = x.data || []; });
    E.tables = !manque;
    if (!r[3].error && r[3].data && Object.keys(r[3].data).length) E.seuils = r[3].data; else if (r[3].error || !Object.keys(E.seuils || {}).length) E.seuils = lire1(CLE_SEUILS, {});
  }
  var enCours = null;
  function relire(tout) {
    if (E.ecran === 'compteur') return Promise.resolve();      // le téléphone de la porte ne lit rien : ni noms, ni postes
    if (enCours) { enCours.encore = enCours.encore || tout || 1; return enCours; }
    var t0 = Date.now();
    enCours = (async function () {
      try {
        await lireRegie(); if (tout !== 1) await lireEquipe();
        E.lu = maintenant(); E.enLigne = true;
        E.gestes = E.gestes.filter(function (g) { return !g.envoye || g.envoye > t0; });     // déjà dans ce qu'on vient de lire
        garderEtat();
      } catch (e) { E.enLigne = false; }
      var encore = enCours.encore; enCours = null; if (E.ouvert) { rendre(); if (encore) relire(encore === 1 ? 1 : true); }
    })();
    return enCours;
  }

  // ================================================================== Les gestes : tout de suite à l'écran, puis vers la base
  // Un geste = une liste d'opérations, chacune rejouable sans doublon (identifiant donné par l'appareil, valeur finale, jamais « + 5 »).
  function file() { return lire1(CLE_FILE, []); }
  function faire(ops, o) {
    var g = { id: uuid(), le: vue().t, ops: ops };
    if (E.ex) { E.ex.gestes.push(g); parler({ t: 'ex-geste', g: g }); rendre(); return g; }
    E.gestes.push(g); garder1(CLE_FILE, file().concat([g])); parler({ t: 'geste', g: g }); rendre(); vider(); return g;
  }
  function ligne(genre, o) { var l = { id: uuid(), le: new Date(vue().t).toISOString(), genre: genre, qui: E.ex ? 'Toi' : qui() }; for (var k in o || {}) if (o[k] != null && o[k] !== '') l[k] = o[k]; return { table: 'regie_journal', op: 'ajout', ligne: l }; }
  // Les trois écrans partagent la même file : une seule fenêtre envoie à la fois (sans ce verrou, la base refuserait les doublons, 23505)
  var vidage = false;
  function vider() {
    if (vidage || !client() || !file().length) return; vidage = true;
    var fini = function () { vidage = false; if (file().length && E.enLigne && E.tables) setTimeout(vider, 500); };      // un geste fait pendant l'envoi, ou une autre fenêtre qui envoyait
    if (navigator.locks && navigator.locks.request) navigator.locks.request('flore-regie-envoi', { ifAvailable: true }, function (v) { return v ? envoyerFile() : null; }).then(fini, fini); else envoyerFile().then(fini, fini);
  }
  async function envoyerFile() {
    var F = file();
    while (F.length) {
      var g = F[0];
      try { await envoyer(g); }
      catch (e) {
        if (!e.code || /fetch|network|load failed|timeout/i.test(e.message || '')) { E.enLigne = false; break; }            // pas de réseau : on garde tout, dans l'ordre
        if (ABSENT[e.code]) { E.tables = false; break; }                                                                     // la table n'existe pas encore : la file attend
        dit('La base a refusé un geste : ' + (e.message || e.code), 'erreur'); garder1(CLE_FILE + '-refus', lire1(CLE_FILE + '-refus', []).concat([g]).slice(-50));
        E.gestes = E.gestes.filter(function (x) { return x.id !== g.id; }); F = file().filter(function (x) { return x.id !== g.id; }); garder1(CLE_FILE, F); continue;
      }
      E.enLigne = true; F = file().filter(function (x) { return x.id !== g.id; }); garder1(CLE_FILE, F.length ? F : null);
      E.gestes.forEach(function (x) { if (x.id === g.id) x.envoye = Date.now(); }); parler({ t: 'envoye', id: g.id });
    }
    rendre(); if (!file().length) relire(1);
  }
  async function envoyer(g) {
    for (var i = 0; i < g.ops.length; i++) {
      var o = g.ops[i], c = client(), r = o.rpc ? await c.rpc(o.rpc, o.args) : o.op === 'ajout' ? await c.from(o.table).insert(o.ligne) : o.op === 'retrait' ? await c.from(o.table).delete().in('id', o.ids) : await c.from(o.table).update(o.valeurs).in('id', o.ids);
      if (r.error && r.error.code !== '23505') throw r.error;     // 23505 : déjà enregistré, l'envoi précédent était passé
    }
  }
  function prendre(a) { faire([ligne('prise', { cible: a.cle, niveau: a.niveau })]); }
  function regler(a) {
    var L = [ligne('regle', { cible: a.cle, niveau: a.niveau })];
    if (a.conduite) L.push({ table: 'regie_conduite', op: 'valeurs', ids: [a.conduite], valeurs: { fait_le: new Date(vue().t).toISOString() } });
    faire(L);
  }
  function renforcer(a, id) { var L = [ligne('renfort', { poste_id: a.poste, personne_id: id, lieu: a.lieu, cible: a.cle })]; if (!a.poste || a.manque > 1) L.push(ligne('prise', { cible: a.cle, niveau: 2 })); faire(L); }
  function arrivee(ids, la, postes) {     // le même geste que le scan du pass : la personne est là pour tous ses postes du jour
    var le = new Date(vue().t).toISOString(), L = ids.map(function (id) { return { rpc: 'accreditation_pointer', args: { p_id: id, p_arrive: la, p_pointage: uuid(), p_le: le }, table: 'accreditations', op: 'valeurs', ids: [id], valeurs: { arrive_le: la ? le : null } }; });
    (postes || []).forEach(function (id) { L.push({ rpc: 'benevole_pointer', args: { p_affectation: id, p_arrive: la }, table: 'affectations', op: 'valeurs', ids: [id], valeurs: { arrive_le: la ? le : null } }); });
    var Q = window.FLORE_EQUIPE; if (E.ex || !modele() || !Q.pointer) return faire(L);
    var g = { id: uuid(), le: vue().t, ops: L, envoye: Date.now() + 5000 }; E.gestes.push(g); parler({ t: 'geste', g: g }); rendre();       // à l'écran tout de suite, le socle envoie (et garde sans réseau)
    return ids.reduce(function (p, id) { return p.then(function () { return Q.pointer(id, la); }); }, Promise.resolve()).then(function () { g.envoye = Date.now(); relire(true); }, function (e) {
      E.gestes = E.gestes.filter(function (x) { return x.id !== g.id; }); dit(Q.dit ? Q.dit(e) : 'La base a refusé.', 'erreur'); rendre(); });
  }

  // ================================================================== Entre les fenêtres de la même machine
  function parler(m) { m.de = E.moi; if (E.bus) try { E.bus.postMessage(m); } catch (e) { /* une fenêtre fermée ne gêne personne */ } }
  function entendre(ev) {
    var m = ev.data || {}; if (m.de === E.moi || !E.ouvert) return;
    if (m.t === 'geste') { if (!E.gestes.some(function (g) { return g.id === m.g.id; })) E.gestes.push(m.g); }
    else if (m.t === 'envoye') { E.gestes.forEach(function (g) { if (g.id === m.id) g.envoye = Date.now(); }); relire(1); return; }
    else if (m.t === 'ex-geste') { if (E.ex && !E.ex.gestes.some(function (g) { return g.id === m.g.id; })) E.ex.gestes.push(m.g); }
    else if (m.t === 'ex-qui') { if (E.ex && E.ex.maitre && !E.ex.fige) annoncer(true); return; }
    else if (m.t === 'ex') {
      if (E.ex && (E.ex.maitre || E.ex.fige) && !E.ex.attend) return;
      if (m.fin) { if (E.ex) quitterExercice(true); return; }
      if (!E.ex || E.ex.attend) { var g0 = E.ex ? E.ex.gestes : []; E.ex = exercice(m.x.t); E.ex.maitre = false; E.ex.gestes = g0; }
      E.ex.t = m.x.t; E.ex.joue = m.x.joue; if (m.x.gestes) E.ex.gestes = m.x.gestes; E.ex.entendu = Date.now();
    } else return;
    rendre();
  }

  // ================================================================== L'exercice : rejouer la journée en 3 minutes, sur les trois écrans
  // Le temps court quand tout est calme et ralentit dès qu'une alerte s'allume, pour laisser le temps de la voir et de cliquer.
  function exercice(t) { return { maitre: true, t: t, joue: false, vitesse: 1, gestes: [], base: S.fabriquer(), fige: false, avant: 0, reste: 0, fini: false }; }
  function coupure(t) { return S.COUPURES.filter(function (c) { return t >= c[0] && t < c[1]; })[0] || null; }
  function donneesExercice(x, t) {
    var c = coupure(t), td = c ? c[0] : t, G = [], miens = {};
    x.gestes.forEach(function (g) { if (g.le <= t) g.ops.forEach(function (o) { G.push(o); if (o.table === 'regie_journal' && o.ligne.cible) (miens[o.ligne.cible] = miens[o.ligne.cible] || []).push(o.ligne); }); });
    var D = M.jusqua(x.base, td);
    // Ce qui a déjà été fait à l'écran, l'équipe inventée ne le refait pas
    D.regie_journal = D.regie_journal.filter(function (l) {
      var k = l.genre === 'renfort' && l.poste_id ? 'poste:' + l.poste_id : l.cible; if (!k || !miens[k] || ['prise', 'regle', 'renfort'].indexOf(l.genre) < 0) return true;
      return !miens[k].some(function (m) { return m.le <= l.le && M.temps(l.le) - M.temps(m.le) < 60 * MIN && (m.genre === 'regle' || m.genre === 'renfort' || (l.genre === 'prise' && (m.niveau || 2) >= (l.niveau || 2))); });
    });
    D = M.appliquer(D, G); D.lu_le = td; return D;
  }
  function lancerExercice(t, fige) {
    E.ex = exercice(t == null ? S.DEBUT : t); E.ex.fige = !!fige; E.ex.joue = !fige; E.ex.avant = Date.now(); E.panneau = ''; E.note = null; E.vuNiveau = {};
    if (E.ex.joue) preparerAllure(E.ex); annoncer(true); rendre();
  }
  // Secondes par minute allumée, pour que la journée entière tienne en 3 minutes
  function preparerAllure(x) { if (x.lent) return; var n = 0; for (var t = S.DEBUT; t < S.FIN; t += MIN) { var D = donneesExercice({ base: x.base, gestes: [] }, t), e = M.etat(D, t, S.SEUILS); if (e.niveau || e.perime) n++; } x.rapide = 10; x.lent = Math.max(.6, (S.DUREE - (1020 - n) / x.rapide) / Math.max(1, n)); }
  function avancer() {
    var x = E.ex; if (!x || !x.maitre || !x.joue) return; preparerAllure(x);
    var reste = Math.min(3, (Date.now() - x.avant) / 1000) * x.vitesse; x.avant = Date.now();
    while (reste > 0 && x.t < S.FIN) {
      var e = M.etat(donneesExercice(x, x.t), x.t, S.SEUILS), v = e.niveau || e.perime ? MIN / x.lent : MIN * x.rapide;       // millisecondes jouées par seconde
      var bord = Math.floor(x.t / MIN) * MIN + MIN - x.t, pas = Math.min(bord, reste * v); x.t += pas; reste -= pas / v;
    }
    if (x.t >= S.FIN) { x.t = S.FIN; x.joue = false; x.fini = true; }
    annoncer(); rendre();
  }
  function annoncer(tout) { var x = E.ex; if (!x || !x.maitre || x.fige) return; parler({ t: 'ex', x: { t: x.t, joue: x.joue, gestes: tout ? x.gestes : null } }); }
  function quitterExercice(suivi) {
    var x = E.ex; E.ex = null; E.vuNiveau = {}; E.panneau = ''; if (x && x.maitre && !suivi) parler({ t: 'ex', fin: true });
    if (/[?&]exercice/.test(location.search)) history.replaceState(null, '', location.pathname);
    rendre(); relire(true);
  }

  // Ce que l'écran regarde : le vrai jour ou l'exercice
  function vue() {
    if (E.ex) return { D: donneesExercice(E.ex, E.ex.t), t: E.ex.t, seuils: S.SEUILS };
    var G = []; E.gestes.forEach(function (g) { g.ops.forEach(function (o) { G.push(o); }); });
    var D = M.appliquer(E.D, G); D = Object.assign({}, D, { lu_le: E.lu }); return { D: D, t: maintenant(), seuils: E.seuils };
  }

  // ================================================================== Dessin commun
  var CADRES = {};
  function rendre() {
    if (!E.ouvert || !E.racine) return;
    var v = vue(), e = M.etat(v.D, v.t, v.seuils); e.D = v.D; E.dernier = e;
    E.racine.classList.toggle('rg-exercice', !!E.ex);
    if (CADRES[E.ecran]) CADRES[E.ecran].maj(e, v.t);
  }
  // Dernier état, et ce qui attend le retour d'internet (rien quand il n'y a rien)
  function reseau(e) {
    var s = e.perime ? 'Dernier état : ' + M.heure(e.perime) : ''; if (E.ex) return s; if (Date.now() - E.ne < 4000 && navigator.onLine !== false) return ''; if (!E.lu && !E.enLigne) s = 'Pas de connexion à la base, et rien n\'est encore gardé sur cet appareil';
    var a = nombreAttente(), n = file().length, L = [];
    if (a) L.push(a + ' ' + M.pluriel(a, 'arrivée')); if (n && (s || !E.enLigne)) L.push(n + ' ' + M.pluriel(n, 'geste'));
    if (L.length) return s + (s ? '. ' : '') + L.join(' et ') + ' à envoyer';
    return s || (!E.tables && n && E.ecran === 'ordi' ? 'La main courante n\'est pas encore ouverte dans la base : tes gestes restent sur cet ordinateur.' : '');
  }
  function bandeEx() { return '<p class="rg-ex-bande">Exercice, rien n\'est enregistré</p>'; }
  // Au passage au rouge, un seul battement lent (et rien si la machine demande moins de mouvement)
  function battement(el, cle, niveau) {
    var avant = E.vuNiveau[cle]; E.vuNiveau[cle] = niveau; if (avant == null || niveau < 2 || avant >= 2) return;
    el.classList.remove('rg-bat'); void el.offsetWidth; el.classList.add('rg-bat');
  }
  function outils() { return '<div class="rg-outils"><button type="button" data-rg="plein">Plein écran</button><a href="/regie">Ordinateur</a></div>'; }

  // ================================================================== 1. L'écran TEMPS : quand
  var RUBAN = { debut: 7 * 60, fin: 24 * 60, pics: [['11:00', 'Ouverture'], ['16:30', 'Relève'], ['18:00', 'Entrée du soir'], ['22:00', 'Fermeture']] };
  function part(m) { return (Math.max(RUBAN.debut, Math.min(RUBAN.fin, m)) - RUBAN.debut) / (RUBAN.fin - RUBAN.debut) * 100; }
  CADRES.temps = {
    html: function () {
      return bandeEx() + '<div class="tp-haut"><p class="tp-heure" aria-live="off"></p><div class="tp-listes"><section class="tp-ici"><h2>En ce moment</h2><ul></ul></section><section class="tp-suite"><h2>Les 30 prochaines minutes</h2><ul></ul></section></div></div>' +
        '<div class="tp-etats" role="status">' + ['entree', 'postes', 'scene', 'public', 'incidents'].map(function (k) { return '<div class="tp-etat" data-e="' + k + '"><h2></h2><p class="tp-v"></p><p class="tp-d"></p></div>'; }).join('') + '</div>' +
        '<div class="tp-ruban" aria-hidden="true"></div><p class="rg-perime"></p>' + outils();
    },
    maj: function (e, t) {
      var h = M.horloge(t).split(':'); poser($('.tp-heure'), Number(h[0]) + '<span>h</span>' + h[1]);
      e.etats.forEach(function (s) {
        var b = $('[data-e="' + s.cle + '"]'); b.className = 'tp-etat rg-n' + s.niveau + (b.classList.contains('rg-bat') ? ' rg-bat' : ''); battement(b, s.cle, s.niveau);
        texte($('h2', b), s.nom); poser($('.tp-v', b), esc(s.valeur));
        var d = s.type ? (T.FICHES[s.type] || T.FICHES.autre).titre + (s.ou ? ', ' + s.ou : '') : s.detail || '', m = !s.niveau || s.cle === 'scene' ? '' : s.commence ? dans(s.commence - t) : t - s.depuis >= MIN ? duree(t - s.depuis) : '';
        poser($('.tp-d', b), esc(d) + (m ? '<em>' + m + '</em>' : ''));
      });
      $('.tp-ici').hidden = !e.enCeMoment.length;
      poser($('.tp-ici ul'), e.enCeMoment.slice(0, 2).map(function (c) { return '<li><b>' + esc(c.titre) + '</b><span>jusqu\'à ' + M.heure(c.fin) + '</span></li>'; }).join(''));
      var L = e.prochains.slice(0, 4); if (!L.length && e.ensuite) L = [e.ensuite];
      $('.tp-suite').hidden = !L.length; texte($('.tp-suite h2'), e.prochains.length ? 'Les 30 prochaines minutes' : 'Ensuite');
      poser($('.tp-suite ul'), L.map(function (c) { return '<li><span>' + (c.debut - t > 90 * MIN ? 'à ' + M.heure(c.debut) : dans(c.debut - t)) + '</span><b>' + esc(c.titre) + '</b></li>'; }).join(''));
      var b0 = M.base(e.jour), m = (t - b0) / MIN, jourJ = e.jour === 'samedi';
      poser($('.tp-ruban'), '<div class="tp-rail"><i class="tp-passe" style="width:' + part(m).toFixed(2) + '%"></i>' +
        e.conduite.filter(function (c) { return c.genre === 'scene'; }).map(function (c) { var a = part((c.debut - b0) / MIN), z = part((c.fin - b0) / MIN); return '<i class="tp-concert' + (c.fin <= t ? ' fait' : '') + '" style="left:' + a.toFixed(2) + '%;width:' + (z - a).toFixed(2) + '%"></i>'; }).join('') +
        '<i class="tp-curseur" style="left:' + part(m).toFixed(2) + '%"></i></div>' +
        (jourJ ? RUBAN.pics.map(function (p) { var x = M.enMinutes(p[0]); return '<span class="tp-pic' + (x < m ? ' fait' : '') + '" style="left:' + part(x).toFixed(2) + '%"><b>' + p[1] + '</b><i></i>' + M.heure(b0 + x * MIN) + '</span>'; }).join('') : '') +
        '<span class="tp-bout" style="left:0">7\u00a0h</span><span class="tp-bout fin">minuit</span>');
      poser($('.rg-perime'), reseau(e));
    }
  };

  // ================================================================== 2. L'écran LIEU : où
  var COURTS = { jardin: 'Jardin des Saveurs', partenaires: 'Partenaires', cocon: 'Cocon Flore', causeries: 'Causeries', bar_a: 'Bar', bar_b: 'Bar', secours: 'Secours', enfants: 'Enfants', boutique: 'La Boutique', equipe: 'Équipe', accueil: 'Accueil' };
  function court(nom) { return String(nom).replace(/\s*:.*$/, '').replace(/\s+(des|du|de la|de l'|et|\()\s*.*$/i, '').replace(/^(Bar) Hall [AB]$/, '$1'); }
  var planTexte = null;
  async function plan() {
    if (planTexte) return planTexte;
    try { var r = await fetch('/assets/regie/plan.svg'); if (r.ok) planTexte = (await r.text()).replace(/<title[\s\S]*?<\/title>|<desc[\s\S]*?<\/desc>/g, '').replace(/<g class="pf-labels"[\s\S]*?<\/g>/, '').replace(/<g class="pf-halls"[\s\S]*?<\/g>/, ''); } catch (e) { planTexte = null; }
    return planTexte;
  }
  // Les plaques d'incident : sur leur lieu, ou au plus près si elles y cachaient un poste, une file ou un nombre. Chaque repère garde sa place
  // d'anneau même quand il n'est qu'un point : une plaque ne bouge pas parce qu'un poste se vide à côté.
  var ESSAIS = [], dx0, dy0; for (dx0 = -24; dx0 <= 24; dx0++) for (dy0 = -12; dy0 <= 12; dy0++) ESSAIS.push([dx0, dy0, dx0 * dx0 + 2 * dy0 * dy0]); ESSAIS.sort(function (a, b) { return a[2] - b[2]; });
  function placer(svg) {
    var I = $$('.li-inc', svg); if (!I.length) return;
    var O = [].map.call(svg.querySelectorAll('.li-halls > *, .li-z:not(.li-inc)'), function (g) {
      var b = g.getBBox(), x = +g.dataset.x, y = +g.dataset.y, r = [b.x, b.y, b.x + b.width, b.y + b.height];
      if (g.dataset.x) r = [Math.min(r[0], x - 3.9), y - 3.9, Math.max(r[2], x + 3.9), y + 7.5];
      return [r[0] - .7, r[1] - .5, r[2] + .7, r[3] + .5]; });
    I.forEach(function (g) {
      var X = +g.dataset.x, Y = +g.dataset.y, l = 0, h = 9.6, mieux = null, r = $('rect', g), t = g.querySelectorAll('text');
      [].forEach.call(t, function (x) { l = Math.max(l, x.getComputedTextLength()); }); l += 3;
      ESSAIS.some(function (d) {
        var a = X + d[0] - l / 2, o = Y + d[1] - h / 2, cout = 0; if (a < 4.6 || o < 8.2 || a + l > 113.2 || o + h > 103.2) return false;
        O.forEach(function (q) { cout += Math.max(0, Math.min(a + l, q[2]) - Math.max(a, q[0])) * Math.max(0, Math.min(o + h, q[3]) - Math.max(o, q[1])); });
        if (!mieux || cout < mieux[2]) mieux = [a, o, cout]; return !cout; });
      if (!mieux) return; r.setAttribute('x', mieux[0].toFixed(2)); r.setAttribute('y', mieux[1].toFixed(2)); r.setAttribute('width', l.toFixed(2));
      [].forEach.call(t, function (x, i) { x.setAttribute('x', (mieux[0] + l / 2).toFixed(2)); x.setAttribute('y', (mieux[1] + (i ? 8.2 : 4.9)).toFixed(2)); });
      O.push([mieux[0] - .7, mieux[1] - .7, mieux[0] + l + .7, mieux[1] + h + .7]); });
  }
  CADRES.lieu = {
    html: function () { return bandeEx() + '<div class="li-corps"><div class="li-plan" role="img" aria-label="Plan du festival : postes tenus, postes vides et nombre de personnes dans chaque hall"></div><aside class="li-vides" aria-live="polite"></aside></div><p class="rg-perime"></p><p class="li-heure"></p>' + outils(); },
    pret: async function () {
      var z = $('.li-plan'), s = await plan(); if (!z || !E.racine) return;
      z.innerHTML = s ? s.replace(/viewBox="[^"]*"/, 'viewBox="3.9 7.6 110 96.2"').replace(/ width="[\d.]+" height="[\d.]+" role="img"[^>]*?data-rev/, ' data-rev').replace('</svg>', '<g class="li-halls"></g><g class="li-zones"></g></svg>') : '<p class="li-sans">Le plan n\'a pas pu être lu.</p>';
      rendre();
    },
    maj: function (e, t) {
      var svg = $('.li-plan svg'); texte($('.li-heure'), M.heure(t)); poser($('.rg-perime'), reseau(e));
      var V = e.vides.filter(function (p) { return p.alerte.vif; }).slice(0, 5), reste = e.vides.filter(function (p) { return p.alerte.vif; }).length - V.length;
      E.racine.classList.toggle('li-calme', !V.length);
      poser($('.li-vides'), V.length ? '<h2>Postes vides</h2><ul>' + V.map(function (p) {
        return '<li class="rg-n' + p.alerte.vif + '"><b>' + p.manque + '</b><p>' + esc(p.nom) + '<span>' + (p.actif ? duree(t - p.alerte.depuisNiveau) : dans(p.debut - t)) + '</span></p></li>'; }).join('') + '</ul>' + (reste > 0 ? '<p class="li-reste">et ' + reste + ' ' + M.pluriel(reste, 'autre') + '</p>' : '') : '');
      if (!svg) return;
      // Les halls : le nombre de personnes, et la limite si elle est connue
      var P = { hall_a: { x: 5, y: 9.8 }, hall_b: { x: 68, y: 87.9 } }, H = {}; e.halls.forEach(function (h) { H[h.code] = h; });
      poser($('.li-halls', svg), Object.keys(P).map(function (k) {
        var h = H[k], p = P[k]; if (h.presents == null) return '<text class="li-t" x="' + p.x + '" y="' + (p.y + 2.4) + '">' + h.nom + '</text>';
        return '<g class="li-hall rg-n' + h.niveau + '" data-h="' + k + '">' + (h.niveau ? '<rect x="' + (p.x - 1.4) + '" y="' + (p.y - 1.8) + '" width="' + (k === 'hall_a' ? 39.6 : 46) + '" height="17" rx=".6"/>' : '') +
          '<text class="li-n" x="' + (p.x - .5) + '" y="' + (p.y + 10) + '">' + M.nombre(h.presents) + '</text><text class="li-t" x="' + p.x + '" y="' + (p.y + 14.2) + '">' + h.nom + (h.limite ? (E.ex ? ', limite d\'exercice ' : ', limite ') + M.nombre(h.limite) : '') + '</text></g>';
      }).join('') + (H.auditorium.presents ? '<g class="li-hall li-aud rg-n' + H.auditorium.niveau + '" data-h="auditorium">' + (H.auditorium.niveau ? '<rect y="73" height="12.2" rx=".6"/>' : '') + '<text class="li-nb" x="78.6" y="79.2">' + M.nombre(H.auditorium.presents) + (H.auditorium.limite ? ' / ' + M.nombre(H.auditorium.limite) : '') + '</text><text class="li-t" x="78.6" y="83.4">Auditorium</text></g>' : ''));
      // La case colorée suit la longueur de son texte : une limite à quatre chiffres en sortait
      $$('.li-hall', svg).forEach(function (g) { var c = $('rect', g), l = 0; if (!c) return; [].forEach.call(g.querySelectorAll('text'), function (x) { l = Math.max(l, x.getComputedTextLength()); }); if (l > 10) { c.setAttribute('width', (l + 2.8).toFixed(2)); if (g.dataset.h === 'auditorium') c.setAttribute('x', (77.2 - l).toFixed(2)); } });
      // Un repère par lieu : plein et discret quand c'est tenu, un anneau avec le nombre quand il manque quelqu'un
      poser($('.li-zones', svg), e.zones.map(function (z) {
        var i = z.incident, f = z.file, nom = COURTS[z.code] || z.nom, n = z.niveau, s = '';
        if (i) { var ti = (T.FICHES[i.type] || T.FICHES.autre).titre; return '<g class="li-z li-inc rg-n' + i.vif + '" data-z="' + z.code + '" data-x="' + z.x + '" data-y="' + z.y + '"><rect class="li-halo" height="9.6" rx=".6"/><text class="li-mot">' + esc(ti) + '</text><text class="li-nom">' + esc(nom) + (i.prise ? ', suivi' : '') + '</text></g>'; }
        if (f && f.vif) return '<g class="li-z li-manque rg-n' + f.vif + '" data-x="' + z.x + '" data-y="' + z.y + '"><circle cx="' + z.x + '" cy="' + z.y + '" r="3.3"/><text class="li-nb' + (f.nombre > 9 ? ' li-nb2' : '') + '" x="' + z.x + '" y="' + (z.y + (f.nombre > 9 ? 1.45 : 1.65)) + '">' + f.nombre + '</text><text class="li-nom" x="' + z.x + '" y="' + (z.y + 6.9) + '">min d\'attente</text></g>';
        if (!z.besoin) return '';
        if (z.manque) s = '<g class="li-z li-manque rg-n' + n + (z.pris && !n ? ' li-pris' : '') + '" data-x="' + z.x + '" data-y="' + z.y + '"><circle cx="' + z.x + '" cy="' + z.y + '" r="3.3"/><text class="li-nb' + (z.manque > 9 ? ' li-nb2' : '') + '" x="' + z.x + '" y="' + (z.y + (z.manque > 9 ? 1.45 : 1.65)) + '">' + z.manque + '</text>';
        else s = '<g class="li-z li-tenu" data-x="' + z.x + '" data-y="' + z.y + '"><circle cx="' + z.x + '" cy="' + z.y + '" r="1"/>';
        // Sous l'anneau, le nom du poste vide, pas celui du lieu d'à côté : « Propreté », « Scan »
        if (z.manque) { var pv = e.vides.filter(function (p) { return p.lieu === z.code; }); if (pv.length === 1 && court(pv[0].nom).length < 17 && !/^(Référent|Event)/.test(pv[0].nom)) nom = court(pv[0].nom); }
        return s + '<text class="li-nom" x="' + z.x + '" y="' + (z.y + (z.manque ? 6.9 : 4.1)) + '">' + esc(nom) + '</text></g>';
      }).join(''));
      placer(svg);
      $$('.pf-z', svg).forEach(function (g) { var z = e.zones.filter(function (x) { return x.zone === g.dataset.zone; })[0], i = z && z.incident; g.setAttribute('class', 'pf-z' + (i ? ' li-allume rg-n' + i.vif : '')); });
      e.halls.forEach(function (h) { var g = $('[data-h="' + h.code + '"]', svg); if (g) battement(g, 'hall-' + h.code, h.niveau); });
      e.zones.forEach(function (z) { if (!z.incident) { E.vuNiveau['z-' + z.code] = 0; return; } var g = $('[data-z="' + z.code + '"]', svg); if (g) battement(g, 'z-' + z.code, z.incident.vif); });
    }
  };

  // ================================================================== 3. L'ordinateur : quoi faire
  function canauxEnClair(e) { var r = {}; (e.D.equipes || []).forEach(function (x) { var n = e.canaux[x.code]; (r[n] = r[n] || []).push(x.nom); }); return Object.keys(r).map(function (n) { return [n, r[n].join(', ')]; }); }
  function titreAlerte(a) { return a.titre || (T.FICHES[a.type] || T.FICHES.autre).titre; }
  function renforts(e) { return e.volants.filter(function (v) { return v.libre; }).concat(e.reserve).slice(0, 6); }
  // Une personne s'ouvre partout par sa fiche commune (téléphone, postes, pass). Dans l'exercice, les personnes sont inventées : le nom seul.
  function personne(g) { return !E.ex && modele() && FLORE_EQUIPE.fiche ? '<button type="button" class="or-nom" data-rg="fiche" data-q="' + esc(g.personne) + '">' + esc(g.nom) + '</button>' : '<span class="or-nom">' + esc(g.nom) + '</span>'; }
  function carte(a, e, t, rang) {
    var f = T.FICHES[a.fiche] || T.FICHES.autre, ouvert = E.renfort === a.cle, V = ouvert ? renforts(e) : [];
    return '<article class="or-carte rg-n' + a.niveau + '" data-cle="' + esc(a.cle) + '"><header><h3>' + esc(titreAlerte(a)) + '</h3><span>' + (a.commence ? dans(a.commence - t) : duree(t - (a.type ? a.depuis : a.depuisNiveau))) + '</span></header>' +
      '<div class="or-dans"><p class="or-ou">' + esc(a.ou) + (a.texte ? '<span>' + esc(a.texte) + '</span>' : '') + '</p>' + (a.absents && a.absents.length ? '<p class="or-noms">' + a.absents.map(personne).join('') + '</p>' : '') +
      '<p class="or-geste">' + esc(f.geste) + '</p><p class="or-appel">' + esc(f.qui) + ', <b>canal ' + (e.canaux[f.equipe] || 1) + '</b>' + (f.decide ? '<span>Décide : ' + esc(f.decide.charAt(0).toLowerCase() + f.decide.slice(1)) + '</span>' : '') + '</p>' +
      (ouvert ? '<div class="or-renforts"><p>' + (V.length ? 'Qui part ?' : 'Personne n\'est libre sur place.') + '</p>' + V.map(function (v) { return '<button type="button" data-rg="envoyer" data-p="' + esc(v.personne) + '">' + esc(v.nom) + (v.ensuite ? '<small>libre jusqu\'à ' + M.heure(v.a) + '</small>' : '') + '</button>'; }).join('') + '<button type="button" class="or-retour" data-rg="renfort">Fermer</button></div>' :
        '<div class="or-actes"><button type="button" class="' + (rang ? '' : 'or-b1') + '" data-rg="prendre">Je m\'en occupe</button><button type="button" data-rg="regler">' + (a.conduite ? 'A commencé' : 'C\'est réglé') + '</button>' + (a.renfort ? '<button type="button" data-rg="renfort">Envoyer un renfort</button>' : '') + '</div>') + '</div></article>';
  }
  function phrase(l, D) {
    function p(id) { return M.nomCourt((D.personnes || []).filter(function (x) { return x.id === id; })[0]); }
    function po(id) { var x = (D.postes || []).filter(function (y) { return y.id === id; })[0]; return x ? x.nom.replace(/\s*·.*$/, '') : 'un poste'; }
    function sujet(c) {
      c = String(c || ''); var id = c.slice(c.indexOf(':') + 1);
      if (c === 'file') return 'la file'; if (c === 'exposants') return 'les exposants'; if (/^poste:/.test(c)) return po(id);
      if (/^public:/.test(c)) return { hall_a: 'le Hall A', hall_b: 'le Hall B', auditorium: 'l\'auditorium' }[id] || 'le public';
      if (/^scene:/.test(c)) { var s = (D.regie_conduite || []).filter(function (x) { return x.id === id; })[0]; return s ? s.titre : 'la scène'; }
      var i = (D.regie_journal || []).filter(function (x) { return x.id === id; })[0]; return i ? (T.FICHES[i.type] || T.FICHES.autre).titre + (i.lieu && M.lieu(i.lieu) ? ', ' + M.lieu(i.lieu).nom : '') : 'l\'incident';
    }
    var L = M.lieu(l.lieu), ou = L ? L.nom : ({ hall_a: 'Hall A', hall_b: 'Hall B' })[l.lieu] || '';
    switch (l.genre) {
      case 'incident': return { fort: (T.FICHES[l.type] || T.FICHES.autre).titre + (ou ? ', ' + ou : ''), plus: l.texte };
      case 'prise': return { mot: 'S\'en occupe : ' + sujet(l.cible) };
      case 'regle': return { mot: 'Réglé : ' + sujet(l.cible), plus: l.texte };
      case 'renfort': return { mot: 'Renfort : ' + p(l.personne_id) + ', ' + (l.poste_id ? po(l.poste_id) : ou || 'la file') };
      case 'renfort_fin': return { mot: 'Renfort libéré : ' + p(l.personne_id) };
      case 'absent': return { fort: 'Absence : ' + (l.personne_id ? p(l.personne_id) + ', ' : '') + po(l.poste_id) };
      case 'present': return { mot: 'De retour : ' + p(l.personne_id) + ', ' + po(l.poste_id) };
      case 'file': return { mot: 'File à l\'entrée : ' + Number(l.valeur) + ' min' };
      case 'decale': return { mot: 'Suite décalée de ' + Number(l.valeur) + ' min' };
      default: return { mot: l.texte || '' };
    }
  }
  function notes(e, t) {
    var n = E.note;
    if (!n) return '<div class="or-types">' + T.NOTER.map(function (x, i) { return '<button type="button" data-rg="type" data-i="' + i + '"><kbd>' + (i + 1) + '</kbd>' + esc(x.nom) + '</button>'; }).join('') + '</div>';
    var x = T.NOTER[n.i], L, i = 0, k = function () { i++; return i < 10 ? '<kbd>' + i + '</kbd>' : ''; };
    var haut = '<div class="or-note-tete"><h3>' + esc(x.nom) + '</h3><button type="button" class="or-retour" data-rg="note-fermer">Retour</button></div>';
    if (x.type === 'absent') L = e.postes.filter(function (p) { return p.actif || (!p.fini && p.debut - t < 60 * MIN); }).map(function (p) { return '<button type="button" data-rg="absent" data-p="' + esc(p.id) + '">' + k() + esc(p.nom) + (p.actif ? '' : '<small>' + M.heure(p.debut) + '</small>') + '</button>'; });
    else L = x.lieux.map(function (c) { return '<button type="button" data-rg="lieu" data-l="' + c + '">' + k() + esc(M.lieu(c).nom) + '</button>'; });
    return haut + (x.type === 'file' ? '<p class="or-sous">À l\'entrée, combien de minutes ?</p><div class="or-minutes">' + [5, 10, 15, 20, 30].map(function (m) { return '<button type="button" data-rg="minutes" data-m="' + m + '">' + m + '</button>'; }).join('') + '</div><p class="or-sous">Ailleurs, où ?</p>' : '<p class="or-sous">' + (x.type === 'absent' ? 'Quel poste ?' : 'Où ?') + '</p>') +
      '<div class="or-lieux">' + (L.join('') || '<p class="or-vide">Aucun poste en ce moment</p>') + '</div>' + (x.type === 'absent' ? '' : '<input class="or-texte" type="text" maxlength="200" placeholder="Un détail, jamais de nom" aria-label="Un détail, jamais de nom" value="' + esc(n.texte || '') + '">');
  }
  var TIROIRS = [['postes', 'Postes'], ['exposants', 'Exposants'], ['conduite', 'Conduite'], ['seuils', 'Seuils']];
  // Sur le téléphone, les cinq cases tiennent côte à côte : la même chose en plus court
  var MINI = [[/^(\d+) manque(nt)?$/, '−\u00a0$1'], [/^(\d+) attendus?$/, '$1 à venir'], [/^(\d+) (à prendre|en cours)$/, '$1'], [/^Hall ([AB]) /, '$1 '], [/^Auditorium /, 'Aud. '], [/ par min$/, ' / min']];
  function mini(m) { return MINI.reduce(function (x, r) { return x.replace(r[0], r[1]); }, String(m)); }
  CADRES.ordi = {
    html: function () {
      return bandeEx() + '<header class="or-tete"><a class="or-dash" href="/" title="Revenir au Dashboard">Dashboard</a><p class="or-heure"></p><nav class="or-etats" aria-label="Les cinq états"></nav></header>' +
        '<div class="or-corps"><section class="or-faire" aria-label="À faire maintenant"><h2>À faire maintenant</h2><div class="or-cartes" aria-live="polite"></div><div class="or-prises"></div></section>' +
        '<section class="or-noter" aria-label="Noter"><h2>Noter<kbd>N</kbd></h2><div class="or-note"></div>' +
        '<form class="or-releve" hidden><h2>Entrées Weezevent<kbd>4</kbd></h2><div><input name="n" type="text" inputmode="numeric" autocomplete="off" maxlength="7" aria-label="Entrées Weezevent"><label>à' + champHeure('name="h" aria-label="Heure du relevé"', '') + '</label><button type="submit" data-rg="releve">Noter</button></div><p></p></form></section>' +
        '<section class="or-fil" aria-label="Le fil de la journée"><h2>Le fil</h2><ol></ol></section></div>' +
        '<div class="or-tiroir" hidden></div><div class="or-ex" hidden></div>' +
        '<footer class="or-pied"><div class="or-tiroirs">' + TIROIRS.map(function (x) { return '<button type="button" data-rg="tiroir" data-t="' + x[0] + '" aria-expanded="false">' + x[1] + '</button>'; }).join('') + '</div><p class="rg-perime"></p><p class="rg-mot" role="status"></p>' +
        '<div class="or-ecrans"><button type="button" data-rg="ouvrir" data-e="temps">Écran Temps</button><button type="button" data-rg="ouvrir" data-e="lieu">Écran Lieu</button><button type="button" data-rg="ouvrir" data-e="papier">Imprimer</button><button type="button" class="or-rejouer" data-rg="rejouer">Rejouer la journée</button></div></footer>';
    },
    maj: function (e, t) {
      texte($('.or-heure'), M.heure(t));
      poser($('.or-etats'), e.etats.map(function (s, i) { return '<button type="button" class="rg-n' + s.niveau + '" data-rg="etat" data-i="' + i + '"><kbd>' + (i + 1) + '</kbd><span>' + s.nom + '</span><b><span class="or-long">' + esc(s.court || s.valeur || s.detail) + '</span><span class="or-mini" aria-hidden="true">' + esc(mini(s.court || s.valeur || s.detail)) + '</span></b></button>'; }).join(''));
      e.etats.forEach(function (s, i) { battement($$('.or-etats button')[i], 'o-' + s.cle, s.niveau); });
      var A = e.aFaire.slice(0, 3), reste = e.aFaire.length - A.length;
      if (E.renfort && !A.some(function (a) { return a.cle === E.renfort; })) E.renfort = null;
      poser($('.or-cartes'), A.map(function (a, i) { return carte(a, e, t, i); }).join('') + (reste > 0 ? '<p class="or-reste">et ' + reste + ' ' + M.pluriel(reste, 'autre') + '</p>' : '') || calme(e, t));
      E.racine.classList.toggle('or-calme', !A.length);
      poser($('.or-prises'), e.prises.length ? '<h2>En cours</h2><ul>' + e.prises.slice(0, 5).map(function (a) { return '<li data-cle="' + esc(a.cle) + '"><p><b>' + esc(titreAlerte(a)) + '</b><span>' + esc(a.ou) + '</span><span>' + esc(a.prise.qui) + ', ' + duree(t - a.prise.t) + '</span></p><button type="button" data-rg="regler">' + (a.conduite ? 'A commencé' : 'C\'est réglé') + '</button></li>'; }).join('') + '</ul>' : '');
      if (document.activeElement !== $('.or-texte')) poser($('.or-note'), notes(e, t));
      var J = (e.D.regie_journal || []).slice().sort(function (a, b) { return a.le < b.le ? 1 : a.le > b.le ? -1 : 0; }).filter(function (l) { return M.temps(l.le) <= t; }).slice(0, 60);
      poser($('.or-fil ol'), J.map(function (l) { var p = phrase(l, e.D); return '<li' + (p.fort ? ' class="fort"' : '') + '><time>' + M.heure(M.temps(l.le)) + '</time><p>' + esc(p.fort || p.mot) + (p.plus ? '<span>' + esc(p.plus) + '</span>' : '') + '<small>' + esc(l.qui || '') + '</small></p></li>'; }).join('') || '<li class="or-vide">Rien pour l\'instant</li>');
      poser($('.rg-perime'), reseau(e));
      releve(e, t); tiroir(e, t); reglette(e, t);
    }
  };
  function calme(e, t) {
    if (!E.ex && !M.jourDe(t)) return '<div class="or-rien"><p>Le jour J est le samedi 17 avril.</p><button type="button" class="or-b1" data-rg="rejouer">Rejouer la journée</button></div>';
    var s = e.ensuite; return '<div class="or-rien"><p>Rien à faire.</p>' + (s ? '<span>' + esc(s.titre) + ' à ' + M.heure(s.debut) + '</span>' : '') + '</div>';
  }

  // Le relevé des entrées, au clavier : un nombre, une heure. À côté, la phrase à dire et à répéter au talkie.
  function releve(e, t) {
    var z = $('.or-releve'), b = M.base(e.jour), m = (t - b) / MIN, S1 = e.seuils, r = e.releve, h = $('[name="h"]', z), n = function (v) { return v == null ? '…' : M.nombre(v); };
    z.hidden = e.jour !== 'samedi' || m < M.enMinutes(S1.ouverture) - 30 || m > M.enMinutes(S1.fin_scan) + 60; if (z.hidden) return;
    if (!h.dataset.mien) h.value = M.heure(t);
    poser($('p', z), 'Au talkie : « PC, Entrée 2, ' + M.heure(r.t || t) + ' : entrées ' + n(r.entrees == null ? null : r.entrees + r.retours) + ', sorties ' + n(r.entrees == null ? null : r.sorties) + ', présents ' + n(r.entrees == null ? null : e.surPlace) + '. »');
  }

  // Les tiroirs : quatre en bas, et « Public » par la case 4
  function tiroir(e, t) {
    var z = $('.or-tiroir'); $$('[data-rg="tiroir"]').forEach(function (b) { b.setAttribute('aria-expanded', String(b.dataset.t === E.panneau)); });
    z.hidden = !E.panneau; if (!E.panneau) { poser(z, ''); return; }
    if (z.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName)) return;      // on ne redessine pas sous les doigts
    var h = { postes: tPostes, exposants: tExposants, conduite: tConduite, seuils: tSeuils, public: tPublic }[E.panneau](e, t), haut = z.scrollTop; if (poser(z, h)) z.scrollTop = haut;
  }
  function teteTiroir(t, plus) { return '<div class="ti-tete"><h2>' + t + '</h2>' + (plus || '') + '<button type="button" class="or-retour" data-rg="tiroir-fermer">Fermer</button></div>'; }
  function tPostes(e, t) {
    var G = [['En ce moment', e.postes.filter(function (p) { return p.actif; })], ['Ensuite', e.postes.filter(function (p) { return !p.actif && !p.fini; })], ['Finis', e.postes.filter(function (p) { return p.fini; })]];
    if (!e.postes.length) return teteTiroir('Postes') + '<p class="or-vide">Aucun poste pour cette journée</p>';
    G.forEach(function (g) { g[1] = g[1].filter(function (p) { return p.alerte; }).concat(g[1].filter(function (p) { return !p.alerte; })); });      // là où il manque quelqu'un d'abord
    return teteTiroir('Postes') + G.map(function (g) {
      return g[1].length ? '<h3>' + g[0] + '</h3><ul class="ti-postes">' + g[1].map(function (p) {
        return '<li class="' + (p.alerte ? 'rg-n' + p.alerte.vif : '') + '"><div><b>' + esc(p.nom) + '</b><span>' + M.heure(p.debut) + ' à ' + finA(p.fin) + '</span></div><strong>' + p.tenus + ' / ' + p.besoin + '</strong><p>' + p.gens.map(function (x) {
          var mot = x.renfort ? 'renfort' : x.la ? M.heure(x.arrive) : x.absent ? 'pas au poste' : 'pas là', geste = x.renfort ? 'Libérer ce renfort' : x.la ? 'Signaler une absence' : 'Noter son arrivée';
          return '<span class="ti-p' + (x.la ? ' la' : '') + '">' + personne(x) + '<button type="button" data-rg="presence" data-p="' + esc(p.id) + '" data-q="' + esc(x.personne) + '" aria-pressed="' + x.la + '" title="' + geste + '" aria-label="' + esc(x.nom) + ', ' + mot + '. ' + geste + '">' + mot + '</button></span>'; }).join('') + '</p></li>'; }).join('') + '</ul>' : ''; }).join('');
  }
  // Le public : ce que Weezevent a scanné, ce que la porte a compté, et les halls comptés sur place
  function tPublic(e) {
    var r = e.releve, L = [];
    if (r.entrees != null) L.push(['Billets entrés', M.nombre(r.entrees), 'relevé à ' + M.heure(r.t)]); if (r.sorties || r.retours) L.push(['Sorties', M.nombre(r.sorties), ''], ['Retours', M.nombre(r.retours), '']);
    if (e.surPlace != null) L.push(['Public sur place', M.nombre(e.surPlace), '']); if (e.pass) L.push(['Pass sur place', M.nombre(e.pass), 'équipe, exposants, artistes']);
    return teteTiroir('Public') + (L.length ? '<dl class="ti-public">' + L.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>' + (x[2] ? '<small>' + x[2] + '</small>' : '') + '</div>'; }).join('') + '</dl>' : '') +
      '<h3>Compter dans un hall</h3><div class="ti-halls">' + e.halls.map(function (h) {
        return '<p><b>' + h.nom + '</b><input type="number" inputmode="numeric" min="0" max="20000" data-hall="' + h.code + '" aria-label="Personnes présentes, ' + h.nom + '"><button type="button" data-rg="compter" data-h="' + h.code + '">Noter</button>' +
          (!h.presents ? '' : '<span>' + M.nombre(h.presents) + ' à ' + M.heure(h.t) + (h.limite ? ', limite ' + M.nombre(h.limite) : '') + '</span>') + '</p>'; }).join('') + '</div>';
  }
  function tExposants(e, t) {
    var A = e.exposants.filter(function (x) { return x.arrive == null; }), B = e.exposants.filter(function (x) { return x.arrive != null; });
    function l(L) { return '<ul class="ti-expo">' + L.map(function (x) { return '<li><button type="button" data-rg="exposant" data-x="' + esc(x.cle) + '" aria-pressed="' + (x.arrive != null) + '"><b>' + esc(x.nom) + '</b><span>' + esc(x.stand) + '</span><small>' + (x.arrive != null ? M.heure(x.arrive) : 'pas là') + '</small></button></li>'; }).join('') + '</ul>'; }
    return teteTiroir('Exposants', e.exposants.length ? '<p>' + (B.length ? B.length + ' ' + M.pluriel(B.length, 'arrivé') + ' sur ' + e.exposants.length : e.exposants.length + ' ' + M.pluriel(e.exposants.length, 'attendu')) + '</p>' : '') + (e.exposants.length ? (A.length ? '<h3>Pas arrivés</h3>' + l(A) : '') + (B.length ? '<h3>Arrivés</h3>' + l(B) : '') : '<p class="or-vide">Aucun exposant accrédité pour l\'instant</p>');
  }
  function tConduite(e, t) {
    var B = E.brouillon || {}, G = [['equipe', 'Équipe'], ['public', 'Public'], ['exposants', 'Exposants'], ['scene', 'Concert'], ['causeries', 'Causerie'], ['technique', 'Technique']];
    if (!e.conduite.length && !E.modif) return teteTiroir('Conduite', '<button type="button" data-rg="modifier">Écrire la première ligne</button><button type="button" class="or-b1" data-rg="type-journee">Partir de la journée type</button>') + '<p class="or-vide">La conduite est vide. La journée type reprend le classeur, sans les concerts.</p>';
    if (E.modif) return teteTiroir('Conduite', '<button type="button" class="or-b1" data-rg="modifier">Terminé</button>') + '<div class="ti-ajout"><label>De<input type="text" class="rg-h" inputmode="numeric" autocomplete="off" maxlength="7" name="debut" aria-label="Début" value="' + esc(B.debut || '') + '"></label><label>à<input type="text" class="rg-h" inputmode="numeric" autocomplete="off" maxlength="7" name="fin" aria-label="Fin" value="' + esc(B.fin || '') + '"></label><input type="text" name="titre" maxlength="80" placeholder="Quoi" aria-label="Quoi" value="' + esc(B.titre || '') + '"><select name="genre" aria-label="Genre">' + G.map(function (g) { return '<option value="' + g[0] + '"' + (g[0] === B.genre ? ' selected' : '') + '>' + g[1] + '</option>'; }).join('') + '</select><button type="button" data-rg="ligne-ajout">Ajouter</button></div>' +
      '<ol class="ti-conduite">' + e.conduite.map(function (c) { return '<li><time>' + M.heure(c.prevu) + '</time><p><b>' + esc(c.titre) + '</b><small>' + esc(c.ou) + '</small></p><div><button type="button" data-rg="ligne-retrait" data-c="' + esc(c.id) + '">Retirer</button></div></li>'; }).join('') + '</ol>';
    return teteTiroir('Conduite', '<button type="button" data-rg="modifier">Modifier</button>') + '<ol class="ti-conduite">' + e.conduite.map(function (c) {
      var retard = Math.round((c.debut - c.prevu) / MIN);
      return '<li class="' + (c.enCours ? 'ici' : c.passe || c.fait ? 'fini' : '') + '"><time>' + M.heure(c.debut) + '</time><p><b>' + esc(c.titre) + '</b>' + (retard >= 5 ? '<span>+ ' + retard + ' min</span>' : '') + '<small>' + esc(c.ou) + '</small></p>' +
        '<div>' + (c.genre === 'scene' && !c.fait ? '<span>Décaler la suite</span>' + [5, 10, 15].map(function (m) { return '<button type="button" data-rg="decaler" data-c="' + esc(c.id) + '" data-m="' + m + '">' + m + ' min</button>'; }).join('') : '') +
        '<button type="button" class="ti-fait" data-rg="fait" data-c="' + esc(c.id) + '" aria-pressed="' + !!c.fait + '">' + (c.genre === 'scene' ? (c.fait ? 'Commencé' : 'A commencé') : 'Fait') + '</button></div></li>'; }).join('') + '</ol>';
  }
  function tSeuils(e) {
    var s = e.seuils, H = { hall_a: 'Hall A', hall_b: 'Hall B', auditorium: 'Auditorium' };
    return teteTiroir('Seuils', '<button type="button" class="or-b1" data-rg="seuils">Enregistrer</button>') + '<div class="ti-seuils"><section><h3>Limite de chaque hall</h3>' + e.halls.map(function (h) {
      return '<p><label><b>' + H[h.code] + '</b><input type="number" inputmode="numeric" min="0" max="20000" data-limite="' + h.code + '" value="' + (h.limite || '') + '">personnes</label></p>'; }).join('') + '<small>' + (E.ex ? 'Limites inventées pour l\'exercice.' : 'À confirmer par le chargé de sécurité. Vide : le nombre seul s\'affiche.') + '</small></section>' +
      T.SEUILS.map(function (g) { return '<section><h3>' + g.titre + '</h3>' + g.lignes.map(function (l) { var h = l[2] === 'heure'; return '<p><label>' + l[1] + (h ? champHeure('data-seuil="' + l[0] + '" data-heure', s[l[0]]) : '<input type="number" inputmode="numeric" min="0" max="180" data-seuil="' + l[0] + '" value="' + esc(s[l[0]]) + '">' + l[2]) + '</label><small>' + l[3] + '</small></p>'; }).join('') + (g.suite ? '<small>' + g.suite + '</small>' : '') + '</section>'; }).join('') + '</div>';
  }

  // Les commandes de l'exercice, et son bilan
  function reglette(e, t) {
    var z = $('.or-ex'), x = E.ex; z.hidden = !x; if (!x) { poser(z, ''); return; }
    if (!$('.or-ex-barre', z)) poser(z, '<div class="or-ex-barre"><button type="button" class="or-b1" data-rg="jouer"></button><button type="button" data-rg="vitesse"></button><input type="range" min="0" max="1020" step="1" aria-label="Heure de l\'exercice"><output></output><button type="button" data-rg="fin-exercice">Revenir au réel</button></div><div class="or-bilan"></div>');
    texte($('[data-rg="jouer"]', z), x.fini ? 'Rejouer' : x.joue ? 'Pause' : 'Jouer'); texte($('[data-rg="vitesse"]', z), 'Vitesse ' + x.vitesse); var r = $('input', z); if (document.activeElement !== r || x.joue) r.value = Math.round((x.t - S.DEBUT) / MIN); r.style.setProperty('--p', (r.value / 10.2).toFixed(1) + '%'); texte($('output', z), M.heure(x.t));
    if (x.fini && !x.bilan) { var b = M.bilan(donneesBilan(x), S.DEBUT, S.FIN - MIN, S.SEUILS), d = b.delai == null ? '' : Math.round(b.delai / MIN * 10) / 10; x.bilan = '<h2>Bilan de l\'exercice</h2><dl><div><dt>Alertes</dt><dd>' + b.alertes + '</dd></div><div><dt>Passées au rouge</dt><dd>' + b.rouges + '</dd></div><div><dt>Prises en charge en</dt><dd>' + String(d).replace('.', ',') + ' min en moyenne</dd></div><div><dt>Le moment le plus chargé</dt><dd>' + M.heure(b.pic.t) + '</dd></div></dl>'; }
    poser($('.or-bilan', z), x.fini ? x.bilan : '');
  }
  function donneesBilan(x) { return donneesExercice(x, S.FIN); }

  // ================================================================== Le papier : l'état à une heure, noir sur blanc
  CADRES.papier = {
    html: function () { return '<div class="pa-outils"><a href="/regie">Régie</a><button type="button" data-rg="imprimer">Imprimer</button></div><div class="pa-page"></div>'; },
    maj: function (e, t) {
      if (E.papierFige && !E.ex) return; E.papierFige = true;
      var P = e.postes.filter(function (p) { return !p.fini && p.debut < t + 180 * MIN; }), C = e.conduite.filter(function (c) { return c.enCours || c.debut >= t; }).slice(0, 12);
      poser($('.pa-page'), '<header><h1>Régie, l\'état de ' + M.heure(t) + '</h1><p>' + (E.ex ? 'Exercice' : ({ vendredi: 'Vendredi 16 avril', samedi: 'Samedi 17 avril', dimanche: 'Dimanche 18 avril' })[e.jour]) + (e.perime ? ', dernier état lu à ' + M.heure(e.perime) : '') + '</p></header>' +
        '<p class="pa-etats">' + e.etats.map(function (s) { return '<span><b>' + s.nom + '</b> ' + esc([s.valeur, s.type ? (T.FICHES[s.type] || T.FICHES.autre).titre : s.detail].filter(Boolean).join(' ')) + '</span>'; }).join('') + '</p>' +
        '<h2>Postes à tenir jusqu\'à ' + M.heure(t + 180 * MIN) + '</h2><table><thead><tr><th>Heures</th><th>Canal</th><th>Poste</th><th>Qui</th></tr></thead><tbody>' + P.map(function (p) {
          var loin = !p.actif && p.debut - t > e.seuils.poste_avant * MIN, trou = loin ? Math.max(0, p.besoin - p.gens.filter(function (g) { return !g.absent; }).length) : p.manque;      // plus tard : seules les places sans personne manquent
          return '<tr><td>' + M.heure(p.debut) + ' à ' + finA(p.fin) + '</td><td>' + p.canal + '</td><td>' + esc(p.nom) + '</td><td>' + p.gens.map(function (g) { var nom = esc(g.nom).replace(/ /g, '\u00a0'); return g.la || (loin && !g.absent) ? nom : '<i>' + nom + ', pas là</i>'; }).join(', ') + (trou ? '<b>' + (loin ? trou + ' ' + M.pluriel(trou, 'place vide', 'places vides') : 'manque ' + trou) + '</b>' : '') + '</td></tr>'; }).join('') + '</tbody></table>' +
        '<div class="pa-deux"><section><h2>La suite</h2><table><tbody>' + C.map(function (c) { return '<tr><td>' + M.heure(c.debut) + '</td><td>' + esc(c.titre) + '</td></tr>'; }).join('') + '</tbody></table></section><section><h2>Ouvert</h2>' + (e.alertes.length ? '<ul>' + e.alertes.map(function (a) { return '<li><b>' + esc(titreAlerte(a)) + '</b>, ' + esc(a.ou) + (a.prise ? ' (' + esc(a.prise.qui) + ')' : '') + '</li>'; }).join('') + '</ul>' : '<p>Rien.</p>') +
        '<h2>Urgences</h2><p class="pa-urg">' + T.URGENCES.map(function (u) { return '<span><b>' + u[0] + '</b> ' + u[1] + '</span>'; }).join('') + '</p><h2>Canaux</h2><p class="pa-urg">' + canauxEnClair(e).map(function (u) { return '<span><b>' + u[0] + '</b> ' + esc(u[1]) + '</span>'; }).join('') + '</p></section></div>');
    }
  };

  // ================================================================== Le compteur de la porte : deux gros boutons, qui comptent même sans réseau
  // Les totaux restent sur le téléphone. La base reçoit des totaux, jamais des « + 1 » : une ligne par tranche de 5 minutes, renvoyée
  // sans risque de doublon. Deux téléphones comptent chacun pour soi, la régie additionne.
  var PORTES = [['site', 'Porte de sortie'], ['hall_a', 'Entrée du Hall A'], ['hall_b', 'Entrée du Hall B']];
  function porte() {
    var p = E.ex ? E.ex.porte : lire1(CLE_PORTE, null), j = new Date(vue().t - 5 * M.HEURE).toISOString().slice(0, 10);
    if (!p || p.jour !== j) p = { jour: j, appareil: 'porte-' + uuid().slice(0, 8), lieu: p ? p.lieu : 'site', totaux: {}, creneaux: {}, attente: {}, faits: [], reste: 0, envoye: null };
    return p;
  }
  function garderPorte(p) { if (E.ex) E.ex.porte = p; else garder1(CLE_PORTE, p); }
  function passer(sens, n) {
    var p = porte(), t = vue().t, T1 = p.totaux[p.lieu] = p.totaux[p.lieu] || { e: 0, s: 0 }, c = Math.floor(t / (5 * MIN)), k = p.creneaux[p.lieu];
    if (n < 0 && T1[sens] < 1) return; T1[sens] += n; if (n > 0) p.faits = p.faits.concat([[p.lieu, sens]]).slice(-60);
    if (!k || k.c !== c) k = p.creneaux[p.lieu] = { c: c, id: uuid() };
    var l = { id: k.id, le: iso(t), lieu: p.lieu, entrees: T1.e, sorties: T1.s, source: 'compteur', appareil: p.appareil };
    if (E.ex) { l.id = uuid(); garderPorte(p); return faire([{ table: 'regie_comptes', op: 'ajout', ligne: l }]); }
    p.attente[k.id] = l; p.reste++; garderPorte(p); if (n > 0 && navigator.vibrate) navigator.vibrate(12); rendre();
  }
  async function envoyerPorte() {
    if (E.ecran !== 'compteur' || E.ex || E.envoi) return; var p = porte(), L = Object.keys(p.attente).map(function (k) { return p.attente[k]; }).sort(function (a, b) { return a.le < b.le ? -1 : 1; }), n = p.reste, c = client(); if (!L.length || !c) return;
    E.envoi = true; var r; try { r = await c.from('regie_comptes').upsert(L); } catch (e) { r = { error: e }; } E.envoi = false; if (!E.ouvert) return;
    E.refus = r.error && r.error.code ? (ABSENT[r.error.code] ? 'La base n\'attend pas encore ce compteur : tout reste sur ce téléphone.' : 'La base a refusé l\'envoi. Préviens la régie.') : ''; E.enLigne = !r.error;
    if (!r.error) { p = porte(); L.forEach(function (l) { var a = p.attente[l.id]; if (a && a.le === l.le) delete p.attente[l.id]; }); p.reste = Math.max(0, p.reste - n); p.envoye = vue().t; garderPorte(p); }
    rendre();
  }
  CADRES.compteur = {
    html: function () {
      return bandeEx() + '<header class="co-tete"><select aria-label="Où comptes-tu ?">' + PORTES.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('') + '</select><p></p></header>' +
        '<div class="co-deux"><button type="button" class="co-e" data-co="e"><b>Entre</b><span></span></button><button type="button" class="co-s" data-co="s"><b>Sort</b><span></span></button></div>' +
        '<footer class="co-pied"><p role="status"></p><button type="button" data-rg="co-annuler">Annuler</button></footer>';
    },
    maj: function (e, t) {
      var p = porte(), T1 = p.totaux[p.lieu] || { e: 0, s: 0 }, r = e.releve, x = E.ex && p.lieu === 'site' ? { e: r.retours, s: r.sorties } : T1, s = $('.co-tete select'); if (document.activeElement !== s) s.value = p.lieu;
      texte($('.co-tete p'), M.heure(t)); texte($('.co-e span'), M.nombre(x.e)); texte($('.co-s span'), M.nombre(x.s)); $('[data-rg="co-annuler"]').disabled = !p.faits.length;
      texte($('.co-pied p'), E.ex ? '' : E.refus ? E.refus : p.reste && !E.enLigne ? 'Pas de réseau : ' + p.reste + ' à envoyer' : p.envoye ? 'Dernier envoi : ' + M.heure(p.envoye) : '');
    }
  };
  function toucher(ev) { var b = ev.target.closest('[data-co]'); if (!b || (ev.type === 'pointerdown' && ev.button > 0) || (ev.type === 'click' && ev.detail)) return; ev.preventDefault(); passer(b.dataset.co, 1); }      // au doigt dès l'appui, les deux pouces à la fois ; au clavier par le clic

  // ================================================================== Les clics et le clavier
  function alerteDe(b) { var z = b.closest('[data-cle]'), c = z && z.dataset.cle; return E.dernier.alertes.filter(function (a) { return a.cle === c; })[0]; }
  async function ouvrirEcran(k) {
    var u = '/regie/' + k + (E.ex && E.ex.fige ? '?exercice&t=' + M.horloge(E.ex.t) : ''), o = '', pose = false;
    if (k === 'papier') { window.open(u + (E.ex && !E.ex.fige ? '?exercice&t=' + M.horloge(E.ex.t) : ''), 'flore-regie-papier'); return; }
    try {
      if (window.getScreenDetails && navigator.permissions) {
        var p = await navigator.permissions.query({ name: 'window-management' });
        if (p.state === 'granted') { var d = await getScreenDetails(), A = d.screens.filter(function (s) { return s !== d.currentScreen; }), s = A[k === 'temps' ? 0 : 1] || A[0]; if (s) { o = 'popup,left=' + s.availLeft + ',top=' + s.availTop + ',width=' + s.availWidth + ',height=' + s.availHeight; pose = true; } }
      }
    } catch (e) { /* pas de placement : la fenêtre s'ouvre ici */ }
    window.open(u, 'flore-regie-' + k, o || 'popup,width=1280,height=720');
    if (!pose) dit('Glisse la fenêtre sur le bon écran, puis touche F pour le plein écran.');
  }
  function pleinEcran() { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () { /* refusé : rien à faire */ }); }
  function noter(type, lieu) {
    var z = $('.or-texte'), x = z ? z.value.trim() : ''; E.note = null; if (z) z.blur();
    faire([ligne('incident', { type: type, lieu: lieu, texte: x })]);
  }
  var ACTES = {
    plein: pleinEcran, imprimer: function () { window.print(); },
    prendre: function (b) { var a = alerteDe(b); if (a) prendre(a); }, regler: function (b) { var a = alerteDe(b); if (a) regler(a); },
    renfort: function (b) { var a = alerteDe(b); E.renfort = a && E.renfort !== a.cle ? a.cle : null; rendre(); },
    envoyer: function (b) { var a = alerteDe(b); E.renfort = null; if (a) renforcer(a, b.dataset.p); },
    type: function (b) { E.note = { i: Number(b.dataset.i) }; rendre(); var f = $('.or-lieux button, .or-minutes button'); if (f) f.focus({ preventScroll: true }); },
    'note-fermer': function () { E.note = null; rendre(); },
    lieu: function (b) { noter(T.NOTER[E.note.i].type, b.dataset.l); },
    minutes: function (b) { E.note = null; faire([ligne('file', { valeur: Number(b.dataset.m), lieu: 'portail' })]); },
    absent: function (b) { E.note = null; faire([ligne('absent', { poste_id: b.dataset.p })]); },
    etat: function (b) { versEtat(Number(b.dataset.i), true); },
    tiroir: function (b) { ouvrirTiroir(b.dataset.t); }, 'tiroir-fermer': function () { E.panneau = ''; rendre(); },
    fiche: function (b) { if (modele()) FLORE_EQUIPE.fiche(b.dataset.q); },
    presence: function (b) {
      var p = E.dernier.postes.filter(function (x) { return x.id === b.dataset.p; })[0], g = p && p.gens.filter(function (x) { return x.personne === b.dataset.q; })[0]; if (!g) return;
      if (g.renfort) return faire([ligne('renfort_fin', { poste_id: p.id, personne_id: g.personne })]);
      if (g.la) return faire([ligne('absent', { poste_id: p.id, personne_id: g.personne })]);
      if (g.arrive) return faire([ligne('present', { poste_id: p.id, personne_id: g.personne })]);
      var D = E.dernier.D, a = (D.accreditations || []).filter(function (x) { return x.source === 'equipes' && x.source_id === g.personne && !x.retiree_le; }).map(function (x) { return x.id; }), ids = {}; E.dernier.postes.forEach(function (x) { ids[x.id] = 1; });
      arrivee(a, true, (D.affectations || []).filter(function (x) { return x.personne_id === g.personne && ids[x.poste_id] && !x.arrive_le; }).map(function (x) { return x.id; }));
    },
    exposant: function (b) { var x = E.dernier.exposants.filter(function (y) { return y.cle === b.dataset.x; })[0]; if (x) arrivee(x.arrive != null ? x.ids : x.ids.slice(0, 1), x.arrive == null); },
    fait: function (b) {
      var c = E.dernier.conduite.filter(function (x) { return x.id === b.dataset.c; })[0]; if (!c) return;
      faire([{ table: 'regie_conduite', op: 'valeurs', ids: [c.id], valeurs: { fait_le: c.fait ? null : new Date(vue().t).toISOString() } }].concat(c.fait ? [] : [ligne('note', { texte: c.titre + (c.genre === 'scene' ? ' a commencé' : ' : fait') })]));
    },
    decaler: function (b) {
      var m = Number(b.dataset.m), L = E.dernier.conduite, c = L.filter(function (x) { return x.id === b.dataset.c; })[0], le = new Date(vue().t).toISOString(); if (!c) return;
      faire(L.filter(function (x) { return x.genre === 'scene' && !x.fait && x.prevu >= c.prevu; }).map(function (x) { return { table: 'regie_conduite', op: 'valeurs', ids: [x.id], valeurs: { decalage: x.decalage + m, decale_le: le } }; }).concat([ligne('decale', { valeur: m, cible: c.id })]));
    },
    modifier: function () { if (document.activeElement) document.activeElement.blur(); E.modif = !E.modif; E.brouillon = null; rendre(); },
    'type-journee': function () {
      faire(S.fabriquer().regie_conduite.filter(function (c) { return ['public', 'exposants', 'equipe', 'technique'].indexOf(c.genre) >= 0; }).map(function (c) { return { table: 'regie_conduite', op: 'ajout', ligne: { id: uuid(), jour: 'samedi', debut: c.debut, fin: c.fin, titre: c.titre, genre: c.genre, lieu: c.lieu, decalage: 0 } }; }));
    },
    'ligne-ajout': function () {
      var B = E.brouillon || {}, z = $('.ti-ajout'), d0 = lireHeure(B.debut), f0 = lireHeure(B.fin); if (!d0) return $('[name="debut"]', z).focus(); if (B.fin && !f0) return $('[name="fin"]', z).focus(); if (!String(B.titre || '').trim()) return $('[name="titre"]', z).focus();
      var g = B.genre || 'equipe'; E.brouillon = { genre: g }; if (document.activeElement) document.activeElement.blur();
      faire([{ table: 'regie_conduite', op: 'ajout', ligne: { id: uuid(), jour: E.dernier.jour, debut: d0, fin: f0, titre: B.titre.trim(), genre: g, lieu: { scene: 'scene', causeries: 'causeries', public: 'entree' }[g] || null, decalage: 0 } }]); var d = $('[name="debut"]'); if (d) d.focus();
    },
    'ligne-retrait': function (b) { if (document.activeElement && document.activeElement !== b) document.activeElement.blur(); faire([{ table: 'regie_conduite', op: 'retrait', ids: [b.dataset.c] }]); },
    releve: function () {
      var f = $('.or-releve'), i = $('[name="n"]', f), h = $('[name="h"]', f), n = parseInt(i.value.replace(/\D/g, ''), 10), t = vue().t, der = E.dernier.releve, hh = lireHeure(h.value), le = hh ? Math.min(t, M.instant(E.dernier.jour, hh)) : t; if (!(n >= 0)) return i.focus(); if (h.value.trim() && !hh) return h.focus();
      if (der.entrees != null && n < der.entrees && E.moinsVu !== n) { E.moinsVu = n; return dit('C\'est moins qu\'à ' + M.heure(der.t) + ' (' + M.nombre(der.entrees) + '). Si le chiffre est juste, touche encore Noter.', 'erreur'); }
      E.moinsVu = null; i.value = ''; delete h.dataset.mien; i.blur(); faire([{ table: 'regie_comptes', op: 'ajout', ligne: { id: uuid(), le: iso(le), lieu: 'site', entrees: n, sorties: 0, source: 'weezevent_main' } }]);
    },
    compter: function (b) { var i = $('[data-hall="' + b.dataset.h + '"]'), n = parseInt(i.value, 10); if (!(n >= 0)) return i.focus(); i.value = ''; i.blur(); faire([{ table: 'regie_comptes', op: 'ajout', ligne: { id: uuid(), le: new Date(vue().t).toISOString(), lieu: b.dataset.h, entrees: n, sorties: 0, source: 'manuel' } }]); },
    seuils: async function () {
      if (E.ex) return dit('Exercice : rien n\'est enregistré.');
      var s = { limites: {} }; $$('[data-seuil]').forEach(function (i) { var v = i.hasAttribute('data-heure') ? lireHeure(i.value) : i.value === '' ? null : Number(i.value); if (v != null) s[i.dataset.seuil] = v; }); $$('[data-limite]').forEach(function (i) { s.limites[i.dataset.limite] = Number(i.value) || null; });
      E.seuils = s; garder1(CLE_SEUILS, s); if (document.activeElement) document.activeElement.blur(); rendre();
      var c = client(), r = { error: {} }; try { if (c) r = await c.rpc('regie_seuils_regler', { p_seuils: s }); } catch (x) { r = { error: x }; }
      dit(r.error ? 'Seuils gardés sur cet ordinateur seulement.' : 'Seuils enregistrés pour tous les écrans.');
    },
    ouvrir: function (b) { ouvrirEcran(b.dataset.e); },
    rejouer: function () { if (!E.ex && M.jourDe(maintenant()) === 'samedi' && !window.confirm('C\'est le jour J : l\'exercice cache le réel sur les trois écrans. Lancer quand même ?')) return; lancerExercice(S.DEBUT); },
    jouer: function () { var x = E.ex; if (x.fini) return lancerExercice(S.DEBUT); x.joue = !x.joue; x.fige = false; x.avant = Date.now(); annoncer(true); rendre(); },
    vitesse: function () { E.ex.vitesse = E.ex.vitesse >= 4 ? 1 : E.ex.vitesse * 2; rendre(); },
    'fin-exercice': function () { quitterExercice(); },
    'co-annuler': function () { var p = porte(), f = p.faits.pop(); if (!f) return; var l = p.lieu; p.lieu = f[0]; garderPorte(p); passer(f[1], -1); p = porte(); p.lieu = l; garderPorte(p); rendre(); }
  };
  function ouvrirTiroir(k) {
    E.panneau = E.panneau === k ? '' : k; rendre(); if (!E.panneau) return;
    var z = $('.or-tiroir'), c = $('.ti-conduite li:not(.fini)', z); z.scrollTop = 0; if (c) z.scrollTop = Math.max(0, c.getBoundingClientRect().top - z.getBoundingClientRect().top - z.clientHeight / 3);      // la conduite s'ouvre sur le moment présent
  }
  function versEtat(i, auClic) {
    var k = ['exposants', 'postes', 'conduite', 'public', ''][i], r = $('.or-releve');
    if (k === 'public' && !auClic && r && !r.hidden) { E.panneau = ''; rendre(); $('[name="n"]', r).focus(); return; }      // au clavier, le champ du relevé ; au clic, le tiroir Public
    if (k) return ouvrirTiroir(k);
    E.panneau = ''; rendre(); var c = $$('[data-cle^="incident"] button')[0]; if (c) c.focus(); else ACTES.type({ dataset: { i: 0 } });
  }
  function clic(ev) { var b = ev.target.closest('[data-rg]'); if (!b || !E.racine.contains(b)) return; var f = ACTES[b.dataset.rg]; if (f) { ev.preventDefault(); f(b, ev); } }
  function saisie(ev) {
    var i = ev.target; if (i.closest('.co-tete')) { var p = porte(); p.lieu = i.value; garderPorte(p); i.blur(); return rendre(); }
    if (i.type === 'range' && E.ex) { E.ex.t = S.DEBUT + Number(i.value) * MIN; E.ex.fini = false; E.ex.bilan = null; E.ex.gestes = E.ex.gestes.filter(function (g) { return g.le <= E.ex.t; }); E.ex.avant = Date.now(); annoncer(true); rendre(); }
    if (i.classList.contains('or-texte') && E.note) E.note.texte = i.value;
    if (i.name === 'h') i.dataset.mien = '1';
    if (i.closest('.ti-ajout')) { E.brouillon = E.brouillon || {}; E.brouillon[i.name] = i.value; }
  }
  function clavier(ev) {
    if (!E.ouvert || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    var c = document.activeElement, champ = c && /^(INPUT|TEXTAREA|SELECT)$/.test(c.tagName) && c.type !== 'range', k = ev.key, fait = true;
    if (document.querySelector('.ui-panneau:not([hidden]), .ui-dialogue-voile')) return;                   // une fiche est ouverte : le clavier est à elle
    if (k === 'Escape') { if (champ) c.blur(); if (E.note) E.note = null; else if (E.renfort) E.renfort = null; else if (E.panneau) E.panneau = ''; else fait = false; if (fait) rendre(); }
    else if (champ) return;
    else if ((k === 'f' || k === 'F') && E.ecran !== 'ordi') pleinEcran();
    else if (E.ecran !== 'ordi') return;
    else if (k === 'n' || k === 'N') { E.panneau = ''; E.note = null; rendre(); var b = $('.or-types button'); if (b) b.focus(); E.pret = Date.now(); }
    else if (/^[1-9]$/.test(k)) {
      if (E.note) { var L = $$('.or-lieux button')[Number(k) - 1]; if (L) L.click(); }
      else if (c && c.closest && c.closest('.or-types')) { if (T.NOTER[k - 1]) ACTES.type({ dataset: { i: k - 1 } }); }
      else if (Number(k) <= 5) versEtat(Number(k) - 1);
    }
    else if (k === ' ' && !(c && (c.tagName === 'BUTTON' || c.tagName === 'A') && E.racine.contains(c))) { var a = E.dernier && E.dernier.aFaire[0]; if (a) prendre(a); }
    else fait = false;
    if (fait) { ev.preventDefault(); ev.stopImmediatePropagation(); }
  }
  var bouge = null;
  function souris() { if (!E.racine) return; E.racine.classList.add('rg-bouge'); clearTimeout(bouge); bouge = setTimeout(function () { if (E.racine) E.racine.classList.remove('rg-bouge'); }, 2500); }

  // ================================================================== Ouvrir, quitter
  var veille = null;
  async function eveil() { try { if (navigator.wakeLock && document.visibilityState === 'visible') veille = await navigator.wakeLock.request('screen'); } catch (e) { veille = null; } }
  function retour() { relire(true); vider(); envoyerPorte(); }
  function visible() { if (document.visibilityState === 'visible' && E.ouvert) { eveil(); if (!E.ex) relire(true); } }
  function brancher() {
    E.bus = null; try { E.bus = new BroadcastChannel('flore-regie'); E.bus.onmessage = entendre; } catch (e) { E.bus = null; }
    window.addEventListener('keydown', clavier, true); window.addEventListener('online', retour); document.addEventListener('visibilitychange', visible);
    var c = client();
    if (c && c.channel) { E.canal = c.channel('qg-regie-' + E.moi); ['regie_conduite', 'regie_journal', 'regie_comptes', 'parametres'].forEach(function (t) { E.canal.on('postgres_changes', { event: '*', schema: 'public', table: t }, function () { relire(1); }); }); E.canal.subscribe(); }
    if (E.ecran !== 'compteur' && window.FLORE_EQUIPE && FLORE_EQUIPE.ecouter && c) E.desabonner = FLORE_EQUIPE.ecouter(function (m) { ['personnes', 'equipes', 'postes', 'affectations', 'accreditations'].forEach(function (k) { E.D[k] = m[k]; }); garderEtat(); rendre(); });
    E.minuteries = [setInterval(function () { if (!E.ex) rendre(); }, 1000), setInterval(avancer, 100), setInterval(function () { if (!E.ex) relire(1); }, 30000), setInterval(function () { if (!E.ex) relire(true); }, 120000), setInterval(function () { if (file().length) vider(); }, 10000), setInterval(envoyerPorte, 4000)];
    if (navigator.serviceWorker && window.isSecureContext && !window.FLORE_REGIE_SANS_SW) navigator.serviceWorker.register('/sw-regie.js', { scope: '/regie' }).catch(function () { /* sans lui, tout marche tant qu'il y a du réseau */ });
  }
  function debrancher() {
    E.minuteries.forEach(clearInterval); E.minuteries = []; window.removeEventListener('keydown', clavier, true); window.removeEventListener('online', retour); document.removeEventListener('visibilitychange', visible);
    if (E.bus) { E.bus.close(); E.bus = null; } if (E.canal && client()) try { client().removeChannel(E.canal); } catch (e) { /* déjà fermé */ } E.canal = null; if (E.desabonner) { E.desabonner(); E.desabonner = null; } if (veille) { try { veille.release(); } catch (e) { /* déjà rendu */ } veille = null; }
  }
  function ouvrir(reste, ctx) {
    var r = String(reste || ''), q = r.indexOf('?') >= 0 ? r.slice(r.indexOf('?')) : location.search, chemin = r.split('?')[0].replace(/\/+$/, ''), Q = new URLSearchParams(q);
    var ecran = { '': 'ordi', ordinateur: 'ordi', temps: 'temps', lieu: 'lieu', papier: 'papier', compteur: 'compteur' }[chemin] || 'ordi', zone = document.getElementById('vue') || document.body;
    if (E.ouvert) quitter();
    E.ouvert = true; E.ne = Date.now(); E.ecran = ecran; E.ctx = ctx || {}; E.vuNiveau = {}; E.papierFige = false; E.renfort = null;
    if (ecran !== 'compteur') { reprendreEtat(); E.gestes = file(); }
    document.body.classList.add('rg-plein'); document.body.classList.toggle('rg-papier-ouvert', ecran === 'papier');
    zone.innerHTML = '<div class="rg rg-' + ecran + '">' + CADRES[ecran].html() + '</div>'; E.racine = zone.querySelector('.rg');
    E.racine.addEventListener('click', clic); E.racine.addEventListener('input', saisie); E.racine.addEventListener('mousemove', souris); E.racine.addEventListener('change', saisie);
    if (ecran === 'compteur') { E.racine.addEventListener('pointerdown', toucher); E.racine.addEventListener('click', toucher); }
    document.title = { ordi: 'Régie', temps: 'Régie, le temps', lieu: 'Régie, le lieu', papier: 'Régie, sur papier', compteur: 'Régie, le compteur' }[ecran] + ' · FLORE';
    brancher(); if (ecran !== 'ordi' && ecran !== 'papier') eveil();
    if (Q.has('exercice')) {
      var h = Q.get('t'); if (h) lancerExercice(M.instant('samedi', h), true);
      else if (ecran === 'ordi' || ecran === 'papier') lancerExercice(S.DEBUT);
      else { E.ex = exercice(S.DEBUT); E.ex.attend = true; parler({ t: 'ex-qui' }); setTimeout(function () { if (E.ex && E.ex.attend) { E.ex.attend = false; E.ex.joue = true; E.ex.avant = Date.now(); } }, 700); }      // l'ordinateur mène ; sans lui, l'écran joue seul
    } else parler({ t: 'ex-qui' });
    rendre(); if (CADRES[ecran].pret) CADRES[ecran].pret();
    relire(true).then(function () { E.papierFige = false; rendre(); }); vider();
  }
  function quitter() {
    if (!E.ouvert) return; if (E.ex && E.ex.maitre && !E.ex.fige) parler({ t: 'ex', fin: true });
    debrancher(); document.body.classList.remove('rg-plein', 'rg-papier-ouvert'); var g = E; E = neuf(); if (g.racine && g.racine.parentNode) g.racine.parentNode.removeChild(g.racine);
  }
  // Compte fermé : rien ne reste de lui sur l'appareil, sauf les gestes pas encore partis.
  // Une base qui ne répond pas n'est pas une déconnexion : la session est toujours là, le dernier état aussi.
  function reinitialiser() { quitter(); if (!sessionGardee()) { garder1(CLE_ETAT, null); garder1(CLE_QUI, null); } }
  function sessionGardee() { try { return !!(localStorage.getItem('flore-admin-session') || sessionStorage.getItem('flore-admin-session')); } catch (e) { return false; } }

  window.QG_REGIE = { ouvrir: ouvrir, quitter: quitter, reinitialiser: reinitialiser };
})();
