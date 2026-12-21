// FLORE 2027 · Dashboard · Rider technique global (vue native, onglets Artistes et Technique)
// Refait le 20/12/2026 à la demande de Morgan : « un rider technique global professionnel », « un onglet par artiste »,
// pour que la direction technique passe d'un plateau à l'autre, contacte les bonnes personnes et sache ce qui manque.
//   · Festival : fiche d'accueil (informations, contacts, principes), fiche technique lue dans le plan d'implantation
//     (outils_docs « implantcad », rubrique Plan), vue d'ensemble des plateaux.
//   · Un onglet par plateau confirmé (les duos qui partagent un plateau n'en font qu'un) : formation, patch list,
//     retours, backline, régie, lumière et vidéo, plateau, écarts avec le devis, points à trancher, ce qui manque,
//     fichiers reçus, contacts ; état du rider (à recevoir, reçu en partie, à valider, validé) et actions.
//   · Planning : passages fermes ; balances, line checks et installations en hypothèses de travail, à caler avec
//     la direction technique (décision de Morgan du 20/12 : aucune heure de balance arrêtée sans elle).
//   · Rider consolidé (21/12, Morgan : « des vrais formats de fiches techniques », « plus de contraste ») : état des
//     fiches, patch commun, retours, planning des balances, backline mutualisé, besoins électriques de la scène.
//     Chaque fiche de plateau montre toutes les rubriques d'une fiche technique française ; une rubrique clé vide
//     s'affiche « Manque » en rouge, les autres « Sans objet » ou « Non précisé ».
//   · Matériel et devis, Points ouverts.
// Données : document de la direction technique (outils_docs « technique-rider », clé RIDERS par plateau) et tables
// des artistes, lus avec les droits de la personne connectée ; rien de réel dans ce fichier. Aucun montant d'artiste.
// Écriture (état, questions, décisions) : rubrique Technique en écriture, sur la seule entrée du plateau, avec contrôle
// de version (le document n'est jamais écrasé par une copie périmée). Aucun mail n'est envoyé d'ici : « Préparer le
// mail » ouvre un brouillon dans la messagerie de la personne. Modèle et PDF : assets/artistes-pdf.js.
(function () {
  'use strict';
  var api = window.FLORE_API, MD = window.FLORE_MD;
  var esc = MD.echapper;
  var FIXES = ['festival', 'consolide', 'planning', 'materiel', 'points'];
  var V = { ouverte: false, M: null, desabonner: [], minuterie: null, onglet: 'festival', decision: null, question: false };

  function X() { return window.FLORE_ART_PDF; }
  function moi() { return (window.QG && window.QG.moi) || { admin: false, acces: [] }; }
  function peut(rubrique, niveau) {
    var m = moi();
    if (m.admin) return true;
    return (m.acces || []).some(function (a) { return a.rubrique === rubrique && !a.cible && (a.niveau === 'ecriture' || niveau !== 'ecriture'); });
  }
  function toast(t, o) { if (window.QG && window.QG.toast) window.QG.toast(t, o); }
  function racine() { return /^#\/technique\//.test(FLORE_ROUTE.hash()) ? 'technique' : 'artistes'; }
  function lien(o) { return '#/' + racine() + '/rider' + (o && o !== 'festival' ? '/' + o : ''); }
  function plateau(id) { return V.M && V.M.plateaux.find(function (p) { return p.id === id; }); }
  function depuisHash() {
    var m = /^#\/(?:artistes|technique)\/rider(?:\/([a-z0-9-]+))?/.exec(FLORE_ROUTE.hash() || '');
    var x = (m && m[1]) || 'festival';
    if (FIXES.indexOf(x) < 0 && V.M) {
      var p = V.M.plateaux.find(function (q) { return q.id === x || q.slugs.indexOf(x) >= 0; });
      x = p ? p.id : 'festival';
    }
    V.onglet = x;
  }
  function confirme(s) { return s === 'confirme' || s === 'contrat_signe'; }
  function contenu(v) {
    var x = X().valeur(v);
    return esc(X().texte(x == null ? '' : x)).replace(/\n/g, '<br>');
  }
  function cellule(v, tag) { return '<' + tag + (tag === 'th' ? ' scope="row"' : '') + (X().aValider(v) ? ' class="rd-valider"' : '') + '>' + contenu(v) + '</' + tag + '>'; }
  function tableau(tete, lignes, classe, cle) {
    var n = tete ? tete.length : 2;
    return '<div class="ar-table rd-table' + (classe ? ' ' + classe : '') + '"><table>' +
      (tete ? '<thead><tr>' + tete.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') + '</tr></thead>' : '') +
      '<tbody>' + lignes.map(function (r) {
        if (r.jour) return '<tr class="rd-jour"><th colspan="' + n + '" scope="colgroup">' + esc(r.jour) + '</th></tr>';
        var cl = r.k === 2 ? ' class="rd-fort"' : r.k === 3 ? ' class="rd-gris"' : r.k === 'fort' ? ' class="rd-marque"' : r.k === 'hyp' ? ' class="rd-hyp"' : '';
        return '<tr' + cl + '>' + r.map(function (v, i) { return cellule(r.aConfirmer && !X().aValider(v) ? [v, 1] : v, i === 0 && cle ? 'th' : 'td'); }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function carte(titre, corps, o) {
    o = o || {};
    return '<section class="ar-carte' + (o.classe ? ' ' + o.classe : '') + '"><div class="ar-carte-tete"><h2>' + esc(titre) + '</h2>' + (o.actions || '') + '</div>' + corps + '</section>';
  }
  function kv(L) { return tableau(null, X().lignes(L, 2), 'rd-cle', true); }
  function grille(L, cols, classe) { return tableau(cols, X().lignes(L, cols.length), classe); }
  function dateFr(iso) { return iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : ''; }
  function telHref(t) { var s = String(t || '').split(/[·;,/(]/)[0].replace(/[^\d+]/g, ''); return s.length >= 6 ? 'tel:' + s : ''; }
  function libEtat(k) {
    var n = (V.M && V.M.dt) || 'la direction technique';
    if (k === 'a_valider') return 'Reçu, à valider par ' + n;
    if (k === 'valide') return 'Validé';
    return X().ETATS_RIDER[k] || 'À recevoir';
  }
  function classeEtat(k) { return k === 'valide' ? 'vert' : k === 'a_valider' ? 'lime' : k === 'partiel' ? 'manque' : 'rouge'; }
  function aCaler() { return (V.M && V.M.aCaler) || 'à caler avec la direction technique'; }

  // ---------------------------------------------------------------- Contacts (cliquables)
  function contacts(L) {
    if (!L.length) return '<p class="ar-note">Aucun contact pour l\'instant.</p>';
    return '<ul class="rd-contacts">' + L.map(function (c) {
      var t = telHref(c[2]);
      return '<li><span class="rd-c-role">' + esc(X().texte(c[0] || '')) + '</span>' +
        '<span class="rd-c-nom">' + esc(X().texte(c[1] || '')) + '</span>' +
        '<span class="rd-c-liens">' + (c[2] ? (t ? '<a href="' + esc(t) + '">' + esc(c[2]) + '</a>' : '<span>' + esc(c[2]) + '</span>') : '') +
        (c[3] ? '<a href="mailto:' + esc(c[3]) + '">' + esc(c[3]) + '</a>' : '') + '</span></li>';
    }).join('') + '</ul>';
  }

  // ---------------------------------------------------------------- Onglets
  function nbOuverts() {
    var n = (V.M.actions || []).length;
    V.M.plateaux.forEach(function (p) { n += X().pointsPlateau(p.r || {}).filter(function (x) { return !x.decision; }).length; });
    return n;
  }
  function onglets() {
    var M = V.M, P = M.plateaux.filter(function (p) { return confirme(p.statut); }), nb = M.technique ? nbOuverts() : 0;
    var o = function (id, lib, extra) {
      var actif = V.onglet === id;
      return '<a class="rd-onglet' + (actif ? ' actif' : '') + '" href="' + lien(id) + '"' + (actif ? ' aria-current="page"' : '') + '>' + lib + (extra || '') + '</a>';
    };
    return '<nav class="rd-onglets" aria-label="Rider technique">' + o('festival', 'Festival') + (M.global ? o('consolide', 'Rider consolidé') : '') +
      '<span class="rd-sep" aria-hidden="true"></span>' +
      P.map(function (p) { return o(p.id, '<span class="rd-pastille ' + classeEtat(p.etat) + '" aria-hidden="true"></span>' + esc(p.nom), '<span class="rd-lu">' + esc(libEtat(p.etat)) + '</span>'); }).join('') +
      '<span class="rd-sep" aria-hidden="true"></span>' +
      o('planning', 'Planning') + (M.materiel ? o('materiel', 'Matériel et devis') : '') + (M.technique ? o('points', 'Points ouverts', nb ? ' <span class="rd-nb">' + nb + '</span>' : '') : '') + '</nav>';
  }

  // ---------------------------------------------------------------- Festival
  function vueFestival() {
    var M = V.M, h = '';
    h += '<div class="ar-grille rd-grille">' +
      carte('Informations générales', tableau(null, M.info.map(function (r) { return r[2] ? [r[0], [r[1], 1]] : [r[0], r[1]]; }), 'rd-cle', true)) +
      carte('Contacts', contacts(M.contacts)) + '</div>';
    if (M.regles.length) h += carte('Principes', tableau(null, M.regles.map(function (r) { return [r[0], r[1]]; }), 'rd-cle', true));
    // Fiche technique du festival, d'après le plan
    if (M.plan && M.plan.R) {
      var blocs = X().RUBRIQUES_PLAN.map(function (k) {
        var g = M.plan.R[k[0]]; if (!g || (!g.notes.length && !g.items.length)) return '';
        return '<div class="rd-plan-bloc"><h3>' + esc(k[1]) + '</h3>' +
          g.notes.map(function (n) { return '<p>' + esc(n) + '</p>'; }).join('') +
          (g.items.length ? '<ul class="rd-plan-items">' + g.items.map(function (x) { return '<li><b>' + x[0] + ' ×</b> ' + esc(x[1]) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
      }).join('');
      h += carte('Fiche technique du festival', '<div class="rd-plan">' + blocs + '</div>' +
        '<p class="ar-note">Lu dans le plan « ' + esc(M.plan.nom) + ' »' + (M.plan.rev ? ', révision ' + esc(String(M.plan.rev)) : '') + (M.plan.maj ? ', mis à jour le ' + esc(dateFr(M.plan.maj)) : '') + '. Le plan fait foi : toute modification se fait dans le plan.</p>',
        { actions: peut('plan', 'lecture') ? '<a class="btn sec petit" href="#/plan">Ouvrir le plan</a>' : '' });
    } else {
      h += carte('Fiche technique du festival', '<p class="ar-note">' + (M.planLisible ? 'Plan d\'implantation illisible pour l\'instant.' : 'La fiche se lit dans le plan d\'implantation, réservé à la rubrique Plan. Avec l\'accès Plan en lecture, elle s\'affiche ici.') + '</p>');
    }
    h += carte('Plateaux, dans l\'ordre de passage', '<div class="ar-table rd-table rd-ensemble"><table><thead><tr>' + X().COL_PLATEAU.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      M.ensemble.map(function (e) {
        var p = plateau(e.id), ok = p && confirme(p.statut);
        return '<tr>' + e.c.map(function (v, i) {
          if (i === 0) return '<th scope="row">' + (ok ? '<a href="' + lien(e.id) + '">' + contenu(v) + '</a>' : contenu(v)) + '</th>';
          if (i === 6) return '<td><span class="tag ' + classeEtat(p ? p.etat : '') + '">' + esc(p ? libEtat(p.etat) : X().valeur(v)) + '</span></td>';
          return cellule(v, 'td');
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>' +
      (M.textes.matrice ? '<p class="ar-note">' + esc(X().texte(M.textes.matrice)) + '</p>' : ''));
    return h;
  }

  // ---------------------------------------------------------------- Un plateau
  function mail(p) {
    var M = V.M, r = p.r || {}, c = (p.contacts.find(function (x) { return x[3]; }) || []);
    var dt = (M.contacts.find(function (x) { return /direction technique/i.test(x[0] || ''); }) || [])[1] || '';
    var pts = X().pointsPlateau(r).filter(function (x) { return !x.decision; });
    var manque = p.manque.filter(function (x) { return !/lignes? à confirmer/.test(x); });
    var prenom = String(c[1] || '').trim().split(/\s+/)[0];
    var corps = 'Bonjour' + (prenom ? ' ' + prenom : '') + ',\n\n' +
      'Je prépare la fiche technique de ' + p.nom + ' pour le FLORE Festival, le samedi 17 avril 2027 à Ainterexpo (Bourg-en-Bresse)' +
      (hasPassage(p) ? ', passage prévu le ' + p.passage.charAt(0).toLowerCase() + p.passage.slice(1) : '') + '.\n\n' +
      (manque.length ? 'Pour la compléter, pourriez-vous me transmettre :\n' + manque.map(function (x) { return '- ' + x; }).join('\n') + '\n\n' : '') +
      (pts.length ? 'J\'aurais aussi besoin de votre avis sur ces points :\n' + pts.map(function (x) { return '- ' + x.t + (x.d ? ' : ' + x.d : ''); }).join('\n') + '\n\n' : '') +
      'Nous calerons ensemble l\'horaire de balance une fois la fiche technique validée.\n\n' +
      'Bien à vous,\n' + (dt ? dt + '\n' : '') + 'Direction technique, FLORE Festival';
    return { a: c[3] || '', sujet: 'FLORE Festival, 17 avril 2027 : fiche technique ' + p.nom, corps: corps.replace(/\u2014/g, ',') };
  }
  function hasPassage(p) { return p.passage && p.passage !== 'À définir'; }
  function vuePlateau(p) {
    var M = V.M, r = p.r || {}, h = '';
    var pts = X().pointsPlateau(r);
    // En-tête : état, horaires, contact, actions
    var etat = '<span class="tag ' + classeEtat(p.etat) + '">' + esc(libEtat(p.etat)) + '</span>' +
      (p.etat === 'valide' && (r.valide_le || r.valide_par) ? '<span class="rd-meta">le ' + esc(dateFr(r.valide_le)) + (r.valide_par ? ' par ' + esc(r.valide_par) : '') + '</span>' : '');
    var choix = M.ecriture ? '<label class="rd-choix"><span>État du rider</span><select data-rd-etat="' + esc(p.id) + '">' +
      Object.keys(X().ETATS_RIDER).map(function (k) { return '<option value="' + k + '"' + (k === p.etat ? ' selected' : '') + '>' + esc(libEtat(k)) + '</option>'; }).join('') + '</select></label>' +
      (p.etat !== 'valide' ? '<button type="button" class="btn lime" data-rd="valider" data-p="' + esc(p.id) + '">Marquer validé</button>' : '') : '';
    var cp = p.contacts.find(function (x) { return x[4] === 'tech'; }) || p.contacts[0];
    var t = cp ? telHref(cp[2]) : '';
    h += '<section class="ar-carte rd-tete">' +
      '<div class="rd-tete-l"><h2>' + esc(p.nom) + '</h2><div class="rd-etat">' + etat + '</div></div>' +
      '<dl class="rd-repere">' +
        '<div><dt>Passage</dt><dd>' + esc(p.passage) + '</dd></div>' +
        '<div><dt>Balance</dt><dd>' + (p.balance ? '<span class="ar-hyp">' + esc(p.balance) + '</span> <span class="tag manque">' + esc(p.balanceTag) + '</span>' : '<span class="tag manque">' + esc('À caler, ' + aCaler().replace(/^à caler /, '')) + '</span>') + '</dd></div>' +
        '<div><dt>Document reçu</dt><dd>' + (r.version ? esc(r.version) : '<span class="tag rouge">Rien reçu</span>') + '</dd></div>' +
        (cp ? '<div><dt>Contact technique</dt><dd>' + esc([cp[1], cp[0] && cp[0] !== 'Contact technique' ? cp[0] : ''].filter(Boolean).join(' · ')) + '</dd></div>' : '') +
      '</dl>' +
      (r.consigne ? '<p class="rd-consigne"><b>Consigne</b> ' + esc(r.consigne) + '</p>' : '') +
      '<div class="rd-actions">' + choix +
        (t ? '<a class="btn sec" href="' + esc(t) + '">Appeler</a>' : '') +
        '<button type="button" class="btn sec" data-rd="mail" data-p="' + esc(p.id) + '">Préparer le mail</button>' +
        '<button type="button" class="btn sec" data-rd="copier" data-p="' + esc(p.id) + '">Copier le texte</button>' +
        '<button type="button" class="btn sec" data-rd="pdf-plateau" data-p="' + esc(p.id) + '">PDF de ce rider</button>' +
      '</div></section>';
    // Ce qui manque et points à trancher en premier : c'est le travail de la direction technique
    h += '<div class="ar-grille rd-grille">' +
      carte('Ce qui manque', p.manque.length ? '<ul class="rd-manque">' + p.manque.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<p class="ar-note">Rien ne manque.</p>', { classe: 'rd-c-manque' }) +
      carte('Points à trancher et questions', pointsHtml(p, pts), { classe: 'rd-c-points', actions: M.ecriture && V.question !== p.id ? '<button type="button" class="btn sec petit" data-rd="question" data-p="' + esc(p.id) + '">Noter une question</button>' : '' }) + '</div>';
    // La fiche technique, rubrique par rubrique (ordre des fiches françaises) : rien n'est caché, ce qui manque se voit
    var S = X().sectionsPlateau(r), parS = {}; S.forEach(function (x) { parS[x.k] = x; });
    var bloc = function (x) {
      if (!x) return '';
      var corps = x.etat === 'manque' ? '<p class="rd-vide manque"><b>Manque</b> Non reçu : à demander au contact technique.</p>'
        : x.etat === 'sans' ? '<p class="rd-vide"><b>Sans objet</b> ' + esc(x.sans) + '</p>'
        : x.etat === 'np' ? '<p class="rd-vide"><b>Non précisé</b> Rien dans les documents reçus.</p>'
        : x.type === 'texte' ? '<p class="rd-texte">' + esc(x.lignes[0]) + '</p>'
        : x.type === 'kv' ? kv(r[x.k])
        : grille(r[x.k], x.cols, 'rd-' + x.type) + (x.type === 'patch' && r.patch_note ? '<p class="ar-note">' + esc(r.patch_note) + '</p>' : '');
      return carte(x.titreN, corps, { classe: 'rd-s-' + x.etat });
    };
    var paire = function (a, b) { return '<div class="ar-grille rd-grille">' + bloc(parS[a]) + (b === 'contacts' ? carte('Contacts', contacts(p.contacts)) : bloc(parS[b])) + '</div>'; };
    h += paire('equipe', 'contacts') + paire('formation', 'implantation') + bloc(parS.patch) + bloc(parS.sorties) + bloc(parS.backline) +
      paire('regie', 'lumiere') + paire('video', 'energie') + paire('loges', 'plateau') + paire('planning', 'echeances');
    if (p.ecarts.length) h += carte('Écarts avec le matériel prévu', tableau(['Poste', 'Besoin', 'Devis GL Events', 'Statut'], p.ecarts, '', true) + '<p class="ar-note">Lignes du tableau Matériel et devis qui citent ce plateau et restent à valider.</p>');
    var docs = carte('Fichiers reçus', p.docs.length ? '<ul class="rd-docs">' + p.docs.map(function (d) {
      return '<li><button type="button" class="rd-doc" data-rd="doc" data-d="' + esc(d.id) + '" data-p="' + esc(p.id) + '"' + (d.chemin ? '' : ' disabled') + '><span>' + esc(d.titre || 'Document') + '</span>' + (d.date_doc ? '<small>' + esc(new Date(d.date_doc + 'T12:00:00').toLocaleDateString('fr-FR')) + '</small>' : '') + '</button></li>';
    }).join('') + '</ul>' : r.ficheDans ? '<p class="rd-texte">' + esc(r.ficheDans) + '</p>' : '<p class="ar-note">Aucune fiche technique en PDF pour l\'instant. ' + (peut('artistes', 'ecriture') ? 'Ajoutez-la dans la fiche de l\'artiste, onglet Documents (catégorie Rider).' : 'L\'organisation l\'ajoute dès réception.') + '</p>');
    var annonce = p.fiche.length ? carte('Annoncé à l\'artiste', tableau(null, p.fiche, 'rd-cle', true) + '<p class="ar-note">Ce que l\'organisation a transmis à l\'artiste (fiche de l\'artiste, onglet Technique).</p>') :
      p.besoins ? carte('Besoins saisis dans la logistique', '<p class="rd-texte">' + esc(p.besoins) + '</p>') : '';
    h += annonce ? '<div class="ar-grille rd-grille">' + docs + annonce + '</div>' : docs;
    if (r.maj_le) h += '<p class="ar-note rd-maj">Rider mis à jour le ' + esc(dateFr(r.maj_le)) + (r.maj_par ? ' par ' + esc(r.maj_par === 'claude' ? 'Claude' : r.maj_par) : '') + '.</p>';
    return h;
  }
  function pointsHtml(p, pts) {
    var M = V.M, h = '';
    if (V.question === p.id) {
      h += '<form class="rd-form" data-rd-form="question" data-p="' + esc(p.id) + '"><label><span>Question</span><input name="t" required maxlength="160" autocomplete="off" placeholder="Ex. : le clavier est-il fourni par l\'artiste ?"></label>' +
        '<label><span>Détail (facultatif)</span><textarea name="d" rows="2" maxlength="600"></textarea></label>' +
        '<div class="rd-form-act"><button type="submit" class="btn lime petit">Ajouter</button><button type="button" class="btn sec petit" data-rd="annuler">Annuler</button></div></form>';
    }
    if (!pts.length) return h + (V.question === p.id ? '' : '<p class="ar-note">Aucun point ouvert.</p>');
    h += '<ul class="rd-points">' + pts.map(function (x) {
      var cle = p.id + ':' + x.id;
      var dec = x.decision ? '<p class="rd-decision"><b>Décision</b> ' + esc(x.decision) + (x.dec && x.dec.le ? ' <small>(' + esc(dateFr(x.dec.le)) + (x.dec.par ? ', ' + esc(x.dec.par) : '') + ')</small>' : '') + '</p>' : '';
      var form = V.decision === cle ? '<form class="rd-form" data-rd-form="decision" data-p="' + esc(p.id) + '" data-x="' + esc(x.id) + '"><label><span>Décision</span><input name="t" required maxlength="300" autocomplete="off" value="' + esc(x.decision || '') + '"></label>' +
        '<div class="rd-form-act"><button type="submit" class="btn lime petit">Enregistrer</button><button type="button" class="btn sec petit" data-rd="annuler">Annuler</button></div></form>' : '';
      return '<li class="' + (x.decision ? 'regle' : '') + '"><div class="rd-p-t"><b>' + esc(x.t) + '</b>' +
        '<span class="rd-p-src">' + (x.source === 'dt' ? 'Question' + (x.par ? ' de ' + esc(x.par) : '') + (x.le ? ' le ' + esc(dateFr(x.le)) : '') : 'Relevé par l\'organisation') + '</span></div>' +
        (x.d ? '<p>' + esc(x.d) + '</p>' : '') + dec + form +
        (M.ecriture && V.decision !== cle ? '<button type="button" class="rd-lien" data-rd="decider" data-p="' + esc(p.id) + '" data-x="' + esc(x.id) + '">' + (x.decision ? 'Modifier la décision' : 'Noter la décision') + '</button>' : '') + '</li>';
    }).join('') + '</ul>';
    return h;
  }

  // ---------------------------------------------------------------- Rider consolidé (21/12/2026) : toutes les fiches réunies
  function vueConsolide() {
    var M = V.M, G = M.global, h = '';
    var lienP = function (nom) { var q = G.plateaux.find(function (x) { return x.nom === nom; }); return q ? '<a href="' + lien(q.id) + '">' + esc(nom) + '</a>' : esc(nom); };
    // État des fiches
    h += carte('État des fiches', '<div class="ar-table rd-table rd-etat-fiches"><table><thead><tr><th scope="col">Plateau</th><th scope="col">Passage</th><th scope="col">Rider</th><th scope="col">Ce qui manque</th></tr></thead><tbody>' +
      M.plateaux.filter(function (p) { return confirme(p.statut); }).map(function (p) {
        return '<tr><th scope="row"><a href="' + lien(p.id) + '">' + esc(p.nom) + '</a></th><td>' + esc(p.passage) + '</td><td><span class="tag ' + classeEtat(p.etat) + '">' + esc(libEtat(p.etat)) + '</span></td>' +
          '<td>' + (p.manque.length ? '<b class="rd-nb-manque">' + p.manque.length + '</b> ' + esc(p.manque.slice(0, 2).join(' ; ')) + (p.manque.length > 2 ? '…' : '') : 'Rien') + '</td></tr>';
      }).join('') + '</tbody></table></div>');
    // Patch commun
    h += carte('Patch commun · ' + G.patch.max + ' entrées au plus sur un plateau', G.patch.lignes.length
      ? '<div class="ar-table rd-table rd-matrice"><table><thead><tr><th scope="col">N°</th>' + G.patch.cols.map(function (c) { return '<th scope="col">' + lienP(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        G.patch.lignes.map(function (r) { return '<tr>' + r.map(function (v, i) { return i ? cellule(v, 'td') : '<th scope="row">' + esc(v) + '</th>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' +
        '<p class="ar-note">Numérotation de chaque fiche, source puis micro ou DI. ' + (G.patch.sans.length ? 'Sans patch reçu : ' + esc(G.patch.sans.join(', ')) + '.' : '') + '</p>'
      : '<p class="rd-vide manque"><b>Manque</b> Aucun patch reçu.</p>');
    // Retours
    var maxIe = Math.max.apply(null, G.retours.map(function (x) { return x.ie; }).concat(0)), maxWe = Math.max.apply(null, G.retours.map(function (x) { return x.we; }).concat(0));
    var retours = '<div class="ar-table rd-table"><table><thead><tr><th scope="col">Plateau</th><th scope="col" class="rd-num">In-ear stéréo</th><th scope="col" class="rd-num">Wedges</th><th scope="col">Remarque</th></tr></thead><tbody>' +
      G.retours.map(function (x) {
        return '<tr><th scope="row">' + lienP(x.nom) + '</th>' + (x.vide ? '<td class="rd-num"><span class="tag rouge">À recevoir</span></td><td></td><td>Aucun retour précisé</td>'
          : '<td class="rd-num">' + x.ie + '</td><td class="rd-num">' + x.we + '</td><td>' + (x.doute ? '<span class="tag manque">Une ligne au moins à confirmer</span>' : '') + '</td>') + '</tr>';
      }).join('') + '<tr class="rd-fort"><th scope="row">Besoin maximal</th><td class="rd-num">' + maxIe + '</td><td class="rd-num">' + maxWe + '</td><td>Sur un même plateau</td></tr></tbody></table></div>';
    // Planning des balances
    var bal = '<div class="ar-table rd-table"><table><thead><tr><th scope="col">Plateau</th><th scope="col">Passage</th><th scope="col">Demandé dans la fiche</th><th scope="col">Créneau de travail</th></tr></thead><tbody>' +
      G.balances.map(function (x) {
        return '<tr><th scope="row">' + lienP(x.nom) + '</th><td>' + esc(x.passage) + '</td><td class="rd-pre">' + (x.demande ? esc(x.demande) : '<span class="tag manque">Non précisé</span>') + '</td>' +
          '<td>' + (x.creneau ? '<span class="ar-hyp">' + esc(x.creneau) + '</span><br><span class="tag manque">' + esc(x.tag) + '</span>' : '<span class="tag manque">À caler</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    h += carte('Retours', retours);
    var balCarte = carte('Planning des balances', bal + '<p class="ar-note">Rien n\'est arrêté : les créneaux sont des hypothèses de travail.</p>');
    // Backline mutualisé
    var noms = G.plateaux.map(function (x) { return x.nom; });
    h += carte('Backline mutualisé · fourni par le festival', '<div class="ar-table rd-table rd-mutualise"><table><thead><tr><th scope="col">Élément</th>' +
      noms.map(function (n) { return '<th scope="col" class="rd-num">' + lienP(n) + '</th>'; }).join('') + '<th scope="col" class="rd-num">Besoin max</th></tr></thead><tbody>' +
      G.backline.map(function (b) {
        return '<tr' + (b.doute ? ' class="rd-doute"' : '') + ' title="' + esc(b.rem.join(' ; ')) + '"><th scope="row">' + esc(b.nom) + (b.doute ? ' <span class="tag manque">à confirmer</span>' : '') + '</th>' +
          b.q.map(function (q) { return '<td class="rd-num">' + (q || '<span class="rd-zero">·</span>') + '</td>'; }).join('') + '<td class="rd-num rd-max">' + b.max + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="ar-note">Besoin max : le plus grand nombre demandé par un même plateau, les plateaux se succédant. Le détail de chaque ligne est dans la fiche du plateau.</p>' +
      (G.apporte.length ? '<h3 class="rd-sous">Apporté par les artistes</h3>' + tableau(['Élément', 'Plateau', 'Remarque'], G.apporte.map(function (x) { var r = [x[0], x[1], x[2]]; if (x[3]) r.aConfirmer = true; return r; })) : ''));
    h += balCarte;
    // Loges
    h += carte('Loges', '<div class="ar-table rd-table"><table><thead><tr><th scope="col">Plateau</th><th scope="col">Loge</th></tr></thead><tbody>' +
      G.loges.map(function (x) {
        return '<tr><th scope="row">' + lienP(x.nom) + '</th>' + (x.loge ? '<td' + (x.doute ? ' class="rd-valider"' : '') + '>' + esc(x.loge) + '</td>' : '<td><span class="tag manque">À préciser</span></td>') + '</tr>';
      }).join('') + '</tbody></table></div>');
    // Énergie
    h += carte('Besoins électriques de la scène', G.energie.length ? tableau(['Où', 'Alimentation', 'Usage', 'Source'], G.energie) +
      (M.planLisible ? '' : '<p class="ar-note">Les arrivées dessinées dans le plan d\'implantation s\'affichent avec l\'accès Plan en lecture.</p>') : '<p class="rd-vide manque"><b>Manque</b> Aucun besoin électrique précisé.</p>');
    return h;
  }

  // ---------------------------------------------------------------- Planning, matériel, points ouverts
  function vuePlanning() {
    var M = V.M;
    return '<p class="rd-bandeau"><b>Balances, line checks et installations : hypothèses de travail, ' + esc(aCaler()) + '.</b> Aucun horaire de balance n\'est communiqué aux artistes tant qu\'il n\'est pas calé. Les horaires de passage sont ceux du line-up.</p>' +
      carte('Planning de la journée', tableau(['Horaire', 'Durée', 'Plateau', 'Remarques'], M.planning, 'rd-planning') +
        '<p class="ar-note">Sur fond marine : les concerts. En italique : les hypothèses de travail. En gris : changements et repères.</p>');
  }
  function vueMateriel() {
    var M = V.M;
    return carte('Matériel et devis GL Events', tableau(['Poste', 'Besoin maximum', 'Demandé par', 'Devis GL Events', 'Statut'], M.materiel, 'rd-materiel', true) +
      (M.textes.materiel ? '<p class="ar-note">' + esc(X().texte(M.textes.materiel)) + '</p>' : ''));
  }
  function vuePoints() {
    var M = V.M, h = '', L = [];
    M.plateaux.forEach(function (p) {
      X().pointsPlateau(p.r || {}).filter(function (x) { return !x.decision; }).forEach(function (x) { L.push([p, x]); });
    });
    h += carte('À trancher, plateau par plateau', L.length ? '<ul class="rd-points">' + L.map(function (y) {
      var ok = confirme(y[0].statut);
      return '<li><div class="rd-p-t"><b>' + esc(y[1].t) + '</b>' + (ok ? '<a class="rd-p-src" href="' + lien(y[0].id) + '">' + esc(y[0].nom) + '</a>' : '<span class="rd-p-src">' + esc(y[0].nom) + '</span>') + '</div>' + (y[1].d ? '<p>' + esc(y[1].d) + '</p>' : '') + '</li>';
    }).join('') + '</ul>' : '<p class="ar-note">Aucun point ouvert sur les plateaux.</p>');
    if (M.actions && M.actions.length) h += carte('Points ouverts du document technique', tableau(['Point', 'Artiste', 'Action', 'Échéance'], M.actions, '', true));
    return h;
  }

  // ---------------------------------------------------------------- Rendu
  function rendre() {
    var z = document.getElementById('rd-vue'); if (!z || !V.ouverte || !V.M) return;
    depuisHash();
    var M = V.M, art = racine() === 'artistes';
    var lineup = art && window.QG_ARTISTES && window.QG_ARTISTES.visible();
    var p = plateau(V.onglet);
    var corps = V.onglet === 'consolide' && M.global ? vueConsolide() : V.onglet === 'planning' ? vuePlanning() : V.onglet === 'materiel' && M.materiel ? vueMateriel() : V.onglet === 'points' && M.technique ? vuePoints() : p ? vuePlateau(p) : vueFestival();
    z.innerHTML = '<div class="titre-vue ar-titre"><h1>Rider technique global</h1><p>' + esc(X().texte('Scène du festival' + (M.version ? ' · ' + M.version : ''))) + '</p>' +
        '<div class="ar-titre-act">' + (lineup ? '<a class="btn sec" href="#/artistes/lineup">Line-up</a>' : '') +
        '<button type="button" class="btn lime" data-rd="pdf">PDF complet</button></div></div>' +
      onglets() +
      (M.technique ? '' : '<p class="rd-bandeau">Le document de la direction technique (plateaux, matériel, points ouverts) est réservé à la rubrique Technique. Seuls les horaires et les fiches des artistes s\'affichent.</p>') +
      '<div class="rd-corps">' + corps + '</div>';
    // Au téléphone, l'onglet ouvert reste visible dans la bande d'onglets
    var nav = z.querySelector('.rd-onglets'), a = nav && nav.querySelector('.rd-onglet.actif');
    if (a && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, a.offsetLeft - (nav.clientWidth - a.clientWidth) / 2);
  }

  async function lire() {
    V.M = await X().modeleRider();
    rendre();
  }
  function relire() {
    clearTimeout(V.minuterie);
    V.minuterie = setTimeout(function () {
      if (!V.ouverte) return;
      // Une saisie en cours n'est jamais effacée par une mise à jour venue d'ailleurs
      var z = document.getElementById('rd-vue'), a = document.activeElement;
      if (V.question || V.decision || (z && a && z.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) { relire(); return; }
      X().viderCache();
      lire().catch(function () { /* on garde l'affichage */ });
    }, 1500);
  }

  // ---------------------------------------------------------------- Écriture : la seule entrée du plateau, contrôle de version
  async function ecrire(id, f) {
    var c = api.client, p = plateau(id);
    for (var essai = 0; essai < 3; essai++) {
      var r = await c.from('outils_docs').select('donnees,version').eq('outil', 'technique-rider').eq('chemin', 'donnees').eq('doc_id', 'rider').maybeSingle();
      if (r.error) throw r.error;
      if (!r.data) throw new Error('Document technique introuvable');
      var d = r.data.donnees || {};
      d.RIDERS = d.RIDERS || {};
      var e = d.RIDERS[id] = d.RIDERS[id] || { slugs: p ? p.slugs : [id], nom: p ? p.nom : id };
      f(e);
      e.maj_le = new Date().toISOString(); e.maj_par = moi().email || '';
      var u = await c.from('outils_docs').update({ donnees: d }).eq('outil', 'technique-rider').eq('chemin', 'donnees').eq('doc_id', 'rider').eq('version', r.data.version).select('version');
      if (u.error) throw u.error;
      if (u.data && u.data.length) { X().viderCache(); return true; }
    }
    throw new Error('Le document a changé pendant l\'enregistrement. Réessayez.');
  }
  function apres(promesse, message) {
    return promesse.then(function () { toast(message); return lire(); }, function (e) {
      toast(e && /RLS|permission|42501/i.test(String((e && (e.message || e.code)) || '')) ? 'Votre compte ne peut pas modifier le rider.' : (e && e.message) || 'Enregistrement impossible pour l\'instant.', { type: 'erreur' });
      rendre();
    });
  }
  function changerEtat(id, k) {
    return apres(ecrire(id, function (e) {
      e.etat = k;
      if (k === 'valide') { e.valide_le = new Date().toISOString(); e.valide_par = moi().email || ''; }
      else { delete e.valide_le; delete e.valide_par; }
    }), k === 'valide' ? 'Rider marqué validé' : 'État enregistré : ' + libEtat(k));
  }

  // ---------------------------------------------------------------- Actions
  function copier(texte) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(texte).then(function () { toast('Texte copié'); }, function () { toast('Copie impossible', { type: 'erreur' }); });
    toast('Copie impossible', { type: 'erreur' });
  }
  async function preparerMail(b, p) {
    var r = p.r || {};
    if (r.retenir && window.FLORE_UI && FLORE_UI.confirmer) {
      var ok = await FLORE_UI.confirmer(b, { texte: 'Consigne : ' + (r.consigne || 'ne rien envoyer pour l\'instant'), consequence: 'Le brouillon s\'ouvre dans votre messagerie, rien ne part sans vous.', ok: 'Préparer quand même' });
      if (!ok) return;
    }
    var m = mail(p);
    location.href = 'mailto:' + encodeURIComponent(m.a).replace(/%40/g, '@') + '?subject=' + encodeURIComponent(m.sujet) + '&body=' + encodeURIComponent(m.corps);
  }
  function ouvrirDoc(p, id) {
    var L = p.docs.filter(function (d) { return d.chemin; });
    if (!L.length || !window.FLORE_UI || !FLORE_UI.visionneuse) return;
    FLORE_UI.visionneuse.ouvrir({ titre: 'Fichiers reçus · ' + p.nom, index: Math.max(0, L.findIndex(function (d) { return d.id === id; })), elements: L.map(function (d) {
      return { titre: d.titre || 'Document', sous: d.date_doc ? new Date(d.date_doc + 'T12:00:00').toLocaleDateString('fr-FR') : '', format: d.type_mime || '', nom: String(d.chemin).split('/').pop(),
        url: async function () { var r = await api.client.storage.from('artistes').createSignedUrl(d.chemin, 600); if (r.error) throw new Error('Document illisible pour l\'instant.'); return r.data.signedUrl; } };
    }) });
  }
  function clic(ev) {
    var b = ev.target.closest('[data-rd]'); if (!b || !V.ouverte) return;
    var a = b.getAttribute('data-rd'), p = plateau(b.getAttribute('data-p'));
    if (a === 'pdf') X().avecBouton(b, function () { return X().rider(V.M); });
    else if (a === 'pdf-plateau' && p) X().avecBouton(b, function () { return X().rider(V.M, p.id); });
    else if (a === 'valider' && p) { b.disabled = true; changerEtat(p.id, 'valide'); }
    else if (a === 'mail' && p) preparerMail(b, p);
    else if (a === 'copier' && p) { var m = mail(p); copier('Objet : ' + m.sujet + '\n\n' + m.corps); }
    else if (a === 'doc' && p) ouvrirDoc(p, b.getAttribute('data-d'));
    else if (a === 'question' && p) { V.question = p.id; V.decision = null; rendre(); var i = document.querySelector('#rd-vue [data-rd-form="question"] input'); if (i) i.focus(); }
    else if (a === 'decider' && p) { V.decision = p.id + ':' + b.getAttribute('data-x'); V.question = false; rendre(); var j = document.querySelector('#rd-vue [data-rd-form="decision"] input'); if (j) j.focus(); }
    else if (a === 'annuler') { V.question = false; V.decision = null; rendre(); }
  }
  function changement(ev) {
    var s = ev.target.closest('[data-rd-etat]'); if (!s || !V.ouverte) return;
    s.disabled = true; changerEtat(s.getAttribute('data-rd-etat'), s.value);
  }
  function envoi(ev) {
    var f = ev.target.closest('[data-rd-form]'); if (!f) return;
    ev.preventDefault();
    var id = f.getAttribute('data-p'), t = (f.elements.t.value || '').trim(); if (!t) return;
    var bt = f.querySelector('[type="submit"]'); if (bt) bt.disabled = true;
    var qui = moi().email || '', quand = new Date().toISOString();
    if (f.getAttribute('data-rd-form') === 'question') {
      var d = (f.elements.d.value || '').trim();
      V.question = false;
      apres(ecrire(id, function (e) { (e.points = e.points || []).push({ id: 'q' + Date.now().toString(36), t: t, d: d, le: quand, par: qui }); }), 'Question notée');
    } else {
      var x = f.getAttribute('data-x');
      V.decision = null;
      apres(ecrire(id, function (e) {
        if (/^t\d+$/.test(x)) { e.decisions = e.decisions || {}; e.decisions[x] = { t: t, le: quand, par: qui }; }
        else { var q = (e.points || []).find(function (y) { return y.id === x; }); if (q) { q.decision = t; q.reglee_le = quand; q.reglee_par = qui; } }
      }), 'Décision notée');
    }
  }

  // ---------------------------------------------------------------- Interface avec outils.js
  function suivre() {
    if (!V.ouverte || !/^#\/(artistes|technique)\/rider\b/.test(FLORE_ROUTE.hash() || '')) return;
    var avant = V.onglet; depuisHash();
    if (avant !== V.onglet) { V.question = false; V.decision = null; window.scrollTo(0, 0); }
    rendre();
  }
  async function ouvrir(conteneur) {
    V.ouverte = true; V.question = false; V.decision = null;
    conteneur.innerHTML = '<div class="ar rd" id="rd-vue"><div class="chargement">Chargement…</div></div>';
    var z = document.getElementById('rd-vue');
    z.addEventListener('click', clic); z.addEventListener('change', changement); z.addEventListener('submit', envoi);
    window.addEventListener('hashchange', suivre);
    try { await lire(); } catch (e) {
      var z2 = document.getElementById('rd-vue');
      if (V.ouverte && z2) z2.innerHTML = '<div class="vide">Lecture impossible pour l\'instant. Vérifiez votre connexion.</div>';
      return;
    }
    if (!V.ouverte) return;
    var c = api.client;
    [['artistes'], ['artistes_logistique'], ['artistes_docs'], ['outils_docs', 'outil=eq.technique-rider']].forEach(function (t) {
      var o = { event: '*', schema: 'public', table: t[0] }; if (t[1]) o.filter = t[1];
      var ch = c.channel('qg-rider-' + t[0] + '-' + Math.random().toString(36).slice(2)).on('postgres_changes', o, relire).subscribe();
      V.desabonner.push(function () { try { c.removeChannel(ch); } catch (e) { /* déjà fermé */ } });
    });
  }
  function quitter() {
    V.ouverte = false; clearTimeout(V.minuterie);
    window.removeEventListener('hashchange', suivre);
    V.desabonner.forEach(function (f) { f(); }); V.desabonner = [];
  }
  window.QG_ARTISTES_RIDER = {
    ouvrir: ouvrir, quitter: quitter,
    visible: function () { return !!api && !!window.FLORE_ART_PDF && (peut('artistes', 'lecture') || peut('technique', 'lecture')); }
  };
})();
