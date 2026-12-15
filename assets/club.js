// FLORE QG · Club Influence (rubrique « club ») : les candidatures des créatrices et créateurs de contenu, étudiées en
// un clic (Accepter, En attente, Refuser), puis la liste des membres. FLORE ne paie pas d'influence : elle invite et
// met en lien avec les marques. Droits tenus par la base (migration club_influence de flore-exposants) : la lecture ne
// voit ni e-mail ni téléphone (club_coordonnees, écriture seulement) ; le statut ne change que par club_decider.
// Aucune donnée dans ce fichier.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, type) { if (UI && UI.toast) UI.toast(m, { type: type }); else if (window.QG) QG.toast(m); }
  function erreurTexte(e) {
    var m = (e && (e.message || e.error_description)) || '';
    if (/permission|42501|refus/i.test(m)) return 'Action non autorisée.';
    if (/fetch|network|Failed/i.test(m)) return 'Connexion impossible. Réessaie dans un instant.';
    return m && m.length < 160 && !/[{}_]{2}|violates|constraint|syntax/.test(m) ? m : 'L\'enregistrement n\'a pas abouti.';
  }
  function dateFr(d) { return d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : ''; }
  function abonnes(n) {
    n = +n || 0;
    if (n >= 1e6) return (Math.round(n / 1e5) / 10).toString().replace('.', ',') + ' M';
    if (n >= 1e4) return Math.round(n / 1e3) + ' k';
    if (n >= 1e3) return (Math.round(n / 100) / 10).toString().replace('.', ',') + ' k';
    return String(n);
  }

  var RESEAUX = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook', pinterest: 'Pinterest', blog: 'Blog', linkedin: 'LinkedIn', twitch: 'Twitch', autre: 'Autre' };
  var LIENS = { coeliaque: 'Cœliaque', sii: 'SII', intolerance_gluten: 'Intolérance au gluten', intolerance_lactose: 'Intolérance au lactose', allergie: 'Allergie', proche: 'Un proche concerné', choix: 'Choix de vie' };
  var ENVIES = { jeu_concours: 'Jeu concours', contenu: 'Contenu en collab', marques: 'Rencontrer des marques', code_promo: 'Code promo' };
  var STATUT = { candidat: ['À étudier', 'cl-p-etudier'], en_attente: ['En attente', 'cl-p-attente'], accepte: ['Membre', 'cl-p-membre'], refuse: ['Refusée', 'cl-p-refus'], retire: ['Retirée', 'cl-p-refus'] };
  var SEUIL = 2000;   // repérage seulement : jamais un refus automatique
  var ONGLETS = [
    { id: 'etudier', titre: 'À étudier', f: function (m) { return m.statut === 'candidat' || m.statut === 'en_attente'; } },
    { id: 'membres', titre: 'Membres', f: function (m) { return m.statut === 'accepte'; } },
    { id: 'refusees', titre: 'Refusées', f: function (m) { return m.statut === 'refuse' || m.statut === 'retire'; } },
    { id: 'demandes', titre: 'Demandes', f: function () { return false; } },
    { id: 'jourj', titre: 'Infos jour J', f: function () { return false; } },
    { id: 'tout', titre: 'Tout', f: function () { return true; } }
  ];
  var COLONNES = 'id, statut, statut_le, statut_par, prenom, nom, pseudo, ville, reseaux, reseau_principal, abonnes_max, audience_france, liens, envies, contenu, message, notes, consentement_le, source, cree_le, maj_le, invite_id, code_promo, bio, fiche_membre, fiche_flore, photo, formats, mot_flore, code_promo_note, fiche_publique, fiche_publiee_le, profil_maj_le';
  var FORMATS = { recettes: 'Recettes', restos: 'Restos et adresses', produits: 'Tests produits', voyage: 'Voyage', bien_etre: 'Bien-être', sante: 'Santé', famille: 'Famille', sport: 'Sport', mode: 'Mode et beauté', humour: 'Humour', lifestyle: 'Lifestyle' };
  var FICHE_ETAT = { a_faire: ['Pas demandée', 'cl-p-attente'], en_attente: ['Demandée : à valider', 'cl-p-etudier'], en_ligne: ['En ligne sur le site', 'cl-p-membre'], a_revalider: ['Modifs à valider', 'cl-p-etudier'] };
  var INFOS = [['accueil_lieu', 'Lieu d\'accueil', 'Entrée du public'], ['accueil_heure', 'Horaire', 'Dès 10h30'], ['contact_nom', 'Contact sur place', 'Prénom'], ['contact_tel', 'Téléphone', '06 00 00 00 00']];
  var URL_ESPACE = 'https://espace.flore-festival.fr/club/';
  var DST = { nouvelle: ['À traiter', 'cl-p-etudier'], acceptee: ['Acceptée', 'cl-p-membre'], refusee: ['Refusée', 'cl-p-refus'] };

  var S = { ouverte: false, ctx: null, liste: [], coord: {}, demandes: [], gagnants: [], infos: {}, espace: false, onglet: 'etudier', ouvertes: false, ajout: false, cherche: '' };

  async function lire() {
    var c = api.client, ecrit = !!(S.ctx && (S.ctx.ecriture || S.ctx.admin));
    var r = await Promise.all([
      c.from('club_membres').select(COLONNES).order('cree_le', { ascending: false }),
      c.from('parametres').select('club_candidatures_ouvertes, club_espace_ouvert, club_infos').maybeSingle(),
      ecrit ? c.rpc('club_coordonnees') : Promise.resolve({ data: [] }),
      c.from('club_demandes').select('*').order('cree_le', { ascending: false }),
      ecrit ? c.from('club_gagnants').select('id, demande_id, prenom, nom, email, envoyee_le, envoyee_par, cree_le').order('cree_le') : Promise.resolve({ data: [] })
    ]);
    if (r[0].error) throw r[0].error;
    S.liste = r[0].data || [];
    S.ouvertes = !!(r[1].data && r[1].data.club_candidatures_ouvertes); S.espace = !!(r[1].data && r[1].data.club_espace_ouvert);
    S.demandes = (r[3] && r[3].data) || [];
    S.gagnants = (r[4] && !r[4].error && r[4].data) || [];
    S.infos = (r[1].data && r[1].data.club_infos) || {};
    S.coord = {}; (r[2].data || []).forEach(function (x) { S.coord[x.id] = x; });
  }

  function reperages(m) {
    var r = [];
    if ((m.abonnes_max || 0) < SEUIL) r.push('Moins de ' + abonnes(SEUIL) + ' abonnés sur son plus grand réseau');
    if (m.audience_france != null && m.audience_france < 50) r.push('Audience en France : ' + m.audience_france + ' %');
    if (!(m.liens || []).length) r.push('Aucun lien au sans gluten ou au sans lactose déclaré');
    return r;
  }
  function majPastille() {
    if (!window.QG || !QG.pastille) return;
    var n = S.liste.filter(function (m) { return m.statut === 'candidat'; }).length + S.demandes.filter(function (d) { return d.statut === 'nouvelle'; }).length +
      S.gagnants.filter(function (g) { return !g.envoyee_le; }).length;
    QG.pastille('club', n, n > 1 ? n + ' à traiter' : 'Une action à traiter');
  }

  function carte(m, w) {
    var st = STATUT[m.statut] || STATUT.candidat, rep = reperages(m), co = S.coord[m.id];
    var res = (m.reseaux || []).slice().sort(function (a, b) { return (b.abonnes || 0) - (a.abonnes || 0); });
    var h = '<article class="cl-carte cl-' + m.statut + '" data-id="' + esc(m.id) + '">' +
      '<header class="cl-tete"><div class="cl-qui"><span class="cl-avatar">' + esc((m.pseudo || '?').charAt(0).toUpperCase()) + '</span>' +
      '<div><h3>@' + esc(m.pseudo) + '</h3><p>' + esc(m.prenom + ' ' + m.nom) + (m.ville ? ' · ' + esc(m.ville) : '') + '</p></div></div>' +
      '<div class="cl-chiffre"><b>' + abonnes(m.abonnes_max) + '</b><small>abonnés max</small></div>' +
      '<span class="cl-pill ' + st[1] + '">' + st[0] + '</span></header>';
    h += '<div class="cl-reseaux">' + res.map(function (x) {
      return '<a class="cl-res" href="' + esc(x.lien) + '" target="_blank" rel="noopener noreferrer"><span>' + esc(RESEAUX[x.reseau] || x.reseau) + '</span>' +
        (x.abonnes != null ? '<b>' + abonnes(x.abonnes) + '</b>' : '') + '</a>';
    }).join('') + (m.audience_france != null ? '<span class="cl-fr">' + m.audience_france + ' % en France</span>' : '') + '</div>';
    if ((m.liens || []).length) h += '<div class="cl-tags"><span class="cl-lib">Lien au sans gluten, sans lactose</span>' + m.liens.map(function (l) { return '<span class="cl-tag">' + esc(LIENS[l] || l) + '</span>'; }).join('') + '</div>';
    if (m.contenu) h += '<p class="cl-contenu">' + esc(m.contenu).replace(/\n/g, '<br>') + '</p>';
    if ((m.envies || []).length) h += '<div class="cl-tags"><span class="cl-lib">Aimerait</span>' + m.envies.map(function (l) { return '<span class="cl-tag cl-tag-envie">' + esc(ENVIES[l] || l) + '</span>'; }).join('') + '</div>';
    if (m.message) h += '<p class="cl-message"><span class="cl-lib">Son message</span>' + esc(m.message).replace(/\n/g, '<br>') + '</p>';
    if (rep.length && m.statut !== 'accepte') h += '<ul class="cl-rep">' + rep.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    if (co) h += '<p class="cl-coord"><a href="mailto:' + esc(co.email) + '">' + esc(co.email) + '</a>' + (co.telephone ? ' · <a href="tel:' + esc(co.telephone.replace(/[^0-9+]/g, '')) + '">' + esc(co.telephone) + '</a>' : '') + '</p>';
    if (w) {
      h += '<label class="cl-notes"><span class="cl-lib">Notes de FLORE</span><textarea data-club-notes rows="2" maxlength="4000" placeholder="Ce qu\'on en pense, ce qu\'on lui propose">' + esc(m.notes || '') + '</textarea></label>';
      h += '<div class="cl-decision">';
      if (m.statut === 'accepte') h += blocMembre(m);
      if (m.statut === 'accepte') {
        h += '<span class="cl-dec-ok">Membre du club depuis le ' + esc(dateFr(m.statut_le)) + '</span><button class="cl-btn cl-btn-l" data-club="retire">Retirer du club</button>';
      } else {
        h += '<button class="cl-btn cl-btn-oui" data-club="accepte">Accepter</button>' +
          (m.statut !== 'en_attente' ? '<button class="cl-btn" data-club="en_attente">En attente</button>' : '') +
          (m.statut !== 'refuse' ? '<button class="cl-btn cl-btn-non" data-club="refuse">Refuser</button>' : '<button class="cl-btn" data-club="candidat">Réétudier</button>');
      }
      h += '<small class="cl-src">' + (m.source === 'candidature' ? 'Inscrite depuis le site' : 'Ajoutée dans le Dashboard') + ' · ' + esc(dateFr(m.cree_le)) + '</small></div>';
    }
    return h + '</article>';
  }

  // État de la fiche vitrine, calculé comme club_espace_lire : l'instantané validé comparé au profil actuel
  function cleFiche(f) {
    f = f || {};
    return JSON.stringify([f.pseudo || null, f.prenom || null, f.ville || null, f.photo || null, f.bio || null, f.formats || [],
      (f.reseaux || []).map(function (x) { return [x.reseau || null, x.lien || null]; })]);
  }
  function ficheEtat(m) {
    if (!m.fiche_membre) return 'a_faire';
    if (!m.fiche_publique) return 'en_attente';
    return cleFiche(m.fiche_publique) === cleFiche(m) ? 'en_ligne' : 'a_revalider';
  }
  function photoDe(m) { return /^data:image\/(webp|jpeg|png);base64,/.test(m.photo || '') ? m.photo : ''; }

  function apercu(m, etat) {
    var ph = photoDe(m), F = m.formats || [], R = m.reseaux || [];
    return '<div class="cl-apercu"><span class="cl-lib">Aperçu de la fiche' + (etat === 'a_revalider' ? ' · nouvelle version' : '') + '</span>' +
      '<div class="cl-ap-tete">' + (ph ? '<img class="cl-ap-photo" src="' + esc(ph) + '" alt="">' : '<span class="cl-avatar">' + esc((m.pseudo || '?').charAt(0).toUpperCase()) + '</span>') +
      '<div><b>@' + esc(m.pseudo || '') + '</b><small>' + (m.ville ? esc(m.ville) : 'Ville non indiquée') + (ph ? '' : ' · sans photo') + '</small></div></div>' +
      (F.length ? '<div class="cl-tags">' + F.map(function (k) { return '<span class="cl-tag">' + esc(FORMATS[k] || k) + '</span>'; }).join('') + '</div>' : '') +
      '<p class="cl-ap-bio">' + (m.bio ? esc(m.bio).replace(/\n/g, '<br>') : '<i>Pas encore de présentation</i>') + '</p>' +
      (R.length ? '<div class="cl-reseaux">' + R.map(function (x) {
        return '<a class="cl-res" href="' + esc(x.lien) + '" target="_blank" rel="noopener noreferrer"><span>' + esc(RESEAUX[x.reseau] || x.reseau) + '</span></a>';
      }).join('') + '</div>' : '') +
      (m.fiche_publiee_le ? '<small class="cl-ap-date">Version en ligne validée le ' + esc(dateFr(m.fiche_publiee_le)) + '</small>' : '') + '</div>';
  }

  function blocMembre(m) {
    var dm = S.demandes.filter(function (d) { return d.membre_id === m.id; });
    var etat = ficheEtat(m), fiche = FICHE_ETAT[etat];
    var bouton = etat === 'en_attente' ? '<button class="cl-btn cl-btn-oui" data-club="fiche-publier">Valider la fiche</button>'
      : etat === 'a_revalider' ? '<button class="cl-btn cl-btn-oui" data-club="fiche-publier">Valider les modifs</button>' : '';
    if (m.fiche_flore) bouton += '<button class="cl-btn cl-btn-l" data-club="fiche">Retirer l\'accord</button>';
    return '<div class="cl-espace"><div class="cl-esp-l"><span class="cl-lib">Invitations</span><b>' + (m.invite_id ? '2 places sur la liste ✓' : 'Créées à l\'acceptation') + '</b></div>' +
      '<label class="cl-esp-l"><span class="cl-lib">Code promo</span><input data-club-code maxlength="30" placeholder="LEA-FLORE" value="' + esc(m.code_promo || '') + '"></label>' +
      '<label class="cl-esp-l"><span class="cl-lib">Note du code promo</span><input class="cl-txt" data-club-champ="code_promo_note" maxlength="140" placeholder="Ce que donne le code" value="' + esc(m.code_promo_note || '') + '"></label>' +
      '<div class="cl-esp-l"><span class="cl-lib">Fiche sur le site</span><span class="cl-pill ' + fiche[1] + '">' + fiche[0] + '</span>' + bouton + '</div>' +
      apercu(m, etat) +
      '<label class="cl-mot"><span class="cl-lib">Mot de FLORE · en tête de son espace</span><textarea data-club-champ="mot_flore" rows="2" maxlength="600" placeholder="Un mot personnel">' + esc(m.mot_flore || '') + '</textarea></label>' +
      (dm.length ? '<div class="cl-esp-d"><span class="cl-lib">Ses demandes</span>' + dm.map(function (d) { return '<button class="cl-tag" data-club="voir-demandes">' + (d.type === 'jeu_concours' ? 'Jeu concours' : 'Collab') + ' · ' + (DST[d.statut] || DST.nouvelle)[0] + '</button>'; }).join('') + '</div>' : '') + '</div>';
  }

  function gagnantsDe(d) { return S.gagnants.filter(function (g) { return g.demande_id === d.id; }); }
  function blocGagnants(d, w) {
    var G = gagnantsDe(d), max = d.gagnants_max || 1, pl = d.places_par_gagnant || 2, att = G.filter(function (g) { return !g.envoyee_le; }).length;
    var h = '<div class="cl-gagnants"><span class="cl-lib">Gagnants ' + G.length + ' / ' + max + ' · ' + pl + ' place' + (pl > 1 ? 's' : '') + ' chacun' + (att ? ' · ' + att + ' à envoyer' : '') + '</span>';
    if (!G.length) h += '<p class="cl-gagnant cl-gagnant-att">En attente des gagnants : le membre les saisit dans son espace.</p>';
    h += G.map(function (g) {
      var ok = !!g.envoyee_le;
      return '<div class="cl-gag' + (ok ? ' cl-gag-ok' : '') + '" data-gag="' + esc(g.id) + '"><div><b>' + esc((g.prenom || '') + ' ' + (g.nom || '')) + '</b><small>' + esc(g.email || '') + '</small></div>' +
        '<span class="cl-pill ' + (ok ? 'cl-p-membre' : 'cl-p-etudier') + '">' + (ok ? 'Envoyée le ' + esc(dateFr(g.envoyee_le)) : 'À envoyer par FLORE') + '</span>' +
        (w ? (ok ? '<button class="cl-btn cl-btn-l" data-gag-env="non">Annuler</button>' : '<button class="cl-btn cl-btn-oui" data-gag-env="oui">Invitation envoyée</button>') : '') + '</div>';
    }).join('');
    if (G.length && w) h += '<small class="cl-aide">Envoyez l\'invitation vous-même, puis marquez-la ici. Rien ne part du Dashboard.</small>';
    return h + '</div>';
  }
  function champsJeu(d, nG) {
    var gm = d.gagnants_max || 1, pl = d.places_par_gagnant || 2, o = '';
    for (var i = Math.max(1, nG); i <= 10; i++) o += '<option value="' + i + '"' + (i === gm ? ' selected' : '') + '>' + i + '</option>';
    return '<div class="cl-grille cl-jeu"><label>Nombre de gagnants<select data-dem-gag>' + o + '</select></label>' +
      '<label>Places par gagnant<select data-dem-places' + (nG ? ' disabled' : '') + '><option value="1"' + (pl === 1 ? ' selected' : '') + '>1 place</option>' +
      '<option value="2"' + (pl !== 1 ? ' selected' : '') + '>2 places (gagnant + 1)</option></select></label></div>';
  }

  function carteDemande(d, w) {
    var m = S.liste.filter(function (x) { return x.id === d.membre_id; })[0] || {}, st = DST[d.statut] || DST.nouvelle;
    var jeu = d.type === 'jeu_concours', nG = gagnantsDe(d).length;
    var h = '<article class="cl-carte cl-dem cl-dem-' + d.statut + '" data-dem="' + esc(d.id) + '"' + (jeu ? ' data-jeu' : '') + '><header class="cl-tete"><div class="cl-qui"><span class="cl-avatar">' + (jeu ? '2' : '♥') + '</span>' +
      '<div><h3>' + (jeu ? 'Jeu concours' : 'Contenu en collab') + ' · @' + esc(m.pseudo || '?') + '</h3><p>' + esc(RESEAUX[d.reseau] || d.reseau || '') + (d.date_prevue ? ' · prévu le ' + esc(dateFr(d.date_prevue)) : '') + ' · demandé le ' + esc(dateFr(d.cree_le)) + '</p></div></div>' +
      '<span class="cl-pill ' + st[1] + '">' + st[0] + '</span></header><p class="cl-contenu">' + esc(d.description).replace(/\n/g, '<br>') + '</p>';
    if (jeu && !w && d.gagnant_nom) h += '<p class="cl-gagnant"><b>Gagnant : ' + esc((d.gagnant_prenom || '') + ' ' + (d.gagnant_nom || '')) + '</b> · invitation à envoyer par FLORE.</p>';
    else if (jeu && d.statut === 'acceptee') h += blocGagnants(d, w);
    if (w) {
      h += '<label class="cl-notes"><span class="cl-lib">Réponse visible dans son espace</span><textarea data-dem-rep rows="2" maxlength="1000" placeholder="Avec plaisir ! ...">' + esc(d.reponse || '') + '</textarea></label>';
      if (jeu && d.statut !== 'refusee') h += champsJeu(d, nG);
      h += '<div class="cl-decision">' + (d.statut !== 'acceptee' ? '<button class="cl-btn cl-btn-oui" data-dem-act="acceptee">Accepter</button>'
        : (jeu ? '<button class="cl-btn cl-btn-oui" data-dem-act="acceptee">Enregistrer</button>' : ''));
      if (!nG) h += (d.statut !== 'refusee' ? '<button class="cl-btn cl-btn-non" data-dem-act="refusee">Refuser</button>' : '') +
        (d.statut !== 'nouvelle' ? '<button class="cl-btn cl-btn-l" data-dem-act="nouvelle">Remettre à traiter</button>' : '');
      h += '</div>';
    } else if (d.reponse) h += '<p class="cl-message"><span class="cl-lib">Notre réponse</span>' + esc(d.reponse) + '</p>';
    return h + '</article>';
  }

  function vueInfos(w) {
    var I = S.infos || {}, dis = w ? '' : ' disabled';
    return '<form class="cl-ajout cl-infos" data-club-infos><h3>Infos jour J du Club</h3><p class="cl-message">Lues par chaque membre dans son espace. Champ vide : non affiché.</p><div class="cl-grille">' +
      INFOS.map(function (x) { return '<label>' + x[1] + '<input name="' + x[0] + '" maxlength="400" placeholder="' + esc(x[2]) + '" value="' + esc(I[x[0]] || '') + '"' + dis + '></label>'; }).join('') +
      '</div><label class="cl-notes"><span class="cl-lib">Message</span><textarea name="message" rows="3" maxlength="400" placeholder="Un mot pour leur arrivée"' + dis + '>' + esc(I.message || '') + '</textarea></label>' +
      (w ? '<div class="cl-actions"><button class="cl-btn cl-btn-oui">Enregistrer</button></div>' : '') + '</form>';
  }

  function formAjout() {
    return '<form class="cl-ajout" data-club-ajout><h3>Ajouter une créatrice ou un créateur</h3><div class="cl-grille">' +
      '<label>Pseudo<input name="pseudo" required maxlength="80" placeholder="sansgluten.lea"></label>' +
      '<label>Prénom<input name="prenom" required maxlength="80"></label>' +
      '<label>Nom<input name="nom" required maxlength="80"></label>' +
      '<label>E-mail<input name="email" type="email" required maxlength="300"></label>' +
      '<label>Réseau<select name="reseau">' + Object.keys(RESEAUX).map(function (k) { return '<option value="' + k + '">' + RESEAUX[k] + '</option>'; }).join('') + '</select></label>' +
      '<label>Lien du compte<input name="lien" required placeholder="https://www.instagram.com/…"></label>' +
      '<label>Abonnés<input name="abonnes" type="number" min="0" step="1"></label></div>' +
      '<div class="cl-actions"><button class="cl-btn cl-btn-oui">Ajouter</button><button type="button" class="cl-btn cl-btn-l" data-club="ajout-fermer">Annuler</button></div></form>';
  }

  function rendre() {
    var v = $('#club-vue'); if (!v) return;
    var w = S.ctx.ecriture || S.ctx.admin;
    var nDem = S.demandes.filter(function (d) { return d.statut === 'nouvelle'; }).length;
    var n = function (o) { return o.id === 'demandes' ? nDem : S.liste.filter(o.f).length; };
    var o = ONGLETS.filter(function (x) { return x.id === S.onglet; })[0] || ONGLETS[0];
    var q = S.cherche.trim().toLowerCase();
    var liste = S.liste.filter(o.f).filter(function (m) { return !q || (m.pseudo + ' ' + m.prenom + ' ' + m.nom + ' ' + (m.ville || '')).toLowerCase().indexOf(q) >= 0; });
    var membres = n(ONGLETS[1]), aEtudier = S.liste.filter(function (m) { return m.statut === 'candidat'; }).length;
    var h = '<div class="cl-hero"><div><p class="cl-sur">FLORE invite, ne paie pas</p><h1>Club Influence</h1>' +
      '<p>Les créatrices et créateurs de contenu sans gluten et sans lactose : 2 invitations chacun (lui ou elle + 1), des jeux concours et des contenus en collab sur demande, la mise en relation avec les marques du festival.</p></div>' +
      '<div class="cl-kpis"><div><b>' + aEtudier + '</b><span>à étudier</span></div><div><b>' + membres + '</b><span>membre' + (membres > 1 ? 's' : '') + '</span></div><div><b>' + (membres * 2) + '</b><span>invitations</span></div><div><b>' + nDem + '</b><span>demande' + (nDem > 1 ? 's' : '') + ' à traiter</span></div></div></div>';
    if (S.ctx.admin) {
      h += '<div class="cl-inter ' + (S.ouvertes ? 'cl-inter-on' : '') + '"><span class="cl-inter-pt"></span><div><b>Inscriptions du site : ' + (S.ouvertes ? 'ouvertes' : 'fermées') + '</b>' +
        '<small>' + (S.ouvertes ? 'La page /club-influence/ enregistre les inscriptions ici.' : 'Fermées, la page du site envoie les demandes par e-mail à contact@, comme avant.') + '</small></div>' +
        '<button class="cl-btn ' + (S.ouvertes ? 'cl-btn-l' : 'cl-btn-oui') + '" data-club="interrupteur">' + (S.ouvertes ? 'Fermer' : 'Ouvrir les inscriptions') + '</button></div>';
      h += '<div class="cl-inter ' + (S.espace ? 'cl-inter-on' : '') + '"><span class="cl-inter-pt"></span><div><b>Espaces des membres : ' + (S.espace ? 'ouverts' : 'fermés') + '</b>' +
        '<small>' + (S.espace ? 'Chaque membre accepté se connecte par code sur <a href="' + URL_ESPACE + '" target="_blank" rel="noopener">espace.flore-festival.fr/club/</a>. Aucun e-mail ne part tout seul : à vous de leur donner le lien.' : 'Fermés : personne ne peut se connecter. Aperçu : <a href="' + URL_ESPACE + '?demo" target="_blank" rel="noopener">voir l\'espace d\'un membre</a>.') + '</small></div>' +
        '<button class="cl-btn ' + (S.espace ? 'cl-btn-l' : 'cl-btn-oui') + '" data-club="espace">' + (S.espace ? 'Fermer' : 'Ouvrir les espaces') + '</button></div>';
    }
    h += '<div class="cl-barre"><div class="cl-onglets" role="tablist">' + ONGLETS.map(function (x) {
      return '<button role="tab" aria-selected="' + (x.id === o.id) + '" data-club-onglet="' + x.id + '">' + x.titre + (x.id === 'jourj' ? '' : '<span>' + n(x) + '</span>') + '</button>';
    }).join('') + '</div><input class="cl-cherche" type="search" placeholder="Rechercher un pseudo, un nom, une ville" value="' + esc(S.cherche) + '" data-club-cherche>' +
      (w ? '<button class="cl-btn cl-btn-p" data-club="ajout">Ajouter</button>' : '') + '</div>';
    if (S.ajout && w) h += formAjout();
    if (o.id === 'jourj') { v.innerHTML = h + vueInfos(w); majPastille(); return; }
    if (o.id === 'demandes') {
      var rang = function (d) { return d.statut === 'nouvelle' ? 0 : gagnantsDe(d).some(function (g) { return !g.envoyee_le; }) ? 1 : 2; };
      var D = S.demandes.slice().sort(function (a, b) { return rang(a) - rang(b); });
      h += D.length ? '<div class="cl-liste">' + D.map(function (d) { return carteDemande(d, w); }).join('') + '</div>' : '<div class="cl-vide">Aucune demande pour l\'instant. Les membres proposent leurs jeux concours et leurs collabs depuis leur espace.</div>';
      v.innerHTML = h; majPastille(); return;
    }
    h += liste.length ? '<div class="cl-liste">' + liste.map(function (m) { return carte(m, w); }).join('') + '</div>'
      : '<div class="cl-vide">' + (S.liste.length ? 'Rien dans cette liste.' : 'Personne à étudier pour l\'instant. ' + (S.ouvertes ? 'Les inscriptions arriveront ici depuis la page du site.' : 'Elles arriveront ici dès que les inscriptions du site seront ouvertes.')) + '</div>';
    v.innerHTML = h;
    majPastille();
  }

  async function decider(id, statut, bouton) {
    if (bouton) bouton.disabled = true;
    try {
      var r = await api.client.rpc('club_decider', { p_id: id, p_statut: statut });
      if (r.error) throw r.error;
      var m = S.liste.filter(function (x) { return x.id === id; })[0];
      if (m) { m.statut = r.data.statut; m.statut_le = r.data.statut_le; m.statut_par = r.data.statut_par; }
      toast({ accepte: 'Acceptée dans le club', en_attente: 'Mise en attente', refuse: 'Refusée', retire: 'Retirée du club', candidat: 'À réétudier' }[statut] || 'Enregistré', 'ok');
      rendre();
    } catch (e) { toast(erreurTexte(e), 'erreur'); if (bouton) bouton.disabled = false; }
  }

  function lier() {
    var v = $('#club-vue'); if (!v || v._lie) return; v._lie = true;
    v.addEventListener('click', async function (ev) {
      var da = ev.target.closest('[data-dem-act]');
      if (da) {
        var art = da.closest('[data-dem]'), rep = art.querySelector('[data-dem-rep]'), sg = art.querySelector('[data-dem-gag]'), sp = art.querySelector('[data-dem-places]');
        var dd = S.demandes.filter(function (x) { return x.id === art.dataset.dem; })[0] || {}, deja = dd.statut === 'acceptee' && da.dataset.demAct === 'acceptee';
        var prm = { p_id: art.dataset.dem, p_statut: da.dataset.demAct, p_reponse: rep ? rep.value : null };
        if (art.hasAttribute('data-jeu') && da.dataset.demAct === 'acceptee') {
          prm.p_gagnants_max = sg ? Math.min(10, Math.max(1, +sg.value || 1)) : null;
          prm.p_places = sp && !sp.disabled ? (+sp.value === 1 ? 1 : 2) : null;
        }
        da.disabled = true;
        var rd = await api.client.rpc('club_demande_decider', prm);
        if (rd.error) { toast(erreurTexte(rd.error), 'erreur'); da.disabled = false; return; }
        await lire(); rendre(); toast(deja ? 'Enregistré' : { acceptee: 'Demande acceptée', refusee: 'Demande refusée', nouvelle: 'Remise à traiter' }[da.dataset.demAct], 'ok'); return;
      }
      var ge = ev.target.closest('[data-gag-env]');
      if (ge) {
        var oui = ge.dataset.gagEnv === 'oui'; ge.disabled = true;
        var rg = await api.client.rpc('club_gagnant_envoye', { p_gagnant: ge.closest('[data-gag]').dataset.gag, p_envoye: oui });
        if (rg.error) { toast(erreurTexte(rg.error), 'erreur'); ge.disabled = false; return; }
        await lire(); rendre(); toast(oui ? 'Invitation marquée envoyée' : 'Remise à envoyer', 'ok'); return;
      }
      var t = ev.target.closest('[data-club], [data-club-onglet]'); if (!t) return;
      if (t.dataset.clubOnglet) { S.onglet = t.dataset.clubOnglet; rendre(); return; }
      var a = t.dataset.club, c = t.closest('.cl-carte'), id = c && c.dataset.id;
      if (a === 'ajout') { S.ajout = true; rendre(); var p = $('.cl-ajout input'); if (p) p.focus(); return; }
      if (a === 'ajout-fermer') { S.ajout = false; rendre(); return; }
      if (a === 'voir-demandes') { S.onglet = 'demandes'; rendre(); return; }
      if (a === 'espace') {
        var ouv = !S.espace;
        if (ouv && !(await UI.confirmer(t, { texte: 'Ouvrir les espaces des membres du Club Influence ?', consequence: 'Les membres acceptés pourront se connecter par code. Aucun e-mail ne part tout seul.', ok: 'Ouvrir' }))) return;
        t.disabled = true;
        var re = await api.client.from('parametres').update({ club_espace_ouvert: ouv }).eq('id', true).select('club_espace_ouvert');
        if (re.error || !(re.data || []).length) { toast(re.error ? erreurTexte(re.error) : 'Rien n\'a été enregistré : droits insuffisants ou réglages introuvables.', 'erreur'); t.disabled = false; return; }
        S.espace = ouv; toast(ouv ? 'Espaces ouverts' : 'Espaces fermés', 'ok'); rendre(); return;
      }
      if (a === 'fiche-publier' && id) {
        t.disabled = true;
        var rp = await api.client.rpc('club_fiche_publier', { p_id: id });
        if (rp.error) { toast(erreurTexte(rp.error), 'erreur'); t.disabled = false; return; }
        await lire(); rendre(); toast('Fiche validée : version enregistrée pour le site', 'ok'); return;
      }
      if (a === 'fiche' && id) {
        var mf = S.liste.filter(function (x) { return x.id === id; })[0]; t.disabled = true;
        var rf = await api.client.from('club_membres').update({ fiche_flore: !mf.fiche_flore }).eq('id', id).select('id');
        if (rf.error || !(rf.data || []).length) { toast(rf.error ? erreurTexte(rf.error) : 'Rien n\'a été enregistré : membre introuvable ou droits insuffisants.', 'erreur'); t.disabled = false; return; }
        mf.fiche_flore = !mf.fiche_flore; toast(mf.fiche_flore ? 'Fiche validée' : 'Accord retiré', 'ok'); rendre(); return;
      }
      if (a === 'interrupteur') {
        var ouvrir = !S.ouvertes;
        if (ouvrir && !(await UI.confirmer(t, { texte: 'Ouvrir les inscriptions du Club Influence ?', consequence: 'La page publique enregistrera les inscriptions ici. Aucun e-mail automatique.', ok: 'Ouvrir' }))) return;
        t.disabled = true;
        var r = await api.client.from('parametres').update({ club_candidatures_ouvertes: ouvrir }).eq('id', true).select('club_candidatures_ouvertes');
        if (r.error || !(r.data || []).length) { toast(r.error ? erreurTexte(r.error) : 'Rien n\'a été enregistré : droits insuffisants ou réglages introuvables.', 'erreur'); t.disabled = false; return; }
        S.ouvertes = ouvrir; toast(ouvrir ? 'Inscriptions ouvertes' : 'Inscriptions fermées', 'ok'); rendre(); return;
      }
      if (id && (a === 'refuse' || a === 'retire')) {
        var m = S.liste.filter(function (x) { return x.id === id; })[0];
        if (!(await UI.confirmer(t, { texte: (a === 'refuse' ? 'Refuser @' : 'Retirer du club @') + (m ? m.pseudo : '') + ' ?', consequence: 'Aucun e-mail ne part.', danger: true, ok: a === 'refuse' ? 'Refuser' : 'Retirer' }))) return;
      }
      if (id && STATUT[a]) decider(id, a, t);
    });
    v.addEventListener('input', function (ev) {
      if (ev.target.matches('[data-club-cherche]')) {
        S.cherche = ev.target.value; var pos = ev.target.selectionStart; rendre();
        var i = $('[data-club-cherche]'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (e) { /* */ } }
      }
    });
    v.addEventListener('change', async function (ev) {
      var t = ev.target;
      if (t.matches('[data-club-code]')) {
        var idc = t.closest('.cl-carte').dataset.id, code = t.value.trim().toUpperCase() || null;
        var rc = await api.client.from('club_membres').update({ code_promo: code }).eq('id', idc).select('id');
        if (rc.error) { toast(/check|violates/i.test(rc.error.message || '') ? 'Code : lettres, chiffres et tirets, 3 à 30 caractères.' : erreurTexte(rc.error), 'erreur'); return; }
        var mc = S.liste.filter(function (x) { return x.id === idc; })[0]; if (mc) mc.code_promo = code; t.value = code || '';
        toast('Code promo enregistré : il apparaît dans son espace', 'ok'); return;
      }
      if (t.matches('[data-club-champ]')) {
        var col = t.dataset.clubChamp, idm = t.closest('.cl-carte').dataset.id, vm = t.value.trim() || null, maj = {};
        if (col !== 'mot_flore' && col !== 'code_promo_note') return;
        if (vm && /[<>]/.test(vm)) { toast('Sans < ni >.', 'erreur'); return; }
        maj[col] = vm;
        var rm = await api.client.from('club_membres').update(maj).eq('id', idm).select('id');
        if (rm.error || !(rm.data || []).length) { toast(rm.error ? erreurTexte(rm.error) : 'Rien n\'a été enregistré : membre introuvable ou droits insuffisants.', 'erreur'); return; }
        var mm = S.liste.filter(function (x) { return x.id === idm; })[0]; if (mm) mm[col] = vm;
        toast(col === 'mot_flore' ? 'Mot de FLORE enregistré : il apparaît dans son espace' : 'Note du code enregistrée', 'ok'); return;
      }
      if (!t.matches('[data-club-notes]')) return;
      var id = t.closest('.cl-carte').dataset.id, val = t.value.trim() || null;
      var r = await api.client.from('club_membres').update({ notes: val }).eq('id', id).select('id');
      if (r.error) { toast(erreurTexte(r.error), 'erreur'); return; }
      var m = S.liste.filter(function (x) { return x.id === id; })[0]; if (m) m.notes = val;
      toast('Notes enregistrées', 'ok');
    });
    v.addEventListener('submit', async function (ev) {
      if (ev.target.matches('[data-club-infos]')) {
        ev.preventDefault();
        var fi = ev.target, p = {}, bi = fi.querySelector('button'), mauvais = false;
        INFOS.map(function (x) { return x[0]; }).concat('message').forEach(function (k) {
          var el = fi.elements[k], val = el ? el.value.trim() : '';
          if (/[<>]/.test(val)) mauvais = true;
          p[k] = val.slice(0, 400);
        });
        if (mauvais) { toast('Sans < ni >.', 'erreur'); return; }
        if (bi) bi.disabled = true;
        var ri = await api.client.rpc('club_infos_enregistrer', { p: p });
        if (bi) bi.disabled = false;
        if (ri.error) { toast(erreurTexte(ri.error), 'erreur'); return; }
        S.infos = {}; Object.keys(p).forEach(function (k) { if (p[k]) S.infos[k] = p[k]; });
        toast('Infos jour J enregistrées : visibles dans chaque espace membre', 'ok'); return;
      }
      if (!ev.target.matches('[data-club-ajout]')) return;
      ev.preventDefault();
      var f = ev.target, d = new FormData(f), lien = String(d.get('lien') || '').trim();
      if (!/^https:\/\//.test(lien)) lien = 'https://' + lien.replace(/^http:\/\//, '');
      var res = { reseau: d.get('reseau'), lien: lien };
      if (d.get('abonnes') !== '') res.abonnes = Math.max(0, Math.round(+d.get('abonnes')));
      var b = f.querySelector('button'); b.disabled = true;
      var r = await api.client.from('club_membres').insert({ pseudo: d.get('pseudo'), prenom: d.get('prenom'), nom: d.get('nom'), email: d.get('email'), reseaux: [res] }).select('id');
      if (r.error) { toast(/duplicate|unique/i.test(r.error.message || '') ? 'Cette adresse e-mail est déjà dans le club.' : erreurTexte(r.error), 'erreur'); b.disabled = false; return; }
      S.ajout = false; S.onglet = 'etudier'; await lire(); rendre(); toast('Ajoutée à étudier', 'ok');
    });
  }

  async function ouvrir(reste, ctx) {
    S.ctx = ctx || (window.QG ? QG.contexte('club') : {}); S.ouverte = true; window.scrollTo(0, 0);
    $('#vue').innerHTML = '<div id="club-vue" class="cl-vue"></div>';
    lier();
    var v = $('#club-vue'); if (UI && UI.squelette) UI.squelette(v, 4); else v.textContent = 'Chargement…';
    try { await lire(); }
    catch (e) { if (UI && UI.erreurBloc) UI.erreurBloc(v, { texte: 'Impossible de lire le club. ' + erreurTexte(e), reessayer: function () { ouvrir(reste, ctx); } }); else v.textContent = erreurTexte(e); return; }
    if (S.ouverte) rendre();
  }
  async function demarrer() {
    if (!window.QG) return;
    S.ctx = QG.contexte('club');
    try { await lire(); majPastille(); } catch (e) { /* la pastille attendra l'ouverture */ }
  }

  window.QG_CLUB = {
    ouvrir: ouvrir, demarrer: demarrer,
    quitter: function () { S.ouverte = false; },
    reinitialiser: function () { S.ouverte = false; S.liste = []; S.coord = {}; S.demandes = []; S.gagnants = []; S.infos = {}; S.onglet = 'etudier'; S.cherche = ''; S.ajout = false; }
  };
})();
