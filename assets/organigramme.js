// FLORE QG · Organigramme (rubrique « equipes ») : qui est qui, comme dans n'importe quelle organisation.
// L'arbre d'abord (direction en haut, équipes dessous), sur un plan de travail contrasté ; la synthèse chiffrée en bas,
// discrète. Trois lectures : par équipe, par zone (espaces du site), par envie. Un clic sur une personne ouvre sa fiche
// (verre dépoli, photo), un clic sur une équipe ouvre sa fiche. Avec l'écriture sur Équipes, on glisse une personne d'une
// équipe à l'autre (souris, doigt sur la poignée) ou on choisit l'équipe dans un menu (clavier) ; annulation dans le toast.
// La base décide : RLS de personnes et equipes (peut('equipes', 'ecriture')), journal par déclencheur. Temps réel sur
// personnes et equipes. Lit les tables communes (personnes, equipes, postes, affectations) ; les coordonnées ne sont lues
// qu'avec l'écriture. Décisions de Morgan du 11/12, 20/12 et 21/12/2026. Aucune donnée dans ce fichier.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t, o) { if (UI && UI.toast) UI.toast(m, Object.assign({ type: t }, o || {})); }
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

  var PROFILS = [['bureau', 'Bureau', 'Bureau de l\'association'], ['comite', 'Comité', 'Comité d\'organisation'], ['benevole', 'Bénévole', 'Bénévoles'], ['pro', 'Prestataire', 'Prestataires (pros payés)']];
  var ESPACES = [['accueil', 'Accueil et entrée'], ['hall_a', 'Hall A'], ['hall_b', 'Hall B'], ['scene', 'Scène'], ['backstage', 'Coulisses et loges'],
                 ['auditorium', 'Auditorium'], ['parvis', 'Entrée 2'], ['parking', 'Parkings'], ['exterieur', 'Extérieur']];
  var CRENEAUX = { ven_installation: 'Vendredi, montage', sam_matin: 'Samedi matin', sam_apres_midi: 'Samedi après-midi', sam_soir: 'Samedi soir', dim_demontage: 'Dimanche, démontage' };
  var JOURS = { vendredi: 'Vendredi', samedi: 'Samedi', dimanche: 'Dimanche' };
  // Envies de missions choisies dans l'espace équipe (droits.equipes_missions_liste, migration 20261215200000)
  var ENVIES = [['accueil', 'Accueil du public'], ['billetterie', 'Billetterie et contrôle'], ['information', 'Point info'], ['bars', 'Bars'],
                ['jardin', 'Jardin des Saveurs'], ['technique', 'Scène et technique'], ['coulisses', 'Artistes et coulisses'], ['logistique', 'Logistique'],
                ['proprete', 'Propreté et tri'], ['photo', 'Presse et photo'], ['installation', 'Montage'], ['demontage', 'Démontage (samedi soir)'], ['indifferent', 'Peu importe']];
  var COULEURS = { bleu: '#2E7FB8', violet: '#6D4FC2', orange: '#D9761E', vert: '#2F8F5B', rouge: '#C0392E', jaune: '#B9A21B', rose: '#C2477F' };
  var MEMBRES_VISIBLES = 6;   // au-delà, « + N autres » déplie la carte (utile quand les bénévoles arriveront)
  var GRIP = '<svg viewBox="0 0 12 18" width="10" height="16" aria-hidden="true" focusable="false"><g fill="currentColor"><circle cx="3" cy="3" r="1.6"/><circle cx="9" cy="3" r="1.6"/><circle cx="3" cy="9" r="1.6"/><circle cx="9" cy="9" r="1.6"/><circle cx="3" cy="15" r="1.6"/><circle cx="9" cy="15" r="1.6"/></g></svg>';

  var O = { ouverte: false, ctx: null, vue: 'postes', suite: '', q: '', profil: '', tri: 'ordre', triListe: 'nom', sens: 1, ouvertes: {},
            pers: null, eq: [], postes: [], aff: [], prof: {}, dispos: {}, convV: 1, cand: 0, notes: {}, infos: null,
            ordre: [], arrive: null, canal: null, tRelire: null, aRelire: false, sansClic: 0, ficheId: null };
  function ecriture() { return !!(O.ctx && O.ctx.ecriture); }
  function peutGlisser() { return ecriture() && !(O.ctx && O.ctx.apercu) && O.vue === 'equipes'; }
  function lib(l, v) { for (var i = 0; i < l.length; i++) if (l[i][0] === v) return l[i][1]; return v || ''; }

  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('personnes').select('id,prenom,nom,type,statut,equipe_id,creneaux,missions,competences,radio,taille,majeur').eq('statut', 'accepte').order('prenom').limit(5000),
      c.from('equipes').select('id,code,nom,couleur,canal,mission,responsable_id,ordre').order('ordre').limit(200),
      c.from('postes').select('id,nom,equipe_id,espace,lieu,jour,debut,fin,besoin,cle').order('jour').order('debut').limit(2000),
      c.from('affectations').select('id,poste_id,personne_id,arrive_le').limit(5000),
      c.from('personnes_dispos').select('personne_id,jour,debut,fin,note').order('jour').order('debut').limit(20000),
      c.from('parametres').select('convention_benevole_version').maybeSingle(),
      c.from('personnes').select('id', { count: 'exact', head: true }).in('statut', ['candidat', 'en_attente'])
    ]);
    r.slice(0, 4).forEach(function (x) { if (x.error) throw x.error; });
    O.pers = r[0].data || []; O.eq = r[1].data || []; O.postes = r[2].data || []; O.aff = r[3].data || [];
    O.dispos = {}; (r[4].data || []).forEach(function (d) { (O.dispos[d.personne_id] = O.dispos[d.personne_id] || []).push(d); });
    O.convV = (r[5].data && r[5].data.convention_benevole_version) || 1; O.cand = r[6].count || 0;
    O.prof = {};
    if (ecriture()) {   // fiche complète : seulement avec l'écriture (la base refuse sinon)
      var f = await c.from('personnes_profils').select('personne_id,age,date_naissance,urgence_nom,urgence_tel,regime,allergies,instagram,metier,structure,fonction_affichee,photo_path,image_nom,image_photo,image_metier,image_instagram,image_signee_le,convention_version,convention_signee_le,convention_nom,convention_parent').limit(5000);
      (f.data || []).forEach(function (x) { O.prof[x.personne_id] = x; });
    }
    // Espace équipe (migration 20261215200000) : mot sur les envies et infos de l'espace ; absents tant que la migration n'est pas appliquée
    O.notes = {}; O.infos = null;
    if (ecriture()) {
      var r2 = await Promise.all([c.from('personnes_profils').select('personne_id,envies_note').not('envies_note', 'is', null).limit(5000),
                                  c.from('parametres').select('benevole_infos').maybeSingle()]);
      if (!r2[0].error) (r2[0].data || []).forEach(function (x) { O.notes[x.personne_id] = x.envies_note; });
      if (!r2[1].error && r2[1].data) O.infos = r2[1].data.benevole_infos || {};
    }
    if (window.FLORE_EQ_PHOTOS && ecriture()) { try { await window.FLORE_EQ_PHOTOS.charger(true); } catch (e) { /* initiales */ } }
  }

  // ---------- Petites aides ----------
  function nomP(p) { return p ? [p.prenom, p.nom].filter(Boolean).join(' ') : ''; }
  function initiales(p) { return ((p.prenom || '').charAt(0) + (p.nom || '').charAt(0)).toUpperCase() || '?'; }
  function personne(id) { return (O.pers || []).filter(function (p) { return p.id === id; })[0]; }
  function equipe(id) { return id ? O.eq.filter(function (e) { return e.id === id; })[0] : null; }
  function direction() { return O.eq.filter(function (e) { return e.code === 'regie'; })[0] || O.eq[0]; }
  // La fonction est le premier morceau des compétences (« Responsable artiste · communication… ») quand il est court
  function morceaux(p) { return String(p.competences || '').split('·').map(function (s) { return s.trim(); }).filter(Boolean); }
  function fonction(p) { var m = morceaux(p)[0]; return m && m.length <= 42 ? m : lib(PROFILS, p.type); }
  function competences(p) { var m = morceaux(p); return m[0] && m[0].length <= 42 ? m.slice(1) : m; }
  // La couleur d'une équipe est la même partout : organigramme, pass, plan, régie (assets/pass-dessin.js)
  function couleur(e) { var c = e && window.FLORE_PASS && window.FLORE_PASS.equipe(e.code); return (c && c.code && c.couleur) || (e && COULEURS[e.couleur]) || '#7D8B99'; }
  function hm(t) { var s = t ? String(t).slice(0, 5) : ''; return s === '00:00' ? 'minuit' : s.replace(':', ' h '); }
  function membres(e) { return O.pers.filter(function (p) { return p.equipe_id === e.id; }); }
  function postesEq(e) { return O.postes.filter(function (p) { return p.equipe_id === e.id; }); }
  function affPoste(id) { return O.aff.filter(function (a) { return a.poste_id === id; }); }
  function places(L) { var n = 0, b = 0; L.forEach(function (p) { n += affPoste(p.id).length; b += p.besoin; }); return { n: n, b: b }; }
  function correspond(p) { if (!O.q) return true; var q = norm(O.q); return norm(nomP(p) + ' ' + (p.competences || '') + ' ' + lib(PROFILS, p.type)).indexOf(q) >= 0; }
  function filtre(p) { return (!O.profil || p.type === O.profil) && correspond(p); }
  function pluriel(n, s, p) { return n + ' ' + (n > 1 ? (p || s + 's') : s); }
  function canalCourt(e) { return e && e.canal ? e.canal.replace(/^Canal\s*/i, 'Radio ') : ''; }
  function surligne(t) {
    t = String(t || ''); if (!O.q) return esc(t);
    var n = norm(t), q = norm(O.q), i = n.indexOf(q);
    return i < 0 || n.length !== t.length ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length));
  }
  function photo(p) { return window.FLORE_EQ_PHOTOS ? window.FLORE_EQ_PHOTOS.url(p.id) : ''; }
  function avatar(p, classe) {
    var u = photo(p), c = 'org-av ' + (classe || '');
    if (u) return '<img class="' + c + ' org-av-photo" src="' + esc(u) + '" alt="" loading="lazy" draggable="false">';
    return '<span class="' + c + ' org-av-' + esc(p.type) + '" aria-hidden="true">' + esc(initiales(p)) + '</span>';
  }
  function annoncer(t) { var a = document.getElementById('org-annonce'); if (a) { a.textContent = ''; setTimeout(function () { a.textContent = t; }, 30); } }

  // Une personne dans une carte : la ligne ouvre la fiche ; la poignée (écriture seulement) glisse ou ouvre le menu « Déplacer vers »
  function ligneP(p, resp) {
    O.ordre.push(p.id);
    return '<div class="org-pl' + (resp ? ' org-pl-resp' : '') + (filtre(p) ? '' : ' org-pale') + (O.arrive === p.id ? ' org-arrive' : '') + '" data-pid="' + p.id + '">' +
      '<button type="button" class="org-p" data-org="personne" data-id="' + p.id + '">' + avatar(p) +
        '<span class="org-p-t"><b>' + surligne(nomP(p)) + (resp ? '<span class="ui-sr">, responsable</span>' : '') + '</b><small>' + surligne(fonction(p)) + '</small></span></button>' +
      (peutGlisser() ? '<button type="button" class="org-grip" data-org="deplacer" data-id="' + p.id + '" aria-label="Déplacer ' + esc(nomP(p)) + ' dans une autre équipe" title="Glisser vers une autre équipe, ou cliquer pour la choisir">' + GRIP + '</button>' : '') +
      '</div>';
  }

  // ---------- Vue ----------
  // Trois lectures, une adresse chacune : les postes (assets/placer.js, le travail de tous les jours), les équipes, les zones
  var VUES = [['postes', 'Postes', ''], ['equipes', 'Équipes', '/equipes'], ['zones', 'Zones', '/zones']];
  function onglets() {
    return '<nav class="eq-onglets" aria-label="Lecture">' + VUES.map(function (v) { return '<a href="#/organigramme' + v[2] + '"' + (O.vue === v[0] ? ' aria-current="page"' : '') + '>' + v[1] + '</a>'; }).join('') + '</nav>';
  }
  function rendrePostes() {
    var z = document.getElementById('org-vue'); if (!z || z.querySelector('#org-postes')) return;   // la vue se met à jour toute seule
    z.innerHTML = '<header class="eq-tete"><h1>Organigramme</h1>' + onglets() + '</header><div id="org-postes"></div>';
    window.FLORE_PLACER.monter(document.getElementById('org-postes'), O.ctx, O.suite);
  }
  function rendre() {
    if (O.vue === 'postes') return rendrePostes();
    var z = document.getElementById('org-vue'); if (!z) return;
    // Garder le focus (recherche, poignée, personne) quand la vue se redessine (temps réel, déplacement)
    var a = document.activeElement, garde = null;
    if (a && z.contains(a)) {
      if (a.matches('.org-q')) garde = { q: true, s: a.selectionStart };
      else if (a.closest('.org-pl')) garde = { pid: a.closest('.org-pl').dataset.pid, grip: a.matches('.org-grip') };
    }
    O.ordre = [];
    var sansEq = O.pers.filter(function (p) { return !p.equipe_id || !equipe(p.equipe_id); });
    var compte = {}; O.pers.forEach(function (p) { compte[p.type] = (compte[p.type] || 0) + 1; });
    var h = '<header class="eq-tete org-titre"><h1>Organigramme</h1>' + onglets() +
        (ecriture() ? '<span class="org-titre-act">' + (O.infos ? '<button type="button" class="ui-btn ui-btn-petit" data-org="infos">Infos de l\'espace équipe</button>' : '') +
          '<button type="button" class="ui-btn ui-btn-petit" data-org="ajouter">Ajouter une personne</button></span>' : '') + '</header>' +
      '<div class="org-barre">' +
        '<input type="search" class="org-q" placeholder="Chercher un nom, une fonction" aria-label="Rechercher une personne" value="' + esc(O.q) + '">' +
        '<div class="org-puces" role="group" aria-label="Profil"><button data-org="profil" data-v="" aria-pressed="' + !O.profil + '">Tous <span>' + O.pers.length + '</span></button>' +
          PROFILS.filter(function (x) { return compte[x[0]]; }).map(function (x) {
            return '<button data-org="profil" data-v="' + x[0] + '" aria-pressed="' + (O.profil === x[0]) + '"><i class="org-pt org-av-' + x[0] + '"></i>' + x[1] + ' <span>' + compte[x[0]] + '</span></button>'; }).join('') + '</div>' +
      '</div>';
    if (!O.pers.length && !O.eq.length) h += '<p class="pr-vide">Personne pour l\'instant : ajoute une personne ou accepte une candidature.</p>';
    else {
      h += '<div class="org-scene' + (peutGlisser() ? ' org-scene-dnd' : '') + '">' +
        (O.vue === 'equipes' ? '<div class="org-scene-barre"><p class="org-legende"><span><i class="org-leg-resp" aria-hidden="true"></i>Responsable de l\'équipe</span>' +
          (peutGlisser() ? '<span><i class="org-leg-grip" aria-hidden="true">' + GRIP + '</i>Glisser pour changer d\'équipe</span>' : '') + '</p><label class="org-tri">Trier <select class="org-tri-s" aria-label="Trier les équipes"><option value="ordre"' + (O.tri === 'ordre' ? ' selected' : '') + '>ordre du festival</option><option value="taille"' + (O.tri === 'taille' ? ' selected' : '') + '>taille de l\'équipe</option><option value="nom"' + (O.tri === 'nom' ? ' selected' : '') + '>de A à Z</option></select></label></div>' : '');
      if (O.vue === 'equipes') h += vueEquipes(sansEq);
      else if (O.vue === 'zones') h += vueZones();
      else if (O.vue === 'envies') h += vueEnvies();
      else h += vueListe();
      h += '</div>' + synthese(sansEq, compte);
    }
    z.innerHTML = h;
    if (garde && garde.q) { var n = z.querySelector('.org-q'); if (n) { n.focus(); try { n.setSelectionRange(garde.s, garde.s); } catch (e) { /* type search */ } } }
    else if (garde && garde.pid) { var l = z.querySelector('.org-pl[data-pid="' + garde.pid + '"] ' + (garde.grip ? '.org-grip' : '.org-p')); if (l) l.focus({ preventScroll: true }); }
  }

  // La synthèse chiffrée : en bas, discrète ; les points à voir ressortent à peine (pastille orange)
  function synthese(sansEq, compte) {
    var aDesigner = O.eq.filter(function (e) { return !personne(e.responsable_id); });
    var dim = O.postes.filter(function (p) { return p.jour === 'dimanche'; }).length;
    var L = [
      ['', O.pers.length, O.pers.length > 1 ? 'personnes' : 'personne', PROFILS.filter(function (x) { return compte[x[0]]; }).map(function (x) { return compte[x[0]] + ' ' + x[1].toLowerCase(); }).join(', ')],
      ['', O.eq.length, 'équipes', O.eq.filter(function (e) { return e.canal; }).length + ' avec un canal radio'],
      [aDesigner.length ? 'a' : '', aDesigner.length, aDesigner.length > 1 ? 'responsables à désigner' : 'responsable à désigner', aDesigner.map(function (e) { return e.nom; }).join(', ')],
      [sansEq.length ? 'a' : '', sansEq.length, 'sans équipe', sansEq.length ? 'à rattacher' : '']
    ];
    if (dim) L.push(['a', dim, dim > 1 ? 'missions le dimanche' : 'mission le dimanche', 'à revoir : le démontage se fait le samedi de 22 h à minuit']);
    if (ecriture()) { var B = O.pers.filter(function (p) { return p.type !== 'pro'; }), n = B.filter(function (p) { return convSignee(p); }).length;
      L.push([n < B.length ? 'a' : '', n + ' / ' + B.length, 'conventions signées', n < B.length ? 'à faire signer dans leur espace' : '']); }
    return '<section class="org-synthese" aria-label="Synthèse de l\'équipe"><h2>En chiffres</h2><ul>' +
      L.map(function (x) { return '<li' + (x[0] ? ' class="org-s-a"' : '') + '><b>' + x[1] + '</b> ' + esc(x[2]) + (x[3] ? '<small>' + esc(x[3]) + '</small>' : '') + '</li>'; }).join('') +
      (O.cand ? '<li class="org-s-a"><button type="button" data-org="candidatures"><b>' + O.cand + '</b> ' + (O.cand > 1 ? 'candidatures' : 'candidature') + '<small>à accepter ou refuser</small></button></li>' : '') +
      '</ul></section>';
  }

  // Colonnes de l'arbre selon la largeur disponible (plan de travail moins ses marges)
  function colonnes() { var z = document.getElementById('org-vue'), w = z ? z.clientWidth - (z.clientWidth > 760 ? 48 : 20) : 1100; return Math.max(1, Math.min(4, Math.floor((w + 16) / 262))); }
  function arbre(tete, cartes) {
    var n = colonnes(), rangs = [];
    for (var i = 0; i < cartes.length; i += n) rangs.push(cartes.slice(i, i + n));
    return '<div class="org-arbre" style="--cols:' + n + '"><div class="org-tete">' + tete + '</div>' +
      (cartes.length ? '<div class="org-tronc" aria-hidden="true"></div>' : '') +
      rangs.map(function (r, k) { return '<div class="org-rang' + (k === rangs.length - 1 ? ' org-dernier' : '') + '" style="--k:' + r.length + '">' + r.join('') + '</div>'; }).join('') + '</div>';
  }

  function enteteCarte(e, n, canal) {
    return '<header class="org-carte-t"><button type="button" class="org-carte-nom" data-org="equipe" data-id="' + e.id + '"><i class="org-pastille" aria-hidden="true"></i><b>' + esc(e.nom) + '</b></button>' +
      (canal && e.canal ? '<span class="org-canal">' + esc(canalCourt(e)) + '</span>' : '') + '<span class="org-compte" title="' + pluriel(n, 'personne') + '"><span class="ui-sr">Personnes : </span>' + n + '</span></header>';
  }
  function carteEquipe(e) {
    var L = membres(e), r = personne(e.responsable_id), autres = L.filter(function (p) { return !r || p.id !== r.id; });
    var visibles = O.ouvertes[e.id] ? autres : autres.slice(0, MEMBRES_VISIBLES), P = postesEq(e), pl = places(P);
    var touche = !O.q && !O.profil ? true : L.some(filtre);
    return '<section class="org-carte' + (touche ? '' : ' org-pale') + '" style="--c:' + couleur(e) + '" data-cible="' + e.id + '" aria-label="Équipe ' + esc(e.nom) + '">' +
      enteteCarte(e, L.length) +
      '<div class="org-carte-corps">' + (r ? ligneP(r, true) : '<p class="org-vide-resp">Responsable à désigner</p>') +
      visibles.map(function (p) { return ligneP(p); }).join('') +
      (autres.length > MEMBRES_VISIBLES ? '<button type="button" class="org-plus" data-org="deplier" data-id="' + e.id + '">' + (O.ouvertes[e.id] ? 'Réduire' : '+ ' + pluriel(autres.length - MEMBRES_VISIBLES, 'autre')) + '</button>' : '') +
      '</div><footer>' + (e.canal ? '<span class="org-canal">' + esc(canalCourt(e)) + '</span>' : '') + pluriel(P.length, 'mission') + (pl.b ? ' · ' + pl.n + ' / ' + pl.b + ' places' : '') + '</footer>' +
      '<div class="org-depot" aria-hidden="true">Déposer dans ' + esc(e.nom) + '</div></section>';
  }
  function vueEquipes(sansEq) {
    var dir = direction();
    var reste = O.eq.filter(function (e) { return e !== dir; });
    if (O.tri === 'taille') reste.sort(function (a, b) { return membres(b).length - membres(a).length || a.ordre - b.ordre; });
    else if (O.tri === 'nom') reste.sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); });
    var tete = '';
    if (dir) {
      var r = personne(dir.responsable_id), L = membres(dir), autres = L.filter(function (p) { return !r || p.id !== r.id; });
      tete = '<section class="org-carte org-carte-dir" style="--c:' + couleur(dir) + '" data-cible="' + dir.id + '" aria-label="Équipe ' + esc(dir.nom) + '">' +
        enteteCarte(dir, L.length, true) + '<div class="org-dir-gens">' + (r ? ligneP(r, true) : '') + autres.map(function (p) { return ligneP(p); }).join('') + '</div>' +
        '<div class="org-depot" aria-hidden="true">Déposer dans ' + esc(dir.nom) + '</div></section>';
    }
    var h = arbre(tete, reste.map(carteEquipe));
    if (sansEq.length || peutGlisser()) h += '<section class="org-banc' + (sansEq.length ? '' : ' org-banc-vide') + '" data-cible="" aria-label="Sans équipe">' +
      '<h2>Sans équipe pour l\'instant <span>' + sansEq.length + '</span></h2>' +
      '<p>' + (peutGlisser() ? 'Glisse chaque personne sur son équipe. Dépose ici quelqu\'un pour le retirer de son équipe.' : 'Rattache chaque personne à une équipe depuis sa fiche.') + '</p>' +
      '<div class="org-banc-l">' + sansEq.map(function (p) { return ligneP(p); }).join('') + '</div>' +
      '<div class="org-depot" aria-hidden="true">Retirer de son équipe</div></section>';
    return h;
  }

  // La même fiche partout : son pass et ses postes d'abord, « Fiche complète » pour le reste
  function fichePartout(p) {
    var Q = window.FLORE_EQUIPE; if (!Q) return profil(p);
    Promise.resolve(Q.modele() || Q.lire()).then(function () { if (Q.personne(p.id)) Q.fiche(p.id); else profil(p); }).catch(function () { profil(p); });
  }

  function vueZones() {
    var Z = ESPACES.concat([['', 'Zone à préciser']]).map(function (s) {
      return { id: s[0], nom: s[1], postes: O.postes.filter(function (p) { return (p.espace || '') === s[0]; }) };
    }).filter(function (z) { return z.postes.length; });
    if (!Z.length) return '<p class="pr-vide">Aucun poste rangé par zone pour l\'instant.</p>';
    var regie = direction(), chef = regie && personne(regie.responsable_id);
    var tete = '<section class="org-carte org-carte-dir" style="--c:' + couleur(regie) + '"><header class="org-carte-t"><span class="org-carte-nom"><i class="org-pastille" aria-hidden="true"></i><b>PC organisation</b></span>' + (regie && regie.canal ? '<span class="org-canal">' + esc(canalCourt(regie)) + '</span>' : '') + '</header>' +
      '<div class="org-dir-gens">' + (chef ? ligneP(chef, true) : '<p class="org-vide-resp">Régie à désigner</p>') + '</div></section>';
    return '<p class="org-note">Qui se trouve où : les équipes de chaque zone, leur responsable et les places encore vides.</p>' +
      arbre(tete, Z.map(function (z) {
        var eqIds = []; z.postes.forEach(function (p) { if (p.equipe_id && eqIds.indexOf(p.equipe_id) < 0) eqIds.push(p.equipe_id); });
        var gens = {}; z.postes.forEach(function (p) { affPoste(p.id).forEach(function (a) { gens[a.personne_id] = 1; }); });
        var pl = places(z.postes), G2 = Object.keys(gens).map(personne).filter(Boolean);
        return '<section class="org-carte org-zone" style="--c:#163657"><header class="org-carte-t"><span class="org-carte-nom"><i class="org-pastille" aria-hidden="true"></i><b>' + esc(z.nom) + '</b></span><span class="org-canal">' + (pl.b > pl.n ? 'Il manque ' + pluriel(pl.b - pl.n, 'personne') : 'Complet') + '</span></header>' +
          '<div class="org-carte-corps"><div class="org-zone-eq">' + eqIds.map(function (id) { var e = equipe(id), r = e && personne(e.responsable_id);
            return e ? '<button type="button" class="org-zone-l" data-org="equipe" data-id="' + e.id + '"><i style="background:' + couleur(e) + '"></i><span><b>' + esc(e.nom) + '</b><small>' + (r ? esc(nomP(r)) : 'Responsable à désigner') + '</small></span></button>' : ''; }).join('') + '</div>' +
          (G2.length ? G2.map(function (p) { return ligneP(p); }).join('') : '<p class="org-zone-vide">Aucune personne placée pour l\'instant</p>') + '</div>' +
          '<footer>' + pluriel(z.postes.length, 'poste') + ' sur le festival</footer></section>';
      }));
  }

  // Par envie : qui aimerait faire quoi (espace équipe), pour composer les équipes et placer sur les missions
  function envieLib(m) { return lib(ENVIES, m); }
  function vueEnvies() {
    var B = O.pers.filter(function (p) { return p.type === 'benevole' || p.type === 'comite'; }), sans = B.filter(function (p) { return !(p.missions || []).length; });
    var cartes = ENVIES.map(function (e) {
      var L = B.filter(function (p) { return (p.missions || []).indexOf(e[0]) >= 0; });
      return '<section class="org-carte org-envie' + (L.length ? '' : ' org-pale') + '" style="--c:#163657"><header class="org-carte-t"><span class="org-carte-nom"><b>' + esc(e[1]) + '</b></span><span class="org-compte">' + L.length + '</span></header>' +
        '<div class="org-carte-corps">' + (L.length ? L.map(function (p) {
          O.ordre.push(p.id);
          return '<div class="org-pl" data-pid="' + p.id + '"><button type="button" class="org-p" data-org="personne" data-id="' + p.id + '">' + avatar(p) + '<span class="org-p-t"><b>' + surligne(nomP(p)) + '</b><small>' + esc(dispoCourte(p)) + (equipe(p.equipe_id) ? ' · ' + esc(equipe(p.equipe_id).nom) : '') + '</small></span></button></div>';
        }).join('') : '<p class="org-zone-vide">Personne pour l\'instant</p>') + '</div></section>';
    }).join('');
    return '<p class="org-note">Les envies que chaque bénévole choisit dans son espace équipe, avec ses moments du festival. Un clic sur une personne ouvre sa fiche.</p>' +
      '<div class="org-envies">' + cartes + '</div>' +
      (sans.length ? '<section class="org-banc"><h2>Sans envie indiquée <span>' + sans.length + '</span></h2><p>Ils choisissent leurs envies dans leur espace équipe.</p><div class="org-banc-l">' + sans.map(function (p) { return ligneP(p); }).join('') + '</div></section>' : '');
  }

  // Infos de l'espace équipe (accueil, repas, contreparties) : écrites ici, lues par chaque membre dans son espace
  function ficheInfos() {
    var I = O.infos || {}, el = document.createElement('div'); el.className = 'pr-fiche org-profil';
    el.innerHTML = '<p class="org-note">Visible par chaque membre dans son espace équipe (Infos pratiques et accueil). Laisse vide : l\'espace affiche « À venir ». Aucun e-mail n\'est envoyé.</p>' +
      '<form class="org-infos-f"><label>Accueil des bénévoles <small>(lieu et heure du rendez-vous, 600 caractères)</small><textarea name="accueil" rows="3" maxlength="600">' + esc(I.accueil || '') + '</textarea></label>' +
      '<label>Repas <small>(400 caractères)</small><textarea name="repas" rows="3" maxlength="400">' + esc(I.repas || '') + '</textarea></label>' +
      '<label>Ce que les bénévoles reçoivent <small>(une contrepartie par ligne, 8 au plus)</small><textarea name="contreparties" rows="5">' + esc((I.contreparties || []).join('\n')) + '</textarea></label>' +
      '<div class="pr-actions pr-large"><button class="ui-btn ui-btn-marine ui-btn-petit">Enregistrer</button></div></form>' +
      (I.maj_le ? '<p class="org-nr">Dernière mise à jour le ' + esc(dateH(I.maj_le)) + '.</p>' : '');
    UI.panneau.ouvrir({ titre: 'Infos de l\'espace équipe', contenu: el });
    el.querySelector('form').addEventListener('submit', async function (ev) {
      ev.preventDefault(); var f = ev.target, b = f.querySelector('button'); b.disabled = true;
      var C = f.contreparties.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
      if (C.length > 8) { b.disabled = false; return toast('8 contreparties au plus.', 'erreur'); }
      var r = await api.client.rpc('benevole_infos_regler', { p: { accueil: f.accueil.value.trim(), repas: f.repas.value.trim(), contreparties: C } });
      if (r.error) { b.disabled = false; return toast(/<|>/.test(f.accueil.value + f.repas.value + f.contreparties.value) ? 'Sans < ni >.' : (r.error.message || 'Enregistrement refusé.'), 'erreur'); }
      O.infos = r.data || {}; toast('Infos enregistrées : visibles dans l\'espace équipe.'); UI.panneau.fermer && UI.panneau.fermer();
    });
  }

  function vueListe() {
    var cols = [['nom', 'Nom'], ['fonction', 'Fonction'], ['profil', 'Profil'], ['equipe', 'Équipe'], ['dispo', 'Disponibilités']];
    var cle = { nom: function (p) { return norm(nomP(p)); }, fonction: function (p) { return norm(fonction(p)); }, profil: function (p) { return PROFILS.map(function (x) { return x[0]; }).indexOf(p.type); },
      equipe: function (p) { var e = equipe(p.equipe_id); return e ? e.ordre : 9999; }, dispo: function (p) { return -(p.creneaux || []).length; } }[O.triListe];
    var L = O.pers.filter(filtre).sort(function (a, b) { var x = cle(a), y = cle(b); return (x < y ? -1 : x > y ? 1 : norm(nomP(a)) < norm(nomP(b)) ? -1 : 1) * O.sens; });
    if (!L.length) return '<p class="pr-vide">Personne pour ce filtre.</p>';
    return '<div class="org-liste" role="table"><div class="org-l org-l-tete" role="row">' + cols.map(function (c) {
        return '<button role="columnheader" data-org="trier" data-v="' + c[0] + '" aria-sort="' + (O.triListe === c[0] ? (O.sens > 0 ? 'ascending' : 'descending') : 'none') + '">' + c[1] + (O.triListe === c[0] ? (O.sens > 0 ? ' ↑' : ' ↓') : '') + '</button>'; }).join('') + '</div>' +
      L.map(function (p) { var e = equipe(p.equipe_id); O.ordre.push(p.id);
        return '<button class="org-l" role="row" data-org="personne" data-id="' + p.id + '"><span class="org-l-nom">' + avatar(p) + '<b>' + surligne(nomP(p)) + '</b></span><span>' + surligne(fonction(p)) + '</span><span>' + lib(PROFILS, p.type) + '</span>' +
          '<span>' + (e ? '<i class="org-pt" style="background:' + couleur(e) + '"></i>' + esc(e.nom) : '<small>Aucune</small>') + '</span><span><small>' + dispoCourte(p) + '</small></span></button>'; }).join('') + '</div>';
  }
  // « Ven. · Sam. matin, après-midi, soir · Dim. » : lisible d'un coup d'œil dans l'annuaire
  function dispoCourte(p) {
    var c = p.creneaux || [], sam = [['sam_matin', 'matin'], ['sam_apres_midi', 'après-midi'], ['sam_soir', 'soir']].filter(function (x) { return c.indexOf(x[0]) >= 0; }).map(function (x) { return x[1]; });
    var L = [];
    if (c.indexOf('ven_installation') >= 0) L.push('Ven.');
    if (sam.length) L.push('Sam. ' + sam.join(', '));
    if (c.indexOf('dim_demontage') >= 0) L.push('Dim. (à revoir : pas de dimanche)');
    return L.join(' · ') || 'Non précisées';
  }

  // ---------- Déplacer une personne d'une équipe à l'autre ----------
  // Écriture conditionnelle (equipe_id lu à l'écran) : un déplacement fait entre-temps par quelqu'un d'autre n'est pas écrasé.
  // Un responsable qui quitte son équipe n'en est plus responsable (l'équipe repasse « à désigner ») ; l'annulation le remet.
  async function deplacer(id, vers, o) {
    o = o || {}; vers = vers || null;
    var p = personne(id); if (!p) return false;
    var depuis = p.equipe_id || null;
    if (depuis === vers) return false;
    var eDep = equipe(depuis), eVers = equipe(vers);
    var lache = !o.annulation && eDep && eDep.responsable_id === p.id ? eDep : null;
    var reprend = o.reprendre ? equipe(o.reprendre) : null; if (reprend && reprend.responsable_id) reprend = null;
    // L'écran d'abord (la personne arrive tout de suite), la base ensuite ; retour en arrière si la base refuse
    p.equipe_id = vers; if (lache) lache.responsable_id = null; if (reprend) reprend.responsable_id = p.id;
    O.arrive = p.id; rendre(); O.arrive = null; apres(p.id, o.focus);
    var q = api.client.from('personnes').update({ equipe_id: vers }).eq('id', p.id);
    q = depuis ? q.eq('equipe_id', depuis) : q.is('equipe_id', null);
    var r = await q.select('id');
    if (r.error || !(r.data || []).length) {
      var p2 = personne(id); if (p2) p2.equipe_id = depuis;
      var l2 = lache && equipe(lache.id); if (l2) l2.responsable_id = id;
      var r3 = reprend && equipe(reprend.id); if (r3) r3.responsable_id = null;
      rendre(); apres(id, o.focus);
      var v = await api.client.from('personnes').select('equipe_id').eq('id', id).maybeSingle();
      if (!v.error && v.data && (v.data.equipe_id || null) !== depuis) { toast(nomP(p) + ' a déjà été déplacé par quelqu\'un d\'autre. L\'organigramme est rechargé.', 'erreur'); recharger(); }
      else toast('Déplacement refusé par la base : seuls les administrateurs de l\'organigramme peuvent le modifier.', 'erreur');
      annoncer('Déplacement refusé.');
      return false;
    }
    if (lache) {
      var r2 = await api.client.from('equipes').update({ responsable_id: null }).eq('id', lache.id).eq('responsable_id', id).select('id');
      if (r2.error) toast(nomP(p) + ' est déplacé, mais reste noté responsable de ' + lache.nom + ' : ' + (r2.error.message || 'refusé par la base') + '.', 'erreur');
    }
    if (reprend) await api.client.from('equipes').update({ responsable_id: id }).eq('id', reprend.id).is('responsable_id', null).select('id');
    if (O.ficheId === id && document.querySelector('.ui-panneau.org-verre:not([hidden])')) profil(personne(id));
    if (o.annulation) { toast('Annulé : ' + nomP(p) + (eVers ? ' est de retour dans ' + eVers.nom : ' est de nouveau sans équipe') + (reprend ? ', comme responsable.' : '.'), 'ok'); annoncer('Déplacement annulé.'); return true; }
    var msg = nomP(p) + (eVers ? ' rejoint ' + eVers.nom : ' n\'a plus d\'équipe') + '.' + (lache ? ' ' + lache.nom + ' n\'a plus de responsable.' : '');
    toast(msg, 'ok', { duree: lache ? 9000 : 7000, annuler: function () { deplacer(id, depuis, { annulation: true, reprendre: lache ? lache.id : null, focus: true }); } });
    annoncer(msg + ' Le bouton Annuler est dans le message en bas de l\'écran.');
    return true;
  }
  // Après un déplacement : la personne reste visible (et la poignée garde le focus au clavier)
  function apres(id, focus) {
    var l = document.querySelector('#org-vue .org-pl[data-pid="' + id + '"]'); if (!l) return;
    if (focus) { var g = l.querySelector('.org-grip') || l.querySelector('.org-p'); if (g) g.focus({ preventScroll: true }); }
    var r = l.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 20) l.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  // Alternative au glisser (clavier, lecteur d'écran, ou simple préférence) : le menu « Déplacer vers »
  function menuDeplacer(bouton, id) {
    var p = personne(id); if (!p) return;
    var dir = direction(), L = [dir].concat(O.eq.filter(function (e) { return e !== dir; })).filter(Boolean);
    UI.menuActions(bouton, [{ titre: 'Déplacer ' + p.prenom + ' vers' }].concat(L.map(function (e) {
      var n = membres(e).length;
      return { libelle: e.nom, sous: e.id === p.equipe_id ? 'Son équipe actuelle' : pluriel(n, 'personne'), desactive: e.id === p.equipe_id, fn: function () { deplacer(id, e.id, { focus: true }); } };
    }), ['-', { libelle: 'Sans équipe', sous: p.equipe_id ? 'Retirer de son équipe' : 'Déjà sans équipe', desactive: !p.equipe_id, fn: function () { deplacer(id, null, { focus: true }); } }]));
  }

  // ---------- Glisser-déposer : souris n'importe où sur la ligne, doigt ou stylet sur la poignée ----------
  var G = null;
  function scene() { return document.querySelector('#org-vue .org-scene'); }
  function bas(ev) {
    if (!O.ouverte || !peutGlisser() || ev.button > 0 || G) return;
    var l = ev.target.closest && ev.target.closest('#org-vue .org-scene .org-pl'); if (!l) return;
    var grip = ev.target.closest('.org-grip');
    if (ev.pointerType !== 'mouse' && !grip) return;   // au doigt, le reste de la ligne fait défiler la page
    var p = personne(l.dataset.pid); if (!p) return;
    G = { id: p.id, ligne: l, pid: ev.pointerId, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, actif: false, cible: undefined, depuis: p.equipe_id || '' };
    document.addEventListener('pointermove', bouge, { passive: false });
    document.addEventListener('pointerup', lache);
    document.addEventListener('pointercancel', abandon);
    if (ev.pointerType !== 'mouse') { ev.preventDefault(); demarrer(); }
  }
  function demarrer() {
    var p = personne(G.id); if (!p) return abandon();
    G.actif = true;
    var f = document.createElement('div'); f.className = 'org-fantome'; f.setAttribute('aria-hidden', 'true');
    f.innerHTML = avatar(p) + '<span class="org-p-t"><b>' + esc(nomP(p)) + '</b><small>' + esc(fonction(p)) + '</small></span><em class="org-fantome-vers"></em>';
    document.body.appendChild(f); G.fantome = f;
    G.ligne.classList.add('org-pl-source');
    var s = scene(); if (s) s.classList.add('org-glisse');
    document.body.classList.add('org-glisse-en-cours');
    placer(); cibler();
    annoncer(nomP(p) + ' saisi. Relâchez sur une équipe, ou Échap pour annuler.');
    G.raf = requestAnimationFrame(defiler);
  }
  function bouge(ev) {
    if (!G || ev.pointerId !== G.pid) return;
    G.x = ev.clientX; G.y = ev.clientY;
    if (!G.actif) { if (Math.abs(G.x - G.x0) + Math.abs(G.y - G.y0) < 6) return; demarrer(); }
    ev.preventDefault(); placer(); cibler();
  }
  function placer() { if (G && G.fantome) G.fantome.style.transform = 'translate(' + Math.round(G.x + 14) + 'px,' + Math.round(G.y + 10) + 'px)'; }
  function cibler() {
    var el = document.elementFromPoint(G.x, G.y), c = el && el.closest('#org-vue [data-cible]');
    var v = c ? c.getAttribute('data-cible') : undefined;
    if (G.zone && G.zone !== c) G.zone.classList.remove('org-cible-active');
    G.zone = c || null; G.cible = v;
    if (c) c.classList.add('org-cible-active');
    var e = v ? equipe(v) : null, t = G.fantome && G.fantome.querySelector('.org-fantome-vers');
    if (t) { t.textContent = v === undefined ? '' : v === G.depuis ? 'Son équipe actuelle' : e ? 'Vers ' + e.nom : 'Retirer de son équipe'; t.classList.toggle('org-meme', v === G.depuis); }
  }
  // Près du haut ou du bas de l'écran, la page défile toute seule (grand organigramme, téléphone)
  function defiler() {
    if (!G || !G.actif) return;
    var m = 72, v = 0;
    if (G.y < m) v = -Math.ceil((m - G.y) / 4); else if (G.y > innerHeight - m) v = Math.ceil((G.y - (innerHeight - m)) / 4);
    if (v) { window.scrollBy(0, Math.max(-22, Math.min(22, v))); cibler(); }
    G.raf = requestAnimationFrame(defiler);
  }
  function nettoyer() {
    document.removeEventListener('pointermove', bouge); document.removeEventListener('pointerup', lache); document.removeEventListener('pointercancel', abandon);
    if (!G) return;
    cancelAnimationFrame(G.raf);
    if (G.fantome) G.fantome.remove();
    if (G.zone) G.zone.classList.remove('org-cible-active');
    if (G.ligne) G.ligne.classList.remove('org-pl-source');
    var s = scene(); if (s) s.classList.remove('org-glisse');
    document.body.classList.remove('org-glisse-en-cours');
  }
  function lache(ev) {
    if (!G || (ev && ev.pointerId !== G.pid)) return;
    var g = G; nettoyer(); G = null;
    if (!g.actif) return;   // simple clic : la fiche s'ouvre
    O.sansClic = Date.now();
    if (g.cible !== undefined && g.cible !== g.depuis) deplacer(g.id, g.cible || null);
    else annoncer('Rien n\'a changé.');
    if (O.aRelire) { O.aRelire = false; recharger(); }
  }
  function abandon() { if (!G) return; var a = G.actif; nettoyer(); G = null; if (a) { O.sansClic = Date.now(); annoncer('Déplacement annulé.'); } if (O.aRelire) { O.aRelire = false; recharger(); } }
  function touche(ev) { if (ev.key === 'Escape' && G && G.actif) { ev.preventDefault(); ev.stopPropagation(); abandon(); } }

  // ---------- Fiche d'une personne : verre dépoli, photo, l'essentiel en haut ----------
  // Le panneau commun prend l'aspect verre tant qu'il montre une fiche de l'organigramme (et seulement elle) :
  // un autre contenu (formulaire Modifier, infos de l'espace) le remet à l'aspect habituel, sans appel de notre part.
  var obs = null;
  function verre(on) {
    var a = document.querySelector('.ui-panneau'); if (!a) return;
    var c = a.querySelector('.ui-panneau-corps'), ok = !!on && !a.hidden && !!(c && c.querySelector(':scope > .org-fiche'));
    a.classList.toggle('org-verre', ok); document.body.classList.toggle('org-verre-ouvert', ok);
    if (!ok) O.ficheId = null;
  }
  function ouvrirVerre(titre, el, nav) {
    UI.panneau.ouvrir(Object.assign({ titre: titre, contenu: el }, nav || {}));
    var a = document.querySelector('.ui-panneau');
    if (a && !obs && window.MutationObserver) { obs = new MutationObserver(function () { verre(true); }); obs.observe(a, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); }
    verre(true);
  }
  function voisins(id) {
    var L = O.ordre.filter(function (x, i, t) { return t.indexOf(x) === i; }), i = L.indexOf(id);
    if (i < 0) return {};
    return { precedent: i > 0 ? function () { var p = personne(L[i - 1]); if (p) profil(p); } : null, suivant: i < L.length - 1 ? function () { var p = personne(L[i + 1]); if (p) profil(p); } : null };
  }
  function convSignee(p) { var f = O.prof[p.id]; return !!(f && f.convention_signee_le && f.convention_version === O.convV); }
  function ageDe(f) {
    if (f && f.date_naissance) { var n = new Date(f.date_naissance + 'T12:00:00'), d = new Date('2027-04-17T12:00:00'), a = d.getFullYear() - n.getFullYear();
      if (d.getMonth() < n.getMonth() || (d.getMonth() === n.getMonth() && d.getDate() < n.getDate())) a--; return a; }
    return f && f.age != null ? f.age : null;
  }
  function completude(p) {
    var f = O.prof[p.id] || {}, k = (window.QG_EQUIPES && window.QG_EQUIPES.coord(p.id)) || {}, D = O.dispos[p.id] || [];
    var L = [['Photo', !!f.photo_path], ['Téléphone', !!k.telephone], ['Âge', ageDe(f) != null], ['Personne à prévenir', !!(f.urgence_nom && f.urgence_tel)],
             ['Disponibilités', D.some(function (d) { return d.jour >= '2027-04-16'; }) || (p.creneaux || []).length > 0], ['Droit à l\'image', !!f.image_signee_le]];
    if (p.type !== 'pro') L.push(['Convention', convSignee(p)]);
    return L;
  }
  function jourLong(j) { try { return new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) { return j; } }
  function ouiNon(v) { return v === true ? '<span class="org-oui">Oui</span>' : v === false ? '<span class="org-non">Non</span>' : '<span class="org-nr">Sans réponse</span>'; }
  function dateH(s) { try { return new Date(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
  // Frise des deux jours : disponibilités (lime) et missions (marine)
  function friseDispos(p, M) {
    var D = O.dispos[p.id] || [], dep = 420, tot = 1020;
    var pos = function (a, b) { var x = Math.max(0, a - dep), y = Math.min(tot, b - dep); return 'left:' + (x / tot * 100).toFixed(2) + '%;width:' + (Math.max(0, y - x) / tot * 100).toFixed(2) + '%'; };
    var mn = function (t) { var x = String(t).split(':'); return (+x[0]) * 60 + (+x[1]); };
    var fin = function (f, d) { var m = mn(f); return m <= mn(d) ? m + 1440 : m; };
    return [['vendredi', '2027-04-16'], ['samedi', '2027-04-17']].map(function (j) {
      return '<div class="org-frise"><span>' + JOURS[j[0]] + '</span><div class="org-f-barre">' +
        D.filter(function (d) { return d.jour === j[1]; }).map(function (d) { return '<i class="org-f-dispo" style="' + pos(mn(d.debut), fin(d.fin, d.debut)) + '"></i>'; }).join('') +
        M.filter(function (x) { return x.po.jour === j[0]; }).map(function (x) { return '<i class="org-f-mission" style="' + pos(mn(x.po.debut), fin(x.po.fin, x.po.debut)) + '" title="' + esc(x.po.nom) + '"></i>'; }).join('') +
        '</div></div>';
    }).join('') + '<div class="org-f-heures"><span>7 h</span><span>12 h</span><span>18 h</span><span>minuit</span></div>';
  }
  function heroPhoto(p) {
    var u = photo(p);
    return '<div class="org-hero-photo">' + (u ? '<img src="' + esc(u) + '" alt="Photo de ' + esc(nomP(p)) + '" draggable="false">' : '<span class="org-hero-ini" aria-hidden="true">' + esc(initiales(p)) + '</span>') + '</div>';
  }
  function profil(p) {
    if (!p) return;
    var e = equipe(p.equipe_id), dirige = O.eq.filter(function (x) { return x.responsable_id === p.id; });
    var M = O.aff.filter(function (a) { return a.personne_id === p.id; }).map(function (a) { return { a: a, po: O.postes.filter(function (x) { return x.id === a.poste_id; })[0] }; }).filter(function (x) { return x.po; });
    var f = O.prof[p.id] || {}, k = (window.QG_EQUIPES && window.QG_EQUIPES.coord(p.id)) || {}, age = ageDe(f), Dp = O.dispos[p.id] || [];
    var C = competences(p), L = completude(p), faits = L.filter(function (x) { return x[1]; }).length, pc = Math.round(faits / L.length * 100);
    var autres = Dp.filter(function (d) { return d.jour < '2027-04-16'; });
    var tel = k.telephone ? String(k.telephone).replace(/\s/g, '') : '';
    var el = document.createElement('div'); el.className = 'org-fiche';
    el.innerHTML =
      '<section class="org-hero" style="--c:' + couleur(e) + '">' + heroPhoto(p) +
        '<h3>' + esc(nomP(p)) + '</h3><p class="org-hero-fn">' + esc(fonction(p)) + '</p>' +
        '<p class="org-hero-chips"><span class="org-chip"><i style="background:' + couleur(e) + '"></i>' + (e ? esc(e.nom) : 'Sans équipe') + '</span>' +
          '<span class="org-chip">' + esc(lib(PROFILS, p.type)) + '</span>' +
          dirige.map(function (x) { return '<span class="org-chip org-chip-resp">Responsable de ' + esc(x.nom) + '</span>'; }).join('') +
          (p.radio ? '<span class="org-chip">' + (p.radio[0] === 'T' ? 'Talkie ' : 'Casque ') + esc(p.radio.slice(1)) + (e && e.canal ? ', ' + esc(e.canal.replace(/^Canal\s*/i, 'canal ')) : '') + '</span>' : '') + '</p>' +
        (ecriture() ? '<div class="org-hero-act">' +
          (tel ? '<a class="ui-btn ui-btn-petit" href="tel:' + esc(tel) + '">Appeler</a>' : '') +
          (k.email ? '<a class="ui-btn ui-btn-petit" href="mailto:' + esc(k.email) + '">Écrire</a>' : '') +
          (O.ctx && O.ctx.apercu ? '' : '<button type="button" class="ui-btn ui-btn-petit" data-f="deplacer">Changer d\'équipe</button><button type="button" class="ui-btn ui-btn-petit" data-f="modifier">Modifier la fiche</button>') +
        '</div>' : '') + '</section>' +
      (ecriture() ? '<section class="org-bloc org-jauge' + (faits === L.length ? ' ok' : '') + '"><div class="org-jauge-t"><b>' + (faits === L.length ? 'Fiche complète' : 'Fiche complète à ' + pc + ' %') + '</b><span>' + faits + ' / ' + L.length + '</span></div>' +
        '<div class="org-jauge-b" role="img" aria-label="' + pc + ' %"><i style="width:' + pc + '%"></i></div>' +
        (faits < L.length ? '<p>Manque : ' + esc(L.filter(function (x) { return !x[1]; }).map(function (x) { return x[0]; }).join(', ')) + '. La personne complète sa fiche dans son espace équipe.</p>' : '') + '</section>' : '') +
      '<section class="org-bloc"><h4>' + (ecriture() ? 'Coordonnées et sécurité' : 'Équipe') + '</h4><dl class="org-faits">' +
        '<div><dt>Équipe</dt><dd>' + (e ? '<i class="org-pt" style="background:' + couleur(e) + '"></i>' + esc(e.nom) + (e.canal ? ' · ' + esc(e.canal.replace(/^Canal\s*/i, 'radio ')) : '') : 'Aucune pour l\'instant') + '</dd></div>' +
        (ecriture() ? '<div><dt>Téléphone</dt><dd>' + (tel ? '<a href="tel:' + esc(tel) + '">' + esc(k.telephone) + '</a>' : '<span class="org-nr">Non indiqué</span>') + '</dd></div>' +
          '<div><dt>E-mail</dt><dd>' + (k.email ? '<a href="mailto:' + esc(k.email) + '">' + esc(k.email) + '</a>' : '<span class="org-nr">Non indiqué</span>') + '</dd></div>' +
          '<div><dt>À prévenir</dt><dd>' + (f.urgence_nom ? esc(f.urgence_nom) + (f.urgence_tel ? ' · <a href="tel:' + esc(String(f.urgence_tel).replace(/\s/g, '')) + '">' + esc(f.urgence_tel) + '</a>' : '') : '<span class="org-nr">Non indiqué</span>') + '</dd></div>' +
          '<div><dt>Âge</dt><dd>' + (age != null ? age + ' ans le 17 avril' + (age < 18 ? ' <span class="org-non">Mineur</span>' : '') : (p.majeur === false ? '<span class="org-non">Mineur</span>' : '<span class="org-nr">Non indiqué</span>')) + '</dd></div>' +
          (f.regime || f.allergies ? '<div><dt>Repas</dt><dd><button type="button" class="eq-lien" data-f="repas">Afficher, si personne ne regarde l\'écran</button></dd></div>' : '') +
          (p.taille ? '<div><dt>T-shirt</dt><dd>' + esc(p.taille) + '</dd></div>' : '') +
          ([f.metier, f.structure].filter(Boolean).length ? '<div><dt>Métier</dt><dd>' + esc([f.metier, f.structure].filter(Boolean).join(' · ')) + '</dd></div>' : '') +
          (f.instagram ? '<div><dt>Instagram</dt><dd>' + esc(f.instagram) + '</dd></div>' : '') : '') +
      '</dl></section>' +
      (C.length ? '<section class="org-bloc"><h4>Compétences</h4><p class="org-comp">' + C.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</p></section>' : '') +
      (ecriture() ? '<section class="org-bloc"><h4>Papiers</h4><dl class="org-faits">' +
        (p.type !== 'pro' ? '<div><dt>Convention</dt><dd>' + (convSignee(p) ? '<span class="org-oui">Signée</span> le ' + esc(dateH(f.convention_signee_le)) + ' par ' + esc(f.convention_nom || '') + (f.convention_parent ? ' et ' + esc(f.convention_parent) + ' (parent)' : '')
          : f.convention_signee_le ? '<span class="org-non">Ancienne version</span> à re-signer' : '<span class="org-non">Pas signée</span>') + '</dd></div>' : '') +
        '<div><dt>Droit à l\'image</dt><dd>' + (f.image_signee_le ? 'Signé le ' + esc(dateH(f.image_signee_le)) : '<span class="org-non">Pas signé</span>') + '</dd></div>' +
        (f.image_signee_le || f.image_photo != null ? '<div><dt>Nom</dt><dd>' + ouiNon(f.image_nom) + '</dd></div><div><dt>Photos et vidéos</dt><dd>' + ouiNon(f.image_photo) + '</dd></div><div><dt>Métier</dt><dd>' + ouiNon(f.image_metier) + '</dd></div><div><dt>Instagram</dt><dd>' + ouiNon(f.image_instagram) + '</dd></div>' : '') +
        '</dl></section>' : '') +
      ((p.missions || []).length || O.notes[p.id] ? '<section class="org-bloc"><h4>Envies de missions</h4>' + ((p.missions || []).length ? '<p class="org-comp">' + p.missions.map(function (m) { return '<span>' + esc(envieLib(m)) + '</span>'; }).join('') + '</p>' : '') +
        (O.notes[p.id] ? '<p class="org-nr org-citation">« ' + esc(O.notes[p.id]) + ' »</p>' : '') + '</section>' : (p.type === 'benevole' || p.type === 'comite' ? '<section class="org-bloc"><h4>Envies de missions</h4><p class="org-nr">Pas encore choisies dans son espace.</p></section>' : '')) +
      '<section class="org-bloc"><h4>Disponibilités du festival</h4>' + friseDispos(p, M) +
        (Dp.length ? '' : '<p class="org-nr org-sous">' + ((p.creneaux || []).length ? 'Indiquées à la candidature : ' + esc((p.creneaux || []).map(function (c) { return CRENEAUX[c] || c; }).join(', ')) : 'Pas encore de calendrier.') + '</p>') +
        (autres.length ? '<h5 class="org-jour">Avant le festival</h5><ul class="op-liste">' + autres.map(function (d) { return '<li><span><b>' + esc(jourLong(d.jour)) + '</b><small>' + hm(d.debut) + ' à ' + (String(d.fin).slice(0, 5) === '00:00' ? 'minuit' : hm(d.fin)) + (d.note ? ' · ' + esc(d.note) : '') + '</small></span></li>'; }).join('') + '</ul>' : '') + '</section>' +
      '<section class="org-bloc"><h4>Missions sur le festival</h4>' + (M.length ? '<ul class="op-liste">' + M.map(function (x) {
        return '<li><span><b>' + esc(x.po.nom) + '</b><small>' + (JOURS[x.po.jour] || '') + ' · ' + hm(x.po.debut) + ' à ' + hm(x.po.fin) + ' · ' + esc(lib(ESPACES, x.po.espace) || 'zone à préciser') + '</small></span></li>'; }).join('') + '</ul>'
        : '<p class="org-nr">Aucune mission pour l\'instant.</p>') + '<p class="org-lien"><a href="#/organigramme/postes/' + p.id + '" data-f="fermer">Choisir un poste</a></p></section>' +
      (ecriture() ? '<section class="org-bloc"><h4>Onglets du Dashboard</h4><p class="org-nr">' + (k.email ? 'Donne-lui des onglets du Dashboard (vérifier des fiches, suivre un outil) : il les ouvre avec ' + esc(k.email) + '. Aucun e-mail n\'est envoyé.' : 'Ajoute d\'abord son e-mail à sa fiche.') + '</p>' +
          (k.email && O.ctx.admin ? '<p class="org-sous"><button type="button" class="ui-btn ui-btn-marine ui-btn-petit" data-f="acces">Gérer ses onglets</button></p>' : '') + '</section>' : '');
    ouvrirVerre('Fiche', el, voisins(p.id));
    O.ficheId = p.id;
    var d = el.querySelector('[data-f="deplacer"]');
    if (d) d.addEventListener('click', function () { menuDeplacer(d, p.id); });
    var rp = el.querySelector('[data-f="repas"]');
    if (rp) rp.addEventListener('click', function () { rp.parentNode.textContent = [f.regime, f.allergies ? 'allergies : ' + f.allergies : ''].filter(Boolean).join(' · '); });
    var fe = el.querySelector('[data-f="fermer"]');
    if (fe) fe.addEventListener('click', function () { if (UI.panneau.fermer) UI.panneau.fermer(); });
    var m = el.querySelector('[data-f="modifier"]');
    if (m) m.addEventListener('click', function () { window.QG_EQUIPES.modifier(p.id); });
    var a = el.querySelector('[data-f="acces"]');
    if (a) a.addEventListener('click', async function () {
      a.disabled = true;
      var ex = await api.client.from('membres').select('email').eq('email', k.email).maybeSingle();
      if (!ex.error && !ex.data) {
        var ins = await api.client.from('membres').insert({ email: k.email, nom: nomP(p), fonction: fonction(p) || null });
        if (ins.error) { a.disabled = false; return toast('Seul un administrateur donne des onglets du Dashboard.', 'erreur'); }
      } else if (ex.error) { a.disabled = false; return toast('Seul un administrateur donne des onglets du Dashboard.', 'erreur'); }
      UI.panneau.fermer && UI.panneau.fermer();
      location.hash = '#/acces/' + encodeURIComponent(k.email);
    });
  }

  // ---------- Fiche d'une équipe ----------
  function ficheEquipe(e) {
    var L = membres(e), r = personne(e.responsable_id), P = postesEq(e), pl = places(P), el = document.createElement('div'); el.className = 'org-fiche';
    var parJour = ['vendredi', 'samedi', 'dimanche'].map(function (j) { return [j, P.filter(function (p) { return p.jour === j; })]; }).filter(function (x) { return x[1].length; });
    el.innerHTML = '<section class="org-hero" style="--c:' + couleur(e) + '"><div class="org-hero-photo org-hero-eq"><span class="org-hero-ini" aria-hidden="true">' + esc(e.nom.charAt(0)) + '</span></div>' +
        '<h3>' + esc(e.nom) + '</h3><p class="org-hero-fn">' + (e.canal ? esc(e.canal.replace(/^Canal\s*/i, 'Radio, canal ')) : 'Canal radio à définir') + '</p>' +
        '<p class="org-hero-chips"><span class="org-chip">' + pluriel(L.length, 'personne') + '</span><span class="org-chip">' + pluriel(P.length, 'mission') + '</span>' + (pl.b ? '<span class="org-chip">' + pl.n + ' / ' + pl.b + ' places tenues</span>' : '') + '</p></section>' +
      (e.mission ? '<section class="org-bloc"><h4>Mission</h4><p class="org-mission">' + esc(e.mission) + '</p></section>' : '') +
      '<section class="org-bloc"><h4>Responsable</h4><dl class="org-faits"><div><dt>Responsable</dt><dd>' + (r ? esc(nomP(r)) + ' · ' + esc(fonction(r)) : '<span class="org-non">À désigner</span>') + '</dd></div>' +
        '<div><dt>Radio</dt><dd>' + (r && r.radio ? (r.radio[0] === 'T' ? 'Talkie ' : 'Casque ') + esc(r.radio.slice(1)) + ' (porté par ' + esc(r.prenom) + ')' : 'Aucun appareil attribué au responsable') + (e.canal ? ' · ' + esc(e.canal.replace(/^Canal\s*/i, 'canal ')) : '') + '</dd></div></dl>' +
        (ecriture() && !(O.ctx && O.ctx.apercu) ? '<div class="op-placer org-sous"><select class="org-resp-choix" aria-label="Responsable de l\'équipe"><option value="">À désigner</option>' +
          PROFILS.map(function (t) { var G2 = O.pers.filter(function (p) { return p.type === t[0]; }); return G2.length ? '<optgroup label="' + t[2] + '">' + G2.map(function (p) {
            return '<option value="' + p.id + '"' + (r && r.id === p.id ? ' selected' : '') + '>' + esc(nomP(p)) + '</option>'; }).join('') + '</optgroup>' : ''; }).join('') +
          '</select><button type="button" class="ui-btn ui-btn-marine ui-btn-petit" data-org-resp>Enregistrer</button></div>' : '') + '</section>' +
      '<section class="org-bloc"><h4>Membres</h4>' + (L.length ? '<div class="org-fiche-gens">' + L.map(function (p) {
        return '<button type="button" class="org-p" data-org-p="' + p.id + '">' + avatar(p) + '<span class="org-p-t"><b>' + esc(nomP(p)) + '</b><small>' + esc(fonction(p)) + '</small></span>' + (r && p.id === r.id ? '<em class="org-resp">Responsable</em>' : '') + '</button>'; }).join('') + '</div>' : '<p class="org-nr">Personne pour l\'instant.</p>') + '</section>' +
      '<section class="org-bloc"><h4>Missions</h4>' + (parJour.length ? parJour.map(function (x) { return '<h5 class="org-jour">' + JOURS[x[0]] + '</h5><ul class="op-liste">' + x[1].map(function (p) {
        return '<li><span><b>' + esc(p.nom) + (p.cle ? ' <em class="op-cle">Poste clé</em>' : '') + '</b><small>' + hm(p.debut) + ' à ' + hm(p.fin) + ' · ' + esc(lib(ESPACES, p.espace) || 'zone à préciser') + ' · ' + affPoste(p.id).length + ' / ' + p.besoin + '</small></span></li>'; }).join('') + '</ul>'; }).join('')
        : '<p class="org-nr">Aucune mission pour l\'instant.</p>') + '</section>';
    ouvrirVerre('Équipe', el); O.ficheId = null;
    el.addEventListener('click', function (ev) { var b = ev.target.closest('[data-org-p]'); if (b) { var p = personne(b.getAttribute('data-org-p')); if (p) profil(p); } });
    var b = el.querySelector('[data-org-resp]');
    if (b) b.addEventListener('click', async function () {
      b.disabled = true; var v = el.querySelector('.org-resp-choix').value || null;
      var res = await api.client.from('equipes').update({ responsable_id: v }).eq('id', e.id).select('id');
      if (res.error || !(res.data || []).length) { b.disabled = false; return toast(res.error && res.error.message ? res.error.message : 'Enregistrement refusé : il faut l\'écriture sur Équipes.', 'erreur'); }
      toast('Responsable enregistré.', 'ok'); await recharger(); var n = equipe(e.id); if (n) ficheEquipe(n);
    });
  }

  // ---------- Événements ----------
  function clic(ev) {
    var b = ev.target.closest('[data-org]'); if (!b || !O.ouverte || !b.closest('#org-vue')) return;
    if (Date.now() - O.sansClic < 450) { ev.preventDefault(); return; }   // fin d'un glisser : pas de clic
    var a = b.dataset.org, v = b.dataset.v;
    if (a === 'vue') { O.vue = v === 'liste' ? 'equipes' : v; rendre(); }
    else if (a === 'profil') { O.profil = v; rendre(); }
    else if (a === 'deplier') { O.ouvertes[b.dataset.id] = !O.ouvertes[b.dataset.id]; rendre(); }
    else if (a === 'trier') { if (O.triListe === v) O.sens = -O.sens; else { O.triListe = v; O.sens = 1; } rendre(); }
    else if (a === 'personne') { var p = personne(b.dataset.id); if (p) fichePartout(p); }
    else if (a === 'deplacer') menuDeplacer(b, b.dataset.id);
    else if (a === 'equipe') { var e = equipe(b.dataset.id); if (e) ficheEquipe(e); }
    else if (a === 'infos') ficheInfos();
    else if (a === 'ajouter') { if (window.QG_EQUIPES) window.QG_EQUIPES.modifier(''); }
    else if (a === 'candidatures') window.FLORE_ROUTE.aller('#/benevoles');
  }
  var minuteur = null;
  function saisie(ev) {
    if (!O.ouverte || !ev.target.closest('#org-vue')) return;
    if (ev.target.matches('.org-tri-s')) { O.tri = ev.target.value; rendre(); }
    else if (ev.target.matches('.org-q') && ev.type === 'input') {
      clearTimeout(minuteur); var t = ev.target;
      minuteur = setTimeout(function () { O.q = t.value.trim(); rendre(); }, 180);
    }
  }
  var largeur = 0, minRes = null;
  function redim() { if (!O.ouverte || O.vue === 'liste' || G) return; clearTimeout(minRes); minRes = setTimeout(function () { var n = colonnes(); if (n !== largeur) { largeur = n; rendre(); } }, 150); }
  var lie = false;
  async function recharger() { try { await lire(); if (O.ouverte) rendre(); } catch (e) { toast('Lecture impossible.', 'erreur'); } }
  // Vivant : un déplacement fait par un autre administrateur arrive tout seul (temps réel sur personnes et equipes)
  function ecouter() {
    if (O.canal || !api.client || !api.client.channel) return;
    var relire = function () {
      clearTimeout(O.tRelire);
      O.tRelire = setTimeout(function () { if (!O.ouverte) return; if (G && G.actif) { O.aRelire = true; return; } recharger(); }, 600);
    };
    try {
      O.canal = api.client.channel('qg-organigramme-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'personnes' }, relire)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'equipes' }, relire)
        .subscribe();
    } catch (e) { O.canal = null; }
  }

  // /organigramme (postes), /organigramme/postes/<moment ou personne>, /organigramme/equipes[/<personne>], /organigramme/zones, /organigramme/envies
  async function ouvrir(reste, ctx) {
    var R = String(reste || '').split('?')[0].split('/').filter(Boolean), vues = ['postes', 'equipes', 'zones', 'envies'];
    O.vue = vues.indexOf(R[0]) >= 0 ? R[0] : 'postes'; O.suite = (vues.indexOf(R[0]) >= 0 ? R[1] : R[0]) || '';
    if (window.FLORE_PLACER) window.FLORE_PLACER.demonter();
    O.ouverte = true; O.ctx = ctx || {}; window.scrollTo(0, 0);
    if (!lie) {
      lie = true; document.addEventListener('click', clic); document.addEventListener('input', saisie); document.addEventListener('change', saisie);
      document.addEventListener('pointerdown', bas); document.addEventListener('keydown', touche, true); window.addEventListener('resize', redim);
    }
    document.getElementById('vue').innerHTML = '<div id="org-vue" class="pr-vue org-vue"></div><div id="org-annonce" class="ui-sr" aria-live="polite"></div><div id="org-equipes" class="pr-vue org-equipes"></div>';
    // Candidatures, espace équipe et talkies (ancien onglet Équipes, fusionné le 13/12) sous l'organigramme
    if (O.vue === 'postes') { rendrePostes(); return; }
    if (O.vue === 'equipes' && window.QG_EQUIPES && window.QG_EQUIPES.monter) window.QG_EQUIPES.monter(document.getElementById('org-equipes'), ctx).then(function () { if (O.ouverte && O.pers) rendre(); });
    var z = document.getElementById('org-vue');
    if (O.pers) rendre(); else if (UI && UI.squelette) UI.squelette(z, 5);
    try { await lire(); } catch (e) {
      if (UI && UI.erreurBloc) UI.erreurBloc(z, { texte: 'Impossible de lire l\'organigramme.', reessayer: function () { ouvrir(reste, ctx); } }); return;
    }
    largeur = colonnes();
    if (O.ouverte) { rendre(); ecouter(); if (O.vue === 'equipes' && O.suite && personne(O.suite)) profil(personne(O.suite)); }
  }
  async function rafraichir(id) {
    if (!O.ouverte) return; await recharger();
    if (id) { var p = personne(id); if (p) profil(p); }
  }
  function quitter() {
    O.ouverte = false; abandon(); verre(false); if (window.FLORE_PLACER) window.FLORE_PLACER.demonter();
    if (O.canal) { try { api.client.removeChannel(O.canal); } catch (e) { /* déjà fermé */ } O.canal = null; }
    if (window.QG_EQUIPES && window.QG_EQUIPES.quitter) window.QG_EQUIPES.quitter();
  }
  window.QG_ORGANIGRAMME = { ouvrir: ouvrir, rafraichir: rafraichir, quitter: quitter,
    profilId: function (id) { var p = personne(id); if (p) profil(p); },
    reinitialiser: function () { quitter(); O.pers = null; O.eq = []; O.postes = []; O.aff = []; O.q = ''; O.profil = ''; O.vue = 'postes'; O.suite = ''; O.ouvertes = {}; } };
})();
