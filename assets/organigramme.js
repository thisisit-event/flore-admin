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

  var PROFILS = [['bureau', 'Bureau', 'Bureau de l\'association'], ['comite', 'Comité', 'Comité d\'organisation'], ['benevole', 'Bénévole', 'Bénévoles'], ['pro', 'Production', 'Production']];
  var ESPACES = [['accueil', 'Accueil et entrée'], ['hall_a', 'Hall A'], ['hall_b', 'Hall B'], ['scene', 'Scène'], ['backstage', 'Coulisses et loges'],
                 ['auditorium', 'Auditorium'], ['parvis', 'Entrée 2'], ['parking', 'Parkings'], ['exterieur', 'Extérieur']];
  var CRENEAUX = { ven_installation: 'Vendredi, montage', sam_matin: 'Samedi matin', sam_apres_midi: 'Samedi après-midi', sam_soir: 'Samedi soir', dim_demontage: 'Dimanche, démontage' };
  var JOURS = { vendredi: 'Vendredi', samedi: 'Samedi', dimanche: 'Dimanche' };
  var COULEURS = { bleu: '#2E7FB8', violet: '#6D4FC2', orange: '#D9761E', vert: '#2F8F5B', rouge: '#C0392E', jaune: '#B9A21B', rose: '#C2477F' };
  var MEMBRES_VISIBLES = 6;   // au-delà, « + N autres » ouvre la carte (utile quand les bénévoles arriveront)

  var O = { ouverte: false, ctx: null, vue: 'equipes', q: '', profil: '', tri: 'ordre', triListe: 'nom', sens: 1, ouvertes: {},
            pers: null, eq: [], postes: [], aff: [] };
  function ecriture() { return !!(O.ctx && O.ctx.ecriture); }
  function lib(l, v) { for (var i = 0; i < l.length; i++) if (l[i][0] === v) return l[i][1]; return v || ''; }

  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('personnes').select('id,prenom,nom,type,statut,equipe_id,creneaux,competences,radio').eq('statut', 'accepte').order('prenom').limit(5000),
      c.from('equipes').select('id,code,nom,couleur,canal,mission,responsable_id,ordre').order('ordre').limit(200),
      c.from('postes').select('id,nom,equipe_id,espace,lieu,jour,debut,fin,besoin,cle').order('jour').order('debut').limit(2000),
      c.from('affectations').select('id,poste_id,personne_id,arrive_le').limit(5000)
    ]);
    r.forEach(function (x) { if (x.error) throw x.error; });
    O.pers = r[0].data || []; O.eq = r[1].data || []; O.postes = r[2].data || []; O.aff = r[3].data || [];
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
    var h = '<div class="titre-vue"><h1>Organigramme</h1><p class="org-intro">Qui est qui à FLORE 2027. Cliquez sur une personne pour voir son profil, sur une équipe pour voir ses missions.</p></div>' +
      '<div class="org-chiffres">' +
        '<div><span>Personnes</span><b>' + O.pers.length + '</b><small>' + PROFILS.filter(function (x) { return compte[x[0]]; }).map(function (x) { return compte[x[0]] + ' ' + x[1].toLowerCase(); }).join(' · ') + '</small></div>' +
        '<div><span>Équipes</span><b>' + O.eq.length + '</b><small>' + O.eq.filter(function (e) { return e.canal; }).length + ' avec un canal radio</small></div>' +
        '<div' + (aDesigner.length ? ' class="org-a-voir"' : '') + '><span>Responsables à désigner</span><b>' + aDesigner.length + '</b><small>' + (aDesigner.length ? esc(aDesigner.map(function (e) { return e.nom; }).join(', ')) : 'Toutes les équipes ont un responsable') + '</small></div>' +
        '<div><span>Sans équipe</span><b>' + sansEq.length + '</b><small>' + (sansEq.length ? 'à rattacher à une équipe' : 'Tout le monde est rattaché') + '</small></div>' +
      '</div>' +
      '<div class="org-barre">' +
        '<div class="org-seg" role="tablist" aria-label="Lecture">' + [['equipes', 'Par équipe'], ['zones', 'Par zone']].map(function (o) {
          return '<button role="tab" aria-selected="' + (O.vue === o[0]) + '" data-org="vue" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        '<a class="org-lien-liste" href="#/equipes">Liste de tout le monde, contacts, talkies</a>' +
        '<input type="search" class="org-q" placeholder="Nom, fonction, compétence" aria-label="Rechercher une personne" value="' + esc(O.q) + '">' +
        '<div class="org-puces" role="group" aria-label="Profil"><button data-org="profil" data-v="" aria-pressed="' + !O.profil + '">Tous</button>' +
          PROFILS.filter(function (x) { return compte[x[0]]; }).map(function (x) {
            return '<button data-org="profil" data-v="' + x[0] + '" aria-pressed="' + (O.profil === x[0]) + '"><i class="org-pt org-av-' + x[0] + '"></i>' + x[1] + ' <span>' + compte[x[0]] + '</span></button>'; }).join('') + '</div>' +
        (O.vue === 'equipes' ? '<label class="org-tri">Trier <select class="org-tri-s" aria-label="Trier les équipes"><option value="ordre"' + (O.tri === 'ordre' ? ' selected' : '') + '>ordre du festival</option><option value="taille"' + (O.tri === 'taille' ? ' selected' : '') + '>taille de l\'équipe</option><option value="nom"' + (O.tri === 'nom' ? ' selected' : '') + '>de A à Z</option></select></label>' : '') +
      '</div>';
    if (!O.pers.length && !O.eq.length) h += '<p class="pr-vide">Personne pour l\'instant : les personnes acceptées dans l\'onglet Équipes apparaîtront ici.</p>';
    else if (O.vue === 'equipes') h += vueEquipes(sansEq);
    else if (O.vue === 'zones') h += vueZones();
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
    if (c.indexOf('dim_demontage') >= 0) L.push('Dim.');
    return L.join(' · ') || 'Non précisées';
  }

  // ---------- Profil d'une personne ----------
  async function profil(p) {
    var e = equipe(p.equipe_id), dirige = O.eq.filter(function (x) { return x.responsable_id === p.id; });
    var M = O.aff.filter(function (a) { return a.personne_id === p.id; }).map(function (a) { return { a: a, po: O.postes.filter(function (x) { return x.id === a.poste_id; })[0] }; }).filter(function (x) { return x.po; });
    var C = competences(p), el = document.createElement('div'); el.className = 'pr-fiche org-profil';
    el.innerHTML = '<div class="org-profil-t">' + avatar(p, true) + '<div><b>' + esc(nomP(p)) + '</b><span>' + esc(fonction(p)) + '</span></div></div>' +
      '<dl class="org-faits">' +
        '<div><dt>Profil</dt><dd>' + esc(lib(PROFILS, p.type)) + '</dd></div>' +
        '<div><dt>Équipe</dt><dd>' + (e ? '<i class="org-pt" style="background:' + couleur(e) + '"></i>' + esc(e.nom) + (e.canal ? ' · ' + esc(e.canal.replace(/^Canal\s*/i, 'radio ')) : '') : 'Aucune pour l\'instant') + '</dd></div>' +
        (p.radio ? '<div><dt>Appareil</dt><dd>' + (p.radio[0] === 'T' ? 'Talkie ' : 'Casque ') + esc(p.radio.slice(1)) + (e && e.canal ? ' · ' + esc(e.canal.replace(/^Canal\s*/i, 'canal ')) : '') + '</dd></div>' : '') +
        (dirige.length ? '<div><dt>Responsable de</dt><dd>' + dirige.map(function (x) { return esc(x.nom); }).join(', ') + '</dd></div>' : '') +
        '<div><dt>Disponibilités</dt><dd>' + ((p.creneaux || []).map(function (c) { return esc(CRENEAUX[c] || c); }).join('<br>') || 'Non précisées') + '</dd></div>' +
        '<div class="org-coord" hidden><dt>Contact</dt><dd></dd></div>' +
      '</dl>' +
      (C.length ? '<section class="pr-hist"><h3>Compétences</h3><p class="org-comp">' + C.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</p></section>' : '') +
      '<section class="pr-hist"><h3>Missions sur le festival</h3>' + (M.length ? '<ul class="op-liste">' + M.map(function (x) {
        return '<li><span><b>' + esc(x.po.nom) + '</b><small>' + (JOURS[x.po.jour] || '') + ' · ' + hm(x.po.debut) + ' à ' + hm(x.po.fin) + ' · ' + esc(lib(ESPACES, x.po.espace) || 'zone à préciser') + '</small></span></li>'; }).join('') + '</ul>'
        : '<p class="pr-vide">Aucune mission pour l\'instant. Le placement se fait dans Opérations jour J.</p>') + '</section>' +
      (ecriture() ? '<section class="pr-hist"><h3>Rattacher à une équipe</h3><div class="op-placer"><select class="org-eq-choix" aria-label="Équipe"><option value="">Aucune équipe</option>' +
        O.eq.map(function (x) { return '<option value="' + x.id + '"' + (x.id === p.equipe_id ? ' selected' : '') + '>' + esc(x.nom) + '</option>'; }).join('') +
        '</select><button type="button" class="ui-btn ui-btn-marine ui-btn-petit" data-org-eq>Enregistrer</button></div></section>' : '') +
      '<p class="org-lien"><a href="#/equipes">Ouvrir la fiche complète dans Équipes</a> · <a href="#/operations">Placer sur une mission</a></p>';
    UI.panneau.ouvrir({ titre: 'Profil', contenu: el });
    var b = el.querySelector('[data-org-eq]');
    if (b) b.addEventListener('click', async function () {
      b.disabled = true; var v = el.querySelector('.org-eq-choix').value || null;
      var r = await api.client.from('personnes').update({ equipe_id: v }).eq('id', p.id).select('id');
      if (r.error || !(r.data || []).length) { b.disabled = false; return toast('Enregistrement refusé : il faut l\'écriture sur Équipes.', 'erreur'); }
      toast('Équipe enregistrée.'); await recharger(); var n = personne(p.id); if (n) profil(n);
    });
    if (ecriture()) {   // coordonnées : seulement avec l'écriture, la base refuse sinon
      var c = await api.client.from('personnes_coordonnees').select('telephone,email').eq('personne_id', p.id).maybeSingle();
      var d = el.querySelector('.org-coord');
      if (d && !c.error && c.data && (c.data.telephone || c.data.email)) {
        d.querySelector('dd').innerHTML = [c.data.telephone ? '<a href="tel:' + esc(String(c.data.telephone).replace(/\s/g, '')) + '">' + esc(c.data.telephone) + '</a>' : '',
          c.data.email ? '<a href="mailto:' + esc(c.data.email) + '">' + esc(c.data.email) + '</a>' : ''].filter(Boolean).join('<br>');
        d.hidden = false;
      }
    }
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
    document.getElementById('vue').innerHTML = '<div id="org-vue" class="pr-vue org-vue"></div>';
    var z = document.getElementById('org-vue');
    if (O.pers) rendre(); else if (UI && UI.squelette) UI.squelette(z, 5);
    try { await lire(); } catch (e) {
      if (UI && UI.erreurBloc) UI.erreurBloc(z, { texte: 'Impossible de lire l\'organigramme.', reessayer: function () { ouvrir(reste, ctx); } }); return;
    }
    largeur = colonnes();
    if (O.ouverte) rendre();
  }
  window.QG_ORGANIGRAMME = { ouvrir: ouvrir, quitter: function () { O.ouverte = false; },
    reinitialiser: function () { O.ouverte = false; O.pers = null; O.eq = []; O.postes = []; O.aff = []; O.q = ''; O.profil = ''; O.vue = 'equipes'; O.ouvertes = {}; } };
})();
