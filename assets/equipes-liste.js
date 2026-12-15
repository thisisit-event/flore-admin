// FLORE QG · Équipes (rubrique « equipes ») : la liste RH, très simple (demande de Morgan du 11/12/2026).
// En haut, les candidatures bénévoles à traiter (Accepter ou Refuser, aucun e-mail envoyé). En dessous, tout le monde
// rangé par catégorie : Production, Bénévoles, Comité, Asso (bureau). L'organisation (qui est dans quelle équipe, qui
// est responsable) se lit dans l'Organigramme. Lit la table commune personnes ; les coordonnées ne sont lues qu'avec
// l'écriture (la base refuse sinon). Aucune donnée dans ce fichier : la base décide des droits.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t) { if (UI && UI.toast) UI.toast(m, { type: t }); }
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

  var CATS = [['pro', 'Prestataires'], ['benevole', 'Bénévoles'], ['comite', 'Comité'], ['bureau', 'Asso (bureau)']];
  var CAT1 = { pro: 'Prestataire', benevole: 'Bénévole', comite: 'Comité', bureau: 'Asso (bureau)' };
  var CRENEAUX = { ven_installation: 'Ven. montage', sam_matin: 'Sam. matin', sam_apres_midi: 'Sam. après-midi', sam_soir: 'Sam. soir', dim_demontage: 'Dim. démontage' };
  var MISSIONS = { installation: 'Montage', accueil: 'Accueil', billetterie: 'Billetterie et contrôle', information: 'Point info', bars: 'Bars', jardin: 'Jardin des Saveurs', technique: 'Scène et technique', coulisses: 'Coulisses', logistique: 'Logistique', proprete: 'Propreté et tri', photo: 'Presse et photo', demontage: 'Démontage', indifferent: 'Peu importe' };

  // ---------- Photos de l'équipe (stockage privé « personnes », profils/<id>/…), partagées avec l'Organigramme ----------
  // Lues seulement avec l'écriture de la rubrique (la base refuse sinon) : sans elle, les initiales restent.
  var PH = { urls: {}, lu: 0 };
  async function chargerPhotos(ecr, force) {
    if (!ecr || !api || !api.client) return;
    if (!force && Date.now() - PH.lu < 50 * 60 * 1000) return;
    var r = await api.client.from('personnes_profils').select('personne_id,photo_path').not('photo_path', 'is', null).limit(5000);
    if (r.error || !r.data || !r.data.length) { PH.urls = {}; PH.lu = Date.now(); return; }
    var s = await api.client.storage.from('personnes').createSignedUrls(r.data.map(function (x) { return x.photo_path; }), 3600);
    var u = {}; (s.data || []).forEach(function (x, i) { if (x && x.signedUrl) u[r.data[i].personne_id] = x.signedUrl; });
    PH.urls = u; PH.lu = Date.now();
  }
  function initiales(p) { return ((p.prenom || '').trim().charAt(0) + (p.nom || '').trim().charAt(0)).toUpperCase() || '?'; }
  function avatarHtml(p, classe) {
    var u = PH.urls[p.id];
    return u ? '<img class="' + classe + ' eq-photo" src="' + esc(u) + '" alt="" loading="lazy">' : '<span class="' + classe + '" aria-hidden="true">' + esc(initiales(p)) + '</span>';
  }
  window.FLORE_EQ_PHOTOS = { charger: chargerPhotos, url: function (id) { return PH.urls[id] || ''; }, avatar: avatarHtml };

  var E = { ouverte: false, ctx: null, cat: '', q: '', pers: [], eq: [], coord: {}, ouvertes: false, desab: null, zone: null };
  function ecriture() { return !!(E.ctx && E.ctx.ecriture); }
  function nomP(p) { return [p.prenom, p.nom].filter(Boolean).join(' '); }
  function fonction(p) { var m = String(p.competences || '').split('·')[0].trim(); return m && m.length <= 42 ? m : ''; }
  function equipe(id) { return E.eq.filter(function (e) { return e.id === id; })[0]; }
  function dateCourte(d) { try { return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); } catch (e) { return ''; } }

  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('personnes').select('id,prenom,nom,type,statut,statut_le,equipe_id,creneaux,missions,competences,experience,majeur,source,cree_le,maj_le,radio').in('statut', ['candidat', 'en_attente', 'accepte', 'retire']).order('prenom').limit(5000),
      c.from('equipes').select('id,nom,ordre,canal').order('ordre').limit(200),
      c.from('parametres').select('benevoles_candidatures_ouvertes').maybeSingle()
    ]);
    if (r[0].error) throw r[0].error;
    E.pers = r[0].data || []; E.eq = (r[1].data || []); E.ouvertes = !!(r[2].data && r[2].data.benevoles_candidatures_ouvertes);
    E.coord = {};
    if (ecriture()) {
      var k = await c.from('personnes_coordonnees').select('personne_id,email,telephone,ville,message').limit(5000);
      (k.data || []).forEach(function (x) { E.coord[x.personne_id] = x; });
      try { await chargerPhotos(true); } catch (e) { /* initiales */ }
    }
  }

  // ---------- Candidatures ----------
  function candidature(p) {
    var k = E.coord[p.id] || {};
    var faits = [];
    if (p.missions && p.missions.length) faits.push('<div><dt>Souhaite</dt><dd>' + esc(p.missions.map(function (m) { return MISSIONS[m] || m; }).join(', ')) + '</dd></div>');
    if (p.creneaux && p.creneaux.length) faits.push('<div><dt>Disponible</dt><dd>' + esc(p.creneaux.map(function (c) { return CRENEAUX[c] || c; }).join(', ')) + '</dd></div>');
    faits.push('<div><dt>Déjà bénévole</dt><dd>' + (p.experience === true ? 'Oui' : p.experience === false ? 'Non' : 'Non précisé') + '</dd></div>');
    if (p.majeur === false) faits.push('<div><dt>Âge</dt><dd><span class="tag rouge">Mineur le jour J</span></dd></div>');
    if (k.ville) faits.push('<div><dt>Ville</dt><dd>' + esc(k.ville) + '</dd></div>');
    if (k.email || k.telephone) faits.push('<div><dt>Contact</dt><dd>' + [k.email ? '<a href="mailto:' + esc(k.email) + '">' + esc(k.email) + '</a>' : '', k.telephone ? '<a href="tel:' + esc(k.telephone) + '">' + esc(k.telephone) + '</a>' : ''].filter(Boolean).join(' · ') + '</dd></div>');
    return '<li class="eq-cand"><div class="eq-cand-t">' + avatarHtml(p, 'eq-av eq-av-benevole') + '<b>' + esc(nomP(p)) + '</b><small>Reçue le ' + esc(dateCourte(p.cree_le)) + (p.statut === 'en_attente' ? ' · mise en attente' : '') + '</small></div>' +
      '<dl class="eq-faits">' + faits.join('') + '</dl>' + (k.message ? '<p class="eq-mot">« ' + esc(k.message) + ' »</p>' : '') +
      (ecriture() ? '<div class="eq-cand-act"><button type="button" class="btn sec petit" data-eq="statut" data-id="' + esc(p.id) + '" data-v="refuse">Refuser</button>' +
        (p.statut === 'candidat' ? '<button type="button" class="btn sec petit" data-eq="statut" data-id="' + esc(p.id) + '" data-v="en_attente">Mettre en attente</button>' : '') +
        '<button type="button" class="btn lime petit" data-eq="statut" data-id="' + esc(p.id) + '" data-v="accepte">Accepter</button></div>' : '') + '</li>';
  }
  // Les candidatures se traitent à un seul endroit : l'onglet Bénévoles (13/12). Ici, un renvoi avec le nombre à traiter.
  function blocCandidatures() {
    var C = E.pers.filter(function (p) { return p.statut === 'candidat' || p.statut === 'en_attente'; });
    var etat = E.ouvertes ? '<span class="tag vert">Ouvertes</span>' : '<span class="tag">Fermées</span>';
    return '<section class="eq-bloc"><div class="eq-bloc-t"><h2>Candidatures bénévoles</h2>' + etat + '</div>' +
      '<p class="eq-vide">' + (C.length ? '<b>' + C.length + ' candidature' + (C.length > 1 ? 's' : '') + ' à traiter.</b> ' : (E.ouvertes ? 'Aucune candidature en attente. ' : 'Les candidatures du site sont fermées. ')) +
      '<a class="btn sec petit" href="/benevoles">Ouvrir l\'onglet Bénévoles</a></p></section>';
  }


  // ---------- Retirés (15/12) : « Retirer de la liste » a son retour, « Remettre dans l'équipe » ----------
  function blocRetires() {
    var R = E.pers.filter(function (p) { return p.statut === 'retire'; });
    if (!R.length || !ecriture()) return '';
    return '<details class="eq-bloc"><summary class="eq-bloc-t"><h2>Retirés de la liste</h2><span class="tag">' + R.length + '</span></summary>' +
      '<ul class="eq-cands">' + R.map(function (p) {
        return '<li class="eq-cand"><div class="eq-cand-t">' + avatarHtml(p, 'eq-av eq-av-' + esc(p.type)) + '<b>' + esc(nomP(p)) + '</b><small>' + esc(CAT1[p.type] || '') + (p.statut_le ? ' · retiré le ' + esc(dateCourte(p.statut_le)) : '') + '</small></div>' +
          '<div class="eq-cand-act"><button type="button" class="btn lime petit" data-eq="remettre" data-id="' + esc(p.id) + '">Remettre dans l\'équipe</button></div></li>';
      }).join('') + '</ul></details>';
  }

  // ---------- Talkies et casques ----------
  var RADIOS = [];
  for (var ti = 1; ti <= 12; ti++) RADIOS.push(['T' + (ti < 10 ? '0' : '') + ti, 'Talkie ' + (ti < 10 ? '0' : '') + ti]);
  for (var ci = 1; ci <= 6; ci++) RADIOS.push(['C0' + ci, 'Casque 0' + ci]);
  function radioLib(r) { var x = RADIOS.filter(function (o) { return o[0] === r; })[0]; return x ? x[1] : r; }
  function porteur(r) { return E.pers.filter(function (p) { return p.radio === r && p.statut === 'accepte'; })[0]; }
  function canalCourt(e) { return e && e.canal ? e.canal.replace(/^Canal\s*/i, 'canal ') : ''; }
  function blocRadios() {
    var carte = function (o) {
      var p = porteur(o[0]), e = p && equipe(p.equipe_id);
      return '<li class="eq-radio' + (p ? ' pris' : '') + '"><b>' + esc(o[0]) + '</b>' + (p ? '<button type="button" class="eq-radio-nom" data-eq="ouvrir" data-id="' + esc(p.id) + '">' + esc(nomP(p)) + '</button><small>' + esc([e ? e.nom : '', canalCourt(e)].filter(Boolean).join(' · ')) + '</small>' : '<small>Libre</small>') + '</li>';
    };
    var nT = RADIOS.filter(function (o) { return o[0][0] === 'T' && porteur(o[0]); }).length, nC = RADIOS.filter(function (o) { return o[0][0] === 'C' && porteur(o[0]); }).length;
    return '<section class="eq-bloc"><div class="eq-bloc-t"><h2>Talkies et casques</h2></div>' +
      '<p class="eq-aide">Un appareil par chef d\'équipe. Pour l\'attribuer, ouvrez la fiche de la personne. Le canal est celui de son équipe (Organigramme). Le mégaphone sert aux briefs bénévoles, puis à l\'entrée et à l\'évacuation. L\'équipe technique du directeur technique a ses propres moyens : son chef d\'équipe garde un talkie pour faire le lien.</p>' +
      '<h3 class="eq-cat">Talkies Motorola <small>' + nT + ' / 12 attribués</small></h3><ul class="eq-radios">' + RADIOS.filter(function (o) { return o[0][0] === 'T'; }).map(carte).join('') + '</ul>' +
      '<h3 class="eq-cat">Casques Holyland <small>' + nC + ' / 6 attribués</small></h3><ul class="eq-radios">' + RADIOS.filter(function (o) { return o[0][0] === 'C'; }).map(carte).join('') + '</ul></section>';
  }

  // ---------- Liste ----------
  function correspond(p) { return !E.q || norm(nomP(p) + ' ' + (p.competences || '') + ' ' + (CAT1[p.type] || '')).indexOf(norm(E.q)) >= 0; }
  function ligne(p) {
    var e = equipe(p.equipe_id), k = E.coord[p.id] || {};
    return '<tr data-eq="ouvrir" data-id="' + esc(p.id) + '"><th scope="row"><button type="button" class="eq-nom" data-eq="ouvrir" data-id="' + esc(p.id) + '">' + avatarHtml(p, 'eq-av eq-av-' + esc(p.type)) + '<span>' + esc(nomP(p)) + '</span>' + (p.radio ? '<span class="eq-radio-pastille" title="' + esc(radioLib(p.radio)) + '">' + esc(p.radio) + '</span>' : '') + '</button></th>' +
      '<td>' + esc(fonction(p) || '') + '</td><td>' + esc(e ? e.nom : '') + '</td>' +
      (ecriture() ? '<td class="eq-contact">' + [k.email ? '<a href="mailto:' + esc(k.email) + '">' + esc(k.email) + '</a>' : '', k.telephone ? '<a href="tel:' + esc(k.telephone) + '">' + esc(k.telephone) + '</a>' : ''].filter(Boolean).join('<br>') + '</td>' : '') + '</tr>';
  }
  function blocListe() {
    var A = E.pers.filter(function (p) { return p.statut === 'accepte'; });
    var chips = '<div class="eq-chips" role="group" aria-label="Catégorie"><button type="button" data-eq="cat" data-v=""' + (E.cat ? '' : ' aria-pressed="true"') + '>Tout le monde <b>' + A.length + '</b></button>' +
      CATS.map(function (c) { var n = A.filter(function (p) { return p.type === c[0]; }).length; return '<button type="button" data-eq="cat" data-v="' + c[0] + '"' + (E.cat === c[0] ? ' aria-pressed="true"' : '') + '>' + esc(c[1]) + ' <b>' + n + '</b></button>'; }).join('') + '</div>';
    var groupes = CATS.filter(function (c) { return !E.cat || E.cat === c[0]; }).map(function (c) {
      var L = A.filter(function (p) { return p.type === c[0] && correspond(p); });
      if (!L.length) return E.cat ? '<p class="eq-vide">Personne dans cette catégorie pour l\'instant.</p>' : '';
      return '<h3 class="eq-cat">' + esc(c[1]) + ' <small>' + L.length + '</small></h3><table class="eq-table"><thead><tr><th scope="col">Nom</th><th scope="col">Fonction</th><th scope="col">Équipe</th>' + (ecriture() ? '<th scope="col">Contact</th>' : '') + '</tr></thead><tbody>' + L.map(ligne).join('') + '</tbody></table>';
    }).join('');
    return '<section class="eq-bloc"><div class="eq-bloc-t"><h2>Tout le monde</h2>' + (ecriture() ? '<button type="button" class="btn sec petit" data-eq="ajouter">Ajouter une personne</button>' : '') + '</div>' +
      '<div class="eq-outils">' + chips + '<input type="search" class="eq-q" placeholder="Chercher un nom, une fonction" value="' + esc(E.q) + '" aria-label="Chercher"></div>' +
      (groupes || '<p class="eq-vide">Aucun résultat.</p>') + '</section>';
  }

  function rendre() {
    var z = E.zone || document.getElementById('eq-vue'); if (!z || !E.ouverte) return;
    if (E.zone) {   // dans l'Organigramme (13/12) : candidatures, espace équipe, talkies ; la liste, c'est l'Organigramme
      var cand = E.pers.filter(function (p) { return p.statut === 'candidat' || p.statut === 'en_attente'; }).length;
      z.innerHTML = '<div class="eq eq-integre">' + (cand || E.ouvertes ? blocCandidatures() : '') + (window.ESPACES ? window.ESPACES.html('benevole') : '') + blocRadios() + blocRetires() + '</div>';
      if (window.ESPACES) window.ESPACES.monter('benevole', E.ctx);
      return;
    }
    var foc = document.activeElement && document.activeElement.classList.contains('eq-q');
    z.innerHTML = '<div class="eq"><div class="titre-vue"><h1>Équipes</h1><p>La liste de tout le monde. Qui fait quoi et qui encadre qui : <a href="#/organigramme">l\'Organigramme</a>.</p></div>' +
      blocCandidatures() + (window.ESPACES ? window.ESPACES.html('benevole') : '') + blocListe() + blocRadios() + blocRetires() + '</div>';
    if (window.ESPACES) window.ESPACES.monter('benevole', E.ctx);
    if (foc) { var q = z.querySelector('.eq-q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  }

  // ---------- Fiche (ajout ou modification) ----------
  function formulaire(p) {
    var k = (p && E.coord[p.id]) || {};
    p = p || { id: '', prenom: '', nom: '', type: 'benevole', competences: '', equipe_id: null };
    var opt = function (l, v) { return l.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); };
    var blocPhoto = p.id ? '<div class="eq-fiche-photo">' + avatarHtml(p, 'eq-av eq-av-grand eq-av-' + esc(p.type)) +
      '<label class="btn sec petit eq-photo-btn">' + (PH.urls[p.id] ? 'Changer la photo' : 'Ajouter une photo') + '<input type="file" accept="image/jpeg,image/png,image/webp" data-eq-photo="' + esc(p.id) + '" hidden></label></div>' : '';
    return '<form class="eq-form" data-id="' + esc(p.id) + '">' + blocPhoto +
      '<label>Prénom<input name="prenom" required maxlength="80" value="' + esc(p.prenom) + '"></label>' +
      '<label>Nom<input name="nom" maxlength="80" value="' + esc(p.nom || '') + '"></label>' +
      '<label>Catégorie<select name="type">' + opt(CATS.map(function (c) { return [c[0], CAT1[c[0]]]; }), p.type) + '</select></label>' +
      '<label>Fonction<input name="fonction" maxlength="42" value="' + esc(fonction(p)) + '" placeholder="Ex. Responsable bar"></label>' +
      '<label>Équipe<select name="equipe"><option value="">Aucune</option>' + opt(E.eq.map(function (e) { return [e.id, e.nom]; }), p.equipe_id) + '</select></label>' +
      '<label>Talkie ou casque<select name="radio"><option value="">Aucun</option>' + ['T', 'C'].map(function (g) {
        return '<optgroup label="' + (g === 'T' ? 'Talkies Motorola' : 'Casques Holyland') + '">' + RADIOS.filter(function (o) { return o[0][0] === g; }).map(function (o) {
          var q = porteur(o[0]), autre = q && q.id !== p.id;
          return '<option value="' + o[0] + '"' + (p.radio === o[0] ? ' selected' : '') + (autre ? ' disabled' : '') + '>' + esc(o[1]) + (autre ? ' · ' + esc(nomP(q)) : '') + '</option>'; }).join('') + '</optgroup>'; }).join('') + '</select></label>' +
      '<label class="eq-case"><input type="checkbox" name="majeur"' + (p.majeur === true ? ' checked' : '') + '> 18 ans ou plus le 17 avril 2027 (obligatoire pour le comité)</label>' +
      '<label>E-mail<input name="email" type="email" maxlength="200" value="' + esc(k.email || '') + '"></label>' +
      '<label>Téléphone<input name="telephone" maxlength="30" value="' + esc(k.telephone || '') + '"></label>' +
      '<div class="eq-form-act">' + (p.id ? '<button type="button" class="btn sec" data-eq="retirer" data-id="' + esc(p.id) + '">Retirer de la liste</button>' : '') +
      '<span class="eq-form-fin"><button type="button" class="btn sec" data-ui-p="fermer">Annuler</button><button type="submit" class="btn lime">Enregistrer</button></span></div></form>';
  }
  function ouvrirFiche(id) {
    var p = E.pers.filter(function (x) { return x.id === id; })[0];
    if (!p && id) return;
    if (id && window.QG_ORGANIGRAMME && window.QG_ORGANIGRAMME.profilId) { window.QG_ORGANIGRAMME.profilId(id); return; }
    if (!ecriture()) { location.hash = '#/organigramme'; return; }
    UI.panneau.ouvrir({ titre: p ? nomP(p) : 'Ajouter une personne', contenu: formulaire(p) });
  }
  async function enregistrer(f) {
    var d = new FormData(f), id = f.getAttribute('data-id'), c = api.client;
    var ancien = id ? E.pers.filter(function (x) { return x.id === id; })[0] : null;
    var reste = ancien ? String(ancien.competences || '').split('·').map(function (s) { return s.trim(); }).filter(Boolean) : [];
    if (reste[0] && reste[0].length <= 42) reste = reste.slice(1);
    var fct = String(d.get('fonction') || '').trim().replace(/·/g, '-');
    var comp = [fct].concat(reste).filter(Boolean).join(' · ') || null;
    var ligneP = { prenom: String(d.get('prenom') || '').trim(), nom: String(d.get('nom') || '').trim() || null, type: d.get('type'), equipe_id: d.get('equipe') || null, competences: comp, radio: d.get('radio') || null, majeur: d.get('majeur') ? true : (ancien && ancien.majeur === false ? false : null) };
    if (ligneP.type === 'comite' && !ligneP.majeur) { toast('Comité : cochez « 18 ans ou plus le 17 avril 2027 ». Un membre du comité doit être majeur.', 'erreur'); return; }
    // Écriture conditionnelle (maj_le lu à l'ouverture) : une fiche modifiée entre-temps par quelqu'un d'autre n'est pas écrasée
    var r = id ? await (ancien && ancien.maj_le ? c.from('personnes').update(ligneP).eq('id', id).eq('maj_le', ancien.maj_le) : c.from('personnes').update(ligneP).eq('id', id)).select('id').maybeSingle()
      : await c.from('personnes').insert(Object.assign({ statut: 'accepte', source: 'qg' }, ligneP)).select('id').single();
    if (!r.error && !r.data) { toast('Rien n\'est enregistré : quelqu\'un a modifié cette fiche entre-temps (ou vos droits ne le permettent pas). Rechargez pour voir sa version, puis refaites votre modification.', 'erreur'); return; }
    if (r.error) { toast(/personnes_radio_unique/.test(r.error.message || '') ? 'Cet appareil est déjà attribué à quelqu\'un.' : (r.error.message || 'Enregistrement refusé.'), 'erreur'); return; }
    var em = String(d.get('email') || '').trim().toLowerCase() || null, tel = String(d.get('telephone') || '').trim() || null;
    var k = E.coord[r.data.id] || {};
    if (em !== (k.email || null) || tel !== (k.telephone || null)) {
      var r2 = await c.from('personnes_coordonnees').upsert({ personne_id: r.data.id, email: em, telephone: tel }, { onConflict: 'personne_id' });
      if (r2.error) toast('Personne enregistrée, mais coordonnées refusées : ' + (r2.error.message || ''), 'erreur');
    }
    UI.panneau.fermer && UI.panneau.fermer();
    toast(id ? 'Fiche enregistrée.' : 'Personne ajoutée.', 'ok');
    await recharger();
    if (window.QG_ORGANIGRAMME && window.QG_ORGANIGRAMME.rafraichir) window.QG_ORGANIGRAMME.rafraichir();
  }
  async function changerStatut(id, v, btn) {
    var p = E.pers.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    var go = async function () {
      var r = await api.client.rpc('benevole_decider', { p_personne: id, p_statut: v });
      if (r.error || !r.data) { toast(r.error ? (r.error.message || 'Refusé par la base.') : 'Rien n\'a été enregistré : élément introuvable ou droits insuffisants.', 'erreur'); return; }
      UI.panneau.fermer && v === 'retire' && UI.panneau.fermer();
      if (window.QG_ORGANIGRAMME && window.QG_ORGANIGRAMME.rafraichir) setTimeout(window.QG_ORGANIGRAMME.rafraichir, 50);
      toast(v === 'accepte' ? nomP(p) + (p.statut === 'retire' ? ' est de nouveau dans l\'équipe : ses créneaux sont à réattribuer.' : ' rejoint l\'équipe.') : v === 'refuse' ? 'Candidature refusée.' : v === 'retire' ? nomP(p) + ' est retiré de la liste.' : 'Candidature mise en attente.', 'ok');
      await recharger();
    };
    if ((v === 'refuse' || v === 'retire') && !(await UI.confirmer(btn, { texte: v === 'refuse' ? 'Refuser la candidature de ' + nomP(p) + ' ?' : 'Retirer ' + nomP(p) + ' de la liste ?', consequence: 'Aucun e-mail n\'est envoyé. La fiche reste dans l\'historique.', ok: v === 'refuse' ? 'Refuser' : 'Retirer', danger: true }))) return;
    // Comité : la base refuse un membre du comité sans majorité confirmée
    if (v === 'accepte' && p.type === 'comite' && p.majeur !== true) {
      if (!(await UI.confirmer(btn, { texte: nomP(p) + ' aura-t-il 18 ans ou plus le 17 avril 2027 ?', consequence: 'Un membre du comité doit être majeur. Votre réponse est enregistrée dans sa fiche.', ok: 'Oui, majeur' }))) return;
      var mj = await api.client.from('personnes').update({ majeur: true }).eq('id', id).select('id').maybeSingle();
      if (mj.error || !mj.data) { toast('Majorité non enregistrée : ' + (mj.error ? mj.error.message : 'droits insuffisants'), 'erreur'); return; }
      p.majeur = true;
    }
    if (v === 'accepte' && p.statut === 'retire' && !(await UI.confirmer(btn, { texte: 'Remettre ' + nomP(p) + ' dans l\'équipe ?', consequence: 'Son accès revient, mais ses créneaux et son rôle de responsable sont à réattribuer.', ok: 'Remettre' }))) return;
    await go();
  }

  function reduire(fichier) {
    return new Promise(function (ok, ko) {
      var img = new Image(), url = URL.createObjectURL(fichier);
      img.onload = function () {
        var k = Math.min(1, 640 / Math.min(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? ok(b) : ko(new Error('Image illisible.')); }, 'image/jpeg', 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(url); ko(new Error('Image illisible.')); };
      img.src = url;
    });
  }
  async function envoyerPhoto(id, f) {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return toast('Photo au format JPEG, PNG ou WebP.', 'erreur');
    if (f.size > 25 * 1024 * 1024) return toast('Photo trop lourde (25 Mo au plus).', 'erreur');
    toast('Envoi de la photo…');
    try {
      var b = await reduire(f), chemin = 'profils/' + id + '/photo-' + Date.now() + '.jpg';
      var u = await api.client.storage.from('personnes').upload(chemin, b, { contentType: 'image/jpeg', upsert: false });
      if (u.error) throw u.error;
      var r = await api.client.from('personnes_profils').upsert({ personne_id: id, photo_path: chemin }, { onConflict: 'personne_id' });
      if (r.error) throw r.error;
      await chargerPhotos(true, true);
      toast('Photo enregistrée.', 'ok');
      rendre(); if (window.QG_ORGANIGRAMME && window.QG_ORGANIGRAMME.rafraichir) await window.QG_ORGANIGRAMME.rafraichir(id); else ouvrirFiche(id);
    } catch (e) { toast('Photo refusée : ' + (e.message || e), 'erreur'); }
  }
  async function recharger() { try { await lire(); rendre(); } catch (e) { toast('Lecture impossible : ' + (e.message || e), 'erreur'); } }
  function clic(ev) {
    var b = ev.target.closest('[data-eq]'); if (!b || !E.ouverte) return;
    var a = b.getAttribute('data-eq');
    if (a === 'cat') { E.cat = b.getAttribute('data-v'); rendre(); }
    else if (a === 'ouvrir') { if (ev.target.closest('a')) return; ouvrirFiche(b.getAttribute('data-id')); }
    else if (a === 'ajouter') ouvrirFiche('');
    else if (a === 'statut') changerStatut(b.getAttribute('data-id'), b.getAttribute('data-v'), b);
    else if (a === 'retirer') changerStatut(b.getAttribute('data-id'), 'retire', b);
    else if (a === 'remettre') changerStatut(b.getAttribute('data-id'), 'accepte', b);
  }
  function changement(ev) { var i = ev.target.closest && ev.target.closest('[data-eq-photo]'); if (i && E.ouverte) envoyerPhoto(i.getAttribute('data-eq-photo'), i.files && i.files[0]); }
  function saisie(ev) { if (ev.target.classList && ev.target.classList.contains('eq-q')) { E.q = ev.target.value; rendre(); } }
  function envoi(ev) { var f = ev.target.closest('.eq-form'); if (!f) return; ev.preventDefault(); enregistrer(f); }

  async function ouvrir(reste, ctx) {
    E.ouverte = true; E.ctx = ctx || {};
    if (!E.zone) { var v = document.getElementById('vue'); if (v) v.innerHTML = '<div id="eq-vue" class="pr-vue"><div class="vide">Chargement…</div></div>'; }
    document.addEventListener('click', clic); document.addEventListener('input', saisie); document.addEventListener('submit', envoi); document.addEventListener('change', changement);
    await recharger();
    try {
      var ch = api.client.channel('qg-equipes-liste').on('postgres_changes', { event: '*', schema: 'public', table: 'personnes' }, function () { if (E.ouverte) recharger(); }).subscribe();
      E.desab = function () { api.client.removeChannel(ch); };
    } catch (e) { E.desab = null; }
  }
  function quitter() {
    E.ouverte = false;
    document.removeEventListener('click', clic); document.removeEventListener('input', saisie); document.removeEventListener('submit', envoi); document.removeEventListener('change', changement);
    if (E.desab) { E.desab(); E.desab = null; }
  }
  async function monter(zone, ctx) {
    if (E.ouverte) quitter();
    E.zone = zone; await ouvrir(null, ctx);
  }
  function modifier(id) {
    if (!ecriture()) return toast('Il faut l\'écriture sur Équipes.', 'erreur');
    var p = id ? E.pers.filter(function (x) { return x.id === id; })[0] : null;
    if (id && !p) return;
    UI.panneau.ouvrir({ titre: p ? nomP(p) : 'Ajouter une personne', contenu: formulaire(p) });
  }
  window.QG_EQUIPES = { ouvrir: function () { FLORE_ROUTE.aller('#/organigramme', true); }, quitter: function () { quitter(); E.zone = null; }, monter: monter, modifier: modifier,
    recharger: function () { return E.ouverte ? recharger() : null; }, coord: function (id) { return E.coord[id] || null; },
    reinitialiser: function () { E.cat = ''; E.q = ''; } };
})();
