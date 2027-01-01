// FLORE QG · Organigramme, vue « Postes » (26/12/2026) : où il manque du monde, et placer quelqu'un en deux gestes.
// Un clic sur une place vide montre qui convient (libre à ce moment, son envie, sans poste) ; un clic sur la personne la place.
// Dans l'autre sens, /organigramme/postes/<personne> éclaire les places qui lui vont et un seul clic suffit.
// Montée par assets/organigramme.js, tout passe par le socle commun (assets/equipe-commun.js). Aucune donnée ici.
(function () {
  'use strict';
  var Q = window.FLORE_EQUIPE, UI = window.FLORE_UI, esc = Q.esc;
  var P = { zone: null, ctx: {}, service: '', manque: false, pour: '', tous: false, stop: null, occupe: false };

  function ecriture() { return !!P.ctx.ecriture && !P.ctx.apercu; }
  function serviceNom(id) { var s = Q.SERVICES.filter(function (x) { return x.id === id; })[0]; return s ? s.nom : ''; }
  function vide(po) { return Q.libres(po); }

  function rendre() {
    var z = P.zone, M = Q.modele(); if (!z || !M) return;
    var p = P.pour && Q.personne(P.pour), n = {}, tot = 0, hors = 0;
    M.postes.forEach(function (po) { var l = vide(po); if (!l || (p && (Q.benevole(po) !== (p.type === 'benevole') || ['dispo', 'inconnu'].indexOf(Q.dispo(p, po)) < 0))) return; var s = Q.service(po); n[s] = (n[s] || 0) + l; tot += l; });
    var L = M.postes.filter(function (po) {
      if (P.service && Q.service(po) !== P.service) return false;
      if (p) { var d = Q.dispo(p, po); if (d === 'place') return true; if (!vide(po) || d === 'occupe' || Q.benevole(po) !== (p.type === 'benevole')) return false; if (d === 'hors') { hors++; return P.tous; } return true; }
      return !P.manque || !!vide(po);
    });
    var parEq = {}; L.forEach(function (po) { (parEq[po.equipe_id || ''] = parEq[po.equipe_id || ''] || []).push(po); });
    var E = M.equipes.filter(function (e) { return parEq[e.id]; }); if (parEq['']) E.push({ id: '', nom: 'Sans équipe', code: '' });
    if (p) { var envie = Q.envies(p) || {}; E = E.filter(function (e) { return envie[e.code]; }).concat(E.filter(function (e) { return !envie[e.code]; })); }   // ses envies en premier
    var sans = Q.sansPoste();
    z.innerHTML = (p ? pourQui(p) : sans.length ? '<section class="pl-sans"><h2>' + Q.pluriel(sans.length, 'personne') + ' sans poste</h2><ul>' + sans.slice(0, 12).map(function (x) { return '<li><button type="button" class="pl-qui" data-pl="pour" data-p="' + esc(x.id) + '">' + esc(Q.nom(x)) + '</button></li>'; }).join('') + '</ul></section>' : '') +
      '<div class="pl-filtres" role="group" aria-label="Moment"><button type="button" data-pl="service" data-v="" aria-pressed="' + !P.service + '">Tout' + (tot ? ' <b>' + tot + '</b>' : '') + '</button>' + Q.SERVICES.map(function (s) {
        return '<button type="button" data-pl="service" data-v="' + s.id + '" aria-pressed="' + (P.service === s.id) + '">' + esc(s.nom) + (n[s.id] ? ' <b>' + n[s.id] + '</b>' : '') + '</button>';
      }).join('') + (p ? '' : '<label class="pl-manque"><input type="checkbox" data-pl="manque"' + (P.manque ? ' checked' : '') + '> Seulement les places vides</label>' + (ecriture() && window.QG_OPERATIONS ? '<button type="button" class="ui-btn" data-pl="nouveau">Ajouter un poste</button>' : '')) + '</div>' +
      (E.length ? '<div class="pl-equipes">' + E.map(function (e) { return carteEquipe(e, parEq[e.id], p); }).join('') + '</div>' : '<p class="eq-vide">' + (p ? 'Aucune place libre ne colle avec les moments de ' + esc(p.prenom) + (P.service ? ' sur ce moment.' : '.') : 'Toutes les places de ce moment sont prises.') + '</p>') +
      (p && hors ? '<p class="pl-hors-b"><button type="button" class="ui-btn" data-pl="tous" aria-expanded="' + P.tous + '">' + (P.tous ? 'Cacher les postes hors de ses moments' : 'Voir aussi ' + Q.pluriel(hors, 'poste') + ' hors de ses moments') + '</button></p>' : '');
  }
  function pourQui(p) {
    var D = Q.dispos(p), L = Q.postesDe(p), mots = (p.missions || []).map(function (m) { return Q.MISSIONS[m] || m; }).join(', '), suivante = L.length && Q.sansPoste().filter(function (x) { return x.id !== p.id; })[0];
    return '<section class="pl-pour" aria-live="polite"><p>' + (L.length ? '<b>' + esc(Q.nom(p)) + '</b> : ' + esc(L.map(function (x) { return x.po.nom + ', ' + Q.quand(x.po); }).join(', puis '))
      : '<b>Où placer ' + esc(Q.nom(p)) + ' ?</b> ' + esc([mots ? 'Envie : ' + mots : '', D.length ? '' : 'Ses disponibilités ne sont pas connues'].filter(Boolean).join('. '))) + '</p><div>' +
      (suivante ? '<button type="button" class="ui-btn ui-btn-principal" data-pl="pour" data-p="' + esc(suivante.id) + '">Placer aussi ' + esc(suivante.prenom) + '</button>' : '') + '<button type="button" class="ui-btn" data-pl="fini">Terminé</button></div></section>';
  }
  function carteEquipe(e, L, p) {
    var c = Q.style(e), chef = Q.personne(e.responsable_id), n = L.reduce(function (t, po) { return t + vide(po); }, 0);
    L = L.slice().sort(function (a, b) { return Q.plage(a)[0] - Q.plage(b)[0] || String(a.nom).localeCompare(String(b.nom), 'fr'); });
    return '<section class="pl-eq"><header style="--c:' + c.couleur + ';--e:' + c.encre + '"><h2>' + esc(e.nom) + '</h2>' + (chef ? '<button type="button" data-pl="fiche" data-p="' + esc(chef.id) + '">' + esc(Q.nom(chef)) + '</button>' : e.id ? '<span class="pl-chef-non">Personne ne dirige cette équipe</span>' : '') + (n && !p ? '<b class="pl-trou">' + n + ' à trouver</b>' : '') + '</header><ul>' +
      L.map(function (po) { return lignePoste(po, p); }).join('') + '</ul></section>';
  }
  function lignePoste(po, p) {
    var T = Q.tenus(po), l = vide(po), d = p ? Q.dispo(p, po) : '', E = p ? Q.envies(p) : {}, e = Q.equipe(po.equipe_id);
    var note = !p ? '' : d === 'place' ? 'Y est déjà' : d === 'hors' ? 'Pas libre à ce moment' : (e && E[e.code] ? 'Son envie' : '');
    return '<li class="pl-poste' + (p ? ' pl-d-' + d : '') + '"><div class="pl-p-t"><button type="button" data-pl="choisir" data-po="' + esc(po.id) + '">' + esc(po.nom) + '</button><small>' + (Q.benevole(po) ? '' : '<i>' + (po.pour === 'pro' ? 'Prestataire' : 'Équipe permanente') + '</i> ') + esc(Q.quand(po)) + (po.lieu ? '<br>' + esc(po.lieu) : '') + '</small>' + (Q.tropLong(po) ? '<strong>' + Math.round(Q.duree(po) / 60) + ' h de suite, trop pour une personne</strong>' : '') + '</div>' +
      '<ul class="pl-places" aria-label="Places de ' + esc(po.nom) + '">' + T.map(function (a) {
        var q = Q.personne(a.personne_id);
        return '<li><button type="button" class="pl-place" data-pl="fiche" data-p="' + esc(q.id) + '"' + (a.arrive_le ? ' data-la' : '') + '>' + esc(q.prenom) + '</button></li>';
      }).join('') + (l && !p && ecriture() ? '<li><button type="button" class="pl-place pl-libre" data-pl="choisir" data-po="' + esc(po.id) + '">' + (l > 1 ? l + ' places à prendre' : 'Place à prendre') + '</button></li>' : l && !p ? '<li><span class="pl-place pl-libre">' + (l > 1 ? l + ' places vides' : 'Place vide') + '</span></li>' : '') +
      (p && l && ecriture() && d !== 'place' ? '<li><button type="button" class="ui-btn' + (d === 'dispo' ? ' ui-btn-principal' : '') + '" data-pl="mettre" data-po="' + esc(po.id) + '">Placer ici</button></li>' : '') + '</ul>' + (note ? '<em>' + note + '</em>' : '') + '</li>';
  }

  // Une place vide : qui convient ? Le meilleur choix est en haut, avec sa raison.
  function choisir(poId) {
    var po = Q.poste(poId); if (!po) return;
    var T = Q.tenus(po), L = Q.pourPoste(po), oui = L.filter(function (x) { return x.d === 'dispo'; }), nsp = L.filter(function (x) { return x.d === 'inconnu'; });
    var lig = function (x) {
      var r = [x.sans ? 'sans poste' : 'déjà ' + Q.pluriel(Q.postesDe(x.p).length, 'poste') + (x.trop && !Q.tropLong(po) ? ', ferait ' + x.heures + ' h dans la journée' : ''), x.voulu ? 'c’est son envie' : ''].filter(Boolean).join(', ');
      return '<li><span><b>' + esc(Q.nom(x.p)) + '</b><small>' + esc(r.charAt(0).toUpperCase() + r.slice(1)) + '</small></span><button type="button" class="ui-btn" data-ch="' + esc(x.p.id) + '">Placer</button></li>';
    };
    var corps = UI.panneau.ouvrir({ titre: po.nom, contenu: '<div class="pl-choix"><p>' + esc(Q.quand(po)) + (po.lieu ? '<br>' + esc(po.lieu) : '') + '</p>' +
      (po.mission ? '<p>' + esc(po.mission) + '</p>' : '') +
      (Q.tropLong(po) && ecriture() ? '<div class="pl-long"><p><b>' + Math.round(Q.duree(po) / 60) + ' heures de suite, c’est trop.</b> ' + (po.jour === 'samedi' ? 'Le samedi, un bénévole fait' : 'Ce jour-là, un bénévole fait') + ' ' + Q.maxJour(po) / 60 + ' heures au plus. Coupe ce poste en deux, ou resserre ses heures plus bas.</p><button type="button" class="ui-btn ui-btn-principal" data-couper>Couper en deux</button></div>' : '') +
      (T.length ? '<h3>Y sera</h3><ul class="eq-fiche-postes">' + T.map(function (a) { return '<li><span><b>' + esc(Q.nom(Q.personne(a.personne_id))) + '</b>' + (a.arrive_le ? '<small>Sur place depuis ' + Q.heureDe(a.arrive_le) + '</small>' : '') + '</span><button type="button" class="ui-btn" data-voir="' + esc(a.personne_id) + '">Voir</button></li>'; }).join('') + '</ul>' : '') +
      (!vide(po) || !ecriture() ? '' : '<h2>' + Q.pluriel(vide(po), 'place') + ' à prendre</h2>' + (oui.length ? '<h3>Libre à ce moment</h3><ul class="eq-fiche-postes">' + oui.slice(0, 12).map(lig).join('') + '</ul>' : '<p class="eq-vide">Personne de l’équipe n’est libre à ce moment.</p><p><a class="ui-btn ui-btn-principal" href="#/benevoles/recruter">Recruter pour ce poste</a></p>') +
      (nsp.length ? '<h3>Disponibilités pas encore données</h3><ul class="eq-fiche-postes">' + nsp.slice(0, 8).map(lig).join('') + '</ul>' : '')) +
      (ecriture() && window.QG_OPERATIONS ? '<p class="eq-fiche-plus"><button type="button" class="eq-lien" data-modifier>Changer l’heure, le lieu ou le nombre de places</button></p>' : '') + '</div>' });
    var z = corps.querySelector('.pl-choix');
    z.addEventListener('click', async function (ev) {
      if (ev.target.closest('a')) return UI.panneau.fermer();
      var v = ev.target.closest('[data-voir]'); if (v) return Q.fiche(v.dataset.voir);
      if (ev.target.closest('[data-modifier]')) return window.QG_OPERATIONS.modifier(poId, P.ctx);
      var k = ev.target.closest('[data-couper]');
      if (k) { k.disabled = true; try { await Q.couper(poId); Q.toast('Deux postes au lieu d’un.'); rendre(); choisir(poId); } catch (e) { k.disabled = false; Q.toast(Q.dit(e), 'erreur'); } return; }
      var b = ev.target.closest('[data-ch]'); if (!b || P.occupe) return;
      if (await mettre(poId, b.dataset.ch, b)) { if (vide(Q.poste(poId))) choisir(poId); else UI.panneau.fermer(); }
    });
  }
  async function mettre(poId, pId, b) {
    var p = Q.personne(pId), po = Q.poste(poId);
    if (Q.dispo(p, po) === 'hors' && !(await UI.confirmer(b, { texte: p.prenom + ' n’est pas libre à ce moment.', consequence: 'Tu peux placer quand même si vous en avez parlé.', ok: 'Placer quand même' }))) return false;
    P.occupe = true; b.disabled = true;
    try {
      var r = await Q.placer(poId, pId);
      Q.toast(Q.nom(p) + ' : ' + po.nom + ', ' + Q.quand(po) + '.', 'ok', { annuler: function () { Q.retirer(r.id).then(rendre).catch(function (e) { Q.toast(Q.dit(e), 'erreur'); }); } });
      rendre(); return true;
    } catch (e) { b.disabled = false; Q.toast(Q.dit(e), 'erreur'); return false; } finally { P.occupe = false; }
  }
  function clic(ev) {
    var b = ev.target.closest('[data-pl]'); if (!b || !P.zone || !P.zone.contains(b)) return;
    var k = b.dataset.pl;
    if (k === 'service') { P.service = b.dataset.v; rendre(); }
    else if (k === 'fiche') Q.fiche(b.dataset.p);
    else if (k === 'choisir') choisir(b.dataset.po);
    else if (k === 'pour') Q.aller('/organigramme/postes/' + b.dataset.p);
    else if (k === 'nouveau') window.QG_OPERATIONS.modifier(null, P.ctx);
    else if (k === 'fini') Q.aller('/organigramme');
    else if (k === 'tous') { P.tous = !P.tous; rendre(); }
    else if (k === 'mettre' && !P.occupe) mettre(b.dataset.po, P.pour, b);
  }
  function change(ev) { if (P.zone && ev.target.dataset && ev.target.dataset.pl === 'manque') { P.manque = ev.target.checked; rendre(); } }

  // suite : '' | un des quatre moments | l'identifiant d'une personne à placer
  async function monter(zone, ctx, suite) {
    P.zone = zone; P.ctx = ctx || {}; P.pour = ''; P.manque = false; P.tous = false;
    if (Q.SERVICES.some(function (s) { return s.id === suite; })) { P.service = suite; P.manque = true; } else { P.service = ''; P.pour = suite || ''; }
    zone.addEventListener('click', clic); zone.addEventListener('change', change);
    if (!P.stop) P.stop = Q.ecouter(function () { if (P.zone && !P.occupe) rendre(); });
    if (Q.modele()) rendre(); else if (UI.squelette) UI.squelette(zone, 5);
    try { await Q.lire(); if (P.zone === zone) rendre(); }
    catch (e) { if (UI.erreurBloc) UI.erreurBloc(zone, { texte: 'Impossible de lire les postes.', reessayer: function () { monter(zone, ctx, suite); } }); }
  }
  function demonter() { P.zone = null; if (P.stop) { P.stop(); P.stop = null; } }
  window.FLORE_PLACER = { monter: monter, demonter: demonter, service: serviceNom };
})();
