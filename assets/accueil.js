// FLORE 2027 · Dashboard · Invitations, mode accueil (tablette ou téléphone tenu à l'accueil le jour J)
// Une seule liste pour pointer : les invitations (table invites : grand public, partenaire, média) et les accréditations
// (table accreditations : artiste, bénévole, équipe ou prestataire, exposant). Décision de Morgan du 10/12/2026.
// Le pointage est rangé dans les tables (migration 20261211004000_invitations_accreditations de flore-exposants) :
// invites.arrives (0 à places), present_le (première arrivée), arrivees (historique court [{ n, le }]) ;
// accreditations.arrive_le. À chaque pointage, les zones autorisées s'affichent en grand, à la couleur de chaque zone
// (table zones, dessinées dans ImplantCAD) : c'est le bracelet à remettre. La base décide des droits (rubrique invitations).
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var ZONES_INVITATION = ['public'];   // une invitation donne accès aux espaces ouverts au public
  // Heure de clôture de l'accueil : après elle, « pas encore arrivés » devient « no-show ». Décision du 10/12/2026 : à la fermeture des portes, 22 h.
  var CLOTURE = '2027-04-17T22:00:00+02:00';
  // Historique des arrivées gardé court : au-delà, les deux plus anciennes sont fusionnées (le total ne change pas)
  var HISTORIQUE_MAX = 20;
  // Au-delà de ce reste, le choix du nombre passe par un compteur plutôt que par un bouton par nombre
  var BOUTONS_MAX = 20;

  // Catégories affichées (ordre des onglets) : les trois invitations, puis les quatre accréditations
  var CATS = [
    { id: 'grand_public', titre: 'Grand public', onglet: 'Grand public', toujours: true, inv: true },
    { id: 'partenaire', titre: 'Partenaire', onglet: 'Partenaires', toujours: true, inv: true },
    { id: 'media', titre: 'Média', onglet: 'Médias', inv: true },
    { id: 'artiste', titre: 'Artiste', onglet: 'Artistes' },
    { id: 'benevole', titre: 'Bénévole', onglet: 'Bénévoles' },
    { id: 'equipe', titre: 'Équipe', onglet: 'Équipe' },
    { id: 'exposant', titre: 'Exposant', onglet: 'Exposants' }
  ];
  var CAT = {}; CATS.forEach(function (c) { CAT[c.id] = c; });

  var S = null; // état de la vue ouverte

  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(niveau) {
    var m = moi();
    if (m.admin) return true;
    return (m.acces || []).some(function (a) { return a.rubrique === 'invitations' && !a.cible && (a.niveau === 'ecriture' || niveau !== 'ecriture'); });
  }
  function visible() { return !!api && peut('lecture'); }
  function toast(t) { if (window.QG && window.QG.toast) window.QG.toast(t); }

  // ------------------------------------------------------------------ Outils
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae').toLowerCase(); }
  function places(i) { var n = parseInt(i.places, 10); return n > 0 ? n : 1; }
  function heure(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.getHours() + '\u00a0h\u00a0' + String(d.getMinutes()).padStart(2, '0'); }
  function fmt(n) { return new Intl.NumberFormat('fr-FR').format(n); }
  function accorde(n, un, plusieurs) { return n > 1 ? plusieurs : un; }
  // Une ligne = une invitation (k « i », plusieurs places possibles) ou une accréditation (k « a », une personne)
  function estAcc(i) { return i.k === 'a'; }
  // Personnes arrivées (0 à places)
  function arrives(i) {
    if (estAcc(i)) return i.arrive_le ? 1 : 0;
    var n = Number(i.arrives);
    return isFinite(n) ? Math.max(0, Math.min(places(i), Math.floor(n))) : 0;
  }
  function restants(i) { return places(i) - arrives(i); }
  // Liste des arrivées { n, le }
  function historique(i) {
    if (estAcc(i)) return i.arrive_le ? [{ n: 1, le: i.arrive_le }] : [];
    var h = Array.isArray(i.arrivees) ? i.arrivees.filter(function (a) { return a && a.n > 0 && a.le; }) : [];
    if (!h.length && arrives(i) > 0) h = [{ n: arrives(i), le: i.present_le || null }];
    return h.map(function (a) { return { n: Math.floor(a.n), le: a.le }; });
  }
  // Personnes nommées d'une invitation (ligne « Personnes : … » de la note, règle commune dans invitations.js)
  function personnesDe(i) { return !estAcc(i) && window.FLORE_INV ? window.FLORE_INV.personnes(i) : null; }
  function autresNoms(i) { var P = personnesDe(i); return P ? P.noms.filter(function (n) { return norm(n) !== norm(i.nom); }) : []; }
  function zonesDe(i) { return estAcc(i) ? (i.zones || []) : ZONES_INVITATION; }
  function personnes(n) { return n + ' ' + accorde(n, 'personne', 'personnes'); }
  function categorie(i) { return CAT[i.type] ? i.type : estAcc(i) ? 'equipe' : 'grand_public'; }
  function structure(i) {
    if (estAcc(i)) return [i.structure, i.role].filter(Boolean).join(' · ');
    if (i.structure) return i.structure;
    var p = i.partenaire_id && S.partenaires[i.partenaire_id];
    return p ? p.nom : '';
  }
  function cloture() { return CLOTURE && Date.now() > new Date(CLOTURE).getTime(); }

  // Surligne la recherche dans un texte, sans tenir compte des accents ni des majuscules
  function surligner(txt, q) {
    txt = String(txt || '');
    if (!q) return esc(txt);
    var n = '', pos = [];
    for (var i = 0; i < txt.length; i++) { var c = norm(txt[i]); for (var k = 0; k < c.length; k++) { n += c[k]; pos.push(i); } }
    var p = n.indexOf(q);
    if (p < 0) return esc(txt);
    var a = pos[p], b = pos[p + q.length - 1] + 1;
    return esc(txt.slice(0, a)) + '<mark>' + esc(txt.slice(a, b)) + '</mark>' + esc(txt.slice(b));
  }

  var ICONES = {
    loupe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>',
    croix: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    moins: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
    coche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };

  // ------------------------------------------------------------------ Lecture
  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('invites').select('id,nom,structure,type,places,confirme,partenaire_id,note,arrives,arrivees,present_le,cree_le').order('nom'),
      c.from('accreditations').select('id,type,nom,structure,role,zones,arrive_le').is('retiree_le', null).order('nom'),
      c.rpc('invitations_partenaires'),
      window.FLORE_ZONES ? window.FLORE_ZONES.lire().catch(function () { return []; }) : Promise.resolve([])
    ]);
    if (r[0].error) throw r[0].error;
    var part = {};
    (r[2].error ? [] : r[2].data || []).forEach(function (p) { part[p.id] = p; });
    var L = (r[0].data || []).map(function (i) { return Object.assign({ k: 'i' }, i); })
      .concat((r[1].error ? [] : r[1].data || []).map(function (a) { return Object.assign({ k: 'a', places: 1 }, a); }));
    return { invites: L, partenaires: part };
  }

  async function actualiser() {
    if (!S) return;
    var n = ++S.lecture;
    try {
      var D = await lire();
      if (!S || n !== S.lecture) return;
      // Les écritures encore en route gardent leur valeur locale
      D.invites = D.invites.map(function (i) { return S.enCours[i.id] ? (trouver(i.id) || i) : i; });
      S.invites = D.invites;
      S.partenaires = D.partenaires;
      S.charge = true; S.erreur = false;
      rendre();
    } catch (e) {
      if (!S || n !== S.lecture) return;
      S.erreur = true;
      if (!S.charge) rendre(); else etatDirect();
    }
  }
  function relire() { if (!S) return; clearTimeout(S.minuterie); S.minuterie = setTimeout(actualiser, 300); }

  // ------------------------------------------------------------------ Écriture
  // Pointage écrit dans la table de la ligne (invites ou accreditations), affiché tout de suite
  async function ecrire(id, champs) {
    var i = trouver(id); if (!i) return false;
    var avant = {}; Object.keys(champs).forEach(function (k) { avant[k] = i[k]; });
    Object.assign(i, champs);
    S.enCours[id] = (S.enCours[id] || 0) + 1;
    rendre();
    try {
      var r = await api.client.from(estAcc(i) ? 'accreditations' : 'invites').update(champs).eq('id', id).select('id');
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw new Error('refus');
      return true;
    } catch (e) {
      if (S) { Object.assign(i, avant); rendre(); }
      toast('Enregistrement impossible pour l\'instant. Réessayez.');
      return false;
    } finally {
      if (S && S.enCours[id] && !--S.enCours[id]) delete S.enCours[id];
    }
  }

  // Arrivée de n personnes d'une invitation (bornée au reste)
  function arriver(id, n) {
    var i = trouver(id);
    if (!i || !S.ecriture) return;
    var p = places(i), deja = arrives(i);
    n = Math.min(p - deja, Math.max(1, parseInt(n, 10) || 1));
    if (n <= 0) return;
    var le = new Date().toISOString(), h = historique(i).concat({ n: n, le: le });
    while (h.length > HISTORIQUE_MAX) h.splice(0, 2, { n: h[0].n + h[1].n, le: h[0].le });
    S.juste = id; clearTimeout(S.minJuste); S.minJuste = setTimeout(function () { if (S) S.juste = null; }, 700);
    montrerDernier(i, n);
    ecrire(id, estAcc(i) ? { arrive_le: le } : { arrives: deja + n, present_le: i.present_le || le, arrivees: h });
  }

  // Dernier pointage : le nom et les zones autorisées en grand, à la couleur de chaque zone (le bracelet à remettre)
  function montrerDernier(i, n) {
    var el = document.getElementById('acc-dernier'); if (!el) return;
    var Zs = window.FLORE_ZONES;
    el.innerHTML = '<span class="acc-dernier-qui"><b>' + esc(i.nom) + '</b><small>' + esc(CAT[categorie(i)].titre) +
        (n > 1 ? ' · ' + personnes(n) : '') + ' · zones autorisées</small></span>' +
      '<span class="acc-dernier-z">' + (Zs ? Zs.puces(zonesDe(i), 'plein') : esc(zonesDe(i).join(', '))) + '</span>';
    el.hidden = false;
    clearTimeout(S.minDernier);
    S.minDernier = setTimeout(function () { if (S) el.hidden = true; }, 8000);
  }

  // Annule la dernière arrivée enregistrée (toute l'arrivée pour une invitation à une place)
  function annulerDerniere(id) {
    var i = trouver(id);
    if (!i || !S.ecriture) return;
    var p = places(i), deja = arrives(i), h = historique(i);
    if (!deja) return;
    var der = h.pop(), reste = h.length && der ? Math.max(0, deja - der.n) : 0;
    var champs = estAcc(i) ? { arrive_le: null } : reste ? { arrives: reste, present_le: h[0].le || i.present_le, arrivees: h } : { arrives: 0, present_le: null, arrivees: [] };
    var d = document.getElementById('acc-dernier'); if (d) d.hidden = true;
    ecrire(id, champs).then(function (ok) {
      if (!ok) return;
      toast(reste ? 'Dernière arrivée annulée : ' + i.nom + ' (' + reste + ' sur ' + p + ' ' + accorde(reste, 'arrivé', 'arrivés') + ')' : 'Arrivée annulée : ' + i.nom);
    });
  }

  // Grand public et média s'échangent ici ; une invitation partenaire se gère dans l'onglet Invitations (quota)
  async function changerCategorie(id, cat) {
    var i = trouver(id);
    if (!i || estAcc(i) || !S.ecriture || ['grand_public', 'media'].indexOf(cat) < 0 || i.type === cat) return;
    var ok = await ecrire(id, { type: cat });
    if (ok) toast(i.nom + ' : ' + CAT[cat].titre);
  }

  async function ajouter(v) {
    var le = new Date().toISOString();
    var ligne = { nom: v.nom, structure: v.categorie === 'partenaire' ? null : (v.structure || null), type: v.categorie, places: v.places, confirme: true,
      partenaire_id: v.categorie === 'partenaire' ? v.partenaire : null };
    // « Déjà arrivé » : toutes les places de l'invitation sont arrivées
    if (v.arrive) Object.assign(ligne, { arrives: v.places, present_le: le, arrivees: [{ n: v.places, le: le }] });
    var r = await api.client.from('invites').insert(ligne).select('id,nom,structure,type,places,confirme,partenaire_id,note,arrives,arrivees,present_le,cree_le');
    if (r.error || !r.data || !r.data[0] || !r.data[0].id) throw (r.error || new Error('ajout'));
    var i = Object.assign({ k: 'i' }, r.data[0]);
    if (S && !trouver(i.id)) S.invites.push(i);
    if (v.arrive) montrerDernier(i, places(i));
    return i;
  }

  function trouver(id) { return S && S.invites.find(function (x) { return x.id === id; }); }

  // ------------------------------------------------------------------ Affichage
  function squelette() {
    var plein = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    return '<div class="acc" id="acc">' +
      '<header class="acc-tete">' +
        '<img class="acc-logo" src="assets/logo-flore-blanc.png" alt="FLORE" width="74" height="32">' +
        '<div class="acc-titre"><h1>Accueil des invités</h1><span>Samedi 17 avril 2027 · Ainterexpo</span></div>' +
        '<span class="acc-direct" id="acc-direct" role="status"></span>' +
        '<span class="acc-heure" id="acc-heure"></span>' +
        '<div class="acc-tete-actions">' +
          (plein ? '<button type="button" class="acc-btn-tete" data-acc="plein">Plein écran</button>' : '') +
          '<a class="acc-btn-tete" href="#/invitations/liste">Quitter</a>' +
        '</div>' +
      '</header>' +
      '<section class="acc-chiffres" id="acc-chiffres" aria-live="polite"></section>' +
      '<div class="acc-barre-outils">' +
        '<label class="acc-recherche">' + ICONES.loupe +
          '<span class="sr">Rechercher un invité</span>' +
          '<input type="search" id="acc-q" placeholder="' + (matchMedia('(max-width: 640px)').matches ? 'Nom ou structure' : 'Rechercher un nom ou une structure') + '" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
          '<button type="button" class="acc-effacer" data-acc="effacer" aria-label="Effacer la recherche" hidden>' + ICONES.croix + '</button>' +
        '</label>' +
        (S.ecriture ? '<button type="button" class="acc-ajout" data-acc="ajouter">' + ICONES.plus + '<span>Ajouter un invité</span></button>' : '') +
      '</div>' +
      '<nav class="acc-onglets" id="acc-onglets" aria-label="Catégories"></nav>' +
      '<div class="acc-liste" id="acc-liste"><div class="acc-vide">Chargement de la liste…</div></div>' +
      '<button type="button" class="acc-dernier" id="acc-dernier" data-acc="dernier" aria-live="polite" hidden></button>' +
      '</div>' +
      '<dialog class="acc-feuille" id="acc-feuille"></dialog>';
  }

  function chiffres() {
    // Les chiffres comptent les personnes arrivées ; une invitation reste « en attente » tant que tout le monde n'est pas là
    var tot = 0, pres = 0, fiches = S.invites.length, fichesPres = 0, nAcc = S.invites.filter(estAcc).length;
    S.invites.forEach(function (i) { var p = places(i), a = arrives(i); tot += p; pres += a; if (a >= p) fichesPres++; });
    var reste = tot - pres, clos = cloture();
    var part = tot ? Math.round(pres / tot * 1000) / 10 : 0;
    var el = document.getElementById('acc-chiffres');
    if (!el) return;
    el.innerHTML =
      '<div class="acc-cpt"><b>' + fmt(tot) + '</b><span>' + accorde(tot, 'personne attendue', 'personnes attendues') + '</span>' +
        '<small>' + fmt(fiches - nAcc) + ' ' + accorde(fiches - nAcc, 'invitation', 'invitations') + ', ' + fmt(nAcc) + ' ' + accorde(nAcc, 'accréditation', 'accréditations') + '</small></div>' +
      '<div class="acc-cpt acc-cpt-present"><b>' + fmt(pres) + '</b><span>' + accorde(pres, 'présent', 'présents') + '</span>' +
        '<div class="acc-jauge" role="img" aria-label="' + fmt(pres) + ' sur ' + fmt(tot) + '"><i style="width:' + part + '%"></i></div></div>' +
      '<div class="acc-cpt ' + (clos ? 'acc-cpt-noshow' : 'acc-cpt-attente') + '"><b>' + fmt(reste) + '</b><span>' +
        (clos ? 'no-show' : 'pas encore ' + accorde(reste, 'arrivé', 'arrivés')) + '</span>' +
        '<small>' + (clos ? 'accueil clos' : fmt(fiches - fichesPres) + ' ' + accorde(fiches - fichesPres, 'ligne', 'lignes') + ' en attente') + '</small></div>';
  }

  function onglets() {
    var el = document.getElementById('acc-onglets');
    if (!el) return;
    var par = {};
    S.invites.forEach(function (i) {
      var c = categorie(i); par[c] = par[c] || { t: 0, p: 0 };
      par[c].t += places(i); par[c].p += arrives(i);
    });
    var tous = { t: 0, p: 0 };
    Object.keys(par).forEach(function (k) { tous.t += par[k].t; tous.p += par[k].p; });
    var liste = [{ id: 'tous', onglet: 'Tous', n: tous }].concat(CATS.filter(function (c) { return c.toujours || par[c.id]; })
      .map(function (c) { return { id: c.id, onglet: c.onglet, n: par[c.id] || { t: 0, p: 0 } }; }));
    if (!liste.some(function (o) { return o.id === S.filtre; })) S.filtre = 'tous';
    el.innerHTML = liste.map(function (o) {
      var actif = o.id === S.filtre;
      return '<button type="button" class="acc-onglet' + (o.id !== 'tous' ? ' cat-' + o.id : '') + '" data-acc="filtre" data-f="' + o.id + '" aria-pressed="' + actif + '">' +
        '<span>' + esc(o.onglet) + '</span><small class="mono">' + fmt(o.n.p) + '/' + fmt(o.n.t) + '</small></button>';
    }).join('');
  }

  // Sous le nom : les autres personnes de l'invitation (« avec Camille Martin ») et les places pas encore nommées
  function lignePersonnes(i, q) {
    var P = personnesDe(i); if (!P) return '';
    var autres = autresNoms(i), h = '';
    if (autres.length) h += '<span class="acc-avec">' + (P.titulaire ? 'avec ' : '') + autres.map(function (n) { return '<b>' + surligner(n, q) + '</b>'; }).join(', ') + '</span>';
    if (P.aNommer) h += '<span class="acc-anommer">' + (P.noms.length ? '+ ' + P.aNommer + ' sans nom' : P.aNommer + ' ' + accorde(P.aNommer, 'place sans nom', 'places sans nom')) + '</span>';
    return h ? '<span class="acc-pers">' + h + '</span>' : '';
  }

  function rangLigne(i, q) {
    var c = '<span class="acc-cat cat-' + categorie(i) + '">' + esc(CAT[categorie(i)].titre) + '</span>';
    if (S.ecriture && !estAcc(i) && i.type !== 'partenaire') c = '<button type="button" class="acc-cat cat-' + categorie(i) + '" data-acc="categorie" aria-label="Catégorie : ' + esc(CAT[categorie(i)].titre) + '. Modifier">' + esc(CAT[categorie(i)].titre) + '</button>';
    var st = structure(i), p = places(i), a = arrives(i), h = historique(i);
    var etat = !a ? '' : a >= p ? 'present' : 'partiel';
    var der = h.length ? h[h.length - 1].le : i.present_le;
    var quand = (h.length > 1 ? 'dernière arrivée à ' : 'à ') + heure(der);
    var detail = h.length > 1 ? ' title="' + esc('Arrivées : ' + h.map(function (x) { return x.n + ' à ' + heure(x.le); }).join(', ')) + '"' : '';
    var nouveau = S.juste === i.id ? ' nouveau' : '';
    // « Annuler la dernière arrivée » dès qu'une invitation a plusieurs places en partie arrivées, ou plusieurs arrivées
    var long = etat === 'partiel' || h.length > 1;
    var annuler = S.ecriture && etat ? '<button type="button" class="acc-annuler' + (long ? ' long' : '') + '" data-acc="annuler">' + (long ? 'Annuler la dernière arrivée' : 'Annuler') + '</button>' : '';
    var action, double = false;
    if (etat === 'present' && p === 1) {
      action = '<span class="acc-present' + nouveau + '">' + ICONES.coche + '<span>Présent ' + esc(quand) + '</span></span>' + annuler;
    } else if (etat === 'present') {
      action = '<span class="acc-present deux' + nouveau + '"' + detail + '>' + ICONES.coche + '<span><b>Tous présents</b><small>' + esc(quand) + '</small></span></span>';
      if (long) { action = '<div class="acc-action-ligne">' + action + '</div>' + annuler; double = true; } else action += annuler;
    } else if (etat === 'partiel') {
      action = '<div class="acc-action-ligne"><span class="acc-partiel' + nouveau + '"' + detail + '><b>' + a + ' sur ' + p + ' ' + accorde(a, 'arrivé', 'arrivés') + '</b><small>' + esc(quand) + '</small></span>' +
        (S.ecriture ? '<button type="button" class="acc-suite" data-acc="arrive" aria-label="Nouvelle arrivée, ' + esc(personnes(p - a)) + ' encore ' + accorde(p - a, 'attendue', 'attendues') + '">' + ICONES.plus + '<span>Arrivée</span></button>' : '') +
        '</div>' + annuler;
      double = !!annuler;
    } else {
      action = S.ecriture ? '<button type="button" class="acc-arrive" data-acc="arrive">Arrivé</button>' : '<span class="acc-attente">Pas encore arrivé</span>';
    }
    var Zs = window.FLORE_ZONES;
    return '<article class="acc-ligne' + (etat ? ' ' + etat : '') + (estAcc(i) ? ' accr' : '') + '" data-id="' + esc(i.id) + '">' +
      '<div class="acc-qui"><b class="acc-nom">' + surligner(i.nom, q) + '</b>' +
        '<span class="acc-detail">' + c + (st ? '<span class="acc-struct">' + surligner(st, q) + '</span>' : '') + '</span>' +
        lignePersonnes(i, q) +
        (estAcc(i) && Zs ? '<span class="acc-zones" aria-label="Zones autorisées">' + Zs.puces(zonesDe(i)) + '</span>' : '') + '</div>' +
      (estAcc(i) ? '<span class="acc-places"></span>'
        : '<span class="acc-places" title="' + p + ' ' + accorde(p, 'place', 'places') + '"><b class="mono">' + p + '</b> ' + accorde(p, 'place', 'places') + '</span>') +
      '<div class="acc-action' + (double ? ' double' : '') + '">' + action + '</div></article>';
  }

  function liste() {
    var el = document.getElementById('acc-liste');
    if (!el) return;
    if (!S.charge) {
      el.innerHTML = '<div class="acc-vide">' + (S.erreur ? 'Lecture impossible pour l\'instant. <button type="button" class="acc-lien" data-acc="relire">Réessayer</button>' : 'Chargement de la liste…') + '</div>';
      return;
    }
    var q = norm(S.q).trim().replace(/\s+/g, ' '), mots = q ? q.split(' ') : [];
    var rangs = [];
    S.invites.forEach(function (i) {
      if (S.filtre !== 'tous' && categorie(i) !== S.filtre) return;
      var nn = norm(i.nom), ns = norm(structure(i)), tout = nn + ' ' + ns + ' ' + norm(autresNoms(i).join(' '));
      if (mots.some(function (m) { return tout.indexOf(m) < 0; })) return;
      var score = !q ? 0 : nn.indexOf(q) === 0 ? 0 : (' ' + tout).indexOf(' ' + mots[0]) >= 0 ? 1 : 2;
      rangs.push({ i: i, s: score });
    });
    rangs.sort(function (a, b) { return (a.s - b.s) || String(a.i.nom || '').localeCompare(String(b.i.nom || ''), 'fr', { sensitivity: 'base' }); });
    var marque = mots.length === 1 ? q : (mots.slice().sort(function (a, b) { return b.length - a.length; })[0] || '');
    if (!rangs.length) {
      var vide = !S.invites.length ? 'Personne sur la liste pour le moment.' : q ? 'Personne ne correspond à « ' + esc(S.q.trim()) + ' ».' : 'Personne dans cette catégorie.';
      el.innerHTML = '<div class="acc-vide">' + vide +
        (S.ecriture && q ? ' <button type="button" class="acc-lien" data-acc="ajouter">Ajouter « ' + esc(S.q.trim()) + ' »</button>' : '') + '</div>';
      return;
    }
    el.innerHTML = rangs.map(function (r) { return rangLigne(r.i, marque); }).join('');
  }

  function etatDirect() {
    var el = document.getElementById('acc-direct');
    if (!el || !S) return;
    var ok = S.direct && !S.erreur && navigator.onLine !== false;
    el.className = 'acc-direct ' + (ok ? 'ok' : 'ko');
    el.innerHTML = '<i></i>' + (ok ? 'En direct' : navigator.onLine === false ? 'Hors ligne' : 'Connexion…');
  }
  function horloge() {
    var el = document.getElementById('acc-heure');
    if (el) el.textContent = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
  }

  function rendre() {
    if (!S || !document.getElementById('acc')) return;
    var y = document.getElementById('acc-liste').scrollTop;
    chiffres(); onglets(); liste(); etatDirect();
    document.getElementById('acc-liste').scrollTop = y;
  }

  // ------------------------------------------------------------------ Feuilles (ajout, catégorie)
  function feuille(html) {
    var d = document.getElementById('acc-feuille');
    d.innerHTML = html;
    d.dataset.cat = ''; d.dataset.pour = ''; d.dataset.arrivee = ''; d.dataset.n = '';
    if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
    return d;
  }
  function fermerFeuille() { var d = document.getElementById('acc-feuille'); if (d && d.open) { if (d.close) d.close(); else d.removeAttribute('open'); } }

  function choixCategorie(nom, actif, ids) {
    return '<div class="acc-choix' + (ids.length === 2 ? ' deux' : ' trois') + '" role="radiogroup" aria-label="Catégorie">' + CATS.filter(function (c) { return ids.indexOf(c.id) >= 0; }).map(function (c) {
      return '<button type="button" role="radio" class="acc-choix-cat cat-' + c.id + '" data-acc="choisir" data-cat="' + c.id + '" aria-checked="' + (c.id === actif) + '"' +
        (nom ? ' data-nom="' + nom + '"' : '') + '>' + esc(c.titre) + '</button>';
    }).join('') + '</div>';
  }

  function choixPartenaire() {
    var L = Object.keys(S.partenaires).map(function (k) { return S.partenaires[k]; }).filter(function (p) { return p.statut === 'signe' || p.quota != null; });
    return '<label class="acc-champ" id="af-part-champ"><span>Partenaire</span><select id="af-part"><option value="">Choisir le partenaire</option>' + L.map(function (p) {
      var plein = p.quota != null && p.places >= p.quota;
      return '<option value="' + esc(p.id) + '"' + (plein ? ' disabled' : '') + '>' + esc(p.nom) + ' (' + p.places + ' / ' + (p.quota == null ? 'quota à renseigner' : p.quota) + (plein ? ', complet' : '') + ')</option>';
    }).join('') + '</select></label>';
  }

  function feuilleAjout(nomDepart) {
    var cat = CAT[S.filtre] && CAT[S.filtre].inv ? S.filtre : 'grand_public';
    var d = feuille('<form class="acc-form" id="acc-form" method="dialog" novalidate>' +
      '<div class="acc-form-tete"><h2>Ajouter un invité</h2><button type="button" class="acc-fermer" data-acc="fermer" aria-label="Fermer">' + ICONES.croix + '</button></div>' +
      '<label class="acc-champ"><span>Nom</span><input id="af-nom" required maxlength="160" autocomplete="off" autocapitalize="words" value="' + esc(nomDepart || '') + '"></label>' +
      '<label class="acc-champ" id="af-struct-champ"><span>Structure <em>facultatif</em></span><input id="af-struct" maxlength="200" autocomplete="off" autocapitalize="words"></label>' +
      '<div class="acc-champ"><span>Catégorie</span>' + choixCategorie('', cat, ['grand_public', 'partenaire', 'media']) + '</div>' +
      choixPartenaire() +
      '<div class="acc-form-ligne">' +
        '<div class="acc-champ"><span>Places</span><div class="acc-pas">' +
          '<button type="button" data-acc="moins" aria-label="Une place de moins">' + ICONES.moins + '</button>' +
          '<input id="af-places" type="number" inputmode="numeric" min="1" max="99" value="1" aria-label="Places">' +
          '<button type="button" data-acc="plus" aria-label="Une place de plus">' + ICONES.plus + '</button></div></div>' +
        '<label class="acc-bascule"><input type="checkbox" id="af-arrive" checked><span class="acc-bascule-rail"></span><span>Déjà arrivé</span></label>' +
      '</div>' +
      '<p class="acc-form-msg" id="af-msg" role="alert"></p>' +
      '<div class="acc-form-actions"><button type="button" class="acc-sec" data-acc="fermer">Annuler</button>' +
      '<button type="submit" class="acc-principal" id="af-ok">Ajouter</button></div></form>');
    d.dataset.cat = cat;
    document.getElementById('af-part-champ').hidden = cat !== 'partenaire';
    document.getElementById('af-struct-champ').hidden = cat === 'partenaire';
    var f = document.getElementById('acc-form');
    f.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var nom = document.getElementById('af-nom').value.trim();
      var msg = document.getElementById('af-msg');
      if (!nom) { msg.textContent = 'Indiquez un nom.'; document.getElementById('af-nom').focus(); return; }
      var partenaire = document.getElementById('af-part').value;
      if (d.dataset.cat === 'partenaire' && !partenaire) { msg.textContent = 'Choisissez le partenaire.'; document.getElementById('af-part').focus(); return; }
      var b = document.getElementById('af-ok'); b.disabled = true; b.textContent = 'Ajout…';
      try {
        var arrive = document.getElementById('af-arrive').checked;
        var i = await ajouter({ nom: nom, structure: document.getElementById('af-struct').value.trim(), categorie: d.dataset.cat, partenaire: partenaire,
          places: Math.min(99, Math.max(1, parseInt(document.getElementById('af-places').value, 10) || 1)), arrive: arrive });
        fermerFeuille();
        S.q = ''; var qi = document.getElementById('acc-q'); if (qi) qi.value = ''; majEffacer();
        rendre();
        toast(i.nom + (!arrive ? ' ajouté à la liste' : places(i) > 1 ? ' ajouté : ' + personnes(places(i)) + ' ' + accorde(places(i), 'présente', 'présentes') : ' ajouté et marqué présent'));
      } catch (e) {
        b.disabled = false; b.textContent = 'Ajouter';
        msg.textContent = /Quota atteint/.test((e && e.message) || '') ? e.message : 'Ajout impossible pour l\'instant. Vérifiez la connexion et réessayez.';
      }
    });
    setTimeout(function () { var n = document.getElementById('af-nom'); if (n && !nomDepart) n.focus(); }, 60);
  }

  function feuilleCategorie(id) {
    var i = trouver(id); if (!i) return;
    var d = feuille('<div class="acc-form"><div class="acc-form-tete"><h2>Catégorie</h2><button type="button" class="acc-fermer" data-acc="fermer" aria-label="Fermer">' + ICONES.croix + '</button></div>' +
      '<p class="acc-form-sous">' + esc(i.nom) + '</p>' + choixCategorie('', categorie(i), ['grand_public', 'media']) + '</div>');
    d.dataset.cat = ''; d.dataset.pour = id;
  }

  // Choix rapide du nombre de personnes qui arrivent (invitation à plusieurs places) : le reste complet est présélectionné
  function feuilleNombre(id) {
    var i = trouver(id); if (!i) return;
    var p = places(i), a = arrives(i), r = p - a;
    if (r <= 0) return;
    var choix;
    if (r <= BOUTONS_MAX) {
      var nb = []; for (var k = 1; k <= r; k++) nb.push(k);
      choix = '<div class="acc-nombres' + (r <= 6 ? ' peu' : '') + '" role="radiogroup" aria-label="Nombre de personnes">' + nb.map(function (k) {
        return '<button type="button" role="radio" class="acc-nombre" data-acc="nombre" data-n="' + k + '" aria-checked="' + (k === r) + '">' + k + '</button>';
      }).join('') + '</div>';
    } else {
      choix = '<div class="acc-champ"><span>Nombre de personnes</span><div class="acc-pas">' +
        '<button type="button" data-acc="moins" aria-label="Une personne de moins">' + ICONES.moins + '</button>' +
        '<input id="an-nb" type="number" inputmode="numeric" min="1" max="' + r + '" value="' + r + '" aria-label="Nombre de personnes">' +
        '<button type="button" data-acc="plus" aria-label="Une personne de plus">' + ICONES.plus + '</button></div></div>';
    }
    var d = feuille('<div class="acc-form"><div class="acc-form-tete"><h2>Combien arrivent ?</h2><button type="button" class="acc-fermer" data-acc="fermer" aria-label="Fermer">' + ICONES.croix + '</button></div>' +
      '<p class="acc-form-sous">' + esc(i.nom) + '<span>' + (a ? a + ' sur ' + p + ' déjà ' + accorde(a, 'arrivé', 'arrivés') + ', ' + personnes(r) + ' ' + accorde(r, 'attendue', 'attendues') : 'Invitation pour ' + personnes(p)) + '</span></p>' +
      choix +
      '<div class="acc-form-actions"><button type="button" class="acc-sec" data-acc="fermer">Annuler</button>' +
      '<button type="button" class="acc-principal" data-acc="valider-nombre" id="an-ok"></button></div></div>');
    d.dataset.arrivee = id; d.dataset.n = String(r);
    majNombre();
    setTimeout(function () { var b = d.querySelector('#an-ok'); if (b) b.focus({ preventScroll: true }); }, 60);
  }
  function nombreChoisi() {
    var d = document.getElementById('acc-feuille'), champ = document.getElementById('an-nb');
    var max = champ ? parseInt(champ.max, 10) : parseInt(d.dataset.n, 10) || 1;
    return Math.min(max, Math.max(1, parseInt(champ ? champ.value : d.dataset.n, 10) || 1));
  }
  function majNombre() {
    var b = document.getElementById('an-ok'); if (!b) return;
    var n = nombreChoisi();
    b.textContent = 'Valider ' + n + ' ' + accorde(n, 'arrivée', 'arrivées');
  }

  function majEffacer() { var b = document.querySelector('[data-acc="effacer"]'); if (b) b.hidden = !S || !S.q; }

  // ------------------------------------------------------------------ Gestes
  function clic(ev) {
    if (!S) return;
    var t = ev.target.closest('[data-acc]');
    if (!t) return;
    var a = t.getAttribute('data-acc'), ligne = t.closest('.acc-ligne'), id = ligne && ligne.getAttribute('data-id');
    if (a === 'arrive') { var inv = trouver(id); if (inv && restants(inv) > 1) feuilleNombre(id); else arriver(id, 1); }
    else if (a === 'annuler') annulerDerniere(id);
    else if (a === 'nombre') {
      var fn = document.getElementById('acc-feuille');
      fn.dataset.n = t.getAttribute('data-n');
      fn.querySelectorAll('[data-acc="nombre"]').forEach(function (b) { b.setAttribute('aria-checked', b === t ? 'true' : 'false'); });
      majNombre();
    } else if (a === 'valider-nombre') {
      var fv = document.getElementById('acc-feuille'), pourQui = fv.dataset.arrivee, n = nombreChoisi();
      fermerFeuille(); if (pourQui) arriver(pourQui, n);
    }
    else if (a === 'filtre') { S.filtre = t.getAttribute('data-f'); onglets(); liste(); document.getElementById('acc-liste').scrollTop = 0; }
    else if (a === 'effacer') { S.q = ''; var q = document.getElementById('acc-q'); q.value = ''; q.focus(); majEffacer(); liste(); }
    else if (a === 'ajouter') feuilleAjout(t.closest('.acc-vide') ? S.q.trim() : '');
    else if (a === 'categorie') feuilleCategorie(id);
    else if (a === 'fermer') fermerFeuille();
    else if (a === 'relire') { S.erreur = false; liste(); actualiser(); }
    else if (a === 'plein') pleinEcran();
    else if (a === 'dernier') t.hidden = true;
    else if (a === 'plus' || a === 'moins') {
      var p = document.querySelector('#acc-feuille .acc-pas input'), max = parseInt(p.max, 10) || 99;
      p.value = Math.min(max, Math.max(1, (parseInt(p.value, 10) || 1) + (a === 'plus' ? 1 : -1)));
      majNombre();
    } else if (a === 'choisir') {
      var d = document.getElementById('acc-feuille'), c = t.getAttribute('data-cat');
      if (d.dataset.pour) { var pour = d.dataset.pour; d.dataset.pour = ''; fermerFeuille(); changerCategorie(pour, c); return; }
      d.dataset.cat = c;
      d.querySelectorAll('[data-acc="choisir"]').forEach(function (b) { b.setAttribute('aria-checked', b === t ? 'true' : 'false'); });
      var pc = document.getElementById('af-part-champ'); if (pc) pc.hidden = c !== 'partenaire';
      var sc = document.getElementById('af-struct-champ'); if (sc) sc.hidden = c === 'partenaire';
    }
  }
  function saisie(ev) {
    if (!S || ev.target.id !== 'acc-q') return;
    S.q = ev.target.value; majEffacer(); liste();
    document.getElementById('acc-liste').scrollTop = 0;
  }
  function clavier(ev) {
    if (!S) return;
    if (ev.key === 'Escape' && ev.target.id === 'acc-q' && S.q) { S.q = ''; ev.target.value = ''; majEffacer(); liste(); }
  }

  function pleinEcran() {
    var r = document.documentElement;
    var actif = document.fullscreenElement || document.webkitFullscreenElement;
    if (actif) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { var p = (r.requestFullscreen || r.webkitRequestFullscreen).call(r); if (p && p.catch) p.catch(function () {}); }
  }
  function majPlein() {
    var b = document.querySelector('[data-acc="plein"]');
    if (b) b.textContent = (document.fullscreenElement || document.webkitFullscreenElement) ? 'Quitter le plein écran' : 'Plein écran';
  }

  // L'écran de la tablette reste allumé pendant l'accueil (si le navigateur le permet)
  async function garderEveil() {
    if (!S || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    try { S.eveil = await navigator.wakeLock.request('screen'); } catch (e) { S.eveil = null; }
  }
  function visibilite() { if (!S) return; if (document.visibilityState === 'visible') { garderEveil(); actualiser(); } }
  function reseau() { if (!S) return; etatDirect(); if (navigator.onLine) actualiser(); }

  // ------------------------------------------------------------------ Ouverture et fermeture
  function ouvrir(conteneur) {
    if (S) quitter();
    S = { invites: [], partenaires: {}, enCours: {}, filtre: 'tous', q: '', charge: false, erreur: false,
      direct: false, lecture: 0, minuterie: null, canaux: [], intervalles: [], eveil: null, ecriture: peut('ecriture') };
    document.body.classList.add('qg-accueil');
    conteneur.innerHTML = squelette();
    var acc = document.getElementById('acc');
    if (!S.ecriture) acc.classList.add('lecture');
    acc.addEventListener('click', clic);
    document.getElementById('acc-feuille').addEventListener('click', function (ev) {
      if (ev.target === ev.currentTarget) { fermerFeuille(); return; } // appui hors de la feuille
      clic(ev);
    });
    document.getElementById('acc-feuille').addEventListener('input', function (ev) { if (ev.target.id === 'an-nb') majNombre(); });
    acc.addEventListener('input', saisie);
    acc.addEventListener('keydown', clavier);
    document.addEventListener('fullscreenchange', majPlein);
    document.addEventListener('webkitfullscreenchange', majPlein);
    document.addEventListener('visibilitychange', visibilite);
    window.addEventListener('online', reseau);
    window.addEventListener('offline', reseau);
    horloge(); etatDirect();
    S.intervalles.push(setInterval(horloge, 10000));
    // Filet si le temps réel décroche : relecture toutes les 30 secondes
    S.intervalles.push(setInterval(function () { if (document.visibilityState === 'visible') actualiser(); }, 30000));
    actualiser();
    var c = api.client;
    [{ table: 'invites' }, { table: 'accreditations' }].forEach(function (f) {
      var ch = c.channel('qg-accueil-' + f.table + '-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', Object.assign({ event: '*', schema: 'public' }, f), relire)
        .subscribe(function (etat) {
          if (!S) return;
          S['direct_' + f.table] = etat === 'SUBSCRIBED';
          S.direct = S.direct_invites && S.direct_accreditations;
          etatDirect();
          if (etat === 'SUBSCRIBED') relire();
        });
      S.canaux.push(ch);
    });
    garderEveil();
    if (matchMedia('(min-width: 900px)').matches) setTimeout(function () { var q = document.getElementById('acc-q'); if (q && S && !S.q) q.focus({ preventScroll: true }); }, 80);
  }

  function quitter() {
    if (!S) return;
    var s = S; S = null;
    clearTimeout(s.minuterie); clearTimeout(s.minJuste); clearTimeout(s.minDernier);
    s.intervalles.forEach(clearInterval);
    s.canaux.forEach(function (ch) { try { api.client.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    if (s.eveil) s.eveil.release().catch(function () {});
    document.removeEventListener('fullscreenchange', majPlein);
    document.removeEventListener('webkitfullscreenchange', majPlein);
    document.removeEventListener('visibilitychange', visibilite);
    window.removeEventListener('online', reseau);
    window.removeEventListener('offline', reseau);
    document.body.classList.remove('qg-accueil');
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
  }

  window.QG_ACCUEIL = { ouvrir: ouvrir, quitter: quitter, visible: visible };
})();
