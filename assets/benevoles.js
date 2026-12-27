// FLORE QG · Bénévoles (rubrique « equipes ») : qui vient ? (refait le 26/12/2026, demande de Morgan)
// Une seule liste, une carte par personne, trois gestes : oui, plus tard, non. Le conseil donne sa raison et le poste qui
// manque le plus ; un oui place la personne et prépare son pass. La réponse est écrite d'avance et ne part jamais seule.
// Vues : /benevoles (à décider), /benevoles/plus-tard, /benevoles/equipe, /benevoles/recruter (assets/recrutement.js), /benevoles/merci.
// Tout passe par le socle commun (assets/equipe-commun.js). Aucune donnée dans ce fichier.
(function () {
  'use strict';
  var Q = window.FLORE_EQUIPE, UI = window.FLORE_UI, PASS = window.FLORE_PASS, esc = Q.esc;
  var S = { ouverte: false, ctx: {}, vue: 'decider', cle: '', choix: {}, fait: null, q: '', occupe: false, stop: null, taille: 60 };
  var VUES = [['decider', 'À décider', ''], ['plus-tard', 'Plus tard', 'plus-tard'], ['equipe', 'Dans l’équipe', 'equipe'], ['refus', 'Pas retenus', 'refus']];
  var EXP = { true: 'Oui', false: 'Non, première fois' };

  function peut(niv) { var m = (window.QG && window.QG.moi) || {}; return m.admin || (m.acces || []).some(function (a) { return a.rubrique === 'equipes' && (niv !== 'ecriture' || a.niveau === 'ecriture'); }); }
  function ecriture() { return !!S.ctx.ecriture && !S.ctx.apercu; }
  function depuis(d) {
    var x = new Date(d), h = Q.maintenant(), j = Math.floor((new Date(h).setHours(0, 0, 0, 0) - new Date(x).setHours(0, 0, 0, 0)) / 864e5);
    return j < 1 ? 'aujourd’hui à ' + Q.heureDe(x) : j === 1 ? 'hier' : j < 7 ? 'il y a ' + j + ' jours' : 'le ' + x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  }
  function listes() {
    var C = Q.candidatures(), M = Q.modele();
    return { decider: C.filter(function (c) { return c.statut === 'candidat'; }), 'plus-tard': C.filter(function (c) { return c.statut === 'en_attente'; }), equipe: M.personnes.filter(function (p) { return p.statut === 'accepte'; }),
      refus: M.demandes.filter(function (d) { return d.statut === 'refusee'; }).map(function (d) { return { demande: d.id, prenom: d.prenom || String(d.email).split('@')[0], nom: d.nom, le: d.traite_le || d.cree_le }; }).concat(M.personnes.filter(function (p) { return p.statut === 'refuse'; }).map(function (p) { return { id: p.id, prenom: p.prenom, nom: p.nom, le: p.statut_le || p.cree_le }; })).sort(function (a, b) { return String(b.le).localeCompare(String(a.le)); }) };
  }

  // ------------------------------------------------------------------ L'écran
  function rendre() {
    var z = document.getElementById('bn'); if (!z || !S.ouverte) return;
    if (S.vue === 'recruter') return;
    var L = listes();
    z.innerHTML = tete(L) + (S.vue === 'equipe' ? vueEquipe(L.equipe) : S.vue === 'refus' ? vueRefus(L.refus) : S.vue === 'merci' ? vueMerci() : vueDecider(L[S.vue]));
    // Au téléphone, les noms défilent sur une ligne : celui qu'on regarde reste visible
    var file = z.querySelector('.bn-file'), ici = file && file.querySelector('[aria-current]'); if (ici && file.scrollWidth > file.clientWidth) file.scrollLeft = ici.offsetLeft - file.offsetLeft - 12;
  }
  function tete(L) {
    return '<header class="eq-tete"><h1>Bénévoles</h1><nav class="eq-onglets" aria-label="Bénévoles">' + VUES.map(function (v) {
      var n = L[v[0]].length; if ((v[0] === 'plus-tard' || v[0] === 'refus') && !n && S.vue !== v[0]) return '';
      return '<a href="#/benevoles' + (v[2] ? '/' + v[2] : '') + '"' + (S.vue === v[0] ? ' aria-current="page"' : '') + '>' + v[1] + (n ? ' <b>' + n + '</b>' : '') + '</a>';
    }).join('') + (Q.jourJ() === 'apres' || S.vue === 'merci' ? '<a href="#/benevoles/merci"' + (S.vue === 'merci' ? ' aria-current="page"' : '') + '>Merci</a>' : '') + '</nav></header>';
  }

  // ------------------------------------------------------------------ Décider
  function vueDecider(L) {
    var c = L.filter(function (x) { return x.cle === S.cle; })[0] || L[0];
    S.cle = c ? c.cle : '';
    return bandeau() + '<div class="bn-cadre' + (L.length > 1 ? '' : ' bn-seul') + '">' + (L.length > 1 ? file(L) : '') +
      (c ? carte(c, L) : '<section class="bn-fini"><h2>' + (S.vue === 'decider' ? 'Tout le monde a sa réponse.' : 'Personne n’est mis de côté.') + '</h2><p>' + (S.vue === 'decider' ? 'La prochaine candidature arrivera ici, et la pastille du menu te préviendra.' : 'Quelqu’un que tu gardes pour plus tard t’attendra ici.') + '</p></section>') + manque() + '</div>';
  }
  function file(L) {
    return '<ul class="bn-file" aria-label="Candidatures">' + L.map(function (c) {
      var k = Q.conseil(c), t = { oui: 'Conseil : oui', plus_tard: 'Conseil : plus tard', non: 'Conseil : non', deja: 'Adresse déjà connue' }[k.avis];
      return '<li><button type="button" data-bn="voir" data-cle="' + esc(c.cle) + '"' + (c.cle === S.cle ? ' aria-current="true"' : '') + '><b>' + esc(Q.nom(c)) + '</b><small class="bn-a-' + k.avis + '">' + t + '</small></button></li>';
    }).join('') + '</ul>';
  }
  function moments(c) {
    var D = Q.dispos(c);
    return '<ul class="bn-moments">' + Q.SERVICES.map(function (s) {
      var milieu = [s.plage[0] + 90, s.plage[1] - 90]; if (milieu[1] <= milieu[0]) milieu = [s.plage[0] + 10, s.plage[1] - 10];
      var oui = Q.couvre(D, milieu);
      return '<li class="' + (oui ? 'on' : '') + '"><b>' + esc(s.nom.split(', ')[0]) + '</b><span>' + esc(s.nom.split(', ')[1]) + '</span><em>' + (oui ? 'Libre' : D.length ? 'Non' : 'On ne sait pas') + '</em></li>';
    }).join('') + '</ul>';
  }
  function carte(c, L) {
    var k = Q.conseil(c), P = k.postes, choisi = S.choix[c.cle] === undefined ? (P[0] ? P[0].po.id : '') : S.choix[c.cle], po = Q.poste(choisi), i = L.indexOf(c);
    var titre = { oui: 'Dis oui.', plus_tard: 'Garde pour plus tard.', non: 'Dis non.', deja: 'Tu connais déjà cette adresse.' }[k.avis];
    var faits = [['Envie', (c.missions || []).map(function (m) { return Q.MISSIONS[m] || m; }).join(', ')], ['Déjà bénévole', EXP[c.experience]], ['18 ans le jour J', c.majeur === true ? 'Oui' : c.majeur === false ? 'Non' : 'À confirmer'], ['La dernière fois', c.deja && /^(refuse|retire)$/.test(c.deja.statut) ? (c.deja.statut === 'refuse' ? 'Réponse non, ' : 'A quitté l’équipe, ') + depuis(c.deja.statut_le) : '']].filter(function (f) { return f[1]; });
    var non = k.avis === 'non';
    return '<article class="bn-carte" data-cle="' + esc(c.cle) + '"><header><h2>' + esc(Q.nom(c)) + '</h2><p>Candidature ' + esc(depuis(c.le)) + '</p>' + (L.length > 1 ? '<span class="bn-rang">' + (i + 1) + ' sur ' + L.length + '</span>' : '') + '</header>' +
      moments(c) + '<dl class="bn-faits">' + faits.map(function (f) { return '<div><dt>' + f[0] + '</dt><dd' + (f[1] === 'Non' ? ' class="non"' : '') + '>' + esc(f[1]) + '</dd></div>'; }).join('') + '</dl>' +
      (c.mot ? (SANTE.test(c.mot) ? '<details class="bn-prive"><summary>Son mot parle de santé : le lire</summary><blockquote>' + esc(c.mot) + '</blockquote></details>' : '<blockquote>' + esc(c.mot) + '</blockquote>') : '') +
      '<div class="bn-conseil bn-c-' + k.avis + '"><p><b>' + titre + '</b> ' + esc(k.raison) + '</p>' +
      (P.length && k.avis !== 'non' ? '<fieldset><legend>Son poste</legend>' + P.map(function (x) { return option(c, x.po.id, choisi, x.po.nom, Q.quand(x.po), 'il manque ' + Q.pluriel(x.n, 'personne')); }).join('') + option(c, '', choisi, 'Choisir plus tard', '', '') + '</fieldset>' : '') + '</div>' +
      (ecriture() ? '<div class="bn-gestes">' + (k.avis === 'deja'
        ? '<button type="button" class="bn-g bn-g-oui" data-bn="ranger">Ranger<small>Sa fiche ne change pas</small></button><button type="button" class="bn-g" data-bn="fiche" data-p="' + esc(c.deja.id) + '">Voir sa fiche</button></div>'
        : '<button type="button" class="bn-g bn-g-oui" data-bn="oui"' + (non ? ' disabled' : '') + '>Oui' + (po && !non ? '<small>' + esc(po.nom) + '</small>' : '') + '</button>' +
          (S.vue === 'plus-tard' ? '' : '<button type="button" class="bn-g" data-bn="plus_tard">Plus tard</button>') +
          '<button type="button" class="bn-g bn-g-non' + (non ? ' bn-plein' : '') + '" data-bn="non">Non</button></div>') : '') + '</article>';
  }
  function option(c, v, choisi, t, h, n) { return '<label' + (v === choisi ? ' class="on"' : '') + '><input type="radio" name="bn-poste" value="' + esc(v) + '" data-cle="' + esc(c.cle) + '"' + (v === choisi ? ' checked' : '') + '><span><b>' + esc(t) + '</b>' + (h ? esc(h) : '') + '</span>' + (n ? '<em>' + esc(n) + '</em>' : '') + '</label>'; }

  // Ce qui vient d'être décidé : la suite est là, sans quitter l'écran
  function bandeau() {
    var f = S.fait; if (!f) return '';
    var p = f.personne && Q.personne(f.personne), L = p ? Q.postesDe(p) : [], X = f.decision === 'oui' && p ? Q.meilleurs(p, 1)[0] : null;
    var t = f.decision === 'oui' ? 'est dans l’équipe' + (L.length ? ' : ' + L.map(function (x) { return x.po.nom + ', ' + Q.quand(x.po); }).join(', puis ') : ', sans poste pour l’instant') : f.decision === 'non' ? 'n’est pas dans l’équipe. Ses informations s’effacent le 17 juillet 2027' : 'attend dans « Plus tard »';
    return '<section class="bn-fait bn-f-' + f.decision + '" aria-live="polite"><p><b>' + esc(f.nom) + '</b> ' + esc(t) + '.</p><div>' +
      (X && L.length ? '<button type="button" class="ui-btn" data-bn="aussi" data-po="' + esc(X.po.id) + '">Ajouter aussi : ' + esc(X.po.nom) + '</button>' : '') +
      '<button type="button" class="ui-btn" data-bn="reponse">Lire la réponse</button>' +
      (f.decision === 'oui' && p ? '<button type="button" class="ui-btn" data-bn="pass" data-p="' + esc(p.id) + '">Voir son pass</button>' : '') +
      '<button type="button" class="ui-btn" data-bn="annuler">Annuler</button></div></section>';
  }
  function manque() {
    // Le même compte que l'Organigramme : toutes les places vides. Si certaines ne sont pas pour un bénévole, on le dit.
    var M = Q.modele(), n = {}, tot = 0, autres = 0;
    M.postes.forEach(function (po) { var l = Q.libres(po); n[Q.service(po)] = (n[Q.service(po)] || 0) + l; tot += l; if (!Q.benevole(po)) autres += l; });
    if (!tot) return '';
    return '<aside class="bn-manque"><h2>Il manque ' + Q.pluriel(tot, 'personne') + '</h2>' + (autres ? '<p>' + (tot > autres ? Q.pluriel(tot - autres, 'bénévole') + ' et ' : '') + Q.pluriel(autres, 'personne') + ' de l’équipe permanente</p>' : '') + '<ul>' + Q.SERVICES.filter(function (s) { return n[s.id]; }).map(function (s) {
      return '<li><a href="#/organigramme/postes/' + s.id + '"><span>' + esc(s.nom) + '</span><b>' + n[s.id] + '</b></a></li>';
    }).join('') + '</ul><a class="ui-btn" href="#/benevoles/recruter">Recruter</a></aside>';
  }

  // ------------------------------------------------------------------ Dans l'équipe
  var ORDRE = { placer: 0, imprimer: 1, pointer: 2, present: 3, pret: 4, merci: 5 };
  function vueEquipe(L) {
    var q = Q.norm(S.q), R = L.filter(function (p) { var e = Q.equipe(p.equipe_id); return !q || Q.norm([Q.nom(p), e && e.nom, Q.postesDe(p).map(function (x) { return x.po.nom; }).join(' ')].join(' ')).indexOf(q) >= 0; }).map(function (p) { return { p: p, s: Q.etape(p) }; });
    R.sort(function (a, b) { return (ORDRE[a.s.cle] - ORDRE[b.s.cle]) || String(a.p.prenom).localeCompare(String(b.p.prenom), 'fr'); });
    return '<div class="bn-outils"><input type="search" class="eq-champ" id="bn-q" placeholder="Un nom, une équipe, un poste" aria-label="Chercher dans l’équipe" value="' + esc(S.q) + '"><button type="button" class="ui-btn" data-bn="ajouter">Ajouter quelqu’un</button></div>' +
      '<ul class="eq-lignes">' + R.slice(0, S.taille).map(function (x) {
        var p = x.p, e = Q.equipe(p.equipe_id), P = Q.postesDe(p);
        var chef = !P.length && Q.dirige(p);
        return '<li><button type="button" data-bn="fiche" data-p="' + esc(p.id) + '"><i style="background:' + Q.style(e).couleur + '"></i><span class="eq-l-nom"><b>' + esc(Q.nom(p)) + '</b><small>' + esc(Q.nomEquipe(e)) + '</small></span><span class="eq-l-poste">' + (P.length ? P.map(function (y) { return '<span>' + esc(y.po.nom) + ' <small>' + esc(Q.quand(y.po, true)) + '</small></span>'; }).join('') : chef ? '<span>Dirige l’équipe</span>' : '') + '</span><span class="eq-l-etat' + (x.s.cle === 'placer' ? ' eq-agir' : '') + '">' + esc(x.s.etat) + '</span></button></li>';
      }).join('') + '</ul>' + (R.length > S.taille ? '<p><button type="button" class="ui-btn" data-bn="plus">Voir les ' + (R.length - S.taille) + ' autres</button></p>' : '') + (R.length ? '' : '<p class="eq-vide">Personne ne correspond.</p>');
  }

  // Un non donné trop vite se rattrape ici : la personne retourne dans « À décider »
  function vueRefus(L) {
    if (!L.length) return '<section class="bn-fini"><h2>Personne ici.</h2><p>Une candidature refusée attend ici jusqu’au 17 juillet 2027, puis s’efface.</p></section>';
    return '<ul class="eq-fiche-postes bn-refus">' + L.map(function (c) { return '<li><span><b>' + esc(Q.nom(c)) + '</b><small>Réponse donnée ' + esc(depuis(c.le)) + '</small></span>' + (ecriture() ? '<button type="button" class="ui-btn" data-bn="reprendre" ' + (c.id ? 'data-p="' + esc(c.id) + '"' : 'data-d="' + esc(c.demande) + '"') + '>Remettre à décider</button>' : '') + '</li>'; }).join('') + '</ul>';
  }
  async function reprendre(b) {
    b.disabled = true;
    try { await rouvrir(b.dataset.p, b.dataset.d); Q.aller('/benevoles/' + (b.dataset.p ? 'p-' + b.dataset.p : 'd-' + b.dataset.d)); } catch (e) { b.disabled = false; Q.toast(Q.dit(e), 'erreur'); }
  }
  // Un mot libre peut parler de santé : il reste fermé, personne ne le lit par-dessus l'épaule
  var SANTE = /c(?:œ|oe)liaqu|allerg|intol[ée]ran|gluten|lactose|maladie|handicap|enceinte|traitement|m[ée]dic|diab[èe]t|asthm|[ée]pilep/i;
  async function rouvrir(personne, demande) {
    if (personne) return Q.decider({ id: personne }, 'annuler');
    var r = await window.FLORE_API.client.rpc('espace_acces_reexaminer', { p_demande: demande }); if (r.error) throw r.error; await Q.lire();
  }

  // ------------------------------------------------------------------ Merci (après le festival)
  function venus() {
    var M = Q.modele();
    return M.personnes.filter(function (p) { return p.statut === 'accepte' && p.type === 'benevole'; }).map(function (p) {
      var L = Q.postesDe(p).filter(function (x) { return x.a.arrive_le; });
      return { p: p, L: L, h: Math.round(L.reduce(function (t, x) { var z = Q.plage(x.po); return t + z[1] - z[0]; }, 0) / 60) };
    }).filter(function (x) { return x.L.length; }).sort(function (a, b) { return b.h - a.h; });
  }
  // « montage du Hall A et bar du Hall B » : une seule majuscule en moins, jamais celle d'un lieu
  function enPhrase(L) { return L.map(function (y) { var n = PASS.court(y.po.nom); return n.charAt(0).toLowerCase() + n.slice(1); }).join(', ').replace(/, ([^,]*)$/, ' et $1'); }
  function texteMerci(x) { return 'Bonjour ' + x.p.prenom + ',\n\nMerci. Tu as donné ' + x.h + ' heures au festival (' + enPhrase(x.L) + '), et ça s’est vu.\n\nSi tu veux une attestation de bénévolat, demande-la en réponse à ce mail. Et pour revenir l’an prochain, réponds simplement oui.\n\nÀ très vite,\n\nL’équipe FLORE Festival'; }
  function vueMerci() {
    var V = venus(), h = V.reduce(function (t, x) { return t + x.h; }, 0);
    if (!V.length) return '<section class="bn-fini"><h2>Le merci se prépare le jour J.</h2><p>Chaque pass scanné à l’entrée ajoute la personne ici, avec ses heures. Le mot est déjà écrit.</p></section>';
    return '<section class="bn-merci"><h2>' + Q.pluriel(V.length, 'personne') + ', ' + h + ' heures données</h2><ul class="eq-lignes">' + V.map(function (x) {
      return '<li><button type="button" data-bn="merci" data-p="' + esc(x.p.id) + '"><i style="background:' + Q.style(Q.equipe(x.p.equipe_id)).couleur + '"></i><span class="eq-l-nom"><b>' + esc(Q.nom(x.p)) + '</b><small>' + esc(Q.nomEquipe(Q.equipe(x.p.equipe_id))) + '</small></span><span class="eq-l-poste"><span>' + esc(x.L.map(function (y) { return y.po.nom; }).join(', ')) + '</span></span><span class="eq-l-etat">' + x.h + ' h</span></button>' +
        ('revient' in x.p ? '<label class="bn-revient"><input type="checkbox" data-revient="' + esc(x.p.id) + '"' + (x.p.revient ? ' checked' : '') + (ecriture() ? '' : ' disabled') + '>Revient</label>' : '') + '</li>';
    }).join('') + '</ul></section>';
  }

  // ------------------------------------------------------------------ Gestes
  function lire(c, r, titre) {
    var corps = UI.panneau.ouvrir({ titre: titre, contenu: '<div class="bn-rep"><label for="bn-obj">Objet</label><input class="eq-champ" id="bn-obj" value="' + esc(r.objet) + '"><label for="bn-txt">Message</label><textarea class="eq-champ" id="bn-txt" rows="16">' + esc(r.texte) + '</textarea><div class="bn-rep-b"><a class="ui-btn ui-btn-principal" id="bn-mail">Ouvrir dans Mail</a><button type="button" class="ui-btn" id="bn-copier">Copier</button></div><p>Rien n’est parti. C’est toi qui envoies.</p></div>' });
    var o = corps.querySelector('#bn-obj'), t = corps.querySelector('#bn-txt'), m = corps.querySelector('#bn-mail');
    m.addEventListener('mousedown', maj); m.addEventListener('focus', maj); maj();
    function maj() { var h = Q.lienMail(c, { objet: o.value, texte: t.value }); if (h) m.href = h; else m.hidden = true; }
    corps.querySelector('#bn-copier').addEventListener('click', function () { Q.copier(t.value); });
  }
  async function decide(b, decision) {
    if (S.occupe) return;
    var cle = b.closest('.bn-carte').dataset.cle, c = Q.candidatures().filter(function (x) { return x.cle === cle; })[0]; if (!c) return;
    var k = Q.conseil(c), po = decision === 'oui' ? (S.choix[cle] === undefined ? (k.postes[0] ? k.postes[0].po.id : null) : S.choix[cle] || null) : null;
    var gestes = b.closest('.bn-gestes');
    var age = decision === 'oui' && c.majeur !== true;
    if (age && !(await UI.confirmer(b, { texte: 'As-tu vérifié son âge ?', consequence: 'L’équipe est réservée aux personnes majeures le 17 avril 2027.', ok: 'Oui, 18 ans ou plus' }))) return;
    var L = listes()[S.vue], i = L.findIndex(function (x) { return x.cle === cle; }), suivante = L[i + 1] || L[i - 1];
    S.occupe = true; if (gestes) gestes.classList.add('attend');
    try {
      var r = await Q.decider(c, decision, { poste: po, majeur: age ? true : undefined });
      if (decision === 'ranger') Q.toast('C’est rangé. La fiche de ' + Q.nom(c.deja) + ' n’a pas changé.');
      S.fait = decision === 'ranger' ? null : { decision: decision, nom: Q.nom(c), c: c, personne: r.personne || null, demande: r.demande || c.demande, po: po };
      S.cle = suivante ? suivante.cle : ''; delete S.choix[cle];
      rendre(); var z = document.querySelector('.bn-fait'); if (z && z.scrollIntoView) z.scrollIntoView({ block: 'nearest' });
    } catch (e) { Q.toast(Q.dit(e), 'erreur'); await Q.lire().catch(function () { }); rendre(); }
    S.occupe = false;
  }
  async function annuler() {
    var f = S.fait; if (!f) return;
    try {
      await rouvrir(f.personne, f.demande);
      S.fait = null; S.cle = f.personne ? 'p-' + f.personne : 'd-' + f.demande; if (S.vue === 'plus-tard') Q.aller('/benevoles'); else rendre();
      Q.toast('C’est annulé : ' + f.nom + ' attend de nouveau ta réponse.');
    } catch (e) { Q.toast(Q.dit(e), 'erreur'); }
  }
  function ajouter() {
    var corps = UI.panneau.ouvrir({ titre: 'Ajouter quelqu’un', contenu: '<form class="bn-rep" id="bn-aj"><label for="aj-p">Prénom</label><input class="eq-champ" id="aj-p" required autocomplete="off"><label for="aj-n">Nom</label><input class="eq-champ" id="aj-n" autocomplete="off"><label for="aj-m">E-mail</label><input class="eq-champ" id="aj-m" type="email" required autocomplete="off"><label for="aj-t">Rôle</label><select class="eq-champ" id="aj-t"><option value="benevole">Bénévole</option><option value="comite">Comité</option><option value="bureau">Bureau</option><option value="pro">Prestataire</option></select><p>La fiche arrive dans « À décider ». La personne pourra dire elle-même quand elle est libre.</p><button class="ui-btn ui-btn-principal">Ajouter</button></form>' });
    corps.querySelector('form').addEventListener('submit', async function (ev) {
      ev.preventDefault(); var v = function (i) { return corps.querySelector(i).value.trim(); };
      try {
        var c = window.FLORE_API.client, r = await c.from('personnes').insert({ prenom: v('#aj-p'), nom: v('#aj-n') || null, type: v('#aj-t'), statut: 'candidat', source: 'qg' }).select('id').single(); if (r.error) throw r.error;
        var k = await c.from('personnes_coordonnees').insert({ personne_id: r.data.id, email: v('#aj-m').toLowerCase() }); if (k.error) throw k.error;
        UI.panneau.fermer(); await Q.lire(); Q.aller('/benevoles/p-' + r.data.id);
      } catch (e) { Q.toast(Q.dit(e), 'erreur'); }
    });
  }
  async function clic(ev) {
    var b = ev.target.closest('[data-bn]'); if (!b || !S.ouverte || !b.closest('#bn')) return;
    var k = b.dataset.bn;
    if (k === 'voir') { S.cle = b.dataset.cle; S.fait = null; rendre(); var z = document.querySelector('.bn-carte'); if (z && window.innerWidth < 900) z.scrollIntoView({ block: 'start' }); return; }
    if (k === 'oui' || k === 'plus_tard' || k === 'non' || k === 'ranger') return decide(b, k);
    if (k === 'annuler') return annuler();
    if (k === 'reponse') { var f = S.fait, po = f.decision === 'oui' && f.personne ? (Q.postesDe({ id: f.personne })[0] || {}).po : null; return lire(f.c, Q.reponse(f.c, f.decision, po), 'La réponse pour ' + f.nom); }
    if (k === 'reprendre') return reprendre(b);
    if (k === 'pass') { var acc = Q.accreditation({ id: b.dataset.p }); if (acc) return Q.aller('/pass/' + PASS.code(acc.id)); Q.toast('Son pass n’est pas encore créé. Voici sa fiche.', 'erreur'); return Q.fiche(b.dataset.p); }
    if (k === 'fiche') return Q.fiche(b.dataset.p);
    if (k === 'plus') { S.taille += 200; return rendre(); }
    if (k === 'ajouter') return ajouter();
    if (k === 'merci') { var x = venus().filter(function (y) { return y.p.id === b.dataset.p; })[0]; return lire(Object.assign({ prenom: x.p.prenom }, Q.modele().coord[x.p.id]), { objet: 'Merci, vraiment', texte: texteMerci(x) }, 'Merci à ' + Q.nom(x.p)); }
    if (k === 'aussi') { b.disabled = true; try { await Q.placer(b.dataset.po, S.fait.personne); rendre(); } catch (e) { b.disabled = false; Q.toast(Q.dit(e), 'erreur'); } }
  }
  // « Oui, je reviens » en réponse au merci : son contact est gardé pour l'édition suivante, au lieu de partir au bout d'un an
  async function noterRetour(t) {
    var p = Q.personne(t.dataset.revient), oui = t.checked; t.disabled = true;
    try { await Q.revient(p.id, oui); Q.toast(oui ? 'C’est noté : ' + p.prenom + ' revient.' : 'C’est retiré.'); } catch (e) { t.checked = !oui; Q.toast(Q.dit(e), 'erreur'); }
    t.disabled = false;
  }
  function change(ev) { var t = ev.target; if (S.ouverte && t.dataset.revient) return noterRetour(t); if (S.ouverte && t.name === 'bn-poste') { S.choix[t.dataset.cle] = t.value; rendre(); var n = document.querySelector('[name="bn-poste"]:checked'); if (n) n.focus({ preventScroll: true }); } }
  var frappe = null;
  function saisie(ev) { var t = ev.target; if (!S.ouverte || t.id !== 'bn-q') return; clearTimeout(frappe); frappe = setTimeout(function () { S.q = t.value; rendre(); var n = document.getElementById('bn-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 160); }

  var lie = false;
  async function ouvrir(reste, ctx) {
    var r = String(reste || '').split('?')[0].replace(/^\/|\/$/g, '');
    if (S.vue === 'recruter' && window.QG_RECRUTEMENT) window.QG_RECRUTEMENT.quitter();
    S.ouverte = true; S.ctx = ctx || S.ctx || {};
    S.vue = r === 'plus-tard' || r === 'equipe' || r === 'refus' || r === 'recruter' || r === 'merci' ? r : 'decider';
    if (/^[dp]-/.test(r)) { S.cle = r; S.fait = null; }
    if (!lie) { lie = true; document.addEventListener('click', clic); document.addEventListener('change', change); document.addEventListener('input', saisie); }
    if (!S.stop) S.stop = Q.ecouter(function () { if (S.ouverte && !S.occupe && !document.querySelector('#bn .ui-confirmer') && document.activeElement && document.activeElement.id !== 'bn-q') rendre(); });
    var vue = document.getElementById('vue');
    if (S.vue === 'recruter') {
      vue.innerHTML = '<div id="bn" class="bn"><header class="eq-tete"><a class="eq-retour" href="#/benevoles">Bénévoles</a><h1>Recruter</h1></header></div><div id="bn-rc"></div>';
      return window.QG_RECRUTEMENT.ouvrir('', S.ctx, document.getElementById('bn-rc'));
    }
    vue.innerHTML = '<div id="bn" class="bn"></div>';
    if (Q.modele()) rendre(); else if (UI && UI.squelette) UI.squelette(document.getElementById('bn'), 4);
    try {
      await Q.lire(); if (ecriture()) Q.effacer();
      if (/^p-/.test(S.cle)) { var c = Q.candidatures().filter(function (x) { return x.cle === S.cle; })[0]; if (c && c.statut === 'en_attente') S.vue = 'plus-tard'; }
      rendre();
    } catch (e) { var z = document.getElementById('bn'); if (z && UI && UI.erreurBloc) UI.erreurBloc(z, { texte: 'Impossible de lire les candidatures.', reessayer: function () { ouvrir(reste, ctx); } }); }
  }
  window.QG_BENEVOLES = {
    ouvrir: ouvrir,
    quitter: function () { S.ouverte = false; S.fait = null; if (S.stop) { S.stop(); S.stop = null; } if (S.vue === 'recruter' && window.QG_RECRUTEMENT) window.QG_RECRUTEMENT.quitter(); },
    demarrer: function () { Q.lire().catch(function () { /* pastilles seulement */ }); },
    visible: function () { return peut(); },
    reinitialiser: function () { S.ouverte = false; S.vue = 'decider'; S.cle = ''; S.choix = {}; S.fait = null; S.q = ''; }
  };
})();
