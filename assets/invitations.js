// FLORE 2027 · Dashboard · Invitations et accréditations (vues natives de l'onglet Invitations)
// Décision de Morgan du 10/12/2026 : « 3 invitations + accréditations zonées ».
//   Invitations (#/invitations/liste[/<partenaire>]) : grand public, partenaire (quota du contrat, « utilisées / quota »), média.
//   Accréditations (#/invitations/accreditations) : artiste, bénévole, équipe ou prestataire, exposant ; chacune ouvre des zones
//   (table zones, dessinées dans ImplantCAD). Elles viennent toutes seules des onglets Artistes, Équipes et Exposants
//   (déclencheurs de la base) ; seules les personnes hors de ces onglets (prestataires…) s'ajoutent ici.
// Tables : invites, accreditations, accreditations_regles, zones ; fonctions invitations_partenaires() (sans montant) et
// accreditations_synchroniser(). Migration 20261211004000_invitations_accreditations de flore-exposants.
// La base décide des droits (rubrique invitations) ; l'écran ne protège rien. Aucune donnée dans ce fichier.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;

  var TYPES = [['grand_public', 'Grand public', 'Grand public'], ['partenaire', 'Partenaire', 'Partenaires'], ['media', 'Média', 'Médias']];
  var TYPE = {}; TYPES.forEach(function (t) { TYPE[t[0]] = t[1]; });
  var ACC_TYPES = [['artiste', 'Artiste', 'Artistes'], ['benevole', 'Bénévole', 'Bénévoles'], ['equipe', 'Équipe ou prestataire', 'Équipe et prestataires'], ['exposant', 'Exposant', 'Exposants']];
  var ACC_TYPE = {}; ACC_TYPES.forEach(function (t) { ACC_TYPE[t[0]] = t[1]; });
  var SOURCES = { artistes: ['Artistes', '#/artistes/lineup', 'artistes'], equipes: ['Équipes', '#/equipes', 'equipes'], exposants: ['Exposants', '#/exposants', 'exposants'], manuel: ['Ajout ici', null, null] };
  var PALIERS = { majeur: 'Majeur', officiel: 'Officiel', digital: 'Digital', media: 'Média', caution: 'Caution', institution: 'Institution', autre: 'Autre' };

  // ================================================================== Outils communs
  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(rubrique, niveau) {
    var m = moi();
    if (m.admin) return true;
    return (m.acces || []).some(function (a) { return a.rubrique === rubrique && !a.cible && (a.niveau === 'ecriture' || niveau !== 'ecriture'); });
  }
  function toast(t) { if (window.QG && window.QG.toast) window.QG.toast(t); }
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function fmt(n) { return new Intl.NumberFormat('fr-FR').format(n || 0); }
  function pl(n, un, plusieurs) { return n > 1 ? plusieurs : un; }
  function places(i) { var n = parseInt(i.places, 10); return n > 0 ? n : 1; }
  function heure(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.getHours() + 'h' + String(d.getMinutes()).padStart(2, '0'); }
  function erreur(e) {
    var m = (e && (e.message || e.error_description)) || '';
    if (/Quota atteint|Choisissez le partenaire|modifiez-la là-bas|Zone inconnue|source/i.test(m)) return m.replace(/\.$/, '') + '.';
    if (/row-level security|permission|Accès refusé|42501/i.test(m) || (e && e.code === '42501')) return 'Action refusée : vos accès ne le permettent pas.';
    if (/fetch|network|load failed/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau et réessayez.';
    return 'Enregistrement impossible pour l\'instant.';
  }
  // Base pas encore à jour (migration absente) : on le dit clairement
  function migrationAbsente(e) { return !!e && /PGRST20[25]|42703|42P01|does not exist|Could not find/i.test((e.code || '') + ' ' + (e.message || '')); }
  function csv(lignes, nom) {
    var cell = function (v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = '\'' + v; return '"' + v.replace(/"/g, '""') + '"'; };
    var txt = '﻿' + lignes.map(function (l) { return l.map(cell).join(';'); }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
    a.download = nom; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  var ICO = {
    coche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    croix: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };

  // ================================================================== Zones (partagées avec le mode accueil)
  var Z = { liste: [], par: {} };
  async function lireZones() {
    var r = await api.client.from('zones').select('code,libelle,couleur,ordre').order('ordre');
    if (r.error) throw r.error;
    Z.liste = r.data || []; Z.par = {};
    Z.liste.forEach(function (z) { Z.par[z.code] = z; });
    return Z.liste;
  }
  // Texte lisible sur la couleur d'une zone (blanc sur les couleurs sombres, encre sur les claires)
  function texteSur(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    if (!m) return '#FFFFFF';
    var c = [m[1], m[2], m[3]].map(function (x) { x = parseInt(x, 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    var L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return L > 0.2 ? '#12263D' : '#FFFFFF';
  }
  function zone(code) { return Z.par[code] || { code: code, libelle: code, couleur: '#7D8B99' }; }
  /** Puces des zones (dans l'ordre du plan). classe : '' (liste), 'plein' (couleur pleine, accueil). */
  function puces(codes, classe) {
    var L = (codes || []).slice().sort(function (a, b) { return (zone(a).ordre || 999) - (zone(b).ordre || 999); });
    if (!L.length) return '<span class="zn vide">Aucune zone</span>';
    return L.map(function (c) {
      var z = zone(c);
      return '<span class="zn' + (classe ? ' ' + classe : '') + '" style="--z:' + esc(z.couleur) + ';--zt:' + texteSur(z.couleur) + '"><i></i>' + esc(z.libelle) + '</span>';
    }).join('');
  }
  window.FLORE_ZONES = { lire: lireZones, puces: puces, zone: zone, liste: function () { return Z.liste; }, texteSur: texteSur };

  // ================================================================== Invitations
  var V = null;

  async function lireInvitations() {
    var c = api.client;
    var r = await Promise.all([
      c.from('invites').select('id,nom,structure,type,places,confirme,partenaire_id,arrives,present_le,cree_le').order('nom'),
      c.rpc('invitations_partenaires')
    ]);
    if (r[0].error) throw r[0].error;
    if (r[1].error) throw r[1].error;
    return { invites: r[0].data || [], parts: r[1].data || [] };
  }
  async function actualiserInv() {
    if (!V) return;
    var n = ++V.lecture;
    try {
      var d = await lireInvitations();
      if (!V || n !== V.lecture) return;
      V.invites = d.invites; V.parts = d.parts; V.charge = true; V.erreur = null;
    } catch (e) {
      if (!V || n !== V.lecture) return;
      V.erreur = e;
    }
    rendreInv();
  }
  function partDe(id) { return V.parts.find(function (p) { return p.id === id; }); }
  function partSlug(slug) { return V.parts.find(function (p) { return p.slug === slug; }); }
  function depuisHashInv() {
    var m = /^#\/invitations\/liste\/([a-z0-9-]+)/.exec(FLORE_ROUTE.hash());
    V.focus = m ? m[1] : null;
  }

  function kpi(lib, val, sous, classe) {
    return '<div class="iv-kpi' + (classe ? ' ' + classe : '') + '"><span class="iv-kpi-lib">' + esc(lib) + '</span><b class="chiffre">' + val + '</b>' + (sous ? '<small>' + sous + '</small>' : '') + '</div>';
  }
  function jauge(n, q) {
    if (q == null) return '';
    var p = q ? Math.min(100, Math.round(n / q * 100)) : 100;
    return '<span class="iv-jauge' + (n > q ? ' trop' : n === q ? ' plein' : '') + '"><i style="width:' + p + '%"></i></span>';
  }
  function quotaTexte(p) {
    if (p.quota == null) return '<span class="iv-q-txt"><b class="chiffre">' + fmt(p.places) + '</b> <span class="iv-pale">/ quota à renseigner</span></span>';
    return '<span class="iv-q-txt">' + (p.places > p.quota ? '<span class="tag rouge">Au-delà du quota</span> ' : p.places === p.quota ? '<span class="tag">Complet</span> ' : '') +
      '<b class="chiffre">' + fmt(p.places) + '</b><span class="chiffre"> / ' + fmt(p.quota) + '</span></span>';
  }

  function rendreInv() {
    if (!V) return;
    var z = document.getElementById('iv-vue'); if (!z) return;
    if (!V.charge) {
      z.innerHTML = V.erreur ? '<div class="vide">' + (migrationAbsente(V.erreur) ? 'La base n\'est pas encore à jour pour les trois types d\'invitation (migration invitations_accreditations à appliquer).' : 'Lecture impossible pour l\'instant. <button type="button" class="lien" data-iv="relire">Réessayer</button>') + '</div>' : '<div class="chargement">Chargement…</div>';
      return;
    }
    var garde = memoriserFocus(z);
    if (document.getElementById('iv-form')) lireBrouillon();
    depuisHashInv();
    var ecr = peut('invitations', 'ecriture');
    var par = {}; TYPES.forEach(function (t) { par[t[0]] = { places: 0, conf: 0, arr: 0, n: 0 }; });
    V.invites.forEach(function (i) { var s = par[i.type] || par.grand_public; s.places += places(i); s.conf += i.confirme ? places(i) : 0; s.arr += i.arrives || 0; s.n++; });
    var tot = V.invites.reduce(function (a, i) { return a + places(i); }, 0), arr = V.invites.reduce(function (a, i) { return a + (i.arrives || 0); }, 0);
    var quotas = V.parts.filter(function (p) { return p.quota != null; }), quotaTot = quotas.reduce(function (a, p) { return a + p.quota; }, 0);
    var aRenseigner = V.parts.filter(function (p) { return p.quota == null && p.statut === 'signe'; }).length;
    var foc = V.focus && partSlug(V.focus);

    var h = '<div class="titre-vue iv-titre"><h1>Invitations</h1><p>Grand public, partenaires, médias</p><div class="iv-titre-act">' +
        '<button type="button" class="btn sec" data-iv="csv">Exporter</button>' +
        (window.QG_ACCUEIL && window.QG_ACCUEIL.visible() ? '<a class="btn lime" href="#/invitations/accueil">Mode accueil</a>' : '') + '</div></div>' +
      '<div class="iv-kpis">' +
        kpi('Grand public', fmt(par.grand_public.places), fmt(par.grand_public.conf) + ' ' + pl(par.grand_public.conf, 'place confirmée', 'places confirmées')) +
        kpi('Partenaires', fmt(par.partenaire.places) + (quotas.length ? '<small> / ' + fmt(quotaTot) + '</small>' : ''),
          quotas.length ? 'places utilisées sur les quotas des contrats' + (aRenseigner ? ', ' + aRenseigner + ' ' + pl(aRenseigner, 'quota', 'quotas') + ' à renseigner' : '') : 'quotas des contrats à renseigner') +
        kpi('Médias', fmt(par.media.places), fmt(par.media.n) + ' ' + pl(par.media.n, 'média', 'médias')) +
        kpi('Arrivés le jour J', fmt(arr) + '<small> / ' + fmt(tot) + '</small>', 'samedi 17 avril 2027', 'jour') +
      '</div>' +
      '<div class="iv-deux">' + (ecr ? formulaire(foc) : '') + blocQuotas(foc) + '</div>' +
      blocListe(foc, ecr);
    z.innerHTML = h;
    restaurerFocus(z, garde);
  }

  function formulaire(foc) {
    var t = V.type || (foc ? 'partenaire' : 'grand_public');
    var choix = V.parts.filter(function (p) { return p.statut === 'signe' || p.quota != null; });
    var sel = V.partChoisi || (foc ? foc.id : '');
    var lib = t === 'media' ? 'Média' : t === 'partenaire' ? 'Personne invitée par le partenaire' : 'Invité par';
    return '<form class="iv-carte iv-form" id="iv-form" novalidate><h2>Ajouter une invitation</h2>' +
      '<div class="iv-seg" role="radiogroup" aria-label="Type d\'invitation">' + TYPES.map(function (x) {
        return '<button type="button" role="radio" class="iv-t-' + x[0] + '" data-iv="type" data-t="' + x[0] + '" aria-checked="' + (x[0] === t) + '">' + esc(x[1]) + '</button>';
      }).join('') + '</div>' +
      '<div class="iv-champs">' +
        '<div class="champ iv-large"><label for="iv-nom">Nom et prénom</label><input id="iv-nom" maxlength="160" autocomplete="off" value="' + esc(V.brouillon.nom || '') + '"></div>' +
        (t === 'partenaire'
          ? '<div class="champ iv-large"><label for="iv-part">Partenaire</label><select id="iv-part"><option value="">Choisir le partenaire</option>' + choix.map(function (p) {
              var plein = p.quota != null && p.places >= p.quota;
              return '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + (plein ? ' disabled' : '') + '>' + esc(p.nom) + ' · ' + fmt(p.places) + ' / ' + (p.quota == null ? 'quota à renseigner' : fmt(p.quota)) + (plein ? ' · complet' : '') + '</option>';
            }).join('') + '</select></div>'
          : '<div class="champ iv-large"><label for="iv-struct">' + esc(lib) + ' <span class="iv-pale">facultatif</span></label><input id="iv-struct" maxlength="200" autocomplete="off" value="' + esc(V.brouillon.structure || '') + '"></div>') +
        '<div class="champ"><label for="iv-places">Places</label><input id="iv-places" type="number" inputmode="numeric" min="1" max="99" value="' + esc(V.brouillon.places || 1) + '"></div>' +
        '<div class="iv-bouton"><button type="submit" class="btn lime" id="iv-ok">Ajouter</button></div>' +
      '</div><p class="iv-msg" id="iv-msg" role="alert"></p></form>';
  }

  function blocQuotas(foc) {
    var L = V.parts;
    var ecrQ = peut('partenaires', 'ecriture');
    if (!L.length) return '<section class="iv-carte iv-quotas"><h2>Quotas des partenaires</h2><p class="iv-pale">Aucun partenaire signé pour le moment.</p></section>';
    return '<section class="iv-carte iv-quotas"><h2>Quotas des partenaires <small>places utilisées / quota du contrat</small></h2>' +
      '<ul class="iv-q">' + L.map(function (p) {
        return '<li class="' + (foc && foc.id === p.id ? 'on' : '') + '"><a class="iv-q-nom" href="#/invitations/liste/' + esc(p.slug) + '">' + esc(p.nom) + '</a>' +
          '<span class="iv-q-palier">' + esc(PALIERS[p.palier] || '') + '</span>' +
          '<span class="iv-q-val">' + quotaTexte(p) + jauge(p.places, p.quota) + '</span>' +
          (ecrQ ? '<label class="iv-q-edit"><span class="sr">Quota du contrat de ' + esc(p.nom) + '</span><input type="number" min="0" max="500" inputmode="numeric" data-iv-quota="' + esc(p.id) + '" value="' + (p.quota == null ? '' : p.quota) + '" placeholder="Quota"></label>' : '') +
          '</li>';
      }).join('') + '</ul>' +
      (ecrQ ? '<p class="iv-note">Le quota vient du contrat de chaque partenaire. Au-delà, la base refuse l\'invitation.</p>' : '') + '</section>';
  }

  function visibles(foc) {
    var q = norm(V.q).trim(), mots = q ? q.split(/\s+/) : [];
    return V.invites.filter(function (i) {
      if (foc && i.partenaire_id !== foc.id) return false;
      if (!foc && V.filtre !== 'tous' && i.type !== V.filtre) return false;
      var p = i.partenaire_id && partDe(i.partenaire_id), t = norm(i.nom + ' ' + (i.structure || '') + ' ' + (p ? p.nom : ''));
      return mots.every(function (m) { return t.indexOf(m) >= 0; });
    }).sort(function (a, b) { return String(a.nom).localeCompare(String(b.nom), 'fr', { sensitivity: 'base' }); });
  }

  function blocListe(foc, ecr) {
    var n = {}; TYPES.forEach(function (t) { n[t[0]] = 0; });
    V.invites.forEach(function (i) { n[i.type] = (n[i.type] || 0) + 1; });
    var L = visibles(foc);
    var filtres = foc ? '<span class="puce on">Partenaire : ' + esc(foc.nom) + ' <a class="iv-retirer" href="#/invitations/liste" aria-label="Voir toutes les invitations">' + ICO.croix + '</a></span>'
      : [['tous', 'Toutes', V.invites.length]].concat(TYPES.map(function (t) { return [t[0], t[2], n[t[0]]]; })).map(function (f) {
          return '<button type="button" class="puce' + (V.filtre === f[0] ? ' on' : '') + '" data-iv="filtre" data-f="' + f[0] + '">' + (f[0] !== 'tous' ? '<i class="iv-pt iv-t-' + f[0] + '"></i>' : '') + esc(f[1]) + ' <span class="chiffre">' + f[2] + '</span></button>';
        }).join('');
    var corps = !L.length ? '<div class="vide">' + (!V.invites.length ? 'Aucune invitation pour le moment.' + (ecr ? ' Ajoutez la première ci-dessus.' : '') : 'Aucune invitation ne correspond.') + '</div>'
      : '<div class="tb iv-tb"><table class="iv-table"><thead><tr><th class="iv-c-ok"><span class="sr">Confirmé</span></th><th>Nom</th><th>Type</th><th>Structure ou partenaire</th><th class="num">Places</th><th class="num">Arrivés</th>' + (ecr ? '<th><span class="sr">Supprimer</span></th>' : '') + '</tr></thead><tbody>' +
        L.map(function (i) { return ligneInv(i, ecr); }).join('') + '</tbody></table></div>';
    return '<section class="iv-liste"><div class="filtres iv-filtres"><div class="puces">' + filtres + '</div>' +
      '<input type="search" id="iv-q" placeholder="Chercher un nom, une structure" value="' + esc(V.q) + '" aria-label="Rechercher"></div>' + corps + '</section>';
  }

  function ligneInv(i, ecr) {
    var p = i.partenaire_id && partDe(i.partenaire_id);
    var arr = i.arrives ? '<span class="tag vert">' + i.arrives + ' / ' + places(i) + '</span>' : '<span class="iv-pale">0</span>';
    var typeCell = i.type === 'partenaire' || !ecr ? '<span class="tag iv-tag iv-t-' + i.type + '">' + esc(TYPE[i.type] || i.type) + '</span>'
      : '<select class="iv-type-sel iv-t-' + i.type + '" data-f="type" aria-label="Type">' + TYPES.filter(function (t) { return t[0] !== 'partenaire'; }).map(function (t) {
          return '<option value="' + t[0] + '"' + (t[0] === i.type ? ' selected' : '') + '>' + t[1] + '</option>';
        }).join('') + '</select>';
    var struct = i.type === 'partenaire' ? '<a href="#/invitations/liste/' + esc(p ? p.slug : '') + '">' + esc(p ? p.nom : 'Partenaire') + '</a>'
      : ecr ? '<input class="iv-in" data-f="structure" maxlength="200" value="' + esc(i.structure || '') + '" placeholder="' + (i.type === 'media' ? 'Média' : 'Invité par') + '" aria-label="' + (i.type === 'media' ? 'Média' : 'Invité par') + '">'
      : esc(i.structure || '');
    var arme = V.armer === i.id;
    return '<tr data-id="' + esc(i.id) + '" class="' + (i.confirme ? 'ok' : '') + '">' +
      '<td class="iv-c-ok">' + (ecr ? '<button type="button" class="iv-coche" data-iv="confirme" aria-pressed="' + !!i.confirme + '" aria-label="Confirmé">' + ICO.coche + '</button>'
        : (i.confirme ? '<span class="iv-coche" aria-label="Confirmé" aria-pressed="true">' + ICO.coche + '</span>' : '')) + '</td>' +
      '<td class="iv-c-nom">' + (ecr ? '<input class="iv-in iv-in-nom" data-f="nom" maxlength="160" value="' + esc(i.nom) + '" aria-label="Nom">' : '<b>' + esc(i.nom) + '</b>') + '</td>' +
      '<td class="iv-c-type">' + typeCell + '</td>' +
      '<td class="iv-c-struct">' + struct + '</td>' +
      '<td class="num iv-c-places">' + (ecr ? '<input class="iv-in iv-in-pl" data-f="places" type="number" min="1" max="99" inputmode="numeric" value="' + places(i) + '" aria-label="Places">' : '<span class="chiffre">' + places(i) + '</span>') + '</td>' +
      '<td class="num iv-c-arr">' + arr + '</td>' +
      (ecr ? '<td class="iv-c-x"><button type="button" class="btn ' + (arme ? 'rouge' : 'sec') + ' petit" data-iv="supprimer">' + (arme ? 'Supprimer ?' : 'Supprimer') + '</button></td>' : '') + '</tr>';
  }

  // Garder la saisie en cours pendant un nouveau rendu (temps réel)
  function memoriserFocus(z) {
    var a = document.activeElement;
    if (!a || !z.contains(a)) return null;
    var tr = a.closest('tr[data-id]');
    return { id: a.id || null, tr: tr ? tr.getAttribute('data-id') : null, f: a.getAttribute('data-f'), debut: a.selectionStart, fin: a.selectionEnd, valeur: a.value };
  }
  function restaurerFocus(z, g) {
    if (!g) return;
    var el = g.id ? document.getElementById(g.id) : g.tr ? z.querySelector('tr[data-id="' + g.tr + '"] [data-f="' + g.f + '"]') : null;
    if (!el) return;
    if (g.tr && el.value !== g.valeur) el.value = g.valeur;
    el.focus({ preventScroll: true });
    try { if (g.debut != null) el.setSelectionRange(g.debut, g.fin); } catch (e) { /* champ nombre */ }
  }

  async function ajouterInv(ev) {
    ev.preventDefault();
    var t = V.type || (V.focus ? 'partenaire' : 'grand_public'), msg = document.getElementById('iv-msg');
    var nom = document.getElementById('iv-nom').value.trim();
    var nb = Math.min(99, Math.max(1, parseInt(document.getElementById('iv-places').value, 10) || 1));
    var ligne = { nom: nom, type: t, places: nb };
    if (!nom) { msg.textContent = 'Indiquez un nom.'; document.getElementById('iv-nom').focus(); return; }
    if (t === 'partenaire') {
      ligne.partenaire_id = document.getElementById('iv-part').value || null;
      if (!ligne.partenaire_id) { msg.textContent = 'Choisissez le partenaire.'; document.getElementById('iv-part').focus(); return; }
      var p = partDe(ligne.partenaire_id);
      if (p && p.quota != null && p.places + nb > p.quota) { msg.textContent = 'Quota atteint pour ' + p.nom + ' : ' + p.places + ' places sur ' + p.quota + ' déjà utilisées.'; return; }
    } else ligne.structure = (document.getElementById('iv-struct').value || '').trim() || null;
    var b = document.getElementById('iv-ok'); b.disabled = true;
    var r = await api.client.from('invites').insert(ligne).select('id');
    b.disabled = false;
    if (r.error) { msg.textContent = erreur(r.error); return; }
    V.brouillon = {}; V.partChoisi = ligne.partenaire_id || V.partChoisi;
    toast(nom + ' ajouté');
    await actualiserInv();
    var n = document.getElementById('iv-nom'); if (n) n.focus();
  }

  async function modifierInv(id, champs) {
    var i = V.invites.find(function (x) { return x.id === id; }); if (!i) return;
    var avant = Object.assign({}, i);
    Object.assign(i, champs); rendreInv();
    var r = await api.client.from('invites').update(champs).eq('id', id).select('id');
    if (r.error || !r.data || !r.data.length) {
      Object.assign(i, avant); rendreInv();
      toast(r.error ? erreur(r.error) : 'Action refusée : vos accès ne le permettent pas.');
      return;
    }
    if ('places' in champs || 'type' in champs) actualiserInv();
  }

  function clicInv(ev) {
    var t = ev.target.closest('[data-iv]'); if (!t || !V) return;
    var a = t.getAttribute('data-iv'), tr = t.closest('tr[data-id]'), id = tr && tr.getAttribute('data-id');
    if (a !== 'supprimer' && V.armer) { V.armer = null; }
    if (a === 'type') { lireBrouillon(); V.type = t.getAttribute('data-t'); rendreInv(); var n = document.getElementById('iv-nom'); if (n) n.focus(); }
    else if (a === 'filtre') { V.filtre = t.getAttribute('data-f'); rendreInv(); }
    else if (a === 'confirme') { var i = V.invites.find(function (x) { return x.id === id; }); if (i) modifierInv(id, { confirme: !i.confirme }); }
    else if (a === 'supprimer') {
      if (V.armer !== id) { V.armer = id; rendreInv(); return; }
      V.armer = null;
      api.client.from('invites').delete().eq('id', id).select('id').then(function (r) {
        if (r.error || !r.data || !r.data.length) { toast(r.error ? erreur(r.error) : 'Action refusée : vos accès ne le permettent pas.'); return; }
        toast('Invitation supprimée'); actualiserInv();
      });
    }
    else if (a === 'csv') exporterInv();
    else if (a === 'relire') { V.erreur = null; rendreInv(); actualiserInv(); }
  }
  function lireBrouillon() {
    var v = function (id) { var e = document.getElementById(id); return e ? e.value : undefined; };
    V.brouillon = { nom: v('iv-nom'), structure: v('iv-struct'), places: v('iv-places') };
    if (v('iv-part')) V.partChoisi = v('iv-part');
  }
  function changeInv(ev) {
    var t = ev.target; if (!V) return;
    if (t.hasAttribute('data-iv-quota')) {
      var id = t.getAttribute('data-iv-quota'), v = t.value === '' ? null : Math.min(500, Math.max(0, parseInt(t.value, 10) || 0));
      api.client.from('partenaires').update({ invitations_quota: v }).eq('id', id).select('id').then(function (r) {
        if (r.error || !r.data || !r.data.length) { toast(r.error ? erreur(r.error) : 'Action refusée : vos accès ne le permettent pas.'); actualiserInv(); return; }
        toast('Quota enregistré'); actualiserInv();
      });
      return;
    }
    if (t.id === 'iv-part') { V.partChoisi = t.value; return; }
    var tr = t.closest('tr[data-id]'), f = t.getAttribute('data-f'); if (!tr || !f) return;
    var id2 = tr.getAttribute('data-id'), val = t.value;
    if (f === 'nom') { val = val.trim(); if (!val) { rendreInv(); return; } }
    if (f === 'structure') val = val.trim() || null;
    if (f === 'places') val = Math.min(99, Math.max(1, parseInt(val, 10) || 1));
    var o = {}; o[f] = val; modifierInv(id2, o);
  }
  function saisieInv(ev) { if (ev.target.id === 'iv-q') { V.q = ev.target.value; rendreInv(); } }

  function exporterInv() {
    var L = [['Type', 'Nom', 'Structure ou partenaire', 'Places', 'Confirmé', 'Arrivés']].concat(V.invites.map(function (i) {
      var p = i.partenaire_id && partDe(i.partenaire_id);
      return [TYPE[i.type] || i.type, i.nom, i.type === 'partenaire' ? (p ? p.nom : '') : (i.structure || ''), places(i), i.confirme ? 'Oui' : 'Non', i.arrives || 0];
    }));
    csv(L, 'flore-2027-invitations.csv');
  }

  function ecouter(etat, tables, relire) {
    tables.forEach(function (t) {
      var ch = api.client.channel('qg-' + t + '-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: t }, function () { clearTimeout(etat.minuterie); etat.minuterie = setTimeout(relire, 300); })
        .subscribe();
      etat.canaux.push(ch);
    });
  }
  function fermerCanaux(etat) {
    clearTimeout(etat.minuterie);
    etat.canaux.forEach(function (ch) { try { api.client.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
  }
  function hashInv() { if (V && FLORE_ROUTE.hash().indexOf('#/invitations/liste') === 0) { V.type = null; rendreInv(); window.scrollTo(0, 0); } }

  async function ouvrirInv(conteneur) {
    if (V) quitterInv();
    V = { invites: [], parts: [], charge: false, erreur: null, lecture: 0, filtre: 'tous', q: '', type: null, brouillon: {}, partChoisi: '', armer: null, canaux: [], minuterie: null };
    conteneur.innerHTML = '<div class="iv" id="iv-vue"><div class="chargement">Chargement…</div></div>';
    var z = document.getElementById('iv-vue');
    z.addEventListener('click', clicInv);
    z.addEventListener('change', changeInv);
    z.addEventListener('input', saisieInv);
    z.addEventListener('submit', function (ev) { if (ev.target.id === 'iv-form') ajouterInv(ev); });
    window.addEventListener('hashchange', hashInv);
    await actualiserInv();
    if (V) ecouter(V, ['invites', 'partenaires'], actualiserInv);
  }
  function quitterInv() {
    if (!V) return;
    fermerCanaux(V); window.removeEventListener('hashchange', hashInv); V = null;
  }
  window.QG_INVITATIONS = { ouvrir: ouvrirInv, quitter: quitterInv, visible: function () { return !!api && peut('invitations', 'lecture'); } };

  // ================================================================== Accréditations
  var A = null;

  async function lireAcc() {
    var c = api.client;
    var r = await Promise.all([
      c.from('accreditations').select('id,type,nom,structure,role,zones,zones_manuelles,source,source_id,retiree_le,arrive_le,note').order('nom'),
      c.from('accreditations_regles').select('cle,libelle,zones,ordre').order('ordre'),
      lireZones()
    ]);
    if (r[0].error) throw r[0].error;
    return { acc: r[0].data || [], regles: r[1].error ? [] : (r[1].data || []) };
  }
  async function actualiserAcc() {
    if (!A) return;
    var n = ++A.lecture;
    try {
      var d = await lireAcc();
      if (!A || n !== A.lecture) return;
      A.acc = d.acc; A.regles = d.regles; A.charge = true; A.erreur = null;
    } catch (e) {
      if (!A || n !== A.lecture) return;
      A.erreur = e;
    }
    rendreAcc();
  }

  function visiblesAcc() {
    var q = norm(A.q).trim(), mots = q ? q.split(/\s+/) : [];
    return A.acc.filter(function (x) {
      if (A.retirees !== !!x.retiree_le) return false;
      if (A.filtre !== 'tous' && x.type !== A.filtre) return false;
      if (A.zone && (x.zones || []).indexOf(A.zone) < 0) return false;
      var t = norm(x.nom + ' ' + (x.structure || '') + ' ' + (x.role || ''));
      return mots.every(function (m) { return t.indexOf(m) >= 0; });
    }).sort(function (a, b) { return String(a.nom).localeCompare(String(b.nom), 'fr', { sensitivity: 'base' }); });
  }

  function rendreAcc() {
    if (!A) return;
    var z = document.getElementById('ac-vue'); if (!z) return;
    if (!A.charge) {
      z.innerHTML = A.erreur ? '<div class="vide">' + (migrationAbsente(A.erreur) ? 'La base n\'est pas encore à jour pour les accréditations (migration invitations_accreditations à appliquer).' : 'Lecture impossible pour l\'instant. <button type="button" class="lien" data-ac="relire">Réessayer</button>') + '</div>' : '<div class="chargement">Chargement…</div>';
      return;
    }
    var garde = memoriserFocus(z);
    var ecr = peut('invitations', 'ecriture');
    var actives = A.acc.filter(function (x) { return !x.retiree_le; }), ret = A.acc.length - actives.length;
    var par = {}; ACC_TYPES.forEach(function (t) { par[t[0]] = { n: 0, arr: 0 }; });
    actives.forEach(function (x) { var s = par[x.type]; if (s) { s.n++; if (x.arrive_le) s.arr++; } });
    var parZone = {}; actives.forEach(function (x) { (x.zones || []).forEach(function (c) { parZone[c] = (parZone[c] || 0) + 1; }); });
    var plan = peut('plan', 'lecture');
    var L = visiblesAcc();
    var h = '<div class="titre-vue iv-titre"><h1>Accréditations</h1><p>Artistes, bénévoles, équipe et prestataires, exposants</p><div class="iv-titre-act">' +
        (ecr ? '<button type="button" class="btn sec" data-ac="synchro" title="Recalcule depuis Artistes, Équipes et Exposants">Mettre à jour</button>' : '') +
        '<button type="button" class="btn sec" data-ac="csv">Exporter</button>' +
        (ecr ? '<button type="button" class="btn lime" data-ac="ajouter">Ajouter une accréditation</button>' : '') + '</div></div>' +
      '<div class="iv-kpis">' + ACC_TYPES.map(function (t) {
        return kpi(t[2], fmt(par[t[0]].n), par[t[0]].arr ? fmt(par[t[0]].arr) + ' ' + pl(par[t[0]].arr, 'arrivé', 'arrivés') : sourceDe(t[0]));
      }).join('') + '</div>' +
      '<section class="iv-carte ac-zones"><h2>Zones d\'accès</h2><div class="ac-zones-l">' + Z.liste.map(function (zz) {
        var on = A.zone === zz.code;
        return '<button type="button" class="ac-zone' + (on ? ' on' : '') + '" data-ac="zone" data-z="' + esc(zz.code) + '" aria-pressed="' + on + '" style="--z:' + esc(zz.couleur) + '"><i></i><span>' + esc(zz.libelle) + '</span><b class="chiffre">' + fmt(parZone[zz.code] || 0) + '</b></button>';
      }).join('') + '</div>' + (plan ? '<a class="ac-plan" href="#/plan/plan-flore">Voir les zones sur le plan</a>' : '') + '</section>' +
      '<section class="iv-liste"><div class="filtres iv-filtres"><div class="puces">' +
        [['tous', 'Toutes', actives.length]].concat(ACC_TYPES.map(function (t) { return [t[0], t[2], par[t[0]].n]; })).map(function (f) {
          return '<button type="button" class="puce' + (A.filtre === f[0] && !A.retirees ? ' on' : '') + '" data-ac="filtre" data-f="' + f[0] + '">' + esc(f[1]) + ' <span class="chiffre">' + f[2] + '</span></button>';
        }).join('') +
        (ret ? '<button type="button" class="puce' + (A.retirees ? ' on' : '') + '" data-ac="retirees">Retirées <span class="chiffre">' + ret + '</span></button>' : '') +
      '</div><input type="search" id="ac-q" placeholder="Chercher un nom, une structure, un rôle" value="' + esc(A.q) + '" aria-label="Rechercher"></div>' +
      (A.retirees ? '<p class="iv-note">Personnes qui ne sont plus dans leur onglet d\'origine mais déjà pointées le jour J : gardées pour mémoire.</p>' : '') +
      (!L.length ? '<div class="vide">' + (!A.acc.length ? 'Aucune accréditation pour le moment. Elles arrivent d\'elles-mêmes depuis les onglets Artistes, Équipes et Exposants.' : 'Aucune accréditation ne correspond.') + '</div>'
        : '<div class="tb iv-tb"><table class="iv-table ac-table"><thead><tr><th>Nom</th><th>Type</th><th>Zones</th><th>Vient de</th><th>Arrivée</th>' + (ecr ? '<th><span class="sr">Modifier</span></th>' : '') + '</tr></thead><tbody>' +
          L.map(function (x) { return ligneAcc(x, ecr); }).join('') + '</tbody></table></div>') +
      '</section>' + blocRegles(ecr);
    z.innerHTML = h;
    restaurerFocus(z, garde);
  }
  function sourceDe(type) { return type === 'artiste' ? 'depuis Artistes' : type === 'exposant' ? 'depuis Exposants' : 'depuis Équipes'; }

  function ligneAcc(x, ecr) {
    var s = SOURCES[x.source] || SOURCES.manuel;
    var lienSrc = s[1] && peut(s[2], 'lecture') ? '<a href="' + esc(x.source === 'exposants' && x.source_id ? '#/exposants/structure/' + x.source_id : s[1]) + '">' + esc(s[0]) + '</a>' : esc(s[0]);
    var detail = [x.structure, x.role].filter(Boolean).map(esc).join(' · ');
    return '<tr data-id="' + esc(x.id) + '" class="cl' + (x.retiree_le ? ' ac-retiree' : '') + '" data-ac="ouvrir">' +
      '<th scope="row" class="ac-c-nom"><b>' + esc(x.nom) + '</b>' + (detail ? '<small>' + detail + '</small>' : '') + '</th>' +
      '<td class="ac-c-type"><span class="tag iv-tag ac-t-' + x.type + '">' + esc(ACC_TYPE[x.type] || x.type) + '</span></td>' +
      '<td class="ac-c-zones"><span class="zns">' + puces(x.zones) + '</span>' + (x.zones_manuelles ? '<small class="ac-main">choisies à la main</small>' : '') + '</td>' +
      '<td class="ac-c-src">' + lienSrc + '</td>' +
      '<td class="ac-c-arr">' + (x.arrive_le ? '<span class="tag vert">Arrivé à ' + esc(heure(x.arrive_le)) + '</span>' : '<span class="iv-pale">Pas encore</span>') + '</td>' +
      (ecr ? '<td class="ac-c-x"><button type="button" class="btn sec petit" data-ac="ouvrir">' + (x.source === 'manuel' ? 'Modifier' : 'Zones') + '</button></td>' : '') + '</tr>';
  }

  function blocRegles(ecr) {
    if (!A.regles.length) return '';
    return '<details class="iv-carte ac-regles"' + (A.reglesOuvertes ? ' open' : '') + '><summary><h2>Zones par défaut</h2><small>appliquées à chaque nouvelle accréditation et tenues à jour (sauf zones choisies à la main)</small></summary>' +
      '<div class="tb"><table class="ac-regles-t"><thead><tr><th>Qui</th><th>Zones ouvertes</th></tr></thead><tbody>' + A.regles.map(function (r) {
        return '<tr data-cle="' + esc(r.cle) + '"><th scope="row">' + esc(r.libelle || r.cle) + '</th><td><div class="ac-choix">' + Z.liste.map(function (zz) {
          var on = (r.zones || []).indexOf(zz.code) >= 0;
          return ecr ? '<label class="ac-case" style="--z:' + esc(zz.couleur) + '"><input type="checkbox" data-ac-regle="' + esc(zz.code) + '"' + (on ? ' checked' : '') + '><i></i>' + esc(zz.libelle) + '</label>'
            : (on ? puces([zz.code]) : '');
        }).join('') + '</div></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="iv-note">Les zones d\'une personne réunissent toutes les règles qui la concernent : son type, son équipe et ses postes (Équipes), son statut, la zone choisie pour un accompagnant (Artistes).</p></details>';
  }

  // Fiche d'une accréditation : zones (toujours), identité (seulement pour un ajout fait ici)
  function feuilleAcc(x) {
    var nouveau = !x, ecr = peut('invitations', 'ecriture');
    x = x || { type: 'equipe', nom: '', structure: '', role: '', zones: [], source: 'manuel', note: '' };
    var manuel = x.source === 'manuel', s = SOURCES[x.source] || SOURCES.manuel;
    var zonesDef = nouveau ? regleZones('type:' + x.type) : x.zones;
    var d = document.getElementById('ac-feuille');
    d.innerHTML = '<form class="ac-form" id="ac-form" method="dialog" novalidate data-id="' + esc(x.id || '') + '">' +
      '<div class="ac-form-tete"><h2>' + (nouveau ? 'Ajouter une accréditation' : esc(x.nom)) + '</h2><button type="button" class="fermer" data-ac="fermer" aria-label="Fermer">×</button></div>' +
      (manuel ? '<div class="form">' +
          '<div class="champ large"><label for="ac-nom">Nom et prénom</label><input id="ac-nom" maxlength="160" value="' + esc(x.nom) + '" autocomplete="off"></div>' +
          '<div class="champ"><label for="ac-type">Type</label><select id="ac-type">' + ACC_TYPES.map(function (t) { return '<option value="' + t[0] + '"' + (t[0] === x.type ? ' selected' : '') + '>' + esc(t[1]) + '</option>'; }).join('') + '</select></div>' +
          '<div class="champ"><label for="ac-role">Rôle</label><input id="ac-role" maxlength="120" value="' + esc(x.role || '') + '" placeholder="Prestataire son, sécurité…"></div>' +
          '<div class="champ large"><label for="ac-struct">Structure <span class="iv-pale">facultatif</span></label><input id="ac-struct" maxlength="200" value="' + esc(x.structure || '') + '"></div></div>'
        : '<p class="ac-src">' + esc([ACC_TYPE[x.type], x.structure, x.role].filter(Boolean).join(' · ')) + '<br><span class="iv-pale">Vient de l\'onglet ' + esc(s[0]) + ' : le nom et le rôle se modifient là-bas.' +
          (s[1] && peut(s[2], 'lecture') ? ' <a href="' + esc(x.source === 'exposants' && x.source_id ? '#/exposants/structure/' + x.source_id : s[1]) + '">Ouvrir ' + esc(s[0]) + '</a>' : '') + '</span></p>') +
      '<fieldset class="ac-zfs"><legend>Zones d\'accès</legend><div class="ac-choix grand">' + Z.liste.map(function (zz) {
        return '<label class="ac-case" style="--z:' + esc(zz.couleur) + '"><input type="checkbox" name="zone" value="' + esc(zz.code) + '"' + (zonesDef.indexOf(zz.code) >= 0 ? ' checked' : '') + (ecr ? '' : ' disabled') + '><i></i>' + esc(zz.libelle) + '</label>';
      }).join('') + '</div>' +
      (!manuel && x.zones_manuelles ? '<p class="ac-main-l">Zones choisies à la main. <button type="button" class="lien" data-ac="defaut">Revenir aux zones par défaut</button></p>' : '') + '</fieldset>' +
      '<div class="champ"><label for="ac-note">Note <span class="iv-pale">facultatif</span></label><input id="ac-note" maxlength="1000" value="' + esc(x.note || '') + '"></div>' +
      '<p class="iv-msg" id="ac-msg" role="alert"></p>' +
      '<div class="ac-form-actions">' +
        (!nouveau && ecr && (manuel || x.retiree_le) ? '<button type="button" class="btn rouge" data-ac="supprimer">Supprimer</button>' : '<span></span>') +
        '<div class="actions"><button type="button" class="btn sec" data-ac="fermer">Annuler</button>' + (ecr ? '<button type="submit" class="btn lime">' + (nouveau ? 'Ajouter' : 'Enregistrer') + '</button>' : '') + '</div></div></form>';
    if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
    var f = document.getElementById('ac-form');
    f.addEventListener('submit', function (ev) { ev.preventDefault(); enregistrerAcc(f, x, nouveau); });
    var ty = document.getElementById('ac-type');
    if (ty && nouveau) ty.addEventListener('change', function () {
      var def = regleZones('type:' + ty.value);
      f.querySelectorAll('input[name="zone"]').forEach(function (c) { c.checked = def.indexOf(c.value) >= 0; });
    });
    setTimeout(function () { var n = document.getElementById('ac-nom'); if (n && nouveau) n.focus(); }, 50);
  }
  function regleZones(cle) { var r = A.regles.find(function (x) { return x.cle === cle; }); return r ? r.zones.slice() : []; }
  function fermerFeuille() { var d = document.getElementById('ac-feuille'); if (d && d.open) { if (d.close) d.close(); else d.removeAttribute('open'); } }

  async function enregistrerAcc(f, x, nouveau) {
    var msg = document.getElementById('ac-msg');
    var zones = Array.prototype.filter.call(f.querySelectorAll('input[name="zone"]'), function (c) { return c.checked; }).map(function (c) { return c.value; });
    var o = { zones: zones, note: document.getElementById('ac-note').value.trim() || null };
    if (x.source === 'manuel') {
      o.nom = document.getElementById('ac-nom').value.trim();
      o.type = document.getElementById('ac-type').value;
      o.role = document.getElementById('ac-role').value.trim() || null;
      o.structure = document.getElementById('ac-struct').value.trim() || null;
      if (!o.nom) { msg.textContent = 'Indiquez un nom.'; document.getElementById('ac-nom').focus(); return; }
    } else if (zones.join() === (x.zones || []).join()) delete o.zones;
    if (!zones.length) { msg.textContent = 'Choisissez au moins une zone.'; return; }
    var r = nouveau ? await api.client.from('accreditations').insert(o).select('id')
      : await api.client.from('accreditations').update(o).eq('id', x.id).select('id');
    if (r.error || !r.data || !r.data.length) { msg.textContent = r.error ? erreur(r.error) : 'Action refusée : vos accès ne le permettent pas.'; return; }
    fermerFeuille(); toast(nouveau ? 'Accréditation ajoutée' : 'Enregistré'); actualiserAcc();
  }

  async function synchro() {
    var r = await api.client.rpc('accreditations_synchroniser');
    if (r.error) { toast(erreur(r.error)); return; }
    var t = { a: 0, m: 0, s: 0 };
    (r.data || []).forEach(function (x) { t.a += x.ajoutees || 0; t.m += x.modifiees || 0; t.s += (x.supprimees || 0) + (x.retirees || 0); });
    toast(!t.a && !t.m && !t.s ? 'Déjà à jour' : 'À jour : ' + [t.a ? t.a + ' ' + pl(t.a, 'ajoutée', 'ajoutées') : '', t.m ? t.m + ' ' + pl(t.m, 'modifiée', 'modifiées') : '', t.s ? t.s + ' ' + pl(t.s, 'retirée', 'retirées') : ''].filter(Boolean).join(', '));
    actualiserAcc();
  }

  function exporterAcc() {
    var L = [['Type', 'Nom', 'Structure', 'Rôle', 'Zones', 'Vient de', 'Arrivée']].concat(A.acc.filter(function (x) { return !x.retiree_le; }).map(function (x) {
      return [ACC_TYPE[x.type] || x.type, x.nom, x.structure || '', x.role || '', (x.zones || []).map(function (c) { return zone(c).libelle; }).join(', '), (SOURCES[x.source] || SOURCES.manuel)[0], x.arrive_le ? heure(x.arrive_le) : ''];
    }));
    csv(L, 'flore-2027-accreditations.csv');
  }

  function clicAcc(ev) {
    if (!A) return;
    var t = ev.target.closest('[data-ac]'); if (!t) return;
    if (ev.target.closest('a')) return;
    var a = t.getAttribute('data-ac'), tr = t.closest('tr[data-id]'), id = tr && tr.getAttribute('data-id');
    var x = id && A.acc.find(function (y) { return y.id === id; });
    if (a === 'ouvrir' && x) feuilleAcc(x);
    else if (a === 'ajouter') feuilleAcc(null);
    else if (a === 'filtre') { A.filtre = t.getAttribute('data-f'); A.retirees = false; rendreAcc(); }
    else if (a === 'retirees') { A.retirees = !A.retirees; A.filtre = 'tous'; rendreAcc(); }
    else if (a === 'zone') { var c = t.getAttribute('data-z'); A.zone = A.zone === c ? null : c; rendreAcc(); }
    else if (a === 'synchro') { t.disabled = true; synchro().then(function () { t.disabled = false; }); }
    else if (a === 'csv') exporterAcc();
    else if (a === 'relire') { A.erreur = null; rendreAcc(); actualiserAcc(); }
  }
  function clicFeuille(ev) {
    var d = ev.currentTarget;
    if (ev.target === d) { fermerFeuille(); return; }
    var t = ev.target.closest('[data-ac]'); if (!t) return;
    var a = t.getAttribute('data-ac'), f = document.getElementById('ac-form'), id = f && f.getAttribute('data-id');
    if (a === 'fermer') fermerFeuille();
    else if (a === 'defaut') {
      api.client.from('accreditations').update({ zones_manuelles: false }).eq('id', id).select('id').then(function (r) {
        if (r.error || !r.data || !r.data.length) { document.getElementById('ac-msg').textContent = r.error ? erreur(r.error) : 'Action refusée.'; return; }
        fermerFeuille(); toast('Zones par défaut rétablies'); actualiserAcc();
      });
    } else if (a === 'supprimer') {
      if (t.getAttribute('data-arme') !== '1') { t.setAttribute('data-arme', '1'); t.textContent = 'Supprimer définitivement ?'; return; }
      api.client.from('accreditations').delete().eq('id', id).select('id').then(function (r) {
        if (r.error || !r.data || !r.data.length) { document.getElementById('ac-msg').textContent = r.error ? erreur(r.error) : 'Action refusée.'; return; }
        fermerFeuille(); toast('Accréditation supprimée'); actualiserAcc();
      });
    }
  }
  function changeAcc(ev) {
    var t = ev.target; if (!A) return;
    if (t.hasAttribute('data-ac-regle')) {
      var tr = t.closest('tr[data-cle]'), cle = tr.getAttribute('data-cle');
      var zones = Array.prototype.filter.call(tr.querySelectorAll('[data-ac-regle]'), function (c) { return c.checked; }).map(function (c) { return c.getAttribute('data-ac-regle'); });
      A.reglesOuvertes = true;
      api.client.from('accreditations_regles').update({ zones: zones }).eq('cle', cle).select('cle').then(function (r) {
        if (r.error || !r.data || !r.data.length) { toast(r.error ? erreur(r.error) : 'Action refusée : vos accès ne le permettent pas.'); }
        else toast('Zones par défaut enregistrées, accréditations mises à jour');
        actualiserAcc();
      });
    }
  }
  function saisieAcc(ev) { if (ev.target.id === 'ac-q') { A.q = ev.target.value; rendreAcc(); } }

  async function ouvrirAcc(conteneur) {
    if (A) quitterAcc();
    A = { acc: [], regles: [], charge: false, erreur: null, lecture: 0, filtre: 'tous', zone: null, q: '', retirees: false, reglesOuvertes: false, canaux: [], minuterie: null };
    conteneur.innerHTML = '<div class="iv" id="ac-vue"><div class="chargement">Chargement…</div></div><dialog class="ac-feuille" id="ac-feuille"></dialog>';
    var z = document.getElementById('ac-vue');
    z.addEventListener('click', clicAcc);
    z.addEventListener('change', changeAcc);
    z.addEventListener('input', saisieAcc);
    z.addEventListener('toggle', function (ev) { if (ev.target.classList && ev.target.classList.contains('ac-regles') && A) A.reglesOuvertes = ev.target.open; }, true);
    document.getElementById('ac-feuille').addEventListener('click', clicFeuille);
    await actualiserAcc();
    if (A) ecouter(A, ['accreditations', 'accreditations_regles', 'zones'], actualiserAcc);
  }
  function quitterAcc() { if (!A) return; fermerCanaux(A); A = null; }
  window.QG_ACCREDITATIONS = { ouvrir: ouvrirAcc, quitter: quitterAcc, visible: function () { return !!api && peut('invitations', 'lecture'); } };
})();
