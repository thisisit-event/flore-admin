// FLORE 2027 · Dashboard · Artistes : logistique (module partagé) et mode « chargé des artistes »
// La personne qui s'occupe des artistes le jour J voit, artiste par artiste : arrivée, départ, heure de passage,
// balances, loge, repas (régimes, allergies), hébergement, contact sur place, accompagnants, besoins techniques, notes.
// Elle coche « Arrivé », « Balances faites », « Parti ». Elle ne voit jamais un cachet, un budget ni un contrat :
// la base le garantit (rubrique artistes_logistique : table artistes_logistique et fonction artistes_liste(),
// migration qg_artistes_logistique de flore-exposants). L'écran ne protège rien. Aucune donnée dans ce fichier.
// Sur le modèle du mode accueil des Invitations (assets/accueil.js), sans le modifier.
// Balances et line checks (décision de Morgan du 20/12/2026) : aucune heure n'est arrêtée. Les créneaux saisis sont des
// hypothèses de travail, à caler avec le directeur technique ; ils se lisent partout comme tels (balanceHyp, aCaler).
// Le prénom du directeur technique est lu dans le document de la direction technique (outils_docs « technique-rider »),
// jamais écrit ici. Loges : un numéro attribué (loge_num) reste provisoire tant que Morgan ne l'a pas arrêté.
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
  // Balance au jour décidé sans heure arrêtée (samedi : avant l'ouverture au public), décision du 21/12/2026
  function balanceSansHeure(a) { return !!a && !a.balance_debut && a.balance_jour === 'samedi'; }
  function balance(a) {
    if (balanceSansHeure(a)) return 'Sam. matin, avant 11 h';
    if (!a.balance_debut) return '';
    var j = a.balance_jour === 'vendredi' ? 'Ven.' : a.balance_jour === 'line_check' ? 'Line check' : 'Sam.';
    return j + ' ' + hm(a.balance_debut) + (a.balance_fin ? ' à ' + hm(a.balance_fin) : '');
  }
  // Balances : aucun créneau officiel, les horaires se calent avec le directeur technique (décisions du 11/12 et du 20/12/2026)
  function horsCreneau() { return false; }
  var DT = { nom: '', promesse: null };
  /** Prénom du directeur technique, lu une fois dans le document de la direction technique (si la personne peut le lire). */
  function chargerDT() {
    if (DT.promesse) return DT.promesse;
    DT.promesse = (async function () {
      if (!api || !peut('technique', 'lecture')) return '';
      try {
        var r = await api.client.from('outils_docs').select('contacts:donnees->TECH_CONTACTS').eq('outil', 'technique-rider').eq('chemin', 'donnees').eq('doc_id', 'rider').maybeSingle();
        var C = (r.data && Array.isArray(r.data.contacts)) ? r.data.contacts : [];
        var x = C.map(function (k) { return (k && k.c) || []; }).find(function (c) { return /direction technique/i.test(String(c[0] || '')) && c[1]; });
        DT.nom = x ? String(Array.isArray(x[1]) ? x[1][0] : x[1]).trim().split(/\s+/)[0] : '';
      } catch (e) { DT.nom = ''; }
      return DT.nom;
    })();
    return DT.promesse;
  }
  function aCaler() { return 'à caler avec ' + (DT.nom || 'la direction technique'); }
  /** Créneau de balance lu comme une hypothèse de travail (jamais comme un horaire arrêté). */
  /** Ce qui suit une balance : « hypothèse, à caler avec … » ou, jour décidé sans heure, « à confirmer avec … ». */
  function balanceTag(a) { return balanceSansHeure(a) ? 'à confirmer avec ' + (DT.nom || 'la direction technique') : 'hypothèse, ' + aCaler(); }
  function balanceHyp(a) { var b = balance(a); return b ? b + ' · ' + balanceTag(a) : ''; }
  function lineCheckHyp(a) { return a.line_check ? hm(a.line_check) + ' · hypothèse, ' + aCaler() : ''; }
  /** Loge attribuée sur le plan (provisoire) ; sinon « à attribuer ». */
  function logeTexte(g) { g = g || {}; return g.loge_num ? 'Loge ' + g.loge_num + ' (provisoire)' : ''; }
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
      ['Balances', balance(a) ? esc(balance(a)) + ' <span class="tag manque">' + esc(balanceTag(a)) + '</span>' : ''],
      ['Line check', a.line_check ? esc(hm(a.line_check)) + ' <span class="tag manque">hypothèse, ' + esc(aCaler()) + '</span>' : ''],
      ['Loge', g.loge_num ? esc('Loge ' + g.loge_num) + ' <span class="tag">provisoire</span>' : '<span class="ca-pale">à attribuer</span>'],
      ['Loge demandée', esc(g.loge || '')],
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
      '<div class="ca-ligne">' + texte('loge', 'Loge demandée', { max: 300, aide: 'le numéro se donne sur le plan' }) +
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
    balanceHyp: balanceHyp, balanceTag: balanceTag, balanceSansHeure: balanceSansHeure, lineCheckHyp: lineCheckHyp, aCaler: aCaler, chargerDT: chargerDT, logeTexte: logeTexte,
    heureDe: heureDe, STATUTS: STATUTS, peut: peut, lecture: lecture, ecriture: ecriture, TEXTES: TEXTES,
    accompagnants: accompagnants, accompagnantsListe: accompagnantsListe, ZONES: ZONES, moment: moment, JOURS: JOURS, JOUR_J: JOUR_J, jourCourt: jourCourt
  };

  // ================================================================== Mode « chargé des artistes » (bénévole, jour J)
  // Refait le 20/12/2026 pour un bénévole au téléphone : où est mon artiste, quoi faire maintenant, qui appeler.
  // En haut, une consigne à la fois (« Accueillir X », « Emmener X au plateau »), puis une carte par artiste avec
  // un seul gros bouton pour l'étape suivante. Les balances restent des hypothèses : la régie donne l'heure.
  var S = null;
  function toast(t) { if (window.QG && window.QG.toast) window.QG.toast(t); }
  var ICONES = {
    croix: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    coche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    tel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.5l3 3-2 2.5a12 12 0 0 0 7.5 7.5l2.5-2 3 3-2 3C12 20.5 3.5 12 3.5 5.5z"/></svg>'
  };
  // Les trois gestes du jour J, dans l'ordre
  var GESTES = [
    { id: 'arrive', champ: 'arrive_le', faire: 'Arrivé', fait: 'Arrivé', annule: 'Arrivée annulée' },
    { id: 'balances', champ: 'balances_faites_le', faire: 'Balances faites', fait: 'Balances faites', annule: 'Balances remises à faire' },
    { id: 'parti', champ: 'parti_le', faire: 'Parti', fait: 'Parti', annule: 'Départ annulé' }
  ];
  var ETATS = { attendu: 'Attendu', sur_place: 'Sur place', parti: 'Parti' };

  function maintenant() { return Date.now(); }
  function log(a) { return (S && S.log[a.id]) || {}; }
  // Nom court du contact pour les boutons « Appeler » : sans parenthèse ; une adresse e-mail laisse place au numéro
  function nomContact(g) {
    var n = String((g && g.contact_nom) || '').replace(/\s*\([^)]*\)/g, '').trim();
    return n && !/@/.test(n) ? n : '';
  }
  function tel(g) { return g && g.contact_tel ? String(g.contact_tel).replace(/[^0-9+]/g, '') : ''; }
  // Heure d'un moment ; un moment hors du jour J (balance du vendredi) porte son jour
  function hDe(t) {
    var d = new Date(t), h = d.getHours() + 'h' + String(d.getMinutes()).padStart(2, '0'), j0 = moment(JOUR_J, '00:00');
    return j0 && (t < j0 || t >= j0 + 864e5) ? d.toLocaleDateString('fr-FR', { weekday: 'short' }) + ' ' + h : h;
  }
  // Les moments d'un artiste, écrits comme des consignes : accueillir, balance (hypothèse), au plateau, sur scène, raccompagner
  function moments(a) {
    var g = log(a), L = [], n = maintenant();
    var arr = moment(g.arrivee_date, g.arrivee_heure);
    if (arr) L.push({ t: arr, quoi: 'Arrivée', texte: 'Accueillir ' + a.nom, detail: [g.arrivee_moyen, g.arrivee_lieu].filter(Boolean).join(' · '), fait: !!g.arrive_le });
    var bal = moment(JOURS[a.balance_jour], a.balance_debut);
    if (bal) L.push({ t: bal, hyp: true, quoi: a.balance_jour === 'line_check' ? 'Line check' : 'Balance', texte: (a.balance_jour === 'line_check' ? 'Line check de ' : 'Balance de ') + a.nom,
      detail: 'heure donnée par la régie, prévue vers ' + hm(a.balance_debut), fait: !!g.balances_faites_le });
    var pas = moment(JOUR_J, a.passage_debut), fin = moment(JOUR_J, a.passage_fin) || (pas ? pas + 45 * 6e4 : null);
    var lc = moment(JOUR_J, a.line_check);
    if (lc) L.push({ t: lc, hyp: true, quoi: 'Line check', texte: 'Line check de ' + a.nom, detail: 'heure donnée par la régie, prévu vers ' + hm(a.line_check), fait: pas && n > pas });
    if (pas) {
      L.push({ t: (lc && lc < pas ? lc : pas) - 15 * 6e4, quoi: 'Au plateau', texte: 'Emmener ' + a.nom + ' au plateau', detail: 'passage à ' + hm(a.passage_debut) + ', côté scène', fait: n > pas });
      L.push({ t: pas, quoi: 'Sur scène', texte: a.nom + ' sur scène', detail: passage(a), fait: fin && n > fin, scene: true });
    }
    var dep = moment(g.depart_date, g.depart_heure);
    if (dep) L.push({ t: dep, quoi: 'Départ', texte: 'Raccompagner ' + a.nom, detail: [g.depart_moyen, g.depart_lieu].filter(Boolean).join(' · '), fait: !!g.parti_le });
    return L.sort(function (x, y) { return x.t - y.t; });
  }
  // Le prochain moment non fait (un moment en retard de moins d'une heure reste à suivre)
  function prochain(a) {
    var n = maintenant();
    return moments(a).filter(function (m) { return !m.fait; }).find(function (m) { return m.t >= n - 36e5; }) || null;
  }
  function aVenir(k) {
    if (!S) return [];
    var L = [];
    S.artistes.forEach(function (a) {
      if (log(a).parti_le) return;
      var n = maintenant();
      moments(a).filter(function (m) { return !m.fait && m.t >= n - 36e5; }).forEach(function (m) { L.push({ a: a, p: m }); });
    });
    return L.sort(function (x, y) { return x.p.t - y.p.t; }).slice(0, k || 3);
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
  function quand(t) {
    var d = new Date(t), j = new Date(JOUR_J + 'T12:00:00');
    var meme = d.toDateString() === j.toDateString();
    return (meme ? '' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }) + ', ') + hDe(t);
  }

  function squelette() {
    var plein = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    var retour = window.QG_ARTISTES && window.QG_ARTISTES.visible() ? '#/artistes/lineup' : '';
    return '<div class="ca" id="ca">' +
      '<header class="ca-tete">' +
        '<img class="ca-logo" src="assets/logo-flore-blanc.png" alt="FLORE" width="74" height="32">' +
        '<div class="ca-titre"><h1>Artistes · jour J</h1><span>Ainterexpo · samedi 17 avril 2027</span></div>' +
        '<span class="ca-direct" id="ca-direct" role="status"></span>' +
        '<span class="ca-heure" id="ca-heure"></span>' +
        '<div class="ca-tete-actions">' +
          (plein ? '<button type="button" class="ca-btn-tete" data-ca="plein">Plein écran</button>' : '') +
          (retour ? '<a class="ca-btn-tete" href="' + retour + '">Quitter</a>' : '') +
        '</div>' +
      '</header>' +
      '<div class="ca-defile" id="ca-defile">' +
        '<section class="ca-maintenant" id="ca-maintenant" aria-live="polite"></section>' +
        '<div class="ca-barre" id="ca-barre"></div>' +
        '<div class="ca-liste" id="ca-liste"><div class="ca-vide">Chargement…</div></div>' +
        '<p class="ca-regle">Balances et line checks : la régie vous donne l\'heure. Loges : numéros provisoires tant que l\'organisation ne les a pas arrêtés.</p>' +
      '</div>' +
      '</div>' +
      '<dialog class="ca-feuille" id="ca-feuille"></dialog>';
  }

  // « Maintenant » : la consigne du moment, puis les deux suivantes
  function blocMaintenant() {
    var el = document.getElementById('ca-maintenant'); if (!el) return;
    var L = aVenir(3);
    if (!L.length) {
      el.innerHTML = S.artistes.length ? '<div class="ca-mt ca-mt-calme"><span class="ca-mt-lib">Maintenant</span><b class="ca-mt-texte">Rien à faire pour l\'instant</b><span class="ca-mt-detail">Toutes les étapes renseignées sont faites.</span></div>' : '';
      return;
    }
    var s = L[0], g = log(s.a), t = tel(g), retard = s.p.t < maintenant() - 5 * 6e4, proche = s.p.t <= maintenant() + 15 * 6e4;
    el.innerHTML = '<div class="ca-mt' + (retard ? ' retard' : '') + '">' +
        '<span class="ca-mt-lib">' + (retard ? 'En retard' : proche ? 'À faire maintenant' : 'Prochaine étape') + '</span>' +
        '<span class="ca-mt-quand"><b>' + (s.p.hyp ? 'vers ' : '') + esc(hDe(s.p.t)) + '</b>' + esc(relatif(s.p.t)) + '</span>' +
        '<b class="ca-mt-texte">' + esc(s.p.texte) + '</b>' +
        (s.p.detail ? '<span class="ca-mt-detail">' + esc(s.p.detail) + '</span>' : '') +
        (logeTexte(g) && !s.p.scene ? '<span class="ca-mt-detail">' + esc(logeTexte(g)) + '</span>' : '') +
        '<div class="ca-mt-act">' +
          (t ? '<a class="ca-mt-btn" href="tel:' + esc(t) + '">' + ICONES.tel + '<span>Appeler ' + esc(nomContact(g) || g.contact_tel || 'le contact') + '</span></a>' : '') +
          '<button type="button" class="ca-mt-btn sec" data-ca="voir" data-id="' + esc(s.a.id) + '">Tout sur ' + esc(s.a.nom) + '</button>' +
        '</div></div>' +
      (L.length > 1 ? '<ol class="ca-ensuite">' + L.slice(1).map(function (x) {
        return '<li><button type="button" data-ca="voir" data-id="' + esc(x.a.id) + '"><b>' + esc(hDe(x.p.t)) + '</b><span>' + esc(x.p.texte) + (x.p.hyp ? ' <small>(heure donnée par la régie)</small>' : '') + '</span></button></li>';
      }).join('') + '</ol>' : '');
  }

  // Compteurs et filtres sur une seule ligne
  function barre() {
    var el = document.getElementById('ca-barre'); if (!el) return;
    var n = S.artistes.length, c = { tous: n, attendu: 0, sur_place: 0, parti: 0 }, bal = 0;
    S.artistes.forEach(function (a) { c[etat(a)]++; if (log(a).balances_faites_le) bal++; });
    var L = [['tous', 'Tous'], ['attendu', 'Attendus'], ['sur_place', 'Sur place'], ['parti', 'Partis']];
    el.innerHTML = '<nav class="ca-onglets" aria-label="Filtrer">' + L.map(function (o) {
        return '<button type="button" class="ca-onglet" data-ca="filtre" data-f="' + o[0] + '" aria-pressed="' + (S.filtre === o[0]) + '"><span>' + o[1] + '</span><small>' + c[o[0]] + '</small></button>';
      }).join('') + '</nav>' +
      '<span class="ca-cumul">Balances faites <b>' + bal + '</b>/' + n + '</span>';
  }

  // Une carte par artiste : qui, où, l'étape suivante en un seul gros bouton, appeler
  function carte(a) {
    var g = log(a), p = prochain(a), t = tel(g), e = etat(a);
    var suivant = GESTES.find(function (G) { return !g[G.champ]; });
    var st = a.statut === 'confirme' || a.statut === 'contrat_signe' ? '' : '<span class="tag manque">' + esc(STATUTS[a.statut] || a.statut) + '</span>';
    var faits = GESTES.filter(function (G) { return g[G.champ]; });
    var autres = GESTES.filter(function (G) { return !g[G.champ] && G !== suivant; });
    return '<article class="ca-carte etat-' + e + '" data-id="' + esc(a.id) + '">' +
      '<div class="ca-carte-tete">' +
        '<div class="ca-qui"><h2 class="ca-nom">' + esc(a.nom) + '</h2><span class="ca-etat e-' + e + '">' + ETATS[e] + '</span>' + st + '</div>' +
        '<span class="ca-passage">' + (a.passage_debut ? '<b>' + esc(hm(a.passage_debut)) + '</b><small>sur scène</small>' : '<small>passage à définir</small>') + '</span>' +
      '</div>' +
      (p ? '<p class="ca-prochain"><span>Ensuite</span><b>' + esc(p.texte) + '</b><em>' + esc(hDe(p.t)) + (p.hyp ? ', heure donnée par la régie' : ', ' + relatif(p.t)) + '</em></p>' : '') +
      '<dl class="ca-ou">' +
        '<div><dt>Loge</dt><dd>' + (g.loge_num ? esc(g.loge_num) + ' <small>provisoire</small>' : '<span class="ca-pale">à attribuer</span>') + '</dd></div>' +
        '<div><dt>Contact</dt><dd>' + (nomContact(g) || g.contact_tel ? esc(nomContact(g) || g.contact_tel) : '<span class="ca-pale">aucun</span>') + '</dd></div>' +
      '</dl>' +
      (g.allergies ? '<p class="ca-allergies"><b>Allergies</b> ' + esc(g.allergies) + '</p>' : '') +
      '<div class="ca-gestes">' +
        (suivant ? (S.ecriture ? '<button type="button" class="ca-faire" data-ca="faire" data-g="' + suivant.id + '">' + ICONES.coche + '<span>' + esc(suivant.faire) + '</span></button>'
          : '<span class="ca-attente">' + esc(suivant.faire) + ' : pas encore</span>') : '') +
        (faits.length || autres.length ? '<div class="ca-gestes-autres">' +
          faits.map(function (G) {
            return '<span class="ca-fait' + (S.juste === a.id + G.id ? ' nouveau' : '') + '">' + ICONES.coche + esc(G.fait) + ' <small>' + esc(heureDe(g[G.champ])) + '</small>' +
              (S.ecriture ? '<button type="button" class="ca-annuler" data-ca="defaire" data-g="' + G.id + '" aria-label="Annuler : ' + esc(G.fait) + '">Annuler</button>' : '') + '</span>';
          }).join('') +
          (S.ecriture ? autres.map(function (G) { return '<button type="button" class="ca-petit" data-ca="faire" data-g="' + G.id + '">' + esc(G.faire) + '</button>'; }).join('') : '') +
        '</div>' : '') +
      '</div>' +
      '<div class="ca-plus">' +
        (t ? '<a class="ca-appel" href="tel:' + esc(t) + '">' + ICONES.tel + '<span>Appeler ' + esc(nomContact(g) || 'le contact') + '</span></a>' : '') +
        '<button type="button" class="ca-voir" data-ca="voir">Tout voir</button>' +
      '</div>' +
      '</article>';
  }

  function liste() {
    var el = document.getElementById('ca-liste'); if (!el) return;
    if (!S.charge) {
      el.innerHTML = '<div class="ca-vide">' + (S.erreur ? 'Lecture impossible pour l\'instant. <button type="button" class="ca-lien" data-ca="relire">Réessayer</button>' : 'Chargement…') + '</div>';
      return;
    }
    var L = S.artistes.filter(function (a) { return S.filtre === 'tous' || etat(a) === S.filtre; });
    var cle = function (a) { var p = prochain(a); return (etat(a) === 'parti' ? 2e13 : 0) + (p ? p.t : 1e13 + (moment(JOUR_J, a.passage_debut) || 0)); };
    L.sort(function (x, y) { return cle(x) - cle(y) || String(x.nom).localeCompare(String(y.nom), 'fr'); });
    if (!L.length) { el.innerHTML = '<div class="ca-vide">' + (!S.artistes.length ? 'Aucun artiste pour le moment.' : 'Personne dans cette liste.') + '</div>'; return; }
    el.innerHTML = L.map(carte).join('');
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
    var z = document.getElementById('ca-defile'), y = z.scrollTop;
    blocMaintenant(); barre(); liste(); etatDirect();
    z.scrollTop = y;
    var f = document.getElementById('ca-feuille');
    if (f && f.open && S.feuille && S.feuille.type === 'voir') feuilleVoir(S.feuille.id, true);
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
      toast(oui ? G.fait + ' : ' + a.nom : G.annule + ' : ' + a.nom);
    } catch (e) {
      if (S) { if (avant) S.log[id] = avant; else delete S.log[id]; }
      toast(erreur(e));
    } finally {
      if (S && S.enCours[id] && !--S.enCours[id]) delete S.enCours[id];
      rendre();
    }
  }

  // ------------------------------------------------------------------ Feuilles : tout voir, modifier
  function feuille(html) {
    var d = document.getElementById('ca-feuille');
    d.innerHTML = html;
    if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
    return d;
  }
  function fermerFeuille() { var d = document.getElementById('ca-feuille'); if (S) S.feuille = null; if (d && d.open) { if (d.close) d.close(); else d.removeAttribute('open'); } }
  function feuilleVoir(id, garder) {
    var a = S.artistes.find(function (x) { return x.id === id; }); if (!a) return;
    var g = log(a), t = tel(g), d = document.getElementById('ca-feuille'), y = garder && d ? d.scrollTop : 0;
    S.feuille = { type: 'voir', id: id };
    var prog = moments(a);
    var lignes = details(a, g).filter(function (x) { return x[1] && ['Passage', 'Balances', 'Line check'].indexOf(x[0]) < 0; });
    d = feuille('<div class="ca-feuille-tete"><h2>' + esc(a.nom) + '</h2><button type="button" class="ca-fermer" data-ca="fermer" aria-label="Fermer">' + ICONES.croix + '</button></div>' +
      '<div class="ca-feuille-corps">' +
        (t ? '<a class="ca-mt-btn ca-feuille-appel" href="tel:' + esc(t) + '">' + ICONES.tel + '<span>Appeler ' + esc(nomContact(g) || 'le contact') + ' · ' + esc(g.contact_tel) + '</span></a>' : '') +
        (g.allergies ? '<p class="ca-allergies"><b>Allergies</b> ' + esc(g.allergies) + '</p>' : '') +
        '<h3 class="ca-feuille-h">Sa journée</h3>' +
        (prog.length ? '<ol class="ca-prog">' + prog.map(function (m) {
          return '<li class="' + (m.fait ? 'fait' : '') + (m.scene ? ' scene' : '') + '"><b>' + esc(hDe(m.t)) + '</b><span>' + esc(m.texte) + (m.detail ? '<small>' + esc(m.detail) + '</small>' : '') + '</span>' +
            (m.hyp ? '<em class="tag manque">heure donnée par la régie</em>' : m.fait ? '<em class="tag vert">fait</em>' : '') + '</li>';
        }).join('') + '</ol>' : '<p class="ca-pale">Aucun horaire renseigné.</p>') +
        '<h3 class="ca-feuille-h">À savoir</h3>' +
        '<dl class="ca-details">' + (lignes.length ? lignes.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') : '<div><dd>Rien de renseigné pour l\'instant.</dd></div>') + '</dl>' +
      '</div>' +
      '<div class="ca-feuille-actions">' +
        (S.ecriture ? '<button type="button" class="ca-sec" data-ca="modifier" data-id="' + esc(id) + '">Modifier</button>' : '<span></span>') +
        '<button type="button" class="ca-principal" data-ca="fermer">Fermer</button></div>');
    d.scrollTop = y;
  }
  function feuilleModifier(id) {
    var a = S.artistes.find(function (x) { return x.id === id; }); if (!a) return;
    S.feuille = { type: 'modifier', id: id };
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
    var a = t.getAttribute('data-ca'), c = t.closest('.ca-carte'), id = t.getAttribute('data-id') || (c && c.getAttribute('data-id'));
    if (a === 'faire') pointer(id, t.getAttribute('data-g'), true);
    else if (a === 'defaire') pointer(id, t.getAttribute('data-g'), false);
    else if (a === 'voir') feuilleVoir(id);
    else if (a === 'modifier') feuilleModifier(id);
    else if (a === 'enregistrer') enregistrerFeuille(id, t);
    else if (a === 'fermer') fermerFeuille();
    else if (a === 'filtre') { S.filtre = t.getAttribute('data-f'); barre(); liste(); }
    else if (a === 'relire') { S.erreur = false; liste(); actualiser(); }
    else if (a === 'plein') pleinEcran();
  }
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
    S = { artistes: [], log: {}, enCours: {}, filtre: 'tous', feuille: null, charge: false, erreur: false, direct: false,
      lecture: 0, minuterie: null, canaux: [], intervalles: [], eveil: null, juste: null, ecriture: ecriture() };
    document.body.classList.add('qg-charge-artistes');
    conteneur.innerHTML = squelette();
    var ca = document.getElementById('ca');
    if (!S.ecriture) ca.classList.add('lecture');
    ca.addEventListener('click', clic);
    document.getElementById('ca-feuille').addEventListener('click', function (ev) { if (ev.target === ev.currentTarget) { fermerFeuille(); return; } clic(ev); });
    document.getElementById('ca-feuille').addEventListener('close', function () { if (S) S.feuille = null; });
    document.addEventListener('fullscreenchange', majPlein);
    document.addEventListener('visibilitychange', visibilite);
    window.addEventListener('online', reseau);
    window.addEventListener('offline', reseau);
    horloge(); etatDirect();
    chargerDT().then(function () { if (S && S.charge) rendre(); });
    // Horloge et « maintenant » à jour ; relecture de secours toutes les 30 s
    S.intervalles.push(setInterval(function () { horloge(); if (S && S.charge && !(S.feuille && S.feuille.type === 'modifier')) rendre(); }, 30000));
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
