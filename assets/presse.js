// FLORE QG · Relations presse (rubrique « presse ») : les médias et leurs contacts, l'historique des échanges,
// les communiqués et les retombées. Les droits sont tenus par la base (migration qg_presse de flore-exposants) :
// l'écran ne protège rien. Aucune donnée dans ce fichier.
(function () {
  'use strict';
  var api = window.FLORE_API, UI = window.FLORE_UI;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, t) { if (UI && UI.toast) UI.toast(m, { type: t }); }
  var NB = new Intl.NumberFormat('fr-FR');
  function dateFr(d) { if (!d) return ''; var p = String(d).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function aujourdhui() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  var STATUTS = [['a_contacter', 'À contacter'], ['contacte', 'Contacté'], ['relance', 'Relancé'], ['en_discussion', 'En discussion'],
                 ['interesse', 'Intéressé'], ['publie', 'Sujet paru'], ['sans_suite', 'Sans suite']];
  var TYPES = [['tele', 'Télévision'], ['radio', 'Radio'], ['presse_ecrite', 'Presse écrite'], ['magazine', 'Magazine'], ['web', 'Web'], ['agence', 'Agence'], ['createur', 'Créateur de contenu']];
  var PORTEES = [['local', 'Local'], ['regional', 'Régional'], ['national', 'National'], ['specialise', 'Spécialisé'], ['international', 'International']];
  var CANAUX = [['email', 'E-mail'], ['telephone', 'Téléphone'], ['courrier', 'Courrier'], ['communique', 'Communiqué'], ['rencontre', 'Rencontre'], ['reseaux', 'Réseaux sociaux'], ['autre', 'Autre']];
  var CP_STATUTS = [['brouillon', 'Brouillon'], ['pret', 'Prêt'], ['envoye', 'Envoyé']];
  var R_TYPES = [['article', 'Article'], ['reportage', 'Reportage'], ['interview', 'Interview'], ['podcast', 'Podcast'], ['post', 'Publication'], ['autre', 'Autre']];
  function lib(liste, v) { for (var i = 0; i < liste.length; i++) if (liste[i][0] === v) return liste[i][1]; return v || ''; }

  var P = { ouverte: false, ctx: null, vue: 'jour', affichage: 'colonnes', colonne: '', passes: {}, filtre: '', type: '', q: '', portee: '', zone: '', vague: '', medias: null, echanges: [], cps: [], ret: [], vagues: [] };
  var V_STATUTS = [['prevue', 'Prévue'], ['en_cours', 'En cours'], ['terminee', 'Terminée']];
  function ecriture() { return !!(P.ctx && P.ctx.ecriture); }

  async function lire() {
    var c = api.client;
    var r = await Promise.all([
      c.from('presse_medias').select('*').order('priorite').order('nom').limit(2000),
      c.from('presse_echanges').select('*').order('le', { ascending: false }).limit(5000),
      c.from('presse_communiques').select('*').order('cree_le', { ascending: false }).limit(500),
      c.from('presse_retombees').select('*').order('le', { ascending: false, nullsFirst: false }).limit(2000),
      c.from('presse_vagues').select('*').order('numero').limit(50),
      c.from('presse_demandes').select('*').order('cree_le', { ascending: false }).limit(1000),
      c.from('parametres').select('presse_portail_ouvert').maybeSingle(),
      c.from('presse_kit').select('*').order('ordre').order('cree_le').limit(200),
      c.from('presse_profils').select('*').limit(2000),
      c.from('mediatheque').select('id,titre,categorie,statut,format,url,fichier,description,public_vise,ordre,cree_le').is('corbeille_le', null).order('ordre').order('cree_le').limit(500),
      // Gare des automates : passages des deux robots qui font remonter la presse (illisible : l'écran fait sans)
      c.from('outils_docs').select('doc_id,donnees').eq('outil', 'usine').eq('chemin', 'automates').in('doc_id', ['prospection', 'reponses']),
      // Demandes d'accès à l'espace presse laissées sur le site (validées dans l'écran Demandes)
      c.from('demandes_acces').select('id,prenom,nom,structure,cree_le').eq('espace', 'presse').eq('statut', 'nouvelle').order('cree_le').limit(50)
    ]);
    r.slice(0, 5).forEach(function (x) { if (x.error) throw x.error; });
    P.robots = {}; (r[10] && !r[10].error ? (r[10].data || []) : []).forEach(function (x) { if (x && x.donnees) P.robots[x.doc_id] = x.donnees; });
    P.acces = r[11] && !r[11].error ? (r[11].data || []) : [];
    P.kit = r[7] && !r[7].error ? (r[7].data || []) : [];
    // Médiathèque (migration 20261215210000) : quand elle répond, le kit presse vient d'elle (éléments cochés « Presse »)
    P.media = r[9] && !r[9].error ? (r[9].data || []).filter(function (x) { return (x.public_vise || []).indexOf('presse') >= 0; }) : null;
    // Profils des journalistes (espace presse) : absents ou illisibles, l'écran fait sans
    P.profils = {}; (r[8] && !r[8].error ? (r[8].data || []) : []).forEach(function (x) { if (x && x.email) P.profils[String(x.email).toLowerCase().trim()] = x; }); P.dem = r[5].error ? [] : (r[5].data || []); P.portail = !!(r[6].data && r[6].data.presse_portail_ouvert);
    P.medias = r[0].data || []; P.echanges = r[1].data || []; P.cps = r[2].data || []; P.ret = r[3].data || []; P.vagues = r[4].data || [];
  }
  function media(id) { return (P.medias || []).filter(function (m) { return m.id === id; })[0]; }
  function dateHeure(ts) { if (!ts) return ''; var d = new Date(ts); if (isNaN(d)) return dateFr(ts); return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); }

  // ---------- Profil du journaliste (table presse_profils, rempli dans son espace presse) ----------
  var SUJETS = { gastronomie: 'Gastronomie', sante: 'Santé', sans_gluten: 'Sans gluten', nutrition: 'Nutrition', musique: 'Musique', culture: 'Culture', lifestyle: 'Lifestyle',
                 famille: 'Famille', economie: 'Économie', entrepreneuriat: 'Entrepreneuriat', tourisme: 'Tourisme', local: 'Local', environnement: 'Environnement', evenementiel: 'Événementiel' };
  function profilDe(email) { return email ? (P.profils || {})[String(email).toLowerCase().trim()] || null : null; }
  function lienSur(u) { return /^https:\/\/[^\s<>"]{4,}$/.test(u || ''); }
  function carteProfil(p) {
    if (!p) return '';
    var nom = [p.prenom, p.nom].filter(Boolean).join(' '), logo = p.photo_type === 'logo';
    var info = [p.fonction ? (FONCTIONS[p.fonction] || p.fonction) : '', p.media, p.type_media ? lib(TYPES, p.type_media) : '', p.portee ? lib(PORTEES, p.portee) : ''].filter(Boolean).join(' · ');
    var liens = [['site', 'Site'], ['instagram', 'Instagram'], ['linkedin', 'LinkedIn'], ['autre_reseau', 'Autre réseau']].filter(function (l) { return lienSur(p[l[0]]); })
      .map(function (l) { return '<a href="' + esc(p[l[0]]) + '" target="_blank" rel="noopener">' + l[1] + '</a>'; });
    if (p.telephone) liens.unshift('<a href="tel:' + esc(String(p.telephone).replace(/[^0-9+]/g, '')) + '">' + esc(p.telephone) + '</a>');
    var suj = (p.sujets || []).map(function (x) { return '<span class="prd-obj">' + esc(SUJETS[x] || x) + '</span>'; }).join('');
    return '<div class="prp-profil"><span class="prp-photo' + (logo ? ' prp-logo' : '') + '">' + (p.photo_chemin ? '<img alt="' + esc(logo ? 'Logo ' + (p.media || '') : nom) + '" data-pr-photo="' + esc(p.photo_chemin) + '" hidden>' : '') +
      '<i>' + esc(((p.prenom || p.media || '?').charAt(0) + (p.nom || '').charAt(0)).toUpperCase()) + '</i></span>' +
      '<div class="prp-corps"><small>Profil de l\'espace presse' + (p.maj_le ? ' · mis à jour le ' + esc(dateHeure(p.maj_le)) : '') + '</small><b>' + esc(nom || p.email) + '</b>' + (info ? '<span>' + esc(info) + '</span>' : '') +
      (liens.length ? '<span class="prp-liens">' + liens.join(' · ') + '</span>' : '') + (suj ? '<span class="prd-objets">' + suj + '</span>' : '') + '</div></div>';
  }
  // Photos : bucket privé « presse », adresses signées pour 1 heure, gardées en cache
  var PHOTOS = {};
  async function hydraterPhotos(racine) {
    if (!racine) return;
    var imgs = Array.prototype.slice.call(racine.querySelectorAll('img[data-pr-photo]')), manque = [];
    imgs.forEach(function (i) { var c = PHOTOS[i.dataset.prPhoto]; if (!(c && c.jusqua > Date.now() + 60000) && manque.indexOf(i.dataset.prPhoto) < 0) manque.push(i.dataset.prPhoto); });
    if (manque.length) {
      try {
        var r = await api.client.storage.from('presse').createSignedUrls(manque, 3600);
        (r && !r.error ? (r.data || []) : []).forEach(function (x) { if (x && x.signedUrl && !x.error) PHOTOS[x.path] = { url: x.signedUrl, jusqua: Date.now() + 3600000 }; });
      } catch (e) { /* sans photo, les initiales restent */ }
    }
    imgs.forEach(function (i) { var c = PHOTOS[i.dataset.prPhoto]; if (c) { i.src = c.url; i.hidden = false; i.onerror = function () { i.hidden = true; }; } });
  }
  (function stylesProfil() {
    if (document.getElementById('pr-profil-css')) return;
    var st = document.createElement('style'); st.id = 'pr-profil-css';
    st.textContent = '.prp-profil{display:flex;gap:12px;align-items:flex-start;padding:10px 12px;margin:8px 0;border:1px solid var(--ui-bord,#E3E3DE);border-radius:6px;background:#fff}' +
      '.prp-photo{position:relative;flex:none;width:52px;height:52px;border-radius:50%;overflow:hidden;background:var(--ui-marine,#163657);color:#fff;display:grid;place-items:center;font-weight:700;font-size:15px}' +
      '.prp-photo.prp-logo{border-radius:6px;background:#fff;border:1px solid var(--ui-bord,#E3E3DE);color:var(--ui-marine,#163657)}' +
      '.prp-photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#fff}.prp-photo.prp-logo img{object-fit:contain;padding:4px;box-sizing:border-box}' +
      '.prp-corps{display:flex;flex-direction:column;gap:3px;min-width:0;font-size:13px}.prp-corps small{color:var(--ui-doux,#6B6B66);font-size:12px}.prp-corps b{font-size:14px}' +
      '.prp-liens a{color:var(--ui-ciel,#2F6DB5)}.prp-corps .prd-objets{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}.prp-corps .prd-obj{font-size:12px;padding:2px 8px}' +
      '.pr-carte .pr-masque{background:#FCE8D5;color:#8A3B00}' +
      '.ui-champ > label.prp-case{display:flex;align-items:center;gap:8px;min-height:36px;font-size:14px;font-weight:500;color:var(--ui-texte,#1A1A18);cursor:pointer}.prp-case input{width:18px;height:18px;accent-color:var(--ui-marine,#163657)}';
    document.head.appendChild(st);
  })();
  function enRetard(m) { return m.prochaine_le && m.prochaine_le <= aujourdhui() && m.statut !== 'publie' && m.statut !== 'sans_suite'; }

  // ---------- Vue (refonte du 12/12/2026) : une page « Plan » qui dit quoi faire maintenant ----------
  // En haut la vague en cours (ou la prochaine) : son message à copier, la feuille d'appels de ses médias avec un clic par
  // résultat. Puis le calendrier des vagues. Les autres onglets restent pour le détail (tous les médias, communiqués, retombées).
  function vagueCourante() {
    var j = aujourdhui(), V = P.vagues;
    return V.filter(function (v) { return v.debut && v.debut <= j && (!v.fin || v.fin >= j); })[0] ||
      V.filter(function (v) { return v.debut && v.debut > j; }).sort(function (a, b) { return a.debut < b.debut ? -1 : 1; })[0] || V[V.length - 1] || null;
  }
  function joursAvant(d) { return Math.round((new Date(d + 'T12:00:00') - new Date(aujourdhui() + 'T12:00:00')) / 86400000); }
  function avance(L) {
    var c = L.filter(function (m) { return m.statut !== 'a_contacter'; }).length, chauds = L.filter(function (m) { return m.statut === 'en_discussion' || m.statut === 'interesse'; }).length,
        parus = L.filter(function (m) { return m.statut === 'publie'; }).length;
    return { n: L.length, c: c, chauds: chauds, parus: parus, pct: L.length ? Math.round(c / L.length * 100) : 0 };
  }
  function barre(a) { return '<span class="pr-avance"><i style="width:' + a.pct + '%"></i></span>'; }
  function rendre() {
    var z = document.getElementById('pr-vue'); if (!z) return;
    var M = P.medias || [], a = avance(M);
    var h = '<div class="titre-vue"><h1>Relations presse</h1><p>' + a.c + ' média' + (a.c > 1 ? 's' : '') + ' contacté' + (a.c > 1 ? 's' : '') + ' sur ' + a.n +
      (a.chauds ? ' · ' + a.chauds + ' intéressé' + (a.chauds > 1 ? 's' : '') : '') + ' · ' + P.ret.length + ' retombée' + (P.ret.length > 1 ? 's' : '') + '</p></div>' +
      '<div class="pr-onglets" role="tablist">' +
      [['jour', 'Aujourd\'hui'], ['tableau', 'Tableau des médias'], ['strategie', 'Vagues'], ['demandes', 'Demandes du site'], ['kit', 'Kit presse'], ['communiques', 'Communiqués'], ['retombees', 'Retombées']].map(function (o) {
        var n = o[0] === 'demandes' ? (P.dem || []).filter(function (d) { return d.statut === 'nouvelle'; }).length : 0;
        return '<button role="tab" aria-selected="' + (P.vue === o[0] || (o[0] === 'jour' && P.vue === 'sprint') || (o[0] === 'tableau' && P.vue === 'medias')) + '" data-pr="vue" data-v="' + o[0] + '">' + o[1] + (n ? ' <span class="prd-n">' + n + '</span>' : '') + '</button>'; }).join('') + '</div>';
    if (P.vue === 'medias') { P.vue = 'tableau'; P.affichage = 'liste'; }
    if (P.vue === 'jour') h += vueJour(); else if (P.vue === 'sprint') h += vueSprint(); else if (P.vue === 'tableau') h += vueTableau(); else if (P.vue === 'demandes') h += vueDemandes(); else if (P.vue === 'kit') h += vueKit(); else if (P.vue === 'strategie') h += vueStrategie(); else if (P.vue === 'medias') h += vueMedias(); else if (P.vue === 'communiques') h += vueCps(); else h += vueRet();
    z.innerHTML = h;
    if (P.vue === 'demandes') hydraterPhotos(z);
    if (P.vue === 'demandes' && window.ESPACES) window.ESPACES.monter('presse', P.ctx);
  }
  // ---------- Cockpit (refonte du 13/12/2026, « personne ne voudra travailler dessus ») ----------
  // « Aujourd'hui » dit quoi faire, dans l'ordre ; le sprint fait trouver les contacts un média à la fois ;
  // le tableau en colonnes se travaille au glisser-déposer ; « Écrire » prépare l'e-mail de la vague (Morgan l'envoie lui-même).
  var COUL = { a_contacter: '#8FA6BE', contacte: '#4C8BD0', relance: '#E3A008', en_discussion: '#7B61C9', interesse: '#2F8F5B', publie: '#1B6332', sans_suite: '#B9C0C8' };
  var JOUR_J = '2027-04-17';
  function aContact(m) { return !!(m.email || m.telephone || m.contact_nom); }
  function vagueDe(m) { return P.vagues.filter(function (v) { return v.numero === m.vague; })[0]; }
  function mailto(m) {
    var v = vagueDe(m) || vagueCourante() || {}, prenom = String(m.contact_nom || '').trim().split(/\s+/)[0];
    var corps = 'Bonjour' + (prenom ? ' ' + prenom : '') + ',\n\n' + (v.message || 'FLORE Festival, le premier festival sans gluten et sans lactose, a lieu le samedi 17 avril 2027 à Ainterexpo, Bourg-en-Bresse.') +
      (m.angle ? '\n\nPour ' + (m.emission || m.nom) + ' : ' + m.angle : '') +
      '\n\nLe dossier de présentation : https://espace.flore-festival.fr/presentation/\nVisuels, logos et communiqués : sur simple demande, nous vous ouvrons l\'espace presse.\n\nBien à vous,\nL\'équipe FLORE Festival\ncontact@flore-festival.fr';
    return 'mailto:' + encodeURIComponent(m.email) + '?subject=' + encodeURIComponent('FLORE Festival · samedi 17 avril 2027 à Bourg-en-Bresse') + '&body=' + encodeURIComponent(corps);
  }
  function boutonEcrire(m) { return m.email ? '<a class="pr-res pr-ecrire" href="' + esc(mailto(m)) + '" title="Ouvre votre messagerie avec le message de la vague : vous relisez et envoyez vous-même">Écrire</a>' : ''; }

  function vueJour() {
    var M = P.medias || [], a = avance(M), n = M.length, avec = M.filter(aContact).length;
    var rel = M.filter(enRetard), nv = (P.dem || []).filter(function (d) { return d.statut === 'nouvelle'; });
    var v = vagueCourante(), dansV = v ? M.filter(function (m) { return m.vague === v.numero; }) : [];
    var vSans = dansV.filter(function (m) { return !aContact(m); }), vPrets = dansV.filter(function (m) { return m.email && m.statut === 'a_contacter'; });
    var aud = P.ret.reduce(function (s, r) { return s + (Number(r.audience) || 0); }, 0), jj = joursAvant(JOUR_J), jv = v && v.debut ? joursAvant(v.debut) : null;
    var kitManque = manqueKit();
    var cp = v && P.cps.filter(function (c) { return c.titre.indexOf('Communiqué ' + v.numero + ' ') === 0; })[0];
    var titre = rel.length ? rel.length + ' relance' + (rel.length > 1 ? 's t\'attendent' : ' t\'attend') + ' aujourd\'hui'
      : nv.length ? nv.length + ' journaliste' + (nv.length > 1 ? 's ont' : ' a') + ' écrit depuis le site'
      : vSans.length ? 'Trouve les contacts de la vague ' + v.numero + (jv > 0 ? ' : elle démarre dans ' + jv + ' jours' : '')
      : vPrets.length ? vPrets.length + ' média' + (vPrets.length > 1 ? 's sont prêts' : ' est prêt') + ' à être contacté' + (vPrets.length > 1 ? 's' : '')
      : 'Tout est à jour. Prochaine étape : la vague suivante';
    var h = '<section class="prj-hero"><div class="prj-hero-t"><small>Relations presse · J-' + jj + '</small><h2>' + esc(titre) + '</h2>' +
      '<p>' + (v ? 'Vague ' + v.numero + ' · ' + esc(v.titre) + (v.debut ? ' · du ' + dateFr(v.debut).slice(0, 5) + (v.fin ? ' au ' + dateFr(v.fin).slice(0, 5) : '') : '') : 'Aucune vague prévue') + '</p></div>' +
      '<div class="prj-score">' +
        '<div class="prj-sc"><b>' + avec + '<small>/' + n + '</small></b><span>contacts trouvés</span><i style="width:' + (n ? Math.round(100 * avec / n) : 0) + '%"></i></div>' +
        '<div class="prj-sc"><b>' + a.c + '<small>/' + n + '</small></b><span>médias contactés</span><i style="width:' + a.pct + '%"></i></div>' +
        '<div class="prj-sc"><b>' + a.chauds + '</b><span>intéressés</span></div>' +
        '<div class="prj-sc prj-sc-lime"><b>' + P.ret.length + '</b><span>retombée' + (P.ret.length > 1 ? 's' : '') + (aud ? ' · ' + NB.format(aud) + ' pers.' : '') + '</span></div>' +
      '</div></section>';
    h += blocVisibilite(M, v, jv, cp, nv);
    // Le parcours des médias : une barre, un clic par étape
    h += '<section class="prj-parcours" aria-label="Où en sont les médias">' + STATUTS.map(function (s) {
      var c = M.filter(function (m) { return m.statut === s[0]; }).length;
      return '<button class="prj-etape" data-pr="colonne" data-v="' + s[0] + '" style="flex:' + Math.max(c, n ? n * 0.06 : 1) + ';--c:' + COUL[s[0]] + '"><b>' + c + '</b><span>' + s[1] + '</span></button>';
    }).join('') + '</section>';
    // Missions, dans l'ordre
    var Mi = [];
    // Les demandes du site et le communiqué à valider sont dans « Attend Morgan », pas répétés ici
    if (rel.length) Mi.push({ ton: 'rouge', t: 'Relancer ' + rel.length + ' média' + (rel.length > 1 ? 's' : ''), s: rel.slice(0, 4).map(function (m) { return m.nom; }).join(' · '), cta: 'Voir les relances', pr: 'vue', v: 'strategie' });
    var sans = M.filter(function (m) { return !aContact(m) && m.statut !== 'sans_suite'; });
    if (sans.length) Mi.push({ ton: 'lime', t: 'Sprint contacts : ' + sans.length + ' média' + (sans.length > 1 ? 's' : '') + ' sans contact', s: (vSans.length ? vSans.length + ' dans la vague ' + v.numero + ', à faire en premier. ' : '') + 'Un média à la fois, recherche en un clic, environ 2 minutes chacun.', cta: 'Lancer le sprint', pr: 'sprint', v: '' });
    // Les premiers contacts partent des séances de prospection (décision du 21/12) : la mission montre la file, elle ne pousse pas à écrire en double.
    if (vPrets.length) Mi.push({ ton: 'marine', t: vPrets.length + ' média' + (vPrets.length > 1 ? 's' : '') + ' de la vague ' + v.numero + ' à contacter', s: 'Les séances de prospection les écrivent un par un, en semaine, à partir du message de la vague. Avant d\'écrire toi-même, regarde la prochaine action de la fiche pour éviter un doublon.', cta: 'Ouvrir la vague', pr: 'vue', v: 'strategie' });
    if (kitManque.length) Mi.push({ ton: 'orange', t: 'Compléter le kit presse', s: 'Manque : ' + kitManque.map(function (c) { return lib(KCAT, c); }).join(', '), cta: 'Ouvrir le kit', pr: 'vue', v: 'kit' });
    h += '<section class="prj-missions"><h3>Tes missions <span>' + Mi.length + '</span></h3>' + (Mi.length ? '<ol>' + Mi.map(function (x, i) {
      return '<li class="prj-m prj-m-' + x.ton + '"><span class="prj-m-n">' + (i + 1) + '</span><div><b>' + esc(x.t) + '</b><p>' + esc(x.s) + '</p></div>' +
        '<button class="ui-btn ' + (i === 0 ? 'ui-btn-principal' : 'ui-btn-marine') + '" data-pr="' + x.pr + '" data-v="' + esc(x.v || '') + '"' + (x.id ? ' data-id="' + x.id + '"' : '') + '>' + esc(x.cta) + '</button></li>';
    }).join('') + '</ol>' : '<p class="pr-vide">Rien à faire pour l\'instant. Bravo.</p>') + '</section>';
    // Le calendrier en un coup d'œil
    h += '<section class="prj-frise"><h3>Les vagues jusqu\'au 17 avril</h3><ol>' + P.vagues.map(function (x) {
      var L = M.filter(function (m) { return m.vague === x.numero; }), ax = avance(L), ok = L.filter(aContact).length, enC = v && x.numero === v.numero;
      return '<li><button class="prj-v' + (enC ? ' prj-v-ici' : '') + '" data-pr="voir-vague" data-v="' + x.numero + '"><span class="pr-vague-num">' + x.numero + '</span><b>' + esc(x.titre) + '</b>' +
        '<small>' + esc(x.debut ? dateFr(x.debut).slice(0, 5) + (x.fin ? ' au ' + dateFr(x.fin).slice(0, 5) : '') : 'Dates à fixer') + '</small>' +
        '<span class="prj-v-m"><span>' + ok + '/' + L.length + ' contacts</span><span>' + ax.c + '/' + L.length + ' contactés</span></span>' + barre(ax) + '</button></li>';
    }).join('') + '</ol></section>';
    return h;
  }

  // ---------- D'un coup d'œil (20/12/2026, Morgan : « surtout un sujet de visibilité ») ----------
  // Retombées obtenues, médias en cours, prochaine vague, ce qui attend Morgan, et la date de la dernière remontée.
  // « Attend Morgan » se lit dans la prochaine action des fiches, telle que les séances de prospection l'écrivent.
  function attente(m) {
    var a = m.prochaine_action || '';
    if (!a || m.statut === 'sans_suite') return '';
    if (/décision de Morgan avant tout contact/i.test(a)) return 'b4';
    if (/confirmer l.envoi/i.test(a)) return 'courrier';
    if (/^Morgan\b|trancher par Morgan|arbitrage de Morgan|feu vert de Morgan/i.test(a)) return 'morgan';
    if (/^Répondre à/i.test(a)) return 'reponse';
    return '';
  }
  var FILTRES_SPECIAUX = { encours: 'Médias en cours', contactes: 'Médias contactés', chauds: 'Intéressés', retard: 'Relances dues', 'attente-b4': 'Feu vert de Morgan avant tout contact',
    'attente-courrier': 'Courriers prêts à confirmer', 'attente-reponse': 'Propositions sans réponse', 'attente-morgan': 'Décisions de Morgan' };
  var EN_COURS = { en_discussion: 0, interesse: 1, relance: 2, contacte: 3 };
  function court(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '').replace(/[\s,;:·«]+$/, '') + '…' : s; }
  function quandH(ts) { var d = new Date(ts); if (isNaN(d)) return ''; return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + ' à ' + d.getHours() + ' h ' + String(d.getMinutes()).padStart(2, '0'); }
  function dernierEchange(m) { var e = P.echanges.filter(function (x) { return x.media_id === m.id; })[0]; return e ? e.le : ''; }
  function fraicheur() {
    function plusRecent(L, k) { return (L || []).reduce(function (x, o) { return o && o[k] && o[k] > x ? o[k] : x; }, ''); }
    var der = [plusRecent(P.echanges, 'cree_le'), plusRecent(P.medias, 'maj_le'), plusRecent(P.ret, 'cree_le'), plusRecent(P.ret, 'maj_le')].sort().pop();
    var morceaux = [], alerte = false;
    if (der) {
      var h = (Date.now() - new Date(der).getTime()) / 3600000;
      morceaux.push('Dernière remontée en base le ' + quandH(der));
      if (h > 48) { alerte = true; morceaux.push('rien depuis ' + Math.floor(h / 24) + ' jours'); }
    }
    var pro = (P.robots || {}).prospection, pa = pro && (pro.passages || [])[0];
    if (pa) {
      morceaux.push('séance de prospection du ' + quandH(pa.le) + (pa.ok === false ? ' en échec' : '') + (pro.prochain ? ', prochaine le ' + quandH(pro.prochain) : ''));
      if (pa.ok === false || (Date.now() - new Date(pa.le).getTime()) / 3600000 > 48) alerte = true;
    }
    return morceaux.length ? '<p class="prj-frais' + (alerte ? ' prj-frais-alerte' : '') + '">' + esc(morceaux.join(' · ')) + '</p>' : '';
  }
  function blocVisibilite(M, v, jv, cp, nv) {
    var h = '<div class="prj-vis-t"><h3>D\'un coup d\'œil</h3>' + fraicheur() + '</div><section class="prj-vis" aria-label="La presse d\'un coup d\'œil">';
    // 1. Retombées obtenues
    var R = P.ret, aud = R.reduce(function (s, r) { return s + (Number(r.audience) || 0); }, 0);
    h += '<article class="prj-vc"><h3>Retombées obtenues <span>' + R.length + '</span></h3>' + (R.length ? '<ul>' + R.slice(0, 4).map(function (r) {
      var m = r.media_id && media(r.media_id);
      return '<li><button data-pr="ret" data-id="' + r.id + '"><b>' + esc(m ? m.nom : (r.media_nom || 'Média')) + '</b><small>' + esc((r.le ? dateFr(r.le) : 'Date à préciser') + ' · ' + court(r.titre, 64)) + '</small></button></li>';
    }).join('') + '</ul>' : '<p class="prj-vc-vide">Aucune retombée notée pour l\'instant.</p>') +
      '<button class="prj-vc-lien" data-pr="vue" data-v="retombees">' + (R.length > 4 ? 'Les ' + R.length + ' retombées' : 'Toutes les retombées') + (aud ? ' · audience connue ' + NB.format(aud) : '') + '</button></article>';
    // 2. Médias en cours : les plus avancés d'abord, puis le dernier échange
    var C = M.filter(function (m) { return EN_COURS[m.statut] != null; }).sort(function (a, b) {
      var da = dernierEchange(a), db = dernierEchange(b);
      return EN_COURS[a.statut] - EN_COURS[b.statut] || (db > da ? 1 : db < da ? -1 : 0);
    });
    var compte = [['en_discussion', 'en discussion', 'en discussion'], ['interesse', 'intéressé', 'intéressés'], ['relance', 'relancé', 'relancés'], ['contacte', 'contacté', 'contactés']].map(function (s) {
      var n = C.filter(function (m) { return m.statut === s[0]; }).length; return n ? n + ' ' + (n > 1 ? s[2] : s[1]) : ''; }).filter(Boolean).join(' · ');
    h += '<article class="prj-vc"><h3>Médias en cours <span>' + C.length + '</span></h3>' + (compte ? '<p class="prj-vc-compte">' + compte + '</p>' : '') + (C.length ? '<ul>' + C.slice(0, 5).map(function (m) {
      var d = dernierEchange(m);
      return '<li><button data-pr="media" data-id="' + m.id + '"><b>' + esc(m.nom) + '</b><small>' + esc(lib(STATUTS, m.statut)) + (d ? ' · dernier échange le ' + dateFr(d) : '') + '</small></button></li>';
    }).join('') + '</ul>' : '<p class="prj-vc-vide">Aucun média en cours.</p>') +
      (C.length ? '<button class="prj-vc-lien" data-pr="filtre" data-v="encours">Les ' + C.length + ' médias en cours</button>' : '') + '</article>';
    // 3. Prochaine vague (ou celle en cours)
    if (v) {
      var L = M.filter(function (m) { return m.vague === v.numero; }), ax = avance(L), mails = L.filter(function (m) { return m.email; }).length;
      var quand = jv == null ? 'Dates à fixer' : jv > 0 ? 'Commence dans ' + jv + ' jour' + (jv > 1 ? 's' : '') + ', le ' + dateFr(v.debut) : 'En cours' + (v.fin ? ' jusqu\'au ' + dateFr(v.fin) : '');
      var vis = cp && cp.statut === 'envoye' && cp.espace_visible !== false;
      h += '<article class="prj-vc"><h3>' + (jv > 0 ? 'Prochaine vague' : 'Vague en cours') + ' <span>' + v.numero + '</span></h3><p class="prj-vc-titre"><b>' + esc(v.titre) + '</b><small>' + esc(quand) + '</small></p>' +
        '<ul class="prj-vc-chiffres"><li><b>' + L.length + '</b>médias</li><li><b>' + mails + '</b>avec e-mail</li><li><b>' + ax.c + '</b>déjà contactés</li></ul>' +
        '<p class="prj-vc-compte">' + (cp ? 'Communiqué : ' + esc(lib(CP_STATUTS, cp.statut).toLowerCase()) + (vis ? ', visible des journalistes' : ', pas visible des journalistes') : 'Pas de communiqué prévu') + '</p>' +
        '<button class="prj-vc-lien" data-pr="voir-vague" data-v="' + v.numero + '">Ouvrir la vague</button></article>';
    }
    // 4. Ce qui attend Morgan
    var A = [], acc = P.acces || [];
    if (acc.length) A.push({ t: acc.length + ' demande' + (acc.length > 1 ? 's' : '') + ' d\'accès à l\'espace presse', s: acc.slice(0, 3).map(function (d) { return d.structure || [d.prenom, d.nom].filter(Boolean).join(' ') || 'Sans nom'; }).join(' · ') + ' · à valider dans Demandes d\'accès', href: '#/demandes' });
    if (nv.length) A.push({ t: nv.length + ' demande' + (nv.length > 1 ? 's' : '') + ' du site à accepter ou refuser', s: nv.slice(0, 3).map(function (d) { return d.media || (d.prenom + ' ' + d.nom); }).join(' · '), pr: 'vue', v: 'demandes' });
    M.filter(function (m) { return attente(m) === 'morgan'; }).forEach(function (m) { A.push({ t: m.nom, s: m.prochaine_action, pr: 'media', id: m.id }); });
    if (cp && cp.statut === 'brouillon' && jv != null && jv <= 30) A.push({ t: 'Communiqué de la vague ' + v.numero + ' à valider' + (jv > 0 ? ' avant le ' + dateFr(v.debut) : ''), s: cp.titre.replace(/^Communiqué \d+ · /, ''), pr: 'cp', id: cp.id });
    [['reponse', function (n) { return n + ' proposition' + (n > 1 ? 's reçues' : ' reçue') + ' sans réponse'; }],
     ['courrier', function (n) { return n + ' courrier' + (n > 1 ? 's' : '') + ' presse prêt' + (n > 1 ? 's' : '') + ' : confirmer l\'envoi'; }],
     ['b4', function (n) { return 'Ton feu vert avant tout contact : ' + n + ' émission' + (n > 1 ? 's' : '') + ' de grands médias'; }]].forEach(function (g) {
      var G = M.filter(function (m) { return attente(m) === g[0]; }); if (!G.length) return;
      var noms = []; G.forEach(function (m) { if (noms.indexOf(m.nom) < 0) noms.push(m.nom); });
      A.push({ t: g[1](G.length), s: noms.slice(0, 6).join(', ') + (noms.length > 6 ? ' et ' + (noms.length - 6) + ' autre' + (noms.length > 7 ? 's' : '') : ''), pr: 'filtre', v: 'attente-' + g[0] });
    });
    h += '<article class="prj-vc prj-vc-morgan"><h3>Attend Morgan <span>' + A.length + '</span></h3>' + (A.length ? '<ul>' + A.map(function (x) {
      if (x.href) return '<li><a href="' + x.href + '"><b>' + esc(x.t) + '</b><small>' + esc(court(x.s, 120)) + '</small></a></li>';
      return '<li><button data-pr="' + x.pr + '"' + (x.v ? ' data-v="' + esc(x.v) + '"' : '') + (x.id ? ' data-id="' + x.id + '"' : '') + '><b>' + esc(x.t) + '</b><small>' + esc(court(x.s, 120)) + '</small></button></li>';
    }).join('') + '</ul>' : '<p class="prj-vc-vide">Rien n\'attend ta décision.</p>') + '</article>';
    return h + '</section>';
  }

  // Sprint contacts : un média à la fois, sans quitter l'écran
  function fileSprint() {
    var M = (P.medias || []).filter(function (m) { return !aContact(m) && m.statut !== 'sans_suite' && !(P.passes || {})[m.id]; });
    return M.sort(function (a, b) { return (a.vague || 99) - (b.vague || 99) || (a.priorite || 2) - (b.priorite || 2) || a.nom.localeCompare(b.nom); });
  }
  function vueSprint() {
    var F = fileSprint(), tot = (P.medias || []).filter(function (m) { return m.statut !== 'sans_suite'; }).length, faits = (P.medias || []).filter(aContact).length;
    var h = '<div class="prs-tete"><button class="ui-btn ui-btn-petit" data-pr="vue" data-v="jour">Terminer le sprint</button><div class="prs-prog"><b>' + faits + ' / ' + tot + '</b> contacts trouvés<span class="pr-avance"><i style="width:' + (tot ? Math.round(100 * faits / tot) : 0) + '%"></i></span></div></div>';
    var m = F[0];
    if (!m) return h + '<section class="prs-carte prs-fini"><h2>Sprint terminé</h2><p>' + (Object.keys(P.passes || {}).length ? 'Il reste ' + Object.keys(P.passes).length + ' média(s) passé(s) pour plus tard.' : 'Tous les médias ont un contact. Place aux messages.') + '</p>' +
      (Object.keys(P.passes || {}).length ? '<button class="ui-btn ui-btn-marine" data-pr="sprint-reprendre">Reprendre les médias passés</button> ' : '') + '<button class="ui-btn ui-btn-principal" data-pr="vue" data-v="strategie">Écrire à la vague en cours</button></section>';
    var q = function (t) { return encodeURIComponent(t); };
    var v = vagueDe(m);
    h += '<section class="prs-carte"><div class="prs-media"><small>' + (v ? 'Vague ' + v.numero + ' · ' + esc(v.titre) : 'Hors vague') + ' · encore ' + F.length + '</small><h2>' + esc(m.nom) + '</h2>' +
      '<p>' + esc([m.emission, lib(TYPES, m.type), lib(PORTEES, m.portee), m.zone].filter(Boolean).join(' · ')) + '</p>' + (m.angle ? '<p class="prs-angle"><b>Angle</b> ' + esc(m.angle) + '</p>' : '') + '</div>' +
      '<div class="prs-cherche"><span>1. Chercher</span>' +
        '<a class="ui-btn" target="_blank" rel="noopener" href="https://www.google.com/search?q=' + q(m.nom + ' ' + (m.emission || '') + ' contact rédaction') + '">Google : contact rédaction</a>' +
        '<a class="ui-btn" target="_blank" rel="noopener" href="https://www.google.com/search?q=' + q(m.nom + ' journaliste ' + (m.type === 'magazine' || m.type === 'web' ? 'food santé' : 'Bourg-en-Bresse Ain')) + '">Google : journalistes</a>' +
        '<a class="ui-btn" target="_blank" rel="noopener" href="https://www.linkedin.com/search/results/people/?keywords=' + q(m.nom + ' journaliste') + '">LinkedIn</a>' +
        (/^https:\/\//.test(m.reference || '') ? '<a class="ui-btn" target="_blank" rel="noopener" href="' + esc(m.reference) + '">Site du média</a>' : '') + '</div>' +
      '<form class="prs-form" data-pr-sprint="' + m.id + '"><span>2. Coller ce que vous trouvez</span>' +
        '<label>Nom du contact<input name="contact_nom" maxlength="120" autocomplete="off" placeholder="Prénom Nom ou « Rédaction »"></label>' +
        '<label>Rôle<input name="contact_role" maxlength="120" autocomplete="off" placeholder="Journaliste, chef de rubrique…"></label>' +
        '<label>E-mail<input name="email" type="email" maxlength="200" autocomplete="off" placeholder="prenom.nom@media.fr"></label>' +
        '<label>Téléphone<input name="telephone" maxlength="40" autocomplete="off" placeholder="04 …"></label>' +
        '<div class="prs-act"><button class="ui-btn ui-btn-principal">Enregistrer et suivant</button><button type="button" class="ui-btn" data-pr="sprint-passer" data-id="' + m.id + '">Passer</button>' +
        '<button type="button" class="ui-btn ui-btn-lien" data-pr="media" data-id="' + m.id + '">Fiche complète</button></div></form></section>';
    return h;
  }
  async function sprintEnregistrer(f) {
    var id = f.dataset.prSprint, v = {};
    ['contact_nom', 'contact_role', 'email', 'telephone'].forEach(function (k) { var x = f[k].value.trim(); if (x) v[k] = x; });
    if (!v.contact_nom && !v.email && !v.telephone) return toast('Notez au moins un nom, un e-mail ou un téléphone, ou « Passer ».', 'erreur');
    var b = f.querySelector('.ui-btn-principal'); b.disabled = true;
    try { await enregistrer('presse_medias', id, v); var m = media(id); if (m) Object.assign(m, v); toast('Contact enregistré · ' + (P.medias || []).filter(aContact).length + ' trouvés.', 'ok'); rendre(); focusSprint(); }
    catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
  }
  function focusSprint() { var i = document.querySelector('#pr-vue .prs-form input'); if (i) i.focus({ preventScroll: true }); }

  // Tableau des médias en colonnes : glisser une carte change son statut
  function carteMedia(m) {
    var v = m.vague ? '<i class="pr-vague-tag">V' + m.vague + '</i>' : '';
    return '<article class="prb-c" draggable="' + ecriture() + '" data-id="' + m.id + '"><button class="prb-n" data-pr="media" data-id="' + m.id + '">' + (m.priorite === 1 ? '<i class="pr-prio" title="Priorité haute"></i>' : '') + esc(m.nom) + '</button>' +
      '<small>' + esc([m.emission, lib(TYPES, m.type)].filter(Boolean).join(' · ')) + '</small>' +
      '<span class="prb-p">' + v + (aContact(m) ? '<span class="prb-ok">' + esc(m.contact_nom || m.email || m.telephone) + '</span>' : '<span class="prb-sans">Contact à trouver</span>') +
      (enRetard(m) ? '<span class="pr-relance">Relance due</span>' : '') + '</span>' + (m.email && ecriture() ? '<span class="prb-a">' + boutonEcrire(m) + '</span>' : '') + '</article>';
  }
  function filtrer(L) {
    var q = P.q.toLowerCase();
    return L.filter(function (m) {
      if (P.type && m.type !== P.type) return false;
      if (P.portee && m.portee !== P.portee) return false;
      if (P.vague && String(m.vague || '') !== P.vague) return false;
      if (q && [m.nom, m.groupe, m.emission, m.contact_nom, m.zone, m.region].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function vueTableau() {
    if (P.affichage === 'liste') return basculeAffichage() + vueMedias();
    var L = filtrer(P.medias || []);
    var h = basculeAffichage() + '<div class="pr-barre"><input type="search" class="pr-recherche" placeholder="Rechercher un média, une émission, un contact" value="' + esc(P.q) + '" aria-label="Rechercher">' +
      '<select class="pr-type" aria-label="Type de média"><option value="">Tous les types</option>' + TYPES.map(function (t) { return '<option value="' + t[0] + '"' + (P.type === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select>' +
      (P.vagues.length ? '<select class="pr-vague" aria-label="Vague"><option value="">Toutes les vagues</option>' + P.vagues.map(function (v) { return '<option value="' + v.numero + '"' + (P.vague === String(v.numero) ? ' selected' : '') + '>Vague ' + v.numero + '</option>'; }).join('') + '</select>' : '') +
      (ecriture() ? '<button class="ui-btn ui-btn-principal" data-pr="nouveau-media">Ajouter un média</button>' : '') + '</div>' +
      (ecriture() ? '<p class="pr-astuce">Glissez une carte dans une autre colonne pour changer son statut. « Contacté » prévoit la relance dans 7 jours.</p>' : '');
    h += '<div class="prb">' + STATUTS.map(function (s) {
      var C = L.filter(function (m) { return m.statut === s[0]; }).sort(function (a, b) { return (a.priorite || 2) - (b.priorite || 2) || a.nom.localeCompare(b.nom); });
      return '<section class="prb-col' + (P.colonne === s[0] ? ' prb-col-ici' : '') + '" data-statut="' + s[0] + '" style="--c:' + COUL[s[0]] + '"><h3>' + s[1] + ' <span>' + C.length + '</span></h3><div class="prb-zone">' +
        (C.length ? C.map(carteMedia).join('') : '<p class="prb-vide">Déposez ici</p>') + '</div></section>';
    }).join('') + '</div>';
    return h;
  }
  function basculeAffichage() {
    return '<div class="prb-bascule" role="group" aria-label="Affichage"><button data-pr="affichage" data-v="colonnes" aria-pressed="' + (P.affichage !== 'liste') + '">Colonnes</button><button data-pr="affichage" data-v="liste" aria-pressed="' + (P.affichage === 'liste') + '">Liste</button></div>';
  }
  var glisse = null;
  document.addEventListener('dragstart', function (ev) { var c = ev.target.closest && ev.target.closest('#pr-vue .prb-c'); if (!c) return; glisse = c.dataset.id; c.classList.add('prb-glisse'); try { ev.dataTransfer.setData('text/plain', glisse); ev.dataTransfer.effectAllowed = 'move'; } catch (e) { /* rien */ } });
  document.addEventListener('dragend', function (ev) { var c = ev.target.closest && ev.target.closest('#pr-vue .prb-c'); if (c) c.classList.remove('prb-glisse'); document.querySelectorAll('.prb-col-survol').forEach(function (x) { x.classList.remove('prb-col-survol'); }); });
  document.addEventListener('dragover', function (ev) { var col = glisse && ev.target.closest && ev.target.closest('#pr-vue .prb-col'); if (!col) return; ev.preventDefault(); document.querySelectorAll('.prb-col-survol').forEach(function (x) { if (x !== col) x.classList.remove('prb-col-survol'); }); col.classList.add('prb-col-survol'); });
  document.addEventListener('drop', function (ev) {
    var col = glisse && ev.target.closest && ev.target.closest('#pr-vue .prb-col'); if (!col) return; ev.preventDefault();
    var id = glisse, m = media(id); glisse = null; col.classList.remove('prb-col-survol');
    if (m && m.statut !== col.dataset.statut) { P.colonne = col.dataset.statut; resultat(id, col.dataset.statut); }
  });

  // ---------- Kit presse (table presse_kit) : ce que les journalistes acceptés trouvent dans leur espace ----------
  var KCAT = [['communique', 'Communiqués'], ['photos', 'Photos HD'], ['logos', 'Logos'], ['dossier', 'Dossier de présentation'], ['chiffres', 'Chiffres clés'], ['autre', 'Autres documents']];
  var KITBASE = ['communique', 'photos', 'logos'];
  // Médiathèque : ses catégories, rapportées aux manques du kit presse (communiqués à part : ils ont leur onglet)
  var MCAT = [['logos', 'Logos'], ['affiche', 'Affiche'], ['dossiers', 'Dossiers'], ['photos', 'Photos HD'], ['gabarits', 'Gabarits réseaux'], ['charte', 'Charte']];
  function manqueKit() {
    if (P.media) return ['photos', 'logos'].filter(function (c) { return !P.media.some(function (k) { return k.categorie === c && k.statut === 'pret'; }); });
    var K = P.kit || [];
    return KITBASE.filter(function (c) { return !K.some(function (k) { return k.categorie === c && k.visible; }); });
  }
  function vueKitMedia() {
    var L = P.media, prets = L.filter(function (k) { return k.statut === 'pret'; }), avenir = L.filter(function (k) { return k.statut !== 'pret'; });
    var admin = !!(P.ctx && P.ctx.admin && !P.ctx.apercu);
    var h = '<div class="prk-tete"><div><h2>Kit presse</h2><p>Il vient de la Médiathèque : chaque élément coché « Presse » y arrive tout seul.</p></div><span class="prk-act">' +
      (admin ? '<a class="prd-btn prd-oui" href="#/mediatheque">Ouvrir la Médiathèque</a>' : '') +
      '<a class="prd-btn" href="https://espace.flore-festival.fr/presse/?demo" target="_blank" rel="noopener">Voir l\'espace presse</a></span></div>';
    var manque = manqueKit();
    if (manque.length) h += '<div class="prk-manque"><b>À compléter</b><span>' + manque.map(function (c) { return lib(MCAT, c); }).join(' · ') + '</span></div>';
    h += '<div class="prk-grille">' + MCAT.map(function (c) {
      var T = prets.filter(function (k) { return k.categorie === c[0]; }); if (!T.length) return '';
      return '<section class="prk-cat"><h3>' + c[1] + ' <span>' + T.length + '</span></h3>' + T.map(function (k) {
        var lien = k.url && /^https:\/\//.test(k.url) ? '<a href="' + esc(k.url) + '" target="_blank" rel="noopener"><b>' + esc(k.titre) + '</b></a>' : '<b>' + esc(k.titre) + '</b>';
        return '<div class="prk-l"><div>' + lien + '<small>' + esc([k.format, k.fichier ? 'fichier privé' : '', k.description].filter(Boolean).join(' · ')) + '</small></div></div>';
      }).join('') + '</section>';
    }).join('') + (avenir.length ? '<section class="prk-cat"><h3>Bientôt <span>' + avenir.length + '</span></h3>' + avenir.map(function (k) {
      return '<div class="prk-l prk-cache"><div><b>' + esc(k.titre) + '</b><small>' + esc(k.description || '') + '</small></div></div>';
    }).join('') + '</section>' : '') + '</div>';
    return h;
  }
  function vueKit() {
    if (P.media) return vueKitMedia();
    var K = P.kit || [], w = ecriture();
    var manque = manqueKit();
    var h = '<div class="prk-tete"><div><h2>Kit presse</h2><p>Ce que chaque journaliste accepté trouve dans son espace presse. Les fichiers restent sur le CDN : collez ici leur lien.</p></div>' +
      '<a class="prd-btn" href="https://espace.flore-festival.fr/presse/?demo" target="_blank" rel="noopener">Voir l\'espace presse</a></div>';
    if (manque.length) h += '<div class="prk-manque"><b>À compléter</b><span>' + manque.map(function (c) { return lib(KCAT, c); }).join(' · ') + '</span></div>';
    h += '<div class="prk-grille">' + KCAT.map(function (c) {
      var L = K.filter(function (k) { return k.categorie === c[0]; });
      return '<section class="prk-cat"><h3>' + c[1] + ' <span>' + L.length + '</span></h3>' + (L.length ? L.map(function (k) {
        return '<div class="prk-l' + (k.visible ? '' : ' prk-cache') + '"><div><a href="' + esc(k.url) + '" target="_blank" rel="noopener"><b>' + esc(k.titre) + '</b></a><small>' + esc([k.format, k.description].filter(Boolean).join(' · ')) + '</small></div>' +
          (w ? '<span class="prk-act"><button class="prd-btn prk-p" data-pr="kit-vis" data-id="' + k.id + '">' + (k.visible ? 'Visible' : 'Caché') + '</button><button class="prd-btn prk-p prd-non" data-pr="kit-suppr" data-id="' + k.id + '" aria-label="Supprimer ' + esc(k.titre) + '">×</button></span>' : '') + '</div>';
      }).join('') : '<p class="prk-vide">Rien pour l\'instant.</p>') + '</section>';
    }).join('') + '</div>';
    if (w) h += '<form class="prk-ajout" data-pr-kit><h3>Ajouter au kit</h3><div class="prk-champs">' +
      '<label>Catégorie<select name="categorie">' + KCAT.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join('') + '</select></label>' +
      '<label>Titre<input name="titre" maxlength="120" required placeholder="Communiqué de lancement"></label>' +
      '<label>Lien du fichier<input name="url" type="url" maxlength="500" required placeholder="https://enjoylife.b-cdn.net/Flore/…"></label>' +
      '<label>Format<input name="format" maxlength="40" placeholder="PDF, SVG…"></label>' +
      '<label class="prk-large">Description<input name="description" maxlength="300" placeholder="Une ligne pour le journaliste (facultatif)"></label></div>' +
      '<button class="prd-btn prd-oui">Ajouter</button></form>';
    return h;
  }
  async function kitEcrire(promesse, message) {
    var r = await promesse;
    if (r.error) { toast(r.error.message && r.error.message.length < 160 ? r.error.message : 'Enregistrement refusé.', 'erreur'); return; }
    if (Array.isArray(r.data) && !r.data.length) { toast('Rien n\'a été enregistré : élément introuvable ou droits insuffisants.', 'erreur'); await lire(); rendre(); return; }
    toast(message, 'ok'); await lire(); rendre();
  }
  document.addEventListener('submit', function (ev) {
    var fs = ev.target.closest('[data-pr-sprint]'); if (fs) { ev.preventDefault(); return sprintEnregistrer(fs); }
    var f = ev.target.closest('[data-pr-kit]'); if (!f) return; ev.preventDefault();
    if (!/^https:\/\//.test(f.url.value.trim())) return toast('Le lien doit commencer par https://', 'erreur');
    var max = (P.kit || []).reduce(function (m, k) { return Math.max(m, k.ordre || 0); }, 0);
    kitEcrire(api.client.from('presse_kit').insert({ categorie: f.categorie.value, titre: f.titre.value.trim(), url: f.url.value.trim(), format: f.format.value.trim() || null, description: f.description.value.trim() || null, ordre: max + 10 }).select('id'), 'Ajouté au kit presse.');
  });

  // ---------- Demandes du portail presse (page /presse/ du site) ----------
  var OBJETS = { accreditation: 'Accréditation', interview: 'Interview', question: 'Question', visuels: 'Visuels HD' };
  var FONCTIONS = { journaliste: 'Journaliste', redaction_chef: 'Rédaction en chef', photographe: 'Photographe', cadreur: 'Cadreur, vidéaste', animateur: 'Animateur, animatrice', createur: 'Créateur de contenu', pigiste: 'Pigiste', autre: 'Autre' };
  var DST = { nouvelle: ['Nouvelle', 'prd-p-new'], acceptee: ['Acceptée', 'prd-p-ok'], refusee: ['Refusée', 'prd-p-non'], traitee: ['Traitée', 'prd-p-fait'], retiree: ['Accès retiré', 'prd-p-non'] };
  function carteDemande(d) {
    var st = DST[d.statut] || DST.nouvelle, w = ecriture(), m = d.media_id ? media(d.media_id) : null;
    var h = '<article class="prd-carte prd-' + d.statut + '"><header><div><h3>' + esc(d.media) + '</h3><p>' + esc(d.prenom + ' ' + d.nom) + (d.fonction ? ' · ' + esc(FONCTIONS[d.fonction] || d.fonction) : '') +
      (d.type_media ? ' · ' + esc(lib(TYPES, d.type_media)) : '') + '</p></div><span class="prd-pill ' + st[1] + '">' + st[0] + '</span></header>' + carteProfil(profilDe(d.email)) +
      '<div class="prd-objets">' + d.objets.map(function (o) { return '<span class="prd-obj prd-obj-' + o + '">' + esc(OBJETS[o] || o) + '</span>'; }).join('') +
      (d.accompagnants ? '<span class="prd-obj">+ ' + d.accompagnants + ' accompagnant' + (d.accompagnants > 1 ? 's' : '') + '</span>' : '') +
      (d.echeance ? '<span class="prd-ech">Bouclage le ' + esc(dateFr(d.echeance)) + '</span>' : '') + '</div>' +
      '<p class="prd-sujet">' + esc(d.sujet).replace(/\n/g, '<br>') + '</p>' +
      (d.interview_avec ? '<p class="prd-avec"><b>Interview souhaitée avec :</b> ' + esc(d.interview_avec) + '</p>' : '') +
      '<p class="prd-coord"><a href="mailto:' + esc(d.email) + '">' + esc(d.email) + '</a>' + (d.telephone ? ' · <a href="tel:' + esc(d.telephone.replace(/[^0-9+]/g, '')) + '">' + esc(d.telephone) + '</a>' : '') + '</p>';
    if (d.statut === 'acceptee') h += '<p class="prd-fait">' + (m ? 'Rangé dans <button class="prd-lien" data-pr="media" data-id="' + m.id + '">' + esc(m.nom) + '</button>' : 'Rangé dans le fichier presse') +
      (d.invite_id ? ' · invitation média créée (' + (1 + (d.accompagnants || 0)) + ' place' + (d.accompagnants ? 's' : '') + '), visible dans Invitations et à l\'accueil le jour J' : '') + '</p>';
    if (w) {
      h += '<div class="prd-dec">';
      if (d.statut === 'nouvelle') h += '<button class="prd-btn prd-oui" data-pr="dem" data-id="' + d.id + '" data-v="acceptee">Accepter' + (d.objets.indexOf('accreditation') >= 0 ? ' et accréditer' : '') + '</button>' +
        '<button class="prd-btn prd-non" data-pr="dem" data-id="' + d.id + '" data-v="refusee">Refuser</button>';
      else if (d.statut === 'acceptee') h += '<button class="prd-btn" data-pr="dem" data-id="' + d.id + '" data-v="traitee">Marquer traitée</button>';
      else if (d.statut === 'retiree') h += '<button class="prd-btn prd-oui" data-pr="acces-rendre" data-id="' + d.id + '">Rendre l\'accès</button>';
      else h += '<button class="prd-btn" data-pr="dem" data-id="' + d.id + '" data-v="nouvelle">Rouvrir</button>';
      // Accès ouvert (acceptée ou traitée) : le couper d'un geste, sans passer par Rouvrir puis Refuser (15/12)
      if (d.statut === 'acceptee' || d.statut === 'traitee') h += '<button class="prd-btn prd-non" data-pr="acces-retirer" data-id="' + d.id + '">Retirer l\'accès</button>';
      h += '<small>' + (d.source === 'site' ? 'Portail du site' : 'Dashboard') + ' · ' + esc(dateFr(d.cree_le)) + '</small></div>';
    }
    return h + '</article>';
  }
  function vueDemandes() {
    var D = P.dem || [], nv = D.filter(function (d) { return d.statut === 'nouvelle'; }), acc = D.filter(function (d) { return d.statut === 'acceptee' && d.objets.indexOf('accreditation') >= 0; });
    var h = '<div class="prd-kpis"><div><b>' + nv.length + '</b><span>à traiter</span></div><div><b>' + acc.length + '</b><span>accréditation' + (acc.length > 1 ? 's' : '') + '</span></div><div><b>' +
      acc.reduce(function (s, d) { return s + 1 + (d.accompagnants || 0); }, 0) + '</b><span>places presse</span></div><div><b>' + D.length + '</b><span>demande' + (D.length > 1 ? 's' : '') + ' reçue' + (D.length > 1 ? 's' : '') + '</span></div></div>';
    if (P.ctx && P.ctx.admin) h += '<div class="prd-inter' + (P.portail ? ' on' : '') + '"><span></span><div><b>Portail presse du site : ' + (P.portail ? 'ouvert' : 'fermé') + '</b><small>' +
      (P.portail ? 'La page /presse/ enregistre les demandes ici.' : 'Fermé, la page /presse/ envoie les demandes par e-mail à contact@, comme avant.') + '</small></div>' +
      '<button class="prd-btn ' + (P.portail ? '' : 'prd-oui') + '" data-pr="portail">' + (P.portail ? 'Fermer' : 'Ouvrir le portail') + '</button></div>';
    if (window.ESPACES) h += window.ESPACES.html('presse');
    var ordre = D.slice().sort(function (a, b) { return (a.statut !== 'nouvelle') - (b.statut !== 'nouvelle') || (a.cree_le < b.cree_le ? 1 : -1); });
    return h + (ordre.length ? '<div class="prd-liste">' + ordre.map(carteDemande).join('') + '</div>' :
      '<div class="prd-vide">Aucune demande pour l\'instant. Les accréditations, interviews et questions des journalistes arriveront ici' + (P.portail ? '.' : ' dès que le portail sera ouvert.') + '</div>');
  }
  async function decider(id, statut, b) {
    if (statut === 'refusee' && !(await UI.confirmer(b, { texte: 'Refuser cette demande ?', consequence: 'Aucun e-mail ne part.', danger: true, ok: 'Refuser' }))) return;
    if (b) b.disabled = true;
    var r = await api.client.rpc('presse_demande_decider', { p_id: id, p_statut: statut });
    if (r.error) { toast(erreurTexte(r.error), 'erreur'); if (b) b.disabled = false; return; }
    toast(statut === 'acceptee' ? (r.data.invite_id ? 'Acceptée : média rangé, invitation média créée' : 'Acceptée : média rangé') : statut === 'refusee' ? 'Demande refusée' : 'Enregistré', 'ok');
    recharger();
  }
  async function accesPresse(id, rendre_, b) {
    var d = (P.dem || []).filter(function (x) { return x.id === id; })[0]; if (!d) return;
    if (!(await UI.confirmer(b, rendre_
      ? { texte: 'Rendre l\'accès de ' + d.prenom + ' ' + d.nom + ' ?', consequence: 'Son espace presse se rouvre avec ses demandes d\'avant, sans aucun e-mail.', ok: 'Rendre l\'accès' }
      : { texte: 'Retirer l\'accès de ' + d.prenom + ' ' + d.nom + ' ?', consequence: 'Son espace presse se ferme pour toutes ses demandes acceptées, sans aucun e-mail.', danger: true, ok: 'Retirer l\'accès' }))) return;
    if (b) b.disabled = true;
    var r = await api.client.rpc(rendre_ ? 'presse_acces_rendre' : 'presse_acces_retirer', { p_email: d.email });
    if (r.error) { toast(erreurTexte(r.error), 'erreur'); if (b) b.disabled = false; return; }
    toast(rendre_ ? 'Accès rendu' : 'Accès retiré. « Rendre l\'accès » le rouvre.', 'ok');
    recharger();
  }
  async function basculerPortail(b) {
    var o = !P.portail;
    if (o && !(await UI.confirmer(b, { texte: 'Ouvrir le portail presse ?', consequence: 'La page /presse/ enregistrera les demandes ici. Aucun e-mail automatique.', ok: 'Ouvrir' }))) return;
    b.disabled = true;
    var r = await api.client.from('parametres').update({ presse_portail_ouvert: o }).eq('id', true).select('presse_portail_ouvert');
    if (r.error || !(r.data || []).length) { toast(r.error ? erreurTexte(r.error) : 'Rien n\'a été enregistré : droits insuffisants ou réglages introuvables.', 'erreur'); b.disabled = false; return; }
    P.portail = o; toast(o ? 'Portail ouvert' : 'Portail fermé', 'ok'); rendre();
  }

  function contactHtml(m) {
    var c = [m.contact_nom ? esc(m.contact_nom) + (m.contact_role ? ' <small>' + esc(m.contact_role) + '</small>' : '') : '',
      m.email ? '<a href="mailto:' + esc(m.email) + '">' + esc(m.email) + '</a>' : '', m.telephone ? '<a href="tel:' + esc(m.telephone) + '">' + esc(m.telephone) + '</a>' : ''].filter(Boolean);
    return c.length ? c.join('<br>') : '<span class="pr-manque">Contact à trouver</span>';
  }
  var RESULTATS = [['contacte', 'Contacté'], ['interesse', 'Intéressé'], ['publie', 'Sujet paru'], ['sans_suite', 'Sans suite']];
  function ligneAppel(m) {
    var r = enRetard(m) ? '<span class="pr-relance">Relance due</span>' : m.prochaine_le && m.statut !== 'a_contacter' ? '<small class="pr-doux">Relance le ' + dateFr(m.prochaine_le) + '</small>' : '';
    return '<li class="pr-appel pr-st-' + m.statut + '"><div class="pr-appel-qui"><button class="pr-appel-nom" data-pr="media" data-id="' + m.id + '"><b>' + esc(m.nom) + '</b>' + (m.emission ? '<small>' + esc(m.emission) + '</small>' : '') + '</button>' +
      '<span class="pr-appel-etat">' + esc(lib(STATUTS, m.statut)) + '</span>' + r + '</div>' +
      '<div class="pr-appel-contact">' + contactHtml(m) + '</div>' +
      (ecriture() ? '<div class="pr-appel-act">' + boutonEcrire(m) + RESULTATS.map(function (s) {
        return '<button class="pr-res' + (m.statut === s[0] ? ' actif' : '') + '" data-pr="resultat" data-id="' + m.id + '" data-v="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>' : '') + '</li>';
  }
  function vueStrategie() {
    var M = P.medias || [], v = P.vagueVue ? P.vagues.filter(function (x) { return x.numero === P.vagueVue; })[0] : vagueCourante();
    if (!v) return '<section class="pr-bloc"><p class="pr-vide">Aucune vague pour l\'instant.' + (ecriture() ? ' <button class="ui-btn ui-btn-petit" data-pr="nouvelle-vague">Créer la première vague</button>' : '') + '</p></section>';
    var L = M.filter(function (m) { return m.vague === v.numero; }).sort(function (a, b) { return (a.statut === 'sans_suite') - (b.statut === 'sans_suite') || (a.priorite || 2) - (b.priorite || 2) || a.nom.localeCompare(b.nom); });
    var relances = M.filter(function (m) { return enRetard(m) && m.vague !== v.numero; });
    var j = v.debut ? joursAvant(v.debut) : null, quand = v.debut ? (j > 0 ? 'Commence dans ' + j + ' jour' + (j > 1 ? 's' : '') + ', le ' + dateFr(v.debut) : 'Du ' + dateFr(v.debut) + (v.fin ? ' au ' + dateFr(v.fin) : '')) : 'Dates à fixer';
    var cp = P.cps.filter(function (c) { return c.titre.indexOf('Communiqué ' + v.numero + ' ') === 0 || (v.numero === 4 && /^Invitation presse/.test(c.titre)) || (v.numero === 5 && /bilan/i.test(c.titre)); })[0];
    var sansContact = L.filter(function (m) { return !m.email && !m.telephone && !m.contact_nom; }).length, a = avance(L);
    var h = '<section class="pr-bloc pr-vague-en-cours"><div class="pr-vague-tete"><span class="pr-vague-num">' + v.numero + '</span><div><small>' + (P.vagueVue ? 'Vague ' + v.numero : (j > 0 ? 'Prochaine vague' : 'Vague en cours')) + ' · ' + esc(quand) + '</small>' +
      '<h2>' + esc(v.titre) + '</h2></div>' + (ecriture() ? '<button class="ui-btn ui-btn-petit" data-pr="vague" data-id="' + v.id + '">Modifier</button>' : '') + '</div>' +
      '<div class="pr-pitch"><div class="pr-pitch-t"><b>Ce qu\'on raconte</b><button class="ui-btn ui-btn-petit" data-pr="copier" data-v="' + esc(v.message || '') + '">Copier</button></div><p>' + esc(v.message || 'Message à écrire.') + '</p>' +
      '<div class="pr-kit">' + (cp ? '<button class="pr-kit-l" data-pr="cp" data-id="' + cp.id + '">' + esc(lib(CP_STATUTS, cp.statut)) + ' : ' + esc(cp.titre.replace(/^Communiqué \d+ · /, 'Communiqué : ')) + '</button>' : '') +
        '<a class="pr-kit-l" href="https://espace.flore-festival.fr/presentation/" target="_blank" rel="noopener">Dossier de présentation à envoyer</a>' +
        '<span class="pr-kit-l pr-kit-fixe">Contact presse : contact@flore-festival.fr</span></div></div>' +
      '<div class="pr-appels-t"><h3>' + L.length + ' média' + (L.length > 1 ? 's' : '') + ' à contacter</h3><span>' + a.c + ' fait' + (a.c > 1 ? 's' : '') + (sansContact ? ' · <b class="pr-manque">' + sansContact + ' sans contact</b>' : '') + '</span>' + barre(a) + '</div>' +
      (L.length ? '<ul class="pr-appels">' + L.map(ligneAppel).join('') + '</ul>' : '<p class="pr-vide">Aucun média dans cette vague. Rangez-en depuis « Tous les médias ».</p>') +
      (ecriture() ? '<p class="pr-astuce">Un clic sur le résultat suffit : « Contacté » prévoit une relance dans 7 jours, elle remonte ici et dans le Tableau de bord le jour venu.</p>' : '') + '</section>';
    if (relances.length) h += '<section class="pr-bloc"><div class="pr-appels-t"><h3>Relances dues des autres vagues</h3></div><ul class="pr-appels">' + relances.map(ligneAppel).join('') + '</ul></section>';
    h += '<section class="pr-bloc"><div class="pr-appels-t"><h3>Le calendrier</h3>' + (ecriture() ? '<button class="ui-btn ui-btn-petit" data-pr="nouvelle-vague">Ajouter une vague</button>' : '') + '</div><ol class="pr-frise">' + P.vagues.map(function (x) {
      var ax = avance(M.filter(function (m) { return m.vague === x.numero; }));
      return '<li><button class="pr-frise-v' + (x.numero === v.numero ? ' actif' : '') + '" data-pr="voir-vague" data-v="' + x.numero + '"><span class="pr-vague-num">' + x.numero + '</span><b>' + esc(x.titre) + '</b>' +
        '<small>' + esc(x.debut ? dateFr(x.debut).slice(0, 5) + (x.fin ? ' au ' + dateFr(x.fin).slice(0, 5) : '') : 'Dates à fixer') + ' · ' + ax.c + '/' + ax.n + '</small>' + barre(ax) + '</button></li>'; }).join('') + '</ol></section>';
    h += '<details class="pr-bloc pr-reperes"><summary>Repères pour parler de FLORE</summary><ul>' +
      '<li><b>Quoi, où, quand</b> : FLORE Festival, samedi 17 avril 2027, Ainterexpo, Bourg-en-Bresse (Ain).</li>' +
      '<li><b>La phrase</b> : « le premier festival sans gluten et sans lactose ». Un festival de musique, de goût et de bien-être qui se trouve être sans gluten et sans lactose, pas un salon médical.</li>' +
      '<li><b>À ne jamais dire</b> : « 100 % » (seuls le Jardin des Saveurs et les bars le sont entièrement), « sans lait » (on dit « sans lactose »), « tête d\'affiche » (on dit « à l\'affiche »).</li>' +
      '<li><b>Partenaires à citer</b> : Schär, Gutsense (les Causeries), l\'AFDIAG, Sans Gluten Pizza, Radio Scoop.</li></ul></details>';
    return h;
  }
  function plusJours(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  async function resultat(id, statut) {
    var m = media(id); if (!m) return;
    var vals = { statut: statut };
    if (statut === 'contacte' || statut === 'interesse' || statut === 'relance' || statut === 'en_discussion') { vals.prochaine_le = plusJours(statut === 'en_discussion' ? 5 : 7); vals.prochaine_action = statut === 'contacte' || statut === 'relance' ? 'Relancer' : 'Faire le point'; }
    else { vals.prochaine_le = null; vals.prochaine_action = null; }
    try {
      await enregistrer('presse_medias', id, vals);
      if (statut === 'contacte' && m.statut === 'a_contacter') { try { await enregistrer('presse_echanges', null, { media_id: id, le: aujourdhui(), canal: 'email', resume: 'Premier contact (vague ' + (m.vague || '?') + ')' }); } catch (e) { /* l'historique est un plus */ } }
      toast(m.nom + ' : ' + lib(STATUTS, statut).toLowerCase() + '.', 'ok'); await recharger();
    } catch (e) { toast(erreurTexte(e), 'erreur'); }
  }

  function vueMedias() {
    var q = P.q.toLowerCase(), L = (P.medias || []).filter(function (m) {
      if (P.filtre === 'contactes' && m.statut === 'a_contacter') return false;
      if (P.filtre === 'chauds' && m.statut !== 'en_discussion' && m.statut !== 'interesse') return false;
      if (P.filtre === 'retard' && !enRetard(m)) return false;
      if (P.filtre === 'encours' && EN_COURS[m.statut] == null) return false;
      if (/^attente-/.test(P.filtre) && attente(m) !== P.filtre.slice(8)) return false;
      if (P.filtre && !FILTRES_SPECIAUX[P.filtre] && m.statut !== P.filtre) return false;
      if (P.type && m.type !== P.type) return false;
      if (P.portee && m.portee !== P.portee) return false;
      if (P.zone && (m.zone || '') !== P.zone) return false;
      if (P.vague && String(m.vague || '') !== P.vague) return false;
      if (q && [m.nom, m.groupe, m.emission, m.contact_nom, m.zone, m.region].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var h = '<div class="pr-barre"><input type="search" class="pr-recherche" placeholder="Rechercher un média, une émission, un contact" value="' + esc(P.q) + '" aria-label="Rechercher">' +
      '<select class="pr-type" aria-label="Type de média"><option value="">Tous les types</option>' + TYPES.map(function (t) { return '<option value="' + t[0] + '"' + (P.type === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select>' +
      '<select class="pr-portee" aria-label="Portée"><option value="">Toutes les portées</option>' + PORTEES.map(function (t) { return '<option value="' + t[0] + '"' + (P.portee === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select>' +
      (P.vagues.length ? '<select class="pr-vague" aria-label="Vague"><option value="">Toutes les vagues</option>' + P.vagues.map(function (v) { return '<option value="' + v.numero + '"' + (P.vague === String(v.numero) ? ' selected' : '') + '>Vague ' + v.numero + '</option>'; }).join('') + '</select>' : '') +
      (P.zone ? '<button class="pr-zone-actif" data-pr="zone" data-v="">' + esc(P.zone) + ' ×</button>' : '') +
      (ecriture() ? '<button class="ui-btn ui-btn-principal" data-pr="nouveau-media">Ajouter un média</button>' : '') + '</div>' +
      '<div class="pr-puces"><button data-pr="filtre" data-v=""' + (!P.filtre ? ' aria-pressed="true"' : '') + '>Tous</button>' +
      (FILTRES_SPECIAUX[P.filtre] ? '<button data-pr="filtre" data-v="" aria-pressed="true" aria-label="Retirer le filtre ' + esc(FILTRES_SPECIAUX[P.filtre]) + '">' + esc(FILTRES_SPECIAUX[P.filtre]) + ' ×</button>' : '') +
      STATUTS.map(function (s) { var n = (P.medias || []).filter(function (m) { return m.statut === s[0]; }).length;
        return '<button data-pr="filtre" data-v="' + s[0] + '"' + (P.filtre === s[0] ? ' aria-pressed="true"' : '') + '>' + s[1] + ' <span>' + n + '</span></button>'; }).join('') + '</div>';
    if (!L.length) return h + '<p class="pr-vide">' + ((P.medias || []).length ? 'Aucun média pour ce filtre.' : 'Aucun média pour l\'instant.') + '</p>';
    h += '<div class="pr-table" role="table"><div class="pr-ligne pr-entete" role="row"><span>Média</span><span>Contact</span><span>Où on en est</span><span>Prochaine action</span></div>';
    L.forEach(function (m) {
      var der = P.echanges.filter(function (e) { return e.media_id === m.id; })[0];
      h += '<button class="pr-ligne" role="row" data-pr="media" data-id="' + m.id + '">' +
        '<span class="pr-media"><b>' + (m.priorite === 1 ? '<i class="pr-prio" title="Priorité haute"></i>' : '') + esc(m.nom) + '</b><small>' + esc([m.emission, lib(TYPES, m.type), lib(PORTEES, m.portee), m.zone].filter(Boolean).join(' · ')) + (m.vague ? ' · <i class="pr-vague-tag">Vague ' + m.vague + '</i>' : '') + '</small></span>' +
        '<span class="pr-contact">' + (m.contact_nom ? esc(m.contact_nom) + (m.contact_role ? '<small>' + esc(m.contact_role) + '</small>' : '') : '<small>Rédaction</small>') + '</span>' +
        '<span><em class="pr-statut pr-s-' + m.statut + '">' + lib(STATUTS, m.statut) + '</em>' + (der ? '<small>' + lib(CANAUX, der.canal) + ' le ' + dateFr(der.le) + '</small>' : '') + '</span>' +
        '<span class="pr-action' + (enRetard(m) ? ' pr-retard' : '') + '">' + esc(m.prochaine_action || '') + (m.prochaine_le ? '<small>' + (enRetard(m) ? 'Due depuis le ' : 'Le ') + dateFr(m.prochaine_le) + '</small>' : '') + '</span></button>';
    });
    return h + '</div><p class="pr-compte">' + L.length + ' média' + (L.length > 1 ? 's' : '') + '</p>';
  }

  function vueCps() {
    var h = '<div class="pr-barre">' + (ecriture() ? '<button class="ui-btn ui-btn-principal" data-pr="nouveau-cp">Nouveau communiqué</button>' : '') + '</div>' +
      '<p class="pr-astuce">Un communiqué paraît dans l\'espace presse seulement s\'il est « Envoyé » et coché visible. Un brouillon n\'y est jamais montré.</p>';
    if (!P.cps.length) return h + '<p class="pr-vide">Aucun communiqué pour l\'instant.</p>';
    // Envoyés d'abord, puis dans l'ordre des vagues (« Vague N » dans la cible)
    function nVague(c) { var x = /Vague (\d+)/.exec(c.cible || ''); return x ? Number(x[1]) : 99; }
    var L = P.cps.slice().sort(function (a, b) { return (a.statut !== 'envoye') - (b.statut !== 'envoye') || nVague(a) - nVague(b); });
    return h + '<div class="pr-cartes">' + L.map(function (c) {
      var vis = c.statut === 'envoye' && c.espace_visible !== false;
      return '<button class="pr-carte" data-pr="cp" data-id="' + c.id + '"><em class="pr-statut pr-cp-' + c.statut + '">' + lib(CP_STATUTS, c.statut) + '</em>' +
        '<em class="pr-statut ' + (vis ? 'pr-visible' : 'pr-masque') + '">' + (vis ? 'Visible des journalistes' : 'Pas visible des journalistes') + '</em>' +
        '<b>' + esc(c.titre) + '</b><small>' + esc([c.publie_le ? 'Publié le ' + dateHeure(c.publie_le) : '', c.envoye_le ? 'Envoyé le ' + dateFr(c.envoye_le) : '', c.cible].filter(Boolean).join(' · ')) + '</small>' +
        (c.resume ? '<small>' + esc(c.resume.length > 140 ? c.resume.slice(0, 140) + '…' : c.resume) + '</small>' : '') +
        (c.note ? '<small class="pr-cp-lire">' + (c.note.length > 1500 ? 'Texte rédigé, à lire' : 'Plan et notes, à lire') + '</small>' : '') + '</button>';
    }).join('') + '</div>';
  }

  function vueRet() {
    var h = '<div class="pr-barre">' + (ecriture() ? '<button class="ui-btn ui-btn-principal" data-pr="nouvelle-ret">Ajouter une retombée</button>' : '') + '</div>';
    if (!P.ret.length) return h + '<p class="pr-vide">Aucune retombée pour l\'instant.</p>';
    return h + '<div class="pr-table pr-table-ret" role="table"><div class="pr-ligne pr-entete" role="row"><span>Date</span><span>Média</span><span>Sujet</span><span>Audience</span></div>' +
      P.ret.map(function (r) {
        var m = r.media_id && media(r.media_id);
        return '<button class="pr-ligne" role="row" data-pr="ret" data-id="' + r.id + '"><span>' + (dateFr(r.le) || '<small>Date ?</small>') + '</span>' +
          '<span class="pr-media"><b>' + esc(m ? m.nom : (r.media_nom || '')) + '</b><small>' + lib(R_TYPES, r.type) + '</small></span>' +
          '<span>' + esc(r.titre) + (r.lien ? '<small>Lien enregistré</small>' : '') + '</span><span>' + (r.audience != null ? NB.format(r.audience) : '') + '</span></button>';
      }).join('') + '</div>';
  }

  // ---------- Formulaires (panneau) ----------
  function champ(c, v) {
    var dis = ecriture() ? '' : ' disabled', val = v == null ? '' : v, id = 'pr-c-' + c.n;
    if (c.t === 'case') return '<div class="ui-champ' + (c.large ? ' pr-large' : '') + '"><label class="prp-case" for="' + id + '"><input id="' + id + '" name="' + c.n + '" type="checkbox"' + (val === false ? '' : ' checked') + dis + '> ' + c.l + '</label>' +
      (c.aide ? '<span class="ui-aide">' + esc(c.aide) + '</span>' : '') + '</div>';
    var h = '<div class="ui-champ' + (c.large ? ' pr-large' : '') + '"><label for="' + id + '">' + c.l + (c.req ? ' *' : '') + '</label>';
    if (c.t === 'select') h += '<select id="' + id + '" name="' + c.n + '"' + dis + '>' + (c.vide ? '<option value="">' + c.vide + '</option>' : '') + c.o.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
    else if (c.t === 'area') h += '<textarea id="' + id + '" name="' + c.n + '" rows="' + (c.rows || 3) + '" maxlength="' + (c.max || 2000) + '"' + dis + '>' + esc(val) + '</textarea>';
    else h += '<input id="' + id + '" name="' + c.n + '" type="' + (c.t || 'text') + '"' + (c.max ? ' maxlength="' + c.max + '"' : '') + (c.req ? ' required' : '') + (c.ph ? ' placeholder="' + esc(c.ph) + '"' : '') + (c.liste ? ' list="pr-l-' + c.liste + '"' : '') + ' value="' + esc(val) + '"' + dis + '>' +
      (c.liste ? '<datalist id="pr-l-' + c.liste + '">' + valeursDistinctes(c.liste).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' : '');
    if (c.compteur) h += '<span class="ui-aide" data-pr-compte="' + c.n + '">' + String(val).length + ' / ' + c.max + '</span>';
    if (c.aide) h += '<span class="ui-aide">' + esc(c.aide) + '</span>';
    return h + '</div>';
  }
  function valeurs(form, champs) {
    var o = {};
    champs.forEach(function (c) {
      if (c.t === 'case') { o[c.n] = !!form.elements[c.n].checked; return; }
      var v = form.elements[c.n].value.trim();
      if (c.t === 'number') o[c.n] = v === '' ? null : Number(v.replace(/\s/g, '').replace(',', '.'));
      else if (c.n === 'priorite') o[c.n] = Number(v);
      else if (c.n === 'vague') o[c.n] = v === '' ? null : Number(v);
      else o[c.n] = v === '' ? null : v;
    });
    return o;
  }
  function erreurTexte(e) {
    var m = String((e && (e.message || e.details)) || e || '');
    if (/presse_vagues_numero_key|duplicate key/.test(m)) return 'Ce numéro de vague existe déjà.';
    if (/presse_vagues_check|fin >= debut/.test(m)) return 'La fin de la vague est avant son début.';
    if (/email_check|presse_medias_email/.test(m)) return 'Adresse e-mail invalide.';
    if (/resume_check/.test(m)) return 'Résumé : 600 caractères au plus, sans < ni >.';
    if (/lien_check/.test(m)) return 'Le lien doit commencer par https://.';
    if (/row-level security|permission denied/.test(m)) return 'Tu n\'as pas le droit de modifier la presse.';
    return m || 'Enregistrement impossible.';
  }
  async function enregistrer(table, id, vals) {
    var c = api.client.from(table), r = id ? await c.update(vals).eq('id', id).select().single() : await c.insert(vals).select().single();
    if (r.error) throw r.error; return r.data;
  }
  async function supprimer(table, id, b, texte) {
    var ok = await UI.confirmer(b, { texte: texte, danger: true, ok: 'Supprimer' }); if (!ok) return false;
    var r = await api.client.from(table).delete().eq('id', id).select('id'); if (r.error) throw r.error;
    if (!(r.data || []).length) throw { message: 'Rien n\'a été supprimé : élément introuvable ou droits insuffisants.' }; return true;
  }

  function chMedia() { return [
    { n: 'nom', l: 'Média', req: true, max: 120 }, { n: 'emission', l: 'Émission, rubrique ou service', max: 160 },
    { n: 'type', l: 'Type', t: 'select', o: TYPES }, { n: 'portee', l: 'Portée', t: 'select', o: PORTEES },
    { n: 'zone', l: 'Zone (ville, département, pays)', max: 80, ph: 'Bourg-en-Bresse, Ain, Genève…', liste: 'zone' }, { n: 'region', l: 'Région', max: 80, ph: 'Auvergne-Rhône-Alpes, Suisse romande…', liste: 'region' },
    { n: 'vague', l: 'Vague de contact', t: 'select', vide: 'Aucune', o: P.vagues.map(function (v) { return [v.numero, 'Vague ' + v.numero + ' · ' + v.titre]; }) }, { n: 'suivi_par', l: 'Suivi par', max: 120 },
    { n: 'angle', l: 'Angle proposé à ce média', t: 'area', rows: 2, max: 500, large: true, ph: 'Le sujet qui l\'intéresse : santé, sortie en famille, gastronomie, musique…' },
    { n: 'statut', l: 'Où on en est', t: 'select', o: STATUTS }, { n: 'priorite', l: 'Priorité', t: 'select', o: [[1, 'Haute'], [2, 'Normale'], [3, 'Basse']] },
    { n: 'prochaine_action', l: 'Prochaine action', max: 300, large: true }, { n: 'prochaine_le', l: 'Pour le', t: 'date' },
    { n: 'contact_nom', l: 'Contact', max: 120, ph: 'Prénom Nom' }, { n: 'contact_role', l: 'Fonction', max: 120 },
    { n: 'email', l: 'E-mail', t: 'email', max: 200 }, { n: 'telephone', l: 'Téléphone', t: 'tel', max: 40 },
    { n: 'groupe', l: 'Groupe ou société', max: 120 }, { n: 'reference', l: 'Référence courrier', max: 60 },
    { n: 'adresse', l: 'Adresse postale', t: 'area', rows: 2, max: 300, large: true }, { n: 'note', l: 'Notes', t: 'area', rows: 4, max: 4000, large: true }
  ]; }
  var CH_VAGUE = [{ n: 'numero', l: 'Numéro', t: 'number', req: true }, { n: 'statut', l: 'État', t: 'select', o: V_STATUTS },
    { n: 'titre', l: 'Titre', req: true, max: 160, large: true, ph: 'Presse locale et régionale : annonce du line-up' },
    { n: 'debut', l: 'Du', t: 'date' }, { n: 'fin', l: 'Au', t: 'date' },
    { n: 'cibles', l: 'Cibles', max: 300, large: true, ph: 'Médias locaux de l\'Ain, radios lyonnaises, presse santé…' },
    { n: 'message', l: 'Message clé et angle', t: 'area', rows: 4, max: 2000, large: true }];
  var CH_ECH = [{ n: 'le', l: 'Date', t: 'date', req: true }, { n: 'canal', l: 'Par', t: 'select', o: CANAUX }, { n: 'resume', l: 'Ce qui s\'est dit', t: 'area', rows: 2, max: 2000, large: true }];
  var CH_CP = [{ n: 'titre', l: 'Titre', req: true, max: 200, large: true }, { n: 'statut', l: 'État', t: 'select', o: CP_STATUTS }, { n: 'envoye_le', l: 'Envoyé le', t: 'date' },
    { n: 'cible', l: 'Envoyé à', max: 300, large: true, ph: 'Presse régionale, nationale, santé…' }, { n: 'lien', l: 'Lien du communiqué', t: 'url', max: 600, large: true, ph: 'https://', aide: 'En PDF : collez le lien du fichier .pdf, l\'espace presse affiche « Ouvrir le PDF ».' },
    { n: 'resume', l: 'Résumé pour les journalistes', t: 'area', rows: 3, max: 600, large: true, compteur: true, ph: 'Deux ou trois phrases lues dans l\'espace presse.' },
    { n: 'espace_visible', l: 'Visible dans l\'espace presse', t: 'case', large: true, aide: 'Cochez-la une fois le communiqué envoyé : il paraît dans chaque espace presse seulement à l\'état « Envoyé ». Un brouillon n\'y est jamais montré.' },
    { n: 'note', l: 'Texte du brouillon et notes internes', t: 'area', rows: 12, max: 4000, large: true, aide: 'Jamais montré aux journalistes : l\'espace presse ne lit que le titre, le résumé et le lien.' }];
  function chRet() {
    return [{ n: 'titre', l: 'Titre ou sujet', req: true, max: 300, large: true },
      { n: 'media_id', l: 'Média', t: 'select', vide: 'Hors liste (préciser ci-dessous)', o: (P.medias || []).map(function (m) { return [m.id, m.nom + (m.emission ? ' · ' + m.emission : '')]; }) },
      { n: 'media_nom', l: 'Média hors liste', max: 120 }, { n: 'le', l: 'Date de parution', t: 'date' }, { n: 'type', l: 'Format', t: 'select', o: R_TYPES },
      { n: 'audience', l: 'Audience estimée', t: 'number' }, { n: 'lien', l: 'Lien', t: 'url', max: 600, large: true, ph: 'https://' }, { n: 'note', l: 'Notes', t: 'area', rows: 3, max: 2000, large: true }];
  }

  function panneauForm(titre, champs, obj, table, extra) {
    var el = document.createElement('div'); el.className = 'pr-fiche';
    el.innerHTML = '<form class="pr-form">' + champs.map(function (c) { return champ(c, obj ? obj[c.n] : c.def); }).join('') +
      (ecriture() ? '<div class="pr-actions pr-large"><button class="ui-btn ui-btn-principal">Enregistrer</button><button type="button" class="ui-btn" data-ui-p="fermer">Annuler</button>' +
        (obj ? '<button type="button" class="ui-btn ui-btn-danger ui-btn-petit" data-suppr>Supprimer</button>' : '') + '</div>' : '') + '</form>' + (extra || '');
    UI.panneau.ouvrir({ titre: titre, contenu: el });
    var form = el.querySelector('form');
    form.addEventListener('input', function (ev) {
      var n = ev.target && ev.target.name, cpt = n && form.querySelector('[data-pr-compte="' + n + '"]');
      if (cpt) cpt.textContent = ev.target.value.length + ' / ' + ev.target.maxLength;
    });
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault(); var b = form.querySelector('.ui-btn-principal'); b.disabled = true;
      try {
        var v = valeurs(form, champs);
        if (v.resume && /[<>]/.test(v.resume)) throw new Error('Résumé : sans < ni >.');
        if (v.audience != null && (isNaN(v.audience) || v.audience < 0)) throw new Error('Audience : un nombre positif.');
        if (v.audience != null) v.audience = Math.round(v.audience);
        await enregistrer(table, obj && obj.id, v);
        toast(obj ? 'Enregistré.' : 'Ajouté.'); UI.panneau.fermer(); recharger();
      } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
    });
    var s = el.querySelector('[data-suppr]');
    if (s) s.addEventListener('click', async function () {
      try { if (await supprimer(table, obj.id, s, 'Supprimer « ' + (obj.nom || obj.titre) + ' » ?' + (table === 'presse_medias' ? ' Son historique sera effacé aussi.' : ''))) { toast('Supprimé.'); UI.panneau.fermer(); recharger(); } }
      catch (e) { toast(erreurTexte(e), 'erreur'); }
    });
    return el;
  }

  function ficheMedia(m) {
    var hist = m ? P.echanges.filter(function (e) { return e.media_id === m.id; }) : [];
    var ret = m ? P.ret.filter(function (r) { return r.media_id === m.id; }) : [];
    var extra = '';
    if (m) {
      // Journalistes de ce média : l'e-mail de la fiche et ceux des demandes rangées ici, s'ils ont un profil
      var mails = [m.email].concat((P.dem || []).filter(function (d) { return d.media_id === m.id; }).map(function (d) { return d.email; })), vus = {};
      var profs = mails.map(profilDe).filter(function (p) { if (!p || vus[p.id]) return false; vus[p.id] = 1; return true; });
      if (profs.length) extra += '<section class="pr-hist"><h3>Journaliste' + (profs.length > 1 ? 's' : '') + ' de l\'espace presse</h3>' + profs.map(carteProfil).join('') + '</section>';
      extra += '<section class="pr-hist"><h3>Historique des échanges</h3>' +
        (ecriture() ? '<form class="pr-form pr-form-ech">' + CH_ECH.map(function (c) { return champ(c, c.n === 'le' ? aujourdhui() : c.n === 'canal' ? 'email' : ''); }).join('') +
          '<div class="pr-actions pr-large"><button class="ui-btn ui-btn-marine ui-btn-petit">Ajouter à l\'historique</button></div></form>' : '') +
        (hist.length ? '<ol>' + hist.map(function (e) {
          return '<li><div><b>' + dateFr(e.le) + '</b> · ' + lib(CANAUX, e.canal) + (ecriture() ? '<button type="button" class="ui-btn ui-btn-lien ui-btn-petit" data-ech-suppr="' + e.id + '" aria-label="Supprimer cet échange">Supprimer</button>' : '') + '</div><p>' + esc(e.resume) + '</p></li>'; }).join('') + '</ol>' : '<p class="pr-vide">Aucun échange noté.</p>') +
        (ret.length ? '<h3>Retombées</h3><ul>' + ret.map(function (r) { return '<li>' + (r.le ? dateFr(r.le) + ' · ' : '') + esc(r.titre) + (r.lien ? ' · <a href="' + esc(r.lien) + '" target="_blank" rel="noopener">ouvrir</a>' : '') + '</li>'; }).join('') + '</ul>' : '') + '</section>';
    }
    var el = panneauForm(m ? m.nom : 'Nouveau média', chMedia(), m || { type: 'presse_ecrite', portee: 'national', statut: 'a_contacter', priorite: 2 }, 'presse_medias', extra);
    if (!m) return;
    hydraterPhotos(el);
    var fe = el.querySelector('.pr-form-ech');
    if (fe) fe.addEventListener('submit', async function (ev) {
      ev.preventDefault(); var b = fe.querySelector('button'); b.disabled = true;
      try {
        var v = valeurs(fe, CH_ECH); if (!v.resume) throw new Error('Note ce qui s\'est dit.');
        v.media_id = m.id; await enregistrer('presse_echanges', null, v);
        if (m.statut === 'a_contacter') await enregistrer('presse_medias', m.id, { statut: 'contacte' });
        toast('Échange ajouté.'); await recharger(); ficheMedia(media(m.id));
      } catch (e) { b.disabled = false; toast(erreurTexte(e), 'erreur'); }
    });
    el.querySelectorAll('[data-ech-suppr]').forEach(function (b) {
      b.addEventListener('click', async function () {
        try { if (await supprimer('presse_echanges', b.dataset.echSuppr, b, 'Supprimer cet échange ?')) { await recharger(); ficheMedia(media(m.id)); } }
        catch (e) { toast(erreurTexte(e), 'erreur'); }
      });
    });
  }
  function valeursDistinctes(k) { var o = {}; (P.medias || []).forEach(function (m) { if (m[k]) o[m[k]] = 1; }); return Object.keys(o).sort(); }
  function ficheVague(v) {
    var prochain = P.vagues.reduce(function (n, x) { return Math.max(n, x.numero); }, 0) + 1;
    var L = v ? (P.medias || []).filter(function (m) { return m.vague === v.numero; }) : [];
    panneauForm(v ? 'Vague ' + v.numero + ' · ' + v.titre : 'Nouvelle vague', CH_VAGUE, v || { numero: prochain, statut: 'prevue' }, 'presse_vagues',
      v ? '<section class="pr-hist"><h3>Médias de cette vague (' + L.length + ')</h3>' + (L.length ? '<ul>' + L.map(function (m) { return '<li>' + esc(m.nom) + ' · ' + lib(STATUTS, m.statut) + '</li>'; }).join('') + '</ul>'
        : '<p class="pr-vide">Aucun média. Choisis la vague dans la fiche de chaque média.</p>') + '</section>' : '');
  }
  function ficheCp(c) { panneauForm(c ? c.titre : 'Nouveau communiqué', CH_CP, c || { statut: 'brouillon', espace_visible: false }, 'presse_communiques',
    (c && c.publie_le ? '<p class="pr-astuce">Publié le ' + esc(dateHeure(c.publie_le)) + (c.espace_visible === false ? ' · masqué dans l\'espace presse' : ' · visible dans l\'espace presse') + '</p>' : '') +
    (c && c.lien ? '<p><a class="ui-btn" href="' + esc(c.lien) + '" target="_blank" rel="noopener">' + (/\.pdf(\?|$)/i.test(c.lien) ? 'Ouvrir le PDF' : 'Ouvrir le communiqué') + '</a></p>' : '')); }
  // Lecture d'un communiqué : le texte du brouillon (champ interne « note », jamais lu par l'espace presse) mis en forme, sans téléchargement
  function texteLu(t) {
    // Espaces insécables du français : jamais un « : » ou un « » » seul en début de ligne
    function fin(s) { return esc(s).replace(/ ([:;!?»])/g, ' $1').replace(/« /g, '« '); }
    return String(t || '').split(/\n\s*\n/).map(function (bloc) {
      var x = bloc.trim(); if (!x) return '';
      if (/^\[[\s\S]*\]$/.test(x)) return '<p class="pr-lu-interne">' + fin(x.slice(1, -1).trim()) + '</p>';
      if (x.indexOf('\n') < 0 && x.length <= 110 && !/[.,;:!?»)…]$/.test(x)) return '<h4>' + fin(x) + '</h4>';
      return '<p>' + x.split('\n').map(fin).join('<br>') + '</p>';
    }).join('');
  }
  function lireCp(c) {
    var vis = c.statut === 'envoye' && c.espace_visible !== false, el = document.createElement('div');
    el.className = 'pr-lu';
    el.innerHTML = '<p class="pr-lu-badges"><em class="pr-statut pr-cp-' + c.statut + '">' + esc(lib(CP_STATUTS, c.statut)) + '</em>' +
      '<em class="pr-statut ' + (vis ? 'pr-visible' : 'pr-masque') + '">' + (vis ? 'Visible des journalistes' : 'Pas visible des journalistes') + '</em>' +
      (c.maj_le ? '<small>Mis à jour le ' + esc(dateHeure(c.maj_le)) + '</small>' : '') + '</p>' +
      '<div class="pr-lu-texte">' + texteLu(c.note) + '</div>' +
      (ecriture() ? '<div class="pr-lu-actions"><button type="button" class="ui-btn ui-btn-principal" data-lu-modif>Modifier</button><button type="button" class="ui-btn" data-ui-p="fermer">Fermer</button></div>' : '');
    UI.panneau.ouvrir({ titre: c.titre, contenu: el });
    var m = el.querySelector('[data-lu-modif]'); if (m) m.addEventListener('click', function () { ficheCp(c); });
  }
  function ficheRet(r) { panneauForm(r ? r.titre : 'Nouvelle retombée', chRet(), r || { type: 'article' }, 'presse_retombees',
    r && r.lien ? '<p><a class="ui-btn" href="' + esc(r.lien) + '" target="_blank" rel="noopener">Ouvrir la retombée</a></p>' : ''); }

  // ---------- Événements ----------
  function clic(ev) {
    var b = ev.target.closest('[data-pr]'); if (!b || !P.ouverte || !b.closest('#pr-vue')) return;
    var a = b.dataset.pr, v = b.dataset.v;
    if (a === 'vue') { P.vue = v; return rendre(); }
    if (a === 'voir-vague') { P.vagueVue = Number(v); P.vue = 'strategie'; rendre(); var s = document.querySelector('#pr-vue .pr-vague-en-cours'); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (a === 'resultat') return resultat(b.dataset.id, v);
    if (a === 'sprint') { P.vue = 'sprint'; rendre(); window.scrollTo(0, 0); return focusSprint(); }
    if (a === 'sprint-passer') { P.passes[b.dataset.id] = 1; rendre(); return focusSprint(); }
    if (a === 'sprint-reprendre') { P.passes = {}; rendre(); return focusSprint(); }
    if (a === 'colonne') { P.vue = 'tableau'; P.affichage = 'colonnes'; P.colonne = v; rendre(); var cl = document.querySelector('#pr-vue .prb-col-ici'); if (cl) cl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); return; }
    if (a === 'affichage') { P.affichage = v; return rendre(); }
    if (a === 'dem') return decider(b.dataset.id, v, b);
    if (a === 'acces-retirer' || a === 'acces-rendre') return accesPresse(b.dataset.id, a === 'acces-rendre', b);
    if (a === 'portail') return basculerPortail(b);
    if (a === 'kit-vis') { var k = (P.kit || []).filter(function (x) { return x.id === b.dataset.id; })[0]; if (k) kitEcrire(api.client.from('presse_kit').update({ visible: !k.visible }).eq('id', k.id).select('id'), k.visible ? 'Caché aux journalistes.' : 'Visible dans l\'espace presse.'); return; }
    if (a === 'kit-suppr') { var k2 = (P.kit || []).filter(function (x) { return x.id === b.dataset.id; })[0]; if (k2) UI.confirmer(b, { texte: 'Retirer « ' + k2.titre + ' » du kit presse ?', consequence: 'Le fichier reste sur le CDN.', danger: true, ok: 'Retirer' }).then(function (ok) { if (ok) kitEcrire(api.client.from('presse_kit').delete().eq('id', k2.id).select('id'), 'Retiré du kit.'); }); return; }
    if (a === 'copier') { try { navigator.clipboard.writeText(v || ''); toast('Message copié.', 'ok'); } catch (e) { toast('Copie impossible.', 'erreur'); } return; }
    if (a === 'filtre') { P.vue = 'tableau'; P.affichage = 'liste'; P.filtre = v; return rendre(); }
    if (a === 'nouveau-media') return ficheMedia(null);
    if (a === 'nouvelle-vague') return ficheVague(null);
    if (a === 'vague') return ficheVague(P.vagues.filter(function (x) { return x.id === b.dataset.id; })[0]);
    if (a === 'carte') { P.vue = 'tableau'; P.affichage = 'liste'; P.filtre = ''; P.portee = b.dataset.portee || ''; P.zone = b.dataset.zone || ''; P.vague = ''; return rendre(); }
    if (a === 'zone') { P.zone = ''; return rendre(); }
    if (a === 'nouveau-cp') return ficheCp(null);
    if (a === 'nouvelle-ret') return ficheRet(null);
    if (a === 'media') return ficheMedia(media(b.dataset.id));
    if (a === 'cp') { var cp0 = P.cps.filter(function (c) { return c.id === b.dataset.id; })[0]; return cp0 && cp0.note ? lireCp(cp0) : ficheCp(cp0); }
    if (a === 'ret') return ficheRet(P.ret.filter(function (r) { return r.id === b.dataset.id; })[0]);
  }
  var minuteur = null;
  function saisie(ev) {
    if (!P.ouverte) return;
    if (ev.target.matches('#pr-vue .pr-recherche')) {
      clearTimeout(minuteur); var t = ev.target;
      minuteur = setTimeout(function () { P.q = t.value; rendre(); var n = document.querySelector('#pr-vue .pr-recherche'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 200);
    } else if (ev.target.matches('#pr-vue .pr-type')) { P.type = ev.target.value; rendre(); }
    else if (ev.target.matches('#pr-vue .pr-portee')) { P.portee = ev.target.value; rendre(); }
    else if (ev.target.matches('#pr-vue .pr-vague')) { P.vague = ev.target.value; rendre(); }
  }
  var lie = false;
  async function recharger() { try { await lire(); if (P.ouverte) rendre(); } catch (e) { toast(erreurTexte(e), 'erreur'); } }

  async function ouvrir(reste, ctx) {
    P.ouverte = true; P.ctx = ctx || {}; window.scrollTo(0, 0);
    if (!lie) { lie = true; document.addEventListener('click', clic); document.addEventListener('input', saisie); document.addEventListener('change', saisie); }
    document.getElementById('vue').innerHTML = '<div id="pr-vue" class="pr-vue"></div>';
    var z = document.getElementById('pr-vue');
    if (P.medias) rendre(); else if (UI && UI.squelette) UI.squelette(z, 5);
    try { await lire(); } catch (e) {
      if (UI && UI.erreurBloc) UI.erreurBloc(z, { texte: 'Impossible de lire la presse.', reessayer: function () { ouvrir(reste, ctx); } }); return;
    }
    if (P.ouverte) rendre();
  }
  window.QG_PRESSE = { ouvrir: ouvrir, quitter: function () { P.ouverte = false; },
    reinitialiser: function () { P.ouverte = false; P.medias = null; P.echanges = []; P.cps = []; P.ret = []; P.vagues = []; P.q = ''; P.filtre = ''; P.type = ''; P.portee = ''; P.zone = ''; P.vague = ''; P.vue = 'jour'; P.affichage = 'colonnes'; P.passes = {}; } };
})();
