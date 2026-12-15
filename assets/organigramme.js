// FLORE QG · Organigramme (rubrique « equipes ») : qui est qui, comme dans n'importe quelle organisation.
// Deux lectures : par équipe (missions) ou par zone (espaces du site), plus un annuaire triable. Un clic sur une
// personne ouvre son profil, un clic sur une équipe ouvre sa fiche. Lit les tables communes (personnes, equipes,
// postes, affectations) ; les coordonnées ne sont lues qu'avec l'écriture (la base refuse sinon). Décision de Morgan
// du 11/12/2026. Aucune donnée dans ce fichier : la base décide des droits, l'écran ne protège rien.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t) { if (UI && UI.toast) UI.toast(m, { type: t }); }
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
  var MEMBRES_VISIBLES = 6;   // au-delà, « + N autres » ouvre la carte (utile quand les bénévoles arriveront)

  var O = { ouverte: false, ctx: null, vue: 'equipes', q: '', profil: '', tri: 'ordre', triListe: 'nom', sens: 1, ouvertes: {},
            pers: null, eq: [], postes: [], aff: [], prof: {}, dispos: {}, convV: 1, cand: 0, notes: {}, infos: null };
  function ecriture() { return !!(O.ctx && O.ctx.ecriture); }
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
  function equipe(id) { return O.eq.filter(function (e) { return e.id === id; })[0]; }
  // La fonction est le premier morceau des compétences (« Responsable artiste · communication… ») quand il est court
  function morceaux(p) { return String(p.competences || '').split('·').map(function (s) { return s.trim(); }).filter(Boolean); }
  function fonction(p) { var m = morceaux(p)[0]; return m && m.length <= 42 ? m : lib(PROFILS, p.type); }
  function competences(p) { var m = morceaux(p); return m[0] && m[0].length <= 42 ? m.slice(1) : m; }
  function couleur(e) { return (e && COULEURS[e.couleur]) || '#8A96A3'; }
  function hm(t) { return t ? String(t).slice(0, 5).replace(':', ' h ') : ''; }
  function membres(e) { return O.pers.filter(function (p) { return p.equipe_id === e.id; }); }
  function postesEq(e) { return O.postes.filter(function (p) { return p.equipe_id === e.id; }); }
  function affPoste(id) { return O.aff.filter(function (a) { return a.poste_id === id; }); }
  function places(L) { var n = 0, b = 0; L.forEach(function (p) { n += affPoste(p.id).length; b += p.besoin; }); return { n: n, b: b }; }
  function correspond(p) { if (!O.q) return true; var q = norm(O.q); return norm(nomP(p) + ' ' + (p.competences || '') + ' ' + lib(PROFILS, p.type)).indexOf(q) >= 0; }
  function filtre(p) { return (!O.profil || p.type === O.profil) && correspond(p); }
  function surligne(t) {
    t = String(t || ''); if (!O.q) return esc(t);
    var n = norm(t), q = norm(O.q), i = n.indexOf(q);
    return i < 0 || n.length !== t.length ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length));
  }
  function avatar(p, grand) {
    var u = window.FLORE_EQ_PHOTOS ? window.FLORE_EQ_PHOTOS.url(p.id) : '';
    if (u) return '<img class="org-av org-av-photo' + (grand ? ' org-av-grand' : '') + '" src="' + esc(u) + '" alt="" loading="lazy">';
    return '<span class="org-av org-av-' + esc(p.type) + (grand ? ' org-av-grand' : '') + '" aria-hidden="true">' + esc(initiales(p)) + '</span>';
  }
  function ligneP(p, resp) {
    return '<button class="org-p' + (resp ? ' org-p-resp' : '') + (filtre(p) ? '' : ' org-pale') + '" data-org="personne" data-id="' + p.id + '">' + avatar(p) +
      '<span class="org-p-t"><b>' + surligne(nomP(p)) + '</b><small>' + surligne(fonction(p)) + '</small></span></button>';
  }

  // ---------- Vue ----------
  function rendre() {
    var z = document.getElementById('org-vue'); if (!z) return;
    var sansEq = O.pers.filter(function (p) { return !p.equipe_id || !equipe(p.equipe_id); });
    var aDesigner = O.eq.filter(function (e) { return !personne(e.responsable_id); });
    var compte = {}; O.pers.forEach(function (p) { compte[p.type] = (compte[p.type] || 0) + 1; });
    var h = '<div class="titre-vue"><h1>Organigramme</h1><p class="org-intro">Toute l\'équipe de FLORE 2027. Cliquez sur une personne pour voir sa fiche complète, sur une équipe pour voir ses missions.</p></div>' +
      '<div class="org-chiffres">' +
        '<div><span>Personnes</span><b>' + O.pers.length + '</b><small>' + PROFILS.filter(function (x) { return compte[x[0]]; }).map(function (x) { return compte[x[0]] + ' ' + x[1].toLowerCase(); }).join(' · ') + '</small></div>' +
        '<div><span>Équipes</span><b>' + O.eq.length + '</b><small>' + O.eq.filter(function (e) { return e.canal; }).length + ' avec un canal radio</small></div>' +
        '<div' + (aDesigner.length ? ' class="org-a-voir"' : '') + '><span>Responsables à désigner</span><b>' + aDesigner.length + '</b><small>' + (aDesigner.length ? esc(aDesigner.map(function (e) { return e.nom; }).join(', ')) : 'Toutes les équipes ont un responsable') + '</small></div>' +
        '<div><span>Sans équipe</span><b>' + sansEq.length + '</b><small>' + (sansEq.length ? 'à rattacher à une équipe' : 'Tout le monde est rattaché') + '</small></div>' +
        (function () { var n = O.postes.filter(function (p) { return p.jour === 'dimanche'; }).length;
          return n ? '<div class="org-a-voir"><span>Missions le dimanche</span><b>' + n + '</b><small>à revoir : pas de dimanche, le démontage se fait le samedi de 22 h à minuit</small></div>' : ''; })() +
        (O.cand ? '<button type="button" class="org-a-voir org-chiffre-btn" data-org="candidatures"><span>Candidatures</span><b>' + O.cand + '</b><small>à accepter ou refuser</small></button>' : '') +
        (ecriture() ? (function () { var B = O.pers.filter(function (p) { return p.type !== 'pro'; }), n = B.filter(function (p) { return convSignee(p); }).length;
          return '<div' + (n < B.length ? ' class="org-a-voir"' : '') + '><span>Conventions signées</span><b>' + n + ' / ' + B.length + '</b><small>' + (n < B.length ? 'à faire signer dans leur espace' : 'Tout le monde a signé') + '</small></div>'; })() : '') +
      '</div>' +
      '<div class="org-barre">' +
        '<div class="org-seg" role="tablist" aria-label="Lecture">' + [['equipes', 'Par équipe'], ['zones', 'Par zone'], ['envies', 'Par envie']].map(function (o) {
          return '<button role="tab" aria-selected="' + (O.vue === o[0]) + '" data-org="vue" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        (ecriture() ? '<button type="button" class="ui-btn ui-btn-marine ui-btn-petit org-ajout" data-org="ajouter">Ajouter une personne</button>' : '') +
        (ecriture() && O.infos ? '<button type="button" class="ui-btn ui-btn-petit" data-org="infos">Infos de l\'espace équipe</button>' : '') +
        '<input type="search" class="org-q" placeholder="Nom, fonction, compétence" aria-label="Rechercher une personne" value="' + esc(O.q) + '">' +
        '<div class="org-puces" role="group" aria-label="Profil"><button data-org="profil" data-v="" aria-pressed="' + !O.profil + '">Tous</button>' +
          PROFILS.filter(function (x) { return compte[x[0]]; }).map(function (x) {
            return '<button data-org="profil" data-v="' + x[0] + '" aria-pressed="' + (O.profil === x[0]) + '"><i class="org-pt org-av-' + x[0] + '"></i>' + x[1] + ' <span>' + compte[x[0]] + '</span></button>'; }).join('') + '</div>' +
        (O.vue === 'equipes' ? '<label class="org-tri">Trier <select class="org-tri-s" aria-label="Trier les équipes"><option value="ordre"' + (O.tri === 'ordre' ? ' selected' : '') + '>ordre du festival</option><option value="taille"' + (O.tri === 'taille' ? ' selected' : '') + '>taille de l\'équipe</option><option value="nom"' + (O.tri === 'nom' ? ' selected' : '') + '>de A à Z</option></select></label>' : '') +
      '</div>';
    if (!O.pers.length && !O.eq.length) h += '<p class="pr-vide">Personne pour l\'instant : ajoutez une personne ou acceptez une candidature.</p>';
    else if (O.vue === 'equipes') h += vueEquipes(sansEq);
    else if (O.vue === 'zones') h += vueZones();
    else if (O.vue === 'envies') h += vueEnvies();
    else h += vueListe();
    z.innerHTML = h;
  }

  // Colonnes de l'arbre selon la largeur disponible
  function colonnes() { var z = document.getElementById('org-vue'), w = z ? z.clientWidth : 1100; return Math.max(1, Math.min(4, Math.floor((w + 16) / 266))); }
  function arbre(tete, cartes) {
    var n = colonnes(), rangs = [];
    for (var i = 0; i < cartes.length; i += n) rangs.push(cartes.slice(i, i + n));
    return '<div class="org-arbre" style="--cols:' + n + '"><div class="org-tete">' + tete + '</div>' +
      (cartes.length ? '<div class="org-tronc" aria-hidden="true"></div>' : '') +
      rangs.map(function (r, k) { return '<div class="org-rang' + (k === rangs.length - 1 ? ' org-dernier' : '') + '" style="--k:' + r.length + '">' + r.join('') + '</div>'; }).join('') + '</div>';
  }

  function carteEquipe(e) {
    var L = membres(e), r = personne(e.responsable_id), autres = L.filter(function (p) { return !r || p.id !== r.id; });
    var visibles = O.ouvertes[e.id] ? autres : autres.slice(0, MEMBRES_VISIBLES), P = postesEq(e), pl = places(P);
    var touche = !O.q && !O.profil ? true : L.some(filtre);
    return '<section class="org-carte' + (touche ? '' : ' org-pale') + '" style="--c:' + couleur(e) + '">' +
      '<button class="org-carte-t" data-org="equipe" data-id="' + e.id + '"><b>' + esc(e.nom) + '</b>' + (e.canal ? '<span class="org-canal">' + esc(e.canal.replace(/^Canal\s*/i, 'Radio ')) + '</span>' : '') + '</button>' +
      (r ? ligneP(r, true) : '<p class="org-vide-resp">Responsable à désigner</p>') +
      (visibles.length ? '<div class="org-membres">' + visibles.map(function (p) { return ligneP(p); }).join('') + '</div>' : '') +
      (autres.length > MEMBRES_VISIBLES ? '<button class="org-plus" data-org="deplier" data-id="' + e.id + '">' + (O.ouvertes[e.id] ? 'Réduire' : '+ ' + (autres.length - MEMBRES_VISIBLES) + ' autre' + (autres.length - MEMBRES_VISIBLES > 1 ? 's' : '')) + '</button>' : '') +
      '<footer>' + L.length + ' personne' + (L.length > 1 ? 's' : '') + ' · ' + P.length + ' mission' + (P.length > 1 ? 's' : '') + (pl.b ? ' · ' + pl.n + '/' + pl.b + ' places' : '') + '</footer></section>';
  }
  function vueEquipes(sansEq) {
    var dir = O.eq.filter(function (e) { return e.code === 'regie'; })[0] || O.eq[0];
    var reste = O.eq.filter(function (e) { return e !== dir; });
    if (O.tri === 'taille') reste.sort(function (a, b) { return membres(b).length - membres(a).length || a.ordre - b.ordre; });
    else if (O.tri === 'nom') reste.sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); });
    var tete = dir ? '<section class="org-carte org-carte-dir" style="--c:' + couleur(dir) + '">' +
      '<button class="org-carte-t" data-org="equipe" data-id="' + dir.id + '"><b>' + esc(dir.nom) + '</b>' + (dir.canal ? '<span class="org-canal">' + esc(dir.canal.replace(/^Canal\s*/i, 'Radio ')) + '</span>' : '') + '</button>' +
      '<div class="org-dir-gens">' + (function () { var r = personne(dir.responsable_id), L = membres(dir).filter(function (p) { return !r || p.id !== r.id; });
        return (r ? ligneP(r, true) : '') + L.map(function (p) { return ligneP(p); }).join(''); })() + '</div></section>' : '';
    var h = arbre(tete, reste.map(carteEquipe));
    if (sansEq.length) h += '<section class="org-banc"><h2>Sans équipe pour l\'instant <span>' + sansEq.length + '</span></h2><p>Rattachez chaque personne à une équipe depuis son profil.</p>' +
      '<div class="org-banc-l">' + sansEq.map(function (p) { return ligneP(p); }).join('') + '</div></section>';
    return h;
  }

  function vueZones() {
    var Z = ESPACES.concat([['', 'Zone à préciser']]).map(function (s) {
      return { id: s[0], nom: s[1], postes: O.postes.filter(function (p) { return (p.espace || '') === s[0]; }) };
    }).filter(function (z) { return z.postes.length; });
    if (!Z.length) return '<p class="pr-vide">Aucune mission rangée par zone pour l\'instant (onglet Opérations jour J).</p>';
    var regie = O.eq.filter(function (e) { return e.code === 'regie'; })[0], chef = regie && personne(regie.responsable_id);
    var tete = '<section class="org-carte org-carte-dir" style="--c:' + couleur(regie) + '"><div class="org-carte-t org-carte-t-fixe"><b>PC organisation</b>' + (regie && regie.canal ? '<span class="org-canal">' + esc(regie.canal.replace(/^Canal\s*/i, 'Radio ')) + '</span>' : '') + '</div>' +
      '<div class="org-dir-gens">' + (chef ? ligneP(chef, true) : '<p class="org-vide-resp">Régie à désigner</p>') + '</div></section>';
    return '<p class="org-note">Chaque zone regroupe les missions qui s\'y tiennent (onglet Opérations jour J) : les équipes présentes, leur responsable et les personnes placées.</p>' +
      arbre(tete, Z.map(function (z) {
        var eqIds = []; z.postes.forEach(function (p) { if (p.equipe_id && eqIds.indexOf(p.equipe_id) < 0) eqIds.push(p.equipe_id); });
        var gens = {}; z.postes.forEach(function (p) { affPoste(p.id).forEach(function (a) { gens[a.personne_id] = 1; }); });
        var pl = places(z.postes), G = Object.keys(gens).map(personne).filter(Boolean);
        return '<section class="org-carte org-zone"><div class="org-carte-t org-carte-t-fixe"><b>' + esc(z.nom) + '</b><span class="org-canal">' + pl.n + ' / ' + pl.b + '</span></div>' +
          '<div class="org-zone-eq">' + eqIds.map(function (id) { var e = equipe(id), r = e && personne(e.responsable_id);
            return e ? '<button class="org-zone-l" data-org="equipe" data-id="' + e.id + '"><i style="background:' + couleur(e) + '"></i><span><b>' + esc(e.nom) + '</b><small>' + (r ? esc(nomP(r)) : 'Responsable à désigner') + '</small></span></button>' : ''; }).join('') + '</div>' +
          (G.length ? '<div class="org-membres">' + G.map(function (p) { return ligneP(p); }).join('') + '</div>' : '<p class="org-zone-vide">Aucune personne placée pour l\'instant</p>') +
          '<footer>' + z.postes.length + ' mission' + (z.postes.length > 1 ? 's' : '') + ' sur les trois jours</footer></section>';
      }));
  }

  // Par envie : qui aimerait faire quoi (espace équipe), pour composer les équipes et placer sur les missions
  function envieLib(m) { return lib(ENVIES, m); }
  function vueEnvies() {
    var B = O.pers.filter(function (p) { return p.type === 'benevole' || p.type === 'comite'; }), sans = B.filter(function (p) { return !(p.missions || []).length; });
    var cartes = ENVIES.map(function (e) {
      var L = B.filter(function (p) { return (p.missions || []).indexOf(e[0]) >= 0; });
      return '<section class="org-carte org-envie' + (L.length ? '' : ' org-pale') + '"><div class="org-carte-t org-carte-t-fixe"><b>' + esc(e[1]) + '</b><span class="org-canal">' + L.length + '</span></div>' +
        (L.length ? '<div class="org-membres">' + L.map(function (p) {
          return '<button class="org-p" data-org="personne" data-id="' + p.id + '">' + avatar(p) + '<span class="org-p-t"><b>' + surligne(nomP(p)) + '</b><small>' + esc(dispoCourte(p)) + (equipe(p.equipe_id) ? ' · ' + esc(equipe(p.equipe_id).nom) : '') + '</small></span></button>';
        }).join('') + '</div>' : '<p class="org-zone-vide">Personne pour l\'instant</p>') + '</section>';
    }).join('');
    return '<p class="org-note">Les envies que chaque bénévole choisit dans son espace équipe, avec ses moments du festival. Un clic sur une personne ouvre sa fiche.</p>' +
      '<div class="org-envies">' + cartes + '</div>' +
      (sans.length ? '<section class="org-banc"><h2>Sans envie indiquée <span>' + sans.length + '</span></h2><p>Ils choisissent leurs envies dans leur espace équipe.</p><div class="org-banc-l">' + sans.map(function (p) { return ligneP(p); }).join('') + '</div></section>' : '');
  }

  // Infos de l'espace équipe (accueil, repas, contreparties) : écrites ici, lues par chaque membre dans son espace
  function ficheInfos() {
    var I = O.infos || {}, el = document.createElement('div'); el.className = 'pr-fiche org-profil';
    el.innerHTML = '<p class="org-note">Visible par chaque membre dans son espace équipe (Infos pratiques et accueil). Laissez vide : l\'espace affiche « À venir ». Aucun e-mail n\'est envoyé.</p>' +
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
      L.map(function (p) { var e = equipe(p.equipe_id);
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

  // ---------- Profil d'une personne : la fiche complète (13/12) ----------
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
  async function profil(p) {
    var e = equipe(p.equipe_id), dirige = O.eq.filter(function (x) { return x.responsable_id === p.id; });
    var M = O.aff.filter(function (a) { return a.personne_id === p.id; }).map(function (a) { return { a: a, po: O.postes.filter(function (x) { return x.id === a.poste_id; })[0] }; }).filter(function (x) { return x.po; });
    var f = O.prof[p.id] || {}, k = (window.QG_EQUIPES && window.QG_EQUIPES.coord(p.id)) || {}, age = ageDe(f), Dp = O.dispos[p.id] || [];
    var C = competences(p), L = completude(p), faits = L.filter(function (x) { return x[1]; }).length, el = document.createElement('div'); el.className = 'pr-fiche org-profil';
    var autres = Dp.filter(function (d) { return d.jour < '2027-04-16'; });
    el.innerHTML = '<div class="org-profil-t">' + avatar(p, true) + '<div><b>' + esc(nomP(p)) + '</b><span>' + esc(fonction(p)) + ' · ' + esc(lib(PROFILS, p.type)) + '</span></div></div>' +
      (ecriture() ? '<div class="org-complet' + (faits === L.length ? ' ok' : '') + '"><b>' + (faits === L.length ? 'Fiche complète' : 'Fiche à ' + Math.round(faits / L.length * 100) + ' %') + '</b>' +
        '<span>' + L.map(function (x) { return '<em class="' + (x[1] ? 'ok' : '') + '">' + (x[1] ? '✓ ' : '') + esc(x[0]) + '</em>'; }).join('') + '</span>' +
        (faits < L.length ? '<small>La personne complète sa fiche dans son espace équipe.</small>' : '') + '</div>' : '') +
      '<dl class="org-faits">' +
        '<div><dt>Équipe</dt><dd>' + (e ? '<i class="org-pt" style="background:' + couleur(e) + '"></i>' + esc(e.nom) + (e.canal ? ' · ' + esc(e.canal.replace(/^Canal\s*/i, 'radio ')) : '') : 'Aucune pour l\'instant') + '</dd></div>' +
        (p.radio ? '<div><dt>Appareil</dt><dd>' + (p.radio[0] === 'T' ? 'Talkie ' : 'Casque ') + esc(p.radio.slice(1)) + (e && e.canal ? ' · ' + esc(e.canal.replace(/^Canal\s*/i, 'canal ')) : '') + '</dd></div>' : '') +
        (dirige.length ? '<div><dt>Responsable de</dt><dd>' + dirige.map(function (x) { return esc(x.nom); }).join(', ') + '</dd></div>' : '') +
        (ecriture() ? '<div><dt>Âge</dt><dd>' + (age != null ? age + ' ans le 17 avril' + (age < 18 ? ' <span class="org-non">Mineur</span>' : '') : (p.majeur === false ? '<span class="org-non">Mineur</span>' : 'Non indiqué')) + '</dd></div>' +
          '<div><dt>Contact</dt><dd>' + ([k.telephone ? '<a href="tel:' + esc(String(k.telephone).replace(/\s/g, '')) + '">' + esc(k.telephone) + '</a>' : '', k.email ? '<a href="mailto:' + esc(k.email) + '">' + esc(k.email) + '</a>' : ''].filter(Boolean).join('<br>') || 'Non indiqué') + '</dd></div>' +
          '<div><dt>À prévenir</dt><dd>' + (f.urgence_nom ? esc(f.urgence_nom) + (f.urgence_tel ? ' · <a href="tel:' + esc(String(f.urgence_tel).replace(/\s/g, '')) + '">' + esc(f.urgence_tel) + '</a>' : '') : '<span class="org-nr">Non indiqué</span>') + '</dd></div>' +
          '<div><dt>Repas</dt><dd>' + (esc([f.regime, f.allergies ? 'allergies : ' + f.allergies : ''].filter(Boolean).join(' · ')) || 'Rien de particulier') + '</dd></div>' +
          (p.taille ? '<div><dt>T-shirt</dt><dd>' + esc(p.taille) + '</dd></div>' : '') +
          ([f.metier, f.structure].filter(Boolean).length ? '<div><dt>Métier</dt><dd>' + esc([f.metier, f.structure].filter(Boolean).join(' · ')) + '</dd></div>' : '') +
          (f.instagram ? '<div><dt>Instagram</dt><dd>' + esc(f.instagram) + '</dd></div>' : '') : '') +
      '</dl>' +
      (C.length ? '<section class="pr-hist"><h3>Compétences</h3><p class="org-comp">' + C.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</p></section>' : '') +
      (ecriture() ? '<section class="pr-hist"><h3>Papiers</h3><dl class="org-faits">' +
        (p.type !== 'pro' ? '<div><dt>Convention</dt><dd>' + (convSignee(p) ? '<span class="org-oui">Signée</span> le ' + esc(dateH(f.convention_signee_le)) + ' par ' + esc(f.convention_nom || '') + (f.convention_parent ? ' et ' + esc(f.convention_parent) + ' (parent)' : '')
          : f.convention_signee_le ? '<span class="org-non">Ancienne version</span> à re-signer' : '<span class="org-non">Pas signée</span>') + '</dd></div>' : '') +
        '<div><dt>Droit à l\'image</dt><dd>' + (f.image_signee_le ? 'Signé le ' + esc(dateH(f.image_signee_le)) : '<span class="org-non">Pas signé</span>') + '</dd></div>' +
        (f.image_signee_le || f.image_photo != null ? '<div><dt>Nom</dt><dd>' + ouiNon(f.image_nom) + '</dd></div><div><dt>Photos et vidéos</dt><dd>' + ouiNon(f.image_photo) + '</dd></div><div><dt>Métier</dt><dd>' + ouiNon(f.image_metier) + '</dd></div><div><dt>Instagram</dt><dd>' + ouiNon(f.image_instagram) + '</dd></div>' : '') +
        '</dl></section>' : '') +
      ((p.missions || []).length || O.notes[p.id] ? '<section class="pr-hist"><h3>Envies de missions</h3>' + ((p.missions || []).length ? '<p class="org-comp">' + p.missions.map(function (m) { return '<span>' + esc(envieLib(m)) + '</span>'; }).join('') + '</p>' : '') +
        (O.notes[p.id] ? '<p class="org-nr" style="margin-top:6px">« ' + esc(O.notes[p.id]) + ' »</p>' : '') + '</section>' : (p.type === 'benevole' || p.type === 'comite' ? '<section class="pr-hist"><h3>Envies de missions</h3><p class="org-nr">Pas encore choisies dans son espace.</p></section>' : '')) +
      '<section class="pr-hist"><h3>Disponibilités du festival</h3>' + friseDispos(p, M) +
        (Dp.length ? '' : '<p class="org-nr" style="margin-top:6px">' + ((p.creneaux || []).length ? 'Indiquées à la candidature : ' + esc((p.creneaux || []).map(function (c) { return CRENEAUX[c] || c; }).join(', ')) : 'Pas encore de calendrier.') + '</p>') +
        (autres.length ? '<h4 class="org-jour">Avant le festival</h4><ul class="op-liste">' + autres.map(function (d) { return '<li><span><b>' + esc(jourLong(d.jour)) + '</b><small>' + hm(d.debut) + ' à ' + (String(d.fin).slice(0, 5) === '00:00' ? 'minuit' : hm(d.fin)) + (d.note ? ' · ' + esc(d.note) : '') + '</small></span></li>'; }).join('') + '</ul>' : '') + '</section>' +
      '<section class="pr-hist"><h3>Missions sur le festival</h3>' + (M.length ? '<ul class="op-liste">' + M.map(function (x) {
        return '<li><span><b>' + esc(x.po.nom) + '</b><small>' + (JOURS[x.po.jour] || '') + ' · ' + hm(x.po.debut) + ' à ' + hm(x.po.fin) + ' · ' + esc(lib(ESPACES, x.po.espace) || 'zone à préciser') + '</small></span></li>'; }).join('') + '</ul>'
        : '<p class="pr-vide">Aucune mission pour l\'instant.</p>') + '<p class="org-lien"><a href="#/operations">Placer sur une mission</a></p></section>' +
      (ecriture() ? '<section class="pr-hist"><h3>Rattacher à une équipe</h3><div class="op-placer"><select class="org-eq-choix" aria-label="Équipe"><option value="">Aucune équipe</option>' +
        O.eq.map(function (x) { return '<option value="' + x.id + '"' + (x.id === p.equipe_id ? ' selected' : '') + '>' + esc(x.nom) + '</option>'; }).join('') +
        '</select><button type="button" class="ui-btn ui-btn-marine ui-btn-petit" data-org-eq>Enregistrer</button></div></section>' +
        '<section class="pr-hist"><h3>Onglets du Dashboard</h3><p class="org-nr">' + (k.email ? 'Donnez-lui des onglets du Dashboard (vérifier des fiches, suivre un outil) : il les ouvre avec ' + esc(k.email) + '. Aucun e-mail n\'est envoyé.' : 'Ajoutez d\'abord son e-mail à sa fiche.') + '</p>' +
          (k.email && O.ctx.admin ? '<button type="button" class="ui-btn ui-btn-marine ui-btn-petit" data-org-acces>Gérer ses onglets</button>' : '') + '</section>' +
        '<div class="pr-actions pr-large"><button type="button" class="ui-btn ui-btn-petit" data-org-modif>Modifier la fiche</button></div>' : '');
    UI.panneau.ouvrir({ titre: 'Fiche', contenu: el });
    var b = el.querySelector('[data-org-eq]');
    if (b) b.addEventListener('click', async function () {
      b.disabled = true; var v = el.querySelector('.org-eq-choix').value || null;
      var r = await api.client.from('personnes').update({ equipe_id: v }).eq('id', p.id).select('id');
      if (r.error || !(r.data || []).length) { b.disabled = false; return toast('Enregistrement refusé : il faut l\'écriture sur Équipes.', 'erreur'); }
      toast('Équipe enregistrée.'); await recharger(); var n = personne(p.id); if (n) profil(n);
    });
    var m = el.querySelector('[data-org-modif]');
    if (m) m.addEventListener('click', function () { window.QG_EQUIPES.modifier(p.id); });
    var a = el.querySelector('[data-org-acces]');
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
    var L = membres(e), r = personne(e.responsable_id), P = postesEq(e), el = document.createElement('div'); el.className = 'pr-fiche org-profil';
    var parJour = ['vendredi', 'samedi', 'dimanche'].map(function (j) { return [j, P.filter(function (p) { return p.jour === j; })]; }).filter(function (x) { return x[1].length; });
    el.innerHTML = '<div class="org-profil-t"><span class="org-av org-av-grand" style="background:' + couleur(e) + ';color:#fff" aria-hidden="true">' + esc(e.nom.charAt(0)) + '</span><div><b>' + esc(e.nom) + '</b><span>' + (e.canal ? esc(e.canal.replace(/^Canal\s*/i, 'Radio, canal ')) : 'Canal radio à définir') + '</span></div></div>' +
      (e.mission ? '<p class="org-mission">' + esc(e.mission) + '</p>' : '') +
      '<dl class="org-faits"><div><dt>Responsable</dt><dd>' + (r ? esc(nomP(r)) + ' · ' + esc(fonction(r)) : 'À désigner') + '</dd></div>' +
      '<div><dt>Radio</dt><dd>' + (r && r.radio ? (r.radio[0] === 'T' ? 'Talkie ' : 'Casque ') + esc(r.radio.slice(1)) + ' (porté par ' + esc(r.prenom) + ')' : 'Aucun appareil attribué au responsable') + (e.canal ? ' · ' + esc(e.canal.replace(/^Canal\s*/i, 'canal ')) : '') + '</dd></div>' +
      '<div><dt>Personnes</dt><dd>' + L.length + '</dd></div><div><dt>Missions</dt><dd>' + P.length + ' (' + places(P).n + ' / ' + places(P).b + ' places tenues)</dd></div></dl>' +
      (ecriture() ? '<section class="pr-hist"><h3>Responsable de l\'équipe</h3><div class="op-placer"><select class="org-resp-choix" aria-label="Responsable"><option value="">À désigner</option>' +
        PROFILS.map(function (t) { var G = O.pers.filter(function (p) { return p.type === t[0]; }); return G.length ? '<optgroup label="' + t[2] + '">' + G.map(function (p) {
          return '<option value="' + p.id + '"' + (r && r.id === p.id ? ' selected' : '') + '>' + esc(nomP(p)) + '</option>'; }).join('') + '</optgroup>' : ''; }).join('') +
        '</select><button type="button" class="ui-btn ui-btn-marine ui-btn-petit" data-org-resp>Enregistrer</button></div></section>' : '') +
      '<section class="pr-hist"><h3>Membres</h3>' + (L.length ? '<div class="org-membres">' + L.map(function (p) { return ligneP(p, r && p.id === r.id); }).join('') + '</div>' : '<p class="pr-vide">Personne pour l\'instant.</p>') + '</section>' +
      '<section class="pr-hist"><h3>Missions</h3>' + (parJour.length ? parJour.map(function (x) { return '<h4 class="org-jour">' + JOURS[x[0]] + '</h4><ul class="op-liste">' + x[1].map(function (p) {
        return '<li><span><b>' + esc(p.nom) + (p.cle ? ' <em class="op-cle">Poste clé</em>' : '') + '</b><small>' + hm(p.debut) + ' à ' + hm(p.fin) + ' · ' + esc(lib(ESPACES, p.espace) || 'zone à préciser') + ' · ' + affPoste(p.id).length + ' / ' + p.besoin + '</small></span></li>'; }).join('') + '</ul>'; }).join('')
        : '<p class="pr-vide">Aucune mission pour l\'instant.</p>') + '</section>';
    UI.panneau.ouvrir({ titre: 'Équipe', contenu: el });
    el.addEventListener('click', function (ev) { var b = ev.target.closest('[data-org="personne"]'); if (b) { ev.stopPropagation(); var p = personne(b.dataset.id); if (p) profil(p); } });
    var b = el.querySelector('[data-org-resp]');
    if (b) b.addEventListener('click', async function () {
      b.disabled = true; var v = el.querySelector('.org-resp-choix').value || null;
      var res = await api.client.from('equipes').update({ responsable_id: v }).eq('id', e.id).select('id');
      if (res.error || !(res.data || []).length) { b.disabled = false; return toast('Enregistrement refusé : il faut l\'écriture sur Équipes.', 'erreur'); }
      toast('Responsable enregistré.'); await recharger(); var n = equipe(e.id); if (n) ficheEquipe(n);
    });
  }

  // ---------- Événements ----------
  function clic(ev) {
    var b = ev.target.closest('[data-org]'); if (!b || !O.ouverte || !b.closest('#org-vue')) return;
    var a = b.dataset.org, v = b.dataset.v;
    if (a === 'vue') { O.vue = v === 'liste' ? 'equipes' : v; rendre(); }
    else if (a === 'profil') { O.profil = v; rendre(); }
    else if (a === 'deplier') { O.ouvertes[b.dataset.id] = !O.ouvertes[b.dataset.id]; rendre(); }
    else if (a === 'trier') { if (O.triListe === v) O.sens = -O.sens; else { O.triListe = v; O.sens = 1; } rendre(); }
    else if (a === 'personne') { var p = personne(b.dataset.id); if (p) profil(p); }
    else if (a === 'equipe') { var e = equipe(b.dataset.id); if (e) ficheEquipe(e); }
    else if (a === 'infos') ficheInfos();
    else if (a === 'ajouter') { if (window.QG_EQUIPES) window.QG_EQUIPES.modifier(''); }
    else if (a === 'candidatures') { var z = document.getElementById('org-equipes'); if (z) z.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
  var minuteur = null;
  function saisie(ev) {
    if (!O.ouverte || !ev.target.closest('#org-vue')) return;
    if (ev.target.matches('.org-tri-s')) { O.tri = ev.target.value; rendre(); }
    else if (ev.target.matches('.org-q') && ev.type === 'input') {
      clearTimeout(minuteur); var t = ev.target;
      minuteur = setTimeout(function () { O.q = t.value.trim(); rendre(); var n = document.querySelector('#org-vue .org-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 180);
    }
  }
  var largeur = 0, minRes = null;
  function redim() { if (!O.ouverte || O.vue === 'liste') return; clearTimeout(minRes); minRes = setTimeout(function () { var n = colonnes(); if (n !== largeur) { largeur = n; rendre(); } }, 150); }
  var lie = false;
  async function recharger() { try { await lire(); if (O.ouverte) rendre(); } catch (e) { toast('Lecture impossible.', 'erreur'); } }

  async function ouvrir(reste, ctx) {
    O.ouverte = true; O.ctx = ctx || {}; window.scrollTo(0, 0);
    if (!lie) { lie = true; document.addEventListener('click', clic); document.addEventListener('input', saisie); document.addEventListener('change', saisie); window.addEventListener('resize', redim); }
    document.getElementById('vue').innerHTML = '<div id="org-vue" class="pr-vue org-vue"></div><div id="org-equipes" class="pr-vue org-equipes"></div>';
    // Candidatures, espace équipe et talkies (ancien onglet Équipes, fusionné le 13/12) sous l'organigramme
    if (window.QG_EQUIPES && window.QG_EQUIPES.monter) window.QG_EQUIPES.monter(document.getElementById('org-equipes'), ctx).then(function () { if (O.ouverte && O.pers) rendre(); });
    var z = document.getElementById('org-vue');
    if (O.pers) rendre(); else if (UI && UI.squelette) UI.squelette(z, 5);
    try { await lire(); } catch (e) {
      if (UI && UI.erreurBloc) UI.erreurBloc(z, { texte: 'Impossible de lire l\'organigramme.', reessayer: function () { ouvrir(reste, ctx); } }); return;
    }
    largeur = colonnes();
    if (O.ouverte) rendre();
  }
  async function rafraichir(id) {
    if (!O.ouverte) return; await recharger();
    if (id) { var p = personne(id); if (p) profil(p); }
  }
  window.QG_ORGANIGRAMME = { ouvrir: ouvrir, rafraichir: rafraichir,
    profilId: function (id) { var p = personne(id); if (p) profil(p); },
    quitter: function () { O.ouverte = false; if (window.QG_EQUIPES && window.QG_EQUIPES.quitter) window.QG_EQUIPES.quitter(); },
    reinitialiser: function () { O.ouverte = false; O.pers = null; O.eq = []; O.postes = []; O.aff = []; O.q = ''; O.profil = ''; O.vue = 'equipes'; O.ouvertes = {}; } };
})();
