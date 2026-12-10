// FLORE 2027 · QG · Emplacements du plan (table emplacements, migration qg_emplacements)
// Une seule logique pour trois écrans : la vue « Emplacements » de l'onglet Plan, le bloc de la fiche exposant
// et ImplantCAD (noms sur les stands, bouton « Mettre à jour les emplacements »).
// Lecture : rubrique plan ou exposants. Écriture : plan ou exposants en écriture. La base décide (RLS) ;
// attribuer un emplacement met à jour exposants.numero_emplacement par la base.
(function () {
  'use strict';

  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var $ = function (s) { return document.querySelector(s); };

  var STATUTS = { libre: 'Libre', option: 'En option', attribue: 'Attribué', reserve: 'Réservé', retire: 'Retiré' };
  var TYPES = { exposant: 'Exposant', partenaire: 'Partenaire', activation: 'Activation', loge: 'Loge', bar: 'Bar', autre: 'Autre' };
  var HALLS = { A: 'Hall A', B: 'Hall B', C: 'Hall C', auditorium: 'Auditorium', exterieur: 'Extérieur', autre: 'Autre' };
  var CHAMPS = 'id,num,hall,type,libelle,largeur,profondeur,surface,phase,eau,kw,x,y,rotation,indice,exposant_id,statut,note,maj_le,maj_par';
  var NUM_OK = /^[A-Z0-9][A-Z0-9-]{0,29}$/;

  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function a(rubrique, niveau) {
    var m = moi();
    return m.admin || (m.acces || []).some(function (x) { return x.rubrique === rubrique && !x.cible && (niveau !== 'ecriture' || x.niveau === 'ecriture'); });
  }
  function droits() {
    var m = moi(), expo = m.admin || (m.acces || []).some(function (x) { return x.rubrique === 'exposants'; });
    return { lecture: a('plan') || expo, ecriture: a('plan', 'ecriture') || a('exposants', 'ecriture'), noms: expo };
  }
  function nombre(v) { return v === null || v === undefined || v === '' ? null : Number(v); }
  function fmt(v, d) { v = nombre(v); return v === null ? '' : v.toLocaleString('fr-FR', { maximumFractionDigits: d == null ? 2 : d }); }

  // ================================================================== Données et temps réel
  var lignes = [], noms = {}, ecouteurs = [], canal = null, enDirect = false, minuteur = null;
  async function lire() {
    var r = await api.client.from('emplacements').select(CHAMPS).order('num');
    if (r.error) throw r.error;
    lignes = r.data || [];
    return lignes;
  }
  async function lireNoms() {
    if (!droits().noms) { noms = {}; return noms; }
    var r = await api.client.from('exposants').select('id,nom_affiche,raison_sociale,slug,espace').order('nom_affiche');
    if (r.error) throw r.error;
    var m = {};
    (r.data || []).forEach(function (x) { m[x.id] = { nom: x.nom_affiche || x.raison_sociale || x.slug, espace: x.espace }; });
    noms = m;
    return m;
  }
  function nomDe(id) { return id && noms[id] ? noms[id].nom : ''; }
  function prevenir() {
    clearTimeout(minuteur);
    minuteur = setTimeout(async function () {
      try {
        await lire();
        if (lignes.some(function (l) { return l.exposant_id && !noms[l.exposant_id]; })) await lireNoms();
      } catch (e) { return; }
      ecouteurs.slice().forEach(function (f) { try { f(lignes); } catch (er) { /* écran fermé */ } });
    }, 150);
  }
  function ecouter(fn) {
    ecouteurs.push(fn);
    if (!canal && api && api.client) {
      try {
        canal = api.client.channel('flore-emplacements-' + Math.random().toString(36).slice(2, 10))
          .on('postgres_changes', { event: '*', schema: 'public', table: 'emplacements' }, prevenir)
          .subscribe(function (etat) { enDirect = etat === 'SUBSCRIBED'; });
      } catch (e) { canal = null; }
    }
    return function () { ecouteurs = ecouteurs.filter(function (x) { return x !== fn; }); };
  }
  // Filet si le temps réel est coupé, et au retour sur l'onglet
  setInterval(function () { if (ecouteurs.length && !enDirect && document.visibilityState === 'visible') prevenir(); }, 15000);
  document.addEventListener('visibilitychange', function () { if (ecouteurs.length && document.visibilityState === 'visible') prevenir(); });

  async function modifier(id, champs) {
    var r = await api.client.from('emplacements').update(champs).eq('id', id).select('id');
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) throw new Error('Modification refusée : accès en lecture seule.');
    prevenir();
  }
  function erreurTexte(e) {
    var m = (e && e.message) || '';
    if (/row-level security|permission|lecture seule/i.test(m) || (e && e.code === '42501')) return 'Modification refusée : accès en lecture seule.';
    if (/fetch|network|load failed/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau et réessayez.';
    return 'Enregistrement impossible pour l\'instant.';
  }

  // ================================================================== Du plan ImplantCAD aux emplacements
  // Mêmes règles que l'import de l'indice H (vérifiées sur les 101 emplacements) :
  // un numéro par stand (« num ») ; plusieurs modules du même numéro (bars) = un emplacement à leur emprise ;
  // une zone nommée de la couche stands = une activation (numéro tiré de son nom).
  function arrondi(v) { return v === null || v === undefined ? null : Math.round(v * 100 + 1e-9) / 100; }
  function ecrit(v) { return String(Math.round(v * 100) / 100).replace('.', ','); }
  function deriver(objets) {
    var halls = {};
    (objets || []).forEach(function (o) { if (o && o.layer === 'salle' && /^hall[ABC]$/.test(o.id || '')) halls[o.id.slice(-1)] = o; });
    function hallDe(cx, cy, num) {
      var m = /^([ABC])-/.exec(num || '');
      if (m) return m[1];
      for (var k in halls) { var h = halls[k]; if (cx >= h.x && cx <= h.x + h.w && cy >= h.y && cy <= h.y + h.h) return k; }
      return 'autre';
    }
    var groupes = {}, ordre = [];
    (objets || []).forEach(function (o) {
      if (!o || o.layer !== 'stands' || o.ref) return;
      var num = null;
      if (o.type === 'rect' && o.num) num = String(o.num).trim().toUpperCase();
      else if (o.type === 'zone' && o.label && (o.pts || []).length >= 3) {
        var xs = o.pts.map(function (p) { return p[0]; }), ys = o.pts.map(function (p) { return p[1]; });
        var base = String(o.label).split('·')[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20);
        var h = hallDe((Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2, (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2, null);
        num = (/^[ABC]$/.test(h) ? h + '-' : '') + base;
      }
      if (!num) return;
      if (!groupes[num]) { groupes[num] = []; ordre.push(num); }
      groupes[num].push(o);
    });
    var res = {};
    ordre.forEach(function (num) {
      var l = groupes[num], o = l[0], e;
      if (o.type === 'zone') {
        var xs = o.pts.map(function (p) { return p[0]; }), ys = o.pts.map(function (p) { return p[1]; }), p = o.pts, aire = 0;
        for (var i = 0; i < p.length; i++) { var j = (i + 1) % p.length; aire += p[i][0] * p[j][1] - p[j][0] * p[i][1]; }
        var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
        e = { type: 'activation', x: x0, y: y0, largeur: Math.max.apply(null, xs) - x0, profondeur: Math.max.apply(null, ys) - y0, surface: Math.abs(aire) / 2, rotation: 0, kw: null, eau: false, phase: null, libelle: o.label };
      } else {
        var x, y, w, h, rot;
        if (l.length === 1) { x = o.x; y = o.y; w = o.w; h = o.h; rot = o.rot || 0; }
        else {
          x = Math.min.apply(null, l.map(function (q) { return q.x; })); y = Math.min.apply(null, l.map(function (q) { return q.y; }));
          w = Math.max.apply(null, l.map(function (q) { return q.x + q.w; })) - x; h = Math.max.apply(null, l.map(function (q) { return q.y + q.h; })) - y; rot = 0;
        }
        var lab = String(o.label || '').trim(), sub = String(o.sub || '').trim(), ph = /^P(\d)\b/.exec(lab);
        var type = /-BAR$/.test(num) ? 'bar' : /-L\d+$/.test(num) ? 'loge' : (/-P\d+$/.test(num) || o.partner) ? 'partenaire' : 'exposant';
        var libelle = type === 'bar' ? 'Bar hall ' + hallDe(0, 0, num) + ' (' + l.length + ' modules ' + ecrit(o.w) + ' × ' + ecrit(o.h) + ')'
          : (ph || !lab) ? (sub || null) : (sub && type === 'partenaire') ? lab + ' · ' + sub : lab;
        var kw = l.reduce(function (t, q) { return t + (Number(q.kw) || 0); }, 0);
        e = { type: type, x: x, y: y, largeur: w, profondeur: h, surface: l.reduce(function (t, q) { return t + q.w * q.h; }, 0), rotation: rot,
          kw: kw || null, eau: l.some(function (q) { return !!q.eau; }) || /\beau\b/i.test(lab), phase: ph ? 'P' + ph[1] : null, libelle: libelle };
      }
      e.hall = hallDe(e.x + e.largeur / 2, e.y + e.profondeur / 2, num);
      ['x', 'y', 'largeur', 'profondeur', 'surface', 'rotation', 'kw'].forEach(function (k) { e[k] = arrondi(e[k]); });
      if (e.libelle) e.libelle = String(e.libelle).slice(0, 200);
      res[num] = e;
    });
    return res;
  }

  // Compare le plan à la table ; appliquer() n'efface jamais rien : les disparus passent en « retire »
  async function preparerReport(derives, info) {
    info = info || {};
    var actuels = await lire(), parNum = {};
    actuels.forEach(function (l) { parNum[l.num] = l; });
    var maj = [], ajouts = [], retraits = [], invalides = [], inchanges = 0;
    var ecart = function (x, y) { x = nombre(x); y = nombre(y); return (x === null) !== (y === null) || (x !== null && Math.abs(x - y) > 0.015); };
    var note = 'Ajout ImplantCAD' + (info.indice ? ' indice ' + info.indice : '') + ' du ' + new Date().toLocaleDateString('fr-FR');
    Object.keys(derives).forEach(function (num) {
      if (!NUM_OK.test(num)) { invalides.push(num); return; }
      var d = derives[num], l = parNum[num];
      if (!l) {
        ajouts.push({ num: num, hall: d.hall, type: d.type, libelle: d.libelle, largeur: d.largeur, profondeur: d.profondeur, surface: d.surface, phase: d.phase,
          eau: !!d.eau, kw: d.kw, x: d.x, y: d.y, rotation: d.rotation || 0, indice: info.indice || 'H', note: note });
        return;
      }
      var c = {};
      ['largeur', 'profondeur', 'surface', 'x', 'y', 'rotation', 'kw'].forEach(function (k) { if (ecart(l[k], d[k])) c[k] = d[k]; });
      if ((l.phase || null) !== (d.phase || null)) c.phase = d.phase || null;
      if (!!l.eau !== !!d.eau) c.eau = !!d.eau;
      if (info.indice && l.indice !== info.indice) c.indice = info.indice;
      if (l.statut === 'retire') c.statut = l.exposant_id ? 'option' : 'libre';
      if (Object.keys(c).length) maj.push({ id: l.id, num: num, champs: c }); else inchanges++;
    });
    actuels.forEach(function (l) { if (!derives[l.num] && l.statut !== 'retire') retraits.push({ id: l.id, num: l.num, exposant_id: l.exposant_id }); });
    return {
      maj: maj, ajouts: ajouts, retraits: retraits, invalides: invalides, inchanges: inchanges, total: Object.keys(derives).length,
      appliquer: async function () {
        for (var i = 0; i < maj.length; i += 10) {
          await Promise.all(maj.slice(i, i + 10).map(async function (m) {
            var r = await api.client.from('emplacements').update(m.champs).eq('id', m.id).select('id');
            if (r.error) throw r.error;
            if (!r.data || !r.data.length) throw new Error('lecture seule');
          }));
        }
        if (ajouts.length) { var r = await api.client.from('emplacements').insert(ajouts).select('id'); if (r.error) throw r.error; }
        if (retraits.length) {
          var r2 = await api.client.from('emplacements').update({ statut: 'retire' }).in('id', retraits.map(function (x) { return x.id; })).select('id');
          if (r2.error) throw r2.error;
        }
        prevenir();
        return { maj: maj.length, ajouts: ajouts.length, retraits: retraits.length };
      }
    };
  }

  // ================================================================== Vue « Emplacements » (onglet Plan)
  var filtres = { hall: '', type: '', phase: '', eau: '', statut: '', q: '' };
  var vue = { ouverte: false, desabonner: null, edition: null };
  function options(map, val, vide) {
    return (vide ? '<option value="">' + esc(vide) + '</option>' : '') + Object.keys(map).map(function (k) { return '<option value="' + esc(k) + '"' + (k === val ? ' selected' : '') + '>' + esc(map[k]) + '</option>'; }).join('');
  }
  function badge(s) {
    var cls = { libre: 'vert', option: 'manque', attribue: 'lime', reserve: 'type', retire: 'rouge' }[s] || '';
    return '<span class="tag ' + cls + '">' + esc(STATUTS[s] || s) + '</span>';
  }
  function dims(l) { return (l.largeur && l.profondeur ? fmt(l.largeur) + ' × ' + fmt(l.profondeur) + ' m' : '') + (l.surface ? ' · ' + fmt(l.surface) + ' m²' : ''); }
  function filtrees() {
    var q = filtres.q.trim().toLowerCase();
    return lignes.filter(function (l) {
      if (filtres.hall && l.hall !== filtres.hall) return false;
      if (filtres.type && l.type !== filtres.type) return false;
      if (filtres.phase && (filtres.phase === '-' ? l.phase : l.phase !== filtres.phase)) return false;
      if (filtres.eau && String(!!l.eau) !== filtres.eau) return false;
      if (filtres.statut && l.statut !== filtres.statut) return false;
      if (q && (l.num + ' ' + (l.libelle || '') + ' ' + nomDe(l.exposant_id)).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function choixExposant(sel) {
    var ids = Object.keys(noms).sort(function (x, y) { return noms[x].nom.localeCompare(noms[y].nom, 'fr'); });
    return '<option value="">Choisir une structure</option>' + ids.map(function (id) { return '<option value="' + id + '"' + (id === sel ? ' selected' : '') + '>' + esc(noms[id].nom) + '</option>'; }).join('');
  }
  function rendreVue() {
    var zone = $('#empl-vue');
    if (!zone) return;
    var D = droits(), F = filtrees();
    var compte = function (s) { return lignes.filter(function (l) { return l.statut === s; }).length; };
    var phases = {}; lignes.forEach(function (l) { if (l.phase) phases[l.phase] = l.phase; }); phases['-'] = 'Sans phase';
    var halls = {}; lignes.forEach(function (l) { halls[l.hall] = HALLS[l.hall] || l.hall; });
    var types = {}; lignes.forEach(function (l) { types[l.type] = TYPES[l.type] || l.type; });
    var focus = document.activeElement && document.activeElement.id === 'empl-q';
    zone.innerHTML =
      '<div class="compteurs">' + ['libre', 'option', 'attribue', 'reserve', 'retire'].map(function (s) {
        return '<button type="button" class="cpt' + (filtres.statut === s ? ' on' : '') + '" data-empl-cpt="' + s + '"><b>' + compte(s) + '</b><span>' + esc(STATUTS[s]) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="filtres">' +
        '<input type="search" id="empl-q" placeholder="Numéro, libellé ou structure" value="' + esc(filtres.q) + '" aria-label="Rechercher">' +
        '<select data-empl-filtre="hall" aria-label="Hall">' + options(halls, filtres.hall, 'Tous les halls') + '</select>' +
        '<select data-empl-filtre="type" aria-label="Type">' + options(types, filtres.type, 'Tous les types') + '</select>' +
        '<select data-empl-filtre="phase" aria-label="Phase">' + options(phases, filtres.phase, 'Toutes les phases') + '</select>' +
        '<select data-empl-filtre="eau" aria-label="Eau">' + options({ 'true': 'Avec eau', 'false': 'Sans eau' }, filtres.eau, 'Eau ou non') + '</select>' +
        '<select data-empl-filtre="statut" aria-label="Statut">' + options(STATUTS, filtres.statut, 'Tous les statuts') + '</select>' +
      '</div>' +
      '<p class="histo">' + F.length + ' emplacement' + (F.length > 1 ? 's' : '') + (F.length !== lignes.length ? ' sur ' + lignes.length : '') + (D.ecriture ? '' : ' · lecture seule') + (D.noms ? '' : ' · noms des structures réservés à l\'onglet Exposants') + '</p>' +
      (F.length ? '<div class="tb"><table class="qg-empl"><thead><tr><th>N°</th><th>Hall</th><th>Type</th><th>Libellé</th><th>Dimensions</th><th>Phase</th><th>Eau</th><th class="num">kW</th><th>Statut</th><th>Structure</th>' + (D.ecriture ? '<th></th>' : '') + '</tr></thead><tbody>' +
        F.map(function (l) {
          var ed = vue.edition === l.id;
          var structure = l.exposant_id ? (D.noms ? esc(nomDe(l.exposant_id) || 'Structure inconnue') : 'Attribué') : '<span class="doux">' + (l.statut === 'reserve' ? 'Réservé' : 'Libre') + '</span>';
          return '<tr data-empl="' + l.id + '"' + (l.statut === 'retire' ? ' class="qg-inactif"' : '') + '><td><b>' + esc(l.num) + '</b></td><td>' + esc(HALLS[l.hall] || l.hall) + '</td><td>' + esc(TYPES[l.type] || l.type) + '</td>' +
            '<td class="qg-empl-lib">' + esc(l.libelle || '') + '</td><td>' + esc(dims(l)) + '</td><td>' + esc(l.phase || '') + '</td><td>' + (l.eau ? 'Oui' : '') + '</td><td class="num">' + esc(fmt(l.kw)) + '</td>' +
            '<td>' + badge(l.statut) + '</td>' +
            (ed
              ? '<td colspan="2"><div class="qg-empl-edit">' +
                  (D.noms ? '<select data-empl-champ="exposant" aria-label="Structure">' + choixExposant(l.exposant_id) + '</select>' : '') +
                  '<select data-empl-champ="statut" aria-label="Statut">' + options(l.statut === 'retire' ? STATUTS : { option: 'En option', attribue: 'Attribué', reserve: 'Réservé', libre: 'Libre' }, l.statut === 'libre' && l.exposant_id ? 'option' : l.statut) + '</select>' +
                  '<button type="button" class="btn petit" data-empl-action="enregistrer">Enregistrer</button><button type="button" class="lien" data-empl-action="annuler">Annuler</button></div></td>'
              : '<td>' + structure + '</td>' + (D.ecriture ? '<td class="qg-empl-actions">' +
                  '<button type="button" class="btn sec petit" data-empl-action="editer">' + (l.exposant_id ? 'Changer' : 'Attribuer') + '</button>' +
                  (l.exposant_id ? '<button type="button" class="btn sec petit" data-empl-action="retirer">Retirer</button>' : '') + '</td>' : '')) +
            '</tr>';
        }).join('') + '</tbody></table></div>'
        : '<div class="vide">Aucun emplacement ne correspond à ces filtres.</div>');
    if (focus) { var q = $('#empl-q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  }
  async function ouvrirVue(conteneur) {
    vue.ouverte = true; vue.edition = null;
    conteneur.innerHTML = '<div class="titre-vue"><h1>Emplacements</h1><p>Plan en vigueur, mis à jour depuis ImplantCAD. Attribuer un emplacement l\'inscrit sur la fiche de la structure.</p></div><div id="empl-vue"><div class="chargement">Chargement…</div></div>';
    try { await Promise.all([lire(), lireNoms()]); }
    catch (e) { var z = $('#empl-vue'); if (z) z.innerHTML = '<div class="vide">Impossible de lire les emplacements. ' + esc(erreurTexte(e)) + '</div>'; return; }
    if (!vue.ouverte) return;
    if (vue.desabonner) vue.desabonner();
    vue.desabonner = ecouter(function () { if (vue.ouverte && !vue.edition) rendreVue(); });
    rendreVue();
  }
  function fermerVue() { vue.ouverte = false; vue.edition = null; if (vue.desabonner) { vue.desabonner(); vue.desabonner = null; } }

  document.addEventListener('input', function (ev) {
    if (ev.target.id === 'empl-q') { filtres.q = ev.target.value; rendreVue(); }
  });
  document.addEventListener('change', function (ev) {
    var f = ev.target.getAttribute && ev.target.getAttribute('data-empl-filtre');
    if (f) { filtres[f] = ev.target.value; rendreVue(); }
  });
  document.addEventListener('click', async function (ev) {
    var c = ev.target.closest('[data-empl-cpt]');
    if (c) { var s = c.getAttribute('data-empl-cpt'); filtres.statut = filtres.statut === s ? '' : s; rendreVue(); return; }
    var b = ev.target.closest('[data-empl-action]');
    if (!b || !b.closest('#empl-vue')) return;
    var tr = b.closest('tr[data-empl]'), id = tr && tr.getAttribute('data-empl'), act = b.getAttribute('data-empl-action');
    if (act === 'editer') { vue.edition = id; rendreVue(); return; }
    if (act === 'annuler') { vue.edition = null; rendreVue(); return; }
    b.disabled = true;
    try {
      if (act === 'retirer') { await modifier(id, { exposant_id: null, statut: 'libre' }); window.QG.toast('Emplacement libéré'); }
      if (act === 'enregistrer') {
        var se = tr.querySelector('[data-empl-champ="exposant"]'), ss = tr.querySelector('[data-empl-champ="statut"]');
        var champs = { statut: ss.value };
        if (se) champs.exposant_id = se.value || null;
        if (champs.exposant_id && champs.statut === 'libre') champs.statut = 'option';
        if (se && !champs.exposant_id && (champs.statut === 'option' || champs.statut === 'attribue')) { window.QG.toast('Choisissez une structure, ou le statut Libre ou Réservé.'); b.disabled = false; return; }
        await modifier(id, champs);
        vue.edition = null;
        window.QG.toast('Emplacement enregistré');
      }
    } catch (e) { window.QG.toast(erreurTexte(e)); b.disabled = false; return; }
    await lire().catch(function () {});
    rendreVue();
  });

  // ================================================================== Bloc de la fiche exposant
  // conteneur : élément de la fiche ; exposant : { id, nom } ; quand : rappel avec la liste des numéros (pour la fiche)
  async function blocFiche(conteneur, exposant, ecriture, quand) {
    var desabonner = null;
    async function rendre() {
      if (!document.body.contains(conteneur)) { if (desabonner) desabonner(); return; }
      var siens = lignes.filter(function (l) { return l.exposant_id === exposant.id; });
      var libres = lignes.filter(function (l) { return !l.exposant_id && l.statut === 'libre'; });
      var actifs = siens.filter(function (l) { return l.statut !== 'retire'; }).map(function (l) { return l.num; }).sort();
      if (quand) quand(actifs.join(', '));
      var parHall = {};
      libres.forEach(function (l) { var k = (HALLS[l.hall] || l.hall) + ' · ' + (TYPES[l.type] || l.type); (parHall[k] = parHall[k] || []).push(l); });
      conteneur.innerHTML = (siens.length
        ? '<div class="tb"><table><tbody>' + siens.map(function (l) {
            return '<tr data-empl-f="' + l.id + '"><td><b>' + esc(l.num) + '</b></td><td>' + esc(HALLS[l.hall] || l.hall) + ' · ' + esc(TYPES[l.type] || l.type) + '</td><td>' + esc(dims(l)) + (l.eau ? ' · eau' : '') + (l.phase ? ' · ' + esc(l.phase) : '') + '</td><td>' +
              (ecriture && l.statut !== 'retire'
                ? '<select data-empl-f-statut aria-label="Statut de ' + esc(l.num) + '">' + options({ option: 'En option', attribue: 'Attribué' }, l.statut) + '</select>'
                : badge(l.statut)) + '</td>' +
              (ecriture ? '<td><button type="button" class="btn sec petit" data-empl-f-retirer>Retirer</button></td>' : '') + '</tr>';
          }).join('') + '</tbody></table></div>'
        : '<p class="histo" style="margin:0">Aucun emplacement pour l\'instant.</p>') +
        (ecriture ? (libres.length
          ? '<div class="qg-empl-choix"><select data-empl-f-choix aria-label="Emplacement libre"><option value="">Choisir un emplacement libre</option>' +
              Object.keys(parHall).sort().map(function (g) { return '<optgroup label="' + esc(g) + '">' + parHall[g].map(function (l) { return '<option value="' + l.id + '">' + esc(l.num + ' · ' + dims(l) + (l.eau ? ' · eau' : '') + (l.phase ? ' · ' + l.phase : '')) + '</option>'; }).join('') + '</optgroup>'; }).join('') +
            '</select><select data-empl-f-statut-nouveau aria-label="Statut"><option value="option">En option</option><option value="attribue">Attribué</option></select>' +
            '<button type="button" class="btn petit" data-empl-f-attribuer>Attribuer</button></div>'
          : '<p class="histo" style="margin:8px 0 0">Plus aucun emplacement libre.</p>') : '');
    }
    conteneur.addEventListener('click', async function (ev) {
      var t = ev.target;
      try {
        if (t.closest('[data-empl-f-retirer]')) { t.disabled = true; await modifier(t.closest('tr').getAttribute('data-empl-f'), { exposant_id: null, statut: 'libre' }); window.QG.toast('Emplacement libéré'); }
        else if (t.closest('[data-empl-f-attribuer]')) {
          var id = conteneur.querySelector('[data-empl-f-choix]').value;
          if (!id) { window.QG.toast('Choisissez d\'abord un emplacement.'); return; }
          t.disabled = true;
          await modifier(id, { exposant_id: exposant.id, statut: conteneur.querySelector('[data-empl-f-statut-nouveau]').value });
          window.QG.toast('Emplacement attribué');
        } else return;
        await lire(); rendre();
      } catch (e) { window.QG.toast(erreurTexte(e)); t.disabled = false; }
    });
    conteneur.addEventListener('change', async function (ev) {
      if (!ev.target.matches('[data-empl-f-statut]')) return;
      try { await modifier(ev.target.closest('tr').getAttribute('data-empl-f'), { statut: ev.target.value }); window.QG.toast('Statut enregistré'); await lire(); rendre(); }
      catch (e) { window.QG.toast(erreurTexte(e)); }
    });
    conteneur.innerHTML = '<div class="chargement">Chargement…</div>';
    try { await lire(); } catch (e) { conteneur.innerHTML = '<p class="histo">Emplacements indisponibles pour l\'instant.</p>'; return; }
    desabonner = ecouter(function () { rendre(); });
    rendre();
  }

  // ================================================================== Pour les outils (ImplantCAD), par la couche de compatibilité
  function pourOutil() {
    var D = droits();
    if (!D.lecture) return null;
    return {
      droits: function () { return { lecture: D.lecture, ecriture: D.ecriture, noms: D.noms }; },
      lire: function () { return lire().then(function (l) { return JSON.parse(JSON.stringify(l)); }); },
      noms: function () { return lireNoms().then(function (m) { var r = {}; Object.keys(m).forEach(function (k) { r[k] = m[k].nom; }); return r; }); },
      ecouter: ecouter,
      deriver: deriver,
      preparerReport: preparerReport
    };
  }

  window.FLORE_EMPL = { droits: droits, lire: lire, lireNoms: lireNoms, ecouter: ecouter, modifier: modifier, deriver: deriver, preparerReport: preparerReport, blocFiche: blocFiche, pourOutil: pourOutil, STATUTS: STATUTS };
  window.QG_EMPLACEMENTS = { ouvrir: ouvrirVue, quitter: fermerVue };
})();
