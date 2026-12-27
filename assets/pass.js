// FLORE QG · Pass (rubriques « invitations » et « equipes ») : qui entre ? (26/12/2026, demande de Morgan)
// Un pass = une personne, une équipe, des horaires, des zones, un code. Le tour de cou à gauche fait avancer la personne ;
// à droite, on scanne (lecteur, caméra) ou on tape un nom. Un scan le jour J marque la personne sur place ET présente à ses postes.
// Vues : /pass, /pass/<code>, /p/<code> (adresse du QR), /pass/imprimer (feuilles A4 de quatre pass, recto puis verso).
(function () {
  'use strict';
  var Q = window.FLORE_EQUIPE, UI = window.FLORE_UI, PASS = window.FLORE_PASS, esc = Q.esc;
  var S = { ouverte: false, ctx: {}, code: '', liste: '', q: '', dit: null, stop: null, cordon: null, cam: null, imprimer: '', occupe: false };
  var TYPE = { artiste: 'Artiste', benevole: 'Bénévole', equipe: 'Équipe', exposant: 'Exposant' };

  // Deux droits : noter une arrivée (Invitations, ou l'outil Accueil) et préparer les pass (Équipe)
  function droit(r, cible) { var m = (window.QG && window.QG.moi) || {}; return !S.ctx.apercu && (!!S.ctx.admin || (m.acces || []).some(function (x) { return x.rubrique === r && x.niveau === 'ecriture' && (!x.cible || x.cible === cible); })); }
  function accueille() { return droit('invitations', 'accueil'); }
  function prepare() { return droit('equipes'); }
  function actives() { return Q.modele().accreditations.filter(function (a) { return !a.retiree_le; }); }
  function qui(a) { return a.source === 'equipes' ? Q.personne(a.source_id) : null; }
  function accNom(a) { var p = qui(a); return p ? Q.nom(p) : a.nom; }
  // Le pass d'un artiste ou d'un exposant : même carte, sans poste
  function passDe(a) {
    var p = qui(a); if (p) return Q.pass(p);
    var m = String(a.nom || '').split(' ');
    if (a.type === 'benevole' || a.type === 'equipe') return { prenom: m[0], nom: m.slice(1).join(' '), type: a.type, equipe: PASS.equipes.filter(function (k) { return PASS.equipe(k).nom === a.structure; })[0] || '', equipe_nom: a.structure || '', poste: 'Son poste s’affiche au scan', services: [], zones: a.zones || [], code: PASS.code(a.id), statut: Q.arrive(a) ? 'sur_place' : '', arrive: Q.arrive(a) ? Q.heureDe(a.arrive_le) : '' };
    return { prenom: a.type === 'artiste' ? a.nom : m[0], nom: a.type === 'artiste' ? '' : m.slice(1).join(' '), type: a.type, equipe_nom: a.type === 'exposant' ? a.structure || 'Exposant' : 'Artistes', equipe: a.type === 'artiste' ? 'scene' : 'exposants', poste: a.role && a.role !== 'Artiste' ? a.role : '', services: [], zones: a.zones && a.zones.length ? a.zones : ['public'], code: PASS.code(a.id), statut: a.arrive_le ? 'sur_place' : '', arrive: a.arrive_le ? Q.heureDe(a.arrive_le) : '' };
  }
  function etape(a) {
    var p = qui(a), j = Q.jourJ();
    if (p) { var s = Q.etape(p); return (s.cle === 'pointer' ? accueille() : s.cle === 'placer' || s.cle === 'imprimer' ? prepare() : true) ? s : { cle: s.cle, etat: s.etat, geste: '' }; }
    if (Q.arrive(a)) return { cle: 'present', etat: 'Sur place depuis ' + Q.heureDe(a.arrive_le), geste: '' };
    return j === 'vendredi' || j === 'samedi' ? { cle: 'pointer', etat: 'On l’attend', geste: accueille() ? 'Noter son arrivée' : '' } : { cle: 'pret', etat: TYPE[a.type] || '', geste: '' };
  }
  function attendu(a, j) { var p = qui(a); return !p ? j === 'samedi' || a.type === 'benevole' || a.type === 'equipe' : Q.postesDe(p).some(function (x) { return x.po.jour === j; }) || (p.type !== 'benevole' && !Q.postesDe(p).length && j === 'samedi'); }

  // ------------------------------------------------------------------ Les listes, selon le moment
  function listes() {
    var A = actives(), j = Q.jourJ(), jour = j === 'vendredi' || j === 'samedi', P = A.filter(function (a) { return qui(a); });
    var L = [];
    if (jour) L.push(['attendus', 'On les attend', A.filter(function (a) { return !Q.arrive(a) && attendu(a, j); })]);
    if (jour || j === 'apres') L.push(['la', jour ? 'Sur place' : 'Sont venus', A.filter(function (a) { return Q.arrive(a); })]);
    if (j !== 'apres') L.push(['imprimer', 'À imprimer', P.filter(function (a) { return Q.aImprimer(qui(a)); })]);
    if (j !== 'apres') L.push(['sans', 'Sans poste', P.filter(function (a) { return Q.etape(qui(a)).cle === 'placer' && qui(a).type === 'benevole'; })]);
    L.push(['tous', 'Tous les pass', A]);
    return L.filter(function (x) { return x[2].length; });
  }
  function triees(L) {
    var h = function (a) { var p = qui(a), P = p ? Q.postesDe(p) : [], j = Q.jourJ(); if (j === 'samedi') P = P.filter(function (x) { return x.po.jour === 'samedi'; }); return P[0] ? Q.plage(P[0].po)[0] : 9999; };
    return L.slice().sort(function (a, b) { return h(a) - h(b) || accNom(a).localeCompare(accNom(b), 'fr'); });
  }

  // ------------------------------------------------------------------ L'écran
  function squelette() {
    document.getElementById('vue').innerHTML = '<div id="ps" class="ps"><header class="eq-tete"><h1>Pass</h1></header><div class="ps-cadre"><section class="ps-gauche" aria-label="Le pass"><div id="ps-cordon"></div><div id="ps-geste"></div></section>' +
      '<section class="ps-droite"><form id="ps-form" class="ps-scan" autocomplete="off"><label for="ps-q">Scanne un pass ou tape un nom</label><div><input id="ps-q" class="eq-champ" type="text" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">' + (camPossible() ? '<button type="button" class="ui-btn" data-ps="camera">Caméra</button>' : '') + '</div></form>' +
      '<div id="ps-dit" aria-live="assertive"></div><div id="ps-cam"></div><div id="ps-liste"></div></section></div></div>';
    S.cordon = window.FLORE_CORDON.monter(document.getElementById('ps-cordon'), { tirer: tirer });
  }
  function rendre() {
    if (!S.ouverte || !Q.modele() || !document.getElementById('ps')) return;
    var A = S.code && Q.parCode(S.code), L = listes(), l = L.filter(function (x) { return x[0] === S.liste; })[0] || L[0];
    if (!A && !S.vide) { A = l ? triees(l[2])[0] : null; if (A) S.code = PASS.code(A.id); }
    document.getElementById('ps').classList.toggle('ps-vide', !A);
    if (A) {
      var s = etape(A), t = passDe(A), p = qui(A);
      S.cordon.montrer({ cle: A.id, recto: PASS.html(t), verso: PASS.html(t, { face: 'verso' }), nom: accNom(A), geste: s.geste });
      document.getElementById('ps-geste').innerHTML = '<p><b>' + esc(accNom(A)) + '</b> ' + esc(s.etat) + '</p>' + (s.geste ? '<button type="button" class="ui-btn ui-btn-principal ps-tirer" data-ps="tirer">' + esc(s.geste) + '</button>' : '') +
        (p && s.cle !== 'present' && s.cle !== 'pret' ? '<button type="button" class="eq-lien" data-ps="fiche">Ouvrir sa fiche</button>' : '') + (s.cle === 'present' && accueille() ? '<button type="button" class="eq-lien" data-ps="annuler">Annuler son arrivée</button>' : '') + '<small>Touche le pass pour voir le dos.' + (s.geste ? ' Tire dessus : c’est le même geste que le bouton.' : '') + '</small>';
    }
    listeHtml(L, l);
  }
  function listeHtml(L, l) {
    var z = document.getElementById('ps-liste'), q = Q.norm(S.q), R;
    if (q) R = triees(actives().filter(function (a) { var p = qui(a), e = p && Q.equipe(p.equipe_id); return Q.norm([accNom(a), a.structure, e && e.nom, p ? Q.postesDe(p).map(function (x) { return x.po.nom; }).join(' ') : ''].join(' ')).indexOf(q) >= 0; }));
    else R = l ? triees(l[2]) : [];
    z.innerHTML = (q ? '' : '<div class="pl-filtres" role="group" aria-label="Quels pass">' + L.map(function (x) { return '<button type="button" data-ps="liste" data-v="' + x[0] + '" aria-pressed="' + (x === l) + '">' + x[1] + ' <b>' + x[2].length + '</b></button>'; }).join('') + (l && l[0] === 'imprimer' && prepare() ? '<a class="ui-btn ui-btn-principal" href="#/pass/imprimer">Imprimer les ' + l[2].length + '</a>' : '') + '</div>') +
      (R.length ? '<ul class="eq-lignes">' + R.slice(0, 80).map(function (a) {
        var p = qui(a), e = p ? Q.equipe(p.equipe_id) : null, t = passDe(a), P = p ? Q.postesDe(p) : [], s = etape(a);
        return '<li><button type="button" data-ps="voir" data-c="' + PASS.code(a.id) + '"' + (PASS.code(a.id) === S.code ? ' aria-current="true"' : '') + '><i style="background:' + PASS.equipe(p ? (e && e.code) : t.equipe).couleur + '"></i><span class="eq-l-nom"><b>' + esc(accNom(a)) + '</b><small>' + esc(p ? Q.nomEquipe(e) : [TYPE[a.type], a.structure].filter(Boolean).join(', ')) + '</small></span><span class="eq-l-poste">' + P.map(function (x) { return '<span>' + esc(x.po.nom) + ' <small>' + esc(Q.quand(x.po, true)) + '</small></span>'; }).join('') + '</span><span class="eq-l-etat' + (s.cle === 'placer' ? ' eq-agir' : s.cle === 'present' ? ' eq-la' : '') + '">' + esc(s.cle === 'present' ? 'Depuis ' + Q.heureDe(a.arrive_le) : s.cle === 'pointer' || (!q && l && (l[0] === 'imprimer' || l[0] === 'sans')) ? '' : s.etat) + '</span></button></li>';
      }).join('') + '</ul>' : '<p class="eq-vide">' + (q ? 'Aucun pass ne correspond à « ' + esc(S.q) + ' ».' : 'Aucun pass pour l’instant.') + '</p>');
  }
  function dire(k, titre, texte, bouton) {
    S.dit = { k: k };
    var z = document.getElementById('ps-dit'); if (!z) return;
    z.innerHTML = '<div class="ps-dit ps-d-' + k + '"><b>' + esc(titre) + '</b>' + (texte ? '<span>' + [].concat(texte).filter(Boolean).map(esc).join('<br>') + '</span>' : '') + (bouton || '') + '</div>';
  }

  // ------------------------------------------------------------------ Scanner, tirer, pointer
  // « Régie générale / PC organisation » dit déjà son lieu : pas de répétition, pas de note entre parenthèses, et « PC » garde ses majuscules
  function ou(po) { var l = String(po.lieu || '').replace(/\s*\([^)]*\)/g, '').trim(), deja = Q.norm(po.nom).indexOf(Q.norm(l.split(',')[0])) >= 0; if (/^[A-ZÀ-Ý][a-zà-ÿ]/.test(l)) l = l.charAt(0).toLowerCase() + l.slice(1); return po.nom + (l && !deja ? ', ' + l : '') + ', ' + PASS.plage(po); }
  function dansCombien(p) { var j = Q.jourJ(); return Q.postesDe(p).filter(function (y) { return y.po.jour === j; }).map(function (y) { return ou(y.po); }).join(', puis ') || (Q.dirige(p) ? 'Dirige l’équipe ' + Q.nomEquipe(Q.equipe(p.equipe_id)) : ''); }
  // Une file d'attente à l'entrée : les pass passent l'un après l'autre, aucun n'est oublié ; le même code relu dans la foulée est ignoré
  var file = Promise.resolve(), vu = { code: '', t: 0 };
  function lu(code) {
    if (code === vu.code && Date.now() - vu.t < 2500) return file; vu = { code: code, t: Date.now() };
    return (file = file.then(function () { return examiner(code); }).catch(function (e) { dire('non', 'Ce pass n’a pas pu être lu.', Q.dit(e)); }));
  }
  async function examiner(code) {
    var a = Q.parCode(code), j = Q.jourJ();
    if (!a) { try { await Q.delai(Q.lire(), 4000); a = Q.parCode(code); } catch (e) { /* hors ligne : le dernier état sert */ } }
    if (!a) { inconnu(); return dire('non', 'Ce code n’existe pas.', 'Demande son nom et cherche-le ici.'); }
    S.vide = false; S.code = code; S.q = ''; var p = qui(a), nom = accNom(a);
    rendre();
    if (a.retiree_le || (p && p.statut !== 'accepte')) return dire('non', nom + ' n’est plus dans l’équipe.', 'Appelle la régie avant de laisser entrer.');
    if (Q.arrive(a)) return dire('deja', nom + ' est déjà sur place.', 'Depuis ' + Q.heureDe(a.arrive_le) + '. Ce pass a déjà servi.');
    if (!accueille()) return dire('info', 'Pass valide : ' + nom + '.', 'Ton compte peut voir ce pass, pas noter une arrivée.');
    if (!j || j === 'apres') return dire('info', 'Pass valide : ' + nom + '.', j ? 'Le festival est terminé.' : 'Le contrôle des pass ouvre le vendredi 16 avril.');
    if (p && !attendu(a, j)) return dire('deja', 'On n’attend pas ' + nom + ' aujourd’hui.', Q.postesDe(p).length ? 'Son poste : ' + Q.quand(Q.postesDe(p)[0].po) + '.' : 'Aucun poste pour l’instant.', '<button type="button" class="ui-btn" data-ps="quand-meme" data-c="' + code + '">Faire entrer quand même</button>');
    return arriver(a);
  }
  async function arriver(a) {
    if (!a) return; S.occupe = true;
    var p = qui(a), nom = p ? p.prenom : a.type === 'benevole' || a.type === 'equipe' ? String(a.nom).split(' ')[0] : a.nom;
    try { var r = await Q.pointer(a.id, true); dire('oui', 'Bienvenue, ' + nom + '.', [p ? dansCombien(p) : ((r && r.postes) || []).map(ou).join(', puis ') || a.structure || TYPE[a.type] || '', r && r.hors_ligne ? 'Internet est coupé : son arrivée est gardée ici et partira toute seule.' : ''], '<button type="button" class="ui-btn" data-ps="annuler" data-c="' + PASS.code(a.id) + '">Annuler</button>'); }
    catch (e) { dire('non', 'Arrivée non enregistrée.', Q.dit(e)); }
    S.occupe = false; rendre();
  }
  async function annuler(code) { var a = Q.parCode(code || S.code); if (!a) return; try { await Q.pointer(a.id, false); document.getElementById('ps-dit').innerHTML = ''; rendre(); Q.toast('Arrivée annulée pour ' + accNom(a) + '.'); } catch (e) { Q.toast(Q.dit(e), 'erreur'); } }
  function tirer() {
    var a = Q.parCode(S.code); if (!a) return;
    var s = etape(a), p = qui(a);
    if (s.cle === 'pointer') return arriver(a);
    if (p) return Q.avancer(p);
  }
  // Rien ne correspond : le pass d'avant s'efface, personne ne peut le prendre pour une réponse
  function inconnu() { S.vide = true; S.code = ''; rendre(); }
  function envoyer() {
    var i = document.getElementById('ps-q'), t = i.value.trim(), c = PASS.lireCode(t); if (!t) return;
    i.value = ''; if (c) return lu(c);
    document.getElementById('ps-dit').innerHTML = '';
    var R = actives().filter(function (a) { return Q.norm(accNom(a)).indexOf(Q.norm(t)) >= 0; });
    S.vide = false; S.q = R.length === 1 ? '' : t; if (R.length === 1) S.code = PASS.code(R[0].id); else i.value = t;
    if (!R.length) { inconnu(); i.select(); return dire('non', 'Aucun pass pour «\u00a0' + t + '\u00a0».', 'Vérifie le nom, ou appelle la régie avant de laisser entrer.'); }
    rendre();
  }

  // Caméra : seulement si le navigateur sait lire un QR. Sur iPhone, l'appareil photo ouvre l'adresse du QR (/p/<code>).
  function camPossible() { return !!(window.BarcodeDetector && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  async function camera() {
    if (S.cam) return fermerCam();
    var z = document.getElementById('ps-cam');
    try {
      var flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }), v = document.createElement('video'); v.playsInline = true; v.muted = true; v.srcObject = flux; z.appendChild(v); await v.play();
      var d = new window.BarcodeDetector({ formats: ['qr_code'] }), dernier = '', quand = 0;
      S.cam = { flux: flux, t: setInterval(async function () { try { var r = await d.detect(v), c = r[0] && PASS.lireCode(r[0].rawValue); if (c && (c !== dernier || Date.now() - quand > 4000)) { dernier = c; quand = Date.now(); lu(c); } } catch (e) { /* image pas prête */ } }, 250) };
    } catch (e) { dire('non', 'La caméra ne s’ouvre pas.', 'Autorise-la dans le navigateur, ou tape le nom.'); }
  }
  function fermerCam() { if (!S.cam) return; clearInterval(S.cam.t); S.cam.flux.getTracks().forEach(function (t) { t.stop(); }); S.cam = null; var z = document.getElementById('ps-cam'); if (z) z.innerHTML = ''; }

  // ------------------------------------------------------------------ Imprimer : A4, quatre pass, le dos se met en face (colonnes inversées)
  function feuilles(L) {
    var h = '', i, k; for (i = 0; i < L.length; i += 4) {
      var F = L.slice(i, i + 4), v = [F[1], F[0], F[3], F[2]], c = function (a, face) { return '<div class="ps-c">' + (a ? PASS.html(passDe(a), { face: face }) : '') + '</div>'; };
      h += '<section class="ps-a4">'; for (k = 0; k < 4; k++) h += c(F[k], 'recto'); h += '</section><section class="ps-a4">'; for (k = 0; k < 4; k++) h += c(v[k], 'verso'); h += '</section>';
    } return h;
  }
  function aFaire() { if (S.imprimer) { var a = Q.parCode(S.imprimer); return a ? [a] : []; } return triees(actives().filter(function (a) { return qui(a) && Q.aImprimer(qui(a)); })); }
  function vueImprimer() {
    var L = aFaire(), n = Math.ceil(L.length / 4);
    document.getElementById('vue').innerHTML = '<div id="ps" class="ps"><header class="eq-tete"><a class="eq-retour" href="#/pass">Pass</a><h1>Imprimer</h1></header>' + (L.length ? '<div class="ps-imp"><p><b>' + Q.pluriel(L.length, 'pass', 'pass') + ', ' + Q.pluriel(n, 'feuille') + ' A4</b> Recto verso, retourner sur le bord long. Papier épais de 200 g, puis couper au milieu : chaque pass entre dans un porte-badge A6.</p><button type="button" class="ui-btn ui-btn-principal" data-ps="lancer">Imprimer</button></div><div class="ps-apercu">' + feuilles(L.slice(0, 8)) + '</div>' + (L.length > 8 ? '<p class="eq-vide">Aperçu des deux premières feuilles. Les ' + Q.pluriel(n, 'feuille') + ' partent à l’impression.</p>' : '') : '<p class="eq-vide">Tous les pass sont imprimés. Un pass revient ici tout seul quand un poste change.</p>') + '</div>';
  }
  async function lancer(b) {
    var L = aFaire(), f = document.createElement('iframe'); f.className = 'ps-cadre-impression'; f.title = 'Impression des pass'; document.body.appendChild(f);
    var base = document.baseURI, d = f.contentDocument; d.open();
    d.write('<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Pass FLORE</title><base href="' + esc(base) + '"><link rel="stylesheet" href="assets/pass-dessin.css"><style>@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;background:#fff}.ps-a4{width:210mm;height:296.8mm;display:grid;grid-template:148.4mm 148.4mm/105mm 105mm;break-after:page;overflow:hidden}.ps-c .fp-carte{border-radius:0}</style></head><body>' + feuilles(L) + '</body></html>'); d.close();
    await new Promise(function (ok) { f.contentWindow.addEventListener('load', ok); setTimeout(ok, 2500); });
    try { if (d.fonts && d.fonts.ready) await d.fonts.ready; } catch (e) { /* police système */ }
    f.contentWindow.print();
    setTimeout(function () { f.remove(); }, 60000);
    if (await UI.confirmer(b, { texte: 'Les pass sont bien sortis ?', consequence: 'Ils quittent la liste « À imprimer ». Un pass y revient si un poste change.', ok: 'Oui, c’est imprimé' })) {
      try { await Q.imprimes(L.map(function (a) { return a.id; })); Q.toast(Q.pluriel(L.length, 'pass noté imprimé', 'pass notés imprimés') + '.'); Q.aller('/pass'); } catch (e) { Q.toast(Q.dit(e), 'erreur'); }
    }
  }

  function clic(ev) {
    var b = ev.target.closest('[data-ps]'); if (!b || !S.ouverte || !b.closest('#ps')) return;
    var k = b.dataset.ps;
    S.vide = false;
    if (k === 'voir') { S.code = b.dataset.c; S.dit = null; document.getElementById('ps-dit').innerHTML = ''; rendre(); if (window.innerWidth < 900) document.getElementById('ps-cordon').scrollIntoView({ block: 'start' }); }
    else if (k === 'liste') { S.liste = b.dataset.v; rendre(); }
    else if (k === 'tirer') S.cordon.tirer();
    else if (k === 'fiche') { var p = qui(Q.parCode(S.code)); if (p) Q.fiche(p.id); }
    else if (k === 'annuler') annuler(b.dataset.c);
    else if (k === 'quand-meme') arriver(Q.parCode(b.dataset.c));
    else if (k === 'camera') camera();
    else if (k === 'lancer') lancer(b);
  }
  var frappe = null;
  function saisie(ev) { if (ev.target.id !== 'ps-q' || !S.ouverte) return; clearTimeout(frappe); var t = ev.target; frappe = setTimeout(function () { if (PASS.lireCode(t.value)) return; S.q = t.value.trim().length > 1 ? t.value.trim() : ''; rendre(); }, 180); }
  // Un lecteur de codes tape très vite : la frappe va au champ même si on a cliqué ailleurs
  function clavier(ev) { var i = document.getElementById('ps-q'); if (!S.ouverte || !i || ev.metaKey || ev.ctrlKey || ev.altKey || ev.key.length !== 1 || ev.key === ' ') return; var a = document.activeElement; if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return; i.focus(); }

  var lie = false;
  async function ouvrir(reste, ctx, o) {
    var r = String(reste || '').split('?')[0].replace(/^\/|\/$/g, ''), M = r.split('/');
    S.ouverte = true; S.ctx = ctx || {}; S.dit = null; S.q = ''; fermerCam(); if (S.cordon) { S.cordon.detruire(); S.cordon = null; }
    if (!lie) { lie = true; document.addEventListener('click', clic); document.addEventListener('input', saisie); document.addEventListener('keydown', clavier); document.addEventListener('submit', function (ev) { if (ev.target.id === 'ps-form') { ev.preventDefault(); envoyer(); } }); }
    var imp = S.feuilles = M[0] === 'imprimer'; S.imprimer = imp ? PASS.lireCode(M[1] || '') : '';
    var code = imp ? '' : PASS.lireCode(M[0] || ''); if (code) S.code = code;
    if (!S.stop) S.stop = Q.ecouter(function () { if (S.ouverte && !S.occupe && !S.feuilles) rendre(); });
    if (!imp) squelette(); else document.getElementById('vue').innerHTML = '<div id="ps" class="ps"></div>';
    try { if (!Q.modele()) await Q.lire(); if (!S.ouverte) return; if (imp) return vueImprimer(); rendre(); if (o && o.id === 'p' && code) lu(code); Q.lire().then(rendre).catch(function () { /* dernier état gardé */ }); }
    catch (e) { var z = document.getElementById('ps'); if (z && UI.erreurBloc) UI.erreurBloc(z, { texte: 'Impossible de lire les pass.', reessayer: function () { ouvrir(reste, ctx, o); } }); return; }
    var i = document.getElementById('ps-q'); if (i && window.innerWidth >= 900) i.focus();
  }
  window.QG_PASS = {
    ouvrir: ouvrir,
    quitter: function () { S.ouverte = false; fermerCam(); if (S.stop) { S.stop(); S.stop = null; } if (S.cordon) { S.cordon.detruire(); S.cordon = null; } },
    reinitialiser: function () { S.code = ''; S.liste = ''; S.q = ''; }
  };
})();
