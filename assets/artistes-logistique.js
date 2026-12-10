// FLORE 2027 · Dashboard · Artistes : logistique (module partagé) et mode « chargé des artistes »
// La personne qui s'occupe des artistes le jour J voit, artiste par artiste : arrivée, départ, heure de passage,
// balances, loge, repas (régimes, allergies), hébergement, contact sur place, accompagnants, besoins techniques, notes.
// Elle coche « Arrivé », « Balances faites », « Parti ». Elle ne voit jamais un cachet, un budget ni un contrat :
// la base le garantit (rubrique artistes_logistique : table artistes_logistique et fonction artistes_liste(),
// migration qg_artistes_logistique de flore-exposants). L'écran ne protège rien. Aucune donnée dans ce fichier.
// Sur le modèle du mode accueil des Invitations (assets/accueil.js), sans le modifier.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var FUSEAU = '+02:00';
  var JOURS = { vendredi: '2027-04-16', samedi: '2027-04-17', line_check: '2027-04-17' };
  var JOUR_J = '2027-04-17';
  var DATES = [['2027-04-15', 'Jeu. 15'], ['2027-04-16', 'Ven. 16'], ['2027-04-17', 'Sam. 17'], ['2027-04-18', 'Dim. 18']];
  var MOYENS = ['Train', 'Voiture', 'Avion', 'Navette du festival', 'Covoiturage', 'Van de tournée'];
  var STATUTS = { pressenti: 'Pressenti', option: 'En option', confirme: 'Confirmé', contrat_signe: 'Confirmé', annule: 'Annulé' };
  // Champs de la table artistes_logistique (aucun montant : la base les refuse)
  var TEXTES = ['arrivee_moyen', 'arrivee_lieu', 'depart_moyen', 'depart_lieu', 'loge', 'repas', 'regimes', 'allergies',
    'hebergement', 'contact_nom', 'contact_tel', 'besoins_tech', 'notes'];

  // ================================================================== Module partagé (fiche artiste et mode)
  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(rubrique, niveau) {
    var m = moi();
    if (m.admin) return true;
    return (m.acces || []).some(function (a) { return a.rubrique === rubrique && !a.cible && (a.niveau === 'ecriture' || niveau !== 'ecriture'); });
  }
  function lecture() { return peut('artistes_logistique', 'lecture') || peut('artistes', 'lecture'); }
  function ecriture() { return peut('artistes_logistique', 'ecriture') || peut('artistes', 'ecriture'); }

  function hm(t) { if (!t) return ''; var p = String(t).split(':'); return Number(p[0]) + 'h' + (p[1] || '00'); }
  function heureDe(iso) { var d = new Date(iso); return d.getHours() + 'h' + String(d.getMinutes()).padStart(2, '0'); }
  function jourCourt(d) {
    if (!d) return '';
    var x = DATES.find(function (j) { return j[0] === d; });
    if (x) return x[1].replace('.', '');
    return new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function moment(date, heure) {
    if (!date || !heure) return null;
    var t = String(heure).slice(0, 5);
    if (t.length === 4) t = '0' + t;
    var d = new Date(date + 'T' + t + ':00' + FUSEAU);
    return isNaN(d) ? null : d.getTime();
  }
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

  function erreur(e) {
    var m = (e && (e.message || e.error)) || '';
    if (/montant/i.test(m)) return 'Pas de montant ici : les montants vont dans le budget des artistes.';
    if (/IBAN/i.test(m)) return 'Un IBAN ne s\'enregistre pas ici.';
    if (/row-level security|permission|42501/i.test(m) || (e && e.code === '42501')) return 'Action refusée : vos accès ne le permettent pas.';
    if (/check constraint|23514|22023|22007|22008/i.test(m)) return 'Valeur refusée : vérifiez le format.';
    if (/fetch|network|load failed/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau et réessayez.';
    return 'Enregistrement impossible pour l\'instant.';
  }

  /** Liste des artistes sans montants (artistes_liste) et leur logistique, avec les droits de la personne connectée. */
  async function lire() {
    var c = api.client;
    var r = await Promise.all([c.rpc('artistes_liste'), c.from('artistes_logistique').select('*')]);
    if (r[0].error) throw r[0].error;
    if (r[1].error) throw r[1].error;
    var log = {};
    (r[1].data || []).forEach(function (l) { log[l.artiste_id] = l; });
    return { artistes: (r[0].data || []).filter(function (a) { return a.statut !== 'annule'; }), log: log };
  }

  /** Enregistre des champs de la logistique d'un artiste (ligne créée au besoin). */
  async function enregistrer(artisteId, champs) {
    var ligne = Object.assign({}, champs, { artiste_id: artisteId });
    var r = await api.client.from('artistes_logistique').upsert(ligne, { onConflict: 'artiste_id' }).select('*');
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) throw { code: '42501' };
    return r.data[0];
  }

  function arrivee(g) {
    g = g || {};
    return [g.arrivee_date ? jourCourt(g.arrivee_date) : '', g.arrivee_heure ? hm(g.arrivee_heure) : '', g.arrivee_moyen || '', g.arrivee_lieu || ''].filter(Boolean).join(' · ');
  }
  function depart(g) {
    g = g || {};
    return [g.depart_date ? jourCourt(g.depart_date) : '', g.depart_heure ? hm(g.depart_heure) : '', g.depart_moyen || '', g.depart_lieu || ''].filter(Boolean).join(' · ');
  }
  function balance(a) {
    if (!a.balance_debut) return '';
    var j = a.balance_jour === 'vendredi' ? 'Ven.' : a.balance_jour === 'line_check' ? 'Line check' : 'Sam.';
    return j + ' ' + hm(a.balance_debut) + (a.balance_fin ? ' à ' + hm(a.balance_fin) : '');
  }
  // Créneau des balances du samedi : 8 h à 11 h
  function horsCreneau(a) {
    if (a.balance_jour !== 'samedi' || !a.balance_debut) return false;
    var d = a.balance_debut.slice(0, 5), f = (a.balance_fin || a.balance_debut).slice(0, 5);
    return d < '08:00' || f > '11:00';
  }
  function passage(a) { return a.passage_debut ? hm(a.passage_debut) + (a.passage_fin ? ' à ' + hm(a.passage_fin) : '') : ''; }
  function repas(g) {
    g = g || {};
    return [g.repas, g.regimes ? 'Régimes : ' + g.regimes : '', g.allergies ? 'Allergies : ' + g.allergies : ''].filter(Boolean).join(' · ');
  }

  var ZONES = { loges: 'Loges', backstage: 'Backstage', scene: 'Scène' };
  // Accompagnants : nombre annoncé et personnes nommées (chacune deviendra une accréditation dans Invitations)
  function accompagnantsListe(g) { return Array.isArray(g && g.accompagnants_liste) ? g.accompagnants_liste : []; }
  function accompagnants(g) {
    g = g || {};
    var L = accompagnantsListe(g), n = Math.max(Number(g.accompagnants) || 0, L.length);
    if (!n) return '';
    return '<span class="chiffre">' + L.length + '</span> ' + (L.length > 1 ? 'nommés' : 'nommé') + ' sur <span class="chiffre">' + n + '</span>' +
      (L.length ? '<ul class="ca-acc">' + L.map(function (p) {
        return '<li><b>' + esc(p.nom) + '</b>' + (p.role ? ' · ' + esc(p.role) : '') + ' <span class="tag">' + esc(ZONES[p.zone] || 'Loges') + '</span></li>';
      }).join('') + '</ul>' : '');
  }

  /** Les détails d'un artiste, en lignes (libellé, valeur HTML). */
  function details(a, g) {
    g = g || {};
    var tel = g.contact_tel ? '<a href="tel:' + esc(String(g.contact_tel).replace(/[^0-9+]/g, '')) + '">' + esc(g.contact_tel) + '</a>' : '';
    return [
      ['Arrivée', esc(arrivee(g))],
      ['Départ', esc(depart(g))],
      ['Passage', esc(passage(a)) + (a.passage_duree ? ' <span class="ca-pale">(' + esc(a.passage_duree) + ')</span>' : '')],
      ['Balances', esc(balance(a)) + (horsCreneau(a) ? ' <span class="tag manque">hors du créneau 8 h à 11 h</span>' : '')],
      ['Loge', esc(g.loge || '')],
      ['Repas', esc(g.repas || '')],
      ['Régimes', esc(g.regimes || '')],
      ['Allergies', g.allergies ? '<b class="ca-alerte">' + esc(g.allergies) + '</b>' : ''],
      ['Hébergement', esc(g.hebergement || '')],
      ['Contact sur place', [esc(g.contact_nom || ''), tel].filter(Boolean).join(' · ')],
      ['Accompagnants', accompagnants(g)],
      ['Besoins techniques', esc(g.besoins_tech || '')],
      ['Notes', g.notes ? esc(g.notes).replace(/\n/g, '<br>') : '']
    ];
  }

  /** Formulaire de la logistique d'un artiste (même formulaire dans la fiche et dans le mode). */
  function formulaire(a, g) {
    g = g || {};
    var id = function (k) { return 'lg-' + k; };
    var texte = function (k, lib, o) {
      o = o || {};
      var v = g[k] == null ? '' : String(g[k]);
      return '<label class="ca-champ' + (o.large ? ' large' : '') + '"><span>' + esc(lib) + (o.aide ? ' <em>' + esc(o.aide) + '</em>' : '') + '</span>' +
        (o.zone ? '<textarea id="' + id(k) + '" data-lg="' + k + '" maxlength="' + (o.max || 600) + '" rows="' + (o.lignes || 2) + '">' + esc(v) + '</textarea>'
                : '<input id="' + id(k) + '" data-lg="' + k + '" maxlength="' + (o.max || 200) + '" value="' + esc(v) + '"' + (o.type ? ' type="' + o.type + '"' : '') +
                  (o.liste ? ' list="' + o.liste + '"' : '') + (o.mode ? ' inputmode="' + o.mode + '"' : '') + ' autocomplete="off">') + '</label>';
    };
    var quand = function (pref, lib) {
      var d = g[pref + '_date'] || '', h = g[pref + '_heure'] ? String(g[pref + '_heure']).slice(0, 5) : '';
      return '<fieldset class="ca-bloc"><legend>' + esc(lib) + '</legend><div class="ca-ligne">' +
        '<label class="ca-champ"><span>Jour</span><input type="date" data-lg="' + pref + '_date" value="' + esc(d) + '" min="2027-04-01" max="2027-04-30"></label>' +
        '<label class="ca-champ"><span>Heure</span><input type="time" data-lg="' + pref + '_heure" value="' + esc(h) + '"></label></div>' +
        '<div class="ca-ligne">' + texte(pref + '_moyen', 'Moyen', { max: 80, liste: 'lg-moyens' }) + texte(pref + '_lieu', 'Lieu', { max: 200 }) + '</div></fieldset>';
    };
    function blocAccompagnants(g) {
      return '<fieldset class="ca-bloc"><legend>Accompagnants nommés</legend>' +
        '<p class="ca-aide">Dès que l\'artiste est confirmé, chaque personne nommée reçoit automatiquement une accréditation (Invitations, Accréditations), avec sa zone d\'accès.</p>' +
        '<div class="ca-acc-liste" id="lg-acc">' + accompagnantsListe(g).map(ligneAccompagnant).join('') + '</div>' +
        '<button type="button" class="ca-lien" data-lgf="acc-ajouter">Ajouter un accompagnant</button></fieldset>';
    }
    return '<form class="ca-form" id="lg-form" novalidate>' +
      '<datalist id="lg-moyens">' + MOYENS.map(function (m) { return '<option value="' + esc(m) + '">'; }).join('') + '</datalist>' +
      '<p class="ca-form-info">Aucun montant ici : la base les refuse. Ils vont dans le budget des artistes.</p>' +
      quand('arrivee', 'Arrivée') + quand('depart', 'Départ') +
      '<div class="ca-ligne">' + texte('loge', 'Loge', { max: 300 }) +
        '<div class="ca-champ"><span>Accompagnants annoncés</span><div class="ca-pas"><button type="button" data-ca="moins" aria-label="Un de moins">−</button>' +
        '<input type="number" data-lg="accompagnants" inputmode="numeric" min="0" max="50" value="' + (Number(g.accompagnants) || 0) + '" aria-label="Accompagnants">' +
        '<button type="button" data-ca="plus" aria-label="Un de plus">+</button></div></div></div>' +
      blocAccompagnants(g) +
      texte('repas', 'Repas', { zone: true, max: 600, large: true }) +
      '<div class="ca-ligne">' + texte('regimes', 'Régimes', { max: 400 }) + texte('allergies', 'Allergies', { max: 400 }) + '</div>' +
      texte('hebergement', 'Hébergement', { zone: true, max: 800, large: true }) +
      '<div class="ca-ligne">' + texte('contact_nom', 'Contact sur place', { max: 160 }) + texte('contact_tel', 'Téléphone', { max: 40, type: 'tel', mode: 'tel' }) + '</div>' +
      texte('besoins_tech', 'Besoins techniques', { zone: true, max: 1200, large: true, aide: 'résumé, le détail est dans le rider' }) +
      texte('notes', 'Notes', { zone: true, max: 4000, large: true, lignes: 3 }) +
      '<p class="ca-form-msg" id="lg-msg" role="alert"></p>' +
      '</form>';
  }
  function ligneAccompagnant(p) {
    p = p || {};
    return '<div class="ca-acc-ligne">' +
      '<label class="ca-champ"><span>Nom</span><input data-acc="nom" maxlength="160" value="' + esc(p.nom || '') + '" autocomplete="off"></label>' +
      '<label class="ca-champ"><span>Rôle</span><input data-acc="role" maxlength="120" value="' + esc(p.role || '') + '" placeholder="Manager, son…" autocomplete="off"></label>' +
      '<label class="ca-champ"><span>Zone</span><select data-acc="zone">' + Object.keys(ZONES).map(function (z) {
        return '<option value="' + z + '"' + ((p.zone || 'loges') === z ? ' selected' : '') + '>' + ZONES[z] + '</option>';
      }).join('') + '</select></label>' +
      '<button type="button" class="ca-retirer" data-lgf="acc-retirer" aria-label="Retirer cet accompagnant">Retirer</button></div>';
  }
  // Boutons internes au formulaire (dans la fiche comme dans le mode)
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest('#lg-form [data-lgf], #lg-form [data-ca="plus"], #lg-form [data-ca="moins"]');
    if (!t) return;
    var f = document.getElementById('lg-form'), a = t.getAttribute('data-lgf') || t.getAttribute('data-ca');
    if (a === 'plus' || a === 'moins') {
      var p = f.querySelector('[data-lg="accompagnants"]');
      p.value = Math.min(50, Math.max(0, (parseInt(p.value, 10) || 0) + (a === 'plus' ? 1 : -1)));
    } else if (a === 'acc-ajouter') {
      document.getElementById('lg-acc').insertAdjacentHTML('beforeend', ligneAccompagnant({}));
      var l = document.querySelectorAll('#lg-acc [data-acc="nom"]'); if (l.length) l[l.length - 1].focus();
    } else if (a === 'acc-retirer') t.closest('.ca-acc-ligne').remove();
    ev.stopPropagation();
  });
  function lireFormulaire(form) {
    var o = {};
    o.accompagnants_liste = Array.prototype.map.call(form.querySelectorAll('.ca-acc-ligne'), function (l) {
      var v = function (k) { return String(l.querySelector('[data-acc="' + k + '"]').value || '').trim(); };
      return { nom: v('nom'), role: v('role'), zone: v('zone') || 'loges' };
    }).filter(function (p) { return p.nom; }).map(function (p) { if (!p.role) delete p.role; return p; });
    form.querySelectorAll('[data-lg]').forEach(function (el) {
      var k = el.getAttribute('data-lg'), v = el.value;
      if (k === 'accompagnants') o[k] = Math.max(Math.min(50, Math.max(0, parseInt(v, 10) || 0)), o.accompagnants_liste.length);
      else o[k] = String(v || '').trim() || null;
    });
    return o;
  }

  window.FLORE_ART = {
    lire: lire, enregistrer: enregistrer, erreur: erreur, details: details, formulaire: formulaire, lireFormulaire: lireFormulaire,
    arrivee: arrivee, depart: depart, balance: balance, passage: passage, repas: repas, horsCreneau: horsCreneau, hm: hm,
    heureDe: heureDe, STATUTS: STATUTS, peut: peut, lecture: lecture, ecriture: ecriture, TEXTES: TEXTES,
    accompagnants: accompagnants, accompagnantsListe: accompagnantsListe, ZONES: ZONES, moment: moment, JOURS: JOURS, JOUR_J: JOUR_J, jourCourt: jourCourt
  };

  // ================================================================== Mode « chargé des artistes »
  var S = null;
  function toast(t) { if (window.QG && window.QG.toast) window.QG.toast(t); }
  var ICONES = {
    loupe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>',
    croix: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    coche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    tel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.5l3 3-2 2.5a12 12 0 0 0 7.5 7.5l2.5-2 3 3-2 3C12 20.5 3.5 12 3.5 5.5z"/></svg>'
  };
  // Les trois gestes du jour J
  var GESTES = [
    { id: 'arrive', champ: 'arrive_le', faire: 'Arrivé', fait: 'Arrivé', annule: 'Arrivée annulée' },
    { id: 'balances', champ: 'balances_faites_le', faire: 'Balances faites', fait: 'Balances faites', annule: 'Balances remises à faire' },
    { id: 'parti', champ: 'parti_le', faire: 'Parti', fait: 'Parti', annule: 'Départ annulé' }
  ];

  function maintenant() { return Date.now(); }
  function log(a) { return (S && S.log[a.id]) || {}; }
  // Les moments d'un artiste, dans l'ordre : arrivée, balances, passage, départ
  function moments(a) {
    var g = log(a), L = [];
    var arr = moment(g.arrivee_date, g.arrivee_heure);
    if (arr) L.push({ t: arr, quoi: 'Arrivée', fait: !!g.arrive_le, detail: [g.arrivee_moyen, g.arrivee_lieu].filter(Boolean).join(' · ') });
    var bal = moment(JOURS[a.balance_jour], a.balance_debut);
    if (bal) L.push({ t: bal, quoi: a.balance_jour === 'line_check' ? 'Line check' : 'Balances', fait: !!g.balances_faites_le, detail: balance(a) });
    var pas = moment(JOUR_J, a.passage_debut), fin = moment(JOUR_J, a.passage_fin) || (pas ? pas + 45 * 6e4 : null);
    if (pas) L.push({ t: pas, quoi: 'Passage', fait: fin && maintenant() > fin, detail: passage(a) });
    var dep = moment(g.depart_date, g.depart_heure);
    if (dep) L.push({ t: dep, quoi: 'Départ', fait: !!g.parti_le, detail: [g.depart_moyen, g.depart_lieu].filter(Boolean).join(' · ') });
    return L.sort(function (x, y) { return x.t - y.t; });
  }
  // Le prochain moment non fait (un moment en retard de moins d'une heure reste « à suivre »)
  function prochain(a) {
    var n = maintenant();
    var L = moments(a).filter(function (m) { return !m.fait; });
    return L.find(function (m) { return m.t >= n - 36e5; }) || null;
  }
  function suivant() {
    if (!S) return null;
    var best = null;
    S.artistes.forEach(function (a) {
      if (log(a).parti_le) return;
      var p = prochain(a);
      if (p && (!best || p.t < best.p.t)) best = { a: a, p: p };
    });
    return best;
  }
  function etat(a) { var g = log(a); return g.parti_le ? 'parti' : g.arrive_le ? 'sur_place' : 'attendu'; }
  function relatif(t) {
    var m = Math.round((t - maintenant()) / 6e4);
    if (Math.abs(m) < 1) return 'maintenant';
    if (m < 0) return 'il y a ' + (-m < 60 ? -m + ' min' : Math.floor(-m / 60) + ' h ' + String(-m % 60).padStart(2, '0'));
    if (m < 60) return 'dans ' + m + ' min';
    if (m < 24 * 60) return 'dans ' + Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0');
    return 'dans ' + Math.round(m / 1440) + ' j';
  }
  function quandLong(t) {
    var d = new Date(t);
    return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + d.getHours() + 'h' + String(d.getMinutes()).padStart(2, '0');
  }

  function squelette() {
    var plein = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    var retour = window.QG_ARTISTES && window.QG_ARTISTES.visible() ? '#/artistes/lineup' : '';
    return '<div class="ca" id="ca">' +
      '<header class="ca-tete">' +
        '<img class="ca-logo" src="assets/logo-flore-blanc.png" alt="FLORE" width="74" height="32">' +
        '<div class="ca-titre"><h1>Artistes · logistique</h1><span>Ainterexpo · vendredi 16 et samedi 17 avril 2027</span></div>' +
        '<span class="ca-direct" id="ca-direct" role="status"></span>' +
        '<span class="ca-heure" id="ca-heure"></span>' +
        '<div class="ca-tete-actions">' +
          (plein ? '<button type="button" class="ca-btn-tete" data-ca="plein">Plein écran</button>' : '') +
          (retour ? '<a class="ca-btn-tete" href="' + retour + '">Quitter</a>' : '') +
        '</div>' +
      '</header>' +
      '<section class="ca-chiffres" id="ca-chiffres" aria-live="polite"></section>' +
      '<section class="ca-suivant" id="ca-suivant" aria-live="polite"></section>' +
      '<div class="ca-barre-outils">' +
        '<label class="ca-recherche">' + ICONES.loupe + '<span class="sr">Rechercher un artiste</span>' +
          '<input type="search" id="ca-q" placeholder="Rechercher un artiste" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
          '<button type="button" class="ca-effacer" data-ca="effacer" aria-label="Effacer la recherche" hidden>' + ICONES.croix + '</button>' +
        '</label>' +
      '</div>' +
      '<nav class="ca-onglets" id="ca-onglets" aria-label="Filtrer"></nav>' +
      '<div class="ca-liste" id="ca-liste"><div class="ca-vide">Chargement…</div></div>' +
      '</div>' +
      '<dialog class="ca-feuille" id="ca-feuille"></dialog>';
  }

  function chiffres() {
    var el = document.getElementById('ca-chiffres'); if (!el) return;
    var n = S.artistes.length, arr = 0, bal = 0, par = 0;
    S.artistes.forEach(function (a) { var g = log(a); if (g.arrive_le) arr++; if (g.balances_faites_le) bal++; if (g.parti_le) par++; });
    var cpt = function (v, lib, cls) { return '<div class="ca-cpt ' + cls + '"><b>' + v + '<small>/' + n + '</small></b><span>' + lib + '</span></div>'; };
    el.innerHTML = cpt(arr, arr > 1 ? 'arrivés' : 'arrivé', 'arr') + cpt(bal, 'balances faites', 'bal') + cpt(par, par > 1 ? 'partis' : 'parti', 'par');
  }

  function blocSuivant() {
    var el = document.getElementById('ca-suivant'); if (!el) return;
    var s = suivant();
    if (!s) { el.innerHTML = ''; el.hidden = true; return; }
    el.hidden = false;
    var retard = s.p.t < maintenant();
    el.innerHTML = '<button type="button" class="ca-suivant-carte' + (retard ? ' retard' : '') + '" data-ca="voir" data-id="' + esc(s.a.id) + '">' +
      '<span class="ca-suivant-lib">À suivre</span>' +
      '<span class="ca-suivant-nom">' + esc(s.a.nom) + '</span>' +
      '<span class="ca-suivant-quoi"><b>' + esc(s.p.quoi) + '</b> ' + esc(quandLong(s.p.t)) + (s.p.detail && s.p.quoi !== 'Passage' && s.p.quoi !== 'Balances' ? ' · ' + esc(s.p.detail) : '') + '</span>' +
      '<span class="ca-suivant-quand">' + esc(relatif(s.p.t)) + '</span></button>';
  }

  function onglets() {
    var el = document.getElementById('ca-onglets'); if (!el) return;
    var c = { tous: S.artistes.length, attendu: 0, sur_place: 0, parti: 0 };
    S.artistes.forEach(function (a) { c[etat(a)]++; });
    var L = [['tous', 'Tous'], ['attendu', 'Attendus'], ['sur_place', 'Sur place'], ['parti', 'Partis']];
    el.innerHTML = L.map(function (o) {
      return '<button type="button" class="ca-onglet" data-ca="filtre" data-f="' + o[0] + '" aria-pressed="' + (S.filtre === o[0]) + '"><span>' + o[1] + '</span><small>' + c[o[0]] + '</small></button>';
    }).join('');
  }

  function geste(a, G) {
    var g = log(a), fait = g[G.champ];
    if (fait) {
      return '<div class="ca-geste fait' + (S.juste === a.id + G.id ? ' nouveau' : '') + '">' +
        '<span class="ca-fait">' + ICONES.coche + '<span>' + esc(G.fait) + ' <small>' + esc(heureDe(fait)) + '</small></span></span>' +
        (S.ecriture ? '<button type="button" class="ca-annuler" data-ca="defaire" data-g="' + G.id + '" aria-label="Annuler : ' + esc(G.fait) + '">Annuler</button>' : '') + '</div>';
    }
    if (!S.ecriture) return '<div class="ca-geste"><span class="ca-attente">' + esc(G.faire) + ' : pas encore</span></div>';
    return '<div class="ca-geste"><button type="button" class="ca-faire ca-' + G.id + '" data-ca="faire" data-g="' + G.id + '">' + esc(G.faire) + '</button></div>';
  }

  function carte(a, s) {
    var g = log(a), p = prochain(a), ouvert = S.ouvert === a.id;
    var st = a.statut === 'confirme' || a.statut === 'contrat_signe' ? '' : '<span class="tag manque">' + esc(STATUTS[a.statut] || a.statut) + '</span>';
    var resume = [
      ['Passage', passage(a)],
      ['Balances', balance(a)],
      ['Arrivée', arrivee(g)],
      ['Loge', g.loge || '']
    ].filter(function (x) { return x[1]; });
    var lignes = details(a, g).filter(function (x) { return x[1]; });
    return '<article class="ca-carte etat-' + etat(a) + (s && s.a.id === a.id ? ' a-suivre' : '') + '" data-id="' + esc(a.id) + '">' +
      '<div class="ca-carte-tete">' +
        '<div class="ca-qui"><h2 class="ca-nom">' + esc(a.nom) + '</h2>' + st +
          (p ? '<span class="ca-prochain">' + esc(p.quoi) + ' ' + esc(relatif(p.t)) + '</span>' : '') + '</div>' +
        '<span class="ca-passage">' + (a.passage_debut ? '<b>' + esc(hm(a.passage_debut)) + '</b><small>passage</small>' : '<small>passage à définir</small>') + '</span>' +
      '</div>' +
      '<dl class="ca-resume">' + resume.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + (x[0] === 'Balances' && horsCreneau(a) ? ' <span class="tag manque">hors 8 h à 11 h</span>' : '') + '</dd></div>'; }).join('') +
        (g.allergies ? '<div class="ca-allergies"><dt>Allergies</dt><dd>' + esc(g.allergies) + '</dd></div>' : '') + '</dl>' +
      '<div class="ca-gestes">' + GESTES.map(function (G) { return geste(a, G); }).join('') + '</div>' +
      '<div class="ca-plus">' +
        '<button type="button" class="ca-lien" data-ca="details" aria-expanded="' + ouvert + '">' + (ouvert ? 'Masquer le détail' : 'Tout le détail') + '</button>' +
        (g.contact_tel ? '<a class="ca-lien ca-appel" href="tel:' + esc(String(g.contact_tel).replace(/[^0-9+]/g, '')) + '">' + ICONES.tel + '<span>Appeler ' + esc(g.contact_nom || 'le contact') + '</span></a>' : '') +
        (S.ecriture ? '<button type="button" class="ca-lien" data-ca="modifier">Modifier</button>' : '') +
        (window.FLORE_ART_PDF ? '<button type="button" class="ca-lien" data-ca="feuille-pdf">Feuille de route (PDF)</button>' : '') +
      '</div>' +
      (ouvert ? '<dl class="ca-details">' + (lignes.length ? lignes.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') : '<div><dd>Rien de renseigné pour l\'instant.</dd></div>') + '</dl>' : '') +
      '</article>';
  }

  function liste() {
    var el = document.getElementById('ca-liste'); if (!el) return;
    if (!S.charge) {
      el.innerHTML = '<div class="ca-vide">' + (S.erreur ? 'Lecture impossible pour l\'instant. <button type="button" class="ca-lien" data-ca="relire">Réessayer</button>' : 'Chargement…') + '</div>';
      return;
    }
    var q = norm(S.q).trim();
    var s = suivant();
    var L = S.artistes.filter(function (a) {
      if (S.filtre !== 'tous' && etat(a) !== S.filtre) return false;
      return !q || norm(a.nom).indexOf(q) >= 0 || norm(log(a).contact_nom).indexOf(q) >= 0;
    });
    var cle = function (a) { var p = prochain(a); return (etat(a) === 'parti' ? 2e13 : 0) + (p ? p.t : 1e13 + (moment(JOUR_J, a.passage_debut) || 0)); };
    L.sort(function (x, y) { return cle(x) - cle(y) || String(x.nom).localeCompare(String(y.nom), 'fr'); });
    if (!L.length) {
      el.innerHTML = '<div class="ca-vide">' + (!S.artistes.length ? 'Aucun artiste pour le moment.' : q ? 'Aucun artiste ne correspond à « ' + esc(S.q.trim()) + ' ».' : 'Personne dans cette liste.') + '</div>';
      return;
    }
    el.innerHTML = L.map(function (a) { return carte(a, s); }).join('');
  }

  function etatDirect() {
    var el = document.getElementById('ca-direct'); if (!el || !S) return;
    var ok = S.direct && !S.erreur && navigator.onLine !== false;
    el.className = 'ca-direct ' + (ok ? 'ok' : 'ko');
    el.innerHTML = '<i></i>' + (ok ? 'En direct' : navigator.onLine === false ? 'Hors ligne' : 'Connexion…');
  }
  function horloge() {
    var el = document.getElementById('ca-heure');
    if (el) el.textContent = new Date(maintenant()).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
  }
  function rendre() {
    if (!S || !document.getElementById('ca')) return;
    var z = document.getElementById('ca-liste'), y = z.scrollTop;
    chiffres(); blocSuivant(); onglets(); liste(); etatDirect();
    z.scrollTop = y;
  }

  // ------------------------------------------------------------------ Lecture et écriture
  async function actualiser() {
    if (!S) return;
    var n = ++S.lecture;
    try {
      var D = await lire();
      if (!S || n !== S.lecture) return;
      Object.keys(S.enCours).forEach(function (id) { if (S.log[id]) D.log[id] = S.log[id]; });
      S.artistes = D.artistes; S.log = D.log; S.charge = true; S.erreur = false;
      rendre();
    } catch (e) {
      if (!S || n !== S.lecture) return;
      S.erreur = true;
      if (!S.charge) rendre(); else etatDirect();
    }
  }
  function relire() { if (!S) return; clearTimeout(S.minuterie); S.minuterie = setTimeout(actualiser, 300); }

  async function pointer(id, gid, oui) {
    var a = S.artistes.find(function (x) { return x.id === id; }), G = GESTES.find(function (x) { return x.id === gid; });
    if (!a || !G || !S.ecriture) return;
    var avant = S.log[id], champs = {};
    champs[G.champ] = oui ? new Date().toISOString() : null;
    S.log[id] = Object.assign({ artiste_id: id }, avant || {}, champs);
    S.enCours[id] = (S.enCours[id] || 0) + 1;
    if (oui) { S.juste = id + gid; setTimeout(function () { if (S) S.juste = null; }, 700); }
    rendre();
    try {
      S.log[id] = await enregistrer(id, champs);
      if (!oui) toast(G.annule + ' : ' + a.nom);
    } catch (e) {
      if (S) { if (avant) S.log[id] = avant; else delete S.log[id]; }
      toast(erreur(e));
    } finally {
      if (S && S.enCours[id] && !--S.enCours[id]) delete S.enCours[id];
      rendre();
    }
  }

  // ------------------------------------------------------------------ Feuille de modification
  function feuille(html) {
    var d = document.getElementById('ca-feuille');
    d.innerHTML = html;
    if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
    return d;
  }
  function fermerFeuille() { var d = document.getElementById('ca-feuille'); if (d && d.open) { if (d.close) d.close(); else d.removeAttribute('open'); } }
  function feuilleModifier(id) {
    var a = S.artistes.find(function (x) { return x.id === id; }); if (!a) return;
    var d = feuille('<div class="ca-feuille-tete"><h2>' + esc(a.nom) + '</h2><button type="button" class="ca-fermer" data-ca="fermer" aria-label="Fermer">' + ICONES.croix + '</button></div>' +
      '<div class="ca-feuille-corps">' + formulaire(a, log(a)) + '</div>' +
      '<div class="ca-feuille-actions"><button type="button" class="ca-sec" data-ca="fermer">Annuler</button><button type="button" class="ca-principal" data-ca="enregistrer" data-id="' + esc(id) + '">Enregistrer</button></div>');
    d.scrollTop = 0;
  }
  async function enregistrerFeuille(id, b) {
    var f = document.getElementById('lg-form'); if (!f) return;
    var msg = document.getElementById('lg-msg');
    b.disabled = true; b.textContent = 'Enregistrement…'; msg.textContent = '';
    S.enCours[id] = (S.enCours[id] || 0) + 1;
    try {
      S.log[id] = await enregistrer(id, lireFormulaire(f));
      fermerFeuille(); rendre(); toast('Logistique enregistrée');
    } catch (e) {
      msg.textContent = erreur(e); b.disabled = false; b.textContent = 'Enregistrer';
    } finally {
      if (S && S.enCours[id] && !--S.enCours[id]) delete S.enCours[id];
    }
  }

  // ------------------------------------------------------------------ Gestes
  function clic(ev) {
    if (!S) return;
    var t = ev.target.closest('[data-ca]'); if (!t) return;
    var a = t.getAttribute('data-ca'), c = t.closest('.ca-carte'), id = (c && c.getAttribute('data-id')) || t.getAttribute('data-id');
    if (a === 'faire') pointer(id, t.getAttribute('data-g'), true);
    else if (a === 'defaire') pointer(id, t.getAttribute('data-g'), false);
    else if (a === 'details') { S.ouvert = S.ouvert === id ? null : id; liste(); }
    else if (a === 'voir') {
      S.ouvert = id; S.filtre = 'tous'; S.q = ''; var qi = document.getElementById('ca-q'); if (qi) qi.value = ''; majEffacer(); rendre();
      var el = document.querySelector('.ca-carte[data-id="' + id + '"]'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    else if (a === 'modifier') feuilleModifier(id);
    else if (a === 'enregistrer') enregistrerFeuille(id, t);
    else if (a === 'fermer') fermerFeuille();
    else if (a === 'filtre') { S.filtre = t.getAttribute('data-f'); onglets(); liste(); document.getElementById('ca-liste').scrollTop = 0; }
    else if (a === 'effacer') { S.q = ''; var q = document.getElementById('ca-q'); q.value = ''; q.focus(); majEffacer(); liste(); }
    else if (a === 'relire') { S.erreur = false; liste(); actualiser(); }
    else if (a === 'plein') pleinEcran();
    else if (a === 'feuille-pdf') window.FLORE_ART_PDF.avecBouton(t, function () { return window.FLORE_ART_PDF.feuilleDeRoute(id); });
  }
  function majEffacer() { var b = document.querySelector('[data-ca="effacer"]'); if (b) b.hidden = !S || !S.q; }
  function saisie(ev) { if (!S || ev.target.id !== 'ca-q') return; S.q = ev.target.value; majEffacer(); liste(); document.getElementById('ca-liste').scrollTop = 0; }
  function pleinEcran() {
    var r = document.documentElement, actif = document.fullscreenElement || document.webkitFullscreenElement;
    if (actif) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { var p = (r.requestFullscreen || r.webkitRequestFullscreen).call(r); if (p && p.catch) p.catch(function () {}); }
  }
  function majPlein() { var b = document.querySelector('[data-ca="plein"]'); if (b) b.textContent = (document.fullscreenElement || document.webkitFullscreenElement) ? 'Quitter le plein écran' : 'Plein écran'; }
  async function garderEveil() {
    if (!S || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    try { S.eveil = await navigator.wakeLock.request('screen'); } catch (e) { S.eveil = null; }
  }
  function visibilite() { if (!S) return; if (document.visibilityState === 'visible') { garderEveil(); actualiser(); } }
  function reseau() { if (!S) return; etatDirect(); if (navigator.onLine) actualiser(); }

  function ouvrir(conteneur) {
    if (S) quitter();
    S = { artistes: [], log: {}, enCours: {}, filtre: 'tous', q: '', ouvert: null, charge: false, erreur: false, direct: false,
      lecture: 0, minuterie: null, canaux: [], intervalles: [], eveil: null, juste: null, ecriture: ecriture() };
    document.body.classList.add('qg-charge-artistes');
    conteneur.innerHTML = squelette();
    var ca = document.getElementById('ca');
    if (!S.ecriture) ca.classList.add('lecture');
    ca.addEventListener('click', clic);
    document.getElementById('ca-feuille').addEventListener('click', function (ev) { if (ev.target === ev.currentTarget) { fermerFeuille(); return; } clic(ev); });
    ca.addEventListener('input', saisie);
    ca.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && ev.target.id === 'ca-q' && S && S.q) { S.q = ''; ev.target.value = ''; majEffacer(); liste(); } });
    document.addEventListener('fullscreenchange', majPlein);
    document.addEventListener('visibilitychange', visibilite);
    window.addEventListener('online', reseau);
    window.addEventListener('offline', reseau);
    horloge(); etatDirect();
    // Horloge, « à suivre » et temps relatifs à jour chaque minute ; relecture de secours toutes les 30 s
    S.intervalles.push(setInterval(function () { horloge(); if (S && S.charge && !document.getElementById('ca-feuille').open) rendre(); }, 30000));
    S.intervalles.push(setInterval(function () { if (document.visibilityState === 'visible') actualiser(); }, 30000));
    actualiser();
    var ch = api.client.channel('qg-artistes-logistique-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'artistes_logistique' }, relire)
      .subscribe(function (e) { if (!S) return; S.direct = e === 'SUBSCRIBED'; etatDirect(); if (S.direct) relire(); });
    S.canaux.push(ch);
    garderEveil();
  }
  function quitter() {
    if (!S) return;
    var s = S; S = null;
    clearTimeout(s.minuterie);
    s.intervalles.forEach(clearInterval);
    s.canaux.forEach(function (ch) { try { api.client.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    if (s.eveil) s.eveil.release().catch(function () {});
    document.removeEventListener('fullscreenchange', majPlein);
    document.removeEventListener('visibilitychange', visibilite);
    window.removeEventListener('online', reseau);
    window.removeEventListener('offline', reseau);
    document.body.classList.remove('qg-charge-artistes');
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
  }

  window.QG_ARTISTES_LOGISTIQUE = { ouvrir: ouvrir, quitter: quitter, visible: function () { return !!api && lecture(); } };
})();
