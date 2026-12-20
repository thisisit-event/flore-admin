/* FLORE QG · Objet « Les pass bénévoles » (assets/objets/pass.js et pass.css).
   Le pass du bénévole choisi pend à un cordon : on l'attrape, on le tire, il oscille (ressort, pendule) et revient ;
   un clic le retourne (recto : identité, équipe, mission, créneau ; verso : QR code d'une simple référence
   FLORE-BEN-xxxxxx, jamais de nom). À droite : chiffres, barres par équipe, scan simulé du jour J (démo seulement),
   quatre vues (Fiche, Présence, Équipes, Indisponibilités) puis le mur des mini-pass.
   Lecture seule : aucune écriture en base, aucune coordonnée lue (jamais personnes_coordonnees).
   Contrat : window.FLORE_OBJETS.pass.monter(el, ctx) renvoie { detruire }. Aucune donnée réelle dans ce fichier :
   la démo n'utilise que des prénoms fictifs et des initiales. */
(function () {
  'use strict';
  window.FLORE_OBJETS = window.FLORE_OBJETS || {};

  // Créneaux (même liste que la base : droits.equipes_creneaux_liste)
  var CRENEAUX = [
    ['ven_installation', 'Ven.', 'Montage', 'Vendredi, montage'],
    ['sam_matin', 'Sam.', 'Matin', 'Samedi matin'],
    ['sam_apres_midi', 'Sam.', 'Après-midi', 'Samedi après-midi'],
    ['sam_soir', 'Sam.', 'Soir', 'Samedi soir'],
    ['dim_demontage', 'Dim.', 'Démontage', 'Dimanche, démontage']
  ];
  var CR_LONG = {};
  CRENEAUX.forEach(function (c) { CR_LONG[c[0]] = c[3]; });
  var MISSIONS = { installation: 'Montage', accueil: 'Accueil', billetterie: 'Billetterie et contrôle', information: 'Point info', bars: 'Bars', jardin: 'Jardin des Saveurs', technique: 'Scène et technique', coulisses: 'Coulisses', logistique: 'Logistique', proprete: 'Propreté et tri', photo: 'Presse et photo', demontage: 'Démontage', indifferent: 'Peu importe' };
  var STATUTS = { candidat: 'À traiter', en_attente: 'En attente', accepte: 'Accepté', refuse: 'Refusé', retire: 'Retiré' };
  var RANG = { accepte: 0, en_attente: 1, candidat: 2 };
  var PASTEL = { bleu: '#9FD4F2', vert: '#A8DDB5', orange: '#FFB65C', violet: '#B9A7F5', rose: '#F6A9C6' };
  var SUITE = ['#9FD4F2', '#FFB65C', '#F6A9C6', '#B9A7F5', '#A8DDB5'];
  var NEUTRE = '#E3DDD0';
  var VUES = [['fiche', 'Fiche'], ['presence', 'Présence'], ['equipes', 'Équipes'], ['indispos', 'Indisponibilités']];
  var H0 = 7, H1 = 23; // grille de présence du jour J : 7 h à 23 h

  // Physique du pendule (pixels et secondes)
  var G = 2600, K = 140, C = 1.55, KPHI = 170, CPHI = 9, KF = 150, CF = 17.6, PAS = 1 / 240;

  var compte = 0;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function initiales(p) {
    var a = String(p.prenom || '').trim(), b = String(p.nom || '').replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, '');
    return ((a.charAt(0) || '?') + (b.charAt(0) || '')).toUpperCase();
  }
  function nomComplet(p) { return [p.prenom, p.nom].filter(Boolean).join(' '); }
  function reference(id) { return 'FLORE-BEN-' + String(id || '').replace(/[^0-9a-zA-Z]/g, '').slice(0, 6).toUpperCase(); }
  function minutes(t) { var m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
  function hhmm(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  function dateCourte(d) { if (!d) return ''; try { return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); } catch (e) { return ''; } }
  function pluriel(n, un, plusieurs) { return n + ' ' + (n > 1 ? plusieurs : un); }

  // ---------------------------------------------------------------------------------------------------------------
  // Démo : 14 bénévoles fictifs (prénom et initiale), 4 équipes, postes du samedi. Aucune requête.
  // ---------------------------------------------------------------------------------------------------------------
  function donneesDemo() {
    var equipes = [
      { id: 'demo-eq-accueil', nom: 'Accueil et billetterie', couleur: 'bleu', canal: '2' },
      { id: 'demo-eq-bars', nom: 'Bars', couleur: 'orange', canal: '3' },
      { id: 'demo-eq-jardin', nom: 'Jardin des Saveurs', couleur: 'rose', canal: '4' },
      { id: 'demo-eq-logistique', nom: 'Logistique', couleur: 'violet', canal: '5' }
    ];
    var L = [
      ['3fa2c1', 'Léa', 'M.', 'accepte', 0, ['accueil', 'information'], ['sam_matin', 'sam_apres_midi'], '07', 'Anglais courant, à l\'aise avec le public', true, 'candidature', '2026-10-28', '2026-11-06'],
      ['8b04de', 'Hugo', 'B.', 'accepte', 0, ['billetterie'], ['sam_matin', 'sam_soir'], '', 'Contrôle des billets, garde son calme', false, 'candidature', '2026-11-03', '2026-11-10'],
      ['c71e5a', 'Inès', 'R.', 'accepte', 0, ['information'], ['sam_apres_midi', 'sam_soir'], '', '', true, 'qg', '2026-11-12', '2026-11-12'],
      ['5d9f30', 'Malo', 'T.', 'candidat', 0, ['accueil'], ['sam_matin'], '', '', false, 'candidature', '2026-12-14', '2026-12-14'],
      ['e2a847', 'Jade', 'L.', 'accepte', 1, ['bars'], ['sam_apres_midi', 'sam_soir'], '12', 'Service au bar, tenue de caisse', true, 'candidature', '2026-10-30', '2026-11-04'],
      ['91c6fb', 'Noé', 'P.', 'accepte', 1, ['bars'], ['sam_soir'], '', '', false, 'candidature', '2026-11-20', '2026-11-27'],
      ['4e7b12', 'Lina', 'D.', 'candidat', 1, ['bars', 'proprete'], [], '', '', false, 'candidature', '2026-12-16', '2026-12-16'],
      ['a0f3c9', 'Sacha', 'G.', 'accepte', 2, ['jardin'], ['sam_matin', 'sam_apres_midi'], '21', 'Hygiène alimentaire, cuisine sans gluten', true, 'candidature', '2026-11-01', '2026-11-08'],
      ['6c2d84', 'Alix', 'F.', 'en_attente', 2, ['jardin'], ['sam_apres_midi'], '', '', true, 'candidature', '2026-12-02', '2026-12-09'],
      ['f58a2e', 'Tom', 'C.', 'accepte', 2, ['jardin', 'proprete'], [], '', '', false, 'qg', '2026-11-25', '2026-11-25'],
      ['2b97e0', 'Zoé', 'V.', 'accepte', 3, ['logistique', 'installation'], ['ven_installation', 'sam_matin'], '30', 'Permis B, montage de stands', true, 'candidature', '2026-10-26', '2026-11-02'],
      ['d4610b', 'Nils', 'H.', 'accepte', 3, ['installation', 'demontage'], ['ven_installation', 'dim_demontage'], '', 'Bricolage, électricité de base', false, 'candidature', '2026-11-09', '2026-11-16'],
      ['7e3c55', 'Rose', 'K.', 'candidat', 3, ['logistique'], ['sam_soir', 'dim_demontage'], '', '', false, 'candidature', '2026-12-18', '2026-12-18'],
      ['b8e1f7', 'Yanis', 'A.', 'retire', 3, ['logistique'], ['sam_matin'], '', '', true, 'candidature', '2026-11-05', '2026-12-11']
    ];
    var pers = L.map(function (x, i) {
      return { id: x[0] + '00-7a1b-4c2d-9e3f-0000000000' + String(i + 10), prenom: x[1], nom: x[2], statut: x[3], equipe_id: equipes[x[4]].id, missions: x[5], creneaux: x[6], radio: x[7] || null, competences: x[8] || null, experience: x[9], source: x[10], cree_le: x[11] + 'T10:00:00Z', statut_le: x[12] + 'T10:00:00Z' };
    });
    equipes[0].responsable_id = pers[0].id; equipes[1].responsable_id = pers[4].id;
    equipes[2].responsable_id = pers[7].id; equipes[3].responsable_id = pers[10].id;
    var P = [
      [0, 'Accueil public, entrée 2', '08:00', '13:00', 3, 3], [0, 'Billetterie et contrôle', '13:00', '18:00', 3, 2],
      [0, 'Point info, soirée', '18:00', '23:00', 2, 1], [1, 'Bar central', '11:00', '18:00', 3, 2],
      [1, 'Bar de la soirée', '18:00', '23:00', 4, 2], [2, 'Service du midi', '10:30', '15:00', 3, 2],
      [2, 'Service de l\'après-midi', '15:00', '19:00', 2, 1], [3, 'Mise en place des halls', '07:00', '10:00', 3, 2],
      [3, 'Tri et propreté', '12:00', '17:00', 2, 1], [3, 'Fermeture et rangement', '21:00', '23:00', 3, 1]
    ];
    var postes = P.map(function (x, i) { return { id: 'demo-poste-' + i, equipe_id: equipes[x[0]].id, nom: x[1], jour: 'samedi', debut: x[2], fin: x[3], besoin: x[4], rempli: x[5] }; });
    return { pers: pers, equipes: equipes, postes: postes, postesDemo: false };
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Lecture réelle (seulement des select). Une colonne absente : on retente sans elle, sans rien casser.
  // ---------------------------------------------------------------------------------------------------------------
  async function essayer(fn, listes) {
    var der = null;
    for (var i = 0; i < listes.length; i++) {
      var r = await fn(listes[i]);
      if (!r.error) return r.data || [];
      der = r.error;
    }
    throw der || new Error('Lecture impossible');
  }
  async function chargerReel(api) {
    var c = api && api.client;
    if (!c || typeof c.from !== 'function') throw new Error('Connexion à la base indisponible.');
    var pers = await essayer(function (cols) { return c.from('personnes').select(cols).eq('type', 'benevole').limit(5000); }, [
      'id,prenom,nom,statut,equipe_id,missions,creneaux,radio,competences,experience,source,cree_le,statut_le',
      'id,prenom,nom,statut,equipe_id,missions,creneaux,competences,experience,source,cree_le,statut_le',
      'id,prenom,nom,statut,equipe_id,missions,creneaux'
    ]);
    var equipes = await essayer(function (cols) { return c.from('equipes').select(cols).limit(500); }, [
      'id,nom,couleur,canal,responsable_id,ordre', 'id,nom,couleur', 'id,nom'
    ]).catch(function () { return []; });
    var postes = null, postesDemo = false;
    try {
      var rp = await c.from('postes').select('id,nom,equipe_id,jour,debut,fin,besoin').limit(2000);
      if (rp.error) throw rp.error;
      var ra = await c.from('affectations').select('poste_id').limit(10000);
      var n = {};
      if (!ra.error) (ra.data || []).forEach(function (a) { n[a.poste_id] = (n[a.poste_id] || 0) + 1; });
      postes = (rp.data || []).map(function (p) { return Object.assign({}, p, { rempli: ra.error ? null : (n[p.id] || 0) }); });
    } catch (e) { postes = null; postesDemo = true; }
    // Responsables d'équipe absents de la liste des bénévoles (comité, bureau) : prénom et nom seulement
    var connus = {}, manque = [];
    pers.forEach(function (p) { connus[p.id] = 1; });
    equipes.forEach(function (e) { if (e.responsable_id && !connus[e.responsable_id]) manque.push(e.responsable_id); });
    var resp = [];
    if (manque.length) {
      try { var rr = await c.from('personnes').select('id,prenom,nom').in('id', manque); if (!rr.error) resp = rr.data || []; } catch (e) { resp = []; }
    }
    return { pers: pers, equipes: equipes, postes: postes, postesDemo: postesDemo, resp: resp };
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Petits gabarits
  // ---------------------------------------------------------------------------------------------------------------
  var ICONES = {
    gauche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg>',
    droite: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg>',
    scan: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M7 12h10"/></svg>',
    horloge: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    coche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4 4 9-9"/></svg>',
    radio: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="8" width="12" height="13" rx="2.5"/><path d="M9 8 15 3M9.5 13h5M9.5 16.5h5"/></svg>',
    fleche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5"/></svg>'
  };

  function mousquetonSVG(uid) {
    var g = uid + '-m1', h = uid + '-m2';
    return '<svg class="ob-pass-mousqueton" viewBox="0 0 40 72" aria-hidden="true"><defs>' +
      '<linearGradient id="' + g + '" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7F8994"/><stop offset=".38" stop-color="#F7F9FB"/><stop offset=".62" stop-color="#B7C0C9"/><stop offset="1" stop-color="#6A7581"/></linearGradient>' +
      '<linearGradient id="' + h + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EEF1F4"/><stop offset="1" stop-color="#8B95A0"/></linearGradient></defs>' +
      '<rect x="12.5" y="0" width="15" height="9.5" rx="2.4" fill="url(#' + g + ')" stroke="#56606B" stroke-width=".6"/>' +
      '<path d="M14.5 3.2h11M14.5 6.2h11" stroke="#56606B" stroke-width=".5" opacity=".45"/>' +
      '<circle cx="20" cy="13.4" r="3.6" fill="none" stroke="url(#' + g + ')" stroke-width="2.4"/>' +
      '<rect x="16.8" y="16.4" width="6.4" height="5.4" rx="1.7" fill="url(#' + h + ')" stroke="#56606B" stroke-width=".5"/>' +
      '<path d="M20 22 C 8.5 26, 8.5 45.5, 20 53 C 31.5 45.5, 31.5 26, 20 22 Z" fill="none" stroke="url(#' + g + ')" stroke-width="3.4" stroke-linejoin="round"/>' +
      '<path d="M27.1 30 L 24.3 44" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" opacity=".85"/>' +
      '<ellipse cx="20" cy="61" rx="6.6" ry="8.2" fill="none" stroke="url(#' + g + ')" stroke-width="2.6"/>' +
      '</svg>';
  }

  function lecteurHTML() {
    return '<div class="ob-pass-lecteur" aria-hidden="true"><div class="ob-pass-lecteur-corps">' +
      '<div class="ob-pass-lecteur-ecran"><span class="ob-pass-lecteur-l1">Prêt</span><span class="ob-pass-lecteur-l2">Bénévoles</span></div>' +
      '<div class="ob-pass-lecteur-vitre"><i></i></div>' +
      '<div class="ob-pass-lecteur-leds"><b></b><b></b><b></b></div>' +
      '<span class="ob-pass-lecteur-onde"></span><span class="ob-pass-lecteur-onde is-2"></span>' +
      '</div><div class="ob-pass-lecteur-pied"></div></div>';
  }

  function kpiHTML(cle, libelle, teinte) {
    return '<div class="ob-pass-kpi ' + teinte + '" data-k="' + cle + '"><span class="ob-pass-kpi-l">' + libelle + '</span>' +
      '<span class="ob-pass-kpi-n"><span class="ob-pass-od" data-od="' + cle + '"></span></span><span class="ob-pass-kpi-s"></span></div>';
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Le module
  // ---------------------------------------------------------------------------------------------------------------
  function monter(el, ctx) {
    ctx = ctx || {};
    var uid = 'obp' + (++compte);
    var demo = !!ctx.demo;
    var reduit = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var detruit = false, raf = 0, ro = null;
    var ecouteurs = [], minuteurs = [], anims = [];

    function on(t, ev, fn, o) { t.addEventListener(ev, fn, o || false); ecouteurs.push([t, ev, fn, o || false]); }
    function plusTard(fn, ms) {
      var id = setTimeout(function () { minuteurs = minuteurs.filter(function (x) { return x !== id; }); if (!detruit) fn(); }, ms);
      minuteurs.push(id); return id;
    }

    var S = { pers: [], eq: [], eqId: {}, postes: null, postesDemo: false, resp: {}, filtre: 'toutes', actif: null, arrives: {}, horloge: 7 * 60 + 34, scan: false, glisse: null, vue: 'fiche', etat: 'charge', erreur: '' };
    var F = { W: 0, H: 0, ax: 0, ay: 34, L: 220, L0: 200, cw: 300, ch: 450, clipH: 57, px: 0, py: 220, vx: 0, vy: 0, phi: 0, vphi: 0, tx: 0, ty: 0, fa: 0, vfa: 0, ft: 0, prise: null, tenu: null, tween: null, t: 0, acc: 0, pret: false, qrCote: 0 };

    // -------- Structure
    var hote = document.createElement('div');
    hote.className = 'ob-pass-hote';
    hote.innerHTML =
      '<div class="ob-pass' + (demo ? ' is-demo' : ' is-reel') + (reduit ? ' is-reduit' : '') + '">' +
        '<section class="ob-pass-scene" aria-label="Le pass au cordon">' +
          '<p class="ob-pass-aide">Attrapez le pass et tirez-le. Un clic le retourne.</p>' +
          (demo ? '<span class="ob-pass-pastille-demo">Démonstration : bénévoles fictifs</span>' : '') +
          '<svg class="ob-pass-cordon" aria-hidden="true">' +
            '<path class="ob-pass-brin-bord is-ar"/><path class="ob-pass-brin is-ar"/>' +
            '<path class="ob-pass-brin-bord is-av"/><path class="ob-pass-brin is-av" id="' + uid + '-fil"/>' +
            '<text class="ob-pass-brin-texte"><textPath href="#' + uid + '-fil" startOffset="18">FLORE FESTIVAL · 2027 · FLORE FESTIVAL · 2027 · FLORE FESTIVAL · 2027 · FLORE FESTIVAL · 2027</textPath></text>' +
          '</svg>' +
          '<span class="ob-pass-piton" aria-hidden="true"></span>' +
          '<div class="ob-pass-ombre" aria-hidden="true"></div>' +
          (demo ? lecteurHTML() : '') +
          '<div class="ob-pass-pendule"><div class="ob-pass-accroche">' + mousquetonSVG(uid) +
            '<div class="ob-pass-carte" role="button" tabindex="0" aria-pressed="false">' +
              '<div class="ob-pass-face ob-pass-recto"></div><div class="ob-pass-face ob-pass-verso"></div>' +
            '</div>' +
          '</div></div>' +
          (demo ? '<div class="ob-pass-faisceau" aria-hidden="true"></div>' : '') +
          '<div class="ob-pass-barre">' +
            '<div class="ob-pass-nav"><button type="button" class="ob-pass-fleche" data-nav="-1" aria-label="Pass précédent">' + ICONES.gauche + '</button>' +
            '<span class="ob-pass-pos">0 / 0</span>' +
            '<button type="button" class="ob-pass-fleche" data-nav="1" aria-label="Pass suivant">' + ICONES.droite + '</button></div>' +
            '<div class="ob-pass-qui"></div>' +
          '</div>' +
        '</section>' +
        '<aside class="ob-pass-panneau">' +
          '<header class="ob-pass-tete"><h2>Les pass bénévoles</h2><p>Ainterexpo, samedi 17 avril 2027</p></header>' +
          '<div class="ob-pass-kpis">' + kpiHTML('acceptes', 'Acceptés', 'is-ciel') + kpiHTML('traiter', 'À traiter', 'is-orange') +
            (demo ? kpiHTML('arrives', 'Arrivés', 'is-rose') : kpiHTML('attente', 'En attente', 'is-violet')) + '</div>' +
          '<div class="ob-pass-bloc ob-pass-repartition"><div class="ob-pass-bloc-t"><h3>Par équipe</h3>' +
            '<span class="ob-pass-legende"><i class="is-plein"></i>acceptés<i class="is-raye"></i>à traiter</span></div><div class="ob-pass-eqs"></div></div>' +
          '<div class="ob-pass-bloc ob-pass-scan">' +
            (demo
              ? '<div class="ob-pass-scan-l"><button type="button" class="ob-pass-btn-scan">' + ICONES.scan + '<span>Simuler le scan du jour J</span></button>' +
                '<button type="button" class="ob-pass-lien ob-pass-raz" hidden>Remettre à zéro</button></div>' +
                '<p class="ob-pass-scan-aide">Le pass passe devant le lecteur de l\'entrée bénévoles et le compteur des arrivées monte.</p>'
              : '<div class="ob-pass-jourj">' + ICONES.horloge + '<div><b>Le pointage s\'ouvrira le jour J</b><span>Samedi 17 avril 2027, à l\'entrée bénévoles</span></div></div>') +
            '<p class="ob-pass-annonce" aria-live="polite"></p>' +
          '</div>' +
          '<div class="ob-pass-bloc ob-pass-vues">' +
            '<div class="ob-pass-onglets" role="tablist" aria-label="Vues">' +
              VUES.map(function (v, i) { return '<button type="button" role="tab" class="ob-pass-onglet' + (i === 0 ? ' is-on' : '') + '" data-vue="' + v[0] + '" aria-selected="' + (i === 0) + '">' + v[1] + '<em></em></button>'; }).join('') +
              '<span class="ob-pass-onglet-barre" aria-hidden="true"></span>' +
            '</div>' +
            '<div class="ob-pass-vue" role="tabpanel"></div>' +
          '</div>' +
          '<div class="ob-pass-bloc ob-pass-murbloc"><div class="ob-pass-bloc-t"><h3>Le mur des pass</h3><span class="ob-pass-compte"></span></div>' +
            '<div class="ob-pass-filtres" role="group" aria-label="Filtrer par équipe"></div><div class="ob-pass-mur"></div></div>' +
        '</aside>' +
      '</div>';
    el.appendChild(hote);

    function q(s) { return hote.querySelector(s); }
    var R = q('.ob-pass'), scene = q('.ob-pass-scene'), svg = q('.ob-pass-cordon'), piton = q('.ob-pass-piton');
    var brins = [[q('.ob-pass-brin-bord.is-ar'), q('.ob-pass-brin.is-ar'), -8], [q('.ob-pass-brin-bord.is-av'), q('.ob-pass-brin.is-av'), 8]];
    var pendule = q('.ob-pass-pendule'), accroche = q('.ob-pass-accroche'), carte = q('.ob-pass-carte');
    var recto = q('.ob-pass-recto'), verso = q('.ob-pass-verso'), ombre = q('.ob-pass-ombre');
    var lecteur = q('.ob-pass-lecteur'), faisceau = q('.ob-pass-faisceau');
    var pos = q('.ob-pass-pos'), qui = q('.ob-pass-qui');
    var zoneEqs = q('.ob-pass-eqs'), zoneVue = q('.ob-pass-vue'), onglets = q('.ob-pass-onglets'), ongletBarre = q('.ob-pass-onglet-barre');
    var filtres = q('.ob-pass-filtres'), mur = q('.ob-pass-mur'), compteMur = q('.ob-pass-compte');
    var btnScan = q('.ob-pass-btn-scan'), btnRaz = q('.ob-pass-raz'), annonce = q('.ob-pass-annonce');

    // -------- Données dérivées
    function couleur(eq) { return eq ? eq._c : NEUTRE; }
    function equipeDe(p) { return (p && S.eqId[p.equipe_id]) || null; }
    function parId(id) { for (var i = 0; i < S.pers.length; i++) if (S.pers[i].id === id) return S.pers[i]; return null; }
    function ordreEq(p) { var e = equipeDe(p); return e ? e._i : 999; }
    function surMur() {
      return S.pers.filter(function (p) { return p.statut in RANG; }).sort(function (a, b) {
        return ordreEq(a) - ordreEq(b) || RANG[a.statut] - RANG[b.statut] || String(a.prenom).localeCompare(String(b.prenom), 'fr');
      });
    }
    function visibles() {
      var L = surMur();
      if (S.filtre === 'toutes') return L;
      if (S.filtre === 'sans') return L.filter(function (p) { return !equipeDe(p); });
      return L.filter(function (p) { return p.equipe_id === S.filtre; });
    }
    function actif() { return parId(S.actif); }
    function enAttente(p) { return p && (p.statut === 'candidat' || p.statut === 'en_attente'); }
    function nb(st) { return S.pers.filter(function (p) { return p.statut === st; }).length; }
    function nomResp(eq) {
      if (!eq || !eq.responsable_id) return null;
      var p = parId(eq.responsable_id) || S.resp[eq.responsable_id];
      return p ? p : null;
    }
    function creneauTexte(p) {
      var L = (p.creneaux || []).map(function (c) { return CR_LONG[c] || c; });
      if (!L.length) return 'À définir';
      return L.slice(0, 2).join(' + ') + (L.length > 2 ? ' + ' + (L.length - 2) : '');
    }
    function missionTexte(p) {
      var m = (p.missions || []).filter(function (x) { return x !== 'indifferent'; });
      return m.length ? (MISSIONS[m[0]] || m[0]) : 'À définir';
    }

    // -------- Compteurs qui roulent (odomètre)
    function odo(elt, val) {
      var s = String(Math.max(0, Math.round(Number(val) || 0)));
      if (elt._n !== s.length) {
        var h = '';
        for (var i = 0; i < s.length; i++) h += '<span class="ob-pass-od-c"><span class="ob-pass-od-p" style="transition-delay:' + ((s.length - 1 - i) * 70) + 'ms"><i>0</i><i>1</i><i>2</i><i>3</i><i>4</i><i>5</i><i>6</i><i>7</i><i>8</i><i>9</i></span></span>';
        elt.innerHTML = h; elt._n = s.length;
        void elt.offsetWidth;
      }
      var piles = elt.querySelectorAll('.ob-pass-od-p');
      for (var j = 0; j < piles.length; j++) piles[j].style.transform = 'translateY(' + (-Number(s[j]) * 10) + '%)';
      elt.setAttribute('aria-label', s);
    }
    // Les chiffres et jauges d'une zone fraîchement dessinée partent de zéro puis montent
    function animerChiffres(zone) {
      var ns = zone.querySelectorAll('[data-ob-n]'), ws = zone.querySelectorAll('[data-ob-w]');
      for (var i = 0; i < ns.length; i++) odo(ns[i], 0);
      plusTard(function () {
        for (var a = 0; a < ns.length; a++) odo(ns[a], ns[a].getAttribute('data-ob-n'));
        for (var b = 0; b < ws.length; b++) ws[b].style.width = clamp(Number(ws[b].getAttribute('data-ob-w')) || 0, 0, 100) + '%';
      }, reduit ? 0 : 60);
    }

    // -------- Le pass (recto et verso)
    function rectoHTML(p, vide) {
      var eq = equipeDe(p), c = couleur(eq), arr = S.arrives[p.id];
      return '<div class="ob-pass-contenu" style="--c:' + c + '">' +
          '<div class="ob-pass-bandeau">' +
            '<svg class="ob-pass-arcs" viewBox="0 0 200 200" aria-hidden="true"><circle cx="150" cy="150" r="40"/><circle cx="150" cy="150" r="66"/><circle cx="150" cy="150" r="92"/><circle cx="150" cy="150" r="118"/></svg>' +
            '<div class="ob-pass-marque"><b>FLORE</b><span>FESTIVAL</span></div>' +
            '<div class="ob-pass-holo"><span>2027</span></div>' +
          '</div>' +
          '<div class="ob-pass-avatar">' + esc(vide ? '' : initiales(p)) + '</div>' +
          '<div class="ob-pass-identite"><div class="ob-pass-prenom">' + esc(p.prenom || '') + '</div><div class="ob-pass-nom">' + esc(p.nom || '') + '</div></div>' +
          '<dl class="ob-pass-infos">' +
            '<div><dt>Équipe</dt><dd><i></i>' + esc(eq ? eq.nom : (vide ? '' : 'Sans équipe')) + '</dd></div>' +
            '<div><dt>Mission</dt><dd>' + esc(vide ? '' : missionTexte(p)) + '</dd></div>' +
            '<div class="is-large"><dt>Créneau</dt><dd>' + esc(vide ? '' : creneauTexte(p)) + '</dd></div>' +
          '</dl>' +
          '<div class="ob-pass-arrive' + (arr ? ' is-on' : '') + '">' + ICONES.coche + '<span>Arrivé à ' + esc(arr || '') + '</span></div>' +
          '<div class="ob-pass-pied"><span><b>Bénévole</b>, 17 avril 2027, Ainterexpo</span></div>' +
        '</div>' +
        (enAttente(p) ? '<div class="ob-pass-tampon"><span>En attente</span></div>' : '') +
        '<div class="ob-pass-grain"></div><div class="ob-pass-reflet"></div>';
    }
    function versoHTML(p) {
      var eq = equipeDe(p), chips = [];
      if (p.radio) chips.push('<span>' + ICONES.radio + 'Radio n° ' + esc(p.radio) + '</span>');
      if (eq && eq.canal) chips.push('<span>Canal équipe ' + esc(eq.canal) + '</span>');
      return '<div class="ob-pass-contenu" style="--c:' + couleur(eq) + '">' +
          '<div class="ob-pass-verso-tete"><b>FLORE FESTIVAL</b><span>Pass bénévole, édition 2027</span></div>' +
          '<div class="ob-pass-qr"><canvas width="10" height="10" aria-label="QR code ' + esc(reference(p.id)) + '" role="img"></canvas><span class="ob-pass-laser"></span><span class="ob-pass-qr-ok">' + ICONES.coche + '</span></div>' +
          '<div class="ob-pass-ref">' + esc(reference(p.id)) + '</div>' +
          '<p class="ob-pass-consigne">Présentez ce pass à l\'entrée bénévoles</p>' +
          (chips.length ? '<div class="ob-pass-radio">' + chips.join('') + '</div>' : '') +
          '<div class="ob-pass-verso-pied">Pass personnel, samedi 17 avril 2027</div>' +
        '</div><div class="ob-pass-grain"></div><div class="ob-pass-reflet"></div>';
    }
    function dessinerQR() {
      var p = actif(), cv = verso.querySelector('canvas');
      if (!cv) return;
      var css = Math.round(F.cw * 0.47), dpr = Math.min(3, window.devicePixelRatio || 1), cote = Math.round(css * dpr);
      cv.width = cote; cv.height = cote; cv.style.width = css + 'px'; cv.style.height = css + 'px';
      F.qrCote = css;
      var c2 = cv.getContext('2d');
      c2.fillStyle = '#FFFFFF'; c2.fillRect(0, 0, cote, cote);
      var texte = p ? reference(p.id) : 'FLORE-BEN-000000';
      if (window.FLORE_QR && typeof window.FLORE_QR.dessiner === 'function') {
        try { window.FLORE_QR.dessiner(c2, texte, 0, 0, cote, '#10233F', '#FFFFFF'); return; } catch (e) { /* plus bas */ }
      }
      c2.fillStyle = '#10233F'; c2.font = (12 * dpr) + 'px Inter, sans-serif'; c2.textAlign = 'center'; c2.fillText('QR indisponible', cote / 2, cote / 2);
    }
    function rendreCarte(p) {
      var vide = !p;
      if (vide) p = { id: '000000', prenom: S.etat === 'charge' ? 'Chargement' : 'Aucun pass', nom: S.etat === 'charge' ? '' : 'pour l\'instant', statut: 'accepte', missions: [], creneaux: [] };
      recto.innerHTML = rectoHTML(p, vide);
      verso.innerHTML = versoHTML(p);
      carte.classList.toggle('is-attente', enAttente(p));
      carte.classList.toggle('is-vide', vide);
      carte.classList.remove('is-lecture', 'is-ok');
      carte.setAttribute('aria-label', vide ? 'Aucun pass' : etiquetteCarte(p));
      dessinerQR();
      majBarre();
    }
    function etiquetteCarte(p) {
      return 'Pass de ' + nomComplet(p) + (F.ft >= 90 ? ', côté QR code' : ', côté identité') + '. Entrée pour le retourner, flèches pour changer de pass.';
    }
    function majBarre() {
      var p = actif(), L = visibles(), i = p ? L.indexOf(p) : -1;
      pos.textContent = (i >= 0 ? i + 1 : '·') + ' / ' + L.length;
      qui.innerHTML = p ? '<b>' + esc(nomComplet(p)) + '</b><span class="ob-pass-statut is-' + esc(p.statut) + '">' + esc(STATUTS[p.statut] || p.statut) + '</span>' : '';
    }

    // -------- Mise en page de la scène
    function disposer() {
      var W = scene.clientWidth, H = scene.clientHeight;
      if (!W || !H) return;
      var etroit = W < 560;
      var bas = etroit ? 66 : 82, ay = etroit ? 30 : 36, corde = etroit ? 44 : 64;
      var cw = Math.min(330, W * (etroit ? 0.56 : (demo ? 0.43 : 0.46)));
      var clipH = 52 * cw * 0.147 / 40, ch = cw * 1.5;
      var dispo = H - ay - bas - corde - clipH;
      if (ch > dispo) { ch = Math.max(210, dispo); cw = ch / 1.5; clipH = 52 * cw * 0.147 / 40; }
      var change = Math.abs(cw - F.cw) > 0.5 || !F.pret;
      var ancienL = F.L;
      F.W = W; F.H = H; F.bas = bas; F.cw = cw; F.ch = ch; F.clipH = clipH; F.ay = ay;
      F.L = Math.max(28, H - ay - bas - clipH - ch);
      F.L0 = F.L - G / K;
      F.ax = W * (demo ? (etroit ? 0.4 : 0.41) : 0.5);
      scene.style.setProperty('--ob-cw', cw.toFixed(2) + 'px');
      scene.style.setProperty('--ob-ch', ch.toFixed(2) + 'px');
      scene.style.setProperty('--ob-clip-w', (cw * 0.147).toFixed(2) + 'px');
      scene.style.setProperty('--ob-clip-h', clipH.toFixed(2) + 'px');
      scene.style.setProperty('--ob-fs', (cw / 300 * 16).toFixed(3) + 'px');
      svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      piton.style.transform = 'translate(' + (F.ax - 13).toFixed(1) + 'px,' + (ay - 13).toFixed(1) + 'px)';
      if (lecteur) {
        var lw = etroit ? 84 : 136, lh = Math.round(lw * 1.36);
        var lx = Math.min(W - lw - 12, F.ax + cw / 2 + (etroit ? 12 : 56));
        var ly = ay + F.L + clipH + ch * 0.5 - lh * 0.5;
        lecteur.style.width = lw + 'px'; lecteur.style.height = lh + 'px';
        lecteur.style.transform = 'translate(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px)';
        F.lect = { x: lx, y: ly, w: lw, h: lh };
      }
      if (!F.pret) {
        F.pret = true;
        if (reduit) { F.px = 0; F.py = F.L; }
        else { F.px = 46; F.py = F.L * 0.3; F.vx = -40; F.vy = 0; } // arrivée : le pass tombe et rebondit sur son cordon
        reveiller();
      } else if (!enMouvement()) { F.py = F.L; }
      else if (ancienL !== F.L) { F.py += F.L - ancienL; }
      if (change) dessinerQR();
      rendre();
    }

    // -------- Rendu d'une image
    function rendre() {
      var X = F.ax + F.px, Y = F.ay + F.py, rot = F.ty + F.fa;
      pendule.style.transform = 'translate3d(' + (X - F.cw / 2).toFixed(2) + 'px,' + Y.toFixed(2) + 'px,0) rotate(' + F.phi.toFixed(3) + 'deg)';
      carte.style.transform = 'rotateX(' + F.tx.toFixed(2) + 'deg) rotateY(' + rot.toFixed(2) + 'deg)';
      var cs = Math.abs(Math.cos(rot * Math.PI / 180));
      ombre.style.transform = 'translate3d(' + (X - F.cw / 2 + 16 + F.px * 0.05).toFixed(2) + 'px,' + (Y + F.clipH + 22).toFixed(2) + 'px,0) rotate(' + F.phi.toFixed(2) + 'deg) scaleX(' + (0.12 + 0.88 * cs).toFixed(3) + ')';
      carte.style.setProperty('--ob-sx', (50 + F.phi * 2.6 + F.ty * 2.4 - F.tx * 1.2).toFixed(1) + '%');
      carte.style.setProperty('--ob-h', (F.phi * 7 + F.ty * 6).toFixed(1) + 'deg');
      carte.style.setProperty('--ob-g', (0.28 + Math.min(0.5, (Math.abs(F.ty) + Math.abs(F.phi)) / 40)).toFixed(3));
      // Les deux brins du cordon, du piton au mousqueton, avec un peu de mou quand le pass remonte
      var d = Math.hypot(F.px, F.py), mou = Math.max(0, F.L - 6 - d) * 0.55, lat = clamp(-F.vx * 0.022, -28, 28);
      for (var i = 0; i < 2; i++) {
        var sx = F.ax + brins[i][2], sy = F.ay + 1, bx = X, by = Y + 2;
        var mx = (sx + bx) / 2, my = (sy + by) / 2, dx = bx - sx, dy = by - sy, l = Math.hypot(dx, dy) || 1;
        var nx = dy / l, ny = -dx / l, s = lat + mou * (i ? 1 : 0.7);
        var dd = 'M' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' Q' + (mx + nx * s).toFixed(1) + ' ' + (my + ny * s + mou * 0.4).toFixed(1) + ' ' + bx.toFixed(1) + ' ' + by.toFixed(1);
        brins[i][0].setAttribute('d', dd); brins[i][1].setAttribute('d', dd);
      }
      if (faisceau && S.scan) placerFaisceau();
    }

    // -------- Physique
    function pas(h) {
      var ax, ay;
      if (F.prise) { var kd = 520, cd = 45.6; ax = -kd * (F.px - F.prise.x) - cd * F.vx; ay = -kd * (F.py - F.prise.y) - cd * F.vy; }
      else if (F.tenu) { var kt = 80, ct = 17; ax = -kt * (F.px - F.tenu.x) - ct * F.vx; ay = -kt * (F.py - F.tenu.y) - ct * F.vy; }
      else { var d = Math.hypot(F.px, F.py) || 0.001, ex = d - F.L0; ax = -K * ex * F.px / d - C * F.vx; ay = -K * ex * F.py / d - C * F.vy + G; }
      F.vx += ax * h; F.vy += ay * h; F.px += F.vx * h; F.py += F.vy * h;
      var theta = clamp(-Math.atan2(F.px, F.py) * 57.2958, -80, 80), but = F.tenu ? 0 : theta;
      F.vphi += (-KPHI * (F.phi - but) - CPHI * F.vphi) * h; F.phi += F.vphi * h;
      var k = 1 - Math.exp(-h * 11);
      F.ty += (clamp(F.vx * 0.016, -26, 26) - F.ty) * k;
      F.tx += (clamp(-F.vy * 0.011, -16, 16) - F.tx) * k;
      F.vfa += (-KF * (F.fa - F.ft) - CF * F.vfa) * h; F.fa += F.vfa * h;
    }
    function pasReduit(dt) {
      if (F.prise) { F.px = F.prise.x; F.py = F.prise.y; }
      else if (F.tween) {
        var w = F.tween; w.t += dt;
        var e = 1 - Math.pow(1 - Math.min(1, w.t / w.d), 3);
        F.px = w.de.x + (w.a.x - w.de.x) * e; F.py = w.de.y + (w.a.y - w.de.y) * e;
        if (w.t >= w.d) F.tween = null;
      }
      F.vx = F.vy = F.vphi = F.vfa = 0; F.tx = F.ty = 0;
      F.phi = F.tenu ? 0 : clamp(-Math.atan2(F.px, F.py) * 57.2958, -80, 80);
      F.fa += (F.ft - F.fa) * (1 - Math.exp(-dt * 16));
      if (Math.abs(F.fa - F.ft) < 0.2) F.fa = F.ft;
    }
    function enMouvement() {
      if (F.prise || F.tenu || F.tween) return true;
      return Math.abs(F.vx) + Math.abs(F.vy) > 1.2 || Math.abs(F.px) > 0.25 || Math.abs(F.py - F.L) > 0.25 || Math.abs(F.vphi) > 0.3 ||
        Math.abs(F.phi) > 0.03 || Math.abs(F.fa - F.ft) > 0.08 || Math.abs(F.vfa) > 0.3 || Math.abs(F.tx) + Math.abs(F.ty) > 0.03;
    }
    function boucle(t) {
      raf = 0;
      if (detruit) return;
      var dt = (t - F.t) / 1000; F.t = t;
      if (!(dt > 0)) dt = 1 / 60;
      dt = Math.min(dt, 1 / 30);
      if (reduit) pasReduit(dt);
      else { F.acc += dt; var n = 0; while (F.acc >= PAS && n < 16) { pas(PAS); F.acc -= PAS; n++; } }
      if (!enMouvement()) { F.px = 0; F.py = F.L; F.vx = F.vy = F.vphi = F.vfa = 0; F.phi = 0; F.tx = F.ty = 0; F.fa = F.ft; F.acc = 0; rendre(); return; }
      rendre();
      raf = requestAnimationFrame(boucle);
    }
    function reveiller() { if (!raf && !detruit && F.pret) { F.t = performance.now(); raf = requestAnimationFrame(boucle); } }
    function relacherVers(x, y) { if (reduit) F.tween = { de: { x: F.px, y: F.py }, a: { x: x, y: y }, t: 0, d: 0.38 }; reveiller(); }

    // -------- Gestes : tirer, lancer, retourner
    var geste = null;
    function pointeur(e) { var r = scene.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    on(carte, 'pointerdown', function (e) {
      if (S.scan || (e.pointerType === 'mouse' && e.button !== 0)) return;
      var m = pointeur(e);
      geste = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), bouge: false, ox: F.ax + F.px - m.x, oy: F.ay + F.py - m.y, ech: [[performance.now(), e.clientX, e.clientY]] };
      try { carte.setPointerCapture(e.pointerId); } catch (er) { /* rien */ }
      F.prise = { x: F.px, y: F.py }; F.tween = null;
      carte.classList.add('is-tenu');
      reveiller();
    });
    on(carte, 'pointermove', function (e) {
      if (!geste || e.pointerId !== geste.id) return;
      if (!geste.bouge && Math.hypot(e.clientX - geste.x0, e.clientY - geste.y0) > 6) geste.bouge = true;
      if (!geste.bouge) return;
      var m = pointeur(e), tx = m.x + geste.ox - F.ax, ty = m.y + geste.oy - F.ay;
      var d = Math.hypot(tx, ty), lim = F.L * 1.08 + 10;
      if (d > lim) { var d2 = lim + (d - lim) * 0.42; tx *= d2 / d; ty *= d2 / d; } // le cordon résiste
      F.prise = { x: tx, y: ty };
      geste.ech.push([performance.now(), e.clientX, e.clientY]);
      if (geste.ech.length > 6) geste.ech.shift();
      reveiller();
    });
    function lacher(e, annule) {
      if (!geste || (e && e.pointerId !== geste.id)) return;
      var g = geste; geste = null;
      carte.classList.remove('is-tenu');
      F.prise = null;
      if (!annule && !g.bouge && performance.now() - g.t0 < 450) { retourner(); return; }
      if (!reduit && g.ech.length >= 2) {
        var a = g.ech[0], b = g.ech[g.ech.length - 1], dt = (b[0] - a[0]) / 1000;
        if (dt > 0.008 && performance.now() - b[0] < 120) { F.vx = clamp((b[1] - a[1]) / dt * 0.85, -2600, 2600); F.vy = clamp((b[2] - a[2]) / dt * 0.85, -2600, 2600); }
      }
      relacherVers(0, F.L);
    }
    on(carte, 'pointerup', function (e) { lacher(e, false); });
    on(carte, 'pointercancel', function (e) { lacher(e, true); });
    on(carte, 'lostpointercapture', function (e) { if (geste && e.pointerId === geste.id) lacher(e, true); });
    on(carte, 'keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); retourner(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); naviguer(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); naviguer(-1); }
    });
    function retourner() {
      if (S.scan || carte.classList.contains('is-vide')) return;
      F.ft = F.ft >= 90 ? 0 : 180;
      carte.setAttribute('aria-pressed', F.ft ? 'true' : 'false');
      var p = actif(); if (p) carte.setAttribute('aria-label', etiquetteCarte(p));
      if (!reduit) { F.vy -= 260; F.vphi += F.ft ? 24 : -24; }
      reveiller();
    }

    // -------- Choisir un pass : il glisse du mur jusqu'au cordon
    function miniDe(id) { return mur.querySelector('.ob-pass-mini[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); }
    function choisir(id, source) {
      if (S.glisse) finirGlisse();
      var p = parId(id);
      if (!p) return;
      if (id === S.actif) { if (!reduit) { F.vx += 520; F.vphi -= 30; reveiller(); } return; }
      S.actif = id;
      marquerActif();
      if (S.vue === 'fiche') rendreVue(0);
      var visible = source && source.isConnected && source.getClientRects().length;
      // Écran étroit : la scène n'est plus à l'écran, on la ramène pour voir le pass arriver
      var sr = scene.getBoundingClientRect(), vh = window.innerHeight || 800, horsVue = sr.bottom < 140 || sr.top > vh - 140;
      if (horsVue) { try { scene.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' }); } catch (e) { /* rien */ } }
      if (reduit || horsVue || !visible || typeof accroche.animate !== 'function') {
        accroche.classList.remove('is-raccroche'); accroche.classList.add('is-decroche'); ombre.classList.add('is-cache');
        plusTard(function () { remplacerCarte(p, true); }, reduit ? 120 : horsVue ? 450 : 220);
        return;
      }
      var rr = R.getBoundingClientRect(), rs = source.getBoundingClientRect(), sc = scene.getBoundingClientRect();
      var cx = sc.left - rr.left + F.ax - F.cw / 2, cy = sc.top - rr.top + F.ay + F.L + F.clipH;
      var x0 = rs.left - rr.left, y0 = rs.top - rr.top, s0 = rs.width / F.cw;
      var fant = document.createElement('div');
      fant.className = 'ob-pass-fantome';
      fant.style.width = F.cw + 'px'; fant.style.height = F.ch + 'px'; fant.style.fontSize = (F.cw / 300 * 16) + 'px';
      fant.innerHTML = '<div class="ob-pass-face ob-pass-recto' + (enAttente(p) ? ' is-attente' : '') + '">' + rectoHTML(p, false) + '</div>';
      R.appendChild(fant);
      source.classList.add('is-parti');
      accroche.classList.remove('is-raccroche'); accroche.classList.add('is-decroche'); ombre.classList.add('is-cache');
      var xm = (x0 + cx) / 2, ym = Math.min(y0, cy) - 70, sm = (s0 + 1) / 2;
      var a = fant.animate([
        { transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(' + s0 + ') rotate(0deg)', opacity: 0.6 },
        { transform: 'translate(' + xm + 'px,' + ym + 'px) scale(' + sm + ') rotate(-8deg)', opacity: 1, offset: 0.55 },
        { transform: 'translate(' + cx + 'px,' + cy + 'px) scale(1) rotate(0deg)', opacity: 1 }
      ], { duration: 760, easing: 'cubic-bezier(.5,.05,.2,1)', fill: 'forwards' });
      anims.push(a);
      S.glisse = { anim: a, fant: fant, source: source, p: p };
      a.onfinish = function () { if (!detruit) finirGlisse(); };
    }
    function finirGlisse() {
      var g = S.glisse; if (!g) return;
      S.glisse = null;
      anims = anims.filter(function (x) { return x !== g.anim; });
      remplacerCarte(g.p, false);
      try { g.anim.cancel(); } catch (e) { /* rien */ }
      if (g.fant.parentNode) g.fant.parentNode.removeChild(g.fant);
      g.source.classList.remove('is-parti');
    }
    function remplacerCarte(p, fondu) {
      F.ft = 0; F.fa = 0; F.vfa = 0;
      carte.setAttribute('aria-pressed', 'false');
      rendreCarte(p);
      accroche.classList.remove('is-decroche'); ombre.classList.remove('is-cache');
      if (fondu) { void accroche.offsetWidth; accroche.classList.add('is-raccroche'); }
      if (!reduit) { F.px = 0; F.py = fondu ? F.L * 0.55 : F.L; F.vx = (Math.random() > 0.5 ? 1 : -1) * 460; F.vy = fondu ? 0 : 260; F.vphi = 0; F.phi = 0; }
      else { F.px = 0; F.py = F.L; }
      reveiller();
    }
    function naviguer(dir) {
      var L = visibles(); if (!L.length) return;
      var i = L.indexOf(actif());
      var n = L[((i < 0 ? 0 : i + dir) + L.length) % L.length];
      choisir(n.id, miniDe(n.id));
    }

    // -------- Panneau : chiffres, barres, filtres, mur
    function majKpis() {
      var acc = nb('accepte'), tr = nb('candidat'), att = nb('en_attente'), mu = surMur().length, arr = Object.keys(S.arrives).length;
      var set = function (k, v, sous) {
        var od = R.querySelector('[data-od="' + k + '"]'); if (!od) return;
        odo(od, v); od.closest('.ob-pass-kpi').querySelector('.ob-pass-kpi-s').textContent = sous;
      };
      set('acceptes', acc, 'sur ' + pluriel(mu, 'pass', 'pass'));
      set('traiter', tr, tr > 1 ? 'candidatures' : tr ? 'candidature' : 'rien à lire');
      if (demo) set('arrives', arr, 'sur ' + pluriel(acc, 'accepté', 'acceptés'));
      else set('attente', att, att ? 'réponse à donner' : 'personne');
    }
    function groupesEquipes() {
      var G2 = S.eq.map(function (e) { return { eq: e, id: e.id, nom: e.nom, c: e._c }; });
      if (S.pers.some(function (p) { return p.statut in RANG && !equipeDe(p); })) G2.push({ eq: null, id: 'sans', nom: 'Sans équipe', c: NEUTRE });
      G2.forEach(function (g) {
        var L = S.pers.filter(function (p) { return g.eq ? p.equipe_id === g.id : (p.statut in RANG && !equipeDe(p)); });
        g.acc = L.filter(function (p) { return p.statut === 'accepte'; });
        g.att = L.filter(function (p) { return enAttente(p); });
        g.tous = L;
      });
      return G2;
    }
    function rendreRepartition() {
      var G2 = groupesEquipes(), max = Math.max(1, Math.max.apply(null, G2.map(function (g) { return g.acc.length + g.att.length; }).concat([1])));
      zoneEqs.innerHTML = G2.length ? G2.map(function (g, i) {
        return '<div class="ob-pass-eq" style="--c:' + g.c + ';--i:' + i + '"><span class="ob-pass-eq-nom"><i></i>' + esc(g.nom) + '</span>' +
          '<span class="ob-pass-eq-barre"><b data-ob-w="' + (g.acc.length / max * 100) + '"></b><s data-ob-w="' + (g.att.length / max * 100) + '"></s></span>' +
          '<span class="ob-pass-eq-n"><b>' + g.acc.length + '</b>' + (g.att.length ? '<em>+' + g.att.length + '</em>' : '') + '</span></div>';
      }).join('') : '<p class="ob-pass-muet">Aucune équipe pour l\'instant.</p>';
      animerChiffres(zoneEqs);
    }
    function rendreFiltres() {
      var L = surMur(), G2 = groupesEquipes();
      var puce = function (id, nom, n, c) {
        return '<button type="button" class="ob-pass-puce' + (S.filtre === id ? ' is-on' : '') + '" data-f="' + esc(id) + '" aria-pressed="' + (S.filtre === id) + '">' +
          (c ? '<i style="--c:' + c + '"></i>' : '') + esc(nom) + '<em>' + n + '</em></button>';
      };
      filtres.innerHTML = puce('toutes', 'Toutes', L.length, null) + G2.map(function (g) { return puce(g.id, g.nom, g.acc.length + g.att.length, g.c); }).join('');
    }
    function miniHTML(p, i) {
      var eq = equipeDe(p), arr = S.arrives[p.id];
      return '<button type="button" class="ob-pass-mini' + (enAttente(p) ? ' is-attente' : '') + (p.id === S.actif ? ' is-actif' : '') + (arr ? ' is-arrive' : '') + '" data-id="' + esc(p.id) + '" style="--c:' + couleur(eq) + ';--i:' + i + '" ' +
        'aria-label="' + esc(nomComplet(p) + ', ' + (eq ? eq.nom : 'sans équipe') + ', ' + (STATUTS[p.statut] || p.statut)) + '"' + (p.id === S.actif ? ' aria-current="true"' : '') + '>' +
        '<span class="ob-pass-mini-bande"><span class="ob-pass-mini-trou"></span></span>' +
        '<span class="ob-pass-mini-av">' + esc(initiales(p)) + '</span>' +
        '<span class="ob-pass-mini-prenom">' + esc(p.prenom) + '</span>' +
        '<span class="ob-pass-mini-eq">' + esc(eq ? eq.nom : 'Sans équipe') + '</span>' +
        '<span class="ob-pass-mini-cren" aria-hidden="true">' + CRENEAUX.map(function (c) { return '<i' + ((p.creneaux || []).indexOf(c[0]) >= 0 ? ' class="is-on"' : '') + '></i>'; }).join('') + '</span>' +
        (enAttente(p) ? '<span class="ob-pass-mini-tampon">En attente</span>' : '') +
        '<span class="ob-pass-mini-ok" aria-hidden="true">' + ICONES.coche + '</span>' +
        '</button>';
    }
    function rendreMur() {
      var L = visibles();
      compteMur.textContent = pluriel(L.length, 'pass', 'pass');
      mur.innerHTML = L.length ? L.map(miniHTML).join('') : '<p class="ob-pass-vide-mur">' + (S.etat === 'charge' ? 'Lecture des bénévoles…' : S.etat === 'erreur' ? esc(S.erreur) : 'Aucun bénévole dans cette équipe pour l\'instant.') + '</p>';
      majBarre();
    }
    function marquerActif() {
      var m = mur.querySelectorAll('.ob-pass-mini');
      for (var i = 0; i < m.length; i++) {
        var on2 = m[i].getAttribute('data-id') === S.actif;
        m[i].classList.toggle('is-actif', on2);
        if (on2) m[i].setAttribute('aria-current', 'true'); else m[i].removeAttribute('aria-current');
      }
      majBarre();
    }
    function majOnglets() {
      var n = { fiche: '', presence: '', equipes: String(S.eq.length || ''), indispos: String(indispos().length || '') };
      var b = onglets.querySelectorAll('.ob-pass-onglet');
      for (var i = 0; i < b.length; i++) b[i].querySelector('em').textContent = n[b[i].getAttribute('data-vue')] || '';
      placerBarreOnglet();
    }
    function placerBarreOnglet() {
      var b = onglets.querySelector('.ob-pass-onglet.is-on');
      if (!b) return;
      ongletBarre.style.width = b.offsetWidth + 'px';
      ongletBarre.style.transform = 'translateX(' + b.offsetLeft + 'px)';
    }

    // -------- Les quatre vues
    function avatar(p, taille, cliquable) {
      var eq = equipeDe(p);
      var attr = ' class="ob-pass-av ob-pass-av-' + taille + (enAttente(p) || p.statut === 'retire' ? ' is-gris' : '') + '" style="--c:' + couleur(eq) + '"';
      return cliquable && p.statut in RANG
        ? '<button type="button"' + attr + ' data-choisir="' + esc(p.id) + '" title="' + esc(nomComplet(p)) + '" aria-label="Voir le pass de ' + esc(nomComplet(p)) + '">' + esc(initiales(p)) + '</button>'
        : '<span' + attr + ' aria-hidden="true">' + esc(initiales(p)) + '</span>';
    }
    function pilule(p) { return '<span class="ob-pass-statut is-' + esc(p.statut) + '">' + esc(STATUTS[p.statut] || p.statut) + '</span>'; }
    function mention(txt) { return '<p class="ob-pass-mention">' + esc(txt || 'Données de démonstration') + '</p>'; }

    function etapesParcours(p) {
      var st = p.statut, arr = S.arrives[p.id];
      var src = p.source === 'candidature' ? 'Via le site' : p.source === 'reprise' ? 'Reprise' : p.source === 'qg' ? 'Ajouté au QG' : '';
      var E = [
        { t: 'Candidature', s: [dateCourte(p.cree_le), src].filter(Boolean).join(' · ') || 'Reçue', etat: 'fait' },
        { t: 'Étude', s: st === 'candidat' ? 'À traiter' : st === 'en_attente' ? 'En attente' : 'Faite', etat: st === 'candidat' || st === 'en_attente' ? 'cours' : 'fait' }
      ];
      if (st === 'retire' || st === 'refuse') {
        E.push({ t: st === 'retire' ? 'Retiré' : 'Refusé', s: dateCourte(p.statut_le) || '', etat: 'stop' });
        E.push({ t: 'Pass', s: 'Désactivé', etat: 'non' });
        E.push({ t: 'Jour J', s: '17 avril', etat: 'non' });
      } else {
        var ok = st === 'accepte';
        E.push({ t: 'Accepté', s: ok ? (dateCourte(p.statut_le) || 'Oui') : 'À venir', etat: ok ? 'fait' : 'non' });
        E.push({ t: 'Pass prêt', s: ok ? reference(p.id).replace('FLORE-BEN-', 'Réf. ') : 'À venir', etat: ok ? 'fait' : 'non' });
        E.push({ t: 'Arrivée', s: arr ? 'Jour J, ' + arr : '17 avril', etat: arr ? 'fait' : ok ? 'cours' : 'non' });
      }
      return E;
    }
    function vueFiche() {
      var p = actif();
      if (!p) return '<p class="ob-pass-muet">Choisissez un pass sur le mur pour voir sa fiche.</p>';
      var eq = equipeDe(p), arr = S.arrives[p.id];
      var missions = (p.missions || []).map(function (m) { return '<span class="ob-pass-tag">' + esc(MISSIONS[m] || m) + '</span>'; }).join('') || '<span class="ob-pass-muet">Aucune mission choisie</span>';
      var cren = CRENEAUX.map(function (c) { var oui = (p.creneaux || []).indexOf(c[0]) >= 0; return '<li class="' + (oui ? 'is-on' : '') + '"><b>' + c[1] + '</b><span>' + c[2] + '</span></li>'; }).join('');
      var E = etapesParcours(p), der = 0;
      E.forEach(function (e, i) { if (e.etat === 'fait' || e.etat === 'stop' || e.etat === 'cours') der = i; });
      var exp = p.experience === true ? 'Déjà bénévole sur un événement' : p.experience === false ? 'Première fois' : 'Non précisé';
      var resp = eq && eq.responsable_id === p.id;
      return '<div class="ob-pass-fiche" style="--c:' + couleur(eq) + '">' +
        '<div class="ob-pass-fiche-tete">' + avatar(p, 'l', false) +
          '<div class="ob-pass-fiche-id"><h4>' + esc(nomComplet(p)) + '</h4><p>' + pilule(p) +
            '<span class="ob-pass-eqtag"><i></i>' + esc(eq ? eq.nom : 'Sans équipe') + '</span>' + (resp ? '<span class="ob-pass-eqtag is-resp">Responsable</span>' : '') + '</p></div>' +
          '<span class="ob-pass-fiche-ref">' + esc(reference(p.id)) + '</span></div>' +
        '<div class="ob-pass-fiche-grille">' +
          '<section><h5>Missions souhaitées</h5><div class="ob-pass-tags">' + missions + '</div></section>' +
          '<section><h5>Expérience</h5><p>' + exp + '</p>' + (p.radio || (eq && eq.canal) ? '<p class="ob-pass-fiche-radio">' + ICONES.radio + (p.radio ? 'Radio n° ' + esc(p.radio) : '') + (p.radio && eq && eq.canal ? ' · ' : '') + (eq && eq.canal ? 'canal ' + esc(eq.canal) : '') + '</p>' : '') + '</section>' +
          '<section class="is-large"><h5>Créneaux disponibles</h5><ul class="ob-pass-creneaux">' + cren + '</ul></section>' +
          (p.competences ? '<section class="is-large"><h5>Compétences</h5><p>' + esc(p.competences) + '</p></section>' : '') +
        '</div>' +
        '<section class="ob-pass-frise-bloc"><h5>Parcours</h5><ol class="ob-pass-frise"><span class="ob-pass-frise-rail"><i data-ob-w="' + (der / (E.length - 1) * 100) + '"></i></span>' +
          E.map(function (e, i) { return '<li class="is-' + e.etat + '" style="--i:' + i + '"><span class="ob-pass-frise-pt">' + (e.etat === 'fait' ? ICONES.coche : '') + '</span><b>' + esc(e.t) + '</b><small>' + esc(e.s) + '</small></li>'; }).join('') +
        '</ol></section>' +
        (arr ? '<p class="ob-pass-fiche-arrive">' + ICONES.coche + 'Arrivé à ' + esc(arr) + ' à l\'entrée bénévoles</p>' : '') +
        (!demo && typeof ctx.aller === 'function' ? '<button type="button" class="ob-pass-lien" data-aller="#/benevoles">Ouvrir les candidatures ' + ICONES.fleche + '</button>' : '') +
        '</div>';
    }
    // Postes lisibles : les vrais. Sinon (table absente ou refusée) : la vue de démonstration complète, équipes comprises.
    function postesVue() {
      if (S.postes) return { L: S.postes, eqs: S.eq, eqId: S.eqId, demo: false };
      var d = donneesDemo(), m = {};
      d.equipes.forEach(function (e, i) { e._c = PASTEL[e.couleur] || SUITE[i % SUITE.length]; m[e.id] = e; });
      return { L: d.postes, eqs: d.equipes, eqId: m, demo: true };
    }
    function vuePresence() {
      var src = postesVue(), sam = src.L.filter(function (p) { return p.jour === 'samedi'; });
      var besoin = 0, rempli = 0;
      sam.forEach(function (p) { besoin += Number(p.besoin) || 0; rempli += Math.min(Number(p.besoin) || 0, Number(p.rempli) || 0); });
      var lignes = src.eqs.map(function (e) { return { id: e.id, nom: e.nom, c: e._c }; });
      if (sam.some(function (p) { return !src.eqId[p.equipe_id]; })) lignes.push({ id: null, nom: 'Sans équipe', c: NEUTRE });
      var span = (H1 - H0) * 60, acc = nb('accepte'), arr = Object.keys(S.arrives).length;
      var heures = '';
      for (var h = H0; h <= H1; h += 2) heures += '<span style="left:' + ((h - H0) / (H1 - H0) * 100) + '%">' + h + 'h</span>';
      var corps = lignes.map(function (l, li) {
        var P = sam.filter(function (p) { return l.id ? p.equipe_id === l.id : !src.eqId[p.equipe_id]; }).map(function (p) {
          var d = minutes(p.debut), f = minutes(p.fin);
          if (d == null || f == null) return null;
          if (f <= d) f += 1440;
          return { p: p, d: clamp(d, H0 * 60, H1 * 60), f: clamp(f, H0 * 60, H1 * 60) };
        }).filter(function (x) { return x && x.f > x.d; }).sort(function (a, b) { return a.d - b.d; });
        var pistes = [];
        P.forEach(function (x) { var k = 0; while (pistes[k] != null && pistes[k] > x.d) k++; pistes[k] = x.f; x.k = k; });
        var b2 = 0, r2 = 0;
        P.forEach(function (x) { b2 += Number(x.p.besoin) || 0; r2 += Math.min(Number(x.p.besoin) || 0, Number(x.p.rempli) || 0); });
        var barres = P.map(function (x, i) {
          var bes = Number(x.p.besoin) || 0, rem = x.p.rempli == null ? null : Math.min(bes, Number(x.p.rempli) || 0);
          var titre = x.p.nom + ' · ' + hhmm(minutes(x.p.debut)) + ' à ' + hhmm(minutes(x.p.fin)) + (rem == null ? '' : ' · ' + rem + ' sur ' + bes);
          return '<div class="ob-pass-poste' + (rem != null && rem >= bes ? ' is-plein' : '') + '" style="left:' + ((x.d - H0 * 60) / span * 100) + '%;width:' + ((x.f - x.d) / span * 100) + '%;top:' + (x.k * 34) + 'px;--i:' + (li * 3 + i) + '" title="' + esc(titre) + '" aria-label="' + esc(titre) + '">' +
            '<i style="width:' + (rem == null || !bes ? 0 : rem / bes * 100) + '%"></i><span>' + esc(x.p.nom) + '</span><em>' + (rem == null ? bes : rem + '/' + bes) + '</em></div>';
        }).join('');
        return '<div class="ob-pass-ligne" style="--c:' + l.c + '"><div class="ob-pass-ligne-nom"><i></i><span>' + esc(l.nom) + '</span><em>' + (b2 ? r2 + '/' + b2 : '') + '</em></div>' +
          '<div class="ob-pass-piste" style="height:' + Math.max(1, pistes.length) * 34 + 'px">' + (barres || '<span class="ob-pass-piste-vide">Aucun poste ce jour</span>') + '</div></div>';
      }).join('');
      var maintenant = demo && arr ? '<span class="ob-pass-maintenant" style="left:' + clamp((S.horloge - H0 * 60) / span * 100, 0, 100) + '%"><b>' + hhmm(S.horloge) + '</b></span>' : '';
      return '<div class="ob-pass-presence">' +
        '<div class="ob-pass-pres-tete">' +
          '<div class="ob-pass-pres-n"><b data-ob-n="' + rempli + '"></b><span>sur ' + besoin + ' places pourvues<br>le samedi</span></div>' +
          '<div class="ob-pass-pres-j"><div class="ob-pass-jauge is-grande"><i data-ob-w="' + (besoin ? rempli / besoin * 100 : 0) + '"></i></div>' +
            (demo ? '<p>' + ICONES.coche + 'Arrivés : <b data-ob-n="' + arr + '"></b> sur ' + acc + ' acceptés</p>' : '<p class="is-attente">' + ICONES.horloge + 'La présence s\'ouvrira le jour J</p>') + '</div>' +
        '</div>' +
        (sam.length ? '<div class="ob-pass-planning"><div class="ob-pass-heures">' + heures + '</div><div class="ob-pass-lignes' + (maintenant ? ' has-now' : '') + '">' + corps + maintenant + '</div></div>' +
          '<p class="ob-pass-legende is-bas"><i class="is-plein"></i>places pourvues<i class="is-raye"></i>à pourvoir</p>'
          : '<p class="ob-pass-muet">Aucun poste créé pour le samedi.</p>') +
        (src.demo ? mention('Données de démonstration : la table des postes n\'est pas lisible.') : '') +
        (!demo && typeof ctx.aller === 'function' ? '<button type="button" class="ob-pass-lien" data-aller="#/equipes">Ouvrir les postes ' + ICONES.fleche + '</button>' : '') +
        '</div>';
    }
    function vueEquipes() {
      var G2 = groupesEquipes(), src = { L: S.postes || [], demo: !S.postes && !demo };
      if (!G2.length) return '<p class="ob-pass-muet">Aucune équipe pour l\'instant.</p>';
      return '<div class="ob-pass-eqcartes">' + G2.map(function (g, i) {
        var bes = 0;
        src.L.forEach(function (p) { if ((g.eq ? p.equipe_id === g.id : !S.eqId[p.equipe_id])) bes += Number(p.besoin) || 0; });
        var base = bes || (g.acc.length + g.att.length), r = nomResp(g.eq);
        var pile = g.acc.concat(g.att), vus = pile.slice(0, 5);
        return '<article class="ob-pass-eqcarte" style="--c:' + g.c + ';--i:' + i + '">' +
          '<header><h4>' + esc(g.nom) + '</h4>' + (g.eq && g.eq.canal ? '<span class="ob-pass-canal">' + ICONES.radio + 'Canal ' + esc(g.eq.canal) + '</span>' : '') + '</header>' +
          '<div class="ob-pass-eqcarte-resp">' + (r ? avatar(r, 's', false) + '<span><small>Responsable</small><b>' + esc(nomComplet(r)) + '</b></span>' : '<span class="ob-pass-av ob-pass-av-s is-creux" aria-hidden="true"></span><span><small>Responsable</small><b class="is-muet">À nommer</b></span>') + '</div>' +
          '<div class="ob-pass-eqcarte-n"><b data-ob-n="' + g.acc.length + '"></b><span>' + (g.acc.length > 1 ? 'acceptés' : 'accepté') + '<br>' + (bes ? 'sur ' + bes + ' places' : 'sur ' + pluriel(base, 'candidature', 'candidatures')) + '</span></div>' +
          '<div class="ob-pass-jauge"><i data-ob-w="' + (base ? Math.min(100, g.acc.length / base * 100) : 0) + '"></i></div>' +
          '<div class="ob-pass-eqcarte-pied"><div class="ob-pass-pile">' + vus.map(function (p) { return avatar(p, 's', true); }).join('') + (pile.length > 5 ? '<span class="ob-pass-av ob-pass-av-s is-plus">+' + (pile.length - 5) + '</span>' : '') + '</div>' +
            '<span>' + (g.att.length ? pluriel(g.att.length, 'à traiter', 'à traiter') : 'À jour') + '</span></div>' +
          '</article>';
      }).join('') + '</div>' + (src.demo ? '<p class="ob-pass-note">Places à pourvoir : la table des postes n\'est pas lisible, la jauge compte les candidatures.</p>' : '');
    }
    function indispos() {
      var L = [];
      S.pers.forEach(function (p) {
        if (p.statut === 'retire') L.push({ p: p, m: 'Retiré de l\'équipe', k: 'retire' });
        else if (p.statut in RANG && !(p.creneaux || []).length) L.push({ p: p, m: 'Sans créneau', k: 'creneau' });
      });
      return L;
    }
    function vueIndispos() {
      var L = indispos(), nc = L.filter(function (x) { return x.k === 'creneau'; }).length, nr = L.length - nc;
      if (!L.length) return '<div class="ob-pass-calme">' + ICONES.coche + '<p><b>Tout le monde a au moins un créneau.</b><span>Personne n\'est retiré de l\'équipe.</span></p></div>';
      return '<div class="ob-pass-indispos"><p class="ob-pass-indispos-t"><span class="ob-pass-motif is-creneau"><b data-ob-n="' + nc + '"></b> sans créneau</span><span class="ob-pass-motif is-retire"><b data-ob-n="' + nr + '"></b> ' + (nr > 1 ? 'retirés' : 'retiré') + '</span></p><ul>' +
        L.map(function (x, i) {
          var eq = equipeDe(x.p), ok = x.p.statut in RANG;
          var inner = avatar(x.p, 's', false) + '<span class="ob-pass-indispo-id"><b>' + esc(nomComplet(x.p)) + '</b><small>' + esc(eq ? eq.nom : 'Sans équipe') + ' · ' + esc(STATUTS[x.p.statut] || x.p.statut) + (x.k === 'retire' && x.p.statut_le ? ' depuis le ' + esc(dateCourte(x.p.statut_le)) : '') + '</small></span><span class="ob-pass-motif is-' + x.k + '">' + esc(x.m) + '</span>';
          return '<li style="--i:' + i + '">' + (ok ? '<button type="button" class="ob-pass-indispo" data-choisir="' + esc(x.p.id) + '">' + inner + '</button>' : '<div class="ob-pass-indispo is-inactif">' + inner + '</div>') + '</li>';
        }).join('') + '</ul><p class="ob-pass-note">Un bénévole sans créneau reste à placer ; un retiré n\'a plus de pass actif.</p></div>';
    }
    function rendreVue(dir) {
      var v = S.vue, html = v === 'fiche' ? vueFiche() : v === 'presence' ? vuePresence() : v === 'equipes' ? vueEquipes() : vueIndispos();
      zoneVue.innerHTML = '<div class="ob-pass-vue-in" style="--ob-dx:' + ((dir || 0) * 22) + 'px">' + html + '</div>';
      animerChiffres(zoneVue);
    }
    function changerVue(v) {
      if (v === S.vue) return;
      var ia = VUES.map(function (x) { return x[0]; }).indexOf(S.vue), ib = VUES.map(function (x) { return x[0]; }).indexOf(v);
      S.vue = v;
      var b = onglets.querySelectorAll('.ob-pass-onglet');
      for (var i = 0; i < b.length; i++) { var oui = b[i].getAttribute('data-vue') === v; b[i].classList.toggle('is-on', oui); b[i].setAttribute('aria-selected', String(oui)); }
      placerBarreOnglet();
      rendreVue(ib > ia ? 1 : -1);
    }

    // -------- Scan simulé (démo seulement)
    function prochainAScanner() {
      var L = surMur().filter(function (p) { return p.statut === 'accepte' && !S.arrives[p.id]; });
      if (!L.length) return null;
      var a = actif();
      if (a && L.indexOf(a) >= 0) return a;
      return L[0];
    }
    function majScan() {
      if (!btnScan) return;
      var reste = prochainAScanner();
      btnScan.disabled = S.scan || !reste;
      btnScan.querySelector('span').textContent = S.scan ? 'Lecture en cours…' : reste ? 'Simuler le scan du jour J' : 'Tous les acceptés sont arrivés';
      btnRaz.hidden = !Object.keys(S.arrives).length || S.scan;
    }
    function placerFaisceau() {
      if (!F.lect) return;
      var X = F.ax + F.px, win = F.lect.y + F.lect.h * 0.63, x1 = F.lect.x + 2, w = Math.max(0, x1 - X), hh = F.qrCote || F.cw * 0.47;
      var qy = F.ay + F.py + F.clipH + F.ch * 0.42, top = Math.min(qy - hh / 2, win - 6), bas = Math.max(qy + hh / 2, win + 6), h = bas - top;
      var pc = function (v) { return ((v - top) / h * 100).toFixed(1) + '%'; };
      faisceau.style.width = w + 'px'; faisceau.style.height = h + 'px';
      faisceau.style.clipPath = 'polygon(100% ' + pc(win - 6) + ', 0 ' + pc(qy - hh / 2) + ', 0 ' + pc(qy + hh / 2) + ', 100% ' + pc(win + 6) + ')';
      faisceau.style.transform = 'translate(' + X.toFixed(1) + 'px,' + top.toFixed(1) + 'px)';
    }
    function cibleLecteur() {
      var l = F.lect, cx = l.x - 10 - F.cw / 2, cy = l.y + l.h * 0.63;
      var qrY = F.clipH + F.ch * 0.42; // centre du QR sous le haut du mousqueton
      var y = clamp(cy - qrY, F.ay + 20, F.H - (F.bas || 80) + 6 - F.ch - F.clipH);
      return { x: cx - F.ax, y: y - F.ay };
    }
    function lecteurTexte(l1, l2) {
      if (!lecteur) return;
      lecteur.querySelector('.ob-pass-lecteur-l1').textContent = l1;
      lecteur.querySelector('.ob-pass-lecteur-l2').textContent = l2;
    }
    function scanner() {
      if (S.scan || !lecteur) return;
      var p = prochainAScanner();
      if (!p) return;
      S.scan = true; majScan();
      var attente = 0;
      if (p.id !== S.actif) { choisir(p.id, miniDe(p.id)); attente = reduit ? 320 : 1050; }
      else if (F.ft) { F.ft = 0; reveiller(); }
      plusTard(function () { etapesScan(p); }, attente);
    }
    function etapesScan(p) {
      var dur = reduit ? 0.6 : 1;
      F.ft = 180; carte.setAttribute('aria-pressed', 'true');
      var t = cibleLecteur();
      if (reduit) F.tween = { de: { x: F.px, y: F.py }, a: t, t: 0, d: 0.4 };
      F.tenu = t; reveiller();
      lecteur.classList.add('is-actif'); lecteurTexte('Approchez', 'le QR code');
      plusTard(function () {
        lecteur.classList.add('is-lecture'); carte.classList.add('is-lecture'); faisceau.classList.add('is-on');
        lecteurTexte('Lecture…', 'Réf. ' + reference(p.id).slice(-6));
        placerFaisceau();
      }, 700 * dur);
      plusTard(function () {
        S.horloge += 2 + Math.floor(Math.random() * 4);
        var h = hhmm(S.horloge);
        S.arrives[p.id] = h;
        lecteur.classList.remove('is-lecture'); lecteur.classList.add('is-ok');
        carte.classList.remove('is-lecture'); carte.classList.add('is-ok'); faisceau.classList.add('is-ok');
        lecteurTexte('Bienvenue', p.prenom + ', ' + h);
        var chip = recto.querySelector('.ob-pass-arrive');
        if (chip) { chip.querySelector('span').textContent = 'Arrivé à ' + h; chip.classList.add('is-on'); }
        var mi = miniDe(p.id); if (mi) mi.classList.add('is-arrive');
        majKpis(); plusUn();
        annonce.innerHTML = '<i></i>Arrivée enregistrée : <b>' + esc(nomComplet(p)) + '</b> à ' + esc(h) + ' (démo)';
        if (S.vue === 'presence' || S.vue === 'fiche') rendreVue(0);
      }, 1500 * dur);
      plusTard(function () {
        if (reduit) F.tween = { de: { x: F.px, y: F.py }, a: { x: 0, y: F.L }, t: 0, d: 0.4 };
        F.tenu = null; if (!reduit) { F.vx -= 360; F.vy -= 120; }
        faisceau.classList.remove('is-on', 'is-ok');
        reveiller();
      }, 2350 * dur);
      plusTard(function () { F.ft = 0; carte.setAttribute('aria-pressed', 'false'); reveiller(); }, 2800 * dur);
      plusTard(function () {
        lecteur.classList.remove('is-actif', 'is-ok'); carte.classList.remove('is-ok');
        lecteurTexte('Prêt', 'Bénévoles');
        S.scan = false; majScan();
      }, 3400 * dur);
    }
    function plusUn() {
      var k = R.querySelector('.ob-pass-kpi[data-k="arrives"]');
      if (!k) return;
      var s = document.createElement('span'); s.className = 'ob-pass-plus1'; s.textContent = '+1';
      k.appendChild(s);
      k.classList.remove('is-bip'); void k.offsetWidth; k.classList.add('is-bip');
      plusTard(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 1300);
    }

    // -------- Clics du panneau
    on(R, 'click', function (e) {
      var t = e.target.closest ? e.target.closest('button') : null;
      if (!t || !R.contains(t)) return;
      if (t.classList.contains('ob-pass-mini')) { choisir(t.getAttribute('data-id'), t); return; }
      if (t.hasAttribute('data-choisir')) { var id = t.getAttribute('data-choisir'); choisir(id, miniDe(id) || t); return; }
      if (t.hasAttribute('data-nav')) { naviguer(Number(t.getAttribute('data-nav'))); return; }
      if (t.hasAttribute('data-f')) {
        S.filtre = t.getAttribute('data-f'); rendreFiltres(); rendreMur(); return;
      }
      if (t.hasAttribute('data-vue')) { changerVue(t.getAttribute('data-vue')); return; }
      if (t.hasAttribute('data-aller') && typeof ctx.aller === 'function') { ctx.aller(t.getAttribute('data-aller')); return; }
      if (t === btnScan) { scanner(); return; }
      if (t === btnRaz) {
        S.arrives = {}; S.horloge = 7 * 60 + 34; annonce.innerHTML = '';
        var m = mur.querySelectorAll('.ob-pass-mini.is-arrive'); for (var i = 0; i < m.length; i++) m[i].classList.remove('is-arrive');
        var p = actif(); if (p) rendreCarte(p);
        majKpis(); majScan(); rendreVue(0);
      }
    });
    on(onglets, 'keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var ids = VUES.map(function (x) { return x[0]; }), i = ids.indexOf(S.vue) + (e.key === 'ArrowRight' ? 1 : -1);
      i = (i + ids.length) % ids.length; changerVue(ids[i]);
      var b = onglets.querySelector('[data-vue="' + ids[i] + '"]'); if (b) b.focus();
      e.preventDefault();
    });

    // -------- Données
    function appliquer(d) {
      if (detruit) return;
      S.eq = (d.equipes || []).slice().sort(function (a, b) { return (a.ordre || 0) - (b.ordre || 0) || String(a.nom).localeCompare(String(b.nom), 'fr'); });
      S.eqId = {};
      S.eq.forEach(function (e, i) { e._i = i; e._c = PASTEL[e.couleur] || SUITE[i % SUITE.length]; S.eqId[e.id] = e; });
      S.pers = d.pers || []; S.postes = d.postes || null; S.postesDemo = !!d.postesDemo;
      S.resp = {}; (d.resp || []).forEach(function (r) { S.resp[r.id] = r; });
      S.etat = 'pret';
      var L = surMur(), premier = L.filter(function (p) { return p.statut === 'accepte'; })[0] || L[0];
      S.actif = premier ? premier.id : null;
      rendreCarte(actif());
      majKpis(); rendreRepartition(); rendreFiltres(); rendreMur(); majOnglets(); rendreVue(0); majScan();
    }
    function tout() { majKpis(); rendreRepartition(); rendreFiltres(); rendreMur(); majOnglets(); rendreVue(0); majScan(); }

    rendreCarte(null);
    tout();
    if (window.ResizeObserver) { ro = new ResizeObserver(function () { if (!detruit) { disposer(); placerBarreOnglet(); } }); ro.observe(scene); ro.observe(onglets); }
    else on(window, 'resize', function () { disposer(); placerBarreOnglet(); });
    disposer();
    if (demo) appliquer(donneesDemo());
    else {
      chargerReel(ctx.api).then(appliquer).catch(function (e) {
        if (detruit) return;
        S.etat = 'erreur'; S.erreur = 'Lecture des bénévoles impossible : ' + ((e && e.message) || 'erreur inconnue') + '.';
        rendreCarte(null); tout();
      });
    }

    return {
      detruire: function () {
        if (detruit) return;
        detruit = true;
        if (raf) cancelAnimationFrame(raf); raf = 0;
        minuteurs.forEach(clearTimeout); minuteurs = [];
        anims.forEach(function (a) { try { a.cancel(); } catch (e) { /* rien */ } }); anims = [];
        if (ro) ro.disconnect(); ro = null;
        ecouteurs.forEach(function (x) { x[0].removeEventListener(x[1], x[2], x[3]); }); ecouteurs = [];
        if (hote.parentNode) hote.parentNode.removeChild(hote);
      }
    };
  }

  window.FLORE_OBJETS.pass = { titre: 'Les pass bénévoles', monter: monter };
})();
